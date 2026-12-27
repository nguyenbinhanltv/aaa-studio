// The fighter in brush strokes. Each stroke hangs on joints of the move (strike.ts), so any frame can be painted, for any eye:
// a straw hat, a scarf in vermilion, wide sleeves and trousers, a long blade.
import { Vector3 } from 'three'
import { pose, type Bone } from '../strike'
import { clamp, lerp } from '../world'
import type { Ink, Point, Stroke } from './ink'

const UP = new Vector3(0, 1, 0)
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const mix = (a: Vector3, b: Vector3, t: number) => a.clone().lerp(b, t)
const list = (p: Vector3): Point => [p.x, p.y, p.z]

export interface Fighter {
  /** The frame of the move. */
  f: number
  /** The point the strokes are composed for. */
  eye: Vector3
  /** Metres the whole figure stands to its left. */
  x?: number
  /** How much of the figure is painted, stroke after stroke, 0 to 1. */
  drawn?: number
  /** How far vermilion has run up the blade. */
  red?: number
  pale?: number
  /** Metres it counts as nearer than other ink. */
  lift?: number
  /** Seconds, for the cloth in the wind; how strong the wind blows. */
  time?: number
  wind?: number
  /** Without the sword. */
  bare?: boolean
}

/** Round a joint: where the bend starts, its middle, where it ends. */
function bend(a: Vector3, k: Vector3, b: Vector3, r: number) {
  const u = a.clone().sub(k),
    v = b.clone().sub(k),
    lu = u.length(),
    lv = v.length()
  u.normalize()
  v.normalize()
  const half = Math.acos(clamp(u.dot(v), -1, 1)) / 2,
    d = Math.min(Math.max(r / Math.tan(half), 0.07), lu * 0.62, lv * 0.62),
    rr = d * Math.tan(half)
  return [k.clone().addScaledVector(u, d), k.clone().addScaledVector(u.clone().add(v).normalize(), rr / Math.sin(half) - rr), k.clone().addScaledVector(v, d)]
}

const STROKES = 17

/** Paints the fighter: some 1,900 pieces. */
export function fighter(ink: Ink, { f, eye, x = 0, drawn = 1, red = 0, pale = 0, lift = 0, time = 0, wind = 1, bare = false }: Fighter) {
  const { at: raw, q } = pose(f),
    J = Object.fromEntries(Object.entries(raw).map(([k, p]) => [k, p.clone().setX(p.x + x)])) as typeof raw,
    dir = (bone: Bone, a: number, b: number, c: number) => V(a, b, c).applyQuaternion(q[bone]),
    look = J.hips.clone().sub(eye).normalize(),
    right = V().crossVectors(look, UP).normalize(),
    face = Math.sign(right.z) || 1,
    back = dir('chest', 0, 0, -1),
    front = dir('chest', 0, 0, 1),
    blade = J.tip.clone().sub(J.guard).normalize()
  /** Right, up and towards the eye. */
  const go = (p: Vector3, r: number, u: number, near = 0) => p.clone().addScaledVector(right, r).addScaledVector(UP, u).addScaledVector(look, -near)
  let order = 0
  const put = (o: Omit<Stroke, 'p'>, points: Vector3[]) => {
    const to = clamp((drawn * (STROKES + 4) - order++) / 4)
    ink.stroke({ halo: 0.0055, relief: 0.7, thin: 1, wobble: 0.03, n: 90, pale, ...o, to, bias: (o.bias ?? 0) + lift, p: points.map(list) })
  }
  ink.eye = list(eye)

  // the nape, the back, the hip and the whole right leg in one breath
  {
    const { hipR: H, kneeR: K, ankleR: A } = J,
      c = mix(J.hips, H, 0.5)
    put(
      { seed: 3, smooth: true, w: [0.026, 0.046, 0.094, 0.124, 0.12, 0.112, 0.114, 0.106, 0.092, 0.078, 0.06, 0.046], k: 0.32, dry: [0, 0, 0, 0.05, 0.16, 0.12, 0.12, 0.2, 0.28, 0.38, 0.54, 0.72], relief: [0.3, 0.35, 0.5, 0.65, 0.7, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 1], split: 0.22, bias: 0.02, n: 230, head: [1.6, 0.5, 0], tail: [0.4, 0.6, 0.3] },
      [mix(J.neck, J.head, 0.8).addScaledVector(back, 0.02), mix(J.neck, J.head, 0.1).addScaledVector(back, 0.025), mix(J.neck, J.chest, 0.5).addScaledVector(back, 0.03), J.chest.clone().addScaledVector(back, 0.03), mix(J.chest, J.spine, 0.9).addScaledVector(back, 0.02), c, mix(c, K, 0.3), ...bend(H, K, A, 0.17), mix(K, A, 0.72), mix(K, A, 1.12)],
    )
  }
  // the left leg under wide cloth, torn where it ends; the coat that flies behind
  {
    const { hipL: H, kneeL: K, ankleL: A } = J
    put({ seed: 7, smooth: true, w: [0.045, 0.094, 0.108, 0.104, 0.092, 0.076, 0.056], k: 0.3, dry: [0, 0.03, 0.1, 0.2, 0.3, 0.5, 0.7], relief: [0.3, 0.5, 0.7, 0.8, 0.9, 0.95, 1], split: 0.2, bias: -0.04, n: 160, head: [1.1, 0.5, 0.3], tail: [0.4, 0.6, -0.2] }, [go(mix(H, J.hips, 0.4), 0, 0.09), mix(H, K, 0.16), ...bend(H, K, A, 0.17), mix(K, A, 0.78), mix(K, A, 1.12)])
    const s = (i: number) => Math.sin(time * 5 - i * 0.9) * 0.018 * i * wind,
      hip = J.hips.clone().addScaledVector(dir('hips', 0, 0, -1), 0.02)
    put(
      { seed: 8, w: [0.04, 0.074, 0.08, 0.058, 0.03, 0.003], k: 0.25, dry: [0, 0.1, 0.26, 0.44, 0.6, 0.75], relief: [0.4, 0.6, 0.8, 0.9, 1, 1], split: 0.2, bias: -0.02, n: 100, head: [1.2, 0.5, 0.2] },
      ([[-0.02, 0.06], [-0.07, -0.05], [-0.15, -0.17], [-0.27, -0.27], [-0.4, -0.32], [-0.52, -0.31]] as const).map(([z, y], i) => hip.clone().add(V(0, y - (1 - wind) * 0.05 * i + s(i), z * lerp(0.6, 1, wind)))),
    )
  }
  // the lapel, across the chest
  put({ seed: 4, w: [0.03, 0.058, 0.056, 0.036, 0.006], dry: [0.05, 0.16, 0.34, 0.5, 0.65], bias: 0.12, n: 70, head: [1.1, 0.5, 0.4], tail: [2, 0.8, 0] }, [go(mix(J.shoulderL, J.neck, 0.35), 0, 0.03, 0.05), go(mix(J.shoulderL, J.chest, 0.45).addScaledVector(front, 0.05), 0, 0, 0.13), go(mix(J.chest, J.spine, 0.6).addScaledVector(front, 0.05), 0, 0, 0.15), go(mix(J.spine, J.hipR, 0.6), 0, 0, 0.14), go(J.hipR, 0, -0.06, 0.13)])
  // the arms: out of the neck, over the shoulder, a heavy sleeve that narrows to the wrist
  for (const s of ['L', 'R'] as const) {
    const S = J[`shoulder${s}`],
      E = J[`elbow${s}`],
      H = J[`hand${s}`],
      out = E.clone().sub(mix(S, H, 0.5)).normalize()
    put({ seed: s === 'R' ? 5 : 6, smooth: true, w: [0.022, 0.05, 0.068, 0.07, 0.056, 0.04, 0.03, 0.022], k: 0.4, dry: [0, 0, 0.05, 0.2, 0.34, 0.3, 0.12, 0], relief: [0.3, 0.35, 0.55, 0.75, 0.85, 0.75, 0.5, 0.4], bias: s === 'R' ? 0.16 : 0.05, n: 130, head: [1.4, 0.5, 0.2] }, [go(mix(J.neck, S, 0.3), 0, 0.05), go(mix(J.neck, S, 0.74), 0, 0.032), mix(S, E, 0.2).addScaledVector(out, 0.016), mix(S, E, 0.56).addScaledVector(out, 0.012), ...bend(S, E, H, 0.07).slice(1), mix(E, H, 0.72), H])
  }
  // the feet: down out of the cloth, pressed at the heel, drawn out over the toe
  for (const s of ['R', 'L'] as const) {
    const K = J[`knee${s}`],
      A = J[`ankle${s}`],
      P = J[`toe${s}`],
      o = P.clone().sub(A).setY(0).normalize(),
      sole = go(P.clone().sub(A).multiplyScalar(0.35).add(A), 0, -0.03),
      across = Math.abs(o.dot(right)),
      side = Math.sign(o.dot(right)) || face,
      // a foot that points at the eye is one short press to the side of it
      toe = across < 0.5 ? [go(sole, 0.022 * side, -0.012), go(sole, 0.05 * side, -0.016), go(sole, 0.09 * side, -0.014)] : [mix(sole, P, 0.7).setY(lerp(sole.y, P.y + 0.012, 0.75)), P.clone().addScaledVector(o, 0.05).setY(P.y + 0.012), P.clone().addScaledVector(o, 0.14).setY(P.y + 0.02)]
    put({ seed: s === 'R' ? 9 : 10, w: [0.022, 0.028, 0.034, 0.034, 0.028, 0.02, 0.003], k: 0.55, dry: [1, 0.5, 0.06, 0, 0.04, 0.2, 0.4], relief: [0.9, 0.7, 0.3, 0.2, 0.35, 0.6, 0.8], bias: -0.08, head: [4, 1, 0], tail: [1.6, 0.7, 0] }, [mix(K, A, 0.5), mix(K, A, 0.8), go(A, 0, -0.018).addScaledVector(o, 0.004), sole, ...toe])
  }
  // the sash and its tail
  const hy = go(J.hips, 0, 0.055)
  put({ seed: 11, w: [0.026, 0.044, 0.042, 0.032, 0.02, 0.002], dry: [0, 0, 0.1, 0.32, 0.52, 0.7], relief: [0.3, 0.4, 0.6, 0.8, 0.9, 0.9], split: 0.1, bias: 0.2 }, [go(hy, 0.12 * face, 0.012, 0.12), go(hy, 0.02 * face, -0.012, 0.16), go(hy, -0.1 * face, 0, 0.13), go(hy, -0.17 * face, -0.05, 0.1), go(hy, -0.23 * face, -0.12, 0.08), go(hy, -0.27 * face, -0.2, 0.07)])
  // the face, a dab under the hat; the hat, one press along its brim that is widest under the crown
  {
    const up = J.crown.clone().sub(J.neck).normalize(),
      ahead = V().crossVectors(look, up).normalize().multiplyScalar(face),
      h = (a: number, b: number, near = 0) => mix(J.head, J.crown, 0.46).addScaledVector(ahead, a).addScaledVector(up, b).addScaledVector(look, -near)
    put({ seed: 1, smooth: true, w: [0.05, 0.08, 0.078, 0.05, 0.012], k: 0.85, thin: 1.45, relief: [0.1, 0.15, 0.3, 0.6, 0.8], dry: [0, 0, 0.05, 0.2, 0.45], bias: 0.1, n: 70, head: [1.1, 0.5, 0.1], tail: [1.3, 0.8, 0.2], halo: 0.004 }, [h(-0.02, 0.08), h(-0.012, 0.02), h(0.012, -0.05), h(0.038, -0.105), h(0.054, -0.135)])
    const R = 0.285,
      brim = [-1, -0.74, -0.44, -0.16, 0, 0.16, 0.44, 0.74, 1],
      half = [0.003, 0.026, 0.056, 0.084, 0.094, 0.084, 0.056, 0.026, 0.003]
    put({ seed: 21, w: half, k: 0.5, thin: 1.2, dry: [0.3, 0.12, 0, 0, 0, 0.04, 0.14, 0.26, 0.4], relief: [0.9, 0.8, 0.6, 0.5, 0.5, 0.55, 0.7, 0.85, 0.95], bias: 0.3, n: 110, wobble: 0.015, hair: 0.09, head: [0.5, 0.5, 0], tail: [0.5, 0.5, 0], halo: 0.007 }, brim.map((s, i) => h(s * R + 0.012, 0.062 + half[i] - 0.022 * s * s, 0.04)))
  }
  // the scarf: once round the neck, and two tails in the wind
  {
    const n = mix(J.neck, J.head, 0.35),
      r = { red: 1, thin: 0.9, relief: [0.3, 0.4, 0.6, 0.8, 0.9, 1] } as const
    const tail = (seed: number, long: number, wide: number, drop: number, phase: number) =>
      put(
        { ...r, seed, w: [0.03 * wide, 0.05 * wide, 0.058 * wide, 0.056 * wide, 0.05 * wide, 0.03 * wide], k: 0.12, turn: [0, 24, -18, 26, -12, 20], dry: [0, 0.04, 0.12, 0.2, 0.34, 0.55], split: 0.16, bias: seed === 13 ? 0.02 : -0.03, n: 130, smooth: true, tail: [0.4, 0.5, 0.5] },
        [0, 0.12, 0.32, 0.56, 0.8, 1].map((s, i) => n.clone().add(V((i - 2) * 0.02 * (seed - 13), drop * s * s + 0.03 * i - (1 - wind) * 0.5 * s + Math.sin(time * 4.2 - i * 1.15 + phase) * 0.05 * s * 2 * (0.4 + wind * 0.6), -0.06 - long * s * lerp(0.45, 1, wind)))),
      )
    tail(13, 0.92, 1, -0.1, 0)
    tail(14, 0.7, 0.8, -0.34, 1.7)
    put({ ...r, seed: 15, w: [0.034, 0.05, 0.05, 0.036, 0.02, 0.01], k: 0.6, dry: 0, bias: 0.24, n: 60, halo: 0.004 }, [go(n, -0.085 * face, 0.02, 0.05), go(n, -0.045 * face, -0.012, 0.1), go(n, 0.02 * face, -0.02, 0.11), go(n, 0.075 * face, 0.004, 0.08), go(n, 0.1 * face, 0.03, 0.05), go(n, 0.11 * face, 0.045, 0.03)])
  }
  if (bare) return
  // the hilt, the guard, the blade
  put({ seed: 12, w: [0.016, 0.0185, 0.016], k: 0.8, relief: 0.3, n: 30, bias: 0.2, halo: 0.005 }, [J.pommel, mix(J.pommel, J.guard, 0.5), J.guard])
  const gx = V().crossVectors(blade, look).normalize(),
    arch = gx.clone().multiplyScalar(0.038)
  put({ seed: 16, w: [0.01, 0.0145, 0.01], k: 0.8, relief: 0.15, n: 24, bias: 0.22, halo: 0.005 }, [J.guard.clone().addScaledVector(gx, -0.05), J.guard, J.guard.clone().addScaledVector(gx, 0.05)])
  put({ seed: 17, w: [0.019, 0.022, 0.021, 0.019, 0.015, 0.001], k: 0.35, relief: 0.2, thin: 0.4, red: red ? [0, 0, 0, Math.max(0, red - 0.5) * 2, red, red] : 0, bias: 0.18, head: [0.5, 0.5, 0], tail: [0.2, 1, 0], wobble: 0.004, halo: 0.005 }, [J.guard, mix(J.guard, J.tip, 0.2).addScaledVector(arch, 0.55), mix(J.guard, J.tip, 0.5).add(arch), mix(J.guard, J.tip, 0.76).addScaledVector(arch, 0.8), mix(J.guard, J.tip, 0.93).addScaledVector(arch, 0.32), J.tip])
}
