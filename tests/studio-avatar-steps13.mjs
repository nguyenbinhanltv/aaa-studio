// Round A4 (docs/planning/charakuru.md section 4): steps 1-3 of Xưởng nhân vật, Nguồn, Ảnh and Kiểm mesh, on a build
// served by vite preview (headless, muted, port 14288) with the in-browser mock API and its sample data
// (apps/studio/avatar/steps/sample.ts: pictures drawn in the page, small FBX meshes); no outside service. Checks the
// kit's behaviour (tests/fixtures/avatar-workflow.json, charakuru/public/app/steps/early.mjs, early-3d.mjs):
//   source    the drop zone and the tips until there is a picture; Đặc điểm cần giữ only with a picture; the images
//             request refused without one; a file that is not PNG, JPEG or WebP refused on screen, one whose bytes are
//             not a picture refused by the server, one over 20 MB refused (too_large); a PNG taken, its size shown;
//             zoom ×1.25 a step, Vừa khung; the images request carries the features (the server's input)
//   images    after the agent's images: the sheet with the source and 8 images; models asked only with all 8 and no
//             marks; an image opens large; pen, ring, arrow and pin drawn with the mouse (a short drag is no ring),
//             numbered in order, their notes in the Bước pane; a note saved; Làm lại cả ảnh at most once per image;
//             erase; undo and redo (Ctrl+Z), which leave what was changed at a step that is past or
//             locked or not on view, and say so; the marked picture sent for the agent and removed with its marks; with
//             marks only image-fix shows, with its count, and its input lists the numbered notes and the redo; the
//             fix gives new versions of the marked images and ends their marks; prev and next go round; read-only
//             while looking back; a note just written is saved when another character is chosen at once; Esc goes back
//             to the sheet, and drops a stroke being drawn
//   mesh      the whole mesh stands between the strip and the step's frame;
//             after the agent's models: the head and body FBX read through the engine (packages/avatar/models.mjs), a
//             grey solid on the turntable of the shared stage, the file's vertices, triangles and materials; Thân,
//             Wireframe, Xoay chậm, Chính diện (still, the front to the camera, wherever the view was turned); Xoay 90°
//             of the user's own file does the same and is undone, as is another file in its place; Shift+S puts the
//             approved picture beside, four changes in one slow turn and no write in between; Dựng lại thân asks regenerate {part: body}, the screen says the agent
//             remakes it and shows the new mesh after complete; read-only while the agent works
//   again     (HU11) Dựng lại đầu with words and a picture: the text has them, the one picture shows the mesh and the
//             approved picture beside it from the side on view when the button was pressed, though the mesh turned on
//             meanwhile; the words stay when the job fails, go when it is done, are there again once it is taken back, and
//             are never another character's
//   gpu       one WebGL context; going through steps 1-3 three times leaves the geometries and textures as they were
//   idle      an idle step writes no DOM (childList) in the panels, the strip or the frame
//   a11y      axe (wcag2a, wcag2aa, wcag21aa, wcag22aa) on the three steps: 0 serious or critical
// Writes <buildDir>/studio-avatar-steps13.json, studio-avatar-steps13.png (the mesh) and studio-avatar-steps13-source,
// -image (compared with the source) and -sheet .png.
//   node tests/studio-avatar-steps13.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { makePart } from '../pipelines/avatar/part.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-steps13.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-steps13]', ...a)
const report = {}
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14288, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.__gl = []
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest)
      if (c && /webgl/.test(kind) && !window.__gl.some((x) => x.c === c)) window.__gl.push(c)
      return c
    }
  })
  await page.goto(demoURL(base + '?ws=animation&avatars=mock&partStudy=1'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(600)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  const early = () => v(() => window.__studio.avatar.early.state())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const refresh = async () => {
    await v(() => window.__studio.avatar.refresh())
    await frames()
  }
  const agent = (what, ...a) => v(([w, a]) => window.__studio.avatar.agent[w](...a), [what, a])
  const enabled = (id) => v((id) => window.__studio.commands.list().find((c) => c.id === id).enabled, id)
  const shown = (sel) => v((sel) => [...document.querySelectorAll(sel)].filter((n) => n.checkVisibility()).length, sel)
  const lastLog = async () => (await st()).log[0]
  const ask = async (args) => {
    const asked = run('avatar.ask', args)
    await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
    const text = await v(() => document.querySelector('[data-dialog="request"] textarea').value)
    await page.click('[data-dialog="request"] [data-act="copy-request"]')
    await asked
    await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
    return { id: (await st()).request.id, text }
  }
  const finish = async (rid) => {
    await agent('begin', rid)
    await agent('complete', rid)
    await refresh()
  }
  // Ctrl+Z where the change cannot be taken back: it is left, and the one message says where it waits.
  const leaves = async (where, saved) => {
    const before = await saved()
    await v(() => (document.activeElement?.blur(), document.querySelectorAll('[data-hook="toast"]').forEach((n) => n.remove())))
    await page.keyboard.press('Control+z')
    await page.waitForTimeout(600)
    const said = await v(() => [...document.querySelectorAll('[data-hook="toast"] span')].map((n) => n.textContent))
    assert(said.length === 1 && said[0].startsWith('Ở đây không còn gì để hoàn tác: ') && said[0].includes(' bước ở ' + where), `Ctrl+Z leaves what was changed at “${where}”: ` + JSON.stringify(said))
    assert.deepEqual(await saved(), before, `Ctrl+Z changed what was made at “${where}”`)
  }
  const loaded = () => page.waitForFunction(() => window.__studio.avatar.early.state().loaded, null, { timeout: 10000 })
  await v(() => window.__studio.ui.show('panel:dock'))
  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await page.waitForFunction(() => window.__studio.avatar.state().loaded && window.__studio.avatar.state().chosen, null, { timeout: 15000 })
  await v(() => window.__studio.ui.show('tab:step'))
  await page.addScriptTag({ path: AXE })
  const axe = async (label) => {
    await still(page)
    const r = await v(async () => {
      const out = await window.axe.run(document.querySelector('#studio'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return out.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => ({ id: x.id, nodes: x.nodes.slice(0, 3).map((n) => { const e = document.querySelector(n.target.join(' ')); return n.target.join(' ') + (e ? ` [${e.getAttribute('aria-label') ?? ''} | ${e.textContent}]` : '') }) }))
    })
    ;(report.axe ??= {})[label] = r
    assert.deepEqual(r, [], `axe on ${label}: ` + JSON.stringify(r))
  }
  const glBefore = await v(() => window.__gl.length)
  const byName = async (name) => (await st()).characters.find((c) => c.name === name)

  // The sample copy draws a character's pictures and meshes at the first read: another read meanwhile has them too.
  assert.deepEqual(await v((id) => Promise.all([0, 1].map(() => window.__studio.avatar.api.getEarly(id).then((e) => !!e.candidates))), (await byName('Nhân vật mẫu B')).id), [true, true], 'two first reads of a sample')

  // ---- source ----
  const a = await byName('Nhân vật mẫu A')
  assert(await run('avatar.pick', a.id))
  await loaded()
  await frames()
  const empty = await v(() => ({
    wide: 'wide' in document.querySelector('#studio [data-ui="avatar-frame"]').dataset,
    drop: !!document.querySelector('#studio [data-act="source-drop"]')?.checkVisibility(),
    tips: [...document.querySelectorAll('#studio [data-hook="avatar-tips"] li strong')].filter((n) => n.checkVisibility()).map((n) => n.textContent),
    features: !!document.querySelector('#studio [data-field="features"]')?.checkVisibility(),
  }))
  const imagesButton = () => v(() => { const b = document.querySelector('#studio [data-ask="images"]'); return b && { disabled: b.disabled, title: b.title } })
  report.sourceEmpty = { ...empty, images: await imagesButton() }
  assert(empty.wide && empty.drop, 'no wide frame or no drop zone: ' + JSON.stringify(empty))
  // What the pointer does to the picture is said only where there is one to turn: not here, on the mesh.
  const pointer = () => v(() => [...document.querySelectorAll('#studio [data-hook="status-hints"] span')].filter((e) => e.checkVisibility()).map((e) => e.textContent))
  report.hints = { source: await pointer() }
  assert.deepEqual(empty.tips, ['Cả người', 'Một nhân vật', 'Ít che khuất', 'Nền đơn giản'])
  assert(!empty.features, 'Đặc điểm cần giữ shows before the source picture')
  assert((await imagesButton()).disabled && /cần ảnh nguồn/.test((await imagesButton()).title), 'the images request is not refused without a picture')
  await axe('source, empty')
  // Refused: not a picture type; a picture type whose bytes are not a picture; over 20 MB.
  await v(() => window.__studio.commands.run('avatar.sourcePick', new File(['xin chào'], 'a.txt', { type: 'text/plain' })))
  assert(/không phải PNG, JPEG hoặc WebP/.test(await lastLog()), 'a text file: ' + (await lastLog()))
  await v(() => window.__studio.commands.run('avatar.sourcePick', new File([new Uint8Array([1, 2, 3, 4])], 'b.png', { type: 'image/png' })))
  assert(/Không tải được ảnh nguồn: Không đọc được ảnh này/.test(await lastLog()), 'bad bytes: ' + (await lastLog()))
  await v(() => { const big = new Uint8Array(20 * 1024 * 1024 + 1); big.set([0x89, 0x50, 0x4e, 0x47]); return window.__studio.commands.run('avatar.sourcePick', new File([big], 'c.png', { type: 'image/png' })) })
  assert(/Tệp quá lớn/.test(await lastLog()), 'over 20 MB: ' + (await lastLog()))
  assert.equal((await early()).source, null)
  const took = await v(async () => {
    const c = document.createElement('canvas')
    c.width = 300
    c.height = 400
    const g = c.getContext('2d')
    g.fillStyle = '#88aadd'
    g.fillRect(0, 0, 300, 400)
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
    return window.__studio.commands.run('avatar.sourcePick', new File([blob], 'nguon.png', { type: 'image/png' }))
  })
  assert.equal(took, true, 'the PNG was not taken')
  await refresh()
  const withSource = await v(() => ({
    size: document.querySelector('#studio [data-source="size"]')?.textContent,
    img: !!document.querySelector('#studio [data-hook="avatar-source"] img')?.checkVisibility(),
    drop: !!document.querySelector('#studio [data-act="source-drop"]')?.checkVisibility(),
    features: !!document.querySelector('#studio [data-field="features"]')?.checkVisibility(),
  }))
  report.source = { ...withSource, log: await lastLog() }
  assert.deepEqual((await early()).source, { width: 300, height: 400 })
  assert(withSource.size === 'Ảnh nguồn: 300 × 400 px' && withSource.img && !withSource.drop && withSource.features, 'the picture: ' + JSON.stringify(withSource))
  assert.equal((await imagesButton()).disabled, false, 'the images request stays refused with a picture')
  assert.equal(await run('avatar.sourceZoom', '+'), 1.25)
  assert.equal(await run('avatar.sourceZoom', '-'), 1)
  await run('avatar.sourceZoom', '+')
  assert.equal(await run('avatar.sourceZoom', 'fit'), 1)
  await v(() => { const e = document.querySelector('#studio [data-field="features"]'); e.value = 'Tóc xanh, mắt đỏ'; e.dispatchEvent(new Event('change')) })
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps13-source.png') })
  await axe('source, picture')
  const imagesAsk = await ask('images')
  assert(/Đặc điểm cần giữ: Tóc xanh, mắt đỏ/.test(imagesAsk.text), 'the images request does not carry the features: ' + imagesAsk.text)
  await finish(imagesAsk.id)
  assert.equal((await st()).place, 'images')
  await loaded()
  await page.waitForFunction(() => window.__studio.avatar.early.state().images.length === 8, null, { timeout: 10000 })
  say('source: drop zone and tips, three refusals, PNG 300 × 400 taken, zoom, features in the images request')

  // ---- images ----
  await frames()
  const sheet = await v(() => ({
    figs: [...document.querySelectorAll('#studio [data-hook="avatar-images"] button[data-image]')].filter((n) => n.checkVisibility()).map((n) => n.dataset.image),
    models: (() => { const b = document.querySelector('#studio [data-ask="models"]'); return b && !b.disabled })(),
    fix: !!document.querySelector('#studio [data-ask="image-fix"]'),
  }))
  report.sheet = sheet
  assert.deepEqual(sheet.figs, ['source', 'head-front', 'head-left', 'head-right', 'head-back', 'body-front', 'body-left', 'body-right', 'body-back'])
  assert(sheet.models && !sheet.fix, 'with 8 images and no marks, models is asked (and not image-fix): ' + JSON.stringify(sheet))
  await page.click('#studio [data-hook="avatar-images"] button[data-image="head-front"]')
  await frames()
  assert.equal((await early()).open, 'head-front')
  let box
  const measure = async () => (box = await v(() => { const r = document.querySelector('#studio [data-hook="avatar-art"] [data-hook="avatar-ink"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
  await measure()
  const at = (fx, fy) => [box.x + box.w * fx, box.y + box.h * fy]
  const drag = async (from, to, steps = 12) => {
    await page.mouse.move(...at(...from))
    await page.mouse.down()
    await page.mouse.move(...at(...to), { steps })
    await page.mouse.up()
    await frames()
  }
  await drag([0.2, 0.2], [0.5, 0.4]) // pen (the default tool)
  // The note of the first mark says its number, image and kind at once, not after the next change.
  assert.deepEqual(await v(() => [...document.querySelectorAll('#studio [data-hook="avatar-note-image"]')].map((n) => n.textContent)), ['1. Đầu · trước Bút'], 'the head of the first note')
  await run('avatar.markTool', 'ring')
  await drag([0.3, 0.5], [0.6, 0.7])
  await drag([0.3, 0.5], [0.305, 0.505], 2) // too short: no ring
  // Nor is a click one, with any tool that is dragged: it says how to draw, once while the message is up.
  await page.mouse.click(...at(0.7, 0.2))
  await run('avatar.markTool', 'pen')
  await page.mouse.click(...at(0.7, 0.2))
  await frames()
  report.click = await v(() => [...document.querySelectorAll('[data-hook="toast"]')].map((n) => n.textContent).filter((t) => /kéo để vẽ/.test(t)))
  assert.deepEqual([report.click, (await early()).marks.length], [['Giữ chuột và kéo để vẽ. Muốn đánh dấu một chỗ bằng một lần bấm, chọn “Ghi chú”.'], 2], 'a click with a tool that is dragged')
  await run('avatar.markTool', 'arrow')
  await run('avatar.markColor', '#3d8bfd')
  await drag([0.8, 0.8], [0.6, 0.6])
  await run('avatar.markTool', 'pin')
  await page.mouse.click(...at(0.5, 0.15))
  await frames()
  let e = await early()
  report.drawn = e.marks
  assert.deepEqual(e.marks.map((m) => [m.n, m.key, m.type]), [[1, 'head-front', 'pen'], [2, 'head-front', 'ring'], [3, 'head-front', 'arrow'], [4, 'head-front', 'pin']], 'the marks: ' + JSON.stringify(e.marks))
  assert(e.marks[0].points > 2 && e.marks[1].points === 2 && e.marks[3].points === 1, 'the points: ' + JSON.stringify(e.marks))
  const svgMarks = await shown('#studio [data-hook="avatar-art"] [data-hook="avatar-mark"]')
  assert.equal(svgMarks, 4, 'the marks drawn over the image')
  // The pin's note took the focus; write it.
  assert.equal(await v(() => document.activeElement?.dataset.note), e.marks[3].id, 'the new mark\'s note is not focused')
  await page.keyboard.type('Thêm nốt ruồi')
  await v(() => document.activeElement.dispatchEvent(new Event('change')))
  await page.waitForTimeout(600)
  const saved = await v((id) => window.__studio.avatar.api.getEarly(id).then((d) => d.marks.items.map((m) => [m.id, m.type, m.note, m.color])), a.id)
  assert.deepEqual(saved.map((m) => m[2]), ['', '', '', 'Thêm nốt ruồi'], 'the note is not saved: ' + JSON.stringify(saved))
  assert.equal(saved[2][3], '#3d8bfd', 'the arrow keeps its colour')
  // Làm lại cả ảnh: one per image, a toggle.
  await v(() => document.activeElement?.blur())
  assert.equal(await run('avatar.whole'), true)
  assert.equal(await run('avatar.whole'), false)
  assert.equal(await run('avatar.whole'), true)
  e = await early()
  assert.equal(e.marks.filter((m) => m.type === 'whole').length, 1, 'more than one whole mark on an image')
  // Undo and redo. U4.4: the new whole mark's note box takes the focus a frame later (it used to race a blur() here,
  // failing 2 of 5 runs: Ctrl+Z then went to the empty box); a box nobody typed in passes Ctrl+Z to the history.
  await frames()
  const wholeId = e.marks.find((m) => m.type === 'whole').id
  assert.equal(await v(() => document.activeElement?.dataset.note), wholeId, 'the whole mark\'s note box does not have the focus')
  await page.keyboard.press('Control+z')
  await frames()
  assert.equal((await early()).marks.filter((m) => m.type === 'whole').length, 0, 'Ctrl+Z does not take the whole mark back')
  assert(await v(() => window.__studio.history.redo()))
  assert.equal((await early()).marks.length, 5)
  // Chọn dấu: a click on a mark goes to its note.
  await v(() => document.activeElement?.blur())
  await run('avatar.markTool', 'select')
  await frames()
  const second = await v(() => { const g = document.querySelectorAll('#studio [data-hook="avatar-art"] [data-hook="avatar-mark"]')[1], r = g.querySelector('circle').getBoundingClientRect(); return { id: g.dataset.mark, x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await page.mouse.click(second.x, second.y)
  await frames()
  assert.equal(await v(() => document.activeElement?.dataset.note), second.id, 'a click on a mark does not go to its note')
  // Erase: a pin on another image, then the erase tool on it.
  assert.equal(await run('avatar.imageNext'), 'head-left')
  await run('avatar.markTool', 'pin')
  await frames()
  await measure()
  await page.mouse.click(...at(0.5, 0.5))
  await frames()
  assert.equal((await early()).marks.length, 6)
  await v(() => document.activeElement?.blur())
  await run('avatar.markTool', 'erase')
  const pin = await v(() => { const r = document.querySelector('#studio [data-hook="avatar-art"] [data-hook="avatar-mark"] circle').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  await page.mouse.click(...pin)
  await frames()
  assert.equal((await early()).marks.length, 5, 'erase did not remove the pin')
  // On an empty spot it says what it is for.
  await page.mouse.click(...pin)
  await page.locator('[data-hook="toast"]').filter({ hasText: 'Ở đây không có dấu nào. Bấm vào một dấu trên ảnh để xóa dấu đó.' }).waitFor({ timeout: 5000 })
  // Prev and next go round through the source and the images.
  assert.equal(await run('avatar.imagePrev'), 'head-front')
  assert.equal(await run('avatar.imagePrev'), 'source')
  assert.equal(await run('avatar.imagePrev'), 'body-back')
  assert.equal(await run('avatar.imageNext'), 'source')
  assert.equal(await enabled('avatar.markTool'), false, 'the source picture takes marks')
  assert.equal(await run('avatar.image', 'head-front'), true)
  assert.equal(await run('avatar.compare'), true)
  await frames()
  assert.equal(await shown('#studio [data-hook="avatar-reference"] img'), 1, 'Đặt cạnh ảnh nguồn')
  await frames()
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps13-image.png') })
  await run('avatar.compare')
  await axe('images, one image with marks')
  // Opened and left by the keyboard, an image keeps it: on the image, then on its place in the sheet.
  assert.equal(await run('avatar.imageBack'), true)
  await frames()
  const holder = () => v(() => { const e = document.activeElement; return e.dataset.hook ?? e.dataset.image ?? e.tagName })
  await page.focus('#studio button[data-image="body-left"]')
  await page.keyboard.press('Enter')
  await frames()
  const opened = await holder()
  await page.keyboard.press('Shift+G')
  await frames()
  assert.deepEqual([opened, await holder()], ['avatar-art', 'body-left'], 'the keyboard is lost when an image opens or closes')
  // Esc goes back to the sheet: at once from the image, from a note after a first one that leaves the box.
  const esc = async () => {
    await page.keyboard.press('Escape')
    await frames()
    return [(await early()).open, await holder()]
  }
  await page.keyboard.press('Enter')
  await frames()
  assert.deepEqual(await esc(), [null, 'body-left'], 'Esc on an open image')
  assert.equal(await run('avatar.image', 'head-front'), true)
  await frames()
  await page.focus('#studio textarea[data-note]')
  assert.deepEqual([await esc(), await esc()], [['head-front', 'BODY'], [null, 'head-front']], 'Esc in a note, then again')
  // In the middle of a stroke it drops the stroke only.
  assert.equal(await run('avatar.image', 'head-front'), true)
  await run('avatar.markTool', 'ring')
  await frames()
  await measure()
  await page.mouse.move(...at(0.2, 0.2))
  await page.mouse.down()
  await page.mouse.move(...at(0.6, 0.6), { steps: 4 })
  const dropped = await esc()
  await page.mouse.up()
  await frames()
  assert.deepEqual([dropped, (await early()).marks.length], [['head-front', 'avatar-art'], 5], 'Esc while a ring is drawn')
  // The marked picture for the agent.
  await page.waitForTimeout(1600)
  const overlays = await agent('overlays', a.id)
  report.overlays = overlays
  assert(overlays['head-front'] > 1000 && Object.keys(overlays).length === 1, 'the marked picture: ' + JSON.stringify(overlays))
  // With marks: only image-fix, with the count; Xóa mọi dấu.
  assert.equal(await run('avatar.imageBack'), true)
  await frames()
  const withMarks = await v(() => ({
    models: !!document.querySelector('#studio [data-ask="models"]'),
    fix: document.querySelector('#studio [data-ask="image-fix"]')?.textContent,
    notes: [...document.querySelectorAll('#studio [data-hook="avatar-note"] [data-hook="avatar-note-image"] strong')].map((n) => n.textContent),
    count: document.querySelector('#studio [data-image="head-front"] [data-hook="avatar-image-count"]')?.textContent,
    whole: !!document.querySelector('#studio [data-image="head-front"] [data-hook="avatar-redo"]')?.checkVisibility(),
  }))
  report.withMarks = withMarks
  assert(!withMarks.models && withMarks.fix === 'Nhờ agent: Vẽ lại ảnh đã đánh dấu (5)', 'the agent buttons with marks: ' + JSON.stringify(withMarks))
  assert.deepEqual(withMarks.notes, ['1. Đầu · trước', '2. Đầu · trước', '3. Đầu · trước', '4. Đầu · trước', '5. Đầu · trước'])
  assert(withMarks.count === '4' && withMarks.whole, 'the sheet does not show the marks: ' + JSON.stringify(withMarks))
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps13-sheet.png') })
  await axe('images, sheet with notes')
  const before = (await v((id) => window.__studio.avatar.api.getEarly(id), a.id)).images
  const fix = await ask('image-fix')
  assert(/4\. head-front: Thêm nốt ruồi/.test(fix.text) && /5\. head-front: làm lại cả ảnh/.test(fix.text), 'the image-fix input: ' + fix.text)
  // A note's box while the agent works: it cannot be written in, and looks so.
  const noteBox = () => v(() => { const e = document.querySelector('#studio [data-hook="avatar-note"] textarea'), c = getComputedStyle(e); return [e.readOnly, c.borderTopColor === 'rgba(0, 0, 0, 0)'] })
  report.noteBox = [await noteBox()]
  await agent('begin', fix.id)
  await refresh()
  await page.waitForTimeout(250)
  report.noteBox.push(await noteBox())
  assert.deepEqual(report.noteBox, [[false, false], [true, true]], 'the box of a note while the agent works: ' + JSON.stringify(report.noteBox))
  await agent('complete', fix.id)
  await refresh()
  await page.waitForFunction(() => window.__studio.avatar.early.state().marks.length === 0, null, { timeout: 10000 })
  const after = (await v((id) => window.__studio.avatar.api.getEarly(id), a.id)).images
  assert(after['head-front'].url !== before['head-front'].url && after['head-left'].url === before['head-left'].url, 'image-fix changed the wrong images')
  await page.waitForTimeout(1600)
  report.fix = { text: fix.text, overlays: await agent('overlays', a.id) }
  await leaves('ảnh đã được vẽ lại sau đó', async () => (await early()).marks)
  // Marks again, then Xóa mọi dấu: the marked picture goes too.
  await run('avatar.image', 'body-front')
  await run('avatar.markTool', 'pin')
  await frames()
  await measure()
  await page.mouse.click(...at(0.4, 0.4))
  // The page saves a marked picture a moment after the click: wait for it, however busy the machine is.
  let marked = 0
  for (let i = 0; i < 50 && !marked; i++) {
    await page.waitForTimeout(300)
    marked = (await agent('overlays', a.id))['body-front'] ?? 0
  }
  assert(marked > 0, 'no marked picture for body-front')
  await v(() => document.activeElement?.blur())
  await run('avatar.marksClear')
  await page.waitForTimeout(1600)
  assert.deepEqual(await agent('overlays', a.id), {}, 'Xóa mọi dấu left a marked picture')
  // A note just written, then another character at once: it is saved, and a request finds the marked picture.
  await page.mouse.click(...at(0.4, 0.4))
  await frames()
  await page.keyboard.type('Áo dài')
  const other = (await byName('Nhân vật mẫu B')).id
  await run('avatar.pick', other)
  await page.waitForFunction((id) => window.__studio.avatar.early.state().id === id, other, { timeout: 10000 })
  const kept = await v((id) => window.__studio.avatar.api.getEarly(id).then((d) => d.marks.items.map((m) => m.note)), a.id)
  await run('avatar.pick', a.id)
  // The other one, already read, is on view until this one is.
  await page.waitForFunction((id) => window.__studio.avatar.early.state().id === id, a.id, { timeout: 10000 })
  await loaded()
  await v(() => window.__studio.avatar.early.flush())
  report.left = { kept, overlays: Object.keys(await agent('overlays', a.id)) }
  assert.deepEqual(report.left, { kept: ['Áo dài'], overlays: ['body-front'] }, 'a mark is lost with a quick change of character')
  await run('avatar.marksClear')
  await v(() => window.__studio.avatar.early.flush())
  assert.deepEqual(await agent('overlays', a.id), {}, 'the marked picture is still there')
  await run('avatar.imageBack')
  say('images: sheet of 9, pen ring arrow pin, a note saved, whole once, undo, erase, round nav, marked picture, image-fix (5), clear')

  // ---- mesh ----
  const models = await ask('models')
  await finish(models.id)
  assert.equal((await st()).place, 'candidates')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshes?.head.state === 'ready', null, { timeout: 15000 })
  await frames()
  e = await early()
  const spot = await v(() => window.__studio.avatar.stage())
  report.mesh = { state: e.meshes, spot, turntable: e.turntable }
  assert(!('wide' in (await v(() => ({ ...document.querySelector('#studio [data-ui="avatar-frame"]').dataset })))), 'the frame stays wide on Kiểm mesh')
  assert(e.meshes.head.stats.v > 100 && e.meshes.head.stats.t > 100 && e.meshes.head.stats.m === 1, 'the head numbers: ' + JSON.stringify(e.meshes.head))
  report.hints.mesh = await pointer()
  assert.deepEqual(report.hints, { source: [], mesh: ['Kéo để xoay', 'Shift và kéo để dời', 'Cuộn để zoom'] }, 'the hints of the status bar: ' + JSON.stringify(report.hints))
  assert(spot.place === 'candidates' && spot.geometries >= 1 && e.turntable === 1, 'the mesh is not on the turntable: ' + JSON.stringify({ spot, e }))
  const statText = await v(() => [...document.querySelectorAll('#studio [data-stat]')].map((n) => n.textContent))
  assert(statText.every((t) => /^\d{1,3}(\u202f\d{3})*$/.test(t)) && statText.some((t) => t.length > 4), 'the numbers in the Bước pane: ' + statText)
  // The whole mesh stands between the strip and the step's frame.
  const clear = async (what) => {
    await page.waitForTimeout(400)
    const at = await v(() => {
      const box = (ui) => document.querySelector(`#studio [data-ui="${ui}"]`).getBoundingClientRect()
      const f = window.__studio.avatar.figure()
      return { top: Math.round(f.top - box('avatar-steps').bottom), foot: Math.round(box('avatar-frame').top - f.bottom), height: Math.round(f.bottom - f.top) }
    })
    ;(report.clear ??= {})[what] = at
    assert(at.top >= 0 && at.foot >= 0 && at.height > 150, `${what} under a panel: ` + JSON.stringify(at))
  }
  await clear('the head')
  assert.equal(await run('avatar.meshPart', 'body'), 'body')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshes.body.state === 'ready', null, { timeout: 15000 })
  await clear('the body')
  // HU9: Shift+S puts the approved picture of the side on view beside the mesh. One slow turn changes it four times, in the
  // order the sides come by, and nothing is written to it in between.
  await run('avatar.meshFront')
  await page.keyboard.press('Shift+S')
  const beside = () => v(() => window.__studio.avatar.beside())
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="avatar-beside"] img')?.naturalWidth > 0, null, { timeout: 5000 })
  await clear('the body beside its picture')
  const room = await v(() => Math.round(document.querySelector('#studio [data-hook="avatar-beside"]').getBoundingClientRect().left - window.__studio.avatar.figure().right))
  assert(room >= 0, 'the mesh stands under its picture: ' + room)
  assert.equal(await run('avatar.meshSpin'), true)
  report.turn = await v(() => new Promise((done) => {
    const fig = document.querySelector('#studio [data-hook="avatar-beside"]'), seen = [window.__studio.avatar.beside().key], end = performance.now() + 60000
    let writes = 0
    const o = new MutationObserver((l) => (writes += l.length))
    o.observe(fig, { subtree: true, childList: true, attributes: true, characterData: true })
    const step = () => {
      const k = window.__studio.avatar.beside().key
      if (k !== seen.at(-1)) seen.push(k)
      if (seen.length < 5 && performance.now() < end) return requestAnimationFrame(step)
      setTimeout(() => (o.disconnect(), done({ seen, writes })), 300)
    }
    step()
  }))
  assert.deepEqual(report.turn.seen, ['front', 'right', 'back', 'left', 'front'].map((s) => 'body-' + s), 'one slow turn: ' + JSON.stringify(report.turn))
  // A picture out, one in, and its name: three writes a change.
  assert(report.turn.writes <= 12, 'the picture is written between two sides: ' + JSON.stringify(report.turn))
  assert.equal(await run('avatar.meshPart', 'head'), 'head')
  await run('avatar.meshFront')
  await page.waitForFunction(() => window.__studio.avatar.beside().key === 'head-front', null, { timeout: 5000 })
  await run('avatar.meshPart', 'body')
  await run('avatar.meshSpin')
  await page.keyboard.press('Shift+S')
  await frames()
  assert.deepEqual(await beside(), { on: false, key: null, side: 'front', shown: false, over: false, mix: 0.5 }, 'a second Shift+S leaves the picture')
  const g0 = (await v(() => window.__studio.avatar.stage())).geometries
  assert.equal(await run('avatar.meshWire'), true)
  await frames()
  const g1 = (await v(() => window.__studio.avatar.stage())).geometries
  assert(g1 > g0, 'Wireframe adds nothing: ' + g0 + ' -> ' + g1)
  assert.equal(await run('avatar.meshWire'), false)
  assert.equal(await run('avatar.meshSpin'), false)
  const stage = await v(() => { const r = document.querySelector('canvas[data-ready]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 3 } })
  await page.mouse.move(stage.x, stage.y)
  await page.mouse.down()
  await page.mouse.move(stage.x + 150, stage.y, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  assert.equal((await early()).front, false, 'the view did not turn')
  assert.equal(await run('avatar.meshSpin'), true)
  assert.equal(await run('avatar.meshFront'), true)
  await page.waitForTimeout(300)
  assert.equal((await early()).front, true, 'Chính diện does not show the front')
  assert.equal(await run('avatar.meshSpin'), true)
  // A locally generated study can borrow the turntable. It may not replace the accepted body.
  const study = path.join(temporary('studio-part-').path, 'candidate')
  const made = await makePart({ version: 1, kind: 'cloth', segments: 48, width: 0.2, thickness: 0.009,
    points: [[0,0,0],[0,-0.2,-0.03],[0.03,-0.45,-0.02]] }, study)
  assert(made.pass)
  const previous = await early()
  const fileChoice = page.waitForEvent('filechooser')
  await page.locator('#studio [data-cmd="avatar.tryPart"]').click()
  await (await fileChoice).setFiles(path.join(study, 'lod1.glb'))
  await page.waitForFunction(() => window.__studio.avatar.early.state().stands?.startsWith('study-'))
  await frames()
  const trying = await early()
  assert.deepEqual(trying.meshes, previous.meshes)
  assert.equal(trying.turntable, 1)
  assert.equal(await run('avatar.meshWire'), true)
  await frames()
  await page.screenshot({ path: path.join(outDir, 'author-part.png') })
  assert.equal(await run('avatar.meshWire'), false)
  assert.equal(await run('avatar.tryPart', 'close'), true)
  await frames()
  const back = await early()
  assert.equal(back.stands, previous.stands)
  assert.equal(back.turntable, 1)
  assert.deepEqual(back.meshes, previous.meshes)
  say('part: candidate with wireframe, returned to the same mesh')
  // Dựng lại thân.
  const regen = run('avatar.ask', { kind: 'regenerate', input: { part: 'body' } })
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
  const regenText = await v(() => document.querySelector('[data-dialog="request"] textarea').value)
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await regen
  await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
  const rid = (await st()).request.id
  assert(/Phần dựng lại: thân/.test(regenText), 'the regenerate input: ' + regenText)
  await agent('begin', rid)
  await refresh()
  const lockedLine = await v(() => document.querySelector('#studio [data-mesh="status"]')?.textContent)
  assert(/Agent đang dựng lại thân/.test(lockedLine), 'the screen does not say the body is remade: ' + lockedLine)
  assert.equal((await early()).readOnly, true, 'steps 1-3 stay writable while the agent works')
  const { head: headBefore, body: { key: bodyBefore } } = (await early()).meshes
  await agent('complete', rid)
  await refresh()
  await page.waitForFunction((k) => window.__studio.avatar.early.state().meshes.body.key !== k && window.__studio.avatar.early.state().meshes.body.state === 'ready', bodyBefore, { timeout: 15000 })
  e = await early()
  assert(e.meshes.head.key === headBefore.key && /\/body\//.test(e.meshes.body.key), 'regenerate changed the wrong part: ' + JSON.stringify(e.meshes))
  assert.equal(await shown('#studio [data-ask="regenerate"][data-part]'), 2)
  assert.equal(await v(() => !!document.querySelector('#studio [data-ask="materials"]')?.disabled), false, 'materials refused with both meshes')
  assert(!/Chỗ cần sửa|ảnh màn hình/.test(regenText), 'a request without words or a picture names them: ' + regenText)

  // ---- HU11: Dựng lại đầu with what to change and a picture of what the user sees ----
  const WORDS = '#studio [data-again="regenerate"] textarea'
  const typed = () => v((sel) => document.querySelector(sel).value, WORDS)
  const say11 = 'Cằm tròn hơn.\nMái ngắn hơn "một chút"'
  assert.equal(await shown('#studio [data-again="regenerate"]'), 1, 'no box for what to change')
  await v(() => {
    const api = window.__studio.avatar.api, send = api.attachRequest
    window.__sent = []
    api.attachRequest = (id, png) => (window.__sent.push({ id, png }), send.call(api, id, png))
    // What lies on the turntable whenever the stage is read for a picture.
    const draw = CanvasRenderingContext2D.prototype.drawImage
    window.__read = []
    CanvasRenderingContext2D.prototype.drawImage = function (from, ...a) {
      if (from.dataset?.ready !== undefined) window.__read.push(window.__studio.avatar.early.state().stands)
      return draw.call(this, from, ...a)
    }
  })
  await page.fill(WORDS, say11)
  await page.click('#studio [data-again="regenerate"] [data-cmd="avatar.redoAttach"]')
  assert.equal(await run('avatar.meshPart', 'head'), 'head')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshes.head.state === 'ready', null, { timeout: 15000 })
  await page.keyboard.press('Shift+S')
  await run('avatar.meshFront')
  await run('avatar.meshSpin')
  await page.waitForFunction(() => window.__studio.avatar.beside().key === 'head-right' && document.querySelector('#studio [data-hook="avatar-beside"] img')?.naturalWidth > 0, null, { timeout: 30000 })
  await axe('what to change, beside the approved picture')
  const askAgain = async () => {
    await page.click('#studio [data-ask="regenerate"][data-part="head"]')
    await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
    return v(() => document.querySelector('[data-dialog="request"] textarea').value)
  }
  const copyIt = async () => {
    await page.click('[data-dialog="request"] [data-act="copy-request"]')
    await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
    await page.waitForSelector('[data-dialog="request"][data-stage="copied"]', { timeout: 5000 })
    return v(() => window.__studio.avatar.api.currentRequest())
  }
  const pressed = (await beside()).key
  const againText = await askAgain()
  assert(againText.includes('Phần dựng lại: đầu\nChỗ cần sửa: ' + say11 + '\nCó kèm ảnh màn hình lúc này.'), 'the words and the picture in the text: ' + againText)
  // The mesh turns on behind the dialog.
  await page.waitForFunction((k) => window.__studio.avatar.beside().key !== k, pressed, { timeout: 30000 })
  let job = await copyIt()
  assert.deepEqual(job.input, { part: 'head', note: say11, attach: true }, 'the input: ' + JSON.stringify(job.input))
  await page.waitForFunction(() => window.__sent.length === 1, null, { timeout: 5000 })
  report.sent = await v(async (key) => {
    const { png, id } = window.__sent[0], pic = await createImageBitmap(png)
    const canvas = document.querySelector('canvas[data-ready]').getBoundingClientRect(), box = document.querySelector('#studio [data-hook="avatar-beside"]').getBoundingClientRect()
    const k = pic.width / canvas.width, at = { x: (box.left - canvas.left) * k, y: (box.top - canvas.top) * k, w: box.width * k, h: box.height * k }
    const g = Object.assign(new OffscreenCanvas(pic.width, pic.height)).getContext('2d', { willReadFrequently: true })
    g.drawImage(pic, 0, 0)
    const inner = [at.x + 4, at.y + 4, at.w - 8, at.h - 8].map(Math.round), there = g.getImageData(...inner).data
    // The stage: how many of its rows left of the picture hold something else than their first pixel.
    const left = g.getImageData(0, 0, Math.round(at.x) - 4, pic.height), W = left.width
    let rows = 0
    for (let y = Math.round(at.y); y < at.y + at.h; y++) { let n = 0; for (let x = 0; x < W; x++) if (Math.abs(left.data[(y * W + x) * 4] - left.data[y * W * 4]) > 40) n++; if (n > 20) rows++ }
    const early = await window.__studio.avatar.api.getEarly(window.__studio.avatar.state().chosen), off = {}
    for (const side of ['front', 'left', 'back', 'right']) {
      const img = await createImageBitmap(await (await fetch(early.images['head-' + side].url)).blob()), fit = Math.min(at.w / img.width, at.h / img.height)
      g.fillStyle = `rgb(${there[0]}, ${there[1]}, ${there[2]})`
      g.fillRect(at.x, at.y, at.w, at.h)
      g.drawImage(img, at.x + (at.w - img.width * fit) / 2, at.y + (at.h - img.height * fit) / 2, img.width * fit, img.height * fit)
      const want = g.getImageData(...inner).data
      let sum = 0
      for (let i = 0; i < want.length; i++) sum += Math.abs(want[i] - there[i])
      off['head-' + side] = +(sum / want.length).toFixed(2)
    }
    return { id, key, width: pic.width, type: png.type, rows, off }
  }, pressed)
  const { off } = report.sent
  assert(report.sent.id === job.id && report.sent.type === 'image/png' && report.sent.width <= 1280 && report.sent.rows > 100, 'the picture sent: ' + JSON.stringify(report.sent))
  assert(off[pressed] < 2 && Object.entries(off).every(([k, n]) => k === pressed || n > off[pressed] + 1), 'the side the user saw is not beside the mesh: ' + JSON.stringify(report.sent))
  await fs.promises.writeFile(path.join(outDir, 'studio-avatar-steps13-sent.png'), Buffer.from(await v(async () => { const b = new Uint8Array(await window.__sent[0].png.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s) }), 'base64'))
  // It fails: the words are still there for the next try.
  await agent('begin', job.id)
  await agent('fail', job.id, 'hết lượt')
  await refresh()
  assert.equal(await typed(), say11, 'a job that failed lost the words')
  await v(() => window.__studio.avatar.api.dismissFailure(window.__studio.avatar.state().request.id))
  await refresh()
  assert.equal(await typed(), say11, 'closing the error lost the words')
  // Taken back before it began, too. Laid over the model, the picture stands beside it in what is sent.
  await run('avatar.meshSpin')
  assert.equal(await run('avatar.over'), true)
  await frames()
  await askAgain()
  job = await copyIt()
  await page.waitForFunction(() => window.__sent.length === 2, null, { timeout: 5000 })
  await page.click('[data-dialog="request"] [data-act="withdraw"]')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  assert.equal(await typed(), say11, 'a withdrawn request lost the words')
  // The mesh came back as it was: still to be changed. Then it is done, and the words with it.
  for (const [keep, left] of [[['head'], say11], [[], '']]) {
    await askAgain()
    job = await copyIt()
    await agent('begin', job.id)
    await agent('complete', job.id, keep)
    await refresh()
    await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
    assert.equal(await typed(), left, keep.length ? 'a job that changed nothing took the words' : 'the words stay after the job is done')
  }
  assert.equal(await run('avatar.takeBack', true), true)
  await frames()
  assert.equal(await typed(), say11, 'taken back, the words are not there again')
  assert.equal(await run('avatar.takeBack', true), true)
  await frames()
  assert.equal(await typed(), '', 'brought back, the words they carried out are still there')
  // Asked while the state from before is looked at: the picture is of the character as it is.
  await page.fill(WORDS, say11)
  await page.waitForFunction(() => window.__studio.avatar.lastJob().can, null, { timeout: 10000 })
  await run('avatar.before', 'other')
  await frames()
  const stands = () => v(() => window.__studio.avatar.early.state().stands), old = await stands()
  await v(() => (window.__read = []))
  await askAgain()
  await page.waitForFunction(() => window.__read.length, null, { timeout: 10000 })
  const read = await v(() => window.__read)
  assert(read.length === 1 && read[0] !== old && read[0] === (await stands()), 'the picture of the state from before went out: ' + JSON.stringify([read, old]))
  job = await copyIt()
  // A failure leaves the words, and so do taking that job back and bringing it back. Another request of the kind, asked from
  // another tab with other words, takes none of them.
  await agent('begin', job.id)
  await agent('fail', job.id, 'hết lượt')
  await v(() => window.__studio.avatar.api.dismissFailure(window.__studio.avatar.state().request?.id ?? ''))
  await refresh()
  for (const what of ['taken back', 'brought back']) {
    assert.equal(await run('avatar.takeBack', true), true)
    await frames()
    assert.equal(await typed(), say11, `a job that failed, ${what}, took the words`)
  }
  const elsewhere = await v(async () => { const a = window.__studio.avatar, { request } = await a.api.requestJob(a.state().chosen, 'regenerate', { input: { part: 'head', note: 'từ thẻ khác' } }); await a.agent.begin(request.id); await a.agent.complete(request.id); return request.id })
  await refresh()
  assert(elsewhere && (await typed()) === say11, 'a request from another tab took the words')
  // The body, asked with the head on view: the picture is of the body.
  assert.equal(await run('avatar.meshPart', 'head'), 'head')
  await frames()
  await v(() => (window.__read = []))
  await page.click('#studio [data-ask="regenerate"][data-part="body"]')
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
  await page.waitForFunction(() => window.__read.length, null, { timeout: 10000 })
  assert.match((await v(() => window.__read))[0], /\/body\//, 'the picture shows the head, and the body was asked for')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  await page.fill(WORDS, '')
  await run('avatar.redoAttach', false)
  await run('avatar.compare')
  await run('avatar.meshPart', 'body')
  await frames()
  say('again: words, picture', JSON.stringify(report.sent))
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps13.png') })
  await axe('mesh check')
  say('mesh: head', e.meshes.head.stats, 'body', e.meshes.body.stats, '· wireframe, turn, front · regenerate body')

  // ---- where the meshes come from (./mesh-source.ts): the agent's scripts, then the user's own files ----
  const own = await v(async () => {
    const api = window.__studio.avatar.api
    const c = await api.createCharacter('Mẫu nguồn')
    const like = await api.getEarly(window.__studio.avatar.state().chosen)
    await api.putSource(c.id, await (await fetch(like.source.url)).blob())
    window.__fbx = await (await fetch(like.candidates.head.url)).blob()
    return c.id
  })
  await refresh()
  assert(await run('avatar.pick', own))
  await loaded()
  await finish((await ask('images')).id)
  await loaded()
  const pane = () =>
    v(() => {
      const p = document.querySelector('#studio [data-pane="mesh-source"]')
      const seen = (sel) => [...document.querySelectorAll(sel)].filter((n) => n.checkVisibility())
      return {
        on: p.checkVisibility() && p.querySelector('[data-source][aria-pressed="true"]').dataset.source,
        says: p.querySelector('[data-hook="mesh-source"]').textContent,
        files: seen('#studio [data-mesh-file]').map((n) => n.textContent),
        ask: seen('#studio [data-ask="models"]').length,
        next: seen('#studio [data-cmd="avatar.toMeshes"]').map((b) => !b.disabled),
      }
    })
  // An FBX dropped on the page is a mesh, never a .charakit to import.
  const drop = (sel, ...names) =>
    v(([sel, names]) => {
      const data = new DataTransfer()
      for (const n of names) data.items.add(new File([window.__fbx], n))
      document.querySelector(sel).dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
    }, [sel, names])
  const filesAre = (names) => page.waitForFunction((n) => [...document.querySelectorAll('#studio [data-mesh-file]')].map((e) => e.textContent).join() === n, names, { timeout: 5000 })
  let from = await pane()
  await drop('#studio [data-ui="avatar-frame"]', 'dau.fbx')
  await page.locator('[data-hook="toast"]').filter({ hasText: 'Chưa nhận tệp FBX: chỉ khi mesh lấy từ tệp của bạn.' }).waitFor({ timeout: 5000 })
  assert(from.on === 'tripo' && /credit/.test(from.says) && from.ask === 1 && !from.next.length && !from.files.length, 'Tripo is the source at first: ' + JSON.stringify(from))
  await page.click('#studio [data-source="agent"]')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshSource === 'agent', null, { timeout: 5000 })
  await frames()
  const scripted = await ask('models')
  await refresh()
  const list = await v(() => [...document.querySelectorAll('#studio [data-hook="request-steps"] li')].map((n) => n.textContent.trim()))
  assert(list.length === 5 && /Đo các ảnh/.test(list[0]) && !/Tripo/.test(list.join()), 'the work list without Tripo: ' + JSON.stringify(list))
  const sourceNow = async () => (await early()).meshSource
  await agent('begin', scripted.id)
  await refresh()
  await leaves('bước Ảnh đang khóa', sourceNow)
  await v((id) => window.__studio.avatar.api.cancelJob(id), scripted.id)
  await refresh()
  await run('avatar.step', 'source')
  await leaves('Ảnh', sourceNow)
  await run('avatar.step', 'images')
  assert(await v(() => window.__studio.history.undo()), 'Ctrl+Z takes the source back')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshSource === 'tripo', null, { timeout: 5000 })
  // The saves take a while, as they do with a real file: the button pressed keeps the keyboard meanwhile and after. What
  // shows only while one runs is looked at with the save held, so a busy machine cannot miss it.
  await v(() => {
    const api = window.__studio.avatar.api
    window.__saves = { done: 0, held: null }
    for (const k of ['patchEarly', 'putModel']) {
      const was = api[k]
      api[k] = async (...a) => {
        await new Promise((r) => setTimeout(r, 300))
        await window.__saves.held
        const d = await was.apply(api, a)
        window.__saves.done++
        return d
      }
    }
  })
  const hold = () => v(() => void (window.__saves.held = new Promise((r) => (window.__saves.release = r))))
  const release = () => v(() => window.__saves.release())
  const holds = (sel) => v((s) => document.activeElement === document.querySelector(s), sel)
  // The buttons are drawn again a moment after Ctrl+Z: a key pressed between two drawings lands on the page.
  const press = async (sel) => {
    for (let i = 0; i < 20; i++) {
      await page.focus(sel)
      await frames()
      if (await holds(sel)) break
    }
    await page.keyboard.press('Enter')
  }
  await press('#studio [data-source="file"]')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshSource === 'file', null, { timeout: 5000 })
  await frames()
  assert(await holds('#studio [data-source="file"]'), 'the choice pressed lost the keyboard')
  from = await pane()
  assert(from.on === 'file' && !from.ask && from.next.length === 1 && !from.next[0] && from.files.join() === 'Chưa chọn,Chưa chọn', 'my files: ' + JSON.stringify(from))
  await axe('images, my files')
  const give = (part, name, bad) => v(([part, name, bad]) => window.__studio.commands.run('avatar.meshFile', { part, file: new File([bad ? 'xin chào' : window.__fbx], name) }), [part, name, bad])
  assert.equal(await give('head', 'a.obj', true), false)
  assert(/Không dùng được tệp này cho đầu: Tệp này không đọc được/.test(await lastLog()), 'a file that is no FBX: ' + (await lastLog()))
  await hold()
  const given = give('head', 'dau.fbx')
  await filesAre('Đang đọc tệp…,Chưa chọn')
  await release()
  assert.equal(await given, true)
  assert.equal(await enabled('avatar.toMeshes'), false, 'on with one file')
  assert.equal(await give('body', 'than.fbx'), true)
  await frames()
  from = await pane()
  assert(from.files.join() === 'dau.fbx,than.fbx' && from.next[0], 'both files: ' + JSON.stringify(from))
  await drop('#studio [data-mesh-file="body"]', 'than-moi.fbx')
  await filesAre('dau.fbx,than-moi.fbx')
  await drop('#studio [data-ui="avatar-frame"]', 'than.fbx', 'dau.fbx')
  await page.locator('[role="alertdialog"]', { hasText: 'than.fbx là đầu hay thân?' }).getByRole('button', { name: 'Thân' }).click()
  await filesAre('dau.fbx,than.fbx')
  // Another source and back: the two files are there again, the head turned as it was (once more below).
  assert(await run('avatar.meshTurn', 'head'))
  assert.equal(await run('avatar.meshSource', 'agent'), 'agent')
  assert(await v(() => window.__studio.history.undo()), 'Ctrl+Z takes my files back')
  await page.waitForFunction(() => window.__studio.avatar.early.state().meshSource === 'file', null, { timeout: 5000 })
  await filesAre('dau.fbx,than.fbx')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-mesh-source.png') })
  await page.keyboard.press('Shift+Y')
  await page.waitForFunction(() => window.__studio.avatar.state().place === 'candidates' && window.__studio.avatar.early.state().meshes?.head.state === 'ready', null, { timeout: 15000 })
  await frames()
  const mineNow = await v(() => ({
    own: [...document.querySelectorAll('#studio [data-hook="mesh-change"], #studio [data-hook="mesh-turn"]')].filter((n) => n.checkVisibility()).map((n) => n.textContent),
    regen: [...document.querySelectorAll('#studio [data-ask="regenerate"][data-part]')].filter((n) => n.checkVisibility()).length,
  }))
  assert.deepEqual(mineNow, { own: ['Đổi FBX đầu', 'Xoay 90°'], regen: 0 }, 'Kiểm mesh with my files')
  await leaves('bước Ảnh đã qua', sourceNow)
  const key0 = (await early()).meshes.head.key
  await press('#studio [data-hook="mesh-turn"][data-part="head"]')
  await page.waitForFunction((k) => { const m = window.__studio.avatar.early.state().meshes.head; return m.key !== k && m.state === 'ready' }, key0, { timeout: 15000 })
  assert(/@0,0,180$/.test((await early()).meshes.head.key), 'the head is turned: ' + (await early()).meshes.head.key)
  assert(await holds('#studio [data-hook="mesh-turn"][data-part="head"]'), 'the turn button lost the keyboard: a second press turns nothing')
  // A turn is judged from the front, and Ctrl+Z takes it back, on the part it turned; a press meanwhile waits its turn.
  const seen = async () => { const { part, spin, front } = await early(); return { part, spin, front } }
  const turnedTo = (deg) => page.waitForFunction((k) => { const m = window.__studio.avatar.early.state().meshes.head; return m.key.endsWith(k) && m.state === 'ready' }, '@0,0,' + deg, { timeout: 15000 })
  assert.deepEqual(await seen(), { part: 'head', spin: false, front: true }, 'after a turn the mesh does not stand still with its front to the camera')
  await run('avatar.meshPart', 'body')
  await run('avatar.meshSpin')
  await v(() => document.activeElement.blur())
  await page.keyboard.press('Control+z')
  await turnedTo(90)
  assert.deepEqual(await seen(), { part: 'head', spin: false, front: true }, 'Ctrl+Z does not show what it turned back')
  // One quarter forward, then three more back round: four saves, in that order.
  const saves = await v(() => window.__saves.done)
  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+z')
  await page.waitForFunction((n) => window.__saves.done === n, saves + 4, { timeout: 15000 })
  await turnedTo(90)
  await page.keyboard.press('Control+Shift+z')
  await turnedTo(180)
  await page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'avatar.meshFile').enabled, null, { timeout: 5000 })
  // Another file for the head: Ctrl+Z gives back the one before, turned as it was, and Ctrl+Shift+Z this one.
  assert.equal(await give('head', 'dau-khac.fbx'), true)
  await turnedTo(0)
  const headFile = async () => [...(await v((id) => window.__studio.avatar.api.getEarly(id).then(({ candidates: { head } }) => [head.name, head.orientation[2]]), own)), (await early()).part]
  await run('avatar.meshPart', 'body')
  await v(() => document.activeElement.blur())
  await page.keyboard.press('Control+z')
  await turnedTo(180)
  report.replaced = [await headFile()]
  await page.keyboard.press('Control+Shift+z')
  await turnedTo(0)
  report.replaced.push(await headFile())
  assert.deepEqual(report.replaced, [['dau.fbx', 180, 'head'], ['dau-khac.fbx', 0, 'head']], 'a mesh file replaced cannot be taken back')
  await axe('mesh check, my files')
  await finish((await ask('materials')).id)
  assert.equal((await st()).place, 'proportion', 'my files reach Tỉ lệ')
  await v((id) => window.__studio.avatar.api.deleteCharacter(id), own)
  await refresh()
  assert(await run('avatar.pick', a.id))
  await loaded()
  say('mesh source: Tripo, the agent (its own work list), undo, my files (refused, two given, dropped, back after another source, on, turned) → Tỉ lệ')

  // ---- read-only while looking back ----
  assert(await run('avatar.step', 'images'))
  await frames()
  assert.equal((await early()).readOnly, true)
  await run('avatar.image', 'head-front')
  await frames()
  await measure()
  assert.equal(await enabled('avatar.markTool'), false, 'marks can be made while looking back')
  assert.equal(await shown('#studio [data-hook="avatar-art"] + *, #studio [aria-label="Công cụ đánh dấu"]'), 0, 'the marking tools show while looking back')
  const n0 = (await early()).marks.length
  await page.mouse.click(...at(0.5, 0.5))
  assert.equal((await early()).marks.length, n0, 'a mark was made while looking back')
  await run('avatar.imageBack')

  // ---- gpu and idle ----
  const mem = () => v(() => ({ ...window.__studio.perf.memory(), spot: window.__studio.avatar.stage() }))
  const round = async () => {
    for (const p of ['source', 'images', 'candidates']) {
      await run('avatar.step', p)
      await page.waitForTimeout(150)
    }
    await page.waitForFunction(() => window.__studio.avatar.early.state().meshes?.head.state === 'ready', null, { timeout: 15000 })
    await frames()
  }
  await round()
  const m0 = await mem()
  for (let i = 0; i < 3; i++) await round()
  const m1 = await mem()
  report.memory = { before: m0, after: m1 }
  assert.equal(m1.geometries, m0.geometries, 'geometries grew going through steps 1-3')
  assert.equal(m1.textures, m0.textures, 'textures grew going through steps 1-3')
  const gl = await v(() => window.__gl.length)
  report.webgl = { before: glBefore, after: gl }
  assert.equal(gl, glBefore, 'steps 1-3 made a WebGL context')
  const idle = async (p) => {
    await run('avatar.step', p)
    await page.waitForTimeout(500)
    return v(() => new Promise((done) => {
      let n = 0
      const o = new MutationObserver((l) => (n += l.filter((r) => r.type === 'childList' && r.target.closest?.('[data-ui="browser"], [data-ui="inspector"], [data-ui="dock"], [data-ui="avatar-steps"], [data-ui="avatar-frame"]')).length))
      o.observe(document.querySelector('#studio'), { subtree: true, childList: true })
      setTimeout(() => (o.disconnect(), done(n)), 4500)
    }))
  }
  report.idle = { images: await idle('images'), candidates: await idle('candidates') }
  say('gpu: geometries', m0.geometries, '->', m1.geometries, '· textures', m0.textures, '->', m1.textures, '· contexts', glBefore, '->', gl, '· idle childList', JSON.stringify(report.idle))
  assert.deepEqual(report.idle, { images: 0, candidates: 0 }, 'an idle step writes the DOM')
  await v(() => window.__studio.ui.show('ws:sfx'))

  // ---- in English: the mesh on view and a count of one say it as English does ----
  const english = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })).newPage()
  await english.goto(demoURL(base + '?ws=charakuru&avatars=mock'))
  await english.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  report.english = await english.evaluate(async () => {
    const s = window.__studio, wait = () => new Promise((r) => setTimeout(r, 400))
    await s.ready
    await s.avatar.refresh()
    const [keep, ...rest] = s.avatar.state().characters.toSorted((a, b) => (b.place === 'candidates') - (a.place === 'candidates'))
    for (const c of rest) await s.commands.run('avatar.pick', c.id), await s.commands.run('avatar.delete', true)
    for (await s.commands.run('avatar.pick', keep.id); s.avatar.early.state().meshes?.head.state !== 'ready'; ) await wait()
    await wait()
    const title = () => document.querySelector('#studio [data-pane="candidates"] h4').textContent
    const head = title()
    await s.commands.run('avatar.meshPart', 'body')
    await wait()
    return { place: keep.place, titles: [head, title()], count: document.querySelector('#studio [data-pane="workshop"] [aria-live]').textContent }
  })
  assert.deepEqual(report.english, { place: 'candidates', titles: ['Head mesh', 'Body mesh'], count: '1 character' }, 'the words in English')
  await english.close()
  await page.close()
  assert.deepEqual(errors, [], 'page errors')
} finally {
  fs.writeFileSync(path.join(outDir, 'studio-avatar-steps13.json'), JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
say('passed ->', path.join(outDir, 'studio-avatar-steps13.json'))
