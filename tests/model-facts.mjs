// HU19: what the Studio cannot read in a model is told from its description alone (packages/core/model-facts.ts).
//   lists   the extensions, the needed bones and the weights are those of the installed three.js and three-vrm: this fails when
//           a new version of either reads something else
//   files   six made files (tests/lib/unread-glbs.mjs) give their facts, and the loaders do with them what the facts say
//   KTX2    said only where no plain picture stands beside the packed one, or the file needs the packed one
//   parts   of a file twenty bytes and the description are read, and what is no GLB says nothing
//   node tests/model-facts.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { BONES, factsOf, modelFacts, PACKED, READ, VRM_READ } from '../packages/core/model-facts.ts'
import { describe, unreadGlbs } from './lib/unread-glbs.mjs'

const say = (...a) => console.log('[model-facts]', ...a)
const at = createRequire(import.meta.url)
const source = (name) => fs.readFileSync(at.resolve(name), 'utf8')

// ---- lists
const loader = source('three/addons/loaders/GLTFLoader.js')
const table = /const EXTENSIONS = \{([^}]*)\}/.exec(loader)[1]
const known = [...table.matchAll(/: '([A-Za-z0-9_]+)'/g)].map((m) => m[1])
assert(known.length > 15, 'the list of extensions in GLTFLoader.js was not found')
assert.deepEqual([...READ, ...Object.keys(PACKED), 'KHR_binary_glTF'].sort(), known.sort(), 'three.js reads other extensions than packages/core/model-facts.ts says')
assert.deepEqual([...loader.matchAll(/^\s*(WEIGHTS_\d+|JOINTS_\d+): /gm)].map((m) => m[1]), ['WEIGHTS_0', 'JOINTS_0'], 'three.js reads other weights than the first four')
// The Studio sets the meshopt decoder and no other: with one for Draco or KTX2 those files could be read.
const studio = fs.globSync('apps/studio/**/*.ts').map((f) => fs.readFileSync(f, 'utf8')).join('\n')
assert.deepEqual([/setMeshoptDecoder\(/.test(studio), /setDRACOLoader\(|setKTX2Loader\(/.test(studio)], [true, false], 'the decoders of the Studio changed')
const vrmFile = at.resolve('@pixiv/three-vrm').replace(/three-vrm[^/]*$/, 'three-vrm.module.js')
const vrm = fs.readFileSync(vrmFile, 'utf8')
assert.deepEqual([...new Set([...vrm.matchAll(/"(VRMC_[A-Za-z_]+|VRM)"/g)].map((m) => m[1]))].sort(), [...VRM_READ].sort(), 'three-vrm reads other extensions')
const { VRMRequiredHumanBoneName, VRMLoaderPlugin } = await import('@pixiv/three-vrm')
assert.deepEqual([...BONES].sort(), Object.values(VRMRequiredHumanBoneName).sort(), 'three-vrm needs other bones')
say('lists')

// ---- files. The pictures are taken out: Node cannot draw one, and none of the facts is about them here.
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js')
globalThis.self ??= globalThis
const opened = async (bytes, isVrm) => {
  const it = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  if (isVrm) it.register((parser) => new VRMLoaderPlugin(parser))
  const doc = describe(bytes)
  for (const m of doc.materials ?? []) for (const k of Object.keys(m)) if (k !== 'name') delete m[k]
  delete doc.textures, delete doc.images, delete doc.samplers
  const json = Buffer.from(JSON.stringify(doc)), fill = (4 - (json.length % 4)) % 4, rest = bytes.subarray(20 + bytes.readUInt32LE(12)), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length + fill + rest.length, json.length + fill, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  const whole = Buffer.concat([head, json, Buffer.alloc(fill, ' '), rest])
  const warn = console.warn
  console.warn = () => {}
  try {
    const gltf = await it.parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length), '')
    return isVrm ? !!gltf.userData.vrm : true
  } catch (e) {
    return String(e.message)
  } finally {
    console.warn = warn
  }
}
const OPENS = { packed: /DRACOLoader/, bones: /humanoid bones are required.*leftHand/ }
for (const [name, { bytes, facts, name: file }] of Object.entries(unreadGlbs())) {
  assert.deepEqual(modelFacts(describe(bytes)), facts, name)
  const did = await opened(bytes, file.endsWith('.vrm')), fails = OPENS[facts[0]?.is]
  if (fails) assert.match(String(did), fails, `${name}: said not to open`)
  else assert.equal(did, true, `${name}: said to open`)
}
say('files')

// ---- KTX2
const picture = (more, needed) => ({ asset: { version: '2.0' }, extensionsUsed: ['KHR_texture_basisu'], ...(needed && { extensionsRequired: ['KHR_texture_basisu'] }), textures: [{ extensions: { KHR_texture_basisu: { source: 1 } }, ...more }] })
assert.deepEqual([picture({ source: 0 }), picture({}), picture({ source: 0 }, true)].map((d) => modelFacts(d)), [[], [{ is: 'packed', with: ['KTX2'] }], [{ is: 'packed', with: ['KTX2'] }]])
// A VRM of the older kind lists its bones; one at a node that is not there is missing.
const old = (bones) => ({ nodes: [{}], extensionsUsed: ['VRM'], extensions: { VRM: { humanoid: { humanBones: bones } } } })
assert.deepEqual(modelFacts(old(BONES.map((bone) => ({ bone, node: 0 })))), [])
assert.deepEqual(modelFacts(old(BONES.map((bone) => ({ bone, node: bone === 'head' ? 7 : 0 })))), [{ is: 'bones', bones: ['head'] }])
for (const odd of [{}, { meshes: null, textures: 'x', extensionsUsed: 3, extensions: [] }, { meshes: [null, { primitives: [null, {}] }], extensions: { VRM: { humanoid: {} } }, extensionsRequired: [4] }]) assert(Array.isArray(modelFacts(odd)))
say('KTX2, older VRM, odd descriptions')

// ---- parts
const parts = async (bytes) => {
  const asked = []
  return [await factsOf(async (start, length) => (asked.push([start, length]), new Uint8Array(bytes.subarray(start, start + length)).buffer)), asked]
}
const { packed } = unreadGlbs(), large = Buffer.concat([packed.bytes, Buffer.alloc(30e6)])
assert.deepEqual(await parts(large), [packed.facts, [[0, 20], [20, packed.bytes.readUInt32LE(12)]]])
for (const none of [Buffer.alloc(0), Buffer.from('not a model at all, and long enough'), packed.bytes.subarray(0, 40)]) assert.deepEqual((await parts(none))[0], [])
say('parts')
