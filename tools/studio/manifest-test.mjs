// Checks tools/studio/manifest.mjs on files it writes itself: a budget it must pass, budgets it must fail,
// image headers it must read, and the real tree inside its budgets.   node tools/studio/manifest-test.mjs [--project <id>]
// The project (tools/project-cli.mjs; with neither --project nor AAA_PROJECT, the legacy package) gives the tree: the broken
// budget is set on one of its own tracked models, read from its catalog/sources.json.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, imageSize, readGlb } from './manifest.mjs'
import { selectedPackage } from './selected-package.mjs'
import { sourceFile } from '../../apps/api/registry.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const { id, config } = selectedPackage()
const model = config.public.find((p) => p.endsWith('.glb') && !(config.optional ?? []).includes(p) && existsSync(sourceFile(id, p)))
if (!model) throw Error(`manifest-test: project ${id} declares no tracked .glb in catalog/sources.json`)
const dir = mkdtempSync(join(tmpdir(), 'studio-manifest-'))
try {
  // A minimal glTF: one triangle, a 3-joint skin, one 2-second clip, one 2x3 PNG.
  const png = Buffer.alloc(33)
  png.writeUInt32BE(0x89504e47, 0)
  png.writeUInt32BE(2, 16)
  png.writeUInt32BE(3, 20)
  const json = {
    asset: { version: '2.0' },
    extensionsUsed: ['KHR_mesh_quantization'],
    nodes: [{ name: 'Root' }, { name: 'Spine' }, { name: 'Head' }, { mesh: 0, skin: 0 }],
    meshes: [{ name: 'Body', primitives: [{ attributes: { POSITION: 0 }, indices: 1, targets: [{}, {}] }], extras: { targetNames: ['blink', 'smile'] } }],
    skins: [{ name: 'Rig', joints: [0, 1, 2] }],
    accessors: [{ count: 3, type: 'VEC3', componentType: 5126 }, { count: 3, type: 'SCALAR', componentType: 5123 }, { count: 2, type: 'SCALAR', componentType: 5126, max: [2], min: [0] }],
    animations: [{ name: 'Idle', samplers: [{ input: 2, output: 0 }], channels: [{ sampler: 0, target: { node: 1, path: 'rotation' } }] }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: png.length }],
    images: [{ name: 'tex', mimeType: 'image/png', bufferView: 0 }],
    buffers: [{ byteLength: png.length }],
  }
  const text = Buffer.from(JSON.stringify(json))
  const jsonChunk = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const bin = Buffer.concat([png, Buffer.alloc((4 - (png.length % 4)) % 4)])
  const head = Buffer.alloc(12)
  head.writeUInt32LE(0x46546c67, 0)
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + bin.length, 8)
  const chunk = (b, type) => {
    const h = Buffer.alloc(8)
    h.writeUInt32LE(b.length, 0)
    h.writeUInt32LE(type, 4)
    return Buffer.concat([h, b])
  }
  const file = join(dir, 'tiny.glb')
  writeFileSync(file, Buffer.concat([head, chunk(jsonChunk, 0x4e4f534a), chunk(bin, 0x004e4942)]))

  const e = readGlb(file)
  assert.equal(e.triangles, 1)
  assert.equal(e.joints, 3)
  assert.deepEqual(e.skins, [{ name: 'Rig', joints: 3, root: 'Root' }])
  assert.deepEqual(e.morphs, [{ mesh: 'Body', targets: 2, names: ['blink', 'smile'] }])
  assert.deepEqual(e.clips, [{ name: 'Idle', seconds: 2, channels: 1 }])
  assert.deepEqual(e.images[0].size, [2, 3])
  e.bytes = 100

  assert.deepEqual(check(e, { maxBytes: 100, joints: 3, clips: ['Idle'], maxTexture: 4, extensions: ['KHR_mesh_quantization'] }), [])
  assert.deepEqual(check(e, { maxBytes: 99 }), ['bytes 100 > 99'])
  assert.deepEqual(check(e, { joints: 4 }), ['joints 3 != 4'])
  assert.deepEqual(check(e, { clips: ['Run'] }), ['clip Run absent'])
  assert.deepEqual(check(e, { maxTexture: 2 }), ['texture tex 2x3 > 2'])
  assert.deepEqual(check(e, { extensions: [] }), ['extension KHR_mesh_quantization not allowed'])
  assert.deepEqual(check({ missing: true }, { required: true }), ['missing on disk'])
  assert.deepEqual(check({ missing: true }, { required: false }), [])

  // JPEG (SOF0 after an APP0) and WebP VP8X headers.
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 7, 0, 5, 3, 0, 0, 0, 0])
  assert.deepEqual(imageSize(jpeg), [5, 7])
  const webp = Buffer.alloc(32)
  webp.write('RIFF', 0, 'latin1')
  webp.write('WEBPVP8X', 8, 'latin1')
  webp.writeUIntLE(639, 24, 3)
  webp.writeUIntLE(479, 27, 3)
  assert.deepEqual(imageSize(webp), [640, 480])

  // A broken budget makes the tool exit 1; the project's own budgets pass.
  const budgets = join(dir, 'b.json')
  writeFileSync(budgets, JSON.stringify({ default: null, assets: { [model]: { maxBytes: 1 } } }))
  let code = 0
  try {
    execFileSync(process.execPath, ['tools/studio/manifest.mjs', '--project', id, '--quiet', '--budgets', budgets, '--out', join(dir, 'm.json')], { cwd: root, stdio: 'pipe' })
  } catch (err) {
    code = err.status
  }
  assert.equal(code, 1, 'a broken budget must fail')
  execFileSync(process.execPath, ['tools/studio/manifest.mjs', '--project', id, '--quiet', '--out', join(dir, 'm2.json')], { cwd: root, stdio: 'pipe' })
  const m = JSON.parse(readFileSync(join(dir, 'm2.json'), 'utf8'))
  assert.equal(m.schema, 'studio-manifest/1')
  // Every model the project declares is listed, the ones outside git (rebuilt from their pipeline) as missing.
  for (const p of config.public.filter((p) => p.endsWith('.glb'))) assert.ok(m.assets.some((a) => a.path === p), p + ' is not listed')
  console.log(`manifest-test: ok (${m.assets.length} assets in the tree, all inside budget)`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
