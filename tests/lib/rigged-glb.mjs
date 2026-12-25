// The small figure of packages/avatar/sample-vrm.mjs as a plain GLB whose bones have the names another program gives them,
// with one clip "wave" of 1 s: the left hand folded back along its forearm by 170 degrees for the whole of it. For the tests
// of what reads a skeleton by its names.
//   riggedGlb((name) => 'mixamorig:' + name) -> Uint8Array; `name` as the VRM standard has it ("leftUpperArm", "hair0")
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import { glb } from './clip-glb.mjs'

export function riggedGlb(named, clip = 'wave') {
  const file = sampleVRM(), view = new DataView(file.buffer, file.byteOffset), length = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + length)))
  const bin = file.slice(28 + length, 28 + length + view.getUint32(20 + length, true))
  for (const m of json.materials) delete m.extensions
  delete json.extensions
  delete json.extensionsUsed
  const at = (bone) => json.nodes.findIndex((n) => n.name === bone[0].toUpperCase() + bone.slice(1))
  const hand = at('leftHand')
  for (const n of json.skins[0].joints.map((i) => json.nodes[i])) if (!n.name.startsWith('Hair')) n.name = named(n.name[0].toLowerCase() + n.name.slice(1))
  const turn = (170 * Math.PI) / 360, keys = new Float32Array([0, 1, 0, 0, Math.sin(turn), Math.cos(turn), 0, 0, Math.sin(turn), Math.cos(turn)])
  const all = new Uint8Array(Math.ceil(bin.byteLength / 4) * 4 + keys.byteLength), from = all.byteLength - keys.byteLength
  all.set(bin)
  all.set(new Uint8Array(keys.buffer), from)
  json.buffers = [{ byteLength: all.byteLength }]
  json.bufferViews.push({ buffer: 0, byteOffset: from, byteLength: 8 }, { buffer: 0, byteOffset: from + 8, byteLength: 32 })
  const views = json.bufferViews.length
  json.accessors.push({ bufferView: views - 2, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] }, { bufferView: views - 1, componentType: 5126, count: 2, type: 'VEC4' })
  const accessors = json.accessors.length
  json.animations = [{ name: clip, samplers: [{ input: accessors - 2, output: accessors - 1, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: hand, path: 'rotation' } }] }]
  return glb(json, all)
}
