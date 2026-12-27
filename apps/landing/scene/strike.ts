// The move of the front page: one original rising cut, written as key poses and solved with two-bone inverse kinematics.
// pose(f) is a pure function of the frame: any frame can be asked for in any order, forward and back. Ink, plastic and
// paper are three ways to draw it, so both sides of a cut show the same pose.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

/** 36 frames at 30 a second, a loop; the blade meets its target on frame 13. */
export const LENGTH = 36
export const HIT = 13
export const RATE = 30

type Triple = [number, number, number]
/** A foot: x, z, yaw, how high, and the heel (0 flat, 1 on the toes). */
type Foot = [number, number, number, number, number]
type Side = 'L' | 'R'
type Limb<K extends string> = `${K}${Side}`

export type Joint = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'crown' | 'grip' | 'guard' | 'tip' | 'pommel' | Limb<'shoulder' | 'elbow' | 'hand' | 'hip' | 'knee' | 'ankle' | 'toe'>
export type Bone = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'sword' | Limb<'upperArm' | 'foreArm' | 'thigh' | 'shin' | 'foot'>

export interface Pose {
  /** Joints, in metres. */
  at: Record<Joint, Vector3>
  /** The turn of each part. A limb is modelled hanging from its upper joint with its front to +z; the parts of the trunk
   *  stand up from theirs; the sword points up from the right hand, its edge to +z. */
  q: Record<Bone, Quaternion>
}

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const D = Math.PI / 180

export const BONES = { spine: 0.12, chest: 0.17, neck: 0.25, head: 0.08, crown: 0.24, shoulder: [0.19, 0.19], upperArm: 0.285, foreArm: 0.265, hip: [0.095, -0.03], thigh: 0.45, shin: 0.44, ankle: 0.085 }
export const SWORD = { grip: 0.27, hands: 0.16, blade: 0.98 }

interface Key {
  f: number
  /** Where the hips are; yaw, pitch (forward) and roll of the hips, of the chest; yaw and pitch of the head. */
  hips: Triple
  hip: Triple
  chest: Triple
  head: [number, number]
  /** The right hand; where the blade points; where its edge looks. */
  hand: Triple
  blade: Triple
  edge: Triple
  L: Foot
  R: Foot
}
// prettier-ignore
const KEYS: Key[] = [
  { f: 0, hips: [-0.04, 0.77, -0.05], hip: [-44, 10, 0], chest: [-64, 18, 4], head: [-8, 4], hand: [-0.34, 0.8, -0.2], blade: [-0.2, -0.3, -0.93], edge: [0, -0.94, 0.34], L: [0.15, 0.4, -8, 0, 0], R: [-0.2, -0.56, -64, 0, 0] },
  { f: 6, hips: [-0.1, 0.65, -0.2], hip: [-58, 16, -4], chest: [-94, 29, 9], head: [-4, 0], hand: [-0.42, 0.74, -0.4], blade: [-0.02, -0.08, -1], edge: [0, -1, 0.08], L: [0.15, 0.4, -8, 0, 0], R: [-0.2, -0.56, -64, 0, 0] },
  { f: 9.5, hips: [-0.04, 0.72, 0.18], hip: [-22, 18, 2], chest: [-60, 28, 7], head: [0, -2], hand: [-0.44, 0.62, 0.02], blade: [-0.46, -0.46, -0.76], edge: [-0.3, -0.72, 0.62], L: [0.15, 0.4, -6, 0, 0], R: [-0.18, 0.08, -28, 0.11, 0.8] },
  { f: 11.6, hips: [0, 0.73, 0.52], hip: [4, 14, 3], chest: [-22, 22, 2], head: [2, 0], hand: [-0.28, 0.72, 0.72], blade: [-0.7, -0.48, 0.52], edge: [0.35, 0.36, 0.86], L: [0.15, 0.4, -4, 0, 0.35], R: [-0.14, 0.86, -6, 0.08, -0.25] },
  { f: 13, hips: [0.02, 0.76, 0.68], hip: [20, 8, 3], chest: [8, 10, -4], head: [4, -2], hand: [-0.04, 1.02, 1.2], blade: [-0.2, 0.12, 0.97], edge: [0.55, 0.82, 0.02], L: [0.14, 0.41, 0, 0, 0.75], R: [-0.12, 1.06, 0, 0, 0] },
  { f: 14.6, hips: [0.04, 0.83, 0.75], hip: [34, 0, 1], chest: [38, -8, -10], head: [6, -8], hand: [0.24, 1.53, 1.1], blade: [0.5, 0.77, 0.4], edge: [0.6, 0.02, -0.8], L: [0.14, 0.44, 6, 0, 1], R: [-0.12, 1.06, 0, 0, 0] },
  { f: 17, hips: [0.06, 0.88, 0.8], hip: [44, -6, 0], chest: [64, -18, -13], head: [4, -12], hand: [0.36, 1.74, 0.84], blade: [0.74, 0.58, -0.34], edge: [0.2, -0.65, -0.73], L: [0.14, 0.48, 8, 0, 1.15], R: [-0.12, 1.06, 0, 0, 0] },
  { f: 22, hips: [0.06, 0.83, 0.77], hip: [40, -3, 0], chest: [58, -12, -10], head: [2, -8], hand: [0.34, 1.64, 0.86], blade: [0.7, 0.62, -0.36], edge: [0.22, -0.66, -0.71], L: [0.14, 0.48, 6, 0, 1.05], R: [-0.12, 1.06, 0, 0, 0] },
  { f: 27, hips: [0.02, 0.8, 0.44], hip: [8, 4, 0], chest: [6, 4, -2], head: [0, 0], hand: [0.02, 1.3, 0.82], blade: [0.1, 0.92, 0.38], edge: [0.1, -0.38, 0.92], L: [0.15, 0.42, 0, 0, 0.2], R: [-0.16, 0.4, -24, 0.09, 0.35] },
  { f: 31.5, hips: [-0.01, 0.79, 0.1], hip: [-30, 6, 0], chest: [-40, 10, 1], head: [-6, 2], hand: [-0.32, 1.02, 0.22], blade: [-0.66, 0.5, -0.56], edge: [-0.4, -0.86, -0.3], L: [0.15, 0.4, -6, 0, 0], R: [-0.2, -0.48, -58, 0.02, 0.5] },
]

const turn = (yaw: number, pitch: number, roll: number) => new Quaternion().setFromEuler(new Euler(pitch * D, yaw * D, roll * D, 'YXZ'))
/** The turn whose y is `y` and whose z is as near to `z` as that allows. */
function facing(y: Vector3, z: Vector3) {
  z.addScaledVector(y, -z.dot(y)).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 0, 0).crossVectors(y, z), y, z))
}

const TRACKS = KEYS.map((k) => ({
  f: k.f,
  n: [...k.hips, ...k.hand, ...k.L, ...k.R],
  q: [turn(...k.hip), turn(...k.chest), turn(...k.head, 0), facing(V(...k.blade).normalize(), V(...k.edge))],
}))
const keyAt = (i: number) => {
  const n = TRACKS.length,
    k = ((i % n) + n) % n
  return { ...TRACKS[k], f: TRACKS[k].f + Math.floor(i / n) * LENGTH }
}
const near = (x: Quaternion, to: Quaternion) => (x.dot(to) < 0 ? new Quaternion(-x.x, -x.y, -x.z, -x.w) : x)
const PARTS = ['x', 'y', 'z', 'w'] as const

/** Hermite through the keys, flat where a value turns round, so that a planted foot never overshoots. */
function track(frame: number) {
  const f = ((frame % LENGTH) + LENGTH) % LENGTH
  let i = TRACKS.length - 1
  while (i > 0 && TRACKS[i].f > f) i--
  const [o, a, b, c] = [keyAt(i - 1), keyAt(i), keyAt(i + 1), keyAt(i + 2)],
    w = b.f - a.f,
    t = (f - a.f) / w,
    h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t]
  const slope = (p: number, q: number, r: number, fp: number, fq: number, fr: number) => {
    const u = (q - p) / (fq - fp),
      v = (r - q) / (fr - fq)
    return u * v <= 0 ? 0 : (3 * (fr - fp)) / ((fr - fq + (fr - fp)) / u + (fq - fp + (fr - fp)) / v)
  }
  const n = a.n.map((x, k) => h[0] * x + h[1] * w * slope(o.n[k], x, b.n[k], o.f, a.f, b.f) + h[2] * b.n[k] + h[3] * w * slope(x, b.n[k], c.n[k], a.f, b.f, c.f))
  const q = a.q.map((qa, k) => {
    const qb = near(b.q[k], qa),
      qo = near(o.q[k], qa),
      qc = near(c.q[k], qb)
    const r = PARTS.map((m) => h[0] * qa[m] + (h[1] * w * (qb[m] - qo[m])) / (b.f - o.f) + h[2] * qb[m] + (h[3] * w * (qc[m] - qa[m])) / (c.f - a.f))
    return new Quaternion(r[0], r[1], r[2], r[3]).normalize()
  })
  return { n, q }
}

/** Two bones from `from` to `to`, bent towards `pole`. */
function limb(from: Vector3, to: Vector3, l1: number, l2: number, pole: Vector3, back: number) {
  const d = to.clone().sub(from),
    max = (l1 + l2) * 0.998
  let L = d.length()
  if (L > max) {
    d.multiplyScalar(max / L)
    L = max
  }
  const dir = d.clone().normalize(),
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
    side = pole.addScaledVector(dir, -pole.dot(dir)).normalize(),
    mid = from.clone().addScaledVector(dir, x).addScaledVector(side, h),
    end = from.clone().add(d)
  const bone = (p: Vector3, q: Vector3) => facing(p.clone().sub(q).normalize(), side.clone().multiplyScalar(back))
  return { mid, end, upper: bone(from, mid), lower: bone(mid, end) }
}

const kept = new Map<number, Pose>()
/** The fighter at frame f. The last few are kept: both sides of a cut ask for the same one. Do not write into it. */
export function pose(f: number): Pose {
  const old = kept.get(f)
  if (old) return old
  const made = solve(f)
  if (kept.size > 60) kept.clear()
  kept.set(f, made)
  return made
}

function solve(f: number): Pose {
  const { n, q: [hq, cq, nq, sq] } = track(f)
  const at = {} as Pose['at'],
    q = { hips: hq, chest: cq, head: nq, sword: sq, spine: hq.clone().slerp(cq, 0.5), neck: cq.clone().slerp(nq, 0.5) } as Pose['q']
  const up = (from: Vector3, by: number, turned: Quaternion) => V(0, by, 0).applyQuaternion(turned).add(from)
  at.hips = V(n[0], n[1], n[2])
  at.spine = up(at.hips, BONES.spine, hq)
  at.chest = up(at.spine, BONES.chest, q.spine)
  at.neck = up(at.chest, BONES.neck, cq)
  at.head = up(at.neck, BONES.head, q.neck)
  at.crown = up(at.head, BONES.crown, nq)
  const blade = V(0, 1, 0).applyQuaternion(sq)
  at.grip = V(n[3], n[4], n[5])
  at.guard = at.grip.clone().addScaledVector(blade, 0.055)
  at.tip = at.guard.clone().addScaledVector(blade, SWORD.blade)
  at.pommel = at.guard.clone().addScaledVector(blade, -SWORD.grip)
  for (const s of ['L', 'R'] as const) {
    const side = s === 'L' ? 1 : -1,
      hand = s === 'R' ? at.grip : at.grip.clone().addScaledVector(blade, -SWORD.hands),
      base = V(side * BONES.shoulder[0], BONES.shoulder[1], 0).applyQuaternion(cq).add(at.chest),
      shoulder = base.clone().addScaledVector(hand.clone().sub(base).normalize(), 0.035),
      arm = limb(shoulder, hand, BONES.upperArm, BONES.foreArm, V(side * 0.75, -0.75, -0.35).applyQuaternion(cq), -1)
    at[`shoulder${s}`] = shoulder
    at[`elbow${s}`] = arm.mid
    at[`hand${s}`] = arm.end
    q[`upperArm${s}`] = arm.upper
    q[`foreArm${s}`] = arm.lower
    const k = s === 'L' ? 6 : 11,
      [x, z, yaw, raise, heel] = n.slice(k, k + 5),
      fy = yaw * D,
      toe = V(x + Math.sin(fy) * 0.11, raise, z + Math.cos(fy) * 0.11),
      foot = new Quaternion().setFromEuler(new Euler(heel * 0.9, fy, 0, 'YXZ')),
      ankle = V(0, BONES.ankle, -0.15).applyQuaternion(foot).add(toe),
      hip = V(side * BONES.hip[0], BONES.hip[1], 0).applyQuaternion(hq).add(at.hips),
      leg = limb(hip, ankle, BONES.thigh, BONES.shin, V(Math.sin(fy), 0.05, Math.cos(fy)).add(V(side * 0.25, 0, 0.6).applyQuaternion(hq)), 1)
    at[`hip${s}`] = hip
    at[`knee${s}`] = leg.mid
    at[`ankle${s}`] = leg.end
    at[`toe${s}`] = toe
    q[`thigh${s}`] = leg.upper
    q[`shin${s}`] = leg.lower
    q[`foot${s}`] = foot
  }
  return { at, q }
}
