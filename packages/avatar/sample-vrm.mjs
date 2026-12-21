// A small VRM 1.0 made in code (round A6 of docs/planning/charakuru.md), for Xưởng nhân vật's in-browser mock
// (apps/studio/avatar/mock.ts) and the export test (tests/avatar-export.mjs), so neither needs a model file in Git or a
// paid service. It is what the kit's agent hands back after the rig and expressions requests, in miniature:
//   - a figure 1.66 m tall of boxes, facing +Z, skinned to a humanoid skeleton (hips to toes, shoulders, eyes);
//   - four MToon 1.0 materials (skin, cloth, hair, face marks), no textures;
//   - a hair chain of four joints in VRMC_springBone 1.0 with a head and a chest collider;
//   - a bone lookAt (the eyes turn), and, with `expressions`, 13 preset expressions bound to morph targets of the
//     Face mesh (happy blocks the mouth shapes, the way the kit's authored faces do);
//   - meta with the kit's placeholder author (__CHARAKIT_REVIEW__), replaced by the VRM information on export
//     (packages/avatar/review-vrm.mjs finalizeVRM).
// Pure JS: the same bytes in the browser and in Node.
//   sampleVRM({ name, expressions }) -> Uint8Array (a .vrm, about 40 KB)

const BONES = [
  // [name, parent, world position]
  ['hips', null, [0, 0.92, 0]],
  ['spine', 'hips', [0, 1.02, 0]],
  ['chest', 'spine', [0, 1.16, 0]],
  ['neck', 'chest', [0, 1.38, 0]],
  ['head', 'neck', [0, 1.46, 0]],
  ['leftEye', 'head', [0.032, 1.56, 0.075]],
  ['rightEye', 'head', [-0.032, 1.56, 0.075]],
  ['hair0', 'head', [0, 1.6, -0.09]],
  ['hair1', 'hair0', [0, 1.48, -0.13]],
  ['hair2', 'hair1', [0, 1.36, -0.15]],
  ['hair3', 'hair2', [0, 1.26, -0.16]],
  ...['left', 'right'].flatMap((side) => {
    const s = side === 'left' ? 1 : -1
    const S = side[0].toUpperCase() + side.slice(1)
    return [
      [side + 'Shoulder', 'chest', [0.04 * s, 1.34, 0]],
      [side + 'UpperArm', side + 'Shoulder', [0.16 * s, 1.34, 0]],
      [side + 'LowerArm', side + 'UpperArm', [0.4 * s, 1.34, 0]],
      [side + 'Hand', side + 'LowerArm', [0.62 * s, 1.34, 0]],
      [side + 'UpperLeg', 'hips', [0.09 * s, 0.88, 0]],
      [side + 'LowerLeg', side + 'UpperLeg', [0.09 * s, 0.48, 0]],
      [side + 'Foot', side + 'LowerLeg', [0.09 * s, 0.08, 0]],
      [side + 'Toes', side + 'Foot', [0.09 * s, 0.02, 0.1]],
    ].map(([n, p, w]) => [n, p, w, S])
  }),
]
const HUMAN = BONES.map((b) => b[0]).filter((n) => !n.startsWith('hair'))

// Boxes of the body: [bone, centre, size, material]. Materials: 0 skin, 1 cloth, 2 hair, 3 face marks.
const BODY = [
  ['hips', [0, 0.93, 0], [0.3, 0.16, 0.18], 1],
  ['spine', [0, 1.09, 0], [0.26, 0.14, 0.16], 1],
  ['chest', [0, 1.26, 0], [0.32, 0.22, 0.19], 1],
  ['neck', [0, 1.42, 0], [0.08, 0.08, 0.08], 0],
  ['hair0', [0, 1.54, -0.11], [0.2, 0.12, 0.05], 2],
  ['hair1', [0, 1.42, -0.14], [0.18, 0.12, 0.04], 2],
  ['hair2', [0, 1.31, -0.155], [0.15, 0.1, 0.035], 2],
  ['head', [0, 1.67, 0], [0.22, 0.04, 0.22], 2],
  ...[1, -1].flatMap((s) => {
    const side = s > 0 ? 'left' : 'right'
    return [
      [side + 'UpperArm', [0.28 * s, 1.34, 0], [0.24, 0.08, 0.08], 1],
      [side + 'LowerArm', [0.51 * s, 1.34, 0], [0.22, 0.07, 0.07], 0],
      [side + 'Hand', [0.68 * s, 1.34, 0], [0.1, 0.05, 0.08], 0],
      [side + 'UpperLeg', [0.09 * s, 0.68, 0], [0.12, 0.4, 0.13], 1],
      [side + 'LowerLeg', [0.09 * s, 0.28, 0], [0.1, 0.4, 0.1], 0],
      [side + 'Foot', [0.09 * s, 0.04, 0.04], [0.1, 0.08, 0.2], 1],
    ]
  }),
]
// The face: the head in skin, then the marks (pupils on the eye bones, brows and mouth on the head) that the
// expressions move.
const HEAD = ['head', [0, 1.56, 0], [0.2, 0.22, 0.2]]
const MARKS = [
  ['pupilL', 'leftEye', [0.032, 1.56, 0.103], [0.03, 0.036, 0.008]],
  ['pupilR', 'rightEye', [-0.032, 1.56, 0.103], [0.03, 0.036, 0.008]],
  ['browL', 'head', [0.036, 1.605, 0.103], [0.05, 0.012, 0.008]],
  ['browR', 'head', [-0.036, 1.605, 0.103], [0.05, 0.012, 0.008]],
  ['mouth', 'head', [0, 1.5, 0.103], [0.06, 0.014, 0.008]],
]
// Each expression: how it moves a vertex of a mark (part, x, y relative to the mark's centre) -> [dx, dy].
const FACES = {
  happy: (p, x, y) => (p === 'mouth' ? [0, Math.abs(x) * 0.25] : p.startsWith('brow') ? [0, 0.006] : p.startsWith('pupil') && y < 0 ? [0, 0.01] : [0, 0]),
  angry: (p, x) => (p === 'browL' ? [0, x < 0 ? -0.012 : 0] : p === 'browR' ? [0, x > 0 ? -0.012 : 0] : p === 'mouth' ? [-x * 0.3, 0] : [0, 0]),
  sad: (p, x) => (p === 'browL' ? [0, x > 0 ? -0.01 : 0.004] : p === 'browR' ? [0, x < 0 ? -0.01 : 0.004] : p === 'mouth' ? [0, -Math.abs(x) * 0.2] : [0, 0]),
  relaxed: (p, x, y) => (p.startsWith('pupil') && y > 0 ? [0, -0.012] : p === 'mouth' ? [x * 0.15, 0] : [0, 0]),
  surprised: (p, x, y) => (p.startsWith('brow') ? [0, 0.015] : p === 'mouth' ? [-x * 0.4, y < 0 ? -0.02 : 0.004] : p.startsWith('pupil') ? [x * 0.2, y * 0.3] : [0, 0]),
  aa: (p, x, y) => (p === 'mouth' && y < 0 ? [0, -0.026] : [0, 0]),
  ih: (p, x, y) => (p === 'mouth' ? [x * 0.5, y < 0 ? -0.006 : 0] : [0, 0]),
  ou: (p, x, y) => (p === 'mouth' ? [-x * 0.55, y < 0 ? -0.012 : 0.002] : [0, 0]),
  ee: (p, x, y) => (p === 'mouth' ? [x * 0.7, y < 0 ? -0.01 : 0] : [0, 0]),
  oh: (p, x, y) => (p === 'mouth' ? [-x * 0.3, y < 0 ? -0.022 : 0.004] : [0, 0]),
  blink: (p, x, y) => (p.startsWith('pupil') ? [0, -y * 0.9] : [0, 0]),
  blinkLeft: (p, x, y) => (p === 'pupilL' ? [0, -y * 0.9] : [0, 0]),
  blinkRight: (p, x, y) => (p === 'pupilR' ? [0, -y * 0.9] : [0, 0]),
}

const MATERIALS = [
  ['Skin', [0.98, 0.87, 0.8, 1], [0.86, 0.66, 0.62]],
  ['Cloth', [0.3, 0.38, 0.6, 1], [0.17, 0.21, 0.4]],
  ['Hair', [0.84, 0.86, 0.92, 1], [0.55, 0.58, 0.72]],
  ['Face', [0.12, 0.1, 0.14, 1], [0.08, 0.06, 0.1]],
]

/** A box's 24 corners (four per face, outward normals) and 36 indices. */
function box(c, s) {
  const [hx, hy, hz] = s.map((v) => v / 2)
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ]
  const pos = [],
    nrm = [],
    idx = []
  for (const [n, u, v] of faces) {
    const base = pos.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 1, 2].map((k) => n[k] * [hx, hy, hz][k] + u[k] * a * [hx, hy, hz][k] + v[k] * b * [hx, hy, hz][k])
      pos.push(c[0] + p[0], c[1] + p[1], c[2] + p[2])
      nrm.push(...n)
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return { pos, nrm, idx }
}

export function sampleVRM({ name = 'Nhân vật mẫu', expressions = true } = {}) {
  const chunks = []
  let length = 0
  const json = {
    asset: { version: '2.0', generator: 'AAA Studio sample-vrm' },
    extensionsUsed: ['VRMC_vrm', 'VRMC_materials_mtoon', 'VRMC_springBone'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    materials: MATERIALS.map(([n, base, shade]) => ({
      name: n,
      pbrMetallicRoughness: { baseColorFactor: base, metallicFactor: 0, roughnessFactor: 1 },
      extensions: { VRMC_materials_mtoon: { specVersion: '1.0', shadeColorFactor: shade, shadingToonyFactor: 0.9, shadingShiftFactor: -0.05, giEqualizationFactor: 0.9, parametricRimColorFactor: [0, 0, 0], outlineWidthMode: 'none' } },
    })),
    skins: [],
  }
  /** A buffer view of these bytes, 4-aligned in the binary chunk. */
  const view = (bytes, target) => {
    const pad = (4 - (length % 4)) % 4
    if (pad) chunks.push(new Uint8Array(pad)), (length += pad)
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.byteLength, ...(target ? { target } : {}) })
    chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength))
    length += bytes.byteLength
    return json.bufferViews.length - 1
  }
  const accessor = (a) => (json.accessors.push(a), json.accessors.length - 1)
  const floats = (values, type, target, bounds) => {
    const n = { VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const a = { bufferView: view(new Float32Array(values), target), componentType: 5126, count: values.length / n, type }
    if (bounds) Object.assign(a, minMax(values))
    return accessor(a)
  }
  const minMax = (v) => {
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) (min[k] = Math.min(min[k], v[i + k])), (max[k] = Math.max(max[k], v[i + k]))
    return { min, max }
  }
  /** A vec accessor of zeros: no buffer view (glTF reads it as all zero). */
  const zeros = (count, type) => accessor({ componentType: 5126, count, type, ...(type === 'VEC3' ? { min: [0, 0, 0], max: [0, 0, 0] } : {}) })

  // ---- nodes: Root, the bones, the two meshes
  json.nodes.push({ name: 'Root', children: [] })
  const at = {}
  const world = {}
  for (const [n, parent, w] of BONES) {
    const p = parent ? world[parent] : [0, 0, 0]
    at[n] = json.nodes.length
    world[n] = w
    json.nodes.push({ name: n === 'hair0' ? 'Hair' : n.startsWith('hair') ? 'Hair.' + n.slice(4) : n[0].toUpperCase() + n.slice(1), translation: w.map((v, i) => Math.round((v - p[i]) * 1e6) / 1e6) })
    if (parent) (json.nodes[at[parent]].children ??= []).push(at[n])
    else json.nodes[0].children.push(at[n])
  }
  const joints = BONES.map((b) => at[b[0]])
  const jointOf = (bone) => BONES.findIndex((b) => b[0] === bone)
  const ibm = BONES.flatMap(([, , w]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -w[0], -w[1], -w[2], 1])
  json.skins.push({ name: 'Armature', joints, skeleton: at.hips, inverseBindMatrices: floats(ibm, 'MAT4') })

  /** One primitive of boxes [bone, centre, size]; `move(part, i)` gives each morph target's offsets. */
  const primitive = (boxes, material, targets) => {
    const pos = [],
      nrm = [],
      idx = [],
      jnt = [],
      wgt = [],
      owner = []
    for (const [bone, c, s, part] of boxes) {
      const b = box(c, s)
      const base = pos.length / 3
      pos.push(...b.pos)
      nrm.push(...b.nrm)
      idx.push(...b.idx.map((i) => i + base))
      for (let i = 0; i < b.pos.length / 3; i++) jnt.push(jointOf(bone), 0, 0, 0), wgt.push(1, 0, 0, 0), owner.push([part, c])
    }
    const count = pos.length / 3
    const prim = {
      attributes: {
        POSITION: floats(pos, 'VEC3', 34962, true),
        NORMAL: floats(nrm, 'VEC3', 34962),
        TEXCOORD_0: zeros(count, 'VEC2'),
        JOINTS_0: accessor({ bufferView: view(new Uint16Array(jnt), 34962), componentType: 5123, count, type: 'VEC4' }),
        WEIGHTS_0: floats(wgt, 'VEC4', 34962),
      },
      indices: accessor({ bufferView: view(new Uint16Array(idx), 34963), componentType: 5123, count: idx.length, type: 'SCALAR' }),
      material,
    }
    if (targets) {
      prim.targets = targets.map((move) => {
        const d = []
        for (let i = 0; i < count; i++) {
          const [part, c] = owner[i]
          const [dx, dy] = part ? move(part, pos[i * 3] - c[0], pos[i * 3 + 1] - c[1]) : [0, 0]
          d.push(dx, dy, 0)
        }
        return d.some((v) => v !== 0) ? { POSITION: floats(d, 'VEC3', 34962, true) } : { POSITION: zeros(count, 'VEC3') }
      })
    }
    return prim
  }

  const body = json.meshes.length
  json.meshes.push({ name: 'Body', primitives: [0, 1, 2].map((m) => primitive(BODY.filter((b) => b[3] === m), m)).filter((p) => json.accessors[p.attributes.POSITION].count) })
  const faceNames = expressions ? Object.keys(FACES) : []
  const moves = faceNames.map((n) => FACES[n])
  const face = json.meshes.length
  json.meshes.push({
    name: 'Face',
    primitives: [primitive([[...HEAD, null]], 0, moves.length ? moves : null), primitive(MARKS.map(([part, bone, c, s]) => [bone, c, s, part]), 3, moves.length ? moves : null)],
    ...(moves.length ? { weights: moves.map(() => 0), extras: { targetNames: faceNames } } : {}),
  })
  const bodyNode = json.nodes.length
  json.nodes.push({ name: 'Body', mesh: body, skin: 0 })
  const faceNode = json.nodes.length
  json.nodes.push({ name: 'Face', mesh: face, skin: 0 })
  json.nodes[0].children.push(bodyNode, faceNode)

  const range = (outputScale) => ({ inputMaxValue: 90, outputScale })
  json.extensions = {
    VRMC_vrm: {
      specVersion: '1.0',
      meta: {
        name,
        version: '1.0',
        authors: ['__CHARAKIT_REVIEW__'],
        licenseUrl: 'https://vrm.dev/licenses/1.0/',
        avatarPermission: 'onlyAuthor',
        allowExcessivelyViolentUsage: false,
        allowExcessivelySexualUsage: false,
        commercialUsage: 'personalNonProfit',
        allowPoliticalOrReligiousUsage: false,
        allowAntisocialOrHateUsage: false,
        creditNotation: 'required',
        allowRedistribution: false,
        modification: 'prohibited',
      },
      humanoid: { humanBones: Object.fromEntries(HUMAN.map((n) => [n, { node: at[n] }])) },
      lookAt: { type: 'bone', offsetFromHeadBone: [0, 0.1, 0.08], rangeMapHorizontalInner: range(10), rangeMapHorizontalOuter: range(12), rangeMapVerticalDown: range(10), rangeMapVerticalUp: range(10) },
      expressions: {
        preset: Object.fromEntries(
          faceNames.map((n, i) => [n, { morphTargetBinds: [{ node: faceNode, index: i, weight: 1 }], isBinary: false, ...(n === 'happy' ? { overrideMouth: 'block' } : {}) }]),
        ),
      },
    },
    VRMC_springBone: {
      specVersion: '1.0',
      colliders: [
        { node: at.head, shape: { sphere: { offset: [0, 0.1, 0], radius: 0.11 } } },
        { node: at.chest, shape: { sphere: { offset: [0, 0.1, -0.02], radius: 0.12 } } },
      ],
      colliderGroups: [{ name: 'Đầu và ngực', colliders: [0, 1] }],
      springs: [{ name: 'Tóc', joints: ['hair0', 'hair1', 'hair2', 'hair3'].map((n) => ({ node: at[n], hitRadius: 0.02, stiffness: 0.6, gravityPower: 0.3, gravityDir: [0, -1, 0], dragForce: 0.4 })), colliderGroups: [0] }],
    },
  }

  // ---- the GLB: JSON chunk (space padded), BIN chunk (zero padded)
  const pad = (4 - (length % 4)) % 4
  if (pad) chunks.push(new Uint8Array(pad)), (length += pad)
  json.buffers.push({ byteLength: length })
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = Math.ceil(text.length / 4) * 4
  const out = new Uint8Array(12 + 8 + jsonLength + 8 + length)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, 0x46546c67, true)
  dv.setUint32(4, 2, true)
  dv.setUint32(8, out.length, true)
  dv.setUint32(12, jsonLength, true)
  dv.setUint32(16, 0x4e4f534a, true)
  out.fill(0x20, 20, 20 + jsonLength)
  out.set(text, 20)
  dv.setUint32(20 + jsonLength, length, true)
  dv.setUint32(24 + jsonLength, 0x004e4942, true)
  let o = 28 + jsonLength
  for (const c of chunks) out.set(c, o), (o += c.byteLength)
  return out
}
