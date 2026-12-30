// U2.3 and U2.6 of docs/planning/studio-upgrade.md: the models saved through Tài nguyên are items of the packaged Studio,
// and a GLB's own clips list and play in Hoạt ảnh. On a build served by vite preview (headless, muted), with the project's
// editor store on a temporary AAA_HOME (tests/lib/demo-url.mjs). Both models are made in code: a VRM 1.0
// (packages/avatar/sample-vrm.mjs) and an animated GLB (tests/lib/clip-glb.mjs); no private model is read.
//   save      two models saved in harbour's document, as Tài nguyên's Nhập does (apps/api/editor.ts)
//   tree      both are rows `model:<id>` of the tree in Nhân vật and of the picker in Hoạt ảnh, under "Model của dự án"
//   VRM       chosen: read as a VRM (characters.saved.probe), on a VRM stand of its own with the VRM's meshes, the
//             subject kind "stand"; in Hoạt ảnh its clip list has the workshop's walk, which plays (the clock goes on)
//   GLB       chosen: read as a GLB, on the local models' spot, subject kind "model" with its 2 clips; Hoạt ảnh's list
//             shows "Xoay" and "Đi"; "Đi" plays, scrubs (seek 1 s) and holds the root on the spot with Tại chỗ on, and
//             moves it about 1 m with Tại chỗ off; Sổ nhân vật's "Model từ máy" (this page's models) does not list it
//   show      __studio.characters.show(model) puts a saved model on stage
//   reload    a new page with ?ws=animation&item=model:<vrm> opens on the VRM with the base motions and its walk; a plain reload lists both
//   removed   a model taken out of the document is no row after a reload
//   pictures  Tài nguyên in the Studio draws a picture of each model (a fresh store has none) and keeps it; the project
//             page of another browser shows the same ones without any 3D; a replaced file gets its own; a file nothing can
//             be drawn from keeps its icon, and the others are drawn all the same
//   versions  a file replaced twice leaves three versions with their numbers side by side; an older one is looked at, then
//             used and saved: after a reload it is on the stage and all three are still listed. A deleted model stands
//             under Đã gỡ, comes back with its version, and deleted for good leaves neither its files nor its row
//   rights    the card says what a model may be used for: a new one only here. A maker and a licence are asked for before
//             it may be shared, and the save makes a version with the same file. A VRM's own terms fill in the names and
//             shut "Được chia sẻ" when they forbid it. A replaced file starts at only here again. What was written for a
//             file another window has replaced meanwhile is left out
//   list      (M4) a character finished in the workshop stands beside the models with its picture, versions and rights;
//             it opens on the stage and in the workshop, and is renamed and deleted only there. The list can be narrowed
//             by rights. A model says what uses it (the view the project opens on, a note, a tool's data), and is
//             deleted only after those are named
//   look      (HU13) the Shader tab stands in Nhân vật, in a project without moves too: a VRM with outlines and a plain GLB have
//             rows for each of their materials, in words, and the copy that draws an outline is no material of its own. A
//             colour held changes the picture, "Trước khi chỉnh" shows it as it was, and given back it is the same to the pixel.
//             No row makes a shader at either end. A colour brighter than white keeps its three parts. The outline goes to 5 mm
//   unread    (HU19) four files chosen in Assets: the sound one says nothing, one without a hand bone, one packed with Draco and
//             one with a second set of weights each say their sentence before the save, and beside the version after it; all
//             four are saved. Of a file of 90 MB twenty bytes and the description are read, and the words stand within 300 ms;
//             a file left out takes its line along. Chosen for the stage, the two that cannot be shown say the same there
//   deleted   the model on stage deleted in Tài nguyên and saved: the panel says saved, now and opened again, the saved
//             view is empty, and the project opens again without a message
// No page error. Writes <buildDir>/studio-project-models.json.
//   node tests/studio-project-models.mjs <buildDir> [stage | pictures | versions | rights | list | look | unread | deleted]   (stage: tree to removed; all without)
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'
import { clipGlb, glb } from './lib/clip-glb.mjs'
import { unreadGlbs } from './lib/unread-glbs.mjs'

const outDir = buildDir('node tests/studio-project-models.mjs <buildDir>', true)
const part = process.argv[3]
const does = (name) => !part || part === name
if (!fs.existsSync(path.join(outDir, 'index.html'))) {
  console.error('no build in ' + outDir)
  process.exit(2)
}
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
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

  const cards = (on = page) =>
    on.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-dialog="project"] [data-asset][data-hash]')].map((e) => [e.dataset.asset, e.querySelector('[data-picture="drawn"] img')?.src ?? 'icon'])))
  const assets = async () => {
    await v(() => void window.__studio.commands.run('project.edit'))
    await page.waitForSelector('[data-dialog="project"] [data-asset]')
  }
  const drawn = (ids, on = page) =>
    on
      .waitForFunction((want) => want.every((id) => document.querySelector(`[data-dialog="project"] [data-asset="${id}"] [data-picture="drawn"] img`)?.naturalWidth === 384), ids, { timeout: 40000 })
      .catch(async (e) => {
        throw new Error('no picture: ' + JSON.stringify(await cards(on)).slice(0, 400) + ' ' + e.message)
      })
  if (does('stage')) {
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
    const own = await v(() => window.__studio.timeline.list().map((c) => [c.name, !!c.written]))
    same(own.filter(([, written]) => !written), [['walk', false]], 'reload: the address opens the VRM in Hoạt ảnh with its walk')
    ok(own.length > 1 && own.at(-1)[0] === 'walk', 'reload: after the base motions (tests/studio-base-motions.mjs)')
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
  }
  if (does('pictures')) {
    // ---- pictures
    // A GLB that is a file of the right kind and shows nothing.
    const nothing = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [] }], scene: 0 }).padEnd(72, ' '))
    const head = Buffer.alloc(20)
    head.write('glTF', 0), head.writeUInt32LE(2, 4), head.writeUInt32LE(20 + nothing.length, 8), head.writeUInt32LE(nothing.length, 12), head.write('JSON', 16)
    const empty = (await upload('Trống.glb', Buffer.concat([head, nothing]))).state.models.at(-1)
    const box2 = (await upload('Hộp.glb', clipGlb())).state.models.at(-1)
    await open()
    await assets()
    await drawn([vrmModel.id, box2.id])
    const first = await cards()
    same(first[empty.id], 'icon', 'pictures: a file that shows nothing keeps its icon')
    ok(first[vrmModel.id] !== first[box2.id], 'pictures: each model has its own')
    await page.waitForFunction((id) => document.querySelector(`[data-detail][data-of="${id}"] [data-picture="drawn"]`), vrmModel.id, { timeout: 5000 })
    const kept = fs.readdirSync(path.join(home, 'projects', 'harbour', 'pictures'))
    const held = (await localEditor()).modelHashes
    ok([vrmModel.id, box2.id].every((id) => kept.includes(held[id])) && !kept.includes(held[empty.id]), 'pictures: kept in the store by the file ' + kept.length)
    const other = await browser.newContext({ viewport: { width: 1366, height: 768 } })
    const home2 = await other.newPage()
    home2.on('pageerror', (e) => errors.push(e.message))
    await home2.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (...a) {
        window.drew = true
        return get.apply(this, a)
      }
    })
    await home2.goto(origin + '/studio')
    await home2.click('#manage-project')
    await home2.waitForSelector('[data-dialog="project"] [data-asset]')
    await drawn([vrmModel.id, box2.id], home2)
    const there = await cards(home2)
    same([there[vrmModel.id], there[box2.id], there[empty.id]], [first[vrmModel.id], first[box2.id], 'icon'], 'pictures: the project page of another browser shows the same')
    same(await home2.evaluate(() => !!window.drew), false, 'pictures: the project page draws nothing itself')
    await other.close()
    // Thay tệp: the box becomes the VRM's file, whose picture is there already.
    const before = await localEditor()
    await localEditor({ action: 'save', base: before.revision, state: before.state, upload: { label: 'Hộp.glb', replace: box2.id, base64: Buffer.from(sampleVRM({ name: 'Khác' })).toString('base64') } })
    await open()
    await assets()
    await drawn([box2.id])
    ok((await cards())[box2.id] !== first[box2.id], 'pictures: a replaced file has its own picture')
    report.pictures = kept.length
  }
  // ---- Tài nguyên, for the two parts below
  const d = (rest) => page.locator('[data-dialog="project"] ' + rest)
  /** Save the panel, and wait for the store to have it: what the panel says next depends on what stands on the stage. */
  const save = async () => {
    const { revision } = await localEditor()
    await d('[data-save]').click()
    for (let n = 0; n < 150 && (await localEditor()).revision === revision; n++) await page.waitForTimeout(100)
    ok((await localEditor()).revision > revision, 'not saved: ' + (await d('[data-status]').textContent()))
    await page.waitForFunction(() => !document.querySelector('[data-dialog="project"] [data-save]').disabled, null, { timeout: 15000 })
  }
  const says = (text) =>
    page
      .waitForFunction((t) => document.querySelector('[data-dialog="project"] [data-status]')?.textContent.includes(t), text, { timeout: 15000 })
      .catch(async (e) => {
        throw new Error(`the panel does not say "${text}" but "${await v(() => document.querySelector('[data-dialog="project"] [data-status]')?.textContent)}"; dialogs ${await v(() => [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].map((x) => x.dataset.dialog + ': ' + x.textContent.slice(0, 200)).join(' | '))}; ${e.message}`)
      })
  const put = async (label, bytes, replace) => {
    const { revision, state } = await localEditor()
    return localEditor({ action: 'save', base: revision, state, upload: { label, replace, base64: Buffer.from(bytes).toString('base64') } })
  }
  if (does('versions')) {
    // ---- versions
    const three = (await put('Ba bản.glb', clipGlb({ boxes: 2 }))).state.models.at(-1)
    await put('Ba bản.glb', clipGlb({ boxes: 3 }), three.id)
    await put('Ba bản.glb', clipGlb({ boxes: 4 }), three.id)
    const files = (await localEditor({ action: 'versions', id: three.id })).versions
    same(files.map((f) => f.rev), [3, 2, 1], 'versions: three in the store, newest first')
    await open('model=' + three.id)
    const stands = (triangles) => page.waitForFunction((n) => window.__studio.characters.model().triangles === n, triangles, { timeout: 15000 }).then(() => true, async (e) => { throw new Error(await v(() => window.__studio.characters.model().triangles) + ' triangles on the stage, not ' + triangles + ': ' + e.message) })
    ok(await stands(48), 'versions: the newest is on the stage')
    await assets()
    await d(`[data-asset="${three.id}"]`).click()
    await d('[data-version="1"]').waitFor({ timeout: 10000 })
    same(await d('[data-version]').evaluateAll((all) => all.map((e) => [e.dataset.version, e.checked])), [['3', true], ['2', false], ['1', false]], 'versions: all listed, the one in use chosen')
    same(await d('[data-compare] thead').count(), 0, 'versions: nothing to compare with itself')
    same(await d('[data-use]').count(), 0, 'versions: the one in use is not offered')
    await d('[data-version="3"]').focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    same(await v(() => document.activeElement.dataset.version), '1', 'versions: the arrow keys walk them, the focus stays')
    same(await d('[data-compare] thead th').allTextContents(), ['Bản 3', 'Bản 1'], 'versions: two side by side')
    ok(await d('[data-use]').evaluate((e) => {
      const [b, box] = [e.getBoundingClientRect(), e.closest('.overflow-auto').getBoundingClientRect()]
      return b.top >= box.top && b.bottom <= box.bottom
    }), 'versions: the button to use it is in sight')
    const figures = await d('[data-compare] tbody tr').evaluateAll((all) => all.map((r) => [...r.children].map((c) => c.textContent)))
    same(figures.map((r) => r[0]), ['Dung lượng', 'Tam giác', 'Xương', 'Clip', 'Quyền sử dụng'], 'versions: what is compared')
    same(figures[1].slice(1), [String(files[0].triangles), String(files[2].triangles)], 'versions: the numbers of the files')
    // Looked at: the older file is on the stage, and the project keeps the newest.
    await d('[data-view]').click()
    await page.waitForFunction(() => !document.querySelector('[data-dialog="project"]'), null, { timeout: 15000 })
    ok(await stands(24), 'versions: the older one on the stage')
    same((await localEditor()).state.models.find((m) => m.id === three.id).rev, 3, 'versions: a look changes nothing')
    // Used and saved: no new version, and it is the one a reload shows.
    await assets()
    await d(`[data-asset="${three.id}"]`).click()
    await d('[data-version="1"]').check()
    await d('[data-use]').click()
    await says('Chưa lưu')
    same(await v(() => document.activeElement.dataset.version), '1', 'versions: the focus stays on the one now used')
    await save()
    const after = await localEditor()
    same([after.state.models.find((m) => m.id === three.id).rev, after.modelHashes[three.id]], [1, files[2].hash], 'versions: the project uses the first')
    await open('model=' + three.id)
    ok(await stands(24), 'versions: the first is on the stage after a reload')
    await assets()
    await d(`[data-asset="${three.id}"]`).click()
    await d('[data-version="1"]').waitFor({ timeout: 10000 })
    same(await d('[data-version]').evaluateAll((all) => all.map((e) => [e.dataset.version, e.checked])), [['3', false], ['2', false], ['1', true]], 'versions: all three are still there')
    // Deleted, put back, deleted for good. The project may open on it, and is then asked about (`list` reads the question).
    const away = async () => {
      await d('[data-remove]').click()
      if (await d('[data-proceed]').isVisible()) await d('[data-proceed]').click()
    }
    await away()
    await d('[data-bin]').click()
    await d(`[data-asset="${three.id}"]`).click()
    same(await d('[data-purge]').count(), 0, 'versions: not deleted for good before the save')
    await save()
    await d('[data-bin]').click()
    await d(`[data-asset="${three.id}"]`).click()
    await d('[data-purge]').waitFor({ timeout: 10000 })
    same(await d('[data-detail] [data-picture]').getAttribute('data-shows'), files[2].hash, 'versions: a deleted model keeps its picture')
    await d('[data-remove]').click()
    await save()
    same((await localEditor()).state.models.find((m) => m.id === three.id), { id: three.id, label: 'Ba bản.glb', rev: 1 }, 'versions: put back as it was')
    await d(`[data-asset="${three.id}"]`).click()
    await away()
    await save()
    await d('[data-bin]').click()
    await d(`[data-asset="${three.id}"]`).click()
    await d('[data-purge]').click()
    await says('Xóa hẳn Ba bản.glb')
    await d('[data-stay]').click()
    same((await localEditor({ action: 'deleted' })).deleted.length > 0, true, 'versions: Cancel deletes nothing')
    await d('[data-purge]').click()
    await d('[data-proceed]').click()
    await says('Đã xóa hẳn')
    same((await localEditor({ action: 'deleted' })).deleted.some((m) => m.id === three.id), false, 'versions: gone for good')
    const objects = fs.readdirSync(path.join(home, 'projects', 'harbour'), { recursive: true }).map(String)
    ok(files.every((f) => !objects.some((o) => o.endsWith(f.hash))), 'versions: its files and pictures are gone from the disk')
    same(await d(`[data-asset="${three.id}"]`).count(), 0, 'versions: no row is left')
    report.versions = files.length
  }
  if (does('rights')) {
    // ---- rights: the window opened by its address
    const model = async (id) => {
      const { modelRights, state, modelHashes } = await localEditor()
      return { ...modelRights[id], rev: state.models.find((m) => m.id === id).rev, hash: modelHashes[id] }
    }
    const pick = (id) => d(`[data-asset="${id}"]`).click()
    const card = (rest) => d('[data-rights] ' + rest)
    await page.goto(origin + '/?project=harbour&manage')
    await d(`[data-asset="${glbModel.id}"]`).waitFor({ timeout: 30000 })
    await pick(glbModel.id)
    same(await card('[data-scope]').textContent(), 'Chỉ dùng ở đây', 'rights: a new model is only for here')
    await card('summary').click()
    same(await card('[data-right]').evaluateAll((all) => all.map((e) => [e.dataset.right, e.checked, e.disabled])), [['private', true, false], ['local-test', false, false], ['redistributable', false, false]], 'rights: three answers')
    // May be shared: the two names are asked for, at the field that lacks one.
    const { rev, hash } = await model(glbModel.id)
    await card('[data-right="redistributable"]').check()
    same(await card('[aria-invalid]').count(), 2, 'rights: the maker and the licence are asked for')
    await d('[data-save]').click()
    await says('phải có tên người làm và giấy phép')
    same(await v(() => 'author' in document.activeElement.dataset), true, 'rights: the focus is on the first one missing')
    same((await model(glbModel.id)).scope, 'private', 'rights: nothing was saved')
    await page.keyboard.type('Xưởng nhỏ')
    await card('[data-licence]').fill('CC BY 4.0')
    same(await card('[aria-invalid]').count(), 0, 'rights: nothing is missing any more')
    await save()
    same(await model(glbModel.id), { scope: 'redistributable', author: 'Xưởng nhỏ', source: '', licence: 'CC BY 4.0', forbids: false, rev: rev + 1, hash }, 'rights: a version of its own, the same file')
    await d(`[data-version="${rev}"]`).check()
    same(await d('[data-compare] tbody tr:last-child').evaluate((r) => [...r.children].map((c) => c.textContent)), ['Quyền sử dụng', 'Được chia sẻ', 'Chỉ dùng ở đây'], 'rights: the versions say what changed')
    // Typed and taken back: no change is left to save.
    await card('[data-source]').fill('x')
    await card('[data-source]').fill('')
    await save()
    same((await model(glbModel.id)).rev, rev + 1, 'rights: no version for no change')
    // A new file for it: written once it is in, and only for here again, with the maker kept.
    await d('[data-file]').evaluate((e) => (e.value = ''))
    const chooser = page.waitForEvent('filechooser')
    await d('[data-replace]').click()
    await (await chooser).setFiles({ name: 'Hộp mới.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb({ boxes: 5 })) })
    same(await card('[data-right]:disabled').count(), 3, 'rights: the leaving file is not written about')
    await save()
    const swapped = await model(glbModel.id)
    same([swapped.scope, swapped.author, swapped.hash === hash], ['private', 'Xưởng nhỏ', false], 'rights: the new file is only for here')
    // A VRM says who made it, and that it may not be passed on.
    await pick(vrmModel.id)
    same([await card('[data-author]').inputValue(), await card('[data-licence]').inputValue()], ['', 'https://vrm.dev/licenses/1.0/'], "rights: the VRM's own licence, and no maker while nobody is named")
    same(await card('[data-right="redistributable"]').isDisabled(), true, 'rights: a file that forbids it cannot be shared')
    await card('[data-right="local-test"]').check()
    await save()
    same((await model(vrmModel.id)).scope, 'local-test', 'rights: for testing')
    // Another window replaces the file while this one writes about the old one.
    await pick(glbModel.id)
    await card('[data-right="redistributable"]').check()
    await put('Hộp có clip.glb', clipGlb({ boxes: 6 }), glbModel.id)
    await d('[data-save]').click()
    await says('đã được bỏ ra')
    same((await model(glbModel.id)).scope, 'private', 'rights: the newer file did not get what was written for the old one')
    await d('[data-save]').click()
    await page.waitForFunction(() => !document.querySelector('[data-dialog="project"] [data-save]').disabled, null, { timeout: 15000 })
    same((await model(glbModel.id)).scope, 'private', 'rights: nor with the next save')
    report.rights = 1
  }
  if (does('list')) {
    // ---- list: a character finished in the workshop (its files made in code, the server's own routes), and two models
    const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
    const { characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
    const { localIndex } = await import('../apps/api/avatar/studio.mjs')
    const { addAvatarVersion } = await import('../apps/api/avatars.ts')
    const sample = await import('./lib/avatar-sample.mjs')
    const store = path.join(home, 'projects/harbour/avatars')
    const call = async (method, route, body) => {
      const r = await fetch(`${origin}/studio-api/v1/projects/harbour/${route}`, { method, headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
      ok(r.ok, `${method} ${route}: ${r.status}`)
      return r.json()
    }
    const { id: made } = await call('POST', 'avatars', { name: 'Kiếm khách' })
    await updateCharacter(characterFolder(made, store), (p, f) => {
      sample.models(p, f)
      sample.materials(p, f)
      sample.rig(p, f, sampleVRM({ name: 'Kiếm khách', expressions: false }))
      sample.expressions(p, f, sampleVRM({ name: 'Kiếm khách' }))
      p.app = { ...p.app, step: 'expressions' }
    }, { root: store })
    await call('PATCH', `avatars/${made}/info`, { name: 'Kiếm khách', author: 'Xưởng nhỏ', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
    await call('POST', `avatars/${made}/review`, {})
    await call('POST', `avatars/${made}/finish`, {})
    // The finish answers before the index is written; the list of versions waits for it.
    same((await call('GET', 'avatars/versions'))[0].versions.length, 1, 'list: finished in the workshop')
    // Its second version, as an agent's change to a finished character keeps one.
    await localIndex((s) => addAvatarVersion(s, 'harbour', made, sampleVRM({ name: 'Đổi màu tóc' })))
    const listed = async () => (await localEditor({ action: 'characters' })).characters
    same((await listed()).map((c) => [c.id, c.label, c.rev, c.versions, c.rights.scope]), [[made, 'Kiếm khách', 2, 2, 'private']], 'list: the store names the character')

    await open()
    await assets()
    const row = d(`[data-asset="${made}"]`)
    await row.waitFor({ timeout: 15000 })
    same(await row.evaluate((e) => [e.dataset.kind, e.querySelector('[data-label]').textContent, e.lastElementChild.textContent]), ['local', 'Kiếm khách', 'Làm trong Xưởng'], 'list: it stands with the models')
    await page.waitForFunction((id) => document.querySelector(`[data-asset="${id}"] img`), made, { timeout: 30000 })
    checks++
    await row.click()
    await d('[data-version="1"]').waitFor({ timeout: 10000 })
    same([await d('[data-version]').evaluateAll((all) => all.map((e) => [e.dataset.version, e.checked])), await d('[data-name]').isDisabled(), await d('[data-remove], [data-replace]').count()], [[['2', true], ['1', false]], true, 0], 'list: its versions; renamed and deleted in the workshop')
    await d('[data-version="1"]').check()
    same([await d('[data-use]').count(), await d('[data-elsewhere]').count(), await d('[data-compare] thead').count()], [0, 1, 1], 'list: an older version is compared here and put back in use on the character sheet')
    await d('[data-version="2"]').check()
    // Its rights, and the list narrowed by them.
    await d('[data-rights] summary').click()
    same(await d('[data-right="redistributable"]').isDisabled(), true, 'list: the file forbids passing it on')
    await d('[data-right="local-test"]').check()
    await save()
    same((await listed())[0].rights.scope, 'local-test', 'list: its rights are kept')
    same((await localEditor()).state.models.length, 2, 'list: the document names no more models than before')
    const shown = () => d('[data-asset]').evaluateAll((all) => all.map((e) => e.dataset.asset))
    await d('[data-by-rights]').selectOption('local-test')
    same(await shown(), [made], 'list: only the ones for testing')
    await d('[data-by-rights]').selectOption('private')
    same((await shown()).sort(), [vrmModel.id, glbModel.id].sort(), 'list: only the ones for here')
    await d('[data-by-rights]').selectOption('')

    // On the stage, and in the workshop.
    await row.click()
    await d('[data-view]').click()
    await page.waitForFunction((i) => window.__studio.state().item === i && window.__studio.characters.project.probe(i)?.loaded, 'avatar:' + made, { timeout: 30000 })
    same(await v(() => window.__studio.ui.workspace().id), 'character', 'list: shown in Nhân vật')
    await assets()
    await row.click()
    await d('[data-workshop]').click()
    await page.waitForFunction((id) => window.__studio.avatar.state().chosen === id, made, { timeout: 20000 })
    same(await v(() => window.__studio.ui.workspace().id), 'charakuru', 'list: opened in the workshop')
    // From the project's page, where there is no stage, each leads to the Studio.
    await page.goto(origin + '/?project=harbour&manage')
    await row.waitFor({ timeout: 30000 })
    await row.click()
    await d('[data-workshop]').click()
    await page.waitForFunction((id) => window.__studio?.avatar?.state().chosen === id, made, { timeout: 90000 })
    checks++

    // What uses a model: the view the project opens on, a note, a tool's data.
    const { state, revision } = await localEditor()
    await localEditor({ action: 'save', base: revision, state: { ...state, view: JSON.stringify({ ...JSON.parse(state.view || '{}'), item: GLB }) } })
    const note = await fetch(origin + '/__studio/projects/harbour/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: { id: 'n20261223-080000-aaa', item: GLB, itemName: 'Hộp có clip', text: 'Sửa chân', status: 'new', created: '2026-12-23T08:00:00.000Z', updated: '2026-12-23T08:00:00.000Z', history: [] } }) })
    ok(note.ok, 'list: a note about the model: ' + note.status)
    await page.goto(origin + '/?project=harbour&manage')
    await d(`[data-asset="${glbModel.id}"]`).waitFor({ timeout: 30000 })
    await d(`[data-asset="${glbModel.id}"]`).click()
    await page.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-uses]')?.textContent, null, { timeout: 10000 })
    report.uses = await d('[data-uses]').textContent()
    same(report.uses, 'Đang được dùng ở: góc nhìn khi mở dự án, 1 ghi chú chưa xong.', 'list: what uses it')
    await d('[data-remove]').click()
    same(await d('[data-status]').textContent(), 'Xóa Hộp có clip.glb? Model này đang được dùng ở: góc nhìn khi mở dự án, 1 ghi chú chưa xong.', 'list: deleting it names what uses it')
    await d('[data-confirm] button').last().click()
    same(await d(`[data-asset="${glbModel.id}"]`).count(), 1, 'list: still there when the answer is no')
    await d(`[data-asset="${vrmModel.id}"]`).click()
    same(await d('[data-uses]').textContent(), '', 'list: nothing uses the other')
    await d('[data-remove]').click()
    same(await d(`[data-asset="${vrmModel.id}"]`).count(), 0, 'list: and it goes without a question')
    report.list = 1
  }
  if (does('look')) {
    const at = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength), plain = sampleVRM({ name: 'Có viền' }), long = at(plain).getUint32(12, true)
    const json = JSON.parse(new TextDecoder().decode(plain.subarray(20, 20 + long)))
    for (const m of json.materials) Object.assign(m.extensions.VRMC_materials_mtoon, { outlineWidthMode: 'worldCoordinates', outlineWidthFactor: 0.002, outlineColorFactor: [0.1, 0.05, 0.05], outlineLightingMixFactor: 0 })
    const lined = (await upload('Có viền.vrm', glb(json, plain.slice(28 + long, 28 + long + at(plain).getUint32(20 + long, true))))).state.models.at(-1)
    report.look = {}
    for (const [item, kind, want] of [['model:' + lined.id, 'vrm', json.materials.map((m) => m.name)], [GLB, 'glb', ['Clay']]]) {
      await open('item=' + item + '&ws=character')
      await onStage(item, kind)
      await v(() => window.__studio.ui.show('tab:shader'))
      same(await v(() => document.querySelector('#studio [data-ws]')?.dataset.ws ?? document.getElementById('studio').dataset.ws), 'character', 'look: the tab opens beside the model')
      await page.waitForFunction((want) => { const has = [...document.querySelectorAll('#studio [data-hook="shader-material"] option')].map((o) => o.value); return want.every((n) => has.some((k) => k.endsWith('/' + n))) }, want, { timeout: 20000 })
      const materials = await v(() => [...document.querySelectorAll('#studio [data-hook="shader-material"] option')].map((o) => ({ key: o.value, name: o.value.slice(o.value.lastIndexOf('/') + 1) })))
      same(materials.map((m) => m.name).sort(), [...want].sort(), 'look: one entry for each material, none for its outline')
      const rows = await v(async (keys) => {
        const pick = document.querySelector('#studio [data-hook="shader-material"]'), out = {}
        for (const key of keys) {
          pick.value = key
          pick.dispatchEvent(new Event('change', { bubbles: true }))
          out[key] = [...document.querySelectorAll('#studio [data-pane="shader"] [data-uniform]')].map((r) => [r.dataset.uniform, ...((n) => [n.textContent, n.title])(r.querySelector('label, span')), ...['min', 'max', 'step'].map((n) => r.querySelector('input[type=range]')?.[n])])
        }
        return out
      }, materials.map((m) => m.key))
      const COLOUR = kind === 'vrm' ? 'litFactor' : 'color'
      for (const { key } of materials) same(rows[key].find((r) => r[0] === COLOUR)?.slice(1, 3), ['Màu chính', COLOUR], 'look: the main colour of ' + key + ', with its name in the code')
      if (kind === 'vrm') for (const { key } of materials) same(rows[key].find((r) => r[0] === 'outlineWidthFactor'), ['outlineWidthFactor', 'Bề rộng', 'outlineWidthFactor', '0', '5', '0.05'], 'look: the outline in millimetres of ' + key)
      else ok(['roughness', 'metalness'].every((n) => rows[materials[0].key].some((r) => r[0] === n)), 'look: a plain material has its surface')
      // The picture, held still.
      await v(() => window.__studio.tl.stop(true))
      await page.waitForTimeout(3000)
      await v(() => {
        const from = document.querySelector('canvas[data-ready]'), kept = {}
        window.__pixels = (name) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
          const c = document.createElement('canvas')
          ;[c.width, c.height] = [from.width, from.height]
          const g = c.getContext('2d', { willReadFrequently: true })
          g.drawImage(from, 0, 0)
          const now = g.getImageData(0, 0, c.width, c.height).data
          kept[name] ??= now
          r(now.reduce((n, x, i) => n + (x !== kept[name][i]), 0))
        })))
      })
      const { key } = materials.find((m) => m.name === (kind === 'vrm' ? 'Cloth' : 'Clay'))
      const look = await v(async ([key, colour]) => {
        const s = window.__studio, { shader } = s, run = s.commands.run, px = window.__pixels, steps = () => s.history.rows().undo.length, out = {}
        await px('first')
        out.still = await px('first')
        shader.hold(key, colour, '#20c040')
        out.held = await px('first')
        await px('held')
        const n = steps()
        await run('shader.before', true)
        out.before = await px('first')
        await run('shader.before', false)
        out.again = await px('held')
        out.steps = steps() - n
        shader.hold(key, colour, null)
        out.back = await px('first')
        // Each number at both of its ends, and a colour of white and black.
        const built = s.perf.memory().programs
        for (const u of shader.uniforms(key)) {
          const input = document.querySelector(`#studio [data-pane="shader"] [data-uniform="${u.name}"] input[type=range]`), scale = u.name === 'outlineWidthFactor' ? 1000 : 1
          for (const x of u.kind === 'color' ? ['#000000', '#ffffff'] : input ? [input.min / scale, input.max / scale] : []) {
            shader.hold(key, u.name, x)
            await px('ends')
          }
          shader.hold(key, u.name, null)
        }
        out.built = s.perf.memory().programs - built
        out.after = await px('first')
        return out
      }, [key, COLOUR])
      say('look', kind, JSON.stringify(look))
      ok(look.held > 1000 && look.held > 0, 'look: a colour held does not show ' + JSON.stringify(look))
      same({ ...look, held: 0 }, { still: 0, held: 0, before: 0, again: 0, steps: 0, back: 0, built: 0, after: 0 }, 'look: held, before, held again, given back, and each row at its ends')
      // The button, by the pointer and by the keyboard: the look before for as long as it is held down.
      const press = page.locator('#studio [data-pane="shader"] [data-shader="before"]'), px = (name) => v((name) => window.__pixels(name), name)
      await v(([key, colour]) => void window.__studio.shader.hold(key, colour, '#20c040'), [key, COLOUR])
      const by = []
      for (const [down, up] of [[() => press.hover().then(() => page.mouse.down()), () => page.mouse.up()], [() => press.focus().then(() => page.keyboard.down('Space')), () => page.keyboard.up('Space')]]) {
        await down()
        by.push(await px('first'))
        await up()
        by.push(await px('held'))
      }
      same(by, [0, 0, 0, 0], 'look: Before, held down and let go')
      await v(() => window.__studio.shader.release())
      // Brighter than white, changed by its strength and back, by the row itself.
      const bright = await v(async ([key, colour]) => {
        const { shader } = window.__studio, rest = () => new Promise((r) => setTimeout(r, 60)), out = []
        const pick = document.querySelector('#studio [data-hook="shader-material"]')
        pick.value = key
        pick.dispatchEvent(new Event('change', { bubbles: true }))
        shader.holdValues({ [`${key}|${colour}`]: [2.4, 1.1, 0.3] })
        const force = () => document.querySelector(`#studio [data-pane="shader"] [data-uniform="${colour}"] input[type=number]`)
        for (const x of ['', '5', '2.4', '0', '2.4']) {
          await rest()
          if (x) {
            const el = force()
            el.value = x
            el.dispatchEvent(new Event('input', { bubbles: true }))
            el.dispatchEvent(new Event('change', { bubbles: true }))
          }
          out.push([].concat(shader.value(key, colour)))
        }
        shader.release()
        return out
      }, [key, COLOUR])
      // At no strength it is black, which a colour's code can say.
      const near = (a, b) => (b[0] ? a.length === 3 && a.every((x, i) => Math.abs(x - b[i]) < 1e-6) : a[0] === '#000000'), B = [2.4, 1.1, 0.3]
      ok([B, B.map((x) => (x * 5) / 2.4), B, [0, 0, 0], B].every((want, i) => near(bright[i], want)), 'look: a colour brighter than white after a change of its strength and back: ' + JSON.stringify(bright))
      // Ten times drawn anew, the slider of the outline keeps its ends.
      if (kind === 'vrm') {
        const ends = await v((key) => {
          const { shader } = window.__studio, out = new Set()
          for (let i = 0; i < 10; i++) {
            shader.hold(key, 'outlineWidthFactor', 0.0005 * i)
            shader.scan()
            const e = document.querySelector('#studio [data-pane="shader"] [data-uniform="outlineWidthFactor"] input[type=range]')
            out.add([e.min, e.max, e.step].join())
          }
          shader.release()
          return [...out]
        }, key)
        same(ends, ['0,5,0.05'], 'look: the ends of the outline after ten redraws')
      }
      // A note tells what is held as the model's file would hold it: the colour the stage shows now is the one in the file.
      const own = kind === 'vrm' ? json.materials.find((m) => key.endsWith('/' + m.name)).pbrMetallicRoughness.baseColorFactor.slice(0, 3) : null
      const written = await v(async ([key, colour]) => {
        const { shader, commands, notes } = window.__studio, live = shader.value(key, colour), save = async (value) => {
          shader.holdValues({ [`${key}|${colour}`]: value })
          await commands.run('notes.open')
          for (let i = 0; i < 100 && !document.querySelector('[data-dialog="note"] textarea'); i++) await new Promise((r) => setTimeout(r, 50))
          const text = document.querySelector('[data-dialog="note"] textarea')
          text.value = 'look ' + Math.random()
          text.dispatchEvent(new Event('input', { bubbles: true }))
          await commands.run('notes.save')
          for (let i = 0; i < 200 && !notes.notes.some((n) => n.text === text.value.trim()); i++) await new Promise((r) => setTimeout(r, 50))
          shader.release()
          return notes.notes.find((n) => n.text === text.value.trim())?.tried
        }
        return { live, same: await save(live), bright: await save([2.4, 1.1, 0.3]) }
      }, [key, COLOUR])
      const code = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), srgb = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
      const [told] = written.same ?? [], [over] = written.bright ?? [], from = own ? own.map(srgb) : code(written.live)
      ok(told?.setting === 'baseColorFactor' && told.material === key.slice(key.lastIndexOf('/') + 1) && told.reached && code(told.value).every((x, i) => Math.abs(x - from[i]) <= 1), `look: the note's number for the file ${JSON.stringify({ told, own, live: written.live })}`)
      ok(over && !over.reached && Math.max(...over.linear) === 1, 'look: a colour brighter than the file can hold is told as not reached ' + JSON.stringify(over))
      // A ring round the middle of the picture, by the user's own hand: the same names in the material modes. And what is held
      // on this item is in no note on the next, nor in one written while the picture shows the look before.
      const write = async (ring) => {
        const text = 'ring ' + Math.random()
        await v(() => window.__studio.commands.run('notes.open'))
        await page.locator('[data-dialog="note"] textarea').fill(text)
        if (ring) {
          const b = await page.locator('[data-dialog="note"] [data-hook="note-picture"] canvas').last().boundingBox(), [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
          await page.mouse.move(x - 12, y - 12)
          await page.mouse.down()
          await page.mouse.move(x + 12, y + 12, { steps: 4 })
          await page.mouse.up()
        }
        await v(() => window.__studio.commands.run('notes.save'))
        await page.waitForFunction((text) => window.__studio.notes.notes.some((n) => n.text === text), text)
        return v((text) => window.__studio.notes.notes.find((n) => n.text === text), text)
      }
      const names = {}
      for (const mode of ['base', 'clay', 'wire']) {
        await v((mode) => window.__studio.commands.run('rig.mode', mode), mode)
        names[mode] = (await write(true)).rings
      }
      await v(() => window.__studio.commands.run('rig.mode', 'base'))
      ok(names.base?.[0]?.[0]?.material, 'look: the ring names what lies under it ' + JSON.stringify(names))
      same([names.clay, names.wire], [names.base, names.base], 'look: the same names in clay and in wireframe')
      await v(([key, colour]) => void window.__studio.shader.hold(key, colour, '#20c040'), [key, COLOUR])
      same((await write()).tried?.length, 1, 'look: the value held, in a note on its item')
      await v(() => window.__studio.commands.run('shader.before', true))
      same((await write()).tried, undefined, 'look: none while the picture shows the look before')
      await v(() => window.__studio.commands.run('shader.before', false))
      const other = kind === 'vrm' ? GLB : 'model:' + lined.id
      await v(() => window.__studio.ui.show('tab:materials'))
      await onStage(other, kind === 'vrm' ? 'glb' : 'vrm')
      const next = await write()
      same([next.item, next.tried], [other, undefined], 'look: a value held on one item, in a note on the next')
      await v(() => window.__studio.shader.release())
      report.look[kind] = { materials: materials.length, rows: rows[key].length, changed: look.held }
    }
  }
  if (does('unread')) {
    // ---- unread
    const made = unreadGlbs(), WORDS = { 'without a hand': /thiếu xương.*leftHand/, packed: /nén bằng Draco/, 'more weights': /hơn bốn xương/ }
    const four = ['sound', 'without a hand', 'packed', 'more weights'].map((k) => ({ k, ...made[k] }))
    const lines = () => d('[data-upload-unread] p').allTextContents()
    await open()
    await assets()
    ok(await d('[data-upload-unread]').evaluate((e) => getComputedStyle(e).display !== 'none' && !e.textContent), 'unread: the place of the lines is there before the first one')
    await d('[data-file]').setInputFiles(four.map(({ name, bytes }) => ({ name, mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) })))
    await page.waitForFunction(() => document.querySelectorAll('[data-upload-unread] p').length === 3, null, { timeout: 5000 })
    const before = await lines()
    for (const { k, name } of four.slice(1)) ok(before.some((l) => l.startsWith(name + ': ') && WORDS[k].test(l)), `unread: ${k}, before the save: ${before.join(' | ')}`)
    ok(!before.some((l) => l.startsWith('sound.glb')), 'unread: the sound one says nothing')
    same(await d('[data-upload-unread]').evaluate((e) => [e.role, e.ariaAtomic]), ['status', 'false'], 'unread: said to a screen reader, each line alone')
    await page.screenshot({ path: path.join(outDir, 'studio-project-models-unread.png') })
    await save()
    same(await lines(), [], 'unread: no line without a file that waits')
    const saved = (await localEditor()).state.models
    for (const { k, name } of four) {
      const model = saved.find((m) => m.label === name)
      ok(model, `unread: ${name} is saved`)
      await d(`[data-asset="${model.id}"]`).click()
      await page.waitForFunction((id) => document.querySelector(`[data-detail][data-of="${id}"] [data-compare]`), model.id, { timeout: 10000 })
      const said = await d('[data-detail] [data-unread]').allTextContents()
      if (WORDS[k]) ok(said.length === 1 && WORDS[k].test(said[0]), `unread: ${k}, after the save: ${said}`)
      else same(said, [], 'unread: nothing beside the sound one')
    }
    // A file of 90 MB: what is read of it, and how soon the words stand there.
    const took = await v(async (head) => {
      const bytes = Uint8Array.from(atob(head), (c) => c.charCodeAt(0)), read = [], slice = Blob.prototype.slice
      const file = new File([bytes, new Uint8Array(90e6 - bytes.length)], 'large.glb')
      for (const whole of ['arrayBuffer', 'text', 'stream']) {
        const own = Blob.prototype[whole]
        Blob.prototype[whole] = function () { return this === file && read.push('whole'), own.call(this) }
      }
      Blob.prototype.slice = function (a, b) { return this === file && read.push([a, b]), slice.call(this, a, b) }
      const box = document.querySelector('[data-upload-unread]'), t0 = performance.now(), data = new DataTransfer()
      const there = new Promise((done) => new MutationObserver(() => box.textContent && done(performance.now() - t0)).observe(box, { childList: true }))
      data.items.add(file)
      document.querySelector('[data-dialog="project"]').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
      return { ms: await Promise.race([there, new Promise((r) => setTimeout(r, 5000, 'never'))]), read }
    }, Buffer.from(made.packed.bytes).toString('base64'))
    const json = Buffer.from(made.packed.bytes).readUInt32LE(12)
    same(took.read, [[0, 20], [20, 20 + json]], 'unread: twenty bytes and the description of a large file')
    ok(took.ms < 300, `unread: the words within 300 ms (${took.ms})`)
    report.unread = took.ms
    await d('[data-upload] button').click()
    same(await lines(), [], 'unread: a file left out takes its line along')
    // A folder of packed files at once: their lines scroll, also by keyboard, and the models stay in view.
    const box = d('[data-upload-unread]')
    await d('[data-file]').setInputFiles([...Array(20)].map((_, i) => ({ name: `packed ${i}.glb`, mimeType: 'model/gltf-binary', buffer: Buffer.from(made.packed.bytes) })))
    await page.waitForFunction(() => document.querySelectorAll('[data-upload-unread] p').length === 20, null, { timeout: 5000 })
    const many = await box.evaluate((e) => ({ high: e.offsetHeight, scrolls: e.scrollHeight > e.clientHeight, tab: e.tabIndex, models: document.querySelector('[data-dialog="project"] [data-list]').parentElement.clientHeight }))
    ok(many.high <= 100 && many.scrolls && many.tab === 0 && many.models > 150, `unread: twenty lines leave the models their room ${JSON.stringify(many)}`)
    await page.screenshot({ path: path.join(outDir, 'studio-project-models-unread-many.png') })
    while (await d('[data-upload] button').count()) await d('[data-upload] button').first().click()
    same(await box.evaluate((e) => [e.childElementCount, e.hasAttribute('tabindex')]), [0, false], 'unread: nothing left to scroll')
    // On the stage the two that cannot be shown say it in the words that stood in Assets, and nothing of a library's.
    const [hand, packed] = ['without a hand', 'packed'].map((k) => ({ ...saved.find((m) => m.label === made[k].name), said: before.find((l) => l.startsWith(made[k].name + ': ')).slice(made[k].name.length + 2) }))
    await open()
    await page.waitForFunction((i) => window.__studio.characters.saved.list().includes(i), 'model:' + packed.id, { timeout: 20000 })
    await v((i) => window.__studio.choose(i), 'model:' + hand.id)
    const empty = page.locator('#studio [data-ui="stage-missing"]'), alert = page.locator('[data-ui="toasts"] [role="alert"]', { hasText: packed.label })
    await empty.waitFor({ timeout: 20000 })
    ok((await empty.textContent()).startsWith(`Không tải được VRM của ${hand.label}: ${hand.said}`), 'unread: a VRM without a hand, on the stage: ' + (await empty.textContent()))
    await v((i) => void window.__studio.choose(i)?.catch?.(() => {}), 'model:' + packed.id)
    await alert.waitFor({ timeout: 20000 })
    ok((await alert.textContent()).startsWith(`Không mở được ${packed.label}: ${packed.said}`), 'unread: a packed one, chosen for the stage: ' + (await alert.textContent()))
  }
  if (does('deleted')) {
    // ---- deleted on stage: the stage goes to another item by itself, which is nothing to save, and the project keeps no
    //      view of a model it no longer has.
    const gone = (await upload('Xóa trên sân.glb', clipGlb())).state.models.at(-1), ITEM = 'model:' + gone.id
    await open()
    await page.waitForFunction((i) => window.__studio.characters.saved.list().includes(i), ITEM, { timeout: 20000 })
    await v((i) => window.__studio.choose(i), ITEM)
    await page.waitForFunction((i) => window.__studio.state().item === i, ITEM, { timeout: 20000 })
    await assets()
    await d(`[data-asset="${gone.id}"]`).click()
    await d('[data-remove]').click()
    await d('[data-save]').click()
    await page.waitForFunction((i) => window.__studio.state().item !== i, ITEM, { timeout: 20000 })
    const status = () => d('[data-status]').textContent()
    await page.waitForFunction(() => /^Đã lưu|Chưa lưu:/.test(document.querySelector('[data-dialog="project"] [data-status]').textContent), null, { timeout: 20000 })
    await page.waitForTimeout(1200)
    report.deleted = { status: await status(), view: (await localEditor()).state.view }
    same(report.deleted, { status: 'Đã lưu', view: '' }, 'deleted: the panel calls the view unsaved, or the project keeps a view of the model')
    await page.keyboard.press('Escape')
    await assets()
    same(await status(), 'Đã lưu', 'deleted: opened again, the panel calls the view unsaved')
    await open()
    await page.waitForTimeout(1200)
    same(await v(() => [...document.querySelectorAll('[data-hook="toast"]')].map((t) => t.textContent)), [], 'deleted: the project opens with a message about the model')
  }
  await page.close()
  same(errors, [], 'no page error')
} finally {
  await browser.close()
  await server.close()
}
fs.writeFileSync(path.join(outDir, `studio-project-models${part ? '-' + part : ''}.json`), JSON.stringify({ checks, ...report }, null, 1))
say(`${checks} checks OK`)
