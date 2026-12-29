// Build and read independently. Never load a project model and never write one to tracked source.
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { parity } from './lib/motion-parity.mjs'
import { animation, digest, ends, of } from './lib/animation.mjs'

const lib = await animation('model-animation','glb','body','source','human')
const { T, bodyOf, nodesOf, readGlb, animationOf, shod, animatedCopy, modelTakes, HUMANS } = lib
const source = sampleVRM(), was = digest(source)
const glb = readGlb(source), { root, nodes } = nodesOf(glb)
const map = glb.json.extensions.VRMC_vrm.humanoid.humanBones
const bones = new Map(HUMANS.filter((b) => map[b]).map((b) => [b, nodes[map[b].node]]))
const body = shod(bodyOf({ root, bones }))
const wave = of(lib, body, 'wave-1')
const options = { name: 'Take 1', inPlace: false, scope: 'private', expressions: ['happy','noSuchExpression'], weight: (_k,t) => Math.min(1,t) }
const first = animatedCopy(source, wave, options, body)
assert.equal(first.index, 0)
assert.ok(first.skipped.includes('noSuchExpression'))
assert.ok(first.morphs > 0)
for(let i = 1; i < 10; i++) assert.equal(digest(animatedCopy(source, wave, options, body).bytes), digest(first.bytes))
const more = animatedCopy(first.bytes, wave, { ...options, name: 'Take 2' })
const replaced = animatedCopy(more.bytes, wave, { ...options, name: 'Swap', replace: 0 })
assert.deepEqual(modelTakes(source), [])
assert.deepEqual(modelTakes(first.bytes), ['Take 1'])
assert.deepEqual(modelTakes(more.bytes), ['Take 1','Take 2'])
assert.deepEqual(modelTakes(replaced.bytes), ['Swap','Take 2'])
assert.equal(digest(source), was)
assert.throws(() => animatedCopy(source, wave, { ...options, replace: 0 }))
assert.throws(() => animatedCopy(source.subarray(0, 100), wave, options))
assert.throws(() => animatedCopy(source, wave, options, lib.dressed(lib.BODIES.figure())))
const secondary = new Map(glb.json.extensions.VRMC_springBone.springs[0].joints.slice(0, -1).map(({ node }) =>
  [node, Float32Array.from({ length: wave.frames.length * 4 }, (_, i) => i % 4 === 3 ? 1 : 0)]))
const baked = readGlb(animatedCopy(source, wave, { ...options, secondary }).bytes)
assert(!baked.json.extensions.VRMC_springBone)
assert(!baked.json.extensionsUsed.includes('VRMC_springBone'))
assert.equal(baked.json.animations[0].extras.studio.spring, 'baked')
assert.deepEqual(baked.json.animations[0].extras.studio.springSetup, glb.json.extensions.VRMC_springBone)
assert.throws(() => animatedCopy(first.bytes, wave, { ...options, secondary }))
assert.throws(() => animatedCopy(source, wave, { ...options, secondary: new Map([...secondary].slice(1)) }))
const reread = readGlb(replaced.bytes)
for (const key of ['nodes','meshes','skins','materials','images','textures','extensions','extensionsUsed','scenes']) assert.deepEqual(reread.json[key], glb.json[key])
assert.deepEqual(reread.bin.subarray(0, glb.bin.length), glb.bin)
assert.deepEqual(reread.json.bufferViews.slice(0, glb.json.bufferViews.length), glb.json.bufferViews)
assert.deepEqual(reread.json.accessors.slice(0, glb.json.accessors.length), glb.json.accessors)
const fresh = nodesOf(reread)
const clip = animationOf(reread, new Set(fresh.nodes.keys()), 600)
assert.ok(Math.abs(clip.duration - (wave.frames.length - 1)/60) < 1e-6)
const mixer = new T.AnimationMixer(fresh.root)
const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
action.clampWhenFinished = true
action.play()
let max = 0
for (const [i, f] of wave.frames.entries()) {
  mixer.setTime(i / 60)
  fresh.root.updateMatrixWorld(true)
  for (const b of ends) {
    const v = new T.Vector3().setFromMatrixPosition(fresh.nodes[map[b].node].matrixWorld).applyMatrix4(body.space)
    max = Math.max(max, v.distanceTo(f.at.get(b)) * 1000)
  }
}
assert.ok(max <= 0.1, max)
console.log('[model-animation] 10 stable bakes, append and replace, original BIN, skin and morphs intact, max error (mm)', max)
const report = await parity(lib, source, wave, options)
console.log('[model-animation] independent GLTFLoader', JSON.stringify(report))
if (process.argv[2]) {
  const dir = process.argv[2]
  assert.match(dir, /^work[\\/][a-z0-9-]+$/)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'parity.json'), JSON.stringify(report, null, 2))
  writeFileSync(join(dir, 'wave.glb'), first.bytes)
  writeFileSync(join(dir, 'wave.json'), JSON.stringify(wave.frames.map((frame) => Object.fromEntries(ends.map((b) => [b, frame.at.get(b).toArray()])))))
}
