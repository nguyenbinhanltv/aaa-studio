// Keep the approved bone tracks byte-for-byte. The combat effect drives the swords.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const file = readFileSync('work/xiao-ultimate-a/ultimate-r1/Xiao-TSVK.glb')
const end = 20 + file.readUInt32LE(12)
const doc = JSON.parse(file.subarray(20, end))
const source = doc.animations.find((a) => a.name === 'XIAO_TSVK_A_ULT_01')
const joints = doc.skins[0].joints
const nodes = joints.map((i) => ({ name: doc.nodes[i].name }))
assert.equal(new Set(nodes.map((n) => n.name)).size, 160)
const bufferViews = [],
  accessors = [],
  samplers = [],
  channels = [],
  chunks = []
const cache = new Map()
let offset = 0
function copy(i) {
  if (cache.has(i)) return cache.get(i)
  const a = doc.accessors[i],
    v = doc.bufferViews[a.bufferView]
  assert(!v.byteStride && !a.sparse && a.componentType === 5126)
  const start = end + 8 + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
  const length = a.count * 4 * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]
  const chunk = file.subarray(start, start + length)
  assert.equal(chunk.length, length)
  chunks.push(chunk)
  const id = accessors.length
  accessors.push({ ...a, bufferView: id, byteOffset: 0 })
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: length })
  offset += length
  cache.set(i, id)
  return id
}
for (const c of source.channels) {
  const node = joints.indexOf(c.target.node)
  if (node < 0) continue
  const s = source.samplers[c.sampler]
  channels.push({ sampler: samplers.length, target: { path: c.target.path, node } })
  samplers.push({ ...s, input: copy(s.input), output: copy(s.output) })
}
assert.equal(channels.length, 320)
const data = JSON.stringify({
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes,
  accessors,
  bufferViews,
  buffers: [{ byteLength: offset }],
  animations: [{ name: 'Billows_Beneath_Heaven', channels, samplers }],
})
const json = Buffer.concat([Buffer.from(data), Buffer.alloc(-Buffer.byteLength(data) & 3, 32)])
function header(...words) {
  const b = Buffer.alloc(words.length * 4)
  words.forEach((v, i) => b.writeUInt32LE(v, i * 4))
  return b
}
writeFileSync(
  'projects/studio-demo/content/animation/xiao-ultimate.glb',
  Buffer.concat([
    header(0x46546c67, 2, 28 + json.length + offset, json.length, 0x4e4f534a),
    json,
    header(offset, 0x004e4942),
    ...chunks,
  ]),
)
