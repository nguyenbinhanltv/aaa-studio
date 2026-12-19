// Studio v2: the test arenas and the four workshops (STUDIO_PLAN_V2.md section 7), on a build, headless and muted.
//   node tests/studio-workshops.mjs <buildDir> [part ...]     (or DIST=<buildDir>); parts: arena (A1). Later loops add
//                                                            character (A2), inspect (A3), skill (A4), qa (A5).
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
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const usage = 'node tests/studio-workshops.mjs <buildDir> [arena]'
const outDir = buildDir(usage, true)
const PARTS = { arena }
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
