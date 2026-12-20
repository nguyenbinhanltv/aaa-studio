// HIYUKI allure V3: the body of the six lines, layered over the idle loop. Seconds, metres, degrees, Y up, she faces +Z
// and her left is +X. Hips lead, the chest follows 0.08 s later and the head 0.15 s later; every channel is back to
// zero before the clip ends, so the last frame is idle's. Feet stay where idle puts them (two-bone IK).
import * as T from 'three'
import { bindIdle } from './idle.mjs'

const { smoothstep: s, lerp } = T.MathUtils
const Q = T.Quaternion, V = T.Vector3, deg = Math.PI / 180
const pos = (b) => b.getWorldPosition(new V())
const rot = (b) => b.getWorldQuaternion(new Q())
const aim = (b, q) => b.quaternion.copy(rot(b.parent).invert().multiply(q)).normalize()
const turn = (x = 0, y = 0, z = 0) => new Q().setFromEuler(new T.Euler(x * deg, y * deg, z * deg, 'YXZ'))
const pulse = (t, a, b, c, d) => s(t, a, b) * (1 - s(t, c, d))
// Arm gestures start and stop with zero acceleration, so the long sleeve panels do not jerk.
const ease = (t, a, b, c, d) => T.MathUtils.smootherstep(t, a, b) * (1 - T.MathUtils.smootherstep(t, c, d))
const arc = (x) => 4 * x * (1 - x)
const CHEST = 0.08, HEAD = 0.15

// Hand orientation from the finger direction and the palm normal (right hand: local +y along the fingers, palm = -z).
function hand(side, fingers, palm) {
  const y = new V(...fingers).normalize()
  const z = new V(...palm).normalize().multiplyScalar(-1)
  z.addScaledVector(y, -z.dot(y)).normalize()
  const x = new V().crossVectors(y, z)
  const q = new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
  return side === 'R' ? q : mirror(q)
}
const mirror = (q) => new Q(q.x, -q.y, -q.z, q.w) // across the YZ plane (her midline)

/**
 * Channels of one line at time t. shift: hips sideways (m, + to her left); sink: hips down (m); lean: forward (deg);
 * twist: turn to her left (deg); roll: torso lean to her right (deg); nod/yaw/tilt: extra head pitch down, turn left,
 * roll to her right; shrug: shoulders up (deg); hug: shoulders forward (deg); arm: right-hand gesture weight and kind.
 */
export const allureBody = {
  // Turned a little away while the eyes find the camera; the hips bring her round, the head arrives last.
  // The question tilts the head on 見とれてた？ and lets the weight settle on the right leg.
  allure_glance: (t) => {
    const away = pulse(t, 0, 0.3, 0.35, 1.05)
    return {
      shift: -0.018 * pulse(t, 0.2, 1.1, 2.9, 3.85), sink: 0.006 * pulse(t, 1.6, 2.2, 3.0, 3.8),
      lean: 3 * pulse(t, 1.6, 2.3, 3.0, 3.8), twist: -12 * away + 4 * pulse(t, 1.7, 2.3, 3.0, 3.8),
      roll: 2.5 * pulse(t, 0.2, 1.1, 2.9, 3.85), yaw: -8 * away, tilt: 7 * pulse(t, 1.7, 2.35, 3.1, 3.85), nod: 3 * away,
    }
  },
  // The right hand rises to the hair behind her ear on 近くで, tucks it, and comes down after いいのよ？
  allure_hair: (t) => {
    const up = ease(t, 0.3, 1.25, 2.85, 4.05)
    return {
      shift: 0.016 * pulse(t, 0.3, 1.2, 3.0, 4.1), lean: 5 * pulse(t, 0.6, 1.5, 3.0, 4.0), twist: 5 * pulse(t, 0.4, 1.4, 3.0, 4.1),
      roll: -2 * up, tilt: -7 * pulse(t, 0.5, 1.4, 3.2, 4.2) + 3 * pulse(t, 2.3, 2.8, 3.3, 4.0), nod: -2 * up,
      shrug: { R: 5 * up }, arm: { kind: 'hair', w: up, tuck: s(t, 1.3, 2.0) * up },
    }
  },
  // Leans in to tell the secret, then a small shrug and a tilt towards the wink on 内緒ね。
  allure_secret: (t) => {
    const near = pulse(t, 0.15, 1.3, 3.0, 3.95)
    const sh = pulse(t, 2.4, 2.8, 3.15, 3.75)
    return {
      shift: 0.012 * near, sink: 0.012 * near, lean: 9 * near, twist: -6 * near, roll: 1.5 * near,
      tilt: -8 * pulse(t, 2.5, 3.0, 3.45, 3.95), nod: -3 * near + 2 * sh, shrug: { L: 6 * sh, R: 6 * sh },
    }
  },
  // Shy: turns away with shoulders drawn in and a hand at her chest; looks back on 照れちゃう, then a coy tilt.
  allure_tease: (t) => {
    const shy = pulse(t, 0.2, 0.95, 2.75, 3.45)
    const chest = ease(t, 0.35, 1.15, 3.3, 4.25)
    return {
      shift: -0.014 * pulse(t, 0.3, 1.2, 3.3, 4.3), sink: 0.008 * shy, lean: 3 * shy, twist: -9 * shy, roll: 2 * shy,
      yaw: -9 * shy, nod: 8 * shy, tilt: 7 * pulse(t, 3.0, 3.55, 3.9, 4.45), hug: { L: 5 * shy, R: 6 * shy },
      arm: { kind: 'chest', w: chest },
    }
  },
  // ねえ… a slow lean towards the camera that stays through そばにいて, then she settles back.
  allure_lean: (t) => {
    const near = pulse(t, 0.4, 2.1, 4.2, 5.5)
    return {
      shift: 0.02 * pulse(t, 0.2, 1.6, 4.0, 5.4), sink: 0.014 * near, lean: 10 * near, twist: 5 * near, roll: -2.5 * near,
      tilt: 8 * pulse(t, 0.9, 2.2, 4.3, 5.5), nod: -4 * near, shrug: { L: 3 * near, R: 3 * near },
    }
  },
  // A small wave at shoulder height on また来てね, the tilt and wink on 待ってるから.
  allure_bye: (t) => {
    const up = ease(t, 0.25, 0.95, 2.75, 3.65)
    return {
      shift: -0.012 * pulse(t, 0.2, 1.0, 3.0, 3.95), lean: 3 * pulse(t, 1.8, 2.4, 3.3, 4.05), twist: 6 * up,
      roll: 2 * up, tilt: 7 * pulse(t, 1.9, 2.5, 3.5, 4.1), shrug: { R: 3 * up },
      arm: { kind: 'wave', w: up, wave: Math.sin(2 * Math.PI * 2.1 * (t - 1.0)) * pulse(t, 0.85, 1.15, 2.5, 2.9) },
    }
  },
}

/** True once every channel of the line, head lag included, is back to zero by `end` (s). */
export function settled(name, end) {
  const c = channels(name, end - HEAD)
  const zero = (v) => (typeof v === 'number' ? v === 0 : typeof v !== 'object' || Object.values(v).every(zero))
  return zero({ ...c, arm: c.arm && { w: c.arm.w } })
}

const ZERO = { shift: 0, sink: 0, lean: 0, twist: 0, roll: 0, nod: 0, yaw: 0, tilt: 0 }
function channels(name, t) {
  const c = allureBody[name](Math.max(0, t))
  return { ...ZERO, ...c, shrug: { L: 0, R: 0, ...c.shrug }, hug: { L: 0, R: 0, ...c.hug } }
}

// Two segments with a bend plane from the pole; the end keeps its own orientation (as performance.mjs).
function solve(end, target, pole, orientation) {
  const b = end.parent, a = b.parent, origin = pos(a)
  const ab = pos(b).sub(origin), bc = pos(end).sub(pos(b))
  const u = target.clone().sub(origin)
  const d = Math.min(u.length(), ab.length() + bc.length() - 1e-6)
  u.normalize()
  const k = (ab.lengthSq() - bc.lengthSq() + d * d) / (2 * d)
  pole.addScaledVector(u, -pole.dot(u)).normalize()
  const dir = u.clone().multiplyScalar(k).addScaledVector(pole, Math.sqrt(Math.max(0, ab.lengthSq() - k * k)))
  aim(a, new Q().setFromUnitVectors(ab.normalize(), dir.normalize()).multiply(rot(a)))
  const to = u.multiplyScalar(d).add(origin).sub(pos(b)).normalize()
  aim(b, new Q().setFromUnitVectors(pos(end).sub(pos(b)).normalize(), to).multiply(rot(b)))
  aim(end, orientation)
}

/** Pose the rig for line `name` at time t (s) over idle frame f (1/30 s); returns the head's turn from idle. */
export function bindAllureBody(rig, idleClip) {
  const joint = (n) => rig.getObjectByName(n)
  const rest = bindIdle(rig, idleClip)
  const names = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'shoulderL', 'shoulderR', 'upper_armR', 'lower_armR',
    'handR', 'cape_front_R_1', 'cape_back_R_1', 'upper_legL', 'lower_legL', 'footL', 'upper_legR', 'lower_legR', 'footR']
  return (name, t, f) => {
    rest(f)
    rig.updateMatrixWorld(true)
    const W = Object.fromEntries(names.map((n) => [n, { p: pos(joint(n)), r: rot(joint(n)) }]))
    const hip = channels(name, t), mid = channels(name, t - CHEST), top = channels(name, t - HEAD)
    // Hips: the weight shift and a little of the turn; a forward lean pushes them back to keep the balance.
    const hips = joint('hips')
    hips.position.copy(hips.parent.worldToLocal(W.hips.p.clone().add(new V(hip.shift, -hip.sink, -0.0016 * hip.lean))))
    const hipTwist = 0.45 * hip.twist, hipRoll = 110 * hip.shift // the hip over the standing leg rises
    aim(hips, turn(0.15 * hip.lean, hipTwist, hipRoll).multiply(W.hips.r))
    // Spine to upper chest share the torso angles; the chest channels arrive a little after the hips.
    const torsoRoll = mid.roll - 60 * mid.shift // shoulders answer the hips
    for (const [n, k] of [['spine', 0.3], ['chest', 0.65], ['upperChest', 1]])
      aim(joint(n), turn(lerp(0.15 * hip.lean, mid.lean, k), lerp(hipTwist, mid.twist, k), lerp(hipRoll, torsoRoll, k)).multiply(W[n].r))
    for (const side of ['L', 'R']) {
      const sign = side === 'L' ? 1 : -1
      aim(joint('shoulder' + side), turn(0, -sign * mid.hug[side], sign * mid.shrug[side]).multiply(rot(joint('shoulder' + side))))
    }
    // Neck halfway, head last: torso angles plus the head's own nod, turn and tilt.
    const hx = mid.lean + top.nod, hy = mid.twist + top.yaw, hz = torsoRoll + top.tilt
    aim(joint('neck'), turn(lerp(mid.lean, hx, 0.5) - 0.4 * mid.lean, lerp(mid.twist, hy, 0.5), lerp(torsoRoll, hz, 0.5)).multiply(W.neck.r))
    aim(joint('head'), turn(hx - 0.7 * mid.lean, hy, hz - 0.5 * torsoRoll).multiply(W.head.r))
    // Feet stay planted where idle has them.
    for (const side of ['L', 'R']) {
      const pole = W['lower_leg' + side].p.clone().sub(W['upper_leg' + side].p).normalize()
      solve(joint('foot' + side), W['foot' + side].p, pole, W['foot' + side].r)
    }
    // Right-hand gestures: arc forward from where idle hangs the hand to the goal.
    const g = hip.arm
    if (g && g.w > 0) {
      const wrist = joint('handR'), shoulder = pos(joint('upper_armR'))
      const head = pos(joint('head')), chest = pos(joint('upperChest'))
      const from = pos(wrist), fromRot = rot(wrist)
      const body = rot(joint('upperChest')).multiply(W.upperChest.r.clone().invert()) // torso turn since idle
      let goal, goalRot
      if (g.kind === 'hair') {
        goal = head.clone().add(new V(-0.115, -0.06, 0.035 - 0.03 * g.tuck).applyQuaternion(body))
        goalRot = body.clone().multiply(hand('R', [0.15, 0.85, -0.5 - 0.3 * g.tuck], [1, 0, 0.25]))
      } else if (g.kind === 'chest') {
        goal = chest.clone().add(new V(-0.03, 0.02, 0.15).applyQuaternion(body))
        goalRot = body.clone().multiply(hand('R', [0.75, 0.55, 0.1], [0, -0.2, -1]))
      } else {
        goal = shoulder.clone().add(new V(-0.11, 0.0, 0.22).applyQuaternion(body))
        goalRot = body.clone().multiply(turn(0, 0, -16 * g.wave).multiply(hand('R', [-0.15, 1, 0.1], [0, 0.1, 1])))
      }
      const w = g.w
      const target = from.clone().lerp(goal, w).add(new V(0, 0, 0.1 * arc(w)))
      // Start from the elbow's own bend so the IK changes nothing at zero weight (no pop when it switches off).
      const pole = pos(joint('lower_armR')).sub(shoulder).normalize().lerp(new V(-0.85, -0.6, -0.2), s(w, 0, 1))
      solve(wrist, target, pole, fromRot.slerp(goalRot, w))
    }
    // The long sleeve panels hang from the upper arm: in a line with a gesture, keep them hanging as in idle (turned
    // with the torso) for the whole clip, letting a little of the lift through. A constant share never switches on
    // or off mid-clip, and at both ends it is exactly idle.
    if (g) {
      const body = rot(joint('upperChest')).multiply(W.upperChest.r.clone().invert())
      for (const n of ['cape_front_R_1', 'cape_back_R_1']) aim(joint(n), rot(joint(n)).slerp(body.clone().multiply(W[n].r), 0.95))
    }
    rig.updateMatrixWorld(true)
    // How far the head turned from idle (deg): the eyes undo it while they hold the camera.
    return { yaw: hy, pitch: hx - 0.7 * mid.lean }
  }
}
