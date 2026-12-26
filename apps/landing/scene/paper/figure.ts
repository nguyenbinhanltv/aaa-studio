// The fighter as flat shapes. Every part is a convex solid on the skeleton of strike.ts; the hull of its corners, seen from
// the lens of the cuts (world.ts, MEET), is its outline, and the union of the outlines is the hole a sheet of paper has.
// A sheet stands in the plane x = 0: u runs to the right along z, v up. Metres.
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three'
import { wake } from '../ink/sweep'
import { clamp, ease, lerp } from '../world'
import { HIT, LENGTH, SWORD, pose, type Joint, type Pose } from '../strike'

export type Point = [number, number]
/** An outline of the cut. `blade`: it belongs to the sword's edge or to the sweep, not to the body. */
export interface Outline {
  points: Point[]
  blade: boolean
}
type Turn = keyof Pose['q'] | 'drapeL' | 'drapeR'
type Seen = (p: Vector3) => Point

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const mod = (f: number) => ((f % LENGTH) + LENGTH) % LENGTH

/** The outline of points, without corners that say nothing. */
function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: Point[]) => {
    const h: Point[] = []
    for (const q of list) {
      while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-7) h.pop()
      h.push(q)
    }
    h.pop()
    return h
  }
  const h = [...half(p), ...half(p.reverse())]
  return h.filter((q, i) => Math.abs(turn(h[(i + h.length - 1) % h.length], q, h[(i + 1) % h.length])) > 1.5e-6)
}

const ring = (y: number, rx: number, rz = rx, x = 0, z = 0, n = 20, tilt = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    return V(x + rx * Math.cos(a), y + tilt * Math.sin(a), z + rz * Math.sin(a))
  })
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => V(x, y, z))))

/** The parts that never change shape: a limb hangs down from its joint, the trunk stands up from its joints. */
const PARTS: [Joint, Turn, Vector3[]][] = []
const part = (joint: Joint, turn: Turn, ...points: Vector3[][]) => PARTS.push([joint, turn, points.flat()])
part('hips', 'hips', ring(-0.08, 0.13, 0.105), ring(0.12, 0.115, 0.092))
part('hips', 'hips', ring(0.045, 0.134, 0.112), ring(0.098, 0.134, 0.112)) // the belt
part('spine', 'spine', ring(-0.02, 0.112, 0.088), ring(0.17, 0.125, 0.098))
part('chest', 'chest', ring(-0.02, 0.125, 0.098), ring(0.12, 0.17, 0.122), ring(0.225, 0.15, 0.1))
part('neck', 'neck', ring(-0.05, 0.108, 0.104), ring(0.005, 0.1, 0.098)) // the scarf's turns round the neck
part('neck', 'neck', ring(-0.01, 0.092, 0.09), ring(0.052, 0.084, 0.082))
part('head', 'head', ring(-0.03, 0.03, 0.04, 0, 0.055), ring(0.04, 0.066, 0.092, 0, 0.012), ring(0.17, 0.07, 0.085))
// the hat: a wide cone with a small knob
part('head', 'head', ring(0.112, 0.254, 0.254, 0, 0.026, 40), ring(0.126, 0.258, 0.258, 0, 0.027, 40), ring(0.178, 0.182, 0.182, 0, 0.024, 30))
part('head', 'head', ring(0.176, 0.182, 0.182, 0, 0.024, 30), ring(0.246, 0.098, 0.098, 0, 0.024, 24))
part('head', 'head', ring(0.244, 0.098, 0.098, 0, 0.024, 24), ring(0.3, 0.034, 0.034, 0, 0.024))
part('head', 'head', ring(0.295, 0.018, 0.018, 0, 0.024, 8), ring(0.33, 0.014, 0.014, 0, 0.026, 8))
// the skirt of plates: three tiers, each stepping out from under the last
part('hips', 'hips', ring(0.05, 0.14, 0.12), ring(-0.055, 0.186, 0.17))
part('hips', 'hips', ring(-0.035, 0.168, 0.152), ring(-0.135, 0.216, 0.2))
part('hips', 'hips', ring(-0.115, 0.194, 0.178), ring(-0.212, 0.238, 0.222))
for (const s of ['L', 'R'] as const) {
  const o = s === 'L' ? 1 : -1
  // wide trousers with a slanted hem, a thin greave, a pointed boot
  part(`hip${s}`, `thigh${s}`, ring(0.02, 0.085, 0.095), ring(-0.2, 0.086, 0.1), ring(-0.45, 0.07, 0.084))
  part(`knee${s}`, `drape${s}`, ring(0.05, 0.066, 0.08), ring(0, 0.074, 0.088), ring(-0.2, 0.088, 0.112, 0, -0.016, 26, 0.034))
  part(`knee${s}`, `shin${s}`, ring(-0.13, 0.05, 0.062), ring(-0.4, 0.035, 0.042))
  part(`ankle${s}`, `foot${s}`, box(-0.038, 0.038, -0.085, -0.058, -0.07, 0.12), box(-0.02, 0.02, -0.085, -0.07, 0.12, 0.2), box(-0.034, 0.034, -0.02, 0.03, -0.05, 0.035))
  // arms: sleeve, forearm guard with a flared elbow, glove
  part(`shoulder${s}`, `upperArm${s}`, ring(0.03, 0.052), ring(-0.285, 0.044))
  part(`elbow${s}`, `foreArm${s}`, ring(0.045, 0.044, 0.054), ring(-0.05, 0.056, 0.066), ring(-0.225, 0.036, 0.04))
  part(`hand${s}`, `foreArm${s}`, ring(0.03, 0.036, 0.04), ring(-0.045, 0.034, 0.042))
  // the shoulder plate: three lames
  for (let k = 0; k < 3; k++) {
    const x = o * (0.042 + 0.024 * k),
      y = 0.066 - 0.068 * k,
      z = 0.088 + 0.012 * k,
      lame = (x0: number, y0: number, z0: number) => [V(x + o * x0, y + y0, -z * z0), V(x + o * x0, y + y0, z * z0)]
    part(`shoulder${s}`, `upperArm${s}`, lame(-0.07, 0, 0.84), lame(0.018, 0.008, 0.78), lame(0.05, -0.084, 1), lame(-0.07, -0.084, 1))
  }
}

const WIDE = 0.029
const EDGE = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.86, 0.93, 0.955, 0.98, 1]
/** Half the blade's width along it, from the guard (0) to the tip (1). */
const thick = (s: number) => (s > 0.93 ? WIDE * 0.8 * Math.sqrt(Math.max(0, (1 - s) / 0.07)) : WIDE * (1 - 0.2 * s))

interface Tail {
  steps: number
  long: number
  lag: number
  wind: number
  lift: number
  sag: number
  wave: number
  turns: number
  phase: number
  width: number
  notch: number
}
const TAILS: Tail[] = [
  { steps: 28, long: 0.98, lag: 6, wind: 0.9, lift: 0.13, sag: 0.1, wave: 0.1, turns: 8.2, phase: 0.4, width: 0.056, notch: 0.07 },
  { steps: 20, long: 0.66, lag: 6, wind: 0.8, lift: -0.34, sag: 0.05, wave: 0.07, turns: 6.6, phase: 2.4, width: 0.045, notch: 0.055 },
]

/** The lens every cut of the page is seen through stands `far` metres from the sheet. */
export function drawn(far: number) {
  /** It follows the fighter, as the two meeting shots do. */
  const eye = (f: number) => clamp(pose(mod(f)).at.hips.z * 1.37 - 0.13, -0.3, 0.95)
  const seen = (f: number): Seen => {
    const z = eye(f)
    return (p) => [z + ((p.z - z) * far) / (far + p.x), 0.98 + ((p.y - 0.98) * far) / (far + p.x)]
  }

  /** The middle line of the blade: straight to the tip, a little full towards its edge. */
  function blade(f: number) {
    const p = pose(mod(f)),
      see = seen(f),
      up = V(0, 1, 0).applyQuaternion(p.q.sword),
      edge = V(0, 0, 1).applyQuaternion(p.q.sword)
    return (s: number) => see(p.at.guard.clone().addScaledVector(up, s * SWORD.blade).addScaledVector(edge, 0.06 * s * (1 - s)))
  }

  /** One tail of the scarf: it follows where the neck has been, carried back by the wind. */
  function tail(f: number, o: Tail): Outline {
    const nape = (g: number) => {
      const p = pose(mod(g))
      return seen(g)(p.at.neck.clone().add(V(0, 0.01, -0.07).applyQuaternion(p.q.chest)))
    }
    const line = [nape(f)],
      beat = (4 * Math.PI * f) / LENGTH,
      d = o.long / o.steps
    for (let k = 1; k <= o.steps; k++) {
      const s = k / o.steps,
        a = nape(f - o.lag * s),
        b = line[k - 1],
        x = line[0][0] + Math.min(0, a[0] - line[0][0]) - o.wind * s * o.long,
        y = lerp(line[0][1], a[1], 0.6) + o.lift * s * o.long - o.sag * s * s + o.wave * s ** 0.9 * Math.sin(s * o.turns + beat + o.phase),
        l = Math.hypot(x - b[0], y - b[1]) || 1
      line.push([b[0] + ((x - b[0]) / l) * d, b[1] + ((y - b[1]) / l) * d])
    }
    const n = o.steps,
      way = (k: number): Point => {
        const a = line[Math.max(0, k - 1)],
          b = line[Math.min(n, k + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      },
      half = (s: number) => o.width * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(0.62, s * 0.8))) * (0.9 + 0.1 * Math.sin(s * o.turns * 1.6 + beat + o.phase)),
      side = (k: number, by: number, on = 0): Point => {
        const t = way(k),
          h = half(k / n) * by
        return [line[k][0] - t[1] * h + t[0] * on, line[k][1] + t[0] * h + t[1] * on]
      },
      all = line.map((_, k) => k)
    // the end is cut to a swallow's tail
    return { blade: false, points: [...all.map((k) => side(k, 1)), side(n, 1, o.notch), line[n], side(n, -1, o.notch), ...all.reverse().map((k) => side(k, -1))] }
  }

  /**
   * The cut of one moment. The blade is cut as wide as it travels between `from` and `to`, as an animator would smear it.
   */
  function cut(f: number, from = f, to = f): Outline[] {
    const p = pose(mod(f)),
      see = seen(f),
      out: Outline[] = [],
      put = (points: Point[]) => {
        const h = hull(points)
        if (h.length > 2) out.push({ points: h, blade: false })
      }
    const drape = (s: 'L' | 'R') => {
      const yaw = new Euler().setFromQuaternion(p.q[`foot${s}`], 'YXZ').y
      return p.q[`shin${s}`].clone().slerp(new Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), 0.55)
    }
    const turns = { ...p.q, drapeL: drape('L'), drapeR: drape('R') }
    for (const [joint, turn, points] of PARTS) put(points.map((v) => see(v.clone().applyQuaternion(turns[turn]).add(p.at[joint]))))
    for (const o of TAILS) out.push(tail(f, o))
    // the sword: grip and guard, then the blade
    const local = (y: number, z: number, x = 0) => see(V(x, y, z).applyQuaternion(p.q.sword).add(p.at.grip))
    put([local(-0.215, -0.018), local(-0.215, 0.018), local(0.05, -0.018), local(0.05, 0.018), local(-0.215, 0, 0.012), local(0.05, 0, -0.012)])
    put([-0.066, 0.088].flatMap((z) => [0.044, 0.062].flatMap((y) => [local(y, z, 0.012), local(y, z, -0.012)])).concat([-0.034, 0.034].flatMap((x) => [local(0.044, 0.01, x), local(0.062, 0.01, x)])))
    const steel = (g: number) => {
      const l = blade(g),
        at = (s: number, o: number): Point => {
          const c = l(s),
            a = l(Math.max(0, s - 0.04)),
            b = l(Math.min(1, s + 0.04)),
            m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            h = thick(s) * o
          return [c[0] - ((b[1] - a[1]) / m) * h, c[1] + ((b[0] - a[0]) / m) * h]
        }
      out.push({ blade: true, points: [...EDGE.map((s) => at(s, 1)), ...EDGE.slice(0, -1).reverse().map((s) => at(s, -1))] })
    }
    /** What the blade passes over on its way, as one outline. */
    const sweep = (a: number, b: number) => {
      const p0 = blade(a)(1),
        p1 = blade(b)(1),
        n = clamp(Math.ceil(Math.max(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.05, (b - a) * 8)), 2, 30),
        rays = Array.from({ length: n + 1 }, (_, i) => blade(lerp(a, b, i / n))),
        along = [0, 0.25, 0.5, 0.75, 1].map((k) => (r: (typeof rays)[number]) => r(lerp(0.03, 1, k)))
      out.push({ blade: true, points: [...along.map((at) => at(rays[0])), ...rays.slice(1, -1).map((r) => r(1)), ...along.reverse().map((at) => at(rays[n])), ...rays.slice(1, -1).reverse().map((r) => r(0.03))] })
    }
    steel(f)
    if (to - from > 1e-3) {
      steel(from)
      steel(to)
      sweep(from, to)
    }
    return out
  }
  return { cut, seen }
}

/** Where the brush leaves the paper in the ink: the rest of its way is loose bristles. */
const END = 0.95

/** The hit with the sweep of the ink (ink/sweep.ts) as one more outline, so that the red has one shape in both materials:
 *  pointed where it starts, cut slantwise where it ends. `from`: the part of it that is left out, for the page's words.
 *  The blade ends in the red. */
export function swept({ cut, seen }: ReturnType<typeof drawn>, from: number): { body: Outline[]; sweep: Outline } {
  const { p, w } = wake(),
    see = seen(HIT),
    curve = new CatmullRomCurve3(p.map((x) => V(...x)), false, 'centripetal'),
    n = 48,
    line = Array.from({ length: n + 1 }, (_, k) => see(curve.getPoint(lerp(from, END, k / n)))),
    [gu, gv] = see(pose(HIT).at.guard),
    side = (k: number, by: number, on = 0): Point => {
      const a = line[Math.max(0, k - 1)],
        b = line[Math.min(n, k + 1)],
        m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        at = lerp(from, END, k / n) * (w.length - 1),
        i = Math.floor(at),
        half = lerp(w[i], w[Math.min(w.length - 1, i + 1)], at - i) * by * ease(-0.02, 0.1 + from, k / n),
        t = [(b[0] - a[0]) / m, (b[1] - a[1]) / m]
      return [line[k][0] - t[1] * half + t[0] * on, line[k][1] + t[0] * half + t[1] * on]
    },
    all = line.map((_, k) => k)
  const short = ([a, b]: Point): Point => [lerp(gu, a, 0.94), lerp(gv, b, 0.94)]
  return {
    body: cut(HIT).map((o) => (o.blade ? { ...o, points: o.points.map(short) } : o)),
    sweep: { blade: true, points: [...all.map((k) => side(k, 1, k === n ? 0.12 : 0)), ...all.reverse().map((k) => side(k, -1))] },
  }
}
