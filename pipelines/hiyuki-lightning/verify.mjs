import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { contacts, hits, plants } from '../../projects/studio-demo/content/effects/hiyuki-lightning/score.mjs'
import assert from 'node:assert/strict'
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const data = readFileSync('work/hiyuki-lightning/r3/Hiyuki-Lightning.glb')
const { scene, animations } = await loader.parseAsync(Uint8Array.from(data).buffer, '')
const mixer = new T.AnimationMixer(scene),
  v = new T.Vector3(),
  w = new T.Vector3()
const meshes = []
scene.traverse((o) => {
  if (o.isSkinnedMesh) meshes.push(o)
})
const grip = scene.getObjectByName('katana_gripR')
const sample = (action, f) => {
  action.paused = false
  action.time = f / 60
  mixer.update(0)
  scene.updateMatrixWorld(true)
  return grip.localToWorld(new T.Vector3(0, 0.794, 0))
}
assert.equal(animations.length, 5)
const play = (a) => mixer.clipAction(a).setLoop(T.LoopOnce, 1).play()
const act = play(animations[0])
act.clampWhenFinished = true
const at = (n) => scene.getObjectByName(n).getWorldPosition(new T.Vector3())
const metrics = JSON.parse(readFileSync('work/hiyuki-lightning/r3/metrics.json'))
const tips = [],
  m = [],
  trace = [],
  floor = meshes.map((m) => [m.name, 1, 0]),
  speeds = []
for (let f = 0; f <= 326; f++) {
  const tip = sample(act, f)
  const base = at('katana_gripR')
  tips.push(tip.clone().sub(base).normalize())
  const segment = new T.Line3(base.clone().lerp(tip, 0.11), tip)
  const center = at('head').add(new T.Vector3(0, 0.116, 0))
  const skull = center.distanceTo(segment.closestPointToPoint(center, true, w))
  const d = at('hips'),
    right = at('footR'),
    left = at('footL')
  const axis = at('upper_legL').sub(at('upper_legR'))
  assert(metrics[f][5] < 0.00001 && metrics[f][7] < 0.00001, 'grip or foot solve F' + f)
  for (const [i, v] of [left, right, d, at('head')].entries())
    assert(v.distanceTo(new T.Vector3(...metrics[f][8 + i])) < 0.0001, 'baked pose F' + f)
  m.push({
    L: left,
    R: right,
    frame: f,
    skull,
    hip: d.y,
    feet: Math.min(left.y, right.y) - 0.149,
    turn: (Math.atan2(-axis.z, axis.x) * 180) / Math.PI,
    pommel: at('handL').distanceTo(grip.localToWorld(new T.Vector3(0, -0.106, 0))),
  })
  if (f) speeds.push([tip.distanceTo(trace.at(-1)) * 60, f])
  trace.push(tip)
  assert(Number.isFinite(tip.y) && tip.y > 0)
  meshes.forEach((m, k) => {
    const p = m.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      if (v.y > 0.58) continue
      m.applyBoneTransform(i, v).applyMatrix4(m.matrixWorld)
      if (v.y < floor[k][1]) floor[k] = [m.name, v.y, f]
    }
  })
}
console.log(
  'floor',
  floor.filter((a) => a[1] < 0.2),
  'fastest tip',
  speeds.sort((a, b) => b[0] - a[0]).slice(0, 4),
)
for (const [name, y] of floor) assert(y > -0.002, name + ' through floor ' + y)
const round = (v) => +v.toFixed(3)
const centers = contacts.map((v, i) => [hits[i], ...v])
for (const [f, z, y, angle] of centers) {
  const p = trace[f]
    .clone()
    .sub(new T.Vector3(0, y, z))
    .applyAxisAngle(new T.Vector3(1, 0, 0), (-angle * Math.PI) / 180)
  assert(Math.abs(p.y) < 0.55 && Math.hypot(p.x, p.z) < 0.233, 'contact missed at F' + f)
  console.log(
    'tip',
    trace[f].toArray().map(round),
    'target',
    f,
    'height',
    round(p.y),
    'radius',
    round(Math.hypot(p.x, p.z)),
  )
}
for (const row of m) assert(row.skull > 0.165, 'head envelope F' + row.frame)
for (const [start, end] of [
  [80, 104],
  [104, 130],
  [130, 158],
  [168, 201],
]) {
  let degrees = 0
  for (let f = start + 1; f <= end; f++) degrees += (tips[f].angleTo(tips[f - 1]) * 180) / Math.PI
  console.log('blade travel', start, end, round(degrees))
  if (start === 168) assert(degrees > 180 && degrees < 260, 'recovery should sweep across the body')
  else assert(degrees > 330)
}
for (const side of ['L', 'R'])
  for (const [first, last, xFade, x, z] of plants[side]) {
    for (let f = first; f <= last; f++)
      assert(Math.hypot(m[f][side].x - x, m[f][side].z - z) < 0.0001, 'foot slide F' + f)
  }
for (const f of [86, 90, 93, 110, 115, 119]) assert(tips[f].y > 0.85, 'blade dropped early F' + f)
for (const f of [145, 148, 151, 153]) assert(tips[f].z > 0.65, 'overhead windup F' + f)
for (let f = 140; f <= 154; f++) assert(m[f].hip > 1.97 && m[f].feet > 1, 'air hold F' + f)
assert(m[158].feet > 0.55 && m[160].feet < 0.005, 'air strike must lead landing')
for (const [a, b] of [
  [58, 80],
  [80, 104],
  [104, 130],
  [130, 158],
]) {
  const part = m.slice(a, b + 1)
  const sweep = part.slice(1).reduce((v, row, i) => v + ((row.turn - part[i].turn + 540) % 360) - 180, 0)
  const peak = Math.max(...part.map((x) => x.feet))
  assert(sweep < -310 && sweep > -395)
  if (a === 130) assert(peak > 1.3)
  if (a === 80 || a === 104) assert(peak > 0.13 && peak < 0.25)
  console.log([a, b], {
    sweep: round(sweep),
    peak: round(peak),
    maxHip: round(Math.max(...part.map((x) => x.hip))),
  })
}
act.stop()
for (const a of animations.slice(1)) {
  const ac = play(a)
  ac.clampWhenFinished = true
  let error = 0
  for (let i = 0; i <= Math.round(a.duration * 60); i++) {
    const tip = sample(ac, i)
    error = Math.max(error, tip.distanceTo(trace[a.userData.sourceStart + i]))
  }
  console.log(a.name, a.duration, 'max tip error', error)
  assert(error < 0.0001)
  ac.stop()
}
