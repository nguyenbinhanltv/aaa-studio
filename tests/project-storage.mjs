// P6 (docs/planning/studio-demo.md): what the Studio keeps in the browser is keyed by the open project
// (apps/studio/project/storage.ts). Data saved before projects is handed once to the package that claims it ("legacy" in its
// project.json): a key it has already wins, the old keys stay, app-wide preferences are neither moved nor copied, and the
// old IndexedDB of golden baselines is copied into its own on first use without leaving an empty one behind where there
// was none.
//   node tests/project-storage.mjs <buildDir>      a build with harbour (tests/lib/harbour.mjs)
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { launch, buildDir } from './lib/studio-page.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'

process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const outDir = buildDir('node tests/project-storage.mjs <buildDir>', true)
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14275 } })
const base = server.resolvedUrls.local[0]
const errors = []
const say = (...a) => console.log('[project-storage]', ...a)
const P = installed + ':', BASELINES = P + 'studio-baselines'
let browser
try {
  browser = await launch()
  const page = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    // The home page does not load the Studio, so nothing is adopted while the old data is put in.
    await p.goto(base + 'studio')
    return p
  }
  const studio = async (p) => {
    await p.goto(demoURL(base + 'studio'))
    await p.waitForFunction(() => window.__studio?.ready, null, { timeout: 120000 })
    await p.evaluate(() => window.__studio.ready)
  }
  const local = (p) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
  const records = (p, name) =>
    p.evaluate(async (name) => {
      if (!(await indexedDB.databases()).some((d) => d.name === name)) return null
      const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
      const all = await new Promise((ok) => { const r = db.transaction('frames').objectStore('frames').getAll(); r.onsuccess = () => ok(r.result) })
      db.close()
      return all.map((x) => x.key + '@' + x.at).sort()
    }, name)
  // Reads the baselines database through the Studio (an "So với ảnh mốc" of a move with no baseline plays nothing).
  const touchBaselines = (p) => p.evaluate(() => window.__studio.compare.against('E'))

  // ---- A browser with data from before projects ----
  const p = await page()
  await p.evaluate(async ({ P, BASELINES }) => {
    localStorage.setItem('studio-ref-v1', '{"legacy":1}')
    localStorage.setItem('vesper_studio_tree_v1', '["legacy-group"]')
    localStorage.setItem('vesper_prism_presets_v1', '[{"old":1}]')
    localStorage.setItem(P + 'vesper_prism_presets_v1', '[]')
    localStorage.setItem('vesper_audio_mix_v1', '{"muted":true}')
    localStorage.setItem('vesper_studio_layout_v2', '{}')
    const put = (name, recs) =>
      new Promise((ok, no) => {
        const r = indexedDB.open(name, 1)
        r.onupgradeneeded = () => r.result.createObjectStore('frames', { keyPath: 'key' })
        r.onsuccess = () => {
          const t = r.result.transaction('frames', 'readwrite')
          for (const x of recs) t.objectStore('frames').put(x)
          t.oncomplete = () => (r.result.close(), ok())
          t.onerror = () => no(t.error)
        }
        r.onerror = () => no(r.error)
      })
    await put('studio-baselines', [
      { key: 'legacy|x|r0', at: 'old', steps: [], frames: [] },
      { key: 'both|x|r0', at: 'old', steps: [], frames: [] },
    ])
    await put(BASELINES, [{ key: 'both|x|r0', at: 'new', steps: [], frames: [] }])
  }, { P, BASELINES })
  await studio(p)
  const after = await local(p)
  say('localStorage', JSON.stringify(after))
  assert.equal(after[P + 'studio-ref-v1'], '{"legacy":1}', 'old reference-video settings adopted')
  assert.equal(after[P + 'vesper_studio_tree_v1'], '["legacy-group"]', 'old tree folds adopted')
  assert.equal(after[P + 'vesper_prism_presets_v1'], '[]', 'a key the project had already wins')
  assert.equal(after['studio-ref-v1'], '{"legacy":1}', 'old keys stay for a build that still reads them')
  assert.equal(after['vesper_prism_presets_v1'], '[{"old":1}]')
  assert.equal(after['vesper_audio_mix_v1'], '{"muted":true}', 'mute untouched')
  for (const g of ['vesper_audio_mix_v1', 'vesper_studio_layout_v2', 'vesper_studio_keys_v1', 'vesper_display_v1', 'vesper_studio_perfhud_v1', 'vesper_vrm_lang_v1', 'vesper_room_stage_v1'])
    assert.ok(!(P + g in after), `${g} is an app-wide preference, not copied into the project`)
  assert.deepEqual(JSON.parse(after[P + 'adopted_v1']), ['local'])
  await touchBaselines(p)
  const db = await records(p, BASELINES)
  say('baselines', JSON.stringify(db))
  assert.deepEqual(db, ['both|x|r0@new', 'legacy|x|r0@old'], 'old baselines copied, the project keeps its own')
  assert.deepEqual(await records(p, 'studio-baselines'), ['both|x|r0@old', 'legacy|x|r0@old'], 'old database left as it was')
  assert.deepEqual(JSON.parse((await local(p))[P + 'adopted_v1']), ['local', 'studio-baselines'])

  // ---- Once: what is written under the old keys later is not taken again ----
  await p.evaluate(async () => {
    localStorage.setItem('studio-ref-v1', '{"legacy":2}')
    localStorage.setItem('vesper_studio_palette_v1', '["later"]')
    await new Promise((ok) => {
      const r = indexedDB.open('studio-baselines')
      r.onsuccess = () => {
        const t = r.result.transaction('frames', 'readwrite')
        t.objectStore('frames').put({ key: 'later|x|r0', at: 'later', steps: [], frames: [] })
        t.oncomplete = () => (r.result.close(), ok())
      }
    })
  })
  await studio(p)
  await touchBaselines(p)
  const again = await local(p)
  assert.equal(again[P + 'studio-ref-v1'], '{"legacy":1}', 'adopted once')
  assert.ok(!(P + 'vesper_studio_palette_v1' in again), 'a key written later under the old name is not adopted')
  assert.ok(!(await records(p, BASELINES)).includes('later|x|r0@later'), 'baselines adopted once')
  await p.context().close()

  // ---- A browser with nothing from before ----
  const q = await page()
  await studio(q)
  await touchBaselines(q)
  assert.equal(await records(q, 'studio-baselines'), null, 'no empty old database is made')
  assert.ok(await records(q, BASELINES), "the project's database is there")
  assert.deepEqual(JSON.parse((await local(q))[P + 'adopted_v1']), ['local', 'studio-baselines'])
  await q.context().close()

  assert.deepEqual(errors, [], 'page errors')
  console.log('=== project-storage PASS')
} finally {
  await browser?.close()
  await server.close()
}
