// Optional. tests/motion-model-copy.mjs writes the fixture and pipelines/blender/animation.py exports both FBXs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { animation, ends } from './lib/animation.mjs'

const dir = process.argv[2], sub = process.argv[3] || 'blender'
const source = JSON.parse(readFileSync(join(dir,'wave.json')))
const report = JSON.parse(readFileSync(join(dir,sub,'exchange.json')))
const { T, openFile, openFbx, humansOf } = await animation('open', 'fbx', 'names')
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
  let maxDelta = 0, maxRelative = 0, worst = null
  for(const [i, expected] of source.entries()) {
    mixer.setTime(Math.min(clip.duration, i / 60))
    root.updateMatrixWorld(true)
    const points = Object.fromEntries(ends.map((b) => [b, skeleton.get(b).getWorldPosition(new T.Vector3()).multiplyScalar(0.01).toArray()]))
    for(const b of ends) {
      const d = distance(points[b], expected[b])
      if (d > maxDelta) { maxDelta = d; worst = [i, b, points[b], expected[b]] }
      const local = (sample) => sample[b].map((x,j) => x - sample.hips[j])
      maxRelative = Math.max(maxRelative, distance(local(points), local(expected)))
    }
  }
  console.log('endpoints (mm)', maxDelta, 'relative (mm)', maxRelative, 'worst', worst)
  if (Math.abs(clip.duration - report.seconds) * 60 > 1.01) errors.push('duration')
  if (maxDelta > 5) errors.push(file + ' position')
}
assert.deepEqual(errors, [])
