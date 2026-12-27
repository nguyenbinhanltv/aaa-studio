// The red strokes of the strike. A sweep is a line of points with a width at each; `lay` writes one from a composition
// drawn in pixels, `sweep` paints it with the bristles and the drops that fly off it.
import { CatmullRomCurve3, PerspectiveCamera, Vector3, Vector4 } from 'three'
import { pose } from '../strike'
import { clamp, ease, lerp, place, type Shot, type View } from '../world'
import type { Ink, Point } from './ink'

export interface Sweep {
  p: Point[]
  w: number[]
  turn: number[]
  dry: number[]
  relief: number[]
}
/** Half as many numbers as a stroke has: x, y in pixels from the top left, metres from the eye, half the width in pixels, then turn, dryness, relief. */
export type Row = readonly [number, number, number, number, number, number, number]

const V = (p: Point) => new Vector3(...p)
const random = (n: number) => {
  const s = Math.sin(n * 91.345 + 47.853) * 47453.5453
  return s - Math.floor(s)
}

/** Points of a picture of `width` by `height` seen from `shot`, as points of the world; and metres in a pixel at a distance. */
export function board(shot: Shot, width: number, height: number) {
  const camera = new PerspectiveCamera()
  place(camera, shot, { width, height, tall: height > width, lean: [0, 0], side: new Vector4() } as unknown as View)
  const one = Math.tan((camera.fov * Math.PI) / 360) / (height / 2),
    dx = (shot.x ?? 0) * width,
    dy = (shot.y ?? 0) * height
  return {
    eye: camera.position.clone(),
    size: (z: number) => z * one,
    point: (x: number, y: number, z: number): Point => {
      const p = new Vector3((x - width / 2 - dx) * z * one, -(y - height / 2 + dy) * z * one, -z).applyMatrix4(camera.matrixWorld)
      return [p.x, p.y, p.z]
    },
  }
}

export function lay(on: ReturnType<typeof board>, rows: readonly Row[]): Sweep {
  return { p: rows.map(([x, y, z]) => on.point(x, y, z)), w: rows.map(([, , z, w]) => w * on.size(z)), turn: rows.map((r) => r[4]), dry: rows.map((r) => r[5]), relief: rows.map((r) => r[6]) }
}

const POINTS = 11
/** Frames a sweep takes. */
export const LASTS = 8.3
/** The sweep the blade itself leaves from the frame it starts on, a little inside the tip. */
export function wake(start = 7, wide = 1): Sweep {
  const at = Array.from({ length: POINTS }, (_, i) => i / (POINTS - 1))
  return {
    p: at.map((s) => {
      const { guard, tip } = pose(start + s * LASTS).at,
        p = guard.clone().lerp(tip, 0.8)
      return [p.x, p.y, p.z]
    }),
    w: at.map((s) => wide * lerp(0.03, 0.17, ease(0, 0.55, s)) * lerp(1, 0.75, ease(0.7, 1, s))),
    turn: at.map(() => 0),
    dry: at.map((s) => lerp(0.85, 0.12, ease(0, 0.6, s)) + 0.3 * ease(0.75, 1, s)),
    relief: at.map((s) => lerp(1, 0.45, s)),
  }
}

/** The same line with as many points as another has, so that one can become the other. */
export function even(a: Sweep, count = POINTS): Sweep {
  const curve = new CatmullRomCurve3(a.p.map(V), false, 'centripetal'),
    last = a.p.length - 1,
    at = Array.from({ length: count }, (_, i) => (i / (count - 1)) * last)
  const pick = (v: number[]) => at.map((s) => lerp(v[Math.floor(s)], v[Math.min(last, Math.floor(s) + 1)], s % 1))
  return { p: at.map((s) => curve.getPoint(s / last).toArray() as unknown as Point), w: pick(a.w), turn: pick(a.turn), dry: pick(a.dry), relief: pick(a.relief) }
}

export function between(a: Sweep, b: Sweep, k: number): Sweep {
  const mix = (x: number[], y: number[]) => x.map((v, i) => lerp(v, y[i], k))
  return { p: a.p.map((v, i) => mix([...v], [...b.p[i]]) as unknown as Point), w: mix(a.w, b.w), turn: mix(a.turn, b.turn), dry: mix(a.dry, b.dry), relief: mix(a.relief, b.relief) }
}

export interface Flight {
  /** The point it is composed for. */
  eye: Vector3
  /** The part that is painted. */
  from?: number
  to?: number
  red?: number
  pale?: number
  /** Metres it stands to the fighter's left. */
  x?: number
  /** Loose bristles and drops: how many, 0 to 1; how far they have flown, 0 to 1. */
  loose?: number
  flown?: number
  bias?: number
  n?: number
}

export function sweep(ink: Ink, s: Sweep, { eye, from = 0, to = 1, red = 1, pale = 0, x = 0, loose = 1, flown = 1, bias = 0, n = 420 }: Flight) {
  ink.eye = [eye.x, eye.y, eye.z]
  const p = x ? s.p.map(([a, b, c]): Point => [a + x, b, c]) : s.p,
    wide = Math.max(...s.w)
  ink.stroke({ p, w: s.w, k: 0.16, turn: s.turn, dry: s.dry, relief: s.relief, red, pale, thin: 1, seed: 8, n, halo: 0.006, wobble: 0.025, split: Math.min(1.7, wide * 4), hair: 0.2, smooth: true, bias, from, to })
  const count = loose * ink.fine
  if (to < 0.5 || count <= 0) return
  const curve = new CatmullRomCurve3(p.map(V), false, 'centripetal'),
    last = p.length - 1,
    wideAt = (t: number) => lerp(s.w[Math.floor(t * last)], s.w[Math.min(last, Math.floor(t * last) + 1)], (t * last) % 1),
    across = (q: Vector3, g: Vector3) => new Vector3().crossVectors(g, q.clone().sub(eye)).normalize()
  // the bristles that leave the brush
  for (let i = 0; i < 30 * count; i++) {
    const v = ((i * 0.618034) % 1) * 2 - 1,
      a = 0.42 + random(i + 50) * 0.3,
      b = Math.min(1, a + 0.16 + random(i + 90) * 0.3),
      points: Point[] = []
    for (let j = 0; j <= 7; j++) {
      const t = lerp(a, b, j / 7),
        q = curve.getPoint(t)
      points.push(q.addScaledVector(across(q, curve.getTangent(t)), v * wideAt(t) * (1 + (j / 7) ** 2 * 0.8)).toArray() as unknown as Point)
    }
    const w = (0.007 + random(i + 130) ** 2.4 * 0.026) * Math.min(1, wide * 2.2)
    ink.stroke({ p: points, w: [w * 0.15, w * 0.9, w, w * 0.7, w * 0.35, 0.0004], k: 0.6, red, pale, relief: 0.5, thin: 0.7, seed: 100 + i, n: 40, grain: 0.14, wobble: 0.12, bias: bias + 0.25 + i * 0.02, tail: [5, 1, 0], to: clamp((to - a) / (b - a)) })
  }
  // the drops: they leave the rim along the way the brush went, and hang where time stands still
  for (let i = 0; i < 36 * count; i++) {
    const t = 0.5 + random(i + 7) * 0.5
    if (t > to) continue
    const q = curve.getPoint(t),
      g = curve.getTangent(t),
      side = across(q, g),
      off = (random(i + 21) * 2 - 1) * 0.5,
      long = 0.012 + random(i + 33) ** 2 * 0.09,
      w = (0.006 + random(i + 44) ** 3 * 0.03) * Math.min(1, wide * 2.2),
      d = q.clone().sub(eye).normalize()
    q.addScaledVector(side, (off + Math.sign(off) * 0.14) * lerp(0.6, 1.15, flown) * Math.min(1, wide * 2)).addScaledVector(g, random(i + 3) * 0.3 * flown)
    q.y -= flown * flown * 0.05
    g.addScaledVector(side, off * 0.5)
    g.addScaledVector(d, -g.dot(d)).normalize()
    const r = w * 1.15,
      end = (k: number) => q.clone().addScaledVector(g, k).toArray() as unknown as Point
    ink.stroke({ p: [end(0), end(long * 0.5 + r), end(long + r * 2)], w: r, k: 0.95, red, pale, relief: 0.02, thin: 1.9, seed: i, n: 14, grain: 0.05, wobble: 0, tail: [1, 0.5, 0], head: [(long + r) / r, 1.25, 0], bias: bias + 0.3 })
  }
}
