import { ar, at, band, bell, dec, grainModes, kr, makeRng, modal, panSweep, thump, type Ch, type Gen } from './dsp'

// Hz, inverse decay time, coupling. Frequencies belong to the object, not to the strike.
const surfaces = {
  body: [[192, 29, .65], [337, 34, .9], [481, 42, .73], [813, 53, .4], [1540, 77, .24]],
  stone: [[224, 18, .74], [403, 22, .92], [682, 30, .77], [1264, 39, .55], [2410, 54, .3]],
  ice: [[486, 15, .4], [934, 20, .58], [1781, 24, .84], [3290, 35, .68], [5120, 53, .5]],
  steel: [[760, 12, .45], [1193, 9, .66], [2470, 16, .51], [3963, 24, .43], [6280, 32, .26]],
}

export function contact(surface: keyof typeof surfaces, seed: number, ch: Ch, durationMs: number): Gen {
  const random = makeRng(seed)
  const point = .38 + .23 * random()
  const grip = 1 + .22 * random()
  // Approximate the spectral envelope of a finite contact pulse. A longer
  // pulse excites fewer upper modes. Keep the initial force coherent in mono.
  const width = durationMs * .001 * (1 + random() * .13)
  const ring = modal(surfaces[surface].map(([hz, decay, weight], i) => ({
    hz, decay: decay * grip, at: width * .5,
    amp: weight * Math.sin(Math.PI * (i + 1) * point) / Math.sqrt(1 + (hz * width) ** 2),
    pan: random() * .16,
  })), ch)
  const skin = band(seed + 37, 1, Math.min(7400, 1.3 / width))
  const grit = band(seed + ch * 71, .88, 1480 + 310 * random())
  const friction = kr(t => ar(t, .002, 49) + .48 * ar(t - .009, .001, 89) + .28 * ar(t - .026, .002, 100))
  return t => {
    if (t > .48) return 0
    const force = t > width * 32 ? 0 : .34 * skin(t) * ar(t, width, .32 / width)
    return ring(t) + force + (t > .21 ? 0 : .21 * grit(t) * friction(t))
  }
}

// Three stations along a moving blade. The root displaces air, the narrow
// tip whistles later. Speed changes both the frequency and the stroke shape.
export function bladeAir(seed: number, ch: Ch, peak: number, top: number, dir: number): Gen {
  const end = peak * 2.24
  const speed = (t: number) => bell(t / end, .83)
  const n = seed + ch * 7919
  const root = band(n, .72, t => 115 + top * .085 * speed(t + peak * .19))
  const edge = band(n + 1, 1.32, t => 370 + top * .46 * speed(t + peak * .1))
  const tip = band(n + 2, 2.35, t => 580 + top * speed(t))
  const pan = panSweep(ch, -.62 * dir, .62 * dir, peak * 2)
  const env = kr(t => bell(t / end, 2.3) * (1.18 - .4 * t / end))
  return t => {
    const e = env(t)
    return e * pan(t) * (.48 * root(t) + .7 * edge(t) + .45 * e * tip(t))
  }
}

export function chain(seed: number, ch: Ch, recoil: number): Gen {
  return modal(grainModes({ seed, count: 9, t0: recoil, t1: recoil + .074,
    hz: [1360, 6750], decay: [47, 105], amp: [.065, .17], spread: .35 }), ch)
}

export function footstep(seed: number, ch: Ch, kind: 'step' | 'skid' | 'land'): Gen {
  const land = kind === 'land', skid = kind === 'skid'
  const random = makeRng(seed)
  const delay = (land ? .031 : .054) + random() * .013
  const heel = thump(land ? 138 : 177 + random() * 18, land ? 51 : 76, .06, land ? 17 : 38, 1.3)
  const floor = contact('stone', seed, ch, land ? .98 : 1.56)
  const toe = at(delay, contact('body', seed + 45, ch, 1.35))
  const sole = band(seed + 2 + ch, 1, t => 650 + 2040 * Math.exp(-14 * t))
  const fabric = band(seed + 11 + ch, .68, 1050)
  const drag = dec(skid ? 8 : 34)
  return t => (skid ? .18 : .64) * heel(t) + .49 * floor(t) + .33 * toe(t) +
    (skid ? .45 : .17) * sole(t) * drag(t) + .065 * fabric(t) * ar(t, delay, 18)
}
