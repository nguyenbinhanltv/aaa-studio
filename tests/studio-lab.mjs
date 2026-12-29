// The studio's measuring tools (docs/roadmap.md): cost per move, rig inspector, motion lab, gameplay ticks,
// shader lab, replay, baselines, the reference video and the measures. On harbour, headless and muted; numbers go to
// <outDir>/studio-lab.json.
//   node tests/studio-lab.mjs [outDir] [part...]      (default dist; parts: perf rig motion ticks shader replay reset compare ref measure)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
// The moves are the crane's two, worked out from their second, so that a run is the same twice; the rig, the clips, the
// video and the ruler are the keeper's. What only a fight or an avatar of a project shows (a move under a sky of its own,
// takes as entries of So sánh, a set loaded in the page) is in the tests of Studio Demo.
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { show, toggle, section, has, drawers } from './lib/studio-page.mjs'
import { decoder } from './lib/stage-corners.mjs'
import { clipGlb, glb } from './lib/clip-glb.mjs'
import { riggedGlb, turned } from './lib/rigged-glb.mjs'
import { readGlb } from '../tools/studio/manifest.mjs'
import { sourceFile } from '../apps/api/registry.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** The figure of rigged-glb.mjs, lit from within, whose left arm swells and shrinks once in the clip "Bừng" (1.5 s): an effect
 *  as the coverage of a picture counts one, on a figure with a height to count it in. */
function glowing() {
  const file = riggedGlb((name) => 'mixamorig:' + name), at = new DataView(file.buffer).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + at))), bin = file.subarray(28 + at)
  const times = [0, 0.25, 0.6, 1, 1.5], sizes = [1, 1, 5, 1, 1], more = new Uint8Array(new Float32Array([...times, ...sizes.flatMap((x) => [x, x, x])]).buffer)
  const view = (byteOffset, byteLength) => json.bufferViews.push({ buffer: 0, byteOffset: bin.length + byteOffset, byteLength }) - 1
  const input = json.accessors.push({ bufferView: view(0, times.length * 4), componentType: 5126, count: times.length, type: 'SCALAR', min: [0], max: [1.5] }) - 1
  const output = json.accessors.push({ bufferView: view(times.length * 4, times.length * 12), componentType: 5126, count: times.length, type: 'VEC3' }) - 1
  json.animations = [{ name: 'Bừng', samplers: [{ input, output, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: json.nodes.findIndex((n) => n.name === 'mixamorig:leftUpperArm'), path: 'scale' } }] }]
  json.materials = json.materials.map(({ name }) => ({ name, emissiveFactor: [1, 1, 1], pbrMetallicRoughness: { baseColorFactor: [0, 0, 0, 1], roughnessFactor: 1 }, extensions: { KHR_materials_emissive_strength: { emissiveStrength: 20 } } }))
  json.extensionsUsed = ['KHR_materials_emissive_strength']
  json.buffers = [{ byteLength: bin.length + more.length }]
  return glb(json, new Uint8Array([...bin, ...more]))
}

/** The same figure on its two feet, 60 frames a second. In "slip" (1.5 s) the left foot is pushed 8 cm to the side from 0.5 s
 *  to 0.8 s, on the floor, and in "slip_early" within the first 0.1 s; in "two" there are two frames alone. "lean" holds the left
 *  leg out to the side, and "slip_straight" is "slip" with that leg held straight. The others go on for an hour, and are read
 *  on a computer slowed down, so that a measure of them takes its time. */
const LONG = 12
function stepping() {
  const every = (n, at) => ({ times: Array.from({ length: n }, (_, f) => f / 60), values: Array.from({ length: n }, (_, f) => at(f / 60)).flat() })
  const foot = (n, from, to) => [{ name: 'leftFoot.position', ...every(n, (t) => [0.08 * Math.min(1, Math.max(0, (t - from) / (to - from))), -0.4, 0]) }]
  const leg = (degrees) => [{ name: 'leftUpperLeg.quaternion', times: [0, 1.5], values: [...turned(2, degrees), ...turned(2, degrees)] }]
  const times = [0, 3600], values = [0, 0, 0, 1, 0, 0, 0, 1]
  const calm = ['hips', 'spine', 'chest', 'neck', 'head', ...['left', 'right'].flatMap((s) => ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((b) => s + b))].map((b) => ({ name: b + '.quaternion', times, values }))
  return riggedGlb((name) => 'mixamorig:' + name, [
    { name: 'slip', tracks: foot(91, 0.5, 0.8) },
    { name: 'slip_early', tracks: foot(91, 0, 0.1) },
    { name: 'two', tracks: foot(2, 0, 1) },
    { name: 'lean', tracks: leg(40) },
    { name: 'slip_straight', tracks: [...foot(91, 0.5, 0.8), ...leg(0)] },
    ...Array.from({ length: LONG }, (_, i) => ({ name: 'long_' + (i + 1), tracks: calm })),
  ])
}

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
  // __studio.ready settles once the first item is on stage (the parts choose the crane and the keeper).
  await page.goto(demoURL(base + 'studio?item=crane'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
  assert.equal(await page.evaluate(async () => (await window.__studio.ready).item), 'crane', '__studio.ready')
  await page.waitForTimeout(1500)
  const wait = (ms) => page.waitForTimeout(ms)
  const choose = async (id) => {
    await page.evaluate((id) => window.__studio.choose(id), id)
    await wait(900)
    // The keeper's file loads the first time the keeper is chosen; the clips are listed once it is in.
    if (id === 'keeper') await page.waitForFunction(() => document.querySelectorAll('#studio [data-clip]').length > 0, null, { timeout: 60000 })
  }
  // A clip of the keeper with the boathook (60 fps, 2 s, two hits).
  const CLIP = 'HBR_H2'
  const tabs = await drawers(page)

  // ---- Loop 2: cost per move ----
  if (want('perf')) {
    assert(await page.evaluate(() => window.__studio.ui.has('panel:dock')), 'no dock: ' + tabs)
    report.perf = {}
    for (const id of ['crane']) {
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
      // harbour warms nothing up: what only a move shows (the lamp, the dust, the sparks) links its programs in the first pass,
      // where the counter must see them, and never again. (A project that warms its shaders up links none: Studio Demo.)
      const linked = (list) => list.reduce((n, c) => n + c.programs, 0)
      assert(linked(first) > 0, `${id}: no shader program counted on the first pass`)
      assert.equal(linked(second), 0, `${id}: shader programs linked during a move on the second pass`)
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
    report.rig = {}
    for (const [id, asset] of [['keeper', 'public/assets/harbour/keeper.glb']]) {
      await choose(id)
      const info = await page.evaluate(() => window.__studio.rig.info())
      const seen = info.skeletons.map((s) => s.joints)
      say(id, JSON.stringify(info.skeletons), info.meshes.length, 'skins')
      assert(seen.length > 0, id + ': no skin found')
      // Every skeleton drawn comes from the model's own skins, with the same joint count.
      const has = readGlb(sourceFile('harbour', asset)).skins.map((s) => s.joints)
      for (const n of seen) assert(has.includes(n), `${id}: ${n} joints, the model has ${has}`)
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
      assert(morphed, id + ': no blendshape to hold')
      let held = null
      {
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
    await page.evaluate(() => { window.__studio.rig.skeleton(true); window.__studio.rig.wire?.(true) })
    await choose('crane')
    const none = await page.evaluate(() => [window.__studio.rig.info().skeletons.length, window.__studio.rig.added()])
    assert.deepEqual(none, [0, 0], 'what the rig inspector drew stays with an item that has no skeleton')
  }

  // ---- Loop 4: motion lab ----
  // U2.1: the lab measures the subject (apps/studio/subject.ts), the keeper's stand. Đo clip này on
  // the walk and the jog (posed with their travel): every frame, the travel, planted frames and foot-lock spans on each
  // foot. Khóa chân (Soi clip's foot markers) on the same clips held on the spot: spans on each foot and a carry (the
  // travel the spot leaves out) above 0.3 m/s.
  // HU15: nothing plays. Quét tất cả takes less than a tenth of the clips' length and gives the same numbers again, also on a
  // computer four times slower; a foot pushed 8 cm slides 8.0 cm, at the start of a clip too. The user's clip stands on its
  // frame meanwhile, and clip, frame, play and Tại chỗ are as before, also when Dừng ended it, which keeps the clips measured
  // so far. A clip attached from elsewhere is measured too; one that grows as it is played is not, and the buttons say why.
  // U2.8: with Tại chỗ off the jog leaves the spot, and the stage floor stays under it: the root never stands farther from the
  // floor than the grid's unfaded radius (3.85 m, apps/studio/stagekit/floor.ts).
  if (want('motion')) {
    assert(await has(page, 'Chuyển động'), 'no motion section')
    // An item that cannot be measured (a weapon has no clip, a model of boxes no feet): the two buttons are off and say why,
    // and Ctrl+K locks their commands with the same words.
    await show(page, 'ws:animation')
    const offs = {}
    await page.setInputFiles('#studio input[type=file][data-local]', { name: 'hop.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb()) })
    await page.waitForFunction(() => window.__studio.characters.local().length === 1, null, { timeout: 30000 })
    for (const id of ['w:boathook', 'local:1', 'keeper']) {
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
    for (const [id, why] of [['w:boathook', 'Mục này không có clip nào để đo'], ['local:1', 'Mục này không có bàn chân để đo']])
      for (const b of offs[id]) assert(b.off && b.why === why && b.locked && b.row.includes(why), `a measuring button of Chuyển động on ${id}: ` + JSON.stringify(b))
    assert(offs.keeper.every((b) => !b.off && !b.locked), 'the measuring buttons stay off on the keeper: ' + JSON.stringify(offs.keeper))
    // A weapon has no clip and no skeleton: the list says so in place of its search box, Soi clip shows no tool for
    // bones, feet or a clip from elsewhere, and Đo tất cả is off, for it has no move.
    const has1 = () => page.evaluate(() => {
      const seen = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility())
      return { list: seen('#studio [data-part="clips"] [data-hook="clip-without"]').map((e) => e.textContent), search: seen('#studio [data-part="clips"] input').length, facts: seen('#studio [data-ui="clip-facts"] p').map((e) => e.textContent), says: seen('#studio [data-hook="no-bones"]').length, tools: seen('#studio [data-pane="clip"] :is(button, select)').length, moves: window.__studio.commands.list().find((c) => c.id === 'perf.measureAll').enabled }
    })
    await show(page, 'tab:clip')
    await choose('w:boathook')
    await wait(600)
    const weapon = await has1()
    say('motion a weapon', JSON.stringify(weapon))
    assert.deepEqual(weapon, { list: ['Mục này không có clip nào.'], search: 0, facts: ['Mục này không có clip nào.'], says: 1, tools: 0, moves: false }, 'a weapon in Hoạt ảnh')
    await choose('keeper')
    await wait(1500)
    const back = await has1()
    assert(!back.list.length && back.search === 1 && !back.says && back.tools > 4, 'the tools do not come back with the keeper: ' + JSON.stringify(back))
    await section(page, 'Chuyển động')
    const subject = await page.evaluate(() => window.__studio.subject())
    say('motion subject', JSON.stringify(subject))
    assert.equal(subject.kind, 'stand', 'the keeper is not measured as a stand')
    assert(subject.feet?.length === 2 && subject.clips > 0, 'no feet or clips on the keeper: ' + JSON.stringify(subject))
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
        const m = (out[c + ' whole'] = await s.motion.record(c))
        out[c] = m && { frames: m.frames, seconds: m.seconds, travel: m.travel, carry: m.carry, feet: m.feet.map((f) => ({ planted: f.planted, spans: f.spans, skate: f.skate })) }
      }
      return out
    }, CLIPS)
    say('motion record', JSON.stringify(rec))
    const framesOf = await page.evaluate(() => Object.fromEntries(window.__studio.timeline.list().map((c) => [c.name, Math.round(c.dur * (c.fps ?? 60)) + 1])))
    for (const c of CLIPS) {
      const m = rec[c]
      assert.equal(m?.frames, framesOf[c], `the frames of ${c}: ` + JSON.stringify(m))
      assert(m.feet.every((f) => f.planted > 0 && f.spans > 0), `no foot-lock span on ${c}: ` + JSON.stringify(m))
      assert(Number.isFinite(m.carry), `carry on ${c}`)
    }
    // content/keeper.ts: the walk travels 1.1 m a second, the jog 2.2.
    for (const [c, speed] of [['walk', 1.1], ['jog', 2.2]]) assert(Math.abs(rec[c].travel - speed * rec[c].seconds) < 0.01, `the travel of the ${c}: ` + JSON.stringify(rec[c]))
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
    const spot = await page.evaluate(async (clips) => {
      const s = window.__studio, i = s.inspect, out = {}
      i.markers({ bones: [], feet: true })
      for (const c of clips) {
        i.play('keeper:' + c)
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
      assert(k.still && k.samples > 15, `Khóa chân on ${c}: ` + JSON.stringify(k))
      assert(k.spans.every((n) => n > 0), `no Khóa chân span on ${c}: ` + JSON.stringify(k))
      assert(k.carry > 0.3, `no carry on ${c} on the spot: ` + JSON.stringify(k))
    }
    // Quét tất cả, with the walk playing on the spot; what the page draws meanwhile is looked at in each frame.
    const stands = () => page.evaluate(() => {
      const s = window.__studio, hand = s.rig.bones().find((b) => /hand/i.test(b.name)), { name, t } = s.timeline.at()
      return { item: s.state().item, clip: name, t: +t?.toFixed(3), run: !s.tl.stopped, still: s.tl.still, hand: hand.getWorldPosition(hand.position.clone()).toArray().map((x) => +x.toFixed(3)) }
    })
    const scan = () => page.evaluate(async () => {
      const s = window.__studio, seen = new Set()
      let on = true
      const look = () => {
        if (s.tasks.list().length) seen.add(`${s.now().name} ${s.now().t?.toFixed(3)}`)
        if (on) requestAnimationFrame(look)
      }
      look()
      const at = performance.now(), out = await s.motion.scan(), ms = Math.round(performance.now() - at)
      on = false
      return { ms, out, seen: [...seen] }
    })
    await page.evaluate(() => { const s = window.__studio; s.tl.pick('walk'); s.tl.setStill(true); s.tl.seek(0.4); s.tl.stop(true) })
    await wait(300)
    const stood = await stands(), once = await scan()
    const length = await page.evaluate(() => window.__studio.timeline.list().reduce((n, c) => n + c.dur, 0))
    say('motion Quét tất cả', once.out.length, 'clips of', length.toFixed(1), 's in', once.ms, 'ms')
    assert.deepEqual(once.out.map((m) => [m.clip, m.frames]), Object.entries(framesOf), 'every clip, with every frame')
    assert(once.ms < length * 100, `Quét tất cả took ${once.ms} ms for ${length} s of clips`)
    assert.deepEqual(once.seen.filter((x) => x !== `${stood.clip} ${stood.t.toFixed(3)}`), [], 'another clip showed during Quét tất cả')
    assert.deepEqual(await stands(), stood, 'the held clip, its frame or the pose is not as before')
    for (const c of CLIPS) assert.deepEqual(once.out.find((m) => m.clip === c), rec[c + ' whole'], `${c} alone and among all`)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const slow = await scan()
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    assert.deepEqual(slow.out, once.out, 'other numbers on a slower computer')
    // One that plays goes on, with its travel.
    await page.evaluate(() => { const s = window.__studio; s.tl.setStill(false); s.tl.stop(false) })
    await wait(300)
    await scan()
    const goes = [await stands(), await wait(200), await stands()]
    assert(goes[0].clip === 'walk' && goes[0].run && !goes[0].still && goes[2].t !== goes[0].t, 'the walk does not go on after Quét tất cả: ' + JSON.stringify(goes))

    await page.evaluate(() => window.__studio.tl.setStill(true))

    // The project makes no sound for the clips that are read, though it does for one that plays.
    const heard = await page.evaluate(async () => {
      const s = window.__studio, proto = AudioBufferSourceNode.prototype, start = proto.start, rest = (ms) => new Promise((r) => setTimeout(r, ms)), out = []
      let n = 0
      proto.start = function (...a) { n++; return start.apply(this, a) }
      s.tl.pick('HBR_H2')
      s.tl.stop(false)
      await rest(1800)
      s.tl.stop(true)
      await rest(200)
      out.push(n > 0)
      n = 0
      await s.motion.scan()
      await s.motion.record('HBR_H2')
      out.push(n)
      proto.start = start
      return out
    })
    assert.deepEqual(heard, [true, 0], 'sounds as a clip plays, and sounds as the clips are read')
    // The hair hangs as it hung, and a walk that is in its second round goes on from there, with its travel.
    const round = await page.evaluate(async () => {
      const s = window.__studio, frame = () => new Promise((r) => requestAnimationFrame(r)), hair = s.rig.bones().filter((b) => /^hair/i.test(b.name))
      const now = () => ({ hair: hair.map((b) => b.quaternion.toArray()), root: s.subject().root.slice(), t: s.timeline.at().t }), out = []
      const spot = s.subject().root[2]
      // The walk travels 1.32 m a round.
      for (const [clip, on] of [['jog', () => s.timeline.at().t > 0.4], ['walk', () => s.subject().root[2] - spot > 1.6]]) {
        s.tl.pick(clip)
        s.tl.setStill(false)
        s.tl.stop(false)
        for (const until = performance.now() + 8000; !on(); await frame()) if (performance.now() > until) throw Error(`${clip} stands at ${JSON.stringify(s.timeline.at())}, ${s.subject().root}`)
        s.tl.stop(true)
        await frame()
        await frame()
        const was = now()
        await s.motion.scan()
        await frame()
        await frame()
        const is = now(), off = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])))
        out.push({ clip, gone: was.root[2] - spot, hair: Math.max(...was.hair.map((q, i) => off(q, is.hair[i]))), root: off(was.root, is.root), t: Math.abs(was.t - is.t), swung: Math.max(...was.hair.map((q) => Math.hypot(q[0], q[1], q[2]))) })
      }
      s.tl.setStill(true)
      return { joints: hair.length, out }
    })
    say('motion the hair and the round after a scan', JSON.stringify(round))
    assert(round.joints > 1 && round.out.every((x) => x.hair < 1e-4 && x.root < 1e-3 && x.t < 1e-3) && round.out[1].gone > 1.6, 'a scan leaves the hair or the round of a walk otherwise: ' + JSON.stringify(round))

    // A foot that is pushed a known way, a clip with too few frames, and clips of an hour.
    await page.setInputFiles('#studio input[type=file][data-local]', { name: 'steps.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(stepping()) })
    // It comes on stage by itself.
    await page.waitForFunction(() => { const s = window.__studio, all = s.characters.local(); return all.length === 2 && s.state().item === all[1].entry.id }, null, { timeout: 30000 })
    const steps = await page.evaluate(() => window.__studio.state().item)
    await wait(900)
    await page.evaluate(() => window.__studio.commands.run('motion.clear'))
    const pushed = await page.evaluate(async () => {
      const s = window.__studio, out = []
      for (const c of ['slip', 'slip_early']) out.push((await s.motion.record(c)).feet.map((f) => f.skate))
      return { out, two: await s.motion.record('two') }
    })
    say('motion a foot pushed 8 cm', JSON.stringify(pushed))
    assert.deepEqual(pushed.out, [[8, 0], [8, 0]], 'a foot pushed by 8 cm, in the middle and at the start')
    assert.equal(pushed.two, null)
    assert.match(await page.evaluate(() => [...document.querySelectorAll('[data-hook="toast"]')].map((t) => t.textContent).join()), /Không đo được two: clip có chưa tới ba frame/)
    // The same move out of a file, attached: it is measured in front of the figure's own, and stays attached on its frame. One
    // of the figure's own clips holds the left leg out, which the attached one holds straight: that is what is measured, and
    // seen, from its first frame on too.
    const given = await page.evaluate(async ([file, item]) => {
      const s = window.__studio, i = s.inspect, of = (id) => s.commands.list().find((c) => c.id === id).enabled, frame = () => new Promise((r) => requestAnimationFrame(r)), out = []
      const refs = await i.load(new File([Uint8Array.from(file)], 'more.glb')), foot = s.rig.bones().find((b) => /leftFoot$/i.test(b.name))
      const at = () => foot.getWorldPosition(foot.position.clone()).toArray()
      s.tl.pick('slip')
      s.tl.stop(true)
      s.tl.seek(0)
      await frame()
      const straight = at()
      for (const [own, name, t] of [['slip', 'slip', 0.3], ['lean', 'slip_straight', 0], ['lean', 'slip_straight', 0.3]]) {
        s.tl.pick(own)
        const ref = refs.find((c) => c.name === name), ok = i.attach(ref, item).ok
        s.tl.stop(true)
        s.tl.seek(t)
        await s.commands.run('motion.record')
        await frame()
        await frame()
        const { clip, frames, feet } = s.motion.results[0]
        out.push({ ok, clip: clip.startsWith('attach:'), frames, slides: feet.map((f) => f.skate), at: +s.timeline.at().t.toFixed(3), on: i.attached()?.id === ref.id, scan: of('motion.scanAll'), off: +Math.hypot(...at().map((x, k) => x - straight[k])).toFixed(3) })
        i.detach()
      }
      return { out, after: of('motion.scanAll') }
    }, [[...stepping()], steps])
    say('motion attached', JSON.stringify(given))
    assert.deepEqual(given, { out: [0.3, 0, 0.3].map((at) => ({ ok: true, clip: true, frames: 91, slides: [8, 0], at, on: true, scan: false, off: 0 })), after: true }, 'an attached clip')
    const cdp1 = await page.context().newCDPSession(page)
    await cdp1.send('Emulation.setCPUThrottlingRate', { rate: 8 })
    // Detached in the middle: what the figure goes on with is not measured under the attached clip's name.
    const cut = await page.evaluate(async ([file, item]) => {
      const s = window.__studio, i = s.inspect, n = s.motion.results.length, ref = (await i.load(new File([Uint8Array.from(file)], 'long.glb'))).find((c) => c.name === 'long_1')
      const ok = i.attach(ref, item).ok
      s.tl.stop(true)
      await new Promise((r) => setTimeout(r, 500))
      let ended = false
      const on = s.tl.current?.name, got = s.motion.record().finally(() => (ended = true))
      while (!s.tasks.list().length && !ended) await new Promise((r) => requestAnimationFrame(r))
      const early = ended
      i.detach()
      return { ok, on: !!on?.startsWith('attach:'), early, got: await got, rows: s.motion.results.length - n }
    }, [[...stepping()], steps])
    await cdp1.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await cdp1.detach()
    assert.deepEqual(cut, { ok: true, on: true, early: false, got: null, rows: 0 }, 'an attached clip that is detached while it is read')
    // Đo clip này on an hour shows a task that counts its frames; its Dừng ends it, with no row and no message.
    await page.evaluate(() => { const s = window.__studio; s.tl.pick('long_1'); s.tl.stop(true); s.tl.seek(3) })
    await section(page, 'Chuyển động')
    await wait(500)
    const rows = () => page.evaluate(() => window.__studio.motion.results.length)
    const had = await rows(), held = await stands()
    /** Press it, and look at the task once it counts; then Dừng. */
    const stop = async (cmd, from) => {
      await page.click(`#studio [data-ui="dock"] [data-cmd="${cmd}"]`)
      await page.waitForFunction((n) => window.__studio.tasks.list()[0]?.done >= n, from, { timeout: 20000, polling: 'raf' })
      const seen = await page.evaluate(() => {
        const s = window.__studio, [task] = s.tasks.list(), out = { ...task, bar: !!document.querySelector('#studio [data-hook="tasks"] [role=progressbar]')?.checkVisibility(), locked: ['motion.record', 'motion.scanAll'].map((id) => document.querySelector(`#studio [data-cmd="${id}"]`).getAttribute('aria-disabled')) }
        document.querySelector('#studio [data-hook="tasks"] [data-cmd="task.cancel"]').click()
        return out
      })
      const at = Date.now()
      await page.waitForFunction(() => !window.__studio.tasks.list().length, null, { polling: 'raf' })
      await wait(100)
      return { ...seen, ms: Date.now() - at, off: await page.evaluate((id) => document.querySelector(`#studio [data-cmd="${id}"]`).getAttribute('aria-disabled'), cmd), toast: await page.evaluate(() => [...document.querySelectorAll('[data-hook="toast"]')].map((t) => t.textContent).join()) }
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 })
    const one = await stop('motion.record', 1)
    say('motion a long clip', JSON.stringify(one))
    assert(one.label === 'Đo long 1' && one.kind === 'exclusive' && one.done < one.total && one.total === 108001, 'the task of Đo clip này: ' + JSON.stringify(one))
    assert(one.bar && one.locked.every((x) => x === 'true'), 'Đo clip này runs without its bar, or its buttons stay on: ' + JSON.stringify(one))
    assert(one.ms < 2000 && !one.off && !/long 1/.test(one.toast) && (await rows()) === had, 'Dừng on Đo clip này: ' + JSON.stringify(one))
    assert.deepEqual(await stands(), held, 'the clip held is not as before after Dừng')
    const many = await stop('motion.scanAll', 6)
    say('motion Quét tất cả, stopped', JSON.stringify(many))
    assert(many.label === 'Quét tất cả' && many.total === 5 + LONG && many.done < many.total && many.ms < 2000, 'Dừng on Quét tất cả: ' + JSON.stringify(many))
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    const kept = (await rows()) - had
    assert(kept >= 5 && kept < 4 + LONG, `Quét tất cả stopped after ${many.done} clips keeps ${kept}`)
    assert.deepEqual(await stands(), held, 'the clip held is not as before after Dừng on Quét tất cả')
    // Clips that grow as they are played: a scan leaves them out, and with one on the bar both buttons are off.
    const grows = await page.evaluate(async () => {
      const s = window.__studio
      for (const c of s.timeline.list()) c.open = c.name.startsWith('long_')
      s.tl.pick('slip')
      const read = (await s.motion.scan()).map((m) => m.clip)
      s.tl.pick('long_1')
      await new Promise((r) => setTimeout(r, 700))
      return { read, whys: ['motion.record', 'motion.scanAll'].map((id) => document.querySelector(`#studio [data-ui="dock"] [data-cmd="${id}"]`)).map((b) => b.disabled && b.title) }
    })
    // A figure without clips of its own: one that is attached to it can be measured.
    await page.setInputFiles('#studio input[type=file][data-local]', { name: 'bare.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(riggedGlb((name) => 'mixamorig:' + name, [])) })
    await page.waitForFunction(() => { const s = window.__studio, all = s.characters.local(); return all.length === 3 && s.state().item === all[2].entry.id && s.rig.bones().length }, null, { timeout: 30000 })
    const bare = await page.evaluate(async (file) => {
      const s = window.__studio, i = s.inspect, why = () => { const c = s.commands.list().find((c) => c.id === 'motion.record'); return c.enabled || c.why }, had = why()
      i.attach((await i.load(new File([Uint8Array.from(file)], 'more.glb'))).find((c) => c.name === 'slip'), s.state().item)
      const is = why()
      return { had, is, slides: (await s.motion.record())?.feet.map((f) => f.skate) }
    }, [...stepping()])
    say('motion a figure without clips', JSON.stringify(bare))
    assert.deepEqual([bare.had === true, bare.is, bare.slides], [false, true, [8, 0]], 'a clip attached to a figure without clips')
    assert.deepEqual(grows, { read: ['slip', 'slip_early', 'lean', 'slip_straight'], whys: Array(2).fill('Chọn clip khác trước: đo sẽ đưa clip này về đầu') }, 'clips that grow as they are played')
    await choose('keeper')

    const floor = await page.evaluate(async () => {
      const s = window.__studio, frame = () => new Promise((f) => requestAnimationFrame(f)), rows = []
      s.tl.pick('jog')
      s.tl.setStill(false)
      s.tl.stop(false)
      // Played on, round after round: the root goes on from one to the next.
      for (const t0 = performance.now(); performance.now() - t0 < 4000; ) {
        await frame()
        const o = s.subject()
        rows.push([Math.hypot(o.root[0] - o.floor[0], o.root[2] - o.floor[2]), o.root[2]])
      }
      s.tl.setStill(true)
      await frame(); await frame()
      const back = s.subject()
      return { far: Math.max(...rows.map((r) => r[0])), travel: Math.max(...rows.map((r) => r[1])) - Math.min(...rows.map((r) => r[1])), back: Math.hypot(back.root[0] - back.floor[0], back.root[2] - back.floor[2]) }
    })
    say('motion floor under the jog', JSON.stringify(floor))
    assert(floor.travel > 1.5, 'the jog with Tại chỗ off did not travel: ' + JSON.stringify(floor))
    assert(floor.far < Math.min(3.85, floor.travel / 2), 'the floor does not follow the jog: ' + JSON.stringify(floor))
    assert(floor.back < 0.5, 'the floor did not come back with Tại chỗ on: ' + JSON.stringify(floor))
    report.motion = { keeper: { subject, record: rec, spot, scan: once.ms, floor } }
  }

  // ---- Loop 5: gameplay ticks ----
  if (want('ticks')) {
    report.ticks = {}
    for (const id of ['keeper']) {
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
      assert(rows.length > 35, `${id}: ${rows.length} clips`)
      // The three moves with the boathook land, once, twice and once, and can be cut short; no clip here has hit-stops of its own.
      for (const r of rows) assert(r.stops === r.hits || r.stops === 0, `${id} ${r.name}: ${r.hits} hits, ${r.stops} stops`)
      const withHits = rows.filter((r) => r.hits).map((r) => r.name), withCancel = rows.filter((r) => r.cancel).map((r) => r.name)
      assert.deepEqual(rows.filter((r) => r.hits).map((r) => [r.name, r.hits]), [['HBR_H1', 1], ['HBR_H2', 2], ['HBR_A1', 1]], `${id}: hits`)
      assert.deepEqual(withCancel, withHits, `${id}: cancel posts on ${withCancel}`)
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
    // The keeper first: the materials of an item that is not on stage stay in the list, as hidden ones.
    await choose('keeper')
    await choose('crane')
    const fresh = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    await fresh.goto(demoURL(base + 'studio?item=keeper&ws=vfx'))
    await fresh.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
    await fresh.evaluate(async () => (await window.__studio.ready, window.__studio.ui.show('tab:shader')))
    // Nothing is held: the two buttons for held values are off. (What the picker says before a first scan is in the tests of
    // Studio Demo: a project with a shader to tune, as harbour, is looked through as it opens.)
    const start = await fresh.evaluate(() => ['shader.savePreset', 'shader.releaseAll'].map((c) => document.querySelector(`#studio [data-pane="shader"] [data-cmd="${c}"]`).disabled))
    assert.deepEqual(start, [true, true], 'the Shader tab with nothing held')
    // The list follows the picture: once a clip is held, it has what that frame shows, then what is hidden, nothing left out;
    // the tab opens on what shows, and one picked by hand stays. (Which one it opens on when an effect's life can be
    // scrubbed is in the tests of Studio Demo.)
    const opened = await fresh.evaluate(async () => {
      const s = window.__studio, pick = document.querySelector('#studio [data-hook="shader-material"]'), rest = (ms) => new Promise((r) => setTimeout(r, ms))
      const line = () => pick.closest('[data-pane]').querySelector('[aria-live]').textContent, listed = () => [...pick.querySelectorAll('optgroup')].map((g) => [...g.children].map((o) => o.value).sort())
      s.tl.pick('HBR_WAVE'); await rest(400)
      const running = [line(), listed().flat().length], was = pick.firstElementChild
      s.tl.stop(true)
      for (let i = 0; i < 100 && pick.firstElementChild === was; i++) await rest(50)
      const held = { line: line(), groups: listed(), at: pick.value }, all = s.shader.scan(), of = (on) => all.filter((e) => e.visible === on).map((e) => e.key).sort()
      const other = of(true).find((k) => k !== held.at)
      pick.value = other; pick.dispatchEvent(new Event('change', { bubbles: true }))
      s.shader.scan()
      return { running, held, shown: of(true), hidden: of(false), kept: pick.value === other }
    })
    assert.deepEqual([opened.running[0], opened.held.line], ['Hình đang chạy: dừng ở giữa chiêu để chỉnh shader của frame đó.', 'Đang xem shader của frame này.'], 'what the Shader tab says of the picture')
    assert.deepEqual(opened.held.groups, [opened.shown, opened.hidden], 'the list of the Shader tab is not what shows, then what is hidden')
    assert(opened.running[1] < opened.shown.length + opened.hidden.length, 'the held picture was not looked through: ' + JSON.stringify(opened))
    assert(opened.shown.includes(opened.held.at) && opened.hidden.some((k) => /crane_dust/.test(k)) && opened.kept, 'the material the Shader tab opens on: ' + JSON.stringify(opened))
    say('shader: a held clip shows', opened.shown.length, 'materials,', opened.hidden.length, 'hidden, opens on', opened.held.at)
    // Applied or deleted with the keyboard, a preset leaves the focus in the list: on itself, on the next one's button,
    // and after the last one on what follows the list.
    await fresh.evaluate(() => {
      const s = window.__studio.shader, key = document.querySelector('#studio [data-hook="shader-material"]').value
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
    // The crate has landed and the dust shows. By the move's own numbers and by frames drawn, never by a fixed time: a busy
    // computer draws a few frames in the time a free one draws forty.
    const dust = await page.evaluate(() => window.__studio.shader.scan().find((m) => /crane_dust/.test(m.key)).key)
    const midDrop = async () => {
      await page.evaluate(() => window.__studio.fx('drop'))
      await page.waitForFunction((k) => window.__studio.shader.scan().find((m) => m.key === k)?.visible && window.__studio.shader.value(k, 'fade') > 0.2, dust, { timeout: 30000 })
    }
    await page.evaluate(() => {
      window.__frames = (n = 12) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next() })
      window.__until = async (ok, ms = 20000) => { for (const t0 = performance.now(); !ok() && performance.now() - t0 < ms; ) await new Promise((r) => setTimeout(r, 50)) }
    })
    await midDrop()
    const list = await page.evaluate(() => window.__studio.shader.scan())
    const shown = list.filter((m) => m.visible)
    say('shader:', list.length, 'materials,', shown.length, 'visible')
    assert(shown.some((m) => m.key === dust) && list.some((m) => !m.visible), `shader: ${list.length} / ${shown.length}`)
    // A held number wins over the move's per-frame write (the dust fades on each frame of the drop, begun anew for it), and
    // a preset brings it back.
    const target = list.find((m) => m.key === dust)
    const uniform = target.uniforms.find((u) => u.name === 'fade')
    assert.equal(uniform?.kind, 'number', 'the fade of the dust: ' + JSON.stringify(target.uniforms))
    const r = await page.evaluate(async ([key, name]) => {
      const s = window.__studio.shader, tick = window.__frames
      window.__studio.fx('drop')
      await tick(3)
      const written = s.value(key, name)
      s.hold(key, name, 0.4321)
      await tick()
      const heldValue = s.value(key, name), playing = s.scan().find((m) => m.key === key).visible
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
      return { written, playing, heldValue, loaded, back, presets: s.presets(), held: s.held() }
    }, [target.key, uniform.name])
    assert(r.written === 0 && r.playing && Math.abs(r.heldValue - 0.4321) < 1e-6, 'held ' + JSON.stringify(r))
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
    // U2.4: stable keys. The drop plays on and ends, so materials show and hide between two scans: no key changes material.
    await midDrop()
    const toggled = await page.evaluate(async (dust) => {
      const s = window.__studio.shader
      const a = s.scan(), mats = new Map(a.map((e) => [e.key, s.material(e.key)]))
      const shownA = new Map(a.map((e) => [e.key, e.visible]))
      let b = a, changed = 0
      // The drop again each time it is over: what it shows and hides comes round.
      for (const t0 = performance.now(); !changed && performance.now() - t0 < 30000; ) {
        await window.__frames(12)
        b = s.scan()
        if (!b.find((e) => e.key === dust).visible) window.__studio.fx('drop')
        changed = b.filter((e) => shownA.has(e.key) && shownA.get(e.key) !== e.visible).length
      }
      const moved = b.filter((e) => mats.has(e.key) && s.material(e.key) !== mats.get(e.key)).map((e) => e.key)
      const legacyMoved = b.filter((e) => a.find((x) => x.key === e.key)?.legacy !== e.legacy).length
      return { changed, moved, legacyMoved, same: b.every((e) => e.key.startsWith('/')) && a.length === b.length }
    }, dust)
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
    await choose('crane')
    await midDrop()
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
    report.shader = { materials: list.length, visible: shown.length, tried: `${target.key}.${uniform.name}`, ...r }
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
    for (const [id, fx] of [['crane', 'raise'], ['crane', 'drop']]) {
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
    // Each entry starts from the same state (post-plan loops 5 and 6, docs/operations/verification.md).
    for (const r of report.replay) assert(r.same, `${r.item} ${r.id} is not the same twice: ${JSON.stringify(r.runs)}`)
  }

  // ---- Post-plan 1: every entry starts clean ----
  if (want('reset')) {
    // A move that plays again and again does not go on once another item is chosen, nor when its own item is back.
    await choose('crane')
    const dust = await page.evaluate(() => window.__studio.shader.scan().find((m) => /crane_dust/.test(m.key)).key)
    await show(page, 'VFX')
    await page.click('#studio [data-loop="raise"]')
    await wait(500)
    const seen = () => page.evaluate((k) => ({ looped: window.__studio.looped(), moves: window.__studio.shader.scan().find((m) => m.key === k).visible }), dust)
    const mid = await seen()
    await choose('keeper')
    await choose('crane')
    // Longer than the move and the rest between two rounds: another round would be under way at one of these looks.
    const after = []
    for (let i = 0; i < 8; i++) (await wait(400), after.push(await seen()))
    say('crane mid-raise', JSON.stringify(mid), 'chosen again after leaving it:', JSON.stringify(after))
    assert.deepEqual(mid, { looped: 'raise', moves: true }, 'the raise does not play: ' + JSON.stringify(mid))
    assert(after.every((a) => a.looped === null) && after.slice(4).every((a) => !a.moves), 'the raise still plays after another item was chosen: ' + JSON.stringify(after))
    report.reset = { mid, after: after.at(-1) }
  }

  // ---- Post-plan 2: before and after ----
  if (want('compare')) {
    assert(await has(page, 'So sánh'), 'no compare section')
    await choose('crane')
    const ground = (to) => page.evaluate((to) => window.__studio.commands.run('arena.ground', to), to)
    await ground('dark')
    await wait(800)
    const saved = await page.evaluate(() => window.__studio.compare.save('drop'))
    const same = await page.evaluate(() => window.__studio.compare.against('drop'))
    // A real change (the light stage behind it) must show; then back.
    await ground('light')
    await wait(800)
    const changed = await page.evaluate(() => window.__studio.compare.against('drop'))
    await ground('dark')
    await wait(800)
    say('compare', saved, 'frames; same', JSON.stringify(same.map((d) => d.changed)), 'light', JSON.stringify(changed.map((d) => d.changed)))
    // Studio v2 L7: the steps are the move's own; the baseline says how many it kept.
    const steps = (await page.evaluate(() => window.__studio.compare.info('drop'))).steps
    assert(saved === steps.length && saved >= 4 && same.length === saved && changed.length === saved, 'baseline ' + saved + ' of steps ' + steps)
    for (const d of same) assert(d.changed < 0.02, 'the same move against its own baseline: ' + JSON.stringify(same))
    for (const d of changed) assert(d.changed > 0.2, 'the light stage does not show: ' + JSON.stringify(changed))
    if (process.env.SHOTS) {
      await section(page, 'So sánh')
      await wait(300)
      await page.screenshot({ path: path.join(process.env.SHOTS, 'compare.jpg'), type: 'jpeg', quality: 80 })
      await toggle(page, 'panel:dock')
    }
    report.compare = { same, changed }

    // The Kỹ năng tab's speed curve (rate 1 for a fifth of the move, down to 0.25 at three tenths, back to 1 at the end) changes the
    // steps after that, leaves those before it, and is gone when it is put back.
    // The parts after this one measure the picture: the workspace and the bottom panel go back as they were.
    const was = await page.evaluate(() => ({ ws: window.__studio.ui.workspace().id, dock: document.querySelector('#studio [data-ui="dock"]')?.checkVisibility() ?? false }))
    await section(page, 'So sánh')
    await wait(300)
    const listed = await page.evaluate(() => [...document.querySelectorAll('#studio [data-pane="compare"] optgroup, #studio [data-pane="compare"] select')].flatMap((g) => [...g.querySelectorAll('option')].map((o) => o.value)))
    assert(['raise', 'drop'].every((id) => listed.includes(id)), 'the moves are not entries of So sánh: ' + listed)
    // The panel took room from the picture: a baseline of its own.
    assert.equal(await page.evaluate(() => window.__studio.compare.save('drop')), steps.length, 'the baseline with the panel open')
    await page.evaluate((r) => window.__studio.skill.setRamp(r), [[0, 1], [0.2, 1], [0.3, 0.25], [1, 1]])
    const curve = await page.evaluate(() => window.__studio.compare.against('drop')), at = Math.round(0.2 * 1.6 * 60)
    await page.evaluate(() => window.__studio.commands.run('skill.rampReset'))
    const back = await page.evaluate(() => window.__studio.compare.against('drop'))
    say('curve', 'steps', steps.join(' '), JSON.stringify(curve.map((d) => d.changed)))
    const before = curve.filter((d) => d.step <= at), after = curve.filter((d) => d.step > 1.5 * at)
    assert(before.length > 0 && before.every((d) => d.changed < 0.002), 'the curve changed a step before it slows: ' + JSON.stringify(curve))
    assert(after.length > 0 && after.every((d) => d.changed > 0.002), 'the curve does not change the move: ' + JSON.stringify(curve))
    assert(back.every((d) => d.changed < 0.002), 'the move does not go back after the curve: ' + JSON.stringify(back))
    report.compare.curve = curve.map((d) => [d.step, d.changed])
    // The divider goes where the hand is, with Shift too, and Esc leaves it there: it sets no value (apps/studio/ui/slider.ts).
    const divider = page.locator('#studio [data-hook="compare-view"] [data-act="split"]')
    await divider.scrollIntoViewIfNeeded()
    const over = await divider.boundingBox()
    await page.keyboard.down('Shift')
    await page.mouse.move(over.x + over.width * 0.5, over.y + over.height / 2)
    await page.mouse.down()
    await page.mouse.move(over.x + over.width * 0.8, over.y + over.height / 2, { steps: 3 })
    await page.keyboard.up('Shift')
    await page.keyboard.press('Escape')
    const parted = +(await divider.inputValue())
    await page.mouse.up()
    assert(Math.abs(parted - 80) <= 2, 'the divider dragged to eight tenths with Shift: ' + parted)
    await show(page, 'ws:' + was.ws)
    if ((await page.evaluate(() => document.querySelector('#studio [data-ui="dock"]')?.checkVisibility() ?? false)) !== was.dock) await toggle(page, 'panel:dock')
    await wait(300)
  }

  // ---- Plan C1: the reference video on the clip's frame ----
  // tests/fixtures/studio-ref.webm (30 fps, 4 s) shows its own frame number as eight black or white bars, low bit left.
  if (want('ref')) {
    assert(tabs.includes('reference'), 'no reference drawer: ' + tabs)
    await choose('keeper')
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
    // The keeper's HBR_H2, 2 s long: the four frames and the step past the last of them all fall inside it.
    await page.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    await wait(300)
    const dur = await page.evaluate(() => window.__studio.now().dur)
    const frames = [0, 7, 13, Math.min(29, Math.floor(dur * 30) - 1)]
    const held = []
    for (const f of frames) held.push({ clip: f, ...(await at(f)) })
    say('ref held', JSON.stringify(held.map((h) => [h.clip, h.shown, h.videoFrame])))
    for (const h of held) assert(h.paused && h.shown === h.clip && h.videoFrame === h.clip, 'held frame ' + JSON.stringify(h))
    // Steps on the timeline step the video: one 30 fps video frame is fps/30 steps of the clip (2 on a 60 fps clip).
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
    // clip as the steps leave it. It was put back on the next drawn frame. Shift and Esc are nothing to a bar that only goes to a place.
    await show(page, 'tab:reference')
    const bar = await page.locator('#studio [data-pane="reference"] input[type="range"][aria-label="Tua video"]').boundingBox()
    await page.keyboard.down('Shift')
    await page.mouse.move(bar.x + bar.width * 0.2, bar.y + bar.height / 2)
    await page.mouse.down()
    await page.mouse.move(bar.x + bar.width * 0.6, bar.y + bar.height / 2, { steps: 5 })
    await page.keyboard.up('Shift')
    await page.keyboard.press('Escape')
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
    // Studio U0.3: on a 60 fps clip the readout's clip frame is the transport's frame, and a held video writes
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
    for (const ws of ['character', 'charakuru', 'vfx', 'animation']) {
      await page.evaluate((w) => window.__studio.ui.show('ws:' + w), ws)
      await wait(400)
      seenIn[ws] = await page.evaluate(() => window.__studio.ref.video.checkVisibility())
    }
    assert.deepEqual(seenIn, { character: false, charakuru: false, vfx: true, animation: true }, 'the reference video on the picture of a workspace without its tab, or missing where it has one')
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
    await choose('crane')
    await wait(300)
    kept.noClip = (await now()).match
    say('ref kept', JSON.stringify(kept))
    assert.deepEqual([kept.was.match, kept.matched, kept.undone, kept.redone], [true, kept.was.offset + 2, kept.was.offset, kept.was.offset + 2], 'Khớp frame này cannot be taken back')
    assert.equal(kept.noClip, 'Chọn một clip trước: chưa có frame clip nào để khớp', 'Khớp frame này with no clip on the bar does nothing and does not say why')
    await choose('keeper')
    await toggle(page, 'Tham khảo')
    report.ref = { held: held.map((h) => [h.clip, h.shown]), led: led.shown, matched: matched.offsetFrames, drift: +drift.toFixed(2) }
  }

  // ---- Plan C2: measurements on the frame ----
  if (want('measure')) {
    assert(await has(page, 'Số đo'), 'no measuring section')
    await choose('keeper')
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
    const PLAIN = 'HBR_WAVE'
    await page.evaluate((c) => window.__studio.tl.pick(c), PLAIN)
    // Before it is measured: the button and the clip that is chosen, not to choose one; and, on the light stage, that the
    // coverage would be wrong. (A move under a dark sky of its own is in the tests of Studio Demo.)
    const LIGHT = ' Nền đang sáng nên số phủ sẽ không đúng: hãy bấm Nền tối trước.'
    const ready = (c, more) => page.waitForFunction(([c, more]) => document.querySelector('#studio [data-hook="measure-status"]').textContent === `Bấm Đo chiêu: “${document.querySelector(`#studio [data-clip="${c}"] span`).textContent}” phát lại từ đầu và được đo.${more}`, [c, more], { timeout: 5000 })
    await ready(PLAIN, LIGHT)
    await dark('dark')
    await ready(PLAIN, '')
    await dark('light')
    await ready(PLAIN, LIGHT)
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
    // A figure of light whose arm swells is the move measured (measure.move() plays the clip picked again).
    await page.setInputFiles('#studio input[type=file][data-local]', { name: 'sáng.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(glowing()) })
    await page.waitForFunction(() => window.__studio.now().name === 'Bừng' || document.querySelector('#studio [data-clip="Bừng"]'), null, { timeout: 30000 })
    await page.evaluate(() => { window.__studio.ref.follow(true); window.__studio.tl.pick('Bừng') })
    await wait(2500)
    const res = await page.evaluate(() => window.__studio.measure.move())
    say('measure Bừng', JSON.stringify(res?.game), 'video', JSON.stringify(res?.video), JSON.stringify(res?.checks.map((c) => c.key + (c.ok ? ':ok' : ':off'))))
    assert(res && res.game && res.game.samples > 20 && res.game.cover > 0.3 && res.game.life > 0, 'game reading ' + JSON.stringify(res))
    assert(res.game.coverH > 0, 'coverage in H² ' + JSON.stringify(res.game))
    assert(res.video && res.video.samples > 20 && res.video.white > 50 && res.checks.length === 5, 'video reading ' + JSON.stringify(res))
    // It has the stage while it reads: an agent's picture from four sides would turn the camera and hold the clip under it.
    const beside = await page.evaluate(async () => {
      const S = window.__studio, reads = S.measure.move(), jobs = S.tasks.list().map((x) => x.label)
      await new Promise((r) => setTimeout(r, 300))
      const agent = await S.agent({ does: 'picture', args: { round: [0, 90, 180, 270] } }).then(() => 'taken', (e) => e.message)
      return { jobs, agent, game: (await reads)?.game, left: S.tasks.list().length }
    })
    say('measure Bừng beside an agent', JSON.stringify(beside))
    assert(/^"Đo chiêu" is running in this window and has the stage/.test(beside.agent), 'an agent\'s picture while a move is measured: ' + beside.agent)
    assert.deepEqual([beside.jobs, beside.left], [['Đo chiêu'], 0], 'the job of Đo chiêu')
    assert(Math.abs(beside.game.life - res.game.life) < 0.15 && Math.abs(beside.game.cover - res.game.cover) < 0.15 * res.game.cover, 'the reading beside an agent: ' + JSON.stringify([res.game, beside.game]))
    // Begun while an agent looks closely from several sides: the figure is measured in the user's view.
    const after = await page.evaluate(async () => {
      const S = window.__studio, agent = S.agent({ does: 'picture', args: { round: [0, 90, 180, 270], camera: 'portrait' } }).then(() => 'taken', (e) => e.message)
      const own = S.measure.tall().px
      for (let i = 0; i < 300 && S.measure.tall().px < 1.5 * own; i++) await new Promise(requestAnimationFrame)
      return { near: S.measure.tall().px, game: (await S.measure.move())?.game, px: S.measure.tall().px, agent: await agent }
    })
    say('measure Bừng begun in an agent\'s picture', JSON.stringify(after))
    assert(after.near > 1.5 * after.px, 'the agent was not close: ' + JSON.stringify(after))
    assert(Math.abs(after.game.coverH - res.game.coverH) < 0.15 * res.game.coverH, 'coverage in H² from an agent\'s view: ' + JSON.stringify([res.game, after.game]))
    // Dừng, at once and in the middle: nothing is measured, and the numbers from before stand there.
    for (const after of [0, 400]) {
      const halted = await page.evaluate(async (after) => {
        const S = window.__studio, says = () => document.querySelector('#studio [data-pane="measure"]').textContent, was = says(), reads = S.measure.move()
        if (after) await new Promise((r) => setTimeout(r, after))
        const at = performance.now()
        S.tasks.cancel(S.tasks.list()[0].id)
        return { got: await reads, soon: performance.now() - at < 500, left: S.tasks.list().length, same: says() === was, off: S.commands.list().find((c) => c.id === 'measure.run').enabled === false }
      }, after)
      assert.deepEqual(halted, { got: null, soon: true, left: 0, same: true, off: false }, `Đo chiêu stopped after ${after} ms`)
    }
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
    await page.evaluate(() => { const s = window.__studio; s.measure.line(false); s.measure.ruler(false); s.ref.mode('off') })
    report.measure = { tall, game: res.game, video: res.video, checks: res.checks }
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
