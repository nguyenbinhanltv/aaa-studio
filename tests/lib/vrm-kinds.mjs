// The sample VRM of the Character workshop (packages/avatar/sample-vrm.mjs), with bones for the fingers, as a VRM 1.0 and as a
// VRM 0.x: that one looks the other way in its file, so its left is on the other side there. For the tests of what a pose does.
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'

export const chunks = (bytes) => {
  const b = Buffer.from(bytes), n = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + n).toString('utf8')), bin: Buffer.from(b.subarray(20 + n + 8)) }
}
export const join = (json, bin) => {
  let text = Buffer.from(JSON.stringify(json), 'utf8')
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const head = Buffer.alloc(20), mid = Buffer.alloc(8)
  head.write('glTF', 0)
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(28 + text.length + bin.length, 8)
  head.writeUInt32LE(text.length, 12)
  head.write('JSON', 16)
  mid.writeUInt32LE(bin.length, 0)
  mid.write('BIN\0', 4)
  return Buffer.concat([head, text, mid, bin])
}

function fingers(json) {
  const bones = json.extensions.VRMC_vrm.humanoid.humanBones
  for (const [side, s] of [['left', 1], ['right', -1]]) {
    ;[['Thumb', 0.03], ['Index', 0.03], ['Middle', 0.01], ['Ring', -0.01], ['Little', -0.03]].forEach(([finger, z]) => {
      let parent = bones[side + 'Hand'].node
      const parts = finger === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']
      parts.forEach((part, i) => {
        const name = side + finger + part, node = json.nodes.push({ name, translation: i ? [0.025 * s, 0, 0] : [(finger === 'Thumb' ? 0.02 : 0.08) * s, 0, z] }) - 1
        ;(json.nodes[parent].children ??= []).push(node)
        bones[name] = { node }
        parent = node
      })
    })
  }
}

/** Half a turn about y of everything the file has, and the extension of the older kind in place of the new ones. */
function older(json, bin) {
  const half = (acc, kind) => {
    const a = json.accessors[acc], v = json.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), each = { VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], step = v.byteStride ?? each * 4
    if (a.componentType !== 5126) throw Error('not a float: ' + kind)
    for (let i = 0; i < a.count; i++) {
      const o = at + i * step, get = (k) => bin.readFloatLE(o + k * 4), flip = (k) => bin.writeFloatLE(-get(k), o + k * 4)
      // A matrix M becomes H·M·H with H = diag(-1, 1, -1, 1).
      if (kind === 'matrix') { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) if ((c % 2 === 0) !== (r % 2 === 0)) flip(c * 4 + r) } else flip(0), flip(2)
    }
    if (a.min) [a.min, a.max] = [[-a.max[0], a.min[1], -a.max[2], ...a.min.slice(3)], [-a.min[0], a.max[1], -a.min[2], ...a.max.slice(3)]]
  }
  const seen = new Set()
  const once = (acc, kind) => acc !== undefined && !seen.has(acc) && (seen.add(acc), half(acc, kind))
  for (const m of json.meshes) for (const p of m.primitives) {
    once(p.attributes.POSITION, 'place')
    once(p.attributes.NORMAL, 'place')
    for (const t of p.targets ?? []) once(t.POSITION, 'place'), once(t.NORMAL, 'place')
  }
  for (const s of json.skins) once(s.inverseBindMatrices, 'matrix')
  for (const n of json.nodes) {
    if (n.translation) n.translation = [-n.translation[0], n.translation[1], -n.translation[2]]
    if (n.rotation || n.matrix) throw Error('a node that is turned')
  }
  const now = json.extensions, thumb = { Metacarpal: 'Proximal', Proximal: 'Intermediate' }
  json.extensions = {
    VRM: {
      specVersion: '0.0',
      meta: { title: 'older', author: 'test' },
      humanoid: { humanBones: Object.entries(now.VRMC_vrm.humanoid.humanBones).map(([bone, { node }]) => ({ bone: bone.replace(/(Thumb)(Metacarpal|Proximal)$/, (_, a, b) => a + thumb[b]), node })) },
      blendShapeMaster: { blendShapeGroups: [] },
      secondaryAnimation: {
        colliderGroups: [],
        boneGroups: (now.VRMC_springBone?.springs ?? []).map((s) => ({ stiffiness: 1, gravityPower: 0, gravityDir: { x: 0, y: -1, z: 0 }, dragForce: 0.4, center: -1, hitRadius: 0.02, bones: [s.joints[0].node], colliderGroups: [] })),
      },
      materialProperties: [],
    },
  }
  json.extensionsUsed = ['VRM']
  delete json.extensionsRequired
  for (const m of json.materials) delete m.extensions
}

/** `spec`: "1" or "0". */
export function vrmOf(spec, name = 'poses') {
  const { json, bin } = chunks(sampleVRM({ name, expressions: false }))
  fingers(json)
  if (spec === '0') older(json, bin)
  return join(json, bin)
}
