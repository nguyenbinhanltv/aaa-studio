// The character studio at /studio: every item, every VFX entry, the timeline, notes, keys, the camera's framing,
// and that the game at / carries none of it. Headless and muted.
//   node tests/studio.mjs [outDir]      (default dist, after a build; SHOTS=<folder> keeps screenshots)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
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

// What each VFX entry must put on the stage: a clip of the active fighter (or the boss), or a state.
// A new entry in src/studio/fxlist.ts has to be added here.
const echo = { echo: true }, four = (s) => [1, 2, 3, 4].map((n) => s + n)
const FX = {
  rin: { chain: ['Combo_1','Combo_2','Combo_3'], E:'Skill_Resonance', Q:echo, F:'Eclipse_Open', R:'Ultimate_Liberation', R2:'Ultimate_Short', dodge:'Dodge_Forward', counter:'Dodge_Counter', jump:'Jump', concerto:'Swap_In' },
  qing: { chain: four('Stringblade_'), E: 'Severing_Note_Judgement', Q: echo, heavy: 'Heavy_Stringblade', trans: ['Heavy_Stringblade', ...four('Ephemeral_')], concerto: 'Intro_Tonality_Shift', dodge: ['Dodge_Ground', 'Dodge_Counter'], fly: 'Sword_Flight_Takeoff', air: ['MidAir_1', 'MidAir_2', 'MidAir_3'], plunge: 'Plunge', reckoning: [...four('Ephemeral_'), 'Heavens_Reckoning'], R: 'Billows_Beneath_Heaven' },
  suhsin: { claw: 'Fox_Claw_Arc', dash: 'Fox_Acrobatic_Dash', summon: 'Fox_Summon_Burst', spirit: 'Fox_Spirit_Unleash' },
  tacet: { parry: 'Strike_Parry', dodge: 'Strike_Dodge' },
}
const SCENES = ['intro', 'phase2', 'clash', 'victory']
// Items stand on the stage and go through the framing loop below. Effect sources are not items: they come from
// window.__studio.vfx.sources() (Studio v2 V1; tests/studio-vfx.mjs checks them) and never show as a .st-item.
const ITEMS = ['rin', 'qing', 'hiyuki', 'xueli', 'suhsin', 'colossus', 'tacet', ...SCENES.map((s) => 's:' + s), 'w:eclipse', 'w:jian', 'w:heaven']
const SOURCES = ['fx', 'clip', 'spec']

async function open(url, width = 1366, height = 768) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(url + ' ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(url + ' ' + r.status() + ' ' + r.url()) })
  page.chunks = []
  page.on('request', (r) => { if (/\/studio-[^/]*\.(js|css)$/.test(r.url())) page.chunks.push(r.url()) })
  await page.goto(base + url)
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
    for (const s of ['#panel', '#qingKit summary', '#audioMix summary']) assert(await seen(page, s), '?qa lost ' + s)
    assert.deepEqual(page.chunks, [], '?qa loads studio code')
    await page.close()
  }

  // ---- The studio ----
  // Studio v2 G9b: on Rin, with Suhsin brought in by ?boss=fox, so every item of the tree can be chosen on one page.
  const page = await open('studio?teamQA&item=rin&boss=fox')
  const wait = (ms) => page.waitForTimeout(ms)
  const key = async (k) => { await page.keyboard.press(k); await wait(150) }
  const state = () => page.evaluate(() => window.__studio.state())
  const choose = async (id, ms = 900) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(ms) }
  const tab = (name) => show(page, name)
  const sceneNow = () => page.evaluate(() => document.querySelector('canvas').dataset.scene || '')

  assert(page.chunks.length > 0, 'no studio code on /studio')
  const first = await state()
  assert(first.item === 'rin' && first.backdrop === 'studio' && !(await sceneNow()), 'studio opens on ' + JSON.stringify(first))
  assert.deepEqual(page.ready, { item: 'rin', set: { rin: true, fox: true } }, '__studio.ready on ?item=rin&boss=fox')
  const withFox = page.ready.set.fox
  assert(await page.evaluate(() => window.__studio.notes.online), 'notes server not found')
  assert.deepEqual(await page.$$eval('.st-item', (n) => n.map((b) => b.dataset.item)), ITEMS)
  for (const group of SOURCES) {
    const ids = await page.evaluate((g) => window.__studio.vfx.sources(g).map((s) => s.id), group)
    assert(!ids.some((id) => ITEMS.includes(id)), `a ${group} source is a stage item`)
    assert.equal(await page.$$eval('.st-item', (n, ids) => n.filter((b) => ids.includes(b.dataset.item)).length, ids), 0, `a ${group} source shows in the tree`)
  }

  // Every item stands in the canvas, which is the part of the window no panel covers (Studio v2 L9: __studio.safe is the
  // canvas's box, the viewport cell).
  const look = () => page.evaluate(() => {
    const { eye, target, at, box } = window.__studio.view(), s = window.__studio.safe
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
  for (const id of ITEMS.filter((i) => i[0] !== 's' || i[1] !== ':')) {
    // HIYUKI's GLB and Tuyết Ly's VRM load the first time each is chosen.
    await choose(id, id[0] === 'w' ? 1100 : id === 'hiyuki' || id === 'xueli' ? 2500 : 600)
    const f = await framed(), what = id + ' ' + JSON.stringify(f, (k, v) => (typeof v === 'number' ? Math.round(v) : v))
    assert((await state()).item === id, 'not chosen: ' + id)
    assert(f.top >= f.safe[0] - 2 && f.bottom <= f.safe[1] + 2 && Math.abs(f.x - f.mid) < 12 && Math.abs(f.mid - midFolded) < 1 && f.bottom - f.top > (f.safe[1] - f.safe[0]) * 0.45, 'badly framed with the inspector folded: ' + what)
  }
  await toggle(page, 'panel:inspector'); await wait(300)
  for (const id of ITEMS.filter((i) => i[0] !== 's' || i[1] !== ':')) {
    await choose(id, id[0] === 'w' ? 1100 : 600)
    const f = await framed(), what = id + ' ' + JSON.stringify(f, (k, v) => (typeof v === 'number' ? Math.round(v) : v))
    assert((await state()).item === id, 'not chosen: ' + id)
    assert(f.top >= f.safe[0] - 2 && f.bottom <= f.safe[1] + 2 && Math.abs(f.x - f.mid) < 12 && Math.abs(f.mid - midOpen) < 1 && f.bottom - f.top > (f.safe[1] - f.safe[0]) * 0.45, 'badly framed: ' + what)
    // Suhsin's colossal form exists only when the page loaded her (Studio v2 G9b).
    const s = await page.evaluate((fox) => ({ stand: window.__studio.weapon(), giant: fox ? window.__fox.colossal.visible : null, active: window.__studio.state().active }), withFox)
    assert.equal(s.stand.visible, id[0] === 'w', 'weapon stand, on ' + id)
    if (withFox) assert.equal(s.giant, id === 'colossus', 'the giant, on ' + id)
    if (id === 'qing') assert.equal(s.active, 1, 'not out: ' + id)
    if(id==='rin')assert.equal(s.active,0,'wrong fighter: '+id)
    await shot(page, 'item-' + id)
  }

  // Every VFX entry plays its own move.
  report.vfx = 0
  for (const [id, want] of Object.entries(FX)) {
    await choose(id)
    assert.deepEqual(await page.$$eval('.st-fx', (n) => n.map((b) => b.dataset.fx)), Object.keys(want), 'VFX list of ' + id)
    // The strings again with the target out: its hitstop slows them.
    const runs = Object.entries(want)
    if (id === 'rin' || id === 'qing') runs.push(['chain', want.chain, true])
    for (const [f, w, dummy] of runs) {
      await page.evaluate((on) => window.__studio.dummy(on), !!dummy)
      await choose(id, 500)
      if (!dummy) assert(!(await page.evaluate(() => document.querySelector('[data-act="dummy"]').classList.contains('on'))), 'the target an entry brought out stays, before ' + f)
      const got = await page.evaluate(async ([f, w]) => {
        const c = document.querySelector('canvas'), clips = new Set(), from = window.__studio.now().name, t0 = performance.now()
        const boss = () => (window.__studio.state().item === 'suhsin' ? window.__fox.state().clip : window.__studio.now().name)
        const done = () => typeof w === 'string' ? clips.has(w)
          : Array.isArray(w) ? w.every((x) => clips.has(x))
          : w.echo && JSON.parse(c.dataset.team).cd.Q > 7
        window.__studio.fx(f)
        while (performance.now() - t0 < 4500) {
          await new Promise(requestAnimationFrame)
          clips.add(boss())
          if (done()) return { ok: true }
        }
        return { ok: false, from, clips: [...clips] }
      }, [f, w])
      assert(got.ok, `${id} ${f}${dummy ? ' on the target' : ''} did not show ${JSON.stringify(w)}: ${JSON.stringify(got)}`)
      report.vfx++
      if (f === 'blades' || f === 'trans' || f === 'skill') assert(await page.evaluate(() => document.querySelector('[data-act="dummy"]').classList.contains('on')), f + ' plays without its target')
      if (f === 'concerto') assert.deepEqual(await page.evaluate(() => [window.__studio.state().active, window.__studio.state().item]), [{ rin: 0, qing: 1 }[id], id], 'the entrance leaves someone else out')
      await wait(350)
      await shot(page, `fx-${id}-${f}`)
      await wait(f === 'R' || f === 'R2' ? 6000 : 900)
    }
  }
  await page.evaluate(() => window.__studio.dummy(false))

  // Cutscenes: each plays through once and stops on its last frame, and a frame looks the same played to or sought.
  const now = () => page.evaluate(() => window.__studio.now())
  const lens = () => page.evaluate(() => window.__studio.lens())
  const ended = () => page.waitForFunction(() => window.__studio.tl.stopped, null, { timeout: 9000 })
  for (const id of SCENES) {
    await choose('s:' + id, 300)
    assert.equal((await state()).backdrop, 'arena', id + ' is not in the arena')
    assert.equal(await sceneNow(), id, id + ' does not play')
    assert(await page.locator('.st-tl-cut, .st-tl-hit').count() > 0, id + ' has no ticks')
    // Played: pause somewhere in the middle.
    // (Of the clash, late: its middle is the blow, and the camera shakes.)
    const half = (await now()).dur * (id === 'clash' ? 0.8 : 0.5)
    await page.waitForFunction((t) => window.__studio.now().t >= t, half, { timeout: 9000 })
    await key('Space')
    const at = await now(), played = await lens()
    await wait(300)
    assert.deepEqual([(await now()).t, at.t < half + 0.2], [at.t, true], id + ' does not pause')
    await shot(page, `scene-${id}-played`)
    // Sought, forward and then back.
    for (const from of [0.1, at.dur - 0.1]) {
      await page.evaluate((t) => window.__studio.tl.seek(t), from); await wait(250)
      await page.evaluate((t) => window.__studio.tl.seek(t), at.t); await wait(250)
      const got = await lens(), off = Math.hypot(...[0, 1, 2].map((i) => got[i] - played[i]))
      assert(Math.abs((await now()).t - at.t) < 0.01, `${id}: sought ${at.t}, at ${(await now()).t}`)
      assert(off < 0.3 && Math.abs(got[3] - played[3]) < 4, `${id} at ${at.t.toFixed(2)} s from ${from}: the camera is ${off.toFixed(2)} m off, ${played} and ${got}`)
    }
    await shot(page, `scene-${id}-sought`)
    await key('Space'); await ended()
    const end = await now()
    assert(end.t > end.dur - 0.02, `${id} stops at ${end.t} of ${end.dur}`)
    assert(!(await seen(page, '#abilities, #player, #roster')), id + ' shows the fight HUD')
    await key('Space'); await wait(300)
    assert((await now()).t < 1, id + ' does not start again')
  }
  // A stalled frame does not carry a scene past its end: the victory would end the fight.
  await choose('s:victory', 300)
  await page.evaluate(() => { const s = window.__studio; s.tl.seek(s.now().dur - 0.03) }); await wait(300)
  await page.evaluate(async () => { window.__studio.tl.toggle(); await new Promise(requestAnimationFrame); const t = performance.now(); while (performance.now() - t < 80); })
  await ended()
  assert.equal(await page.evaluate(() => document.querySelector('canvas').dataset.won), 'false', 'a stall runs the victory past its last frame')
  await choose('s:victory', 300)
  // Esc and the fight's keys leave a scene alone, PageDown goes on to the next one and round (Studio v2 L1: ] steps 10 frames).
  for (const k of ['Escape', 'e', 'f']) await key(k)
  assert.equal(await page.evaluate(() => window.__studio.tl.clip), 'victory', 'Esc leaves the scene')
  await key('PageDown'); await wait(400)
  assert.deepEqual([(await state()).item, await page.getAttribute('.st-item.on', 'data-item'), await sceneNow()], ['s:intro', 's:intro', 'intro'], 'PageDown after the last scene')
  await page.click('[data-act="loop"]'); await page.evaluate(() => window.__studio.tl.seek(4.3)); await key('Space'); await wait(900)
  assert((await now()).t < 1.5 && !(await page.evaluate(() => window.__studio.tl.stopped)), 'a looped scene stops')
  await page.click('[data-act="loop"]')
  // Out of it: the bare stage again, both at their places.
  await page.click('.st-item[data-item="qing"]'); await wait(700)
  assert.deepEqual([(await state()).item, (await state()).backdrop, await sceneNow()], ['qing', 'studio', ''], 'after a cutscene')
  await choose('s:victory', 300); await page.evaluate(() => window.__studio.tl.seek(3.5)); await wait(300)
  assert(await seen(page, '#victory'), 'no victory card at the end of its scene')
  await choose('rin')
  assert(!(await seen(page, '#victory')), 'the victory card stays in the studio')
  assert.equal((await state()).active, 0, 'no swap after a victory')
  await page.evaluate(() => window.__studio.fx('E')); await wait(200)
  // A dash from afar, a cut within reach of the target.
  assert.match(await page.evaluate(() => window.__studio.now().name), /^(Skill_Resonance)$/, 'no moves after a victory')
  await wait(1200)

  // Timeline: play, seek, step, hold, loop, in place.
  await tab('Hoạt ảnh')
  const line = () => page.evaluate(() => ({ clip: document.documentElement.dataset.studioClip, label: document.querySelector('.st-tl-time').textContent, t: +document.querySelector('.st-scrub').value }))
  // Studio v2 L5: frame numbers and the arrows' step follow the clip's own rate, 60 a second for Rin04. Since A3 a clip
  // without its own rate takes the one of its keys in the GLB the game plays: 60 for Qingxiao's, the bosses' as read.
  for (const [id, clip, least, rate] of [['rin', 'A3', 40, 60], ['qing', 'Stringblade_2', 40, 60], ['suhsin', 'Fox_Claw_Arc', 7, null], ['colossus', 'Colossal_Cataclysm_Slam', 3, null]]) {
    await choose(id)
    const read = await page.evaluate(async (clip) => { await window.__studio.inspect.ready(); return window.__studio.inspect.clips().find((c) => c.name === clip)?.fps }, clip)
    const fps = rate ?? read
    assert(fps && read === fps, `${id} ${clip}: ${read} fps, not ${fps}`)
    const n = await page.locator('.st-clip').count()
    assert(n >= least, `${id}: ${n} clips`)
    assert(await page.evaluate(() => [...document.querySelectorAll('.st-clip')].slice(0, 5).every((b) => b.getBoundingClientRect().height >= 20)), 'clip rows are squashed')
    await page.click(`.st-clip[data-clip="${clip}"]`); await wait(250)
    assert((await line()).t > 0.05, clip + ' does not play')
    await page.evaluate(() => window.__studio.tl.seek(0.3)); await wait(200)
    const f = Math.round(0.3 * fps)
    assert.match((await line()).label, new RegExp(`frame ${f}/`), clip + ' seek')
    const s0 = await page.evaluate(() => window.__studio.now().t)
    await key('ArrowRight')
    const s1 = await page.evaluate(() => window.__studio.now().t)
    assert(Math.abs(s1 - s0 - 1 / fps) < 1e-3, `${clip}: one → moved ${(s1 - s0).toFixed(4)} s, not 1/${fps}`)
    await key('ArrowRight'); await key('ArrowLeft'); await wait(300)
    assert.match((await line()).label, new RegExp(`frame ${f + 1}/`), clip + ' frame steps')
    await page.click('.st-timeline [data-act="play"]')
  }
  // Rin04's 45 takes, each under its group and by its approved name, code after it.
  const names0 = () => page.$$eval('.st-clip', (n) => n.map((b) => b.dataset.clip))
  const groups = () => page.$$eval('.st-clipgroup', (n) => n.map((b) => b.textContent))
  await choose('rin')
  assert.equal((await names0()).length, 45)
  assert.deepEqual(await groups(), ['Di chuyển', 'Đánh thường', 'Kỹ năng', 'Toàn Thực', 'Né, đỡ, trúng đòn', 'Ra sân, thắng trận', 'Biểu cảm'])
  const rows = await page.$$eval('.st-clip', (n) => n.map((b) => [b.dataset.clip, b.querySelector('span').textContent]))
  assert.deepEqual(rows.filter(([code, text]) => !text.endsWith(' · ' + code) || text.length <= code.length + 3), [], 'Rin takes shown by their code alone')
  assert.deepEqual(rows.slice(0, 2).concat(rows.filter(([c]) => c === 'A1' || c === 'R')), [['Held_Ready', 'Thế chờ · Held_Ready'], ['Walk', 'Đi · Walk'], ['A1', 'Hồng Ấn · A1'], ['R', 'Huyết Nhật · R']])
  await page.evaluate(() => window.__studio.tl.pick('A1')); await wait(200)
  assert.equal(await page.locator('.st-tl-hit').count(), 2, 'Hồng Ấn lands twice')
  await page.locator('.st-tl-hit').first().click(); await wait(200)
  assert.match((await line()).label, /^0\.23 s · frame 14\//, "Hồng Ấn's first contact, at frame 14 of 60 a second")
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
  await key('Home'); assert.match((await line()).label, /^0\.00 s · frame 0\//, 'Home')
  await page.evaluate(() => window.__studio.tl.seek(0.6)); await wait(150)
  await key('r'); await wait(60)
  const again = await page.evaluate(() => window.__studio.now())
  assert(again.name === 'A1' && again.t < 0.4 && !(await page.evaluate(() => window.__studio.tl.stopped)), 'R does not play the clip again: ' + JSON.stringify(again))
  const order = await names0(), here = order.indexOf('A1')
  await key('PageDown'); assert.equal((await line()).clip, order[here + 1], 'PageDown')
  await key('PageUp'); await key('PageUp'); assert.equal((await line()).clip, order[here - 1], 'PageUp')
  for (const id of ['qing', 'suhsin', 'tacet']) {
    await choose(id); const g = await groups()
    if (id === 'qing') assert(g.length >= 4, id + ' groups: ' + g)
    if (id === 'qing' || id === 'tacet') { await page.evaluate((c) => window.__studio.tl.pick(c), { qing: 'Stringblade_3', tacet: 'Strike_Parry' }[id]); await wait(150); assert.equal(await page.locator('.st-tl-hit').count(), id === 'tacet' ? 1 : 2, id + ' hit ticks') }
  }

  // A VFX row: slow play, loop, and which kit it is from.
  await choose('rin'); await tab('VFX')
  const speed = () => page.evaluate(() => window.__studio.tl.speed)
  await page.click('.st-fxrow:has([data-fx="E"]) [data-slow="0.25"]'); await wait(400)
  assert.deepEqual([await speed(), (await now()).name, (await now()).t < 0.2], [0.25, 'Skill_Resonance', true], '¼ on a row: ' + JSON.stringify(await now()))
  await page.click('.st-fxrow:has([data-fx="E"]) [data-slow="0.25"]'); await wait(200)
  assert.equal(await speed(), 1, '¼ again does not go back to full speed')
  for (const [id, f, clip] of [['rin', 'E', 'Skill_Resonance'], ['suhsin', 'claw', 'Fox_Claw_Arc'], ['tacet', 'parry', 'Strike_Parry']]) {
    await choose(id)
    await page.click(`[data-loop="${f}"]`)
    const times = await page.evaluate(async ([clip, boss]) => {
      let n = 0, was = false
      const t0 = performance.now()
      while (n < 2 && performance.now() - t0 < 14000) {
        await new Promise(requestAnimationFrame)
        const c = boss ? { name: window.__fox.state().clip, t: 1 } : window.__studio.now(), is = c.name === clip && c.t !== undefined
        if (is && !was) n++
        was = is
      }
      return n
    }, [clip, id === 'suhsin'])
    assert.equal(times, 2, `${id} ${f} does not loop`)
    await page.click(`[data-loop="${f}"]`)
    assert.equal(await page.evaluate(() => window.__studio.looped()), null, 'the loop does not end')
  }
  await choose('rin'); await page.click('[data-loop="E"]'); await page.click('[data-fx="Q"]')
  assert.equal(await page.evaluate(() => window.__studio.looped()), null, 'another entry leaves the loop on')
  assert.equal(await page.locator('.st-kitmark').count(),0,'retired kit label')
  await tab('Hoạt ảnh')

  await choose('rin')
  const travel = async () => {
    const a = (await state()).pos
    await page.click('.st-clip[data-clip="DodgeBack"]'); await wait(800)
    const b = (await state()).pos
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  assert((await travel()) < 0.05, 'in place, she still moves')
  await page.click('.st-timeline [data-act="still"]')
  assert((await travel()) > 0.3, 'not in place, she does not move')
  await page.click('.st-timeline [data-act="still"]')
  await page.evaluate(() => window.__studio.tl.pick('A1')); await wait(1600)
  assert.equal(await page.evaluate(() => window.__studio.now().name), 'A1', 'a clip does not loop')

  // A frame looks the same however it was reached.
  const pose = async (clip, from, to) => {
    await page.evaluate(([clip, from]) => { window.__studio.tl.pick(clip); window.__studio.tl.seek(from) }, [clip, from]); await wait(120)
    await page.evaluate((to) => window.__studio.tl.seek(to), to); await wait(120)
    return page.evaluate(() => window.__studio.tip())
  }
  const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  for (const [id, clip, t] of [['rin', 'A2', 31 / 60], ['qing', 'Stringblade_4', 0.35]]) {
    await choose(id)
    const one = await pose(clip, 0.05, t), two = await pose(clip, t + 0.3, t), other = await pose(clip, t, 0.05)
    // Straight from the stance, as an old note opens it; and played there at full speed.
    await choose(id); await page.evaluate(([clip, t]) => { window.__studio.tl.pick(clip); window.__studio.tl.seek(t) }, [clip, t]); await wait(150)
    const cold = await page.evaluate(() => window.__studio.tip())
    for (const [what, p] of [['from later on', two], ['from the stance', cold]]) assert(apart(one, p) < 0.06, `${clip}: one frame, two poses (${what}): ${one} and ${p}`)
    assert(apart(one, other) > 0.3, `${clip}: two frames, one pose: ${one} and ${other}`)
  }
  await choose('rin')

  // The tree chooses the fighter, from a weapon or a boss too (Studio v2 L1: 1 and 2 no longer do; tests/practice.mjs
  // checks that 1 2 3 leave the item alone).
  for (const [from, to, active] of [['suhsin', 'qing', 1], ['w:eclipse', 'rin', 0]]) {
    await choose(from); await page.click(`.st-item[data-item="${to}"]`); await wait(500)
    const s = await state()
    assert.deepEqual([s.item, s.active, await page.getAttribute('.st-item.on', 'data-item')], [to, active, to], `the tree, ${to} from ${from}`)
  }

  // Notes: write on a frame, come back to it, the answer, OK.
  const saved = () => JSON.parse(fs.readFileSync(path.join(notesDir, 'notes.json'), 'utf-8'))
  await page.evaluate(() => (window.__studio.tl.pick('A3'), window.__studio.tl.seek(0.5), window.__studio.shot('portrait'))); await wait(700)
  const view = (await state()).cam
  await key('n'); await page.waitForSelector('.st-note textarea')
  await page.keyboard.type('h? cổ tay'); await page.keyboard.press('Control+Enter')
  await page.waitForSelector('.st-note', { state: 'detached' }); await wait(500)
  const [note] = saved()
  assert(note.item === 'rin' && note.clip === 'A3' && note.frame === 30 && note.fps === 60 && note.text === 'h? cổ tay', JSON.stringify(note))
  assert(fs.statSync(path.join(notesDir, note.shot)).size > 20000, 'no picture with the note')
  assert.equal(await page.locator('.st-tl-mark').count(), 1, 'no tick on the timeline')
  assert.equal(await page.textContent('.st-item[data-item="rin"] .st-count'), '1', 'no count in the tree')
  await choose('qing'); await page.evaluate(() => window.__studio.shot('back'))
  await tab('Ghi chú')
  const filter = async (f) => { await page.click(`[data-filter="${f}"]`); return page.locator('.st-notecard').count() }
  assert.deepEqual([await filter('new'), await filter('item'), await filter('all')], [1, 0, 1], 'note filters')
  assert(!(await seen(page, '[data-filter="done"]')), 'a filter for a state no note is in')
  await filter('open'); await page.click(`[data-note="${note.id}"]`); await wait(900)
  const back = await state()
  assert(back.item === 'rin' && Math.abs(back.cam.yaw - view.yaw) < 1e-3 && /frame 30\//.test((await line()).label), 'the note does not lead back: ' + JSON.stringify(back))
  execFileSync('node', ['tools/studio-note.mjs', 'set', note.id, 'fixed', 'xong'], { env: process.env })
  await page.evaluate(() => window.__studio.notes.reload()); await wait(400)
  assert(await seen(page, `[data-note="${note.id}"] .st-reply`), 'the answer does not show')
  await page.click(`[data-note="${note.id}"] .st-notecard-act button:first-child`); await wait(400)
  assert.equal(saved()[0].status, 'done', 'OK does not close the note')
  assert.deepEqual([await filter('done'), await filter('open')], [1, 0], 'filters after OK')
  // A note about an item the Studio no longer has stands under its own heading, leads nowhere and can be closed.
  fs.writeFileSync(path.join(notesDir, 'notes.json'), JSON.stringify([...saved(), { ...saved()[0], id: 'n20261218-000000-gon', item: 'sov', itemName: 'Rin · Sovereign', status: 'reopened' }]))
  await page.evaluate(() => window.__studio.notes.reload()); await wait(400)
  assert.deepEqual([await filter('open'), await page.textContent('.st-notegroup')], [1, 'Mục đã bỏ khỏi Studio'], 'a note about a removed item')
  const here0 = (await state()).item
  await page.click('[data-note="n20261218-000000-gon"]'); await wait(300)
  assert.equal((await state()).item, here0, 'a note about a removed item leads somewhere')
  await page.click('[data-note="n20261218-000000-gon"] .st-notecard-act button'); await wait(400)
  assert.equal(saved().find((n) => n.id === 'n20261218-000000-gon').status, 'done', 'a note about a removed item does not close')
  assert.deepEqual([await filter('open'), await page.locator('.st-notegroup').count()], [0, 0], 'after closing it')

  // Keys: Esc closes a floating layer and no docked panel (Studio v2 L4), H and ? open the studio's guide, the game
  // never pauses behind it.
  await tab('Cảnh'); await wait(150); assert(await seen(page, '#studio .sh-pop[data-ui="panel:scene"]'), 'Cảnh does not open as a floating layer')
  await page.evaluate(() => document.activeElement?.blur())
  await key('Escape'); assert(!(await seen(page, '#studio .sh-pop')), 'Esc leaves the floating layer open')
  await key('Escape'); assert(await seen(page, '#studio [data-ui="inspector"] .st-notelist, #studio [data-ui="inspector"] [role="tablist"]'), 'Esc closes a docked panel')
  await key('h'); assert(await seen(page, '.st-guide'), 'H does not open the guide')
  await key('Escape'); assert(!(await seen(page, '.st-guide')), 'Esc leaves the guide open')
  await key('Escape'); assert(!(await seen(page, '#controls')), 'the game paused behind the studio')
  // The guide is a dialog of the kit (L3b): it fades in over 150 ms, as a key press's wait allows for.
  await page.click('#help'); await wait(200); assert(await seen(page, '.st-guide'), 'the ? button does not open the guide'); await key('?')
  assert(!(await seen(page, '.st-guide')) && !(await seen(page, '#notice')), 'the guide or the game banner stays')

  // The stage takes the mouse: drag turns, the wheel zooms, nothing attacks.
  await choose('rin'); await page.evaluate(() => window.__studio.shot('full'))
  const yaw = (await state()).cam.yaw
  await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(1000, 400, { steps: 6 }); await page.mouse.up()
  await page.mouse.wheel(0, -400); await wait(200)
  const turned = await state()
  assert(Math.abs(turned.cam.yaw - yaw) > 1 && turned.cam.zoom < 1, 'drag or wheel: ' + JSON.stringify(turned.cam))
  assert.equal(await page.evaluate(() => window.__studio.now().name), 'Idle_Graceful', 'a drag attacks')

  // C goes round Rin's palettes; a floating layer moves nobody (Studio v2 L4: only the docked panels size the viewport);
  // the old arena (Studio v2 A1: its button in the arena row) comes and goes.
  const names = new Set()
  for (let i = 0; i < 4; i++) { names.add(await page.textContent('#theme span')); await key('c') }
  assert.equal(names.size, 3, 'palettes: ' + [...names])
  const mid = (await framed()).mid
  await tab('Cảnh'); await wait(700)
  const aside = await framed()
  assert(Math.abs(aside.mid - mid) < 1 && Math.abs(aside.x - aside.mid) < 12, 'the Cảnh layer moves her: ' + [mid, aside.mid, aside.x])
  assert(!/Combat Test|Reset Fight|Fox Incarnate|Bloom on|Victory/.test(await page.innerText('#studio .sh-pop[data-ui="panel:scene"]')), 'English in Cảnh')
  // Studio v3 N1: the arena row is the Phòng tập's; elsewhere Bloom, Độ nét, Giảm chớp and the stage's Sáng / Tối.
  assert(!(await seen(page, '#studio .st-backdrop')) && (await seen(page, '#studio [data-ground="dark"]')), 'the arena row shows outside the Phòng tập, or no Sáng / Tối')
  await page.evaluate(() => window.__studio.commands.run('ws.show', 'arena')); await wait(300)
  await page.evaluate(() => window.__studio.ui.show('panel:scene')); await wait(300)
  await page.click('[data-arena="legacy-game-arena"]'); await wait(700)
  assert(await seen(page, '#abilities'), 'no fight HUD in the old arena'); await shot(page, 'arena')
  assert.equal((await state()).backdrop, 'arena', 'the old arena is not "arena" in __studio.state()')
  await page.click('[data-arena="ink-wash-stage"]'); await wait(300)
  assert(!(await seen(page, '#abilities')), 'the fight HUD shows on the ink-wash stage')
  await page.click('[data-arena="neutral-grid"]'); await wait(300)
  assert(!(await seen(page, '#abilities')), 'the fight HUD stays on the bare stage')
  assert.equal((await state()).backdrop, 'studio', 'the grid is not "studio" in __studio.state()')
  await page.close()

  // Narrow and wide (Studio v2 L4; the grid itself is tests/studio-ui.mjs shell): the transport row lies under the
  // viewport cell, its controls neither spill out of it nor sit on one another, and the tree stays in the browser
  // (which floats over the viewport under 1280 px, and scrolls inside when the list is long).
  for (const [w, h] of [[1024, 768], [1920, 1080]]) {
    const p = await open('studio?item=rin', w, h)
    await show(p, 'panel:browser'); await p.waitForTimeout(150)
    const fit = await p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const row = box('#studio [data-ui="transport"]'), cell = box('#studio [data-ui="viewport"]'), br = box('#studio [data-ui="browser"]'), t = box('.st-tree')
      const parts = [...document.querySelectorAll('#studio [data-ui="transport"] button, #studio [data-ui="transport"] input, #studio .st-tl-time')].filter((n) => n.checkVisibility() && !n.closest('.sh-pop')).map((n) => n.getBoundingClientRect())
      return { under: Math.abs(row.left - cell.left) < 1 && Math.abs(row.right - cell.right) < 1 && Math.abs(row.top - cell.bottom) < 1 && row.bottom <= innerHeight,
        tree: t.width > 100 && t.left >= br.left && t.right <= br.right && t.top >= br.top && t.bottom <= br.bottom,
        spill: parts.some((r) => r.left < row.left - 0.5 || r.right > row.right + 0.5),
        stacked: parts.some((a, i) => parts.slice(i + 1).some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5)), parts: parts.length > 10 }
    })
    assert.deepEqual(fit, { under: true, tree: true, spill: false, stacked: false, parts: true }, `layout at ${w}x${h}`)
    await p.close()
  }
  assert.deepEqual(errors, [])
  report.items = ITEMS.length
  console.log('studio passed: items framed, every VFX entry plays its move, cutscenes play and seek, clip groups, timeline, notes, keys, palettes, layout, and none of it in the game', report)
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
process.exit(0)
