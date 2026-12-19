// Studio v2 G5: the Phòng tập (src/studio/arenas/legacy-game-arena/fight/practice.ts) on /studio, headless and muted.
//   node tests/practice.mjs <buildDir>      (or DIST=<buildDir>)      numbers go to <buildDir>/practice.json
// Checks the plan's "Đạt khi" lines: entering with the timeline at ¼ and a looped VFX row leaves the fighter standing
// still for 3 s and one click attacks; 5 s of fighting with Qingxiao, then Esc, gives back the clip, its time (1 frame)
// and __studio.tip() (0.06 m); outside captured control T X B 4 I V Tab W E Q F Shift change neither canvas.dataset.team
// nor __studio.state(), M flips vesper_audio_mix_v1.muted, C goes through the 3 palettes, #mute stays shown and right;
// entering loads 0 model bytes and links 0 shader programs; the practice chunk is under 8 KB and not loaded before.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/practice.mjs <buildDir>      (or DIST=<buildDir>)', true)
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14211 } })
const browser = await launch()
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}
const FRAME = 1 / 30

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()))
  page.requests = []
  page.on('response', async (r) => {
    const url = r.url()
    let bytes = Number(r.headers()['content-length'] || 0)
    if (!bytes && /\.(glb|gltf|bin|fbx|ktx2)(\?|$)/.test(url)) bytes = (await r.body().catch(() => Buffer.alloc(0))).length
    page.requests.push({ url, bytes })
  })
  await page.addInitScript(() => {
    window.__links = 0
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue
      const link = C.prototype.linkProgram
      C.prototype.linkProgram = function (p) {
        window.__links++
        return link.call(this, p)
      }
    }
  })
  await page.goto(base + query)
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(1200)
  return page
}
const practiceJs = (r) => /\/assets\/practice-[^/]*\.js/.test(r.url)

try {
  // ---- The chunk on disk ----
  const chunk = fs.readdirSync(path.join(outDir, 'assets')).find((f) => /^practice-.*\.js$/.test(f))
  assert(chunk, 'no practice chunk in ' + outDir)
  report.chunkBytes = fs.statSync(path.join(outDir, 'assets', chunk)).size
  assert(report.chunkBytes < 8192, 'practice chunk ' + report.chunkBytes + ' B')
  assert(!fs.readFileSync(path.join(outDir, 'index.html'), 'utf8').includes('practice-'), 'index.html preloads the practice chunk')

  const page = await open('studio?teamQA')
  const wait = (ms) => page.waitForTimeout(ms)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const state = () => ev(() => window.__studio.state())
  const now = () => ev(() => window.__studio.now())
  const team = () => ev(() => JSON.parse(document.querySelector('canvas').dataset.team || '{}'))
  const captured = () => ev(() => window.__studio.practice.captured)
  const seen = (s) => page.isVisible(s)
  const muted = () => ev(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const muteShows = () => ev(() => /M31 19L42 30/.test(document.getElementById('mute').innerHTML))
  const choose = async (id) => { await ev((id) => window.__studio.choose(id), id); await wait(900) }
  assert(!page.requests.some(practiceJs), 'the practice chunk loads before the first enter')

  // ---- Outside captured control ----
  await choose('qing')
  // Settle the gauges that fill on their own after a choose.
  await wait(1500)
  const team0 = await team(), state0 = await state()
  for (const k of ['t', 'x', 'b', '4', 'i', 'v', 'Tab', 'w', 'e', 'q', 'f', 'Shift']) { await page.keyboard.press(k); await wait(150) }
  await page.keyboard.down('w'); await wait(400); await page.keyboard.up('w')
  await page.mouse.click(800, 450); await wait(700)
  const team1 = await team(), state1 = await state()
  const changed = Object.keys({ ...team0, ...team1 }).filter((k) => JSON.stringify(team0[k]) !== JSON.stringify(team1[k]))
  report.outside = { teamChanged: changed, stateSame: JSON.stringify(state0) === JSON.stringify(state1) }
  assert.deepEqual(changed, [], 'a fight key changed canvas.dataset.team outside the Phòng tập: ' + changed.join())
  assert.deepEqual(state1, state0, 'a fight key changed __studio.state() outside the Phòng tập')
  // M and C still work.
  const m0 = await muted()
  await page.keyboard.press('m'); await wait(200)
  const m1 = await muted(), shows1 = await muteShows()
  await page.keyboard.press('m'); await wait(200)
  const m2 = await muted(), shows2 = await muteShows()
  report.mute = [m0, m1, m2]
  assert(m1 === !m0 && m2 === m0 && shows1 === m1 && shows2 === m2, 'M does not toggle mute: ' + [m0, m1, m2, shows1, shows2])
  // Keep it muted from here on, like any session beside the user.
  if (!(await muted())) { await page.keyboard.press('m'); await wait(200) }
  // The palettes are Rin's (Qingxiao keeps her own).
  await choose('rin')
  const names = []
  for (let i = 0; i < 4; i++) { names.push(await page.textContent('#theme span')); await page.keyboard.press('c'); await wait(150) }
  report.palettes = names
  assert.equal(new Set(names.slice(0, 3)).size, 3, 'C does not go through 3 palettes: ' + names)
  assert.equal(names[3], names[0], 'C does not come round after 3: ' + names)

  // ---- Enter with the timeline at ¼ and a looped VFX row ----
  await show(page, 'VFX')
  await page.click('#studio [data-loop="E"]')
  await ev(() => window.__studio.tl.setSpeed(0.25))
  await wait(600)
  assert.equal(await ev(() => window.__studio.looped()), 'E', 'no looped row')
  const links0 = await ev(() => window.__links), req0 = page.requests.length
  await show(page, 'Cảnh')
  await page.click('#studio [data-act="practice"]')
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
  assert(page.requests.some(practiceJs), 'the practice chunk was not loaded on enter')
  const ui = {
    tree: await seen('#studio .st-tree'), drawers: await seen('#studio .st-drawers'), timeline: await seen('#studio .st-timeline'),
    bar: await seen('#studio .st-practice'), mute: await seen('#mute'), muteRight: (await muteShows()) === (await muted()),
  }
  report.captureUi = ui
  assert(!ui.tree && !ui.drawers && !ui.timeline && ui.bar && ui.mute && ui.muteRight, 'captured UI: ' + JSON.stringify(ui))
  const still = { looped: await ev(() => window.__studio.looped()), speed: await ev(() => window.__studio.tl.speed), rate: await ev(() => window.__qingQA.getRate()) }
  const pos0 = (await state()).pos
  let drift = 0, acting = 0
  for (let i = 0; i < 6; i++) {
    await wait(500)
    const s = await state(), n = await now()
    drift = Math.max(drift, Math.hypot(s.pos[0] - pos0[0], s.pos[1] - pos0[1]))
    if (n.t !== undefined) acting++
  }
  const added = page.requests.slice(req0).filter((r) => /\.(glb|gltf|bin|fbx|ktx2)(\?|$)/.test(r.url))
  report.enter = { ...still, drift: +drift.toFixed(4), acting, programs: (await ev(() => window.__links)) - links0, modelBytes: added.reduce((n, r) => n + r.bytes, 0), models: added.map((r) => r.url.replace(base, '/')) }
  assert(still.looped === null && still.speed === 1 && still.rate === 1, 'enter kept the slow or looped state: ' + JSON.stringify(still))
  assert(drift < 0.001 && acting === 0, 'the fighter did not stand still for 3 s: ' + JSON.stringify(report.enter))
  assert.equal(report.enter.programs, 0, 'entering linked shader programs')
  assert.equal(report.enter.modelBytes, 0, 'entering loaded models: ' + report.enter.models)
  await page.mouse.click(800, 450)
  let attacked = null
  for (let i = 0; i < 14 && !attacked; i++) { await wait(50); const n = await now(); if (n.t !== undefined) attacked = n.name }
  report.click = attacked
  assert(attacked, 'one click did not attack')
  await wait(900)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await wait(500)
  report.back = { looped: await ev(() => window.__studio.looped()), speed: await ev(() => window.__studio.tl.speed) }
  assert(report.back.looped === 'E' && report.back.speed === 0.25, 'leave did not give back the looped row at ¼: ' + JSON.stringify(report.back))
  await ev(() => window.__studio.fx('E'))

  // ---- 5 s with Qingxiao, then Esc ----
  await ev(() => document.querySelector('#studio [data-loop="E"][aria-pressed="true"]')?.click())
  await choose('qing')
  // A clip with a clock (an attack, not a loop), held 0.4 s in at ¼.
  const clips = await ev(() => [...document.querySelectorAll('#studio [data-clip]')].map((b) => b.dataset.clip))
  for (const c of clips.filter((c) => /Stringblade|Attack|Severing/i.test(c)).concat(clips)) {
    await ev((c) => { window.__studio.tl.pick(c); window.__studio.tl.setSpeed(0.25) }, c)
    await wait(300)
    await ev(() => window.__studio.tl.seek(0.4))
    await wait(300)
    if ((await now()).t !== undefined) break
  }
  const snap = () => ev(() => ({ clip: window.__studio.tl.clip, t: window.__studio.now().t, tip: window.__studio.tip(), stopped: window.__studio.tl.stopped, speed: window.__studio.tl.speed, loop: window.__studio.tl.loop, still: window.__studio.tl.still, state: window.__studio.state() }))
  const before = await snap()
  assert(before.t !== undefined && before.stopped, 'no held clip to come back to: ' + JSON.stringify(before))
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  await page.click('#studio [data-opponent="tacet"]')
  const fighting = await ev(() => document.getElementById('test').classList.contains('on'))
  const t0 = Date.now()
  const moves = [() => page.mouse.click(800, 450), () => page.keyboard.press('e'), () => page.mouse.click(800, 450), () => page.keyboard.press('q'), () => page.keyboard.press('Shift')]
  for (let i = 0; Date.now() - t0 < 5000; i++) {
    if (i % 4 === 3) { await page.keyboard.down('w'); await wait(350); await page.keyboard.up('w') } else await moves[i % moves.length]()
    await wait(250)
  }
  const moved = await state()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await wait(600)
  const after = await snap()
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  report.leave = {
    clip: [before.clip, after.clip], t: [before.t, after.t], frames: +((after.t - before.t) / FRAME).toFixed(3),
    tip: +dist(before.tip, after.tip).toFixed(4), head: +dist(before.tip.slice(3), after.tip.slice(3)).toFixed(4),
    movedDuringFight: +Math.hypot(moved.pos[0] - before.state.pos[0], moved.pos[1] - before.state.pos[1]).toFixed(3),
    tacetFought: fighting, tacetAfter: await ev(() => document.getElementById('test').classList.contains('on')),
  }
  assert.equal(after.clip, before.clip, 'Esc gave back another clip')
  assert(Math.abs(after.t - before.t) <= FRAME + 1e-6, 'time off by ' + report.leave.frames + ' frames')
  assert(report.leave.tip <= 0.06 && report.leave.head <= 0.06, 'tip off by ' + report.leave.tip + ' m, head ' + report.leave.head + ' m')
  for (const k of ['stopped', 'speed', 'loop', 'still']) assert.equal(after[k], before[k], 'Esc did not give back ' + k)
  assert.deepEqual(after.state, before.state, 'Esc did not give back the item, shot, backdrop, camera or place')
  assert(fighting && !report.leave.tacetAfter, 'the Tacet chip: ' + fighting + ', after leave ' + report.leave.tacetAfter)
  // The "Thoát điều khiển" button does what Esc does.
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  await page.click('#studio [data-act="leave"]')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await page.close()

  // ---- ?practice ----
  {
    const p = await open('studio?practice&item=qing')
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    report.query = { captured: true, suhsinChip: await p.$('#studio [data-opponent="fox"]').then((n) => !!n) }
    await p.close()
  }

  assert.deepEqual(errors, [], 'page errors')
  console.log(JSON.stringify(report, null, 1))
  fs.writeFileSync(path.join(outDir, 'practice.json'), JSON.stringify(report, null, 1))
  console.log('practice: all checks passed')
} finally {
  await browser.close()
  await server.close()
}
