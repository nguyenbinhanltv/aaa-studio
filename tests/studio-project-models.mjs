// U2.3 and U2.6 of docs/planning/studio-upgrade.md: the models saved through Tài nguyên are items of the packaged Studio,
// and a GLB's own clips list and play in Hoạt ảnh. On a build served by vite preview (headless, muted), with the project's
// editor store on a temporary AAA_HOME (tests/lib/demo-url.mjs). Both models are made in code: a VRM 1.0
// (packages/avatar/sample-vrm.mjs) and an animated GLB (tests/lib/clip-glb.mjs); no private model is read.
//   save      two models saved in studio-demo's document, as Tài nguyên's Nhập does (apps/api/editor.ts)
//   tree      both are rows `model:<id>` of the tree in Nhân vật and of the picker in Hoạt ảnh, under "Model của dự án"
//   VRM       chosen: read as a VRM (characters.saved.probe), on a VRM stand of its own with the VRM's meshes, the
//             subject kind "stand"; in Hoạt ảnh its clip list has the walk, which plays (the clock goes on)
//   GLB       chosen: read as a GLB, on the local models' spot, subject kind "model" with its 2 clips; Hoạt ảnh's list
//             shows "Xoay" and "Đi"; "Đi" plays, scrubs (seek 1 s) and holds the root on the spot with Tại chỗ on, and
//             moves it about 1 m with Tại chỗ off; Sổ nhân vật's "Model từ máy" (this page's models) does not list it
//   show      __studio.characters.show(model) puts a saved model on stage
//   reload    a new page with ?ws=animation&item=model:<vrm> opens on the VRM with its walk; a plain reload lists both
//   removed   a model taken out of the document is no row after a reload
//   deleted   the model on stage deleted in Tài nguyên and saved: the panel says saved, now and opened again, the saved
//             view is empty, and the project opens again without a message
// No page error. Writes <buildDir>/studio-project-models.json.
//   node tests/studio-project-models.mjs <buildDir>
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'
import { clipGlb } from './lib/clip-glb.mjs'

const outDir = buildDir('node tests/studio-project-models.mjs <buildDir>', true)
if (!fs.existsSync(path.join(outDir, 'index.html'))) {
  console.error('no build in ' + outDir)
  process.exit(2)
}
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const home = process.env.AAA_HOME // a temporary folder, from demo-url.mjs
const say = (...a) => console.log('[studio-project-models]', ...a)
let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const report = {}

// ---- save: the two models in the project's document.
const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
async function upload(label, bytes) {
  const { state, revision } = await localEditor()
  return localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })
}
await upload('Mẫu dự án.vrm', sampleVRM({ name: 'Mẫu dự án' }))
const doc = await upload('Hộp có clip.glb', clipGlb())
const [vrmModel, glbModel] = doc.state.models
same([vrmModel.label, glbModel.label], ['Mẫu dự án.vrm', 'Hộp có clip.glb'], 'save: both models in the document')
const VRM = 'model:' + vrmModel.id
const GLB = 'model:' + glbModel.id

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14331, strictPort: false }, logLevel: 'error' })
const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  const v = (fn, arg) => page.evaluate(fn, arg)
  const open = async (query = '') => {
    await page.goto(demoURL(origin + '/' + (query ? '?' + query : '')))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
  }
  const ws = (id) => v((w) => window.__studio.ui.show('ws:' + w), id)
  const probe = (item) => v((i) => window.__studio.characters.saved.probe(i), item)
  const row = (where, item) => v(([w, i]) => !!document.querySelector(`[data-ui="${w}"] [data-item="${i}"]`)?.checkVisibility(), [where, item])
  /** The item is on stage and its file is in. */
  async function onStage(item, kind) {
    await v((i) => window.__studio.choose(i), item)
    await page
      .waitForFunction(([i, k]) => {
        const p = window.__studio.characters.saved.probe(i)
        return p?.kind === k && p.loaded && window.__studio.state().item === i
      }, [item, kind], { timeout: 30000 })
      .catch(async (e) => {
        throw new Error(`${item} not on stage: ${JSON.stringify(await probe(item))} item ${await v(() => window.__studio.state().item)} ${e.message}`)
      })
    return probe(item)
  }

  // ---- tree
  await open()
  await page.waitForFunction(([a, b]) => window.__studio.characters.saved.list().includes(a) && window.__studio.characters.saved.list().includes(b), [VRM, GLB], { timeout: 20000 })
  await ws('character')
  await v(() => window.__studio.ui.show('panel:browser'))
  same([await row('browser', VRM), await row('browser', GLB)], [true, true], 'tree: both saved models are rows in Nhân vật')
  const group = await v((i) => document.querySelector(`[data-ui="browser"] [data-item="${i}"]`)?.closest('[role="group"]')?.getAttribute('aria-label'), VRM)
  same(group, 'Model của dự án', 'tree: under "Model của dự án"')
  await ws('animation')
  await page.waitForSelector('[data-hook="picker"] select', { state: 'attached' }) // drawn in the next frame
  await page.waitForFunction((a) => [...document.querySelectorAll('[data-hook="picker"] select option')].some((e) => e.value === a), VRM, { timeout: 10000 }).catch(() => {})
  const picker = await v(([a, b]) => {
    const all = [...document.querySelectorAll('[data-hook="picker"] select option')].map((e) => e.value)
    return [all.includes(a), all.includes(b)]
  }, [VRM, GLB])
  same(picker, [true, true], "tree: both are in Hoạt ảnh's picker")

  // ---- VRM
  await ws('character')
  let p = await onStage(VRM, 'vrm')
  same([p.label, p.error], ['Mẫu dự án.vrm', ''], 'VRM: read as a VRM, no error')
  const vrmModelNow = await v(() => window.__studio.characters.model())
  ok(vrmModelNow.meshes > 0 && vrmModelNow.bones > 0, 'VRM: the model numbers come from the VRM ' + JSON.stringify({ meshes: vrmModelNow.meshes, bones: vrmModelNow.bones }))
  same((await v(() => window.__studio.subject())).kind, 'stand', 'VRM: the subject is a VRM stand')
  await ws('animation')
  await page.waitForFunction(() => window.__studio.timeline.list().some((c) => c.name === 'walk'), null, { timeout: 10000 })
  await v(() => window.__studio.commands.run('clip.play', 'walk'))
  await page.waitForFunction(() => window.__studio.now().name === 'walk', null, { timeout: 10000 })
  const w0 = (await v(() => window.__studio.now())).t
  await page.waitForTimeout(600)
  const w1 = (await v(() => window.__studio.now())).t
  ok(w1 > w0 || w1 < w0 - 0.2, `VRM: the walk plays (${w0} → ${w1})`)
  report.vrm = { probe: p, meshes: vrmModelNow.meshes, bones: vrmModelNow.bones, walk: [w0, w1] }

  // ---- GLB
  p = await onStage(GLB, 'glb')
  same(p.error, '', 'GLB: read as a GLB, no error')
  const sub = await v(() => window.__studio.subject())
  same([sub.kind, sub.clips], ['model', 2], 'GLB: subject kind "model" with its two clips')
  const listed = await v(() => [...document.querySelectorAll('[data-clip]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.clip))
  ok(listed.some((t) => t.includes('Xoay')) && listed.some((t) => t.includes('Đi')), 'GLB: Hoạt ảnh lists Xoay and Đi ' + JSON.stringify(listed))
  await v(() => window.__studio.commands.run('clip.play', 'Đi'))
  await page.waitForFunction(() => window.__studio.now().name === 'Đi', null, { timeout: 10000 })
  await v(() => window.__studio.timeline.seek(1))
  const at1 = await v(() => window.__studio.now())
  ok(Math.abs(at1.t - 1) < 0.05 && Math.abs(at1.dur - 2) < 1e-3, `GLB: Đi scrubs to 1 s of 2 (${at1.t} of ${at1.dur})`)
  const still = await v(() => window.__studio.subject().root)
  const spot = (await v(() => window.__studio.view())).at
  ok(Math.hypot(still[0] - spot[0], still[2] - spot[2]) < 1e-3, 'GLB: Tại chỗ on holds the root on the spot ' + JSON.stringify({ still, spot }))
  await v(() => window.__studio.timeline.setStill(false))
  await v(() => window.__studio.timeline.seek(1))
  const moved = await v(() => window.__studio.subject())
  const carried = Math.hypot(moved.root[0] - spot[0], moved.root[2] - spot[2])
  ok(carried > 0.9 && carried < 1.1 && moved.travels, `GLB: Tại chỗ off, Đi carries the root about 1 m at 1 s (${carried.toFixed(3)} m)`)
  await v(() => window.__studio.timeline.setStill(true))
  await ws('character')
  same(await v((i) => window.__studio.characters.local().some((m) => m.entry.id === i), GLB), false, 'GLB: not in "Model từ máy" (this page\'s models)')
  report.glb = { probe: p, clips: listed, scrub: at1, carried }

  // ---- show
  same(await v((m) => window.__studio.characters.show(m), vrmModel), true, 'show: characters.show puts a saved model on stage')
  same(await v(() => window.__studio.state().item), VRM, 'show: the VRM is on stage')

  // ---- reload
  await open(`ws=animation&item=${encodeURIComponent(VRM)}`)
  p = await probe(VRM)
  await page.waitForFunction((i) => window.__studio.characters.saved.probe(i)?.loaded && window.__studio.state().item === i, VRM, { timeout: 30000 })
  await page.waitForFunction(() => window.__studio.timeline.list().some((c) => c.name === 'walk'), null, { timeout: 10000 })
  same(await v(() => window.__studio.timeline.list().map((c) => c.name)), ['walk'], 'reload: the address opens the VRM in Hoạt ảnh with its walk')
  await open()
  await page.waitForFunction(([a, b]) => window.__studio.characters.saved.list().includes(a) && window.__studio.characters.saved.list().includes(b), [VRM, GLB], { timeout: 20000 })
  await ws('character')
  same([await row('browser', VRM), await row('browser', GLB)], [true, true], 'reload: both are rows again')

  // ---- removed
  const now = await localEditor()
  await localEditor({ action: 'save', base: now.revision, state: { ...now.state, models: now.state.models.filter((m) => m.id !== glbModel.id) } })
  await open()
  await page.waitForFunction((a) => window.__studio.characters.saved.list().includes(a), VRM, { timeout: 20000 })
  same(await v((b) => window.__studio.characters.saved.list().includes(b), GLB), false, 'removed: the GLB taken out is no item')
  await ws('character')
  same(await row('browser', GLB), false, 'removed: no row')

  // ---- deleted on stage: the stage goes to another item by itself, which is nothing to save, and the project keeps no
  //      view of a model it no longer has.
  await onStage(VRM, 'vrm')
  const D = '[data-dialog="project"]'
  const status = () => v((d) => document.querySelector(d + ' [data-status]').textContent, D)
  await v(() => window.__studio.commands.run('project.edit'))
  await page.waitForSelector(D)
  await page.locator(`${D} [data-asset="${vrmModel.id}"]`).click()
  await page.locator(`${D} [data-remove]`).click()
  await page.locator(`${D} [data-save]`).click()
  await page.waitForFunction((i) => window.__studio.state().item !== i, VRM, { timeout: 20000 })
  await page.waitForFunction((d) => /máy|Chưa lưu:/.test(document.querySelector(d + ' [data-status]').textContent), D, { timeout: 20000 })
  await page.waitForTimeout(1200)
  report.deleted = { status: await status(), view: (await localEditor()).state.view }
  same(report.deleted, { status: 'Đã lưu trên máy', view: '' }, 'deleted: the panel calls the view unsaved, or the project keeps a view of the model')
  await page.keyboard.press('Escape')
  await v(() => window.__studio.commands.run('project.edit'))
  await page.waitForSelector(D)
  same(await status(), 'Đã lưu trên máy', 'deleted: opened again, the panel calls the view unsaved')
  await open()
  await page.waitForTimeout(1200)
  same(await v(() => [...document.querySelectorAll('[data-hook="toast"]')].map((t) => t.textContent)), [], 'deleted: the project opens with a message about the model')
  await page.close()
  same(errors, [], 'no page error')
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 })
}
fs.writeFileSync(path.join(outDir, 'studio-project-models.json'), JSON.stringify({ checks, ...report }, null, 1))
say(`${checks} checks OK`)
