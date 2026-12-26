// The small figure of packages/avatar/sample-vrm.mjs as a plain GLB whose bones have the names another program gives them,
// with clips of its own. For the tests of what reads a skeleton by its names, or a motion they know frame by frame.
//   riggedGlb((name) => 'mixamorig:' + name) -> Uint8Array; `name` as the VRM standard has it ("leftUpperArm", "hair0")
//       with one clip "wave" of 1 s: the left hand folded back along its forearm by 170 degrees for the whole of it
//   riggedGlb(named, [{ name, tracks }])      with these clips; a track as three.js has it: { name: "leftHand.quaternion"
//       (the VRM name, .quaternion or .position), times, values }. Keys that several clips have as one and the same array
//       stand in the file once
//   turned(axis, degrees)                      the quaternion of a turn about x, y or z (0, 1, 2)
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import { glb } from './clip-glb.mjs'

export function turned(axis, degrees) {
  const half = (degrees * Math.PI) / 360, q = [0, 0, 0, Math.cos(half)]
  q[axis] = Math.sin(half)
  return q
}
const PATH = { quaternion: ['rotation', 'VEC4', 4], position: ['translation', 'VEC3', 3] }
const WAVE = [{ name: 'wave', tracks: [{ name: 'leftHand.quaternion', times: [0, 1], values: [...turned(2, 170), ...turned(2, 170)] }] }]

export function riggedGlb(named = (name) => name, clips = WAVE) {
  const file = sampleVRM(), view = new DataView(file.buffer, file.byteOffset), length = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + length)))
  const bin = file.slice(28 + length, 28 + length + view.getUint32(20 + length, true))
  for (const m of json.materials) delete m.extensions
  delete json.extensions
  delete json.extensionsUsed
  const nodes = new Map(json.nodes.map((n, i) => [n.name[0].toLowerCase() + n.name.slice(1), i]))
  for (const n of json.skins[0].joints.map((i) => json.nodes[i])) if (!n.name.startsWith('Hair')) n.name = named(n.name[0].toLowerCase() + n.name.slice(1))
  // The keys of the clips after the figure's own bytes.
  const floats = [], from = Math.ceil(bin.byteLength / 4) * 4, written = new Map()
  const put = (values, type, wide, extra) => {
    if (written.has(values)) return written.get(values)
    json.bufferViews.push({ buffer: 0, byteOffset: from + floats.length * 4, byteLength: values.length * 4 })
    for (const v of values) floats.push(v)
    written.set(values, json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5126, count: values.length / wide, type, ...extra }) - 1)
    return written.get(values)
  }
  json.animations = clips.map(({ name, tracks }) => {
    const animation = { name, samplers: [], channels: [] }
    for (const { name: of, times, values } of tracks) {
      const [bone, property] = of.split('.'), [path, type, wide] = PATH[property]
      animation.samplers.push({ input: put(times, 'SCALAR', 1, { min: [times[0]], max: [times.at(-1)] }), output: put(values, type, wide), interpolation: 'LINEAR' })
      animation.channels.push({ sampler: animation.samplers.length - 1, target: { node: nodes.get(bone), path } })
    }
    return animation
  })
  const keys = new Float32Array(floats), all = new Uint8Array(from + keys.byteLength)
  all.set(bin)
  all.set(new Uint8Array(keys.buffer), from)
  json.buffers = [{ byteLength: all.byteLength }]
  return glb(json, all)
}
