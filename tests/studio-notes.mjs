// Studio upgrade U1.5 (docs/planning/studio-upgrade.md): the notes stay fresh and work by keyboard.
//   node tests/studio-notes.mjs <buildDir>          headless and muted, at 1366x768, on harbour (tests/lib/harbour.mjs);
//                                                   writes <buildDir>/studio-notes.json
// Notes go to a temporary folder (STUDIO_NOTES_DIR, AAA_HOME by tests/lib/demo-url.mjs): the user's own are never opened.
// Checks:
//   freshness  while the Ghi chú tab shows, the list is read again (2 reads or more in 9 s) and an unchanged answer
//              writes nothing to the pane (0 mutations, the same rev); with another tab in front it is read too while a note
//              waits for an agent; a note the
//              command line (tools/studio-note.mjs set) moves to fixed shows within 5 s with a message "Đã sửa, chờ
//              bạn xem" and its Xem button; one moved to done is told too; a change made while hidden shows at once
//              when the tab comes back (under 2 s)
//   keyboard   with keys only (0 mouse events): Tab reaches the first card's row button (notes.go), ↓ and ↑ step from
//              row to row and skip the actions, ↓ from an action goes to the next row, Enter goes back to the note's
//              item, Tab reaches the card's own buttons, Enter on OK closes a fixed note on disk; the focus stays on
//              the same note through a redraw caused by a change on disk
//   which      the top bar's button opens a card named as the list's own button is (Ghi chú mới), and its title says where the
//              list is
//   discard    Esc on a note with text asks (alertdialog .st-note-discard), Esc keeps writing, Bỏ ghi chú closes and
//              saves nothing; Esc on an empty note closes at once
//   end        a note written when a clip has just run out with Lặp off keeps the clip and its last frame, and Về chỗ
//              ghi chú này goes back there; one written while the clip plays goes back to its frame and holds it, and its
//              link names that frame
//   names      the card's line calls a clip what the clip list does (Kéo dây vào, not HBR_ROPE_3), and a note in a test room names the
//              room as its card in the library does, not the item chosen before; it goes back to the room, on its frame
//   whose      a note in a test room is the room's: under Mục đang xem and on the time line there, whichever item was chosen
//              before, not in that item's count in the tree, and Ctrl+K names the room; a note on a clip counts for its item
//              and has its tick, also one written before notes kept the Studio's state
//   notes.md   what agents read has the card's words with the code beside them (Kéo dây vào (clip `HBR_ROPE_3`), Sân chung: Sáng
//              (nền `studio`)), a room's notes under the room, and no palette
//   card       at 1366x768, 1366x650 and 1024x768 the whole picture and its three buttons are in view without a scroll,
//              and a ring drawn over the picture lies where it was drawn
//   ring       (HU12) a ring round the lower arm of a figure in the middle of its walk names its material, mesh and bone: on the
//              card one writes, in the file, on the card in the list and in notes.md; a ring off the figure names nothing
//   stage      the card's line and the list, for a note written now or by an older Studio, call the stage what its buttons in
//              the Cảnh layer do (Sân chung: Sáng, Sân chung: Tối); an old note goes back to its stage
//   reload     F5 with words on the card asks and, stayed, keeps them; with an empty card, or once saved, it does not
//   one card   Ctrl+Enter three times while the server is slow (1.2 s) sends and saves one note; a save still on its way
//              when Esc is pressed asks nothing and saves, Ctrl+Enter on the question saves and takes the question away, and
//              the next card stays open with its text; a save whose answer was lost, saved
//              again, is still one note; without an answer the card says why in Vietnamese (role alert), keeps the words,
//              and the message goes when the next save starts
//   saving     while a save is on its way the card says so (role status) and takes no more words or rings, so none are lost
//              with it; a server that never answers is told within 10 s, and the card takes words again
//   told       going to a note says so in the note's own words, cut to 48 letters, not by its id
//   axe        wcag2a/aa, 2.1, 2.2 aa on the Ghi chú pane with cards and actions: 0 serious or critical
//   older      an agent answers while two windows hold the older copy of a note, one with its clock an hour late: "Chưa được" in
//              both keeps every entry, once and in order, and the words of both; each window then shows what is stored, and
//              the first one tells the answer it did not know; words that come in while the note's time of change stays are on
//              the card too; a state that comes without an entry is kept, but not from an older copy
//   away       with the Ghi chú tab closed, in another workspace, an agent's answer is told within 10 s, and Xem leads to the
//              note and its card; while no note waits, and while the page is hidden, nothing is asked (0 reads in 9 s); an
//              answer in words alone is told; each is told once: with the tab open, in one of two windows, also when both
//              read at the same moment (8 of 8), after a reload, and also when it came during one; two at once are one
//              message; "Chưa được" of a member is no answer; a server that is away for 9 s says nothing, and the next answer
//              is told
//   offline    without the notes server, a note an older Studio kept with its picture in localStorage has its picture
//              moved to IndexedDB (<project>:vesper_studio_notes_v1:pictures) and shown from there; a new note keeps
//              its picture there too; localStorage holds no picture
//   thumb      the small picture in the list shows the whole of it (it was cut to the middle: no head, no feet, no ring)
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { buildDir, launch, show, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-notes.mjs <buildDir>', true)
const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const PANE = 'section[data-pane="notes"]'
const FILE = path.join(notesDir, 'notes.json')

const at = '2026-12-22T08:00:00.000Z'
const seed = (id, item, itemName, text, status = 'new') => ({ id, created: at, updated: at, status, text, item, itemName, history: [{ at, status }] })
const A = 'n20261222-080000-aaa', B = 'n20261222-080100-bbb', C = 'n20261222-080200-ccc', D = 'n20261222-080300-ddd'
fs.writeFileSync(FILE, JSON.stringify([
  seed(A, 'keeper', 'Người gác cảng · thử', 'cổ tay gập quá'),
  { ...seed(B, 'crane', 'Cần cẩu bến · thử', 'vai lệch'), backdrop: 'neutral-grid:dark', palette: 'Havoc' },
  seed(C, 'keeper', 'Người gác cảng · thử', 'tóc xuyên vai'),
  { ...seed(D, 'keeper', 'Người gác cảng · thử', 'bóng chân trễ'), clip: 'HBR_ROPE_3', t: 1, frame: 30 },
], null, 2))
const saved = () => JSON.parse(fs.readFileSync(FILE, 'utf-8'))
const agent = (...args) => execFileSync('node', ['tools/studio-note.mjs', 'set', ...args], { env: process.env })

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14271 } })
const browser = await launch()
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}

async function open(init, at = browser) {
  const page = await at.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  if (init) await init(page)
  await page.goto(demoURL(base + 'studio'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(800)
  return page
}

try {
  const page = await open()
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const reads = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (r.method() === 'GET' && /\/__studio\/projects\/[^/]+\/notes$/.test(u.pathname)) reads.push(Date.now())
  })
  const readsIn = async (ms) => {
    const n = reads.length
    await wait(ms)
    return reads.length - n
  }
  const flashes = () => ev(() => [...document.querySelectorAll('section[data-ui="toasts"] [data-hook="toast"]')].map((e) => ({ text: e.textContent, button: e.querySelector('button')?.textContent ?? null })))
  assert(await ev(() => window.__studio.notes.online), 'notes server not found')

  // ---- freshness ----
  await show(page, 'tab:notes')
  await page.waitForSelector(`${PANE} [data-note="${D}"]`)
  await wait(1500)
  const rev0 = await ev(() => window.__studio.notes.rev)
  await ev((sel) => {
    window.__muts = 0
    window.__mo = new MutationObserver((l) => (window.__muts += l.length))
    window.__mo.observe(document.querySelector(sel), { subtree: true, childList: true, characterData: true, attributes: true })
  }, PANE)
  const shownReads = await readsIn(9000)
  const idle = await ev(() => (window.__mo.disconnect(), window.__muts))
  report.freshness = { shownReads, idleMutations: idle, revSame: (await ev(() => window.__studio.notes.rev)) === rev0 }
  assert(shownReads >= 2, `the list was read ${shownReads} times in 9 s while shown`)
  assert.equal(idle, 0, 'an unchanged list wrote to the pane')
  assert(report.freshness.revSame, 'an unchanged list counted as a change')

  let t0 = Date.now()
  agent(A, 'fixed', 'đã chỉnh cổ tay')
  await page.waitForSelector(`${PANE} [data-note="${A}"][data-status="fixed"]`, { timeout: 5000 })
  report.freshness.fixedMs = Date.now() - t0
  await page.waitForFunction(() => [...document.querySelectorAll('section[data-ui="toasts"] [data-hook="toast"]')].some((e) => e.textContent.includes('Đã sửa, chờ bạn xem')), null, { timeout: 2000 })
  const told = (await flashes()).find((f) => f.text.includes('Đã sửa, chờ bạn xem'))
  report.freshness.toast = told
  assert(told.text.includes('cổ tay gập quá') && told.button === 'Xem', 'the fixed message: ' + JSON.stringify(told))
  assert(await page.isVisible(`${PANE} [data-note="${A}"] [data-hook="note-reply"]`), 'the answer does not show')
  // Its four buttons take a second row where they do not fit beside each other; none breaks its words.
  const broken = await ev((sel) => [...document.querySelectorAll(sel)].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((k) => Math.round(k.top))).size !== 1 }).map((e) => e.textContent), `${PANE} [data-note="${A}"] [data-hook="note-actions"] button`)
  assert.deepEqual([await page.locator(`${PANE} [data-note="${A}"] [data-hook="note-actions"] button`).count(), broken], [4, []], 'buttons of a fixed note with their words on two lines')
  assert(report.freshness.fixedMs < 5000, `a fix showed after ${report.freshness.fixedMs} ms`)

  t0 = Date.now()
  agent(C, 'done')
  await page.waitForFunction(() => [...document.querySelectorAll('section[data-ui="toasts"] [data-hook="toast"]')].some((e) => e.textContent.includes('Ghi chú đã xong')), null, { timeout: 5000 })
  report.freshness.doneMs = Date.now() - t0
  assert.equal(await page.locator(`${PANE} [data-note="${C}"]`).count(), 0, 'a done note stays under Chưa xong')

  await show(page, 'tab:reference')
  await wait(300)
  agent(D, 'working')
  // B and D wait for an agent: the page asks for news with another tab in front.
  report.freshness.behindReads = await readsIn(9000)
  assert(report.freshness.behindReads >= 2, `with its tab closed the list was read ${report.freshness.behindReads} times in 9 s while notes wait`)
  assert(!(await flashes()).some((f) => /bóng chân trễ/.test(f.text)), 'an agent that is at it, without a word, is told')
  t0 = Date.now()
  await show(page, 'tab:notes')
  await page.waitForSelector(`${PANE} [data-note="${D}"][data-status="working"]`, { timeout: 2000 })
  report.freshness.backMs = Date.now() - t0
  // The fixed message may still show; let it go before the keyboard part.
  await wait(500)

  // ---- keyboard ----
  await ev(() => {
    window.__mouse = 0
    // A key's Enter on a button is a click too, with detail 0: only pointer presses count.
    for (const t of ['mousedown', 'pointerdown']) addEventListener(t, (e) => e.isTrusted && window.__mouse++, true)
    addEventListener('click', (e) => e.isTrusted && e.detail > 0 && window.__mouse++, true)
  })
  const active = () => ev(() => {
    const a = document.activeElement
    return { cmd: a?.dataset?.cmd ?? null, note: a?.closest('[data-note]')?.dataset.note ?? null }
  })
  // Into the list with Tab, from the first filter.
  await ev((sel) => document.querySelector(`${sel} [data-filter="open"]`).focus(), PANE)
  let a = await active()
  for (let i = 0; i < 12 && a.cmd !== 'notes.go'; i++) {
    await page.keyboard.press('Tab')
    a = await active()
  }
  const order = await ev((sel) => [...document.querySelectorAll(`${sel} [data-note]`)].map((e) => e.dataset.note), PANE)
  report.keyboard = { order, first: a }
  assert.deepEqual(a, { cmd: 'notes.go', note: order[0] }, 'Tab does not reach the first row')
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await active(), { cmd: 'notes.go', note: order[1] }, '↓ does not go to the next row')
  await page.keyboard.press('ArrowUp')
  assert.deepEqual(await active(), { cmd: 'notes.go', note: order[0] }, '↑ does not go back')
  // A's card (fixed) has OK, Chưa được and Sao chép liên kết: Tab reaches them; ↓ from one goes to the next row.
  const ia = order.indexOf(A)
  for (let i = 0; i < ia; i++) await page.keyboard.press('ArrowDown')
  assert.deepEqual(await active(), { cmd: 'notes.go', note: A }, 'the arrows do not reach the fixed note')
  await page.keyboard.press('Tab')
  assert.deepEqual(await active(), { cmd: 'notes.accept', note: A }, 'Tab does not reach OK')
  await page.keyboard.press('ArrowDown')
  assert.deepEqual(await active(), { cmd: 'notes.go', note: order[(ia + 1) % order.length] }, '↓ from an action does not go to the next row')
  // The focus stays on its note through a redraw caused by a change on disk.
  const held = await active()
  const other = order.find((id) => id !== held.note && id !== A)
  agent(other, 'working', 'đang xem')
  await page.waitForSelector(`${PANE} [data-note="${other}"][data-status="working"]`, { timeout: 5000 })
  await wait(200)
  report.keyboard.afterRedraw = await active()
  assert.deepEqual(report.keyboard.afterRedraw, held, 'a redraw lost the focus')
  // Enter on the row goes back to the note's item.
  const toB = order.indexOf(B) - order.indexOf(held.note)
  for (let i = 0; i < Math.abs(toB); i++) await page.keyboard.press(toB > 0 ? 'ArrowDown' : 'ArrowUp')
  assert.deepEqual(await active(), { cmd: 'notes.go', note: B }, "the arrows do not reach the crane's note")
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__studio.state().item === 'crane', null, { timeout: 5000 })
  const wentTo = (page, words) => page.waitForFunction((w) => [...document.querySelectorAll('section[data-ui="toasts"] [data-hook="toast"]')].some((e) => e.textContent === w), `Đã về chỗ ghi chú “${words}”`, { timeout: 5000 }).then(() => true, () => false)
  report.told = { old: await wentTo(page, 'vai lệch') } // written before notes kept the Studio's state
  report.stage = {
    back: await ev(() => window.__studio.snapshot().arena),
    list: await ev((id) => document.querySelector(`[data-note="${id}"] [data-cmd="notes.go"] small`).textContent, B),
  }
  // Enter on OK closes the fixed note on disk.
  await ev((id) => document.querySelector(`[data-note="${id}"] [data-cmd="notes.accept"]`).focus(), A)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.__studio.notes.notes.some((n) => n.status === 'fixed'), null, { timeout: 5000 })
  assert.equal(saved().find((n) => n.id === A).status, 'done', 'OK by keyboard does not close the note')
  report.keyboard.mouse = await ev(() => window.__mouse)
  assert.equal(report.keyboard.mouse, 0, 'mouse events during the keyboard part')

  // ---- discard ----
  const count0 = saved().length
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('n')
  await page.waitForSelector('[data-dialog="note"] textarea')
  report.which = await ev((pane) => ({
    card: document.querySelector('[data-dialog="note"] [data-hook="dialog-title"]').textContent, list: document.querySelector(pane + ' [data-cmd="notes.open"]').textContent,
    title: document.querySelector('[data-ui="top"] [data-cmd="notes.open"]').title.includes('tab ' + document.querySelector('[data-ui="tab:notes"]').textContent),
  }), PANE)
  assert.deepEqual(report.which, { card: 'Ghi chú mới', list: 'Ghi chú mới', title: true }, 'what the button of the top bar opens: ' + JSON.stringify(report.which))
  await page.keyboard.type('chưa xong ý')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="note-discard"][role="alertdialog"]', { timeout: 3000 })
  assert(await ev(() => window.__studio.notes.writing), 'Esc threw a typed note away')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="note-discard"]', { state: 'detached', timeout: 3000 })
  assert(await ev(() => window.__studio.notes.writing), 'Esc on the question closed the note')
  await ev(() => window.__studio.commands.run('notes.close'))
  await page.waitForSelector('[data-dialog="note-discard"]', { timeout: 3000 })
  report.discard = { focus: await ev(() => document.activeElement?.textContent) }
  assert.equal(report.discard.focus, 'Viết tiếp', 'the question does not start on Viết tiếp')
  await page.keyboard.press('Tab')
  assert.equal(await ev(() => document.activeElement?.textContent), 'Bỏ ghi chú')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 3000 })
  assert.equal(await page.locator('[data-dialog="note-discard"]').count(), 0, 'the question stays')
  await page.keyboard.press('n')
  await page.waitForSelector('[data-dialog="note"] textarea')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 3000 })
  report.discard.emptyAsked = await page.locator('[data-dialog="note-discard"]').count()
  assert.equal(report.discard.emptyAsked, 0, 'an empty note asks before closing')
  assert.equal(saved().length, count0, 'a discarded note was saved')

  // ---- axe on the pane with cards ----
  agent(D, 'fixed', 'đã chỉnh bóng')
  await page.waitForSelector(`${PANE} [data-note="${D}"][data-status="fixed"] [data-cmd="notes.accept"]`, { timeout: 5000 })
  await page.addScriptTag({ path: AXE })
  await still(page)
  report.axe = await ev(async ([tags, sel]) => {
    const r = await window.axe.run({ include: [[sel]] }, { runOnly: { type: 'tag', values: tags } })
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 4) }))
  }, [TAGS, PANE])
  assert.deepEqual(report.axe, [], 'axe on the Ghi chú pane: ' + JSON.stringify(report.axe))
  await page.close()

  // ---- "Chưa được" on a copy that is older than what is stored ----
  const kept = fs.readFileSync(FILE, 'utf-8')
  {
    const E = 'n20261222-080400-eee', entry = (status, text) => ({ at, status, text, by: 'agent' })
    fs.writeFileSync(FILE, JSON.stringify([...saved(), { ...seed(E, 'keeper', 'Người gác cảng · thử', 'khớp cứng', 'fixed'), reply: 'đã nới', history: [{ at, status: 'new' }, entry('fixed', 'đã nới')] }], null, 2))
    const windows = await browser.newContext({ viewport: { width: 1366, height: 768 } })
    const late = (p) => p.addInitScript(() => { const D = Date, off = 3600_000; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() - off) } static now() { return D.now() - off } } })
    const one = await open(null, windows), two = await open(late, windows)
    const held = new Set([one, two])
    for (const p of held) {
      await show(p, 'tab:notes')
      await p.waitForSelector(`${PANE} [data-note="${E}"][data-status="fixed"]`)
      await p.route(/\/notes$/, (r) => (held.has(p) && r.request().method() === 'GET' ? r.abort() : r.continue()))
      await p.waitForTimeout(300)
    }
    agent(E, 'fixed', 'đã nới thêm')
    const stored = () => saved().find((n) => n.id === E), said = (n) => n.history.map((h) => h.text ?? h.status)
    const notYet = async (p, words) => {
      await p.click(`${PANE} [data-note="${E}"] [data-cmd="notes.reopen"]`)
      const card = p.locator('[role="dialog"]', { hasText: 'Còn gì chưa được?' })
      await card.locator('textarea').fill(words)
      await card.locator('[data-hook="dialog-footer"] button').last().click()
      await p.waitForSelector(`${PANE} [data-note="${E}"][data-status="reopened"]`, { timeout: 5000 })
      await p.waitForTimeout(300)
      return p.evaluate((id) => {
        const n = window.__studio.notes.notes.find((n) => n.id === id), card = document.querySelector(`[data-note="${id}"]`)
        const told = [...document.querySelectorAll('section[data-ui="toasts"] [data-hook="toast"] span')].filter((e) => e.textContent === 'Đã trả lời: “khớp cứng”').length
        return { told, entries: n.history.map((h) => h.text ?? h.status), reply: card.querySelector('[data-hook="note-reply"]').textContent, words: card.querySelector('[data-hook="note-words"]').textContent.replace(/\(\d{4}-\d\d-\d\d\) /g, '').split(/\n+/) }
      }, E)
    }
    // The answer it did not know is told, in the first of them.
    const first = { told: 1, entries: ['new', 'đã nới', 'đã nới thêm', 'còn cứng'], reply: 'Đã sửa: đã nới thêm', words: ['khớp cứng', 'còn cứng'] }
    report.older = { one: await notYet(one, 'còn cứng') }
    assert.deepEqual([report.older.one, said(stored()), stored().status], [first, first.entries, 'reopened'], '"Chưa được" on an older copy: ' + JSON.stringify([report.older, stored()]))
    const both = { told: 0, entries: [...first.entries, 'cả bên trái'], reply: first.reply, words: [...first.words, 'cả bên trái'] }
    report.older.two = await notYet(two, 'cả bên trái')
    assert.deepEqual([report.older.two, said(stored()), stored().status], [both, both.entries, 'reopened'], '"Chưa được" in a second window: ' + JSON.stringify([report.older, stored()]))
    held.clear()
    // Words of another window that came with a delivery: the time of the note's last change stays, and the card shows them.
    const shows = (words) => one.waitForFunction(([id, w]) => document.querySelector(`[data-note="${id}"] [data-hook="note-words"]`).textContent.includes(w), [E, words], { timeout: 8000 }).then(() => true, () => false)
    assert(await shows('cả bên trái'), 'the first window does not read on')
    const list = saved(), n = list.find((x) => x.id === E)
    Object.assign(n, { text: n.text + '\n\n(2026-12-22) cả cổ tay', history: [...n.history, { at: new Date(Date.parse(n.updated) + 1).toISOString(), status: 'reopened', text: 'cả cổ tay' }] })
    fs.writeFileSync(FILE, JSON.stringify(list, null, 2))
    report.older.card = await shows('cả cổ tay')
    assert(report.older.card, 'the words of another window are in the list and not on the card: ' + JSON.stringify(await one.evaluate((id) => [window.__studio.notes.notes.find((x) => x.id === id).text, document.querySelector(`[data-note="${id}"] [data-hook="note-words"]`).textContent], E)))
    // A program sends a state without an entry (POST, as tools/studio-note.mjs --at does): kept from the stored copy, not from an older one.
    const post = async (note) => {
      const r = await fetch(new URL('/__studio/projects/harbour/notes', base), { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) })
      return r.ok ? (await r.json()).status : r.status
    }
    const { history: _, ...before } = stored()
    report.older.states = [await post({ ...before, status: 'working' }), await post({ ...before, status: 'fixed' }), await post({ ...before, updated: undefined, status: 'done' })]
    assert.deepEqual(report.older.states, ['working', 'working', 'done'], 'a state without an entry, from the stored copy, an older one, and one that does not say')
    await windows.close()
  }

  // ---- an agent's answer is told wherever the user is ----
  {
    const W = 'n20261222-080500-www', FIXED = 'Đã sửa, chờ bạn xem: “lưng cong quá”', WORDS = 'Đã trả lời: “lưng cong quá”'
    fs.writeFileSync(FILE, JSON.stringify([{ ...seed(C, 'keeper', 'Người gác cảng · thử', 'tóc xuyên vai', 'fixed') }, seed(W, 'crane', 'Cần cẩu bến · thử', 'lưng cong quá')], null, 2))
    const windows = await browser.newContext({ viewport: { width: 1366, height: 768 } })
    let asked = 0, cut = false
    await windows.route(/\/__studio\/projects\/[^/]+\/notes$/, (r) => {
      if (r.request().method() === 'GET') asked++
      return cut ? r.abort() : r.continue()
    })
    // Every message the page showed, also one that is gone.
    const watch = (p) => p.addInitScript(() => {
      window.__told = []
      new MutationObserver((list) => {
        for (const m of list) for (const e of m.addedNodes) if (e.dataset?.hook === 'toast') window.__told.push(e.querySelector('span').textContent)
      }).observe(document, { subtree: true, childList: true })
    })
    const page = await open(watch, windows)
    const toldOf = (p, words) => p.evaluate((w) => window.__told.filter((t) => t === w).length, words)
    const askedIn = async (ms) => {
      const n = asked
      await page.waitForTimeout(ms)
      return asked - n
    }
    /** How long until the page says it, in ms. */
    const says = async (words, more = 0, p = page) => {
      const t0 = Date.now()
      await p.waitForFunction(([w, n]) => window.__told.filter((t) => t === w).length > n, [words, more], { timeout: 12000 }).catch(() => {})
      return (await toldOf(p, words)) > more ? Date.now() - t0 : Infinity
    }
    const notesShow = (p) => p.evaluate((sel) => document.querySelector(sel).checkVisibility(), PANE)
    const lookAt = (p, state) => p.evaluate((v) => (Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }), document.dispatchEvent(new Event('visibilitychange'))), state)

    await page.evaluate(() => window.__studio.commands.run('ws.library'))
    await page.waitForFunction(() => window.__studio.snapshot().ws === 'library', null, { timeout: 20000 })
    await show(page, 'tab:effect')
    assert.equal(await notesShow(page), false, 'the Ghi chú tab is open')
    const away = (report.away = { atFirst: await page.evaluate(() => window.__told.length) })
    agent(W, 'fixed', 'đã thẳng lưng')
    away.ms = await says(FIXED)
    assert(away.ms < 10000, 'an answer was not told within 10 s: ' + JSON.stringify([away, await page.evaluate(() => window.__told)]))
    await page.locator('section[data-ui="toasts"] [data-hook="toast"]', { hasText: FIXED }).locator('button', { hasText: 'Xem' }).click({ timeout: 3000 })
    await page.waitForFunction(() => window.__studio.state().item === 'crane', null, { timeout: 20000 })
    await page.waitForFunction(([sel, id]) => document.querySelector(`${sel} [data-note="${id}"] [data-cmd="notes.accept"]`)?.checkVisibility(), [PANE, W], { timeout: 5000 })
    // Nobody waits any more: nothing is asked, and nothing told again.
    await show(page, 'tab:reference')
    await page.waitForTimeout(500)
    away.none = await askedIn(9000)
    away.once = await toldOf(page, FIXED)
    assert.deepEqual([away.atFirst, away.none, away.once], [0, 0, 1], 'an answer, and then nothing more: ' + JSON.stringify(away))

    // After a reload it is not told again. One that comes while the page is on its way is.
    const reopen = (text) => page.evaluate(([id, text]) => window.__studio.commands.run('notes.reopen', { id, text }), [W, text])
    const again = async (meanwhile = () => {}) => {
      await page.goto('about:blank')
      meanwhile()
      await page.goto(demoURL(base + 'studio'))
      await page.waitForFunction(() => window.__studio?.notes.notes.length, null, { timeout: 60000 })
      await page.evaluate(() => window.__studio.ready)
      await page.waitForTimeout(1500)
      // What is said of the note, and whether it can still be read once the Studio is there.
      return page.evaluate(() => ({ told: window.__told.filter((t) => t.includes('lưng cong quá')), shows: [...document.querySelectorAll('[data-hook="toast"] span')].filter((e) => e.textContent.includes('lưng cong quá')).length }))
    }
    away.reload = await again()
    await reopen('còn cong')
    away.during = await again(() => agent(W, 'fixed', 'đã thẳng hẳn'))
    assert.deepEqual([away.reload, away.during], [{ told: [], shows: 0 }, { told: [FIXED], shows: 1 }], 'after a reload: ' + JSON.stringify(away))

    // Two windows, one with the tab open: an answer in words alone is told once, in one of them.
    await reopen('')
    const other = await open(watch, windows)
    await show(other, 'tab:notes')
    await other.waitForSelector(`${PANE} [data-note="${W}"][data-status="reopened"]`)
    agent(W, 'working', 'lưng trên hay lưng dưới?')
    await Promise.race([says(WORDS), says(WORDS, 0, other)])
    await page.waitForTimeout(9000)
    away.windows = (await toldOf(page, WORDS)) + (await toldOf(other, WORDS))
    assert.equal(away.windows, 1, 'an answer in words, told in two windows: ' + away.windows)
    // The same when both read at the same moment, as two that come into view together do.
    // Each takes 40 ms to read what was told, so neither is done before the other begins.
    const toldBoth = async () => (await toldOf(page, WORDS)) + (await toldOf(other, WORDS))
    for (const p of [page, other]) await p.evaluate(() => {
      const get = Storage.prototype.getItem
      Storage.prototype.getItem = function (key) {
        const value = get.call(this, key)
        if (key.endsWith(':told')) for (const t = performance.now(); performance.now() - t < 40; );
        return value
      }
    })
    away.atOnce = []
    for (let i = 0; i < 8; i++) {
      const before = await toldBoth()
      agent(W, 'working', 'câu hỏi ' + i)
      await Promise.all([page, other].map((p) => p.evaluate(() => window.__studio.notes.reload())))
      await page.waitForTimeout(400)
      away.atOnce.push((await toldBoth()) - before)
    }
    assert.deepEqual(away.atOnce, Array(8).fill(1), 'answers read by two windows at the same moment, each told once: ' + away.atOnce)
    await other.close()
    // Somebody the project is shared with opens the note again, with words under their own name (apps/api/shared.ts): no answer.
    const all = saved(), note = all.find((n) => n.id === W), when = new Date().toISOString(), quietly = await page.evaluate(() => window.__told.length)
    Object.assign(note, { status: 'reopened', updated: when, history: [...note.history, { at: when, status: 'reopened', text: 'vẫn cong', by: 'Bình' }] })
    fs.writeFileSync(FILE, JSON.stringify(all, null, 2))
    await page.waitForFunction((id) => window.__studio.notes.notes.find((n) => n.id === id).history.at(-1).by === 'Bình', W, { timeout: 10000 })
    await page.waitForTimeout(300)
    away.member = await page.evaluate((n) => window.__told.slice(n), quietly)
    assert.deepEqual(away.member, [], '"Chưa được" of a member is told as an answer')

    // Hidden, the page asks nothing, whichever tab is open; seen again, it asks at once.
    await show(page, 'tab:notes')
    await page.waitForTimeout(500)
    await lookAt(page, 'hidden')
    away.hidden = await askedIn(9000)
    agent(W, 'fixed', 'cả hai')
    const n = await toldOf(page, FIXED)
    await lookAt(page, 'visible')
    away.seen = await says(FIXED, n)
    assert.deepEqual([away.hidden, away.seen < 2000], [0, true], 'a hidden page: ' + JSON.stringify(away))

    // The server goes away and comes back: not a word, and the answer given meanwhile is told.
    await reopen('')
    await show(page, 'tab:book')
    cut = true
    const quiet = await page.evaluate(() => window.__told.length)
    away.cut = { asked: await askedIn(9000), said: (await page.evaluate(() => window.__told.length)) - quiet }
    agent(W, 'fixed', 'lần cuối')
    cut = false
    away.back = await says(FIXED, n + 1)
    assert(away.cut.asked >= 1 && away.cut.asked <= 2 && away.cut.said === 0 && away.back < 10000, 'the server was away: ' + JSON.stringify(away))

    // Two answers in one read are one message, and Xem opens the list on them.
    await reopen('')
    await page.evaluate((id) => window.__studio.commands.run('notes.reopen', { id, text: '' }), C)
    await page.evaluate(() => window.__studio.commands.run('notes.filter', 'done'))
    await show(page, 'tab:book')
    await lookAt(page, 'hidden')
    agent(W, 'fixed', 'xong')
    agent(C, 'working', 'tóc bên nào?')
    await lookAt(page, 'visible')
    const TWO = '2 ghi chú có câu trả lời'
    away.two = await says(TWO)
    await page.locator('section[data-ui="toasts"] [data-hook="toast"]', { hasText: TWO }).locator('button', { hasText: 'Xem' }).click({ timeout: 3000 })
    await page.waitForFunction(([sel, ids]) => ids.every((id) => document.querySelector(`${sel} [data-note="${id}"]`)?.checkVisibility()), [PANE, [W, C]], { timeout: 5000 })
    await windows.close()
    fs.writeFileSync(FILE, kept)
  }

  // ---- offline: pictures in IndexedDB ----
  const KEY = 'harbour:vesper_studio_notes_v1', DB = KEY + ':pictures'
  const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
  const old = { ...seed('n20261220-100000-old', 'keeper', 'Người gác cảng · thử', 'ảnh cũ trong localStorage'), thumb: JPEG }
  const off = await open(async (p) => {
    await p.route(/\/__studio\/projects\/[^/]+\/notes/, (r) => r.fulfill({ status: 404, body: '' }))
    await p.addInitScript(([k, v]) => localStorage.getItem(k) || localStorage.setItem(k, v), [KEY, JSON.stringify([old])])
  })
  const oev = (fn, arg) => off.evaluate(fn, arg)
  const keys = () => oev((db) => new Promise((ok, fail) => {
    const r = indexedDB.open(db)
    r.onerror = () => fail(r.error)
    r.onsuccess = () => {
      const q = r.result.transaction('pictures').objectStore('pictures').getAllKeys()
      q.onsuccess = () => (ok(q.result), r.result.close())
      q.onerror = () => fail(q.error)
    }
  }), DB)
  await off.waitForFunction((k) => !(localStorage.getItem(k) ?? '').includes('data:image'), KEY, { timeout: 10000 })
  report.offline = { online: await oev(() => window.__studio.notes.online), moved: await keys() }
  assert.equal(report.offline.online, false, 'the notes server answered')
  assert.deepEqual(report.offline.moved, [old.id], 'the old picture did not move to IndexedDB')
  await show(off, 'tab:notes')
  await off.waitForSelector(`${PANE} [data-note="${old.id}"] img`)
  assert.equal(await off.getAttribute(`${PANE} [data-note="${old.id}"] img`, 'src'), JPEG, 'the moved picture does not show')
  await oev(() => document.activeElement?.blur())
  await off.keyboard.press('n')
  await off.waitForSelector('[data-dialog="note"] textarea')
  await off.keyboard.type('ghi chú khi không có server')
  await off.keyboard.press('Control+Enter')
  await off.waitForFunction(() => !window.__studio.notes.writing && window.__studio.notes.notes.length === 2, null, { timeout: 10000 })
  const fresh = await oev(() => window.__studio.notes.notes.at(-1).id)
  report.offline.after = await keys()
  report.offline.localBytes = await oev((k) => localStorage.getItem(k).length, KEY)
  assert.deepEqual([...report.offline.after].sort(), [old.id, fresh].sort(), 'the new picture is not in IndexedDB')
  assert(!(await oev((k) => localStorage.getItem(k), KEY)).includes('data:image'), 'a picture went into localStorage')
  await off.waitForSelector(`${PANE} [data-note="${fresh}"] img`)
  assert((await off.getAttribute(`${PANE} [data-note="${fresh}"] img`, 'src')).startsWith('data:image/jpeg'), 'the new picture does not show')
  report.thumb = await oev(async (sel) => {
    const img = document.querySelector(sel)
    await img.decode()
    const b = img.getBoundingClientRect(), whole = img.naturalWidth / img.naturalHeight
    return { cut: getComputedStyle(img).objectFit === 'cover' && Math.abs(b.width / b.height - whole) > 0.02, fits: b.width <= 84 && b.height <= 96 && b.height > 0, box: [b.width, Math.round(b.height)] }
  }, `${PANE} [data-note="${fresh}"] img`)
  assert(!report.thumb.cut && report.thumb.fits, 'the small picture in the list: ' + JSON.stringify(report.thumb))
  await off.close()

  // ---- a note written when a clip has just run out (Lặp off) keeps the clip and its last frame, and goes back there ----
  const ran = await open()
  // The item's own first clip starts once its file is in: after that, the clip asked for here stays.
  await ran.waitForFunction(() => window.__studio?.ready && window.__studio.tl.clip, null, { timeout: 60000 })
  await ran.evaluate(() => window.__studio.ready)
  // Read as a frame is made: between two, while the clip is read for its kept version, the bar is at another place.
  const spot = () => ran.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); const n = window.__studio.notes.notes.at(-1); return { clip: n.clip, frame: n.frame, bar: document.querySelector('[data-cmd="time.goto"]').textContent.replace(/\s+/g, ' '), button: document.querySelector('[data-act="play"]').getAttribute('aria-label') } })
  await ran.evaluate(() => { const s = window.__studio; if (s.tl.loop) s.commands.run('play.loop'); s.commands.run('clip.play', 'HBR_ROPE_3') })
  await ran.waitForFunction(() => /144\/144/.test(document.querySelector('[data-cmd="time.goto"]').textContent) && window.__studio.now().t === undefined && document.querySelector('[data-act="play"]').getAttribute('aria-label') === 'Chạy', null, { timeout: 8000 })
  await ran.evaluate(() => window.__studio.commands.run('notes.open'))
  const line = () => ran.evaluate(() => document.getElementById(document.querySelector('[data-dialog="note"]').getAttribute('aria-describedby')).textContent)
  report.names = { clip: await line(), clipList: await ran.evaluate(() => document.querySelector('[data-clip="HBR_ROPE_3"] span').textContent) }
  await ran.locator('[data-dialog="note"] textarea').fill('tư thế cuối')
  await ran.keyboard.press('Control+Enter')
  await ran.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
  report.atEnd = { wrote: await spot() }
  await ran.evaluate(() => window.__studio.commands.run('clip.play', 'idle'))
  await ran.waitForTimeout(500)
  await ran.evaluate(() => window.__studio.commands.run('notes.go', window.__studio.notes.notes.at(-1).id))
  await ran.waitForTimeout(900)
  report.atEnd.back = await spot()
  // Held on the last frame, one Space plays the clip from its start.
  await ran.evaluate(() => document.activeElement?.blur())
  await ran.keyboard.press('Space')
  await ran.waitForTimeout(500)
  report.atEnd.space = +(await spot()).bar.match(/frame (\d+)\//)[1]
  // One written while the clip plays holds its frame too, and its link names that frame.
  await ran.evaluate(() => { const s = window.__studio; s.commands.run('play.loop'); s.commands.run('clip.play', 'HBR_ROPE_3') })
  await ran.waitForTimeout(900)
  await ran.evaluate(() => window.__studio.commands.run('notes.open'))
  await ran.locator('[data-dialog="note"] textarea').fill('giữa clip')
  await ran.keyboard.press('Control+Enter')
  await ran.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
  await ran.evaluate(() => {
    navigator.clipboard.writeText = (text) => ((window.__copied = text), Promise.resolve())
    const id = window.__studio.notes.notes.at(-1).id
    window.__studio.commands.run('notes.link', id)
    window.__studio.commands.run('clip.play', 'idle')
    return window.__studio.commands.run('notes.go', id)
  })
  await ran.waitForTimeout(1500)
  const mid = await spot(), link = await ran.evaluate(() => new URL(window.__copied).searchParams.get('t'))
  report.midway = { frame: mid.frame, bar: +mid.bar.match(/frame (\d+)\//)[1], button: mid.button, link: Math.round(link * 60) }
  assert(mid.frame > 0 && report.midway.bar === mid.frame && mid.button === 'Chạy' && Math.abs(report.midway.link - mid.frame) <= 1, 'a note written while the clip plays: ' + JSON.stringify(report.midway))
  const theEnd = { clip: 'HBR_ROPE_3', frame: 144, bar: '2.40 s frame 144/144', button: 'Chạy' }
  assert.deepEqual(report.atEnd, { wrote: theEnd, back: theEnd, space: report.atEnd.space }, 'a note at the end of a clip: ' + JSON.stringify(report.atEnd))
  assert(report.atEnd.space > 5 && report.atEnd.space < 100, 'Space on the last frame: ' + JSON.stringify(report.atEnd))
  // Whose the notes are: the tree's count of the keeper, the ticks of the clip on the bar, the count under Mục đang xem.
  const whose = () => ran.evaluate(() => ({
    tree: +document.querySelector('[data-hook="tree-item"][data-item="keeper"] [data-hook="open-notes"]').textContent,
    ticks: document.querySelectorAll('[data-tick="note"]').length,
    view: +document.querySelector('[data-pane="notes"] [data-filter="item"] b').textContent,
  }))
  const mine = saved().filter((n) => n.status !== 'done' && n.item === 'keeper'), onClip = mine.filter((n) => n.clip === 'HBR_ROPE_3')
  assert(onClip.length === 3 && onClip.some((n) => !n.state), 'notes on Kéo dây vào, one of them old: ' + JSON.stringify(onClip.map((n) => n.id)))
  report.whose = { clip: await whose() }
  // A note in a test room, and back to it from another workspace.
  const petals = 'cánh hoa thưa quá, thêm chừng gấp đôi ở vòng ngoài và bay chậm hơn'
  await ran.evaluate(() => window.__studio.commands.run('vfx.room.open', 'bloom'))
  await ran.waitForFunction(() => window.__studio.snapshot().t > 0.2 && window.__studio.tl.clip === 'lib:bloom', null, { timeout: 30000 })
  await ran.evaluate(() => window.__studio.commands.run('notes.open'))
  report.names.room = await line()
  await ran.locator('[data-dialog="note"] textarea').fill(petals)
  await ran.keyboard.press('Control+Enter')
  await ran.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
  await ran.waitForTimeout(300)
  report.whose.room = await whose()
  report.whose.palette = await ran.evaluate(() => {
    const { palette } = window.__studio
    palette.open()
    const row = palette.find('canh hoa thua').find((r) => r.id.startsWith('notes.go'))?.label
    palette.close()
    return row
  })
  report.names.roomTitle = await ran.evaluate(async () => (await window.__studio.vfx.rooms()).find((r) => r.id === 'bloom').title)
  await ran.evaluate(() => window.__studio.commands.run('ws.character'))
  await ran.waitForFunction(() => !window.__studio.snapshot().room, null, { timeout: 8000 })
  await ran.evaluate(() => window.__studio.commands.run('notes.go', window.__studio.notes.notes.at(-1).id))
  await ran.waitForFunction(() => window.__studio.snapshot().room?.id === 'bloom', null, { timeout: 30000 })
  report.told.long = await wentTo(ran, petals.slice(0, 47) + '…')
  assert.deepEqual(report.told, { old: true, long: true }, 'the message after going to a note: ' + JSON.stringify(report.told))
  await ran.waitForTimeout(900)
  report.names.back = await ran.evaluate(() => Math.round(window.__studio.snapshot().t * 60) - window.__studio.notes.notes.at(-1).frame)
  const { names } = report
  assert(names.clip.includes(` · ${names.clipList} · 2.40 s · `) && names.roomTitle && names.room.startsWith(names.roomTitle + ' · ') && Math.abs(names.back) <= 1, 'the names in the line of a note: ' + JSON.stringify(names))
  await ran.evaluate(() => window.__studio.commands.run('ws.character'))
  await ran.evaluate(() => window.__studio.commands.run('item.choose', 'crane'))
  await ran.waitForFunction(() => window.__studio.state().item === 'crane' && !window.__studio.snapshot().room, null, { timeout: 15000 })
  await ran.evaluate(() => window.__studio.commands.run('vfx.room.open', 'bloom'))
  await ran.waitForFunction(() => window.__studio.tl.clip === 'lib:bloom', null, { timeout: 30000 })
  await show(ran, 'tab:notes')
  await ran.waitForTimeout(500)
  report.whose.crane = await whose()
  const tree = mine.length, room = { tree, ticks: 1, view: 1 }
  assert.deepEqual(report.whose, { clip: { tree, ticks: 3, view: saved().filter((n) => n.item === 'keeper' && !n.state?.room).length }, room, palette: 'Về chỗ ghi chú: ' + petals.slice(0, 47) + '… · ' + names.roomTitle, crane: room }, 'whose the notes are: ' + JSON.stringify(report.whose))
  // A room that shows one of many: a note on a material sample is that sample's, not the next one's.
  await ran.evaluate(() => window.__studio.commands.run('vfx.room.open', 'materials'))
  const samples = () => ran.evaluate(() => [...document.querySelectorAll('#studio [data-cmd="room.sample"]')].map((b) => b.dataset.id))
  await ran.waitForFunction(() => window.__studio.vfx.room()?.state?.id, null, { timeout: 30000 })
  const [one, next] = await samples()
  const sample = async (id) => {
    await ran.evaluate((i) => window.__studio.vfx.open('materials', { id: i }), id)
    await ran.waitForFunction((i) => window.__studio.vfx.room()?.state?.id === i, id, { timeout: 30000 })
    await ran.waitForTimeout(1300) // the list looks at what is on view once a second
    return (await whose()).view
  }
  report.samples = [await sample(one)]
  await ran.evaluate(() => window.__studio.commands.run('notes.open'))
  await ran.locator('[data-dialog="note"] textarea').fill('mẫu này sáng quá')
  await ran.keyboard.press('Control+Enter')
  await ran.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
  report.samples.push(await sample(one), await sample(next), await sample(one))
  assert.deepEqual(report.samples, [0, 1, 0, 1], 'whose the note on a sample is: ' + JSON.stringify([one, next, report.samples]))
  // What agents read of the same notes.
  const md = fs.readFileSync(path.join(notesDir, 'notes.md'), 'utf-8'), part = (head) => md.split('\n## ').find((s) => s.startsWith(head)) ?? ''
  report.md = {
    clip: part('Người gác cảng · Trông coi bến').includes('- Where: Kéo dây vào (clip `HBR_ROPE_3`) · 2.40 s · frame 144 (60 fps) · Shared stage: Light (stage `studio`)\n'),
    room: part('Test room `bloom`').includes(petals) && part('Test room `bloom`').includes('- Where: Tứ Linh (clip `lib:bloom`) · '),
    old: part('Cần cẩu bến').includes('- Where: Shared stage: Dark (stage `neutral-grid:dark`)\n') && part('Người gác cảng · thử').includes('- Where: clip `HBR_ROPE_3` · 1.00 s · frame 30 (30 fps)\n'),
    palette: md.includes('Havoc'),
  }
  assert.deepEqual(report.md, { clip: true, room: true, old: true, palette: false }, 'notes.md: ' + JSON.stringify(report.md) + '\n' + md)
  await ran.close()

  // ---- the card fits the window ----
  const fit = await open()
  report.card = {}
  for (const [width, height] of [[1366, 768], [1366, 650], [1024, 768]]) {
    await fit.setViewportSize({ width, height })
    await fit.waitForTimeout(400)
    await fit.evaluate(() => window.__studio.commands.run('notes.open'))
    await fit.waitForSelector('[data-dialog="note"] textarea')
    await fit.waitForTimeout(250)
    // A ring drawn from corner to corner lies on the picture: its red reaches near the picture's lower edge.
    const pic = await fit.locator('[data-hook="note-picture"] canvas').first().boundingBox()
    // The button that clears the ring is off, and says why, until there is one.
    const clears = () => fit.evaluate(() => { const b = document.querySelector('[data-dialog="note"] [data-cmd="notes.unmark"]'); return [b.disabled, b.title, document.activeElement?.dataset.cmd ?? null] })
    const ring = [await clears()]
    await fit.mouse.move(pic.x + 12, pic.y + 12)
    await fit.mouse.down()
    await fit.mouse.move(pic.x + pic.width - 12, pic.y + pic.height - 12, { steps: 4 })
    await fit.mouse.up()
    report.card[`${width}x${height}`] = await fit.evaluate(() => {
      const d = document.querySelector('[data-dialog="note"]'),
        [frame, ink] = d.querySelectorAll('[data-hook="note-picture"] canvas'),
        inView = (e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth },
        a = frame.getBoundingClientRect(), b = ink.getBoundingClientRect(),
        px = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data
      let low = 0
      for (let i = 3; i < px.length; i += 4) if (px[i]) low = Math.floor(i / 4 / ink.width)
      return {
        hidden: ['notes.unmark', 'notes.close', 'notes.save'].filter((c) => !inView(d.querySelector(`[data-cmd="${c}"]`))),
        picture: inView(frame),
        scrolls: d.scrollHeight > d.clientHeight + 1,
        off: Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)),
        ratio: Math.abs(a.width / a.height - frame.width / frame.height) < 0.02,
        ringEnds: +(low / ink.height).toFixed(2),
      }
    })
    ring.push(await clears())
    // By the keyboard: it goes off again, and the focus to the button after it.
    await fit.locator('[data-dialog="note"] [data-cmd="notes.unmark"]').focus()
    await fit.keyboard.press('Enter')
    await fit.waitForTimeout(150)
    ring.push(await clears())
    assert.deepEqual(ring.map((x) => x.slice(0, 2)), [[true, 'Chưa khoanh gì'], [false, ''], [true, 'Chưa khoanh gì']], `the button that clears the ring at ${width}x${height}: ${JSON.stringify(ring)}`)
    assert.equal(ring[2][2], 'notes.close', 'the focus after the ring is cleared')
    await fit.keyboard.press('Escape')
    await fit.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 3000 })
  }
  // HU12: a ring names what lies in it, on the card one writes, in the file and on the card in the list.
  {
    await fit.setViewportSize({ width: 1366, height: 768 })
    await fit.evaluate(async () => {
      const S = window.__studio
      await S.commands.run('notes.close')
      await S.choose('keeper')
      await S.timeline.pick('walk')
      S.timeline.seek(0.3)
    })
    await fit.waitForTimeout(1200)
    /** Where on the page's picture a place between two bones is, from 0 to 1. */
    const spot = (from, to) => fit.evaluate(([from, to]) => {
      const S = window.__studio, { eye, target } = S.view(), bones = S.rig.bones(), at = (name) => [...bones.find((b) => b.name === name).matrixWorld.elements].slice(12, 15)
      const half = at(from).map((x, i) => (x + at(to)[i]) / 2), less = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0)
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((x) => x / Math.hypot(...a))
      const f = unit(less(target, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), d = less(half, eye), c = document.querySelector('canvas[data-ready]'), tan = Math.tan(Math.PI / 12) * dot(d, f)
      return { x: 0.5 + dot(d, r) / tan / (c.width / c.height) / 2, y: 0.5 - dot(d, u) / tan / 2 }
    }, [from, to])
    const ring = async ({ x, y }, r = 14) => {
      const b = await fit.locator('[data-hook="note-picture"] canvas').first().boundingBox(), cx = b.x + x * b.width, cy = b.y + y * b.height
      await fit.mouse.move(cx - r, cy - r)
      await fit.mouse.down()
      await fit.mouse.move(cx + r, cy + r, { steps: 4 })
      await fit.mouse.up()
      return fit.textContent('[data-hook="note-hint"]')
    }
    const arm = await spot('LeftLowerArm', 'LeftHand'), leg = await spot('RightUpperLeg', 'RightLowerLeg')
    const plain = 'Kéo trên ảnh để khoanh chỗ cần sửa.'
    const write = async () => {
      await fit.evaluate(() => window.__studio.commands.run('notes.open'))
      await fit.waitForSelector('[data-dialog="note"] textarea')
    }
    await write()
    const says = [await ring({ x: 0.04, y: 0.06 }), await ring(arm), await ring(leg)]
    await fit.evaluate(() => window.__studio.commands.run('notes.unmark'))
    says.push(await fit.textContent('[data-hook="note-hint"]'), await ring(arm))
    await fit.fill('[data-dialog="note"] textarea', 'ống tay áo xoắn')
    await fit.keyboard.press('Control+Enter')
    await fit.waitForSelector('[data-dialog="note"]', { state: 'detached' })
    await fit.evaluate(() => window.__studio.ui.show('tab:notes'))
    const kept = JSON.parse(fs.readFileSync(FILE, 'utf-8')).find((n) => n.text === 'ống tay áo xoắn')
    const onCard = await fit.locator(`${PANE} [data-note="${kept.id}"] [data-hook="note-ring"]`).allTextContents()
    const read = fs.readFileSync(path.join(notesDir, 'notes.md'), 'utf-8').split('\n').filter((l) => l.startsWith('- Ringed:'))
    report.rings = { says, kept: kept.rings, onCard, read }
    console.log('[studio-notes] rings', JSON.stringify(report.rings))
    const [first] = kept.rings[0]
    assert.deepEqual([says[0], says[3]], [plain, plain], 'a ring off the figure names nothing, and a cleared one is gone')
    assert.deepEqual([kept.rings.length, first.bone, !!first.mesh, !!first.material], [1, 'LeftLowerArm', true, true], 'what the note keeps of the ring')
    assert.ok(says[2].startsWith(says[1]) && says[2].includes('RightUpperLeg'), 'two rings, two lines')
    assert.deepEqual([onCard, says[4]], [[onCard[0]], onCard[0]], 'the card in the list says what the one before did')
    for (const w of [first.material, first.mesh, first.bone]) assert.ok(onCard[0].includes(w) && read[0].includes('`' + w + '`'), w + ' on the card and in notes.md')
  }
  for (const ground of ['light', 'dark']) {
    report.stage[ground] = await fit.evaluate(async (g) => {
      const { commands } = window.__studio
      await commands.run('arena.ground', g)
      await commands.run('notes.open')
      const d = document.querySelector('[data-dialog="note"]'), line = document.getElementById(d.getAttribute('aria-describedby')).textContent
      await commands.run('notes.close')
      return { line: line.split(' fps) · ')[1], button: document.querySelector(`[data-cmd="arena.ground"][data-ground="${g}"]`).title }
    }, ground)
  }
  assert.deepEqual(report.stage, {
    back: 'neutral-grid:dark', list: 'Cần cẩu bến · thử · Sân chung: Tối',
    light: { line: 'Sân chung: Sáng', button: 'Sân chung: Sáng' }, dark: { line: 'Sân chung: Tối', button: 'Sân chung: Tối' },
  }, 'the stage in the words of a note: ' + JSON.stringify(report.stage))
  // In the list the words of a long note run on under its picture, to the card's full width.
  await fit.setViewportSize({ width: 1366, height: 768 })
  await fit.evaluate(() => window.__studio.commands.run('notes.open'))
  await fit.fill('[data-dialog="note"] textarea', 'Tay trái xuyên qua vạt áo ở đoạn quay người, nhất là khi bước chân thứ hai chạm đất; '.repeat(3))
  await fit.keyboard.press('Control+Enter')
  await fit.waitForSelector('[data-dialog="note"]', { state: 'detached' })
  await fit.evaluate(() => window.__studio.ui.show('tab:notes'))
  await fit.waitForFunction(() => [...document.querySelectorAll('[data-hook="note-words"]')].some((e) => e.textContent.length > 200 && e.checkVisibility()))
  await fit.waitForTimeout(500)
  report.run = await fit.evaluate(() => {
    const words = [...document.querySelectorAll('[data-hook="note-words"]')].find((e) => e.textContent.length > 200), card = words.closest('[data-note]').getBoundingClientRect(), pic = words.closest('[data-note]').querySelector('img').getBoundingClientRect()
    const r = document.createRange()
    r.selectNodeContents(words)
    // A line may be several boxes: where each starts, by its height on the page.
    const starts = new Map()
    for (const k of r.getClientRects()) if (k.width > 1) starts.set(Math.round(k.top), Math.min(k.left, starts.get(Math.round(k.top)) ?? Infinity))
    const under = [...starts].filter(([top]) => top >= pic.bottom + 4)
    return { beside: starts.size - under.length, under: under.length, fromTheEdge: under.every(([, left]) => left <= pic.left + 1), inside: pic.bottom <= card.bottom + 1 && r.getBoundingClientRect().bottom <= card.bottom + 1 }
  })
  assert(report.run.beside > 2 && report.run.under > 0 && report.run.fromTheEdge && report.run.inside, 'a long note in the list: ' + JSON.stringify(report.run))
  // Its words are text: dragged over they are selected, and the Studio stays where it is; a click on them goes to the note.
  {
    const clipNow = () => fit.evaluate(() => window.__studio.snapshot().clip)
    const first = await fit.evaluate(() => {
      const words = [...document.querySelectorAll('[data-hook="note-words"]')].find((e) => e.textContent.length > 200), r = document.createRange()
      r.selectNodeContents(words)
      const { x, y, width } = r.getClientRects()[0]
      return { x, y, width }
    })
    const noted = await clipNow(), other = await fit.evaluate((now) => window.__studio.timeline.list().map((c) => c.name).find((n) => n !== now), noted)
    await fit.evaluate((c) => window.__studio.commands.run('clip.play', c), other)
    await fit.waitForFunction((c) => window.__studio.snapshot().clip === c, other, { timeout: 5000 })
    await fit.mouse.move(first.x + 2, first.y + 6)
    await fit.mouse.down()
    await fit.mouse.move(first.x + first.width - 4, first.y + 8, { steps: 5 })
    await fit.mouse.up()
    await fit.waitForTimeout(400)
    report.selecting = { selected: await fit.evaluate(() => getSelection().toString()), stays: (await clipNow()) === other }
    assert(report.selecting.selected.startsWith('Tay trái') && report.selecting.stays, 'the words of a note cannot be selected: ' + JSON.stringify(report.selecting))
    await fit.evaluate(() => getSelection().removeAllRanges())
    await fit.mouse.click(first.x + 10, first.y + 6)
    await fit.waitForFunction((c) => window.__studio.snapshot().clip === c, noted, { timeout: 5000 })
  }
  for (const [size, c] of Object.entries(report.card)) {
    assert.deepEqual({ ...c, off: c.off < 0.5, ringEnds: c.ringEnds > 0.93 }, { hidden: [], picture: true, scrolls: false, off: true, ratio: true, ringEnds: true }, `the note card at ${size}: ${JSON.stringify(c)}`)
  }
  await fit.close()

  // ---- F5 with a note half written asks; an empty card and a saved note do not ----
  const half = await open()
  let asked = 0
  half.on('dialog', (d) => (asked++, d.dismiss()))
  const f5 = async () => {
    asked = 0
    await half.evaluate(() => { window.__same = true })
    await half.reload({ timeout: 5000 }).catch(() => {})
    const stayed = await half.evaluate(() => !!window.__same).catch(() => false)
    if (!stayed) await half.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    return { asked, stayed, words: await half.evaluate(() => document.querySelector('[data-dialog="note"] textarea')?.value ?? null) }
  }
  const card = async (words) => {
    await half.mouse.click(600, 300) // the browser asks only on a page someone has touched
    await half.evaluate(() => window.__studio.commands.run('notes.open'))
    await half.waitForSelector('[data-dialog="note"] textarea')
    if (words) await half.keyboard.type(words)
  }
  await card('')
  report.reload = { empty: await f5() }
  await card('viết dở')
  report.reload.typed = await f5()
  if (report.reload.typed.stayed) {
    await half.keyboard.press('Control+Enter')
    await half.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
    report.reload.saved = await f5()
  }
  const left = { asked: 0, stayed: false, words: null }
  assert.deepEqual(report.reload, { empty: left, typed: { asked: 1, stayed: true, words: 'viết dở' }, saved: left }, 'F5 while a note is written: ' + JSON.stringify(report.reload))
  await half.close()

  // ---- one card is one note, however the save goes ----
  const slow = await open()
  let answer = 'late', posts = 0, release
  await slow.route(/\/notes$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    posts++
    if (answer === 'never') return
    if (answer === 'held') await new Promise((ok) => (release = ok))
    if (answer === 'late') await new Promise((ok) => setTimeout(ok, 1200))
    if (answer !== 'lost') return route.continue()
    await route.fetch() // the server writes the note, and its answer never comes back
    return route.abort()
  })
  const CARD = '[data-dialog="note"]'
  const write = async (words) => {
    await slow.evaluate(() => window.__studio.commands.run('notes.open'))
    await slow.locator(`${CARD} textarea`).fill(words)
  }
  const many = (words) => saved().filter((n) => n.text === words).length
  const done = () => slow.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 10000 })
  await write('lưu ba lần')
  for (let i = 0; i < 3; i++) await slow.keyboard.press('Control+Enter')
  await done()
  report.oneNote = { posts, late: many('lưu ba lần') }
  // While a save is on its way the card says so and takes nothing more: it would not be in the note.
  const taken = () => slow.evaluate((c) => {
    const d = document.querySelector(c), s = d.querySelector('[data-hook="note-saving"]'), ink = d.querySelectorAll('[data-hook="note-picture"] canvas')[1]
    return {
      says: s?.checkVisibility() ? s.textContent : '', role: s?.getAttribute('role'), words: d.querySelector('textarea').value,
      ring: ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data.some(Boolean),
      off: [...d.querySelectorAll('[data-hook="dialog-footer"] button:disabled')].map((b) => b.dataset.cmd),
    }
  }, CARD)
  const more = async () => {
    await slow.locator(CARD + ' textarea').press('End')
    await slow.keyboard.type(' thêm')
    const b = await slow.locator('[data-hook="note-picture"] canvas').first().boundingBox()
    await slow.mouse.move(b.x + 40, b.y + 40)
    await slow.mouse.down()
    await slow.mouse.move(b.x + 160, b.y + 160, { steps: 4 })
    await slow.mouse.up()
    return taken()
  }
  answer = 'held'
  await write('chờ máy chủ')
  await slow.keyboard.press('Control+Enter')
  report.saving = await more()
  release()
  await done()
  report.saving.saved = saved().at(-1).text
  assert.deepEqual(report.saving, { says: 'Đang lưu ghi chú…', role: 'status', words: 'chờ máy chủ', ring: false, off: ['notes.unmark', 'notes.close', 'notes.save'], saved: 'chờ máy chủ' }, 'the card while its note is being saved: ' + JSON.stringify(report.saving))
  // A server that never answers: told within 10 s, and the card takes words and rings again.
  answer = 'never'
  await write('không trả lời')
  await slow.keyboard.press('Control+Enter')
  await slow.waitForSelector(CARD + ' [data-hook="note-problem"]:not([hidden])', { timeout: 13000 }).catch(() => {})
  report.never = await more()
  answer = 'now'
  await slow.keyboard.press('Control+Enter')
  await done()
  report.never.saved = many('không trả lời thêm')
  assert.deepEqual(report.never, { says: '', role: 'status', words: 'không trả lời thêm', ring: true, off: [], saved: 1 }, 'the card of a save nobody answered: ' + JSON.stringify(report.never))
  answer = 'late'
  // Esc once it is on its way does not offer to drop what is then saved.
  const drop = slow.locator('[data-dialog="note-discard"] button', { hasText: 'Bỏ ghi chú' })
  await write('bỏ khi đang lưu')
  await slow.keyboard.press('Control+Enter')
  await slow.keyboard.press('Escape')
  report.dropped = { asked: await drop.count() }
  if (report.dropped.asked) await drop.click()
  await done()
  report.dropped.saved = many('bỏ khi đang lưu')
  // Ctrl+Enter on the question saves the note: the question is answered, and goes.
  await write('hỏi rồi lưu')
  await slow.keyboard.press('Escape')
  await drop.waitFor()
  await slow.keyboard.press('Control+Enter')
  report.dropped.askedStill = await drop.count()
  await done()
  report.dropped.savedToo = many('hỏi rồi lưu')
  assert.deepEqual(report.dropped, { asked: 0, saved: 1, askedStill: 0, savedToo: 1 }, 'a note dropped while it is being saved: ' + JSON.stringify(report.dropped))
  // The card opened after it stays, with its text.
  await write('ghi chú viết sau')
  await slow.waitForTimeout(1800)
  report.oneNote.next = await slow.evaluate((c) => document.querySelector(c + ' textarea')?.value ?? null, CARD)
  // The answer is lost: the card stays, and saving again writes the same note.
  answer = 'lost'
  if (report.oneNote.next === null) await write('ghi chú viết sau')
  await slow.keyboard.press('Control+Enter')
  await slow.waitForFunction((c) => !document.querySelector(c + ' [data-cmd="notes.save"]').disabled, CARD, { timeout: 10000 })
  // Why, in the Studio's words, read out at once, with the words still on the card; gone once the next save starts.
  const problem = () => slow.evaluate((c) => {
    const p = document.querySelector(c + ' [data-hook="note-problem"]'), r = p?.getBoundingClientRect()
    return p && { shown: p.checkVisibility() && r.bottom <= innerHeight, role: p.getAttribute('role'), says: p.innerText.replace(/\s*\n+\s*/g, ' '), kept: document.querySelector(c + ' textarea').value }
  }, CARD)
  report.noAnswer = await problem()
  answer = 'late'
  await slow.keyboard.press('Control+Enter')
  report.noAnswer.whileAgain = (await problem()).shown
  answer = 'now'
  await done()
  report.oneNote.lost = many('ghi chú viết sau')
  report.oneNote.entries = saved().at(-1).history.length
  assert.deepEqual(report.oneNote, { posts: 1, late: 1, next: 'ghi chú viết sau', lost: 1, entries: 1 }, 'one card wrote more than one note, or closed another card')
  assert.deepEqual(report.noAnswer, { shown: true, role: 'alert', says: 'Máy chủ dự án không trả lời. Xem Studio còn chạy không. Ghi chú vẫn còn ở đây: bấm Lưu để thử lại.', kept: 'ghi chú viết sau', whileAgain: false }, 'a save without an answer: ' + JSON.stringify(report.noAnswer))
  // OK on a note without the server says the same, not the browser's "Failed to fetch". A command that fails is an error of
  // the page too (ui/commands.ts fire()): these are ours.
  answer = 'lost'
  const before = errors.length
  await slow.evaluate(() => {
    const b = document.createElement('button') // any button that runs the command, as a card's OK does
    const id = window.__studio.notes.notes[0].id
    b.onclick = () => window.__studio.commands.run('notes.accept', id)
    document.body.append(b)
    b.click()
  })
  await slow.waitForTimeout(600)
  report.acceptWords = errors.splice(before)
  assert(report.acceptWords.length > 0 && report.acceptWords.every((m) => m.startsWith('Máy chủ dự án không trả lời')), 'a note action without the server: ' + JSON.stringify(report.acceptWords))
  await slow.close()

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-notes.json'), JSON.stringify(report, null, 2))
  console.log('studio-notes passed:', JSON.stringify(report))
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
