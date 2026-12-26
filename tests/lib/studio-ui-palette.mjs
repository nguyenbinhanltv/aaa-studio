// Studio upgrade U3.12 (docs/planning/studio-upgrade.md, "Palette quality"): the `palette` part of tests/studio-ui.mjs
// (node tests/studio-ui.mjs <buildDir> palette), at 1366x768, on Tacet Construct.
//   ranked    typing turns the groups into one "Khớp nhất" list, best first: "do tat ca" gives Đo tất cả
//             (perf.measureAll) first, "dtc" (initials) finds it in the first three, a locked row never comes before
//             one that runs; the matched letters are marked (<mark class="ui-command-match">: "Đo", "tất", "cả"); Vừa
//             dùng hides while typing; clearing the box gives the groups back, every row in place
//   words     what a person types for a thing to do finds it, among the first three and not locked, in both languages:
//             save, close or open the project, add a model, a screenshot, FPS, share, open a workspace or a panel; a
//             place has one row (a workspace had four)
//   moves     typing a space after the same words moves no row (0 childList records in the list); one keystroke's
//             filter time is recorded, not blocking
//   recents   a choice run with Enter comes back as "recent:camera.shot#portrait" (its argument, not its place), saved
//             as { v: 2, rows }; a planted recent whose item went is dropped and one by argument resolves to that
//             item; the old plain array (by place) is not read
//   names     (UX4) with nothing typed no name is listed and no sound or effect list is asked for; "hong nguyet" gives the
//             move first and Enter plays it in Kỹ năng VFX; a clip opens in Hoạt ảnh, a sound in Thư viện SFX, a
//             reference effect in Thư viện VFX; a move of another item puts that item on stage
//   storage   with localStorage.setItem throwing, Enter on a row still runs its command
//   focus     Esc closes the palette and the focus goes back to the control it came from
//   project   in a project made in the Studio, with no moves, sounds, effects or Training room, each of those four
//             workspaces has one row, locked with its reason, and no other row names it or a tab only it has; Studio
//             Demo, which has all seven, keeps every row
//   long      a model with a name of 150 letters keeps the rows inside the search box: two lines of it, all of it on the
//             row one is on; a row called by its button has no key or second line run into its name
//   nothing   "Không thấy gì khớp" shows when no row does, and not under locked rows that match
// The key conflict check is in the keys part. Writes <buildDir>/studio-ui-palette.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

export async function palette({ open, outDir }) {
  const report = {}
  const page = await open(1366, 768)
  const seen = []
  page.on('pageerror', (e) => seen.push(e.message))
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const openIt = async () => {
    await page.keyboard.press('Control+k')
    await page.waitForFunction(() => window.__studio.palette.shown)
  }
  const closeIt = async () => {
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !window.__studio.palette.shown)
  }
  const typed = async (text) => {
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('Backspace')
    await page.keyboard.type(text, { delay: 10 })
    await wait(80)
    return ev(() => window.__studio.palette.find(document.querySelector('[data-dialog="palette"] [data-hook="command-input"]').value))
  }
  const groups = () => ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-group"]')].filter((g) => !g.hidden).map((g) => g.querySelector('[data-hook="command-heading"]')?.textContent))

  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await wait(600)

  // ---- ranked ----
  await ev(() => document.activeElement?.blur())
  await openIt()
  const all = await ev(() => window.__studio.palette.find(''))
  const rows = await typed('do tat ca')
  const marks = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')][0]?.querySelectorAll('mark[data-hook="command-match"]').length)
  const markText = await ev(() => [...([...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')][0]?.querySelectorAll('mark[data-hook="command-match"]') ?? [])].map((m) => m.textContent))
  const typingGroups = await groups()
  const lockedFirst = rows.findIndex((r) => r.disabled), openLast = rows.findLastIndex((r) => !r.disabled)
  const initials = (await typed('dtc')).slice(0, 3).map((r) => r.id)
  await typed('do tat ca')
  // ---- words ----
  report.words = {}
  for (const [id, asked] of Object.entries({
    'project.edit': ['luu du an', 'dong du an', 'mo du an', 'them model', 'save project', 'close project', 'open project', 'import model'],
    'qa.shot': ['chup anh', 'screenshot'],
    'perf.hud': ['fps'],
    'link.copy': ['chia se', 'share'],
    'ws.animation': ['hoat anh', 'mo hoat anh', 'animation', 'open animation'],
    'ui.show#panel:audio': ['am luong', 'mo bang am luong', 'volume panel'],
  }))
    for (const text of asked) {
      const at = (await typed(text)).slice(0, 3).find((r) => r.id === id)
      report.words[text] = at ? (at.disabled ? 'locked' : 'found') : 'nothing'
    }
  assert.deepEqual(Object.entries(report.words).filter(([, x]) => x !== 'found'), [], 'words that do not find what they ask for')
  report.once = (await typed('hoat anh')).filter((r) => /^(ws|ui)\./.test(r.id)).map((r) => r.id)
  assert.deepEqual(report.once, ['ws.animation'], 'rows that open Hoạt ảnh')
  await typed('do tat ca')
  // ---- moves: the same words again, with a space: no row moves ----
  const moved = await ev(async () => {
    const list = document.querySelector('[data-dialog="palette"] [data-hook="command-list"]'), input = document.querySelector('[data-dialog="palette"] [data-hook="command-input"]')
    const log = []
    const mo = new MutationObserver((m) => log.push(...m.filter((x) => x.type === 'childList')))
    mo.observe(list, { childList: true, subtree: true })
    input.value = 'do tat ca '
    input.dispatchEvent(new Event('input'))
    await new Promise((r) => setTimeout(r, 50))
    mo.disconnect()
    const t0 = performance.now()
    for (const q of ['g', 'gh', 'ghi', 'ghi c', 'ghi ch', 'ghi chu']) (input.value = q), input.dispatchEvent(new Event('input'))
    return { records: log.length, what: log.slice(0, 5).map((x) => (x.target.className || x.target.nodeName) + ' +' + x.addedNodes.length + ' -' + x.removedNodes.length + ' ' + (x.addedNodes[0]?.textContent ?? '').slice(0, 30)), msPerKey: Math.round(((performance.now() - t0) / 6) * 100) / 100 }
  })
  const cleared = await typed('')
  const idleGroups = await groups()
  report.ranked = { rows: all.length, top: rows.slice(0, 4), marks, markText, typingGroups, lockedFirst, openLast, initials, moved, cleared: cleared.length, idleGroups: idleGroups.slice(0, 3) }
  assert.equal(rows[0]?.id, 'perf.measureAll', '"do tat ca" does not give Đo tất cả first: ' + JSON.stringify(rows.slice(0, 4)))
  assert.deepEqual(markText, ['Đo', 'tất', 'cả'], 'the matched letters of Đo tất cả: ' + JSON.stringify(markText))
  assert.deepEqual(typingGroups, ['Khớp nhất'], 'while typing, one ranked group: ' + JSON.stringify(typingGroups))
  assert(lockedFirst < 0 || lockedFirst > openLast, 'a locked row before one that runs: ' + JSON.stringify(rows.map((r) => r.disabled)))
  assert(initials.includes('perf.measureAll'), '"dtc" does not find Đo tất cả: ' + JSON.stringify(initials))
  assert.equal(moved.records, 0, 'the same words moved rows: ' + JSON.stringify(moved))
  assert.equal(cleared.length, all.length, 'clearing the box does not give every row back')
  assert(!idleGroups.includes('Khớp nhất'), 'the ranked group stays with nothing typed')
  // With nothing typed too: the first row runs, a group lists what is locked last, and a group of nothing else is after the
  // others. Stopping a long task is one of those while none runs.
  const idle = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-group"]')].filter((g) => !g.hidden).map((g) => [...g.querySelectorAll('[data-hook="command-item"]:not([hidden])')].map((e) => e.getAttribute('aria-disabled') === 'true')))
  const sorted = (l) => l.every((x, i) => !i || +l[i - 1] <= +x)
  assert(!idle[0][0] && idle.every(sorted) && sorted(idle.map((g) => g.every(Boolean))), 'locked rows before those that run, with nothing typed: ' + JSON.stringify(idle.map((g) => g.map(Number).join(''))))
  const stop = cleared.find((r) => r.id === 'task.cancel')
  assert(stop?.disabled, 'a long task can be stopped while none runs: ' + JSON.stringify(stop))
  await closeIt()

  // ---- recents ----
  await openIt()
  await typed('goc may chan dung')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.__studio.palette.shown)
  await wait(300)
  const shot = await ev(() => window.__studio.state().shot)
  const key = await ev(() => Object.keys(localStorage).find((k) => k.endsWith(':vesper_studio_palette_v1')))
  const saved = await ev((k) => JSON.parse(localStorage.getItem(k)), key)
  await openIt()
  const firstRow = await ev(() => { const g = [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-group"]')].find((x) => !x.hidden); return { heading: g?.querySelector('[data-hook="command-heading"]')?.textContent, id: g?.querySelector('[data-hook="command-item"]')?.dataset.id } })
  const recentWhileTyping = (await typed('chan dung')).filter((r) => r.id.startsWith('recent:')).length
  await closeIt()
  const recentIds = async (value) => {
    await ev(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value])
    await openIt()
    const ids = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]')].map((e) => e.dataset.id).filter((id) => id.startsWith('recent:')))
    const label = await ev(() => document.querySelector('[data-dialog="palette"] [data-hook="command-item"][data-id^="recent:"] [data-hook="command-label"]')?.textContent ?? null)
    await closeIt()
    return { ids, label }
  }
  const planted = await recentIds({ v: 2, rows: ['item.choose#no-such-item', 'item.choose#tacet'] })
  const old = await recentIds(['camera.shot#1', 'item.choose#0'])
  report.recents = { shot, saved, firstRow, recentWhileTyping, planted, old }
  assert.equal(shot, 'portrait', 'Enter on "Góc máy: chân dung" did not run it')
  assert.deepEqual(saved?.v === 2 && saved.rows[0], 'camera.shot#portrait', 'Vừa dùng as saved: ' + JSON.stringify(saved))
  assert.deepEqual(firstRow, { heading: 'Vừa dùng', id: 'recent:camera.shot#portrait' }, 'the choice run last does not come first by its argument: ' + JSON.stringify(firstRow))
  assert.equal(recentWhileTyping, 0, 'Vừa dùng rows show twice while typing')
  assert.deepEqual(planted.ids, ['recent:item.choose#tacet'], 'a recent whose item went, or one by argument: ' + JSON.stringify(planted))
  assert(/Tacet/.test(planted.label ?? ''), 'item.choose#tacet does not name Tacet: ' + planted.label)
  assert.deepEqual(old.ids, [], 'the old list by place is read: ' + JSON.stringify(old))

  // ---- names: moves, clips, sounds and effects by name (apps/studio/finder.ts) ----
  await ev(() => window.__studio.choose('hiyuki'))
  await page.waitForFunction(() => window.__studio.state().item === 'hiyuki', null, { timeout: 30000 })
  await openIt()
  const idleNames = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')].filter((e) => /^find\.open#/.test(e.dataset.id)).length)
  await closeIt()
  // `there`: what the choice leads to has come (a reference effect opens a room, slowly on a busy computer). The page is
  // read 1.5 s after that, so what goes away again is seen too.
  const byName = async (words, want, there) => {
    await openIt()
    await typed(words)
    // Sounds and effects load with the first letter.
    await page.waitForFunction((want) => document.querySelector('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')?.textContent.includes(want), want, { timeout: 30000 }).catch(() => {})
    const first = await ev(() => { const e = document.querySelector('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])'); return e && [e.querySelector('[data-hook="command-label"]')?.textContent, e.textContent] })
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !window.__studio.palette.shown)
    const at = () => ev(() => ({ ws: document.querySelector('#studio').dataset.ws, item: window.__studio.state().item, active: window.__studio.vfx.active()?.name ?? null, sound: document.querySelector('#studio [data-sfx][aria-pressed="true"]')?.dataset.sfx ?? null, room: window.__studio.vfx.room()?.id ?? null }))
    for (const t0 = Date.now(); !there(await at()) && Date.now() - t0 < 30000; ) await wait(100)
    await wait(1500)
    return { first, ...(await at()) }
  }
  report.names = {
    idleNames,
    move: await byName('hong nguyet', 'Hồng Nguyệt', (x) => x.ws === 'vfx' && x.active === 'Hồng Nguyệt'),
    clip: await byName('chao don', 'Chào đón', (x) => x.ws === 'animation'),
    other: await byName('don do duoc', 'Đòn đỡ được', (x) => x.ws === 'vfx' && x.item === 'tacet'),
    effect: await byName('thien tram', 'Thiên trảm', (x) => x.ws === 'library' && x.room === 'vendor'),
    sound: await byName('rut kiem 1', 'Rút kiếm 1', (x) => x.ws === 'sfx' && x.sound),
  }
  const N = report.names
  assert.equal(idleNames, 0, 'names are listed with nothing typed')
  assert(N.move.first?.[0] === 'Hồng Nguyệt' && /Chiêu/.test(N.move.first[1]) && N.move.ws === 'vfx' && N.move.active === 'Hồng Nguyệt', '"hong nguyet": ' + JSON.stringify(N.move))
  assert(/Clip/.test(N.clip.first?.[1]) && N.clip.ws === 'animation', '"chao don": ' + JSON.stringify(N.clip))
  assert(N.other.ws === 'vfx' && N.other.item === 'tacet', "a move of another item: " + JSON.stringify(N.other))
  assert(/Hiệu ứng/.test(N.effect.first?.[1]) && N.effect.ws === 'library' && N.effect.room === 'vendor', '"thien tram": ' + JSON.stringify(N.effect))
  assert(/Âm/.test(N.sound.first?.[1]) && N.sound.ws === 'sfx' && N.sound.sound, '"rut kiem 1": ' + JSON.stringify(N.sound))
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await ev(() => window.__studio.ui.show('ws:animation'))
  await wait(300)

  // ---- storage: a write that throws does not stop the command ----
  await ev(() => window.__studio.shot('full'))
  await wait(200)
  await ev(() => {
    window.__setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError') }
  })
  await openIt()
  const portrait = await typed('goc may chan dung')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.__studio.palette.shown)
  await wait(300)
  const shotThrown = await ev(() => window.__studio.state().shot)
  await ev(() => { Storage.prototype.setItem = window.__setItem; delete window.__setItem })
  report.storage = { row: portrait[0]?.id, shot: shotThrown }
  assert.equal(report.storage.shot, 'portrait', 'a storage error stopped the command: ' + JSON.stringify(report.storage))

  // ---- focus goes back ----
  const from = await ev(() => { const b = document.querySelector('#studio [data-ui="ws:animation"]'); b.focus(); return document.activeElement === b })
  await openIt()
  const inBox = await ev(() => document.activeElement?.matches('[data-hook="command-input"]'))
  await closeIt()
  await wait(100)
  const back = await ev(() => document.activeElement === document.querySelector('#studio [data-ui="ws:animation"]'))
  report.focus = { from, inBox, back }
  assert.deepEqual(report.focus, { from: true, inBox: true, back: true }, 'focus in and back: ' + JSON.stringify(report.focus))

  // ---- a long file name, at 1024x700 ----
  const small = await open(1024, 700)
  small.on('pageerror', (e) => seen.push(e.message))
  await small.evaluate(async () => (await window.__studio.ready, window.__studio.ui.show('ws:character')))
  const longName = 'nhan_vat_' + 'ten_dai_'.repeat(18) + 'cuoi.glb'
  await small.setInputFiles('#studio input[type=file][data-local]', { name: longName, mimeType: 'model/gltf-binary', buffer: fs.readFileSync('tests/fixtures/projects/minimal/content/triangle.glb') })
  await small.waitForFunction(() => window.__studio.state().item.startsWith('local:'), null, { timeout: 30000 })
  await small.keyboard.press('Control+k')
  await small.keyboard.type('nhan vat ten dai')
  const long = '[data-dialog="palette"] [data-hook="command-item"][data-id^="item.choose#local:"]'
  await small.waitForSelector(long + '[aria-selected="true"]', { timeout: 10000 })
  const fits = () => small.evaluate((q) => {
    const box = document.querySelector('[data-dialog="palette"]').getBoundingClientRect(), input = document.querySelector('[data-dialog="palette"] [data-hook="command-input"]').getBoundingClientRect()
    const row = document.querySelector(q), name = row.querySelector('[data-hook="command-label"]'), words = document.createRange()
    words.selectNodeContents(name)
    return { on: row.getAttribute('aria-selected') === 'true', inside: input.left > box.left && [row, name, words].every((e) => { const r = e.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right }), lines: Math.round(name.clientHeight / parseFloat(getComputedStyle(name).lineHeight)), whole: name.scrollHeight <= name.clientHeight + 1 }
  }, long)
  report.long = [await fits()]
  // Every item's row: the first is the one chosen, and the long one keeps to two lines.
  await small.fill('[data-dialog="palette"] [data-hook="command-input"]', 'chon muc')
  await small.waitForFunction((q) => document.querySelector(q)?.getAttribute('aria-selected') === 'false', long, { timeout: 10000 })
  report.long.push(await fits())
  const called = await small.evaluate(() => (window.__studio.palette.find(''), ['practice.standIn', 'fight.reset'].map((id) => document.querySelector(`[data-dialog="palette"] [data-id="${id}"] [data-hook="command-label"]`).textContent)))
  await small.close()
  assert.deepEqual(report.long.map((x) => [x.on, x.inside]), [[true, true], [false, true]], 'a long file name in the search: ' + JSON.stringify(report.long))
  assert(report.long[0].whole && report.long[1].lines === 2, 'a long file name in the search: ' + JSON.stringify(report.long))
  assert.deepEqual(called, ['Đấu thủ tạm', 'Đặt lại trận đấu'], 'a row called by its button')

  // ---- a project without some of the workspaces ----
  const leads = async (p) => {
    const rows = await p.evaluate(() => (window.__studio.palette.open(), window.__studio.palette.find('').map((r) => ({ ...r, says: document.querySelector(`[data-dialog="palette"] [data-id="${CSS.escape(r.id)}"]`).textContent }))))
    await p.evaluate(() => window.__studio.palette.close())
    const to = (cmd) => rows.filter((r) => r.id.startsWith(cmd + '#')).map((r) => r.id.slice(cmd.length + 1))
    const ws = rows.filter((r) => /^ws\./.test(r.id))
    return { show: to('ui.show'), twice: rows.filter((r) => /^(ui\.toggle|ws\.show)/.test(r.id)).length, ws: ws.filter((r) => !r.disabled).map((r) => r.id.slice(3)), locked: ws.filter((r) => r.disabled).map((r) => [r.id, r.says]) }
  }
  const demo = await leads(page)
  const made = await ev(() => fetch('/__studio/projects', { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Sân trống' }) }).then((r) => r.json()))
  const bare = await open(1366, 768, '?project=' + made.id)
  bare.on('pageerror', (e) => seen.push(e.message))
  await bare.evaluate(() => window.__studio.ready)
  const empty = await leads(bare)
  // Words that only the locked rows match, then words nothing does.
  report.nothing = await bare.evaluate(() => {
    const says = (q) => (window.__studio.palette.find(q), [document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])').length > 0, document.querySelector('[data-dialog="palette"] [data-hook="command-empty"]').checkVisibility()])
    window.__studio.palette.open()
    const out = { locked: says('phong tap'), none: says('qqqq'), all: says('') }
    window.__studio.palette.close()
    return out
  })
  assert.deepEqual(report.nothing, { locked: [true, false], none: [false, true], all: [true, false] }, '[rows show, "Không thấy gì khớp" shows]: ' + JSON.stringify(report.nothing))
  await bare.close()
  report.project = { demo, empty }
  const ALL = ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'library', 'arena'],
    HAS = ['character', 'charakuru', 'animation', 'library'],
    GONE = ['tab:shader', 'tab:skill', 'tab:sound', 'tab:checks', 'dock:compare', 'dock:dossier']
  assert.deepEqual([demo.ws, demo.locked, GONE.filter((id) => !demo.show.includes(id)), demo.twice], [ALL, [], [], 0], 'Studio Demo misses a row, or has one twice: ' + JSON.stringify(demo))
  assert.deepEqual([empty.ws, empty.show.filter((id) => GONE.includes(id))], [HAS, []], 'a row leads to a workspace the project does not have: ' + JSON.stringify(empty))
  assert.deepEqual(empty.show, demo.show.filter((id) => !GONE.includes(id) && id !== 'panel:audio'), 'a tab the project has is not listed')
  assert.deepEqual(empty.locked.map(([id, says]) => [id, /Khóa: Dự án chưa có/.test(says)]), ALL.filter((id) => !HAS.includes(id)).map((id) => ['ws.' + id, true]), 'the three it does not have, locked with the reason: ' + JSON.stringify(empty.locked))

  await page.close()
  assert.deepEqual(seen, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-palette.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui palette ->', path.join(outDir, 'studio-ui-palette.json'), JSON.stringify({ rows: report.ranked.rows, top: report.ranked.top[0]?.id, msPerKey: report.ranked.moved.msPerKey }))
}
