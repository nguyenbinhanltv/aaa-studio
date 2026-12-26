// Studio v2 G5: the Phòng tập (apps/studio/arenas/practice.ts) on /studio, headless and muted.
//   node projects/studio-demo/tests/browser/practice.mjs <buildDir>      (or DIST=<buildDir>)      numbers go to <buildDir>/practice.json
// Since 2026-12-21 the fighter is the stand-in (projects/studio-demo/content/practice/stand-in.ts): it walks (WASD),
// runs (Shift) and takes hits, has no moves, and every attack or skill key but Q says "Chưa có đấu thủ: đấu thủ tạm không
// có chiêu"; Q is the party's Echo. Qingxiao's checks (her combo, her ultimate on R, the perfect dodge, the counter and
// the parry against the Tacet chip) went with her. With AAA_HOI_YEN_VRM set, Tạ Hồi Yến fights as herself (her three
// hits, dash travel, misses, cancels, the return to a paused clip; ?teamQA writes her fight to canvas.dataset.team), and
// choosing another item hands the controls back to the stand-in.
// Checks: outside captured control T X B I V Tab W A S D E Q F Shift (and 3 2 1, which switch the arenas of Studio v2
// A1 and come back to the first) and a click change neither canvas.dataset.scene, __studio.now().name nor
// __studio.state() (item, position under 0.001 m); R plays the chosen VFX row or clip again (Studio v2 L1);
// M flips vesper_audio_mix_v1.muted, #mute stays shown and right; C is nobody's key (Studio v3 W7: "Bảng màu" went,
// no #theme, no palette.next) and changes __studio.state() in no way. Entering with the timeline at ¼ and a looped VFX
// row (the construct's parry) drops both, leaves the fighter standing still for 3 s, loads 0 model bytes and links 0
// shader programs; a click says the notice; leaving gives the looped row at ¼ back. Inside: WASD walks the stand-in,
// Shift runs it faster, Q brings the Echo's spectre out, E F R and a click say the notice, the HUD names "Đấu thủ tạm";
// with the Tacet chip the construct warns (#target says NÉ or ĐỠ). 5 s of that, then Esc, gives back HIYUKI's
// clip, its time (1 frame), __studio.tip() (0.06 m) and the state; the practice chunk is under 8 KB and not loaded
// before.
// Studio v3 W7, the Phòng tập's browser (apps/studio/arenas/practice-panel.ts): on /studio?item=hiyuki, whose set has no
// fight (Studio v3 B2), the opponent chosen there as the workspace opens (the fight still loading behind the cover)
// is the one the fight faces on entering (#hud[data-boss=fights], the bar's chip pressed, the fighter's keys on
// the bar); the fighter row names the stand-in;
// "HUD trận đấu" off takes #hud out of the page, in and out of captured control, and on puts it back; Đặt lại trận đấu
// says "Reset"; after Esc the focus is back on Vào trận when a key pressed it; Cho boss đánh flips; the arena row picks
// the ink-wash stage; a workspace picked on the rail in the fight opens; Bảng âm lượng opens in the fight and closes with
// it; the status bar offers only what works in the fight, Đặt lại trận đấu among it; the practice chunk is not loaded by any of it before the first enter. On ?practice (the fight from start-up), after Esc the browser's chips and
// its "Điều khiển trực tiếp" button do the same. With HIYUKI open the room says that she cannot fight, and a portrait of
// her shows the stand-in whole.
import { temporary } from '../../../../tests/lib/tmp.mjs'
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch, show } from '../../../../tests/lib/studio-page.mjs'
import { importModel } from '../../../../tests/lib/package-files.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/practice.mjs <buildDir>      (or DIST=<buildDir>)', true)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const vrm = process.env.AAA_HOI_YEN_VRM
if (vrm) {
  await importModel(fs.readFileSync(vrm), 'Fighter.vrm') // into the store demo-url.mjs made
}
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14211 } })
const browser = await launch()
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}
const FRAME = 1 / 30
// What the stand-in says to every move it does not have (projects/studio-demo/content/practice/stand-in.ts).
const REFUSED = 'Chưa có đấu thủ: đấu thủ tạm không có chiêu'
// A clip of HIYUKI's with a clock, to hold and come back to (60 fps, 1.9 s).
const HELD = 'HYK_CHAIN_1'

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()))
  page.requests = []
  page.on('response', async (r) => {
    const url = r.url()
    let bytes = Number(r.headers()['content-length'] || 0)
    if (!bytes && /\.(glb|gltf|bin|fbx|ktx2|vrm)(\?|$)/.test(url)) bytes = (await r.body().catch(() => Buffer.alloc(0))).length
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
  await page.goto(demoURL(base + query))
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

  const page = await open('studio')
  const wait = (ms) => page.waitForTimeout(ms)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const state = () => ev(() => window.__studio.state())
  const now = () => ev(() => window.__studio.now())
  const seen = (s) => page.isVisible(s)
  const muted = () => ev(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const muteShows = () => ev(() => /M31 19L42 30/.test(document.getElementById('mute').innerHTML))
  const choose = async (id) => { await ev((id) => window.__studio.choose(id), id); await wait(900) }
  const until = async (fn, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(50)) { const v = await fn(); if (v) return v } return null }
  // The #notice line: emptied first, then waited for (the stand-in says it once per press), on screen: in the upper half
  // of the picture, clear of the fight's bar and not faded.
  const clearNotice = () => ev(() => { document.getElementById('notice').textContent = '' })
  const shownNotice = () => ev(() => {
    const n = document.getElementById('notice'), r = n?.getBoundingClientRect(), v = document.querySelector('#studio [data-ui="viewport"]').getBoundingClientRect()
    return n?.checkVisibility({ visibilityProperty: true }) && +n.style.opacity > 0.5 && r.top >= v.top && r.bottom < v.top + v.height / 2 && r.left >= v.left && r.right <= v.right ? n.textContent : null
  })
  const noticeSays = (text, ms = 1500) => until(async () => (await shownNotice()) === text, ms)
  assert(!page.requests.some(practiceJs), 'the practice chunk loads before the first enter')

  // ---- Outside captured control ----
  // On the construct: the fight is on stage and its keys would have something to act on.
  await choose('tacet')
  await wait(1500)
  const scene = () => ev(() => document.querySelector('canvas').dataset.scene || '')
  const state0 = await state(), scene0 = await scene(), name0 = (await now()).name
  // Not 4: no fighter reads it, and outside the fight it looks at the figure from its right side (tests/studio-views.mjs).
  for (const k of ['t', 'x', 'b', 'i', 'v', 'Tab', 'w', 'a', 's', 'd', 'e', 'q', 'f', 'Shift', '3', '2', '1']) { await page.keyboard.press(k); await wait(150) }
  for (const k of ['w', 'a']) { await page.keyboard.down(k); await wait(400); await page.keyboard.up(k) }
  await page.mouse.click(800, 450); await wait(700)
  const state1 = await state(), scene1 = await scene(), name1 = (await now()).name
  const drift0 = Math.hypot(state1.pos[0] - state0.pos[0], state1.pos[1] - state0.pos[1])
  report.outside = { stateSame: JSON.stringify(state0) === JSON.stringify(state1), drift: drift0, scene: [scene0, scene1], clip: [name0, name1] }
  assert(drift0 < 0.001 && scene1 === scene0 && name1 === name0, 'a fight key moved the fighter, a scene or a clip: ' + JSON.stringify(report.outside))
  assert.deepEqual(state1, state0, 'a fight key (or 3 2 1) changed __studio.state() outside the Phòng tập')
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
  // C: "Bảng màu" went (Studio v3 W7).
  const palBefore = await state()
  for (let i = 0; i < 3; i++) { await page.keyboard.press('c'); await wait(150) }
  report.palette = { theme: await ev(() => !!document.getElementById('theme')), command: await ev(() => window.__studio.commands.has('palette.next')), same: JSON.stringify(await state()) === JSON.stringify(palBefore) }
  assert.deepEqual(report.palette, { theme: false, command: false, same: true }, 'Bảng màu is still there, or C changes something: ' + JSON.stringify(report.palette))

  // R outside the Phòng tập plays the chosen VFX row again, then the chosen clip (Studio v2 L1). The construct's strike
  // keeps its name once it ended: only one with a clock is playing.
  const striking = async () => { const n = await now(); return n.name === 'Strike_Parry' && n.t !== undefined }
  await ev(() => window.__studio.fx('parry'))
  await until(striking, 3000)
  const over = await until(async () => (await now()).t === undefined, 8000)
  await page.keyboard.press('r')
  const replayedFx = await until(striking, 2000)
  await ev(() => { window.__studio.tl.pick('Strike_Parry'); window.__studio.tl.seek(0.3) }); await wait(200)
  await page.keyboard.press('r'); await wait(80)
  const clipAgain = { ...(await now()), stopped: await ev(() => window.__studio.tl.stopped) }
  report.replay = { fxOver: !!over, fx: !!replayedFx, clip: clipAgain }
  assert(over && replayedFx, 'R does not play the VFX row again: ' + JSON.stringify(report.replay))
  assert(clipAgain.name === 'Strike_Parry' && clipAgain.t < 0.25 && !clipAgain.stopped, 'R does not play the clip again: ' + JSON.stringify(clipAgain))
  await until(async () => (await now()).t === undefined, 4000)

  // ---- Enter with the timeline at ¼ and a looped VFX row ----
  await show(page, 'VFX')
  await page.click('#studio [data-loop="parry"]')
  await ev(() => window.__studio.tl.setSpeed(0.25))
  await wait(600)
  assert.equal(await ev(() => window.__studio.looped()), 'parry', 'no looped row')
  const links0 = await ev(() => window.__links), req0 = page.requests.length
  // Studio v3 W7: the way in is the Phòng tập's browser (no longer the Cảnh layer).
  await show(page, 'ws:arena')
  await show(page, 'panel:browser')
  await page.click('#studio [data-part="practice"] [data-act="practice"]')
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
  assert(page.requests.some(practiceJs), 'the practice chunk was not loaded on enter')
  const ui = {
    tree: await seen('#studio [data-hook="tree"]'), drawers: await seen('#studio .st-drawers'), timeline: await seen('#studio [data-hook="timeline"]'),
    search: await seen('#studio [data-hook="search"]'), camera: await seen('#studio [data-ui="camera"]'),
    bar: await seen('#studio [data-hook="practice-bar"]'), mute: await seen('#mute'), muteRight: (await muteShows()) === (await muted()),
  }
  report.captureUi = ui
  assert(!ui.tree && !ui.drawers && !ui.timeline && !ui.search && !ui.camera && ui.bar && ui.mute && ui.muteRight, 'captured UI: ' + JSON.stringify(ui))
  const still = { looped: await ev(() => window.__studio.looped()), speed: await ev(() => window.__studio.tl.speed) }
  const pos0 = (await state()).pos
  let drift = 0, acting = 0
  for (let i = 0; i < 6; i++) {
    await wait(500)
    const s = await state(), n = await now()
    drift = Math.max(drift, Math.hypot(s.pos[0] - pos0[0], s.pos[1] - pos0[1]))
    if (n.t !== undefined) acting++
  }
  const added = page.requests.slice(req0).filter((r) => /\.(glb|gltf|bin|fbx|ktx2|vrm)(\?|$)/.test(r.url))
  report.enter = { ...still, drift: +drift.toFixed(4), acting, programs: (await ev(() => window.__links)) - links0, modelBytes: added.reduce((n, r) => n + r.bytes, 0), models: added.map((r) => r.url.replace(base, '/')) }
  assert(still.looped === null && still.speed === 1, 'enter kept the slow or looped state: ' + JSON.stringify(still))
  assert(drift < 0.001 && acting === 0, 'the fighter did not stand still for 3 s: ' + JSON.stringify(report.enter))
  assert.equal(report.enter.programs, 0, 'entering linked shader programs')
  assert.equal(report.enter.modelBytes, 0, 'entering loaded models: ' + report.enter.models)
  // A click is the stand-in's attack: it has none and says so.
  await clearNotice()
  await page.mouse.click(800, 450)
  report.click = !!(await noticeSays(REFUSED))
  assert(report.click, 'a click in the Phòng tập does not say the stand-in has no moves: ' + (await ev(() => document.getElementById('notice').textContent)))
  await wait(400)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await wait(500)
  report.back = { looped: await ev(() => window.__studio.looped()), speed: await ev(() => window.__studio.tl.speed) }
  assert(report.back.looped === 'parry' && report.back.speed === 0.25, 'leave did not give back the looped row at ¼: ' + JSON.stringify(report.back))
  await ev(() => document.querySelector('#studio [data-loop="parry"][aria-pressed="true"]')?.click())
  await ev(() => window.__studio.tl.setSpeed(1))

  // ---- 5 s of the stand-in against the construct, then Esc, with one of HIYUKI's clips held ----
  await choose('hiyuki')
  await show(page, 'ws:animation')
  await page.waitForFunction((c) => !!document.querySelector(`#studio [data-clip="${c}"]`), HELD, { timeout: 30000 })
  // A clip with a clock (an attack, not a loop), held 0.4 s in at ¼.
  await ev((c) => { window.__studio.tl.pick(c); window.__studio.tl.setSpeed(0.25) }, HELD)
  await wait(300)
  await ev(() => window.__studio.tl.seek(0.4))
  await wait(300)
  const snap = () => ev(() => ({ clip: window.__studio.tl.clip, t: window.__studio.now().t, tip: window.__studio.tip(), stopped: window.__studio.tl.stopped, speed: window.__studio.tl.speed, loop: window.__studio.tl.loop, still: window.__studio.tl.still, state: window.__studio.state() }))
  const before = await snap()
  assert(before.clip === HELD && before.t !== undefined && before.stopped, 'no held clip to come back to: ' + JSON.stringify(before))
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  const hud = await ev(() => ({ hud: !!document.getElementById('hud'), fighter: document.getElementById('fighter')?.textContent }))
  // Its numbers as every other in the Studio: a narrow space between the thousands, never a dot (12.000 reads as twelve).
  const health = await ev(() => document.getElementById('health')?.textContent)
  assert.match(health, /^\d{1,3}(\u202f\d{3})+ \/ \d{1,3}(\u202f\d{3})+$/, 'the health in the fight: ' + health)
  // The row under it holds its words at the width of a 150 % zoom (911 px): none is cut, and Esc's button stays whole.
  const wide = page.viewportSize()
  await page.setViewportSize({ width: 911, height: 600 }); await wait(300)
  const row = await ev(() => {
    const bar = document.querySelector('#studio [data-hook="practice-bar"]'), box = bar.closest('[data-ui="transport"]').getBoundingClientRect(), cut = []
    const walk = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT), r = document.createRange()
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.data.trim() || !n.parentElement.checkVisibility()) continue
      r.selectNodeContents(n)
      for (const k of r.getClientRects()) if (k.top < box.top - 1 || k.bottom > box.bottom + 1 || k.right > box.right + 1) cut.push(n.data.trim())
    }
    return { cut, hint: bar.querySelector('[data-hook="practice-keys"]').title.length > 60 }
  })
  assert.deepEqual(row, { cut: [], hint: true }, 'the row under the fight, 911 px wide: ' + JSON.stringify(row))
  await page.setViewportSize(wide); await wait(300)
  const pos = async () => (await state()).pos
  const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  // Walk 0.8 s, then run 0.8 s: the run covers more ground.
  const p0 = await pos()
  await page.keyboard.down('w'); await wait(800)
  const p1 = await pos()
  await page.keyboard.down('Shift'); await wait(800)
  const p2 = await pos()
  await page.keyboard.up('Shift'); await page.keyboard.up('w'); await wait(600)
  report.move = { walk: +away(p0, p1).toFixed(3), run: +away(p1, p2).toFixed(3) }
  // Q: the Echo, a spectre of the construct that the shader lab sees come out (its materials turn visible).
  const visible = () => ev(() => window.__studio.shader.scan().filter((m) => m.visible).map((m) => m.key))
  const vis0 = await visible()
  await page.keyboard.press('q'); await wait(200)
  const vis1 = await visible()
  report.echo = vis1.filter((k) => !vis0.includes(k))
  // E F R: no move, the notice.
  const refused = {}
  for (const k of ['e', 'f', 'r']) {
    await clearNotice()
    await page.keyboard.press(k)
    refused[k] = !!(await noticeSays(REFUSED))
  }
  report.refused = refused
  assert.deepEqual(hud, { hud: true, fighter: 'Đấu thủ tạm' }, 'the HUD in the Phòng tập: ' + JSON.stringify(hud))
  assert(report.move.walk > 0.6 && report.move.run > report.move.walk * 1.5, 'WASD and Shift: ' + JSON.stringify(report.move))
  assert(report.echo.length > 0, 'Q did not bring the Echo out: ' + JSON.stringify({ vis0, vis1 }))
  assert.deepEqual(refused, { e: true, f: true, r: true }, 'E F R in the Phòng tập do not say the stand-in has no moves')
  // It stays long enough to read, by its length as the Studio's own messages do (4 s and more), then fades.
  await clearNotice()
  await page.keyboard.press('e')
  assert(await noticeSays(REFUSED), 'E says nothing the second time')
  const said = Date.now()
  assert(await until(async () => (await shownNotice()) === null, 9000), 'the fight\'s line never goes')
  report.noticeSeconds = (Date.now() - said) / 1000
  assert(report.noticeSeconds > 3.4, 'the fight\'s line is gone after ' + report.noticeSeconds + ' s')
  // The same line in a small window; Alt's two in Vietnamese; the lock leaves with Alt.
  await page.setViewportSize({ width: 1024, height: 700 }); await wait(400)
  await clearNotice()
  await page.keyboard.press('e')
  report.notices = [await noticeSays(REFUSED)]
  await page.setViewportSize({ width: 1600, height: 900 }); await wait(400)
  await page.keyboard.press('Alt')
  report.notices.push(await noticeSays('Nhìn tự do · bấm Alt để thả chuột'))
  await page.keyboard.press('Alt')
  report.notices.push(await until(() => ev(() => !document.pointerLockElement), 1500))
  assert.deepEqual(report.notices, [true, true, true], 'the fight\'s line at 1024 x 700, and of Alt')
  // The construct fights back (the Tacet chip): its warning comes, and the fight goes on while the keys are pressed.
  await page.click('#studio [data-hook="practice-bar"] [data-opponent="tacet"]')
  const fighting = await ev(() => document.getElementById('hud')?.dataset.boss === 'fights')
  const warned = new Set()
  const t0 = Date.now()
  const moves = [() => page.mouse.click(800, 450), () => page.keyboard.press('e'), () => page.mouse.click(800, 450), () => page.keyboard.press('q'), () => page.keyboard.press('Shift')]
  for (let i = 0; Date.now() - t0 < 5000; i++) {
    if (i % 4 === 3) { await page.keyboard.down('w'); await wait(350); await page.keyboard.up('w') } else await moves[i % moves.length]()
    await wait(250)
    warned.add(await ev(() => document.querySelector('#target em').textContent))
  }
  // The warning comes every few seconds; wait for one if the 5 s had none.
  if (![...warned].some((w) => /^(NÉ|ĐỠ)$/.test(w))) warned.add(await until(async () => { const w = await ev(() => document.querySelector('#target em').textContent); return /^(NÉ|ĐỠ)$/.test(w) && w }, 8500))
  const moved = await state()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await wait(600)
  const after = await snap()
  assert.equal(await shownNotice(), null, 'the fight\'s line stays on screen after Esc')
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  report.leave = {
    clip: [before.clip, after.clip], t: [before.t, after.t], frames: +((after.t - before.t) / FRAME).toFixed(3),
    tip: +dist(before.tip, after.tip).toFixed(4), head: +dist(before.tip.slice(3), after.tip.slice(3)).toFixed(4),
    movedDuringFight: +Math.hypot(moved.pos[0] - before.state.pos[0], moved.pos[1] - before.state.pos[1]).toFixed(3),
    tacetFought: fighting, warned: [...warned].filter(Boolean), tacetAfter: await ev(() => document.getElementById('hud')?.dataset.boss === 'fights'),
  }
  assert.equal(after.clip, before.clip, 'Esc gave back another clip')
  assert(Math.abs(after.t - before.t) <= FRAME + 1e-6, 'time off by ' + report.leave.frames + ' frames')
  assert(report.leave.tip <= 0.06 && report.leave.head <= 0.06, 'tip off by ' + report.leave.tip + ' m, head ' + report.leave.head + ' m')
  for (const k of ['stopped', 'speed', 'loop', 'still']) assert.equal(after[k], before[k], 'Esc did not give back ' + k)
  assert.deepEqual(after.state, before.state, 'Esc did not give back the item, shot, backdrop, camera or place')
  assert(fighting && !report.leave.tacetAfter, 'the Tacet chip: ' + fighting + ', after leave ' + report.leave.tacetAfter)
  assert(report.leave.warned.some((w) => /^(NÉ|ĐỠ)$/.test(w)), 'the construct did not warn against the Tacet chip: ' + report.leave.warned)
  // The "Thoát điều khiển" button does what Esc does.
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  await page.click('#studio [data-act="leave"]')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await page.close()

  // ---- Studio v3 W7: the Phòng tập's browser, the fight loaded on entering the workspace (behind the cover) ----
  {
    const p = await open('studio?item=hiyuki')
    const w = (ms) => p.waitForTimeout(ms)
    const e = (fn, arg) => p.evaluate(fn, arg)
    const onPage = () => e(() => !!document.getElementById('hud'))
    const testOn = () => e(() => document.getElementById('hud')?.dataset.boss === 'fights')
    const r = (report.browser = { set: (await e(() => window.__studio.ready)).set })
    assert.equal(r.set.fight, false, 'studio?item=hiyuki loaded the fight at start-up: ' + JSON.stringify(r.set))
    const panel = '#studio [data-part="practice"]'
    // The opponent in the same task that opens the workspace: the fight has only begun to load.
    r.pickedEarly = await e((s) => {
      const st = window.__studio
      st.ui.show('ws:arena')
      st.ui.show('panel:browser')
      st.commands.run('practice.opponent', 'tacet')
      return { fightIn: st.loaded('tacet') }
    }, panel)
    // The chips follow on the next frame (apps/studio/ui/store.ts effects).
    await w(150)
    r.pickedEarly.pressed = await e((s) => document.querySelector(s + ' [data-opponent="tacet"]').getAttribute('aria-pressed'), panel)
    await p.waitForFunction(() => window.__studio.loaded('tacet'), null, { timeout: 60000 })
    // Then by its chip, once it is in (the same choice: nothing changes).
    await p.click(`${panel} [data-opponent="tacet"]`)
    await w(600)
    r.panel = await e((s) => {
      const root = document.querySelector(s), seen = (q) => !!root.querySelector(q)?.checkVisibility()
      return {
        shown: root.checkVisibility(), fighter: root.querySelector('[data-fighter][aria-pressed="true"] strong')?.textContent,
        // UX13: the stage shows who the card names: the stand-in, with HIYUKI put away, and one Vào trận.
        enters: [...document.querySelectorAll('#studio [data-cmd="practice.enter"]')].filter((b) => b.checkVisibility()).length,
        opponents: [...root.querySelectorAll('[data-opponent]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.opponent),
        arenas: [...root.querySelectorAll('[data-arena]')].map((b) => b.dataset.arena),
        test: !!root.querySelector('#test'), reset: seen('#reset'), hud: seen('[data-act="hud"]'), enter: seen('[data-act="practice"]'),
        hudOnPage: !!document.getElementById('hud'), practiceChunk: false,
      }
    }, panel)
    r.panel.practiceChunk = p.requests.some(practiceJs)
    assert(r.panel.shown && r.panel.fighter === 'Đấu thủ tạm' && !r.panel.test && r.panel.enters === 1 && r.panel.reset && r.panel.hud && r.panel.enter, 'the Phòng tập browser: ' + JSON.stringify(r.panel))
    assert.deepEqual(r.panel.opponents, ['dummy', 'tacet'], 'opponents')
    assert.deepEqual(r.panel.arenas, ['neutral-grid', 'ink-wash-stage', 'legacy-game-arena'], 'the arena row')
    assert(r.panel.hudOnPage && !r.panel.practiceChunk, 'the HUD is not in the Phòng tập, or the panel loaded the practice chunk: ' + JSON.stringify(r.panel))
    assert.deepEqual(r.pickedEarly, { fightIn: false, pressed: 'true' }, 'the opponent chosen as the workspace opens: ' + JSON.stringify(r.pickedEarly))
    // Enter: the fight faces the opponent kept.
    await p.click(`${panel} [data-act="practice"]`)
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 30000 })
    await w(300)
    r.entered = { test: await testOn(), bar: await e(() => document.querySelector('#studio [data-hook="practice-bar"] [data-opponent="tacet"]')?.getAttribute('aria-pressed')), hud: await onPage() }
    // The status bar offers what works there: turning, and the reset with its key, which puts the fighter back.
    const status = () => e(() => [...document.querySelectorAll('#studio :is([data-hook="status-hints"], [data-hook="status-keys"]) > *')].filter((n) => n.checkVisibility({ visibilityProperty: true })).map((n) => n.innerText.replace(/\s+/g, ' ')))
    const reset = '#studio [data-ui="status"] [data-cmd="fight.reset"]'
    const start = (await e(() => window.__studio.state())).pos
    await p.keyboard.down('w'); await w(500); await p.keyboard.up('w')
    const walked = (await e(() => window.__studio.state())).pos
    r.status = { fight: await status(), walked: Math.hypot(walked[0] - start[0], walked[1] - start[1]) > 0.2 }
    await p.click(reset); await w(150)
    r.status.back = (await e(() => window.__studio.state())).pos.every((x, i) => Math.abs(x - start[i]) < 0.01)
    // X does the same, and says so: the fighter is suddenly back at the start.
    await e(() => { document.getElementById('notice').textContent = '' })
    await p.keyboard.down('w'); await w(500); await p.keyboard.up('w')
    await p.keyboard.press('x'); await w(150)
    r.x = { back: (await e(() => window.__studio.state())).pos.every((x, i) => Math.abs(x - start[i]) < 0.01), says: await e(() => document.getElementById('notice').textContent) }
    // The browser and its line on the keys are folded away: the fight's bar says them.
    r.keys = await e(() => { const k = document.querySelector('#studio [data-hook="practice-keys"]'); return k?.checkVisibility() ? k.textContent : null })
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await w(400)
    assert.equal(r.keys, 'WASD để đi, Shift để chạy, Q gọi Tiếng Vọng. Đấu thủ tạm chưa có đòn đánh. Tab Khóa hoặc thả mục tiêu Alt Bật hoặc tắt nhìn tự do', 'the keys on the bar of the fight')
    r.status.after = await status()
    assert.deepEqual(r.status, { fight: ['Kéo để xoay', 'Đặt lại trận đấu X'], walked: true, back: true, after: ['Kéo để xoay', 'Shift và kéo để dời', 'Cuộn để zoom', 'F6 sang vùng kế', ((await e(() => /mac/i.test(navigator.platform))) ? '⌘\\' : 'Ctrl+\\') + ' ẩn hoặc hiện các bảng'] }, 'the status bar: ' + JSON.stringify(r.status))
    assert.deepEqual(r.entered, { test: true, bar: 'true', hud: true }, 'entering did not face the opponent kept: ' + JSON.stringify(r.entered))
    assert.deepEqual(r.x, { back: true, says: 'Đã đặt lại trận đấu' }, 'X in the fight: ' + JSON.stringify(r.x))
    // Entered by a click (the one above loaded the fight's code, this one finds it), the focus is the stage's; by keyboard
    // it comes back to the button that was pressed.
    const focus = () => e(() => document.activeElement === document.body ? 'stage' : document.activeElement.dataset.act)
    r.focus = [await focus()]
    for (const press of [() => p.click(`${panel} [data-act="practice"]`), async () => { await p.focus(`${panel} [data-act="practice"]`); await p.keyboard.press('Enter') }]) {
      await press()
      await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
      await w(300)
      await p.keyboard.press('Escape')
      await p.waitForFunction(() => !window.__studio.practice.captured)
      await w(400)
      r.focus.push(await focus())
    }
    assert.deepEqual(r.focus, ['stage', 'stage', 'practice'], 'the focus after Esc: entered by a click, by a click, by keyboard')
    // "HUD trận đấu".
    await p.click(`${panel} [data-act="hud"]`); await w(200)
    const off = { hud: await onPage(), checked: await e((s) => document.querySelector(s + ' [data-act="hud"]').getAttribute('aria-checked'), panel) }
    await e(() => window.__studio.practice.enter())
    await p.waitForFunction(() => window.__studio.practice.captured)
    off.captured = await onPage()
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await p.click(`${panel} [data-act="hud"]`); await w(200)
    r.hudSwitch = { off, on: await onPage(), kept: await e(() => JSON.parse(localStorage.getItem('studio-demo:vesper_studio_practice_v1') || '{}').hud) }
    assert.deepEqual(r.hudSwitch, { off: { hud: false, checked: 'false', captured: false }, on: true, kept: true }, 'HUD trận đấu: ' + JSON.stringify(r.hudSwitch))
    // The fight's buttons.
    await e(() => window.__studio.commands.run('practice.opponent', 'dummy'))
    await p.click(`${panel} #reset`); await w(100)
    const notice = await e(() => document.getElementById('notice').textContent)
    // UX13: the opponent is the one switch of the boss's attacks: T in the fight and the card say the same, and the
    // choice is kept for the next page.
    await e(() => window.__studio.practice.enter())
    await p.waitForFunction(() => window.__studio.practice.captured)
    const says = () => e((s) => ({ test: document.getElementById('hud')?.dataset.boss === 'fights', bar: document.querySelector('#studio [data-hook="practice-bar"] [aria-pressed="true"]')?.dataset.opponent, card: document.querySelector(s + ' [data-opponent][aria-pressed="true"]')?.dataset.opponent, kept: JSON.parse(localStorage.getItem('studio-demo:vesper_studio_practice_v1') || '{}').opponent }), panel)
    const swap = []
    for (let i = 0; i < 3; i++) { if (i) { await p.keyboard.press('t'); await w(200) } swap.push(await says()) }
    const words = await e(() => document.getElementById('hud').innerText)
    // The guide in the fight lists what does something there, the fighter's own keys and X among it, and Esc closes it alone.
    const keysShown = () => e(() => [...document.querySelectorAll('[data-dialog="guide"] dt')].filter((d) => d.checkVisibility()).map((d) => d.dataset.key))
    await p.click('#help'); await w(200)
    r.guide = { fight: await keysShown() }
    await p.keyboard.press('Escape'); await w(200)
    r.guide.stays = [await e(() => window.__studio.practice.captured), (await keysShown()).length]
    assert.deepEqual(r.guide, { fight: ['M', 'T', 'Esc', 'Đấu thủ tạm', 'Tab', 'Alt', 'X', 'Kéo trên khung hình'], stays: [true, 0] }, 'the guide in the fight: ' + JSON.stringify(r.guide))
    const bars = await e(() => ['#player', '#target'].map((q) => document.querySelector(q).checkVisibility()))
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    r.fight = { notice, swap, words, bars }
    const one = (kind) => ({ test: kind === 'tacet', bar: kind, card: kind, kept: kind })
    assert.equal(notice, 'Đã đặt lại trận đấu', 'Đặt lại trận đấu')
    assert.deepEqual(swap, [one('dummy'), one('tacet'), one('dummy')], 'T, the bar and the card disagree: ' + JSON.stringify(swap))
    assert.deepEqual(bars, [true, true], 'the bars do not show on the shared stage in a fight')
    assert(!/\b(Lv|Reset|Dodge|Parry|Break|Free|Recovered|Target)\b/i.test(words), 'English in the HUD: ' + words)
    // The arena row. ("Lên sân", which brought Qingxiao back after a boss, went with her: the stand-in is no item.)
    await p.click(`${panel} [data-arena="ink-wash-stage"]`); await w(500)
    const ink = await e(() => window.__studio.arena().id)
    await p.click(`${panel} [data-arena="neutral-grid"]`); await w(300)
    r.stage = { ink, back: await e(() => window.__studio.arena().id), fighterButton: await e((s) => !!document.querySelector(s + ' [data-cmd="practice.fighter"]'), panel) }
    assert.deepEqual(r.stage, { ink: 'ink-wash-stage', back: 'neutral-grid', fighterButton: false }, 'the arena row: ' + JSON.stringify(r.stage))
    // HIYUKI has no fight: the room says so where the fighters are listed. A portrait of her shows the stand-in whole, not
    // its head over all of the picture, and comes back with her, unless another angle was chosen there.
    const look = async (ws, shot) => {
      await e((id) => window.__studio.ui.show('ws:' + id), ws); await w(400)
      if (shot) await e((s) => window.__studio.commands.run('camera.shot', s), shot)
      return e(() => [window.__studio.snapshot().shot, document.querySelector('#studio [data-ui="camera"] select').value])
    }
    r.away = { says: await e(() => { const n = document.querySelector('#studio [data-hook="practice-away"]'); return n?.checkVisibility() ? n.textContent : null }) }
    r.away.shots = [await look('animation', 'portrait'), await look('arena'), await look('animation'), await look('arena', 'back'), await look('animation', 'full'), await look('arena')]
    assert.deepEqual(r.away, { says: 'HIYUKI chưa đánh được. Đấu thủ tạm đứng thay cho tới khi bạn rời Phòng tập.', shots: ['portrait', 'full', 'portrait', 'back', 'full', 'full'].map((s) => [s, s]) }, 'who is put away, and the portrait of her: ' + JSON.stringify(r.away))
    // Tạ Hồi Yến's model is private: without it her card is off and names the file to import, and with her as the item the
    // stand-in stands and fights.
    // Under the cards, only while a model is missing, the way to where it is brought in.
    const bring = p.locator(`${panel} [data-cmd="project.edit"]`)
    assert.equal(await bring.isVisible(), !vrm, 'Mở Tài nguyên under the fighters')
    if (!vrm) {
      await bring.click()
      await p.locator('[data-dialog="project"] [data-save]').waitFor({ timeout: 15000 })
      await p.keyboard.press('Escape')
      await p.locator('[data-dialog="project"]').waitFor({ state: 'detached', timeout: 5000 })
      const her = () => e((s) => { const c = document.querySelector(s + ' [data-fighter="ta-hoi-yen"]'); return [c.disabled, c.getAttribute('aria-pressed'), c.querySelector('small').textContent, document.querySelector(s + ' [data-fighter][aria-pressed="true"]')?.dataset.fighter] }, panel)
      r.missing = [await her()]
      await e(() => window.__studio.choose('ta-hoi-yen')); await w(1500)
      r.missing.push(await her())
      await p.click(`${panel} [data-act="practice"]`)
      await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
      r.missing.push(await e(() => document.getElementById('fighter').textContent))
      await p.keyboard.press('Escape')
      await p.waitForFunction(() => !window.__studio.practice.captured)
      const off = [true, 'false', 'Thiếu model: trong Dự án, nhập Xie-Huiyan-v2.vrm rồi lưu', '']
      assert.deepEqual(r.missing, [off, off, 'Đấu thủ tạm'], 'the card of a fighter without a model: ' + JSON.stringify(r.missing))
      await e(() => window.__studio.choose('hiyuki')); await w(900)
      await e(() => document.querySelectorAll('[data-hook="toast"]').forEach((n) => n.remove())) // that her model did not load
    }
    // Bảng âm lượng in the fight: it opens there and sets the mix, and goes with the fight; one open before is there after.
    const layer = () => e(() => { const l = document.querySelector('#studio [data-ui="panel:audio"]'), b = document.querySelector('#studio [aria-controls="' + l.id + '"]'); return [l.checkVisibility(), b.getAttribute('aria-expanded')] })
    const fight = async (on) => { await e((x) => window.__studio.practice[x ? 'enter' : 'leave'](), on); await p.waitForFunction((x) => window.__studio.practice.captured === x, on); await w(200) }
    await fight(true)
    await p.click('#studio [data-ui="top"] [aria-controls="st-pop-audio"]')
    r.volume = [await layer()]
    const level = p.locator('#studio [data-ui="panel:audio"] input[type="number"]').first()
    await level.fill('61'); await level.press('Enter')
    r.volume.push(await e(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1')).master))
    // Esc takes what was opened last: a number half typed, the layer, then the fight. The bar's button leaves with it open.
    const esc = async () => { await p.keyboard.press('Escape'); await w(300); return [await level.inputValue(), (await layer())[0], await e(() => window.__studio.practice.captured)] }
    await level.fill('7')
    r.volumeEsc = [await esc(), await esc(), await esc()]
    assert.deepEqual(r.volumeEsc, [['61', true, true], ['61', false, true], ['61', false, false]], 'Esc with Bảng âm lượng open in the fight: ' + JSON.stringify(r.volumeEsc))
    await fight(true)
    await p.click('#studio [data-ui="top"] [aria-controls="st-pop-audio"]')
    await p.click('#studio [data-act="leave"]')
    await p.waitForFunction(() => !window.__studio.practice.captured); await w(300)
    r.volume.push(await layer())
    await p.click('#studio [data-ui="top"] [aria-controls="st-pop-audio"]')
    await fight(true); await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured); await w(300)
    r.volume.push(await layer())
    await p.click('#studio [data-ui="top"] [aria-controls="st-pop-audio"]')
    assert.deepEqual(r.volume, [[true, 'true'], 0.61, [false, 'false'], [true, 'true']], 'Bảng âm lượng in the fight')
    // The rail in the fight: the workspace picked opens (choosing the item again on the way out leaves Xưởng nhân vật).
    r.rail = []
    for (const to of ['animation', 'charakuru', 'library']) {
      await e(() => window.__studio.ui.show('ws:arena'))
      await e(() => window.__studio.practice.enter())
      await p.waitForFunction(() => window.__studio.practice.captured)
      await p.click(`#studio [data-ui="ws:${to}"]`)
      await p.waitForFunction(() => !window.__studio.practice.captured)
      await w(1200)
      r.rail.push(await e(() => { const s = window.__studio.snapshot(); return [s.ws, s.item, s.arena, document.querySelectorAll('[data-hook="toast"]').length] }))
    }
    assert.deepEqual(r.rail, [['animation', 'hiyuki', 'studio', 0], ['charakuru', 'hiyuki', 'studio', 0], ['library', 'hiyuki', 'neutral-grid:dark', 0]], 'a workspace picked in the fight')
    await p.close()
  }

  // ---- ?practice ----
  {
    const p = await open('studio?practice&item=hiyuki')
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    report.query = { captured: true }
    // Studio v3 W7: back in the Studio, the browser's controls drive the next entry.
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await p.evaluate(() => window.__studio.ui.show('panel:browser'))
    await p.waitForTimeout(300)
    const panel = '#studio [data-part="practice"]'
    await p.click(`${panel} [data-opponent="tacet"]`)
    await p.click(`${panel} [data-act="practice"]`)
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    await p.waitForTimeout(300)
    report.query.again = { ws: await p.evaluate(() => window.__studio.ui.workspace().id), test: await p.evaluate(() => document.getElementById('hud')?.dataset.boss === 'fights') }
    assert.deepEqual(report.query.again, { ws: 'arena', test: true }, '?practice: the browser does not drive the next entry: ' + JSON.stringify(report.query.again))
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await p.close()
  }

  if (vrm) {
    // Tạ Hồi Yến fights as herself (?teamQA writes her fight to canvas.dataset.team); the stand-in steps out of sight.
    const p = await open('studio?teamQA&ws=arena&item=hiyuki')
    await p.evaluate(() => window.__studio.ready)
    await p.click('[data-part="practice"] [data-cmd="practice.hoiYen"]')
    await p.waitForFunction(() => window.__studio.tl.list().some(c => c.name === 'combo'))
    // UX13: her card and she on stage; the stand-in's card puts her away and hides the clip bar, her card brings her back.
    const room = () => p.evaluate(() => ({ card: document.querySelector('[data-part="practice"] [data-fighter][aria-pressed="true"]')?.dataset.fighter, high: Math.round(window.__studio.view().at[1]), bar: document.querySelector('#st-transport').checkVisibility() }))
    await p.waitForTimeout(700)
    const seenRoom = [await room()]
    await p.screenshot({ path: path.join(outDir, 'practice-own.png') })
    await p.click('[data-part="practice"] [data-cmd="practice.standIn"]'); await p.waitForTimeout(700)
    seenRoom.push(await room())
    await p.click('[data-part="practice"] [data-cmd="practice.hoiYen"]'); await p.waitForTimeout(700)
    seenRoom.push(await room())
    assert.deepEqual(seenRoom.map((r) => [r.card, r.high > 200, r.bar]), [['ta-hoi-yen', true, true], ['', false, false], ['ta-hoi-yen', true, true]], 'the card and the stage disagree: ' + JSON.stringify(seenRoom))
    await p.evaluate(() => {
      const st = window.__studio
      st.tl.pick('combo')
      st.tl.seek(.75)
    })
    // The fighter has animation clips but no slow-motion VFX choices.
    await p.evaluate(() => window.__studio.commands.run('fx.slow'))
    assert.equal(await p.evaluate(() => window.__studio.now().t), .75)
    await p.click('[data-part="practice"] [data-act="practice"]')
    await p.waitForFunction(() => window.__studio.practice.captured && document.querySelector('#fighter')?.textContent === 'Tạ Hồi Yến')
    assert(await p.isVisible('#player'))
    await p.screenshot({ path: path.join(outDir, 'practice-own-fight.png') })
    const clip = name => p.waitForFunction(n => window.__studio.now().name === n, name, { timeout: 6000 })
    const stats = () => p.evaluate(() => JSON.parse(document.querySelector('canvas').dataset.team))
    const pos = () => p.evaluate(() => window.__studio.state().pos)
    await p.mouse.move(810, 420)
    await p.evaluate(() => {
      window.hits = []
      let life = 100000
      function sample() {
        const t = JSON.parse(document.querySelector('canvas').dataset.team)
        if (life !== t.life) window.hits.push([t.clip, Math.round(t.time * 60), life - t.life, t.total])
        life = t.life
        if (window.__studio.practice.captured && window.hits.length < 3) requestAnimationFrame(sample)
      }
      sample()
    })
    await p.mouse.down()
    await clip('atk1')
    await clip('atk3')
    await p.mouse.up()
    await clip('idle')
    report.hoiYen = await p.evaluate(() => window.hits)
    assert.deepEqual(report.hoiYen, [['atk1',17,900,900], ['atk2',13,1100,2000], ['atk3',24,1800,3800]])
    assert.equal((await stats()).life, 96200)
    await p.keyboard.press('x')
    await p.keyboard.down('s')
    await clip('run')
    await p.waitForFunction(() => window.__studio.now().t > .22)
    await p.keyboard.press('Shift')
    await clip('dash')
    await p.keyboard.up('s')
    const from = await pos()
    await p.mouse.click(810, 420)
    await clip('atk1')
    const to = await pos()
    assert(Math.abs(Math.hypot(to[0] - from[0], to[1] - from[1]) - 2.35) < .04)
    await clip('idle')
    assert.equal((await stats()).life, 100000, 'out of reach')
    await p.keyboard.press('x')
    await p.mouse.click(810, 420)
    await clip('atk1')
    await p.keyboard.press('x')
    await clip('idle')
    await p.waitForTimeout(550)
    assert.equal((await stats()).life, 100000, 'no pending hit after reset')
    await p.keyboard.down('w')
    await clip('run')
    await p.mouse.click(810, 420)
    await clip('atk1')
    await clip('run')
    await p.keyboard.up('w')
    await clip('idle')
    assert.equal((await stats()).life, 99100, 'a tap while running plays one cut')
    await p.evaluate(() => window.__studio.commands.run('practice.opponent', 'tacet'))
    await p.keyboard.press('x')
    await p.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).hp < 12000)
    assert.equal((await stats()).hp, 10680)
    await p.keyboard.press('x')
    await p.evaluate(() => window.__studio.commands.run('practice.opponent', 'dummy'))
    await p.mouse.click(810, 420)
    await clip('atk1')
    await p.waitForFunction(() => window.__studio.now().t > .34)
    await p.keyboard.press('Shift')
    await clip('dash')
    await clip('idle')
    assert.equal((await stats()).life, 99100, 'dash cancels after the first contact')
    await p.keyboard.press('Escape')
    await clip('combo')
    assert(Math.abs(await p.evaluate(() => window.__studio.now().t) - .75) < 1 / 60)
    // Any other item hands the controls to the stand-in again: its name, no cut line, and a click says it has no moves.
    await p.evaluate(() => window.__studio.choose('hiyuki'))
    await p.waitForFunction(() => window.__studio.state().item === 'hiyuki')
    await p.evaluate(() => window.__studio.practice.enter())
    await p.waitForFunction(() => window.__studio.practice.captured && document.querySelector('#fighter').textContent === 'Đấu thủ tạm')
    assert.equal(await p.textContent('#cut'), '')
    await p.evaluate(() => { document.getElementById('notice').textContent = '' })
    await p.mouse.click(810, 420)
    await p.waitForFunction((text) => document.getElementById('notice').textContent === text, REFUSED)
    await p.keyboard.press('Escape')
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
