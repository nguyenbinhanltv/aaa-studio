// The made models of HU19: sound ones, and some in which the Studio cannot read something. All are built in code; the VRM is
// packages/avatar/sample-vrm.mjs with its description changed.
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import { clipGlb } from './clip-glb.mjs'

/** The description of a GLB, and what stands behind it. */
function open(bytes) {
  const b = Buffer.from(bytes), length = b.readUInt32LE(12)
  return { doc: JSON.parse(b.toString('utf8', 20, 20 + length)), rest: b.subarray(20 + length) }
}
function close({ doc, rest }) {
  const json = Buffer.from(JSON.stringify(doc)), fill = (4 - (json.length % 4)) % 4
  const head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length + fill + rest.length, json.length + fill, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, Buffer.alloc(fill, ' '), rest])
}
/** The GLB with its description changed. */
export const changed = (bytes, how) => {
  const it = open(bytes)
  how(it.doc)
  return close(it)
}
const needs = (name) => (doc) => {
  doc.extensionsUsed = [...(doc.extensionsUsed ?? []), name]
  doc.extensionsRequired = [...(doc.extensionsRequired ?? []), name]
}
export const describe = (bytes) => open(bytes).doc

/** Each with the facts it must give (packages/core/model-facts.ts). */
export function unreadGlbs() {
  const plain = Buffer.from(clipGlb()), vrm = Buffer.from(sampleVRM())
  const skinned = (doc) => doc.meshes.flatMap((m) => m.primitives).filter((p) => p.attributes.WEIGHTS_0 !== undefined)
  return {
    sound: { bytes: plain, name: 'sound.glb', facts: [] },
    'sound VRM': { bytes: vrm, name: 'sound.vrm', facts: [] },
    'without a hand': {
      bytes: changed(vrm, (doc) => delete doc.extensions.VRMC_vrm.humanoid.humanBones.leftHand),
      name: 'no-hand.vrm',
      facts: [{ is: 'bones', bones: ['leftHand'] }],
    },
    packed: { bytes: changed(plain, needs('KHR_draco_mesh_compression')), name: 'packed.glb', facts: [{ is: 'packed', with: ['Draco'] }] },
    'more weights': {
      bytes: changed(vrm, (doc) => skinned(doc).forEach((p) => Object.assign(p.attributes, { WEIGHTS_1: p.attributes.WEIGHTS_0, JOINTS_1: p.attributes.JOINTS_0 }))),
      name: 'eight-bones.vrm',
      facts: [{ is: 'weights' }],
    },
    // Its picture is only there in a way the Studio does not know: this one does not open.
    'unknown picture': {
      bytes: changed(plain, (doc) => {
        needs('MSFT_texture_dds')(doc)
        doc.images = [{ uri: 'data:image/vnd-ms.dds;base64,AAAA' }]
        doc.textures = [{ extensions: { MSFT_texture_dds: { source: 0 } } }]
        doc.materials = [...(doc.materials ?? []), { pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }]
        for (const p of doc.meshes.flatMap((m) => m.primitives)) p.material = doc.materials.length - 1
      }),
      name: 'dds.glb',
      facts: [{ is: 'unknown', extensions: ['MSFT_texture_dds'] }],
    },
    'unknown need': { bytes: changed(plain, needs('ACME_glitter')), name: 'glitter.glb', facts: [{ is: 'unknown', extensions: ['ACME_glitter'] }] },
  }
}
