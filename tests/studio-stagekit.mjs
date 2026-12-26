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
//    the page from the start. A VRM character (the keeper) loads its file on its first show and is reported only.
// 4. A weapon (the boathook) has no cliff behind it, on its own link and from a link that asks for an old arena
//    (arena=arena) outside the Phòng tập. Each time: the stage, no object of an old arena shown, and the backdrop beside
//    it as plain as the stage: in the left and right thirds of the viewport cell, the rows above the floor (row median
//    brighter than 60), the share of pixels more than 12 levels off their row's median is under 3 % (0.05 % on the stage).
// 5. Sáng and Tối: the Cảnh layer outside the Phòng tập has the two mode buttons, Bloom, Độ nét and Giảm chớp and no
//    arena row, each of them a step Ctrl+Z takes back; Tối makes the corners near black and links no program; each
//    workspace keeps its mode (the VFX library opens on Tối), also after a reload; "Nền tối" in Số đo (measure.dark) is Tối.
// 6. Studio v3 N3: the VFX library's reference room (a card picked, its own renderer) in Tối and Sáng. Its corners are what
//    7 compares with. That they are the main scene's too is seen on Studio Demo, whose picture has the grade the stage kit
//    copies (apps/studio/stagekit/look.ts); harbour draws with the renderer's own pass, without one. Xưởng nhân vật draws on
//    the main stage with the Studio's one renderer (tests/studio-avatar.mjs checks the one WebGL context): nothing to match.
// 7. Audit rows 11 and 18: every room of the Studio's library (apps/studio/vfx/rooms) stands on the shared stage through
//    `look`: __studio.vfx.roomStage() gives every scene it dressed as "look", in the mode room.stage chose, its stage in
//    the scene; and on its first frame the corners of its canvas are within 2 levels of the reference room's in the
//    same mode, in Tối and Sáng (Nhật thực on "Quỹ đạo lam", its duel being vfxlib's own scene; Mẫu vật liệu on an object
//    sample, after its first shader sample, whose plain background must be the look's colour; Tứ Linh by kind and mode
//    only: its library set and grade cover the corners).
// On harbour (tests/lib/harbour.mjs). The Phòng tập, its old arena and its test backdrops, and Studio Demo's own room:
// projects/studio-demo/tests/browser/stagekit.mjs.
import './lib/harbour.mjs'
import fs from 'node:fs'
import { show } from './lib/studio-page.mjs'
import { apart, corners } from './lib/stage-corners.mjs'
import { noCliff, referenceRoom, roomsOnStage, stagePage } from './lib/stage-page.mjs'

const it = await stagePage({ usage: 'node tests/studio-stagekit.mjs <buildDir>', port: 14281, slow: ['keeper'], record: !!process.env.RECORD })
const { check, frame, open, pick, programs, report, say, stageNow } = it

const hasStage = (page) => page.evaluate(() => typeof window.__studio.stage === 'function')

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
  const lazy = new Set(['keeper'])
  check(['keeper', 'crane', 'w:boathook'].every((id) => items.includes(id)), 'the tree has not the keeper, the crane and the boathook: ' + items)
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
  const WEAPON = 'w:boathook'
  for (const [how, query] of [['link', '?item=' + WEAPON], ['link-arena', '?ws=character&item=' + WEAPON + '&arena=arena']]) {
    page = await open(query)
    await page.waitForTimeout(800)
    await noCliff(it, page, WEAPON, how, ref)
    await page.close()
  }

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
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 120000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForTimeout(800)
    r.reloaded = await page.evaluate(() => window.__studio.arena().key)
    check(r.reloaded === 'neutral-grid:dark', 'the mode is not kept over a reload: ' + r.reloaded)
    // "Nền tối" in Số đo (measure.dark) darkens the shared stage (S0 finding 7).
    r.beforeDark = await ws('character')
    check(r.beforeDark === 'studio', 'Nhân vật is dark before Nền tối: ' + r.beforeDark)
    await page.evaluate(() => window.__studio.commands.run('measure.dark'))
    await page.waitForTimeout(400)
    const d = (r.measureDark = { key: await page.evaluate(() => window.__studio.arena().key), backdrop: await page.evaluate(() => document.documentElement.classList.contains('studio-backdrop')) })
    check(d.key === 'neutral-grid:dark' && d.backdrop, 'Nền tối in Nhân vật does not darken the stage: ' + JSON.stringify(d))
    say('modes', JSON.stringify(r))
    await page.close()
  }

  // ---- 6. the VFX library's reference room (N3) ----
  page = await open('?ws=library')
  const sample = await referenceRoom(it, page)
  // Tối is near black in every corner, Sáng is not: a room that kept one mode, or a black canvas, is no reference.
  check(sample.dark.every((c) => Math.max(...c) < 40) && sample.light.every((c) => Math.min(...c) > 100), "the library's room: " + JSON.stringify([sample.dark, sample.light]))
  await page.close()

  // ---- 7. every VFX room of the Studio on the shared stage through `look` (audit rows 11 and 18) ----
  page = await open()
  const rooms = fs.readdirSync(new URL('../apps/studio/vfx/rooms/', import.meta.url)).map((f) => f.replace(/\.ts$/, '')).filter((id) => id !== 'names')
  check(rooms.length >= 11, 'only ' + rooms.length + ' rooms: ' + rooms.join(' '))
  await roomsOnStage(it, page, rooms, sample)
  await page.close()
} finally {
  await it.end('studio-stagekit')
}
