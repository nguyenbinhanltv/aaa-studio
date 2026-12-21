// Studio v3 W5: a sound's waveform, spectrum and loudness, measured in an OfflineAudioContext (never the page's live
// context, so nothing is heard and two measurements of one sound give the same numbers).
//   Waveform: the rendered take, mono, as min and max per column.
//   Spectrum: an AnalyserNode (2048 points, no smoothing) read every 1024 samples through suspend(); the power of the
//   reads that carry sound is averaged and grouped into bands spaced evenly in log frequency, 20 Hz to 20 kHz.
//   Loudness: peak and RMS in dBFS, the loudest 100 ms (the level packages/audio/dsp.ts render() sets with `loud`), and
//   ITU-R BS.1770 loudness: the K-weighting filter as IIRFilterNodes (its 48 kHz coefficients), 400 ms blocks with 75 %
//   overlap, gated at -70 LUFS and 10 LU under the ungated level. A take shorter than 400 ms is one block.
import type { Pcm } from "../../../packages/audio/dsp";

export interface Measurement {
  seconds: number;
  sampleRate: number;
  peakDb: number;
  rmsDb: number;
  loudest100Db: number;
  /** Integrated loudness, LUFS. */
  lufs: number;
  /** The loudest 400 ms block, LUFS. */
  momentaryMax: number;
  /** Peak over RMS, dB. */
  crestDb: number;
  /** Correlation of the two channels, -1..1 (1: mono). */
  correlation: number;
  centroidHz: number;
  dominantHz: number;
  /** 85 % of the power is under this frequency. */
  rolloffHz: number;
  /** Min and max of the mono take per column. */
  wave: { min: number[]; max: number[] };
  /** dB of each band, the loudest at 0. */
  spectrum: number[];
  /** The band edges, Hz (one more than the bands). */
  bands: number[];
}

const COLUMNS = 480;
const BANDS = 64;
const FFT = 2048;
const HOP = 1024;
const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const round = (x: number, d = 2) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : x);

function bufferOf(ctx: BaseAudioContext, p: Pcm) {
  const b = ctx.createBuffer(2, p.l.length, p.sr);
  b.copyToChannel(p.l as Float32Array<ArrayBuffer>, 0);
  b.copyToChannel(p.r as Float32Array<ArrayBuffer>, 1);
  return b;
}

/** The take through the K-weighting filter of BS.1770 (two stages), rendered offline. */
async function kWeighted(p: Pcm) {
  const ctx = new OfflineAudioContext(2, p.l.length, p.sr);
  const src = ctx.createBufferSource();
  src.buffer = bufferOf(ctx, p);
  let stages: AudioNode[];
  if (p.sr === 48000) {
    stages = [
      ctx.createIIRFilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]),
      ctx.createIIRFilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]),
    ];
  } else {
    // Another rate: the same two stages as biquads (close, not exact).
    const shelf = new BiquadFilterNode(ctx, { type: "highshelf", frequency: 1681.97, gain: 4 });
    const high = new BiquadFilterNode(ctx, { type: "highpass", frequency: 38.13, Q: 0.5003 });
    stages = [shelf, high];
  }
  src.connect(stages[0]);
  stages[0].connect(stages[1]);
  stages[1].connect(ctx.destination);
  src.start();
  return ctx.startRendering();
}

/** Average power spectrum from an AnalyserNode read at fixed moments of an offline render. */
async function spectrumOf(p: Pcm) {
  const ctx = new OfflineAudioContext(2, p.l.length + FFT, p.sr);
  const src = ctx.createBufferSource();
  src.buffer = bufferOf(ctx, p);
  const an = new AnalyserNode(ctx, { fftSize: FFT, smoothingTimeConstant: 0, minDecibels: -160, maxDecibels: 0 });
  src.connect(an);
  an.connect(ctx.destination);
  const sum = new Float64Array(an.frequencyBinCount);
  const read = new Float32Array(an.frequencyBinCount);
  let reads = 0;
  for (let at = HOP; at < p.l.length + FFT; at += HOP) {
    void ctx.suspend(at / p.sr).then(() => {
      an.getFloatFrequencyData(read);
      let any = false;
      for (let i = 0; i < read.length; i++) {
        const v = read[i] > -159 ? 10 ** (read[i] / 10) : 0;
        if (v) any = true;
        sum[i] += v;
      }
      if (any) reads++;
      void ctx.resume();
    });
  }
  src.start();
  await ctx.startRendering();
  if (reads) for (let i = 0; i < sum.length; i++) sum[i] /= reads;
  return sum;
}

/** BS.1770 gated loudness of a K-weighted take; 400 ms blocks, 75 % overlap. */
function gated(k: AudioBuffer) {
  const l = k.getChannelData(0),
    r = k.getChannelData(1);
  const n = l.length,
    win = Math.min(n, Math.round(k.sampleRate * 0.4)),
    step = Math.max(1, Math.round(win / 4));
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + l[i] * l[i] + r[i] * r[i];
  const blocks: number[] = [];
  for (let s = 0; s + win <= n; s += step) blocks.push((prefix[s + win] - prefix[s]) / win);
  const L = (z: number) => -0.691 + 10 * Math.log10(z);
  const momentaryMax = blocks.length ? L(Math.max(...blocks)) : -Infinity;
  const loud = blocks.filter((z) => L(z) > -70);
  if (!loud.length) return { lufs: -Infinity, momentaryMax };
  const level = L(loud.reduce((a, z) => a + z, 0) / loud.length) - 10;
  const kept = loud.filter((z) => L(z) > level);
  return { lufs: L(kept.reduce((a, z) => a + z, 0) / kept.length), momentaryMax };
}

export async function measure(p: Pcm): Promise<Measurement> {
  // The take itself, through an offline context with nothing in between: what is measured is what is rendered.
  const plainCtx = new OfflineAudioContext(2, p.l.length, p.sr);
  const plainSrc = plainCtx.createBufferSource();
  plainSrc.buffer = bufferOf(plainCtx, p);
  plainSrc.connect(plainCtx.destination);
  plainSrc.start();
  const [plain, k, power] = [await plainCtx.startRendering(), await kWeighted(p), await spectrumOf(p)];
  const l = plain.getChannelData(0),
    r = plain.getChannelData(1),
    n = l.length;

  let peak = 0,
    sq = 0,
    lr = 0,
    ll = 0,
    rr = 0;
  for (let i = 0; i < n; i++) {
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    sq += (l[i] * l[i] + r[i] * r[i]) / 2;
    lr += l[i] * r[i];
    ll += l[i] * l[i];
    rr += r[i] * r[i];
  }
  const rms = Math.sqrt(sq / n);
  // The loudest 100 ms, as packages/audio/dsp.ts loudest() takes it.
  const win = Math.min(n, Math.round(p.sr * 0.1));
  let acc = 0,
    best = 0;
  for (let i = 0; i < n; i++) {
    acc += (l[i] * l[i] + r[i] * r[i]) / 2;
    if (i >= win) acc -= (l[i - win] * l[i - win] + r[i - win] * r[i - win]) / 2;
    if (i >= win - 1 && acc > best) best = acc;
  }

  const min: number[] = [],
    max: number[] = [];
  for (let c = 0; c < COLUMNS; c++) {
    const a = Math.floor((c * n) / COLUMNS),
      b = Math.max(a + 1, Math.floor(((c + 1) * n) / COLUMNS));
    let lo = 0,
      hi = 0;
    for (let i = a; i < b && i < n; i++) {
      const m = (l[i] + r[i]) / 2;
      if (m < lo) lo = m;
      if (m > hi) hi = m;
    }
    min.push(round(lo, 4));
    max.push(round(hi, 4));
  }

  const binHz = p.sr / FFT;
  let total = 0,
    moment = 0,
    top = 1;
  for (let i = 1; i < power.length; i++) {
    total += power[i];
    moment += power[i] * i * binHz;
    if (power[i] > power[top]) top = i;
  }
  let below = 0,
    roll = power.length - 1;
  for (let i = 1; i < power.length; i++) {
    below += power[i];
    if (below >= 0.85 * total) {
      roll = i;
      break;
    }
  }
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => 20 * 1000 ** (i / BANDS));
  const bands = edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1];
    let s = 0,
      c = 0;
    for (let j = Math.max(1, Math.floor(lo / binHz)); j <= Math.min(power.length - 1, Math.ceil(hi / binHz)); j++) {
      if ((j + 0.5) * binHz < lo || (j - 0.5) * binHz > hi) continue;
      s += power[j];
      c++;
    }
    return c ? s / c : 0;
  });
  const loudestBand = Math.max(...bands, 1e-30);
  const { lufs, momentaryMax } = gated(k);

  return {
    seconds: round(n / p.sr, 3),
    sampleRate: p.sr,
    peakDb: round(db(peak)),
    rmsDb: round(db(rms)),
    loudest100Db: round(db(Math.sqrt(best / win))),
    lufs: round(lufs),
    momentaryMax: round(momentaryMax),
    crestDb: round(db(peak) - db(rms)),
    correlation: round(ll && rr ? lr / Math.sqrt(ll * rr) : 1, 3),
    centroidHz: Math.round(total ? moment / total : 0),
    dominantHz: Math.round(top * binHz),
    rolloffHz: Math.round(roll * binHz),
    wave: { min, max },
    spectrum: bands.map((v) => (v > 0 ? round(10 * Math.log10(v / loudestBand), 1) : -120)),
    bands: edges.map((e) => Math.round(e)),
  };
}
