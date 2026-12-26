// The fighter as a kit: 34 rigid parts, each a moulded piece with folded planes, open panel lines and dark joints, modelled
// round its own joint (strike.ts says how the axes lie), and where each part belongs in a pose of the move, in a neutral
// stand and between the two. Metres.
import { CatmullRomCurve3, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { BONES, type Bone, type Joint, type Pose } from '../strike'
import { clamp, ease, lerp } from '../world'
import { ball, both, inset, join, lathe, rod, sheet, solid, split, steps, taper, Shape, type P } from './solids'

/** The plastics: white armour, dark joints, the blade, vermilion, grey metal, the card of the box. */
export const WHITE = 0
export const DARK = 1
const BLADE = 2
const RED = 3
const GREY = 4
export const CARD = 5

/** The first ones also lie in the box, still in their frame. */
export const PARTS = ['sword', 'hat', 'breast', 'back', 'shoulderL', 'shoulderR', 'thighL', 'thighR', 'shinL', 'shinR', 'upperArmL', 'upperArmR', 'foreArmL', 'foreArmR', 'footL', 'footR', 'head', 'neck', 'scarf', 'core', 'waist', 'hips', 'skirtFL', 'skirtFR', 'skirtSL', 'skirtSR', 'skirtBL', 'skirtBR', 'handL', 'handR', 'kneeL', 'kneeR', 'tailA', 'tailB'] as const
export type Part = (typeof PARTS)[number]
export const BOXED = 17
/** The two tails of the scarf come last: the wind moves them (shaders.ts). */
export const TAILS = PARTS.length - 2

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const SIDES = ['L', 'R'] as const

/** The shape of one part. `low` has fewer sides and no hidden pieces. */
export function shapeOf(part: Part, low: boolean): Shape {
  const left = part.endsWith('L'),
    right = part.endsWith('R')
  if (right && part !== 'shoulderR') return shapeOf(part.replace(/R$/, 'L') as Part, low).mirrored()
  return SHAPES[left && part !== 'shoulderL' ? part.slice(0, -1) : part](low)
}

const round = (low: boolean, n: number) => (low ? Math.max(8, Math.round(n * 0.55)) : n)
/** A plate with panel lines: the solid is cut by planes and a dark core shows in the gaps. */
function armour(points: P[], cuts: [P, number][] = [], r = 0.006, gap = 0.005, sink = 0.007) {
  let list: (readonly (P | Vector3)[])[] = [points]
  for (const [n, d] of cuts) list = list.flatMap((p) => split(p, n, d, gap))
  const out = list.map((p) => solid(p, r))
  if (cuts.length) out.push(solid(inset(points, sink), 0, DARK))
  return join(out)
}
/** A folded slab from a to b (x, y), its ridge along the middle; wa and wb are half its width. */
function slab(a: [number, number], b: [number, number], wa: number, wb: number, tip = 0.012) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    o = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    n = [-o[1], o[0]],
    at = (p: readonly number[], h: number, z: number, more = 0): P => [p[0] + n[0] * h + o[0] * more, p[1] + n[1] * h + o[1] * more, z]
  return solid([at(a, 0, wa), at(a, 0, -wa), at(b, 0, wb), at(b, 0, -wb), at(a, 0.013, wa), at(a, 0.013, -wa), at(b, 0.013, wb), at(b, 0.013, -wb), at(a, 0.025, 0), at(b, 0.027, 0, tip), at(b, 0, 0, tip)], 0.0045)
}
/** A skirt plate: three scales, the lower one always outside. */
const skirt = (w: number, low: boolean) =>
  join(
    [0, 1, 2].map((i) => {
      const a = (w + i * 0.014) / 2,
        b = (w + (i + 1) * 0.014 + 0.004) / 2,
        t = 0.014 - i * 0.092,
        l = t - 0.104,
        z = 0.002 + i * 0.0085,
        point = i === 2 ? 0.026 : 0.007
      return armour([...both([[a, t, z + 0.011], [b, l, z + 0.013], [a, t, z], [b, l, z + 0.002]]), [0, t, z + 0.021], [0, l - point, z + 0.024], [0, l - point, z + 0.004]], i === 2 ? [[[0, 1, 0], l + 0.02]] : [], 0.0035, 0.004, 0.004)
    }),
    low ? [] : rod([-w * 0.42, 0.012, 0.004], [w * 0.42, 0.012, 0.004], 0.0085, 0.0085, 10, DARK),
  )
/** The blade: a long flat and one edge, bent a little towards it as the ink bends it, its tip cut slanting. */
function blade(pieces: number) {
  const out = new Shape(),
    rows = steps(pieces).map((s) => {
      const y = 0.055 + s * 0.98,
        z = 0.032 * Math.sin(Math.PI * Math.min(1, s * 1.05)) ** 0.9,
        tip = clamp((s - 0.86) / 0.14)
      return [[0.0065, -0.021], [0.0085, 0], [0.0012, 0.026]].map(([x, d]) => V(x * (1 - tip * 0.85), y, z + lerp(d, -0.019, tip)))
    }),
    other = (p: Vector3) => V(-p.x, p.y, p.z)
  for (let k = 0; k < pieces; k++) {
    const [a, b] = [rows[k], rows[k + 1]]
    for (const [p, q, r, s] of [[a[1], a[0], b[0], b[1]], [a[2], a[1], b[1], b[2]], [other(a[0]), other(a[1]), other(b[1]), other(b[0])], [other(a[1]), other(a[2]), other(b[2]), other(b[1])], [a[0], other(a[0]), other(b[0]), b[0]], [other(a[2]), a[2], b[2], other(b[2])]]) {
      const n = V().crossVectors(q.clone().sub(p), s.clone().sub(p)).normalize()
      out.quad(out.put(p, n, BLADE), out.put(q, n, BLADE), out.put(r, n, BLADE), out.put(s, n, BLADE))
    }
  }
  return out
}
/** A tail of the scarf, flying to -z from the neck, along the line the ink gives it (ink/figure.ts). */
function tail(long: number, wide: number, drop: number, aside: number, low: boolean) {
  const at = [0, 0.12, 0.32, 0.56, 0.8, 1],
    line = new CatmullRomCurve3(at.map((s, i) => V((i - 2) * 0.02 * aside + 0.012 * aside, drop * s * s + 0.03 * i, -0.05 - long * s)), false, 'centripetal'),
    half = [0.034, 0.05, 0.058, 0.057, 0.054, 0.05],
    twist = [0.1, 0.42, -0.3, 0.5, -0.2, 0.4],
    pick = (a: number[], s: number) => {
      const k = Math.min(4, Math.floor(s * 5))
      return lerp(a[k], a[k + 1], ease(0, 1, s * 5 - k))
    },
    rows = new Map<number, [Vector3, Vector3, Vector3, number, number]>()
  const row = (s: number) => {
    let r = rows.get(s)
    if (!r) {
      const d = line.getTangent(s),
        up = V(0, 1, 0).addScaledVector(d, -d.y).normalize().applyAxisAngle(d, pick(twist, s) * -aside)
      r = [line.getPoint(s), up, V().crossVectors(d, up), pick(half, s) * wide, 0.012 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, s * 1.15 + 0.12)))]
      rows.set(s, r)
    }
    return r
  }
  return sheet(
    (u, v) => {
      const [p, up, n, w, fold] = row(Math.min(1, v * (1 - 0.13 * u)))
      return p.clone().addScaledVector(up, (1 - 2 * u) * w).addScaledVector(n, Math.sin((u * 2.4 + 0.15) * Math.PI) * fold)
    },
    steps(low ? 7 : 12),
    steps(low ? 16 : 30),
    0.012,
    { tone: RED },
  )
}

// prettier-ignore
const SHAPES: Record<string, (low: boolean) => Shape> = {
  // a wide cone folded from eight planes, a visor under it
  hat(low) {
    const folds = 8, wide = 0.278, high = 0.196, step = (2 * Math.PI) / folds
    const cone = (lift: number, from: number, to: number) => (u: number, v: number) => {
      const a = 2 * Math.PI * u, f = ((((a % step) + step) % step) - step / 2), poly = Math.cos(step / 2) / Math.cos(f), s = from + (to - from) * v,
        r = 0.014 + (wide - 0.014) * s * poly
      return V(Math.sin(a) * r, 0.146 + high * (1 - Math.min(1, s)) ** 1.18 + lift - 0.012 * Math.cos(2 * a) * s * s, Math.cos(a) * r)
    }
    const us = steps(folds * 2), brow: P[] = [...both([[0.084, 0.175, 0.02], [0.086, 0.118, 0.026], [0.06, 0.177, 0.08], [0.063, 0.114, 0.088], [0.05, 0.175, 0], [0.05, 0.122, 0]]), [0, 0.177, 0.104], [0, 0.103, 0.118]]
    return join(
      sheet(cone(0, 0, 1), us, low ? [0, 0.3, 0.65, 1] : [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.9, 1], 0.009, { close: true, folded: true }),
      sheet(cone(0.0005, 0.915, 1.018), us, [0, 1], 0.021, { close: true, folded: true, laid: true }),
      low ? [] : sheet(cone(-0.013, 0.02, 0.9), us, [0, 0.18, 0.4, 0.7, 1], 0.004, { close: true, folded: true, tone: DARK }),
      lathe([[0, 0.315], [0.024, 0.315], [0.024, 0.338], [0.016, 0.343], [0.016, 0.362], [0, 0.367]], round(low, 16), { tone: DARK, r: 0.004 }),
      lathe([[0, 0.285], [0.044, 0.285], [0.04, 0.327], [0, 0.331]], 8, { r: 0.003, flat: true }),
      solid(brow, 0.004),
    ).turn(6)
  },
  // dark, with a folded jaw guard; between brow and jaw runs the slit
  head: (low) => join(
    solid([...both([[0.05, 0.02, 0.05], [0.07, 0.07, 0.052], [0.072, 0.13, 0.045], [0.066, 0.13, -0.05], [0.066, 0.06, -0.055], [0.045, 0.01, -0.03], [0.04, 0.17, 0.02], [0.04, 0.17, -0.03]]), [0, 0.1, 0.092], [0, 0.03, 0.08], [0, 0.1, -0.085]], 0.01, DARK),
    armour([...both([[0.08, 0.074, 0.012], [0.058, 0.068, 0.078], [0.07, 0.025, 0.01], [0.04, 0, 0.07], [0.05, -0.002, 0.02]]), [0, 0.058, 0.112], [0, -0.034, 0.094], [0, -0.022, 0.05]], [[[1, 0, 0], 0]], 0.004, 0.0035),
    low ? [] : [1, -1].map((s) => rod([s * 0.071, 0.075, 0], [s * 0.086, 0.075, 0], 0.017, 0.015, 14, DARK, 0.002)),
  ),
  neck: (low) => join(rod([0, -0.03, 0], [0, 0.09, 0], 0.034, 0.03, round(low, 14), DARK), lathe([[0, 0.03], [0.042, 0.03], [0.042, 0.045], [0, 0.045]], round(low, 18), { tone: DARK, r: 0.004 })),
  // three folds round the neck and the knot
  scarf(low) {
    const fold = (r: number, y: number, h: number, t: number) => lathe([[r - t, y - h], [r, y - h * 0.9], [r + t * 0.5, y], [r - t * 0.1, y + h], [r - t, y + h * 0.9], [r - t, y - h]], round(low, 22), { squash: 0.96, r: 0.006, tone: RED })
    return join(fold(0.101, -0.034, 0.022, 0.03).turn(-5, 0, 4), fold(0.097, -0.002, 0.021, 0.03).turn(-13, 0, -5), fold(0.088, 0.03, 0.019, 0.026).turn(-8, 0, 6), solid(both([[0.05, 0.03, -0.075], [0.044, -0.035, -0.078], [0.036, 0.025, -0.112], [0.034, -0.025, -0.11]]), 0.01, RED))
  },
  tailA: (low) => tail(0.92, 1, -0.1, -1, low),
  tailB: (low) => tail(0.7, 0.8, -0.34, 1, low),
  breast: () => armour([...both([[0.142, 0.222, 0.042], [0.152, 0.14, 0.066], [0.088, -0.018, 0.058], [0.06, 0.243, 0.05], [0.146, 0.215, 0], [0.152, 0.13, 0], [0.092, -0.016, 0], [0.06, 0.24, 0]]), [0, 0.232, 0.07], [0, 0.14, 0.12], [0, -0.032, 0.086]], [[[0.809, -0.588, 0], -0.047]], 0.007, 0.007),
  back: (low) => join(
    armour([...both([[0.14, 0.222, -0.003], [0.15, 0.14, -0.003], [0.092, -0.014, -0.003], [0.06, 0.24, -0.012], [0.122, 0.2, -0.066], [0.12, 0.1, -0.082], [0.075, -0.012, -0.055]]), [0, 0.214, -0.082], [0, 0.1, -0.098], [0, -0.024, -0.06]], [[[0, 1, 0], 0.088]], 0.007),
    rod([0, 0.045, -0.06], [0, 0.045, -0.09], 0.024, 0.024, round(low, 18), DARK, 0.002),
  ),
  core: (low) => join(solid(taper(0.07, 0.045, -0.035, 0.115, 0.05, 0.235), 0.01, DARK), rod([-0.17, 0.19, 0], [0.17, 0.19, 0], 0.03, 0.03, round(low, 16), DARK, 0.004)),
  waist: (low) => join([[0, 0.082, 0.078], [0.046, 0.076, 0.072], [0.092, 0.073, 0.08], [0.137, 0.08, 0.086]].map(([y, a, b]) => lathe([[0, y - 0.018], [a, y - 0.018], [b, y + 0.025], [0, y + 0.025]], round(low, 18), { squash: 0.8, tone: DARK, r: 0.007 }))),
  hips: () => join(
    solid(both([[0.1, 0.055, 0.062], [0.1, 0.055, -0.062], [0.088, -0.045, 0.052], [0.088, -0.045, -0.052], [0.032, -0.1, 0.036], [0.032, -0.1, -0.036]]), 0.01, DARK),
    lathe([[0.09, 0.052], [0.127, 0.046], [0.133, 0.068], [0.126, 0.094], [0.09, 0.098], [0.09, 0.052]], 12, { squash: 0.82, spin: Math.PI / 12, tone: GREY, r: 0.004, flat: true }),
    solid(both([[0.026, 0.09, 0.1], [0.034, 0.064, 0.1], [0.02, 0.026, 0.1], [0.022, 0.086, 0.12], [0.028, 0.064, 0.122], [0.015, 0.032, 0.118]]), 0.004),
    solid(both([[0.012, 0.074, 0.115], [0.0145, 0.062, 0.115], [0.0075, 0.046, 0.115], [0.0105, 0.072, 0.126], [0.0125, 0.062, 0.127], [0.006, 0.048, 0.125]]), 0.002, DARK),
  ),
  skirtF: (low) => skirt(0.1, low),
  skirtS: (low) => skirt(0.112, low),
  skirtB: (low) => skirt(0.112, low),
  // one shoulder guard is larger than the other
  shoulderL: (low) => join(slab([-0.03, 0.058], [0.064, 0.044], 0.06, 0.09), slab([0.052, 0.045], [0.112, -0.028], 0.088, 0.106), slab([0.102, -0.018], [0.138, -0.112], 0.102, 0.112), slab([0.129, -0.1], [0.15, -0.2], 0.11, 0.096, 0.032), pins(low)),
  shoulderR: (low) => join(slab([-0.03, 0.056], [0.06, 0.042], 0.058, 0.082), slab([0.049, 0.043], [0.1, -0.028], 0.08, 0.094), slab([0.092, -0.018], [0.12, -0.106], 0.09, 0.082, 0.026), pins(low)).mirrored(),
  upperArm: (low) => join(ball(0.043, round(low, 18), DARK), rod([0, 0, 0], [0, -0.285, 0], 0.025, 0.024, round(low, 12), DARK), armour([...taper(0.04, 0.044, -0.062, 0.038, 0.042, -0.226), [0.05, -0.11, 0], [0.048, -0.2, 0], [0, -0.13, 0.054], [0, -0.13, -0.054]], [[[0, 1, 0], -0.192]], 0.007)),
  foreArm: (low) => join(
    rod([-0.034, 0, 0], [0.034, 0, 0], 0.034, 0.034, round(low, 20), DARK, 0.004),
    low ? [] : [1, -1].map((s) => rod([s * 0.031, 0, 0], [s * 0.041, 0, 0], 0.021, 0.019, 16, GREY, 0.002)),
    rod([0, 0, 0], [0, -0.25, 0], 0.022, 0.02, round(low, 12), DARK),
    low ? [] : ball(0.024, 14, DARK).at(0, -0.246, 0),
    armour([...taper(0.046, 0.05, -0.05, 0.034, 0.036, -0.218), [0.056, -0.085, 0], [0, -0.09, 0.062], [0, -0.09, -0.062]], [[[0, 1, 0.16], -0.186]], 0.007),
    // the elbow fin runs past the joint
    solid([[0.056, 0.075, -0.006], [0.062, 0, 0.03], [0.062, -0.01, -0.03], [0.054, -0.19, 0.018], [0.054, -0.19, -0.018], [0.047, -0.02, 0.026], [0.047, -0.03, -0.026], [0.04, -0.185, 0.016], [0.04, -0.185, -0.016], [0.07, -0.06, 0], [0.05, 0.05, -0.006]], 0.004),
  ),
  // the fist: x runs along the handle, y back to the elbow, z to the back of the hand
  hand: (low) => join(
    solid(taper(0.038, 0.026, -0.012, 0.03, 0.022, 0.046), 0.007, DARK),
    low ? solid(taper(0.04, 0.032, -0.036, 0.036, 0.03, 0.012), 0.004, DARK) : [-1.5, -0.5, 0.5, 1.5].map((i) => solid([-0.0092, 0.0092].flatMap((d): P[] => [[i * 0.0205 + d, -0.034, 0.02], [i * 0.0205 + d, -0.036, -0.02], [i * 0.0205 + d, 0.004, 0.032], [i * 0.0205 + d, 0.012, -0.034]]), 0.0045, DARK)),
    solid([[0.047, 0.026, -0.012], [0.047, -0.018, -0.026], [0.03, 0.03, -0.034], [0.034, -0.02, -0.04], [0.034, 0.02, -0.018], [0.05, 0, -0.034]], 0.004, DARK),
    solid([...both([[0.036, 0.004, 0.026], [0.03, 0.05, 0.026], [0.03, 0.01, 0.04], [0.022, 0.044, 0.034]])], 0.004),
  ),
  thigh: (low) => join(
    ball(0.052, round(low, 18), DARK),
    solid(taper(0.048, 0.052, -0.02, 0.036, 0.038, -0.43, 0, -0.002), 0.012, DARK),
    armour([...both([[0.064, -0.09, 0.034], [0.074, -0.13, -0.024], [0.06, -0.34, 0.032], [0.06, -0.33, -0.024], [0.046, -0.08, 0.066], [0.041, -0.365, 0.058], [0.05, -0.11, -0.058], [0.044, -0.31, -0.05]]), [0, -0.075, 0.09], [0, -0.38, 0.078]], [[[0, 1, 0.25], -0.265]], 0.007),
  ),
  knee: (low) => join(
    rod([-0.042, 0, -0.004], [0.042, 0, -0.004], 0.04, 0.04, round(low, 22), DARK, 0.005),
    low ? [] : [1, -1].map((s) => rod([s * 0.038, 0, -0.004], [s * 0.049, 0, -0.004], 0.025, 0.022, 18, GREY, 0.002)),
    solid([...both([[0.036, 0.045, 0.03], [0.044, 0, 0.034], [0.03, -0.05, 0.034], [0.026, 0.05, 0.052], [0.032, 0, 0.062], [0.02, -0.052, 0.056]]), [0, 0.068, 0.058], [0, 0, 0.082], [0, -0.072, 0.066]], 0.005),
  ),
  shin: (low) => join(
    solid(taper(0.034, 0.042, -0.035, 0.024, 0.027, -0.428, -0.006, -0.002), 0.01, DARK),
    low ? [] : [-0.13, -0.27].map((y) => solid(taper(0.043, 0.049, y - 0.011, 0.043, 0.049, y + 0.011, -0.004, -0.004), 0.004, GREY)),
    armour([...both([[0.06, -0.052, 0.022], [0.068, -0.1, -0.012], [0.05, -0.35, 0.004], [0.057, -0.385, 0.026], [0.042, -0.04, 0.06], [0.039, -0.39, 0.056], [0.046, -0.12, -0.05]]), [0, -0.03, 0.09], [0, -0.2, 0.086], [0, -0.408, 0.08]], [[[0.62, 1, 0.1], -0.285], [[0, 1, 0.3], -0.075]], 0.006),
  ),
  foot: (low) => join(
    ball(0.03, round(low, 16), DARK),
    solid([...both([[0.036, -0.076, -0.06], [0.028, -0.022, -0.052], [0.042, -0.076, 0.045], [0.034, -0.02, 0.026], [0.04, -0.076, 0.086], [0.028, -0.04, 0.082]]), [0, -0.03, 0.082], [0, -0.012, 0.04]], 0.007),
    solid([...both([[0.04, -0.076, 0.093], [0.03, -0.043, 0.09], [0.03, -0.076, 0.148]]), [0, -0.034, 0.092], [0, -0.07, 0.182], [0, -0.076, 0.18]], 0.006),
    solid([...both([[0.039, -0.086, -0.064], [0.039, -0.074, -0.062], [0.045, -0.086, 0.07], [0.044, -0.074, 0.07], [0.033, -0.086, 0.146], [0.032, -0.074, 0.146]]), [0, -0.086, 0.184], [0, -0.074, 0.182]], 0.003, DARK),
  ),
  // one edge, a long flat, a cut tip
  sword: (low) => join(
    blade(low ? 6 : 12),
    low ? [] : [solid(taper(0.0135, 0.031, 0.058, 0.0125, 0.03, 0.094, 0.004, 0.004), 0.002, GREY), ...Array.from({ length: 9 }, (_, i) => solid(taper(0.0145, 0.0205, -0.198 + i * 0.0268, 0.0145, 0.0205, -0.1755 + i * 0.0268), 0.004, DARK))],
    solid(low ? taper(0.0145, 0.0205, -0.2, 0.0145, 0.0205, 0.05) : taper(0.011, 0.017, -0.2, 0.011, 0.017, 0.05), 0.003, DARK),
    solid(both([0.044, 0.059].flatMap((y): P[] => [[0.012, y, 0.088], [0.012, y, -0.066], [0.036, y, 0.03], [0.032, y, -0.034]])), 0.003),
    solid(taper(0.014, 0.02, -0.222, 0.018, 0.025, -0.196), 0.004),
  ),
}
const pins = (low: boolean) => (low ? [] : [rod([0.004, 0.056, 0], [0.004, 0.02, 0], 0.014, 0.014, 12, DARK), ...[-1, 1].map((k) => rod([0.016, 0.066, k * 0.036], [0.018, 0.076, k * 0.036], 0.0075, 0.006, 10, DARK, 0.0015))])

// ---- where the parts belong

/** Where a part's joint is and how it is turned. */
interface Place {
  p: Vector3
  q: Quaternion
}
export type Places = Record<Part, Place>

const turn = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'))
/** The turn whose y is `y` and whose z is as near to `z` as that allows. */
function facing(y: Vector3, z: Vector3) {
  z.addScaledVector(y, -z.dot(y)).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V().crossVectors(y, z), y, z))
}

export function places({ at, q }: Pose): Places {
  const out = {} as Places,
    on = (part: Part, p: Vector3, r: Quaternion) => (out[part] = { p, q: r }),
    from = (base: Vector3, r: Quaternion, x: number, y: number, z: number) => V(x, y, z).applyQuaternion(r).add(base)
  on('hat', at.head, q.head)
  on('head', at.head, q.head)
  on('neck', at.neck, q.neck)
  const yaw = new Euler().setFromQuaternion(q.chest, 'YXZ').y,
    tails = at.neck.clone().lerp(at.head, 0.35)
  on('scarf', from(at.chest, q.chest, 0, 0.262, -0.002), turn(0, yaw * 0.4, 0).slerp(q.chest, 0.3))
  for (const part of ['tailA', 'tailB'] as const) on(part, tails, new Quaternion())
  for (const part of ['breast', 'back', 'core'] as const) on(part, at.chest, q.chest)
  on('waist', at.spine, q.spine)
  on('hips', at.hips, q.hips)
  on('sword', at.grip, q.sword)
  const blade = V(0, 1, 0).applyQuaternion(q.sword),
    still = q.hips.clone().invert()
  for (const s of SIDES) {
    const side = s === 'L' ? 1 : -1,
      elbow = at[`elbow${s}`],
      knee = at[`knee${s}`],
      hand = at[`hand${s}`]
    on(`upperArm${s}`, at[`shoulder${s}`], q[`upperArm${s}`])
    on(`foreArm${s}`, elbow, q[`foreArm${s}`])
    const x = blade.clone().multiplyScalar(-side),
      y = elbow.clone().sub(hand)
    y.addScaledVector(x, -y.dot(x)).normalize()
    on(`hand${s}`, hand, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, V().crossVectors(x, y))))
    // the guard follows the arm a part of the way
    const arm = V(0, -1, 0).applyQuaternion(q[`upperArm${s}`]).applyQuaternion(q.chest.clone().invert()),
      lift = Math.max(0, Math.atan2(arm.x * side, -arm.y)),
      swing = Math.atan2(arm.z, Math.max(0.2, -arm.y))
    on(`shoulder${s}`, at[`shoulder${s}`], q.chest.clone().multiply(turn(-swing * 0.4, 0, side * Math.min(0.95, 0.1 + lift * 0.55))))
    on(`thigh${s}`, at[`hip${s}`], q[`thigh${s}`])
    on(`shin${s}`, knee, q[`shin${s}`])
    on(`knee${s}`, knee, q[`thigh${s}`].clone().slerp(q[`shin${s}`], 0.45))
    on(`foot${s}`, at[`ankle${s}`], q[`foot${s}`])
    // the plates of the skirt give way to the thigh
    const d = knee.clone().sub(at[`hip${s}`]).normalize().applyQuaternion(still),
      ahead = Math.atan2(d.z, -d.y),
      wide = Math.atan2(d.x * side, -d.y),
      hinge = (part: Part, px: number, py: number, pz: number, ...by: Quaternion[]) => on(part, from(at.hips, q.hips, px, py, pz), by.reduce((r, k) => r.multiply(k), q.hips.clone()))
    hinge(`skirtF${s}`, side * 0.066, 0.05, 0.09, turn(0, side * 0.36, 0), turn(-Math.max(0.16, ahead + 0.1), 0, side * wide * 0.4))
    hinge(`skirtS${s}`, side * 0.118, 0.052, 0, turn(-ahead * 0.45, 0, 0), turn(0, side * Math.PI * 0.5, 0), turn(-Math.max(0.24, wide + 0.22), 0, 0))
    hinge(`skirtB${s}`, side * 0.06, 0.05, -0.088, turn(0, Math.PI - side * 0.34, 0), turn(-Math.max(0.34, 0.62 - ahead * 0.9), 0, 0))
  }
  return out
}

/** Bends a limb of a pose so that it ends in `to`, its middle towards `pole`. */
function bend(p: Pose, names: [Joint, Joint, Joint], bones: [Bone, Bone], long: [number, number], to: Vector3, pole: Vector3, back: number) {
  const from = p.at[names[0]],
    way = to.clone().sub(from).clampLength(0, (long[0] + long[1]) * 0.998),
    l = way.length()
  way.normalize()
  const x = (long[0] ** 2 - long[1] ** 2 + l * l) / (2 * l),
    side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(),
    mid = from.clone().addScaledVector(way, x).addScaledVector(side, Math.sqrt(Math.max(0, long[0] ** 2 - x * x))),
    end = from.clone().addScaledVector(way, l),
    bone = (a: Vector3, b: Vector3) => facing(a.clone().sub(b).normalize(), side.clone().multiplyScalar(back))
  p.at[names[1]] = mid
  p.at[names[2]] = end
  p.q[bones[0]] = bone(from, mid)
  p.q[bones[1]] = bone(mid, end)
}
const ARM: [number, number] = [BONES.upperArm, BONES.foreArm]
const LEG: [number, number] = [BONES.thigh, BONES.shin]
const arm = (p: Pose, s: 'L' | 'R', to: Vector3, pole: Vector3) => bend(p, [`shoulder${s}`, `elbow${s}`, `hand${s}`], [`upperArm${s}`, `foreArm${s}`], ARM, to, pole, -1)
const leg = (p: Pose, s: 'L' | 'R', to: Vector3, pole: Vector3) => bend(p, [`hip${s}`, `knee${s}`, `ankle${s}`], [`thigh${s}`, `shin${s}`], LEG, to, pole, 1)
/** Sets the joints of the trunk from the hips upwards. */
function trunk(p: Pose, hips: Vector3) {
  const { at, q } = p,
    up = (from: Vector3, by: number, turned: Quaternion) => V(0, by, 0).applyQuaternion(turned).add(from)
  at.hips = hips
  at.spine = up(hips, BONES.spine, q.hips)
  at.chest = up(at.spine, BONES.chest, q.spine)
  at.neck = up(at.chest, BONES.neck, q.chest)
  at.head = up(at.neck, BONES.head, q.neck)
  at.crown = up(at.head, BONES.crown, q.head)
  for (const s of SIDES) at[`hip${s}`] = V((s === 'L' ? 1 : -1) * BONES.hip[0], BONES.hip[1], 0).applyQuaternion(q.hips).add(hips)
}

/** The figure of a building sheet: upright, the arms down, the sword in its right hand. */
function upright(): Pose {
  const p = { at: {}, q: {} } as Pose
  for (const bone of ['hips', 'spine', 'chest', 'neck', 'head'] as const) p.q[bone] = new Quaternion()
  trunk(p, V(0, 0.985, 0))
  p.q.sword = facing(V(-0.1, -0.42, 0.9).normalize(), V(0, -0.9, -0.42))
  for (const s of SIDES) {
    const side = s === 'L' ? 1 : -1
    p.at[`shoulder${s}`] = p.at.chest.clone().add(V(side * 0.2, 0.18, 0))
    arm(p, s, p.at[`shoulder${s}`].clone().add(V(side * 0.075, -0.53, 0.05)), V(side * 0.3, 0, -1))
    leg(p, s, V(side * 0.105, BONES.ankle, -0.01), V(side * 0.12, 0, 1))
    p.q[`foot${s}`] = turn(0, side * 0.16, 0)
  }
  p.at.grip = p.at.handR
  return p
}
export const UPRIGHT = upright()

/** Between two poses, limb by limb: bones keep their length, one foot steps after the other. */
export function mixPoses(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a
  if (k >= 1) return b
  const p = { at: {}, q: {} } as Pose
  for (const bone of ['hips', 'spine', 'chest', 'neck', 'head', 'sword'] as const) p.q[bone] = a.q[bone].clone().slerp(b.q[bone], k)
  trunk(p, a.at.hips.clone().lerp(b.at.hips, k))
  const pole = (o: Pose, from: Joint, mid: Joint, to: Joint) => {
    const way = o.at[to].clone().sub(o.at[from]).normalize(),
      out = o.at[mid].clone().sub(o.at[from])
    return out.addScaledVector(way, -out.dot(way)).normalize()
  }
  const own = (o: Pose, s: 'L' | 'R') => o.at[`shoulder${s}`].clone().sub(o.at.chest).applyQuaternion(o.q.chest.clone().invert())
  for (const s of SIDES) {
    p.at[`shoulder${s}`] = own(a, s).lerp(own(b, s), k).applyQuaternion(p.q.chest).add(p.at.chest)
    arm(p, s, a.at[`hand${s}`].clone().lerp(b.at[`hand${s}`], k), pole(a, `shoulder${s}`, `elbow${s}`, `hand${s}`).lerp(pole(b, `shoulder${s}`, `elbow${s}`, `hand${s}`), k))
    const w = s === 'L' ? ease(0, 0.62, k) : ease(0.3, 0.95, k),
      ankle = a.at[`ankle${s}`].clone().lerp(b.at[`ankle${s}`], w)
    ankle.y += 0.075 * Math.sin(Math.PI * clamp(w))
    leg(p, s, ankle, pole(a, `hip${s}`, `knee${s}`, `ankle${s}`).lerp(pole(b, `hip${s}`, `knee${s}`, `ankle${s}`), w))
    p.q[`foot${s}`] = a.q[`foot${s}`].clone().slerp(b.q[`foot${s}`], w)
  }
  p.at.grip = p.at.handR
  return p
}
