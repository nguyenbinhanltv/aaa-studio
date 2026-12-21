// Run from the repository root. All outputs stay outside the Studio asset tree.
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { pathToFileURL } from 'node:url'
import { sample } from '../../projects/studio-demo/content/effects/hiyuki-lightning/score.mjs'
import { pack } from './pack.mjs'
// Optional standalone score module for other two-handed HIYUKI attacks.
const score = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '../../projects/studio-demo/content/effects/hiyuki-lightning/score.mjs')
const { body, sword, feet, hits, plants, turns, hops, frames = 326 } = score
const dir = score.dir ?? 'work/hiyuki-lightning/r3/',
  root = 'public/assets/hiyuki/'
const motion = score.motion ?? JSON.parse(readFileSync(dir + 'motion.json'))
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
  // The shin has its own yaw reference, independent of a deeply tucked thigh.
  delta(a, b, upper, base)
  const parent = W(a).multiply(rest[a].clone().invert())
  delta(b, c, lower, arm ? parent : base)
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
const gripSpan = point.katana_gripR
  .clone()
  .sub(point.handR)
  .applyQuaternion(rest.katana_gripR.clone().invert())
  .sub(palmOffset.clone().applyQuaternion(handToGrip.clone().invert()))
  .add(V(0, -0.106, 0))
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

for (let f = 0; f <= frames; f++) {
  for (const n in rest) bone(n).quaternion.copy(local[n])
  for (const n in grip) bone(n).quaternion.copy(grip[n])
  const [lean, shoulderTurn, bank, crouch] = motion[Math.min(f, motion.length - 1)]
  let [forward, height, yaw, twist, pitch, roll] = sample(body, f)
  const spin = sample(turns, f)[0]
  const omega = (sample(turns, f + 1)[0] - sample(turns, f - 1)[0]) * 0.5
  const jump = hops.reduce((a, [start, end, peak]) => {
    const u = (f - start) / (end - start)
    return a + Math.max(0, 4 * u * (1 - u)) * peak
  }, 0)
  const air = (score.airborne ? score.airborne(f) : f > 132 && f < 160) || jump > 0,
    weight = f >= 34 && f <= 42 ? 0.25 : 1
  pitch += lean * 8 * weight
  roll += bank * 6 * weight
  twist += shoulderTurn * 8 * weight
  height += air ? jump : crouch * 0.036 * weight
  twist += omega * 0.115
  const legs = {}
  orient('hips', rot(pitch * 0.24, yaw, roll * 0.25))
  // Limit the pelvis height against each foot target instead of extending bones.
  hips.position.copy(hips.parent.worldToLocal(V(0, height, forward)))
  const sides = ['L', 'R']
  for (const side of sides) {
    const [z, lift, angle, out] = sample(feet[side], f),
      sign = side === 'L' ? 1 : -1
    const narrow = T.MathUtils.smoothstep(Math.abs(omega), 1, 14)
    // Open the legs across the plane of the turn before extending into the landing.
    const split = score.ankleZ ? 0 : 0.275 * Math.exp(-(((f - 156) / 2.1) ** 2))
    const ankle = V(
        (0.17 - 0.069 * narrow + split) * sign,
        0.149 + lift + jump,
        score.ankleZ ? score.ankleZ(f, forward, z) : f >= 59 && f < 198 ? forward + z : f >= 198 ? 2.015 + z : z,
      ),
      offset = P('upper_leg' + side).sub(P('hips'))
    for (const [a, b, r, x, depth] of plants[side]) {
      const w = 1 - T.MathUtils.smoothstep(Math.max(a - f, f - b), 0, r)
      if (w > 0)
        ankle.lerp(
          V(x, ankle.y, depth - forward)
            .applyQuaternion(rot(0, -spin, 0))
            .add(V(0, 0, forward)),
          w,
        )
    }
    const dz = forward + offset.z - ankle.z,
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
  orient('head', rot(pitch * 0.26 + (air ? 16 : 1), yaw * 0.27 + omega * 0.52, roll * 0.26))
  const before = sample(sword, f - 1),
    after = sample(sword, f + 1)
  const [x, y, z, elev, az, rollEdge] = sample(sword, f).map((v, i) => {
    const w = hits.includes(f) ? (i < 3 ? 0.11 : 0) : 0.22
    return v * (1 - 2 * w) + w * (before[i] + after[i])
  })
  for (const side of sides) {
    const shrug = Math.max(0, y) * 55 * (side === 'R' ? -1 : 1)
    orient('shoulder' + side, rot(pitch, yaw + twist, roll + shrug))
  }
  const mid = P('upper_armR')
    .lerp(P('upper_armL'), 0.5)
    .add(V(x, y, z))
  // The edge angle is authored separately, so a vertical blade never flips at a pole.
  const socket = rot(90 - elev, az, 0).multiply(rot(0, rollEdge, 0))
  const span = gripSpan.clone().applyQuaternion(socket)
  const targets = { L: mid.clone().addScaledVector(span, 0.5), R: mid.clone().addScaledVector(span, -0.5) }
  for (let pass = 0; pass < 4; pass++)
    for (const side of sides) {
      const d = targets[side].clone().sub(P('upper_arm' + side))
      if (d.length() > 0.429) {
        d.multiplyScalar(0.429 / d.length() - 1)
        targets.L.add(d)
        targets.R.add(d)
      }
    }
  for (const side of sides) {
    const sign = side === 'L' ? 1 : -1
    ik(
      'upper_arm' + side,
      'lower_arm' + side,
      'hand' + side,
      targets[side],
      V(sign, -0.54, -0.46).applyQuaternion(rot(0, (yaw + twist) * 0.55, 0)),
      (yaw + twist) * 0.52,
      true,
    )
    const bind = side === 'L' ? handToGrip : local.katana_gripR
    set('hand' + side, socket.clone().multiply(bind.clone().invert()))
  }
  for (const n in support) bone(n).quaternion.copy(support[n])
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
      const bend = Math.max(8 + travel + flutter, flare + 2) + (k - 3) * 4.3 + Math.abs(omega) * 0.49
      orient(n, rot(bend, yaw * 0.53 + turnLag - omega * (0.85 + 0.24 * k), side * (6 + k * 0.86)))
      continue
    }
    const swing = rot(
      sway + (pitch - pp) * 0.15 + Math.abs(omega) * 0.44,
      -omega * 0.92,
      lift + side * 2 + omega * 0.25,
    )
    if (k === 1) orient(n, swing.multiply(rot(0, cape ? yaw + twist : yaw * 0.27, 0)))
    else
      bone(n)
        .quaternion.copy(local[n])
        .multiply(rot(sway * 0.17, 0, -turnLag * 0.17))
  }
  // An aerial roll is around the pelvis, after the paired grips and knees are solved.
  const turn = rot(0, spin, 0)
  if (score.tumble) {
    const [somersault, bank] = sample(score.tumble, f)
    turn.multiply(rot(somersault, 0, bank))
  }
  const center = P('hips')
  // World travel is independent of the foot solver during a circular airborne dash.
  if (score.travel) {
    const shift = V(...score.travel(f, spin))
    center.add(shift)
    hips.position.copy(hips.parent.worldToLocal(center.clone()))
    for (const side of sides) legs[side].ankle.add(shift)
  }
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

// Low-pass cloth independently of the hands, preserving the paired hilt constraints.
for (const name of Object.keys(rest).filter((n) => /^(hair|cape|ribbon).*_1$/.test(n))) {
  const rows = tracks.get(name + '.rotation')
  for (let pass = 0; pass < 3; pass++) {
    const prev = rows.slice()
    for (let i = 1; i < rows.length - 1; i++)
      rows[i] = prev[i].clone().slerp(prev[i - 1].clone().slerp(prev[i + 1], 0.5), 0.42)
  }
}
function applyFrame(f) {
  for (const [key, rows] of tracks) {
    const [name, kind] = key.split('.')
    if (kind === 'rotation') bone(name).quaternion.copy(rows[f])
    else hips.position.copy(rows[f])
  }
}
// Record the actual post-filter grip and tip, matching the GLB and runtime trace.
for (let f = 0; f <= frames; f++) {
  applyFrame(f)
  const g = P('katana_gripR'),
    t = bone('katana_gripR').localToWorld(V(0, 0.794, 0))
  arc[f] = [g.toArray(), t.toArray()]
  report[f].splice(2, 3, g.y, t.y, t.z)
  const head = P('head').add(V(0, 0.116, 0))
  const blade = new T.Line3(g.clone().lerp(t, 0.11), t)
  const goal = bone('katana_gripR').localToWorld(V(0, -0.106, 0))
  const palm = P('handL').add(palmOffset.clone().applyQuaternion(W('handL')))
  report[f].push(
    head.distanceTo(blade.closestPointToPoint(head, true, V())),
    palm.distanceTo(goal),
    P('footL').toArray(),
    P('footR').toArray(),
    P('hips').toArray(),
    P('head').toArray(),
  )
}
console.log(
  'minimum head clearance',
  Math.min(...report.map((r) => r[6])),
  'hand error',
  Math.max(...report.map((r) => r[7])),
)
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
  hits.map((f) => report[f].slice(0, 8).map((x) => +x.toFixed(3))),
  'min tip',
  Math.min(...report.map((r) => r[3])),
  'ankle error',
  Math.max(...report.map((r) => r[5])),
)
writeFileSync(dir + 'arc.json', JSON.stringify(arc))
writeFileSync(dir + 'metrics.json', JSON.stringify(report))
pack(src, tracks, root, dir, score)
