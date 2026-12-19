import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const data = readFileSync('work/hiyuki-lightning/final/Hiyuki-Lightning.glb')
const { scene, animations } = await loader.parseAsync(Uint8Array.from(data).buffer, '')
const mixer = new T.AnimationMixer(scene),
  v = new T.Vector3()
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
const trace = [],
  floor = meshes.map((m) => [m.name, 1, 0]),
  speeds = []
for (let f = 0; f <= 326; f++) {
  const tip = sample(act, f)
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
