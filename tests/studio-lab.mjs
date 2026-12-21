// The studio's measuring tools (docs/roadmap.md): cost per move, rig inspector, motion lab, gameplay ticks,
// shader lab and replay. Headless and muted; numbers go to <outDir>/studio-lab.json.
//   node tests/studio-lab.mjs [outDir] [part...]      (default dist; parts: perf rig motion ticks shader replay battle reset compare ref measure load dispose)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { show, toggle, section, has, drawers } from './lib/studio-page.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const only = process.argv.slice(3)
const want = (part) => !only.length || only.includes(part)
const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14207 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}
const t0 = Date.now()
const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a)

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  // Studio v2 G9b: on Qingxiao, with Suhsin brought in by ?boss=fox (the parts choose qing and suhsin); __studio.ready
  // settles once the first item is on stage.
  await page.goto(demoURL(base + 'studio?item=qing&boss=fox'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
  assert.deepEqual(await page.evaluate(() => window.__studio.ready), { item: 'qing', set: { fox: true, fight: true } }, '__studio.ready')
  await page.waitForTimeout(1500)
  const wait = (ms) => page.waitForTimeout(ms)
  const choose = async (id) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(900) }
  const tabs = await drawers(page)

  // ---- Loop 2: cost per move ----
  if (want('perf')) {
    assert(await page.evaluate(() => window.__studio.ui.has('panel:dock')), 'no dock: ' + tabs)
    report.perf = {}
    for (const id of ['qing']) {
      await choose(id)
      // Nothing compiles mid-fight (docs/architecture/overview.md): no move links a program, the first time or the second.
      const first = await page.evaluate(() => window.__studio.perf.all())
      const second = await page.evaluate(() => window.__studio.perf.all())
      say(id, first.length, 'moves measured twice')
      assert(first.length >= 5 && second.length === first.length, `${id}: ${first.length} / ${second.length} records`)
      for (const c of [...first, ...second]) {
        assert(c.frames >= 10, `${c.label}: only ${c.frames} frames`)
        assert(c.calls.max > 0 && c.triangles.max > 0, `${c.label}: nothing drawn`)
      }
      for (const [pass, list] of [['first', first], ['second', second]]) {
        const compiled = list.filter((c) => c.programs > 0).map((c) => `${c.label} +${c.programs}`)
        assert.deepEqual(compiled, [], `${id}: shader programs linked during a move on the ${pass} pass`)
      }
      report.perf[id] = second.map((c) => ({ label: c.label, s: c.seconds, p95: c.ms.p95, max: c.ms.max, slow: c.slow, calls: c.calls.max, tris: c.triangles.max, firstPassPrograms: first.find((f) => f.label === c.label)?.programs ?? null }))
    }
    // The drawer shows the live numbers and one row per record.
    await section(page, 'Hiệu năng')
    await wait(600)
    const drawer = await page.evaluate(() => ({ live: document.querySelectorAll('#studio .lab-now dd').length, rows: document.querySelectorAll('#studio .lab-table tr').length }))
    assert(drawer.live === 7 && drawer.rows > 10, 'cost drawer ' + JSON.stringify(drawer))
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'lab-perf.jpg'), type: 'jpeg', quality: 80 })
    await toggle(page, 'panel:dock')
  }

  // ---- Loop 3: rig inspector ----
  if (want('rig')) {
    assert(await has(page, 'Rig'), 'no rig section')
    const manifestPath = 'work/studio/asset-manifest.json'
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null
    const joints = (p) => manifest?.assets.find((a) => a.path === p)?.skins.map((s) => s.joints) ?? null
    report.rig = {}
    for (const [id, asset] of [['qing', 'public/assets/qingxiao-frostblade/qingxiao-frostblade.glb']]) {
      await choose(id)
      const info = await page.evaluate(() => window.__studio.rig.info())
      const seen = info.skeletons.map((s) => s.joints)
      say(id, JSON.stringify(info.skeletons), info.meshes.length, 'skins')
      assert(seen.length > 0, id + ': no skin found')
      // Every skeleton drawn comes from the model's own skins, with the same joint count.
      const want = joints(asset)
      if (want) for (const n of seen) assert(want.includes(n), `${id}: ${n} joints, the model has ${want}`)
      const morphed = info.meshes.find((m) => m.morphs.length)
      // On, all three; off, nothing of the inspector is left in the scene.
      const sockets = await page.evaluate(() => window.__studio.rig.sockets(true))
      await page.evaluate(() => { window.__studio.rig.skeleton(true); window.__studio.rig.weight(true) })
      await wait(400)
      const added = await page.evaluate(() => window.__studio.rig.added())
      assert(added >= info.skeletons.length + info.meshes.length, `${id}: only ${added} inspector objects`)
      if (process.env.SHOTS) {
        fs.mkdirSync(process.env.SHOTS, { recursive: true })
        await page.screenshot({ path: path.join(process.env.SHOTS, `rig-${id}.jpg`), type: 'jpeg', quality: 80 })
        await page.evaluate(() => window.__studio.rig.weight(true, undefined, 1))
        await wait(300)
        await page.screenshot({ path: path.join(process.env.SHOTS, `rig-${id}-segments.jpg`), type: 'jpeg', quality: 80 })
      }
      await page.evaluate(() => { window.__studio.rig.skeleton(false); window.__studio.rig.sockets(false); window.__studio.rig.weight(false) })
      assert.equal(await page.evaluate(() => window.__studio.rig.added()), 0, id + ': inspector objects left behind')
      // A held blendshape wins over the game's own value, and goes back to the game when let go.
      let held = null
      if (morphed) {
        const shape = morphed.morphs[0]
        held = await page.evaluate(async ([m, s]) => {
          window.__studio.rig.hold(m, s, 0.77)
          await new Promise((r) => setTimeout(r, 400))
          const v = window.__studio.rig.value(m, s)
          window.__studio.rig.hold(m, s, null)
          return v
        }, [morphed.name, shape])
        assert(Math.abs(held - 0.77) < 1e-6, `${id}: blendshape ${shape} reads ${held}`)
      }
      report.rig[id] = { skeletons: info.skeletons, meshes: info.meshes.map((m) => ({ name: m.name, vertices: m.vertices, morphs: m.morphs.length })), sockets, added, held }
    }
    // A new item lets every override go.
    await choose('suhsin')
    const boss = await page.evaluate(() => window.__studio.rig.info())
    report.rig.suhsin = boss.skeletons
    say('suhsin', JSON.stringify(boss.skeletons))
  }

  // ---- Loop 4: motion lab ----
  if (want('motion')) {
    assert(await has(page, 'Chuyển động'), 'no motion section')
    report.motion = {}
    for (const [id, idle] of [['qing', 'Idle_Graceful']]) {
      await choose(id)
      const feet = await page.evaluate(() => window.__studio.motion.feet())
      assert(feet, id + ': feet not found')
      const clips = await page.evaluate(() => window.__studio.tl && document.querySelectorAll('#studio .st-clip').length)
      const all = await page.evaluate(() => window.__studio.motion.scan())
      say(id, all.length, 'clips scanned; feet', JSON.stringify(feet))
      assert(all.length >= Math.min(clips, 40) - 2, `${id}: ${all.length} of ${clips} clips measured`)
      for (const m of all) assert(m.frames >= 3 && m.feet.length === 2, `${id} ${m.clip}: ${m.frames} frames`)
      const rest = all.find((m) => m.clip === idle)
      assert(rest, `${id}: ${idle} not measured`)
      assert(Math.max(rest.feet[0].slide, rest.feet[1].slide, rest.feet[0].skate, rest.feet[1].skate) < 2, `${id}: ${idle} slides ${JSON.stringify(rest.feet)}`)
      // Clips from the list are drawn without the game's travel (docs/operations/verification.md, loop 4): recorded, not required.
      const moved = all.filter((m) => m.travel > 0.5).length
      // A run either moves the root (travel) or, drawn in place, carries its planted feet (carry): the lab sees one.
      const run = all.find((m) => /^(Run|Run_Loop)$/.test(m.clip))
      assert(run && run.carry + run.travel / Math.max(run.seconds, 1e-3) > 1, id + ': run speed ' + JSON.stringify(run))
      assert(await page.evaluate(() => window.__studio.motion.trail(true)), id + ': no trail')
      if (process.env.SHOTS) {
        await section(page, 'Chuyển động')
        await wait(400)
        await page.screenshot({ path: path.join(process.env.SHOTS, `motion-${id}.jpg`), type: 'jpeg', quality: 80 })
        await toggle(page, 'panel:dock')
      }
      await page.evaluate(() => window.__studio.motion.trail(false))
      const worst = [...all].sort((a, b) => Math.max(...b.feet.map((f) => f.skate)) - Math.max(...a.feet.map((f) => f.skate)))
      report.motion[id] = { clips: all.length, idle: rest.feet, moved, run: { carry: run.carry, travel: run.travel, seconds: run.seconds }, worst: worst.slice(0, 8).map((m) => ({ clip: m.clip, skate: m.feet.map((f) => f.skate), slide: m.feet.map((f) => f.slide), carry: m.carry, planted: m.feet.map((f) => f.planted) })), all }
    }
  }

  // ---- Loop 5: gameplay ticks ----
  if (want('ticks')) {
    report.ticks = {}
    for (const id of ['qing']) {
      await choose(id)
      const rows = await page.evaluate(async () => {
        const s = window.__studio, out = []
        for (const b of document.querySelectorAll('#studio .st-clip')) {
          const name = b.dataset.clip
          if (!name || !s.tl.pick(name)) continue
          await new Promise((r) => setTimeout(r, 60))
          const n = (c) => document.querySelectorAll('#studio .st-timeline .' + c).length
          out.push({ name, hits: n('st-tl-hit'), stops: n('st-tl-stop'), cancel: n('st-tl-cancel') })
        }
        return out
      })
      assert(rows.length > 30, `${id}: ${rows.length} clips`)
      // Every hit has its stop; at least ten of her moves have a cancel post.
      for (const r of rows) assert(r.stops === r.hits || r.stops === 0 && r.hits === 0, `${id} ${r.name}: ${r.hits} hits, ${r.stops} stops`)
      const withCancel = rows.filter((r) => r.cancel).map((r) => r.name)
      assert(withCancel.length >= 10, `${id}: cancel posts on ${withCancel}`)
      report.ticks[id] = { clips: rows.length, cancel: withCancel, stops: rows.reduce((n, r) => n + r.stops, 0) }
      say(id, rows.length, 'clips;', withCancel.length, 'with a cancel post;', report.ticks[id].stops, 'stops')
      if (process.env.SHOTS) {
        await page.evaluate((c) => window.__studio.tl.pick(c), 'Stringblade_2')
        await wait(300)
        await page.screenshot({ path: path.join(process.env.SHOTS, `ticks-${id}.jpg`), type: 'jpeg', quality: 80, clip: { x: 260, y: 690, width: 1060, height: 70 } })
      }
    }
  }

  // ---- Loop 6: shader lab ----
  if (want('shader')) {
    assert(await has(page, 'Shader'), 'no shader section')
    await choose('qing')
    // Mid-way through the R: its effects are on stage.
    await page.evaluate(() => window.__studio.fx('R'))
    await wait(2600)
    const list = await page.evaluate(() => window.__studio.shader.scan())
    const shown = list.filter((m) => m.visible)
    const progress = list.filter((m) => m.uniforms.some((u) => u.name === 'uProgress'))
    say('shader:', list.length, 'materials,', shown.length, 'visible,', progress.length, 'with uProgress')
    assert(list.length >= 10 && shown.length >= 1, `shader: ${list.length} / ${shown.length}`)
    // A held number wins over the game's per-frame write, and a preset brings it back.
    const target = progress[0] ?? list.find((m) => m.uniforms.some((u) => u.kind === 'number'))
    const uniform = target.uniforms.find((u) => u.name === 'uProgress') ?? target.uniforms.find((u) => u.kind === 'number')
    const r = await page.evaluate(async ([key, name]) => {
      const s = window.__studio.shader, tick = () => new Promise((r) => setTimeout(r, 400))
      s.hold(key, name, 0.4321)
      await tick()
      const heldValue = s.value(key, name)
      s.save('lab-test')
      s.release()
      s.hold(key, name, 0.1)
      s.release()
      await tick()
      const loaded = s.load('lab-test')
      await tick()
      const back = s.value(key, name)
      s.remove('lab-test')
      s.release()
      return { heldValue, loaded, back, presets: s.presets(), held: s.held() }
    }, [target.key, uniform.name])
    assert(Math.abs(r.heldValue - 0.4321) < 1e-6, 'held ' + JSON.stringify(r))
    assert(r.loaded >= 1 && Math.abs(r.back - 0.4321) < 1e-6, 'preset ' + JSON.stringify(r))
    assert(!r.presets.includes('lab-test') && r.held === 0, 'cleanup ' + JSON.stringify(r))
    report.shader = { materials: list.length, visible: shown.length, uProgress: progress.map((m) => m.key), tried: `${target.key}.${uniform.name}`, ...r }
    if (process.env.SHOTS) {
      await section(page, 'Shader')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'shader.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
  }

  // ---- Loop 7: replay check ----
  if (want('replay')) {
    report.replay = []
    for (const [id, fx] of [['qing', 'E'], ['qing', 'heavy'], ['qing', 'R'], ['qing', 'Q'], ['qing', 'trans']]) {
      await choose(id)
      const r = await page.evaluate(([fx]) => window.__studio.replay.check(fx, 45), [fx])
      assert(r, `${id} ${fx}: no such entry`)
      say(id, fx, JSON.stringify(r))
      // The control: a held frame nearly matches itself, so the capture and the hold work. What still moves in a
      // held frame runs on real time (a shader clock): that is the noise floor the two runs are judged against.
      for (const s of r.still) assert(s.changed < 0.02, `${id} ${fx}: the held frame changes by itself ${JSON.stringify(s)}`)
      assert(!(await page.evaluate(() => window.__studio.replay.fixed())), 'fixed steps left on')
      const floor = Math.max(...r.still.map((s) => s.changed))
      const same = r.runs.changed <= 2 * floor + 0.002
      report.replay.push({ item: id, ...r, floor, same })
    }
    // All replay the same since post-plan loops 5 and 6 (docs/operations/verification.md), each entry starting from the same state.
    for (const r of report.replay) assert(r.same, `${r.item} ${r.id} is not the same twice: ${JSON.stringify(r.runs)}`)
  }

  // ---- Loop 8, Studio v2 G5: the fight from the studio is the Phòng tập on this page (tests/practice.mjs tests it in full) ----
  if (want('battle')) {
    // Studio v3 W7: the way in is the Phòng tập's browser; the workspace before comes back after.
    const wsBefore = await page.evaluate(() => window.__studio.ui.workspace().id)
    await show(page, 'ws:arena')
    await show(page, 'panel:browser')
    await page.click('#studio [data-act="practice"]')
    await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    const bar = await page.isVisible('#studio .st-practice')
    await page.click('#studio [data-act="leave"]')
    await page.waitForFunction(() => !window.__studio.practice.captured)
    const back = await page.isVisible('#studio [data-act="practice"]')
    await show(page, 'ws:' + wsBefore)
    assert(bar && back, 'Phòng tập: bar ' + bar + ', back in the browser ' + back)
    report.battle = 'practice'
  }

  // ---- Post-plan 1: every entry starts clean ----
  if (want('reset')) {
    // A move still playing does not stay on stage once another item is chosen: Qingxiao's R ends with the choice.
    await choose('qing')
    await page.evaluate(() => window.__studio.fx('R'))
    await wait(2600)
    await choose('suhsin')
    await choose('qing')
    const after = await page.evaluate(() => window.__studio.now().name)
    say('qing chosen again after leaving her R:', after)
    assert.notEqual(after, 'Billows_Beneath_Heaven', 'her R still plays after another item was chosen')
    await wait(2000)
    // A move with travel leaves her elsewhere; the next entry starts at home again (0, 3.4).
    await page.evaluate(() => window.__studio.fx('dodge'))
    await wait(1200)
    const moved = await page.evaluate(() => window.__studio.state().pos)
    await page.evaluate(() => window.__studio.fx('E'))
    const home = await page.evaluate(() => window.__studio.state().pos)
    say('qing after a dodge', moved, 'next entry from', home)
    assert(Math.hypot(home[0], home[1] - 3.4) < 0.01, 'the next entry does not start at home: ' + home)
    await wait(2500)
    // trans opens her Ephemeral form; the next run of it must not start inside it.
    const r = await page.evaluate(() => window.__studio.replay.check('trans', 45))
    say('qing trans twice after settle', JSON.stringify(r.runs))
    assert(r.runs.changed < 0.15, 'Qingxiao trans still starts from a different state: ' + JSON.stringify(r.runs))
    report.reset = r
  }

  // ---- Post-plan 2: before and after ----
  if (want('compare')) {
    assert(await has(page, 'So sánh'), 'no compare section')
    await choose('qing')
    const saved = await page.evaluate(() => window.__studio.compare.save('E'))
    const same = await page.evaluate(() => window.__studio.compare.against('E'))
    // A real change (the arena behind her) must show; then back.
    await page.evaluate(() => window.__studio.backdrop('arena'))
    await wait(800)
    const changed = await page.evaluate(() => window.__studio.compare.against('E'))
    await page.evaluate(() => window.__studio.backdrop('studio'))
    say('compare', saved, 'frames; same', JSON.stringify(same.map((d) => d.changed)), 'arena', JSON.stringify(changed.map((d) => d.changed)))
    // Studio v2 L7: the steps are the move's own; the baseline says how many it kept.
    const steps = (await page.evaluate(() => window.__studio.compare.info('E'))).steps
    assert(saved === steps.length && saved >= 4 && same.length === saved && changed.length === saved, 'baseline ' + saved + ' of steps ' + steps)
    for (const d of same) assert(d.changed < 0.02, 'the same move against its own baseline: ' + JSON.stringify(same))
    for (const d of changed) assert(d.changed > 0.2, 'a new backdrop does not show: ' + JSON.stringify(changed))
    if (process.env.SHOTS) {
      await section(page, 'So sánh')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'compare.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
    report.compare = { same, changed }
  }

  // ---- Plan C1: the reference video on the clip's frame ----
  // tests/fixtures/studio-ref.webm (30 fps, 4 s) shows its own frame number as eight black or white bars, low bit left.
  if (want('ref')) {
    assert(tabs.includes('Tham khảo'), 'no reference drawer: ' + tabs)
    await choose('qing')
    await toggle(page, 'Tham khảo')
    await page.setInputFiles('#studio [data-act="ref-file"]', 'tests/fixtures/studio-ref.webm')
    await page.waitForFunction(() => window.__studio.ref.state().loaded, null, { timeout: 15000 })
    const code = () => page.evaluate(async () => {
      const r = window.__studio.ref
      // Wait for the seek the last frame asked for to land.
      for (let i = 0; i < 100 && (r.video.seeking || r.video.readyState < 2); i++) await new Promise((ok) => setTimeout(ok, 20))
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 180
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(r.video, 0, 0, 320, 180)
      let n = 0
      for (let k = 0; k < 8; k++) if (g.getImageData(20 + 40 * k, 90, 1, 1).data[0] > 128) n |= 1 << k
      return { shown: n, ...r.state() }
    })
    const at = async (frame) => { await page.evaluate((t) => window.__studio.tl.seek(t), frame / 30); await wait(150); return code() }
    // Her R, over 4 s long: the four frames and the step past the last of them all fall inside it.
    await page.evaluate(() => window.__studio.tl.pick('Billows_Beneath_Heaven'))
    await wait(300)
    const dur = await page.evaluate(() => window.__studio.now().dur)
    const frames = [0, 7, 13, Math.min(29, Math.floor(dur * 30) - 1)]
    const held = []
    for (const f of frames) held.push({ clip: f, ...(await at(f)) })
    say('ref held', JSON.stringify(held.map((h) => [h.clip, h.shown, h.videoFrame])))
    for (const h of held) assert(h.paused && h.shown === h.clip && h.videoFrame === h.clip, 'held frame ' + JSON.stringify(h))
    // Steps on the timeline step the video: one 30 fps video frame is fps/30 steps of the clip (2 on Qingxiao's 60 fps clips).
    await page.evaluate(() => window.__studio.tl.step(Math.round(window.__studio.tl.fps / 30)))
    const stepped = (await wait(150), await code())
    assert(stepped.shown === frames[3] + 1, 'a timeline step: ' + JSON.stringify(stepped))
    // An offset: the video leads by five frames.
    await page.evaluate(() => { for (let i = 0; i < 5; i++) window.__studio.ref.nudge(1) })
    const led = await at(7)
    assert(led.offsetFrames === 5 && led.shown === 12, 'offset +5: ' + JSON.stringify(led))
    // Free: step the video on its own three frames, then match it to the clip's frame.
    await page.evaluate(() => { const r = window.__studio.ref; r.step(1); r.step(1); r.step(1) })
    const free = (await wait(150), await code())
    assert(!free.follow && free.shown === 15, 'free steps: ' + JSON.stringify(free))
    await page.evaluate(() => window.__studio.ref.match())
    const matched = await at(10)
    assert(matched.follow && matched.offsetFrames === 8 && matched.shown === 18, 'match: ' + JSON.stringify(matched))
    // Playing at half speed: the video plays at half speed and stays within two frames of the clip.
    await page.evaluate(() => { const tl = window.__studio.tl; tl.seek(0); tl.setSpeed(0.5); tl.stop(false) })
    await wait(700)
    const playing = await page.evaluate(() => window.__studio.ref.state())
    const drift = Math.abs(playing.videoT - (playing.clipT + playing.offsetFrames / 30)) * 30
    say('ref playing', JSON.stringify({ rate: playing.rate, paused: playing.paused, drift: +drift.toFixed(2) }))
    assert(!playing.paused && playing.rate === 0.5 && drift <= 2, 'playing at ½: ' + JSON.stringify(playing))
    await page.evaluate(() => { const tl = window.__studio.tl; tl.stop(true); tl.setSpeed(1) })
    // Beside the stage inside the free rectangle; over the picture; hidden.
    const box = () => page.evaluate(() => { const v = window.__studio.ref.video, r = v.getBoundingClientRect(); return { hidden: v.hidden, x: r.x, y: r.y, w: r.width, h: r.height, o: +v.style.opacity, safe: (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(window.__studio.ui.viewport()) } })
    const side = await box()
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'ref-side.jpg'), type: 'jpeg', quality: 80 })
    await page.evaluate(() => window.__studio.ref.mode('over'))
    const over = await box()
    await page.evaluate(() => window.__studio.ref.mode('off'))
    const off = await box()
    await page.evaluate(() => window.__studio.ref.mode('side'))
    assert(!side.hidden && side.x >= side.safe.left - 1 && side.x + side.w <= side.safe.right + 1 && side.w > 100, 'side box ' + JSON.stringify(side))
    // Studio v2 L9: over the picture is over the canvas's box (the viewport cell), no longer the whole window.
    const onCanvas = Math.abs(over.x - over.safe.left) <= 1 && Math.abs(over.y - over.safe.top) <= 1 && Math.abs(over.x + over.w - over.safe.right) <= 1 && Math.abs(over.y + over.h - over.safe.bottom) <= 1
    assert(!over.hidden && onCanvas && over.o < 1, 'over box ' + JSON.stringify(over))
    assert(off.hidden, 'hidden ' + JSON.stringify(off))
    await toggle(page, 'Tham khảo')
    report.ref = { held: held.map((h) => [h.clip, h.shown]), led: led.shown, matched: matched.offsetFrames, drift: +drift.toFixed(2) }
  }

  // ---- Plan C2: measurements on the frame ----
  if (want('measure')) {
    assert(await has(page, 'Số đo'), 'no measuring section')
    await choose('qing')
    const m = () => page.evaluate(() => window.__studio.measure.tall())
    await page.evaluate(() => window.__studio.measure.ruler(true))
    await wait(300)
    const tall = await m()
    // The ruler is drawn: some of the overlay is painted.
    const painted = await page.evaluate(() => {
      const c = document.querySelector('#studio canvas.lab-overlay'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 3; i < d.length; i += 16) if (d[i]) n++
      return n
    })
    say('measure tall', JSON.stringify(tall), 'painted', painted)
    assert(tall.m > 1.4 && tall.m < 2.3 && tall.px > 100, 'character height ' + JSON.stringify(tall))
    assert(painted > 50, 'no ruler on the overlay: ' + painted)
    // A line one character height long reads 1 H, and its metres are that height.
    const ln = await page.evaluate((px) => window.__studio.measure.line(true, [300, 600, 300, 600 - px]), tall.px)
    assert(/^1,00 H/.test(ln.text) && ln.text.includes(tall.m.toFixed(2).replace('.', ',')), 'a line of 1 H reads ' + ln.text)
    await page.evaluate(() => { window.__studio.measure.line(false); window.__studio.measure.ruler(false) })
    // Coverage on the dark backdrop: a move reads above its floor and has a lifetime.
    await page.evaluate(() => window.__studio.backdrop('arena'))
    await page.evaluate(() => window.__studio.measure.live(true))
    await wait(500)
    const live = await page.evaluate(() => window.__studio.measure.now())
    assert(live && live.f >= 0 && live.f <= 100, 'no live coverage ' + JSON.stringify(live))
    await page.evaluate(() => window.__studio.measure.live(false))
    // With the reference video following, the same move is read off it too.
    if (!(await page.evaluate(() => window.__studio.ref.state().loaded))) {
      await page.setInputFiles('#studio [data-act="ref-file"]', 'tests/fixtures/studio-ref.webm')
      await page.waitForFunction(() => window.__studio.ref.state().loaded, null, { timeout: 15000 })
    }
    await page.evaluate(() => { window.__studio.ref.follow(true); window.__studio.fx('E') })
    await wait(2500)
    const res = await page.evaluate(() => window.__studio.measure.move())
    say('measure E', JSON.stringify(res?.game), 'video', JSON.stringify(res?.video), JSON.stringify(res?.checks.map((c) => c.key + (c.ok ? ':ok' : ':off'))))
    assert(res && res.game && res.game.samples > 20 && res.game.cover > 0.3 && res.game.life > 0, 'game reading ' + JSON.stringify(res))
    assert(res.game.coverH > 0, 'coverage in H² ' + JSON.stringify(res.game))
    assert(res.video && res.video.samples > 20 && res.video.white > 50 && res.checks.length === 5, 'video reading ' + JSON.stringify(res))
    // A line drawn on the reference video measures its pixels; set as 1 H it reads 1 H.
    const r = await page.evaluate(() => { window.__studio.ref.mode('side'); return window.__studio.ref.info().rect })
    const x = r.left + r.width / 2, y0 = r.top + r.height * 0.1, y1 = r.top + r.height * 0.9
    const onVideo = await page.evaluate(([x, y0, y1]) => window.__studio.measure.line(true, [x, y0, x, y1]), [x, y0, y1])
    assert(onVideo.video > 100, 'a line on the video ' + JSON.stringify(onVideo))
    await page.evaluate(() => window.__studio.measure.setTall())
    const again = await page.evaluate(([x, y0, y1]) => window.__studio.measure.line(true, [x, y0, x, y1]), [x, y0, y1])
    assert(/1,00 H/.test(again.text) && (await page.evaluate(() => window.__studio.ref.info().tall)) === onVideo.video, 'the video H ' + again.text)
    if (process.env.SHOTS) {
      await page.evaluate(() => window.__studio.measure.ruler(true))
      await section(page, 'Số đo')
      await wait(400)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'measure.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
    await page.evaluate(() => { const s = window.__studio; s.measure.line(false); s.measure.ruler(false); s.backdrop('studio'); s.ref.mode('off') })
    report.measure = { tall, game: res.game, video: res.video, checks: res.checks }
  }

  // Parts load and dispose. Shader programs linked and textures allocated while the counter is on (Studio v2 G9c: 0
  // after the warm gate).
  const counter = () => {
    const P = (window.__g9c = { on: false, links: [], alloc: 0 })
    const proto = WebGL2RenderingContext.prototype
    const src = proto.shaderSource
    proto.shaderSource = function (sh, code) { if (P.on && /void main/.test(code)) P.links.push((code.match(/#define SHADER_NAME (.*)/) || [])[1] || '?'); return src.call(this, sh, code) }
    for (const k of ['texImage2D', 'texStorage2D', 'compressedTexImage2D', 'texImage3D', 'texStorage3D']) {
      const f = proto[k]
      proto[k] = function (...a) { if (P.on) P.alloc++; return f.apply(this, a) }
    }
  }
  // Each move of the item on stage, twice, with the counter on: programs per move, draw calls, links, allocations.
  const moves = async (pg) => {
    await pg.evaluate(() => { window.__g9c.links = []; window.__g9c.alloc = 0; window.__g9c.on = true })
    const first = await pg.evaluate(() => window.__studio.perf.all())
    const second = await pg.evaluate(() => window.__studio.perf.all())
    const g = await pg.evaluate(() => { window.__g9c.on = false; return { links: window.__g9c.links, alloc: window.__g9c.alloc } })
    return { programs: [...first, ...second].filter((c) => c.programs > 0).map((c) => `${c.label} +${c.programs}`), calls: Object.fromEntries(second.map((c) => [c.label, c.calls.max])), n: first.length, ...g }
  }
  // ---- Plan D1, Studio v2 G9b and G9c: a page loads only the item set its ?item= needs; the rest loads in the page ----
  if (want('load')) {
    // replay.ts's measure between two pages' pictures of one entry: the share of pixels where a channel differs by more
    // than 8, judged against the held frames' own change, as the replay part judges two runs in one page.
    const pixels = (s) => Buffer.from(s.data, 'base64')
    const differ = (a, b) => {
      const x = pixels(a), y = pixels(b)
      let changed = 0
      for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 8) changed++
      const floor = Math.max(a.still.changed, b.still.changed)
      return { changed: +(changed / (x.length / 4)).toFixed(4), floor, same: changed / (x.length / 4) <= 2 * floor + 0.002 }
    }
    const solo = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    solo.on('pageerror', (e) => errors.push('load: ' + e.message))
    await solo.addInitScript(counter)
    const asked = []
    solo.on('request', (r) => asked.push(r.url()))
    const bytes = { n: 0 }
    solo.on('response', async (r) => { try { bytes.n += Number(r.headers()['content-length'] || 0) } catch {} })
    // A new document (a reload or a navigation) fires `load`; the address following the Studio (history.replaceState,
    // which Playwright also reports as framenavigated) does not.
    const navigated = []
    solo.on('load', () => navigated.push(solo.url()))
    await solo.goto(demoURL(base + 'studio?item=qing'))
    await solo.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await solo.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    const ready = await solo.evaluate(() => window.__studio.ready)
    await solo.waitForTimeout(1500)
    const foxFiles = asked.filter((u) => /boss_fox/.test(u))
    const first = await solo.evaluate(() => window.__studio.state())
    // Her moves play.
    await solo.evaluate(() => window.__studio.fx('E'))
    await solo.waitForTimeout(400)
    const move = await solo.evaluate(() => window.__studio.now().name)
    const qingMB = +(bytes.n / 1e6).toFixed(1)
    say('load qing', JSON.stringify({ ready, item: first.item, foxFiles: foxFiles.length, mb: qingMB, move }))
    assert.deepEqual(ready, { item: 'qing', set: { fox: false, fight: false } }, '__studio.ready on ?item=qing')
    assert(first.item === 'qing', 'opened on Qingxiao ' + JSON.stringify(first))
    assert.deepEqual(foxFiles, [], 'Suhsin downloaded on a Qingxiao page')
    assert(/Severing_Note/.test(move), 'her E: ' + move)
    const loaded = await solo.evaluate(() => ['qing', 'w:jian', 'tacet', 'hiyuki', 'suhsin', 'colossus'].map((id) => [id, window.__studio.loaded(id)]))
    assert.deepEqual(Object.fromEntries(loaded), { qing: true, 'w:jian': true, tacet: true, hiyuki: true, suhsin: false, colossus: false }, 'loaded()')
    // Studio v2 G9c: choosing Suhsin there loads her in the page, behind the cover, with the rows locked; the page is not
    // reloaded (the same document: no load event, the marker stays), and choose() resolves once she is on stage.
    const before = navigated.length
    await solo.evaluate(() => { window.__sameDocument = true })
    const seen = new Set(), locked = new Set()
    const watch = setInterval(() => {
      solo.evaluate(() => {
        const c = document.querySelector('.st-loadcover')
        return c?.checkVisibility() ? { text: c.textContent, inert: !!document.querySelector('.st-tree')?.inert } : null
      }).then((c) => { if (c) { seen.add(c.text); locked.add(c.inert) } }, () => {})
    }, 60)
    const t0 = Date.now()
    const foxIn = await solo.evaluate(() => window.__studio.choose('suhsin').then(() => 'resolved', (e) => String(e?.message ?? e)))
    const foxMs = Date.now() - t0
    clearInterval(watch)
    await solo.waitForTimeout(900)
    const inPage = await solo.evaluate(() => ({ item: window.__studio.state().item, loaded: window.__studio.loaded('suhsin'), colossus: window.__studio.loaded('colossus'), cover: !!document.querySelector('.st-loadcover')?.checkVisibility(), inert: !!document.querySelector('.st-tree')?.inert }))
    const foxGot = [...new Set(asked.filter((u) => /boss_fox/.test(u)).map((u) => new URL(u).pathname))].sort()
    const foxMoves = await moves(solo)
    const foxShotIn = await solo.evaluate(() => window.__studio.replay.shot('claw', 45))
    await solo.evaluate(() => window.__studio.choose('colossus'))
    await solo.waitForTimeout(900)
    const giantIn = await solo.evaluate(() => window.__fox.colossal.visible)
    say('load choose(suhsin) in the page', JSON.stringify({ foxIn, ms: foxMs, cover: [...seen], locked: [...locked], navigated: navigated.slice(before), inPage, foxGot, moves: foxMoves, giantIn }))
    assert.equal(foxIn, 'resolved', 'choose(suhsin) on ?item=qing')
    assert.deepEqual(navigated.slice(before), [], 'choose(suhsin) loaded a new document')
    assert(await solo.evaluate(() => window.__sameDocument === true), 'choose(suhsin) reloaded the page')
    assert.deepEqual(inPage, { item: 'suhsin', loaded: true, colossus: true, cover: false, inert: false }, 'Suhsin on stage after the in-page load')
    assert([...seen].some((t) => /^Đang nạp Suhsin… \d+%$/.test(t)), 'no cover while she loaded: ' + [...seen])
    assert(!locked.has(false), 'the item rows were not locked while she loaded')
    assert.deepEqual(foxGot, ['/assets/boss_fox/boss_fox.glb', '/assets/boss_fox/boss_fox_colossal.glb'], 'Suhsin files loaded in the page')
    assert(foxMoves.n >= 4, 'Suhsin moves measured: ' + foxMoves.n)
    assert.deepEqual(foxMoves.programs, [], 'shader programs linked during a Suhsin move after the in-page load')
    assert.deepEqual(foxMoves.links, [], 'shaders compiled during Suhsin moves after the in-page load')
    assert.equal(foxMoves.alloc, 0, 'textures allocated during Suhsin moves after the in-page load')
    assert(giantIn, 'the colossal form after the in-page load')
    // Back to Qingxiao and her E: she still plays.
    await solo.evaluate(() => window.__studio.choose('qing'))
    await solo.evaluate(() => window.__studio.fx('E'))
    await solo.waitForTimeout(400)
    assert(/Severing_Note/.test(await solo.evaluate(() => window.__studio.now().name)), 'her E after Suhsin loaded in the page')
    await solo.close()
    // Suhsin's page: her two GLBs at start-up; she and her colossal form can be chosen.
    // Her moves there are the yardstick for her in-page load: as many draw calls at most, the same picture.
    const fox = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    fox.on('pageerror', (e) => errors.push('load suhsin: ' + e.message))
    await fox.addInitScript(counter)
    const foxAsked = []
    fox.on('request', (r) => foxAsked.push(r.url()))
    await fox.goto(demoURL(base + 'studio?item=suhsin'))
    await fox.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await fox.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    const foxReady = await fox.evaluate(() => window.__studio.ready)
    await fox.waitForTimeout(800)
    const foxMovesStart = await moves(fox)
    const foxShotStart = await fox.evaluate(() => window.__studio.replay.shot('claw', 45))
    // The control: her entry is the same twice in one page (Studio v2 G9c: she starts each entry from one state).
    const foxTwice = await fox.evaluate(() => window.__studio.replay.check('claw', 45))
    const foxFloor = Math.max(...foxTwice.still.map((x) => x.changed))
    const giant = await fox.evaluate(async () => {
      await window.__studio.choose('colossus')
      await new Promise((r) => setTimeout(r, 900))
      const s = { item: window.__studio.state().item, giant: window.__fox.colossal.visible }
      await window.__studio.choose('suhsin')
      return s
    })
    const foxFilesThere = [...new Set(foxAsked.filter((u) => /boss_fox/.test(u)).map((u) => new URL(u).pathname))].sort()
    const sameFox = differ(foxShotStart, foxShotIn)
    const moreCalls = Object.entries(foxMoves.calls).filter(([k, v]) => v > (foxMovesStart.calls[k] ?? Infinity)).map(([k, v]) => `${k} ${v} > ${foxMovesStart.calls[k]}`)
    say('load suhsin', JSON.stringify({ ready: foxReady, giant, foxFiles: foxFilesThere, calls: foxMovesStart.calls, twice: foxTwice.runs, sameFox }))
    assert.deepEqual(foxReady, { item: 'suhsin', set: { fox: true, fight: true } }, '__studio.ready on ?item=suhsin')
    assert.deepEqual(foxFilesThere, ['/assets/boss_fox/boss_fox.glb', '/assets/boss_fox/boss_fox_colossal.glb'], 'Suhsin files')
    assert.deepEqual(giant, { item: 'colossus', giant: true }, 'the colossal form on ?item=suhsin')
    assert.deepEqual(foxMovesStart.programs, [], 'shader programs linked during a Suhsin move on ?item=suhsin')
    assert.deepEqual(moreCalls, [], 'Suhsin loaded in the page draws more than at start-up')
    assert(foxTwice.runs.changed <= 2 * foxFloor + 0.002, 'Suhsin Claw Arc is not the same twice in one page: ' + JSON.stringify(foxTwice))
    assert(sameFox.same, 'Suhsin loaded in the page replays another picture than at start-up: ' + JSON.stringify(sameFox))
    await fox.close()
    report.load = {
      qingMB, foxFilesOnQing: foxFiles.length, suhsin: foxReady.set,
      foxInPage: { ms: foxMs, calls: foxMoves.calls, callsAtStart: foxMovesStart.calls, picture: sameFox },
    }
  }

  // ---- Studio v2 G9d: leaving an item loaded in the page gives it back; the renderer's counts come back to the mark ----
  // Five rounds on a Qingxiao page: qing, suhsin, qing, colossus, qing (Rin's round went with her, R0; Suhsin's colossal
  // form loads into the same slot through the same gate). The mark is the renderer's geometries, textures and programs
  // before the first round, after Qingxiao's moves played once (what a first move makes lazily is in it); each return to
  // qing must give it back exactly, and the give-back (dispose()) must say nothing is left. Each reload links no program
  // during her entries (the colossal form has none) or her clips; after round 5 Qingxiao's moves link nothing (the
  // effect pools' shared materials were not freed) and her entries replay the same. The JS heap (CDP, after a
  // collection) is recorded, not judged.
  if (want('dispose')) {
    const pg = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    pg.on('pageerror', (e) => errors.push('dispose: ' + e.message))
    pg.on('console', (m) => { if (m.type() === 'error') errors.push('dispose: ' + m.text()) })
    await pg.addInitScript(counter)
    await pg.goto(demoURL(base + 'studio?item=qing'))
    await pg.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await pg.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    await pg.evaluate(() => window.__studio.ready)
    await pg.waitForTimeout(1500)
    const cdp = await pg.context().newCDPSession(pg)
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return +((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6).toFixed(1) }
    // The renderer's counts two frames on (apps/studio/perf.ts memory(), the numbers A5's table shows).
    const counts = () => pg.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const m = window.__studio.perf.memory()
      return { geometries: m.geometries, textures: m.textures, programs: m.programs }
    })
    // Her clips (the colossal form has no entries to measure), each played up to 2.5 s with the counter on.
    const clips = (pg, big) => pg.evaluate(async (big) => {
      const P = window.__g9c
      P.links = []; P.alloc = 0; P.on = true
      const list = window.__fox.studio.clips(big)
      for (const c of list) {
        await window.__studio.commands.run('clip.play', c.name)
        await new Promise((r) => setTimeout(r, Math.min(2500, c.dur * 1000 + 200)))
      }
      P.on = false
      return { n: list.length, links: P.links, alloc: P.alloc }
    }, big)
    await pg.evaluate(() => window.__studio.perf.all())
    const mark = await counts()
    const heapAtMark = await heap()
    const rounds = []
    for (const id of ['qing', 'suhsin', 'qing', 'colossus', 'qing']) {
      const t = Date.now()
      const got = await pg.evaluate((id) => window.__studio.choose(id).then(() => 'resolved', (e) => String(e?.message ?? e)), id)
      const ms = Date.now() - t
      await pg.waitForTimeout(600)
      const r = { id, got, ms, ...(await counts()) }
      if (id === 'qing') r.released = await pg.evaluate(() => window.__studio.released())
      else {
        r.state = await pg.evaluate(() => ({ item: window.__studio.state().item, loaded: window.__studio.loaded('suhsin'), fox: !!window.__fox }))
        const m = await moves(pg)
        const c = await clips(pg, id === 'colossus')
        r.moves = { n: m.n, programs: m.programs, links: m.links, alloc: m.alloc }
        r.clips = c
      }
      rounds.push(r)
      say('dispose', JSON.stringify(r))
    }
    const heapAfter = await heap()
    // After round 5: Qingxiao's moves link nothing, and two of her entries replay the same.
    const qingAfter = await moves(pg)
    const replays = []
    for (const fx of ['E', 'heavy']) {
      const r = await pg.evaluate((fx) => window.__studio.replay.check(fx, 45), fx)
      const floor = Math.max(...r.still.map((s) => s.changed))
      replays.push({ fx, runs: r.runs.changed, floor, same: r.runs.changed <= 2 * floor + 0.002 })
    }
    say('dispose after round 5', JSON.stringify({ mark, heap: { mark: heapAtMark, after: heapAfter }, qing: { n: qingAfter.n, programs: qingAfter.programs, links: qingAfter.links }, replays }))
    await pg.close()
    const zero = { geometries: 0, materials: 0, textures: 0, programs: 0 }
    for (const [i, r] of rounds.entries()) {
      assert.equal(r.got, 'resolved', `round ${i + 1} choose(${r.id})`)
      if (r.id === 'qing') {
        assert.deepEqual({ geometries: r.geometries, textures: r.textures, programs: r.programs }, mark, `round ${i + 1}: back on qing, the renderer's counts are not the mark`)
        if (i === 0) assert.equal(r.released, null, 'round 1: something was given back before anything loaded')
        else {
          assert(r.released?.id === 'fox' && r.released.held.geometries > 0 && r.released.held.materials > 0 && r.released.held.textures > 0, `round ${i + 1}: Suhsin not given back ${JSON.stringify(r.released)}`)
          assert.deepEqual(r.released.left, zero, `round ${i + 1}: dispose() left something`)
        }
      } else {
        assert.deepEqual(r.state, { item: r.id, loaded: true, fox: true }, `round ${i + 1}: ${r.id} on stage after the reload`)
        assert(r.geometries > mark.geometries && r.textures > mark.textures, `round ${i + 1}: ${r.id} loaded nothing ${JSON.stringify(r)}`)
        assert(r.id === 'colossus' || r.moves.n >= 1, `round ${i + 1}: no ${r.id} move measured`)
        assert(r.clips.n >= 2, `round ${i + 1}: ${r.id} has ${r.clips.n} clips`)
        assert.deepEqual(r.moves.programs, [], `round ${i + 1}: shader programs linked during a ${r.id} move after the reload`)
        assert.deepEqual(r.moves.links, [], `round ${i + 1}: shaders compiled during ${r.id} moves after the reload`)
        assert.deepEqual(r.clips.links, [], `round ${i + 1}: shaders compiled during ${r.id} clips after the reload`)
      }
    }
    assert.deepEqual(qingAfter.programs, [], 'shader programs linked during a Qingxiao move after round 5')
    assert.deepEqual(qingAfter.links, [], 'shaders compiled during Qingxiao moves after round 5')
    for (const r of replays) assert(r.same, `Qingxiao ${r.fx} is not the same twice after round 5: ${JSON.stringify(r)}`)
    report.dispose = { mark, rounds: rounds.map(({ id, ms, geometries, textures, programs, released }) => ({ id, ms, geometries, textures, programs, ...(released ? { held: released.held, left: released.left } : {}) })), heapMB: { mark: heapAtMark, afterRound5: heapAfter }, replays }
  }

  assert.deepEqual(errors, [])
  fs.writeFileSync(path.join(outDir, 'studio-lab.json'), JSON.stringify(report, null, 1))
  say('studio-lab passed:', Object.keys(report).join(', '), '->', path.join(outDir, 'studio-lab.json'))
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
process.exit(0)
