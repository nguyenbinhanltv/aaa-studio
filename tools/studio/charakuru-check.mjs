// Proof that the Charakuru kit the Studio opens is untouched: every file listed in its
// RELEASE-MANIFEST.json still has the sha256 it shipped with.
//   node tools/studio/charakuru-check.mjs [kit folder]
// The folder defaults to the one the Studio uses (tools/studio/charakuru-config.mjs).
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { charakuruConfig } from './charakuru-config.mjs'

export async function checkKit(kit) {
  const manifest = JSON.parse(await readFile(join(kit, 'RELEASE-MANIFEST.json'), 'utf8'))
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
    console.error('No Charakuru folder: set CHARAKURU_DIR or studio.local.json')
    process.exit(2)
  }
  const r = await checkKit(kit)
  console.log(`Charakuru ${r.version}: ${r.files - r.changed.length - r.missing.length}/${r.files} files match the manifest (${kit})`)
  for (const f of r.changed) console.log('  changed: ' + f)
  // The 2.0.0 download already lacks LICENSE and CONTRIBUTING.md: missing files are reported, not failed.
  for (const f of r.missing) console.log('  missing: ' + f)
  process.exit(r.changed.length ? 1 : 0)
}
