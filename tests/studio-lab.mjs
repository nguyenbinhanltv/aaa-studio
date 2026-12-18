// The studio's measuring tools (STUDIO_PLAN.md): cost per move, rig inspector, motion lab, gameplay ticks,
// shader lab and replay. Headless and muted; numbers go to <outDir>/studio-lab.json.
//   node tests/studio-lab.mjs [outDir] [part...]      (default dist; parts: perf rig motion ticks shader replay battle reset compare)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
import { chromium } from 'playwright-core'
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
  await page.goto(base + 'studio')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio && window.__fox?.studio, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  const wait = (ms) => page.waitForTimeout(ms)
  const choose = async (id) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(900) }
  const tabs = await page.$$eval('#studio [data-tab]', (n) => n.map((t) => t.dataset.tab))

  // ---- Loop 2: cost per move ----
  if (want('perf')) {
    assert(tabs.includes('Lab'), 'no lab drawer: ' + tabs)
    report.perf = {}
    for (const id of ['rin', 'qing']) {
      await choose(id)
      // Nothing compiles mid-fight (docs/architecture.md): no move links a program, the first time or the second.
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
    await page.click('#studio [data-tab="Lab"]')
    await page.click('#studio [data-lab="Hiệu năng"]')
    await wait(600)
    const drawer = await page.evaluate(() => ({ live: document.querySelectorAll('#studio .lab-now dd').length, rows: document.querySelectorAll('#studio .lab-table tr').length }))
    assert(drawer.live === 7 && drawer.rows > 10, 'cost drawer ' + JSON.stringify(drawer))
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'lab-perf.jpg'), type: 'jpeg', quality: 80 })
    await page.click('#studio [data-tab="Lab"]')
  }

  // ---- Loop 3: rig inspector ----
  if (want('rig')) {
    assert(await page.$('#studio [data-lab="Rig"]'), 'no rig section')
    const manifestPath = 'work/studio/asset-manifest.json'
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null
    const joints = (p) => manifest?.assets.find((a) => a.path === p)?.skins.map((s) => s.joints) ?? null
    report.rig = {}
    for (const [id, asset] of [['rin', 'src/rin04/Rin04.glb'], ['qing', 'public/assets/qingxiao-frostblade/qingxiao-frostblade.glb']]) {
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
    assert(await page.$('#studio [data-lab="Chuyển động"]'), 'no motion section')
    report.motion = {}
    for (const [id, idle] of [['rin', 'Held_Ready'], ['qing', 'Idle_Graceful']]) {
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
      // Clips from the list are drawn without the game's travel (STUDIO_LOOP_LOG.md, loop 4): recorded, not required.
      const moved = all.filter((m) => m.travel > 0.5).length
      // A run either moves the root (travel) or, drawn in place, carries its planted feet (carry): the lab sees one.
      const run = all.find((m) => /^(Run|Run_Loop)$/.test(m.clip))
      assert(run && run.carry + run.travel / Math.max(run.seconds, 1e-3) > 1, id + ': run speed ' + JSON.stringify(run))
      assert(await page.evaluate(() => window.__studio.motion.trail(true)), id + ': no trail')
      if (process.env.SHOTS) {
        await page.click('#studio [data-tab="Lab"]')
        await page.click('#studio [data-lab="Chuyển động"]')
        await wait(400)
        await page.screenshot({ path: path.join(process.env.SHOTS, `motion-${id}.jpg`), type: 'jpeg', quality: 80 })
        await page.click('#studio [data-tab="Lab"]')
      }
      await page.evaluate(() => window.__studio.motion.trail(false))
      const worst = [...all].sort((a, b) => Math.max(...b.feet.map((f) => f.skate)) - Math.max(...a.feet.map((f) => f.skate)))
      report.motion[id] = { clips: all.length, idle: rest.feet, moved, run: { carry: run.carry, travel: run.travel, seconds: run.seconds }, worst: worst.slice(0, 8).map((m) => ({ clip: m.clip, skate: m.feet.map((f) => f.skate), slide: m.feet.map((f) => f.slide), carry: m.carry, planted: m.feet.map((f) => f.planted) })), all }
    }
  }

  // ---- Loop 5: gameplay ticks ----
  if (want('ticks')) {
    // Rin's kit: which takes have a cancel frame (`next`), read from the source.
    const kit = fs.readFileSync('src/rin04/kit.ts', 'utf8').split('clip: "').slice(1)
    const cancels = new Set(kit.filter((b) => /^\w+",[^]*?next: \d+/.test(b.split('clip: "')[0].split(/\n\s{2}\w+: \{/)[0])).map((b) => b.split('"')[0]))
    report.ticks = {}
    for (const id of ['rin', 'qing']) {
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
      // Every hit has its stop; Rin's cancel posts are exactly the kit's moves with `next` (bar a move whose next is its end).
      for (const r of rows) assert(r.stops === r.hits || r.stops === 0 && r.hits === 0, `${id} ${r.name}: ${r.hits} hits, ${r.stops} stops`)
      if (id === 'rin') for (const r of rows) if (r.cancel) assert(cancels.has(r.name), `rin ${r.name}: a cancel post without a kit next`)
      const withCancel = rows.filter((r) => r.cancel).map((r) => r.name)
      assert(withCancel.length >= (id === 'rin' ? cancels.size - 2 : 10), `${id}: cancel posts on ${withCancel}`)
      report.ticks[id] = { clips: rows.length, cancel: withCancel, stops: rows.reduce((n, r) => n + r.stops, 0) }
      say(id, rows.length, 'clips;', withCancel.length, 'with a cancel post;', report.ticks[id].stops, 'stops')
      if (process.env.SHOTS) {
        await page.evaluate((c) => window.__studio.tl.pick(c), id === 'rin' ? 'E' : 'Stringblade_2')
        await wait(300)
        await page.screenshot({ path: path.join(process.env.SHOTS, `ticks-${id}.jpg`), type: 'jpeg', quality: 80, clip: { x: 260, y: 690, width: 1060, height: 70 } })
      }
    }
  }

  // ---- Loop 6: shader lab ----
  if (want('shader')) {
    assert(await page.$('#studio [data-lab="Shader"]'), 'no shader section')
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
      await page.click('#studio [data-tab="Lab"]')
      await page.click('#studio [data-lab="Shader"]')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'shader.jpg'), type: 'jpeg', quality: 80 })
      await page.click('#studio [data-tab="Lab"]')
    }
  }

  // ---- Loop 7: replay check ----
  if (want('replay')) {
    report.replay = []
    for (const [id, fx] of [['rin', 'E'], ['rin', 'dodge'], ['rin', 'F'], ['rin', 'Q'], ['rin', 'R'], ['rin', 'R2'], ['qing', 'E'], ['qing', 'heavy'], ['qing', 'R'], ['qing', 'Q'], ['qing', 'trans']]) {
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
    // All replay the same since post-plan loops 5 and 6 (STUDIO_LOOP_LOG.md), each entry starting from the same state;
    // the entries that still differ (Rin's counter on its first play in a page) are listed there.
    for (const r of report.replay) assert(r.same, `${r.item} ${r.id} is not the same twice: ${JSON.stringify(r.runs)}`)
  }

  // ---- Loop 8: the full fight from the studio ----
  if (want('battle')) {
    await page.click('#studio [data-tab="Cảnh"]')
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('#studio [data-act="battle"]')])
    const url = popup.url()
    await popup.close()
    await page.click('#studio [data-tab="Cảnh"]')
    assert(/\/\?studio$/.test(url), 'battle opens ' + url)
    report.battle = url.replace(base, '/')
  }

  // ---- Post-plan 1: every entry starts clean, Rin's eclipse included ----
  if (want('reset')) {
    // A move still playing does not keep its fighter on stage: Qingxiao's R refuses a plain swap.
    await choose('qing')
    await page.evaluate(() => window.__studio.fx('R'))
    await wait(2600)
    await choose('rin')
    const joints = (await page.evaluate(() => window.__studio.rig.info())).skeletons.map((s) => s.joints)
    say('rin chosen during Xiao R:', joints)
    assert(joints.includes(183) && !joints.includes(160), 'picked Rin during Xiao R, still on stage: ' + joints)
    await wait(2000)
    // A move with travel leaves her elsewhere; the next entry starts at home again (0, 3.4).
    await page.evaluate(() => window.__studio.fx('dodge'))
    await wait(1200)
    const moved = await page.evaluate(() => window.__studio.state().pos)
    await page.evaluate(() => window.__studio.fx('E'))
    const home = await page.evaluate(() => window.__studio.state().pos)
    say('rin after a dodge', moved, 'next entry from', home)
    assert(Math.hypot(home[0], home[1] - 3.4) < 0.01, 'the next entry does not start at home: ' + home)
    await wait(2500)
    // F opens Toàn Thực for 12 s; the next run of F must not start inside it.
    const r = await page.evaluate(() => window.__studio.replay.check('F', 45))
    say('rin F twice after settle', JSON.stringify(r.runs))
    assert(r.runs.changed < 0.15, 'Rin F still starts from a different state: ' + JSON.stringify(r.runs))
    // Every move of every part so far hit the construct; at half health its phase-two cutscene would take the stage.
    assert(!(await page.evaluate(() => document.getElementById('bars').classList.contains('skippable'))), 'a cutscene plays in the studio')
    report.reset = r
  }

  // ---- Post-plan 2: before and after ----
  if (want('compare')) {
    assert(await page.$('#studio [data-lab="So sánh"]'), 'no compare section')
    await choose('rin')
    const saved = await page.evaluate(() => window.__studio.compare.save('E'))
    const same = await page.evaluate(() => window.__studio.compare.against('E'))
    // A real change (the arena behind her) must show; then back.
    await page.evaluate(() => window.__studio.backdrop('arena'))
    await wait(800)
    const changed = await page.evaluate(() => window.__studio.compare.against('E'))
    await page.evaluate(() => window.__studio.backdrop('studio'))
    say('compare', saved, 'frames; same', JSON.stringify(same.map((d) => d.changed)), 'arena', JSON.stringify(changed.map((d) => d.changed)))
    assert(saved === 4 && same.length === 4, 'baseline ' + saved)
    for (const d of same) assert(d.changed < 0.02, 'the same move against its own baseline: ' + JSON.stringify(same))
    for (const d of changed) assert(d.changed > 0.2, 'a new backdrop does not show: ' + JSON.stringify(changed))
    if (process.env.SHOTS) {
      await page.click('#studio [data-tab="Lab"]')
      await page.click('#studio [data-lab="So sánh"]')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'compare.jpg'), type: 'jpeg', quality: 80 })
      await page.click('#studio [data-tab="Lab"]')
    }
    report.compare = { same, changed }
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
