// Pure DSP toolkit for the procedural combat SFX. No DOM and no Web Audio types:
// the same code runs in the synthesis worker, on the main thread (fallback) and
// in Node (pipelines/audio/render-sfx.mjs writes every sound to a WAV for review).
//
// Everything is rendered in stereo at 48 kHz. A sound is described once as a
// per-channel generator factory `(ch) => (t) => sample`; the two channels differ
// only in noise seeds, mode panning and body resonances, so the result is wide
// but collapses to mono cleanly.

export const SR = 48000
export const TAU = Math.PI * 2
const KR = 16 // control-rate block: envelopes and glides are evaluated every 16 samples

export type Gen = (t: number) => number
export type Ch = 0 | 1
export type Ctl = number | Gen
export type Pcm = { l: Float32Array; r: Float32Array; sr: number }

export function makeRng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2147483648 - 1
  }
}

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const glide = (a: number, b: number, u: number) => a * Math.pow(b / a, clamp(u))

// ---- envelopes (plain functions of time; wrap in kr() when used per sample)
export const bell = (u: number, p = 1) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** p)
/** Asymmetric swell: rises to 1 at `peak` (0..1), then falls. */
export const swell = (u: number, peak: number, up = 1.5, down = 1.5) =>
  u <= 0 || u >= 1 ? 0 : u < peak ? (u / peak) ** up : ((1 - u) / (1 - peak)) ** down
/** Linear attack over `a` seconds, then exponential decay at `d` per second. */
export const ar = (t: number, a: number, d: number) =>
  t <= 0 ? 0 : Math.min(1, t / a) * Math.exp(-d * Math.max(0, t - a))

/** Evaluate `fn` at control rate and interpolate linearly. Must be called once per sample, in order. */
export function kr(fn: Gen): Gen {
  let n = 0
  let b = 0
  let step = 0
  let first = true
  return (t) => {
    if (n === 0) {
      const a = first ? fn(t) : b
      first = false
      b = fn(t + KR / SR)
      step = (b - a) / KR
      n = KR
    }
    return b - step * n--
  }
}

/** Start a generator `offset` seconds late (it sees its own local time). */
export const at = (offset: number, gen: Gen): Gen => (t) => (t < offset ? 0 : gen(t - offset))

// ---- stereo placement: equal power, unity at centre
export const panGain = (ch: Ch, p: number) =>
  Math.SQRT2 * (ch ? Math.sin : Math.cos)(((clamp(p, -1, 1) + 1) * Math.PI) / 4)
export const panSweep = (ch: Ch, from: number, to: number, dur: number): Gen =>
  kr((t) => panGain(ch, from + (to - from) * clamp(t / dur)))

// ---- filter: topology-preserving state-variable filter, stable up to Nyquist
export function svf(q: number) {
  const k = 1 / q
  let ic1 = 0
  let ic2 = 0
  let a1 = 0
  let a2 = 0
  let a3 = 0
  let n = 0
  let last = -1
  const f = {
    lp: 0,
    bp: 0, // unity gain at the centre frequency
    hp: 0,
    run(x: number, hz: number) {
      if (n === 0) {
        if (hz !== last) {
          last = hz
          const g = Math.tan((Math.PI * clamp(hz, 12, SR * 0.45)) / SR)
          a1 = 1 / (1 + g * (g + k))
          a2 = g * a1
          a3 = g * a2
        }
        n = 8
      }
      n--
      const v3 = x - ic2
      const v1 = a1 * ic1 + a2 * v3
      const v2 = ic2 + a2 * ic1 + a3 * v3
      ic1 = 2 * v1 - ic1
      ic2 = 2 * v2 - ic2
      f.lp = v2
      f.bp = v1 * k
      f.hp = x - k * v1 - v2
    },
  }
  return f
}

/** Evaluate a control every 8 samples and hold it (filter frequencies). */
export const hold = (c: Ctl): Gen => {
  if (typeof c === 'number') return () => c
  let n = 0
  let cur = 0
  return (t) => {
    if (n === 0) {
      cur = c(t)
      n = 8
    }
    n--
    return cur
  }
}

// ---- noise sources. All three return roughly unit RMS whatever the frequency
// and Q, so the layer weights in sfxSynth.ts read as real mix levels.
export function band(seed: number, q: number, hz: Ctl): Gen {
  const rnd = makeRng(seed)
  const f = svf(q)
  const fq = hold(hz)
  let cur = 0
  let comp = 1
  return (t) => {
    const h = fq(t)
    if (h !== cur) {
      cur = h
      comp = Math.sqrt((3 * SR * q) / (Math.PI * clamp(h, 20, SR * 0.45)))
    }
    f.run(rnd(), cur)
    return f.bp * comp
  }
}

export function lowNoise(seed: number, hz: Ctl, q = 0.7): Gen {
  const rnd = makeRng(seed)
  const f = svf(q)
  const fq = hold(hz)
  let cur = 0
  let comp = 1
  return (t) => {
    const h = fq(t)
    if (h !== cur) {
      cur = h
      comp = Math.sqrt((3 * SR) / (Math.PI * clamp(h, 20, SR * 0.45) * q))
    }
    f.run(rnd(), cur)
    return f.lp * comp
  }
}

export function highNoise(seed: number, hz: Ctl, q = 0.7): Gen {
  const rnd = makeRng(seed)
  const f = svf(q)
  const fq = hold(hz)
  let cur = 0
  let comp = 1
  return (t) => {
    const h = fq(t)
    if (h !== cur) {
      cur = h
      comp = Math.sqrt(3 / Math.max(0.08, 1 - (2.2 * h) / SR))
    }
    f.run(rnd(), cur)
    return f.hp * comp
  }
}

/** Exact exponential decay, one multiply per sample. Call once per sample. */
export function dec(rate: number): Gen {
  const m = Math.exp(-rate / SR)
  let e = 1
  return () => {
    const v = e
    e *= m
    return v
  }
}

export const mul = (a: Gen, b: Gen): Gen => (t) => a(t) * b(t)

export function normalize(d: Float32Array, peak = 1) {
  let m = 0
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]))
  if (m > 1e-9) for (let i = 0; i < d.length; i++) d[i] *= peak / m
  return d
}

/** Sparse random impulses smoothed into a crackle envelope (0..~1), `rate` hits per second. */
export function crackle(seed: number, rate: number, decay: number): Gen {
  const rnd = makeRng(seed)
  const p = rate / SR
  const m = Math.exp(-decay / SR)
  let e = 0
  return () => {
    e *= m
    if (Math.abs(rnd()) < p) e = Math.min(1.5, e + 0.5 + 0.5 * Math.abs(rnd()))
    return e
  }
}

// ---- oscillators
export function osc(hz: Ctl, phase = 0): Gen {
  if (typeof hz === 'number') {
    const w = (TAU * hz) / SR
    let ph = phase - w
    return () => Math.sin((ph += w))
  }
  const f = kr(hz)
  let ph = phase
  return (t) => {
    const v = Math.sin(ph)
    ph += (TAU * f(t)) / SR
    return v
  }
}

/** Sine with an exponential pitch drop and optional saturation: the body of every impact. */
export function thump(f0: number, f1: number, glideSec: number, decay: number, drive = 1): Gen {
  const f = kr((t) => glide(f0, f1, t / glideSec))
  const norm = drive > 1 ? 1 / Math.tanh(drive) : 1
  const m = Math.exp(-decay / SR)
  let ph = 0
  let e = 1
  return (t) => {
    const s = Math.sin(ph)
    ph += (TAU * f(t)) / SR
    const v = (drive > 1 ? Math.tanh(s * drive) * norm : s) * e
    e *= m
    return v
  }
}

/** Sustained sines, detuned in opposite directions per channel so they beat across the stereo field. */
export function chord(freqs: number[], ch: Ch, detune = 0.003, seed = 1): Gen {
  const rnd = makeRng(seed)
  const n = freqs.length
  const w = new Float64Array(n)
  const ph = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const d = detune * (0.5 + 0.5 * Math.abs(rnd()))
    w[i] = (TAU * freqs[i] * (1 + (ch ? d : -d))) / SR
    ph[i] = rnd() * Math.PI
  }
  return () => {
    let v = 0
    for (let i = 0; i < n; i++) v += Math.sin((ph[i] += w[i]))
    return v
  }
}

// ---- modal synthesis: a bank of decaying resonators (struck metal, glass, stone).
// Each mode is a two-multiply recurrence, so a sound can afford dozens of them.
export type Mode = { hz: number; amp: number; decay: number; pan?: number; at?: number }

export function modal(modes: Mode[], ch: Ch): Gen {
  const live = modes.filter((m) => m.hz > 20 && m.hz < SR * 0.45 && m.amp !== 0)
  const n = live.length
  const c1 = new Float64Array(n)
  const c2 = new Float64Array(n)
  const y1 = new Float64Array(n)
  const y2 = new Float64Array(n)
  const g = new Float64Array(n)
  const from = new Int32Array(n)
  const to = new Int32Array(n)
  live.forEach((m, k) => {
    const w = (TAU * m.hz) / SR
    const r = Math.exp(-m.decay / SR)
    c1[k] = 2 * r * Math.cos(w)
    c2[k] = r * r
    // State chosen so the output is r^n * sin(w n): it starts at zero, no click.
    y1[k] = -Math.sin(w) / r
    y2[k] = -Math.sin(2 * w) / (r * r)
    g[k] = m.amp * panGain(ch, m.pan ?? 0)
    from[k] = Math.round((m.at ?? 0) * SR)
    // Stop a mode 140 dB down: keeps the loop out of denormal numbers.
    to[k] = from[k] + Math.ceil((16 / Math.max(0.5, m.decay)) * SR)
  })
  // Render short blocks mode by mode. Hoist coefficients and avoid visiting
  // every future shard per sample. Keep summation order and sample boundaries.
  const block = new Float64Array(256)
  let base = 0
  let cursor = block.length
  return () => {
    if (cursor === block.length) {
      block.fill(0)
      for (let k = 0; k < n; k++) {
        const start = Math.max(0, from[k] - base)
        const end = Math.min(block.length, to[k] + 1 - base)
        if (start >= end) continue
        let a = y1[k], b = y2[k]
        const p = c1[k], q = c2[k], gain = g[k]
        for (let j = start; j < end; j++) {
          const sample = p * a - q * b
          b = a
          a = sample
          block[j] += sample * gain
        }
        y1[k] = a
        y2[k] = b
      }
      base += block.length
      cursor = 0
    }
    return block[cursor++]
  }
}

/** Partials of one struck object: inharmonic ratios, each with a slightly detuned twin so it shimmers. */
export function metalModes(o: {
  base: number
  ratios: number[]
  seed: number
  decay: number // of the lowest mode, per second
  decayK?: number // higher partials die faster: decay * ratio^decayK
  tilt?: number // amplitude falls as 1 / (n+1)^tilt
  amp?: number
  spread?: number // stereo spread of the partials
  twin?: number // level of the detuned twin, 0 = none
  jitter?: number // random detune of each partial
  at?: number
}): Mode[] {
  const rnd = makeRng(o.seed)
  const out: Mode[] = []
  o.ratios.forEach((ratio, n) => {
    const hz = o.base * ratio * (1 + rnd() * (o.jitter ?? 0.004))
    const amp = (o.amp ?? 1) / (n + 1) ** (o.tilt ?? 0.7)
    const decay = o.decay * ratio ** (o.decayK ?? 0.8)
    const pan = rnd() * (o.spread ?? 0.6)
    out.push({ hz, amp, decay, pan, at: o.at })
    const twin = o.twin ?? 0.7
    if (twin > 0) {
      out.push({
        hz: hz * (1 + 0.0018 + 0.004 * Math.abs(rnd())),
        amp: amp * twin,
        decay: decay * 1.15,
        pan: -pan,
        at: o.at,
      })
    }
  })
  return out
}

/** A scatter of short pings: shards, sparks, falling grit. */
export function grainModes(o: {
  seed: number
  count: number
  t0: number
  t1: number
  skew?: number // >1 crowds the grains towards t0
  hz: [number, number]
  decay: [number, number]
  amp: [number, number]
  spread?: number
}): Mode[] {
  const rnd = makeRng(o.seed)
  const u = () => Math.abs(rnd())
  return Array.from({ length: o.count }, () => ({
    at: o.t0 + (o.t1 - o.t0) * u() ** (o.skew ?? 1),
    hz: o.hz[0] * (o.hz[1] / o.hz[0]) ** u(),
    decay: o.decay[0] + (o.decay[1] - o.decay[0]) * u(),
    amp: o.amp[0] + (o.amp[1] - o.amp[0]) * u(),
    pan: rnd() * (o.spread ?? 0.8),
  }))
}

// ---- plucked string (guqin): a Karplus-Strong loop with a fractional, movable
// delay so the note can slide and tremble the way a pressed guqin string does.
export function pluckString(o: {
  hz: number
  seconds: number
  seed: number
  sustain?: number // seconds for the fundamental to fall 60 dB
  damp?: number // 0.05 bright .. 0.5 dark: how fast the upper partials die
  pos?: number // pluck position along the string, 0..0.5
  tone?: number // low-pass on the pluck itself, Hz
  slide?: Gen // pitch ratio over time
}): Float32Array {
  const len = Math.round(o.seconds * SR)
  const out = new Float32Array(len)
  const damp = o.damp ?? 0.32
  const period = SR / o.hz
  const size = Math.ceil(period * 2.2) + 8 // room for slides down to about an octave below
  const line = new Float32Array(size)
  const rnd = makeRng(o.seed)
  const rho = 10 ** (-3 / ((o.sustain ?? 3.2) * o.hz))

  // Excitation: one period of low-passed noise, combed by the pluck position.
  const excLen = Math.round(period)
  const exc = new Float32Array(excLen)
  const a = Math.exp((-TAU * (o.tone ?? 2600)) / SR)
  let l1 = 0
  let l2 = 0
  for (let i = 0; i < excLen; i++) {
    l1 = l1 * a + rnd() * (1 - a)
    l2 = l2 * a + l1 * (1 - a)
    exc[i] = l2
  }
  const comb = Math.max(1, Math.round(period * (o.pos ?? 0.16)))
  for (let i = excLen - 1; i >= comb; i--) exc[i] -= exc[i - comb]
  const edge = Math.max(2, Math.round(excLen * 0.08))
  for (let i = 0; i < edge; i++) {
    exc[i] *= i / edge
    exc[excLen - 1 - i] *= i / edge
  }

  const slide = o.slide ? kr(o.slide) : null
  let w = 0
  let prev = 0
  let dc = 0
  let dcIn = 0
  for (let i = 0; i < len; i++) {
    const ratio = slide ? slide(i / SR) : 1
    const delay = clamp(period / ratio - damp, 2, size - 3)
    const whole = Math.floor(delay)
    const frac = delay - whole
    let r0 = w - whole
    if (r0 < 0) r0 += size
    let r1 = r0 - 1
    if (r1 < 0) r1 += size
    const x = line[r0] * (1 - frac) + line[r1] * frac
    const y = rho * ((1 - damp) * x + damp * prev)
    prev = x
    const v = (i < excLen ? exc[i] : 0) + y
    line[w] = v
    if (++w === size) w = 0
    // DC blocker: a noise burst never sums to exactly zero over one period.
    dc = v - dcIn + 0.9985 * dc
    dcIn = v
    out[i] = dc
  }
  return out
}

/** Wooden soundboard: a few fixed resonances, tuned a little apart per channel. */
export function soundboard(src: Float32Array, ch: Ch, dry = 0.55): Gen {
  // The two channels are two microphones over different parts of the board.
  const res = (
    ch
      ? [
          { hz: 204, q: 5, g: 0.62 },
          { hz: 351, q: 6, g: 0.5 },
          { hz: 548, q: 7, g: 0.4 },
          { hz: 1180, q: 6, g: 0.3 },
          { hz: 2420, q: 4, g: 0.16 },
        ]
      : [
          { hz: 172, q: 5, g: 0.62 },
          { hz: 296, q: 6, g: 0.5 },
          { hz: 655, q: 7, g: 0.4 },
          { hz: 960, q: 6, g: 0.3 },
          { hz: 1930, q: 4, g: 0.16 },
        ]
  ).map((r) => ({ f: svf(r.q), hz: r.hz, g: r.g }))
  let i = 0
  return () => {
    const x = i < src.length ? src[i] : 0
    i++
    let v = x * dry
    for (const r of res) {
      r.f.run(x, r.hz)
      v += r.f.bp * r.g
    }
    return v
  }
}

// ---- rendering
export type RenderOpts = {
  loud?: number // level of the loudest 100 ms, dB RMS (default -12). This is what sets the mix.
  drive?: number // tanh saturation before the final gain; adds density to impacts
  width?: number // 0 = mono, 1 = the two channels exactly as generated (default 0.7)
  loop?: boolean // cross-fade the tail into the head for a seamless loop
  fadeOut?: number // seconds, default 12 ms
}

const CEILING = 0.95
const KNEE = 0.7

/** RMS of the loudest 100 ms across both channels. */
export function loudest(l: Float32Array, r: Float32Array, sr = SR) {
  const n = l.length
  const win = Math.min(n, Math.round(sr * 0.1))
  let acc = 0
  let best = 0
  for (let i = 0; i < n; i++) {
    acc += (l[i] * l[i] + r[i] * r[i]) / 2
    if (i >= win) acc -= (l[i - win] * l[i - win] + r[i - win] * r[i - win]) / 2
    if (i >= win - 1 && acc > best) best = acc
  }
  return Math.sqrt(best / win)
}

export function render(seconds: number, make: (ch: Ch) => Gen, o: RenderOpts = {}): Pcm {
  let len = Math.max(256, Math.round(seconds * SR))
  let chans = [new Float32Array(len), new Float32Array(len)]
  for (let c = 0; c < 2; c++) {
    const gen = make(c as Ch)
    const d = chans[c]
    for (let i = 0; i < len; i++) {
      const v = gen(i / SR)
      if (!Number.isFinite(v)) throw new Error(`Invalid PCM at channel ${c}, sample ${i}`)
      d[i] = v
    }
  }

  if (o.loop) {
    const xf = Math.max(256, Math.floor(len * 0.06))
    chans = chans.map((d) => {
      for (let i = 0; i < xf; i++) {
        const u = i / xf
        d[i] = d[i] * Math.sin(u * Math.PI * 0.5) + d[len - xf + i] * Math.cos(u * Math.PI * 0.5)
      }
      return d.slice(0, len - xf)
    })
    len -= xf
  } else {
    const fin = Math.min(Math.round(SR * 0.0004), len >> 3)
    const fout = Math.min(Math.round(SR * (o.fadeOut ?? 0.012)), len >> 2)
    for (const d of chans) {
      for (let i = 0; i < fin; i++) d[i] *= i / fin
      for (let i = 0; i < fout; i++) d[len - 1 - i] *= i / fout
    }
  }
  const [l, r] = chans

  // Nothing below 30 Hz reaches a speaker; left in, it only eats headroom.
  const hp = Math.exp((-TAU * 30) / SR)
  for (const d of chans) {
    let y = 0
    let x1 = 0
    for (let i = 0; i < len; i++) {
      y = hp * (y + d[i] - x1)
      x1 = d[i]
      d[i] = y
    }
  }

  let peak = 0
  for (const d of chans) for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]))
  if (peak < 1e-9) return { l, r, sr: SR }

  // Saturate against the sound's own peak, then narrow: fully independent
  // channels sound hollow on headphones, so some of the side signal is folded in.
  const drive = o.drive ?? 0
  const norm = drive > 0 ? 1 / Math.tanh(drive) : 1
  const w = o.width ?? 0.7
  for (let i = 0; i < len; i++) {
    let a = l[i] / peak
    let b = r[i] / peak
    if (drive > 0) {
      a = Math.tanh(a * drive) * norm
      b = Math.tanh(b * drive) * norm
    }
    const mid = (a + b) / 2
    const side = ((a - b) / 2) * w
    l[i] = mid + side
    r[i] = mid - side
  }

  // Set the level by loudness, not by peak, then round off whatever pokes above the ceiling.
  const gain = 10 ** ((o.loud ?? -12) / 20) / Math.max(1e-9, loudest(l, r))
  const room = CEILING - KNEE
  for (const d of chans) {
    for (let i = 0; i < len; i++) {
      const x = d[i] * gain
      const m = Math.abs(x)
      d[i] = m <= KNEE ? x : Math.sign(x) * (KNEE + room * Math.tanh((m - KNEE) / room))
    }
  }
  return { l, r, sr: SR }
}

/**
 * Impulse response for the shared reverb send: an open stone court, about 1.5 s.
 * A ConvolverNode only accepts a buffer at the context's own rate, hence `sr`.
 */
export function reverbIR(sr: number = SR, seconds = 1.8, seed = 0x51f15e): Pcm {
  const len = Math.round(seconds * sr)
  const make = (c: number) => {
    const d = new Float32Array(len)
    const rnd = makeRng(seed + c * 7919)
    // Early reflections: a handful of walls, different for each ear.
    for (let k = 0; k < 11; k++) {
      const t = 0.011 + 0.07 * Math.abs(rnd()) ** 1.3
      const i = Math.round(t * sr)
      d[i] += rnd() * 0.7 * Math.exp(-t * 18)
    }
    // Late field: noise whose top end dies first, like air and stone absorb it.
    const lowCut = Math.exp((-TAU * 190) / sr)
    let lp = 0
    let hp = 0
    let hpIn = 0
    for (let i = Math.round(0.018 * sr); i < len; i++) {
      const t = i / sr
      const cut = glide(9000, 1400, t / seconds)
      const a = Math.exp((-TAU * cut) / sr)
      lp = lp * a + rnd() * (1 - a)
      hp = lp - hpIn + lowCut * hp // low cut around 190 Hz keeps the tail from muddying
      hpIn = lp
      d[i] += hp * Math.min(1, (t - 0.018) / 0.035) * Math.exp(-t * 4.4) * 1.6
    }
    const fade = Math.round(0.08 * sr)
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade
    return d
  }
  return { l: make(0), r: make(1), sr }
}
