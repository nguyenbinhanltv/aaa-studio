// A skeleton with its clips as a file of another program, made in code: what packages/animation/gate/given.ts `foreign` gives, or
// any bare tree of three.js bones. For the tests of what opens such files (packages/animation/open.ts).
//   glbOf(root, clips, { gltf, asset, skin, pack }) -> bytes: a .glb, or a .gltf with its numbers inside
//       skin: { [node name]: Matrix4 }   where each bone stood when the skin was made, for a figure that lies in its file
//       pack: MeshoptEncoder of meshoptimizer: the numbers lie packed, as gltf-transform and gltfpack leave them
//   fbxOf(root, clips, { up, late, thin }) -> bytes: a text FBX 7.4, turns in degrees as Maya and Blender write them
//       up: 2   the file says that z is up;  late: seconds before the first key
//       thin    keys go that a straight line comes this close to, in degrees: each angle keeps others, as Blender leaves them
//   binaryFbx(...records) -> bytes: a binary FBX of any records, with VALUE.text, .id and .list for what is in them
import { Euler, Matrix4, PropertyBinding, Quaternion } from 'three'
import { glb } from './clip-glb.mjs'

const below = (root) => { const all = []; for (const child of root.children) child.traverse((o) => all.push(o)); return all }
/** The node and the property that a track moves. */
const partsOf = (root, name) => { const { nodeName, propertyName } = PropertyBinding.parseTrackName(name); return [PropertyBinding.findNode(root, nodeName), propertyName] }
const PATH = { quaternion: ['rotation', 'VEC4', 4], position: ['translation', 'VEC3', 3], scale: ['scale', 'VEC3', 3] }

export function glbOf(root, clips, { gltf = false, asset = {}, skin, pack } = {}) {
  const all = below(root), floats = [], bufferViews = [], accessors = []
  const put = (values, type, wide, extra) => {
    bufferViews.push({ buffer: 0, byteOffset: floats.length * 4, byteLength: values.length * 4 })
    for (const v of values) floats.push(v)
    return accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: values.length / wide, type, ...extra }) - 1
  }
  const nodes = all.map((o) => ({ name: o.name, translation: o.position.toArray(), rotation: o.quaternion.toArray(), scale: o.scale.toArray(), ...(o.children.length && { children: o.children.map((c) => all.indexOf(c)) }) }))
  const animations = clips.map((clip) => {
    const samplers = [], channels = []
    for (const { name, times, values } of clip.tracks) {
      const [node, property] = partsOf(root, name), [path, type, wide] = PATH[property]
      samplers.push({ input: put(times, 'SCALAR', 1, { min: [times[0]], max: [times.at(-1)] }), output: put(values, type, wide), interpolation: 'LINEAR' })
      channels.push({ sampler: samplers.length - 1, target: { node: all.indexOf(node), path } })
    }
    return { name: clip.name, samplers, channels }
  })
  const skins = skin && [{ joints: all.flatMap((o, i) => (skin[o.name] ? [i] : [])), inverseBindMatrices: put(all.flatMap((o) => (skin[o.name] ? new Matrix4().copy(skin[o.name]).invert().toArray() : [])), 'MAT4', 16) }]
  let bin = new Uint8Array(new Float32Array(floats).buffer)
  const packs = pack && { extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'] }
  if (pack) {
    const parts = []
    let from = 0
    for (const [i, view] of bufferViews.entries()) {
      const { count } = accessors[i], byteStride = view.byteLength / count
      const part = pack.encodeGltfBuffer(bin.subarray(view.byteOffset, view.byteOffset + view.byteLength), count, byteStride, 'ATTRIBUTES')
      view.byteOffset = 0
      view.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: from, byteLength: part.length, byteStride, count, mode: 'ATTRIBUTES' } }
      parts.push(part, new Uint8Array(-part.length & 3))
      from += part.length + (-part.length & 3)
    }
    bin = new Uint8Array(Buffer.concat(parts))
  }
  const json = { asset: { version: '2.0', ...asset }, ...packs, scene: 0, scenes: [{ nodes: root.children.map((c) => all.indexOf(c)) }], nodes, animations, ...(skins && { skins }), accessors, bufferViews, buffers: [{ byteLength: bin.length }] }
  if (!gltf) return glb(json, bin)
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + Buffer.from(bin).toString('base64')
  return new TextEncoder().encode(JSON.stringify(json))
}

const TICKS = 46186158000, DEG = 180 / Math.PI
/** A record of a text FBX with what is in it: three.js reads one by its tabs. */
export const record = (head, ...lines) => [`${head} {`, ...lines.flat().map((line) => '\t' + line), '}']
const numbers = (name, values) => record(`${name}: *${values.length}`, `a: ${values.join(',')}`)
const property = (name, kind, ...values) => `P: "${name}", "${kind}", "", "A",${values.join(',')}`
/** The keys that must stay so that straight lines between them come `near` to all the others. */
function kept(times, values, near, from = 0, to = values.length - 1) {
  let far = near, at = 0
  for (let i = from + 1; i < to; i++) {
    const beside = Math.abs(values[i] - values[from] - ((values[to] - values[from]) * (times[i] - times[from])) / (times[to] - times[from]))
    if (!near || beside > far) { far = beside; at = i; if (!near) break }
  }
  return at ? [...kept(times, values, near, from, at), ...kept(times, values, near, at, to).slice(1)] : [from, to]
}
export function fbxOf(root, clips, { up = 1, late = 0, thin = 0 } = {}) {
  const all = below(root), objects = [], links = []
  let last = 1000
  const id = () => ++last, idOf = new Map(all.map((o) => [o, id()]))
  // FBX turns about x first, then y, then z.
  const euler = (q) => { const e = new Euler().setFromQuaternion(q, 'ZYX'); return [e.x * DEG, e.y * DEG, e.z * DEG] }
  for (const o of all) {
    objects.push(...record(`Model: ${idOf.get(o)}, "Model::${o.name}", "${o.isBone ? 'LimbNode' : 'Null'}"`, record('Properties70: ', property('Lcl Translation', 'Lcl Translation', ...o.position.toArray()), property('Lcl Rotation', 'Lcl Rotation', ...euler(o.quaternion)), property('Lcl Scaling', 'Lcl Scaling', ...o.scale.toArray()))))
    links.push(`C: "OO",${idOf.get(o)},${o.parent === root ? 0 : idOf.get(o.parent)}`)
  }
  for (const clip of clips) {
    const stack = id(), layer = id()
    objects.push(...record(`AnimationStack: ${stack}, "AnimStack::${clip.name}", ""`), ...record(`AnimationLayer: ${layer}, "AnimLayer::BaseLayer", ""`))
    links.push(`C: "OO",${layer},${stack}`, `C: "OO",${stack},0`)
    for (const { name, times, values } of clip.tracks) {
      const [node, path] = partsOf(root, name), wide = path === 'quaternion' ? 4 : 3
      if (path === 'scale') continue
      const keys = Array.from(times, (_, i) => Array.from(values.slice(i * wide, i * wide + wide)))
      let was = null
      const rows = path === 'position' ? keys : keys.map((q) => {
        let now = euler(new Quaternion(...q))
        // The same turn said so that it is near the last one: 179 and -179 degrees are neighbours.
        if (was) {
          const near = (e) => e.map((a, c) => a - 360 * Math.round((a - was[c]) / 360)), far = (e) => Math.max(...e.map((a, c) => Math.abs(a - was[c])))
          const other = near([now[0] + 180, 180 - now[1], now[2] + 180])
          now = near(now)
          if (far(other) < far(now)) now = other
        }
        return (was = now)
      })
      const curves = id(), what = path === 'position' ? 'T' : 'R'
      objects.push(...record(`AnimationCurveNode: ${curves}, "AnimCurveNode::${what}", ""`, record('Properties70: ', ...['X', 'Y', 'Z'].map((axis, c) => property('d|' + axis, 'Number', rows[0][c])))))
      links.push(`C: "OO",${curves},${layer}`, `C: "OP",${curves},${idOf.get(node)}, "Lcl ${what === 'T' ? 'Translation' : 'Rotation'}"`)
      for (const [c, axis] of ['X', 'Y', 'Z'].entries()) {
        const curve = id(), stay = path === 'quaternion' ? kept(times, rows.map((r) => r[c]), thin) : rows.map((_, i) => i)
        objects.push(...record(`AnimationCurve: ${curve}, "AnimCurve::", ""`, 'Default: 0', 'KeyVer: 4008', numbers('KeyTime', stay.map((i) => Math.round((times[i] + late) * TICKS))), numbers('KeyValueFloat', stay.map((i) => rows[i][c]))))
        links.push(`C: "OP",${curve},${curves}, "d|${axis}"`)
      }
    }
  }
  const whole = (name, value) => `P: "${name}", "int", "Integer", "",${value}`
  return new TextEncoder().encode(['; FBX 7.4.0 project file', '; made by aaa-studio tests/lib/motion-files.mjs', ...record('FBXHeaderExtension: ', 'FBXHeaderVersion: 1003', 'FBXVersion: 7400'), ...record('GlobalSettings: ', 'Version: 1000', record('Properties70: ', whole('UpAxis', up), whole('UpAxisSign', 1), property('UnitScaleFactor', 'double', 1))), ...record('Objects: ', ...objects), ...record('Connections: ', ...links), ''].join('\n'))
}

// ---- An FBX in its binary form, record by record, for what no program would write -----------------------------------------
const u32 = (n) => Buffer.from(Uint32Array.of(n).buffer)
export const VALUE = {
  text: (s) => Buffer.concat([Buffer.from('S'), u32(s.length), Buffer.from(s)]),
  id: (n) => Buffer.concat([Buffer.from('L'), Buffer.from(BigInt64Array.of(BigInt(n)).buffer)]),
  /** `count` numbers of a kind, as the bytes of a packed list say it. */
  list: (kind, count, packed) => Buffer.concat([Buffer.from(kind), u32(count), u32(1), u32(packed.length), packed]),
}
/** Records are `[name, values, records inside]`. */
export function binaryFbx(...all) {
  const write = ([name, values, inside = []], at) => {
    const own = Buffer.concat(values), parts = [Buffer.from([name.length]), Buffer.from(name), own]
    let end = at + 13 + name.length + own.length
    for (const each of inside) parts.push(write(each, end)), (end += parts.at(-1).length)
    if (inside.length) parts.push(Buffer.alloc(13)), (end += 13)
    return Buffer.concat([u32(end), u32(values.length), u32(own.length), ...parts])
  }
  const out = [Buffer.from('Kaydara FBX Binary  \0\x1a\0', 'latin1'), u32(7400)]
  let at = 27
  for (const each of all) out.push(write(each, at)), (at += out.at(-1).length)
  return new Uint8Array(Buffer.concat([...out, Buffer.alloc(13 + 177)]))
}
