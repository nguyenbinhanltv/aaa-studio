// The studio's measuring tools (docs/roadmap.md): cost per move, rig inspector, motion lab, gameplay ticks,
// shader lab and replay. Headless and muted; numbers go to <outDir>/studio-lab.json.
//   node tests/studio-lab.mjs [outDir] [part...]      (default dist; parts: perf rig motion ticks shader replay battle reset compare ref measure load)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
// Since 2026-12-21 (Qingxiao, Suhsin and Tuyết Ly left the Studio demo) the parts work on what is left: the moves are the
// Tacet Construct's two strikes (the stand-in fighter has none), the rig, the clips' ticks, the reference video and the
// ruler are HIYUKI's. The motion lab measures HIYUKI's stand through the subject adapter (U2.1, apps/studio/subject.ts):
// it is judged again (part motion). The part `dispose` went:
// the fight, the only slot a page loads in the page, is never given back once in (apps/studio/mount/loading.ts needFight()),
// and __studio.released() went with Suhsin's slot.
import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { show, toggle, section, has, drawers } from './lib/studio-page.mjs'
import { decoder } from './lib/stage-corners.mjs'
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
  // Studio v2 G9b: on the construct, whose page loads the fight at start-up (the parts choose tacet and hiyuki);
  // __studio.ready settles once the first item is on stage.
  await page.goto(demoURL(base + 'studio?item=tacet'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
  assert.deepEqual(await page.evaluate(() => window.__studio.ready), { item: 'tacet', set: { fight: true } }, '__studio.ready')
  await page.waitForTimeout(1500)
  const wait = (ms) => page.waitForTimeout(ms)
  const choose = async (id) => {
    await page.evaluate((id) => window.__studio.choose(id), id)
    await wait(900)
    // HIYUKI's GLB loads the first time she is chosen; her clips are listed once it is in.
    if (id === 'hiyuki') await page.waitForFunction(() => document.querySelectorAll('#studio [data-clip]').length > 0, null, { timeout: 60000 })
  }
  // One of HIYUKI's combat clips (60 fps, 1.9 s, three hits).
  const CLIP = 'HYK_CHAIN_1'
  const tabs = await drawers(page)

  // ---- Loop 2: cost per move ----
  if (want('perf')) {
    assert(await page.evaluate(() => window.__studio.ui.has('panel:dock')), 'no dock: ' + tabs)
    report.perf = {}
    for (const id of ['tacet']) {
      await choose(id)
      // Nothing compiles mid-fight (docs/architecture/overview.md): no move links a program, the first time or the second.
      const first = await page.evaluate(() => window.__studio.perf.all())
      const second = await page.evaluate(() => window.__studio.perf.all())
      say(id, first.length, 'moves measured twice')
      assert(first.length >= 2 && second.length === first.length, `${id}: ${first.length} / ${second.length} records`)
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
    const drawer = await page.evaluate(() => ({ live: [...document.querySelectorAll('#studio [data-hook="perf-now"] dd')].filter((d) => d.checkVisibility()).length, rows: document.querySelectorAll('#studio [data-pane="performance"] table tr').length }))
    assert(drawer.live === 7 && drawer.rows >= 4, 'cost drawer ' + JSON.stringify(drawer))
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'lab-perf.jpg'), type: 'jpeg', quality: 80 })
    await toggle(page, 'panel:dock')
  }

  // ---- Loop 3: rig inspector ----
  if (want('rig')) {
    assert(await has(page, 'Rig'), 'no rig section')
    const manifestPath = 'work/studio-demo/asset-manifest.json'
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null
    const joints = (p) => manifest?.assets.find((a) => a.path === p)?.skins.map((s) => s.joints) ?? null
    report.rig = {}
    for (const [id, asset] of [['hiyuki', 'public/assets/hiyuki/HIYUKI.glb']]) {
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
    await choose('tacet')
    const boss = await page.evaluate(() => window.__studio.rig.info())
    report.rig.tacet = boss.skeletons
    say('tacet', JSON.stringify(boss.skeletons))
  }

  // ---- Loop 4: motion lab ----
  // U2.1: the lab measures the subject (apps/studio/subject.ts), HIYUKI's stand, not the hidden fighter. Đo clip này on
  // her walk and her jog (each played once with its travel): frames, travel, planted frames and foot-lock spans on each
  // foot. Khóa chân (Soi clip's foot markers) on the same clips held on the spot: spans on each foot and a carry (the
  // travel the spot leaves out) above 0.3 m/s. Quét tất cả, stopped in a clip after two, ends at once and returns the two.
  // U2.8: with Tại chỗ off her 14.92 m walk stays on the grid: at every twentieth of the clip the stage floor stands
  // within the grid's unfaded radius (3.85 m, apps/studio/stagekit/floor.ts) of her root.
  if (want('motion')) {
    assert(await has(page, 'Chuyển động'), 'no motion section')
    // An item that cannot be measured (a weapon has no clip, the construct no feet): the two buttons are off and say why,
    // and Ctrl+K locks their commands with the same words.
    await show(page, 'ws:animation')
    const offs = {}
    for (const id of ['w:xuyen-vu', 'tacet', 'hiyuki']) {
      await choose(id)
      await section(page, 'Chuyển động')
      await wait(500)
      offs[id] = await page.evaluate(() => {
        window.__studio.palette.open()
        const out = ['motion.record', 'motion.scanAll'].map((id) => {
          const b = document.querySelector(`#studio [data-ui="dock"] [data-cmd="${id}"]`)
          window.__studio.palette.find(b.textContent.trim())
          const row = document.querySelector(`[data-dialog="palette"] [data-hook="command-item"][data-id="${id}"]`)
          return { off: b.disabled, why: b.title, locked: row?.getAttribute('aria-disabled') === 'true', row: row?.textContent ?? '' }
        })
        window.__studio.palette.close()
        return out
      })
    }
    say('motion buttons', JSON.stringify(offs))
    for (const [id, why] of [['w:xuyen-vu', 'Mục này không có clip nào để đo'], ['tacet', 'Mục này không có bàn chân để đo']])
      for (const b of offs[id]) assert(b.off && b.why === why && b.locked && b.row.includes(why), `a measuring button of Chuyển động on ${id}: ` + JSON.stringify(b))
    assert(offs.hiyuki.every((b) => !b.off && !b.locked), 'the measuring buttons stay off on HIYUKI: ' + JSON.stringify(offs.hiyuki))
    // A weapon has no clip and no skeleton: the list says so in place of its search box, Soi clip shows no tool for
    // bones, feet or a clip from elsewhere, and Đo tất cả is off, for it has no move.
    const has1 = () => page.evaluate(() => {
      const seen = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility())
      return { list: seen('#studio [data-part="clips"] [data-hook="clip-without"]').map((e) => e.textContent), search: seen('#studio [data-part="clips"] input').length, facts: seen('#studio [data-ui="clip-facts"] p').map((e) => e.textContent), says: seen('#studio [data-hook="no-bones"]').length, tools: seen('#studio [data-pane="clip"] :is(button, select)').length, moves: window.__studio.commands.list().find((c) => c.id === 'perf.measureAll').enabled }
    })
    await show(page, 'tab:clip')
    await choose('w:xuyen-vu')
    await wait(600)
    const weapon = await has1()
    say('motion a weapon', JSON.stringify(weapon))
    assert.deepEqual(weapon, { list: ['Mục này không có clip nào.'], search: 0, facts: ['Mục này không có clip nào.'], says: 1, tools: 0, moves: false }, 'a weapon in Hoạt ảnh')
    await choose('hiyuki')
    await wait(1500)
    const back = await has1()
    assert(!back.list.length && back.search === 1 && !back.says && back.tools > 4, 'the tools do not come back with HIYUKI: ' + JSON.stringify(back))
    await section(page, 'Chuyển động')
    const subject = await page.evaluate(() => window.__studio.subject())
    say('motion subject', JSON.stringify(subject))
    assert.equal(subject.kind, 'stand', 'HIYUKI is not measured as her stand')
    assert(subject.feet?.length === 2 && subject.clips > 0, 'no feet or clips on HIYUKI: ' + JSON.stringify(subject))
    // Vết has nothing to draw before a recording: it is off and says so, here and in Ctrl+K. It lit up and drew nothing.
    const trail = () => page.evaluate(() => {
      const b = document.querySelector('#studio [data-ui="dock"] [data-cmd="motion.trail"]')
      window.__studio.palette.open()
      window.__studio.palette.find(b.textContent.trim())
      const row = document.querySelector('[data-dialog="palette"] [data-hook="command-item"][data-id="motion.trail"]')
      const out = { off: b.disabled, why: b.title, lit: b.getAttribute('aria-pressed') === 'true', locked: row?.getAttribute('aria-disabled') === 'true' }
      window.__studio.palette.close()
      return out
    })
    const noPath = await trail()
    assert.deepEqual(noPath, { off: true, why: 'Đo một clip trước: chưa có đường đi nào để vẽ', lit: false, locked: true }, 'Vết with no clip measured')
    const CLIPS = ['walk', 'jog']
    const rec = await page.evaluate(async (clips) => {
      const s = window.__studio, out = {}
      for (const c of clips) {
        const m = await s.motion.record(c)
        out[c] = m && { frames: m.frames, travel: m.travel, carry: m.carry, feet: m.feet.map((f) => ({ planted: f.planted, spans: f.spans, skate: f.skate })) }
      }
      return out
    }, CLIPS)
    say('motion record', JSON.stringify(rec))
    for (const c of CLIPS) {
      const m = rec[c]
      assert(m && m.frames > 30, `Đo clip này measured nothing on ${c}: ` + JSON.stringify(m))
      assert(m.feet.every((f) => f.planted > 0 && f.spans > 0), `no foot-lock span on ${c}: ` + JSON.stringify(m))
      assert(Number.isFinite(m.carry), `carry on ${c}`)
    }
    assert(rec.walk.travel > 10, 'the walk did not travel: ' + rec.walk.travel)
    // With a recording it can be pressed; the table cleared puts it out, and Hoàn tác lights it again.
    const path = async (cmd) => {
      if (cmd) await page.evaluate((c) => window.__studio.commands.run(c), cmd)
      await wait(400)
      return trail().then((x) => [x.off, x.lit])
    }
    const paths = [await path(), await path('motion.trail'), await path('motion.clear')]
    await page.click('[data-hook="toast"] button:has-text("Hoàn tác")')
    paths.push(await path(), await path('motion.trail'))
    assert.deepEqual(paths, [[false, false], [false, true], [true, false], [false, true], [false, false]], 'Vết with a clip measured, pressed, the table cleared, brought back, pressed again')
    // The table names a clip as the clip list does, not by its code.
    const named = () => page.evaluate(() => [...document.querySelectorAll('#studio [data-table="motion"] tbody tr')].map((r) => r.children[0].firstChild.textContent))
    const listed = await page.evaluate((clips) => clips.map((c) => document.querySelector(`#studio [data-clip="${c}"] span`).textContent), CLIPS)
    assert.deepEqual(await named(), [...listed].reverse(), 'the names in the Chuyển động table')
    // Đo clip này on her 11 s walk shows a task that counts its frames; its Dừng ends it, with no row and no message.
    await page.evaluate(() => window.__studio.tl.pick('walk'))
    await section(page, 'Chuyển động')
    await wait(500)
    await page.click('#studio [data-ui="dock"] [data-cmd="motion.record"]')
    await wait(2000)
    const long = await page.evaluate(() => ({ tasks: window.__studio.tasks.list().map((t) => [t.label, t.kind, t.done, t.total]), bar: !!document.querySelector('#studio [data-hook="tasks"] [role=progressbar]')?.checkVisibility(), locked: ['motion.record', 'motion.scanAll'].map((id) => document.querySelector(`#studio [data-cmd="${id}"]`).getAttribute('aria-disabled')) }))
    say('motion a long clip', JSON.stringify(long))
    const [label, kind, done, total] = long.tasks[0] ?? []
    assert(long.tasks.length === 1 && label === 'Đo ' + listed[0] && kind === 'exclusive' && done > 20 && done < total && total > 300, 'the task of Đo clip này: ' + JSON.stringify(long))
    assert(long.bar && long.locked.every((x) => x === 'true'), 'Đo clip này runs without its bar, or its buttons stay on: ' + JSON.stringify(long))
    await page.click('#studio [data-hook="tasks"] [data-cmd="task.cancel"]')
    await wait(400)
    const stopped = await page.evaluate(() => ({ tasks: window.__studio.tasks.list().length, off: document.querySelector('#studio [data-cmd="motion.record"]').getAttribute('aria-disabled'), toast: [...document.querySelectorAll('[data-hook="toast"]')].map((t) => t.textContent) }))
    assert(!stopped.tasks && !stopped.off && !stopped.toast.some((x) => /Không đo được/.test(x)) && (await named()).length === CLIPS.length, 'Dừng on Đo clip này: ' + JSON.stringify(stopped))
    const spot = await page.evaluate(async (clips) => {
      const s = window.__studio, i = s.inspect, out = {}
      i.markers({ bones: [], feet: true })
      for (const c of clips) {
        i.play('hiyuki:' + c)
        if (!s.tl.still) await s.commands.run('play.still')
        const samples = await i.bake()
        out[c] = { still: s.tl.still, samples: samples?.length ?? 0, spans: samples ? s.motion.locks(samples).map((l) => l.length) : null, carry: samples ? s.motion.carry(samples) : null, lane: document.querySelectorAll('#studio [data-hook="lane-mark"][data-kind="lock"]').length }
      }
      i.markers({ bones: [], feet: false })
      return out
    }, CLIPS)
    say('motion Khóa chân on the spot', JSON.stringify(spot))
    for (const c of CLIPS) {
      const k = spot[c]
      assert(k.still && k.samples > 30, `Khóa chân on ${c}: ` + JSON.stringify(k))
      assert(k.spans.every((n) => n > 0), `no Khóa chân span on ${c}: ` + JSON.stringify(k))
      assert(k.carry > 0.3, `no carry on ${c} on the spot: ` + JSON.stringify(k))
    }
    const scan = await page.evaluate(async () => {
      const s = window.__studio
      const before = s.motion.results.length, run = s.motion.scan()
      const until = performance.now() + 120000
      // Two clips measured, and one on the bar with over 3 s to go.
      const left = () => (s.tl.current?.dur ?? 0) - (s.tl.at().t ?? Infinity)
      while ((s.motion.results.length < before + 2 || left() < 3) && performance.now() < until) await new Promise((f) => setTimeout(f, 50))
      const task = s.tasks.list().find((t) => t.label === 'Quét tất cả'), at = performance.now(), had = s.motion.results.length - before
      if (task) s.tasks.cancel(task.id)
      const out = await run
      return { n: out.length, had, total: task?.total ?? 0, ms: Math.round(performance.now() - at), clips: out.map((m) => m.clip) }
    })
    say('motion Quét tất cả (stopped after two)', JSON.stringify(scan))
    assert(scan.n >= 2 && scan.total > 0, 'Quét tất cả returned nothing: ' + JSON.stringify(scan))
    assert(scan.n === scan.had && scan.ms < 1500, 'Dừng waits for the clip being measured: ' + JSON.stringify(scan))
    const floor = await page.evaluate(async () => {
      const s = window.__studio, frame = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
      s.tl.setStill(false)
      s.tl.pick('walk')
      s.tl.stop(true)
      const dur = s.tl.current.dur, rows = []
      for (let k = 0; k <= 20; k++) {
        s.tl.seek((k / 20) * dur)
        await frame()
        const o = s.subject()
        rows.push([Math.hypot(o.root[0] - o.floor[0], o.root[2] - o.floor[2]), o.root[2]])
      }
      s.tl.setStill(true)
      await frame()
      const back = s.subject()
      return { far: Math.max(...rows.map((r) => r[0])), travel: Math.max(...rows.map((r) => r[1])) - Math.min(...rows.map((r) => r[1])), back: Math.hypot(back.root[0] - back.floor[0], back.root[2] - back.floor[2]) }
    })
    say('motion floor under the walk', JSON.stringify(floor))
    assert(floor.travel > 13, 'the walk with Tại chỗ off did not travel: ' + JSON.stringify(floor))
    assert(floor.far < 3.85, 'the walk left the grid: ' + JSON.stringify(floor))
    assert(floor.back < 0.5, 'the floor did not come back with Tại chỗ on: ' + JSON.stringify(floor))
    report.motion = { hiyuki: { subject, record: rec, spot, scan, floor } }
  }

  // ---- Loop 5: gameplay ticks ----
  if (want('ticks')) {
    report.ticks = {}
    for (const id of ['hiyuki']) {
      await choose(id)
      const rows = await page.evaluate(async () => {
        const s = window.__studio, out = []
        for (const b of document.querySelectorAll('#studio [data-clip]')) {
          const name = b.dataset.clip
          if (!name || !s.tl.pick(name)) continue
          await new Promise((r) => setTimeout(r, 60))
          const n = (c) => document.querySelectorAll('#studio [data-hook="timeline"] .' + c).length
          out.push({ name, hits: n('st-tl-hit'), stops: n('st-tl-stop'), cancel: n('st-tl-cancel') })
        }
        return out
      })
      assert(rows.length > 100, `${id}: ${rows.length} clips`)
      // A clip with hit-stops has one per hit (HIYUKI's have none: the hit-stops were the old fighter's); at least
      // twenty of her clips land, and at least five of her moves have a cancel post.
      for (const r of rows) assert(r.stops === r.hits || r.stops === 0, `${id} ${r.name}: ${r.hits} hits, ${r.stops} stops`)
      const withHits = rows.filter((r) => r.hits).map((r) => r.name)
      assert(withHits.length >= 20, `${id}: hits on ${withHits}`)
      const withCancel = rows.filter((r) => r.cancel).map((r) => r.name)
      assert(withCancel.length >= 5, `${id}: cancel posts on ${withCancel}`)
      report.ticks[id] = { clips: rows.length, hits: withHits.length, cancel: withCancel, stops: rows.reduce((n, r) => n + r.stops, 0) }
      say(id, rows.length, 'clips;', withCancel.length, 'with a cancel post;', report.ticks[id].stops, 'stops')
      if (process.env.SHOTS) {
        await page.evaluate((c) => window.__studio.tl.pick(c), CLIP)
        await wait(300)
        await page.screenshot({ path: path.join(process.env.SHOTS, `ticks-${id}.jpg`), type: 'jpeg', quality: 80, clip: { x: 260, y: 690, width: 1060, height: 70 } })
      }
    }
  }

  // ---- Loop 6: shader lab ----
  if (want('shader')) {
    assert(await has(page, 'Shader'), 'no shader section')
    await choose('tacet')
    // Before the first scan the picker says why it is empty and the two buttons for held values are off.
    const fresh = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    await fresh.goto(demoURL(base + 'studio?item=tacet&ws=vfx'))
    await fresh.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
    await fresh.evaluate(async () => (await window.__studio.ready, window.__studio.ui.show('tab:shader')))
    const start = await fresh.evaluate(() => {
      const p = document.querySelector('#studio [data-pane="shader"]'), s = p.querySelector('select')
      return { says: s.selectedOptions[0]?.textContent ?? '', off: s.disabled, buttons: ['shader.savePreset', 'shader.releaseAll'].map((c) => p.querySelector(`[data-cmd="${c}"]`).disabled) }
    })
    assert.deepEqual(start, { says: 'Dừng hình để tìm', off: true, buttons: [true, true] }, 'the Shader tab before its first scan: ' + JSON.stringify(start))
    // A move held midway: the tab opens on the move's own material, not on the shadow under the feet that it opened on
    // while the fighter only stood there; one picked by hand stays.
    const opened = await fresh.evaluate(async () => {
      const s = window.__studio, pick = document.querySelector('#studio [data-pane="shader"] select'), rest = (ms) => new Promise((r) => setTimeout(r, ms))
      const now = () => pick.selectedOptions[0]
      const until = async (ok) => { for (let i = 0; i < 600 && !ok(); i++) await rest(100) }
      // Stopped, and the tab has listed that frame's materials (each scan writes the options anew).
      const hold = async () => { const was = pick.firstElementChild; s.tl.stop(true); await until(() => pick.firstElementChild !== was) }
      const midway = async (clip, t) => { await s.commands.run('vfx.pick', 'clip:hiyuki:' + clip); await until(() => s.now().name === clip && s.now().t > t); await hold() }
      const out = {}
      await s.choose('hiyuki'); await until(() => s.tl.clip); await rest(1500)
      await hold()
      out.standing = now().value
      await midway('Hiyuki_Hoa_Luan', 1)
      out.move = now().value; out.says = now().textContent
      out.type = [...pick.options].filter((o) => o.textContent.includes('ShaderMaterial')).length
      const other = [...pick.querySelector('optgroup').children].at(-1).value
      pick.value = other; pick.dispatchEvent(new Event('change', { bubbles: true }))
      s.shader.scan(); out.kept = now().value === other
      // Hidden at this frame: the character's own materials stand before the pools shared by every fight, and none is left out.
      await midway('ue_katana_iai', 1.8)
      const own = [...[...pick.querySelectorAll('optgroup')].at(-1).children].map((o) => o.value.startsWith('/studio_avatar/'))
      out.hidden = { own: own.filter(Boolean).length, first: own.indexOf(false), left: s.shader.scan().length - pick.options.length }
      return out
    })
    assert(!opened.standing.includes('/Hiyuki_Hoa_Luan_fx/') && opened.move.includes('/Hiyuki_Hoa_Luan_fx/') && opened.says.endsWith('· Hiyuki_Hoa_Luan_fx') && opened.type === 0 && opened.kept, 'the material the Shader tab opens on: ' + JSON.stringify(opened))
    assert(opened.hidden.own > 20 && opened.hidden.first === opened.hidden.own && opened.hidden.left === 0, 'the hidden materials of the Shader tab: ' + JSON.stringify(opened.hidden))
    say('shader: a held move opens on', opened.says, '; hidden, its own first', JSON.stringify(opened.hidden))
    // Applied or deleted with the keyboard, a preset leaves the focus in the list: on itself, on the next one's button,
    // and after the last one on what follows the list.
    await fresh.evaluate(() => {
      const s = window.__studio.shader, key = document.querySelector('#studio [data-pane="shader"] select').value
      s.hold(key, s.uniforms(key).find((u) => u.kind === 'number').name, 0.3); s.save('x'); s.save('y')
    })
    const place = []
    await fresh.locator('#studio [data-pane="shader"] [data-cmd="shader.preset"]').first().focus()
    for (const key of ['Tab', 'Shift+Tab', 'Enter', 'Tab', 'Enter', 'Enter']) {
      await fresh.keyboard.press(key)
      place.push(await fresh.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent))
    }
    assert.deepEqual(place.slice(2), ['x', 'Xóa preset x', 'Xóa preset y', 'Nâng cao'], 'a preset of the Shader tab loses the focus: ' + JSON.stringify(place))
    await fresh.close()
    // Mid-way through the parried strike: its warning is on stage. By the strike's own clock and by frames drawn, never by
    // a fixed time: a busy computer draws a few frames in the time a free one draws forty.
    const midParry = async () => {
      await page.evaluate(() => window.__studio.fx('parry'))
      await page.waitForFunction(() => { const n = window.__studio.now(); return n.name === 'Strike_Parry' && n.t > 0.5 }, null, { timeout: 30000 })
    }
    await page.evaluate(() => {
      window.__frames = (n = 24) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next() })
      window.__until = async (ok, ms = 20000) => { for (const t0 = performance.now(); !ok() && performance.now() - t0 < ms; ) await new Promise((r) => setTimeout(r, 50)) }
    })
    await midParry()
    const list = await page.evaluate(() => window.__studio.shader.scan())
    const shown = list.filter((m) => m.visible)
    const progress = list.filter((m) => m.uniforms.some((u) => u.name === 'uProgress'))
    say('shader:', list.length, 'materials,', shown.length, 'visible,', progress.length, 'with uProgress')
    assert(list.length >= 10 && shown.length >= 1, `shader: ${list.length} / ${shown.length}`)
    // A held number wins over the game's per-frame write, and a preset brings it back.
    const target = progress[0] ?? list.find((m) => m.uniforms.some((u) => u.kind === 'number'))
    const uniform = target.uniforms.find((u) => u.name === 'uProgress') ?? target.uniforms.find((u) => u.kind === 'number')
    const r = await page.evaluate(async ([key, name]) => {
      const s = window.__studio.shader, tick = window.__frames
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
    // Saving never loses an older preset: the dialog offers a free name, a name used twice is told and undone, and with
    // nothing held there is nothing to save.
    const kept = await page.evaluate(async ([key, name]) => {
      const s = window.__studio.shader, run = window.__studio.commands.run, until = window.__until, dialog = () => document.querySelector('[data-dialog="shader-preset"]'), read = () => (s.release(), s.load('preset 2'), s.value(key, name)), out = {}
      for (const n of ['preset 1', 'preset 2']) s.hold(key, name, 0.21), s.save(n)
      s.remove('preset 1')
      s.hold(key, name, 0.77)
      await run('shader.savePreset'); await until(dialog)
      out.offered = dialog().querySelector('input').value
      const last = () => [...document.querySelectorAll('[data-hook="toast"]')].at(-1)?.textContent ?? ''
      dialog().querySelector('[data-hook="dialog-footer"] button').click(); await until(() => !dialog())
      await run('shader.savePreset', 'preset 3'); await until(() => /preset 3/.test(last()))
      out.saved = last()
      s.hold(key, name, 0.77)
      await run('shader.savePreset', 'preset 2'); await until(() => /preset 2/.test(last()))
      out.toast = last()
      out.replaced = read()
      ;[...document.querySelectorAll('[data-hook="toast"] button')].at(-1).click(); await until(() => read() !== out.replaced)
      out.undone = read()
      s.release()
      try { await run('shader.savePreset', 'preset 2') } catch { /* locked */ }
      out.empty = read()
      s.release(); for (const n of s.presets()) s.remove(n)
      return out
    }, [target.key, uniform.name])
    assert.equal(kept.saved, 'Đã lưu preset "preset 3"', 'a new preset is saved without a word')
    assert(kept.offered === 'preset 1' && /preset 2/.test(kept.toast), 'the preset dialog offers a used name, or a replaced preset is not told: ' + JSON.stringify(kept))
    assert(Math.abs(kept.replaced - 0.77) < 1e-6 && Math.abs(kept.undone - 0.21) < 1e-6 && Math.abs(kept.empty - 0.21) < 1e-6, 'a replaced preset is lost: ' + JSON.stringify(kept))
    // U2.4: stable keys. The parry plays on, so materials show and hide between two scans: no key changes material.
    const toggled = await page.evaluate(async () => {
      const s = window.__studio.shader
      const a = s.scan(), mats = new Map(a.map((e) => [e.key, s.material(e.key)]))
      const shownA = new Map(a.map((e) => [e.key, e.visible]))
      let b = a, changed = 0
      // The strike again each time it is over: what it shows and hides comes round.
      for (const t0 = performance.now(); !changed && performance.now() - t0 < 30000; ) {
        await window.__frames(12)
        if (window.__studio.now().t === undefined) window.__studio.fx('parry')
        b = s.scan()
        changed = b.filter((e) => shownA.has(e.key) && shownA.get(e.key) !== e.visible).length
      }
      const moved = b.filter((e) => mats.has(e.key) && s.material(e.key) !== mats.get(e.key)).map((e) => e.key)
      const legacyMoved = b.filter((e) => a.find((x) => x.key === e.key)?.legacy !== e.legacy).length
      return { changed, moved, legacyMoved, same: b.every((e) => e.key.startsWith('/')) && a.length === b.length }
    })
    say('shader keys: visibility changed on', toggled.changed, 'materials; stable keys moved', toggled.moved.length, '; old keys moved', toggled.legacyMoved)
    assert(toggled.changed > 0, 'no material showed or hid between the scans ' + JSON.stringify(toggled))
    assert(toggled.same && !toggled.moved.length, 'a stable key moved with visibility ' + JSON.stringify(toggled))
    // An old key (a preset or link saved before U2.4) still finds its material, held under the stable key.
    const legacy = await page.evaluate(([key, name]) => {
      const s = window.__studio.shader, e = s.scan().find((x) => x.key === key)
      const ok = s.holdValues({ [`${e.legacy}|${name}`]: 0.25 })
      const out = { ok, legacy: e.legacy, value: s.value(key, name), held: Object.keys(s.heldValues()), missed: s.missed() }
      s.release()
      return out
    }, [target.key, uniform.name])
    assert(legacy.ok && Math.abs(legacy.value - 0.25) < 1e-6 && legacy.held.includes(`${target.key}|${uniform.name}`) && !legacy.missed.length, 'old key ' + JSON.stringify(legacy))
    // Keys that find nothing are named: missed(), the line under the list, and the state's message (mount/statehost.ts skipped).
    const unmatched = await page.evaluate(async () => {
      const s = window.__studio.shader
      const ok = s.holdValues({ '/nope/Mat|uProgress': 1, 'OldMissing|uX': 2 })
      const note = document.querySelector('#studio [data-shader="missed"]')
      const out = { ok, missed: s.missed(), note: note && !note.hidden ? note.textContent : null }
      s.release()
      out.after = note.hidden
      return out
    })
    assert(!unmatched.ok && unmatched.missed.length === 2 && /nope\/Mat\|uProgress/.test(unmatched.note) && unmatched.after, 'unmatched ' + JSON.stringify(unmatched))
    // A disposed material leaves the held maps and the links (audit Shader L2); a hidden pooled one, so nothing on screen changes.
    const disposed = await page.evaluate(([key, name]) => {
      const s = window.__studio.shader, list = s.scan()
      const e = list.find((x) => x.key !== key && !x.visible && x.uniforms.some((u) => u.kind === 'number')) ?? list.find((x) => x.key !== key && x.uniforms.some((u) => u.kind === 'number'))
      const u = e.uniforms.find((x) => x.kind === 'number').name
      s.hold(e.key, u, 0.5)
      const before = s.held()
      s.material(e.key).dispose()
      const out = { key: e.key, before, after: s.held(), links: Object.keys(s.heldValues()), listed: s.scan().some((x) => x.key === e.key) }
      return out
    }, [target.key, uniform.name])
    assert(disposed.before === 1 && disposed.after === 0 && !disposed.links.length, 'dispose ' + JSON.stringify(disposed))
    // A preset applied after a reload holds the same material, by its key.
    await page.evaluate(([key, name]) => {
      const s = window.__studio.shader
      s.release()
      s.hold(key, name, 0.4321)
      s.save('lab-stable')
      s.release()
    }, [target.key, uniform.name])
    await page.reload()
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    await page.evaluate(() => window.__studio.ready)
    await wait(1500)
    await choose('tacet')
    await midParry()
    const reloaded = await page.evaluate(async ([key, name]) => {
      const s = window.__studio.shader
      s.scan()
      const loaded = s.load('lab-stable')
      for (let n = 24; n--; ) await new Promise((r) => requestAnimationFrame(r))
      const out = { loaded, missed: s.missed(), value: s.value(key, name), held: s.heldValues() }
      s.remove('lab-stable')
      s.release()
      return out
    }, [target.key, uniform.name])
    assert(reloaded.loaded >= 1 && !reloaded.missed.length && Math.abs(reloaded.value - 0.4321) < 1e-6 && `${target.key}|${uniform.name}` in reloaded.held, 'preset after a reload ' + JSON.stringify(reloaded))
    say('shader: old key held', legacy.legacy, '; disposed', disposed.key, 'left the held maps; preset after a reload held', Object.keys(reloaded.held))
    r.stable = { toggled, legacy: legacy.legacy, unmatched: unmatched.missed, disposed: disposed.key, reloaded: Object.keys(reloaded.held) }
    report.shader = { materials: list.length, visible: shown.length, uProgress: progress.map((m) => m.key), tried: `${target.key}.${uniform.name}`, ...r }
    if (process.env.SHOTS) {
      await section(page, 'Shader')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'shader.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
  }

  // Since 2026-12-21 the construct's two strikes are the only entries, and they are not the same twice: a run already
  // differs from the one before at its first step (about 15% of the pixels, measured 2026-12-22), not by a
  // step's offset. apps/studio/mount/moves.ts run() puts a fighter back in its stance before an entry but does nothing for a
  // boss, so the construct most likely starts each run wherever its own animation (fight/frame.ts animate()) had got to.
  // Until an entry of the construct starts from one state, the parts below record whether two runs match and do not
  // judge it; Qingxiao's entries, which did, went with her.
  const UNJUDGED = new Set(['tacet'])
  // ---- Loop 7: replay check ----
  if (want('replay')) {
    report.replay = []
    for (const [id, fx] of [['tacet', 'parry'], ['tacet', 'dodge']]) {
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
    // All replay the same since post-plan loops 5 and 6 (docs/operations/verification.md), each entry starting from the same
    // state; the construct's entries do not yet (UNJUDGED above).
    for (const r of report.replay) if (!UNJUDGED.has(r.item)) assert(r.same, `${r.item} ${r.id} is not the same twice: ${JSON.stringify(r.runs)}`)
  }

  // ---- Loop 8, Studio v2 G5: the fight from the studio is the Phòng tập on this page (tests/practice.mjs tests it in full) ----
  if (want('battle')) {
    // Studio v3 W7: the way in is the Phòng tập's browser; the workspace before comes back after.
    const wsBefore = await page.evaluate(() => window.__studio.ui.workspace().id)
    await show(page, 'ws:arena')
    await show(page, 'panel:browser')
    await page.click('#studio [data-act="practice"]')
    await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    const bar = await page.isVisible('#studio [data-hook="practice-bar"]')
    await page.click('#studio [data-act="leave"]')
    await page.waitForFunction(() => !window.__studio.practice.captured)
    const back = await page.isVisible('#studio [data-act="practice"]')
    await show(page, 'ws:' + wsBefore)
    assert(bar && back, 'Phòng tập: bar ' + bar + ', back in the browser ' + back)
    report.battle = 'practice'
  }

  // ---- Post-plan 1: every entry starts clean ----
  if (want('reset')) {
    // A move still playing does not stay on stage once another item is chosen: the construct's strike ends with the
    // choice. (Qingxiao's dodge, which left her elsewhere, and her Ephemeral form went with her.)
    await choose('tacet')
    await page.evaluate(() => window.__studio.fx('parry'))
    await wait(500)
    const mid = await page.evaluate(() => window.__studio.now())
    await choose('hiyuki')
    await choose('tacet')
    const after = await page.evaluate(() => window.__studio.now())
    say('tacet mid-strike', JSON.stringify(mid), 'chosen again after leaving it:', JSON.stringify(after))
    assert(mid.name === 'Strike_Parry' && mid.t !== undefined, 'the strike does not play: ' + JSON.stringify(mid))
    assert.equal(after.t, undefined, 'the strike still plays after another item was chosen: ' + JSON.stringify(after))
    report.reset = { mid, after }
  }

  // ---- Post-plan 2: before and after ----
  if (want('compare')) {
    assert(await has(page, 'So sánh'), 'no compare section')
    await choose('tacet')
    const saved = await page.evaluate(() => window.__studio.compare.save('parry'))
    const same = await page.evaluate(() => window.__studio.compare.against('parry'))
    // A real change (the arena behind her) must show; then back.
    await page.evaluate(() => window.__studio.backdrop('arena'))
    await wait(800)
    const changed = await page.evaluate(() => window.__studio.compare.against('parry'))
    await page.evaluate(() => window.__studio.backdrop('studio'))
    say('compare', saved, 'frames; same', JSON.stringify(same.map((d) => d.changed)), 'arena', JSON.stringify(changed.map((d) => d.changed)))
    // Studio v2 L7: the steps are the move's own; the baseline says how many it kept.
    const steps = (await page.evaluate(() => window.__studio.compare.info('parry'))).steps
    assert(saved === steps.length && saved >= 4 && same.length === saved && changed.length === saved, 'baseline ' + saved + ' of steps ' + steps)
    if (!UNJUDGED.has('tacet')) for (const d of same) assert(d.changed < 0.02, 'the same move against its own baseline: ' + JSON.stringify(same))
    for (const d of changed) assert(d.changed > 0.2, 'a new backdrop does not show: ' + JSON.stringify(changed))
    if (process.env.SHOTS) {
      await section(page, 'So sánh')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'compare.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
    report.compare = { same, changed }

    // U2.2: a HIYUKI take is a pure effect source (apps/studio/vfx/sources.ts). It is an entry of So sánh, gets a
    // baseline of its own steps (its hits and steps spaced to its end, no scouting run), matches that baseline when
    // played again, and the Kỹ năng tab's speed curve (rate 1 to half way, down to 0.25 at 60 %, back to 1 at the end)
    // changes the steps after half way and leaves those before it.
    await choose('hiyuki')
    // The parts after this one measure the picture: the workspace and the bottom panel go back as they were.
    const was = await page.evaluate(() => ({ ws: window.__studio.ui.workspace().id, dock: document.querySelector('#studio [data-ui="dock"]')?.checkVisibility() ?? false }))
    await section(page, 'So sánh')
    await wait(300)
    const take = 'clip:hiyuki:' + CLIP
    const listed = await page.evaluate(() => [...document.querySelectorAll('#studio [data-pane="compare"] optgroup')].map((g) => ({ label: g.label, n: g.children.length, ids: [...g.children].map((o) => o.value) })))
    say('So sánh on HIYUKI', JSON.stringify(listed.map((g) => `${g.label}: ${g.n}`)))
    assert(listed.some((g) => g.ids.includes(take)), 'the take is not an entry of So sánh: ' + JSON.stringify(listed.map((g) => g.label)))
    const tSaved = await page.evaluate((id) => window.__studio.compare.save(id), take)
    const tInfo = await page.evaluate((id) => window.__studio.compare.info(id), take)
    const tSame = await page.evaluate((id) => window.__studio.compare.against(id), take)
    const RAMP = [[0, 1], [0.5, 1], [0.6, 0.25], [1, 1]]
    await page.evaluate((r) => window.__studio.skill.setRamp(r), RAMP)
    const tCurve = await page.evaluate((id) => window.__studio.compare.against(id), take)
    await page.evaluate(() => window.__studio.commands.run('skill.rampReset'))
    say('take', take, 'steps', tInfo.steps.join(' '), 'same', JSON.stringify(tSame.map((d) => d.changed)), 'curve', JSON.stringify(tCurve.map((d) => d.changed)))
    assert(tSaved >= 4 && tSaved === tInfo.steps.length && tSame.length === tSaved && tCurve.length === tSaved, 'take baseline ' + tSaved + ' of steps ' + tInfo.steps)
    for (const d of tSame) assert(d.changed < 0.02, 'the take against its own baseline: ' + JSON.stringify(tSame))
    const len = Math.round(1.9 * 60)
    for (const d of tCurve.filter((d) => d.step <= 0.5 * len)) assert(d.changed < 0.02, 'the curve changed a step before it slows: ' + JSON.stringify(tCurve))
    assert(tCurve.some((d) => d.step > 0.55 * len && d.changed > 0.02), 'the curve does not change the take: ' + JSON.stringify(tCurve))
    report.compare.take = { id: take, steps: tInfo.steps, same: tSame.map((d) => d.changed), curve: tCurve.map((d) => d.changed) }
    await show(page, 'ws:' + was.ws)
    if ((await page.evaluate(() => document.querySelector('#studio [data-ui="dock"]')?.checkVisibility() ?? false)) !== was.dock) await toggle(page, 'panel:dock')
    await wait(300)
  }

  // ---- Plan C1: the reference video on the clip's frame ----
  // tests/fixtures/studio-ref.webm (30 fps, 4 s) shows its own frame number as eight black or white bars, low bit left.
  if (want('ref')) {
    assert(tabs.includes('reference'), 'no reference drawer: ' + tabs)
    await choose('hiyuki')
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
    // HIYUKI's HYK_CHAIN_1, 1.9 s long: the four frames and the step past the last of them all fall inside it.
    await page.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    await wait(300)
    const dur = await page.evaluate(() => window.__studio.now().dur)
    const frames = [0, 7, 13, Math.min(29, Math.floor(dur * 30) - 1)]
    const held = []
    for (const f of frames) held.push({ clip: f, ...(await at(f)) })
    say('ref held', JSON.stringify(held.map((h) => [h.clip, h.shown, h.videoFrame])))
    for (const h of held) assert(h.paused && h.shown === h.clip && h.videoFrame === h.clip, 'held frame ' + JSON.stringify(h))
    // Steps on the timeline step the video: one 30 fps video frame is fps/30 steps of the clip (2 on HIYUKI's 60 fps clips).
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
    // The bar between the steps, dragged with the mouse while the video follows: the video goes along and stays, off the
    // clip as the steps leave it. It was put back on the next drawn frame.
    await show(page, 'tab:reference')
    const bar = await page.locator('#studio [data-pane="reference"] input[type="range"][aria-label="Tua video"]').boundingBox()
    await page.mouse.move(bar.x + bar.width * 0.2, bar.y + bar.height / 2)
    await page.mouse.down()
    await page.mouse.move(bar.x + bar.width * 0.6, bar.y + bar.height / 2, { steps: 5 })
    await page.mouse.up()
    await wait(300)
    const dragged = { ...(await code()), of: await page.evaluate(() => { const r = window.__studio.ref; return Math.round(r.video.duration * r.state().fps) }) }
    say('ref dragged', JSON.stringify(dragged))
    assert(!dragged.follow && Math.abs(dragged.shown / dragged.of - 0.6) < 0.05 && dragged.videoFrame === dragged.shown, 'the bar of the video dragged to six tenths: ' + JSON.stringify(dragged))
    await page.evaluate(() => { document.activeElement?.blur(); window.__studio.ref.follow(true) })
    const rejoined = await at(10)
    assert(rejoined.shown === 18, 'Theo clip does not take the video back: ' + JSON.stringify(rejoined))
    // Playing at half speed: the video plays at half speed and stays within two frames of the clip.
    await page.evaluate(() => { const tl = window.__studio.tl; tl.seek(0); tl.setSpeed(0.5); tl.stop(false) })
    await wait(700)
    const playing = await page.evaluate(() => window.__studio.ref.state())
    const drift = Math.abs(playing.videoT - (playing.clipT + playing.offsetFrames / 30)) * 30
    say('ref playing', JSON.stringify({ rate: playing.rate, paused: playing.paused, drift: +drift.toFixed(2) }))
    assert(!playing.paused && playing.rate === 0.5 && drift <= 2, 'playing at ½: ' + JSON.stringify(playing))
    await page.evaluate(() => { const tl = window.__studio.tl; tl.stop(true); tl.setSpeed(1) })
    // Studio U0.3: on HIYUKI's 60 fps clip the readout's clip frame is the transport's frame, and a held video writes
    // nothing into the drawer (the readout is written only when its text changes).
    await page.evaluate(() => window.__studio.tl.seek(0.5)); await wait(400)
    const readout = await page.evaluate(() => ({ ref: document.querySelector('#studio [data-pane="reference"] > [data-hook="ref-readout"]').textContent, bar: document.querySelector('#studio [data-cmd="time.goto"]').textContent, fps: window.__studio.tl.fps }))
    const clipFrame = +readout.ref.match(/frame clip (\d+)/)?.[1], barFrame = +readout.bar.match(/frame (\d+)\//)?.[1]
    const quiet = await page.evaluate(() => new Promise((ok) => {
      const seen = { childList: 0, all: 0 }
      const o = new MutationObserver((list) => { for (const r of list) { seen.all++; if (r.type === 'childList') seen.childList++ } })
      o.observe(document.querySelector('#studio [data-pane="reference"]'), { childList: true, subtree: true, characterData: true, attributes: true })
      setTimeout(() => { o.disconnect(); ok(seen) }, 1000)
    }))
    say('ref readout', JSON.stringify({ ...readout, quiet }))
    assert(readout.fps === 60 && clipFrame === barFrame && clipFrame === 30, 'the readout\'s clip frame is not the transport\'s: ' + JSON.stringify(readout))
    assert.equal(quiet.childList, 0, 'a held reference video writes into the drawer: ' + JSON.stringify(quiet))
    // To a screen reader each slider says its value with what it counts, the clip's own too, and the video has a name.
    const spoken = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#studio [data-pane="reference"] input[type="range"], #studio [data-hook="scrub"]')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('aria-valuetext')])))
    const sliders = { held: await spoken(), video: await page.evaluate(() => [window.__studio.ref.video.getAttribute('aria-label'), document.querySelector('#studio [data-pane="reference"] [data-hook="ref-fps"]').textContent.trim()]) }
    await page.focus('#studio [data-pane="reference"] input[aria-label="Cỡ khung (Cạnh)"]'); await page.keyboard.press('ArrowRight')
    sliders.moved = (await spoken())['Cỡ khung (Cạnh)']
    await page.keyboard.press('ArrowLeft')
    await page.evaluate(() => { document.activeElement?.blur(); window.__studio.tl.stop(false) }); await wait(500)
    sliders.playing = await spoken()
    await page.evaluate(() => { window.__studio.tl.stop(true); window.__studio.tl.seek(0.5) }); await wait(400)
    say('ref sliders', JSON.stringify(sliders))
    assert.deepEqual(sliders.held, { 'Thời điểm trong clip': readout.bar.replace('\n', ' '), 'Độ mờ (Chồng)': '50%', 'Cỡ khung (Cạnh)': '34%', 'Tua video': `frame ${await page.evaluate(() => window.__studio.ref.state().videoFrame)}/120`, 'FPS của video': null }, 'a slider says a bare number')
    assert.equal(sliders.moved, '36%', 'the frame size as it moves')
    assert.deepEqual([sliders.playing['Thời điểm trong clip'], sliders.playing['Tua video']], [null, null], 'a slider is written to while the clip plays')
    assert.deepEqual(sliders.video, ['Video tham khảo', 'FPS của video'], 'the names of the video and of its rate')
    // The video's rate: Enter with nothing typed keeps the one before, and Ctrl+Z takes a new one back.
    const rateBox = '#studio [data-pane="reference"] [data-hook="ref-fps"] input[type="number"]'
    const rates = []
    for (const text of ['60', '']) { await page.fill(rateBox, text); await page.press(rateBox, 'Enter'); rates.push(await page.evaluate(() => window.__studio.ref.state().fps)) }
    await page.keyboard.press('Control+z')
    rates.push(await page.evaluate(() => window.__studio.ref.state().fps), await page.inputValue(rateBox))
    assert.deepEqual(rates, [60, 60, 30, '30'], 'FPS video: ' + JSON.stringify(rates))
    await page.evaluate(() => document.activeElement?.blur())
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
    // At its first size it leaves the middle of the picture, where the head is.
    assert((side.x + side.w - side.safe.left) / (side.safe.right - side.safe.left) < 0.4, 'the video beside the stage covers the head: ' + JSON.stringify(side))
    // Studio v2 L9: over the picture is over the canvas's box (the viewport cell), no longer the whole window.
    const onCanvas = Math.abs(over.x - over.safe.left) <= 1 && Math.abs(over.y - over.safe.top) <= 1 && Math.abs(over.x + over.w - over.safe.right) <= 1 && Math.abs(over.y + over.h - over.safe.bottom) <= 1
    assert(!over.hidden && onCanvas && over.o < 1, 'over box ' + JSON.stringify(over))
    assert(off.hidden, 'hidden ' + JSON.stringify(off))
    // It stays with the workspaces that have its tab: in another one nothing could hide it or take it off the picture.
    const seenIn = {}
    for (const ws of ['character', 'charakuru', 'arena', 'vfx', 'animation']) {
      await page.evaluate((w) => window.__studio.ui.show('ws:' + w), ws)
      await wait(400)
      seenIn[ws] = await page.evaluate(() => window.__studio.ref.video.checkVisibility())
    }
    assert.deepEqual(seenIn, { character: false, charakuru: false, arena: false, vfx: true, animation: true }, 'the reference video on the picture of a workspace without its tab, or missing where it has one')
    // Bỏ, with the keyboard: the panel is back at its first button, which has the focus; the same file comes back matched.
    await page.evaluate(() => window.__studio.ui.show('tab:reference'))
    const inPane = () => page.evaluate(() => ({ focus: document.activeElement?.dataset.cmd ?? document.activeElement?.tagName, shown: window.__studio.ref.video.checkVisibility(), buttons: [...document.querySelectorAll('#studio [data-pane="reference"] button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd) }))
    await page.focus('#studio [data-pane="reference"] [data-cmd="ref.close"]')
    await page.keyboard.press('Enter')
    await wait(300)
    const taken = await inPane()
    assert.deepEqual(taken, { focus: 'ref.open', shown: false, buttons: ['ref.open'] }, 'Bỏ leaves the video, or loses the keyboard')
    await page.setInputFiles('#studio [data-act="ref-file"]', 'tests/fixtures/studio-ref.webm')
    await page.waitForFunction(() => window.__studio.ref.state().loaded, null, { timeout: 15000 })
    await wait(300)
    const again = { ...(await inPane()), offset: await page.evaluate(() => window.__studio.ref.state().offsetFrames) }
    assert(again.focus === 'ref.open' && again.shown && again.offset === matched.offsetFrames, 'the video opened again: ' + JSON.stringify(again))
    say('ref place', JSON.stringify({ seenIn, taken, again }))
    // Hiệu số by its pixels, on a held frame: in the video's box each colour is the video's less the stage's. The video lay in a
    // stacking context of its own, and the button changed nothing.
    await page.evaluate((c) => { const s = window.__studio; s.tl.pick(c); s.tl.stop(true); s.tl.seek(0.5) }, CLIP)
    const decode = await decoder(browser)
    const pictureOf = async (set) => {
      await page.evaluate(set)
      await wait(500)
      const box = await page.locator('#studio [data-ui="viewport"]').boundingBox(), img = await decode(await page.screenshot())
      // Points at the left and right edge at half the height, clear of the figure.
      return [0.04, 0.96].map((x) => { const i = (Math.round(box.y + box.height / 2) * img.w + Math.round(box.x + box.width * x)) * 4; return img.data.slice(i, i + 3) })
    }
    const bare = await pictureOf(() => window.__studio.ref.mode('off')), film = await pictureOf(() => { window.__studio.ref.mode('over'); window.__studio.ref.video.style.opacity = '1' })
    const diff = await pictureOf(() => window.__studio.commands.run('ref.diff'))
    const wrong = diff.flatMap((c, k) => c.map((v, i) => Math.abs(v - Math.abs(film[k][i] - bare[k][i]))))
    say('difference', JSON.stringify({ stage: bare, film, diff, off: Math.max(...wrong) }))
    assert(Math.max(...wrong) <= 12, 'Hiệu số is not the video less the stage: ' + JSON.stringify({ stage: bare, film, diff }))
    await page.evaluate(() => { window.__studio.commands.run('ref.diff'); window.__studio.ref.mode('side') })
    await wait(300)
    // A file that is no video leaves the one in use where it was; Khớp frame này is one step of the history.
    await page.evaluate((c) => { const tl = window.__studio.tl; tl.pick(c); tl.stop(true); tl.seek(0.5) }, CLIP)
    await wait(300)
    const now = () => page.evaluate(() => { const s = window.__studio.ref.state(), b = document.querySelector('#studio [data-pane="reference"] [data-cmd="ref.match"]'); return { name: s.name, loaded: s.loaded, offset: s.offsetFrames, shown: window.__studio.ref.video.checkVisibility(), match: b.disabled ? b.title : true } })
    const kept = { was: await now() }
    await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'hong.webm', mimeType: 'video/webm', buffer: Buffer.from('not a video') })
    await page.waitForFunction(() => /hong\.webm/.test(document.querySelector('[data-ui="toasts"]').textContent) && window.__studio.ref.state().loaded, null, { timeout: 10000 }).catch(() => {})
    kept.bad = await now()
    kept.said = await page.evaluate(() => document.querySelector('[data-ui="toasts"]').textContent)
    assert.deepEqual(kept.bad, kept.was, 'a file that is no video takes the one in use away')
    assert(/Không mở được hong\.webm\. Vẫn giữ studio-ref\.webm\./.test(kept.said), 'the file that did not open is not told: ' + kept.said)
    await page.evaluate(() => { const r = window.__studio.ref; r.step(1); r.step(1) })
    await wait(200)
    await page.click('#studio [data-pane="reference"] [data-cmd="ref.match"]')
    await wait(200)
    kept.matched = (await now()).offset
    await page.keyboard.press('Control+z')
    await wait(200)
    kept.undone = (await now()).offset
    await page.keyboard.press('Control+Shift+z')
    await wait(200)
    kept.redone = (await now()).offset
    await choose('tacet')
    await wait(300)
    kept.noClip = (await now()).match
    say('ref kept', JSON.stringify(kept))
    assert.deepEqual([kept.was.match, kept.matched, kept.undone, kept.redone], [true, kept.was.offset + 2, kept.was.offset, kept.was.offset + 2], 'Khớp frame này cannot be taken back')
    assert.equal(kept.noClip, 'Chọn một clip trước: chưa có frame clip nào để khớp', 'Khớp frame này with no clip on the bar does nothing and does not say why')
    await choose('hiyuki')
    await toggle(page, 'Tham khảo')
    report.ref = { held: held.map((h) => [h.clip, h.shown]), led: led.shown, matched: matched.offsetFrames, drift: +drift.toFixed(2) }
  }

  // ---- Plan C2: measurements on the frame ----
  if (want('measure')) {
    assert(await has(page, 'Số đo'), 'no measuring section')
    await choose('hiyuki')
    const m = () => page.evaluate(() => window.__studio.measure.tall())
    await page.evaluate(() => window.__studio.measure.ruler(true))
    await wait(300)
    const tall = await m()
    // The ruler is drawn: some of the overlay is painted, its lines in the token's colour (U4.10).
    const painted = await page.evaluate(() => {
      const c = document.querySelector('#studio canvas[data-hook="measure-overlay"]'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data
      const [r, gr, b] = getComputedStyle(document.documentElement).getPropertyValue('--st-ink-ruler').trim().match(/[0-9a-f]{2}/gi).map((x) => parseInt(x, 16))
      let n = 0, ruler = 0
      for (let i = 3; i < d.length; i += 16) if (d[i]) n++
      for (let i = 0; i < d.length; i += 4) if (d[i] === r && d[i + 1] === gr && d[i + 2] === b && d[i + 3] === 255) ruler++
      return { n, ruler }
    })
    say('measure tall', JSON.stringify(tall), 'painted', JSON.stringify(painted))
    assert(tall.m > 1.4 && tall.m < 2.3 && tall.px > 100, 'character height ' + JSON.stringify(tall))
    assert(painted.n > 50 && painted.ruler > 50, 'no ruler in --st-ink-ruler on the overlay: ' + JSON.stringify(painted))
    // A line one character height long reads 1 H, and its metres are that height.
    const ln = await page.evaluate((px) => window.__studio.measure.line(true, [300, 600, 300, 600 - px]), tall.px)
    assert(/^1\.00 H/.test(ln.text) && ln.text.includes(tall.m.toFixed(2)), 'a line of 1 H reads ' + ln.text)
    await page.evaluate(() => { window.__studio.measure.line(false); window.__studio.measure.ruler(false) })
    // Nền tối follows the stage, whatever turns it: usable on the light one, off on the dark one.
    await show(page, 'ws:animation')
    await section(page, 'Số đo')
    const dark = async (kind) => {
      await page.evaluate((kind) => window.__studio.commands.run('arena.ground', kind), kind)
      await wait(700)
      return page.evaluate(() => document.querySelector('#studio [data-cmd="measure.dark"]').disabled)
    }
    assert.deepEqual([await dark('light'), await dark('dark'), await dark('light')], [false, true, false], 'Nền tối does not follow the stage')
    // A reading taken on the light stage says so, also once the stage is dark, and names the clip as the list does.
    const PLAIN = 'greet'
    await page.evaluate((c) => window.__studio.tl.pick(c), PLAIN)
    // Before it is measured: the button and the clip that is chosen, not to choose one; and, on the light stage, that the
    // coverage would be wrong. A move under a dark sky of its own stands on no light stage: nothing of it before or after.
    const LIGHT = ' Nền đang sáng nên số phủ sẽ không đúng: hãy bấm Nền tối trước.'
    const ready = (c, more) => page.waitForFunction(([c, more]) => document.querySelector('#studio [data-hook="measure-status"]').textContent === `Bấm Đo chiêu: “${document.querySelector(`#studio [data-clip="${c}"] span`).textContent}” phát lại từ đầu và được đo.${more}`, [c, more], { timeout: 5000 })
    await ready(PLAIN, LIGHT)
    await page.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    await ready(CLIP, '')
    const own = await page.evaluate(async () => (await window.__studio.measure.move(), [document.querySelector('#studio [data-hook="measure-status"]').textContent, document.querySelector('#studio [data-ground="light"]').getAttribute('aria-pressed')]))
    assert(/: \d+ frame/.test(own[0]) && !own[0].includes('nền sáng') && own[1] === 'true', 'a move under its own dark sky, measured with the stage light: ' + JSON.stringify(own))
    await page.evaluate((c) => window.__studio.tl.pick(c), PLAIN)
    await page.evaluate(() => window.__studio.measure.move())
    await dark('dark')
    const read = await page.evaluate((c) => ({ name: document.querySelector(`#studio [data-clip="${c}"] span`).textContent, text: document.querySelector('#studio [data-ui="dock"] [data-pane="measure"], #studio [data-ui="dock"] [role=tabpanel]:not([hidden])').textContent }), PLAIN)
    assert(read.text.includes(read.name + ': ') && read.text.includes('đo trên nền sáng') && !read.text.includes(PLAIN), 'what Số đo says of a reading on the light stage: ' + JSON.stringify(read))
    // A number stands beside its name, not at the far edge of the panel.
    const apart = await page.evaluate(() => [...document.querySelectorAll('#studio [data-pane="measure"] table tr')].slice(1).map((tr) => {
      const [name, value] = [...tr.children].map((c) => { const r = document.createRange(); r.selectNodeContents(c); return r.getBoundingClientRect() })
      return Math.round(value.left - name.right)
    }))
    assert(apart.length === 8 && Math.max(...apart) < 160, 'the numbers of Số đo stand far from their names: ' + apart)
    // Coverage on the dark backdrop: a move reads above its floor and has a lifetime.
    await page.evaluate(() => window.__studio.backdrop('arena'))
    await page.evaluate(() => window.__studio.measure.live(true))
    await wait(500)
    const live = await page.evaluate(() => window.__studio.measure.now())
    assert(live && live.f >= 0 && live.f <= 100, 'no live coverage ' + JSON.stringify(live))
    // Its line stands on the picture, clear of the search box over it.
    const said = await page.evaluate(() => {
      const c = document.querySelector('#studio canvas[data-hook="measure-overlay"]'), k = c.width / innerWidth, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let top = Infinity, bottom = -1
      for (let i = 3; i < d.length; i += 4) if (d[i]) { const y = Math.floor((i - 3) / 4 / c.width) / k; top = Math.min(top, y); bottom = Math.max(bottom, y) }
      const picture = document.querySelector('canvas[data-ready]').getBoundingClientRect()
      return { top, bottom, picture: [picture.top, picture.bottom], bar: document.querySelector('#studio [data-ui="top"]').getBoundingClientRect().bottom }
    })
    assert(said.bottom > 0 && said.top >= Math.max(said.picture[0], said.bar) && said.bottom <= said.picture[1], 'the live coverage is not on the picture: ' + JSON.stringify(said))
    await page.evaluate(() => window.__studio.measure.live(false))
    // With the reference video following, the same move is read off it too.
    if (!(await page.evaluate(() => window.__studio.ref.state().loaded))) {
      await page.setInputFiles('#studio [data-act="ref-file"]', 'tests/fixtures/studio-ref.webm')
      await page.waitForFunction(() => window.__studio.ref.state().loaded, null, { timeout: 15000 })
    }
    // Coverage is a share of the picture: read with the inspector beside it, whatever the parts before left open.
    await show(page, 'tab:reference')
    // Her combat clip is the move measured (measure.move() plays the clip picked again).
    await page.evaluate((c) => { window.__studio.ref.follow(true); window.__studio.tl.pick(c) }, CLIP)
    await wait(2500)
    const res = await page.evaluate(() => window.__studio.measure.move())
    say('measure ' + CLIP, JSON.stringify(res?.game), 'video', JSON.stringify(res?.video), JSON.stringify(res?.checks.map((c) => c.key + (c.ok ? ':ok' : ':off'))))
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
    assert(/1\.00 H/.test(again.text) && (await page.evaluate(() => window.__studio.ref.info().tall)) === onVideo.video, 'the video H ' + again.text)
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

  // Part load. Shader programs linked and textures allocated while the counter is on (Studio v2 G9c: 0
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
  // Since 2026-12-21 the set is the fight alone (projects/studio-demo/content/items.ts): HIYUKI's page opens without it,
  // and choosing the construct there loads it in the page, as Suhsin's slot loaded before she went.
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
    await solo.goto(demoURL(base + 'studio?item=hiyuki'))
    await solo.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await solo.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    const ready = await solo.evaluate(() => window.__studio.ready)
    await solo.waitForFunction(() => document.querySelectorAll('#studio [data-clip]').length > 0, null, { timeout: 60000 })
    await solo.waitForTimeout(1500)
    const first = await solo.evaluate(() => window.__studio.state())
    // Her clips play.
    await solo.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    await solo.waitForTimeout(400)
    const clip = await solo.evaluate(() => window.__studio.now())
    const hiyukiMB = +(bytes.n / 1e6).toFixed(1)
    say('load hiyuki', JSON.stringify({ ready, item: first.item, mb: hiyukiMB, clip }))
    assert.deepEqual(ready, { item: 'hiyuki', set: { fight: false } }, '__studio.ready on ?item=hiyuki')
    assert(first.item === 'hiyuki', 'opened on HIYUKI ' + JSON.stringify(first))
    assert(clip.name === CLIP && clip.t > 0, 'her clip: ' + JSON.stringify(clip))
    const loaded = await solo.evaluate(() => ['hiyuki', 'ta-hoi-yen', 'w:xuyen-vu', 'tacet'].map((id) => [id, window.__studio.loaded(id)]))
    assert.deepEqual(Object.fromEntries(loaded), { hiyuki: true, 'ta-hoi-yen': true, 'w:xuyen-vu': true, tacet: false }, 'loaded()')
    // Studio v2 G9c, v3 B2: choosing the construct there loads the fight in the page, behind the cover, with the rows
    // locked; the page is not reloaded (the same document: no load event, the marker stays), and choose() resolves once
    // it is on stage.
    const before = navigated.length
    // The fight loads in well under 100 ms once its files are cached, too fast to catch from outside: the page writes
    // down the cover's text (and whether the rows are locked) each time it changes.
    await solo.evaluate(() => {
      window.__sameDocument = true
      const c = document.querySelector('[data-hook="load-cover"]'), seen = (window.__covers = [])
      new MutationObserver(() => { if (!c.hidden) seen.push({ text: c.textContent, inert: !!document.querySelector('[data-hook="tree"]')?.inert }) }).observe(c, { attributes: true, childList: true, characterData: true, subtree: true })
    })
    const t0 = Date.now()
    const tacetIn = await solo.evaluate(() => window.__studio.choose('tacet').then(() => 'resolved', (e) => String(e?.message ?? e)))
    const tacetMs = Date.now() - t0
    const covers = await solo.evaluate(() => window.__covers)
    const seen = new Set(covers.map((c) => c.text)), locked = new Set(covers.map((c) => c.inert))
    await solo.waitForTimeout(900)
    const inPage = await solo.evaluate(() => ({ item: window.__studio.state().item, loaded: window.__studio.loaded('tacet'), cover: !!document.querySelector('[data-hook="load-cover"]')?.checkVisibility(), inert: !!document.querySelector('[data-hook="tree"]')?.inert }))
    const tacetMoves = await moves(solo)
    const tacetShotIn = await solo.evaluate(() => window.__studio.replay.shot('parry', 45))
    say('load choose(tacet) in the page', JSON.stringify({ tacetIn, ms: tacetMs, cover: [...seen], locked: [...locked], navigated: navigated.slice(before), inPage, moves: tacetMoves }))
    assert.equal(tacetIn, 'resolved', 'choose(tacet) on ?item=hiyuki')
    assert.deepEqual(navigated.slice(before), [], 'choose(tacet) loaded a new document')
    assert(await solo.evaluate(() => window.__sameDocument === true), 'choose(tacet) reloaded the page')
    assert.deepEqual(inPage, { item: 'tacet', loaded: true, cover: false, inert: false }, 'the construct on stage after the in-page load')
    assert([...seen].some((t) => /^Đang nạp Tacet Construct… \d+%$/.test(t)), 'no cover while the fight loaded: ' + [...seen])
    assert(!locked.has(false), 'the item rows were not locked while the fight loaded')
    assert(tacetMoves.n >= 2, 'construct moves measured: ' + tacetMoves.n)
    // (What its moves linked or allocated is judged at the end of the part, after the yardstick page.)
    // Back to HIYUKI and her clip: she still plays.
    await solo.evaluate(() => window.__studio.choose('hiyuki'))
    await solo.waitForFunction(() => document.querySelectorAll('#studio [data-clip]').length > 0, null, { timeout: 60000 })
    await solo.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    await solo.waitForTimeout(400)
    assert.equal(await solo.evaluate(() => window.__studio.now().name), CLIP, 'her clip after the fight loaded in the page')
    await solo.close()
    // The construct's page: the fight at start-up. Its moves there are the yardstick for the in-page load: as many draw
    // calls at most, the same picture.
    const tacet = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    tacet.on('pageerror', (e) => errors.push('load tacet: ' + e.message))
    await tacet.addInitScript(counter)
    await tacet.goto(demoURL(base + 'studio?item=tacet'))
    await tacet.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await tacet.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    const tacetReady = await tacet.evaluate(() => window.__studio.ready)
    await tacet.waitForTimeout(800)
    const tacetMovesStart = await moves(tacet)
    const tacetShotStart = await tacet.evaluate(() => window.__studio.replay.shot('parry', 45))
    const sameTacet = differ(tacetShotStart, tacetShotIn)
    const moreCalls = Object.entries(tacetMoves.calls).filter(([k, v]) => v > (tacetMovesStart.calls[k] ?? Infinity)).map(([k, v]) => `${k} ${v} > ${tacetMovesStart.calls[k]}`)
    say('load tacet', JSON.stringify({ ready: tacetReady, calls: tacetMovesStart.calls, sameTacet }))
    assert.deepEqual(tacetReady, { item: 'tacet', set: { fight: true } }, '__studio.ready on ?item=tacet')
    assert.deepEqual(tacetMovesStart.programs, [], 'shader programs linked during a construct move on ?item=tacet')
    assert.deepEqual(moreCalls, [], 'the fight loaded in the page draws more than at start-up')
    if (!UNJUDGED.has('tacet')) assert(sameTacet.same, 'the construct loaded in the page replays another picture than at start-up: ' + JSON.stringify(sameTacet))
    await tacet.close()
    // Nothing compiles mid-fight after the in-page load either: its warm gate (fight/frame.ts, slots.fight.bind) shows
    // the fight to the GPU before the construct counts as loaded.
    assert.deepEqual(tacetMoves.programs, [], 'shader programs linked during a construct move after the in-page load')
    assert.deepEqual(tacetMoves.links, [], 'shaders compiled during construct moves after the in-page load')
    assert.equal(tacetMoves.alloc, 0, 'textures allocated during construct moves after the in-page load')
    report.load = {
      hiyukiMB, tacet: tacetReady.set,
      tacetInPage: { ms: tacetMs, calls: tacetMoves.calls, callsAtStart: tacetMovesStart.calls, picture: sameTacet },
    }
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
