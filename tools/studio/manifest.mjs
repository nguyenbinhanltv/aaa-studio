// The Studio's asset manifest: what every model in the project holds, and whether it is inside its budget.
//   node tools/studio/manifest.mjs [--project <id>] [--out work/<id>/asset-manifest.json] [--budgets <file>] [--quiet]
// The project: --project or AAA_PROJECT (tools/project-cli.mjs); with neither, the legacy package, said on stderr.
// Reads the selected package’s public sources and content (glTF JSON and image headers only).
// Writes the manifest (schema studio-manifest/1), prints one line per asset, and exits 1 when a budget is broken.
// A model that is not on disk (the large ones are rebuilt from their pipeline, docs/production/assets.md) is reported as missing,
// which fails only when its budget says `required: true`.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : fallback
}
import {selectedPackage} from './selected-package.mjs'
import { orExit } from '../project-cli.mjs'
import { sourceFile } from '../../apps/api/registry.ts'
const quiet = args.includes('--quiet')

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
    : []
const rel = (p) => relative(root, p).replaceAll('\\', '/')

/** Width and height from a PNG, JPEG or WebP header; null for anything else (KTX2 reads its own header). */
export function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return null
      const m = b[i + 1], len = b.readUInt16BE(i + 2)
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
      i += 2 + len
    }
    return null
  }
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)] }
  }
  if (b.length > 28 && b.toString('latin1', 1, 7) === 'KTX 20') return [b.readUInt32LE(20), b.readUInt32LE(24)]
  return null
}

/** Everything the manifest records about one .glb file. */
export function readGlb(path) {
  const buf = readFileSync(path)
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a binary glTF')
  const jsonLength = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'))
  const binStart = 20 + jsonLength + 8
  const acc = json.accessors ?? []
  const triangles = (json.meshes ?? [])
    .flatMap((m) => m.primitives)
    .reduce((n, p) => n + ((p.mode ?? 4) !== 4 ? 0 : p.indices !== undefined ? acc[p.indices].count / 3 : acc[p.attributes.POSITION]?.count / 3 || 0), 0)
  const morphs = (json.meshes ?? [])
    .map((m) => ({ mesh: m.name ?? '', targets: m.primitives[0]?.targets?.length ?? 0, names: m.extras?.targetNames ?? [] }))
    .filter((m) => m.targets)
  const nodes = json.nodes ?? []
  const skins = (json.skins ?? []).map((s) => ({ name: s.name ?? '', joints: s.joints.length, root: nodes[s.skeleton ?? s.joints[0]]?.name ?? '' }))
  const clips = (json.animations ?? []).map((a) => {
    let seconds = 0
    for (const s of a.samplers) seconds = Math.max(seconds, acc[s.input]?.max?.[0] ?? 0)
    return { name: a.name ?? '', seconds: +seconds.toFixed(4), channels: a.channels.length }
  })
  const views = json.bufferViews ?? []
  const images = (json.images ?? []).map((im) => {
    const v = im.bufferView !== undefined ? views[im.bufferView] : null
    const bytes = v ? buf.subarray(binStart + (v.byteOffset ?? 0), binStart + (v.byteOffset ?? 0) + v.byteLength) : null
    return { name: im.name ?? '', mime: im.mimeType ?? (im.uri ? 'uri' : ''), bytes: v?.byteLength ?? 0, size: bytes ? imageSize(bytes) : null }
  })
  return {
    generator: json.asset?.generator ?? '',
    extensions: json.extensionsUsed ?? [],
    nodes: nodes.length,
    meshes: (json.meshes ?? []).length,
    primitives: (json.meshes ?? []).reduce((n, m) => n + m.primitives.length, 0),
    materials: (json.materials ?? []).length,
    triangles: Math.round(triangles),
    skins,
    joints: skins.reduce((n, s) => Math.max(n, s.joints), 0),
    morphs,
    clips,
    images,
  }
}

/** The broken budgets of one entry, as sentences. */
export function check(entry, budget) {
  const broken = []
  if (!budget) return broken
  if (entry.missing) return budget.required ? ['missing on disk'] : []
  const over = (what, value, max) => value > max && broken.push(`${what} ${value} > ${max}`)
  if (budget.maxBytes !== undefined) over('bytes', entry.bytes, budget.maxBytes)
  if (budget.maxTriangles !== undefined) over('triangles', entry.triangles, budget.maxTriangles)
  if (budget.maxJoints !== undefined) over('joints', entry.joints, budget.maxJoints)
  if (budget.maxTexture !== undefined)
    for (const im of entry.images) if (im.size && Math.max(...im.size) > budget.maxTexture) broken.push(`texture ${im.name || '?'} ${im.size.join('x')} > ${budget.maxTexture}`)
  if (budget.joints !== undefined && entry.joints !== budget.joints) broken.push(`joints ${entry.joints} != ${budget.joints}`)
  if (budget.minClips !== undefined && entry.clips.length < budget.minClips) broken.push(`clips ${entry.clips.length} < ${budget.minClips}`)
  const names = new Set(entry.clips.map((c) => c.name))
  for (const c of budget.clips ?? []) if (!names.has(c)) broken.push(`clip ${c} absent`)
  for (const c of entry.clips) if (!(c.seconds > 0) && entry.clips.length) broken.push(`clip ${c.name} has no length`)
  for (const e of entry.extensions) if (budget.extensions && !budget.extensions.includes(e)) broken.push(`extension ${e} not allowed`)
  return broken
}

function main() {
  const {id,base,config}=selectedPackage()
  const out = resolve(root, opt('--out', join('work', id, 'asset-manifest.json')))
  const budgetsPath=resolve(root,opt('--budgets',base+'/catalog/budgets.json'))
  const budgets = JSON.parse(readFileSync(budgetsPath, 'utf8'))
  const files = [...config.public,...walk(join(root,base,'content')).map(rel)].filter(f=>f.endsWith('.glb'))
  const seen = new Set(files)
  // Budgeted assets that are not on disk still get an entry, so a missing model is visible.
  for (const p of Object.keys(budgets.assets)) if (!seen.has(p)) files.push(p)
  const entries = []
  let failed = 0
  for (const path of files.sort()) {
    const f = sourceFile(id, path)
    const budget = budgets.assets[path] ?? budgets.default
    let entry
    if (!existsSync(f)) entry = { path, kind: budget?.kind ?? 'model', missing: true }
    else {
      const buf = readFileSync(f)
      try {
        entry = { path, kind: budget?.kind ?? 'model', bytes: statSync(f).size, sha256: createHash('sha256').update(buf).digest('hex'), ...readGlb(f) }
      } catch (e) {
        entry = { path, kind: budget?.kind ?? 'model', bytes: statSync(f).size, error: String(e.message ?? e) }
      }
    }
    entry.broken = entry.error ? [entry.error] : check(entry, budget)
    if (entry.broken.length) failed++
    entries.push(entry)
    if (!quiet) {
      const mb = entry.bytes !== undefined ? (entry.bytes / 1048576).toFixed(1) + ' MB' : '-'
      const what = entry.missing ? 'missing' : entry.error ? 'unreadable' : `${entry.triangles} tris, ${entry.joints} joints, ${entry.clips.length} clips, ${entry.morphs.reduce((n, m) => n + m.targets, 0)} morphs`
      console.log(`${entry.broken.length ? 'FAIL' : 'ok  '} ${path.padEnd(58)} ${mb.padStart(8)}  ${what}${entry.broken.length ? '  <- ' + entry.broken.join('; ') : ''}`)
    }
  }
  const manifest = { schema: 'studio-manifest/1', written: new Date().toISOString(), budgets: rel(budgetsPath), assets: entries }
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(manifest, null, 1) + '\n')
  console.log(`${entries.length} assets, ${failed} over budget. Manifest: ${rel(out)}`)
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) orExit(main)
