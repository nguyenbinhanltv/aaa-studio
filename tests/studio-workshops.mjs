// Studio v2: the test arenas and the four workshops (STUDIO_PLAN_V2.md section 7), on a build, headless and muted.
//   node tests/studio-workshops.mjs <buildDir> [part ...]     (or DIST=<buildDir>); parts: arena (A1), character (A2).
//                                                            qa (A5); later loops add inspect (A3), skill (A4).
//   BASE=<buildDir of the commit before>   arena also compares the w:eclipse stand picture with that build's
//   SHOTS=<folder>                         keeps the arena pictures there too (they always go to <buildDir>)
// Numbers go to <buildDir>/studio-workshops.json.
//
// Part arena (A1): the Studio opens on Lưới trung tính (light ground) and compiles the other arenas and the weapon stand
// once (__studio.arena().warm). After that the lights the renderer sees, by type, and renderer.info.programs stay the same
// through the keys 1 2 3 1, the three weapons on the stand (w:eclipse, w:jian, w:heaven: the stand's light at 2.2, back to
// 0 after), the dark ground and the arena buttons: 0 programs linked. The fill light fades to the arena's level. 1 2 3 do
// nothing while typing in a field or while the Phòng tập has the controls. The old names: __studio.backdrop("studio")
// opens the grid on its light ground, "arena" the old arena; a cutscene runs in the old arena and gives the arena back.
// Draw calls of the empty arena (every other mesh hidden): grid 4 or fewer, ink-wash stage 8 or fewer.
//
// Part character (A2): the book holds the five characters of the plan and HIYUKI, `needsRin` as XIAO_ONLY says; the joints
// on stage match tools/studio/budgets.json (Rin 183, Qingxiao 160, HIYUKI 138) and, when it exists, the asset manifest.
// Once the rig has compiled its overlays (__studio.rig.ready()), the material modes, the skeleton, the sockets and the gaze
// link 0 programs and leave the lights as they were; after reset() the rig has added nothing. Sixty input events on a
// blendshape slider make 0 childList records in the inspector. /studio?item=qing shows Qingxiao in the Character workspace
// and never asks for Rin04. public/assets/dummy.glb opened through the file field: a local entry with the manifest's
// triangle count and no request for that path; after "Bỏ", the renderer's geometries and textures are back where they were.
// package.json has no Spine.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { qaPart } from './lib/studio-workshops-qa.mjs' // Studio v2 A5: part qa, described in that file

const usage = 'node tests/studio-workshops.mjs <buildDir> [arena] [character] [qa]'
const outDir = buildDir(usage, true)
const PARTS = { arena, character, qa: () => qaPart({ open, base, report, outDir }) }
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
  await page.goto(url)
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio && window.__fox?.studio, null, { timeout: 60000 })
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

  // The keys, focus on the stage.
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
  for (const w of ['w:eclipse', 'w:jian', 'w:heaven']) {
    await ev((w) => window.__studio.choose(w), w)
    await wait(900)
    const s = await now(), stand = await ev(() => window.__studio.weapon())
    r.weapons.push({ item: w, visible: stand.visible, stand: s.levels.stand, programs: s.programs })
    assert(stand.visible, w + ' is not on the stand')
    assert.equal(s.levels.stand, 2.2, w + ': the stand light')
    same(s, w)
  }
  await ev(() => window.__studio.choose('rin'))
  await wait(900)
  assert.equal((await now()).levels.stand, 0, 'the stand light stays on without a weapon')
  same(await now(), 'back to rin')

  // The buttons in the Cảnh drawer, and the dark ground.
  await show(page, 'Cảnh')
  await wait(300)
  r.buttons = await ev(() => [...document.querySelectorAll('#studio [data-arena]')].map((b) => [b.dataset.arena, b.dataset.cmd, b.querySelector('kbd')?.textContent]))
  assert.deepEqual(r.buttons, [['neutral-grid', 'arena.neutral', '1'], ['ink-wash-stage', 'arena.ink', '2'], ['legacy-game-arena', 'arena.legacy', '3']])
  await page.click('#studio [data-ground]')
  await wait(400)
  let s = await now()
  assert.deepEqual([s.ground, s.key], ['dark', 'neutral-grid:dark'], 'the ground button')
  assert(await ev(() => document.documentElement.classList.contains('studio-dark')), 'html.studio-dark')
  same(s, 'dark ground')
  keep('arena-1-dark.png', await page.screenshot())
  await page.click('#studio [data-ground]')
  await wait(300)
  assert.equal((await now()).ground, 'light')
  await page.click('#studio [data-arena="ink-wash-stage"]')
  await wait(400)
  s = await now()
  assert.equal(s.id, 'ink-wash-stage', 'the ink-wash button')
  assert(await ev(() => document.querySelector('#studio [data-arena="ink-wash-stage"]').classList.contains('on')), 'its button is not on')
  assert(await ev(() => document.querySelector('#studio [data-ground]').hidden), 'the ground button shows off the grid')
  same(s, 'ink-wash button')
  await page.click('#studio [data-arena="neutral-grid"]')
  await wait(300)

  // Typing in a field: 1 2 3 are letters.
  await page.focus('#studio .st-find')
  await page.keyboard.press('2')
  await page.keyboard.press('3')
  r.typing = { id: (await now()).id, field: await ev(() => document.querySelector('#studio .st-find').value) }
  assert.deepEqual(r.typing, { id: 'neutral-grid', field: '23' }, '1 2 3 while typing')
  await ev(() => { const f = document.querySelector('#studio .st-find'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.blur() })

  // Old names and the notes' keys.
  await ev(() => window.__studio.arena('neutral-grid:dark'))
  await ev(() => window.__studio.backdrop('arena'))
  r.oldNames = { arena: (await now()).id }
  await ev(() => window.__studio.backdrop('studio'))
  s = await now()
  r.oldNames.studio = [s.id, s.ground]
  assert.deepEqual(r.oldNames, { arena: 'legacy-game-arena', studio: ['neutral-grid', 'light'] }, 'old names')
  same(s, 'old names')

  // A cutscene runs in the old arena and gives the arena back.
  await ev(() => window.__studio.arena('ink-wash-stage'))
  await ev(() => window.__studio.choose('s:intro'))
  await wait(800)
  r.cutscene = [(await now()).id]
  await ev(() => window.__studio.choose('rin'))
  await wait(900)
  r.cutscene.push((await now()).id)
  assert.deepEqual(r.cutscene, ['legacy-game-arena', 'ink-wash-stage'], 'a cutscene and back')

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
  await ev(() => window.__studio.choose('rin'))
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

  // Before and after the light rig: w:eclipse on the stand against the build before (changed <= 0.02).
  if (process.env.BASE) {
    const grab = async (url) => {
      const p = await open(url + 'studio?item=w:eclipse')
      await p.waitForTimeout(3000)
      await p.evaluate(() => { for (const id of ['studio', 'hud']) document.getElementById(id).style.visibility = 'hidden' })
      await p.waitForTimeout(300)
      const png = await p.screenshot()
      await p.close()
      return png
    }
    const before = await grab(await serve(process.env.BASE, 14272)), after = await grab(base)
    keep('arena-eclipse-before.png', before)
    keep('arena-eclipse-after.png', after)
    const cmp = await browser.newPage()
    r.eclipse = await cmp.evaluate(async ([a, b]) => {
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
    assert(r.eclipse.changed <= 0.02, 'w:eclipse on the stand changed: ' + JSON.stringify(r.eclipse))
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
  r.book = await ev(() => window.__studio.characters.list().map((e) => [e.id, e.needsRin, e.origin, e.files[0]]))
  assert.deepEqual(r.book.map((e) => e[0]), ['rin', 'qing', 'hiyuki', 'xueli', 'suhsin', 'colossus', 'tacet'], 'the book')
  assert.deepEqual(r.book.filter((e) => !e[1]).map((e) => e[0]), ['qing', 'hiyuki', 'xueli'], 'needsRin')
  assert(r.book.every((e) => e[2] === 'repo'), 'origin')
  r.panel = await ev(() => ({ spine: document.querySelector('#studio .ch-spine')?.value, readonly: document.querySelector('#studio .ch-spine')?.readOnly, from: document.querySelector('#studio .ch-table')?.dataset.from, hint: document.querySelector('#studio .ch-hint')?.textContent }))
  assert(r.panel.readonly && /^Spine 4\.1/.test(r.panel.spine), 'the Spine notes ' + JSON.stringify(r.panel))
  // A build has no asset server: the table holds the scene's numbers.
  assert.equal(r.panel.from, 'scene', 'the asset table of a build')

  // Joints against the budgets (and the manifest), then the overlays: compiled once, no program after.
  await ev(() => window.__studio.ui.show('tab:Rig'))
  const lightsOf = () => ev(() => JSON.stringify(window.__studio.arena().lights))
  const programs = () => ev(() => window.__studio.arena().programs)
  r.rigs = {}
  for (const [id, file] of [['rin', 'src/rin04/Rin04.glb'], ['qing', 'public/assets/qingxiao-frostblade/qingxiao-frostblade.glb'], ['hiyuki', 'public/assets/hiyuki/HIYUKI.glb']]) {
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

  // A blendshape slider dragged: 60 input events, 0 childList records in the inspector.
  await ev(() => window.__studio.choose('rin'))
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
  assert.equal((await ev(() => window.__studio.characters.list())).length, 8, 'the local entry is not in the book')
  keep('character-local.png', await page.screenshot())
  await page.click(`#studio .ch-model[data-id="${m.entry.id}"] [data-cmd="char.drop"]`)
  await wait(1200)
  r.local.after = await mem()
  r.local.left = await ev(() => [window.__studio.characters.local().length, window.__studio.state().item, !!document.querySelector('#studio .st-item[data-item^="local:"]')])
  assert.deepEqual(r.local.after, r.local.before, 'GPU memory after Bỏ')
  assert.deepEqual(r.local.left, [0, 'rin', false], 'after Bỏ')
  await page.close()

  // Qingxiao alone: no Rin04 asked for.
  const q = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  q.on('pageerror', (e) => errors.push('?item=qing ' + e.message))
  const urls = []
  q.on('request', (x) => urls.push(x.url()))
  await q.goto(base + 'studio?item=qing')
  await q.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await q.waitForFunction(() => window.__studio && window.__fox?.studio, null, { timeout: 60000 })
  await q.evaluate(() => window.__studio.ui.show('ws:character'))
  await q.evaluate(() => window.__studio.ui.show('tab:Rig'))
  await q.waitForTimeout(900)
  r.qingOnly = await q.evaluate(() => ({ item: window.__studio.state().item, ws: document.documentElement.dataset.studioWs, entry: window.__studio.characters.entry()?.id, joints: window.__studio.rig.info().skeletons.map((s) => s.joints) }))
  r.qingOnly.rin = urls.filter((u) => /Rin04/i.test(u))
  assert.deepEqual([r.qingOnly.item, r.qingOnly.ws, r.qingOnly.entry], ['qing', 'character', 'qing'], '?item=qing ' + JSON.stringify(r.qingOnly))
  assert(r.qingOnly.joints.includes(160), '?item=qing joints ' + r.qingOnly.joints)
  assert.deepEqual(r.qingOnly.rin, [], '?item=qing asked for Rin04')
  await q.close()
  console.log('character', JSON.stringify(r))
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
