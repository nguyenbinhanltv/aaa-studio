// A small animated GLB made in code (U2.6), so the tests of a model's own clips need no model file in Git:
//   - node "Root" (a child of the scene) holding node "Body", a box 0.6 x 1.6 x 0.4 standing on the ground;
//   - clip "Xoay": Body turns a full circle about Y in 1 s;
//   - clip "Đi": Root walks 2 m along +Z in 2 s (root motion: "Tại chỗ" holds it on the spot), Body bobbing 5 cm.
// `fps`: Body bobs in "Đi" by a key on each frame of that rate, as an exporter writes them, and not by five keys.
// `boxes`: that many of them in the one mesh, one on another, 12 triangles each: files a test can tell apart on stage.
// `turns`: another name for the clip "Xoay".
// `size`: the box's own, [wide, high, deep] in metres.
// Pure JS. clipGlb() -> Uint8Array (a .glb of about 1.5 KB). tracksGlb(name, tracks): a clip alone, for the bones it names.

const f32 = (a) => new Uint8Array(new Float32Array(a).buffer)
const u16 = (a) => new Uint8Array(new Uint16Array(a).buffer)

function boxMesh(w, h, d) {
  const x = w / 2, z = d / 2
  const p = [], n = [], idx = []
  // Each face: normal, then four corners counter-clockwise seen from outside.
  const faces = [
    [[0, 0, 1], [[-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z]]],
    [[0, 0, -1], [[x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z]]],
    [[1, 0, 0], [[x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z]]],
    [[-1, 0, 0], [[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]]],
    [[0, 1, 0], [[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]]],
    [[0, -1, 0], [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]]],
  ]
  for (const [normal, corners] of faces) {
    const at = p.length / 3
    for (const c of corners) p.push(...c), n.push(...normal)
    idx.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  return { p, n, idx }
}

export function clipGlb({ boxes = 1, fps = 0, turns = 'Xoay', size: [wide, high, deep] = [0.6, 1.6, 0.4] } = {}) {
  const { p, n, idx } = boxMesh(wide, high, deep)
  const one = { p: [...p], n: [...n], idx: [...idx] }
  for (let i = 1; i < boxes; i++) {
    idx.push(...one.idx.map((v) => v + (one.p.length / 3) * i))
    p.push(...one.p.map((v, at) => (at % 3 === 1 ? v + high * i : v)))
    n.push(...one.n)
  }
  const turnT = [0, 0.25, 0.5, 0.75, 1]
  const s = Math.SQRT1_2
  // Quaternions about Y: 0°, 90°, 180°, 270°, 360°.
  const turnQ = [0, 0, 0, 1, 0, s, 0, s, 0, 1, 0, 0, 0, s, 0, -s, 0, 0, 0, -1]
  const walkT = [0, 2]
  const walkP = [0, 0, 0, 0, 0, 2]
  const bobT = fps ? Array.from({ length: 2 * fps + 1 }, (_, i) => i / fps) : [0, 0.5, 1, 1.5, 2]
  const bobP = fps ? bobT.flatMap((t) => [0, 0.05 * Math.sin(Math.PI * t) ** 2, 0]) : [0, 0, 0, 0, 0.05, 0, 0, 0, 0, 0, 0.05, 0, 0, 0, 0]
  const parts = [f32(p), f32(n), u16(idx), f32(turnT), f32(turnQ), f32(walkT), f32(walkP), f32(bobT), f32(bobP)]
  const views = []
  let offset = 0
  for (const b of parts) {
    views.push({ buffer: 0, byteOffset: offset, byteLength: b.byteLength })
    offset += Math.ceil(b.byteLength / 4) * 4
  }
  const bin = new Uint8Array(offset)
  parts.forEach((b, i) => bin.set(b, views[i].byteOffset))
  const acc = (view, type, count, componentType = 5126, extra = {}) => ({ bufferView: view, componentType, count, type, ...extra })
  const json = {
    asset: { version: '2.0', generator: 'aaa-studio tests/lib/clip-glb.mjs' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: 'Root', children: [1] },
      { name: 'Body', mesh: 0 },
    ],
    meshes: [{ name: 'Box', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ name: 'Clay', pbrMetallicRoughness: { baseColorFactor: [0.85, 0.42, 0.2, 1], metallicFactor: 0, roughnessFactor: 0.8 } }],
    accessors: [
      acc(0, 'VEC3', p.length / 3, 5126, { min: [-wide / 2, 0, -deep / 2], max: [wide / 2, high * boxes, deep / 2] }),
      acc(1, 'VEC3', n.length / 3),
      acc(2, 'SCALAR', idx.length, 5123),
      acc(3, 'SCALAR', turnT.length, 5126, { min: [0], max: [1] }),
      acc(4, 'VEC4', turnT.length),
      acc(5, 'SCALAR', walkT.length, 5126, { min: [0], max: [2] }),
      acc(6, 'VEC3', walkT.length),
      acc(7, 'SCALAR', bobT.length, 5126, { min: [0], max: [2] }),
      acc(8, 'VEC3', bobT.length),
    ],
    bufferViews: views,
    buffers: [{ byteLength: bin.byteLength }],
    animations: [
      { name: turns, samplers: [{ input: 3, output: 4, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 1, path: 'rotation' } }] },
      {
        name: 'Đi',
        samplers: [
          { input: 5, output: 6, interpolation: 'LINEAR' },
          { input: 7, output: 8, interpolation: 'LINEAR' },
        ],
        channels: [
          { sampler: 0, target: { node: 0, path: 'translation' } },
          { sampler: 1, target: { node: 1, path: 'translation' } },
        ],
      },
    ],
  }
  return glb(json, bin)
}

/** The two chunks as one file. */
export function glb(json, bin) {
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = Math.ceil(text.length / 4) * 4
  const total = 12 + 8 + jsonLength + 8 + bin.byteLength
  const out = new Uint8Array(total)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, 0x46546c67, true)
  dv.setUint32(4, 2, true)
  dv.setUint32(8, total, true)
  dv.setUint32(12, jsonLength, true)
  dv.setUint32(16, 0x4e4f534a, true)
  out.fill(0x20, 20, 20 + jsonLength)
  out.set(text, 20)
  dv.setUint32(20 + jsonLength, bin.byteLength, true)
  dv.setUint32(24 + jsonLength, 0x004e4942, true)
  out.set(bin, 28 + jsonLength)
  return out
}

/** A file with one clip and nothing to see: `tracks` as three.js names them ("handR.quaternion", { times, values }), each
 *  node a child of the scene. */
export function tracksGlb(name, tracks) {
  const PATH = { position: ['translation', 'VEC3', 3], quaternion: ['rotation', 'VEC4', 4], scale: ['scale', 'VEC3', 3] }
  const nodes = [...new Set(tracks.map((t) => t.name.split('.')[0]))], bufferViews = [], accessors = [], floats = []
  const put = (values, type, wide, extra) => {
    bufferViews.push({ buffer: 0, byteOffset: floats.length * 4, byteLength: values.length * 4 })
    floats.push(...values)
    return accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: values.length / wide, type, ...extra }) - 1
  }
  const animation = { name, samplers: [], channels: [] }
  for (const { name: of, times, values } of tracks) {
    const [node, property] = of.split('.'), [path, type, wide] = PATH[property]
    animation.samplers.push({ input: put(times, 'SCALAR', 1, { min: [times[0]], max: [times.at(-1)] }), output: put(values, type, wide), interpolation: 'LINEAR' })
    animation.channels.push({ sampler: animation.samplers.length - 1, target: { node: nodes.indexOf(node), path } })
  }
  const bin = f32(floats)
  return glb({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes: nodes.map((name) => ({ name })), animations: [animation], accessors, bufferViews, buffers: [{ byteLength: bin.byteLength }] }, bin)
}
