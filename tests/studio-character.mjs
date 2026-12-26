// Studio v3 W2: the Nhân vật workspace (docs/roadmap.md, round W2; rows 15 and 16 of docs/research/studio-audit.md), on a
// build, headless and muted.
//   node tests/studio-character.mjs <buildDir>       (or DIST=<buildDir>)
// Numbers go to <buildDir>/studio-character.json, pictures of the workspace to <buildDir>/studio-character-1366x768.png
// and -1920x1080.png.
//
// 1. Contract: in Nhân vật the browser shows the item tree and no clip list; the inspector's tabs are Sổ nhân vật, Rig,
//    Vật liệu, Ghi chú and the dock's Hiệu năng, LOD (apps/studio/workspaces.ts).
// 2. The book gathers the workspace: __studio.characters.list() has an entry for every item of its tree (characters,
//    bosses, weapons); Tạ Hồi Yến's entry lists Xuyên Vũ as
//    equipment and the weapon names her.
// 3. Every item in turn (HIYUKI, Tạ Hồi Yến when AAA_HOI_YEN_VRM gives her file, Tacet Construct, w:xuyen-vu): the
//    right model is on stage (a weapon on the turntable, nothing on the turntable otherwise; the model's root or mesh
//    names) and __studio.characters.model(), read from the loaded objects, agrees with the item's files as
//    tools/studio/manifest.mjs reads them: the triangles are the files' less the meshes the game hides (none since
//    Qingxiao's sword went), plus at most 64 the game adds (shadow quads); the bones are the skin's joints exactly; the largest texture
//    is the files' largest image. The Sổ nhân vật, Vật liệu and LOD tabs show those numbers: triangles, bones, texture
//    and material counts, one material card per material, one texture row per texture, one LOD row (no model here has a
//    T.LOD) with the model's triangles. A file not on this machine (the models of 5 MB or more) is reported and skipped.
// 4. Labels (audit 15): at 1366x768 and 1920x1080, no label of the sheet breaks over two lines, and no several-word cell
//    of the asset table breaks a line a word. The four key numbers are on the picture without scrolling.
// 5. A model from this machine (public/assets/dummy.glb through the file field): a row under "Model từ máy" and an item
//    in the tree, and its triangles and bones as the file has them; "Bỏ" takes both away.
// 6. UX7: the grid of pictures (each item shown has its own picture, kept over a reload; the list is remembered; ↑ ↓ ← →
//    follow the cards), Khung xương and Wireframe on the stage (there for a skeleton only, following the item and the
//    Rig tab), the item's cost in Hiệu năng in place of the moves' table, and no inert button in the workspace.
// 7. Turned or zoomed by hand or by keys, the camera select reads Tùy chỉnh, so choosing the shot it was turned from brings it back; a
//    view put back from a link or a note still names its shot. F6 comes to the picture, which says its keys; each turns or
//    zooms a step, the arrows alone turn nothing, and where a page lies over the picture both are away.
// 8. A character whose file is not on this computer (Tạ Hồi Yến, unless AAA_HOI_YEN_VRM gives it): the picture says so in
//    Nhân vật, Hoạt ảnh and Kỹ năng VFX, with the way to Tài nguyên, and the Rig tab says it in place of zeros. The picture
//    is the one place that says it: no message beside it when she is chosen, chosen again, opened from a link or left to
//    after a fight; the clip list and Soi clip say where her clips are. Over the grid of Thư viện VFX, one message. An item
//    or a clip that does not exist is still named.
// 9. A .glb or .vrm dropped on the picture comes on stage as one opened from the sheet; another file is told what is taken,
//    and the browser opens none of them itself. Over Thư viện VFX, Thư viện SFX, Phòng tập and a dialog any file is refused, the
//    first three with words on where a model goes, and the Studio stays; Xưởng nhân vật still takes its own.
// 10. In a choice box (the character's, in Hoạt ảnh) a letter or a digit goes to the option that begins with it and runs no
//    key of the Studio's (H opens the guide, N a note); Space and the arrows are the box's; Ctrl, Alt, F6 and Esc still work.
// 11. What a screen reader meets on the way through Hoạt ảnh and Nhân vật (the browser's accessibility tree): one picture, the
//    named one; no part of the page and no control without a name; no bare number of a mark on the transport bar.
// 12. By keyboard in Hoạt ảnh the focus stays where the work is: on the row of the clip Enter played (a click of the mouse
//    leaves it to the stage), on the next trace when one is taken off, or on Thêm, and on Gắn after Bỏ gắn. A source with no
//    clip in it says so.
// 13. Long names at 1024x700 (a file of 100 letters, a character of 80, a clip of 60): nothing scrolls sideways, and each is whole
//    on the sheet, on its card, in the grid, over its clips and in the message; in the list it is cut with "…" inside its row,
//    whole while the row has the keyboard, and in the tooltip of the list's head; in the picker it ends in "…", whole in its hint.
// No page error anywhere.
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'
import { readGlb } from '../tools/studio/manifest.mjs'
import { sourceFile } from '../apps/api/registry.ts'
import { clipGlb } from './lib/clip-glb.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'

const outDir = buildDir('node tests/studio-character.mjs <buildDir>', true)
if (!fs.existsSync(path.join(outDir, 'index.html'))) { console.error('no build in ' + outDir); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
// demo-url.mjs isolates AAA_HOME. Exercise an actual private model under a different label
// when supplied, without ever copying it into the build or writing to the user's database.
const hoiYen = process.env.AAA_HOI_YEN_VRM
if (hoiYen) {
  const { localEditor } = await import('../apps/api/editor.ts')
  const { state, revision } = await localEditor()
  await localEditor({
    action: 'save', base: revision, state,
    upload: { label: 'Private avatar.vrm', base64: fs.readFileSync(hoiYen).toString('base64') },
  })
}
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14291, strictPort: false } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const report = { items: {}, labels: {} }
const say = (...a) => console.log(' ', ...a)
const ev2 = (page, fn) => page.evaluate(fn)
const digits = (s) => Number(String(s ?? '').replace(/\D/g, ''))

/** Triangles of the meshes under the node called `name` in a GLB (the parts the game hides). */
function trianglesUnder(file, name) {
  const buf = fs.readFileSync(file)
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'))
  const acc = json.accessors ?? [], nodes = json.nodes ?? []
  const tris = (m) => m.primitives.reduce((n, p) => n + ((p.mode ?? 4) !== 4 ? 0 : p.indices !== undefined ? acc[p.indices].count / 3 : acc[p.attributes.POSITION].count / 3), 0)
  const sum = (i) => (nodes[i].mesh !== undefined ? tris(json.meshes[nodes[i].mesh]) : 0) + (nodes[i].children ?? []).reduce((n, c) => n + sum(c), 0)
  const at = nodes.findIndex((n) => n.name === name)
  return at < 0 ? 0 : sum(at)
}

// What each item is made of, and how its model is known on stage.
const ITEMS = {
  hiyuki: { files: ['public/assets/hiyuki/HIYUKI.glb', 'public/assets/hiyuki/katana.glb', 'public/assets/hiyuki/saya.glb'], root: 'studio_avatar' },
  ...(hoiYen && { 'ta-hoi-yen': { files: [hoiYen], root: 'studio_ta-hoi-yen' } }),
  tacet: { files: ['public/assets/dummy.glb'], names: /^tripo_node_/ },
  'w:xuyen-vu': { weapon: true, names: /^XuyenVu_Steel$/ },
}

async function open(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.on('pageerror', (e) => errors.push(`${w}x${h} ${e.message}`))
  await page.goto(demoURL(base + 'studio?item=hiyuki'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.evaluate(() => window.__studio.ui.show('ws:character'))
  await page.waitForTimeout(400)
  return page
}
/** Put an item on stage and wait until its model has settled (a VRM file loads on its first show). */
async function pick(page, id) {
  const ok = await page.evaluate((i) => window.__studio.choose(i).then(() => true, () => false), id)
  let last = '', same = 0
  for (let i = 0; i < 60 && same < 2; i++) {
    await page.waitForTimeout(500)
    const m = await page.evaluate(() => { const m = window.__studio.characters.model(); return [m.meshes, m.triangles, m.bones, m.textures.length].join() })
    same = m === last && !m.startsWith('0,') ? same + 1 : 0
    last = m
  }
  return ok
}
const tab = async (page, id) => { await page.evaluate((i) => window.__studio.ui.show(i), id); await page.waitForTimeout(350) }
/** The labels of the Sổ nhân vật that take more than one line, and the asset table's cells that break a line a word. */
const broken = (page) => page.evaluate(() => {
  const pane = document.querySelector('#studio [data-pane="book"]')
  const lines = (el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
  }
  const labels = [...pane.querySelectorAll('[data-hook="item-facts"] dt, [data-hook="item-figures"] dt')].filter((e) => e.checkVisibility())
  const cells = [...pane.querySelectorAll('[data-hook="skeleton-table"] td:first-child')].filter((e) => e.checkVisibility() && e.textContent.trim().split(/\s+/).length > 1)
  return {
    labels: labels.length,
    cells: cells.length,
    bad: [...labels.filter((e) => lines(e) > 1).map((e) => e.textContent), ...cells.filter((e) => lines(e) >= e.textContent.trim().split(/\s+/).length).map((e) => e.textContent)],
  }
})

try {
  // ---- 1. contract ----
  let page = await open(1366, 768)
  // The tab is open from the start: the four numbers have their room before they are measured.
  const costNow = () => ({
    title: document.querySelector('#studio [data-hook="item-cost"] h4').textContent,
    values: [...document.querySelectorAll('#studio [data-hook="item-cost"] dd')].map((d) => d.textContent),
    top: Math.round(document.querySelector('#studio [data-hook="perf-now"]').getBoundingClientRect().top),
  })
  report.costFirst = await page.evaluate(costNow)
  assert.deepEqual([report.costFirst.title, report.costFirst.values.length], ['Chi phí của HIYUKI', 4], 'the cost does not say whose it is, or keeps no room for its numbers: ' + JSON.stringify(report.costFirst))
  const ev = (fn, arg) => page.evaluate(fn, arg)
  await tab(page, 'panel:browser')
  await tab(page, 'dock:lod')
  await tab(page, 'tab:book')
  const look = await ev(() => {
    const shown = (n) => n.checkVisibility()
    const tabs = (where) => [...document.querySelectorAll(`#studio [data-ui="${where}"] [role="tablist"] [role="tab"]`)].filter(shown).map((t) => t.textContent.trim())
    return {
      ws: document.querySelector('#studio').dataset.ws,
      parts: [...document.querySelectorAll('#studio [data-ui="browser"] [data-hook="browser-column"] > [data-part]')].filter(shown).map((n) => n.dataset.part),
      inspector: tabs('inspector'),
      dock: tabs('dock'),
      rows: [...document.querySelectorAll('#studio [data-ui="browser"] [data-hook="tree-item"][data-item]')].filter(shown).map((b) => b.dataset.item),
    }
  })
  report.contract = look
  say('contract', JSON.stringify(look))
  assert.equal(look.ws, 'character')
  assert.deepEqual(look.parts, ['tree'], 'Nhân vật shows another browser part than its tree (a clip list?)')
  assert.deepEqual(look.inspector, ['Sổ nhân vật', 'Rig', 'Vật liệu', 'Ghi chú'], 'the inspector tabs')
  assert.deepEqual(look.dock, ['Hiệu năng', 'LOD'], 'the dock tabs')

  // ---- 2. the book ----
  const book = await ev(() => ({
    list: window.__studio.characters.list().map((e) => [e.item, e.kind, e.equipment ?? null, e.owner ?? null]),
  }))
  report.book = book
  say('book', JSON.stringify(book.list))
  assert.deepEqual(book.list.map(([i]) => i).sort(), [...look.rows].sort(), 'the book does not hold exactly the tree rows of Nhân vật')
  for (const id of look.rows) assert(book.list.some(([i]) => i === id), id + ' has no entry in the book')
  assert(book.list.some(([i, kind]) => i === 'ta-hoi-yen' && kind === 'character'))
  assert.deepEqual(book.list.find(([i]) => i === 'ta-hoi-yen')[2], ['w:xuyen-vu'])
  assert.equal(book.list.find(([i]) => i === 'w:xuyen-vu')[3], 'ta-hoi-yen')
  for (const id of Object.keys(ITEMS)) assert(look.rows.includes(id), id + ' is not in the tree of Nhân vật')

  // ---- 3. every item ----
  const weaponTris = []
  for (const [id, want] of Object.entries(ITEMS)) {
    const missing = (want.files ?? []).filter((f) => !fs.existsSync(f))
    const ok = await pick(page, id)
    const r = (report.items[id] = { ok })
    assert(ok, id + ' could not be chosen')
    const m = await ev(() => window.__studio.characters.model())
    const stage = await ev(() => window.__studio.stage())
    Object.assign(r, { roots: m.roots, meshes: m.meshes, triangles: m.triangles, bones: m.bones, materials: m.materials.length, textures: m.textures.length, largest: Math.max(0, ...m.textures.map((t) => Math.max(t.width, t.height))), lods: m.lods.length, turntable: stage.turntable })
    if (missing.length) {
      r.skipped = 'not on this machine: ' + missing.join(', ')
      say(id.padEnd(9), r.skipped)
      continue
    }
    assert.equal(stage.turntable, !!want.weapon, `${id}: turntable ${stage.turntable}`)
    assert(m.meshes > 0, id + ': no model on stage')
    if (id === 'ta-hoi-yen') {
      assert.equal(m.morphs, 26)
      const restored = await ev(() => window.__studio.restore(window.__studio.snapshot()))
      assert.deepEqual(restored.skipped, [])
      assert.equal(await ev(() => window.__studio.snapshot().item), id)
    }
    if (want.root) assert.deepEqual(m.roots, [want.root], `${id}: the model read is ${m.roots}`)
    if (want.names) assert(m.names.some((n) => want.names.test(n)), `${id}: no mesh like ${want.names} on stage: ${m.names.slice(0, 12)}`)
    if (want.weapon) {
      assert.deepEqual(m.roots, ['studio_weapon'], id + ': not the weapon stand')
      assert(m.triangles > 0 && m.bones === 0, `${id}: ${m.triangles} triangles, ${m.bones} bones`)
      if (id === 'w:xuyen-vu') assert(m.names.includes('XuyenVu_Saya'))
      weaponTris.push(m.triangles)
    } else {
      const files = want.files.map((f) => readGlb(sourceFile('studio-demo', f)))
      const hidden = (want.hide ?? []).reduce((n, [f, node]) => n + trianglesUnder(f, node), 0)
      const expect = files.reduce((n, f) => n + f.triangles, 0) - hidden
      const joints = Math.max(0, ...files.map((f) => f.joints))
      const largest = Math.max(0, ...files.flatMap((f) => f.images.map((i) => (i.size ? Math.max(...i.size) : 0))))
      Object.assign(r, { expect, hidden, joints, filesLargest: largest })
      assert(m.triangles >= expect && m.triangles <= expect + 64, `${id}: ${m.triangles} triangles on stage, the files have ${expect} drawn`)
      assert.equal(m.bones, joints, `${id}: ${m.bones} bones on stage, the skin has ${joints}`)
      assert.equal(r.largest, largest, `${id}: largest texture ${r.largest} px on stage, ${largest} px in the files`)
      assert(m.materials.length > 0 && (largest === 0 || m.textures.length > 0), `${id}: materials ${m.materials.length}, textures ${m.textures.length}`)
    }
    // What the three tabs show.
    await tab(page, 'tab:book')
    const book1 = await ev(() => window.__studio.characters.shown())
    await tab(page, 'tab:materials')
    await tab(page, 'dock:lod')
    const tabs = await ev(() => {
      const pane = document.querySelector('#studio [data-pane="materials"]')
      const lod = document.querySelector('#studio [data-pane="lod"]')
      const rows = (t) => [...t.querySelectorAll('tbody tr:not([data-hook="table-empty"])')]
      return {
        cards: pane.querySelectorAll('[data-material]').length,
        typed: [...pane.querySelectorAll('[data-material]')].every((c) => c.dataset.type && c.querySelector('[data-hook="badge"]')?.textContent === c.dataset.type),
        materials: pane.querySelector('dd[data-stat="materials"]')?.textContent,
        textures: pane.querySelector('dd[data-stat="textures"]')?.textContent,
        textureRows: rows(pane.querySelector('[data-table="char-textures"]')).length,
        lod: rows(lod.querySelector('[data-table="char-lod"]')).map((tr) => [...tr.children].map((c) => c.textContent)),
      }
    })
    Object.assign(r, { book: book1, tabs })
    assert.equal(digits(book1.triangles), m.triangles, `${id}: Sổ nhân vật shows ${book1.triangles} triangles`)
    assert.equal(digits(book1.bones), m.bones, `${id}: Sổ nhân vật shows ${book1.bones} bones`)
    assert.equal(digits(book1.materials), m.materials.length, `${id}: Sổ nhân vật shows ${book1.materials} materials`)
    assert.equal(digits(book1.textures), m.textures.length, `${id}: Sổ nhân vật shows ${book1.textures} textures`)
    if (m.textures.length) assert.equal(digits(book1.largest), r.largest, `${id}: largest texture shown ${book1.largest}`)
    assert.equal(tabs.cards, m.materials.length, `${id}: ${tabs.cards} material cards for ${m.materials.length} materials`)
    assert(tabs.typed, id + ': a material card without its type')
    assert.equal(digits(tabs.materials), m.materials.length, id + ': the Vật liệu count')
    assert.equal(digits(tabs.textures), m.textures.length, id + ': the Vật liệu texture count')
    assert.equal(tabs.textureRows, m.textures.length, `${id}: ${tabs.textureRows} texture rows for ${m.textures.length}`)
    assert.equal(tabs.lod.length, 1, id + ': LOD rows ' + JSON.stringify(tabs.lod))
    assert.equal(digits(tabs.lod[0][2]), m.triangles, id + ': the LOD row\'s triangles ' + tabs.lod[0][2])
    say(id.padEnd(9), `${m.triangles} tam giác (${r.expect ?? '-'} trong file), ${m.bones} xương, ${m.textures.length} texture (lớn nhất ${r.largest} px), ${m.materials.length} vật liệu, bàn xoay ${stage.turntable}`)
  }
  if (hoiYen) {
    const fit = await browser.newPage()
    try {
      fit.on('pageerror', (error) => errors.push(String(error)))
      await fit.goto(demoURL(base + 'studio?ws=character&item=ta-hoi-yen&equip=xuyen-vu'))
      await fit.waitForFunction(() => window.__studio?.characters?.model().names.includes('XuyenVu_Steel'), null, { timeout: 60000 })
      const equipped = await fit.evaluate(() => window.__studio.characters.model())
      assert.equal(equipped.bones, report.items['ta-hoi-yen'].bones)
      assert(!equipped.names.includes('XuyenVu_Saya'))
      assert(equipped.triangles > report.items['ta-hoi-yen'].triangles)
      await fit.evaluate(() => window.__studio.ready)
      await tab(fit, 'ws:animation')
      const takes = await fit.evaluate(() => {
        const s = window.__studio
        return s.tl.list().map(({name, dur, fps, hits}) => {
          s.tl.pick(name)
          s.tl.seek(dur / 2)
          return { name, fps, dur, hits, now: s.now(), triangles: s.characters.model().triangles }
        })
      })
      assert.deepEqual(takes.map(c => c.name), ['idle','run','dash','atk1','atk2','atk3','combo'])
      for (const c of takes) {
        assert.equal(c.fps, 60)
        assert.equal(c.now.name, c.name)
        assert(Math.abs(c.now.t - c.dur / 2) < 1e-5)
        assert.equal(c.triangles, equipped.triangles, 'only one sword when playing ' + c.name)
      }
      assert.deepEqual(takes.at(-1).hits.map(t => Math.round(t * 60)), [17,43,82])
      await tab(fit, 'ws:character')
      assert.equal(await fit.evaluate(() => window.__studio.now().name), '')
      assert.equal(await fit.evaluate(() => window.__studio.characters.model().triangles), equipped.triangles)
    } finally {
      await fit.close()
    }
  }
  assert.equal(weaponTris.length, 1)

  // ---- 5. a model from this machine ----
  const dummy = sourceFile('studio-demo', 'public/assets/dummy.glb'), file = readGlb(dummy)
  await tab(page, 'tab:book')
  // A file that does not open says why in the interface's words, never in the loader's.
  const lone = { asset: { version: '2.0' }, buffers: [{ uri: 'khac.bin', byteLength: 12 }], bufferViews: [{ buffer: 0, byteLength: 12 }], accessors: [{ bufferView: 0, componentType: 5126, count: 1, type: 'VEC3' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }], scene: 0 }
  const packed = { asset: { version: '2.0' }, extensionsUsed: ['KHR_draco_mesh_compression'], extensionsRequired: ['KHR_draco_mesh_compression'], scenes: [{ nodes: [] }], scene: 0 }
  report.unread = {}
  for (const [name, body, why] of [
    ['hong.glb', 'not a model', 'tệp bị hỏng hoặc không phải model glTF 2.0'],
    ['thieu.gltf', JSON.stringify(lone), 'tệp cần thêm tệp khác đi kèm; hãy xuất thành một tệp .glb duy nhất'],
    ['nen.gltf', JSON.stringify(packed), 'tệp nén bằng Draco hoặc KTX2, Studio không đọc được; hãy xuất lại mà không nén kiểu này'],
  ]) {
    await page.setInputFiles('#studio input[type=file][data-local]', { name, mimeType: 'model/gltf-binary', buffer: Buffer.from(body) })
    await page.waitForFunction((n) => [...document.querySelectorAll('[data-ui="toasts"] [role="alert"]')].some((x) => x.textContent.includes(n)), name, { timeout: 10000 })
    report.unread[name] = await ev((n) => [...document.querySelectorAll('[data-ui="toasts"] [role="alert"]')].find((x) => x.textContent.includes(n)).textContent, name)
    assert.equal(report.unread[name], `Không mở được ${name}: ${why}`, 'a model file that does not open')
  }
  await page.setInputFiles('#studio input[type=file][data-local]', dummy)
  await page.waitForFunction(() => window.__studio.characters.local().length === 1, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  const local = await ev(() => {
    const m = window.__studio.characters.model(), id = window.__studio.characters.local()[0].entry.id
    return { id, item: window.__studio.state().item, triangles: m.triangles, bones: m.bones, roots: m.roots, button: !!document.querySelector(`#studio [data-hook="model-card"][data-id="${id}"]`) && !!document.querySelector(`#studio [data-hook="tree-item"][data-item="${id}"]`), shown: window.__studio.characters.shown().triangles }
  })
  report.local = { ...local, file: { triangles: file.triangles, joints: file.joints } }
  say('local', JSON.stringify(report.local))
  assert.equal(local.item, local.id, 'the local model is not on stage')
  assert(local.button, 'the local model is not under Model từ máy and in the tree')
  assert.equal(local.triangles, file.triangles, 'local triangles')
  assert.equal(local.bones, file.joints, 'local bones')
  assert.equal(digits(local.shown), file.triangles, 'local triangles shown')
  await page.click(`#studio [data-hook="model-card"][data-id="${local.id}"] [data-cmd="char.drop"]`)
  await page.waitForTimeout(800)
  assert(!(await ev((id) => !!document.querySelector(`#studio [data-hook="model-card"], #studio [data-hook="tree-item"][data-item="${id}"]`), local.id)), 'the local model stays after Bỏ')
  // Bỏ says so and can be taken back, from the message and with Ctrl+Z; the sheet, drawn anew at every choice, keeps the
  // keyboard on the button that was pressed.
  const at = () => ev(() => ({ item: window.__studio.state().item, models: window.__studio.characters.local().length, focus: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent.trim() }))
  const press = async (sel) => { await page.focus(sel); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); return at() }
  const models = (n) => page.waitForFunction((k) => window.__studio.characters.local().length === k, n, { timeout: 30000 })
  const card = (n, cmd) => `#studio [data-hook="model-card"]:nth-of-type(${n}) [data-cmd="${cmd}"]`
  const sheet = (report.sheet = {})
  sheet.said = await ev(() => [...document.querySelectorAll('[data-ui="toasts"] > *')].map((x) => x.textContent).find((x) => /^Đã bỏ/.test(x)))
  assert.match(sheet.said ?? '', /^Đã bỏ dummy\.glb.*Hoàn tác/, 'Bỏ says nothing, or cannot be taken back')
  await page.keyboard.press('Control+z')
  await models(1)
  await page.setInputFiles('#studio input[type=file][data-local]', { name: 'hai.glb', mimeType: 'model/gltf-binary', buffer: fs.readFileSync(dummy) })
  await models(2)
  await page.waitForTimeout(800)
  sheet.see = await press(card(1, 'item.choose'))
  sheet.last = await press(card(2, 'char.drop'))
  sheet.none = await press(card(1, 'char.drop'))
  await pick(page, 'w:xuyen-vu')
  sheet.owner = await press('#studio [data-pane="book"] [data-cmd="item.choose"][data-item="ta-hoi-yen"]')
  say('sheet', JSON.stringify(sheet))
  assert.equal(sheet.see.focus, 'Xem dummy.glb', 'Xem loses the keyboard')
  assert.deepEqual([sheet.last.models, sheet.last.focus], [1, 'Bỏ dummy.glb'], 'Bỏ loses the keyboard')
  assert.deepEqual([sheet.none.models, sheet.none.focus], [0, 'Mở model từ máy…'], 'Bỏ on the last model loses the keyboard')
  assert.deepEqual([sheet.owner.item, sheet.owner.focus], ['ta-hoi-yen', 'Xuyên Vũ'], 'the button to the owner loses the keyboard')

  // ---- 6. the grid, the stage's switches, the cost, no inert button ----
  await pick(page, 'hiyuki')
  await page.waitForTimeout(2500) // a second unchanged in the whole-body shot, then the picture
  const cards = () => ev(() => {
    const tree = document.querySelector('#studio [data-hook="tree"]')
    return { view: tree.dataset.view, pictures: Object.fromEntries([...tree.querySelectorAll('[data-hook="tree-item"]')].filter((b) => b.checkVisibility()).map((b) => [b.dataset.item, b.querySelector('[data-hook="item-picture"] img')?.src.length ?? 0])) }
  })
  const grid = await cards()
  assert.equal(grid.view, 'grid', 'Nhân vật opens as a grid')
  for (const id of ['hiyuki', 'tacet', 'w:xuyen-vu']) if (!report.items[id].skipped) assert(grid.pictures[id] > 2000, `${id}: no picture in the grid ` + JSON.stringify(grid))
  assert.equal(new Set(Object.values(grid.pictures).filter(Boolean)).size, Object.values(grid.pictures).filter(Boolean).length, 'two items with one picture')
  // The line under a card's name tells two items apart, so all of it shows.
  assert.deepEqual(await ev(() => [...document.querySelectorAll('#studio [data-hook="tree-item"] em')].filter((e) => e.checkVisibility() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map((e) => e.textContent)), [], 'cut off in the grid')
  const focus = () => ev(() => document.activeElement?.dataset.item ?? document.activeElement?.textContent.trim())
  await page.focus('#studio [data-hook="tree-item"][data-item="hiyuki"]')
  const walk = []
  for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) { await page.keyboard.press(k); walk.push(await focus()) }
  assert.deepEqual(walk, ['ta-hoi-yen', 'hiyuki', 'Boss', 'tacet', 'Boss', 'hiyuki'], 'the arrows of the grid')
  await page.click('#studio [data-cmd="tree.view"]')
  assert.equal((await cards()).view, 'list')
  await page.reload()
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await ev(() => window.__studio.ready)
  await tab(page, 'ws:character')
  const back = await cards()
  assert.equal(back.view, 'list', 'the list is not remembered')
  assert(back.pictures.tacet > 2000, 'the pictures are not kept over a reload')
  await tab(page, 'ws:vfx')
  assert.equal((await cards()).view, 'rows', 'Kỹ năng VFX has the plain rows')
  await tab(page, 'ws:character')
  await page.click('#studio [data-cmd="tree.view"]')

  const bar = () => ev(() => { const b = document.querySelector('#studio [data-ui="rig"]'); return [b.checkVisibility(), ...[...b.querySelectorAll('button')].map((x) => x.getAttribute('aria-pressed'))] })
  const stageBar = {}
  await pick(page, 'w:xuyen-vu'); await page.waitForTimeout(1200); stageBar.weapon = await bar()
  await tab(page, 'tab:rig')
  stageBar.weaponRig = await ev(() => [...document.querySelectorAll('#studio :is([data-hook="rig-actions"], [data-hook="rig-modes"]) button')].filter((b) => !b.disabled).map((b) => b.dataset.cmd))
  // The two rows of the tab have their names over them: switches, and modes of which one is on.
  const rowNames = await ev(() => ['rig-actions', 'rig-modes'].map((hook) => {
    const row = document.querySelector(`#studio [data-hook="${hook}"]`), name = document.getElementById(row.getAttribute('aria-labelledby'))
    return [name?.textContent, !!name?.checkVisibility() && name.getBoundingClientRect().bottom <= row.getBoundingClientRect().top]
  }))
  assert.deepEqual(rowNames, [['Xem rig trên sân', true], ['Chế độ vật liệu', true]], 'the names of the rows of the Rig tab')
  await pick(page, 'hiyuki'); await page.waitForTimeout(1200); stageBar.off = await bar()
  await page.click('#studio [data-ui="rig"] [data-cmd="rig.skeleton"]'); await page.click('#studio [data-ui="rig"] [data-cmd="rig.wire"]'); stageBar.on = await bar()
  stageBar.added = await ev(() => window.__studio.rig.added())
  await tab(page, 'ws:animation'); stageBar.elsewhere = await bar()
  await tab(page, 'ws:character')
  await pick(page, 'tacet'); stageBar.next = await bar()
  report.stageBar = stageBar
  say('stage bar', JSON.stringify(stageBar))
  assert.equal(stageBar.weapon[0], false, 'the rig switches show on a weapon')
  assert.deepEqual(stageBar.weaponRig, ['rig.reread'], 'the Rig tab has a switch that does nothing on a weapon')
  assert.deepEqual([stageBar.off, stageBar.on], [[true, 'false', 'false'], [true, 'true', 'true']], 'the rig switches on HIYUKI')
  assert(stageBar.added > 0, 'Khung xương draws nothing')
  assert.equal(stageBar.elsewhere[0], true, 'an overlay left on has no switch in Hoạt ảnh')
  assert.deepEqual(stageBar.next.slice(1), ['false', 'false'], 'the switches do not follow a new item')

  // What else the Rig tab draws stays on the picture in Hoạt ảnh and Kỹ năng VFX, which have no Rig tab: each has a switch on
  // the picture while it is on. The ring of Hướng nhìn is part of the picture: a page over the picture covers it.
  await pick(page, 'hiyuki')
  await tab(page, 'tab:rig')
  for (const c of ['rig.sockets', 'rig.gaze']) await page.click(`#studio [data-pane="rig"] [data-cmd="${c}"]`)
  await page.click('#studio [data-pane="rig"] [data-mode="weight"]')
  const switches = () => ev(() => [...document.querySelectorAll('#studio [data-ui="rig"] button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd + ' ' + b.getAttribute('aria-pressed')))
  const ring = () => ev(() => { const r = document.querySelector('[data-hook="gaze-ring"]')?.getBoundingClientRect(); return r ? !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[data-hook="gaze-ring"]') : null })
  await tab(page, 'ws:library'); const left = (report.rigLeft = { library: await ring() })
  await tab(page, 'ws:animation'); Object.assign(left, { animation: await ring(), switches: await switches() })
  for (const n of [2, 2, 2]) { const b = page.locator('#studio [data-ui="rig"] button').nth(n); if (!(await b.count())) break; await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200) }
  Object.assign(left, { off: await switches(), added: await ev(() => window.__studio.rig.added()), focus: await ev(() => document.activeElement?.dataset.cmd) })
  say('rig left on', JSON.stringify(left))
  assert.deepEqual([left.library, left.animation], [false, true], 'the ring of Hướng nhìn over the page of Thư viện VFX, or not on the picture of Hoạt ảnh')
  assert.deepEqual(left.switches, ['rig.skeleton false', 'rig.wire false', 'rig.sockets true', 'rig.gaze true', 'rig.mode true'], 'the Rig tab drew on the picture of Hoạt ảnh with no switch there')
  assert.deepEqual([left.off, left.added, left.focus], [['rig.skeleton false', 'rig.wire false'], 0, 'rig.skeleton'], 'the switches on the picture do not turn it off, or lose the keyboard')
  await tab(page, 'ws:character')

  await pick(page, 'hiyuki')
  await tab(page, 'dock:performance')
  await page.waitForTimeout(2600)
  const cost = await ev(() => ({
    title: document.querySelector('#studio [data-hook="item-cost"] h4')?.textContent,
    tiles: Object.fromEntries([...document.querySelectorAll('#studio [data-hook="item-cost"] dd')].map((d) => [d.dataset.cost, d.textContent])),
    buttons: [...document.querySelectorAll('#studio [data-pane="performance"] button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd),
    table: document.querySelector('#studio [data-pane="performance"] table')?.checkVisibility() ?? false,
    again: window.__studio.perf.item(),
  }))
  report.cost = cost
  say('cost', JSON.stringify(cost))
  assert.equal(cost.title, 'Chi phí của HIYUKI')
  assert(digits(cost.tiles.calls) > 0 && digits(cost.tiles.triangles) > 1000 && cost.again.calls === digits(cost.tiles.calls), 'the item cost')
  assert.equal(cost.table, false, "the moves' table shows in Nhân vật")
  assert(!cost.buttons.some((c) => /^perf\.(measureAll|clear|save)$/.test(c)), 'a button of the moves shows in Nhân vật: ' + cost.buttons)
  // The moment another item stands there the numbers are not those of the one before.
  await ev(() => window.__studio.choose('tacet').then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))) // The panels are written once a frame.
  report.costNext = await ev(costNow)
  assert.deepEqual([report.costNext.title, report.costNext.values], ['Chi phí của Tacet Construct', ['–', '–', '–', '–']], 'the cost of the item before stands beside this one: ' + JSON.stringify(report.costNext))
  await page.waitForFunction(() => document.querySelector('#studio [data-cost="calls"]').textContent !== '–', null, { timeout: 15000 })
  report.costThen = await ev(costNow)
  assert.equal(report.costThen.top, report.costNext.top, 'the live numbers moved when the cost was measured')
  await pick(page, 'hiyuki')
  await tab(page, 'ws:vfx'); await tab(page, 'dock:performance')
  assert(await ev(() => document.querySelector('#studio [data-cmd="perf.measureAll"]').checkVisibility() && !document.querySelector('#studio [data-hook="item-cost"]').checkVisibility()), 'Kỹ năng VFX lost Đo tất cả')
  // Where no move can be pressed the live numbers stand alone: no empty table that asks for one.
  for (const ws of ['sfx', 'library', 'arena', 'charakuru']) {
    await tab(page, 'ws:' + ws); await tab(page, 'dock:performance')
    const says = await ev(() => { const p = document.querySelector('#studio [data-pane="performance"]'); return [p.querySelector('[data-hook="perf-now"]').checkVisibility(), p.querySelector('table').checkVisibility(), [...p.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd).filter((c) => /^perf\.(measureAll|clear|save)$/.test(c)).length, /danh sách chiêu/.test(p.innerText)] })
    assert.deepEqual(says, [true, false, 0, false], 'Hiệu năng in ' + ws + ' offers the moves')
  }
  await tab(page, 'ws:vfx')
  // ---- 8. a character whose file is not on this computer ----
  if (!hoiYen) {
    const card = () => ev(() => { const c = document.querySelector('#studio [data-ui="stage-missing"]'); return c.checkVisibility() ? [c.innerText.replace(/\s+/g, ' ').trim(), ...[...c.querySelectorAll('button')].map((b) => b.dataset.cmd)] : null })
    const rigTab = () => ev(() => { const p = document.querySelector('#studio [data-pane="rig"]'), m = p.querySelector('[data-hook="rig-missing"]'); return [m.hidden ? '' : m.textContent, p.querySelector('[data-fold="rig"]').checkVisibility(), p.querySelector('[data-cmd="rig.skeleton"]').title] })
    const toasts = (p = page) => p.evaluate(() => [...document.querySelectorAll('[data-hook="toast"] > span')].map((e) => e.textContent))
    const quiet = () => page.waitForFunction(() => !document.querySelector('[data-hook="toast"]'), null, { timeout: 20000 })
    await tab(page, 'ws:character'); await quiet()
    const row = '#studio [data-hook="tree-item"][data-item="ta-hoi-yen"]'
    await page.click(row); await page.waitForTimeout(1200)
    const once = await toasts()
    await page.click(row); await page.waitForTimeout(1200)
    const told = (report.missingTold = { once, twice: await toasts() })
    const gone = (report.missing = { rows: {} })
    for (const ws of ['animation', 'vfx', 'library', 'character']) { await tab(page, 'ws:' + ws); await page.waitForTimeout(700); gone.rows[ws] = await card() }
    await tab(page, 'ws:animation'); await tab(page, 'tab:clip')
    told.clips = await ev(() => { const see = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()); return { list: see('#studio [data-part="clips"] [data-hook="clip-without"]').map((e) => e.textContent), search: see('#studio [data-part="clips"] input').length, facts: see('#studio [data-ui="clip-facts"] p').at(-1).textContent, bones: see('#studio [data-pane="clip"] :is(select, table, [data-hook="no-bones"])').length } })
    // Leaving a fight puts her back on stage; the page of Thư viện VFX covers the picture.
    await quiet()
    await ev(() => window.__studio.practice.enter()); await page.waitForTimeout(600)
    await ev(() => window.__studio.practice.leave()); await page.waitForTimeout(1500)
    told.fight = [await ev(() => window.__studio.state().item), await toasts()]
    await tab(page, 'ws:library')
    for (let i = 0; i < 2; i++) { await ev(() => window.__studio.commands.run('item.choose', 'ta-hoi-yen')); await page.waitForTimeout(900) }
    told.library = await toasts()
    await tab(page, 'ws:character'); await quiet()
    // What is not there at all is told, with her on stage and with another.
    const skips = async (state) => { const r = await ev((s) => window.__studio.restore(s), state); const said = await toasts(); await quiet(); return [r.skipped, said] }
    told.unknown = { item: await skips({ item: 'nobody' }), hers: await skips({ item: 'ta-hoi-yen', clip: 'idle' }), clip: await skips({ item: 'hiyuki', clip: 'nothing' }) }
    await pick(page, 'ta-hoi-yen')
    for (const q of ['item=ta-hoi-yen&ws=animation&clip=idle&t=0.5', 'item=ta-hoi-yen&ws=character', 'item=nobody&ws=animation']) {
      const link = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      // Every message from the first moment on: on a busy computer one has gone before the page is ready.
      await link.addInitScript(() => { window.__told = []; new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('[data-hook="toast"]')) window.__told.push(n.querySelector('span').textContent) }).observe(document, { childList: true, subtree: true }) })
      await link.goto(demoURL(base + 'studio?' + q)); await link.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 }); await link.evaluate(() => window.__studio.ready)
      // Either way of saying it, however long her file takes to be refused; then a beat for a second one.
      await link.waitForFunction(() => document.querySelector('[data-ui="stage-missing"]').checkVisibility() || window.__told.length, null, { timeout: 30000 }).catch(() => {}); await link.waitForTimeout(700)
      ;(told.links ??= []).push([await link.evaluate(() => window.__told), await link.evaluate(() => document.querySelector('[data-ui="stage-missing"]').checkVisibility())])
      await link.close()
    }
    await tab(page, 'ws:character')
    await tab(page, 'tab:rig'); await page.waitForTimeout(1200)
    gone.rig = await rigTab()
    await pick(page, 'hiyuki'); await page.waitForTimeout(1200)
    gone.back = [await card(), await rigTab()]
    say('missing', JSON.stringify(gone))
    const what = 'Không tải được Tạ Hồi Yến. Trong Dự án, nhập đúng Xie-Huiyan-v2.vrm, lưu rồi mở lại.'
    assert.deepEqual(gone.rows, { animation: [what + ' Mở Tài nguyên', 'project.edit'], vfx: [what + ' Mở Tài nguyên', 'project.edit'], library: null, character: [what + ' Mở Tài nguyên', 'project.edit'] }, 'the empty stage does not say what is missing')
    say('missing told', JSON.stringify(told))
    assert.deepEqual([told.once, told.twice], [[], []], 'a message beside the picture that says it already')
    assert.deepEqual(told.clips, { list: ['Các clip nằm trong file của mục này, mà file chưa tải được.'], search: 0, facts: 'Các clip nằm trong file của mục này, mà file chưa tải được.', bones: 0 }, 'an empty clip list with no word on it')
    assert.deepEqual(told.fight, ['ta-hoi-yen', []], 'leaving a fight says it again')
    assert.deepEqual(told.library, [what], 'the messages stack over the grid of Thư viện VFX')
    assert.deepEqual(told.unknown, { item: [['item'], ['Không khôi phục được mục.']], hers: [['item', 'clip'], []], clip: [['clip'], ['Không khôi phục được clip.']] }, 'what a state could not bring back')
    assert.deepEqual(told.links, [[[], true], [[], true], [['Không khôi phục được mục.'], false]], 'a link to her says it beside the picture, or one to nobody says nothing')
    assert.deepEqual(gone.rig, [what, false, what], 'the Rig tab counts zeros for a file that is not there')
    assert.deepEqual([gone.back[0], gone.back[1].slice(0, 2)], [null, ['', true]], 'the words stay with an item that is there')
  }
  // ---- 9. a file dropped on the picture ----
  {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-drop-')), cdp = await page.context().newCDPSession(page)
    const files = { 'Hộp.glb': clipGlb(), 'Mẫu.vrm': sampleVRM({ name: 'Mẫu' }), 'ảnh.png': 'not a model' }
    for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(tmp, name), bytes)
    const veil = () => ev(() => document.querySelector('#studio [data-hook="model-drop"]')?.checkVisibility() ?? false)
    report.drop = {}
    for (const [ws, name] of [['animation', 'Hộp.glb'], ['vfx', 'Mẫu.vrm'], ['character', 'ảnh.png']]) {
      await tab(page, 'ws:' + ws)
      const [x, y] = await ev(() => { const r = window.__studio.ui.viewport(); return [r.x + 60, r.y + 90] })
      const drag = (type) => cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: [path.join(tmp, name)], dragOperationsMask: 1 } })
      await drag('dragEnter'); await drag('dragOver'); await page.waitForTimeout(150)
      const over = await veil()
      await drag('drop'); await page.waitForTimeout(2500)
      const now = await ev(() => ({ item: document.title.split(' · ')[0], kind: window.__studio.state().item.split(':')[0], drawn: window.__studio.characters.model().meshes > 0, clips: window.__studio.tl.list().length, said: [...document.querySelectorAll('[data-ui="toasts"] [role="alert"]')].at(-1)?.textContent ?? '' }))
      report.drop[name] = { over, after: await veil(), ws: await ev(() => document.documentElement.dataset.studioWs), tabs: page.context().pages().length, ...now }
    }
    // Where nothing takes a file.
    report.refused = {}
    for (const [ws, name] of [['library', 'ảnh.png'], ['sfx', 'ảnh.png'], ['arena', 'Hộp.glb'], ['guide', 'ảnh.png'], ['charakuru', 'ảnh.png']]) {
      if (ws === 'guide') await ev(() => window.__studio.commands.run('guide.toggle'))
      else await tab(page, 'ws:' + ws)
      await page.waitForTimeout(500)
      const [x, y] = ws === 'guide' ? await ev(() => { const r = document.querySelector('[data-dialog="guide"] input').getBoundingClientRect(); return [r.x + 20, r.y + 60] }) : await ev(() => { const r = window.__studio.ui.viewport(); return [r.x + r.width / 2, r.y + r.height / 2] })
      await ev(() => { window.__over = null; addEventListener('dragover', (e) => (window.__over = [e.defaultPrevented, e.dataTransfer.dropEffect]), { once: true }) })
      const was = page.url(), item = await ev(() => window.__studio.state().item)
      const drag = (type) => cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: [path.join(tmp, name)], dragOperationsMask: 1 } })
      await drag('dragEnter'); await drag('dragOver'); await page.waitForTimeout(150)
      const said = await ev(() => { const n = document.querySelector('#studio [data-hook="model-drop"]'); return n.checkVisibility() ? n.textContent : '' })
      const over = await ev(() => window.__over)
      if (ws === 'library' && process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'drop-refused.png') })
      await drag('drop').catch(() => {}); await page.waitForTimeout(1200)
      report.refused[ws] = { over, said, stays: page.url().split('?')[0] === was.split('?')[0] && page.context().pages().length === 1, item: (await ev(() => window.__studio.state().item)) === item, after: await veil() }
      if (ws === 'guide') await ev(() => window.__studio.commands.run('guide.toggle'))
    }
    say('drop refused', JSON.stringify(report.refused))
    const no = (place) => ({ over: [true, 'none'], said: place && `${place} không nhận file thả vào. Hãy thả model .glb, .gltf hoặc .vrm ở Nhân vật.`, stays: true, item: true, after: false })
    assert.deepEqual([report.refused.library, report.refused.sfx, report.refused.arena, report.refused.guide], [no('Thư viện VFX'), no('Thư viện SFX'), no('Phòng tập'), no('')], 'a file dropped where nothing takes one')
    assert.deepEqual([report.refused.charakuru.over[0], report.refused.charakuru.over[1] !== 'none', report.refused.charakuru.said, report.refused.charakuru.stays], [true, true, '', true], 'Xưởng nhân vật no longer takes its files')
    fs.rmSync(tmp, { recursive: true, force: true })
    say('drop', JSON.stringify(report.drop))
    const { 'Hộp.glb': glb, 'Mẫu.vrm': vrm, 'ảnh.png': png } = report.drop
    assert.deepEqual([glb.over, glb.after, glb.ws, glb.item, glb.kind, glb.drawn, glb.clips], [true, false, 'animation', 'Hộp.glb', 'local', true, 2], 'a .glb dropped on the picture')
    assert.deepEqual([vrm.over, vrm.after, vrm.ws, vrm.item, vrm.kind, vrm.drawn], [true, false, 'vfx', 'Mẫu.vrm', 'local', true], 'a .vrm dropped on the picture')
    assert.deepEqual([png.item, png.said], ['Mẫu.vrm', 'Không mở được ảnh.png: chỉ nhận .glb, .gltf hoặc .vrm tự chứa'], 'another file dropped on the picture')
    assert.deepEqual([glb.tabs, vrm.tabs, png.tabs], [1, 1, 1], 'the browser opened the dropped file itself')
    await pick(page, 'hiyuki')
  }
  // ---- 10. letters in a choice box ----
  {
    await tab(page, 'ws:animation'); await pick(page, 'tacet')
    await ev(() => { const s = window.__studio; s.tl.pick(s.tl.list()[0].name); s.tl.seek(0.2) })
    const box = '#studio [data-hook="picker"] select'
    const now = () => ev(() => ({ item: window.__studio.state().item, box: document.activeElement === document.querySelector('#studio [data-hook="picker"] select'), guide: !!document.querySelector('[data-dialog="guide"]')?.checkVisibility(), note: window.__studio.notes.writing, stopped: window.__studio.tl.stopped, t: +(window.__studio.now().t ?? 0).toFixed(2) }))
    const keys = (report.choiceKeys = {})
    await page.focus(box)
    for (const k of ['1', 'n', 'hi']) { await page.keyboard.type(k); await page.waitForTimeout(300); keys[k] = await now(); if (!keys[k].box) break; await page.waitForTimeout(1000) } // letters within a second add up
    say('choice box', JSON.stringify(keys))
    const same = { item: 'tacet', box: true, guide: false, note: false, stopped: true, t: 0.2 }
    assert.deepEqual([keys['1'], keys.n], [same, same], 'a letter or a digit in a choice box runs a key of the Studio')
    assert.deepEqual([keys.hi?.item, keys.hi?.box, keys.hi?.guide], ['hiyuki', true, false], 'HI in the choice box does not go to HIYUKI')
    await pick(page, 'tacet'); await ev(() => { const s = window.__studio; s.tl.pick(s.tl.list()[0].name); s.tl.seek(0.2) })
    // The box's own: Space opens its list and does not play; an arrow changes the choice and steps no frame.
    await page.focus(box); await page.keyboard.press('Space'); await page.waitForTimeout(300)
    keys.space = await now(); await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    await page.focus(box); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500); keys.arrow = await now()
    // On a Mac an arrow opens the list as Space does, the system's own menu, which a script cannot walk: nothing moves.
    const mac = await page.evaluate(() => /mac/i.test(navigator.platform))
    assert.deepEqual([keys.space, keys.arrow], [same, mac ? same : { ...keys.arrow, item: 'ta-hoi-yen', box: true }], 'Space or an arrow is not the choice box\'s own')
    // The Studio's: Ctrl+K, Alt+4, F6, and Esc for an open layer.
    await page.keyboard.press('Control+k'); await page.waitForTimeout(300); keys.ctrl = await ev(() => window.__studio.palette.shown); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    await page.focus(box); await page.keyboard.press('F6'); keys.f6 = await ev(() => document.activeElement?.closest('#studio > [data-ui]')?.dataset.ui)
    await tab(page, 'panel:scene'); await page.focus(box); await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    keys.esc = await ev(() => document.querySelector('#studio [data-ui="panel:scene"][data-hook="pop"]').checkVisibility())
    await page.focus(box); await page.keyboard.press('Alt+4'); await page.waitForTimeout(300); keys.alt = await ev(() => document.documentElement.dataset.studioWs)
    say('choice box, the Studio\'s keys', JSON.stringify([keys.ctrl, keys.f6, keys.esc, keys.alt]))
    assert.deepEqual([keys.ctrl, keys.f6, keys.esc, keys.alt], [true, 'viewport', false, 'vfx'], 'Ctrl+K, F6, Esc or Alt+4 does not work from a choice box')
    await tab(page, 'ws:animation'); await pick(page, 'hiyuki')
  }
  // ---- 11. what a screen reader meets ----
  report.tree = {}
  for (const ws of ['animation', 'character']) {
    await tab(page, 'ws:' + ws); await pick(page, 'hiyuki')
    if (ws === 'animation') { await ev(() => { const s = window.__studio; s.tl.pick(s.tl.list().find((c) => c.phases?.length).name); s.tl.seek(0.5) }); await page.waitForTimeout(400) }
    const cdp = await page.context().newCDPSession(page), { nodes } = await cdp.send('Accessibility.getFullAXTree'), by = new Map(nodes.map((n) => [n.nodeId, n]))
    await cdp.detach()
    const seen = nodes.filter((n) => !n.ignored), role = (n) => n.role?.value ?? '', name = (n) => n.name?.value?.trim() ?? ''
    const under = (n, what) => { for (let p = by.get(n.parentId); p; p = by.get(p.parentId)) if (name(p) === what) return p.role.value; return '' }
    report.tree[ws] = {
      pictures: seen.filter((n) => /^(canvas|application)$/i.test(role(n))).map(name),
      nameless: seen.filter((n) => /^(button|link|textbox|searchbox|combobox|slider|checkbox|switch|tab|canvas|application|video|region|complementary|navigation|tablist|tabpanel|tree|treeitem|table|dialog)$/i.test(role(n)) && !name(n)).map(role),
      numbers: seen.filter((n) => role(n) === 'StaticText' && /^\d+$/.test(name(n)) && under(n, 'Thanh phát') === 'group').map(name),
    }
  }
  say('read out', JSON.stringify(report.tree))
  for (const [ws, t] of Object.entries(report.tree)) assert.deepEqual(t, { pictures: ['Hình trên sân'], nameless: [], numbers: [] }, ws + ': unnamed or doubled for a screen reader')
  // ---- 12. the keyboard's place in Hoạt ảnh ----
  {
    await tab(page, 'ws:animation'); await pick(page, 'hiyuki'); await tab(page, 'tab:clip')
    const place = () => ev(() => { const a = document.activeElement; return a === document.body ? 'none' : (a.dataset.clip ?? a.dataset.cmd ?? a.tagName) + (a.getAttribute('aria-label')?.match(/ (\S+)$/)?.[1] ?? '') })
    const press = async (sel, key = 'Enter') => { await page.focus(sel); await page.keyboard.press(key); await page.waitForTimeout(400); return place() }
    const at = (report.place = {})
    await page.focus('#studio [data-part="clips"] input'); await page.keyboard.type('đi'); await page.keyboard.press('ArrowDown')
    const second = await ev(() => document.activeElement.dataset.clip)
    await page.keyboard.press('Enter'); await page.waitForTimeout(500)
    at.clip = [second, await ev(() => window.__studio.tl.clip), await place(), await ev(() => document.activeElement.getAttribute('aria-current'))]
    await page.locator('#studio [data-clip]:not([aria-current])').filter({ visible: true }).first().click(); await page.waitForTimeout(300); at.mouse = await place()
    await ev(() => window.__studio.commands.run('clip.clearFind'))
    await ev(() => window.__studio.inspect.markers({ bones: ['hips', 'chest', 'head'] }))
    const off = (n) => `#studio [data-cmd="anim.markers.remove"][aria-label$=" ${n}"]`
    await page.keyboard.press('Tab')
    at.traces = [await press(off('chest')), await press(off('head')), await press(off('hips'))]
    // Thêm: off, and says why, for a bone that is in the list already; it answered a press with nothing. Off under the
    // keyboard, it hands the place to the box of the bones.
    const ADD = '#studio [data-cmd="anim.markers.add"]', bones = page.locator('#studio [data-pane="clip"] select').filter({ has: page.locator('option[value="hips"]') })
    const add = () => ev((s) => { const b = document.querySelector(s); return b.disabled ? b.title : 'on' }, ADD)
    await bones.selectOption('hips'); at.add = [await add()]
    at.add.push(await press(ADD), await add())
    await bones.selectOption('head'); at.add.push(await add())
    await bones.selectOption('hips'); at.add.push(await press(off('hips')), await add())
    // Every source of the list, chosen as a person does; the ones without a clip say so and show no empty box.
    const source = page.locator('#studio [data-pane="clip"] select').filter({ has: page.locator('option[value="file"]') })
    at.sources = {}
    for (const v of await source.locator('option').evaluateAll((l) => l.map((o) => o.value).filter((x) => x && x !== 'file'))) {
      await source.selectOption(v); await page.waitForFunction(() => !/Đang đọc/.test(document.querySelector('#studio [data-pane="clip"]').innerText), null, { timeout: 20000 }); await page.waitForTimeout(150)
      at.sources[v] = await ev(() => { const p = document.querySelector('#studio [data-pane="clip"]'), box = [...p.querySelectorAll('select')].at(-1); return [box.checkVisibility() && box.options.length > 0, p.querySelector('p[role="status"]').textContent, p.querySelector('[data-cmd="anim.attach"]').disabled] })
    }
    await source.selectOption('hiyuki:HIYUKI'); await page.waitForFunction(() => !document.querySelector('#studio [data-cmd="anim.attach"]').disabled, null, { timeout: 20000 })
    await page.keyboard.press('Tab')
    at.attach = [await press('#studio [data-cmd="anim.attach"]'), await press('#studio [data-cmd="anim.detach"]')]
    // A file of one's own: Hủy changes nothing, the file stands in the list by its name, and another can be chosen after it.
    at.files = []
    for (const name of ['', 'một.glb', 'hai.glb']) {
      const chooser = page.waitForEvent('filechooser', { timeout: 10000 })
      await source.selectOption('file')
      const c = await chooser
      if (name) await c.setFiles({ name, mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb()) })
      await page.waitForFunction((n) => !/Đang đọc/.test(document.querySelector('#studio [data-pane="clip"]').innerText) && (!n || [...document.querySelectorAll('#studio [data-pane="clip"] option')].some((o) => o.textContent === n)), name, { timeout: 20000 })
      at.files.push(await source.evaluate((s) => [s.selectedOptions[0].textContent, s.options.length]))
    }
    say('place', JSON.stringify(at))
    const [none, one, two] = at.files
    assert.deepEqual([none[0], one, two], ['HIYUKI · HIYUKI.glb', ['một.glb', none[1] + 1], ['hai.glb', none[1] + 1]], 'a file of one\'s own cannot be chosen again: ' + JSON.stringify(at.files))
    assert.deepEqual(at.clip, [second, second, second, 'true'], 'Enter on a clip loses the keyboard\'s place in the list')
    assert.equal(at.mouse, 'none', 'a click on a clip keeps the focus, so Space plays it again in place of holding it')
    assert.deepEqual(at.traces, ['anim.markers.removehead', 'anim.markers.removehips', 'anim.markers.add'], 'taking a trace off loses the keyboard')
    assert.deepEqual(at.add, ['on', 'SELECT', 'Xương này đã có trong danh sách: chọn xương khác', 'on', 'anim.markers.add', 'on'], 'Thêm for a bone not in the list, added, another one, the first taken off')
    assert.deepEqual(Object.entries(at.sources).filter(([, [box, said, off]]) => (box ? said || off : !/ không có clip nào\.$/.test(said) || !off)).map(([v]) => v), [], 'a source with no clip shows an empty box, or says nothing')
    assert(Object.values(at.sources).some(([box]) => box) && Object.values(at.sources).some(([box]) => !box), 'the sources are all alike')
    assert.deepEqual(at.attach, ['anim.attach', 'anim.attach'], 'Bỏ gắn loses the keyboard')
  }
  // ---- 7. the way back after turning and zooming the picture ----
  await tab(page, 'ws:character')
  const view = () => ev(() => { const s = document.querySelector('#studio [data-act="shot"]'), c = window.__studio.snapshot(); return { value: s.value, text: s.selectedOptions[0].textContent, listed: [...s.options].filter((o) => !o.hidden).map((o) => o.value), shot: c.shot, cam: c.cam } })
  await ev(() => window.__studio.commands.run('camera.shot', 'back')); await page.waitForTimeout(300)
  await ev(() => window.__studio.restore(window.__studio.snapshot())); await page.waitForTimeout(400)
  const put = await view()
  assert.equal(put.value, 'back', 'a view put back from its link reads as turned by hand: ' + JSON.stringify(put))
  const cell = await ev(() => { const r = window.__studio.ui.viewport(); return [r.x + r.width / 2, r.y + r.height / 2] })
  report.view = { put }
  for (const [how, turn] of [
    ['drag', async () => { await page.mouse.move(...cell); await page.mouse.down(); await page.mouse.move(cell[0] + 120, cell[1] + 40, { steps: 5 }); await page.mouse.up() }],
    ['wheel', async () => { await page.mouse.move(...cell); await page.mouse.wheel(0, 600) }],
    ['keys', async () => { await page.focus('#studio [data-hook="picture"]'); await page.keyboard.press('Control+Shift+ArrowLeft'); await page.keyboard.press('Control+Shift+ArrowUp'); await page.keyboard.press('Control+ArrowUp') }],
  ]) {
    await ev(() => window.__studio.commands.run('camera.shot', 'full')); await page.waitForTimeout(200)
    const was = await view()
    await turn(); await page.waitForTimeout(300)
    const turned = await view()
    // The shot it was turned from is a choice like any other: the browser tells a change only when another row was chosen.
    await page.selectOption('#studio [data-act="shot"]', 'full'); await page.waitForTimeout(300)
    const back = await view()
    report.view[how] = { was, turned, back }
    assert.equal(was.value, 'full')
    assert.deepEqual([turned.value, turned.text, turned.shot], ['', 'Tùy chỉnh', 'full'], `${how}: the camera select still names the shot: ` + JSON.stringify(turned))
    assert.deepEqual(turned.listed, ['full', 'portrait', 'back'], how + ': the list of shots')
    assert.deepEqual(back, was, how + ': choosing the shot does not bring the view back')
  }
  // By keyboard: F6 comes to the picture, which says what it is and its keys; an arrow alone stays the timeline's.
  await ev(() => document.activeElement?.blur())
  const reached = []
  for (let i = 0; i < 8 && reached.at(-1) !== 'picture'; i++) { await page.keyboard.press('F6'); reached.push(await ev(() => document.activeElement?.dataset.hook ?? '')) }
  assert.equal(reached.at(-1), 'picture', 'F6 does not come to the picture: ' + reached)
  const said = await ev(() => { const p = document.activeElement; return [p.getAttribute('role'), p.getAttribute('aria-label'), ...p.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id).textContent)] })
  // The guide and Ctrl+K name the group of these commands in the page's language.
  report.view.groups = await ev(() => { const l = window.__studio.commands.list(); return [[...new Set(l.filter((c) => c.id.startsWith('camera.')).map((c) => c.group))], l.filter((c) => c.group === 'Camera').map((c) => c.id)] })
  assert.deepEqual(report.view.groups, [['Góc máy'], []], 'a group of commands left in English')
  assert.deepEqual(said, ['application', 'Hình trên sân', 'HIYUKI', (await page.evaluate(() => /mac/i.test(navigator.platform))) ? '⌘⇧← → ↑ ↓ xoay góc nhìn, ⌘↑ ↓ lại gần hoặc ra xa' : 'Ctrl+Shift+← → ↑ ↓ xoay góc nhìn, Ctrl+↑ ↓ lại gần hoặc ra xa'])
  const each = {}
  for (const key of ['Control+Shift+ArrowLeft', 'Control+Shift+ArrowRight', 'Control+Shift+ArrowUp', 'Control+Shift+ArrowDown', 'Control+ArrowUp', 'Control+ArrowDown', 'ArrowLeft', 'ArrowUp']) {
    const a = (await view()).cam
    await page.keyboard.press(key)
    each[key] = (await view()).cam.map((v, i) => +(v - a[i]).toFixed(2) || 0)
  }
  assert.deepEqual(each, { 'Control+Shift+ArrowLeft': [-0.26, 0, 0], 'Control+Shift+ArrowRight': [0.26, 0, 0], 'Control+Shift+ArrowUp': [0, 0.17, 0], 'Control+Shift+ArrowDown': [0, -0.17, 0], 'Control+ArrowUp': [0, 0, -0.17], 'Control+ArrowDown': [0, 0, 0.17], ArrowLeft: [0, 0, 0], ArrowUp: [0, 0, 0] })
  // Where a page lies over the picture neither it nor its keys are there.
  await tab(page, 'ws:library')
  assert.deepEqual(await ev(() => [document.querySelector('#studio [data-hook="picture"]').checkVisibility(), window.__studio.commands.list().find((c) => c.id === 'camera.left').enabled]), [false, false], 'the picture is reached behind the grid of Thư viện VFX')
  report.view.keys.each = each
  say('view', JSON.stringify(report.view))
  await page.close()

  // ---- 13. long names ----
  {
    const FILE = 'nhan_vat_phu_canh_mo_dau_ban_dung_thu_lan_thu_muoi_hai_toc_dai_ao_choang_do_kiem_dai_ban_cuoi_cung.glb'
    const NAME = 'Công chúa Nguyễn Phúc Hoàng Anh Thư của Vương quốc Biển Đông và Quần đảo Bình Minh.vrm'
    const CLIP = 'Chém xoay hai vòng rồi lùi ba bước về thế thủ bên trái, lần 7'
    /** The GLB with its first clip called `name`. */
    const renamed = (glb, name) => {
      const b = Buffer.from(glb), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(20 + n), head = Buffer.from(b.subarray(0, 20))
      json.animations[0].name = name
      let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
      head.writeUInt32LE(20 + text.length + bin.length, 8); head.writeUInt32LE(text.length, 12)
      return Buffer.concat([head, text, bin])
    }
    page = await open(1024, 700)
    const long = (report.long = {})
    for (const [name, buffer] of [[NAME, Buffer.from(sampleVRM({ name: 'Mẫu' }))], [FILE, renamed(clipGlb(), CLIP)]]) {
      await page.setInputFiles('#studio input[type=file][data-local]', { name, mimeType: 'model/gltf-binary', buffer })
      await page.waitForFunction((n) => document.title.startsWith(n + ' · '), name, { timeout: 20000 })
    }
    await page.waitForTimeout(500)
    /** Of the elements of `sel` that show: the text, and whether any of it is out of sight (its own box, or one round it, cuts it). */
    const whole = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).map((e) => {
      const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect()
      let cut = 0
      for (let p = e; p && p !== document.body; p = p.parentElement) if (/hidden|clip|auto|scroll/.test(getComputedStyle(p).overflowX)) cut = Math.max(cut, b.right - p.getBoundingClientRect().right, e === p ? b.bottom - p.getBoundingClientRect().bottom : 0)
      return [e.textContent.trim().slice(0, 12), cut <= 1.5]
    }), sel)
    const sideways = () => page.evaluate(() => [...document.querySelectorAll('#studio [data-ui="browser"] *, #studio [data-ui="inspector"] *')].filter((e) => e.checkVisibility() && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.hook ?? e.className))
    await tab(page, 'tab:book')
    long.sheet = await whole('#studio [data-pane="book"] h3')
    long.cards = await whole('#studio [data-hook="model-card"] > span')
    await tab(page, 'panel:browser')
    const row = (id) => `#studio [data-hook="tree-item"][data-item="${id}"]`
    long.grid = [await whole(`${row('local:1')} > span > span, ${row('local:2')} > span > span`), await sideways()]
    await page.click('#studio [data-cmd="tree.view"]')
    await page.focus(row('local:1')); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150)
    long.list = [await whole(`${row('local:1')} > span > *`), await whole(`${row('local:2')} > span > span`), await sideways()]
    // A short name is never the one that gives way: a hair less than its width is already an "…".
    long.short = await page.evaluate(() => [...document.querySelectorAll('#studio [data-hook="tree-item"]:not([data-item^="local:"])')].filter((b) => b.checkVisibility()).filter((b) => { const e = b.querySelector(':scope > span').firstElementChild, r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.01 }).map((b) => b.dataset.item))
    await page.hover('#studio [data-hook="title"] strong')
    long.head = ((await page.getAttribute('#studio [data-hook="title"] p', 'title')) ?? '').startsWith(FILE)
    await page.click('#studio [data-cmd="tree.view"]')
    await tab(page, 'ws:animation'); await tab(page, 'panel:browser'); await page.waitForTimeout(300)
    long.clips = [await whole('#studio [data-hook="clip-group"], #studio [data-clip] > span'), await sideways()]
    // The picker over the clips has no room for it: it ends in "…" there, and its hint has the name whole.
    long.picker = await page.evaluate(() => { const s = document.querySelector('#studio [data-hook="picker"] select'); return { dots: getComputedStyle(s).textOverflow, hint: s.title.includes(s.selectedOptions[0].text.replace(/ · .*/, '')) } })
    await tab(page, 'ws:character'); await tab(page, 'tab:book')
    await page.evaluate(() => window.__studio.commands.run('char.drop', 'local:2')); await page.waitForTimeout(500)
    long.message = await whole('[data-hook="toast"] > span')
    say('long names', JSON.stringify(long))
    assert.deepEqual(long.picker, { dots: 'ellipsis', hint: true }, 'a long name in the picker')
    const [f, n, c] = [FILE, NAME, CLIP].map((x) => x.slice(0, 12))
    assert.deepEqual([long.sheet, long.cards], [[[f, true]], [[n, true], [f, true]]], 'a long name is cut on the sheet')
    assert.deepEqual(long.grid, [[[n, true], [f, true]], []], 'a long name is cut in the grid, or makes it scroll sideways')
    assert.deepEqual(long.list, [[[n, true], ['Trên máy này', true]], [[f, false]], []], 'a long name in the list runs out of its row, or is not whole with the keyboard on it')
    assert.deepEqual(long.short, [], 'a short name is cut for the line beside it')
    assert.equal(long.head, true, 'the head of the list has no tooltip with the whole name')
    assert.deepEqual(long.clips, [[[f, true], [c, true], ['Đi', true]], []], 'a long name over the clips, or of a clip')
    assert.deepEqual(long.message, [['Đã bỏ nhan_v', true]], 'the message about a long name')
    await page.close()
  }
  // ---- 4. labels, and the pictures ----
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    page = await open(w, h)
    await tab(page, 'panel:browser')
    await tab(page, 'tab:book')
    const seen = await ev2(page, () => {
      const box = document.querySelector('#studio [data-ui="inspector"]').getBoundingClientRect()
      return [...document.querySelectorAll('#studio [data-hook="item-figures"] dd')].map((d) => { const r = d.getBoundingClientRect(); return d.textContent !== '' && r.top >= box.top && r.bottom <= box.bottom })
    })
    assert.deepEqual(seen, [true, true, true, true], `${w}x${h}: the four key numbers need scrolling`)
    await ev2(page, () => { document.querySelector('#studio [data-fold="tech"]').open = true })
    const out = {}
    for (const id of ['hiyuki', 'w:xuyen-vu']) {
      await pick(page, id)
      await page.waitForTimeout(400)
      out[id] = await broken(page)
      assert(out[id].labels >= 7, `${w}x${h} ${id}: only ${out[id].labels} labels`)
      assert.deepEqual(out[id].bad, [], `${w}x${h} ${id}: labels that break over lines`)
    }
    report.labels[`${w}x${h}`] = out
    await pick(page, 'hiyuki')
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(outDir, `studio-character-${w}x${h}.png`) })
    say(`labels ${w}x${h}`, JSON.stringify(out))
    await page.close()
  }

  assert.deepEqual(errors, [], 'page errors')
  report.pass = true
  console.log('studio-character: PASS')
} catch (e) {
  report.pass = false
  report.error = String(e?.message ?? e)
  console.error('studio-character: FAIL', e?.message ?? e)
  process.exitCode = 1
} finally {
  report.errors = errors
  fs.writeFileSync(path.join(outDir, 'studio-character.json'), JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
