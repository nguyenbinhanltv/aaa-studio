// The character studio at /studio: every item, every VFX entry, the timeline, notes, keys, the camera's framing,
// and that the game at / carries none of it. Headless and muted.
//   node tests/studio.mjs [outDir]      (default dist, after a build; SHOTS=<folder> keeps screenshots)
// Notes go to a temporary folder: the user's own (work/studio/notes) are never opened.
import { chromium } from 'playwright-core'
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
  rin: { chain: four('Katana_Combo_'), E: 'Skill_Resonance', Q: echo, skill: 'Katana_Skill', F: 'Katana_Heavy', dodge: 'Dodge_Counter', parry: 'Parry_Deflect', blades: { blades: 3 }, concerto: 'Dodge_Counter', transform: 'Transform_In_Cine' },
  sov: { chain: four('Sov_Combo_'), E: 'Sov_Maelstrom', Q: echo, F: 'Sov_Lunge', dodge: 'Dodge_Forward', skyrend: 'Skyrend' },
  qing: { chain: four('Stringblade_'), E: 'Severing_Note_Judgement', Q: echo, heavy: 'Heavy_Stringblade', trans: ['Heavy_Stringblade', ...four('Ephemeral_')], concerto: 'Intro_Tonality_Shift', dodge: ['Dodge_Ground', 'Dodge_Counter'], fly: 'Sword_Flight_Takeoff', R: 'Billows_Beneath_Heaven' },
  kaede: { chain: four('Scythe_'), E: 'Scythe_Heavy', Q: echo, R: 'Scythe_4', dodge: 'Dodge_Back', jump: ['Jump', 'Land'], concerto: 'Scythe_Heavy' },
  suhsin: { claw: 'Fox_Claw_Arc', dash: 'Fox_Acrobatic_Dash', summon: 'Fox_Summon_Burst', spirit: 'Fox_Spirit_Unleash' },
  tacet: { parry: 'Strike_Parry', dodge: 'Strike_Dodge' },
}
const SCENES = ['intro', 'phase2', 'clash', 'victory', 'transform', 'skyrend']
const ITEMS = ['rin', 'sov', 'qing', 'kaede', 'suhsin', 'colossus', 'tacet', ...SCENES.map((s) => 's:' + s), 'w:katana', 'w:saya', 'w:great', 'w:greatSheath', 'w:echo', 'w:jian', 'w:jianSheath', 'w:jianSmall', 'w:scythe']

async function open(url, width = 1366, height = 768) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(url + ' ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(url + ' ' + r.status() + ' ' + r.url()) })
  page.chunks = []
  page.on('request', (r) => { if (/\/studio-[^/]*\.(js|css)$/.test(r.url())) page.chunks.push(r.url()) })
  await page.addInitScript(() => {
    // What is drawn ahead while loading stays under the loading screen. The prompts let clicks through, so ask with them catching.
    window.__peek = { drawn: 0, over: [] }
    new MutationObserver((_, watch) => {
      const load = document.getElementById('loading'), prompt = document.getElementById('foxPrompt')
      if (!load || !prompt || prompt.style.visibility !== 'visible') return
      watch.disconnect()
      for (const n of [prompt, prompt.nextElementSibling]) {
        if (getComputedStyle(n).visibility !== 'visible') continue
        const r = n.getBoundingClientRect()
        n.style.pointerEvents = 'auto'
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        n.style.pointerEvents = 'none'
        window.__peek.drawn++
        if (!load.contains(top)) window.__peek.over.push(n.textContent)
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] })
  })
  await page.goto(base + url)
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  if (url.startsWith('studio')) await page.waitForFunction(() => window.__studio && window.__fox?.studio, null, { timeout: 30000 })
  const peek = await page.evaluate(() => window.__peek)
  assert(peek.drawn >= 2, 'the prompts are not drawn while loading: ' + url)
  assert.deepEqual(peek.over, [], 'over the loading screen: ' + url)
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
  // ---- The game at / ----
  {
    const page = await open('?story=0')
    const state = () => page.evaluate(() => ({ theme: document.querySelector('#theme span').textContent, test: document.querySelector('#test').classList.contains('on'), scene: document.querySelector('canvas').dataset.scene || '' }))
    assert.deepEqual(page.chunks, [], 'the game loads studio code')
    assert(!(await seen(page, '#panel')) && !(await seen(page, '#studio')), 'the game shows a dev panel')
    const before = await state()
    // Not 3: it swaps to Kaede, who has her own palette.
    for (const k of ['c', 't', 'b', '4', 'Shift+Digit2']) { await page.keyboard.press(k); await page.waitForTimeout(150) }
    await page.waitForTimeout(600)
    assert.deepEqual(await state(), before, 'a dev key works in the game')
    await page.keyboard.press('h'); await page.waitForTimeout(150)
    assert(await seen(page, '#controls'), 'H does not open the field manual in the game')
    await page.close()
  }
  {
    const page = await open('?story=0&qa')
    for (const s of ['#panel', '#rinKit summary', '#qingKit summary', '#inspector summary']) assert(await seen(page, s), '?qa lost ' + s)
    assert.deepEqual(page.chunks, [], '?qa loads studio code')
    await page.close()
  }

  // ---- The studio ----
  const page = await open('studio?teamQA&formQA')
  const wait = (ms) => page.waitForTimeout(ms)
  const key = async (k) => { await page.keyboard.press(k); await wait(150) }
  const state = () => page.evaluate(() => window.__studio.state())
  const choose = async (id, ms = 900) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(ms) }
  const tab = (name) => page.click(`#studio [data-tab="${name}"]`)
  const sceneNow = () => page.evaluate(() => document.querySelector('canvas').dataset.scene || '')

  assert(page.chunks.length > 0, 'no studio code on /studio')
  const first = await state()
  assert(first.item === 'rin' && first.backdrop === 'studio' && !(await sceneNow()), 'studio opens on ' + JSON.stringify(first))
  assert(await page.evaluate(() => window.__studio.notes.online), 'notes server not found')
  assert.deepEqual(await page.$$eval('.st-item', (n) => n.map((b) => b.dataset.item)), ITEMS)

  // Every item stands in the part of the window no panel covers.
  const look = () => page.evaluate(() => {
    const { eye, target, at, box } = window.__studio.view(), s = window.__studio.safe
    const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0), unit = (a) => a.map((x) => x / Math.hypot(...a))
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const f = unit(sub(target, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), k = innerHeight / 2 / Math.tan(Math.PI / 12)
    const px = (y) => { const d = sub([at[0], y, at[2]], eye), z = dot(d, f); return [innerWidth / 2 + (dot(d, r) / z) * k, innerHeight / 2 - (dot(d, u) / z) * k] }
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
  for (const id of ITEMS.filter((i) => i[0] !== 's' || i[1] !== ':')) {
    await choose(id, id[0] === 'w' ? 1100 : 600)
    const f = await framed(), what = id + ' ' + JSON.stringify(f, (k, v) => (typeof v === 'number' ? Math.round(v) : v))
    assert((await state()).item === id, 'not chosen: ' + id)
    assert(f.top >= f.safe[0] - 2 && f.bottom <= f.safe[1] + 2 && Math.abs(f.x - f.mid) < 12 && f.bottom - f.top > (f.safe[1] - f.safe[0]) * 0.45, 'badly framed: ' + what)
    const s = await page.evaluate(() => ({ stand: window.__studio.weapon(), giant: window.__fox.colossal.visible, active: window.__studio.state().active, form: window.__studio.state().form }))
    assert.equal(s.stand.visible, id[0] === 'w', 'weapon stand, on ' + id)
    assert.equal(s.giant, id === 'colossus', 'the giant, on ' + id)
    if (id === 'qing' || id === 'kaede') assert.equal(s.active, id === 'qing' ? 1 : 2, 'not out: ' + id)
    if (id === 'rin' || id === 'sov') assert.deepEqual([s.active, s.form], [0, +(id === 'sov')], 'wrong fighter: ' + id)
    await shot(page, 'item-' + id)
  }

  // Every VFX entry plays its own move.
  report.vfx = 0
  for (const [id, want] of Object.entries(FX)) {
    await choose(id)
    assert.deepEqual(await page.$$eval('.st-fx', (n) => n.map((b) => b.dataset.fx)), Object.keys(want), 'VFX list of ' + id)
    // The strings again with the target out: its hitstop slows them.
    const runs = Object.entries(want)
    if (id === 'rin' || id === 'sov' || id === 'qing' || id === 'kaede') runs.push(['chain', want.chain, true])
    for (const [f, w, dummy] of runs) {
      await page.evaluate((on) => window.__studio.dummy(on), !!dummy)
      await choose(id, 500)
      if (!dummy) assert(!(await page.evaluate(() => document.querySelector('[data-act="dummy"]').classList.contains('on'))), 'the target an entry brought out stays, before ' + f)
      const got = await page.evaluate(async ([f, w]) => {
        const c = document.querySelector('canvas'), clips = new Set(), from = window.__studio.now().name, t0 = performance.now()
        const boss = () => (window.__studio.state().item === 'suhsin' ? window.__fox.state().clip : window.__studio.now().name)
        const done = () => typeof w === 'string' ? clips.has(w)
          : Array.isArray(w) ? w.every((x) => clips.has(x))
          : w.echo ? JSON.parse(c.dataset.team).cd.Q > 7
          : JSON.parse(c.dataset.form).blades?.filter?.((b) => b).length === w.blades
        window.__studio.fx(f)
        while (performance.now() - t0 < 4500) {
          await new Promise(requestAnimationFrame)
          clips.add(boss())
          if (done()) return { ok: true }
        }
        return { ok: false, from, clips: [...clips], form: c.dataset.form }
      }, [f, w])
      assert(got.ok, `${id} ${f}${dummy ? ' on the target' : ''} did not show ${JSON.stringify(w)}: ${JSON.stringify(got)}`)
      report.vfx++
      if (f === 'blades' || f === 'trans' || f === 'skill') assert(await page.evaluate(() => document.querySelector('[data-act="dummy"]').classList.contains('on')), f + ' plays without its target')
      if (f === 'concerto') assert.deepEqual(await page.evaluate(() => [window.__studio.state().active, window.__studio.state().item]), [{ rin: 0, qing: 1, kaede: 2 }[id], id], 'the entrance leaves someone else out')
      await wait(350)
      await shot(page, `fx-${id}-${f}`)
      if (f === 'transform') {
        await wait(3500)
        const s = await state()
        assert(s.item === 'sov' && s.form === 1, 'the transformation does not end in Sovereign: ' + JSON.stringify(s))
      } else await wait(f === 'skyrend' || f === 'R' ? 6000 : 900)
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
    if (id !== 'transform' && id !== 'skyrend') assert.equal(await sceneNow(), id, id + ' does not play')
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
  await choose('s:skyrend', 300)
  // Esc and the fight's keys leave a scene alone, ] goes on to the next one and round.
  for (const k of ['Escape', 'e', 'f']) await key(k)
  assert.equal(await page.evaluate(() => window.__studio.tl.clip), 'skyrend', 'Esc leaves the scene')
  await key(']'); await wait(400)
  assert.deepEqual([(await state()).item, await page.getAttribute('.st-item.on', 'data-item'), await sceneNow()], ['s:intro', 's:intro', 'intro'], '] after the last scene')
  await page.click('[data-act="loop"]'); await page.evaluate(() => window.__studio.tl.seek(4.3)); await key('Space'); await wait(900)
  assert((await now()).t < 1.5 && !(await page.evaluate(() => window.__studio.tl.stopped)), 'a looped scene stops')
  await page.click('[data-act="loop"]')
  // Out of it: the bare stage again, both at their places.
  await key('2'); await wait(700)
  assert.deepEqual([(await state()).item, (await state()).backdrop, await sceneNow()], ['qing', 'studio', ''], 'after a cutscene')
  await choose('s:victory', 300); await page.evaluate(() => window.__studio.tl.seek(3.5)); await wait(300)
  assert(await seen(page, '#victory'), 'no victory card at the end of its scene')
  await choose('rin')
  assert(!(await seen(page, '#victory')), 'the victory card stays in the studio')
  assert.equal((await state()).active, 0, 'no swap after a victory')
  await page.evaluate(() => window.__studio.fx('E')); await wait(200)
  // A dash from afar, a cut within reach of the target.
  assert.match(await page.evaluate(() => window.__studio.now().name), /^(Skill_Resonance|Katana_Skill)$/, 'no moves after a victory')
  await wait(1200)

  // Timeline: play, seek, step, hold, loop, in place.
  await tab('Hoạt ảnh')
  const line = () => page.evaluate(() => ({ clip: document.documentElement.dataset.studioClip, label: document.querySelector('.st-tl-time').textContent, t: +document.querySelector('.st-scrub').value }))
  for (const [id, clip, least] of [['rin', 'Combo_3', 38], ['sov', 'Sov_Combo_3', 18], ['qing', 'Stringblade_2', 40], ['kaede', 'Scythe_2', 20], ['suhsin', 'Fox_Claw_Arc', 7], ['colossus', 'Colossal_Cataclysm_Slam', 3]]) {
    await choose(id)
    const n = await page.locator('.st-clip').count()
    assert(n >= least, `${id}: ${n} clips`)
    assert(await page.evaluate(() => [...document.querySelectorAll('.st-clip')].slice(0, 5).every((b) => b.getBoundingClientRect().height >= 20)), 'clip rows are squashed')
    await page.click(`.st-clip[data-clip="${clip}"]`); await wait(250)
    assert((await line()).t > 0.05, clip + ' does not play')
    await page.evaluate(() => window.__studio.tl.seek(0.3)); await wait(200)
    assert.match((await line()).label, /frame 9\//, clip + ' seek')
    await key('ArrowRight'); await key('ArrowRight'); await key('ArrowLeft'); await wait(300)
    assert.match((await line()).label, /frame 10\//, clip + ' frame steps')
    await page.click('.st-timeline [data-act="play"]')
  }
  // Groups: the Sovereign's clips are hers alone, and every clip stands under a heading.
  const names0 = () => page.$$eval('.st-clip', (n) => n.map((b) => b.dataset.clip))
  const groups = () => page.$$eval('.st-clipgroup', (n) => n.map((b) => b.textContent))
  await choose('sov')
  assert((await names0()).every((n) => /^(Sov_|Skyrend$)/.test(n)), 'the Sovereign lists ' + await names0())
  await choose('rin')
  assert(!(await names0()).some((n) => /^(Sov_|Skyrend$)/.test(n)), 'plain Rin lists the Sovereign')
  assert.deepEqual(await groups(), ['Di chuyển', 'Đánh thường', 'Kỹ năng', 'Né, đỡ, trúng đòn', 'Biến hình', 'Cutscene', 'Kit cũ (?kit=classic)'])
  // Ticks: two cuts in Katana_Combo_3 (0.14 s and 0.36 s), a click goes there.
  await page.evaluate(() => window.__studio.tl.pick('Katana_Combo_3')); await wait(200)
  assert.deepEqual([await page.locator('.st-tl-hit').count(), await page.locator('.st-tl-swing').count()], [2, 2], 'ticks of Katana_Combo_3')
  await page.locator('.st-tl-hit').nth(1).click(); await wait(200)
  assert.match((await line()).label, /^0\.36 s/, 'a tick does not lead there')
  // Space runs and stops it, [ and ] go along the list.
  const t0 = (await line()).t
  await key('Space'); await wait(120); assert((await line()).t !== t0, 'Space does not play')
  await key('Space'); const t1 = (await line()).t; await wait(250); assert.equal((await line()).t, t1, 'Space does not stop')
  const order = await names0(), here = order.indexOf('Katana_Combo_3')
  await key(']'); assert.equal((await line()).clip, order[here + 1], ']')
  await key('['); await key('['); assert.equal((await line()).clip, order[here - 1], '[')
  for (const id of ['qing', 'kaede', 'suhsin', 'tacet']) {
    await choose(id); const g = await groups()
    if (id === 'qing' || id === 'kaede') assert(g.length >= 4, id + ' groups: ' + g)
    if (id === 'qing' || id === 'kaede' || id === 'tacet') { await page.evaluate((c) => window.__studio.tl.pick(c), { qing: 'Stringblade_3', kaede: 'Scythe_4', tacet: 'Strike_Parry' }[id]); await wait(150); assert.equal(await page.locator('.st-tl-hit').count(), id === 'tacet' ? 1 : 2, id + ' hit ticks') }
  }

  // A VFX row: slow play, loop, and which kit it is from.
  await choose('rin'); await tab('VFX')
  const speed = () => page.evaluate(() => window.__studio.tl.speed)
  await page.click('.st-fxrow:has([data-fx="E"]) [data-slow="0.25"]'); await wait(400)
  assert.deepEqual([await speed(), (await now()).name, (await now()).t < 0.2], [0.25, 'Skill_Resonance', true], '¼ on a row: ' + JSON.stringify(await now()))
  await page.click('.st-fxrow:has([data-fx="E"]) [data-slow="0.25"]'); await wait(200)
  assert.equal(await speed(), 1, '¼ again does not go back to full speed')
  for (const [id, f, clip] of [['rin', 'F', 'Katana_Heavy'], ['kaede', 'chain', 'Scythe_4'], ['suhsin', 'claw', 'Fox_Claw_Arc'], ['tacet', 'parry', 'Strike_Parry']]) {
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
  assert.deepEqual(await page.$$eval('.st-fx', (n) => n.filter((b) => b.querySelector('.st-kitmark.dual')).map((b) => b.dataset.fx)), ['skill', 'F', 'blades', 'transform'], 'kit marks')
  // Skyrend spends the form; played again it is Skyrend again.
  await choose('sov')
  for (let i = 0; i < 2; i++) { await page.click('[data-fx="skyrend"]'); await wait(700); assert.equal((await now()).name, 'Skyrend', 'Skyrend, time ' + (i + 1)); await wait(4600) }
  await tab('Hoạt ảnh')

  await choose('rin')
  const travel = async () => {
    const a = (await state()).pos
    await page.click('.st-clip[data-clip="Dodge_Back"]'); await wait(800)
    const b = (await state()).pos
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  assert((await travel()) < 0.05, 'in place, she still moves')
  await page.click('.st-timeline [data-act="still"]')
  assert((await travel()) > 0.3, 'not in place, she does not move')
  await page.click('.st-timeline [data-act="still"]')
  await page.evaluate(() => window.__studio.tl.pick('Combo_1')); await wait(1600)
  assert.equal(await page.evaluate(() => window.__studio.now().name), 'Combo_1', 'a clip does not loop')

  // Kaede's clips: a loop keeps going round, a frame looks the same however it was reached, and nothing is hit.
  await choose('kaede')
  await page.evaluate(() => window.__studio.tl.pick('Run_Loop')); await wait(1700)
  const run = await page.evaluate(() => window.__studio.now())
  assert(run.name === 'Run_Loop' && run.t < run.dur, 'Run_Loop: ' + JSON.stringify(run))
  const pose = async (clip, from, to) => {
    await page.evaluate(([clip, from]) => { window.__studio.tl.pick(clip); window.__studio.tl.seek(from) }, [clip, from]); await wait(120)
    await page.evaluate((to) => window.__studio.tl.seek(to), to); await wait(120)
    return page.evaluate(() => window.__studio.tip())
  }
  const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  for (const [id, clip, t] of [['rin', 'Katana_Combo_3', 0.36], ['sov', 'Sov_Combo_4', 0.42], ['qing', 'Stringblade_4', 0.35], ['kaede', 'Scythe_3', 0.6]]) {
    await choose(id)
    const one = await pose(clip, 0.05, t), two = await pose(clip, t + 0.3, t), other = await pose(clip, t, 0.05)
    // Straight from the stance, as an old note opens it; and played there at full speed.
    await choose(id); await page.evaluate(([clip, t]) => { window.__studio.tl.pick(clip); window.__studio.tl.seek(t) }, [clip, t]); await wait(150)
    const cold = await page.evaluate(() => window.__studio.tip())
    for (const [what, p] of [['from later on', two], ['from the stance', cold]]) assert(apart(one, p) < 0.06, `${clip}: one frame, two poses (${what}): ${one} and ${p}`)
    assert(apart(one, other) > 0.3, `${clip}: two frames, one pose: ${one} and ${other}`)
  }
  await choose('rin')

  // 1, 2 and 3 choose in the tree, from a weapon or a boss too.
  for (const [from, k, to, active] of [['w:scythe', '3', 'kaede', 2], ['suhsin', '2', 'qing', 1], ['kaede', '1', 'rin', 0]]) {
    await choose(from); await key(k); await wait(500)
    const s = await state()
    assert.deepEqual([s.item, s.active, await page.getAttribute('.st-item.on', 'data-item')], [to, active, to], `${k} on ${from}`)
  }

  // Notes: write on a frame, come back to it, the answer, OK.
  const saved = () => JSON.parse(fs.readFileSync(path.join(notesDir, 'notes.json'), 'utf-8'))
  await page.evaluate(() => (window.__studio.tl.pick('Combo_3'), window.__studio.tl.seek(0.5), window.__studio.shot('portrait'))); await wait(700)
  const view = (await state()).cam
  await key('n'); await page.waitForSelector('.st-note textarea')
  await page.keyboard.type('h? cổ tay'); await page.keyboard.press('Control+Enter')
  await page.waitForSelector('.st-note', { state: 'detached' }); await wait(500)
  const [note] = saved()
  assert(note.item === 'rin' && note.clip === 'Combo_3' && note.frame === 15 && note.text === 'h? cổ tay', JSON.stringify(note))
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
  assert(back.item === 'rin' && Math.abs(back.cam.yaw - view.yaw) < 1e-3 && /frame 15\//.test((await line()).label), 'the note does not lead back: ' + JSON.stringify(back))
  execFileSync('node', ['tools/studio-note.mjs', 'set', note.id, 'fixed', 'xong'], { env: process.env })
  await page.evaluate(() => window.__studio.notes.reload()); await wait(400)
  assert(await seen(page, `[data-note="${note.id}"] .st-reply`), 'the answer does not show')
  await page.click(`[data-note="${note.id}"] .st-notecard-act button:first-child`); await wait(400)
  assert.equal(saved()[0].status, 'done', 'OK does not close the note')
  assert.deepEqual([await filter('done'), await filter('open')], [1, 0], 'filters after OK')

  // Keys: Esc closes what is open, H and ? open the studio's guide, the game never pauses behind it.
  await key('Escape'); assert(!(await seen(page, '#studio .st-body')), 'Esc leaves the drawer open')
  await key('h'); assert(await seen(page, '.st-guide'), 'H does not open the guide')
  await key('Escape'); assert(!(await seen(page, '.st-guide')), 'Esc leaves the guide open')
  await key('Escape'); assert(!(await seen(page, '#controls')), 'the game paused behind the studio')
  await page.click('#help'); assert(await seen(page, '.st-guide'), 'the ? button does not open the guide'); await key('?')
  assert(!(await seen(page, '.st-guide')) && !(await seen(page, '#notice')), 'the guide or the game banner stays')

  // The stage takes the mouse: drag turns, the wheel zooms, nothing attacks.
  await choose('rin'); await page.evaluate(() => window.__studio.shot('full'))
  const yaw = (await state()).cam.yaw
  await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(1000, 400, { steps: 6 }); await page.mouse.up()
  await page.mouse.wheel(0, -400); await wait(200)
  const turned = await state()
  assert(Math.abs(turned.cam.yaw - yaw) > 1 && turned.cam.zoom < 1, 'drag or wheel: ' + JSON.stringify(turned.cam))
  assert.equal(await page.evaluate(() => window.__studio.now().name), 'Idle_Graceful', 'a drag attacks')

  // C goes round Rin's palettes; the drawer makes room; the arena comes and goes.
  const names = new Set()
  for (let i = 0; i < 4; i++) { names.add(await page.textContent('#theme span')); await key('c') }
  assert.equal(names.size, 4, 'palettes: ' + [...names])
  const mid = (await framed()).mid
  await tab('Cảnh'); await wait(700)
  const aside = await framed()
  assert(aside.mid < mid - 60 && Math.abs(aside.x - aside.mid) < 12, 'an open drawer covers her')
  assert(!/Combat Test|Reset Fight|Fox Incarnate|Bloom on|Victory/.test(await page.innerText('#studio .st-body')), 'English in Cảnh')
  await page.click('[data-backdrop="arena"]'); await wait(700)
  assert(await seen(page, '#abilities'), 'no fight HUD in the arena'); await shot(page, 'arena')
  await page.click('[data-backdrop="studio"]'); await wait(300)
  assert(!(await seen(page, '#abilities')), 'the fight HUD stays on the bare stage')
  await page.close()

  // ?kit=classic: her first kit, named as such, and nothing of the other.
  {
    const p = await open('studio?kit=classic&teamQA')
    const items = await p.$$eval('.st-item', (n) => n.map((b) => b.dataset.item))
    assert(!items.includes('sov') && !items.includes('s:skyrend') && !items.includes('s:transform') && items.includes('s:liberation'), 'classic items: ' + items)
    assert.deepEqual(await p.$$eval('.st-fx', (n) => n.map((b) => b.dataset.fx)), ['chain', 'E', 'Q', 'forte', 'dodge', 'parry', 'concerto', 'R'], 'classic VFX')
    assert.match(await p.textContent('.st-kit'), /kit cũ/)
    for (const [f, clip] of [['chain', 'Combo_4'], ['forte', 'Skill_Forte'], ['R', 'Ultimate_Liberation']]) {
      await p.evaluate((f) => window.__studio.fx(f), f)
      await p.waitForFunction((c) => window.__studio.now().name === c, clip, { timeout: 6000 }).catch(() => assert.fail('classic ' + f + ' does not show ' + clip))
      await p.waitForTimeout(f === 'R' ? 3500 : 1500)
    }
    await p.evaluate(() => window.__studio.choose('s:liberation'))
    await p.waitForFunction(() => window.__studio.tl.stopped, null, { timeout: 9000 })
    await p.close()
  }

  // Narrow and wide: the bar and the tree fit.
  for (const [w, h] of [[1024, 768], [1920, 1080]]) {
    const p = await open('studio', w, h)
    const fit = await p.evaluate(() => {
      const bar = document.querySelector('.st-timeline').getBoundingClientRect(), tree = document.querySelector('.st-tree'), t = tree.getBoundingClientRect()
      return { beside: bar.left >= t.right && bar.right <= innerWidth && bar.bottom <= innerHeight, scroll: tree.scrollHeight > tree.clientHeight,
        spill: [...document.querySelectorAll('.st-timeline button, .st-timeline input')].some((n) => n.getBoundingClientRect().right > bar.right) }
    })
    assert.deepEqual(fit, { beside: true, scroll: false, spill: false }, `layout at ${w}x${h}`)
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
