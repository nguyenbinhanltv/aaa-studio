// Optional. tests/motion-model.mjs writes the fixture and pipelines/blender/animation.py exports both FBXs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { animation, ends } from './lib/animation.mjs'

const dir = process.argv[2], sub = process.argv[3] || 'blender'
const source = JSON.parse(readFileSync(join(dir,'wave.json')))
const report = JSON.parse(readFileSync(join(dir,sub,'exchange.json')))
const { T, openFile, openFbx, humansOf, readGlb, nodesOf, animationOf } = await animation('open', 'fbx', 'names', 'glb')
// Measure changes in world orientation. FBX can assign different local axes to the same bones.
const model = readGlb(readFileSync(join(dir, 'wave.glb')))
const { root: scene, nodes } = nodesOf(model)
const bones = model.json.extensions.VRMC_vrm.humanoid.humanBones
const reference = new T.AnimationMixer(scene)
const playing = reference.clipAction(animationOf(model, new Set(nodes.keys()), 600)).setLoop(T.LoopOnce, 1)
playing.clampWhenFinished = true
playing.play()
const turn = node => node.getWorldQuaternion(new T.Quaternion()).normalize()
const turns = source.map((_, i) => {
  reference.setTime(i / 60)
  scene.updateMatrixWorld(true)
  return Object.fromEntries(Object.entries(bones).map(([name, { node }]) => [name, turn(nodes[node])]))
})
const distance = (a,b) => 1000 * Math.hypot(...a.map((v,j) => v - b[j]))
const errors = []
let max = 0
for(const [i, frame] of report.paths.entries()) {
  const at = Math.min(source.length - 1, i * 60 / report.fps)
  if (Math.abs(Math.round(at) - at) > 1e-6) continue
  const expected = source[Math.round(at)]
  for(const b of ends) max = Math.max(max, distance(expected[b], frame[b]))
}
console.log('[Blender]', report.blender, report.fps, report.uv, 'sample error mm', max)
if(max > 5) errors.push('import position')
for (const file of report.files) {
  const bytes = new Uint8Array(readFileSync(join(dir,sub,file)))
  const { root, clips } = openFbx(bytes)
  const skeleton = humansOf(root)
  const layers = []
  root.traverse((n) => {
    if (!n.isSkinnedMesh) return
    const { position, ...attributes } = n.geometry.attributes
    const uv = Object.keys(attributes).filter((k) => /^uv\d*$/.test(k))
    layers.push(uv.length)
    for (const key of uv) {
      const a = attributes[key]
      assert.equal(a.count, position.count)
      assert.ok(a.array.every(Number.isFinite))
    }
    if (uv.length > 2) assert.notDeepEqual(attributes.uv1.array, attributes.uv2.array)
  })
  assert.deepEqual(layers.sort(), file === 'character.fbx' ? Object.values(report.uv).sort() : [])
  const from = await openFile(bytes)
  console.log(file, 'bones', skeleton.size, 'clips', clips.map((c) => c.duration), from.refused || from.clips)
  if ('refused' in from) errors.push(file + ' ' + from.refused)
  else {
    const result = from.read(0)
    if ('refused' in result) errors.push(result.refused)
    else console.log('Studio frames', result.recorded.frames.length)
  }
  const clip = clips[0]
  if (!clip) { errors.push(file + ' missing take'); continue }
  const mixer = new T.AnimationMixer(root)
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  const rest = new Map()
  let maxDelta = 0, maxRelative = 0, maxDegrees = 0, worst = null
  for(const [i, expected] of source.entries()) {
    mixer.setTime(Math.min(clip.duration, i / 60))
    root.updateMatrixWorld(true)
    for (const [name, node] of skeleton) {
      if (!turns[i][name]) continue
      const q = turn(node)
      if (i === 0) rest.set(name, q.clone().invert().multiply(turns[0][name]))
      maxDegrees = Math.max(maxDegrees, T.MathUtils.radToDeg(q.multiply(rest.get(name)).angleTo(turns[i][name])))
    }
    const points = Object.fromEntries(ends.map((b) => [b, skeleton.get(b).getWorldPosition(new T.Vector3()).multiplyScalar(0.01).toArray()]))
    for(const b of ends) {
      const d = distance(points[b], expected[b])
      if (d > maxDelta) { maxDelta = d; worst = [i, b, points[b], expected[b]] }
      const local = (sample) => sample[b].map((x,j) => x - sample.hips[j])
      maxRelative = Math.max(maxRelative, distance(local(points), local(expected)))
    }
  }
  assert.ok(rest.size >= ends.length)
  console.log('rotation (degrees)', maxDegrees, 'bones', rest.size)
  assert.ok(maxDegrees < 1, file + ' rotation')
  console.log('endpoints (mm)', maxDelta, 'relative (mm)', maxRelative, 'worst', worst)
  if (Math.abs(clip.duration - report.seconds) * 60 > 1.01) errors.push('duration')
  if (maxDelta > 5) errors.push(file + ' position')
}
assert.deepEqual(errors, [])
