// Kaede 08 step 5: her sounds, synthesized like every other effect in the game (src/audio/dsp.ts; no files).
// A scythe is long and heavy: lower whistles than Rin's sword, a longer body, and a dark ringing edge.
// Pure functions of a seed, so the worker (kaedesfx.worker.ts) renders them and the tests measure them.
import {
  TAU,
  ar,
  band,
  grainModes,
  bell,
  dec,
  glide,
  highNoise,
  kr,
  lowNoise,
  metalModes,
  modal,
  mul,
  osc,
  panSweep,
  render,
  swell,
  thump,
  type Gen,
  type Pcm,
} from "./audio/dsp";

export type KaedeSound = "swing" | "heavy" | "harvest" | "draw";
/** variants per sound */
export const KAEDE_SOUNDS: Record<KaedeSound, number> = { swing: 3, heavy: 2, harvest: 1, draw: 2 };
/** loudest 100 ms, dB RMS (sfxSynth.ts LOUD: Rin's light slash -14.3, heavy -10.8, Qingxiao's aero slash -12.8) */
export const KAEDE_LOUD: Record<KaedeSound, number> = { swing: -13.6, heavy: -10.8, harvest: -9.5, draw: -14 };

const N = 7919;
const hash = (s: string) => {
  let h = 17;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
  return h;
};

/**
 * The scythe through the air. Weight: a low pressure "whomp" and a soft sub push under the cut.
 * Edge: a narrow resonant whistle that snaps up and down around the peak, and a short tear of air on it.
 * Loudest at 0.18 s (kaede.ts SWING_PEAK).
 */
function swing(s: number, v: number): Pcm {
  const dur = 0.36;
  const pk = 0.18;
  const top = [3400, 3900, 3000][v % 3];
  const dir = v % 2 ? 1 : -1;
  const ring = metalModes({ base: [1900, 2240, 1700][v % 3], ratios: [1, 1.51, 2.2], seed: s, decay: 11, decayK: 1, amp: 0.045, spread: 0.5, at: pk + 0.01 });
  return render(dur + 0.2, (ch) => {
    const cs = s + ch * N;
    const pan = panSweep(ch, -0.75 * dir, 0.75 * dir, dur);
    // the body swells slowly, the edge only in the fast middle of the swing
    const body = kr((t) => swell(t / dur, pk / dur, 1.6, 1.8));
    const sharp = kr((t) => Math.exp(-(((t - pk) / 0.045) ** 2)));
    const f: Gen = (t) => 420 + (top - 420) * Math.exp(-(((t - pk) / 0.06) ** 2));
    const edge = band(cs, 7, f);
    const edge2 = band(cs + 4, 5, (t) => f(t) * 1.52);
    const whomp = band(cs + 1, 1.1, (t) => glide(110, 260, t / dur));
    const air = band(cs + 2, 0.9, (t) => 380 + 900 * bell(t / dur, 1.2));
    const tear = highNoise(cs + 3, 4200);
    const push = thump(78, 52, 0.15, 14, 1.2);
    const r = modal(ring, ch);
    return (t) => {
      const b = body(t);
      const k = sharp(t);
      return (whomp(t) * 1.15 * b + air(t) * 0.45 * b + (edge(t) * 0.9 + edge2(t) * 0.35) * k + tear(t) * k * k * 0.32) * pan(t) +
        (t > pk - 0.04 ? push(t - pk + 0.04) * 0.38 : 0) + r(t);
    };
  }, { loud: KAEDE_LOUD.swing, drive: 0.8 });
}

/**
 * The heavy: a long roaring wind-up, the cut, and the blade driven into stone: a deep driven thud,
 * a crack, grit falling, and a rumble that dies slowly. The thud lands at 0.372 s (kaede.ts HEAVY_THUD).
 */
function heavy(s: number, v: number): Pcm {
  const t0 = 0.372;
  const top = [2600, 2300][v % 2];
  const ring = metalModes({ base: [980, 870][v % 2], ratios: [1, 1.48, 2.31, 3.6], seed: s, decay: 3.2, decayK: 1, amp: 0.07, spread: 0.6, at: t0 });
  const grit = grainModes({ seed: s + 5, count: 26, t0: t0 + 0.02, t1: t0 + 0.55, skew: 1.8, hz: [700, 4200], decay: [40, 90], amp: [0.02, 0.07], spread: 0.9 });
  return render(1.35, (ch) => {
    const cs = s + ch * N;
    const pan = panSweep(ch, 0.7, -0.5, t0);
    const wind = kr((t) => (t < t0 ? (t / t0) ** 2.4 : Math.exp(-(t - t0) * 30)));
    const roar = band(cs, 1.3, (t) => glide(120, 700, t / t0));
    const roar2 = lowNoise(cs + 5, (t) => glide(140, 420, t / t0));
    const cutK = kr((t) => Math.exp(-(((t - (t0 - 0.05)) / 0.05) ** 2)));
    const edge = band(cs + 1, 6, (t) => 500 + (top - 500) * Math.exp(-(((t - (t0 - 0.05)) / 0.05) ** 2)));
    const boom = thump(150, 36, 0.16, 6.5, 2.4);
    const crack = mul(band(cs + 2, 0.7, 1800), dec(38));
    const rumble = mul(lowNoise(cs + 3, 140), dec(3.2));
    const g = modal(grit, ch);
    const r = modal(ring, ch);
    return (t) => {
      const hit = t > t0;
      return (roar(t) * 0.7 + roar2(t) * 0.6) * wind(t) * pan(t) + edge(t) * cutK(t) * 0.6 * pan(t) +
        (hit ? boom(t - t0) * 1.25 + crack(t - t0) * 0.75 + rumble(t - t0) * 0.55 : 0) + g(t) + r(t);
    };
  }, { loud: KAEDE_LOUD.heavy, drive: 1.4, fadeOut: 0.06 });
}

/**
 * Crimson Harvest: something breathing close, a drone of minor seconds and a tritone sliding down,
 * a reversed wash drawing in; then a low, cracked bell tolls with a boom and a groan under it.
 * The toll is at 0.82 s.
 */
function harvest(s: number): Pcm {
  const dur = 2.1;
  const toll = 0.82;
  const bellModes = metalModes({ base: 196, ratios: [1, 2.41, 3.02, 4.97, 6.8, 9.1], seed: s, decay: 0.9, decayK: 0.7, amp: 0.26, spread: 0.7, jitter: 0.012, at: toll });
  return render(dur, (ch) => {
    const cs = s + ch * N;
    const d = ch ? 1.004 : 0.996;
    const fall: Gen = (t) => glide(1, 0.94, t / dur);
    // A, Bb, Eb: minor second and tritone, beating across the channels, sagging slowly
    const tones = [osc((t) => 55 * d * fall(t)), osc((t) => 58.3 / d * fall(t)), osc((t) => 77.8 * d * fall(t)), osc((t) => 110 / d * fall(t))];
    const droneK = kr((t) => (t < toll ? 0.25 + 0.75 * (t / toll) ** 1.5 : Math.exp(-(t - toll) * 1.6)));
    // breath: noise through two vowel formants, pulsing like slow breathing, closest just before the toll
    const f1 = band(cs, 6, (t) => glide(520, 760, t / toll));
    const f2 = band(cs + 1, 7, (t) => glide(1150, 1500, t / toll));
    const breathK = kr((t) => (0.55 + 0.45 * Math.sin(TAU * 2.2 * t - 1.2)) ** 2 * (t < toll ? (t / toll) ** 1.2 : Math.exp(-(t - toll) * 9)));
    // reversed wash: rises sharply into the toll and cuts dead on it
    const wash = band(cs + 2, 1.4, (t) => glide(400, 6000, t / toll));
    const washK = kr((t) => (t < toll ? (t / toll) ** 4 : 0));
    const b = modal(bellModes, ch);
    const boom = thump(70, 30, 0.3, 2.8, 2);
    const groan = osc((t) => glide(160, 48, (t - toll) / 1.1));
    const groanK = kr((t) => (t < toll ? 0 : Math.min(1, (t - toll) / 0.08) * Math.exp(-(t - toll) * 2.2)));
    const tail = mul(lowNoise(cs + 3, 200), dec(2.2));
    return (t) => {
      const drone = (tones[0](t) + tones[1](t)) * 0.32 + tones[2](t) * 0.22 + tones[3](t) * 0.12;
      const late = t > toll;
      return drone * droneK(t) + (f1(t) + f2(t) * 0.7) * breathK(t) * 0.55 + wash(t) * washK(t) * 0.6 + b(t) +
        groan(t) * groanK(t) * 0.35 + (late ? boom(t - toll) * 1.1 + tail(t - toll) * 0.35 : 0);
    };
  }, { loud: KAEDE_LOUD.harvest, drive: 0.9, fadeOut: 0.15 });
}

/** Swapping in: the blade turned in her hand, a soft scrape, a warm low ring (no shrill top). */
function draw(s: number, v: number): Pcm {
  const dur = 0.7;
  const ring = metalModes({ base: [1180, 1320][v % 2], ratios: [1, 1.42, 2.08], seed: s, decay: 3.2, decayK: 1.4, tilt: 1.1, amp: 0.1, spread: 0.5, at: 0.06 });
  return render(dur, (ch) => {
    const cs = s + ch * N;
    const scrape = band(cs, 2.2, (t) => glide(2300, 1100, t / 0.2));
    const env = kr((t) => (t < 0.02 ? t / 0.02 : Math.exp(-(t - 0.02) * 15)));
    const swoosh = band(cs + 1, 1, (t) => glide(300, 900, t / 0.25));
    const swooshK = kr((t) => swell(t / 0.3, 0.4, 1.4, 1.6));
    const r = modal(ring, ch);
    const lo = osc((t) => glide(150, 105, t / dur));
    const loE = kr((t) => ar(t, 0.01, 9));
    return (t) => scrape(t) * env(t) * 0.55 + swoosh(t) * swooshK(t) * 0.5 + r(t) + lo(t) * loE(t) * 0.3;
  }, { loud: KAEDE_LOUD.draw });
}

export function kaedeSynth(name: KaedeSound, variant: number): Pcm {
  const s = (hash("kaede_" + name) + variant * 977) >>> 0;
  if (name === "swing") return swing(s, variant);
  if (name === "heavy") return heavy(s, variant);
  if (name === "harvest") return harvest(s);
  return draw(s, variant);
}
