// Studio v2: the stage's lights and the four workshops (docs/roadmap.md section 7), on a build, headless and muted. On harbour;
// what only Studio Demo has (three arenas, the layers of a fight, hit-stop) is in the tests of that package.
//   node tests/studio-workshops.mjs <buildDir> [part ...]     (or DIST=<buildDir>); parts: arena (A1), character (A2),
//                                                            inspect (A3), skill (A4), qa (A5).
//   BASE=<buildDir of the commit before>   arena also compares the w:boathook stand picture with that build's
//   SHOTS=<folder>                         keeps the arena pictures there too (they always go to <buildDir>)
// Numbers go to <buildDir>/studio-workshops.json.
//
// Part arena (A1): the Studio opens on the shared stage (Studio v3 N1, apps/studio/stagekit/; Lưới trung tính before), in
// its Sáng mode, on the keeper, whose stand shares the weapon stand's light (2.2 from the start). On the crane (no stand, the
// stand light at 0) the lights the renderer sees, by type, and renderer.info.programs stay the same through the weapon on
// the stand (w:boathook: the stand's light at 2.2, back to 0 on the crane), the dark ground and the old names of the
// stage: 0 programs linked. A project without a Phòng tập offers no test backdrop: no button, and the keys 1 2 3 and
// __studio.backdrop("arena") leave the shared stage where it is. __studio.backdrop("studio") opens it on its light ground.
// Draw calls of the empty stage (every other mesh hidden): 4 or fewer. The mode buttons are [data-ground="light"] and
// [data-ground="dark"] (Sáng, Tối) in the Cảnh layer. The rest of the stage is tests/studio-stagekit.mjs.
//
// Part character (A2): the book holds the keeper, the crane and the harbourmaster, all from the repo (and, since Studio v3
// W2, the weapon after them, tests/studio-character.mjs); the joints on stage are the file's.
// Once the rig has compiled its overlays (__studio.rig.ready()), the material modes, the skeleton, the sockets and the gaze
// link 0 programs, leave the lights as they were and leave __studio.characters.model() (meshes, triangles, material cards)
// and the GPU memory's scene geometries as they were (U0.1); after reset() the rig has added nothing. Sixty input events on a
// blendshape slider (the keeper's face) make 0 childList records in the inspector. /studio?item=keeper shows the keeper
// in the Character workspace. A GLB opened through the file
// field: a local entry with the file's triangle count and no request for it; after "Bỏ", the renderer's geometries and
// textures are back where they were. package.json has no Spine.
//
// Part inspect (A3): every clip of the keeper in __studio.inspect.clips() has its own fps; the table goes to the log. One
// frame forward on HBR_H1 moves exactly 1/60 s, on the 30 fps jog exactly 1/30 s. The jog on the
// spot, every frame stepped through with the bone and foot markers on: every frame sampled and the crosses drawn, foot-lock
// spans on each foot (U2.1: the markers read the character's stand through apps/studio/subject.ts) equal to
// __studio.motion.locks() of the same samples, and a carry above 0.3 m/s (the jog's travel the spot leaves out). The jog playing with bone and foot markers on: 0 childList records in the
// browser, the inspector and the dock over one second; dragging the scrub
// bar (five input events between frames) writes the frame box at most once per frame. A clip in a file with the keeper's
// bones, attached to the keeper: ok, the share of matched bones logged; the same clip on the crane (no skeleton): refused.
// After detach() the clip on the bar is the one before and __studio.tip() is within 0.001 m of it.
// With Lặp off an attached clip that ran out stands at its last frame with Chạy, and play.toggle plays it again.
// Undo after an attach detaches; the markers link 0 shader programs and change no light.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { sourceFile } from '../apps/api/registry.ts'
import { clipGlb, tracksGlb } from './lib/clip-glb.mjs'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { qaPart } from './lib/studio-workshops-qa.mjs' // Studio v2 A5: part qa, described in that file
import { skillPart } from './lib/studio-workshops-skill.mjs' // Studio v2 A4: part skill, described in that file

const usage = 'node tests/studio-workshops.mjs <buildDir> [arena] [character] [inspect] [skill] [qa]'
const outDir = buildDir(usage, true)
const PARTS = { arena, character, inspect, skill: () => skillPart({ open, base, report }), qa: () => qaPart({ open, base, report, outDir }) }
const parts = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PARTS)
for (const p of parts) if (!PARTS[p]) { console.error('unknown part ' + p + '; usage: ' + usage); process.exit(2) }
if (!fs.existsSync(path.join(outDir, 'index.html'))) { console.error('no build in ' + outDir); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const servers = []
const serve = async (dir, port) => {
  const s = await preview({ build: { outDir: dir }, preview: { host: '127.0.0.1', port, strictPort: true } })
  servers.push(s)
  return s.resolvedUrls.local[0]
}
const base = await serve(outDir, 14271)
const browser = await launch()
const errors = []
const report = {}
const jsonFile = path.join(outDir, 'studio-workshops.json')

async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  await page.goto(demoURL(url))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  // Studio v2 G9b: __studio.ready settles once the first item is on stage.
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  return page
}
/** Until the renderer has linked no shader program for `quiet` ms (at most `most` ms). */
async function settle(page, quiet = 1500, most = 20000) {
  await page.evaluate(async ([quiet, most]) => {
    const n = () => window.__studio.arena().programs
    const end = performance.now() + most
    let last = n(), since = performance.now()
    while (performance.now() < end && performance.now() - since < quiet) {
      await new Promise((f) => setTimeout(f, 100))
      if (n() !== last) { last = n(); since = performance.now() }
    }
  }, [quiet, most])
}
/** A clip of 2 s in a file of its own, at 30 frames a second, for the bones of harbour's figures: both arms go up and come down. */
const LIFT = (() => {
  const times = Array.from({ length: 61 }, (_, i) => i / 30), turn = (axis, angle) => times.flatMap((t) => {
    const half = (angle * Math.sin((Math.PI * t) / 2)) / 2
    return [0, 1, 2].map((i) => (i === axis ? Math.sin(half) : 0)).concat(Math.cos(half))
  })
  const track = (bone, axis, angle) => ({ name: bone + '.quaternion', times, values: turn(axis, angle) })
  return tracksGlb('lift', [track('Hips', 1, 0.3), track('Spine', 0, 0.2), track('Head', 1, 0.4), track('LeftUpperArm', 2, 1), track('RightUpperArm', 2, -1), track('LeftLowerArm', 1, 0.5), track('RightLowerArm', 1, -0.5)])
})()
const keep = (name, png) => {
  fs.writeFileSync(path.join(outDir, name), png)
  if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); fs.writeFileSync(path.join(process.env.SHOTS, name), png) }
}

// ---- Part arena (Studio v2 A1) ----
async function arena() {
  const r = (report.arena = {})
  const page = await open(base + 'studio')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const now = () => ev(() => window.__studio.arena())
  await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
  // The keeper, the first item, comes after the warm-up and links programs when first drawn: the baseline is taken once the
  // idle plays and the renderer has linked nothing more for 1.5 s.
  await page.waitForFunction(() => window.__studio.now().name === 'idle', null, { timeout: 60000 })
  await settle(page)
  const start = await now()
  r.start = start
  assert.equal(start.id, 'neutral-grid', 'the Studio does not open on the grid')
  assert.equal(start.ground, 'light')
  assert.equal(start.key, 'studio')
  assert.equal((await ev(() => window.__studio.state())).backdrop, 'studio')
  // Studio opens on the keeper (ITEMS[0]), whose stand's key is the stand light, at 2.2 meanwhile.
  assert.equal((await ev(() => window.__studio.state())).item, 'keeper', 'the Studio does not open on the first item')
  assert(Math.abs(start.levels.fill - 0.9) < 1e-3 && start.levels.stand === 2.2, 'lights at start: ' + JSON.stringify(start.levels))
  // The lights and programs that must stay the same are read on the crane, which stands on no stand (the stand light at 0).
  await ev(() => window.__studio.choose('crane'))
  await page.waitForFunction(() => window.__studio.state().item === 'crane', null, { timeout: 60000 })
  await settle(page)
  const first = await now()
  r.first = first
  assert.equal(first.levels.stand, 0, 'the stand light stays on without a stand: ' + JSON.stringify(first.levels))
  const lights = JSON.stringify(first.lights), programs = first.programs
  r.lights = first.lights
  r.programs = programs
  const same = (s, where) => {
    assert.equal(JSON.stringify(s.lights), lights, where + ': the lights changed ' + JSON.stringify(s.lights))
    assert.equal(s.programs, programs, where + ': ' + (s.programs - programs) + ' shader programs linked')
  }

  // No Phòng tập here, so no test backdrop: the keys leave the stage as it is, and no button offers one.
  r.keys = []
  for (const k of ['1', '2', '3']) {
    await ev(() => document.activeElement?.blur())
    await page.keyboard.press(k)
    await wait(300)
    const s = await now()
    r.keys.push({ key: k, id: s.id, fill: s.levels.fill, programs: s.programs })
    assert.equal(s.key, 'studio', 'key ' + k)
    same(s, 'key ' + k)
  }
  keep('arena-1.png', await page.screenshot())

  // The weapon stand: the rig's own light, nothing added.
  await show(page, 'ws:character')
  r.weapons = []
  for (const w of ['w:boathook']) {
    await ev((w) => window.__studio.choose(w), w)
    await wait(900)
    const s = await now(), stand = await ev(() => window.__studio.weapon())
    r.weapons.push({ item: w, visible: stand.visible, stand: s.levels.stand, programs: s.programs })
    assert(stand.visible, w + ' is not on the stand')
    assert.equal(s.levels.stand, 2.2, w + ': the stand light')
    same(s, w)
  }
  await ev(() => window.__studio.choose('crane'))
  await wait(900)
  assert.equal((await now()).levels.stand, 0, 'the stand light stays on without a weapon')
  same(await now(), 'back to the crane')

  // The dark ground in the Cảnh layer.
  await show(page, 'panel:scene')
  await wait(300)
  r.buttons = await ev(() => [...document.querySelectorAll('#studio [data-arena]')].filter((b) => b.checkVisibility()).length)
  assert.equal(r.buttons, 0, 'a test backdrop is offered without a Phòng tập')
  await page.click('#studio [data-ground="dark"]')
  await wait(400)
  let s = await now()
  assert.deepEqual([s.ground, s.key], ['dark', 'neutral-grid:dark'], 'the ground button')
  assert(await ev(() => document.documentElement.classList.contains('studio-dark')), 'html.studio-dark')
  same(s, 'dark ground')
  keep('arena-1-dark.png', await page.screenshot())
  await page.click('#studio [data-ground="light"]')
  await wait(300)
  assert.equal((await now()).ground, 'light')
  // Old names and the notes' keys.
  await ev(() => window.__studio.arena('neutral-grid:dark'))
  assert.equal((await now()).key, 'neutral-grid:dark', "the notes' key of the dark ground")
  await ev(() => window.__studio.backdrop('arena'))
  r.oldNames = { arena: (await now()).id }
  await ev(() => window.__studio.backdrop('studio'))
  s = await now()
  r.oldNames.studio = [s.id, s.ground]
  assert.deepEqual(r.oldNames, { arena: 'neutral-grid', studio: ['neutral-grid', 'light'] }, 'old names')
  same(s, 'old names')

  // Draw calls of the empty stage.
  r.draws = await ev(() => window.__studio.arena.draws())
  assert(r.draws > 0 && r.draws <= 4, 'draw calls: ' + r.draws)
  await ev(() => window.__studio.arena('neutral-grid'))
  await wait(400)
  same(await now(), 'the end')
  await page.close()

  // Before and after the light rig: w:boathook on the stand against the build before (changed <= 0.02).
  if (process.env.BASE) {
    const grab = async (url) => {
      const p = await open(url + 'studio?item=w:boathook')
      await p.waitForTimeout(3000)
      await p.evaluate(() => { for (const id of ['studio', 'hud']) document.getElementById(id).style.visibility = 'hidden' })
      await p.waitForTimeout(300)
      const png = await p.screenshot()
      await p.close()
      return png
    }
    const before = await grab(await serve(process.env.BASE, 14272)), after = await grab(base)
    keep('arena-stand-before.png', before)
    keep('arena-stand-after.png', after)
    const cmp = await browser.newPage()
    r.stand = await cmp.evaluate(async ([a, b]) => {
      const pixels = async (b64) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, img.width, img.height).data
      }
      const [x, y] = [await pixels(a), await pixels(b)]
      let changed = 0
      for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 8) changed++
      return { changed: +(changed / (x.length / 4)).toFixed(4) }
    }, [before.toString('base64'), after.toString('base64')])
    await cmp.close()
    assert(r.stand.changed <= 0.02, 'w:boathook on the stand changed: ' + JSON.stringify(r.stand))
  }
  console.log('arena', JSON.stringify(r))
}

// ---- Part character (Studio v2 A2) ----
async function character() {
  const r = (report.character = {})
  const { readGlb } = await import('../tools/studio/manifest.mjs')
  r.spineInPackage = fs.readFileSync('package.json', 'utf8').split('\n').filter((l) => /spine/i.test(l)).length
  assert.equal(r.spineInPackage, 0, 'package.json mentions Spine')

  const page = await open(base + 'studio')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  await ev(() => window.__studio.ui.show('ws:character'))
  await ev(() => window.__studio.ui.show('tab:book'))
  await wait(400)

  // The book.
  r.book = await ev(() => window.__studio.characters.list().map((e) => [e.id, e.origin, e.files[0]]))
  // Studio v3 W2: the weapons are in the book too, as equipment, after the characters and bosses.
  assert.deepEqual(r.book.map((e) => e[0]), ['keeper', 'crane', 'harbourmaster', 'w:boathook'], 'the book')
  assert(r.book.every((e) => e[1] === 'repo'), 'origin')
  r.panel = await ev(() => ({ spine: document.querySelector('#studio [data-hook="spine-note"]')?.value, readonly: document.querySelector('#studio [data-hook="spine-note"]')?.readOnly, from: document.querySelector('#studio [data-hook="skeleton-table"]')?.dataset.from, hint: document.querySelector('#studio [data-hook="item-hint"]')?.textContent }))
  assert(r.panel.readonly && /^Spine 4\.1/.test(r.panel.spine), 'the Spine notes ' + JSON.stringify(r.panel))
  // A build has no asset server: the table holds the scene's numbers.
  assert.equal(r.panel.from, 'scene', 'the asset table of a build')

  // Joints against the file, then the overlays: compiled once, no program after.
  await ev(() => window.__studio.ui.show('tab:rig'))
  const lightsOf = () => ev(() => JSON.stringify(window.__studio.arena().lights))
  const programs = () => ev(() => window.__studio.arena().programs)
  r.rigs = {}
  for (const [id, file] of [['keeper', 'public/assets/harbour/keeper.glb']]) {
    await ev((id) => window.__studio.choose(id), id)
    await page.waitForFunction(() => window.__studio.rig.info().skeletons.length, null, { timeout: 60000 })
    await wait(900)
    const info = await ev(() => window.__studio.rig.info())
    const joints = info.skeletons.map((s) => s.joints)
    const want = readGlb(sourceFile('harbour', file)).skins.map((s) => s.joints)
    assert(want.length && want.every((n) => joints.includes(n)), `${id}: ${joints} joints on stage, the file has ${want}`)
    await ev(() => window.__studio.rig.ready())
    await wait(300)
    const p0 = await programs(), l0 = await lightsOf()
    const base = await ev(() => window.__studio.perf.live())
    // U0.1: what Sổ nhân vật, Vật liệu and the GPU memory read of the model, which no Rig mode or helper may change.
    const book = () => ev(() => {
      const m = window.__studio.characters.model()
      return { meshes: m.meshes, triangles: m.triangles, materials: m.materials.map((x) => `${x.name}|${x.type}|${x.meshes}`).sort().join(), geometries: window.__studio.perf.memory().parts.sceneGeometries }
    })
    const b0 = await book()
    const steps = []
    const step = async (label, fn) => {
      await ev(fn)
      await wait(250)
      const p = await programs(), l = await lightsOf()
      steps.push([label, p - p0])
      assert.equal(p, p0, `${id} ${label}: ${p - p0} programs linked`)
      assert.equal(l, l0, `${id} ${label}: the lights changed`)
      assert.deepEqual(await book(), b0, `${id} ${label}: the model's numbers changed`)
    }
    let wire = null
    await step('wire', () => window.__studio.rig.mode('wire'))
    wire = await ev(() => window.__studio.perf.live())
    const hidden = await ev(() => window.__studio.rig.added())
    await step('weight', () => window.__studio.rig.mode('weight'))
    await step('segment', () => window.__studio.rig.mode('segment'))
    await step('base', () => window.__studio.rig.mode('base'))
    await step('skeleton on', () => window.__studio.rig.skeleton(true))
    await step('sockets on', () => window.__studio.rig.sockets(true))
    await step('gaze on', () => window.__studio.rig.gaze(true))
    const gaze = await ev(() => window.__studio.rig.gaze())
    assert(gaze && Number.isFinite(gaze.off), `${id}: no gaze reading ` + JSON.stringify(gaze))
    await step('wire again', () => window.__studio.rig.mode('wire'))
    await step('all off', () => { window.__studio.rig.skeleton(false); window.__studio.rig.sockets(false); window.__studio.rig.gaze(false); window.__studio.rig.mode('base') })
    await ev(() => { window.__studio.rig.skeleton(true); window.__studio.rig.mode('weight'); window.__studio.rig.reset() })
    const added = await ev(() => window.__studio.rig.added())
    assert.equal(added, 0, `${id}: ${added} objects left after reset()`)
    r.rigs[id] = { joints, want, programs: p0, steps, overlays: hidden, gaze, draws: { base: [base.calls, base.triangles], wire: [wire.calls, wire.triangles] } }
  }

  // A blendshape slider dragged (the keeper's face): 60 input events, 0 childList records in the inspector.
  await ev(() => window.__studio.choose('keeper'))
  await wait(900)
  await ev(() => window.__studio.ui.show('tab:rig'))
  await wait(300)
  r.slider = await ev(async () => {
    const box = document.querySelector('#st-inspector')
    const d = box.querySelector('[data-pane="rig"] details')
    d.open = true
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    const groups = [...d.querySelectorAll('[data-hook="rig-group"]')].map((g) => g.dataset.group)
    const input = d.querySelector('input[type=range]')
    const records = []
    const watch = new MutationObserver((list) => records.push(...list))
    watch.observe(box, { childList: true, subtree: true, characterData: true, attributes: true })
    for (let i = 0; i < 60; i++) {
      input.value = String((i % 20) / 20)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      if (i % 6 === 5) await new Promise((f) => requestAnimationFrame(f))
    }
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    watch.disconnect()
    const kinds = {}
    for (const m of records) kinds[m.type] = (kinds[m.type] || 0) + 1
    return { groups, shape: input.dataset.shape, kinds, out: input.nextElementSibling?.textContent }
  })
  assert.equal(r.slider.kinds.childList ?? 0, 0, 'childList records while a slider is dragged: ' + JSON.stringify(r.slider))
  assert(r.slider.groups.length >= 1, 'no blendshape groups')
  await ev(() => window.__studio.rig.reset())

  // A model from this machine, through the file field.
  const mine = path.join(temporary('studio-local-').path, 'crates.glb')
  fs.writeFileSync(mine, clipGlb({ boxes: 5 }))
  const tris = readGlb(mine).triangles
  assert.equal(tris, 60)
  await ev(() => window.__studio.ui.show('tab:book'))
  await wait(400)
  const mem = () => ev(() => { const l = window.__studio.perf.live(); return { geometries: l.geometries, textures: l.textures } })
  r.local = { before: await mem() }
  const asked = []
  const onRequest = (q) => asked.push(q.url())
  page.on('request', onRequest)
  await page.setInputFiles('#studio input[type=file][data-local]', mine)
  await page.waitForFunction(() => window.__studio.characters.local().length === 1, null, { timeout: 30000 })
  await wait(1200)
  page.off('request', onRequest)
  const m = (await ev(() => window.__studio.characters.local()))[0]
  r.local.model = m
  r.local.shown = await ev(() => window.__studio.state().item)
  r.local.during = await mem()
  r.local.requests = asked.filter((u) => u.includes('crates.glb'))
  assert.equal(m.entry.origin, 'local')
  assert.equal(m.stats.triangles, tris, `local triangles ${m.stats.triangles}, the file has ${tris}`)
  assert.equal(r.local.shown, m.entry.id, 'the local model is not on stage')
  assert.deepEqual(r.local.requests, [], 'requests for the file')
  assert.equal((await ev(() => window.__studio.characters.list())).length, r.book.length + 1, 'the local entry is not in the book')
  keep('character-local.png', await page.screenshot())
  await page.click(`#studio [data-hook="model-card"][data-id="${m.entry.id}"] [data-cmd="char.drop"]`)
  await wait(1200)
  r.local.after = await mem()
  r.local.left = await ev(() => [window.__studio.characters.local().length, window.__studio.state().item, !!document.querySelector('#studio [data-hook="tree-item"][data-item^="local:"]')])
  assert.deepEqual(r.local.after, r.local.before, 'GPU memory after Bỏ')
  assert.deepEqual(r.local.left, [0, 'keeper', false], 'after Bỏ')
  await page.close()

  // One item, from its link.
  const q = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  q.on('pageerror', (e) => errors.push('?item=keeper ' + e.message))
  await q.goto(demoURL(base + 'studio?item=keeper'))
  await q.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await q.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await q.evaluate(() => window.__studio.ready)
  await q.waitForFunction(() => window.__studio.now().name === 'idle', null, { timeout: 60000 })
  await q.evaluate(() => window.__studio.ui.show('ws:character'))
  await q.evaluate(() => window.__studio.ui.show('tab:rig'))
  await q.waitForTimeout(900)
  r.alone = await q.evaluate(() => ({ item: window.__studio.state().item, ws: document.documentElement.dataset.studioWs, entry: window.__studio.characters.entry()?.id, joints: window.__studio.rig.info().skeletons.map((s) => s.joints) }))
  assert.deepEqual([r.alone.item, r.alone.ws, r.alone.entry], ['keeper', 'character', 'keeper'], '?item=keeper ' + JSON.stringify(r.alone))
  assert.deepEqual(r.alone.joints, r.rigs.keeper.joints, '?item=keeper joints')
  await q.close()
  console.log('character', JSON.stringify(r))
}

// ---- Part inspect (Studio v2 A3) ----
async function inspect() {
  const r = (report.inspect = {})
  const page = await open(base + 'studio')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  await ev(() => window.__studio.ui.show('ws:animation'))
  // The keeper, the first item, lists the clips once the model is in.
  await page.waitForFunction(() => window.__studio.now().name === 'idle', null, { timeout: 60000 })
  await wait(400)
  // UX9: from the layout it opens with, at 1366x768, each tool is on screen after at most one real click.
  const seen = (pane) => ev((pane) => {
    const e = document.querySelector(`#studio section[data-pane="${pane}"]`), r = e?.getBoundingClientRect()
    return !!e?.checkVisibility() && r.height > 40 && r.top < innerHeight && r.left < innerWidth
  }, pane)
  r.tools = {}
  for (const [pane, tab] of [['clip', 'tab'], ['reference', 'tab'], ['motion', 'dock'], ['measure', 'dock']]) {
    let clicks = 0
    if (!(await seen(pane))) {
      const at = await ev((ui) => {
        // a tab, or its button in the status bar while the bottom panel is closed
        const b = [...document.querySelectorAll(`#studio [data-ui="${ui}"], #studio [data-hook="shortcuts"] button`)].find((e) => e.checkVisibility() && (e.dataset.ui || 'dock:' + e.dataset.tab) === ui), r = b?.getBoundingClientRect()
        return r && r.right <= innerWidth && r.bottom <= innerHeight ? [r.x + r.width / 2, r.y + r.height / 2] : null
      }, tab + ':' + pane)
      assert(at, pane + ': its tab is not on screen')
      await page.mouse.click(...at)
      await wait(300)
      clicks++
    }
    assert(await seen(pane), pane + ' does not show after one click')
    r.tools[pane] = clicks
    if (tab === 'dock') await ev(() => window.__studio.commands.run('panel.toggle', 'dock'))
    await wait(200)
  }
  assert.equal(r.tools.clip, 0, 'Soi clip is not the tab Hoạt ảnh opens on')
  await ev(() => window.__studio.ui.show('tab:clip'))
  r.about = await ev(() => ({ rows: [...document.querySelectorAll('#studio [data-clip] em')].map((e) => e.textContent), facts: document.querySelector('#studio [data-ui="clip-facts"] p').textContent, bones: document.querySelector('#studio section[data-pane="clip"] select').options.length }))
  assert(r.about.rows.length > 5 && r.about.rows.every((t) => /^\d+\.\d\d s$/.test(t)), 'clip rows: ' + r.about.rows.slice(0, 3))
  assert.match(r.about.facts, /^4\.00 s · 240 frame · 60 FPS$/)
  assert(r.about.bones > 20, 'the bone list is empty: ' + r.about.bones)
  console.log('tools: ' + JSON.stringify(r.tools) + ' · ' + r.about.facts)
  const table = (item) => ev(async (item) => {
    window.__studio.choose(item)
    await new Promise((f) => setTimeout(f, 900))
    await window.__studio.inspect.ready()
    return window.__studio.inspect.clips().filter((c) => c.source === 'game').map((c) => [c.name, c.fps, c.frames, +c.dur.toFixed(4)])
  }, item)

  // Each clip's own rate.
  r.clips = {}
  for (const item of ['keeper']) {
    const rows = (r.clips[item] = await table(item))
    console.log(`${item}: ${rows.length} clips (name fps frames seconds)`)
    for (const row of rows) console.log('  ' + row.join(' '))
    assert(rows.length > 0, item + ' has no clips')
    assert.deepEqual(rows.filter((c) => !c[1]).map((c) => c[0]), [], item + ': clips without fps')
    for (const [name, fps, frames, dur] of rows) assert.equal(frames, Math.round(dur * fps), `${item} ${name}: frames`)
  }

  // One frame forward: 1/60 s on HBR_H1, 1/30 s on the 30 fps jog.
  await ev(() => window.__studio.choose('keeper'))
  await page.waitForFunction(() => window.__studio.now().name, null, { timeout: 60000 })
  await wait(900)
  const stepOf = (id) => ev(async (id) => {
    const i = window.__studio.inspect
    if (!i.play(id)) return null
    i.pause()
    const raf = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    await raf()
    i.frame(10)
    await raf()
    const t0 = window.__studio.now().t
    i.frame(i.frame() + 1)
    const t1 = window.__studio.now().t
    await window.__studio.commands.run('time.forward')
    const t2 = window.__studio.now().t
    return { fps: window.__studio.tl.fps, frame: i.frame(), byFrame: t1 - t0, byKey: t2 - t1 }
  }, id)
  r.step = { HBR_H1: await stepOf('keeper:HBR_H1') }
  const s1 = r.step.HBR_H1
  assert(s1 && s1.fps === 60, 'HBR_H1 is not at 60 fps: ' + JSON.stringify(s1))
  assert(Math.abs(s1.byFrame - 1 / 60) < 1e-9 && Math.abs(s1.byKey - 1 / 60) < 1e-9, 'HBR_H1 frame step: ' + JSON.stringify(s1))
  r.step.thirty = { item: 'keeper', ...(await stepOf('keeper:jog')) }
  assert(r.step.thirty.fps === 30 && Math.abs(r.step.thirty.byFrame - 1 / 30) < 1e-9 && Math.abs(r.step.thirty.byKey - 1 / 30) < 1e-9, '30 fps frame step: ' + JSON.stringify(r.step.thirty))

  // The jog on the spot, every frame: each one sampled, the bone markers drawn.
  const BONES = ['LeftHand', 'RightHand', 'Head']
  await ev(() => window.__studio.choose('keeper'))
  await wait(900)
  // The jog on the spot before the markers: what the clip or the rig links is not theirs.
  await ev(async () => {
    const s = window.__studio
    s.inspect.play('keeper:jog')
    if (!s.tl.still) await s.commands.run('play.still')
  })
  // The rig's overlays compile when the markers first read the keeper's bones (apps/studio/rig.ts): before the baseline.
  await ev(() => window.__studio.rig.ready())
  await settle(page)
  const p0 = await ev(() => window.__studio.arena().programs), l0 = await ev(() => JSON.stringify(window.__studio.arena().lights))
  r.walk = await ev(async (bones) => {
    const s = window.__studio, i = s.inspect
    i.markers({ bones, feet: true })
    const samples = await i.bake()
    return { samples: samples.length, still: s.tl.still, frames: Math.round(s.tl.current.dur * s.tl.fps), bones: samples.every((x) => x.bones?.length === bones.length), locks: i.locks(), motion: s.motion.locks(samples).map((l) => l.length), carry: s.motion.carry(samples), drawn: i.drawn(), lane: document.querySelectorAll('#studio [data-hook="lane-mark"][data-kind="lock"]').length, rows: document.querySelectorAll('#studio [data-table="footlocks"] tbody tr:not([data-hook="table-empty"])').length }
  }, BONES)
  console.log('walk', JSON.stringify(r.walk))
  assert(r.walk.still, 'the jog is not on the spot')
  assert(r.walk.samples >= r.walk.frames, `the jog sampled ${r.walk.samples} of ${r.walk.frames} frames`)
  assert(r.walk.bones, 'a sample without its three bones')
  assert(Array.isArray(r.walk.locks), 'the markers never held every frame of the jog')
  const spans = r.walk.locks.flat().length
  assert(r.walk.locks.every((l) => l.length > 0), 'no foot-lock span on a foot of the jog: ' + JSON.stringify(r.walk.locks.map((l) => l.length)))
  assert.deepEqual(r.walk.locks.map((l) => l.length), r.walk.motion, 'the markers and the motion lab count other spans')
  assert(r.walk.carry > 0.3, 'no carry on the jog on the spot: ' + r.walk.carry)
  assert.equal(r.walk.lane, spans, 'the Khóa chân lane')
  assert.equal(r.walk.rows, spans, 'the foot-lock table')
  assert(r.walk.drawn.visible && r.walk.drawn.vertices > 0 && r.walk.drawn.frames >= r.walk.frames, 'no markers drawn ' + JSON.stringify(r.walk.drawn))

  // Playing with every marker on: no node added or removed in the panels; the frame box once per frame at most.
  r.playing = await ev(async (bones) => {
    const s = window.__studio, i = s.inspect
    i.markers({ bones, feet: true })
    await s.ui.show('dock:timeline')
    i.play('keeper:jog', { loop: true })
    // Until every frame of the clip has been drawn once (a busy machine skips some in a round): the markers fill, and
    // the lane and the table are written once.
    const until = performance.now() + 20000
    while (!i.locks() && performance.now() < until) await new Promise((f) => setTimeout(f, 100))
    await new Promise((f) => setTimeout(f, 300))
    const boxes = ['#st-browser', '#st-inspector', '#st-dock'].map((q) => document.querySelector(q))
    const kinds = {}, where = []
    const name = (n) => n.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ').join('.') : '') + (n.dataset?.pane ? `[${n.dataset.pane}]` : '') : n.nodeName
    const watch = new MutationObserver((list) => { for (const m of list) { kinds[m.type] = (kinds[m.type] || 0) + 1; if (m.type === 'childList' && where.length < 6) where.push(name(m.target) + ' < ' + name(m.target.parentElement ?? m.target) + ' < ' + name(m.target.closest('[data-pane]') ?? m.target)) } })
    for (const b of boxes) watch.observe(b, { childList: true, subtree: true, attributes: true, characterData: true })
    await new Promise((f) => setTimeout(f, 1000))
    watch.disconnect()
    return { kinds, where, drawn: i.drawn(), bones: i.markers().bones, whole: !!i.locks(), still: s.tl.still, loop: s.tl.loop }
  }, BONES)
  console.log('playing', JSON.stringify(r.playing))
  assert.equal(r.playing.kinds.childList ?? 0, 0, 'childList records in the panels while playing with markers: ' + JSON.stringify(r.playing))
  assert(r.playing.whole, 'every frame of the jog was never drawn while it played')
  assert(r.playing.drawn.visible && r.playing.bones.length >= 3, 'bone markers ' + JSON.stringify(r.playing))
  r.scrub = await ev(async () => {
    const s = window.__studio
    s.inspect.pause()
    const input = document.querySelector('#studio [data-hook="scrub"]')
    const box = document.querySelector('#studio [data-cmd="time.goto"]')
    // Each write of the box, stamped with the frame it was made in (document.timeline's time is the frame's).
    const stamps = new Map()
    const note = (list) => { const at = document.timeline.currentTime; stamps.set(at, (stamps.get(at) || 0) + list.length) }
    const watch = new MutationObserver(note)
    watch.observe(box, { childList: true, subtree: true, characterData: true })
    const max = Number(input.max)
    for (let k = 0; k < 20; k++) {
      await new Promise((f) => requestAnimationFrame(f))
      for (let j = 0; j < 5; j++) {
        input.value = String(((k * 5 + j) / 100) * max)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    note(watch.takeRecords())
    watch.disconnect()
    const per = [...stamps.values()].filter((n) => n > 0)
    return { frames: per.length, writes: per.reduce((a, b) => a + b, 0), most: Math.max(0, ...per), text: box.textContent }
  })
  console.log('scrub', JSON.stringify(r.scrub))
  assert(r.scrub.most <= 1, 'the frame box was written more than once in a frame: ' + JSON.stringify(r.scrub))
  assert(r.scrub.writes >= 10, 'the frame box did not follow the scrub bar: ' + JSON.stringify(r.scrub))
  await ev(() => window.__studio.inspect.markers({ bones: [], feet: false }))
  await wait(300)
  r.markers = { programs: (await ev(() => window.__studio.arena().programs)) - p0, lights: (await ev(() => JSON.stringify(window.__studio.arena().lights))) === l0 }
  assert.deepEqual(r.markers, { programs: 0, lights: true }, 'markers: programs linked or lights changed')

  // Quick attach: a clip in a file of its own, on the keeper; refused on the crane, which has no skeleton.
  await ev(() => window.__studio.choose('keeper'))
  await wait(1200)
  r.attach = await ev(async (file) => {
    const s = window.__studio, i = s.inspect
    const raf = (n = 2) => new Promise((f) => { const go = () => (--n < 0 ? f() : requestAnimationFrame(go)); go() })
    // The drawn body's right hand.
    const hand = () => { const b = s.rig.bones().find((b) => b.name === 'RightHand'); b.updateWorldMatrix(true, false); return [b.matrixWorld.elements[12], b.matrixWorld.elements[13], b.matrixWorld.elements[14]] }
    i.play('keeper:HBR_H1')
    i.pause()
    i.frame(12)
    await raf(6)
    const before = { name: s.now().name, t: s.now().t, tip: s.tip(), hand: hand() }
    const [lift] = await i.load(new File([Uint8Array.from(file)], 'lift.glb'))
    const ok = i.attach(lift, 'keeper')
    await raf(6)
    const during = { name: s.now().name, rate: s.tl.stopped, tip: s.tip(), hand: hand(), attached: i.attached()?.id }
    s.history.undo()
    await raf(6)
    const undone = { attached: i.attached(), name: s.now().name }
    s.history.redo()
    await raf(4)
    const redone = i.attached()?.id
    i.detach()
    await raf(8)
    const after = { name: s.now().name, t: s.now().t, tip: s.tip(), hand: hand() }
    await s.choose('crane')
    await raf(8)
    const onCrane = s.now().name
    const no = i.attach(lift, 'crane')
    await raf(2)
    return { before, ok, during, undone, redone, after, refused: no, attachedAfterRefusal: i.attached(), nameBeforeRefusal: onCrane, nameAfterRefusal: s.now().name }
  }, [...LIFT])
  const a = r.attach
  const off = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))
  a.tipOff = off(a.before.tip, a.after.tip)
  a.moved = off(a.before.hand, a.during.hand)
  a.handOff = off(a.before.hand, a.after.hand)
  console.log('attach', JSON.stringify({ ok: a.ok, share: a.ok.matched + '/' + a.ok.total, refused: a.refused, before: a.before.name, after: a.after.name, tipOff: a.tipOff, handMoved: a.moved, handOff: a.handOff }))
  assert(a.ok.ok && a.ok.root && a.ok.matched / a.ok.total >= 0.9, 'the clip on the keeper: ' + JSON.stringify(a.ok))
  assert(a.during.name.startsWith('attach:') && a.during.attached, 'the attached clip is not on the bar: ' + JSON.stringify(a.during))
  assert(a.moved > 0.01, 'the attached clip does not move the drawn body: the right hand moved ' + a.moved + ' m')
  assert.equal(a.undone.attached, null, 'undo does not detach')
  assert.equal(a.undone.name, a.before.name, 'undo does not give the clip back')
  assert(a.redone, 'redo does not attach again')
  assert.equal(a.after.name, a.before.name, 'after detach(): the clip on the bar')
  assert(a.tipOff < 0.001, 'after detach(): tip() moved ' + a.tipOff + ' m')
  assert(a.handOff < 0.001, 'after detach(): the drawn right hand moved ' + a.handOff + ' m')
  assert(!a.refused.ok && a.refused.reason, 'a clip on the crane was not refused: ' + JSON.stringify(a.refused))
  assert.equal(a.attachedAfterRefusal, null, 'a refused clip is attached')
  // With Lặp off an attached clip that runs out ends as the item's own clips do: its last frame, Chạy, Space from the start.
  r.attachEnd = await ev(async () => {
    const s = window.__studio, i = s.inspect, wait = (ms) => new Promise((d) => setTimeout(d, ms)), out = {}
    await s.choose('keeper'); await wait(400)
    const ref = i.clips().filter((c) => c.source === 'file').sort((x, y) => x.dur - y.dur)[0]
    const bar = () => ({ button: document.querySelector('#studio [data-act="play"]').getAttribute('aria-label'), readout: document.querySelector('#studio [data-cmd="time.goto"]').textContent.replace(/\s+/g, ' ') })
    const looped = s.tl.loop
    i.play(ref.id, { loop: false }); await wait(ref.dur * 1000 + 700)
    out.end = bar(); out.last = Math.round(ref.dur * s.tl.fps)
    s.commands.run('play.toggle'); await wait(400)
    out.again = bar()
    if (looped) s.commands.run('play.loop')
    await wait(ref.dur * 1000)
    out.loops = bar().button
    s.commands.run('anim.detach')
    return out
  })
  const end = r.attachEnd, frameOf = (b) => +b.readout.match(/frame (\d+)\//)[1]
  assert(end.end.button === 'Chạy' && frameOf(end.end) === end.last, 'an attached clip that ran out: ' + JSON.stringify(end))
  assert(end.again.button === 'Dừng' && frameOf(end.again) > 0 && frameOf(end.again) < end.last - 5 && end.loops === 'Dừng', 'an attached clip does not play again: ' + JSON.stringify(end))
  assert.equal(a.nameAfterRefusal, a.nameBeforeRefusal, 'a refused clip changed the clip on the bar')
  // The crane has no skeleton: one line stands in for the bone and foot parts, which come back with the keeper's.
  const parts = () => ev(() => {
    const p = document.querySelector('#studio [data-pane="clip"]'), seen = (e) => !!e?.checkVisibility()
    return { says: seen(p.querySelector('[data-hook="no-bones"]')) ? p.querySelector('[data-hook="no-bones"]').textContent : '', bones: seen(p.querySelector('[data-cmd="anim.markers.add"]')), feet: seen(p.querySelector('[data-cmd="anim.markers.feet"]')), names: p.querySelector('[data-cmd="anim.markers.add"]').parentElement.querySelector('select').options.length }
  })
  await ev(async () => { await window.__studio.ui.show('ws:animation'); await window.__studio.ui.show('tab:clip'); await window.__studio.choose('crane') })
  await page.waitForTimeout(900)
  r.noSkeleton = { crane: await parts() }
  await ev(() => window.__studio.choose('keeper'))
  await page.waitForTimeout(1500)
  r.noSkeleton.back = await parts()
  assert.deepEqual(r.noSkeleton.crane, { says: 'Mục này không có khung xương nên không có đường đi của xương và chân chạm đất.', bones: false, feet: false, names: 0 }, 'Soi clip on an item without a skeleton: ' + JSON.stringify(r.noSkeleton))
  assert(r.noSkeleton.back.says === '' && r.noSkeleton.back.bones && r.noSkeleton.back.feet && r.noSkeleton.back.names > 20, 'the bone parts do not come back: ' + JSON.stringify(r.noSkeleton))
  keep('inspect-attach.png', await page.screenshot())
  await page.close()
  console.log('inspect', JSON.stringify({ step: r.step, walk: { samples: r.walk.samples, frames: r.walk.frames }, markers: r.markers, scrub: r.scrub.most }))
}

try {
  for (const p of parts) await PARTS[p]()
  assert.deepEqual(errors, [], 'page errors')
  const old = fs.existsSync(jsonFile) ? JSON.parse(fs.readFileSync(jsonFile, 'utf8')) : {}
  fs.writeFileSync(jsonFile, JSON.stringify({ ...old, ...report }, null, 2))
  console.log('studio-workshops: ' + parts.join(', ') + ' passed')
} finally {
  await browser.close()
  for (const s of servers) await s.close()
}
