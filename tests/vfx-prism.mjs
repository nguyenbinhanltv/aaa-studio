// The last rooms of the VFX library (docs/studio/guide.md): Bàn phối with the browser checks of the library's
// studio-test.mjs, three of the 66 material samples, every room opened and closed in turn, and the rooms at 1024 x 768.
// Pictures are compared with a tolerance, never by hash: this machine's GPU does not draw the same pixels twice (up to
// 48 pixels one level apart, V8). Headless and muted, port 14247.
//   node tests/vfx-prism.mjs <buildDir> [part...]      parts: prism materials tour fail layout (default all)
// Needs a build folder (DIST or argv); exits 2 with this usage otherwise.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const USAGE = 'node tests/vfx-prism.mjs <buildDir> [part...]   (parts: prism materials tour fail layout)'
const outDir = buildDir(USAGE, true)
const PARTS = ['prism', 'materials', 'tour', 'fail', 'layout']
const want = process.argv.slice(3).filter((p) => PARTS.includes(p))
const parts = want.length ? want : PARTS
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vfx-prism-'))
process.env.STUDIO_NOTES_DIR = tmp // before Vite reads its config
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14247 } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const report = {}
const say = (...a) => console.log(...a)
/** Checks that do not stop the run: each failure is printed and counted, and the run fails at its end. */
const failures = []
const soft = (f) => (...a) => {
  try {
    f(...a)
  } catch (e) {
    if (!(e instanceof assert.AssertionError)) throw e
    failures.push(e.message)
    console.log('CHECK FAILED', e.message.split('\n').slice(0, 8).join('\n'))
  }
}
const check = Object.assign(soft(assert), { equal: soft(assert.equal), deepEqual: soft(assert.deepEqual), match: soft(assert.match), notEqual: soft(assert.notEqual) })
/** Pictures within this many pixels more than two levels apart are the same picture; a change is at least DIFFER. */
const SAME = 16,
  DIFFER = 200

async function open(url, viewport = { width: 1366, height: 768 }) {
  const page = await browser.newPage({ viewport, acceptDownloads: true })
  page.on('pageerror', (e) => { errors.push(url + ' ' + e.message); console.log('page error stack:', url, e.stack) })
  page.on('console', (m) => { if (m.type() === 'error') errors.push(url + ' ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(url + ' ' + r.status() + ' ' + r.url()) })
  page.js = []
  page.on('request', (r) => { if (/\.m?js(\?|$)/.test(r.url())) page.js.push(new URL(r.url()).pathname) })
  await page.goto(demoURL(base + url))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  // Studio v2 G9b: __studio.ready settles once the first item is on stage.
  await page.waitForFunction(() => window.__studio?.vfx && window.__studio.ready, null, { timeout: 30000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(1200)
  // A room puts the stage on the shared one in its dark mode: the arenas' warm-up (apps/studio/arenas/index.ts) builds
  // its backdrop's program with HIYUKI's lights once she has loaded, so the checks that the main renderer links nothing
  // for a room measure the rooms alone.
  await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
  return page
}

try {
  const page = await open('studio?item=hiyuki')
  const v = (fn, arg) => page.evaluate(fn, arg)
  const cmd = (id, arg) => v(([id, arg]) => window.__studio.commands.run(id, arg), [id, arg])
  const canvasCount = () => v(() => document.querySelectorAll('canvas').length)
  // A moment of the library's tests as a frame of the 60 a second clock, whole: the timeline holds whole frames, and a
  // fractional seek is drawn once and then again on its whole frame.
  const at = (ms) => Math.round((ms / 1000) * 60)

  // ---- Pictures: the room canvas read now, kept in the page; compared with a tolerance.
  /** Read the room canvas; returns its index and its numbers (mean, bright pixels, near-white share, colours, GL error). */
  const grab = () => v(() => {
    const c = document.querySelector('canvas[data-hook="view"]'), g = c.getContext('webgl2')
    const w = g.drawingBufferWidth, hgt = g.drawingBufferHeight, px = new Uint8Array(w * hgt * 4)
    g.readPixels(0, 0, w, hgt, g.RGBA, g.UNSIGNED_BYTE, px)
    const kept = (window.__v9shots ??= [])
    kept.push(px)
    let sum = 0, bright = 0, white = 0
    const colors = new Set()
    for (let i = 0; i < px.length; i += 4) {
      const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]
      sum += y
      bright += +(y > 65)
      white += +(y > 250)
      if (i % 32 === 0) colors.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2])
    }
    return { i: kept.length - 1, mean: sum / (w * hgt), bright, white: white / (w * hgt), colors: colors.size, width: w, height: hgt, gl: g.getError() }
  })
  /** Pixels of two grabbed pictures more than two levels apart, and the largest difference. */
  const compare = (a, b) => v(([a, b]) => {
    const A = window.__v9shots[a.i], B = window.__v9shots[b.i]
    if (A.length !== B.length) return { over: Infinity, max: 255 }
    let over = 0, max = 0
    for (let i = 0; i < A.length; i += 4) {
      const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]))
      over += +(d > 2)
      if (d > max) max = d
    }
    return { over, max }
  }, [a, b])
  const same = async (a, b, what) => {
    const d = await compare(a, b)
    check(d.over <= SAME, what + ': not the same picture, ' + JSON.stringify(d))
    return d
  }
  const differ = async (a, b, what) => {
    const d = await compare(a, b)
    check(d.over >= DIFFER, what + ': the picture does not change, ' + JSON.stringify(d))
    return d
  }
  /** The room's picture at a frame (fractions allowed), with an outcome and the layers in `off` switched off. */
  async function shot(frame, off = [], outcome) {
    await v(([frame, off, outcome]) => {
      const x = window.__studio.vfx
      for (const l of x.layers()) if (l.on === off.includes(l.id)) x.setLayer(l.id, !l.on)
      if (outcome && x.active().state.outcome !== outcome) x.outcome(outcome)
      x.seek(frame)
    }, [frame, off, outcome])
    const p = await grab()
    assert.equal(p.gl, 0, 'GL error ' + p.gl)
    return p
  }
  /** The main renderer's program count once it holds still. Studio v3 B2: Kỹ năng VFX brings the fight in on a lean page
   *  (?item=hiyuki), and its warm-up links a program a moment after the workspace opens. */
  async function settled() {
    let programs = -1
    for (let k = 0, same = 0; k < 60 && same < 4; k++) {
      const n = await v(() => window.__studio.vfx.programs())
      same = n === programs ? same + 1 : 0
      programs = n
      await page.waitForTimeout(150)
    }
    return programs
  }
  /** Open a room held still on its first source; every control of its panel must be a command. */
  async function enter(id, state) {
    await show(page, 'VFX')
    const before = { canvases: await canvasCount(), programs: await settled() }
    // The frame it opens on is read in the page, at once: the room plays on while the test asks.
    before.frame = await v(async ([id, state]) => { await window.__studio.vfx.open(id, state); return window.__studio.vfx.active()?.frame }, [id, state])
    await v(() => window.__studio.tl.stop(true))
    await v(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    assert.equal(await v(() => document.querySelectorAll('canvas:not([data-hook="room-panel"] *)').length), before.canvases + 1, id + ': opening the room adds one canvas')
    assert.equal(await v(() => window.__studio.vfx.room()?.id), id)
    assert(await page.isVisible('canvas[data-hook="view"]'), id + ': the room canvas does not show')
    const loose = await v(() => [...document.querySelectorAll('#studio [data-hook="room-panel"] :is(button, input, select)')].filter((n) => !n.dataset.cmd).map((n) => n.outerHTML.slice(0, 80)))
    assert.deepEqual(loose, [], id + ': a control of the room is not a command')
    return before
  }
  /** Leave the room: one canvas fewer, the main renderer as before, nothing left on the room's renderer. */
  async function leave(id, before) {
    await v(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
    assert.equal(await canvasCount(), before.canvases, id + ': closing the room left a canvas')
    assert.equal(await v(() => window.__studio.vfx.programs()), before.programs, id + ': the main renderer linked programs for the room')
    const left = await v(() => window.__studio.vfx.left())
    assert.deepEqual(left, { room: id, geometries: 0, textures: 0 }, id + ': the room left geometries or textures on its renderer')
    return left
  }
  /** Play every frame of the active source, layers cycling; returns the programs the room's renderer linked meanwhile. */
  const sweep = (step = 2) => v((step) => {
    const x = window.__studio.vfx, a = x.active(), ids = x.layers().map((l) => l.id), p0 = x.roomPrograms()
    for (let f = 0; f < a.frames; f += step) {
      ids.forEach((l, i) => x.setLayer(l, (f / step) % (ids.length + 2) !== i + 1))
      x.seek(f)
    }
    for (const l of ids) x.setLayer(l, true)
    return x.roomPrograms() - p0
  }, step)
  /** A file the room saves when a command's button is clicked. */
  async function saved(id) {
    // Through the command, as its button would: the layout part checks that the buttons can be reached.
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), cmd(id)])
    assert.equal(await d.failure(), null)
    const file = path.join(tmp, d.suggestedFilename())
    await d.saveAs(file)
    return file
  }
  /** A stroke on the paint pad with the mouse, between two points given as fractions of the pad's canvas. */
  async function stroke(x0, y0, x1, y1) {
    const pad = page.locator('#studio canvas[data-hook="paint-pad"]')
    await pad.scrollIntoViewIfNeeded()
    const b = await pad.boundingBox()
    await page.mouse.move(b.x + b.width * x0, b.y + b.height * y0)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width * x1, b.y + b.height * y1, { steps: 5 })
    await page.mouse.up()
  }
  const pad = () => v(() => window.__studio.vfx.pad())
  const stats = () => page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-stats"]')

  if (parts.includes('prism')) {
    const { recipes, budget } = await import('../packages/vfx/library/prism.mjs')
    await v(() => localStorage.removeItem('studio-demo:vesper_prism_presets_v1'))
    const before = await enter('prism')
    const a = await v(() => window.__studio.vfx.active())
    check.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.length], ['lib:prism', 180, 'pure', 'library', 'room', 0])
    // The player opens every source at its start and plays (the lab opened 1340 ms in, held); a theme goes to its
    // opening moment, held.
    check(before.frame < 10, 'the room does not open at its start: frame ' + before.frame)
    const ids = (await v(() => window.__studio.vfx.layers())).map((l) => l.id)
    check.deepEqual(ids, ['slash', 'bloom', 'dissolve', 'shards', 'network', 'world'])
    // studio-test.mjs: each of the six switches changes the picture at 1580 ms; the three themes are three pictures.
    const all = await shot(at(1580))
    for (const l of ids) await differ(await shot(at(1580), [l]), all, 'the layer ' + l)
    const themes = []
    for (const r of recipes) {
      await cmd('room.theme', r.name)
      check.equal((await v(() => window.__studio.vfx.room().state)).recipe.name, r.name)
      // The timeline holds whole frames: the opening moment's frame, rounded down.
      check(Math.abs((await v(() => window.__studio.vfx.active().frame)) - (Math.round(1340 / r.speed) / 1000) * 60) < 1, r.name + ' does not go to its opening moment: frame ' + (await v(() => window.__studio.vfx.active().frame)))
      check.equal(await v(() => window.__studio.vfx.active().frames), Math.round(Math.round(3000 / r.speed) * 0.06), r.name + ': the source is not 3000 / speed ms long')
      themes.push(await shot(at(1100)))
    }
    await differ(themes[0], themes[1], 'Thiên Hồ against Xích Diệm')
    await differ(themes[1], themes[2], 'Xích Diệm against Nguyệt Ảnh')
    await differ(themes[0], themes[2], 'Thiên Hồ against Nguyệt Ảnh')
    await cmd('room.theme', recipes[0].name)
    // The same moment twice, forward, back and forward again.
    const pose = await shot(at(1340))
    await shot(at(2400))
    await shot(at(300))
    const again = await shot(at(1340))
    const twice = await same(again, pose, '1340 ms the second time')
    check(pose.bright > 1000 && pose.white < 0.12, 'the opening moment is dark or blown out ' + JSON.stringify(pose))
    // 69: seven casters at 1640 ms share 1,000 particles; references/studio.md's 39 draw calls and 28,912 triangles.
    await cmd('room.count', '7')
    await shot(at(1640))
    const seven = await stats()
    check.match(seven, /^1000 \/ 1000 hạt · \d+ lệnh vẽ · [\d\u202f]+ △$/, 'stats at seven casters: ' + seven)
    const [, calls, tris] = /· (\d+) lệnh vẽ · ([\d\u202f]+) △/.exec(seven)
    await cmd('room.limit', 400)
    await cmd('room.count', '3')
    await shot(at(1640))
    check.match(await stats(), /^400 \/ 400 hạt/, 'three casters, 400 particles: ' + (await stats()))
    check.equal(budget(3, 400).reduce((a, b) => a + b), 400)
    await cmd('room.limit', 0)
    await shot(at(1640))
    check.match(await stats(), /^0 \/ 0 hạt/)
    await cmd('room.limit', 1000)
    await cmd('room.count', '1')
    // Thang xám is the canvas's look only; the picture read stays in colour.
    const colour = await shot(at(1340))
    await cmd('room.gray', true)
    check.equal(await page.$eval('canvas[data-hook="view"]', (c) => c.style.filter), 'grayscale(1)')
    await same(await shot(at(1340)), colour, 'Thang xám changed the picture read')
    await cmd('room.gray', false)
    // 63: another seed, other colours, more emission: other pictures; the field is a 256 x 256 PNG. Its button is a button's
    // height, not the picture's beside it.
    const tall = await page.$eval('#studio [data-cmd="room.roll"]', (b) => b.getBoundingClientRect().height)
    check(tall <= 32, 'Tạo vân is ' + tall + ' px high')
    await cmd('room.roll')
    check.equal((await v(() => window.__studio.vfx.room().state)).recipe.seed, recipes[0].seed + 1)
    await differ(await shot(at(1340)), colour, 'a new seed')
    const png = fs.readFileSync(await saved('room.field'))
    check.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [256, 256], 'element.png is not 256 x 256')
    await cmd('room.theme', recipes[0].name)
    await cmd('room.tone', '#ff1023')
    await differ(await shot(at(1340)), colour, 'the body colour')
    await cmd('room.emission', 3.5)
    check.equal((await v(() => window.__studio.vfx.room().state)).recipe.emission, 3.5)
    // The speed: the source's length follows, the moment of the cast is kept.
    await shot(at(1000))
    await cmd('room.speed', 2)
    const fast = await v(() => window.__studio.vfx.active())
    check.deepEqual([fast.frames, Math.round(fast.frame)], [90, 30], 'speed 2: 1500 ms long, 1000 ms becomes 500 ms')
    check.deepEqual(fast.markers.map((m) => +m.frame.toFixed(3)), [0.98, 1.34, 1.64].map((t) => +((t / 2) * 60).toFixed(3)))
    await cmd('room.theme', recipes[0].name)
    // The scene as a PNG of the canvas's size.
    const scene = fs.readFileSync(await saved('room.capture'))
    check.deepEqual([scene.readUInt32BE(16), scene.readUInt32BE(20)], [colour.width, colour.height], 'scene.png is not the canvas size')
    // 62: the four shapes are four masks and four pictures; the paint pad's checks on Lụa.
    const shapes = [], looks = []
    for (const s of ['silk', 'flame', 'quill', 'shard']) {
      await cmd('room.shape', s)
      shapes.push((await pad()).hash)
      looks.push(await shot(at(1340)))
    }
    check.equal(new Set(shapes).size, 4, 'two shapes are the same mask')
    for (let i = 1; i < 4; i++) await differ(looks[i], looks[0], 'the shape ' + i)
    await cmd('room.shape', 'silk')
    const start = await pad(), drawn = await shot(at(1340))
    check.deepEqual([start.width, start.height, start.steps], [1024, 256, 0])
    await stroke(0.05, 0.35, 0.95, 0.35)
    const one = await pad(), inked = await grab()
    check.notEqual(one.hash, start.hash, 'a stroke does not change the mask')
    await differ(inked, drawn, 'a stroke on the mask')
    await cmd('pad.erase', true)
    await stroke(0.05, 0.6, 0.95, 0.6)
    const two = await pad(), rubbed = await grab()
    check(two.erasing && two.hash !== one.hash, 'the eraser changes nothing')
    await differ(rubbed, inked, 'erasing')
    await cmd('pad.erase', false)
    await cmd('pad.undo')
    check.equal((await pad()).hash, one.hash, 'undo does not give the stroke before back')
    await same(await grab(), inked, 'the picture after undo')
    await cmd('pad.undo')
    check.equal((await pad()).hash, start.hash, 'two undos do not give the original back')
    await same(await grab(), drawn, 'the picture after two undos')
    // A mask PNG out, the original back, in again.
    await stroke(0.05, 0.35, 0.95, 0.35)
    const painted = await pad(), paintedLook = await grab()
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), cmd('pad.export')])
    check.equal(d.suggestedFilename(), 'slash.png')
    const maskPng = path.join(tmp, 'slash.png')
    await d.saveAs(maskPng)
    await cmd('pad.reset')
    check.equal((await pad()).hash, start.hash, 'Nét gốc does not give the drawing back')
    await page.setInputFiles('#studio input[data-cmd="pad.import"]', maskPng)
    await page.waitForFunction((n) => window.__studio.vfx.pad().changes > n, painted.changes + 1, { timeout: 10000 })
    check.equal((await pad()).hash, painted.hash, 'a PNG out and in again is another mask')
    await same(await grab(), paintedLook, 'the picture after the PNG came back')
    // 70: three snapshots kept in the browser; out as the lab's JSON, in again on the same picture.
    for (const r of recipes.slice(1)) {
      await cmd('room.theme', r.name)
      await cmd('room.save')
    }
    await cmd('room.theme', recipes[0].name)
    await stroke(0.05, 0.35, 0.95, 0.35)
    await shot(at(1580), ['network'])
    await cmd('room.name', 'Thử nghiệm')
    await cmd('room.save')
    check.equal(await page.locator('#studio button[data-cmd="room.snapshot"]').count(), 3)
    check.equal(await v(() => JSON.parse(localStorage.getItem('studio-demo:vesper_prism_presets_v1')).length), 3)
    const mine = await shot(at(1340), ['network'])
    const exported = JSON.parse(fs.readFileSync(await saved('room.export'), 'utf8'))
    check.equal(exported.version, 1)
    check.deepEqual(exported.items.map((x) => x.p.name), [recipes[1].name, recipes[2].name, 'Thử nghiệm'])
    check.deepEqual(exported.items[2].layers, [true, true, true, true, false, true])
    check(exported.items.every((x) => x.mask.startsWith('data:image/png;base64,')))
    // Elsewhere, then the file in again: the set grows to six and opens on the first it brought, Xích Diệm.
    await cmd('room.theme', recipes[2].name)
    await cmd('room.count', '3')
    const file = path.join(tmp, 'set.json')
    fs.writeFileSync(file, JSON.stringify({ version: 1, items: [exported.items[2], exported.items[0]] }))
    await page.setInputFiles('#studio input[data-cmd="room.import"]', file)
    await page.waitForFunction(() => document.querySelectorAll('#studio button[data-cmd="room.snapshot"]').length === 5, null, { timeout: 10000 })
    check.equal((await v(() => window.__studio.vfx.room().state)).recipe.name, 'Thử nghiệm')
    check.equal(await v(() => window.__studio.vfx.layers().find((l) => l.id === 'network').on), false, 'the snapshot\'s layers did not come back')
    await cmd('room.count', '1')
    const back = await shot(at(1340), ['network'])
    const roundTrip = await same(back, mine, 'a snapshot out as JSON and in again')
    // Colours from another room's JSON; a broken file or a 25th snapshot changes nothing.
    const fire = path.join(tmp, 'fire.json')
    fs.writeFileSync(fire, JSON.stringify({ style: 'fire', tint: '#ff1023', accent: '#11de34' }))
    await page.setInputFiles('#studio input[data-cmd="room.import"]', fire)
    await page.waitForFunction(() => window.__studio.vfx.room().state.recipe.tone === '#ff1023', null, { timeout: 10000 })
    check.equal(await page.inputValue('#studio input[data-cmd="room.tone"]'), '#ff1023')
    check.equal((await v(() => window.__studio.vfx.room().state)).recipe.name, 'Tam Ấn · fire')
    const bad = path.join(tmp, 'bad.json')
    fs.writeFileSync(bad, JSON.stringify({ version: 1, items: Array.from({ length: 20 }, () => exported.items[0]) }))
    await page.setInputFiles('#studio input[data-cmd="room.import"]', bad)
    await page.waitForTimeout(400)
    check.equal(await page.locator('#studio button[data-cmd="room.snapshot"]').count(), 5, 'a set past 24 was taken')
    // Xóa bản removes the snapshot chosen; the message gives it back, and so does Ctrl+Z after the room was left.
    const copies = () => v(() => JSON.parse(localStorage.getItem('studio-demo:vesper_prism_presets_v1')).map((x) => x.p.name))
    const five = await copies()
    await page.click('#studio button[data-cmd="room.snapshot"] >> nth=4')
    await cmd('room.drop')
    check.deepEqual(await copies(), five.slice(0, 4))
    await page.locator('section[data-ui="toasts"] button', { hasText: 'Hoàn tác' }).last().click({ timeout: 5000 }).catch((e) => check(false, 'a deleted copy cannot be taken back: ' + e.message.split('\n')[0]))
    check.deepEqual(await copies(), five, 'Hoàn tác does not bring the copy back')
    check.equal(await page.locator('#studio button[data-cmd="room.snapshot"]').count(), 5, 'the copy that came back does not show')
    const dropOff = () => page.$eval('#studio button[data-cmd="room.drop"]', (b) => [b.disabled, b.title])
    check.deepEqual(await dropOff(), [false, 'Xóa bản đã lưu đang chọn khỏi trình duyệt'], 'Xóa bản with a copy chosen')
    if ((await copies()).length === 5) await cmd('room.drop')
    check.deepEqual(await dropOff(), [true, 'Chọn một bản đã lưu để xóa.'], 'Xóa bản with no copy chosen')
    // The mask of a copy opened, in a room nothing was drawn in, is there again when the room is, and a reload asks nothing:
    // the set holds it.
    await leave('prism', before)
    await enter('prism', null)
    await page.click('#studio button[data-cmd="room.snapshot"] >> nth=2')
    await page.waitForFunction(() => window.__studio.vfx.room().state.recipe.name === 'Thử nghiệm')
    const copied = await pad()
    check(copied.hash !== start.hash && !copied.drawn, 'a copy opened: ' + JSON.stringify({ start, copied }))
    await leave('prism', before)
    await cmd('history.undo')
    check.deepEqual(await copies(), five, 'Ctrl+Z does not bring the copy back once the room was left')
    await cmd('history.redo')
    await enter('prism')
    const again2 = await pad()
    check.deepEqual([again2.hash, again2.drawn], [copied.hash, false], "a copy's mask is lost with a look away from the room")
    check.equal(await page.locator('#studio button[data-cmd="room.snapshot"]').count(), 4)
    // A drawing that a recipe replaces can be undone.
    await stroke(0.05, 0.6, 0.95, 0.6)
    const over = await pad()
    await cmd('room.theme', recipes[0].name)
    check.equal((await pad()).hash, start.hash)
    await cmd('pad.undo')
    check.equal((await pad()).hash, over.hash, 'a recipe takes a drawing away for good')
    // 0 programs linked while playing after warm().
    await cmd('room.theme', recipes[0].name)
    await cmd('room.count', '7')
    const linked = await sweep(1)
    check.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    await cmd('room.count', '1')
    const left = await leave('prism', before)
    // The snapshots stay in this browser; a note's state opens the room on its recipe and settings.
    const state = { recipe: { ...recipes[2], tone: '#22aa66', emission: 3 }, count: 3, limit: 600, gray: true }
    await enter('prism', state)
    check.deepEqual(await v(() => window.__studio.vfx.room().state), state)
    check.equal(await page.inputValue('#studio input[data-cmd="room.tone"]'), '#22aa66')
    check.equal(await page.locator('#studio button[data-cmd="room.snapshot"]').count(), 4, 'the snapshots did not stay in the browser')
    check.match(await stats(), /^600 \/ 600 hạt|^0 \/ 600 hạt/)
    await leave('prism', before)
    await v(() => localStorage.removeItem('studio-demo:vesper_prism_presets_v1'))
    report.prism = { seven: { calls: +calls, triangles: tris }, twice, roundTrip, left }
    say('prism', JSON.stringify(report.prism))
  }

  if (parts.includes('materials')) {
    // Three of the 66 material samples (the rest: tests/vfx-materials.mjs, outside the gate): the two full-screen
    // ones, which run as the room's own passes, and a creature with its animations and events. Reference only.
    const manifest = JSON.parse(fs.readFileSync(new URL('../vendor/00gamedevs-materials/manifest.json', import.meta.url), 'utf8'))
    const asked = []
    page.on('request', (r) => { const u = new URL(r.url()).pathname; if (/^\/(vfx-)?vendor\/00gamedevs-materials\//.test(u)) asked.push(u.split('/').pop()) })
    const before = await enter('materials')
    check.match(await page.textContent('#studio [data-hook="room-panel"] [data-hook="reference"]'), /^Tham khảo, không phải hiệu ứng của dự án này$/)
    check.equal(await page.locator('#studio [data-hook="room-panel"] button[data-cmd="room.sample"]').count(), 66)
    check.equal(await page.locator('#studio [data-hook="room-panel"] :text("Đặt vào cảnh")').count(), 0, 'a material sample offers "Đặt vào cảnh"')
    // The room opens on Pixel Outline, and asks for that file only.
    check.equal((await v(() => window.__studio.vfx.active())).id, 'mat:pixel-outline')
    check.deepEqual(asked, ['pixel-outline.js'], 'opening the room asked for ' + asked.join(' '))
    const rows = []
    for (const id of ['pixel-outline', 'oil-paint', 'fire-dragon']) {
      const entry = manifest.assets.find((a) => a.id === id)
      if (id !== 'pixel-outline') {
        asked.length = 0
        await cmd('room.sample', entry.name)
        await page.waitForFunction((id) => window.__studio.vfx.active()?.id === 'mat:' + id, id, { timeout: 20000 })
        // Its own file, and for Oil Paint the tree it paints; nothing else of the package.
        check.deepEqual(asked.sort(), (id === 'oil-paint' ? ['oil-paint.js', 'watercolor-tree-v4.js'] : [id + '.js']).sort(), id + ' asked for ' + asked.join(' '))
      }
      await v(() => window.__studio.tl.stop(true))
      const a = await v(() => window.__studio.vfx.active())
      check.deepEqual([a.origin, a.stage, a.scrub, a.licence.spdx, a.licence.holder, a.licence.sha256], ['vendor', 'room', 'resim', 'MIT', '00GameDevs', entry.sha256])
      const first = await shot(1)
      check(first.colors >= 3, id + ': a flat picture, ' + first.colors + ' colours')
      check.match(await stats(), /^\d+ lệnh vẽ · [\d\u202f]+ tam giác$/)
      const p0 = await v(() => window.__studio.vfx.roomPrograms())
      const later = await shot(40)
      await shot(12)
      const back = await shot(40)
      await same(back, later, id + ': frame 40 after going back')
      if (entry.kind === 'shader' && id !== 'oil-paint') {
        await cmd('room.view', 'before')
        await differ(await shot(40), later, id + ': the scene before the shader')
        await cmd('room.view', 'split')
        await shot(40)
        await cmd('room.view', 'after')
      }
      if (id === 'oil-paint') {
        check.equal(await page.$eval('#studio select[data-cmd="room.view"]', (s) => [s.options[0].textContent, s.options[2].disabled].join()), 'Sơn dầu,true')
      }
      if (id === 'fire-dragon') {
        const clips = await page.$$eval('#studio select[data-cmd="room.anim"] option', (o) => o.map((x) => x.value))
        check.deepEqual(clips, entry.animations)
        for (const c of clips) {
          await cmd('room.anim', c)
          check.equal((await v(() => window.__studio.vfx.room().state)).animation, c)
          await shot(2)
        }
        // cast_fireball: stepped to its release, the event is heard and shown.
        await cmd('room.anim', 'cast_fireball')
        const release = (await v(() => window.__studio.vfx.active().markers)).find((m) => m.kind === 'fireball_release')
        check(release, 'no fireball_release marker')
        for (let f = 0; f <= Math.ceil(release.frame) + 2; f += 4) await v((f) => window.__studio.vfx.seek(f), f)
        await v((f) => window.__studio.vfx.seek(f), Math.ceil(release.frame) + 2)
        check.match(await page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-event"]'), /fireball_release · \d\.\d\d s/)
      }
      const linked = (await v(() => window.__studio.vfx.roomPrograms())) - p0
      check.equal(linked, 0, id + ': playing after warm() linked ' + linked + ' programs')
      rows.push([id, first.colors, await stats()])
    }
    // The backdrop switch only shows for the distortion sample.
    check.equal(await page.isVisible('#studio [data-cmd="room.backdrop"]'), false)
    // The search as in the Studio's other lists: the words in any order, ArrowDown to the first found, Enter takes it.
    const find = page.locator('#studio [data-cmd="room.find"]')
    await find.fill('spell indicator')
    const found = await page.$$eval('#studio button[data-cmd="room.sample"]:not([hidden])', (b) => b.map((e) => e.dataset.id))
    await find.fill('indicator spell')
    check.deepEqual(await page.$$eval('#studio button[data-cmd="room.sample"]:not([hidden])', (b) => b.map((e) => e.dataset.id)), found, 'two words the other way round')
    check(found.length > 0 && found.length < 66, 'the search finds ' + found.length)
    await find.press('ArrowDown')
    check.equal(await v(() => document.activeElement.dataset.id), found[0], 'ArrowDown does not go to the first sample found')
    await find.press('Enter')
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === 'mat:' + id, found[0], { timeout: 5000 }).catch(() => check(false, 'Enter does not open the first sample found'))
    // A colour picked for a sample is there again when the room is.
    await cmd('room.sample', manifest.assets.find((a) => a.id === 'custom-fire').name)
    await page.waitForFunction(() => window.__studio.vfx.active()?.id === 'mat:custom-fire', null, { timeout: 20000 })
    await v(() => window.__studio.tl.stop(true))
    const own = await shot(20)
    await cmd('room.tint', '#00ff00')
    const green = await shot(20)
    await differ(green, own, 'the main colour')
    await leave('materials', before)
    await enter('materials')
    check.deepEqual([(await v(() => window.__studio.vfx.active())).id, await page.inputValue('#studio [data-cmd="room.tint"]')], ['mat:custom-fire', '#00ff00'], 'the room does not open again as it was left')
    await same(await shot(20), green, 'the colour picked, after a look away from the room')
    const left = await leave('materials', before)
    // A note's state opens the room on its sample and animation.
    await enter('materials', { id: 'orc-warlord', view: 'after', animation: manifest.assets.find((a) => a.id === 'orc-warlord').animations[1] })
    check.deepEqual(await v(() => window.__studio.vfx.room().state), { id: 'orc-warlord', view: 'after', animation: manifest.assets.find((a) => a.id === 'orc-warlord').animations[1] })
    await leave('materials', before)
    report.materials = { rows, left }
    say('materials', JSON.stringify(report.materials))
  }

  if (parts.includes('tour')) {
    // The ten rooms of the library and the material samples one after another, then out (V9 "Đạt khi"): one room
    // canvas at a time, each room's renderer held nothing when the next one opened, and the page is left with the
    // canvases and the main renderer's programs it had. The page's own three canvases stay (V7: "còn 1 canvas" counts
    // the room canvases, not the game's #field and the Lab's two drawing surfaces).
    await show(page, 'VFX')
    const before = { canvases: await canvasCount(), programs: await settled() }
    const seen = []
    for (const id of ['eclipse', 'arts', 'brush', 'tempest', 'bloom', 'moon', 'wyrm', 'trinity', 'koi', 'prism', 'materials']) {
      await v((id) => window.__studio.vfx.open(id), id)
      await v(() => window.__studio.tl.stop(true))
      check.equal(await v(() => document.querySelectorAll('canvas[data-hook="view"]').length), 1, id + ': not exactly one room canvas')
      const p = await shot(40)
      check(p.colors >= 3, id + ' draws nothing: ' + JSON.stringify(p))
      if (seen.length) check.deepEqual(await v(() => window.__studio.vfx.left()), { room: seen.at(-1), geometries: 0, textures: 0 }, seen.at(-1) + ' left geometries or textures on its renderer')
      seen.push(id)
    }
    await v(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
    check.deepEqual(await v(() => window.__studio.vfx.left()), { room: 'materials', geometries: 0, textures: 0 })
    const after = await v(() => ({ all: document.querySelectorAll('canvas').length, room: document.querySelectorAll('canvas[data-hook="view"], canvas[data-hook="paint-pad"], [data-hook="room-panel"] canvas').length, game: document.querySelectorAll('canvas[data-ready]').length }))
    check.deepEqual(after, { all: before.canvases, room: 0, game: 1 }, 'the rooms left a canvas behind')
    check.equal(await v(() => window.__studio.vfx.programs()), before.programs, 'the main renderer linked programs for the rooms')
    report.tour = { rooms: seen.length, canvases: after.all, kept: await v(() => [...document.querySelectorAll('canvas')].map((c) => c.id || c.className || 'canvas')) }
    say('tour', JSON.stringify(report.tour))
  }

  if (parts.includes('fail')) {
    // U0.4 (docs/planning/studio-upgrade.md): a room whose mount throws leaves nothing behind. Cẩm Lý is made to throw
    // half way through its mount, once its stage is dressed, by a saved state whose `variant` throws when read; the
    // panel, the room canvas, its commands and the game's rate 0 must all be undone, and the reason toasted.
    await show(page, 'VFX')
    const before = await v(() => ({ canvases: document.querySelectorAll('canvas').length, rate: window.__studio.vfx.gameRate() }))
    check(before.rate > 0, 'the game is already stopped before the room opens: ' + before.rate)
    const thrown = await v(() => window.__studio.vfx.open('koi', { get variant() { throw new Error('U0.4 mount') } }).then(() => null, (e) => e.message))
    check.equal(thrown, 'U0.4 mount', 'opening a room whose mount throws does not throw its reason')
    const after = await v(() => ({
      room: window.__studio.vfx.room(),
      stage: window.__studio.vfx.roomStage(),
      panels: document.querySelectorAll('[data-hook="room-panel"]').length,
      views: document.querySelectorAll('canvas[data-hook="view"]').length,
      canvases: document.querySelectorAll('canvas').length,
      rate: window.__studio.vfx.gameRate(),
      commands: window.__studio.commands.list().filter((c) => c.group === 'Phòng' && c.enabled).map((c) => c.id),
      left: window.__studio.vfx.left()?.room,
      toast: [...document.querySelectorAll('section[aria-label="Thông báo"] [role="alert"]')].map((n) => n.textContent).find((t) => t.includes('U0.4 mount')) ?? null,
    }))
    check.deepEqual(
      { ...after, toast: !!after.toast },
      { room: null, stage: null, panels: 0, views: 0, canvases: before.canvases, rate: before.rate, commands: [], left: 'koi', toast: true },
      'a room whose mount threw left something behind',
    )
    // The shell is not wedged: a room opens (the game stops) and closes (the game gets its rate back). The last two start a
    // source while they mount.
    for (const id of ['eclipse', 'materials', 'vendor']) {
      await v((id) => window.__studio.vfx.open(id), id)
      check.equal(await v(() => window.__studio.vfx.gameRate()), 0, 'the game runs under an open room: ' + id)
      check.equal(await v(() => document.querySelectorAll('[data-hook="room-panel"]').length), 1, 'not one room panel after a failed open')
      await v(() => window.__studio.vfx.close())
      check.equal(await v(() => window.__studio.vfx.gameRate()), before.rate, 'closing the room does not give the game its rate back: ' + id)
    }
    report.fail = { toast: after.toast, rate: before.rate }
    say('fail', JSON.stringify(report.fail))
  }

  await page.close()

  if (parts.includes('layout')) {
    // studio-test.mjs's layout check, on the Studio's smallest desk, 1024 x 768: the room's picture shows, its panel
    // does not spill sideways and its last control can be reached.
    const small = await open('studio?item=hiyuki', { width: 1024, height: 768 })
    const rows = []
    // What one uses first shows, the rest folds: these panels were up to 2.4 times as long as their view, and nothing folded.
    // A section opened is open again with its room.
    const sections = () => small.$$eval('#studio [data-hook="room-panel"] details', (all) => all.map((d) => [d.dataset.fold, d.open]))
    for (const [id, folded] of [['brush', 2], ['bloom', 1], ['moon', 2], ['wyrm', 2], ['trinity', 2], ['koi', 2], ['prism', 4]]) {
      await small.evaluate((id) => window.__studio.vfx.open(id), id)
      const long = await small.$eval('#studio [data-hook="room-panel"]', (p) => { while (!/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement; return p.scrollHeight / p.clientHeight })
      const folds = await sections()
      check(folds.length === folded && folds.every(([, open]) => !open) && long < 1.5, id + ': the panel is ' + long.toFixed(2) + ' times its view, its sections ' + JSON.stringify(folds))
      rows.push([id, +long.toFixed(2), folds.length])
    }
    await small.click('#studio [data-hook="room-panel"] details[data-fold="mask"] > summary')
    await small.evaluate(async () => { await window.__studio.vfx.close(); await window.__studio.vfx.open('prism') })
    check.deepEqual((await sections()).filter(([, open]) => open), [['mask', true]], 'the section left open')
    for (const [id, last] of [['prism', 'room.import'], ['materials', 'room.backdrop']]) {
      await show(small, 'VFX')
      // The room's panel is in the browser column, folded at 1024 x 768: open it (the old id tab:VFX did, F2 dropped it).
      await show(small, 'panel:browser')
      await small.evaluate((id) => window.__studio.vfx.open(id), id)
      await small.evaluate(() => window.__studio.tl.stop(true))
      await small.evaluate(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
      const box = await small.$eval('canvas[data-hook="view"]', (c) => { const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
      check(box[0] >= 300 && box[1] >= 200, id + ': the room picture is ' + box.join(' x ') + ' at 1024 x 768')
      const spill = await small.$eval('#studio [data-hook="room-panel"]', (p) => p.scrollWidth - p.clientWidth)
      check(spill <= 1, id + ': the room panel spills ' + spill + ' px sideways at 1024 x 768')
      const target = small.locator(`#studio [data-hook="room-panel"] [data-cmd="${last}"]`).first()
      if (id === 'materials') {
        // A sample on its way says so in the view, not at the foot of a panel longer than it.
        const file = (u) => u.pathname.endsWith('/custom-shield.js')
        await small.route(file, async (r) => { await new Promise((done) => setTimeout(done, 1500)); await r.continue() })
        await small.locator('#studio [data-cmd="room.sample"][data-id="custom-shield"]').click()
        const line = await small.locator('#studio [data-hook="room-panel"] [data-hook="progress"]').evaluate((p) => {
          const r = p.getBoundingClientRect()
          let view = p
          while (!/auto|scroll/.test(getComputedStyle(view).overflowY)) view = view.parentElement
          return { text: p.textContent, seen: !p.hidden && document.elementFromPoint(r.left + 8, r.top + r.height / 2) === p && r.bottom <= view.getBoundingClientRect().bottom + 0.5 }
        })
        check(line.seen && line.text.startsWith('Đang tải '), 'the line of a sample on its way: ' + JSON.stringify(line))
        await small.waitForFunction(() => window.__studio.vfx.active()?.id === 'mat:custom-shield', null, { timeout: 20000 })
        await small.unroute(file)
      }
      if (id === 'materials') await small.evaluate(() => window.__studio.commands.run('room.sample', 'Spatial distortion shader'))
      if (id === 'materials') await small.waitForFunction(() => window.__studio.vfx.active()?.id === 'mat:custom-distortion', null, { timeout: 20000 })
      await target.scrollIntoViewIfNeeded()
      check(await target.isVisible(), id + ': ' + last + ' cannot be reached at 1024 x 768')
      rows.push([id, box.join('x'), spill])
      await small.evaluate(() => window.__studio.vfx.close())
    }
    await small.close()
    report.layout = rows
    say('layout', JSON.stringify(rows))
  }

  assert.deepEqual(errors, [], 'page errors')
  assert.deepEqual(failures, [], failures.length + ' checks failed')
  say('vfx-prism passed', JSON.stringify(report))
} catch (e) {
  console.error('FAILED', e.stack || e.message)
  if (errors.length) console.error(errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
  fs.rmSync(tmp, { recursive: true, force: true })
}
