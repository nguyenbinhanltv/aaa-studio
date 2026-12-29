// Two independent scenes. Drive one with Studio's ordinary mixer clip. The other only sees the
// exported file through Three's standard loader. This catches mistakes in node indices and binding.
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { coverage, silhouette } from '../../packages/avatar/silhouette.mjs'
import { chunks, join } from './vrm-kinds.mjs'

// Make a non-constant second UV set and vertex alpha so an exporter cannot pass by recreating defaults.
function painted(source) {
  const { json, bin } = chunks(source)
  const pieces = [bin]
  let size = bin.length
  for (const group of json.meshes) for (const p of group.primitives) {
    const count = json.accessors[p.attributes.POSITION].count
    function add(data, type) {
      const bufferView = json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: data.byteLength, target: 34962 }) - 1
      size += data.byteLength
      pieces.push(Buffer.from(data.buffer))
      return json.accessors.push({ bufferView, componentType: 5126, type, count }) - 1
    }
    p.attributes.TEXCOORD_1 = add(Float32Array.from({ length: count * 2 }, (_, i) => (i % 11) / 11), 'VEC2')
    p.attributes.COLOR_0 = add(Float32Array.from({ length: count * 4 }, (_, i) => (i % 19 + 1) / 20), 'VEC4')
  }
  json.buffers[0].byteLength = size
  return join(json, Buffer.concat(pieces))
}
const load = (bytes) => new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
const player = (scene, clip) => {
  const mixer = new T.AnimationMixer(scene)
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  return (t) => {
    mixer.setTime(t)
    scene.updateMatrixWorld(true)
  }
}
const world = (node) => node.getWorldPosition(new T.Vector3())
function geometry(scene) {
  const meshes = []
  scene.traverse(c => { if (c.isSkinnedMesh) meshes.push(c) })
  assert.ok(meshes.length >= 4)
  const points = () => meshes.map(mesh => {
    const data = new Float32Array(3 * mesh.geometry.attributes.position.count)
    const v = new T.Vector3()
    for (let i = 0; i < data.length / 3; i++)
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(data, i * 3)
    return data
  })
  return { meshes, points, indices: meshes.map(m => m.geometry.index.array) }
}
export async function parity(lib, source, motion, options) {
  const input = painted(source)
  const { json } = chunks(input)
  const map = json.extensions.VRMC_vrm.humanoid.humanBones
  const before = await load(input)
  const names = Object.keys(map)
  const namedBones = (scene) => new Map(names.map(b => [b, scene.getObjectByName(json.nodes[map[b].node].name)]))
  const bones = namedBones(before.scene)
  const body = lib.shod(lib.bodyOf({ root: before.scene, bones }))
  const preview = player(before.scene, lib.clipOf('preview', motion, body))
  const baked = lib.animatedCopy(input, motion, options, body)
  const after = await load(baked.bytes)
  const fresh = namedBones(after.scene)
  assert.equal(after.animations.length, 1)
  const restored = player(after.scene, after.animations[0])
  const a = geometry(before.scene), b = geometry(after.scene)
  assert.deepEqual(b.indices, a.indices)
  for (const [i, m] of a.meshes.entries()) {
    const copy = b.meshes[i]
    assert.equal(copy.material.name, m.material.name)
    for (const attr of ['uv', 'uv1', 'color', 'skinWeight', 'skinIndex']) {
      assert.ok(m.geometry.attributes[attr]?.count)
      assert.deepEqual(copy.geometry.attributes[attr].array, m.geometry.attributes[attr].array)
    }
  }
  const face = json.extensions.VRMC_vrm.expressions.preset.happy.morphTargetBinds[0]
  const field = ({ meshes }) => meshes.filter(m => m.morphTargetInfluences?.length).map(m => m.morphTargetInfluences)
  const local = field(a), imported = field(b)
  assert.equal(local.length, 2)
  assert.equal(imported.length, local.length)
  const box = { x: 0, y: 0.84, z: 0, span: 2.1 }
  const angles = [0, Math.PI / 4, Math.PI / 2]
  let worst = { mm: -1 }, minIou = 1, masks = 0, maxWeight = 0, moved = false
  const last = (motion.frames.length - 1) * 2
  const photos = new Set([0, 1, 37, 60, 75, Math.floor(last / 2), last - 1, last])
  for (let i = 0; i <= last; i++) {
    const t = i / 120
    preview(t)
    restored(t)
    for (const [j, weights] of local.entries()) {
      weights[face.index] = face.weight * options.weight('happy', t)
      maxWeight = Math.max(maxWeight, Math.abs(weights[face.index] - imported[j][face.index]))
    }
    for (const name of names) {
      const source = world(bones.get(name)), file = world(fresh.get(name))
      const mm = source.distanceTo(file) * 1000
      if (mm > worst.mm) worst = { mm, frame: i / 2, name, source: source.toArray(), file: file.toArray() }
    }
    if (!photos.has(i)) continue
    const reference = a.points(), model = b.points()
    for (const angle of angles) {
      const expected = silhouette(reference, a.indices, angle, box)
      const imported = silhouette(model, b.indices, angle, box)
      const { iou, both } = coverage(expected, imported)
      assert.ok(both > 1000, 'cannot compare empty views')
      minIou = Math.min(minIou, iou)
      masks++
      if (!moved) {
        const shifted = silhouette(model, b.indices, angle, { ...box, x: box.x + 0.05 })
        assert.ok(coverage(expected, shifted).iou < 0.98, 'a wrong registration must fail')
        moved = true
      }
    }
  }
  assert.ok(worst.mm <= 0.1 && worst.mm >= 0, JSON.stringify(worst))
  assert.ok(maxWeight < 1e-5, 'morph weight drift ' + maxWeight)
  assert.ok(minIou >= 0.98 && masks === 24, 'silhouette IoU ' + minIou)
  return { worst, joints: names.length, samples: last + 1, maxWeight, minIou, masks }
}
