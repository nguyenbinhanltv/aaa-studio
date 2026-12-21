import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { hits, clips } from '../../projects/studio-demo/content/effects/hiyuki-water/score.mjs'
import assert from 'node:assert/strict'
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const data = readFileSync('work/hiyuki-water/r2/Hiyuki-Water.glb')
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
  return grip.localToWorld(new T.Vector3(-0.00025947, 0.7942165, -0.1604652))
}
assert.equal(animations.length, clips.length)
const play = (a) => mixer.clipAction(a).setLoop(T.LoopOnce, 1).play()
const act = play(animations[0])
act.clampWhenFinished = true
const at = (n) => scene.getObjectByName(n).getWorldPosition(new T.Vector3())
const metrics = JSON.parse(readFileSync('work/hiyuki-water/r2/metrics.json'))
const tips = [],
  m = [],
  trace = [],
  floor = meshes.map((m) => [m.name, 1, 0]),
  speeds = []
for (let f = 0; f <= 1080; f++) {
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
  assert(metrics[f][5] < 0.00001, 'grip or foot solve F' + f)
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
  })
  if (f) speeds.push([tip.distanceTo(trace.at(-1)) * 60, f])
  trace.push(tip)
  assert(Number.isFinite(tip.y) && tip.y > 0)
  meshes.forEach((m, k) => {
    const p = m.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      if (v.y > 0.58 && !(f >= 632 && f <= 654)) continue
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
for (const a of m) assert(a.skull > 0.165, 'head F' + a.frame)
for (const [lo, hi] of [
  [0, 295],
  [348, 489],
  [665, 830],
  [945, 1080],
]) {
  for (const s of ['L', 'R']) {
    const drift = Math.max(...m.slice(lo, hi + 1).map((row) => row[s].distanceTo(m[lo][s])))
    console.log('plant', lo, s, drift)
    assert(drift < 0.00001)
  }
}
for (const [start, end] of [
  [309, 325],
  [586, 650],
])
  assert(m.slice(start, end + 1).every((row) => row.feet > 0.13))
assert(m[609].hip > 2.6 && m[656].hip < 0.5)
// The blade hangs to screen left during the hold and snaps up before the dive.
for (let f=591;f<=635;f++) {
  assert(tips[f].x < -.18 && tips[f].y < -.7, 'blade hold F'+f)
  assert(m[f].L.y > m[f].R.y+.28, 'bent leading leg F'+f)
}
assert(trace[639].y>3.45 && trace[653].y<.35 && trace[656].y>1.3)
assert(trace[944].y>1.94 && trace[951].y<.5)
assert(metrics[643][11][1] < metrics[643][10][1], 'inverted tuck')
for (const [f, x, z] of [
  [529, -1.51, 2.87],
  [555, 1.34, 4.62],
  [656, 1.06, 8.18],
]) {
  const p = trace[f].clone(),
    a = p.clone().addScaledVector(tips[f], -0.75)
  const target = new T.Vector3(x, p.y, z)
  const offset = target.distanceTo(new T.Line3(a, p).closestPointToPoint(target, true, w))
  console.log('cut', f, offset)
  assert(offset < 0.23)
}
const cues = JSON.parse(readFileSync('work/hiyuki-water/r2/audio/cues.json'))
assert.equal(cues.style.id, 1878365376)
for (const line of cues.takes) assert(line.frame < line.last && line.last < line.through + 1)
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
