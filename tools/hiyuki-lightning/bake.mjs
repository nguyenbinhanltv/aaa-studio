// Run from the repository root. All outputs stay outside the Studio asset tree.
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { body, sword, feet, sample, hits, contacts, turns, hops } from './score.mjs'
import { pack } from './pack.mjs'
const dir = 'work/hiyuki-lightning/r2/',
  root = 'public/assets/hiyuki/'
const motion = JSON.parse(readFileSync(dir + 'motion.json'))
const load = new GLTFLoader()
load.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const src = readFileSync(root + 'HIYUKI.glb')
const { scene, animations } = await load.parseAsync(Uint8Array.from(src).buffer, '')
const V = (...a) => new T.Vector3(...a),
  Q = () => new T.Quaternion(),
  rad = Math.PI / 180
const rot = (x, y, z) => Q().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YXZ'))
const bone = (n) => scene.getObjectByName(n),
  P = (n) => bone(n).getWorldPosition(V()),
  W = (n) => bone(n).getWorldQuaternion(Q())
const rest = {},
  local = {},
  point = {},
  tracks = new Map()
scene.traverse((o) => {
  if (o.isBone) {
    const n = o.name
    rest[n] = W(n)
    local[n] = o.quaternion.clone()
    point[n] = P(n)
  }
})
const set = (n, q) => bone(n).quaternion.copy(bone(n).parent.getWorldQuaternion(Q()).invert().multiply(q))
const orient = (n, q) => set(n, q.multiply(rest[n]))
const delta = (n, child, dir, base) => {
  const ref = point[child].clone().sub(point[n]).normalize().applyQuaternion(base)
  orient(n, Q().setFromUnitVectors(ref, dir.normalize()).multiply(base))
}
// Solve both segments analytically. The pole is a direction in stage space.
function ik(a, b, c, target, pole, yaw, arm = false) {
  const start = P(a),
    d = target.clone().sub(start)
  const lenA = point[a].distanceTo(point[b]),
    lenB = point[b].distanceTo(point[c])
  const l = T.MathUtils.clamp(d.length(), 0.08, lenA + lenB - 0.001)
  d.normalize()
  const x = (lenA * lenA + l * l - lenB * lenB) / (2 * l)
  const upper = d
    .clone()
    .multiplyScalar(x)
    .addScaledVector(
      pole.addScaledVector(d, -pole.dot(d)).normalize(),
      Math.sqrt(Math.max(0, lenA * lenA - x * x)),
    )
  const lower = d.multiplyScalar(l).sub(upper)
  const base = rot(0, yaw, 0)
  // Transport the lower bone from the upper, preserving the bend plane.
  delta(a, b, upper, base)
  const parent = W(a).multiply(rest[a].clone().invert())
  delta(b, c, lower, parent)
  if (!arm) return
  return lower.normalize()
}
const mixer = new T.AnimationMixer(scene)
mixer.clipAction(animations.find((a) => a.name === 'ue_katana_iai')).play()
mixer.setTime(0.5)
const grip = {}
for (const n in rest) if (/^(thumb|index|middle|ring|little)_/.test(n)) grip[n] = bone(n).quaternion.clone()
mixer.stopAllAction()
// Mirror the authored fist and its grip transform to let the free hand catch the pommel.
const reflect = (q) => Q().set(q.x, -q.y, -q.z, q.w)
const mirrorX = (v) => V(-v.x, v.y, v.z)
const handToGrip = rest.handL.clone().invert().multiply(reflect(rest.katana_gripR))
const palmOffset = mirrorX(point.katana_gripR.clone().sub(point.handR)).applyQuaternion(
  rest.handL.clone().invert(),
)
const support = {}
for (const n in grip)
  if (n.endsWith('L')) {
    const r = n.slice(0, -1) + 'R'
    const d = rest[r]
      .clone()
      .multiply(local[r].clone().invert())
      .multiply(grip[r])
      .multiply(rest[r].clone().invert())
    support[n] = local[n].clone().multiply(rest[n].clone().invert()).multiply(reflect(d)).multiply(rest[n])
  }
const hips = bone('hips'),
  report = [],
  arc = []

for (let f = 0; f <= 326; f++) {
  for (const n in rest) bone(n).quaternion.copy(local[n])
  for (const n in grip) bone(n).quaternion.copy(grip[n])
  const [lean, shoulderTurn, bank, crouch] = motion[Math.min(f, 325)]
  let [forward, height, yaw, twist, pitch, roll, lx, ly, lz] = sample(body, f)
  const spin = sample(turns, f)[0]
  const omega = (sample(turns, f + 1)[0] - sample(turns, f - 1)[0]) * 0.5
  const jump = hops.reduce((a, [start, end, peak]) => {
    const u = (f - start) / (end - start)
    return a + Math.max(0, 4 * u * (1 - u)) * peak
  }, 0)
  const air = (f > 131 && f < 157) || jump > 0,
    weight = f >= 34 && f <= 42 ? 0.25 : 1
  pitch += lean * 8 * weight
  roll += bank * 6 * weight
  twist += shoulderTurn * 8 * weight
  height += air ? jump : crouch * 0.036 * weight
  twist += omega * 0.36
  const legs = {}
  orient('hips', rot(pitch * 0.24, yaw, roll * 0.25))
  // Limit the pelvis height against each foot target instead of extending bones.
  hips.position.copy(hips.parent.worldToLocal(V(0, height, forward)))
  const sides = ['L', 'R']
  for (const side of sides) {
    const [z, lift, angle, out] = sample(feet[side], f),
      sign = side === 'L' ? 1 : -1
    const ankle = V(0.156 * sign, 0.149 + lift + jump, z),
      offset = P('upper_leg' + side).sub(P('hips'))
    const dz = forward + offset.z - z,
      dx = offset.x - ankle.x
    height = Math.min(height, ankle.y - offset.y + Math.sqrt(Math.max(0.01, 0.763 ** 2 - dx * dx - dz * dz)))
    legs[side] = { ankle, out, angle, sign }
  }
  hips.position.copy(hips.parent.worldToLocal(V(0, height, forward)))
  for (const side of sides) {
    const { ankle, out, angle, sign } = legs[side]
    ik('upper_leg' + side, 'lower_leg' + side, 'foot' + side, ankle, V(sign * 0.46, 0, 1), out)
    orient('foot' + side, rot(angle, out, 0))
    if (!air) orient('toes' + side, rot(angle * 0.4, out, 0))
  }
  for (const [n, w] of [
    ['spine', 0.45],
    ['chest', 0.75],
    ['upperChest', 1],
  ])
    orient(n, rot(pitch * w, yaw + twist * w, roll * w))
  orient('neck', rot(pitch * 0.64, (yaw + twist) * 0.66, roll * 0.62))
  orient('head', rot(pitch * 0.26 + (air ? 16 : 1), yaw * 0.27 + omega * 0.82, roll * 0.26))
  const raised = sample(
    [
      [0, 0],
      [132, 0],
      [141, 1],
      [151, 1],
      [157, 0],
    ],
    f,
  )[0]
  for (const s of sides) {
    const last = sample(body, f - 3)[2]
    const shrug = s === 'R' ? Math.max(0, sample(sword, f)[1]) * 42 : -raised * 23
    orient('shoulder' + s, rot(pitch, yaw + twist + (last - yaw) * 0.12, roll - shrug))
  }
  const left = P('upper_armL').add(V(lx, ly, lz))
  ik('upper_armL', 'lower_armL', 'handL', left, V(0.62, -1, -0.42), 0, true)
  orient(
    'handL',
    W('lower_armL')
      .multiply(rest.lower_armL.clone().invert())
      .multiply(rot(0, -6, 12)),
  )
  const [x, y, z, elev, az] = sample(sword, f),
    shoulder = P('upper_armR')
  const wrist = shoulder.clone().add(V(x, y, z))
  wrist.lerp(
    P('upper_armL')
      .lerp(shoulder, 0.5)
      .add(V(-0.041, 0.351, 0.038)),
    raised * 0.81,
  )
  const lower = ik('upper_armR', 'lower_armR', 'handR', wrist, V(-1, -0.85, -0.6), 0, true)
  const blade = V(0, 0, 1).applyQuaternion(rot(-elev, az, 0))
  // Project the forearm into the blade's normal plane and use it to orient the cutting edge.
  const edge = lower.clone().addScaledVector(blade, -lower.dot(blade)).normalize()
  const socket = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(blade.clone().cross(edge), blade, edge))
  set('handR', socket.multiply(local.katana_gripR.clone().invert()))
  // Follow-through for hair and cape, delayed along each chain.
  for (const n in rest) {
    const match = /^(hair|cape|ribbon).*_(\d)$/.exec(n)
    if (!match) continue
    const k = +match[2],
      cape = match[1] === 'cape'
    const [pz, py, pa, pt, pp] = sample(body, f - 2 * k - 1)
    const flutter = Math.sin(f * 0.137 - k * 0.64) * 1.25
    const travel = (forward - pz) * 48,
      turnLag = (pa + pt - yaw - twist) * 0.16
    const sway = (cape ? 12 : 5) + flutter + travel + Math.max(0, py - height) * 16
    const side = n.includes('_L_') ? 1 : -1
    const lift = n.includes('front') ? -side * 6 : turnLag
    if (cape) {
      const shoulderY = P(n.replace(/_\d$/, '_1')).y
      const flare = Math.acos(T.MathUtils.clamp((shoulderY + 0.025) / 1.245, 0.3, 0.998)) / rad
      const bend = Math.max(8 + travel + flutter, flare + 2) + (k - 3) * 4.3 + Math.abs(omega) * 0.64
      orient(n, rot(bend, yaw * 0.53 + turnLag - omega * (0.85 + 0.24 * k), side * (6 + k * 0.86)))
      continue
    }
    const swing = rot(
      sway + (pitch - pp) * 0.15 + Math.abs(omega) * 0.6,
      -omega * 0.92,
      lift + side * 2 + omega * 0.25,
    )
    if (k === 1) orient(n, swing.multiply(rot(0, cape ? yaw + twist : yaw * 0.27, 0)))
    else
      bone(n)
        .quaternion.copy(local[n])
        .multiply(rot(sway * 0.17, 0, -turnLag * 0.17))
  }
  // Keep the ball of the left foot in place during the first pivot.
  const turn = rot(0, spin, 0)
  const start = P('hips')
  const center = f >= 58 && f <= 71 ? P('toesL') : start.clone()
  const weightPivot = f <= 69 ? 1 : Math.max(0, (72 - f) / 3)
  center.lerp(start, 1 - weightPivot)
  const world = start.clone().sub(center).applyQuaternion(turn).add(center)
  hips.position.copy(hips.parent.worldToLocal(world))
  set('hips', turn.clone().multiply(W('hips')))
  scene.updateMatrixWorld(true)
  for (const n of Object.keys(rest)) {
    if (n.includes('CharakitEnd')) continue
    let q = bone(n).quaternion.clone().normalize()
    const key = n + '.rotation'
    if (!tracks.has(key)) tracks.set(key, [])
    let rows = tracks.get(key)
    if (rows.length && q.dot(rows.at(-1)) < 0) q.set(-q.x, -q.y, -q.z, -q.w)
    rows.push(q)
  }
  if (!tracks.has('hips.translation')) tracks.set('hips.translation', [])
  tracks.get('hips.translation').push(hips.position.clone())
  report.push([
    f,
    height,
    0,
    0,
    0,
    Math.max(
      ...sides.map((s) =>
        legs[s].ankle
          .clone()
          .sub(center)
          .applyQuaternion(turn)
          .add(center)
          .distanceTo(P('foot' + s)),
      ),
    ),
  ])
}

// Attenuate abrupt changes of pole or blade roll without shifting the clock.
for (const name of [
  'handR',
  'upper_armR',
  'lower_armR',
  'lower_armL',
  'upper_armL',
  'handL',
  ...Object.keys(rest).filter((n) => /^cape_.*_1$/.test(n)),
]) {
  const rows = tracks.get(name + '.rotation')
  for (let pass = 0; pass < (name === 'handR' ? 9 : name.endsWith('R') ? 3 : 4); pass++) {
    const prev = rows.slice()
    for (let i = 1; i < rows.length - 1; i++)
      rows[i] = prev[i].clone().slerp(prev[i - 1].clone().slerp(prev[i + 1], 0.5), 0.42)
  }
}
// The wrist smoothing cuts the inside of a fast curve. Steer the filtered blade
// a few degrees around the wrist over seven samples, never translating the grip.
function applyFrame(f) {
  for (const [key, rows] of tracks) {
    const [name, kind] = key.split('.')
    if (kind === 'rotation') bone(name).quaternion.copy(rows[f])
    else hips.position.copy(rows[f])
  }
}
for (const [i, h] of hits.entries()) {
  applyFrame(h)
  const wrist = P('handR')
  const guide = bone('katana_gripR').localToWorld(V(0, 0.77, 0))
  const [z, y, tilt] = contacts[i]
  const desired = V(0, guide.y, z + (guide.y - y) * Math.tan(tilt * rad) - 0.08)
  const aim = Q().setFromUnitVectors(guide.sub(wrist).normalize(), desired.sub(wrist).normalize())
  for (let f = h - 4; f <= h + 4; f++) {
    applyFrame(f)
    const fade = 0.5 + 0.5 * Math.cos(((f - h) * Math.PI) / 5)
    set('handR', Q().slerp(aim, fade).multiply(W('handR')))
    tracks.get('handR.rotation')[f].copy(bone('handR').quaternion)
  }
}
// Re-solve the second hand *after* filtering the sword wrist so both follow the same final hilt.
const assist = [
  [0, 0],
  [131, 0],
  [140, 1],
  [152, 1],
  [161, 0],
  [326, 0],
]
const errors = []
for (let f = 0; f <= 326; f++) {
  const weight = sample(assist, f)[0]
  if (!weight) continue
  applyFrame(f)
  const target = bone('katana_gripR').localToWorld(V(0, -0.106, 0))
  const axis = W('katana_gripR')
  const leftHand = axis.clone().multiply(handToGrip.clone().invert())
  const goal = target.clone().sub(palmOffset.clone().applyQuaternion(leftHand))
  const spin = sample(turns, f)[0]
  const pole = V(1, -0.14, 0.32).applyQuaternion(rot(0, spin, 0))
  ik('upper_armL', 'lower_armL', 'handL', P('handL').lerp(goal, weight), pole, spin, true)
  set('handL', leftHand)
  if (weight > 0.99) errors.push([f, P('handL').distanceTo(goal)])
  for (const n of ['upper_armL', 'lower_armL', 'handL', ...Object.keys(support)]) {
    const rows = tracks.get(n + '.rotation')
    rows[f].slerp(support[n] || bone(n).quaternion, weight)
  }
}
for (const name of ['upper_armL', 'lower_armL', 'handL']) {
  const rows = tracks.get(name + '.rotation')
  for (let pass = 0; pass < 5; pass++) {
    const prev = rows.slice()
    for (let i = 130; i <= 162; i++)
      rows[i] = prev[i].clone().slerp(prev[i - 1].clone().slerp(prev[i + 1], 0.5), 0.48)
  }
}
console.log(
  'pommel residual',
  errors.filter((x) => x[1] > 0.015),
)
// Record the actual post-filter grip and tip, matching the GLB and runtime trace.
for (let f = 0; f <= 326; f++) {
  applyFrame(f)
  const g = P('katana_gripR'),
    t = bone('katana_gripR').localToWorld(V(0, 0.794, 0))
  arc[f] = [g.toArray(), t.toArray()]
  report[f].splice(2, 3, g.y, t.y, t.z)
}
for (const [k, v] of tracks) {
  if (
    v.every((x) => (x.angleTo ? x.angleTo(v[0]) < 1e-5 : false)) &&
    v[0].angleTo(local[k.split('.')[0]]) < 1e-5
  )
    tracks.delete(k)
}
for (const [k, v] of tracks)
  if (k.endsWith('rotation')) {
    const worst = Math.max(...v.slice(1).map((q, i) => q.angleTo(v[i]) / rad))
    if (worst > 38)
      console.log(
        'rotation',
        k,
        worst.toFixed(1),
        v.slice(1).flatMap((q, i) => (q.angleTo(v[i]) / rad > 38 ? [i + 1] : [])),
      )
  }
console.log(
  'hits',
  hits.map((f) => report[f].map((x) => +x.toFixed(3))),
  'min tip',
  Math.min(...report.map((r) => r[3])),
  'ankle error',
  Math.max(...report.map((r) => r[5])),
)
writeFileSync(dir + 'arc.json', JSON.stringify(arc))
writeFileSync(dir + 'metrics.json', JSON.stringify(report))
pack(src, tracks, root, dir)
