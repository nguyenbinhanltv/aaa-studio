// Studio upgrade U4.4, scoped undo (apps/studio/ui/history.ts, apps/studio/studio.ts's history.undo and history.redo),
// on a build served by vite preview (headless, muted, port 14319) with the workshop's in-browser mock. Checks:
//   field     Đặc điểm cần giữ saved in Xưởng nhân vật is a step of that workspace and character only (rows())
//   nhân vật  Ctrl+Z in Nhân vật takes back Nhân vật's stage step and then cannot undo the workshop field: it stays
//             saved, history.undo() answers false, and the message says where the step waits ("1 bước ở Xưởng nhân
//             vật"); the top bar's Hoàn tác is off with that title
//   newer     a newer workshop step left by Ctrl+Z in Nhân vật is named in the message ("giữ nguyên 1 bước ở …")
//   item      a stage step of Nhân vật follows the workspace onto another item
//   character another character of the workshop cannot undo the first one's field; the message names that character
//   redo      back on the first character, Ctrl+Z undoes its two steps in order; an edit in Nhân vật leaves its redo,
//             and Ctrl+Shift+Z there gives the field back
//   english   the count of the steps elsewhere: "1 step", "2 steps"
//   message   two deletes, each with a message and its Hoàn tác: Ctrl+Z takes the last one back and its message with it,
//             the other message stays and its button still brings its character back
//   refused   Ctrl+Shift+Z of a delete, or Ctrl+Z of a field or of the marks on an image, that the server refuses says
//             only that, and the step stays with what it changed
// Writes <buildDir>/studio-undo.json.
//   node tests/studio-undo.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-undo.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-undo]', ...a)
const report = {}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14319, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + '?ws=character&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(600)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const list = () => v(() => window.__studio.history.list())
  const ground = () => v(() => window.__studio.arena().key)
  // The newest message's words, cleared before each press so a message is the press's own.
  const clearToasts = () => v(() => document.querySelectorAll('[data-hook="toast"]').forEach((n) => n.remove()))
  const lastToast = () => v(() => [...document.querySelectorAll('[data-hook="toast"] span')].at(-1)?.textContent ?? '')
  const key = async (k) => {
    await v(() => document.activeElement?.blur())
    await clearToasts()
    await page.keyboard.press(k)
    await page.waitForTimeout(250)
    return lastToast()
  }
  const ws = async (id) => {
    await v((i) => window.__studio.ui.show(i), 'ws:' + id)
    await page.waitForTimeout(300)
    await frames()
  }

  // ---- field ----
  await ws('charakuru')
  await page.waitForFunction(() => window.__studio.avatar.state().loaded && window.__studio.avatar.state().chosen, null, { timeout: 15000 })
  const byName = async (name) => (await st()).characters.find((c) => c.name === name)
  const a = await byName('Nhân vật mẫu A'),
    b = await byName('Nhân vật mẫu B')
  assert(a && b, 'the mock characters A and B')
  await run('avatar.pick', a.id)
  await v(() => window.__studio.ui.show('tab:step'))
  await page.waitForTimeout(200)
  const features = () => v((id) => window.__studio.avatar.api.getEarly(id).then((e) => e.features), a.id)
  const setFeatures = async (text) => {
    await v((t) => { const e = document.querySelector('#studio [data-field="features"]'); e.value = t; e.dispatchEvent(new Event('change')) }, text)
    await page.waitForFunction((t) => window.__studio.history.list().undo.at(-1) === 'Đặc điểm cần giữ' && document.querySelector('#studio [data-field="features"]').value === t, text, { timeout: 5000 })
    await page.waitForTimeout(150)
  }
  const start = await features()
  await setFeatures('Tóc bạc')
  assert.equal(await features(), 'Tóc bạc', 'the field is not saved')
  const row = (await v(() => window.__studio.history.rows())).undo.at(-1)
  report.field = row
  assert.deepEqual([row.label, row.ws, row.item, row.by, row.here, row.project], ['Đặc điểm cần giữ', 'charakuru', a.id, 'item', true, 'harbour'], 'the workshop step\'s scope: ' + JSON.stringify(row))
  say('field: saved, a step of', row.ws, row.item)

  // ---- nhân vật ----
  await ws('character')
  assert(!(await list()).undo.includes('Đặc điểm cần giữ'), 'Nhân vật lists the workshop step')
  const g0 = await ground()
  await run('arena.ground')
  const g1 = await ground()
  assert.notEqual(g1, g0, 'arena.ground did not change the stage')
  const t1 = await key('Control+z')
  assert.equal(await ground(), g0, 'Ctrl+Z in Nhân vật did not take the stage back')
  assert(/^Đã hoàn tác: Sân /.test(t1) && !/giữ nguyên/.test(t1), 'the message of an undo with nothing newer elsewhere: ' + t1)
  const t2 = await key('Control+z')
  await page.waitForTimeout(200)
  const button = await v(() => { const b = document.querySelector('#studio [data-cmd="history.undo"]'); return { disabled: b.disabled, title: b.title } })
  report.nhanVat = { first: t1, second: t2, button, features: await features(), api: await v(() => window.__studio.history.undo()) }
  say('nhân vật:', JSON.stringify(report.nhanVat))
  assert.equal(report.nhanVat.features, 'Tóc bạc', 'Ctrl+Z in Nhân vật undid a field of Xưởng nhân vật')
  assert.equal(report.nhanVat.api, false, '__studio.history.undo() in Nhân vật reached the workshop step')
  assert.equal(t2, 'Ở đây không còn gì để hoàn tác: 1 bước ở Xưởng nhân vật', 'the notice with nothing here')
  assert(button.disabled && button.title === 'Ở đây không còn gì để hoàn tác (1 bước ở Xưởng nhân vật)', 'the top bar\'s Hoàn tác: ' + JSON.stringify(button))

  // ---- newer ----
  await run('arena.ground')
  await ws('charakuru')
  await run('avatar.pick', a.id)
  await setFeatures('Mắt xanh')
  await ws('character')
  const t3 = await key('Control+z')
  report.newer = t3
  assert.equal(await ground(), g0, 'Ctrl+Z did not take the second stage step back')
  assert(/^Đã hoàn tác: Sân .+ · giữ nguyên 1 bước ở Xưởng nhân vật$/.test(t3), 'the message names the newer workshop step: ' + t3)
  assert.equal(await features(), 'Mắt xanh')

  // ---- item ----
  await run('arena.ground')
  const other = await v(() => window.__studio.ui.workspace().items.includes('weapon') && window.__studio.snapshot().item)
  await v(() => window.__studio.choose('w:boathook'))
  await page.waitForTimeout(1200)
  const onItem = await v(() => window.__studio.snapshot().item)
  const t4 = await key('Control+z')
  report.item = { from: other, to: onItem, message: t4 }
  assert(onItem !== other, 'the item did not change: ' + JSON.stringify(report.item))
  assert.equal(await ground(), g0, 'a stage step did not follow the workspace onto another item')

  // ---- character ----
  await ws('charakuru')
  await run('avatar.pick', b.id)
  await page.waitForTimeout(300)
  assert.deepEqual((await list()).undo, [], 'character B lists A\'s steps')
  const t5 = await key('Control+z')
  report.character = t5
  assert.equal(await features(), 'Mắt xanh', 'character B undid A\'s field')
  assert.equal(t5, 'Ở đây không còn gì để hoàn tác: 2 bước ở Nhân vật mẫu A', 'the notice names the other character')

  // ---- redo ----
  await run('avatar.pick', a.id)
  await page.waitForTimeout(300)
  await key('Control+z')
  assert.equal(await features(), 'Tóc bạc', 'Ctrl+Z on A: the newer field first')
  await key('Control+z')
  assert.equal(await features(), start, 'Ctrl+Z on A: then the first one')
  await ws('character')
  await run('arena.ground')
  await ws('charakuru')
  await run('avatar.pick', a.id)
  await page.waitForTimeout(300)
  report.redo = await list()
  assert.deepEqual(report.redo.redo, ['Mắt xanh', 'Tóc bạc'].map(() => 'Đặc điểm cần giữ'), 'an edit in Nhân vật cleared the workshop\'s redo: ' + JSON.stringify(report.redo))
  const t6 = await key('Control+Shift+z')
  assert.equal(await features(), 'Tóc bạc', 'Ctrl+Shift+Z did not give the field back')
  assert.equal(t6, 'Đã làm lại: Đặc điểm cần giữ', 'the redo message: ' + t6)
  // Leave the stage as it was.
  await ws('character')
  await key('Control+z')
  say('newer, item, character, redo: ok')

  // ---- a field the server refuses: only that is said, and the step stays ----
  await ws('charakuru')
  await run('avatar.pick', a.id)
  await v(() => window.__studio.ui.show('tab:step'))
  await setFeatures('Áo choàng trắng')
  await v(() => { const api = window.__studio.avatar.api; window.__patch = api.patchEarly; api.patchEarly = () => Promise.reject(new Error('no')) })
  await key('Control+z')
  const told = await v(() => [...document.querySelectorAll('[data-hook="toast"] span')].map((n) => n.textContent))
  report.refusedField = { told, value: await features(), undo: (await list()).undo.at(-1) }
  assert(told.length === 1 && told[0].startsWith('Không lưu được đặc điểm') && report.refusedField.value === 'Áo choàng trắng' && report.refusedField.undo === 'Đặc điểm cần giữ', 'a refused field: ' + JSON.stringify(report.refusedField))
  await v(() => (window.__studio.avatar.api.patchEarly = window.__patch))
  assert.equal(await key('Control+z'), 'Đã hoàn tác: Đặc điểm cần giữ', 'the same step once the server takes it')
  assert.notEqual(await features(), 'Áo choàng trắng')

  // ---- the marks on an image are saved a moment later: the same, for one step and for two at once ----
  const marked = await v(async (id) => { const c = await window.__studio.avatar.api.remake(id, 'images', true, 'Bản có dấu'); await window.__studio.avatar.refresh(); return c.id }, b.id)
  await run('avatar.pick', marked)
  await page.waitForFunction(() => window.__studio.avatar.early.state().images.length === 8, null, { timeout: 10000 })
  await run('avatar.image', 'head-front')
  await run('avatar.whole')
  await page.locator(`#studio textarea[data-note]`).fill('Mắt xanh')
  await v(() => document.activeElement.blur())
  await v(() => window.__studio.avatar.early.flush())
  const steps = ['Làm lại cả ảnh', 'Ghi chú của dấu']
  assert.deepEqual((await list()).undo, steps, 'the two changes of the marks')
  await v(() => { const api = window.__studio.avatar.api; api.patchEarly = () => Promise.reject(new Error('no')) })
  report.refusedMarks = []
  for (const presses of [1, 2]) {
    await clearToasts()
    for (let i = 0; i < presses; i++) await page.keyboard.press('Control+z')
    await page.waitForTimeout(900)
    report.refusedMarks.push({ told: await v(() => [...document.querySelectorAll('[data-hook="toast"] span')].map((n) => n.textContent)), notes: await v(() => window.__studio.avatar.early.state().marks.map((m) => m.note)), list: await list() })
  }
  for (const r of report.refusedMarks) assert(r.told.length === 1 && r.told[0].startsWith('Không lưu được dấu') && r.notes.join() === 'Mắt xanh' && r.list.undo.join() === steps.join() && !r.list.redo.length, 'refused marks: ' + JSON.stringify(r))
  await v(() => (window.__studio.avatar.api.patchEarly = window.__patch))
  await key('Control+z')
  await page.waitForFunction(() => document.querySelector('[data-hook="toast"] span')?.textContent === 'Đã hoàn tác: Ghi chú của dấu', null, { timeout: 5000 })
  assert.deepEqual(await v((id) => window.__studio.avatar.api.getEarly(id).then((e) => e.marks.items.map((m) => m.note)), marked), [''], 'the note is undone in the store too')
  await run('avatar.pick', a.id)

  // ---- message ----
  await ws('charakuru')
  await clearToasts()
  for (const c of [a, b]) {
    await run('avatar.pick', c.id)
    await run('avatar.delete', true)
  }
  const messages = () => v(() => [...document.querySelectorAll('[data-hook="toast"]')].map((n) => [n.querySelector('span').textContent, n.querySelector('button')?.textContent ?? '']))
  const names = async () => (await st()).characters.map((c) => c.name)
  report.message = { deleted: await messages() }
  assert.deepEqual(report.message.deleted, [['Đã xóa Nhân vật mẫu A', 'Hoàn tác'], ['Đã xóa Nhân vật mẫu B', 'Hoàn tác']], 'the two messages: ' + JSON.stringify(report.message))
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await page.waitForFunction((n) => window.__studio.avatar.state().characters.some((c) => c.name === n), b.name, { timeout: 5000 })
  report.message.undone = await messages()
  assert.deepEqual(report.message.undone, [['Đã xóa Nhân vật mẫu A', 'Hoàn tác'], ['Đã hoàn tác: Xóa Nhân vật mẫu B', '']], 'a message whose step was undone with Ctrl+Z stays: ' + JSON.stringify(report.message.undone))
  await page.locator('[data-hook="toast"] button').click()
  await page.waitForFunction((n) => window.__studio.avatar.state().characters.some((c) => c.name === n), a.name, { timeout: 5000 })
  report.message.back = await names()
  assert.deepEqual((await messages()).map((m) => m[1]), [''], 'a button is left: ' + JSON.stringify(await messages()))
  say('message:', JSON.stringify(report.message))

  // ---- refused ----
  const redo = (await list()).redo
  assert.equal(redo.at(-1), 'Xóa Nhân vật mẫu A', 'the step to do again: ' + JSON.stringify(redo))
  await v(() => { const api = window.__studio.avatar.api; window.__delete = api.deleteCharacter; api.deleteCharacter = () => Promise.reject(new Error('no')) })
  const refused = async () => { await key('Control+Shift+z'); return (await messages()).map((m) => m[0]) }
  report.refused = { said: await refused(), redo: (await list()).redo }
  assert(report.refused.said.length === 1 && /^Không xóa được: /.test(report.refused.said[0]), 'a refused step says it was done too: ' + JSON.stringify(report.refused))
  assert.deepEqual(report.refused.redo, redo, 'a refused step is gone')
  await v(() => (window.__studio.avatar.api.deleteCharacter = window.__delete))
  assert.deepEqual(await refused(), ['Đã làm lại: Xóa Nhân vật mẫu A'], 'the same step once the server takes it')
  assert(!(await names()).includes(a.name))
  say('refused:', JSON.stringify(report.refused))

  // ---- english ----
  const english = await browser.newPage({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })
  english.on('pageerror', (e) => errors.push(e.message))
  await english.goto(demoURL(base + '?ws=charakuru&avatars=mock'))
  await english.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await english.evaluate(() => window.__studio.ready)
  await english.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
  report.english = []
  for (const text of ['Silver hair', 'Blue eyes']) {
    await english.evaluate(async ([t, n]) => {
      const st = window.__studio
      st.ui.show('ws:charakuru')
      await st.commands.run('avatar.pick', st.avatar.state().characters.find((c) => c.place === 'source').id)
      const e = document.querySelector('#studio [data-field="features"]')
      e.value = t
      e.dispatchEvent(new Event('change'))
      while (st.history.list().undo.length < n) await new Promise((r) => setTimeout(r, 50))
      st.ui.show('ws:character')
    }, [text, report.english.length + 1])
    await english.waitForTimeout(600)
    report.english.push(await english.evaluate(() => document.querySelector('#studio [data-cmd="history.undo"]').title))
  }
  assert.deepEqual(report.english, ['Nothing left to undo here (1 step in Character workshop)', 'Nothing left to undo here (2 steps in Character workshop)'], 'the count in English: ' + JSON.stringify(report.english))
  await english.close()

  assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '))
  report.ok = true
} finally {
  fs.writeFileSync(path.join(outDir, 'studio-undo.json'), JSON.stringify({ ...report, errors }, null, 2))
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
say('ok')
