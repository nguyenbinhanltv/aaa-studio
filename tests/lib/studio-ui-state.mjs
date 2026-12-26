// Studio v2, loop L7: the `state` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> state).
// One StudioState for the URL, the notes, the baselines and the Phòng tập (apps/studio/state.ts), and the Ctrl+K palette:
//   round     5 states (the keeper on a clip in the portrait shot, and dressed; a combat clip; the crane's move held at a
//             step; the weapon on the dark ground), then every other item: restore(snapshot()) then snapshot() is the
//             same, numbers within 1e-3
//   link      link() opened in a new page holds the same picture: changed <= 0.02 against the first page, for the
//             keeper's clips held at t (both pictures through __studio.replay.grab(), the 16:9 frame)
//   baseline  a baseline saved with the inspector open (the crane's drop) compares with it folded, one comparison per
//             step, changed <= 0.02; it keeps its state and frame version, and its steps are spread over the whole
//             move, past the crate's landing at 0.9 s. "Thêm frame này" is not checked
//   (coming back from the Phòng tập is Studio Demo's: projects/studio-demo/tests/browser/studio-ui.mjs)
//   url       0 history.replaceState in 5 s of a clip playing; at most 4 a second while it is scrubbed
//   notes     a note keeps the state; a click on it goes back there; its card has "Sao chép liên kết"
//   palette   Ctrl+K opens it; "do tat" finds "Đo tất cả"; every command of commands.list() is in it; a locked one
//             says why; the command run last comes first; Esc closes it
// Writes <buildDir>/studio-ui-state.json.
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/** Same shape and values, numbers within `eps`; the paths that differ. */
function differ(a, b, eps = 1e-3, at = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= eps ? [] : [`${at}: ${a} != ${b}`]
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].flatMap((k) => differ(a[k], b[k], eps, at ? `${at}.${k}` : k))
  }
  return a === b ? [] : [`${at}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`]
}
/** Share of pixels where a channel differs by more than 8/255 (apps/studio/replay.ts compare()). */
function changed(a, b) {
  const x = Buffer.from(a, 'base64'), y = Buffer.from(b, 'base64')
  assert.equal(x.length, y.length, 'two pictures of different sizes')
  let n = 0
  for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 8) n++
  return n / (x.length / 4)
}

export async function state({ open, browser, base, outDir, errors }) {
  const report = {}
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const say = (...a) => console.log('  state', ...a)
  const choose = async (id) => { await ev((i) => window.__studio.choose(i), id); await wait(1000) }
  const clips = () => ev(() => [...document.querySelectorAll('#studio [data-clip]')].filter((b) => b.closest('[data-pane]')?.checkVisibility?.() !== false).map((b) => b.dataset.clip))
  const snap = () => ev(() => window.__studio.snapshot())
  const grab = (p = page) => p.evaluate(async () => {
    const f = await window.__studio.replay.grab()
    let s = ''
    for (let i = 0; i < f.data.length; i += 0x8000) s += String.fromCharCode.apply(null, f.data.subarray(i, i + 0x8000))
    return btoa(s)
  })
  /** A clip of the item held at `t`: the one named, else the first that is not an idle and reports its time
   *  (a gameplay clip the game drives itself has no time to hold). A model loads on the first choice: its list counts
   *  once it is there and is not the list of the item before (30 s at most).
   *  With `need` false an item with no such clip is reported and its round trip goes on without one. */
  const clipAt = async (id, name, t, need = true) => {
    const before = (await snap()).item === id ? null : (await clips()).join()
    await choose(id)
    // Its own list: not empty, and not the list of the item before (a model's clips come some seconds after).
    const listed = await page.waitForFunction((before) => {
      const list = [...document.querySelectorAll('#studio [data-clip]')].map((b) => b.dataset.clip)
      return list.length > 0 && list.join() !== before
    }, before, { timeout: 30000 }).then(() => true, () => false)
    const list = listed ? await clips() : []
    const order = name && list.includes(name) ? [name] : [...list.filter((x) => !/idle/i.test(x)), ...list.filter((x) => /idle/i.test(x))]
    for (const c of order.slice(0, 8)) {
      await ev(([c, t]) => { const s = window.__studio; s.tl.pick(c); s.tl.seek(t) }, [c, t])
      await wait(500)
      const n = await ev(() => window.__studio.now())
      if (n.name === c && typeof n.t === 'number') return c
    }
    const why = listed ? `no clip that holds a time among ${order.slice(0, 8)}` : 'no clip list of its own within 30 s'
    if (need) assert.fail(`${id}: ${why}`)
    say(id, `${why}: the round trip of the item without a clip`)
    report.noClip = [...(report.noClip ?? []), `${id}: ${why}`]
    return null
  }

  // ---- round: restore(snapshot()) then snapshot() ---------------------------------------------------------------
  const cases = [
    ['keeper clip', async () => { const c = await clipAt('keeper', null, 0.5); await ev(() => window.__studio.commands.run('camera.shot', 'portrait')); return c }],
    ['weapon in the dark', async () => { await choose('w:boathook'); await ev(() => window.__studio.commands.run('arena.ground', 'dark')); await wait(500) }],
    ['keeper dressed', async () => {
      await clipAt('keeper', 'HBR_NET', 0.25)
      await ev(() => { const s = window.__studio; s.commands.run('play.speed', 0.5); s.commands.run('play.loop'); s.ui.show('dock:performance'); s.ui.show('tab:notes') })
      await wait(500)
    }],
    ['combat clip', () => clipAt('keeper', 'HBR_H1', 0.3)],
    ['crane at a step', async () => {
      await choose('crane')
      await ev(() => window.__studio.ui.show('ws:vfx'))
      await ev(() => window.__studio.vfx.pick('game:crane:drop'))
      await ev(() => window.__studio.vfx.seek(30))
      await page.waitForFunction(() => window.__studio.vfx.held() === 30, null, { timeout: 20000 })
      await wait(500)
    }],
  ]
  report.round = {}
  const bad = []
  for (const [name, setUp] of cases) {
    await setUp()
    const a = await snap()
    const r = await ev((s) => window.__studio.restore(s), a)
    await wait(500)
    const b = await snap()
    // A clip that runs keeps no time (the link leaves `t` out too).
    const d = a.run ? differ({ ...a, t: 0 }, { ...b, t: 0 }) : differ(a, b)
    report.round[name] = { state: a, applied: r.applied, skipped: r.skipped, differ: d }
    say(name, JSON.stringify({ item: a.item, clip: a.clip, t: a.t, fx: a.fx, step: a.step, skipped: r.skipped }), d.length ? 'DIFFERS ' + d.join('; ') : 'same')
    if (d.length || r.skipped.length) bad.push(`${name}: ${[...d, ...r.skipped.map((p) => 'skipped ' + p)].join('; ')}`)
  }
  // The last case ends in Kỹ năng VFX; the clip lists read below are Hoạt ảnh's.
  await ev(() => window.__studio.ui.show('ws:animation'))
  // Every other item of the tree (main gains items from other sessions): the item as it opens, with its own clip
  // list waited for up to 30 s, round trip without a clip held.
  const done = new Set(['keeper', 'crane', 'w:boathook'])
  const items = (await ev(() => [...document.querySelectorAll('#studio [data-hook="tree-item"][data-item]')].map((b) => b.dataset.item))).filter((id) => !done.has(id))
  report.items = {}
  for (const id of items) {
    const before = (await clips()).join()
    await choose(id)
    // The harbourmaster's file is in no copy of the repository, so no clip comes from it.
    const staticItem = /^w:/.test(id) || id === 'harbourmaster'
    const own = staticItem ? false : await page.waitForFunction((before) => { const l = [...document.querySelectorAll('#studio [data-clip]')].map((b) => b.dataset.clip); return l.length > 0 && l.join() !== before }, before, { timeout: 15000 }).then(() => true, () => false)
    if (!own && !staticItem) say('item', id, 'no clip list of its own within 15 s (a weapon, a room): the item alone')
    await wait(500)
    const a = await snap()
    const r = await ev((s) => window.__studio.restore(s), a)
    await wait(500)
    const b = await snap()
    const d = a.run ? differ({ ...a, t: 0 }, { ...b, t: 0 }) : differ(a, b)
    report.items[id] = { applied: r.applied, skipped: r.skipped, differ: d }
    say('item', id, JSON.stringify({ clip: a.clip, run: !!a.run, skipped: r.skipped }), d.length ? 'DIFFERS ' + d.join('; ') : 'same')
    // A private model that is not here: the selection stays, the missing file is said, and no other body is shown.
    if (id === 'harbourmaster') {
      assert.equal(b.item, id)
      assert.deepEqual(d, [])
      assert.deepEqual(r.skipped, ['item'])
      assert.equal(await ev(() => window.__studio.characters.model().meshes), 0)
    } else if (d.length || r.skipped.length) bad.push(`${id}: ${[...d, ...r.skipped.map((p) => 'skipped ' + p)].join('; ')}`)
  }
  assert.deepEqual(bad, [], 'states that do not come back')
  await ev(() => { const s = window.__studio; s.dummy(false); s.commands.run('play.speed', 1) })

  // ---- link: a new page on link() shows the same picture ---------------------------------------------------------
  report.link = {}
  // Clips held at t: one with the boathook in the hand, and one without.
  const links = [['keeper strike at t', () => clipAt('keeper', 'HBR_H1', 0.6)], ['keeper clip at t', () => clipAt('keeper', null, 0.5)]]
  for (const [name, setUp] of links) {
    await setUp()
    await wait(800)
    const want = await snap(), url = await ev(() => window.__studio.link()), here = await grab()
    const tag = name.replace(/\W+/g, '-'), look = (p) => p.evaluate(() => ({ view: window.__studio.view(), lens: window.__studio.lens(), state: window.__studio.state() }))
    const lookHere = await look(page)
    await page.screenshot({ path: path.join(outDir, `studio-ui-state-link-${tag}-a.png`) })
    const p2 = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p2.on('pageerror', (e) => errors.push('link page: ' + e.message))
    await p2.goto(demoURL(url))
    await p2.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p2.waitForFunction(() => window.__studio?.snapshot, null, { timeout: 30000 })
    await p2.waitForFunction((w) => { const s = window.__studio.snapshot(); return s.item === w.item && s.clip === w.clip && s.fx === w.fx && s.step === w.step && (w.t === undefined || Math.abs(s.t - w.t) < 1e-3) }, want, { timeout: 60000 })
    await p2.waitForTimeout(1500)
    const got = await p2.evaluate(() => window.__studio.snapshot()), there = await grab(p2), lookThere = await look(p2)
    await p2.screenshot({ path: path.join(outDir, `studio-ui-state-link-${tag}-b.png`) })
    await p2.close()
    const c = changed(here, there)
    report.link[name] = { url, changed: +c.toFixed(4), differ: differ(want, got), camera: [lookHere, lookThere] }
    if (c > 0.02) {
      say('link', name, 'cameras', JSON.stringify(lookHere), JSON.stringify(lookThere))
      // The two 320x180 RGBA frames, to see where they differ.
      fs.writeFileSync(path.join(outDir, `studio-ui-state-link-${tag}.rgba.json`), JSON.stringify({ here, there }))
    }
    say('link', name, url.replace(base, '/'), 'changed', c.toFixed(4), report.link[name].differ.join('; '))
    assert(c <= 0.02, `${name}: the linked page shows another picture (${c.toFixed(4)} changed)`)
    assert.deepEqual(report.link[name].differ, [], `${name}: the linked page is in another state`)
  }

  // ---- baseline: inspector open when saved, folded when compared --------------------------------------------------
  await choose('crane')
  await ev(() => window.__studio.ui.show('ws:vfx'))
  await ev(() => window.__studio.ui.show('tab:shader'))
  const inspector = () => ev(() => window.__studio.snapshot().tab ?? null)
  assert(await inspector(), 'the inspector is not open before the baseline')
  const saved = await ev(() => window.__studio.compare.save('drop'))
  const info = await ev(() => window.__studio.compare.info('drop'))
  await ev(() => window.__studio.ui.toggle('panel:inspector'))
  await wait(400)
  assert(!(await inspector()), 'the inspector did not fold')
  const folded = await ev(() => window.__studio.compare.against('drop'))
  await ev(() => window.__studio.ui.show('panel:inspector'))
  report.baseline = { saved, steps: info.steps, rev: info.rev, size: info.size, state: info.state?.item, folded: folded?.map((d) => [d.step, d.changed]) }
  say('baseline drop', JSON.stringify({ steps: info.steps, rev: info.rev }), 'folded', folded?.map((d) => d.changed.toFixed(3)).join(' '))
  assert(saved === info.steps.length && folded?.length === saved, 'the baseline and its comparison: ' + JSON.stringify(report.baseline))
  assert(folded.every((d) => d.changed <= 0.02), 'the move compared with itself, the inspector folded: ' + JSON.stringify(report.baseline))
  assert.equal(info.rev, 4, 'the baseline does not keep the frame version') // 3: Studio v2 L9's fixed 16:9 frame; 4: Studio v3 N1's shared stage
  assert(info.state && info.state.item === 'crane' && info.state.fx === 'drop', 'the baseline does not keep the state')
  // The plan reaches over the whole move: four steps at even distances, the end a fifth further on, and that is past the
  // landing at 0.9 s, after which nothing of the drop waits any more.
  assert(info.steps.length === 4 && (info.steps.at(-1) * 5) / 4 > 60, 'the steps of the drop stop before it is over: ' + info.steps)

  // The Hoạt ảnh workspace, where the clip list shows.
  await ev(() => window.__studio.ui.show('ws:animation'))
  await wait(300)

  // ---- url: replaceState while playing and while scrubbing ---------------------------------------------------------
  await ev(() => { const r = history.replaceState.bind(history); window.__rs = 0; history.replaceState = (...a) => (window.__rs++, r(...a)) })
  await clipAt('keeper', 'HBR_NET', 0)
  await ev(() => { const s = window.__studio; if (!s.tl.loop) s.commands.run('play.loop'); s.tl.pick('HBR_NET') })
  await wait(600)
  const p0 = await ev(() => window.__rs)
  await wait(5000)
  const playing = (await ev(() => window.__rs)) - p0
  await ev(() => window.__studio.tl.stop(true))
  await wait(400)
  const s0 = await ev(() => window.__rs)
  const scrubMs = 3000
  await ev(async (ms) => { const s = window.__studio; const t0 = performance.now(); let i = 0; while (performance.now() - t0 < ms) { s.tl.seek((i++ % 40) * 0.02); await new Promise((r) => setTimeout(r, 30)) } }, scrubMs)
  await wait(300)
  const scrub = (await ev(() => window.__rs)) - s0
  report.url = { playing, scrubbing: scrub, perSecond: +(scrub / ((scrubMs + 300) / 1000)).toFixed(2) }
  say('replaceState', JSON.stringify(report.url))
  assert.equal(playing, 0, 'the address changed while a clip played')
  assert(report.url.perSecond <= 4, 'the address changed more than 4 times a second while scrubbing')
  assert(scrub > 0, 'the address did not follow the scrubbing')

  // ---- notes: the state goes with a note --------------------------------------------------------------------------
  await clipAt('keeper', null, 0.4)
  const where = await snap()
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('n')
  await page.waitForSelector('[data-dialog="note"] textarea', { timeout: 10000 })
  await page.fill('[data-dialog="note"] textarea', 'L7: trạng thái đi cùng ghi chú')
  await page.keyboard.press('Control+Enter')
  await page.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 10000 })
  await wait(500)
  const note = await ev(() => window.__studio.notes.notes.at(-1))
  assert(note?.state?.item === 'keeper' && note.state.clip === where.clip, 'the note does not keep the state: ' + JSON.stringify(note?.state))
  await choose('crane')
  await ev(() => window.__studio.ui.show('tab:notes'))
  await ev(() => window.__studio.commands.run('notes.filter', 'all'))
  const card = page.locator(`#studio [data-note="${note.id}"]`)
  const copyButton = await card.locator('[data-cmd="notes.link"]').count()
  await card.locator('[data-cmd="notes.go"]').click()
  await page.waitForFunction((w) => { const s = window.__studio.snapshot(); return s.item === w.item && s.clip === w.clip }, where, { timeout: 20000 })
  await wait(400)
  const atNote = await snap()
  report.notes = { id: note.id, state: note.state, back: { item: atNote.item, clip: atNote.clip, t: atNote.t }, copyButton }
  say('note', note.id, JSON.stringify(report.notes.back))
  assert(Math.abs(atNote.t - where.t) < 1e-3, 'a note does not go back to its time')
  assert.equal(copyButton, 1, 'no "Sao chép liên kết" on the note card')

  // ---- palette ---------------------------------------------------------------------------------------------------
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Control+k')
  await page.waitForSelector('[data-dialog="palette"] [data-hook="command-input"]', { timeout: 5000 })
  const focused = await ev(() => document.activeElement?.matches('[data-hook="command-input"]'))
  await page.keyboard.type('do tat')
  await wait(150)
  const found = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')].map((e) => ({ id: e.dataset.id, text: e.textContent })))
  const all = await ev(() => window.__studio.palette.find(''))
  const ids = new Set(all.map((r) => r.id.replace(/^recent:/, '').split('#')[0]))
  // These two only name a place, and each place has one row of its own: so none is asked of them, and one of every place.
  const NAMING = ['ui.toggle', 'ws.show']
  const missing = (await ev(() => window.__studio.commands.list().map((c) => c.id))).filter((id) => !ids.has(id) && !NAMING.includes(id))
  const rowIds = new Set(all.map((r) => r.id.replace(/^recent:/, '')))
  const places = (await ev(() => window.__studio.ui.list())).filter((id) => !/^panel:(browser|inspector|dock)$/.test(id)).map((id) => (id.startsWith('ws:') ? id.replace(':', '.') : 'ui.show#' + id))
  const lost = places.filter((id) => !rowIds.has(id))
  const locked = all.filter((r) => r.disabled)
  const lockedText = await ev(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"][aria-disabled="true"]')].slice(0, 3).map((e) => e.textContent))
  // Run "Góc máy: chân dung" from it; it comes first the next time.
  await ev(() => window.__studio.palette.find('chan dung'))
  await page.keyboard.press('Enter')
  await wait(300)
  const shot = (await snap()).shot
  await page.keyboard.press('Control+k')
  await page.waitForSelector('[data-dialog="palette"] [data-hook="command-input"]', { timeout: 5000 })
  const firstRow = await ev(() => { const g = document.querySelector('[data-dialog="palette"] [data-hook="command-group"]'); return { heading: g?.querySelector('[data-hook="command-heading"]')?.textContent, id: g?.querySelector('[data-hook="command-item"]')?.dataset.id } })
  await page.keyboard.press('Escape')
  await wait(200)
  const closed = await ev(() => !window.__studio.palette.shown)
  report.palette = { focused, found: found.map((f) => f.id), rows: all.length, commands: ids.size, missing, locked: locked.length, lockedText, shot, firstRow, closed }
  say('palette', JSON.stringify({ ...report.palette, lockedText: lockedText[0] }))
  assert(focused, 'Ctrl+K does not put the focus in the palette')
  assert(found.some((f) => f.id.endsWith('perf.measureAll') && /Đo tất cả/.test(f.text)), '"do tat" does not find Đo tất cả: ' + JSON.stringify(found))
  assert.deepEqual(missing, [], 'commands not in the palette')
  assert(places.length > 10)
  // The Kiểm thử tab is the Phòng tập's, which harbour does not offer: ui.list() knows it, and Ctrl+K leads nobody there.
  assert.deepEqual(lost, ['ui.show#tab:checks'], 'places not in the palette')
  assert(lockedText.length && lockedText.every((t) => /Khóa/.test(t)), 'a locked command does not say why: ' + lockedText)
  assert.equal(shot, 'portrait', 'Enter in the palette did not run the command')
  // U3.12: a choice's row id ends in its argument, not its place in the list.
  assert(firstRow.heading === 'Vừa dùng' && firstRow.id === 'recent:camera.shot#portrait', 'the command run last does not come first: ' + JSON.stringify(firstRow))
  assert(closed, 'Esc does not close the palette')

  await page.close()
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-state.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui state ->', path.join(outDir, 'studio-ui-state.json'))
}
