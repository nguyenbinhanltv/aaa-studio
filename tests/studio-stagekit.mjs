// Studio v3 N1: the shared stage (apps/studio/stagekit/), on a build, headless and muted, 1366 x 768.
//   node tests/studio-stagekit.mjs <buildDir>       (or DIST=<buildDir>); numbers and pictures go to <buildDir>/stagekit/
//   RECORD=1                                         records without failing (for the build before N1)
//
// 1. The stage tokens of apps/studio/styles/tokens.css (--st-stage-*) equal the kit's palette (apps/studio/stagekit/palette.ts).
// 2. Every item of the tree (characters, bosses, weapons), on a page that loaded it:
//    the arena is the stage, none of the old arena's objects shows, a weapon stands on the turntable, and the four
//    corners of the viewport cell (the lower quartile of a 24 x 24 patch, 8 px in: the floor between the grid's lines,
//    which cross a lower corner when the camera stands close) are within 2 levels a channel of the first item's.
//    The GPU here does not draw twice alike, so pictures are compared with a tolerance, never by hash.
// 3. Shader programs: from the page's start, two passes through the items link none for the items whose models are in
//    the page from the start. A VRM character (HIYUKI, Tạ Hồi Yến) loads her file on her first show and is reported only.
// 4. A weapon (Xuyên Vũ, w:xuyen-vu; Kiếm Thanh Tiêu until the old fighter left on 2026-12-21) has no cliff behind it, however it is
//    reached: on its own link, after the Phòng tập's old arena, and from a link that asks for the old arena (arena=arena)
//    outside the Phòng tập. Each time: the stage,
//    no object of the old arena shown, and the backdrop beside it as plain as the stage: in the left and right thirds of
//    the viewport cell, the rows above the floor (row median brighter than 60), the share of pixels more than 12 levels
//    off their row's median is under 3 % (0.05 % on the stage; 81 % with the old arena's cliff behind it before N1).
// 5. Sáng and Tối: the Cảnh layer outside the Phòng tập has the two mode buttons, Bloom, Độ nét and Giảm chớp and no
//    arena row, each of them a step Ctrl+Z takes back; Tối makes the corners near black and links no program; each workspace keeps its mode (the VFX library
//    opens on Tối), also after a reload; a test backdrop is chosen only in the Phòng tập, and leaving it brings the stage;
//    scene.backdrop("arena"), the old name of Đấu trường cũ, likewise (Studio U0.7).
//    "Nền tối" in Số đo (measure.dark) turns the stage to Tối, in the Phòng tập too: never the old arena or its fight HUD.
// 6. Studio v3 N3: the VFX library's reference room (a card picked, its own renderer) in Tối and Sáng: the corners of
//    its canvas are within 2 levels of the main scene's in the same viewport cell and mode. Xưởng nhân vật draws on the
//    main stage with the Studio's one renderer (tests/studio-avatar.mjs checks the one WebGL context): nothing to match.
// 7. Audit rows 11 and 18: every room of the VFX library (__studio.vfx.rooms(), not the three cinematic casts) stands on
//    the shared stage through `look`: __studio.vfx.roomStage() gives every scene it dressed as "look", in the mode
//    room.stage chose, its stage in the scene; and on its first frame the corners of its canvas are within 2 levels of
//    the main scene's in the same cell and mode, in Tối and Sáng (Nhật thực on "Quỹ đạo lam", its duel being vfxlib's
//    own scene; Mẫu vật liệu on an object sample, after its first shader sample, whose plain background must be the
//    look's colour; Tứ Linh by kind and mode only: its library set and grade cover the corners).
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { apart, corners, decoder, median } from './lib/stage-corners.mjs'

const outDir = buildDir('node tests/studio-stagekit.mjs <buildDir>', true)
if (!fs.existsSync(path.join(outDir, 'index.html'))) { console.error('no build in ' + outDir); process.exit(2) }
const RECORD = !!process.env.RECORD
const shots = path.join(outDir, 'stagekit')
fs.mkdirSync(shots, { recursive: true })
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14281, strictPort: true } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const failures = []
const report = { record: RECORD }
const check = (ok, msg) => { if (!ok) { failures.push(msg); console.log('  FAIL ' + msg) } }
const say = (...a) => console.log(' ', ...a)

async function open(query = '') {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(query + ' ' + e.message))
  await page.goto(demoURL(base + 'studio' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
  await page.waitForTimeout(800)
  return page
}

// Pictures are decoded in a page of their own.
const decode = await decoder(browser)
/** The canvas alone (the Studio's panels and the fight's HUD hidden), and the viewport cell. */
async function frame(page, name) {
  const cell = await page.evaluate(() => { const r = window.__studio.ui.viewport(); return [r.x, r.y, r.width, r.height].map(Math.round) })
  await page.evaluate(() => { for (const id of ['studio', 'hud']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden' } })
  await page.waitForTimeout(120)
  const png = await page.screenshot()
  await page.evaluate(() => { for (const id of ['studio', 'hud']) { const e = document.getElementById(id); if (e) e.style.visibility = '' } })
  if (name) fs.writeFileSync(path.join(shots, name + '.png'), png)
  return { img: await decode(png), cell }
}
/** The backdrop beside the subject (the viewport cell's left and right thirds, rows above the floor): the share of
 *  pixels more than 12 levels off their row's median. The cyclorama is a smooth vertical sweep, so on the stage it is 0. */
function busy({ img, cell }) {
  const [x, y, w, h] = cell
  let off = 0, all = 0
  for (let r = y + 4; r < y + h - 4; r += 2) {
    const cols = []
    for (let c = x + 4; c < x + w - 4; c += 2) if (c < x + w / 3 || c > x + (2 * w) / 3) cols.push(c)
    const px = cols.map((c) => { const i = (r * img.w + c) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]] })
    const med = [0, 1, 2].map((k) => median(px.map((p) => p[k])))
    if (Math.max(...med) < 60) continue
    for (const p of px) { all++; if (Math.max(...p.map((v, k) => Math.abs(v - med[k]))) > 12) off++ }
  }
  return +(off / Math.max(1, all)).toFixed(4)
}
const hasStage = (page) => page.evaluate(() => typeof window.__studio.stage === 'function')
const stageNow = (page) => page.evaluate(() => (typeof window.__studio.stage === 'function' ? window.__studio.stage() : { arena: window.__studio.arena().id }))
const programs = (page) => page.evaluate(() => window.__studio.arena().programs)
const pick = async (page, id, ms) => {
  const ok = await page.evaluate((i) => window.__studio.choose(i).then(() => true, () => false), id)
  await page.waitForTimeout(ms ?? (/^(hiyuki|ta-hoi-yen)$/.test(id) ? 4000 : id.startsWith('w:') ? 1400 : 1600))
  return ok
}

try {
  // ---- 1. tokens ----
  let page = await open()
  const kitOn = await hasStage(page)
  if (kitOn) {
    const t = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue('--st-stage-' + n).trim().toLowerCase()
      const p = window.__studio.stage().palette
      const pairs = []
      for (const m of ['light', 'dark']) {
        for (const k of ['top', 'mid', 'bottom']) pairs.push([`${m}-${k}`, v(`${m}-${k}`), p.backdrop[m][k]])
        pairs.push([m + '-floor', v(m + '-floor'), p.floor[m].colour], [m + '-grid', v(m + '-grid'), p.floor[m].line], [m + '-turntable', v(m + '-turntable'), p.turntable[m].colour])
      }
      return pairs
    })
    report.tokens = t
    for (const [n, css, ts] of t) check(css === ts.toLowerCase(), `token --st-stage-${n} ${css} is not the palette's ${ts}`)
  }

  // ---- 2 and 3. every item: the same backdrop, no new program ----
  const tree = await page.evaluate(() => [...document.querySelectorAll('#studio [data-hook="tree-item"][data-item]')].map((b) => b.dataset.item))
  const items = tree.filter((id) => !id.startsWith('s:') && !id.startsWith('local:') && !id.startsWith('skill:'))
  report.items = {}
  const p0 = await programs(page)
  const lazy = new Set(['hiyuki', 'ta-hoi-yen'])
  const elsewhere = []
  let ref = null
  // The reference: the first item of the tree.
  const first = items[0]
  for (const pass of [1, 2]) {
    for (const id of items) {
      const before = await programs(page)
      if (!(await page.evaluate((i) => window.__studio.loaded(i), id))) { if (pass === 1) elsewhere.push(id); continue }
      await pick(page, id)
      const linked = (await programs(page)) - before
      const r = (report.items[id] ??= {})
      r['linked' + pass] = linked
      if (pass === 1) {
        const f = await frame(page, 'item-' + id.replace(':', '-'))
        const s = await stageNow(page)
        r.corners = corners(f)
        r.stage = { arena: s.arena, legacy: s.legacy, turntable: s.turntable, at: s.at }
        ref ??= r.corners
        r.apart = apart(r.corners, ref)
        check(s.arena === 'neutral-grid', `${id} does not open on the shared stage: ${s.arena}`)
        check(!s.legacy, `${id}: ${s.legacy} objects of the old arena show`)
        if (id.startsWith('w:')) check(s.turntable === true, `${id} does not stand on the turntable`)
        check(r.apart <= 2, `${id}: the corners are ${r.apart} levels from the first item's ${JSON.stringify(r.corners)} vs ${JSON.stringify(ref)}`)
        if (!lazy.has(id)) check(linked === 0, `${id}: ${linked} shader programs linked on its first show`)
      } else if (!lazy.has(id)) check(linked === 0, `${id}: ${linked} shader programs linked on its second show`)
      say(`pass ${pass} ${id}: linked ${linked}` + (pass === 1 ? `, corners ${r.apart} from the first item's, ${JSON.stringify(r.stage)}` : ''))
    }
  }
  report.programs = { start: p0, end: await programs(page) }
  await page.close()
  // Items another page loads (Studio v2 G9b; none since Suhsin left on 2026-12-21): on their own page, against the same corners.
  for (const id of elsewhere) {
    const pg = await open('?item=' + encodeURIComponent(id))
    await pg.waitForTimeout(1600)
    const p1 = await programs(pg)
    const f = await frame(pg, 'item-' + id)
    const s = await stageNow(pg)
    const r = (report.items[id] = { page: '?item=' + id, corners: corners(f), stage: { arena: s.arena, legacy: s.legacy } })
    r.apart = apart(r.corners, ref)
    // A first visit to a lazy character compiles its own materials. Round-trip through a
    // prewarmed item to measure just the programs of the stage and the item under test.
    const away = items.find(other => other !== id && !lazy.has(other))
    check(!!away && await pick(pg, away), 'a prewarmed item must be available to leave ' + id)
    check(await pick(pg, id), 'must return to ' + id)
    r.linked2 = (await programs(pg)) - p1
    check(s.arena === 'neutral-grid', `${id} does not open on the shared stage: ${s.arena}`)
    check(!s.legacy, `${id}: ${s.legacy} objects of the old arena show`)
    check(r.apart <= 2, `${id}: the corners are ${r.apart} levels from the first item's`)
    check(r.linked2 === 0, `${id}: ${r.linked2} shader programs linked on its second show`)
    say(`${id} (own page): corners ${r.apart} from the first item's, linked on the second show ${r.linked2}`)
    await pg.close()
  }

  // ---- 4. a weapon: no cliff ----
  const WEAPON = 'w:xuyen-vu'
  report.weapon = { id: WEAPON }
  const cliff = async (pg, how) => {
    const f = await frame(pg, 'weapon-' + how)
    const s = await stageNow(pg)
    const r = (report.weapon[how] = { arena: s.arena, legacy: s.legacy, busy: busy(f), corners: apart(corners(f), ref) })
    check(s.arena === 'neutral-grid' && !s.legacy, `${WEAPON} ${how}: arena ${s.arena}, ${s.legacy} objects of the old arena`)
    check(r.busy < 0.03, `${WEAPON} ${how}: the sides are busy (${r.busy}), something stands behind it`)
    say(`${WEAPON} ${how}: ${JSON.stringify(r)}`)
  }
  page = await open('?item=' + WEAPON)
  await page.waitForTimeout(800)
  await cliff(page, 'link')
  await page.evaluate(() => window.__studio.commands.run('ws.show', 'arena'))
  await page.waitForTimeout(300)
  await page.evaluate(() => window.__studio.commands.run('arena.legacy'))
  await page.waitForTimeout(600)
  report.weapon.practiceArena = (await stageNow(page)).arena
  await page.evaluate(() => window.__studio.commands.run('ws.show', 'character'))
  await pick(page, first)
  await pick(page, WEAPON)
  await cliff(page, 'after-practice')
  await page.close()
  page = await open('?ws=character&item=' + WEAPON + '&arena=arena')
  await page.waitForTimeout(800)
  await cliff(page, 'link-arena')
  await page.close()

  // ---- 5. Sáng and Tối, per workspace; test backdrops only in the Phòng tập ----
  if (kitOn) {
    page = await open()
    const r = (report.modes = {})
    const p1 = await programs(page)
    await show(page, 'panel:scene')
    await page.waitForTimeout(300)
    const seen = (sel) => page.evaluate((s) => !!document.querySelector(s)?.checkVisibility(), sel)
    r.layer = {}
    for (const sel of ['#studio [data-ground="light"]', '#studio [data-ground="dark"]', '#studio #mapBloom', '#studio #mapQuality', '#studio #reduceFlash', '#studio [data-hook="backdrop"]']) r.layer[sel] = await seen(sel)
    check(r.layer['#studio [data-ground="light"]'] && r.layer['#studio [data-ground="dark"]'], 'no Sáng / Tối buttons in Cảnh')
    check(r.layer['#studio #mapBloom'] && r.layer['#studio #mapQuality'] && r.layer['#studio #reduceFlash'], 'Bloom, Độ nét or Giảm chớp missing from Cảnh')
    check(!r.layer['#studio [data-hook="backdrop"]'], 'the arena row shows outside the Phòng tập')
    const light = corners(await frame(page))
    await page.click('#studio [data-ground="dark"]')
    await page.waitForTimeout(500)
    const darkFrame = await frame(page, 'mode-dark')
    const dark = corners(darkFrame)
    r.light = light
    r.dark = dark
    r.key = (await page.evaluate(() => window.__studio.arena().key))
    r.pressed = await page.evaluate(() => document.querySelector('#studio [data-ground="dark"]').getAttribute('aria-pressed'))
    check(r.key === 'neutral-grid:dark' && r.pressed === 'true', 'the Tối button: ' + r.key + ' ' + r.pressed)
    check(Math.max(...dark[0], ...dark[1]) < 40, 'Tối is not near black at the top corners: ' + JSON.stringify(dark))
    check(Math.min(...light[0], ...light[1]) > 100, 'Sáng is not a light grey at the top corners: ' + JSON.stringify(light))
    // UX14: each mode has its floor: a light one that blends into Sáng, the dark one of 2026-12-20 in Tối.
    check(Math.min(...light[2], ...light[3]) > 90 && Math.max(...dark[2], ...dark[3]) < 40, 'the floor is not light in Sáng and dark in Tối: ' + JSON.stringify([light.slice(2), dark.slice(2)]))
    r.linked = (await programs(page)) - p1
    check(r.linked === 0, `Tối linked ${r.linked} shader programs`)
    // UX14: Theo giao diện takes the interface's mode, now and when it changes; Tối by hand ends it and brings Tối back.
    const follow = () => page.evaluate(() => ({ key: window.__studio.arena().key, on: document.querySelector('#studio [data-cmd="arena.follow"]').getAttribute('aria-pressed'), modes: [...document.querySelectorAll('#studio [data-ground]')].map((b) => b.getAttribute('aria-pressed')) }))
    r.follow = {}
    await page.click('#studio [data-cmd="arena.follow"]')
    for (const theme of ['light', 'dark', 'light']) {
      await page.evaluate((t) => window.__studio.commands.run('theme.set', t), theme)
      await page.waitForTimeout(150)
      const now = (r.follow[theme] = await follow())
      check(now.key === (theme === 'light' ? 'studio' : 'neutral-grid:dark') && now.on === 'true' && now.modes.every((m) => m === 'false'), 'Theo giao diện with the ' + theme + ' theme: ' + JSON.stringify(now))
    }
    await page.click('#studio [data-ground="dark"]')
    r.follow.off = await follow()
    check(r.follow.off.key === 'neutral-grid:dark' && r.follow.off.on === 'false', 'Tối by hand does not end Theo giao diện: ' + JSON.stringify(r.follow.off))
    // Every control of the layer, the project's own too (packages/project-api/controls.ts `undo`), is a step Ctrl+Z takes back.
    r.undo = {}
    for (const sel of ['[data-ground="light"]', '#mapBloom', '#mapQuality', '#reduceFlash']) {
      const say = () => page.evaluate((s) => { const e = document.querySelector('#studio ' + s); return e.type === 'checkbox' ? String(e.checked) : `${e.getAttribute('aria-pressed')} ${e.textContent}` }, sel)
      const was = await say()
      await page.click('#studio ' + sel)
      const now = await say()
      await page.keyboard.press('Control+z')
      r.undo[sel] = [was, now, await say()]
      check(now !== was && r.undo[sel][2] === was, `Ctrl+Z does not take back ${sel} of Cảnh: ` + JSON.stringify(r.undo[sel]))
    }
    // Per workspace.
    const ws = async (id) => { await page.evaluate((i) => window.__studio.commands.run('ws.show', i), id); await page.waitForTimeout(400); return page.evaluate(() => window.__studio.arena().key) }
    r.workspaces = { vfx: await ws('vfx'), library: await ws('library'), animation: await ws('animation') }
    check(r.workspaces.vfx === 'studio' && r.workspaces.library === 'neutral-grid:dark' && r.workspaces.animation === 'neutral-grid:dark', 'the modes per workspace: ' + JSON.stringify(r.workspaces))
    await page.reload()
    await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForTimeout(800)
    r.reloaded = await page.evaluate(() => window.__studio.arena().key)
    check(r.reloaded === 'neutral-grid:dark', 'the mode is not kept over a reload: ' + r.reloaded)
    // A test backdrop: refused outside the Phòng tập, chosen in it, gone on leaving.
    await page.evaluate(() => window.__studio.commands.run('arena.ink'))
    await page.waitForTimeout(300)
    r.inkOutside = (await stageNow(page)).arena
    check(r.inkOutside === 'neutral-grid', 'a test backdrop was chosen outside the Phòng tập')
    // Studio U0.7: the old name "arena" (Đấu trường cũ) through scene.backdrop follows the same rule.
    await page.evaluate(() => window.__studio.commands.run('scene.backdrop', 'arena'))
    await page.waitForTimeout(300)
    r.oldArenaOutside = await stageNow(page)
    check(r.oldArenaOutside.arena === 'neutral-grid' && !r.oldArenaOutside.legacy, 'scene.backdrop put Đấu trường cũ outside the Phòng tập: ' + JSON.stringify(r.oldArenaOutside))
    await ws('arena')
    r.rowInPractice = await page.evaluate(() => { const s = window.__studio.ui; return s.show('panel:browser').then(() => !!document.querySelector('#studio [data-part="practice"] [data-hook="backdrop"]')?.checkVisibility()) })
    await page.evaluate(() => window.__studio.commands.run('scene.backdrop', 'arena'))
    await page.waitForTimeout(400)
    r.oldArenaInside = (await stageNow(page)).arena
    check(r.oldArenaInside !== 'neutral-grid', 'scene.backdrop does not choose Đấu trường cũ in the Phòng tập: ' + r.oldArenaInside)
    await page.evaluate(() => window.__studio.commands.run('arena.ink'))
    await page.waitForTimeout(400)
    r.inkInside = (await stageNow(page)).arena
    r.backFromPractice = await ws('character')
    check(r.rowInPractice && r.inkInside === 'ink-wash-stage', 'the Phòng tập does not choose its backdrop: ' + JSON.stringify([r.rowInPractice, r.inkInside]))
    check(r.backFromPractice === 'studio', 'leaving the Phòng tập leaves its backdrop: ' + r.backFromPractice)
    r.backToPractice = await ws('arena')
    check(r.backToPractice === 'ink-wash-stage', 'the Phòng tập forgot its backdrop: ' + r.backToPractice)
    // "Nền tối" in Số đo (measure.dark) darkens the shared stage, never the old arena and its fight HUD (S0 finding 7).
    const goDark = async () => {
      await page.evaluate(() => window.__studio.commands.run('measure.dark'))
      await page.waitForTimeout(400)
      const s = await stageNow(page)
      return { key: await page.evaluate(() => window.__studio.arena().key), legacy: s.legacy, backdrop: await page.evaluate(() => document.documentElement.classList.contains('studio-backdrop')) }
    }
    r.measureDarkPractice = await goDark()
    await ws('character')
    r.measureDarkCharacter = await goDark()
    for (const [where, d] of [['Phòng tập', r.measureDarkPractice], ['Nhân vật', r.measureDarkCharacter]])
      check(d.key === 'neutral-grid:dark' && !d.legacy && d.backdrop, `Nền tối in ${where} does not darken the stage: ` + JSON.stringify(d))
    say('modes', JSON.stringify(r))
    await page.close()
  }

  // ---- 6. the VFX library's reference room (N3): the main scene's backdrop in its own renderer ----
  {
    page = await open('?ws=library')
    const r = (report.library = { card: 'fireball' })
    const ground = (m) => page.evaluate((x) => window.__studio.commands.run('arena.ground', x), m).then(() => page.waitForTimeout(400))
    // The main scene in the same viewport cell first, in both modes.
    const main = {}
    await page.evaluate(() => window.__studio.ui.stage(true)) // the grid lies over it (UX11)
    for (const m of ['dark', 'light']) {
      await ground(m)
      main[m] = corners(await frame(page, 'library-main-' + m))
    }
    await ground('dark')
    // The card's room, as "Thử trên sân" opens it (the cell keeps its size).
    await page.evaluate((id) => window.__studio.vfx.shelf(id), r.card)
    await page.waitForFunction(() => window.__studio.vfx.room()?.id === 'vendor' && document.querySelector('#studio [data-hook="view"]'), null, { timeout: 30000 })
    // The room's canvas keeps its drawing buffer: read it alone, without the panels over the cell.
    const roomFrame = async (name) => {
      await page.waitForTimeout(600)
      const url = await page.evaluate(() => document.querySelector('#studio [data-hook="view"]').toDataURL('image/png'))
      const png = Buffer.from(url.split(',')[1], 'base64')
      fs.writeFileSync(path.join(shots, name + '.png'), png)
      const img = await decode(png)
      return { img, cell: [0, 0, img.w, img.h] }
    }
    for (const m of ['dark', 'light']) {
      await page.evaluate((x) => window.__studio.commands.run('room.stage', x), m)
      // Held on its first frame: the fireball's burst reaches a corner later in its play.
      await page.evaluate(() => window.__studio.vfx.seek(0))
      const c = corners(await roomFrame('library-room-' + m))
      r[m] = { main: main[m], room: c, apart: apart(c, main[m]) }
      check(r[m].apart <= 2, `the library's room (${m}): the corners are ${r[m].apart} levels from the main scene's ${JSON.stringify(c)} vs ${JSON.stringify(main[m])}`)
    }
    await page.evaluate(() => window.__studio.commands.run('room.stage', 'dark'))
    say('library', JSON.stringify(r))
    await page.close()
  }

  // ---- 7. every VFX room on the shared stage through `look` (audit rows 11 and 18) ----
  {
    page = await open()
    await show(page, 'VFX')
    await page.waitForTimeout(400)
    const r = (report.rooms = {})
    const main = {}
    let cell
    for (const m of ['dark', 'light']) {
      await page.evaluate((x) => window.__studio.commands.run('arena.ground', x), m)
      await page.waitForTimeout(400)
      const f = await frame(page, 'rooms-main-' + m)
      cell = f.cell
      main[m] = corners(f)
    }
    const roomShot = async (name) => {
      await page.waitForTimeout(500)
      const url = await page.evaluate(() => document.querySelector('#studio [data-hook="view"], canvas[data-hook="view"]').toDataURL('image/png'))
      const png = Buffer.from(url.split(',')[1], 'base64')
      fs.writeFileSync(path.join(shots, name + '.png'), png)
      const img = await decode(png)
      return { img, cell: [0, 0, img.w, img.h] }
    }
    // The cinematic casts draw the sets of tools/eclipse-three and tools/twin-casts at hundreds of metres: not rooms
    // of the stage (docs/research/studio-audit.md row 18).
    const rooms = (await page.evaluate(() => window.__studio.vfx.rooms())).filter((x) => x.ready && !/360°/.test(x.topics)).map((x) => x.id)
    // What a room may show at a corner on its first frame instead of the stage: Tứ Linh's set and grade are the sealed
    // library's (packages/vfx/library/bloom*.mjs, byte for byte); its stage is checked by kind and mode only.
    const COVERED = new Set(['bloom'])
    // How each room is put on show: the scene on the stage (Nhật thực's duel is vfxlib's own scene), or a sample.
    const SETUP = {
      eclipse: [['room.scene', 'Quỹ đạo lam']],
      materials: [['room.find', 'rong'], ['click', 'mat:divine-flame-dragon']],
    }
    const tried = []
    for (const id of rooms) {
      await page.evaluate((i) => window.__studio.vfx.open(i), id)
      await page.evaluate(() => window.__studio.tl.stop(true))
      const x = (r[id] = {})
      // A shader sample first (materials opens on one): a plain background of the look's colour, no floor.
      if (id === 'materials') {
        for (const m of ['dark', 'light']) {
          await page.evaluate((v) => window.__studio.commands.run('room.stage', v), m)
          const st = await page.evaluate(() => window.__studio.vfx.roomStage())
          const f = await roomShot(`room-${id}-shader-${m}`)
          const hex = st[0]?.colour ?? '#000000', want = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
          const c = corners(f).slice(0, 2)
          x['shader-' + m] = { stage: st, top: c, apart: apart(c, [want, want]) }
          check(st.length === 1 && st[0].kind === 'plain' && st[0].mode === m, `${id} (shader sample, ${m}): ${JSON.stringify(st)}`)
          check(x['shader-' + m].apart <= 2, `${id} (shader sample, ${m}): the top corners ${JSON.stringify(c)} are not the look's colour ${hex}`)
        }
      }
      for (const [cmd, arg] of SETUP[id] ?? []) {
        if (cmd === 'click') {
          await page.click('#studio [data-hook="room-panel"] button[data-cmd="room.sample"]:not([hidden]) >> nth=0')
          await page.waitForFunction((a) => window.__studio.vfx.active()?.id === a, arg, { timeout: 20000 })
          await page.evaluate(() => window.__studio.tl.stop(true))
        } else await page.evaluate(([c, a]) => window.__studio.commands.run(c, a), [cmd, arg])
        await page.waitForTimeout(300)
      }
      for (const m of ['dark', 'light']) {
        await page.evaluate((v) => window.__studio.commands.run('room.stage', v), m)
        await page.evaluate(() => window.__studio.vfx.seek(0))
        const st = await page.evaluate(() => window.__studio.vfx.roomStage())
        // The same places in the frame: a room's canvas may be smaller than the cell (materials draws 640 x 440), and a
        // patch of the same pixels would reach further into the vignette.
        const f = await roomShot(`room-${id}-${m}`)
        const c = corners(f, [f.cell[2] / cell[2], f.cell[3] / cell[3]])
        x[m] = { stage: st, room: c, main: main[m], apart: apart(c, main[m]) }
        check(st.length > 0 && st.every((s) => s.kind === 'look' && s.mode === m && s.root), `${id} (${m}) is not on the shared stage through look: ${JSON.stringify(st)}`)
        // UX14: a room seen from afar has its light floor gone into the backdrop, up to 8 levels from the floor close by.
        if (!COVERED.has(id)) check(m === 'light' ? apart(c.slice(0, 2), main[m].slice(0, 2)) <= 2 && x[m].apart <= 8 : x[m].apart <= 2, `${id} (${m}): the corners are ${x[m].apart} levels from the main scene's ${JSON.stringify(c)} vs ${JSON.stringify(main[m])}`)
      }
      tried.push(id)
      say(`room ${id}: dark ${x.dark.apart}, light ${x.light.apart}` + (COVERED.has(id) ? ' (its own set and grade at the corners)' : ''))
      await page.evaluate(() => window.__studio.vfx.close())
      await page.waitForTimeout(200)
    }
    r.tried = tried
    check(tried.length >= 12, 'only ' + tried.length + ' rooms tried: ' + tried.join(' '))
    await page.evaluate(() => window.__studio.commands.run('room.stage', 'dark'))
    await page.close()
  }
} finally {
  report.errors = errors
  report.failures = failures
  fs.writeFileSync(path.join(shots, 'stagekit.json'), JSON.stringify(report, null, 1))
  await browser.close()
  await server.close()
}
for (const e of errors) console.log('  page error: ' + e)
console.log(`studio-stagekit: ${failures.length} failures, ${errors.length} page errors -> ${path.join(shots, 'stagekit.json')}`)
if (!RECORD) {
  assert.equal(errors.length, 0, 'page errors')
  assert.equal(failures.length, 0, failures.join('\n'))
}
