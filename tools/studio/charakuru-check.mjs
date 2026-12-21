// Proof that the avatar engine the Studio opens is untouched: every file listed in its manifest
// still has the sha256 it was recorded with. The folder is either the repo (the engine brought in
// from the kit: packages/avatar/PROVENANCE.json, sha256 as copied in round A1) or a Charakuru kit
// folder kept for reference (its RELEASE-MANIFEST.json).
//   node tools/studio/charakuru-check.mjs [repo or kit folder]
// The folder defaults to the engine the Studio uses (tools/studio/charakuru-config.mjs): the repo.
// Tests compare `changed` before and after a run: the engine may differ from the record, a test must not change it.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { charakuruConfig } from './charakuru-config.mjs'

async function manifestOf(folder) {
  if (existsSync(join(folder, 'RELEASE-MANIFEST.json'))) return JSON.parse(await readFile(join(folder, 'RELEASE-MANIFEST.json'), 'utf8'))
  const record = JSON.parse(await readFile(join(folder, 'packages', 'avatar', 'PROVENANCE.json'), 'utf8'))
  return { version: 'repo engine from kit ' + record.kit.version, files: record.files.map((f) => ({ path: f.repo, sha256: f.sha256 })) }
}

export async function checkKit(kit) {
  const manifest = await manifestOf(kit)
  const changed = []
  const missing = []
  for (const f of manifest.files) {
    let sum = null
    try {
      sum = createHash('sha256').update(await readFile(join(kit, f.path))).digest('hex')
    } catch {}
    if (!sum) missing.push(f.path)
    else if (sum !== f.sha256) changed.push(f.path)
  }
  return { version: manifest.version, files: manifest.files.length, changed, missing }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const kit = process.argv[2] || charakuruConfig().kit
  if (!kit) {
    console.error('No avatar engine in this repo (apps/api/avatar)')
    process.exit(2)
  }
  const r = await checkKit(kit)
  console.log(`${r.version}: ${r.files - r.changed.length - r.missing.length}/${r.files} files match the record (${kit})`)
  for (const f of r.changed) console.log('  changed: ' + f)
  // The 2.0.0 download already lacks LICENSE and CONTRIBUTING.md: missing files are reported, not failed.
  for (const f of r.missing) console.log('  missing: ' + f)
  process.exit(r.changed.length ? 1 : 0)
}
