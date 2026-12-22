// The character studio at /studio: every item, every VFX entry, the timeline, notes, keys, the camera's framing,
// and that the game at / carries none of it. Headless and muted.
//   node tests/studio.mjs [outDir]      (default dist, after a build; SHOTS=<folder> keeps screenshots)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { show, toggle } from './lib/studio-page.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14196 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}

// What each VFX entry must put on the stage: a clip of the boss. A new entry in projects/studio-demo/studio/effects/moves.ts has to be added
// here. Since 2026-12-21 the construct's two strikes are the only entries: Qingxiao's went with her, and the stand-in
// fighter (projects/studio-demo/content/practice/stand-in.ts) has no moves and no item.
const FX = {
  tacet: { parry: 'Strike_Parry', dodge: 'Strike_Dodge' },
}
// Items stand on the stage and go through the framing loop below. Effect sources are not items: they come from
// window.__studio.vfx.sources() (Studio v2 V1; tests/studio-vfx.mjs checks them) and never show as a .st-item.
const ITEMS = ['hiyuki', 'ta-hoi-yen', 'tacet', 'w:xuyen-vu']
// HIYUKI's clips (projects/studio-demo/studio/avatar.ts, 60 fps): the timeline, its hit ticks and the notes are tried on one of her
// combat clips, which lands three times.
const CLIP = 'HYK_CHAIN_1'
const SOURCES = ['fx', 'clip', 'spec']

async function open(url, width = 1366, height = 768) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(url + ' ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(url + ' ' + r.status() + ' ' + r.url()) })
  page.chunks = []
  page.on('request', (r) => { if (/\/studio-[^/]*\.(js|css)$/.test(r.url())) page.chunks.push(r.url()) })
  await page.goto(demoURL(base + url))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  // Studio v2 G9b: __studio.ready settles once the first item is on stage; it gives the item and the set the page loaded.
  if (url.startsWith('studio')) {
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    page.ready = await page.evaluate(() => window.__studio.ready)
  }
  await page.waitForTimeout(1200)
  return page
}
const seen = (page, s) => page.evaluate((s) => [...document.querySelectorAll(s)].some((n) => n.checkVisibility({ opacityProperty: true, visibilityProperty: true })), s)
const shot = async (page, name) => {
  if (!process.env.SHOTS) return
  fs.mkdirSync(process.env.SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(process.env.SHOTS, name.replace(/:/g, '-') + '.jpg'), type: 'jpeg', quality: 82 })
}

try {
  // ---- The test hook ?qa: the bare fight, no Studio (/ is the Studio since Studio v2 G6: tests/no-game.mjs) ----
  {
    const page = await open('?story=0&qa')
    for (const s of ['#panel', '#audioMix summary']) assert(await seen(page, s), '?qa lost ' + s)
    assert.deepEqual(page.chunks, [], '?qa loads studio code')
    await page.close()
  }

  // ---- The studio ----
  // Studio v2 G9b: no ?item, so the page loads the whole set (the fight, the only slot since 2026-12-21) and opens on
  // the first item, HIYUKI; every item of the tree can be chosen on one page.
  const page = await open('studio')
  const wait = (ms) => page.waitForTimeout(ms)
  const key = async (k) => { await page.keyboard.press(k); await wait(150) }
  const state = () => page.evaluate(() => window.__studio.state())
  const choose = async (id, ms = 900) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(ms) }
  const tab = (name) => show(page, name)

  assert(page.chunks.length > 0, 'no studio code on /studio')
  const first = await state()
  assert(first.item === 'hiyuki' && first.backdrop === 'studio', 'studio opens on ' + JSON.stringify(first))
  assert.deepEqual(page.ready, { item: 'hiyuki', set: { fight: false } }, '__studio.ready on /studio')
  assert(await page.evaluate(() => window.__studio.notes.online), 'notes server not found')
  assert.deepEqual(await page.$$eval('[data-hook="tree-item"]', (n) => n.map((b) => b.dataset.item)), ITEMS)
  for (const group of SOURCES) {
    const ids = await page.evaluate((g) => window.__studio.vfx.sources(g).map((s) => s.id), group)
    assert(!ids.some((id) => ITEMS.includes(id)), `a ${group} source is a stage item`)
    assert.equal(await page.$$eval('[data-hook="tree-item"]', (n, ids) => n.filter((b) => ids.includes(b.dataset.item)).length, ids), 0, `a ${group} source shows in the tree`)
  }

  // Every item stands in the canvas, which is the part of the window no panel covers (Studio v2 L9: __studio.ui.viewport() is the
  // canvas's box, the viewport cell).
  const look = () => page.evaluate(() => {
    const { eye, target, at, box } = window.__studio.view(), s = window.__studio.ui.viewport()
    const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0), unit = (a) => a.map((x) => x / Math.hypot(...a))
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const f = unit(sub(target, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), k = (s.bottom - s.top) / 2 / Math.tan(Math.PI / 12)
    const cx = (s.left + s.right) / 2, cy = (s.top + s.bottom) / 2
    const px = (y) => { const d = sub([at[0], y, at[2]], eye), z = dot(d, f); return [cx + (dot(d, r) / z) * k, cy - (dot(d, u) / z) * k] }
    const [x, top] = px(box.high), [, bottom] = px(box.low)
    return { x, top, bottom, mid: (s.left + s.right) / 2, safe: [s.top, s.bottom] }
  })
  // Once the camera has come to rest (the first sight of a boss can stall it).
  const framed = async () => {
    let was = await look()
    for (let i = 0; i < 20; i++) {
      await wait(150)
      const f = await look()
      if (Math.abs(f.top - was.top) + Math.abs(f.bottom - was.bottom) + Math.abs(f.x - was.x) < 1) return f
      was = f
    }
    return was
  }
  // Studio v2 L4: once with the inspector open and once with it folded away (the viewport cell grows to the right).
  const cellMid = () => page.evaluate(() => { const r = document.querySelector('#studio [data-ui="viewport"]').getBoundingClientRect(); return (r.left + r.right) / 2 })
  const midOpen = await cellMid()
  await toggle(page, 'panel:inspector'); await wait(300)
  const midFolded = await cellMid()
  assert(midFolded > midOpen + 100, 'folding the inspector does not widen the viewport: ' + [midOpen, midFolded])
  for (const id of ITEMS) {
    // HIYUKI's GLB and Tạ Hồi Yến's VRM load the first time each is chosen.
    await choose(id, id[0] === 'w' ? 1100 : id === 'hiyuki' || id === 'ta-hoi-yen' ? 2500 : 600)
    const f = await framed(), what = id + ' ' + JSON.stringify(f, (k, v) => (typeof v === 'number' ? Math.round(v) : v))
    assert((await state()).item === id, 'not chosen: ' + id)
    assert(f.top >= f.safe[0] - 2 && f.bottom <= f.safe[1] + 2 && Math.abs(f.x - f.mid) < 12 && Math.abs(f.mid - midFolded) < 1 && f.bottom - f.top > (f.safe[1] - f.safe[0]) * 0.45, 'badly framed with the inspector folded: ' + what)
  }
  await toggle(page, 'panel:inspector'); await wait(300)
  for (const id of ITEMS) {
    await choose(id, id[0] === 'w' ? 1100 : 600)
    const f = await framed(), what = id + ' ' + JSON.stringify(f, (k, v) => (typeof v === 'number' ? Math.round(v) : v))
    assert((await state()).item === id, 'not chosen: ' + id)
    assert(f.top >= f.safe[0] - 2 && f.bottom <= f.safe[1] + 2 && Math.abs(f.x - f.mid) < 12 && Math.abs(f.mid - midOpen) < 1 && f.bottom - f.top > (f.safe[1] - f.safe[0]) * 0.45, 'badly framed: ' + what)
    assert.equal((await page.evaluate(() => window.__studio.weapon())).visible, id[0] === 'w', 'weapon stand, on ' + id)
    await shot(page, 'item-' + id)
  }

  // Every VFX entry plays its own move.
  report.vfx = 0
  for (const [id, want] of Object.entries(FX)) {
    await choose(id)
    assert.deepEqual(await page.$$eval('[data-cmd="fx.play"]', (n) => n.map((b) => b.dataset.fx)), Object.keys(want), 'VFX list of ' + id)
    for (const [f, w, dummy] of Object.entries(want)) {
      await page.evaluate((on) => window.__studio.dummy(on), !!dummy)
      await choose(id, 500)
      if (!dummy) assert(!(await page.evaluate(() => document.querySelector('[data-act="dummy"]').getAttribute('aria-pressed') === 'true')), 'the target an entry brought out stays, before ' + f)
      const got = await page.evaluate(async ([f, w]) => {
        const clips = new Set(), from = window.__studio.now().name, t0 = performance.now()
        // The construct's strike keeps its name after it ended; only one with a clock is playing.
        const playing = () => ((n) => (n.t === undefined ? '' : n.name))(window.__studio.now())
        const done = () => (Array.isArray(w) ? w.every((x) => clips.has(x)) : clips.has(w))
        window.__studio.fx(f)
        while (performance.now() - t0 < 4500) {
          await new Promise(requestAnimationFrame)
          clips.add(playing())
          if (done()) return { ok: true }
        }
        return { ok: false, from, clips: [...clips] }
      }, [f, w])
      assert(got.ok, `${id} ${f}${dummy ? ' on the target' : ''} did not show ${JSON.stringify(w)}: ${JSON.stringify(got)}`)
      report.vfx++
      await wait(350)
      await shot(page, `fx-${id}-${f}`)
      await wait(900)
    }
  }
  await page.evaluate(() => window.__studio.dummy(false))

  const now = () => page.evaluate(() => window.__studio.now())

  // Timeline: play, seek, step, hold, loop, in place.
  await tab('Hoạt ảnh')
  const line = () => page.evaluate(() => ({ clip: document.documentElement.dataset.studioClip, label: document.querySelector('[data-cmd="time.goto"]').textContent, t: +document.querySelector('[data-hook="scrub"]').value }))
  // Studio v2 L5: frame numbers and the arrows' step follow the clip's own rate: 60 for HIYUKI's combat clips (as the
  // clip inspector reads them); the construct's strikes have none of their own and step at the timeline's 30.
  for (const [id, clip, least, rate] of [['hiyuki', CLIP, 100, 60], ['tacet', 'Strike_Parry', 2, 30]]) {
    await choose(id, id === 'hiyuki' ? 2500 : 900)
    const read = await page.evaluate(async (clip) => { await window.__studio.inspect.ready(); return window.__studio.inspect.clips().find((c) => c.name === clip)?.fps ?? null }, clip)
    assert(id !== 'hiyuki' || read === rate, `${id} ${clip}: ${read} fps, not ${rate}`)
    const fps = rate
    const n = await page.locator('[data-clip]').count()
    assert(n >= least, `${id}: ${n} clips`)
    assert(await page.evaluate(() => [...document.querySelectorAll('[data-clip]')].slice(0, 5).every((b) => b.getBoundingClientRect().height >= 20)), 'clip rows are squashed')
    await page.click(`[data-clip="${clip}"]`); await wait(250)
    assert((await line()).t > 0.05, clip + ' does not play')
    assert.equal(await page.evaluate(() => window.__studio.tl.fps), fps, clip + ': the timeline steps at another rate')
    await page.evaluate(() => window.__studio.tl.seek(0.3)); await wait(200)
    const f = Math.round(0.3 * fps)
    assert.match((await line()).label, new RegExp(`frame ${f}/`), clip + ' seek')
    const s0 = await page.evaluate(() => window.__studio.now().t)
    await key('ArrowRight')
    const s1 = await page.evaluate(() => window.__studio.now().t)
    assert(Math.abs(s1 - s0 - 1 / fps) < 1e-3, `${clip}: one → moved ${(s1 - s0).toFixed(4)} s, not 1/${fps}`)
    await key('ArrowRight'); await key('ArrowLeft'); await wait(300)
    assert.match((await line()).label, new RegExp(`frame ${f + 1}/`), clip + ' frame steps')
    await page.click('[data-hook="timeline"] [data-act="play"]')
  }
  // HIYUKI's HYK_CHAIN_1 lands three times; a click on a hit tick goes to its frame.
  const names0 = () => page.$$eval('[data-clip]', (n) => n.map((b) => b.dataset.clip))
  const groups = () => page.$$eval('[data-hook="clip-group"]', (n) => n.map((b) => b.textContent))
  await choose('hiyuki')
  await page.evaluate((c) => window.__studio.tl.pick(c), CLIP); await wait(200)
  assert.equal(await page.locator('[data-tick="hit"]').count(), 3, CLIP + ' lands three times')
  await page.locator('[data-tick="hit"]').first().click(); await wait(200)
  {
    const t = await page.evaluate(() => window.__studio.now().t), f = +(await line()).label.match(/frame (\d+)\//)[1]
    assert(t > 0.05 && Math.abs(f - t * 60) <= 1, `${CLIP}'s first contact: ${(await line()).label} at ${t} s`)
  }
  // Space runs and stops it; ] [ and . , step 10 frames, Home and End go to the ends, R plays it again,
  // PageUp and PageDown go along the list (Studio v2 L1).
  const t0 = (await line()).t
  await key('Space'); await wait(120); assert((await line()).t !== t0, 'Space does not play')
  await key('Space'); const t1 = (await line()).t; await wait(250); assert.equal((await line()).t, t1, 'Space does not stop')
  const frameOf = async () => +(await line()).label.match(/frame (\d+)\//)[1]
  await page.evaluate(() => window.__studio.tl.seek(0.1)); await wait(150)
  const f0 = await frameOf()
  await key(']'); assert.equal(await frameOf(), f0 + 10, ']')
  await key('['); assert.equal(await frameOf(), f0, '[')
  await key('.'); assert.equal(await frameOf(), f0 + 10, '.')
  await key(','); assert.equal(await frameOf(), f0, ',')
  await key('End'); const [, fe, fn] = (await line()).label.match(/frame (\d+)\/(\d+)/); assert(fn - fe <= 1, 'End: ' + (await line()).label)
  // Studio U3.2: the readout is two lines, the seconds over the frame.
  await key('Home'); assert.match((await line()).label, /^0\.00 s\nframe 0\//, 'Home')
  await page.evaluate(() => window.__studio.tl.seek(0.6)); await wait(150)
  await key('r'); await wait(60)
  const again = await page.evaluate(() => window.__studio.now())
  assert(again.name === CLIP && again.t < 0.4 && !(await page.evaluate(() => window.__studio.tl.stopped)), 'R does not play the clip again: ' + JSON.stringify(again))
  const order = await names0(), here = order.indexOf(CLIP)
  await key('PageDown'); assert.equal((await line()).clip, order[here + 1], 'PageDown')
  await key('PageUp'); await key('PageUp'); assert.equal((await line()).clip, order[here - 1], 'PageUp')
  for (const id of ['hiyuki', 'tacet']) {
    await choose(id); const g = await groups()
    if (id === 'hiyuki') assert(g.length >= 4, id + ' groups: ' + g)
    // Studio U0.2: each group heads the list once, and the clip search ignores marks ("bieu cam" finds Biểu cảm).
    assert.equal(new Set(g).size, g.length, id + ' repeats a group header: ' + g)
    if (id === 'hiyuki') {
      assert.equal(g.filter((s) => s === 'Biểu cảm').length, 1, 'Biểu cảm heads the list once: ' + g)
      const search = page.getByPlaceholder('Tìm clip…', { exact: true })
      await search.fill('bieu cam'); await wait(100)
      const found = await groups(), rows = (await names0()).length
      await search.fill(''); await wait(100)
      assert(found.includes('Biểu cảm') && rows > 0, '"bieu cam" finds no Biểu cảm clip: ' + found + ', ' + rows + ' rows')
    }
    await page.evaluate((c) => window.__studio.tl.pick(c), { hiyuki: CLIP, tacet: 'Strike_Parry' }[id]); await wait(150)
    assert.equal(await page.locator('[data-tick="hit"]').count(), id === 'tacet' ? 1 : 3, id + ' hit ticks')
  }

  // A VFX row: slow play, loop, and which kit it is from.
  await choose('tacet'); await tab('VFX')
  const speed = () => page.evaluate(() => window.__studio.tl.speed)
  await page.click('[data-hook="move-row"]:has([data-fx="parry"]) [data-slow="0.25"]'); await wait(400)
  assert.deepEqual([await speed(), (await now()).name, (await now()).t < 0.2], [0.25, 'Strike_Parry', true], '¼ on a row: ' + JSON.stringify(await now()))
  await page.click('[data-hook="move-row"]:has([data-fx="parry"]) [data-slow="0.25"]'); await wait(200)
  assert.equal(await speed(), 1, '¼ again does not go back to full speed')
  for (const [id, f, clip] of [['tacet', 'parry', 'Strike_Parry'], ['tacet', 'dodge', 'Strike_Dodge']]) {
    await choose(id)
    await page.click(`[data-loop="${f}"]`)
    const times = await page.evaluate(async (clip) => {
      let n = 0, was = false
      const t0 = performance.now()
      while (n < 2 && performance.now() - t0 < 14000) {
        await new Promise(requestAnimationFrame)
        const c = window.__studio.now(), is = c.name === clip && c.t !== undefined
        if (is && !was) n++
        was = is
      }
      return n
    }, clip)
    assert.equal(times, 2, `${id} ${f} does not loop`)
    await page.click(`[data-loop="${f}"]`)
    assert.equal(await page.evaluate(() => window.__studio.looped()), null, 'the loop does not end')
  }
  await choose('tacet'); await page.click('[data-loop="parry"]'); await page.click('[data-fx="dodge"]')
  assert.equal(await page.evaluate(() => window.__studio.looped()), null, 'another entry leaves the loop on')
  assert.equal(await page.locator('.st-kitmark').count(),0,'retired kit label')
  await tab('Hoạt ảnh')

  // The in-place switch flips (Studio v2 L1). Whether a clip moves in place went with Qingxiao's dodge (the last clip
  // played from the list that travelled), and whether a frame looks the same however it was reached with her blade's
  // tip (__studio.tip() is the stand-in fighter's hand now, which no clip of the Studio moves).
  await choose('hiyuki')
  await page.click('[data-hook="timeline"] [data-act="still"]')
  assert.equal(await page.evaluate(() => window.__studio.tl.still), false, 'the in-place switch does not turn off')
  await page.click('[data-hook="timeline"] [data-act="still"]')
  assert.equal(await page.evaluate(() => window.__studio.tl.still), true, 'the in-place switch does not turn on again')

  // The tree chooses a character, from a weapon or a boss too (Studio v2 L1: 1 and 2 no longer do; tests/practice.mjs
  // checks that 1 2 3 leave the item alone). Studio v3 W4: the tree is Nhân vật's; Hoạt ảnh has its one-row picker.
  await tab('ws:character')
  for (const [from, to] of [['tacet', 'ta-hoi-yen'], ['w:xuyen-vu', 'hiyuki']]) {
    await choose(from); await page.click(`[data-hook="tree-item"][data-item="${to}"]`); await wait(500)
    const s = await state()
    assert.deepEqual([s.item, await page.getAttribute('[data-hook="tree-item"][aria-selected="true"]', 'data-item')], [to, to], `the tree, ${to} from ${from}`)
  }
  await tab('ws:animation')
  for (const [from, to] of [['tacet', 'ta-hoi-yen'], ['w:xuyen-vu', 'hiyuki']]) {
    await choose(from); await page.selectOption('#studio [data-hook="picker"] select', to); await wait(500)
    const s = await state()
    assert.deepEqual([s.item, await page.$eval('#studio [data-hook="picker"] select', (e) => e.value)], [to, to], `the picker, ${to} from ${from}`)
  }

  // Notes: write on a frame, come back to it, the answer, OK.
  const saved = () => JSON.parse(fs.readFileSync(path.join(notesDir, 'notes.json'), 'utf-8'))
  await page.evaluate((c) => (window.__studio.tl.pick(c), window.__studio.tl.seek(0.5), window.__studio.shot('portrait')), CLIP); await wait(700)
  const view = (await state()).cam
  await key('n'); await page.waitForSelector('[data-dialog="note"] textarea')
  await page.keyboard.type('h? cổ tay'); await page.keyboard.press('Control+Enter')
  await page.waitForSelector('[data-dialog="note"]', { state: 'detached' }); await wait(500)
  const [note] = saved()
  assert(note.item === 'hiyuki' && note.clip === CLIP && note.frame === 30 && note.fps === 60 && note.text === 'h? cổ tay', JSON.stringify(note))
  assert(fs.statSync(path.join(notesDir, note.shot)).size > 20000, 'no picture with the note')
  assert.equal(await page.locator('[data-tick="note"]').count(), 1, 'no tick on the timeline')
  assert.equal(await page.textContent('[data-hook="tree-item"][data-item="hiyuki"] [data-hook="open-notes"]'), '1', 'no count in the tree')
  await choose('tacet'); await page.evaluate(() => window.__studio.shot('back'))
  await tab('Ghi chú')
  const filter = async (f) => { await page.click(`[data-filter="${f}"]`); return page.locator('[data-note]').count() }
  assert.deepEqual([await filter('new'), await filter('item'), await filter('all')], [1, 0, 1], 'note filters')
  assert(!(await seen(page, '[data-filter="done"]')), 'a filter for a state no note is in')
  await filter('open'); await page.click(`[data-note="${note.id}"] [data-cmd="notes.go"]`); await wait(900)
  const back = await state()
  assert(back.item === 'hiyuki' && Math.abs(back.cam.yaw - view.yaw) < 1e-3 && /frame 30\//.test((await line()).label), 'the note does not lead back: ' + JSON.stringify(back))
  execFileSync('node', ['tools/studio-note.mjs', 'set', note.id, 'fixed', 'xong'], { env: process.env })
  await page.evaluate(() => window.__studio.notes.reload()); await wait(400)
  assert(await seen(page, `[data-note="${note.id}"] [data-hook="note-reply"]`), 'the answer does not show')
  await page.click(`[data-note="${note.id}"] [data-hook="note-actions"] button:first-child`); await wait(400)
  assert.equal(saved()[0].status, 'done', 'OK does not close the note')
  assert.deepEqual([await filter('done'), await filter('open')], [1, 0], 'filters after OK')
  // A note about an item the Studio no longer has stands under its own heading, leads nowhere and can be closed.
  fs.writeFileSync(path.join(notesDir, 'notes.json'), JSON.stringify([...saved(), { ...saved()[0], id: 'n20261218-000000-gon', item: 'sov', itemName: 'Sovereign', status: 'reopened' }]))
  await page.evaluate(() => window.__studio.notes.reload()); await wait(400)
  assert.deepEqual([await filter('open'), await page.textContent('[data-hook="note-group"]')], [1, 'Mục đã bỏ khỏi Studio'], 'a note about a removed item')
  const here0 = (await state()).item
  await page.click('[data-note="n20261218-000000-gon"] [data-cmd="notes.go"]'); await wait(300)
  assert.equal((await state()).item, here0, 'a note about a removed item leads somewhere')
  await page.click('[data-note="n20261218-000000-gon"] [data-hook="note-actions"] button'); await wait(400)
  assert.equal(saved().find((n) => n.id === 'n20261218-000000-gon').status, 'done', 'a note about a removed item does not close')
  assert.deepEqual([await filter('open'), await page.locator('[data-hook="note-group"]').count()], [0, 0], 'after closing it')

  // Keys: Esc closes a floating layer and no docked panel (Studio v2 L4), H and ? open the studio's guide, the game
  // never pauses behind it.
  await tab('panel:scene'); await wait(150); assert(await seen(page, '#studio [data-hook="pop"][data-ui="panel:scene"]'), 'Cảnh does not open as a floating layer')
  await page.evaluate(() => document.activeElement?.blur())
  await key('Escape'); assert(!(await seen(page, '#studio [data-hook="pop"]')), 'Esc leaves the floating layer open')
  await key('Escape'); assert(await seen(page, '#studio [data-ui="inspector"] [role="tablist"]'), 'Esc closes a docked panel')
  await key('h'); assert(await seen(page, '[data-dialog="guide"]'), 'H does not open the guide')
  await key('Escape'); assert(!(await seen(page, '[data-dialog="guide"]')), 'Esc leaves the guide open')
  await key('Escape'); assert(!(await seen(page, '#controls')), 'the game paused behind the studio')
  // The guide is a dialog of the kit (L3b): it fades in over 150 ms, as a key press's wait allows for.
  await page.click('#help'); await wait(200); assert(await seen(page, '[data-dialog="guide"]'), 'the ? button does not open the guide'); await key('?')
  assert(!(await seen(page, '[data-dialog="guide"]')) && !(await seen(page, '#notice')), 'the guide or the game banner stays')

  // The stage takes the mouse: drag turns, the wheel zooms, nothing attacks.
  await choose('hiyuki'); await page.evaluate(() => window.__studio.shot('full'))
  const yaw = (await state()).cam.yaw, idle = (await now()).name
  await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(1000, 400, { steps: 6 }); await page.mouse.up()
  await page.mouse.wheel(0, -400); await wait(200)
  const turned = await state()
  assert(Math.abs(turned.cam.yaw - yaw) > 1 && turned.cam.zoom < 1, 'drag or wheel: ' + JSON.stringify(turned.cam))
  assert.equal(await page.evaluate(() => window.__studio.now().name), idle, 'a drag attacks')

  // No "Bảng màu" (Studio v3 W7); a floating layer moves nobody
  // (Studio v2 L4: only the docked panels size the viewport); the old arena (Studio v2 A1: its button in the arena row,
  // the Phòng tập's browser since W7) comes and goes.
  assert(!(await page.$('#theme')), 'the Bảng màu button is still there')
  const mid = (await framed()).mid
  await tab('panel:scene'); await wait(700)
  const aside = await framed()
  assert(Math.abs(aside.mid - mid) < 1 && Math.abs(aside.x - aside.mid) < 12, 'the Cảnh layer moves her: ' + [mid, aside.mid, aside.x])
  assert(!/Combat Test|Reset Fight|Fox Incarnate|Bloom on|Victory|Cho boss đánh|Đặt lại trận đấu|Bảng màu/.test(await page.innerText('#studio [data-hook="pop"][data-ui="panel:scene"]')), 'English or the fight in Cảnh')
  // Studio v3 N1: the arena row is the Phòng tập's; elsewhere Bloom, Độ nét, Giảm chớp and the stage's Sáng / Tối.
  assert(!(await seen(page, '#studio [data-hook="backdrop"]')) && (await seen(page, '#studio [data-ground="dark"]')), 'the arena row shows outside the Phòng tập, or no Sáng / Tối')
  await page.evaluate(() => window.__studio.commands.run('ws.show', 'arena')); await wait(300)
  await page.evaluate(() => window.__studio.ui.show('panel:browser')); await wait(300)
  await page.click('[data-arena="legacy-game-arena"]'); await wait(700)
  // The fight's HUD: since 2026-12-21 the stand-in has no ability row (#abilities went), so its health bar (#player).
  assert(await seen(page, '#player'), 'no fight HUD in the old arena'); await shot(page, 'arena')
  assert.equal((await state()).backdrop, 'arena', 'the old arena is not "arena" in __studio.state()')
  await page.click('[data-arena="ink-wash-stage"]'); await wait(300)
  assert(!(await seen(page, '#player')), 'the fight HUD shows on the ink-wash stage')
  await page.click('[data-arena="neutral-grid"]'); await wait(300)
  assert(!(await seen(page, '#player')), 'the fight HUD stays on the bare stage')
  assert.equal((await state()).backdrop, 'studio', 'the grid is not "studio" in __studio.state()')
  await page.close()

  // Narrow and wide (Studio v2 L4; the grid itself is tests/studio-ui.mjs shell): the transport row lies under the
  // viewport cell, its controls neither spill out of it nor sit on one another, and the tree stays in the browser
  // (which floats over the viewport under 1280 px, and scrolls inside when the list is long).
  for (const [w, h] of [[1024, 768], [1920, 1080]]) {
    const p = await open('studio?item=hiyuki', w, h)
    await show(p, 'panel:browser'); await p.waitForTimeout(150)
    const fit = await p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      // Studio v3 W4: Hoạt ảnh (where the Studio opens) has the one-row picker in place of the tree.
      const row = box('#studio [data-ui="transport"]'), cell = box('#studio [data-ui="viewport"]'), br = box('#studio [data-ui="browser"]'), t = box('#studio [data-hook="picker"]')
      const parts = [...document.querySelectorAll('#studio [data-ui="transport"] button, #studio [data-ui="transport"] :is(input, select)')].filter((n) => n.checkVisibility() && !n.closest('[data-hook="pop"]')).map((n) => n.getBoundingClientRect())
      return { under: Math.abs(row.left - cell.left) < 1 && Math.abs(row.right - cell.right) < 1 && Math.abs(row.top - cell.bottom) < 1 && row.bottom <= innerHeight,
        tree: t.width > 100 && t.left >= br.left && t.right <= br.right && t.top >= br.top && t.bottom <= br.bottom,
        spill: parts.some((r) => r.left < row.left - 0.5 || r.right > row.right + 0.5),
        stacked: parts.some((a, i) => parts.slice(i + 1).some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5)), parts: parts.length === 8 }
    })
    assert.deepEqual(fit, { under: true, tree: true, spill: false, stacked: false, parts: true }, `layout at ${w}x${h}`)
    await p.close()
  }
  assert.deepEqual(errors, [])
  report.items = ITEMS.length
  console.log('studio passed: items framed, every VFX entry plays its move, clip groups, timeline, notes, keys, palettes, layout, and none of it in the game', report)
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
process.exit(0)
