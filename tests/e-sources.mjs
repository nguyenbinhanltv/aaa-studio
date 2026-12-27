// The sources manifest's rights and pinned URLs (tools/studio/sources-check.mjs, docs/operations/data.md#public-sources):
// harbour's own manifest passes, and each seeded break of it is caught. An installed project's own manifest is checked by
// tools/studio/project-catalog.mjs --project <id>. No browser, nothing written.
//   node tests/e-sources.mjs
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assetUrls, checkSources } from '../tools/studio/sources-check.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const base = 'projects/harbour'
const config = JSON.parse(readFileSync(join(root, base, 'catalog/sources.json'), 'utf8'))
const urls = assetUrls(root, base)
assert.deepEqual(checkSources({ root, base, config, urls }).errors, [], 'its own manifest must pass')
let cases = 0
const first = config.public[0]
const url = first.slice('public'.length)
const folder = url.slice(0, url.lastIndexOf('/') + 1)
const broken = (edit, extraUrls = []) => {
  const c = structuredClone(config)
  edit(c)
  return checkSources({ root, base, config: c, urls: [...urls, ...extraUrls] }).errors
}
for (const [reason, edit, extra] of [
  ['has no entry', (c) => delete c.rights[first]],
  ['has no origin', (c) => (c.rights[first].origin = ' ')],
  ['is not one of', (c) => (c.rights[first].license = 'free')],
  ['needs a record', (c) => (c.rights[first] = { origin: 'x', license: 'third-party' })],
  ['is not a file in the repository', (c) => (c.rights[first].record = 'LICENSES/missing.md')],
  ['unknown field', (c) => (c.rights[first].owner = 'x')],
  ['is not a declared public source', (c) => (c.rights['public/assets/other.glb'] = { origin: 'x', license: 'project-made' })],
  // A source taken away while its URL is pinned: an old link would break.
  ['the old URL would break', (c) => { c.public = c.public.slice(1); delete c.rights[first] }],
  ['is served but not pinned', (c) => (c.urls = c.urls.filter((u) => u !== url))],
  ['pinned twice', (c) => c.urls.push(url)],
  ['which no pinned URL serves', () => {}, [{ file: base + '/runtime/x.ts', url: '/assets/renamed.glb' }]],
  ['which no pinned URL serves', () => {}, [{ file: base + '/runtime/x.ts', url: '/assets/nowhere/' }]],
  // A local folder over a pinned file's folder.
  ['overlaps a pinned URL', (c) => (c.local = [folder])],
  ['must be a folder', (c) => (c.local = ['/elsewhere/'])],
]) {
  const errors = broken(edit, extra)
  assert.ok(errors.some((e) => e.includes(reason)), `expected "${reason}", got ${JSON.stringify(errors)}`)
  cases++
}
// What page code may ask for: a pinned file, the folder of one, a declared local folder.
assert.deepEqual(broken(() => {}, [{ file: 'f', url }, { file: 'f', url: folder }]), [])
assert.deepEqual(broken((c) => (c.local = [...(c.local ?? []), '/assets/e-local-test/']), [{ file: 'f', url: '/assets/e-local-test/clip.mp4' }]), [])
console.log(`e-sources: the manifest passes, ${cases} seeded breaks caught`)
