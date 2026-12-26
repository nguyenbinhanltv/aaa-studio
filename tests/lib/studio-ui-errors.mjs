// Studio upgrade U1.1 and U1.3 (docs/planning/studio-upgrade.md): the `errors` part of tests/studio-ui.mjs
// (node tests/studio-ui.mjs <buildDir> errors), at 1366x768.
// U1.3, messages (apps/studio/toast.ts): the live region section[data-ui="toasts"] (aria-live polite, "Thông báo") is
//   in the page before any message and stays the same element; durations by length (4 s short, 60 ms a character,
//   12 s at most, 8 s for an error or an action); the timers pause while the pointer is over the stack and while the
//   focus is in it, and go on after; a plain message never pushes out one with an action; with the Ctrl+K palette open
//   the region is not inert and an action button can be pressed; axe-core (wcag2a/aa, 2.1, 2.2 aa) finds 0 serious or
//   critical problems with a plain, an error and an action message showing.
//   HU1: with two buttons a message is one with an action in each of these: held while the focus goes from one button to
//   the other, closed by either, one of the three, pushed out by no plain one, gone once the step it is about is undone.
// U1.1, the error channel (apps/studio/ui/errors.ts): a forced throw in a command run from a top-bar button and from
//   its key (Ctrl+K), in an effect (the effect beside it still runs), and in a restore part each show an error message
//   (role=alert) naming where, with "Chép chi tiết" that copies where, the message and the stack; a part restore() only
//   refuses is named in a plain message; an unhandled rejection shows "Có lỗi: …". The forced errors still reach the
//   page as uncaught errors (the console and the tests see them), and no other page error happens.
// Writes <buildDir>/studio-ui-errors.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const REGION = 'section[data-ui="toasts"]'

export async function errors({ open, outDir }) {
  const report = {}
  const page = await open(1366, 768)
  const seen = []
  page.on('pageerror', (e) => seen.push(e.message))
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  /** The messages showing: text without the button, role, action label, data-ms. */
  const toasts = () =>
    ev((sel) => [...document.querySelectorAll(sel + ' [data-hook="toast"]')].map((t) => ({ text: t.querySelector('span').textContent, role: t.getAttribute('role'), action: t.querySelector('button')?.textContent ?? null, ms: +t.dataset.ms })), REGION)
  const find = async (start) => (await toasts()).find((t) => t.text.startsWith(start)) ?? null
  /** Wait until the stack is empty (each part starts from no message). */
  const drain = () => page.waitForFunction((sel) => !document.querySelector(sel + ' [data-hook="toast"]'), REGION, { timeout: 20000 })

  // ---- U1.3: one persistent live region ----
  report.region = await ev((sel) => {
    const r = document.querySelector(sel)
    window.__region = r
    return r && { live: r.getAttribute('aria-live'), label: r.getAttribute('aria-label'), messages: r.children.length, inStudio: !!r.closest('#studio') }
  }, REGION)
  assert.deepEqual(report.region, { live: 'polite', label: 'Thông báo', messages: 0, inStudio: false }, 'the live region before any message: ' + JSON.stringify(report.region))

  // ---- U1.3: durations by length ----
  const long = 'Một câu thông báo dài để đo thời gian: ' + 'chữ '.repeat(15)
  await ev((t) => {
    const s = window.__studio
    s.toast('Đã lưu.')
    s.toast(t)
    s.toast('Hỏng.', { error: true })
    s.toast('Đã xóa.', { action: 'Hoàn tác' })
  }, long)
  const d = await toasts()
  report.durations = d.map((t) => [t.text.length, t.role, t.action, t.ms])
  const expectLong = Math.min(12000, 1500 + 60 * long.length)
  // Four messages: the plain "Đã lưu." went for the fourth (the action stays).
  assert.deepEqual(
    d.map((t) => [t.text, t.ms]),
    [[long, expectLong], ['Hỏng.', 8000], ['Đã xóa.', 8000]],
    'durations: ' + JSON.stringify(report.durations),
  )
  assert.equal(d.find((t) => t.text === 'Hỏng.').role, 'alert', 'an error is not role=alert')
  assert.equal(d.find((t) => t.text === 'Đã xóa.').role, null, 'a message that is not an error has a live role of its own inside the live region')
  await ev(() => window.__studio.toast('x'.repeat(400), { ms: 600 }))
  assert.equal(await ev((sel) => +[...document.querySelectorAll(sel + ' [data-hook="toast"]')].at(-1)?.dataset.ms, REGION), 600, 'ms given is kept')
  await drain()

  // ---- U1.3: axe with a plain, an error and an action message showing ----
  await page.addScriptTag({ path: AXE })
  await ev(() => {
    const s = window.__studio
    s.toast('Một lỗi để thử.', { error: true, ms: 8000 })
    s.toast('Đã xóa một thứ.', { action: 'Hoàn tác', ms: 8000 })
    s.toast('Một thông báo thường.', { ms: 8000 })
  })
  assert.equal((await toasts()).length, 3, 'three messages for axe')
  report.axe = await ev(async (tags) => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } })
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 4) }))
  }, TAGS)
  assert.deepEqual(report.axe, [], 'axe with messages showing: ' + JSON.stringify(report.axe))
  report.same = await ev((sel) => document.querySelector(sel) === window.__region, REGION)
  assert(report.same, 'the live region was replaced')
  await drain()

  // ---- U1.3: timers pause on hover ----
  await ev(() => window.__studio.toast('Dừng khi rê chuột.', { ms: 1200 }))
  await page.hover(REGION + ' [data-hook="toast"]')
  await wait(2200)
  report.hover = { held: !!(await find('Dừng khi rê chuột.')), paused: await ev((sel) => document.querySelector(sel).hasAttribute('data-paused'), REGION) }
  await page.mouse.move(683, 700)
  await wait(200)
  report.hover.after = await ev((sel) => document.querySelector(sel).hasAttribute('data-paused'), REGION)
  await wait(1900)
  report.hover.gone = !(await find('Dừng khi rê chuột.'))
  assert.deepEqual(report.hover, { held: true, paused: true, after: false, gone: true }, 'hover pause: ' + JSON.stringify(report.hover))

  // ---- U1.3: timers pause while the focus is in the stack ----
  await ev(() => window.__studio.toast('Dừng khi có focus.', { action: 'Hoàn tác', ms: 1200 }))
  await ev((sel) => document.querySelector(sel + ' [data-hook="toast"] button').focus(), REGION)
  await wait(2200)
  report.focus = { held: !!(await find('Dừng khi có focus.')) }
  await ev(() => document.activeElement.blur())
  await wait(2100)
  report.focus.gone = !(await find('Dừng khi có focus.'))
  assert.deepEqual(report.focus, { held: true, gone: true }, 'focus pause: ' + JSON.stringify(report.focus))

  // ---- The same words twice are one message, anew; with an action each has its own, but for an error (HU1) ----
  const said = (words, action, error) => ev(([words, action, error]) => {
    const s = window.__studio, all = () => [...document.querySelectorAll('[data-hook="toast"]')]
    s.toast(words, { action, error, ms: 2500 })
    const first = all().at(-1)
    s.toast(words, { action, error, ms: 2500 })
    return { shown: all().length, anew: !first.isConnected }
  }, [words, action, error])
  report.twice = { plain: await said('Bị từ chối.') }
  await drain()
  report.twice.action = await said('Đã xóa.', 'Hoàn tác')
  await drain()
  report.twice.error = await said('Không tải được.', 'Thử lại', true)
  assert.deepEqual(report.twice, { plain: { shown: 1, anew: true }, action: { shown: 2, anew: false }, error: { shown: 1, anew: true } }, 'the same words twice: ' + JSON.stringify(report.twice))
  await drain()
  // Who is on its button when it comes again stays on that button.
  report.twice.focus = await ev(async () => {
    const say = () => window.__studio.toast('Không tải được.', { action: ['Thử lại', 'Tải lại trang'], error: true, ms: 2500 })
    say()
    const old = [...document.querySelectorAll('[data-hook="toast"] button')].at(-1)
    old.focus()
    say()
    const now = document.activeElement
    const kept = { button: now.textContent, anew: now !== old, waits: !!now.closest('[data-paused]') }
    now.blur()
    return kept
  })
  assert.deepEqual(report.twice.focus, { button: 'Tải lại trang', anew: true, waits: true }, 'the focus in a message that comes again')
  await drain()

  // ---- HU1: two buttons, one message ----
  const PAIR = ['Thử lại', 'Tải lại trang']
  const pair = (words, o) => ev(([words, o]) => window.__studio.toast(words, o), [words, { action: PAIR, ...o }])
  const press = (words, name) => page.locator(REGION + ' [data-hook="toast"]', { hasText: words }).getByRole('button', { name })
  await pair('Hai nút.', { error: true })
  report.pair = { buttons: await page.locator(REGION + ' [data-hook="toast"] button').allTextContents(), ms: (await find('Hai nút.')).ms }
  report.pair.axe = await ev(async (tags) => (await window.axe.run(document, { runOnly: { type: 'tag', values: tags } })).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), TAGS)
  await press('Hai nút.', PAIR[0]).click()
  report.pair.first = !(await find('Hai nút.'))
  await pair('Hai nút.', { error: true, ms: 1200 })
  await press('Hai nút.', PAIR[0]).focus()
  await page.keyboard.press('Tab')
  await wait(2200)
  report.pair.focus = await ev(() => document.activeElement.textContent)
  await page.keyboard.press('Enter')
  report.pair.second = !(await find('Hai nút.'))
  report.pair.paused = await ev((sel) => document.querySelector(sel).hasAttribute('data-paused'), REGION)
  assert.deepEqual(report.pair, { buttons: PAIR, ms: 8000, axe: [], first: true, focus: PAIR[1], second: true, paused: false }, 'two buttons: ' + JSON.stringify(report.pair))
  await page.mouse.move(683, 700)
  await pair('Hai nút.', { ms: 3000 })
  await ev(() => { for (let i = 1; i <= 5; i++) window.__studio.toast('Thường ' + i, { ms: 3000 }) })
  report.pair.evict = (await toasts()).map((t) => t.text)
  assert.deepEqual(report.pair.evict, ['Hai nút.', 'Thường 4', 'Thường 5'], 'plain messages beside one with two buttons: ' + report.pair.evict)
  await drain()
  // About the step just made: gone with it, as its buttons would do nothing.
  await ev((action) => {
    void window.__studio.commands.run('scene.bloom')
    window.__studio.toast('Về bước vừa làm.', { action, ms: 30000 })
  }, PAIR)
  report.pair.step = [!!(await find('Về bước vừa làm.'))]
  await ev(() => window.__studio.commands.run('history.undo'))
  report.pair.step.push(!!(await find('Về bước vừa làm.')))
  assert.deepEqual(report.pair.step, [true, false], 'a message with two buttons about a step that is undone: ' + report.pair.step)
  await drain()

  // ---- U1.3: a plain message never pushes out an action ----
  await ev(() => {
    const s = window.__studio
    s.toast('Có thể hoàn tác.', { action: 'Hoàn tác', ms: 30000 })
    for (let i = 1; i <= 5; i++) s.toast('Thường ' + i, { ms: 30000 })
  })
  report.evict = (await toasts()).map((t) => t.text)
  assert.deepEqual(report.evict, ['Có thể hoàn tác.', 'Thường 4', 'Thường 5'], 'plain messages pushed out the action: ' + report.evict)
  await ev(() => {
    const s = window.__studio
    s.toast('Hoàn tác 2', { action: 'Hoàn tác', ms: 30000 })
    s.toast('Hoàn tác 3', { action: 'Hoàn tác', ms: 30000 })
    s.toast('Thường 6', { ms: 30000 })
  })
  report.evict2 = (await toasts()).map((t) => t.text)
  assert.deepEqual(report.evict2, ['Có thể hoàn tác.', 'Hoàn tác 2', 'Hoàn tác 3', 'Thường 6'], 'three actions and a plain message: ' + report.evict2)

  // ---- U1.3: with the palette open the region is not inert and its action can be pressed ----
  await page.keyboard.press('Control+k')
  await page.waitForSelector('[data-ui="palette"]')
  await ev(() => window.__studio.toast('Trong bảng lệnh.', { action: 'Đóng thử', ms: 30000 }))
  report.dialog = { inert: await ev((sel) => document.querySelector(sel).inert, REGION) }
  await page.locator(REGION + ' [data-hook="toast"]', { hasText: 'Trong bảng lệnh.' }).getByRole('button', { name: 'Đóng thử' }).click({ timeout: 3000 })
  report.dialog.pressed = !(await find('Trong bảng lệnh.'))
  report.dialog.palette = await ev(() => window.__studio.palette.shown)
  assert.deepEqual(report.dialog, { inert: false, pressed: true, palette: true }, 'a message with the palette open: ' + JSON.stringify(report.dialog))
  await ev(() => window.__studio.palette.close())
  // Clear the stack: reload is simpler than waiting 30 s.
  await page.reload()
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.errors, null, { timeout: 30000 })
  await wait(800)

  // ---- U1.1: a command run from a button ----
  const btn = await ev(() => {
    const b = [...document.querySelectorAll('#studio [data-ui="top"] button[data-cmd]')].find((x) => x.checkVisibility() && !x.disabled && x.getAttribute('aria-disabled') !== 'true' && x.dataset.cmd !== 'palette.open' && x.id !== 'mute') // the page's own button, not run through the table
    const c = window.__studio.commands.list().find((x) => x.id === b.dataset.cmd)
    window.__studio.errors.failCommand(c.id)
    b.dataset.testFail = ''
    return { id: c.id, title: c.title }
  })
  await page.click('[data-test-fail]')
  await page.waitForFunction((sel) => document.querySelector(sel + ' [role="alert"]'), REGION, { timeout: 5000 })
  const cmdToast = await find(btn.title + ': ')
  report.command = { ...btn, toast: cmdToast }
  assert(cmdToast && cmdToast.role === 'alert' && cmdToast.action === 'Chép chi tiết' && cmdToast.text === `${btn.title}: Lỗi thử của lệnh ${btn.id}`, 'a button command that throws: ' + JSON.stringify(report.command))
  // Chép chi tiết copies where, the message, the address and the stack.
  await ev(() => {
    window.__copied = null
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => void (window.__copied = t) } })
  })
  await page.locator(REGION + ' [data-hook="toast"]', { hasText: btn.title + ': ' }).getByRole('button', { name: 'Chép chi tiết' }).click()
  const copied = await ev(() => window.__copied)
  report.command.copied = copied?.split('\n').slice(0, 3)
  assert(copied && copied.includes('Ở: ' + btn.title) && copied.includes('Lỗi: Lỗi thử của lệnh ' + btn.id) && copied.includes('Stack:') && copied.includes('Địa chỉ: '), 'Chép chi tiết: ' + copied)
  assert(await find('Đã chép chi tiết lỗi.'), 'no "Đã chép" message')

  // ---- U1.1: a command run from its key (Ctrl+K: the palette) ----
  const paletteTitle = await ev(() => window.__studio.commands.list().find((c) => c.id === 'palette.open').title)
  await ev(() => window.__studio.errors.failCommand('palette.open'))
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Control+k')
  await page.waitForFunction((t) => [...document.querySelectorAll('section[data-ui="toasts"] [role="alert"]')].some((n) => n.textContent.startsWith(t)), paletteTitle + ': ', { timeout: 5000 })
  report.key = { palette: await ev(() => window.__studio.palette.shown), toast: (await find(paletteTitle + ': '))?.text }
  assert.deepEqual(report.key, { palette: false, toast: paletteTitle + ': Lỗi thử của lệnh palette.open' }, 'a key command that throws: ' + JSON.stringify(report.key))

  // ---- U1.1: an effect that throws; the one beside it still runs ----
  report.effect = await ev(() => window.__studio.errors.failEffect())
  await wait(100)
  report.effect.toast = (await find('Giao diện: '))?.text ?? null
  assert.deepEqual(report.effect, { beside: true, toast: 'Giao diện: Lỗi thử trong một effect' }, 'an effect that throws: ' + JSON.stringify(report.effect))

  // ---- U1.1: restore parts that throw or are refused ----
  report.restore = await ev(() => window.__studio.restore({ clip: 'khong-co-clip', cam: 5 }))
  await wait(100)
  const thrown = (await toasts()).find((t) => t.text.startsWith('Không khôi phục được clip, máy quay: '))
  report.restore.toast = thrown ?? null
  assert(report.restore.skipped.includes('clip') && report.restore.skipped.includes('cam'), 'restore skipped: ' + JSON.stringify(report.restore))
  assert(thrown && thrown.role === 'alert' && thrown.action === 'Chép chi tiết', 'a restore part that throws: ' + JSON.stringify(report.restore))
  await ev(() => window.__studio.restore({ clip: 'khong-co-clip-2' }))
  await wait(100)
  report.refused = await find('Không khôi phục được clip.')
  assert(report.refused && report.refused.role === null, 'a refused restore part is not named: ' + JSON.stringify(await toasts()))

  // ---- U1.1: an error nothing caught ----
  await ev(() => void Promise.reject(new Error('Lỗi thử chưa bắt')))
  await wait(300)
  report.uncaught = (await find('Có lỗi: '))?.text ?? null
  assert.equal(report.uncaught, 'Có lỗi: Lỗi thử chưa bắt', 'an unhandled rejection: ' + JSON.stringify(await toasts()))

  // What the channel lists, and the page errors: only the forced ones, each still uncaught.
  report.list = (await ev(() => window.__studio.errors.list())).map((f) => f.title + ': ' + f.message)
  report.pageErrors = seen
  assert(report.list.length >= 5, 'errors.list(): ' + JSON.stringify(report.list))
  assert(seen.length >= 4 && seen.every((m) => m.includes('Lỗi thử')), 'page errors: ' + JSON.stringify(seen))
  for (const m of ['Lỗi thử của lệnh ' + btn.id, 'Lỗi thử của lệnh palette.open', 'Lỗi thử trong một effect', 'Lỗi thử chưa bắt']) assert(seen.some((s) => s.includes(m)), 'not uncaught: ' + m)

  await page.close()
  fs.writeFileSync(path.join(outDir, 'studio-ui-errors.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui errors ->', path.join(outDir, 'studio-ui-errors.json'))
  console.log(' ', JSON.stringify({ durations: report.durations, hover: report.hover, focus: report.focus, evict2: report.evict2, command: report.command.toast?.text, key: report.key.toast, effect: report.effect, restore: report.restore.toast?.text, uncaught: report.uncaught }))
}
