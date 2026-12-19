import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import {dir,take} from './take.mjs'
const {hits,clips,length,holds}=take
import assert from 'node:assert/strict'
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const data = readFileSync(dir+'Hiyuki.glb')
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
const metrics = JSON.parse(readFileSync(dir+'metrics.json'))
const tips = [],
  m = [],
  trace = [],
  floor = meshes.map((m) => [m.name, 1, 0]),
  speeds = []
for (let f = 0; f <= length; f++) {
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
      if(v.y>.63 && d.y>.62) continue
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
for (const [lo, hi] of holds) {
  for (const s of ['L', 'R']) {
    const drift = Math.max(...m.slice(lo, hi + 1).map((row) => row[s].distanceTo(m[lo][s])))
    console.log('plant', lo, s, drift)
    assert(drift < 0.00001)
  }
}
for (const f of hits) {
 const motion=trace[f-2].distanceTo(trace[f])+trace[f+2].distanceTo(trace[f])
 console.log('swing',f+take.source,motion)
 assert(motion>.16,'stationary cut at '+f)
}
const cues = JSON.parse(readFileSync(dir+'audio/cues.json'))
assert.equal(cues.style.id, take.newSkill ? 16 : 1878365376)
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
