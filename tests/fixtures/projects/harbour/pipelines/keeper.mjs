// Writes the harbour keeper, the fixture's public file: the small VRM that packages/avatar/sample-vrm.mjs makes in code,
// with feet, hands, eyes, hair on springs and 13 expressions. Nothing in it comes from another project.
//   node tools/test/harbour.mjs --back node projects/harbour/pipelines/keeper.mjs             keeper.glb
//   ... --private   also harbourmaster.glb, the model that Git never holds: catalog/assets.json knows its SHA-256
// They end in .glb, not .vrm: tools/host-image.mjs lets no .vrm into an image, and a VRM is a glTF file.
import { mkdirSync, writeFileSync } from 'node:fs'
import { sampleVRM } from '../../../packages/avatar/sample-vrm.mjs'

const folder = new URL('../public/assets/harbour/', import.meta.url)
mkdirSync(folder, { recursive: true })
for (const [file, name] of [['keeper.glb', 'Harbour keeper'], ...(process.argv.includes('--private') ? [['harbourmaster.glb', 'Harbourmaster']] : [])]) {
  const bytes = sampleVRM({ name })
  writeFileSync(new URL(file, folder), bytes)
  console.log(`${file}: ${bytes.length} bytes`)
}
