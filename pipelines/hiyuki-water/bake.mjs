// Run from the repository root. All outputs stay outside the Studio asset tree.
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { body, sword, stance, sample, hits } from '../../projects/studio-demo/content/effects/hiyuki-water/score.mjs'
import { pack } from './pack.mjs'
const dir = 'work/hiyuki-water/r2/',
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
const hips = bone('hips'),
  report = [],
  arc = []

for (let f = 0; f <= 1080; f++) {
  for (const n in rest) bone(n).quaternion.copy(local[n])
  for (const n in grip) bone(n).quaternion.copy(grip[n])
  const [lean, width, bank, compression] = motion[Math.min(f, 1079)]
  let [forward, height, yaw, twist, pitch, roll, xPos, spin, flip] = sample(body, f)
  const low =
    T.MathUtils.smoothstep(f, 336, 346) * (1 - T.MathUtils.smoothstep(f, 488, 502)) +
    T.MathUtils.smoothstep(f, 650, 662) * (1 - T.MathUtils.smoothstep(f, 837, 880))
  pitch += low * 23
  roll -= low * 56
  const omega = (sample(body, f + 1)[7] - sample(body, f - 1)[7]) / 2
  const air = (f > 300 && f < 339) || (f >= 579 && f <= 655)
  const strength = air ? 0.22 : 1
  pitch += lean * 5 * strength
  twist += width * 5 * strength
  roll += bank * 4 * strength
  height += compression * 0.018 * strength
  orient('hips', rot(pitch * 0.26, yaw, roll * 0.25))
  const place = () => hips.position.copy(hips.parent.worldToLocal(V(xPos, height, forward)))
  place()
  const sides = ['L', 'R'],
    legs = {},
    a = sample(stance, f)
  for (const side of sides) {
    const sign = side === 'L' ? 1 : -1
    const [width, z, lift, angle] = a.slice(sign === 1 ? 0 : 4)
    const ankle = V(xPos + sign * (width + (sign < 0 ? 0.155 : 0) * low), 0.149 + lift, forward + z)
    // Keep idle and low-stance contacts stationary in stage space.
    for (const [lo, hi, bx, bz, angle] of [
      [0, 295, 0, 0, 0],
      [348, 489, -0.216, -0.625, 372],
      [665, 830, 2.05, 7.985, -353],
      [945, 1080, 2.17, 7.95, -360],
    ]) {
      const w = 1 - T.MathUtils.smoothstep(Math.max(lo - f, f - hi), 0, 5)
      if (w > 0) {
        const ref = sample(stance, lo).slice(sign === 1 ? 0 : 4)
        const dest = V(sign * (ref[0] + (sign < 0 && lo > 300 && lo < 900 ? 0.155 : 0)), 0, ref[1])
          .applyQuaternion(rot(0, angle, 0))
          .add(V(bx - xPos, 0, bz - forward))
        dest.applyQuaternion(rot(0, -spin, 0)).add(V(xPos, 0.149, forward))
        ankle.lerp(dest, w)
      }
    }
    const offset = P('upper_leg' + side).sub(P('hips'))
    const dx = xPos + offset.x - ankle.x,
      dz = forward + offset.z - ankle.z
    height = Math.min(height, ankle.y - offset.y + Math.sqrt(Math.max(0.01, 0.763 ** 2 - dx ** 2 - dz ** 2)))
    legs[side] = { ankle, angle, sign, width }
  }
  place()
  for (const side of sides) {
    const { ankle, angle, sign, width } = legs[side]
    const out = sign * (13 + Math.max(0, width - 0.23) * 67)
    ik('upper_leg' + side, 'lower_leg' + side, 'foot' + side, ankle, V(sign * 0.51, 0, 1), out)
    orient('foot' + side, rot(angle, out, 0))
    orient('toes' + side, rot(angle * 0.39, out, 0))
  }
  for (const [n, w] of [
    ['spine', 0.45],
    ['chest', 0.75],
    ['upperChest', 1],
  ])
    orient(n, rot(pitch * w, yaw + twist * w, roll * w))
  orient('neck', rot(pitch * 0.64, (yaw + twist) * 0.66, roll * 0.62))
  orient('head', rot(pitch * 0.26 + (air ? 16 : 1) + low * 30, yaw * 0.27 + omega * 0.52, roll * 0.26))
  const [x, y, z, elev, az, edge, lx, ly, lz] = sample(sword, f)
  for (const side of sides) {
    const sign = side === 'L' ? 1 : -1
    const lift = side === 'L' ? ly : y
    orient('shoulder' + side, rot(pitch, yaw + twist, roll + sign * Math.max(0, lift) * 52))
    const goal = P('upper_arm' + side).add(
      side === 'L' ? V(lx + 0.102 * low, ly + 0.13 * low, lz - 0.047 * low) : V(x-.045*low, y, z-.161*low),
    )
    ik('upper_arm' + side, 'lower_arm' + side, 'hand' + side, goal, V(sign * (0.45 + 0.51 * T.MathUtils.smoothstep(f, 892, 930)), -0.5, -1), 0, true)
  }
  // The asset curves 160 mm off the socket axis. Align the tip chord to the keyed angle.
  const socket = rot(90 - elev, az, 0)
    .multiply(rot(0, edge, 0))
    .multiply(rot(11.423, 0, 0))
  set('handR', socket.multiply(local.katana_gripR.clone().invert()))
  const guide = T.MathUtils.smoothstep(f, 76, 106) * (1 - T.MathUtils.smoothstep(f, 281, 297))
  orient(
    'handL',
    W('lower_armL')
      .multiply(rest.lower_armL.clone().invert())
      .multiply(rot(0, -8, -17 * guide)),
  )
  // Follow-through for hair and cape, delayed along each chain.
  for (const n in rest) {
    const match = /^(hair|cape|ribbon).*_(\d)$/.exec(n)
    if (!match) continue
    const k = +match[2],
      cape = match[1] === 'cape'
    const [pz, py, pa, pt, pp] = sample(body, f - 2 * k - 1)
    const flutter = Math.sin(f * 0.137 - k * 0.64) * 1.25
    const travel = T.MathUtils.clamp((forward - pz) * 34, -6, 28),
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
  const turn = rot(flip, spin, 0)
  const center = P('hips')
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

// Low-pass cloth independently of the hands, preserving the blade path.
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
for (let f = 0; f <= 1080; f++) {
  applyFrame(f)
  const g = P('katana_gripR'),
    t = bone('katana_gripR').localToWorld(V(-0.00025947, 0.7942165, -0.1604652))
  arc[f] = [g.toArray(), t.toArray()]
  report[f].splice(2, 3, g.y, t.y, t.z)
  const head = P('head').add(V(0, 0.116, 0))
  const blade = new T.Line3(g.clone().lerp(t, 0.11), t)

  report[f].push(
    head.distanceTo(blade.closestPointToPoint(head, true, V())),
    P('handL').toArray(),
    P('footL').toArray(),
    P('footR').toArray(),
    P('hips').toArray(),
    P('head').toArray(),
  )
}
console.log(
  'head',
  report.filter((r) => r[6] < 0.165).map((r) => r[0]),
  'floor',
  report.filter((r) => r[3] < 0).map((r) => r[0]),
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
    if (worst > 56)
      console.log(
        'rotation',
        k,
        worst.toFixed(1),
        v.slice(1).flatMap((q, i) => (q.angleTo(v[i]) / rad > 56 ? [i + 1] : [])),
      )
  }
console.log(
  'hits',
  hits.map((f) => report[f].slice(0, 7).map((x) => +x.toFixed(3))),
  'min tip',
  Math.min(...report.map((r) => r[3])),
  'ankle error',
  Math.max(...report.map((r) => r[5])),
)
writeFileSync(dir + 'arc.json', JSON.stringify(arc))
writeFileSync(dir + 'metrics.json', JSON.stringify(report))
pack(src, tracks, root, dir)
