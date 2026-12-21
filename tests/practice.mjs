// Studio v2 G5: the Phòng tập (apps/studio/arenas/legacy-game-arena/fight/practice.ts) on /studio, headless and muted.
//   node tests/practice.mjs <buildDir>      (or DIST=<buildDir>)      numbers go to <buildDir>/practice.json
// Checks the plan's "Đạt khi" lines: entering with the timeline at ¼ and a looped VFX row leaves the fighter standing
// still for 3 s and one click attacks; 5 s of fighting with Qingxiao, then Esc, gives back the clip, its time (1 frame)
// and __studio.tip() (0.06 m); outside captured control T X B 4 I V Tab W A S D E Q F Shift (and 3 2 1, which switch the
// arenas of Studio v2 A1 and come back to the first) change neither
// canvas.dataset.team, canvas.dataset.scene, __studio.now().name nor __studio.state() (item, position under 0.001 m),
// R plays the chosen clip or VFX row again (Studio v2 L1) and inside it R is the fighter's ultimate,
// M flips vesper_audio_mix_v1.muted, #mute stays shown and right; C is nobody's key (Studio v3 W7: "Bảng màu" went,
// no #theme, no palette.next) and changes __studio.state() in no way;
// against the Tacet chip Qingxiao dodges the red flash perfectly (Shift, her Sword Dodge), counters (click) and parries
// the gold rings (click), the checks tests/smoke.mjs made on the old game page (Studio v2 G6; Qingxiao's since R0);
// entering loads 0 model bytes and links 0 shader programs; the practice chunk is under 8 KB and not loaded before.
// Studio v3 W7, the Phòng tập's browser (apps/studio/arenas/practice-panel.ts): on /studio?item=qing, whose set has no
// fight (Studio v3 B2), the opponent chosen there as the workspace opens (the fight still loading behind the cover)
// is the one the fight faces on entering (#test on, the bar's chip pressed); "HUD trận đấu" off takes #hud out of the
// page, in and out of captured control, and on puts it back; Đặt lại trận đấu says "Reset"; Cho boss đánh flips;
// the arena row picks the ink-wash stage; "Lên sân" brings Qingxiao back after a boss; the practice chunk is not
// loaded by any of it before the first enter. On ?practice (the fight from start-up), after Esc the browser's
// chips and its "Điều khiển trực tiếp" button do the same.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/practice.mjs <buildDir>      (or DIST=<buildDir>)', true)
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const vrm = process.env.AAA_HOI_YEN_VRM
if (vrm) {
  // demo-url.mjs supplies an isolated project store.
  const { localEditor } = await import('../apps/api/editor.ts')
  const { revision, state } = await localEditor()
  await localEditor({ action: 'save', base: revision, state,
    upload: { label: 'Fighter.vrm', base64: fs.readFileSync(vrm).toString('base64') } })
}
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
  const scene = () => ev(() => document.querySelector('canvas').dataset.scene || '')
  const team0 = await team(), state0 = await state(), scene0 = await scene(), name0 = (await now()).name
  for (const k of ['t', 'x', 'b', '4', 'i', 'v', 'Tab', 'w', 'a', 's', 'd', 'e', 'q', 'f', 'Shift', '3', '2', '1']) { await page.keyboard.press(k); await wait(150) }
  for (const k of ['w', 'a']) { await page.keyboard.down(k); await wait(400); await page.keyboard.up(k) }
  await page.mouse.click(800, 450); await wait(700)
  const team1 = await team(), state1 = await state(), scene1 = await scene(), name1 = (await now()).name
  const changed = Object.keys({ ...team0, ...team1 }).filter((k) => JSON.stringify(team0[k]) !== JSON.stringify(team1[k]))
  const drift0 = Math.hypot(state1.pos[0] - state0.pos[0], state1.pos[1] - state0.pos[1])
  report.outside = { teamChanged: changed, stateSame: JSON.stringify(state0) === JSON.stringify(state1), drift: drift0, scene: [scene0, scene1], clip: [name0, name1] }
  assert.deepEqual(changed, [], 'a fight key changed canvas.dataset.team outside the Phòng tập: ' + changed.join())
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
  // C: "Bảng màu" went (Studio v3 W7; since R0 Qingxiao kept her own palette whatever it picked).
  await choose('qing')
  const palBefore = await state()
  for (let i = 0; i < 3; i++) { await page.keyboard.press('c'); await wait(150) }
  report.palette = { theme: await ev(() => !!document.getElementById('theme')), command: await ev(() => window.__studio.commands.has('palette.next')), same: JSON.stringify(await state()) === JSON.stringify(palBefore) }
  assert.deepEqual(report.palette, { theme: false, command: false, same: true }, 'Bảng màu is still there, or C changes something: ' + JSON.stringify(report.palette))

  // R outside the Phòng tập plays the chosen VFX row again, then the chosen clip (Studio v2 L1).
  const until = async (fn, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(50)) { const v = await fn(); if (v) return v } return null }
  await ev(() => window.__studio.fx('E'))
  await until(async () => (await now()).name === 'Severing_Note_Judgement', 3000)
  const over = await until(async () => (await now()).t === undefined, 8000)
  await page.keyboard.press('r')
  const replayedFx = await until(async () => (await now()).name === 'Severing_Note_Judgement', 2000)
  await ev(() => { window.__studio.tl.pick('Stringblade_3'); window.__studio.tl.seek(0.3) }); await wait(200)
  await page.keyboard.press('r'); await wait(80)
  const clipAgain = { ...(await now()), stopped: await ev(() => window.__studio.tl.stopped) }
  report.replay = { fxOver: !!over, fx: !!replayedFx, clip: clipAgain }
  assert(over && replayedFx, 'R does not play the VFX row again: ' + JSON.stringify(report.replay))
  assert(clipAgain.name === 'Stringblade_3' && clipAgain.t < 0.25 && !clipAgain.stopped, 'R does not play the clip again: ' + JSON.stringify(clipAgain))

  // ---- Enter with the timeline at ¼ and a looped VFX row ----
  await show(page, 'VFX')
  await page.click('#studio [data-loop="E"]')
  await ev(() => window.__studio.tl.setSpeed(0.25))
  await wait(600)
  assert.equal(await ev(() => window.__studio.looped()), 'E', 'no looped row')
  const links0 = await ev(() => window.__links), req0 = page.requests.length
  // Studio v3 W7: the way in is the Phòng tập's browser (no longer the Cảnh layer).
  await show(page, 'ws:arena')
  await show(page, 'panel:browser')
  await page.click('#studio [data-part="practice"] [data-act="practice"]')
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
  await page.click('#studio .st-practice [data-opponent="tacet"]')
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
  // Inside it R is the ultimate (Studio v2 L1). The "Thoát điều khiển" button does what Esc does.
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  await ev(() => window.__qingQA.fill('energy')); await wait(300)
  await page.keyboard.press('r')
  report.ultimate = await until(async () => { const n = (await now()).name; return /Billows_Beneath_Heaven/.test(n) && n }, 3000)
  assert(report.ultimate, 'R in the Phòng tập is not the ultimate: ' + (await now()).name)
  await page.click('#studio [data-act="leave"]')
  await page.waitForFunction(() => !window.__studio.practice.captured)

  // ---- Dodge and parry against the Tacet chip, with Qingxiao (from tests/smoke.mjs, Studio v2 G6) ----
  // The red flash: Shift is a perfect dodge and a click the counter; the gold rings: a click as they align parries.
  await choose('qing')
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured)
  await page.click('#studio .st-practice [data-opponent="tacet"]')
  const waitText = (sel, txt) => page.waitForFunction(([s, t]) => document.querySelector(s).textContent === t, [sel, txt], { timeout: 8500 })
  const fightClick = () => page.mouse.click(800, 450)
  await waitText('#target em', 'DODGE')
  await wait(590)
  await page.keyboard.press('Shift')
  await waitText('#notice', 'Perfect dodge')
  await wait(240)
  await fightClick()
  await waitText('#notice', 'Stringblade · Counter')
  await waitText('#target em', 'PARRY')
  const p0 = Date.now()
  await wait(580)
  await fightClick()
  await waitText('#notice', 'Parry')
  report.dodgeParry = { parryAfterMs: Date.now() - p0 }
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  await page.close()

  // ---- Studio v3 W7: the Phòng tập's browser, the fight loaded on entering the workspace (behind the cover) ----
  {
    const p = await open('studio?item=qing')
    const w = (ms) => p.waitForTimeout(ms)
    const e = (fn, arg) => p.evaluate(fn, arg)
    const onPage = () => e(() => !!document.getElementById('hud'))
    const testOn = () => e(() => document.getElementById('test').classList.contains('on'))
    const r = (report.browser = { set: (await e(() => window.__studio.ready)).set })
    assert.equal(r.set.fight, false, 'studio?item=qing loaded the fight at start-up: ' + JSON.stringify(r.set))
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
        shown: root.checkVisibility(), fighter: root.querySelector('.st-pp-fighter strong')?.textContent,
        opponents: [...root.querySelectorAll('[data-opponent]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.opponent),
        arenas: [...root.querySelectorAll('[data-arena]')].map((b) => b.dataset.arena),
        test: seen('#test'), reset: seen('#reset'), hud: seen('[data-act="hud"]'), enter: seen('[data-act="practice"]'),
        hudOnPage: !!document.getElementById('hud'), practiceChunk: false,
      }
    }, panel)
    r.panel.practiceChunk = p.requests.some(practiceJs)
    assert(r.panel.shown && r.panel.fighter === 'Qingxiao' && r.panel.test && r.panel.reset && r.panel.hud && r.panel.enter, 'the Phòng tập browser: ' + JSON.stringify(r.panel))
    assert.deepEqual(r.panel.opponents, ['dummy', 'tacet'], 'opponents on a page without Suhsin')
    assert.deepEqual(r.panel.arenas, ['neutral-grid', 'ink-wash-stage', 'legacy-game-arena'], 'the arena row')
    assert(r.panel.hudOnPage && !r.panel.practiceChunk, 'the HUD is not in the Phòng tập, or the panel loaded the practice chunk: ' + JSON.stringify(r.panel))
    assert.deepEqual(r.pickedEarly, { fightIn: false, pressed: 'true' }, 'the opponent chosen as the workspace opens: ' + JSON.stringify(r.pickedEarly))
    // Enter: the fight faces the opponent kept.
    await p.click(`${panel} [data-act="practice"]`)
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 30000 })
    await w(300)
    r.entered = { test: await testOn(), bar: await e(() => document.querySelector('#studio .st-practice [data-opponent="tacet"]')?.getAttribute('aria-pressed')), hud: await onPage() }
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await w(400)
    assert.deepEqual(r.entered, { test: true, bar: 'true', hud: true }, 'entering did not face the opponent kept: ' + JSON.stringify(r.entered))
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
    const t0 = await testOn()
    await p.click(`${panel} #test`); await w(200)
    const t1 = await testOn()
    await p.click(`${panel} #test`); await w(200)
    r.fight = { notice, test: [t0, t1, await testOn()] }
    assert(notice === 'Reset' && t1 === !t0 && r.fight.test[2] === t0, 'Đặt lại trận đấu or Cho boss đánh: ' + JSON.stringify(r.fight))
    // The arena row, and Qingxiao back on stage.
    await p.click(`${panel} [data-arena="ink-wash-stage"]`); await w(500)
    const ink = await e(() => window.__studio.arena().id)
    await p.click(`${panel} [data-arena="neutral-grid"]`); await w(300)
    await e(() => window.__studio.choose('tacet')); await w(800)
    const shown = await e((s) => document.querySelector(s + ' [data-cmd="practice.fighter"]').checkVisibility(), panel)
    await p.click(`${panel} [data-cmd="practice.fighter"]`); await w(800)
    r.stage = { ink, back: await e(() => window.__studio.arena().id), toStage: shown, item: await e(() => window.__studio.state().item), hidden: !(await e((s) => document.querySelector(s + ' [data-cmd="practice.fighter"]').checkVisibility(), panel)) }
    assert.deepEqual(r.stage, { ink: 'ink-wash-stage', back: 'neutral-grid', toStage: true, item: 'qing', hidden: true }, 'the arena row or "Lên sân": ' + JSON.stringify(r.stage))
    await p.close()
  }

  // ---- ?practice ----
  {
    const p = await open('studio?practice&item=qing')
    await p.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    report.query = { captured: true, suhsinChip: await p.$('#studio .st-practice [data-opponent="fox"]').then((n) => !!n) }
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
    report.query.again = { ws: await p.evaluate(() => window.__studio.ui.workspace().id), test: await p.evaluate(() => document.getElementById('test').classList.contains('on')) }
    assert.deepEqual(report.query.again, { ws: 'arena', test: true }, '?practice: the browser does not drive the next entry: ' + JSON.stringify(report.query.again))
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !window.__studio.practice.captured)
    await p.close()
  }

  if (vrm) {
    const p = await open('studio?teamQA&ws=arena&item=qing')
    await p.evaluate(() => window.__studio.ready)
    await p.click('[data-part="practice"] [data-cmd="practice.hoiYen"]')
    await p.waitForFunction(() => window.__studio.tl.list().some(c => c.name === 'combo'))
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
    assert(!await p.isVisible('#abilities'))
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
    await p.evaluate(() => window.__studio.commands.run('practice.fighter'))
    await p.evaluate(() => window.__studio.practice.enter())
    await p.waitForFunction(() => document.querySelector('#fighter').textContent === 'Qingxiao')
    await p.mouse.click(810, 420)
    await p.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).life < 100000)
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
