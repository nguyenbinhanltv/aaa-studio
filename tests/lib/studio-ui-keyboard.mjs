// Studio v3, round F2 (v2's L8): the `keyboard` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> keyboard).
// The main tasks with the keyboard only, at 1366x768: no mouse event reaches the page (counted), every step is a key
// press or typed text, and the page is only read in between:
//   choose HIYUKI (Alt+1, F6 to the browser, the tree's search or typeahead, Enter), play Hiyuki_Loi_Giang (Alt+3,
//   Ctrl+K "clip hiyuki_loi_giang"), go to a frame (Esc, Space, →), write and save a note (N, text, Ctrl+Enter), open
//   Hiệu năng (Ctrl+K "mo tab hieu nang"), run and stop "Đo tất cả" on the construct, the item with moves since 2026-12-21 (Ctrl+K "chon muc tacet", Ctrl+K
//   "do tat ca tung chieu", then Ctrl+K "dung viec"), type a
//   uniform's value (Alt+4, Ctrl+K "mo tab shader", Ctrl+K "quet vat lieu", F6 to the inspector, Tab to the first number
//   box, the value, Enter), undo it (Esc, Ctrl+Z), open and close the guide (?, Esc).
//   Then on the transport bar: with the focus on Play, Space presses it and ← → go frame by frame, the focus staying.
// Then: single-character shortcuts turned off by keyboard (the guide's switch) leave R doing nothing and Ctrl+K working,
// and on again; docs/studio/guide.md's key table equals the guide's (tools/studio/keys-doc.mjs). The number of key presses
// is printed and written to <buildDir>/studio-ui-keyboard.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { docTable, guideTable } from '../../tools/studio/keys-doc.mjs'

/** HU7: Ctrl+S in the Training room under control saves once, the browser does not get the key, and the fight goes on.
 *  `page` stands on an item with moves. The other places of the key are tests/studio-save.mjs's: harbour has no fight. */
export async function saveInTheFight(page) {
  const ev = (fn, arg) => page.evaluate(fn, arg), saves = []
  const count = (r) => r.method() === 'POST' && r.url().endsWith('/editor') && r.postDataJSON()?.action === 'save' && saves.push(r)
  page.on('request', count)
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 20000 })
  const said = () => ev(() => document.querySelector('[data-ui="toasts"]')?.textContent ?? '')
  const press = async (words) => {
    await page.keyboard.press('Control+s')
    await page.waitForFunction((w) => document.querySelector('[data-ui="toasts"]')?.textContent.includes(w), words, { timeout: 10000 }).catch(async () => assert.fail(`"${words}" expected in the fight, got "${await said()}"`))
    return [saves.length, await ev(() => window.__studio.practice.captured)]
  }
  await ev(() => window.__studio.shader.save('trong trận'))
  assert.deepEqual(await press('Đã lưu'), [1, true], 'Ctrl+S in the fight: saves, still under control')
  assert.deepEqual(await press('Dự án không có gì mới để lưu'), [1, true], 'Ctrl+S in the fight with nothing left to save')
  assert(await ev(() => !dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', metaKey: true, bubbles: true, cancelable: true }))), 'the browser gets Cmd+S in the fight')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  page.off('request', count)
}

export async function keyboard({ open, outDir, errors }) {
  const report = { steps: [], keys: 0 }
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  await ev(() => {
    window.__mouse = 0
    // A click Enter or Space makes on a button has detail 0; one from a mouse has 1 or more.
    for (const t of ['pointerdown', 'mousedown', 'wheel', 'click']) addEventListener(t, (e) => e.isTrusted && (t !== 'click' || e.detail !== 0) && (window.__mouse += 1), true)
  })
  let keys = 0
  const press = async (k, n = 1) => {
    for (let i = 0; i < n; i++) await page.keyboard.press(k)
    keys += n
  }
  const type = async (text) => {
    await page.keyboard.type(text, { delay: 15 })
    keys += [...text].length
  }
  const step = (name, at) => report.steps.push({ name, keys: keys - at })
  /** Ctrl+K, the words, Enter: the first row that shows. */
  const palette = async (words) => {
    await press('Control+k')
    await page.waitForFunction(() => window.__studio.palette.shown)
    await type(words)
    await wait(150)
    const rows = await ev((w) => window.__studio.palette.find(w), words)
    ;(report.rows ??= {})[words] = rows.slice(0, 6)
    const first = rows.find((r) => !r.disabled)?.label
    await press('Enter')
    await page.waitForFunction(() => !window.__studio.palette.shown)
    await wait(300)
    return first
  }
  const active = () => ev(() => { const a = document.activeElement; return { tag: a?.tagName, type: a?.type, role: a?.getAttribute('role'), region: a?.closest('[data-ui]')?.dataset.ui, uniform: a?.closest('[data-uniform]')?.dataset.uniform, boxes: a?.closest('[data-uniform]')?.querySelectorAll('input[type=number]').length } })
  /** F6 until the focus is in that region. */
  const toRegion = async (ui) => {
    for (let i = 0; i < 10; i++) {
      if ((await ev((u) => !!document.activeElement?.closest(`[data-ui="${u}"]`), ui))) return
      await press('F6')
    }
    throw new Error('F6 did not reach ' + ui)
  }
  // Start on another item, so choosing HIYUKI changes something.
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await wait(500)

  // 1. HIYUKI, in the Nhân vật tree.
  let at = keys
  await press('Alt+1')
  await wait(300)
  await toRegion('browser')
  if ((await active()).tag === 'INPUT') {
    await type('hiyuki')
    await press('Enter')
  } else {
    await type('hi')
    await press('Enter')
  }
  await page.waitForFunction(() => window.__studio.state().item === 'hiyuki', null, { timeout: 30000 })
  // Her clips come once her model is in.
  await page.waitForFunction(() => window.__studio.tl.list().some((c) => c.name === 'Hiyuki_Loi_Giang'), null, { timeout: 30000 })
  await wait(600)
  step('chọn HIYUKI', at)

  // 2. Hiyuki_Loi_Giang in Hoạt ảnh.
  at = keys
  await press('Alt+3')
  await wait(300)
  report.clipRow = await palette('clip hiyuki_loi_giang')
  assert(/Hiyuki_Loi_Giang/.test(report.clipRow ?? ''), 'Ctrl+K "clip hiyuki_loi_giang": ' + JSON.stringify(report.rows['clip hiyuki_loi_giang']))
  await page.waitForFunction(() => window.__studio.tl.clip === 'Hiyuki_Loi_Giang', null, { timeout: 10000 })
  step('phát Hiyuki_Loi_Giang', at)

  // 3. One frame: the stage has the focus after Esc, Space stops, → steps.
  at = keys
  await press('Escape')
  await wait(800)
  await press('Space')
  await wait(200)
  const f0 = await ev(() => ({ stopped: window.__studio.tl.stopped, t: window.__studio.now().t, fps: window.__studio.tl.fps }))
  await press('ArrowRight')
  await wait(200)
  const f1 = await ev(() => ({ stopped: window.__studio.tl.stopped, t: window.__studio.now().t, fps: window.__studio.tl.fps }))
  report.frame = [f0, f1]
  assert(f0.stopped && f1.stopped && Math.abs((f1.t - f0.t) * f0.fps - 1) < 0.05, 'Space then →: ' + JSON.stringify(report.frame))
  step('tới một frame', at)

  // The same from Play on the transport bar: Space is the button's, the arrows go frame by frame, the focus stays.
  await page.focus('#studio [data-ui="transport"] [data-act="play"]')
  const onBar = () => ev(() => ({ stopped: window.__studio.tl.stopped, frame: Math.round(window.__studio.now().t * window.__studio.tl.fps), act: document.activeElement.dataset.act }))
  const bar = [await onBar()]
  for (const k of ['ArrowLeft', 'Space', 'Space', 'ArrowRight']) { await page.keyboard.press(k); await wait(200); bar.push(await onBar()) }
  report.bar = bar
  assert(bar.every((b) => b.act === 'play') && bar.map((b) => +b.stopped).join('') === '11011' && bar[1].frame === bar[0].frame - 1 && bar[4].frame === bar[3].frame + 1, 'the keys on the transport bar: ' + JSON.stringify(bar))
  await press('Escape')

  // 4. A note: N, the words, Ctrl+Enter.
  at = keys
  const n0 = await ev(() => window.__studio.notes.notes.length)
  await press('n')
  await page.waitForFunction(() => window.__studio.notes.writing, null, { timeout: 10000 })
  await wait(300)
  await type('Thử bằng bàn phím: tay trái lệch')
  await press('Control+Enter')
  await page.waitForFunction((n) => !window.__studio.notes.writing && window.__studio.notes.notes.length === n + 1, n0, { timeout: 15000 })
  step('viết và lưu ghi chú', at)

  // 5. Hiệu năng.
  at = keys
  report.perfRow = await palette('mo tab hieu nang')
  assert(await ev(() => document.querySelector('#studio [data-ui="dock:performance"]').getAttribute('aria-selected') === 'true' && document.querySelector('#studio [data-ui="dock"]').checkVisibility()), 'Hiệu năng is not open: ' + report.perfRow)
  step('mở Hiệu năng', at)

  // 6. "Đo tất cả", then its stop from Ctrl+K.
  at = keys
  // U3.12: the palette ranks, so "do tat ca" alone gives Đo tất cả first (before, it listed Chuyển động's "Quét tất cả"
  // and Đo chiêu ahead of it, and the words "tung chieu" were added to reach it).
  report.itemRow = await palette('chon muc tacet')
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await wait(400)
  report.measureRow = await palette('do tat ca')
  await page.waitForFunction(() => window.__studio.tasks.list().length > 0, null, { timeout: 10000 })
  report.task = await ev(() => window.__studio.tasks.list()[0].label)
  assert.equal(report.task, 'Đo tất cả', 'the job running: ' + report.measureRow)
  await wait(600)
  report.stopRow = await palette('dung viec')
  await page.waitForFunction(() => window.__studio.tasks.list().length === 0, null, { timeout: 30000 })
  step('chạy rồi dừng Đo tất cả', at)

  // 7. A uniform's value in the Shader tab of Kỹ năng VFX.
  at = keys
  await press('Alt+4')
  await wait(400)
  await palette('mo tab shader')
  await palette('quet vat lieu')
  await wait(300)
  await toRegion('inspector')
  let a = await active()
  for (let i = 0; i < 150 && !(a.uniform && a.type === 'number' && a.boxes === 1); i++) {
    await press('Tab')
    a = await active()
  }
  assert(a.uniform && a.type === 'number' && a.boxes === 1, 'Tab found no one-number uniform box: ' + JSON.stringify(a))
  await press('ControlOrMeta+a') // on macOS Ctrl+A goes to the start of the line
  await type('0.5')
  await press('Enter')
  await wait(200)
  const held = await ev(() => window.__studio.shader.heldValues())
  report.uniform = { name: a.uniform, held }
  assert(Object.entries(held).some(([k, v]) => k.endsWith('|' + a.uniform) && v === 0.5), 'the typed value is not held: ' + JSON.stringify(report.uniform))
  step('gõ một giá trị uniform', at)

  // 8. Undo: Esc leaves the box, Ctrl+Z.
  at = keys
  await press('Escape')
  await wait(100)
  await press('Control+z')
  await wait(200)
  report.undone = await ev(() => window.__studio.shader.heldValues())
  assert(!Object.entries(report.undone).some(([k, v]) => k.endsWith('|' + a.uniform) && v === 0.5), 'Ctrl+Z left the typed value: ' + JSON.stringify(report.undone))
  step('hoàn tác', at)

  // 9. The guide: ? opens, Esc closes.
  at = keys
  await press('Shift+Slash')
  await page.waitForSelector('[data-dialog="guide"]', { state: 'visible', timeout: 5000 })
  // UX15: it opens on the keys that work here, with the focus in its search; a search looks through all of them, accents
  // or not; key names are this computer's, and data-key keeps the documents' name.
  const guideRows = () => ev(() => [...document.querySelectorAll('[data-dialog="guide"] dt')].filter((d) => d.checkVisibility()).map((d) => d.dataset.key))
  const guide = { focus: await ev(() => !!document.activeElement?.closest('[data-dialog="guide"] input[type=search]')), here: await guideRows(), where: await ev(() => ['p', 'dd'].map((n) => [...document.querySelectorAll(`[data-dialog="guide"] section ${n}`)].filter((e) => e.checkVisibility() && /trên khung hình và thanh phát/i.test(e.innerText)).length)) }
  await page.keyboard.type('hoan tac')
  guide.found = await guideRows()
  guide.shown = await ev(() => [...document.querySelectorAll('[data-dialog="guide"] dt')].find((d) => d.checkVisibility())?.textContent)
  await ev(() => window.__studio.commands.run('guide.all'))
  guide.all = await guideRows()
  // Its groups fill two columns with no hole beside a short one, and none goes on in the next column.
  guide.columns = await ev(() => {
    const groups = [...document.querySelectorAll('[data-dialog="guide"] section')].filter((e) => e.checkVisibility()), boxes = groups.map((e) => e.getBoundingClientRect())
    const lefts = (all) => new Set(all.map((x) => Math.round(x.left))).size
    const high = Math.max(...boxes.map((x) => x.bottom)) - Math.min(...boxes.map((x) => x.top))
    return { columns: lefts(boxes), full: Math.round((boxes.reduce((n, x) => n + x.height, 0) / (lefts(boxes) * high)) * 100), broken: groups.filter((e) => lefts([...e.querySelectorAll('dt')].filter((d) => d.checkVisibility()).map((d) => d.getBoundingClientRect())) > 1).length }
  })
  report.guide = guide
  assert(guide.focus, 'the guide does not open in its search')
  assert(guide.columns.columns === 2 && guide.columns.full >= 75 && !guide.columns.broken, 'the columns of the guide: ' + JSON.stringify(guide.columns))
  assert.deepEqual(guide.where, [2, 0], 'where the keys work, said once a group and in no row: ' + guide.where)
  assert(guide.here.length > 5 && guide.here.length < guide.all.length, `the guide does not open on this screen's keys: ${guide.here.length} of ${guide.all.length}`)
  assert.deepEqual(guide.found, ['Ctrl+Z'], 'the guide does not find "hoan tac"')
  assert.equal(guide.shown, (await ev(() => /mac/i.test(navigator.platform))) ? '⌘Z' : 'Ctrl+Z', "the key's name is another computer's")
  await press('Escape')
  await page.waitForSelector('[data-dialog="guide"]', { state: 'hidden', timeout: 5000 })
  step('mở và đóng hướng dẫn', at)
  report.keys = keys

  // Single-character shortcuts off from the guide's switch, by keyboard; R then does nothing, Ctrl+K still opens.
  await press('Shift+Slash')
  await page.waitForSelector('[data-dialog="guide"]', { state: 'visible' })
  for (let i = 0; i < 20 && !(await ev(() => document.activeElement?.dataset.cmd === 'keys.single')); i++) await press('Tab')
  await press('Space')
  report.singleOff = await ev(() => ({ saved: JSON.parse(localStorage.getItem('vesper_studio_keys_v1') || '{}').single, checked: document.querySelector('[data-cmd="keys.single"]').getAttribute('aria-checked') }))
  await press('Escape')
  await page.waitForSelector('[data-dialog="guide"]', { state: 'hidden' })
  // A stopped clip on the bar: R would start it again from its first frame. (The construct's strike lasts 1.25 s.)
  await palette('clip strike_dodge')
  await press('Escape')
  await wait(200)
  await press('Space')
  await wait(300)
  const r0 = await ev(() => window.__studio.now().t)
  await press('r')
  await wait(300)
  const r1 = await ev(() => window.__studio.now().t)
  await press('Control+k')
  const paletteOpens = await ev(() => window.__studio.palette.shown)
  await press('Escape')
  await ev(() => window.__studio.commands.run('keys.single', true))
  report.singleOff = { ...report.singleOff, rDidNothing: r0 === r1, paletteOpens }
  assert.deepEqual(report.singleOff, { saved: false, checked: 'true', rDidNothing: true, paletteOpens: true }, 'single-character shortcuts off: ' + JSON.stringify(report.singleOff))

  // The focus ring of a row stands whole inside the list that scrolls it, and that of a tab's panel inside the panel.
  const rings = {}
  for (const [ws, what] of [['animation', '[data-cmd="clip.play"]'], ['animation', '[data-ui="inspector"] [role="tabpanel"]'], ['sfx', '[data-cmd="sfx.pick"]'], ['sfx', '[data-ui="status"] button']]) {
    await ev((w) => window.__studio.ui.show('ws:' + w), ws)
    // The status bar names the bottom panel's tabs while that is closed.
    if (/status/.test(what)) await ev(() => document.querySelector('#studio [data-ui="dock"]').checkVisibility() && window.__studio.commands.run('panel.toggle', 'dock'))
    await page.waitForFunction((what) => [...document.querySelectorAll('#studio ' + what)].some((x) => x.checkVisibility()), what, { timeout: 20000 })
    await wait(300)
    rings[ws + ' ' + what] = await ev((what) => {
      const e = [...document.querySelectorAll('#studio ' + what)].find((x) => x.checkVisibility())
      e.focus({ focusVisible: true })
      const s = getComputedStyle(e), out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset)
      let box = e
      while (!/auto|scroll|hidden|clip/.test(getComputedStyle(box).overflowX)) box = box.parentElement
      const r = e.getBoundingClientRect(), k = box.getBoundingClientRect()
      // A box that does not scroll shows no more above and below either.
      const still = box.scrollHeight <= box.clientHeight + 1, high = !still || (r.top - out >= k.top - 0.5 && r.bottom + out <= k.bottom + 0.5)
      return [s.outlineStyle, box === e ? out <= 0 : high && r.left - out >= k.left - 0.5 && r.right + out <= k.left + box.clientWidth + 0.5]
    }, what)
  }
  report.rings = rings
  assert(Object.values(rings).every(([style, whole]) => style === 'solid' && whole), 'a focus ring is cut by the box round it: ' + JSON.stringify(rings))

  // Going up a list, the row on now stands clear of its group's name, which stays at the top of the list.
  const under = (row, head) => ev(([row, head]) => {
    const r = [...document.querySelectorAll('#studio ' + row)].find((x) => x.checkVisibility()).getBoundingClientRect()
    return Math.max(0, ...[...document.querySelectorAll('#studio ' + head)].filter((h) => h.checkVisibility()).map((h) => h.getBoundingClientRect()).map((h) => Math.min(h.bottom, r.bottom) - Math.max(h.top, r.top)))
  }, [row, head])
  const hidden = { clips: 0, sounds: 0 }
  await ev(async () => { await window.__studio.choose('hiyuki'); await window.__studio.ui.show('ws:animation') })
  await wait(600)
  await ev(() => window.__studio.commands.run('clip.play', 'HYK_CHAIN_6'))
  await wait(500)
  for (let i = 0; i < 40; i++) {
    await ev(() => window.__studio.commands.run('clip.prev'))
    await wait(120)
    if ((await under('[data-clip][aria-current="true"]', '[data-hook="clip-group"]')) > 3) hidden.clips++
  }
  await ev(() => window.__studio.ui.show('ws:sfx'))
  await wait(500)
  await ev(() => [...document.querySelectorAll('#studio [data-sfx]')][60].focus())
  for (let i = 0; i < 30; i++) {
    await press('ArrowUp')
    if ((await under('[data-sfx]:focus', '[data-hook="sfx-group"]')) > 3) hidden.sounds++
  }
  // An item put on stage from elsewhere is in sight in the tree, also when the tree was away at the time.
  await page.setViewportSize({ width: 1366, height: 700 })
  await ev(() => window.__studio.ui.show('ws:character'))
  await ev(() => window.__studio.ui.show('dock:lod'))
  await page.fill('#studio [data-hook="tree-find"]', '') // the words of a step above
  await ev(() => document.activeElement.blur())
  const inTree = async (id) => {
    await page.waitForFunction((id) => window.__studio.state().item === id, id, { timeout: 30000 })
    // It comes into view a frame or two later, on a busy machine more; and it stays there.
    const seen = () => {
      const row = document.querySelector('#studio [data-hook="tree"] [aria-selected="true"]'), r = row?.getBoundingClientRect()
      if (!r) return false
      let box = row.parentElement
      while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
      const k = box.getBoundingClientRect()
      return r.height > 0 && r.top >= k.top - 1 && r.bottom <= k.bottom + 1 && box.scrollHeight > box.clientHeight
    }
    await page.waitForFunction(seen, null, { timeout: 5000 }).catch(() => {})
    await wait(400)
    return ev(seen)
  }
  const sight = []
  for (const id of ['w:xuyen-vu', 'hiyuki']) {
    await ev((id) => window.__studio.choose(id), id)
    sight.push(await inTree(id))
  }
  await ev(() => window.__studio.ui.show('ws:sfx'))
  await ev(() => window.__studio.choose('w:xuyen-vu'))
  await ev(() => window.__studio.ui.show('ws:character'))
  sight.push(await inTree('w:xuyen-vu'))
  assert.deepEqual(sight, [true, true, true], 'the item on stage is out of sight in the tree: ' + sight)
  await page.setViewportSize({ width: 1366, height: 768 })
  report.hidden = hidden
  assert.deepEqual(hidden, { clips: 0, sounds: 0 }, "rows on now behind their group's name: " + JSON.stringify(hidden))

  // A button that goes, or goes off, with what it did leaves the focus on a control beside it, never on nothing.
  const after = async (selector) => {
    await page.waitForFunction((s) => [...document.querySelectorAll('#studio ' + s)].some((b) => b.checkVisibility() && !b.disabled), selector, { timeout: 20000 })
    await ev((s) => [...document.querySelectorAll('#studio ' + s)].find((b) => b.checkVisibility() && !b.disabled).focus({ focusVisible: true }), selector)
    await press('Enter')
    await wait(700)
    return ev((s) => {
      const at = document.activeElement, was = [...document.querySelectorAll('#studio ' + s)].find((b) => b.checkVisibility() && !b.disabled)
      return at === document.body ? 'nothing' : was ? 'the button is still there' : at.getAttribute('role') === 'tab' ? 'tab ' + at.textContent : at.closest('[role="tabpanel"], [data-ui]') ? 'beside it' : at.tagName
    }, selector)
  }
  await ev(async () => { await window.__studio.choose('hiyuki'); await window.__studio.ui.show('ws:animation') })
  await wait(500)
  await ev(() => document.querySelector('#studio [data-ui="dock"]').checkVisibility() && window.__studio.commands.run('panel.toggle', 'dock'))
  await wait(300)
  const kept = { opened: await after('[data-ui="status"] [data-tab="measure"]') }
  await ev(() => window.__studio.commands.run('arena.ground', 'light'))
  await wait(700)
  // Esc right after it, on another control, or when the button has gone and nothing has the focus yet: the button gives the
  // focus to nothing any more.
  await ev(() => [...document.querySelectorAll('#studio [data-cmd="measure.dark"]')].find((b) => b.checkVisibility()).focus())
  await press('Enter')
  await ev(() => [...document.querySelectorAll('#studio [data-ui="dock"] [role="tab"]')].find((b) => b.checkVisibility()).focus())
  await press('Escape')
  await wait(700)
  kept.left = [await ev(() => document.activeElement.tagName)]
  await ev(() => window.__studio.commands.run('arena.ground', 'light'))
  await wait(700)
  await ev(() => {
    const b = [...document.querySelectorAll('#studio [data-cmd="measure.dark"]')].find((b) => b.checkVisibility())
    b.focus(); b.click(); b.blur()
    return window.__studio.commands.run('ui.escape')
  })
  await wait(700)
  kept.left.push(await ev(() => document.activeElement.tagName))
  await ev(() => window.__studio.commands.run('arena.ground', 'light'))
  await wait(700)
  kept.off = await after('[data-cmd="measure.dark"]')
  await ev(() => window.__studio.commands.run('arena.ground', 'light'))
  await ev(async () => { await window.__studio.ui.show('ws:vfx'); await window.__studio.ui.show('tab:shader'); await window.__studio.commands.run('shader.scan') })
  kept.gone = await after('[data-pane="shader"] [data-cmd="play.toggle"]')
  report.kept = kept
  assert.deepEqual(kept, { opened: 'tab Số đo', left: ['BODY', 'BODY'], off: 'beside it', gone: 'beside it' }, 'the focus after a button that went: ' + JSON.stringify(kept))

  // The key table of docs/studio/guide.md is the English guide's.
  const english = await open(1366, 768, '', { studioLang: 'en' })
  const want = await guideTable(english), have = docTable()
  await english.close()
  report.docTable = { rows: want.length - 2, same: JSON.stringify(want) === JSON.stringify(have) }
  assert(report.docTable.same, 'docs/studio/guide.md key table differs from the guide: node tools/studio/keys-doc.mjs <build> --write')

  report.mouse = await ev(() => window.__mouse)
  assert.equal(report.mouse, 0, 'mouse events reached the page')
  await page.close()
  // Ctrl+S reaches the save also where the fight has the keys.
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await saveInTheFight(page)
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-keyboard.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui keyboard ->', path.join(outDir, 'studio-ui-keyboard.json'))
  for (const s of report.steps) console.log(`  ${s.name}: ${s.keys} keys`)
  console.log(`  keyboard only: ${report.keys} key presses for the nine tasks, 0 mouse events; docs key table ${report.docTable.rows} rows, same as the guide`)
}
