// A page of the Studio whose stage is measured: tests/studio-stagekit.mjs, and the project's half of it.
//   const it = await stagePage({ usage, port })     serves the build named on the command line; muted, 1366 x 768
//   it.open(query), it.frame(page, name), it.roomFrame(page, name), it.stageNow(page), it.programs(page), it.pick(page, id, ms)
//   it.check(ok, message), it.say(...), it.report, it.errors, await it.end(name)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { demoURL } from './demo-url.mjs'
import { apart, corners, decoder, median } from './stage-corners.mjs'
import { buildDir, launch, show } from './studio-page.mjs'
import { temporary } from './tmp.mjs'

export async function stagePage({ usage, port, slow = [], record = false }) {
  const outDir = buildDir(usage, true)
  if (!fs.existsSync(path.join(outDir, 'index.html'))) { console.error('no build in ' + outDir); process.exit(2) }
  const shots = path.join(outDir, 'stagekit')
  fs.mkdirSync(shots, { recursive: true })
  process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
  const browser = await launch()
  const errors = [], failures = [], report = { record }
  const decode = await decoder(browser) // pictures are decoded in a page of their own
  return {
    shots, errors, report,
    check(ok, msg) { if (!ok) { failures.push(msg); console.log('  FAIL ' + msg) } },
    say: (...a) => console.log(' ', ...a),
    async open(query = '') {
      const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      page.on('pageerror', (e) => errors.push(query + ' ' + e.message))
      await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio' + query))
      await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      await page.evaluate(() => window.__studio.ready)
      await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
      await page.waitForTimeout(800)
      return page
    },
    /** The canvas alone (the Studio's panels and the fight's HUD hidden), and the viewport cell. */
    async frame(page, name) {
      const cell = await page.evaluate(() => { const r = window.__studio.ui.viewport(); return [r.x, r.y, r.width, r.height].map(Math.round) })
      await page.evaluate(() => { for (const id of ['studio', 'hud']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden' } })
      await page.waitForTimeout(120)
      const png = await page.screenshot()
      await page.evaluate(() => { for (const id of ['studio', 'hud']) { const e = document.getElementById(id); if (e) e.style.visibility = '' } })
      if (name) fs.writeFileSync(path.join(shots, name + '.png'), png)
      return { img: await decode(png), cell }
    },
    /** A room's canvas keeps its drawing buffer: read alone, without the panels over the cell. */
    async roomFrame(page, name) {
      await page.waitForTimeout(600)
      const url = await page.evaluate(() => document.querySelector('#studio [data-hook="view"], canvas[data-hook="view"]').toDataURL('image/png'))
      const png = Buffer.from(url.split(',')[1], 'base64')
      fs.writeFileSync(path.join(shots, name + '.png'), png)
      const img = await decode(png)
      return { img, cell: [0, 0, img.w, img.h] }
    },
    stageNow: (page) => page.evaluate(() => (typeof window.__studio.stage === 'function' ? window.__studio.stage() : { arena: window.__studio.arena().id })),
    programs: (page) => page.evaluate(() => window.__studio.arena().programs),
    /** Puts an item on stage and waits as long as its kind needs. `slow`: the items whose file comes on their first show. */
    async pick(page, id, ms) {
      const ok = await page.evaluate((i) => window.__studio.choose(i).then(() => true, () => false), id)
      await page.waitForTimeout(ms ?? (slow.includes(id) ? 4000 : id.startsWith('w:') ? 1400 : 1600))
      return ok
    },
    async end(name) {
      const file = path.join(shots, name + '.json')
      Object.assign(report, { errors, failures })
      fs.writeFileSync(file, JSON.stringify(report, null, 1))
      await browser.close()
      await server.close()
      for (const e of errors) console.log('  page error: ' + e)
      console.log(`${name}: ${failures.length} failures, ${errors.length} page errors -> ${file}`)
      if (record) return
      assert.equal(errors.length, 0, 'page errors')
      assert.equal(failures.length, 0, failures.join('\n'))
    },
  }
}

/** The backdrop beside the subject (the viewport cell's left and right thirds, rows above the floor): the share of
 *  pixels more than 12 levels off their row's median. The cyclorama is a smooth vertical sweep, so on the stage it is 0. */
export function busy({ img, cell }) {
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

/** The corners of the main scene in the viewport cell, in both modes; and the cell. */
export async function mainCorners(it, page, name) {
  const main = {}
  for (const m of ['dark', 'light']) {
    await page.evaluate((x) => window.__studio.commands.run('arena.ground', x), m)
    await page.waitForTimeout(400)
    const f = await it.frame(page, `${name}-main-${m}`)
    main.cell = f.cell
    main[m] = corners(f)
  }
  return main
}

/** A weapon stands on the stage with nothing of an old arena behind it, however it was reached. */
export async function noCliff(it, page, weapon, how, ref) {
  const f = await it.frame(page, 'weapon-' + how), s = await it.stageNow(page)
  const r = ((it.report.weapon ??= { id: weapon })[how] = { arena: s.arena, legacy: s.legacy, busy: busy(f), corners: apart(corners(f), ref) })
  it.check(s.arena === 'neutral-grid' && !s.legacy, `${weapon} ${how}: arena ${s.arena}, ${s.legacy} objects of the old arena`)
  it.check(r.busy < 0.03, `${weapon} ${how}: the sides are busy (${r.busy}), something stands behind it`)
  it.say(`${weapon} ${how}: ${JSON.stringify(r)}`)
}

// What a room may show at a corner on its first frame instead of the stage: Tứ Linh's set and grade are the sealed
// library's (packages/vfx/library/bloom*.mjs, byte for byte); its stage is checked by kind and mode only.
const COVERED = new Set(['bloom'])
// How each room is put on show: the scene on the stage (Nhật thực's duel is vfxlib's own scene), or a sample.
const SETUP = {
  eclipse: [['room.scene', 'Quỹ đạo lam']],
  materials: [['room.find', 'rong'], ['click', 'mat:divine-flame-dragon']],
}
/** The library's reference room (a card picked, its own renderer) in Tối and Sáng: the corners of its canvas, held on its
 *  first frame (the fireball's burst reaches a corner later), and its cell. `main` too: those of the main scene before it. */
export async function referenceRoom(it, page) {
  await page.evaluate(() => window.__studio.ui.stage(true)) // the grid lies over it (UX11)
  const room = { main: await mainCorners(it, page, 'library') }
  await page.evaluate(() => window.__studio.commands.run('arena.ground', 'dark'))
  await page.waitForTimeout(400)
  // The card's room, as "Thử trên sân" opens it (the cell keeps its size).
  await page.evaluate(() => window.__studio.vfx.shelf('fireball'))
  await page.waitForFunction(() => window.__studio.vfx.room()?.id === 'vendor' && document.querySelector('#studio [data-hook="view"]'), null, { timeout: 30000 })
  for (const m of ['dark', 'light']) {
    await page.evaluate((x) => window.__studio.commands.run('room.stage', x), m)
    await page.evaluate(() => window.__studio.vfx.seek(0))
    const f = await it.roomFrame(page, 'library-room-' + m)
    room.cell = f.cell
    room[m] = corners(f)
  }
  await page.evaluate(() => window.__studio.commands.run('room.stage', 'dark'))
  it.report.library = room
  it.say('library', JSON.stringify(room))
  return room
}

/** Each room stands on the shared stage through `look`, in the mode room.stage chose, and on its first frame the corners
 *  of its canvas are those of `ref` (the library's reference room), in Tối and Sáng. */
export async function roomsOnStage(it, page, rooms, ref) {
  const r = (it.report.rooms = {}), { check, say } = it, { cell } = ref
  await show(page, 'VFX')
  await page.waitForTimeout(400)
  for (const id of rooms) {
    await page.evaluate((i) => window.__studio.vfx.open(i), id)
    check((await page.evaluate(() => window.__studio.vfx.room()?.id)) === id, `${id} did not open`)
    await page.evaluate(() => window.__studio.tl.stop(true))
    const x = (r[id] = {})
    // A shader sample first (materials opens on one): a plain background of the look's colour, no floor.
    if (id === 'materials') {
      for (const m of ['dark', 'light']) {
        await page.evaluate((v) => window.__studio.commands.run('room.stage', v), m)
        const st = await page.evaluate(() => window.__studio.vfx.roomStage())
        const f = await it.roomFrame(page, `room-${id}-shader-${m}`)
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
      const f = await it.roomFrame(page, `room-${id}-${m}`)
      const c = corners(f, [f.cell[2] / cell[2], f.cell[3] / cell[3]])
      x[m] = { stage: st, room: c, ref: ref[m], apart: apart(c, ref[m]) }
      check(st.length > 0 && st.every((s) => s.kind === 'look' && s.mode === m && s.root), `${id} (${m}) is not on the shared stage through look: ${JSON.stringify(st)}`)
      // UX14: a room seen from afar has its light floor gone into the backdrop, up to 8 levels from the floor close by.
      if (!COVERED.has(id)) check(m === 'light' ? apart(c.slice(0, 2), ref[m].slice(0, 2)) <= 2 && x[m].apart <= 8 : x[m].apart <= 2, `${id} (${m}): the corners are ${x[m].apart} levels from the reference room's ${JSON.stringify(c)} vs ${JSON.stringify(ref[m])}`)
    }
    say(`room ${id}: dark ${x.dark.apart}, light ${x.light.apart}` + (COVERED.has(id) ? ' (its own set and grade at the corners)' : ''))
    await page.evaluate(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
  }
  await page.evaluate(() => window.__studio.commands.run('room.stage', 'dark'))
}
