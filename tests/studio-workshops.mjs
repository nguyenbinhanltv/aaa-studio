// Studio v2: the test arenas and the four workshops (docs/roadmap.md section 7), on a build, headless and muted.
//   node tests/studio-workshops.mjs <buildDir> [part ...]     (or DIST=<buildDir>); parts: arena (A1), character (A2),
//                                                            inspect (A3), skill (A4), qa (A5).
//   BASE=<buildDir of the commit before>   arena also compares the w:jian stand picture with that build's
//   SHOTS=<folder>                         keeps the arena pictures there too (they always go to <buildDir>)
// Numbers go to <buildDir>/studio-workshops.json.
//
// Part arena (A1): the Studio opens on the shared stage (Studio v3 N1, apps/studio/stagekit/; Lưới trung tính before), in
// its Sáng mode, and compiles the other arenas and the weapon stand
// once (__studio.arena().warm). After that the lights the renderer sees, by type, and renderer.info.programs stay the same
// through the keys 1 2 3 1, the weapons on the stand (w:jian, w:heaven, w:xuyen-vu: the stand's light at 2.2, back to
// 0 after), the dark ground and the arena buttons: 0 programs linked. The fill light fades to the arena's level. 1 2 3 do
// nothing while typing in a field or while the Phòng tập has the controls. The old names: __studio.backdrop("studio")
// opens the grid on its light ground, "arena" the old arena.
// Draw calls of the empty arena (every other mesh hidden): grid 4 or fewer, ink-wash stage 8 or fewer.
// Studio v3 N1: the arenas are chosen in the Phòng tập only, so the part works in that workspace; the mode buttons are
// [data-ground="light"] and [data-ground="dark"] (Sáng, Tối) in the Cảnh layer, the arena row in the Phòng tập's
// browser (Studio v3 W7). The typing check uses the Kiểm thử tab's frame count. The rest of the stage is
// tests/studio-stagekit.mjs.
//
// Part character (A2): the book holds the characters of the plan and HIYUKI, all from the repo (and, since Studio v3 W2,
// the two weapons after them, tests/studio-character.mjs); the joints
// on stage match tools/studio/budgets.json (Qingxiao 160, HIYUKI 138) and, when it exists, the asset manifest.
// Once the rig has compiled its overlays (__studio.rig.ready()), the material modes, the skeleton, the sockets and the gaze
// link 0 programs and leave the lights as they were; after reset() the rig has added nothing. Sixty input events on a
// blendshape slider (Qingxiao's face) make 0 childList records in the inspector. /studio?item=qing shows Qingxiao in the
// Character workspace. public/assets/dummy.glb opened through the file field: a local entry with the manifest's
// triangle count and no request for that path; after "Bỏ", the renderer's geometries and textures are back where they were.
// package.json has no Spine.
//
// Part inspect (A3): every clip of qing in __studio.inspect.clips() has its own fps (read from the keys of her GLB); the
// table goes to the log. One frame forward on Qingxiao's Stringblade_1 moves exactly 1/60 s, on a 30 fps clip (HIYUKI's
// or Tuyết Ly's idle when the file is on this machine, else the construct's strike at the default rate) exactly 1/30 s.
// Qingxiao's Run_Stop on the spot (her Walk is a loop the game drives, with no time to step), every frame stepped through
// with the foot-lock markers on: the planted stretches per foot and the most one slid equal __studio.motion.locks() of the
// same samples (the same code, within 1e-6). Run_Stop playing with bone and foot markers on: 0 childList records in the
// browser, the inspector and the dock over one second; dragging the scrub
// bar (five input events between frames) writes the frame box at most once per frame. Idle_Graceful of
// projects/studio-demo/content/animation/xiao-performance.glb attached to qing: ok, the share of matched bones logged; Fox_Idle_Float of boss_fox.glb: refused,
// `missing` not empty. After detach() the clip on the bar is the one before and __studio.tip() is within 0.001 m of it.
// Undo after an attach detaches; the markers link 0 shader programs and change no light.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { qaPart } from './lib/studio-workshops-qa.mjs' // Studio v2 A5: part qa, described in that file
import { skillPart } from './lib/studio-workshops-skill.mjs' // Studio v2 A4: part skill, described in that file

const usage = 'node tests/studio-workshops.mjs <buildDir> [arena] [character] [inspect] [skill] [qa]'
const outDir = buildDir(usage, true)
const PARTS = { arena, character, inspect, skill: () => skillPart({ open, base, report }), qa: () => qaPart({ open, base, report, outDir }) }
const parts = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PARTS)
for (const p of parts) if (!PARTS[p]) { console.error('unknown part ' + p + '; usage: ' + usage); process.exit(2) }
if (!fs.existsSync(path.join(outDir, 'index.html'))) { console.error('no build in ' + outDir); process.exit(2) }
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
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
  // Studio v2 G9b: __studio.ready settles once the first item is on stage (Suhsin is loaded only for her own items).
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  return page
}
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
  await wait(600)
  const first = await now()
  r.start = first
  assert.equal(first.id, 'neutral-grid', 'the Studio does not open on the grid')
  assert.equal(first.ground, 'light')
  assert.equal(first.key, 'studio')
  assert.equal((await ev(() => window.__studio.state())).backdrop, 'studio')
  assert(Math.abs(first.levels.fill - 0.9) < 1e-3 && first.levels.stand === 0, 'lights at start: ' + JSON.stringify(first.levels))
  const lights = JSON.stringify(first.lights), programs = first.programs
  r.lights = first.lights
  r.programs = programs
  const same = (s, where) => {
    assert.equal(JSON.stringify(s.lights), lights, where + ': the lights changed ' + JSON.stringify(s.lights))
    assert.equal(s.programs, programs, where + ': ' + (s.programs - programs) + ' shader programs linked')
  }

  // The keys, focus on the stage, in the Phòng tập (Studio v3 N1: the only workspace that picks a test backdrop).
  await ev(() => window.__studio.commands.run('ws.show', 'arena'))
  await wait(300)
  const FILL = { 'neutral-grid': 0.9, 'ink-wash-stage': 0.75, 'legacy-game-arena': 0 }
  const IDS = { 1: 'neutral-grid', 2: 'ink-wash-stage', 3: 'legacy-game-arena' }
  r.keys = []
  const shot = new Set()
  for (const k of ['1', '2', '3', '1']) {
    await ev(() => document.activeElement?.blur())
    await page.keyboard.press(k)
    await wait(500)
    const s = await now()
    r.keys.push({ key: k, id: s.id, fill: s.levels.fill, programs: s.programs })
    assert.equal(s.id, IDS[k], 'key ' + k)
    assert(Math.abs(s.levels.fill - FILL[s.id]) < 1e-3, k + ': the fill light did not fade to ' + FILL[s.id] + ': ' + s.levels.fill)
    assert.equal(await ev(() => document.documentElement.classList.contains('studio-backdrop')), k !== '3', k + ': html.studio-backdrop')
    same(s, 'key ' + k)
    if (!shot.has(k)) { shot.add(k); await wait(400); keep(`arena-${k}.png`, await page.screenshot()) }
  }

  // The weapon stand: the rig's own light, nothing added.
  r.weapons = []
  for (const w of ['w:jian', 'w:heaven', 'w:xuyen-vu']) {
    await ev((w) => window.__studio.choose(w), w)
    await wait(900)
    const s = await now(), stand = await ev(() => window.__studio.weapon())
    r.weapons.push({ item: w, visible: stand.visible, stand: s.levels.stand, programs: s.programs })
    assert(stand.visible, w + ' is not on the stand')
    assert.equal(s.levels.stand, 2.2, w + ': the stand light')
    same(s, w)
  }
  await ev(() => window.__studio.choose('qing'))
  await wait(900)
  assert.equal((await now()).levels.stand, 0, 'the stand light stays on without a weapon')
  same(await now(), 'back to qing')

  // The arena row in the Phòng tập's browser (Studio v3 W7), the dark ground in the Cảnh layer.
  await show(page, 'panel:browser')
  await show(page, 'panel:scene')
  await wait(300)
  r.buttons = await ev(() => [...document.querySelectorAll('#studio [data-arena]')].map((b) => [b.dataset.arena, b.dataset.cmd, b.querySelector('kbd')?.textContent]))
  assert.deepEqual(r.buttons, [['neutral-grid', 'arena.neutral', '1'], ['ink-wash-stage', 'arena.ink', '2'], ['legacy-game-arena', 'arena.legacy', '3']])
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
  await page.click('#studio [data-arena="ink-wash-stage"]')
  await wait(400)
  s = await now()
  assert.equal(s.id, 'ink-wash-stage', 'the ink-wash button')
  assert(await ev(() => document.querySelector('#studio [data-arena="ink-wash-stage"]').classList.contains('on')), 'its button is not on')
  assert(await ev(() => !document.querySelector('#studio [data-ground]').checkVisibility()), 'the mode buttons show off the shared stage')
  same(s, 'ink-wash button')
  await page.click('#studio [data-arena="neutral-grid"]')
  await wait(300)

  // Typing in a field (the Kiểm thử tab's frame count, a field of the Phòng tập): 1 2 3 are digits.
  const countBox = '#studio .qa-pane input[type="number"]'
  await show(page, 'tab:Kiểm thử')
  await ev((s) => { document.querySelector(s).value = '' }, countBox)
  await page.focus(countBox)
  await page.keyboard.press('2')
  await page.keyboard.press('3')
  r.typing = { id: (await now()).id, field: await ev((s) => document.querySelector(s).value, countBox) }
  assert.deepEqual(r.typing, { id: 'neutral-grid', field: '23' }, '1 2 3 while typing')
  await ev((s) => { const f = document.querySelector(s); f.value = '60'; f.blur() }, countBox)

  // Old names and the notes' keys.
  await ev(() => window.__studio.arena('neutral-grid:dark'))
  await ev(() => window.__studio.backdrop('arena'))
  r.oldNames = { arena: (await now()).id }
  await ev(() => window.__studio.backdrop('studio'))
  s = await now()
  r.oldNames.studio = [s.id, s.ground]
  assert.deepEqual(r.oldNames, { arena: 'legacy-game-arena', studio: ['neutral-grid', 'light'] }, 'old names')
  same(s, 'old names')

  // The Phòng tập has the keys: 1 2 3 are the fight's.
  await ev(() => window.__studio.arena('neutral-grid'))
  await ev(() => window.__studio.practice.enter())
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
  for (const k of ['3', '2', '1']) { await page.keyboard.press(k); await wait(300) }
  r.captured = [(await now()).id]
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured, null, { timeout: 15000 })
  await wait(600)
  r.captured.push((await now()).id)
  assert.deepEqual(r.captured, ['neutral-grid', 'neutral-grid'], '1 2 3 in the Phòng tập')

  // Draw calls of the empty arenas.
  await ev(() => window.__studio.choose('qing'))
  await wait(600)
  r.draws = {}
  for (const id of ['neutral-grid', 'ink-wash-stage']) {
    await ev((id) => window.__studio.arena(id), id)
    await wait(400)
    r.draws[id] = await ev(() => window.__studio.arena.draws())
  }
  assert(r.draws['neutral-grid'] <= 4 && r.draws['ink-wash-stage'] <= 8, 'draw calls: ' + JSON.stringify(r.draws))
  await ev(() => window.__studio.arena('neutral-grid'))
  await wait(400)
  same(await now(), 'the end')
  await page.close()

  // Before and after the light rig: w:jian on the stand against the build before (changed <= 0.02).
  if (process.env.BASE) {
    const grab = async (url) => {
      const p = await open(url + 'studio?item=w:jian')
      await p.waitForTimeout(3000)
      await p.evaluate(() => { for (const id of ['studio', 'hud']) document.getElementById(id).style.visibility = 'hidden' })
      await p.waitForTimeout(300)
      const png = await p.screenshot()
      await p.close()
      return png
    }
    const before = await grab(await serve(process.env.BASE, 14272)), after = await grab(base)
    keep('arena-jian-before.png', before)
    keep('arena-jian-after.png', after)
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
    assert(r.stand.changed <= 0.02, 'w:jian on the stand changed: ' + JSON.stringify(r.stand))
  }
  console.log('arena', JSON.stringify(r))
}

// ---- Part character (Studio v2 A2) ----
async function character() {
  const r = (report.character = {})
  const budgets = JSON.parse(fs.readFileSync('tools/studio/budgets.json', 'utf8')).assets
  const manifestPath = 'work/studio/asset-manifest.json'
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null
  const { readGlb } = await import('../tools/studio/manifest.mjs')
  r.spineInPackage = fs.readFileSync('package.json', 'utf8').split('\n').filter((l) => /spine/i.test(l)).length
  assert.equal(r.spineInPackage, 0, 'package.json mentions Spine')

  const page = await open(base + 'studio')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  await ev(() => window.__studio.ui.show('ws:character'))
  await ev(() => window.__studio.ui.show('tab:Sổ nhân vật'))
  await wait(400)

  // The book.
  r.book = await ev(() => window.__studio.characters.list().map((e) => [e.id, e.origin, e.files[0]]))
  // Studio v3 W2: the weapons are in the book too, as equipment, after the characters and bosses.
  assert.deepEqual(r.book.map((e) => e[0]), ['qing', 'hiyuki', 'xueli', 'ta-hoi-yen', 'suhsin', 'colossus', 'tacet', 'w:jian', 'w:heaven', 'w:xuyen-vu'], 'the book')
  assert(r.book.every((e) => e[1] === 'repo'), 'origin')
  r.panel = await ev(() => ({ spine: document.querySelector('#studio .ch-spine')?.value, readonly: document.querySelector('#studio .ch-spine')?.readOnly, from: document.querySelector('#studio .ch-table')?.dataset.from, hint: document.querySelector('#studio .ch-hint')?.textContent }))
  assert(r.panel.readonly && /^Spine 4\.1/.test(r.panel.spine), 'the Spine notes ' + JSON.stringify(r.panel))
  // A build has no asset server: the table holds the scene's numbers.
  assert.equal(r.panel.from, 'scene', 'the asset table of a build')

  // Joints against the budgets (and the manifest), then the overlays: compiled once, no program after.
  await ev(() => window.__studio.ui.show('tab:Rig'))
  const lightsOf = () => ev(() => JSON.stringify(window.__studio.arena().lights))
  const programs = () => ev(() => window.__studio.arena().programs)
  r.rigs = {}
  for (const [id, file] of [['qing', 'public/assets/qingxiao-frostblade/qingxiao-frostblade.glb'], ['hiyuki', 'public/assets/hiyuki/HIYUKI.glb']]) {
    await ev((id) => window.__studio.choose(id), id)
    if (id === 'hiyuki') await page.waitForFunction(() => window.__studio.now().name === 'idle', null, { timeout: 60000 })
    await wait(900)
    const info = await ev(() => window.__studio.rig.info())
    const joints = info.skeletons.map((s) => s.joints)
    const want = budgets[file].joints
    const inManifest = manifest?.assets.find((a) => a.path === file)?.skins.map((s) => s.joints) ?? null
    assert(joints.includes(want), `${id}: ${joints} joints on stage, budgets.json says ${want}`)
    if (inManifest) assert(inManifest.includes(want), `${id}: the manifest has ${inManifest}`)
    await ev(() => window.__studio.rig.ready())
    await wait(300)
    const p0 = await programs(), l0 = await lightsOf()
    const base = await ev(() => window.__studio.perf.live())
    const steps = []
    const step = async (label, fn) => {
      await ev(fn)
      await wait(250)
      const p = await programs(), l = await lightsOf()
      steps.push([label, p - p0])
      assert.equal(p, p0, `${id} ${label}: ${p - p0} programs linked`)
      assert.equal(l, l0, `${id} ${label}: the lights changed`)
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
    r.rigs[id] = { joints, want, manifest: inManifest, programs: p0, steps, overlays: hidden, gaze, draws: { base: [base.calls, base.triangles], wire: [wire.calls, wire.triangles] } }
  }

  // A blendshape slider dragged (Qingxiao's face): 60 input events, 0 childList records in the inspector.
  await ev(() => window.__studio.choose('qing'))
  await wait(900)
  await ev(() => window.__studio.ui.show('tab:Rig'))
  await wait(300)
  r.slider = await ev(async () => {
    const box = document.querySelector('#st-inspector')
    const d = box.querySelector('.lab-section details')
    d.open = true
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    const groups = [...d.querySelectorAll('.rig-group')].map((g) => g.dataset.group)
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

  // A model from this machine: dummy.glb through the file field.
  const dummy = 'public/assets/dummy.glb'
  const tris = readGlb(dummy).triangles
  await ev(() => window.__studio.ui.show('tab:Sổ nhân vật'))
  await wait(400)
  const mem = () => ev(() => { const l = window.__studio.perf.live(); return { geometries: l.geometries, textures: l.textures } })
  r.local = { before: await mem() }
  const asked = []
  const onRequest = (q) => asked.push(q.url())
  page.on('request', onRequest)
  await page.setInputFiles('#studio input[type=file][data-local]', dummy)
  await page.waitForFunction(() => window.__studio.characters.local().length === 1, null, { timeout: 30000 })
  await wait(1200)
  page.off('request', onRequest)
  const m = (await ev(() => window.__studio.characters.local()))[0]
  r.local.model = m
  r.local.shown = await ev(() => window.__studio.state().item)
  r.local.during = await mem()
  r.local.requests = asked.filter((u) => u.includes('/assets/dummy.glb'))
  assert.equal(m.entry.origin, 'local')
  assert.equal(m.stats.triangles, tris, `local triangles ${m.stats.triangles}, the manifest reads ${tris}`)
  assert.equal(r.local.shown, m.entry.id, 'the local model is not on stage')
  assert.deepEqual(r.local.requests, [], 'requests for the file')
  assert.equal((await ev(() => window.__studio.characters.list())).length, r.book.length + 1, 'the local entry is not in the book')
  keep('character-local.png', await page.screenshot())
  await page.click(`#studio .ch-model[data-id="${m.entry.id}"] [data-cmd="char.drop"]`)
  await wait(1200)
  r.local.after = await mem()
  r.local.left = await ev(() => [window.__studio.characters.local().length, window.__studio.state().item, !!document.querySelector('#studio .st-item[data-item^="local:"]')])
  assert.deepEqual(r.local.after, r.local.before, 'GPU memory after Bỏ')
  assert.deepEqual(r.local.left, [0, 'qing', false], 'after Bỏ')
  await page.close()

  // Qingxiao alone.
  const q = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  q.on('pageerror', (e) => errors.push('?item=qing ' + e.message))
  await q.goto(demoURL(base + 'studio?item=qing'))
  await q.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await q.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await q.evaluate(() => window.__studio.ready)
  await q.evaluate(() => window.__studio.ui.show('ws:character'))
  await q.evaluate(() => window.__studio.ui.show('tab:Rig'))
  await q.waitForTimeout(900)
  r.qingOnly = await q.evaluate(() => ({ item: window.__studio.state().item, ws: document.documentElement.dataset.studioWs, entry: window.__studio.characters.entry()?.id, joints: window.__studio.rig.info().skeletons.map((s) => s.joints) }))
  assert.deepEqual([r.qingOnly.item, r.qingOnly.ws, r.qingOnly.entry], ['qing', 'character', 'qing'], '?item=qing ' + JSON.stringify(r.qingOnly))
  assert(r.qingOnly.joints.includes(160), '?item=qing joints ' + r.qingOnly.joints)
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
  await ev(() => window.__studio.ui.show('tab:Soi clip'))
  await wait(400)
  const table = (item) => ev(async (item) => {
    window.__studio.choose(item)
    await new Promise((f) => setTimeout(f, 900))
    await window.__studio.inspect.ready()
    return window.__studio.inspect.clips().filter((c) => c.source === 'game').map((c) => [c.name, c.fps, c.frames, +c.dur.toFixed(4)])
  }, item)

  // Each clip's own rate.
  r.clips = {}
  for (const item of ['qing']) {
    const rows = (r.clips[item] = await table(item))
    console.log(`${item}: ${rows.length} clips (name fps frames seconds)`)
    for (const row of rows) console.log('  ' + row.join(' '))
    assert(rows.length > 0, item + ' has no clips')
    assert.deepEqual(rows.filter((c) => !c[1]).map((c) => c[0]), [], item + ': clips without fps')
    for (const [name, fps, frames, dur] of rows) assert.equal(frames, Math.round(dur * fps), `${item} ${name}: frames`)
  }

  // One frame forward: 1/60 s on Qingxiao's Stringblade_1, 1/30 s on a 30 fps clip.
  await ev(() => window.__studio.choose('qing'))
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
  r.step = { Stringblade_1: await stepOf('qing:Stringblade_1') }
  const s1 = r.step.Stringblade_1
  assert(s1 && s1.fps === 60, 'Stringblade_1 is not at 60 fps: ' + JSON.stringify(s1))
  assert(Math.abs(s1.byFrame - 1 / 60) < 1e-9 && Math.abs(s1.byKey - 1 / 60) < 1e-9, 'Stringblade_1 frame step: ' + JSON.stringify(s1))
  let thirty = null
  for (const [item, clip] of [['hiyuki', 'idle'], ['xueli', null]]) {
    await ev((item) => window.__studio.choose(item), item)
    const name = await page.waitForFunction(() => window.__studio.now().name || null, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null)
    const c = await ev((want) => window.__studio.inspect.clips().find((c) => c.fps === 30 && (!want || c.name === want)), clip ?? (name || null))
    if (name && c) { thirty = [item, c.id]; break }
  }
  if (!thirty) { await ev(() => window.__studio.choose('tacet')); await wait(800); thirty = ['tacet', 'tacet:Strike_Parry'] }
  r.step.thirty = { item: thirty[0], ...(await stepOf(thirty[1])) }
  assert(r.step.thirty.fps === 30 && Math.abs(r.step.thirty.byFrame - 1 / 30) < 1e-9 && Math.abs(r.step.thirty.byKey - 1 / 30) < 1e-9, '30 fps frame step: ' + JSON.stringify(r.step.thirty))

  // Qingxiao's Run_Stop on the spot, every frame: the markers' foot locks are the motion lab's.
  await ev(() => window.__studio.choose('qing'))
  await wait(900)
  const p0 = await ev(() => window.__studio.arena().programs), l0 = await ev(() => JSON.stringify(window.__studio.arena().lights))
  r.walk = await ev(async () => {
    const s = window.__studio, i = s.inspect
    i.play('qing:Run_Stop')
    if (!s.tl.still) await s.commands.run('play.still')
    i.markers({ feet: true })
    const samples = await i.bake()
    const mine = i.locks(), theirs = s.motion.locks(samples)
    const sum = (l) => l.map((f) => ({ spans: f.length, worst: Math.max(0, ...f.map((x) => x.slide)), frames: f.map((x) => [Math.round(x.from * 60), Math.round(x.to * 60)]) }))
    return { samples: samples.length, still: s.tl.still, frames: Math.round(s.tl.current.dur * 60), mine: sum(mine), motion: sum(theirs), drawn: i.drawn(), lane: document.querySelectorAll('#studio .ui-lane-mark[data-kind="lock"]').length, rows: document.querySelectorAll('#studio [data-table="footlocks"] tbody tr:not(.ui-table-empty)').length }
  })
  console.log('walk', JSON.stringify(r.walk))
  assert(r.walk.still, 'Run_Stop is not on the spot')
  assert(r.walk.samples >= r.walk.frames, `Run_Stop sampled ${r.walk.samples} of ${r.walk.frames} frames`)
  for (const f of [0, 1]) {
    assert(r.walk.mine[f].spans > 0, 'no planted stretch of foot ' + f)
    assert.equal(r.walk.mine[f].spans, r.walk.motion[f].spans, 'planted stretches of foot ' + f)
    assert(Math.abs(r.walk.mine[f].worst - r.walk.motion[f].worst) < 1e-6, 'largest slide of foot ' + f)
  }
  const spans = r.walk.mine[0].spans + r.walk.mine[1].spans
  assert.equal(r.walk.lane, spans, 'the Khóa chân lane')
  assert.equal(r.walk.rows, spans, 'the foot-lock table')
  assert(r.walk.drawn.visible && r.walk.drawn.vertices > 0, 'no rings drawn ' + JSON.stringify(r.walk.drawn))

  // Playing with every marker on: no node added or removed in the panels; the frame box once per frame at most.
  r.playing = await ev(async () => {
    const s = window.__studio, i = s.inspect
    i.markers({ bones: ['LeftHand', 'RightHand', 'Head', 'weapon_socket'], feet: true })
    await s.ui.show('dock:Dòng thời gian')
    i.play('qing:Run_Stop', { loop: true })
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
  })
  console.log('playing', JSON.stringify(r.playing))
  assert.equal(r.playing.kinds.childList ?? 0, 0, 'childList records in the panels while playing with markers: ' + JSON.stringify(r.playing))
  assert(r.playing.whole, 'every frame of Run_Stop was never drawn while it played')
  assert(r.playing.drawn.visible && r.playing.bones.length >= 3, 'bone markers ' + JSON.stringify(r.playing))
  r.scrub = await ev(async () => {
    const s = window.__studio
    s.inspect.pause()
    const input = document.querySelector('#studio .st-scrub')
    const box = document.querySelector('#studio .st-tl-time')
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

  // Quick attach on Qingxiao.
  await ev(() => window.__studio.choose('qing'))
  await wait(1200)
  r.attach = await ev(async () => {
    const s = window.__studio, i = s.inspect
    const raf = (n = 2) => new Promise((f) => { const go = () => (--n < 0 ? f() : requestAnimationFrame(go)); go() })
    // The drawn body's right hand (tip() reads the game's hidden rig, which stands still while a clip is attached).
    const hand = () => { const b = s.rig.bones().find((b) => /RightHand$/.test(b.name)); b.updateWorldMatrix(true, false); return [b.matrixWorld.elements[12], b.matrixWorld.elements[13], b.matrixWorld.elements[14]] }
    i.play('qing:Stringblade_1')
    i.pause()
    i.frame(12)
    await raf(6)
    const before = { name: s.now().name, t: s.now().t, tip: s.tip(), hand: hand() }
    const perf = await i.load('qing:xiao-performance')
    const idle = perf.find((c) => c.name === 'Idle_Graceful')
    const ok = i.attach(idle, 'qing')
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
    const fox = (await i.load('suhsin:boss_fox')).find((c) => c.name === 'Fox_Idle_Float')
    const no = i.attach(fox, 'qing')
    await raf(2)
    return { before, ok, during, undone, redone, after, fox: no, attachedAfterFox: i.attached(), nameAfterFox: s.now().name }
  })
  const a = r.attach
  const off = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))
  a.tipOff = off(a.before.tip, a.after.tip)
  a.moved = off(a.before.hand, a.during.hand)
  a.handOff = off(a.before.hand, a.after.hand)
  console.log('attach', JSON.stringify({ ok: a.ok, share: a.ok.matched + '/' + a.ok.total, fox: a.fox, before: a.before.name, after: a.after.name, tipOff: a.tipOff, handMoved: a.moved, handOff: a.handOff }))
  assert(a.ok.ok && a.ok.root && a.ok.matched / a.ok.total >= 0.9, 'Idle_Graceful on qing: ' + JSON.stringify(a.ok))
  assert(a.during.name.startsWith('attach:') && a.during.attached, 'the attached clip is not on the bar: ' + JSON.stringify(a.during))
  assert(a.moved > 0.01, 'the attached clip does not move the drawn body: the right hand moved ' + a.moved + ' m')
  assert.equal(a.undone.attached, null, 'undo does not detach')
  assert.equal(a.undone.name, a.before.name, 'undo does not give the clip back')
  assert(a.redone, 'redo does not attach again')
  assert.equal(a.after.name, a.before.name, 'after detach(): the clip on the bar')
  assert(a.tipOff < 0.001, 'after detach(): tip() moved ' + a.tipOff + ' m')
  assert(a.handOff < 0.001, 'after detach(): the drawn right hand moved ' + a.handOff + ' m')
  assert(!a.fox.ok && a.fox.missing.length > 0, 'Fox_Idle_Float on qing was not refused: ' + JSON.stringify(a.fox))
  assert.equal(a.attachedAfterFox, null, 'a refused clip is attached')
  assert.equal(a.nameAfterFox, a.before.name, 'a refused clip changed the clip on the bar')
  keep('inspect-attach.png', await page.screenshot())
  await page.close()
  console.log('inspect', JSON.stringify({ step: r.step, walk: { mine: r.walk.mine }, markers: r.markers, scrub: r.scrub.most }))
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
