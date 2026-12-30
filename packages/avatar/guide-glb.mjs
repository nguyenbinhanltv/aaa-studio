// A self-contained skinned GLB with the same layout in Node and in a browser worker.
import { Box3, Matrix4 } from 'three'
const protocol = 'aaa.part/1'

export function glb(guide, mesh, source) {
  const buffers = [], bufferViews = [], accessors = []
  let offset = 0
  function add(array, type, size, target, bounds) {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target })
    accessors.push({ bufferView: bufferViews.length - 1, componentType: array instanceof Uint16Array ? 5123 : 5126,
      count: array.length / size, type, ...(bounds ? { min: bounds.min.toArray(), max: bounds.max.toArray() } : {}) })
    const padding = (4 - bytes.length % 4) % 4
    buffers.push({ bytes, at: offset })
    offset += bytes.length + padding
    return accessors.length - 1
  }
  const attributes = {
    POSITION: add(mesh.p, 'VEC3', 3, 34962, new Box3().setFromArray(mesh.p)),
    NORMAL: add(mesh.normal, 'VEC3', 3, 34962),
    TEXCOORD_0: add(mesh.uv, 'VEC2', 2, 34962),
    JOINTS_0: add(mesh.joints, 'VEC4', 4, 34962),
    WEIGHTS_0: add(mesh.weights, 'VEC4', 4, 34962),
    _STUDIO_MASK: add(mesh.colours, 'VEC3', 3, 34962),
  }
  const indices = add(mesh.indices, 'SCALAR', 1, 34963)
  const nodes = [{ name: guide.kind, mesh: 0, skin: 0 }]
  const joints = mesh.bones.map((b, i) => {
    const at = i ? b.clone().sub(mesh.bones[i - 1]) : b
    const children = i < mesh.bones.length - 1 ? [i + 2] : undefined
    nodes.push({ name: 'part_' + i, translation: at.toArray(), children })
    return i + 1
  })
  const matrices = mesh.bones.flatMap(b => new Matrix4().makeTranslation(-b.x, -b.y, -b.z).toArray())
  const inverseBindMatrices = add(Float32Array.from(matrices), 'MAT4', 16)
  const part = { protocol, source, kind: guide.kind, anchor: guide.anchor, lod: mesh.lod }
  const json = {
    asset: { version: '2.0', generator: protocol }, extras: { studioPart: part },
    scene: 0, scenes: [{ nodes: [0, 1] }], nodes, skins: [{ skeleton: 1, joints, inverseBindMatrices }],
    meshes: [{ primitives: [{ attributes, indices, material: 0 }] }],
    materials: [{ name: 'Unpainted', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } }],
    accessors, bufferViews, buffers: [{ byteLength: offset }],
  }
  if (guide.spring) {
    json.extensionsUsed = ['VRMC_springBone']
    json.extensions = { VRMC_springBone: { specVersion: '1.0', springs: [{ name: guide.kind, joints: joints.map(node =>
      ({ node, hitRadius: guide.thickness / 2, stiffness: guide.dynamics?.stiffness ?? 1, gravityPower: guide.dynamics?.gravity ?? 0.12, dragForce: guide.dynamics?.drag ?? 0.45 })) }] } }
  }
  const meta = new TextEncoder().encode(JSON.stringify(json))
  const size = Math.ceil(meta.length / 4) * 4
  const out = new Uint8Array(28 + size + offset), view = new DataView(out.buffer)
  ;[0x46546c67, 2, out.length, size, 0x4e4f534a].forEach((v, i) => view.setUint32(4 * i, v, true))
  out.fill(32, 20, 20 + size).set(meta, 20)
  view.setUint32(20 + size, offset, true)
  view.setUint32(24 + size, 0x004e4942, true)
  for (const { bytes, at } of buffers) out.set(bytes, 28 + size + at)
  return out
}
