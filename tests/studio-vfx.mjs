// The Studio's effect sources (docs/roadmap.md section 8): one contract, one frame clock (V1); rooms with their own
// renderer, Nhật thực first (V2); six of the reference effects on their shelf (V3); the rooms of group A, one part
// each (V7), and of group B (V8); the "Hồ sơ" tab and its routes on a sample dossier in a temp folder (V5); the skill's
// scripts run from the tab and step 20's performance runs, on dossiers of their own in the same folder (V6). Headless and muted.
//   node tests/studio-vfx.mjs <buildDir> [part...]      parts: sources sample room vendor arts brush tempest bloom moon wyrm trinity koi dossier jobs tour load
//                                                       (default all)
// Needs a build folder (DIST or argv); exits 2 with this usage otherwise.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show, twice } from './lib/studio-page.mjs'

const USAGE = 'node tests/studio-vfx.mjs <buildDir> [part...]   (parts: sources sample room vendor arts brush tempest bloom moon wyrm trinity koi dossier jobs tour load)'
const outDir = buildDir(USAGE, true)
const PARTS = ['sources', 'sample', 'room', 'vendor', 'arts', 'brush', 'tempest', 'bloom', 'moon', 'wyrm', 'trinity', 'koi', 'dossier', 'jobs', 'tour', 'load']
const want = process.argv.slice(3).filter((p) => PARTS.includes(p))
const parts = want.length ? want : PARTS
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-vfx-notes-')) // before Vite reads its config
// V5: the dossiers' root, a temp folder with one sample dossier (spec.sample.json, a brief, a log with one approval).
process.env.STUDIO_VFX_REF = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-vfx-ref-'))
{
  const d = path.join(process.env.STUDIO_VFX_REF, 'sample', 'impact')
  fs.mkdirSync(d, { recursive: true })
  const sample = JSON.parse(fs.readFileSync('.agents/skills/aaa-combat-vfx/assets/spec.sample.json', 'utf8'))
  fs.writeFileSync(path.join(d, 'spec.json'), JSON.stringify(sample, null, 2) + '\n')
  fs.writeFileSync(path.join(d, 'brief.md'), '# brief r1\n')
  fs.writeFileSync(path.join(d, 'log.md'), '2026-12-20 · 00 · r1 · Đã duyệt · "ok"\n2026-12-20 · 01 · r1 · Chờ duyệt\n')
}
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14241 } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const report = {}
const say = (...a) => console.log(...a)

async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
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
  // HIYUKI opens on the "studio" arena, and a room puts the stage on the shared one in its dark mode, whose backdrop
  // the main renderer links a program for the first time it draws it (a page opened on Qingxiao had it already). Visit it
  // once and come back, so the checks that the main renderer links nothing for a room measure the rooms alone.
  const arena = await page.evaluate(() => window.__studio.arena().key)
  await page.evaluate(() => window.__studio.arena('neutral-grid:dark'))
  await page.waitForTimeout(400)
  await page.evaluate((k) => window.__studio.arena(k), arena)
  await page.waitForTimeout(300)
  return page
}
const frames = (page, n) => page.evaluate((n) => new Promise((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go() }), n)

try {
  // HIYUKI, the item the Studio opens on: her katana clips are the clip sources. The VFX drawer entries are the
  // construct's (tacet) two strikes since the fighter's went with Qingxiao on 2026-12-21 (projects/studio-demo/studio/effects/moves.ts);
  // the sources part goes to the construct for them and comes back.
  const page = await open('studio?item=hiyuki')
  const v = (fn, arg) => page.evaluate(fn, arg)
  // The room canvas is drawn by the GPU, and on this machine (ANGLE on D3D11, NVIDIA) the same state drawn again
  // is not always the same picture. Measured on work/7, 30 drawings of each of 13 room frames: 1 level, in at most 91
  // of 508 624 pixels (Long Ấn's 2360 ms, twelve pictures in turn). And Long Ấn's flecks are points under a pixel
  // wide: drawn again, some land one pixel over, so its 2320 ms once differed in 53 to 76 scattered pixels by up to
  // 20 levels. So a picture that must come back (a repeat, an undo, a round trip, a layer that does nothing there)
  // is compared with same(): equal when they differ by more than 2 levels only where a pixel's value is not found
  // again in the other picture one pixel around (a speck that moved), in at most 0.01 % of the pixels, and by 1 or 2
  // levels in at most 0.3 %. A picture that must change is still told apart by its exact hash. probe() keeps the
  // last 64 pictures' pixels by hash for that; the report gives the largest gap same() let through (`noise`).
  await v(() => {
    const x = window.__studio.vfx, raw = x.probe, kept = new Map()
    const near = (a, i, b, j) => Math.abs(a[i] - b[j]) <= 2 && Math.abs(a[i + 1] - b[j + 1]) <= 2 && Math.abs(a[i + 2] - b[j + 2]) <= 2
    /** Is the pixel at i of `a` found in `b` one pixel around? */
    const around = (a, b, i, w, h) => {
      const q = i / 4, x0 = q % w, y0 = (q - x0) / w
      for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y0 + 1); y++)
        for (let x = Math.max(0, x0 - 1); x <= Math.min(w - 1, x0 + 1); x++) if (near(a, i, b, (y * w + x) * 4)) return true
      return false
    }
    x.probe = () => {
      const p = raw()
      const g = document.querySelector('canvas[data-hook="view"]')?.getContext('webgl2')
      if (!p || !g || g.drawingBufferWidth !== p.width || g.drawingBufferHeight !== p.height || kept.has(p.hash)) return p
      const px = new Uint8Array(p.width * p.height * 4)
      g.readPixels(0, 0, p.width, p.height, g.RGBA, g.UNSIGNED_BYTE, px)
      kept.set(p.hash, { px, w: p.width, h: p.height })
      if (kept.size > 64) kept.delete(kept.keys().next().value)
      return p
    }
    window.__probeNoise = [0, 0]
    /** true, or how far apart two pictures probe() kept are: pixels apart beyond a moved speck, at all, and the most. */
    window.__probeSame = (p, q) => {
      if (p === q) return true
      const a = kept.get(p), b = kept.get(q)
      if (!a || !b) return 'not kept'
      if (a.w !== b.w || a.h !== b.h) return 'another size'
      let strong = 0, all = 0, max = 0
      for (let i = 0; i < a.px.length; i += 4) {
        const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]))
        if (!d) continue
        all++, (max = Math.max(max, d))
        if (d > 2 && !(around(a.px, b.px, i, a.w, a.h) && around(b.px, a.px, i, a.w, a.h))) strong++
      }
      const area = a.w * a.h
      if (strong > Math.ceil(area / 10000) || all > Math.ceil((area * 3) / 1000)) return { strong, all, max }
      window.__probeNoise = [Math.max(window.__probeNoise[0], strong), Math.max(window.__probeNoise[1], all)]
      return true
    }
  })
  /** Two room pictures (probe() hashes) are the same within the GPU's noise above. */
  const same = async (p, q, message = 'another picture') => {
    if (p === q) return
    const r = await v(([p, q]) => window.__probeSame(p, q), [p, q])
    assert(r === true, `${message}: ${p} against ${q}, ${JSON.stringify(r)}`)
  }

  if (parts.includes('sources')) {
    // HIYUKI has no VFX drawer entry, and her clips with effects are pure.
    assert.equal((await v(() => window.__studio.vfx.sources())).length, 0, 'HIYUKI has game sources')
    const clips = await v(() => window.__studio.vfx.sources('clip'))
    say('clip sources', clips.length, clips.slice(0, 4).map((s) => s.id).join(' '))
    assert(clips.length > 0 && clips.every((s) => s.scrub === 'pure' && s.id.startsWith('clip:hiyuki:')), 'clip sources')
    // Every VFX drawer entry of the construct is a live source, and nothing else is in the default group.
    await v(() => window.__studio.choose('tacet'))
    await page.waitForTimeout(800)
    const rows = await page.$$eval('#studio [data-cmd="fx.play"]', (n) => n.map((b) => b.dataset.fx))
    const src = await v(() => window.__studio.vfx.sources())
    say('sources', src.length, 'rows', rows.length, rows.join(' '))
    assert.equal(src.length, rows.length, 'one source per VFX entry')
    assert.deepEqual(src.map((s) => s.id), ['game:tacet:parry', 'game:tacet:dodge'], "the construct's two strikes are not its entries")
    assert(src.every((s) => s.scrub === 'live' && s.origin === 'game'), 'a game entry is not live')
    // A live source: the scrub bar is struck through and does not move under the mouse.
    await show(page, 'VFX')
    // On a page opened on HIYUKI the fight loads first (behind the cover), and the strike plays then. The strike is
    // the source while it plays: it goes through the timeline (mount/moves.ts fxHost), which must not drop it.
    await v(() => window.__studio.vfx.pick('game:tacet:parry'))
    await page.waitForFunction(() => window.__studio.vfx.active()?.id === 'game:tacet:parry', null, { timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(400)
    assert.equal(await v(() => window.__studio.vfx.active()?.id), 'game:tacet:parry', 'the strike picked is not the active source')
    const bar = await page.$('#studio [data-hook="scrub"][data-scrub="live"]')
    assert(bar, 'no [data-hook="scrub"][data-scrub="live"]')
    assert.equal(await bar.evaluate((n) => getComputedStyle(n).pointerEvents), 'none', 'the live bar takes the pointer')
    assert(await page.isVisible('#studio [data-hook="source"][data-scrub="live"] [data-hook="source-live"]'), 'no "back to frame" control')
    assert.match(await page.textContent('#studio [data-hook="scrub-note"]'), /chỉ phát lại từ đầu/)
    // Back to frame 30: played again in fixed steps, then held.
    await v(() => window.__studio.vfx.seek(30))
    await frames(page, 4)
    assert.equal(await v(() => window.__studio.replay.fixed()), true, 'not held after "back to frame"')
    assert.equal(await page.textContent('#studio [data-hook="progress"]'), '30/30')
    // U1.7: the transport says so, with its own Tiếp.
    assert.equal(await page.textContent('#studio [data-ui="transport"] [data-ui="hold"]:not([hidden]) [data-hook="hold-text"]'), 'Đang giữ khung 30')
    // Held, the bar stands still: dragging it does not move it (a playing strike moves it on its own).
    const box = await bar.boundingBox()
    const before = await bar.evaluate((n) => n.value)
    await page.mouse.move(box.x + 4, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    assert.equal(await bar.evaluate((n) => n.value), before, 'the live bar moved')
    await page.click('#studio [data-cmd="vfx.resume"]')
    await frames(page, 2)
    assert.equal(await v(() => window.__studio.replay.fixed()), false, 'still held after "▶ Tiếp"')
    assert.equal(await page.isVisible('#studio [data-ui="hold"]'), false, 'the hold chip stays after "▶ Tiếp"')
    // The Kỹ năng tab names the strike, and a preset saved now is the strike's.
    const preset = (name) => v((n) => window.__studio.commands.run('skill.savePreset', n), name)
    assert.equal(await page.textContent('#studio [data-hook="skill-source"] strong'), src[0].name, 'the Kỹ năng tab does not name the strike')
    await preset('c')
    // A clip with effects is pure: the bar scrubs. Back to HIYUKI, where the other parts run.
    await v(() => window.__studio.choose('hiyuki'))
    await page.waitForTimeout(800)
    await v((id) => window.__studio.vfx.pick(id), clips[0].id)
    await page.waitForTimeout(300)
    assert.equal(await page.getAttribute('#studio [data-hook="scrub"]', 'data-scrub'), 'pure')
    // The Kỹ năng tab says whose each preset is before it is pressed: the move on the bar's first, the others under
    // their moves' names, also after another move came on the bar.
    await v(() => window.__studio.ui.show('tab:skill'))
    // The speed curve that is on looks chosen: only a screen reader was told.
    const curves = await page.$$eval('#studio :is([data-cmd="skill.rampReset"], [data-cmd="skill.ramp"])', (l) => l.map((b) => [b.getAttribute('aria-pressed'), getComputedStyle(b).color]))
    const chosen = curves.filter(([on]) => on === 'true')
    assert(curves.length === 4 && chosen.length === 1 && curves.every(([on, colour]) => on === 'true' || colour !== chosen[0][1]), 'the speed curve that is on looks like the others: ' + JSON.stringify(curves))
    const whose = () => page.$$eval('#studio [data-hook="skill-presets"]', (l) => l.map((g) => [g.querySelector('p').textContent, ...[...g.querySelectorAll('[data-cmd="skill.preset"]')].map((b) => b.textContent)]))
    const [one, two] = clips.map((c) => c.name.replace(/ \([\d.,]+ s\)$/, ''))
    await preset('a')
    assert.equal(await page.$$eval('[data-hook="toast"]', (l) => l.at(-1)?.textContent ?? ''), 'Đã lưu preset "a"', 'a new skill preset is saved without a word')
    await v((id) => window.__studio.vfx.pick(id), clips[1].id)
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, clips[1].id, { timeout: 20000 })
    await preset('b')
    assert.deepEqual(await whose(), [['Của chiêu này', 'b'], ['Của chiêu ' + src[0].name, 'c'], ['Của chiêu ' + one, 'a']], 'the presets do not say whose they are')
    await v((id) => window.__studio.vfx.pick(id), clips[0].id)
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, clips[0].id, { timeout: 20000 })
    assert.deepEqual(await whose(), [['Của chiêu này', 'a'], ['Của chiêu ' + src[0].name, 'c'], ['Của chiêu ' + two, 'b']], 'the presets keep the move before')
    // Deleted with the keyboard: told, with Hoàn tác, and the focus goes on to the next preset's button.
    const place = () => v(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent)
    await page.locator('#studio [data-hook="skill-presets"] [data-cmd="skill.preset"]').first().focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    assert.equal(await place(), 'Xóa preset c', 'the focus is lost with a deleted preset')
    const told = page.locator('[data-hook="toast"]').last()
    assert.equal(await told.textContent(), 'Đã xóa preset "a"Hoàn tác', 'a skill preset goes without a word')
    await told.locator('button').click()
    assert.deepEqual((await whose())[0], ['Của chiêu này', 'a'], 'Hoàn tác does not bring the preset back')
    for (const n of ['a', 'b', 'c']) await v((x) => window.__studio.commands.run('skill.removePreset', x), n)
    report.sources = { game: src.length, clips: clips.length }
  }

  if (parts.includes('sample')) {
    // The skill's frame-contract sample on the stage, held still.
    const p0 = await v(() => window.__studio.vfx.programs())
    await v(() => window.__studio.vfx.pick('spec:sample'))
    const p1 = await v(() => window.__studio.vfx.programs())
    await v(() => window.__studio.tl.stop(true))
    await page.waitForTimeout(1500)
    assert.equal(await page.getAttribute('#studio [data-hook="scrub"]', 'data-scrub'), 'pure')
    assert.equal(await v(() => window.__studio.tl.clip), 'spec:sample', 'the sample is not on the timeline')
    // Same frame, same picture.
    const at = async (f) => { await v((f) => window.__studio.vfx.seek(f), f); await frames(page, 3); return v(() => window.__studio.vfx.shot()) }
    // Wait until the held stage stops moving (camera easing, arena light fades): two shots in a row identical, at most 6 s.
    // A fixed wait was not enough on a busy machine (batch 3 gate: seek(40) twice differed by 0.0001).
    for (let i = 0, last = await at(40); i < 20; i++) {
      await page.waitForTimeout(300)
      const now = await at(40)
      if ((await v(([a, b]) => window.__studio.vfx.diff(a, b), [last, now])).changed === 0) break
      last = now
    }
    const a = await at(40), b = await at(40)
    const twice = await v(([a, b]) => window.__studio.vfx.diff(a, b), [a, b])
    const c = await at(10); await at(80); const e = await at(10)
    const back = await v(([a, b]) => window.__studio.vfx.diff(a, b), [c, e])
    const away = await v(([a, b]) => window.__studio.vfx.diff(a, b), [a, c])
    say('seek 40 twice', JSON.stringify(twice), '10→80→10', JSON.stringify(back), '40 vs 10', JSON.stringify(away))
    assert.equal(twice.changed, 0, 'seek(40) twice differs')
    assert.equal(back.changed, 0, 'seek(10) after seek(80) differs')
    assert(away.changed > 0, 'frames 40 and 10 look the same: the sample does not show')
    const check = await v(() => window.__studio.vfx.seekCheck())
    say('seekCheck', JSON.stringify(check))
    assert.deepEqual(check.errors, [], 'seekCheck')
    // Draw calls: frame 44 adds the ring and the sparks, frame 0 neither.
    const calls = async (f) => { await v((f) => window.__studio.vfx.seek(f), f); await frames(page, 4); return v(() => window.__studio.perf.live(1).calls) }
    const c0 = await calls(0), c44 = await calls(44)
    say('draw calls f0', c0, 'f44', c44)
    assert.equal(c44 - c0, 2, 'frame 44 does not add exactly two draws')
    // 120 frames played after warm(): no program linked.
    for (let f = 0; f < 120; f += 2) { await v((f) => window.__studio.vfx.seek(f), f); await frames(page, 1) }
    const p2 = await v(() => window.__studio.vfx.programs())
    say('programs before', p0, 'after warm', p1, 'after 120 frames', p2)
    assert.equal(p2, p1, 'playing the sample linked a program')
    // Played for 2 s: the DOM changes at most once a frame.
    await v(() => window.__studio.tl.stop(false))
    await page.waitForTimeout(300)
    const counts = await v(() => new Promise((done) => {
      let batches = 0, records = 0, ticks = 0
      const o = new MutationObserver((l) => { batches++; records += l.length })
      o.observe(document.querySelector('#studio'), { subtree: true, childList: true, attributes: true, characterData: true })
      const t0 = performance.now()
      const go = () => { ticks++; if (performance.now() - t0 < 2000) requestAnimationFrame(go); else { o.disconnect(); done({ batches, records, ticks }) } }
      requestAnimationFrame(go)
    }))
    say('2 s of the sample: mutation batches', counts.batches, 'records', counts.records, 'frames', counts.ticks)
    assert(counts.batches <= counts.ticks, 'the DOM changed more than once a frame')
    report.sample = { programs: [p0, p1, p2], calls: [c0, c44], twice, back, mutations: counts }
  }

  if (parts.includes('room')) {
    // Which chunks hold the rooms and the library: found by strings only they and the Vietnamese words (vi-*.js) carry.
    const assets = path.join(outDir, 'assets')
    const marked = (s) => fs.readdirSync(assets).filter((f) => f.endsWith('.js') && !/^vi-/.test(f) && fs.readFileSync(path.join(assets, f), 'utf8').includes(s))
    const roomChunks = [...new Set([...marked('Read-write feedback'), ...marked('is not in the Studio yet'), ...marked('A second WebGL context for the test room')])]
    say('room chunks', roomChunks.join(' '))
    assert(roomChunks.length >= 2, 'the room and library chunks were not found in the build')
    const loaded = (p) => p.js.filter((u) => roomChunks.some((c) => u.endsWith('/' + c)))
    assert.deepEqual(loaded(page), [], 'the Studio loads room code before a room is opened')
    {
      const qa = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      const js = []
      qa.on('request', (r) => { if (/\.m?js(\?|$)/.test(r.url())) js.push(new URL(r.url()).pathname) })
      await qa.goto(demoURL(base + '?qa'))
      await qa.waitForSelector('canvas[data-ready]', { timeout: 90000 })
      await qa.waitForTimeout(800)
      assert.deepEqual(loaded({ js }), [], '?qa loads room code')
      await qa.close()
    }
    const canvases = () => page.evaluate(() => document.querySelectorAll('canvas').length)
    const before = { canvases: await canvases(), programs: await v(() => window.__studio.vfx.programs()) }
    const rooms = await v(() => window.__studio.vfx.rooms())
    say('rooms', rooms.map((r) => r.id + (r.ready ? '*' : '')).join(' '))
    assert.equal(rooms.length, 15)
    assert.ok(['huyet-hoa', 'prism', 'materials'].every(id => rooms.some(r => r.id === id && r.ready)))
    await v(() => window.__studio.vfx.open('eclipse'))
    await page.waitForTimeout(500)
    assert.equal(await canvases(), before.canvases + 1, 'opening a room adds one canvas')
    assert(await page.isVisible('canvas[data-hook="view"]'), 'the room canvas does not show')
    assert(loaded(page).length >= 2, 'opening the room loaded no room chunk')
    assert.equal(await v(() => window.__studio.vfx.active()?.id), 'lib:eclipse')
    assert.equal(await v(() => window.__studio.tl.clip), 'lib:eclipse', 'the room is not on the timeline')
    await v(() => window.__studio.tl.stop(true))
    const at = (s, o = 'hit', off = []) => v(([s, o, off]) => {
      const x = window.__studio.vfx
      for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
      x.outcome(o)
      x.seek(s * 60)
      return x.probe()
    }, [s, o, off])
    const p817 = await at(0.817)
    await at(1.9)
    const back = await at(0.817)
    say('0.817 s', JSON.stringify(p817), 'after 1.9 s', back.hash === p817.hash ? 'same' : 'DIFFERENT')
    await same(back.hash, p817.hash, '0.817 s differs after 1.9 s')
    assert.equal(p817.glError, 0)
    // The same through the picture the replay check and notes read.
    await at(0.817); const s1 = await v(() => window.__studio.vfx.shot())
    await at(1.9); await at(0.817); const s2 = await v(() => window.__studio.vfx.shot())
    assert.equal((await v(([a, b]) => window.__studio.vfx.diff(a, b), [s1, s2])).changed, 0, 'grabbed room frames differ')
    const LAYERS = ['energy', 'slash', 'dust', 'hit', 'post']
    for (const scene of ['duel', 'orbit']) {
      if (scene === 'orbit') { await page.click('#studio [data-cmd="room.scene"][data-scene="orbit"]'); await page.waitForTimeout(100) }
      const all = await at(0.817)
      for (const l of LAYERS) assert.notEqual((await at(0.817, 'hit', [l])).hash, all.hash, `${scene}: the ${l} layer changes nothing`)
      assert.notEqual((await at(0.9, 'miss')).hash, (await at(0.9, 'hit')).hash, `${scene}: hit and miss look the same at 0.9 s`)
      // The library's own checks (qa.mjs).
      await same((await at(0.817, 'miss')).hash, (await at(0.817, 'hit', ['hit'])).hash, `${scene}: a miss is not the hit without its impact`)
      await same((await at(0.9, 'cancel')).hash, (await at(0.9, 'cancel', ['slash'])).hash, `${scene}: a cancel still draws the slash`)
      for (const s of [0.52, 1.1]) {
        const f = await at(s)
        assert(f.glError === 0 && f.white < 0.1, `${scene} ${s} s: ${JSON.stringify(f)}`)
      }
      if (scene === 'orbit') {
        assert(all.bright > 100 && all.white < 0.12, 'the orbit is dark or blown out: ' + JSON.stringify(all))
        const hashes = new Set()
        for (const n of ['3', '2', '1', '0']) { await page.click(`#studio [data-cmd="room.variant"][data-variant="${n}"]`); hashes.add((await at(0.46)).hash) }
        assert.equal(hashes.size, 4, 'the four particle families look alike')
      }
    }
    await page.click('#studio [data-cmd="room.scene"][data-scene="duel"]')
    // After warm(): the whole loop, every outcome and layer, both scenes, links no program in the room's renderer.
    const p0 = await v(() => window.__studio.vfx.roomPrograms())
    for (const scene of ['duel', 'orbit']) {
      await page.click(`#studio [data-cmd="room.scene"][data-scene="${scene}"]`)
      for (const o of ['hit', 'miss', 'cancel'])
        await v(([o, LAYERS]) => {
          const x = window.__studio.vfx
          x.outcome(o)
          for (let f = 0; f < 132; f++) {
            LAYERS.forEach((l, i) => x.setLayer(l, f % 6 !== i + 1))
            x.seek(f)
          }
        }, [o, LAYERS])
    }
    const p1 = await v(() => window.__studio.vfx.roomPrograms())
    say('room programs after warm', p0, 'after the sweep', p1)
    assert.equal(p1, p0, 'playing the room linked a program')
    await page.click('#studio [data-cmd="room.scene"][data-scene="duel"]')
    // The room playing: its frames are the ones the cost meter reads (for the log, against the previous build).
    await v(() => window.__studio.tl.stop(false))
    await page.waitForTimeout(2500)
    const meter = await v(() => window.__studio.perf.live())
    say('room playing, cost meter', JSON.stringify(meter))
    assert(meter.calls > 0, 'the cost meter does not read the room')
    await v(() => window.__studio.tl.stop(true))
    // A note written in the room keeps the room's picture, and leads back to it.
    await v(() => { for (const l of window.__studio.vfx.layers()) window.__studio.vfx.setLayer(l.id, true); window.__studio.vfx.outcome('hit'); window.__studio.vfx.seek(0.817 * 60) })
    await page.waitForTimeout(200)
    const noteCount = () => fs.existsSync(path.join(process.env.STUDIO_NOTES_DIR, 'notes.json')) ? JSON.parse(fs.readFileSync(path.join(process.env.STUDIO_NOTES_DIR, 'notes.json'), 'utf8')).length : 0
    const n0 = noteCount()
    await page.keyboard.press('n')
    await page.waitForSelector('[data-dialog="note"] textarea')
    await page.keyboard.type('phòng thử')
    await page.keyboard.press('Control+Enter')
    await page.waitForSelector('[data-dialog="note"]', { state: 'detached' })
    await page.waitForTimeout(500)
    const notes = JSON.parse(fs.readFileSync(path.join(process.env.STUDIO_NOTES_DIR, 'notes.json'), 'utf8'))
    assert.equal(notes.length, n0 + 1, 'the note was not saved')
    const note = notes.at(-1)
    say('note', JSON.stringify({ clip: note.clip, vfx: note.vfx }))
    assert(note.vfx?.room?.id === 'eclipse' && note.vfx.src === 'lib:eclipse', 'the note does not record the room')
    const shotUrl = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(process.env.STUDIO_NOTES_DIR, note.shot)).toString('base64')
    const live = await v((u) => window.__studio.vfx.against(u), shotUrl)
    say('note picture against the room now', JSON.stringify(live))
    assert(live.changed < 0.02, 'the note did not keep the room\'s picture')
    // Close: one canvas again, the main renderer's programs as before.
    await v(() => window.__studio.vfx.close())
    await page.waitForTimeout(300)
    assert.equal(await canvases(), before.canvases, 'closing the room left a canvas')
    assert.equal(await v(() => window.__studio.vfx.programs()), before.programs, 'the main renderer linked programs for the room')
    assert.equal(await v(() => window.__studio.vfx.room()), null)
    // Back to the note: the room opens again on the same picture.
    await show(page, 'Ghi chú')
    await page.click(`[data-note="${note.id}"] [data-cmd="notes.go"]`)
    await page.waitForFunction(() => window.__studio.vfx.room()?.id === 'eclipse', null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const again = await v((u) => window.__studio.vfx.against(u), shotUrl)
    say('note picture against the room reopened', JSON.stringify(again))
    assert(again.changed < 0.02, 'the note does not lead back to the room\'s picture')
    await v(() => window.__studio.vfx.close())
    report.room = { canvases: before.canvases, chunks: roomChunks.length, programs: [p0, p1], meter, note: [live.changed, again.changed] }
  }

  if (parts.includes('vendor')) {
    // The reference shelf (V3): nothing of it before it is opened, one file per effect, the bytes of the manifest.
    const vendorJs = (p) => p.js.filter((u) => /^\/(vfx-)?vendor\//.test(u))
    assert.deepEqual(vendorJs(page), [], 'the Studio asked for vendor files before the shelf was opened')
    {
      const qa = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      const asked = []
      qa.on('request', (r) => { if (/^\/(vfx-)?vendor\//.test(new URL(r.url()).pathname)) asked.push(r.url()) })
      await qa.goto(demoURL(base + '?qa'))
      await qa.waitForSelector('canvas[data-ready]', { timeout: 90000 })
      await qa.waitForTimeout(800)
      assert.deepEqual(asked, [], '?qa asks for vendor files')
      await qa.close()
    }
    const manifest = JSON.parse(fs.readFileSync(new URL('../vendor/00gamedevs/manifest.json', import.meta.url), 'utf8'))
    const SAMPLES = ['fireball', 'dark-annihilation-beam', 'impact-frame', 'interactive-ground-fog', 'thunderstorm', 'stellar-explosion']
    const catalog = await v(() => window.__studio.vfx.catalog())
    const eteru = JSON.parse(fs.readFileSync(new URL('../vendor/eteru/manifest.json', import.meta.url), 'utf8'))
    assert.equal(catalog.length, manifest.assets.length + eteru.assets.length)
    assert(catalog.every((e) => e.origin === 'vendor' && /Tham khảo/.test(e.note)), 'an entry is not labelled as a reference')
    await v(() => window.__studio.tl.stop(true))
    const shelf = []
    for (const id of SAMPLES) {
      const before = vendorJs(page).length
      const r = await v(async (id) => {
        const x = window.__studio.vfx
        await x.shelf(id)
        const s = x.active()
        const own = x.vendor()
        const moments = []
        for (const u of [0.05, 0.25, 0.5, 0.75, 0.95]) {
          x.seek(u * (s.frames - 1))
          moments.push(x.probe())
        }
        return { id: s.id, origin: s.origin, licence: s.licence, scrub: s.scrub, frames: s.frames, own, moments }
      }, id)
      const files = vendorJs(page).slice(before)
      // Only the first visit loads it; the URL must be the preview's raw route.
      assert(files.length <= 1 && files.every((u) => u === `/vfx-vendor/00gamedevs/${id}.js`), id + ': loaded ' + files.join(' '))
      assert.equal(r.id, 'vendor:' + id)
      assert.equal(r.origin, 'vendor')
      assert.equal(r.licence?.spdx, 'MIT')
      assert(r.own.group, id + ': fx.group is not an Object3D of the app\'s three')
      assert(r.moments.every((m) => m.glError === 0), id + ': GL error')
      assert(r.moments.some((m) => m.hash !== r.own.empty), id + ': draws nothing over the empty room')
      // The bytes the preview serves are the manifest's.
      const sha = await v(async (id) => {
        const b = await (await fetch(`/vfx-vendor/00gamedevs/${id}.js`)).arrayBuffer()
        return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('')
      }, id)
      assert.equal(sha, manifest.assets.find((a) => a.id === id).sha256, id + ': served bytes differ from manifest.json')
      say('vendor', id.padEnd(24), r.scrub, r.frames, 'frames, means', r.moments.map((m) => m.mean.toFixed(1)).join(' '))
      shelf.push([id, r.scrub, r.frames])
    }
    // Eteru: one engine for all of them, asked for once; drawn from the time alone, so a second sought back to is the same
    // picture; the play head runs on its own scene and through the author's film pass with no GL error.
    // One effect of each of its kinds of drawing; tests/vfx-vendor-all.mjs plays them all.
    const presets = JSON.parse(fs.readFileSync(new URL('../vendor/eteru/presets.json', import.meta.url), 'utf8'))
    const kinds = [...new Map(eteru.assets.map((e) => [presets[e.preset].kind, e])).values()]
    for (const [n, { id }] of kinds.entries()) {
      const before = vendorJs(page).length
      const r = await v(async (id) => {
        const x = window.__studio.vfx
        await x.shelf(id)
        const s = x.active(), own = x.vendor(), last = s.frames - 1
        const moments = [0.05, 0.25, 0.5, 0.75, 0.95].map((u) => (x.seek(u * last), x.probe()))
        return { id: s.id, licence: s.licence, scrub: s.scrub, frames: s.frames, own, moments }
      }, id)
      const files = vendorJs(page).slice(before)
      assert.deepEqual(files.filter((u) => /\.m?js$/.test(u)), n ? [] : ['/vfx-vendor/eteru/effect.mjs'], id + ': loaded ' + files.join(' '))
      assert.deepEqual([r.id, r.licence?.spdx, r.licence?.holder, r.scrub, r.own.group], ['vendor:' + id, 'Apache-2.0', 'SunneV', 'pure', true])
      assert(r.moments.every((m) => m.glError === 0), id + ': GL error')
      assert(r.moments.some((m) => m.hash !== r.own.empty), id + ': draws nothing over the empty room')
      assert(await twice(page, 0.4) <= 0.002, id + ': the same second is another picture')
      say('eteru', id.padEnd(24), r.scrub, r.frames, 'frames, means', r.moments.map((m) => m.mean.toFixed(1)).join(' '))
      shelf.push([id, r.scrub, r.frames])
    }
    await v(() => window.__studio.vfx.close())
    report.vendor = shelf
  }

  // ---- The rooms of group A (V7): the steps every room part shares.
  const canvasCount = () => page.evaluate(() => document.querySelectorAll('canvas').length)
  /** Open a room held still on its first source; every button of its panel must be a command. */
  async function enter(id) {
    await show(page, 'VFX')
    const before = { canvases: await canvasCount(), programs: await v(() => window.__studio.vfx.programs()) }
    await v((id) => window.__studio.vfx.open(id), id)
    await v(() => window.__studio.tl.stop(true))
    // Every section of its panel open, as they stay for the rest of the page.
    await v(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    // One canvas to draw the room on; the small pictures in the room's panel (ink masks, the paint pad) are apart.
    assert.equal(await v(() => document.querySelectorAll('canvas:not([data-hook="room-panel"] *)').length), before.canvases + 1, id + ': opening the room adds one canvas')
    assert.equal(await v(() => window.__studio.vfx.room()?.id), id)
    assert(await page.isVisible('canvas[data-hook="view"]'), id + ': the room canvas does not show')
    const loose = await v(() => [...document.querySelectorAll('#studio [data-hook="room-panel"] :is(button, input, select)')].filter((n) => !n.dataset.cmd).map((n) => n.outerHTML.slice(0, 80)))
    assert.deepEqual(loose, [], id + ': a control of the room is not a command')
    // What the room's effect can be switched to is in the room's own panel: its outcomes and its layers were only in Kỹ năng
    // VFX, whose opening closes the room.
    const switches = await v(() => {
      const x = window.__studio.vfx, seen = (q, k) => [...document.querySelectorAll('#studio [data-hook="room-source"] ' + q)].filter((n) => n.checkVisibility()).map((n) => n.dataset[k])
      const o = x.active().outcomes
      return { outcomes: seen('[data-outcome]', 'outcome'), layers: seen('[data-layer]', 'layer'), want: { outcomes: o.length > 1 ? [...o] : [], layers: x.layers().map((l) => l.id) } }
    })
    assert.deepEqual({ outcomes: switches.outcomes, layers: switches.layers }, switches.want, id + ': the outcomes and layers of the room\'s effect do not show')
    // A heading or a layer is not named by its number in the library's list ("49 Cấu hình chiêu"), and the words of a button
    // with a picture stand clear of its edge.
    const odd = await v(() => [
      ...[...document.querySelectorAll('#studio :is([data-hook="room-panel"] [data-hook="room-head"], [data-hook="layer-row"])')].map((n) => n.textContent).filter((s) => /^\d\d /.test(s)),
      ...[...document.querySelectorAll('#studio [data-hook="room-panel"] button:has(canvas)')].filter((b) => {
        const words = document.createRange(), box = b.getBoundingClientRect()
        words.selectNode(b.lastChild)
        const w = words.getBoundingClientRect(), cut = parseFloat(getComputedStyle(b).borderRadius) * 0.3 // what the corner takes of the edge
        return box.bottom - w.bottom < 4 || w.left - box.left < cut
      }).map((b) => b.textContent),
    ])
    assert.deepEqual(odd, [], id + ': numbered names, or words at the edge of their button')
    return before
  }
  /** Leave the room: one canvas fewer, the main renderer as before, and nothing left on the room's renderer. */
  async function leave(id, before) {
    await v(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
    assert.equal(await canvasCount(), before.canvases, id + ': closing the room left a canvas')
    assert.equal(await v(() => window.__studio.vfx.programs()), before.programs, id + ': the main renderer linked programs for the room')
    const left = await v(() => window.__studio.vfx.left())
    assert.deepEqual(left, { room: id, geometries: 0, textures: 0 }, id + ': the room left geometries or textures on its renderer')
    return left
  }
  /** The room's picture at a frame (fractions allowed), with an outcome and the layers in `off` switched off. */
  const shot = (frame, outcome = 'hit', off = []) => v(([frame, outcome, off]) => {
    const x = window.__studio.vfx
    for (const l of x.layers()) if (l.on === off.includes(l.id)) x.setLayer(l.id, !l.on)
    if (x.active().state.outcome !== outcome) x.outcome(outcome)
    x.seek(frame)
    const p = x.probe()
    if (p.glError) throw Error('GL error ' + p.glError)
    return p
  }, [frame, outcome, off])
  /** Play every frame of the active source under each outcome, layers cycling; returns the programs linked meanwhile. */
  const sweep = (outcomes, step = 2) => v(([outcomes, step]) => {
    const x = window.__studio.vfx, a = x.active(), ids = x.layers().map((l) => l.id), p0 = x.roomPrograms()
    for (const o of outcomes) {
      x.outcome(o)
      for (let f = 0; f < a.frames; f += o === outcomes[0] ? step : step * 2) {
        ids.forEach((l, i) => x.setLayer(l, (f / step) % (ids.length + 2) !== i + 1))
        x.seek(f)
      }
    }
    for (const l of ids) x.setLayer(l, true)
    x.outcome(outcomes[0])
    return x.roomPrograms() - p0
  }, [outcomes, step])

  if (parts.includes('arts')) {
    // Lục thức: the checks of the library's arts-test.mjs on each of the 14 spells, each a source of its own.
    const { spells } = await import('../packages/vfx/library/arts.mjs')
    const before = await enter('arts')
    const src = (await v(() => window.__studio.vfx.sources('all'))).filter((s) => s.id.startsWith('lib:arts:'))
    assert.deepEqual(src.map((s) => s.id.slice(9)), Object.keys(spells), 'one source per spell')
    assert(src.every((s) => s.scrub === 'pure' && s.origin === 'library' && s.stage === 'room' && s.outcomes.join() === 'hit,miss,cancel'), 'a spell source is not a pure room source with three outcomes')
    const rows = []
    for (const [id, [, , contact, duration, initial]] of Object.entries(spells)) {
      await v((id) => window.__studio.vfx.pick('lib:arts:' + id), id)
      const a = await v(() => window.__studio.vfx.active())
      assert.equal(a.id, 'lib:arts:' + id)
      assert.equal(a.frames, Math.round(duration * 60))
      assert(Math.abs(a.state.cancelAt - contact * 0.72 * 60) < 1e-6, id + ': the cancel frame is not 72 % of the contact')
      const empty = await shot(0)
      const cancel = await shot(contact * 60, 'cancel')
      const hit = await shot((contact + 0.04) * 60), miss = await shot((contact + 0.04) * 60, 'miss')
      const pose = await shot(initial * 60)
      await shot((contact + 0.04) * 60)
      const again = await shot(initial * 60)
      const flat = await shot(initial * 60, 'hit', ['glow'])
      await same(cancel.hash, empty.hash, id + ': a cancelled cast still shows at its contact')
      assert.notEqual(hit.hash, miss.hash, id + ': hit and miss look the same')
      await same(again.hash, pose.hash, id + ': the designed pose differs the second time')
      assert.notEqual(flat.hash, pose.hash, id + ': the glow layer changes nothing')
      assert(pose.bright >= 50 && pose.white <= 0.12, id + ': the designed pose is dark or blown out ' + JSON.stringify(pose))
      const linked = await sweep(['hit', 'miss', 'cancel'])
      assert.equal(linked, 0, id + ': playing after warm() linked ' + linked + ' programs')
      rows.push([id, pose.bright, +pose.white.toFixed(4)])
    }
    say('arts', rows.map((r) => r.join(' ')).join(' · '))
    // The panel says how many moves the room holds and has a button for each, by mouse and by keyboard: they were in the
    // folded Nguồn thử alone, and the room looked as if it had one.
    const moves = page.locator('#studio [data-hook="room-moves"]')
    const lit = () => moves.locator('[aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.dataset.src))
    assert(await moves.isVisible(), 'the panel does not list the moves of the room')
    assert.equal(await moves.locator('[data-hook="room-head"]').textContent(), src.length + ' chiêu trong phòng')
    assert((await page.textContent('#studio [data-hook="card-facts"]')).includes(`Phòng thử · ${src.length} chiêu`), 'the card does not say how many moves the room has')
    assert.deepEqual(await moves.locator('button').evaluateAll((l) => l.map((b) => b.dataset.src)), src.map((s) => s.id))
    await moves.locator('button').nth(4).click()
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, src[4].id)
    assert.deepEqual(await lit(), [src[4].id])
    await moves.locator('button').nth(4).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, src[5].id)
    assert.deepEqual([await lit(), await v(() => document.activeElement.dataset.src)], [[src[5].id], src[5].id], 'a move chosen by keyboard loses the focus')
    // Điểm chạm holds the first frame at or after the contact; a drag orbits, Góc gốc brings the designed view back.
    await v(() => window.__studio.vfx.pick('lib:arts:fan'))
    await page.click('#studio [data-cmd="room.contact"]')
    assert.equal(await v(() => window.__studio.vfx.active().frame), Math.ceil(spells.fan[2] * 60 - 1e-9), 'Điểm chạm')
    const home = await shot(52)
    assert.equal(await v(() => window.__studio.vfx.room().state.camera), null)
    const box = await (await page.$('canvas[data-hook="view"]')).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 30, { steps: 4 })
    await page.mouse.up()
    assert.notEqual((await v(() => window.__studio.vfx.probe())).hash, home.hash, 'a drag in the room does not orbit')
    assert.equal((await v(() => window.__studio.vfx.room().state.camera)).length, 6, 'the orbited view is not in the room state')
    await page.click('#studio [data-cmd="room.home"]')
    await same((await v(() => window.__studio.vfx.probe())).hash, home.hash, 'Góc gốc does not bring the designed view back')
    // Another outcome by keyboard keeps the focus. Left on another move with a layer off, the room opens again on all three
    // and says so; "Mở từ đầu" opens it as the library has it.
    const setting = () => v(() => { const x = window.__studio.vfx, a = x.active(); return [a.id, a.state.outcome, x.layers().filter((l) => !l.on).map((l) => l.id)] })
    await moves.locator('button').nth(4).click()
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, src[4].id)
    await page.focus('#studio [data-hook="room-source"] [data-outcome="miss"]')
    await page.keyboard.press('Enter')
    assert.deepEqual(await v(() => [document.activeElement.dataset.outcome, document.activeElement.getAttribute('aria-pressed')]), ['miss', 'true'], 'an outcome chosen by keyboard loses the focus')
    await page.uncheck('#studio [data-hook="room-source"] [data-layer="glow"] input')
    assert.deepEqual(await setting(), [src[4].id, 'miss', ['glow']])
    const left = await leave('arts', before)
    await v(() => window.__studio.vfx.open('arts'))
    assert.deepEqual([await setting(), await lit()], [[src[4].id, 'miss', ['glow']], [src[4].id]], 'the room does not open again as it was left')
    await page.locator('[data-hook="toast"]', { hasText: 'mở lại như lúc bạn rời đi' }).last().locator('button').click()
    await page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, src[0].id, { timeout: 20000 })
    assert.deepEqual(await setting(), [src[0].id, 'hit', []], '"Mở từ đầu" keeps something')
    await leave('arts', before)
    report.arts = { spells: rows.length, left }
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
  const picture = async () => (await v(() => window.__studio.vfx.probe())).hash
  const cmd = (id, arg) => v(([id, arg]) => window.__studio.commands.run(id, arg), [id, arg])
  /** The pad's checks shared by the rooms that have one: a stroke, the eraser, undo (five steps), the two sliders,
   *  reset, PNG out and in. `ink` and `rub` are strokes that change the mask with the ink and with the eraser. */
  async function padChecks(id, { ink, rub, file }) {
    const start = await pad(), drawn = await picture()
    assert.deepEqual([start.steps, start.erasing], [0, false], id + ': the pad does not start clean')
    // The original already: Đặt lại adds no step.
    await page.click('#studio [data-cmd="pad.reset"]')
    assert.deepEqual([(await pad()).steps, (await pad()).hash], [0, start.hash], id + ': resetting an untouched mask adds an undo step')
    assert.equal(await page.isDisabled('#studio [data-cmd="pad.undo"]'), true, id + ': undo is enabled with nothing to undo')
    await stroke(...ink)
    const one = await pad(), onePicture = await picture()
    assert.notEqual(one.hash, start.hash, id + ': a stroke does not change the texture canvas')
    assert.notEqual(onePicture, drawn, id + ': a stroke does not change the picture')
    assert.deepEqual([one.steps, one.changes], [1, start.changes + 1])
    await page.click('#studio [data-cmd="pad.erase"]')
    assert.equal(await page.getAttribute('#studio [data-cmd="pad.erase"]', 'aria-pressed'), 'true')
    await stroke(...rub)
    const two = await pad(), twoPicture = await picture()
    assert(two.erasing && two.hash !== one.hash && two.hash !== start.hash, id + ': the eraser changes nothing')
    assert.notEqual(twoPicture, onePicture, id + ': erasing does not change the picture')
    await cmd('pad.erase', false)
    assert.equal((await pad()).erasing, false)
    // Undo gives the hash before, of the texture canvas and of the picture.
    await page.click('#studio [data-cmd="pad.undo"]')
    assert.equal((await pad()).hash, one.hash, id + ': undo does not give the stroke before back')
    await same(await picture(), onePicture, id + ': undo does not give the stroke before back')
    await page.click('#studio [data-cmd="pad.undo"]')
    assert.deepEqual([(await pad()).hash, (await pad()).steps], [start.hash, 0], id + ': two undos do not give the original back')
    await same(await picture(), drawn, id + ': two undos do not give the original back')
    assert.equal(await page.isDisabled('#studio [data-cmd="pad.undo"]'), true)
    // Five steps are kept: after seven strokes, five undos stop at the picture after the second.
    const after = []
    for (let i = 0; i < 7; i++) {
      await stroke(0.1 + i * 0.11, 0.2, 0.14 + i * 0.11, 0.8)
      after.push((await pad()).hash)
    }
    assert.equal(new Set([start.hash, ...after]).size, 8, id + ': seven strokes, fewer than seven changes')
    assert.equal((await pad()).steps, 5)
    for (let i = 0; i < 5; i++) await cmd('pad.undo')
    assert.deepEqual([(await pad()).hash, (await pad()).steps], [after[1], 0], id + ': five undos do not stop at the second stroke')
    await cmd('pad.undo')
    assert.equal((await pad()).hash, after[1], id + ': a sixth undo changed the canvas')
    // The sliders are commands with a value; a thinner or paler stroke is another stroke.
    await cmd('pad.size', 40)
    assert.deepEqual([(await pad()).size, await page.inputValue('#studio [data-cmd="pad.size"]')], [40, '40'])
    await stroke(...ink)
    const wide = (await pad()).hash
    await cmd('pad.undo')
    await cmd('pad.shade', 120)
    assert.equal((await pad()).shade, 120)
    await stroke(...ink)
    assert.notEqual((await pad()).hash, wide, id + ': the shade changes nothing')
    await cmd('pad.shade', 255)
    await cmd('pad.size', 17)
    // Out as a PNG, back to the original, in again: the same canvas and the same picture.
    const painted = await pad(), paintedPicture = await picture()
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#studio [data-cmd="pad.export"]')])
    assert.equal(download.suggestedFilename(), file)
    const png = path.join(process.env.STUDIO_NOTES_DIR, file)
    await download.saveAs(png)
    await page.click('#studio [data-cmd="pad.reset"]')
    assert.equal((await pad()).hash, start.hash, id + ': reset does not give the original back')
    await same(await picture(), drawn, id + ': reset does not give the original back')
    await page.setInputFiles('#studio input[data-cmd="pad.import"]', png)
    await page.waitForFunction((n) => window.__studio.vfx.pad().changes > n, painted.changes + 1, { timeout: 10000 })
    assert.equal((await pad()).hash, painted.hash, id + ': a PNG exported and imported again is another canvas')
    await same(await picture(), paintedPicture, id + ': a PNG exported and imported again is another picture')
    // The import can be undone, and so can the reset.
    await cmd('pad.undo')
    assert.equal((await pad()).hash, start.hash)
    // The same file dropped on the pad goes in too, and the browser does not open it in place of the Studio.
    const cdp = await page.context().newCDPSession(page), onto = await page.locator('#studio canvas[data-hook="paint-pad"]').boundingBox(), was = (await pad()).changes
    for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: onto.x + onto.width / 2, y: onto.y + onto.height / 2, data: { items: [], files: [path.resolve(png)], dragOperationsMask: 19 } })
    await page.waitForFunction((n) => window.__studio.vfx.pad().changes > n, was, { timeout: 10000 }).catch(() => {})
    assert.deepEqual([(await pad()).hash, page.context().pages().length], [painted.hash, 1], id + ': a PNG dropped on the pad')
    await cmd('pad.undo')
    await cmd('pad.undo')
    assert.equal((await pad()).hash, painted.hash)
    return { width: start.width, height: start.height, png: fs.statSync(png).size }
  }

  if (parts.includes('brush')) {
    // Nét chém: the checks of the library's brush-test.mjs, then the paint pad on the ink shown.
    const { brushes } = await import('../packages/vfx/library/brushes.mjs')
    const before = await enter('brush')
    assert(!(await page.isVisible('#studio [data-hook="room-moves"]')), 'a room with one effect lists its moves')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:brush', 48, 'pure', 'library', 'room', 'hit,miss,cancel'])
    assert.deepEqual((await v(() => window.__studio.vfx.layers())).map((l) => [l.id, l.on]), [['echo', true], ['glow', true], ['burst', true], ['freeze', true], ['shake', false]])
    const still = ['shake'] // the lab's default: no camera shake
    // The four inks draw four swings; the chosen one is lit, named in the room's state and explained.
    const inks = [], tips = []
    for (const name of brushes) {
      await page.click(`#studio [data-cmd="room.brush"][data-brush="${name}"]`)
      inks.push((await shot(23, 'hit', still)).hash)
      assert.deepEqual(await v(() => [...document.querySelectorAll('#studio [data-cmd="room.brush"][aria-pressed="true"]')].map((b) => b.dataset.brush)), [name])
      assert.equal(await v(() => window.__studio.vfx.room().state.brush), name)
      tips.push(await page.textContent('#studio [data-hook="room-panel"] [data-hook="room-note"]'))
    }
    assert.equal(new Set(inks).size, 4, 'the four inks do not draw four swings')
    assert(tips.every(Boolean) && new Set(tips).size === 4, 'an ink has no hint of its own')
    const thumbs = (cmd) => v((cmd) => [...document.querySelectorAll(`#studio [data-cmd="${cmd}"] canvas`)].map((c) => c.toDataURL()), cmd)
    assert.equal(new Set(await thumbs('room.brush')).size, 4, 'the ink buttons do not show four masks')
    assert.equal(new Set(await thumbs('room.tile')).size, 8, 'the eight tiles do not show eight drawings')
    // A tile holds its impact drawing: a hit with the burst on, whatever was set before; only that tile is lit.
    await v(() => { window.__studio.vfx.outcome('miss'); window.__studio.vfx.setLayer('burst', false) })
    const lit = () => v(() => [...document.querySelectorAll('#studio [data-cmd="room.tile"]')].flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [i] : [])))
    const tiles = []
    for (let i = 0; i < 8; i++) {
      await page.locator('#studio [data-cmd="room.tile"]').nth(i).click()
      const now = await v(() => window.__studio.vfx.active())
      // The player keeps the frame as seconds times the rate: 31 can come back as 31.000000000000004.
      assert.deepEqual([+now.frame.toFixed(6), now.state.outcome], [19 + 2 * i, 'hit'], 'tile ' + (i + 1))
      assert.deepEqual(await lit(), [i], 'tile ' + (i + 1) + ' is not the one lit')
      tiles.push(await picture())
    }
    assert.equal(new Set(tiles).size, 8, 'the eight impact drawings do not give eight pictures')
    assert.equal(await page.isChecked('#studio [data-hook="layer-row"][data-layer="burst"] input'), true, 'a tile does not switch the burst layer on')
    // Hit, miss and cancel differ on the second drawing; a cancelled swing lights no tile.
    const modes = []
    for (const m of ['hit', 'miss', 'cancel']) modes.push((await shot(21, m, still)).hash)
    assert.equal(new Set(modes).size, 3, 'hit, miss and cancel do not give three pictures')
    assert.deepEqual(await lit(), [])
    // Each layer changes the picture; the same frame is the same picture again.
    await page.click('#studio [data-cmd="room.brush"][data-brush="silk"]')
    const base = await shot(23, 'hit', still)
    for (const l of ['echo', 'glow', 'burst', 'freeze']) assert.notEqual((await shot(23, 'hit', [...still, l])).hash, base.hash, 'the layer ' + l + ' changes nothing')
    const calm = await shot(19, 'hit', still)
    assert.notEqual((await shot(19, 'hit', [])).hash, calm.hash, 'the shake layer changes nothing')
    await same((await shot(23, 'hit', still)).hash, base.hash, 'frame 23 differs the second time')
    assert(base.bright >= 50 && base.white <= 0.12, 'the swing is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss', 'cancel'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // The paint pad paints the mask of the ink shown: its canvas is the texture's image.
    await shot(23, 'hit', still)
    const silk = (await thumbs('room.brush'))[0]
    /** Would the browser ask before this page goes? Only for a drawing: not for the ink or the slider set above. */
    const asks = () => v(() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented })
    await cmd('pad.size', 40)
    assert.equal(await asks(), false, 'a reload asks with nothing drawn')
    await cmd('pad.size', 17)
    const padReport = await padChecks('brush', { ink: [0.3, 0.12, 0.9, 0.12], rub: [0.2, 0.5, 0.8, 0.5], file: 'net-chem-silk.png' })
    assert.deepEqual([padReport.width, padReport.height], [1024, 256])
    assert.notEqual((await thumbs('room.brush'))[0], silk, 'the ink button does not show what was painted')
    // Each ink keeps its own canvas and undo steps.
    const kept = await pad()
    assert.equal(await asks(), true, 'a reload does not ask with a drawing in the open room')
    await page.click('#studio [data-cmd="room.brush"][data-brush="quill"]')
    const other = await pad()
    assert(other.hash !== kept.hash && other.steps === 0, 'the pad did not move to the other ink')
    await page.click('#studio [data-cmd="room.brush"][data-brush="silk"]')
    assert.deepEqual([(await pad()).hash, (await pad()).steps], [kept.hash, kept.steps])
    // The two sheets of impact drawings go on the pad too: a stroke on one changes its drawings and its tiles.
    const drawing = (await shot(21, 'hit', still)).hash, pictures = await thumbs('room.tile')
    await page.click('#studio [data-cmd="room.sheet"][data-sheet="cuts"]')
    const sheet = await pad()
    assert.deepEqual([sheet.width, sheet.height, sheet.steps], [1024, 512, 0])
    assert.equal(await page.locator('#studio [data-hook="room-head"]', { hasText: 'Bảng vẽ' }).textContent(), 'Bảng vẽ · Tấm cắt') // in English it said "w the slash sheet"
    await stroke(0.26, 0.05, 0.48, 0.45) // across the second cell of the top row: the drawing frame 21 shows
    assert.notEqual(await picture(), drawing, 'a stroke on the sheet does not change the impact drawing')
    assert.notEqual((await thumbs('room.tile'))[1], pictures[1], 'the tile does not show what was painted')
    await cmd('pad.undo')
    await same(await picture(), drawing)
    assert.equal((await pad()).hash, sheet.hash)
    say('brush', 'frame 23', base.bright, +base.white.toFixed(4), 'pad', JSON.stringify(padReport))
    const left = await leave('brush', before)
    // Left with a stroke drawn on the silk, the room opens again as it was and says so (a look at another workspace lost
    // the drawing before); "Mở từ đầu" gives the library's own mask again, and leaves nothing to come back to.
    // Until then a reload, which loses it, is asked about first.
    const leaving = []
    const stay = (d) => (leaving.push(d.type()), d.dismiss())
    page.on('dialog', stay)
    await v(() => setTimeout(() => location.reload(), 0))
    await page.waitForTimeout(1200)
    page.off('dialog', stay)
    assert.deepEqual(leaving, ['beforeunload'], 'a reload does not ask with a drawing in a room left')
    const openBrush = async () => { await v(() => window.__studio.vfx.open('brush')); return (await thumbs('room.brush'))[0] }
    const lines = () => page.locator('[data-hook="toast"]', { hasText: 'mở lại như lúc bạn rời đi' })
    assert.notEqual(await openBrush(), silk, 'what was drawn is lost when the room closes')
    assert.equal((await pad()).hash, kept.hash, 'another drawing came back')
    await lines().last().locator('button').click()
    await page.waitForFunction((hash) => window.__studio.vfx.pad() && window.__studio.vfx.pad().hash !== hash, kept.hash, { timeout: 20000 })
    assert.equal((await thumbs('room.brush'))[0], silk, '"Mở từ đầu" is not the library\'s mask')
    assert.equal(await asks(), false, 'a reload asks after the drawing is gone')
    await v(() => window.__studio.vfx.close())
    await v(() => document.querySelectorAll('[data-hook="toast"]').forEach((t) => t.remove()))
    assert.equal(await openBrush(), silk)
    assert.equal(await lines().count(), 0, 'a room left untouched says it is as it was left')
    await leave('brush', before)
    // A note's state opens the room on its ink.
    await v(() => window.__studio.vfx.open('brush', { brush: 'flame' }))
    assert.deepEqual(await v(() => [window.__studio.vfx.room().state.brush, document.querySelector('#studio [data-cmd="room.brush"][aria-pressed="true"]').dataset.brush]), ['flame', 'flame'])
    await leave('brush', before)
    report.brush = { inks: 4, tiles: 8, pad: padReport, left }
  }

  const at = (ms) => (ms / 1000) * 60 // a moment of the library's tests as a frame of the 60 a second clock

  if (parts.includes('tempest')) {
    // Thiên Lôi: the browser checks of the library's tempest-test.mjs, at its 1360 ms.
    const before = await enter('tempest')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:tempest', 150, 'pure', 'library', 'room', 'hit,miss'])
    const ids = (await v(() => window.__studio.vfx.layers())).map((l) => l.id)
    assert.deepEqual(ids, ['flow', 'bolt', 'ripple', 'sigil', 'cinema'])
    await cmd('room.motion', false) // whatever this machine prefers
    const base = await shot(at(1360))
    for (const l of ids) assert.notEqual((await shot(at(1360), 'hit', [l])).hash, base.hash, 'the layer ' + l + ' changes nothing')
    const phases = []
    for (const ms of [0, 650, 1050, 1350, 1680, 2200]) phases.push((await shot(at(ms))).hash)
    assert.equal(new Set(phases).size, 6, 'the six phases do not give six pictures')
    // A miss: no return stroke and no shock, and the ripple pass stays off, so its layer changes nothing.
    const miss = await shot(at(1360), 'miss')
    assert.notEqual(miss.hash, base.hash, 'hit and miss look the same')
    await same((await shot(at(1360), 'miss', ['ripple'])).hash, miss.hash, 'the ripple runs on a miss')
    await same((await shot(at(1360))).hash, base.hash, '1360 ms differs the second time')
    // The phase is named in the room's panel.
    const phase = () => page.textContent('#studio [data-hook="room-panel"] [data-hook="room-head"]')
    assert.equal(await phase(), 'Giai đoạn: Phóng điện')
    await shot(at(1360), 'miss')
    assert.equal(await phase(), 'Giai đoạn: Thu hồi')
    await shot(at(500))
    assert.equal(await phase(), 'Giai đoạn: Tích điện')
    await shot(at(1000))
    assert.equal(await phase(), 'Giai đoạn: Dẫn sét')
    // Reduced motion: the camera stays, the halo stops turning and the ripple is off; particles and bolt still run.
    await page.click('#studio [data-cmd="room.motion"]')
    assert.equal(await page.getAttribute('#studio [data-cmd="room.motion"]', 'aria-pressed'), 'true')
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), { reduce: true })
    const calm = await shot(at(1360))
    assert.notEqual(calm.hash, base.hash, 'reduced motion changes nothing')
    await same((await shot(at(1360), 'hit', ['ripple'])).hash, calm.hash, 'the ripple runs with reduced motion')
    assert.notEqual((await shot(at(1360), 'hit', ['bolt'])).hash, calm.hash, 'the bolt stops with reduced motion')
    await cmd('room.motion', false)
    await same((await shot(at(1360))).hash, base.hash, 'back from reduced motion the picture differs')
    assert(base.bright >= 50 && base.white <= 0.12, 'the discharge is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    say('tempest', '1360 ms', base.bright, +base.white.toFixed(4))
    const left = await leave('tempest', before)
    // A note's state opens the room with motion reduced.
    await v(() => window.__studio.vfx.open('tempest', { reduce: true }))
    assert.equal(await page.getAttribute('#studio [data-cmd="room.motion"]', 'aria-pressed'), 'true')
    await leave('tempest', before)
    report.tempest = { layers: ids.length, left }
  }

  if (parts.includes('bloom')) {
    // Tứ Linh: the browser checks of the library's bloom-test.mjs, at its 1340 ms; the mask on the paint pad.
    const { palettes } = await import('../packages/vfx/library/bloom.mjs')
    const before = await enter('bloom')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:bloom', 168, 'pure', 'library', 'room', 'hit,miss'])
    const ids = (await v(() => window.__studio.vfx.layers())).map((l) => l.id)
    assert.deepEqual(ids, ['warp', 'dissolve', 'motes', 'aura', 'fracture', 'grade', 'camera'])
    await cmd('room.motion', false) // whatever this machine prefers
    const base = await shot(at(1340))
    for (const l of ids) assert.notEqual((await shot(at(1340), 'hit', [l])).hash, base.hash, 'the layer ' + l + ' changes nothing')
    // The four elements give four pictures; the chosen one is lit and in the room's state.
    const elements = []
    for (const e of Object.keys(palettes)) {
      await page.click(`#studio [data-cmd="room.element"][data-element="${e}"]`)
      elements.push((await shot(at(1340))).hash)
      assert.deepEqual(await v(() => [...document.querySelectorAll('#studio [data-cmd="room.element"][aria-pressed="true"]')].map((b) => b.dataset.element)), [e])
      assert.equal(await v(() => window.__studio.vfx.room().state.element), e)
    }
    assert.equal(new Set(elements).size, 4, 'the four elements do not give four pictures')
    await page.click('#studio [data-cmd="room.element"][data-element="fire"]')
    const phases = []
    for (const ms of [0, 700, 1130, 1500, 2250, 2800]) phases.push((await shot(at(ms))).hash)
    assert.equal(new Set(phases).size, 6, 'the six phases do not give six pictures')
    await same((await shot(at(1340))).hash, base.hash, '1340 ms differs the second time')
    assert.notEqual((await shot(at(1340), 'miss')).hash, base.hash, 'hit and miss look the same')
    assert(base.bright >= 50 && base.white <= 0.12, 'the seal is dark or blown out ' + JSON.stringify(base))
    // The threshold moves the dissolve edge at 2200 ms, unless the dissolve layer is off.
    const late = await shot(132)
    await cmd('room.cut', 40)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), { element: 'fire', cut: 40, fixed: false })
    assert.notEqual(await picture(), late.hash, 'the threshold changes nothing')
    const plain = await shot(132, 'hit', ['dissolve'])
    await cmd('room.cut', 0)
    await same(await picture(), plain.hash, 'the threshold works with the dissolve layer off')
    await same((await shot(132)).hash, late.hash)
    // Camera and actor fixed: another picture at 1340 ms, and the camera layer then changes nothing.
    await page.click('#studio [data-cmd="room.motion"]')
    assert.equal(await page.getAttribute('#studio [data-cmd="room.motion"]', 'aria-pressed'), 'true')
    const fixed = await shot(at(1340))
    assert.notEqual(fixed.hash, base.hash, 'fixing the camera changes nothing')
    await same((await shot(at(1340), 'hit', ['camera'])).hash, fixed.hash, 'the camera layer moves a fixed camera')
    await cmd('room.motion', false)
    await same((await shot(at(1340))).hash, base.hash, 'back from the fixed camera the picture differs')
    const linked = await sweep(['hit', 'miss'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // The mask on the paint pad, at 2200 ms where the mantle is dissolving: bright strokes stay longer.
    await shot(132)
    const padReport = await padChecks('bloom', { ink: [0.3, 0.08, 0.9, 0.08], rub: [0.2, 0.55, 0.8, 0.55], file: 'vesper-mask.png' })
    assert.deepEqual([padReport.width, padReport.height], [512, 256])
    say('bloom', '1340 ms', base.bright, +base.white.toFixed(4), 'pad', JSON.stringify(padReport))
    const left = await leave('bloom', before)
    // A note's state opens the room on its element, threshold and camera switch.
    await v(() => window.__studio.vfx.open('bloom', { element: 'ice', cut: 30, fixed: true }))
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), { element: 'ice', cut: 30, fixed: true })
    assert.deepEqual(await v(() => [document.querySelector('#studio [data-cmd="room.element"][aria-pressed="true"]').dataset.element, document.querySelector('#studio input[data-cmd="room.cut"]').value, document.querySelector('#studio [data-cmd="room.motion"]').getAttribute('aria-pressed')]), ['ice', '30', 'true'])
    await leave('bloom', before)
    report.bloom = { layers: ids.length, elements: 4, pad: padReport, left }
  }

  if (parts.includes('moon')) {
    // Nguyệt Môn: the browser checks of the library's moon-test.mjs, at its 1520 ms; the embers resimulated, the RGB
    // mask on the paint pad, the VAT and the camera keys written out.
    const { defaultShot } = await import('../packages/vfx/library/moon-motion.mjs')
    const before = await enter('moon')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:moon', 192, 'pure', 'library', 'room', 'hit,miss'])
    const layers = await v(() => window.__studio.vfx.layers())
    const ids = layers.map((l) => l.id)
    // With EXT_color_buffer_float the embers are a layer marked "mô phỏng lại"; without, the room says they are off.
    const gpu = ids.includes('embers')
    const ALL = ['mask', 'scarf', 'embers', 'rays', 'burst', 'trail', 'echoes', 'gate', 'grass', 'camera']
    assert.deepEqual(ids, gpu ? ALL : ALL.filter((l) => l !== 'embers'))
    const notes = await page.$$eval('#studio [data-hook="room-panel"] [data-hook="room-note"]', (n) => n.map((e) => e.textContent))
    if (gpu) {
      assert(layers.find((l) => l.id === 'embers').resim, 'the embers layer is not marked as resimulated')
      assert.equal(await page.textContent('#studio [data-hook="layer-row"][data-layer="embers"] [data-hook="resim"]'), 'mô phỏng lại')
      assert.equal(await page.$$eval('#studio [data-hook="layer-row"] [data-hook="resim"]', (n) => n.length), 1, 'another layer is marked as resimulated')
      assert(notes.includes('1\u202f024 hạt GPU · 30 bước/giây'), 'the embers note: ' + notes)
    } else assert(notes.includes('Thiếu EXT_color_buffer_float. Đã tắt hạt GPU.'), 'the missing extension is not said: ' + notes)
    // The moment a note names stands in its sentence and goes there.
    await v(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    const moment = page.locator('#studio [data-hook="room-note"] [data-cmd="room.moment"]')
    assert.deepEqual(await moment.evaluateAll((l) => l.map((b) => [b.textContent, getComputedStyle(b).display.startsWith('inline')])), [['1\u202f420 ms', true]])
    await moment.click()
    await page.waitForFunction(() => Math.abs(document.querySelector('#studio [data-ui="transport"] input[type="range"]').value - 1.42) < 0.02, null, { timeout: 5000 })
    await cmd('room.motion', false) // whatever this machine prefers
    const base = await shot(at(1520))
    const when = { mask: 1420, scarf: 1210, embers: 1520, rays: 1130, burst: 1920, trail: 1420, echoes: 1420, gate: 1310, grass: 1920, camera: 910 }
    for (const l of ids) assert.notEqual((await shot(at(when[l]), 'hit', [l])).hash, (await shot(at(when[l]))).hash, 'the layer ' + l + ' changes nothing')
    await same((await shot(at(1520))).hash, base.hash, '1520 ms differs the second time')
    // Forward, back, forward again: the same picture (the embers reset and step again from their seed).
    const ahead = await shot(at(1920))
    await shot(at(1520))
    await shot(at(400))
    await same((await shot(at(1920))).hash, ahead.hash, '1920 ms after going back is another picture')
    // A miss: no flash, smoke or grass wave, so the burst layer changes nothing; and it differs from the hit.
    const miss = await shot(at(1920), 'miss')
    assert.notEqual(miss.hash, ahead.hash, 'hit and miss look the same at 1920 ms')
    await same((await shot(at(1920), 'miss', ['burst'])).hash, miss.hash, 'the burst shows on a miss')
    // The phase is named in the room's panel; the moments go to their time.
    const phase = () => page.textContent('#studio [data-hook="room-panel"] [data-hook="room-head"]')
    await shot(at(1520))
    assert.equal(await phase(), 'Giai đoạn: Xung kích')
    await shot(at(1920), 'miss')
    assert.equal(await phase(), 'Giai đoạn: Thu hồi')
    await shot(at(500))
    assert.equal(await phase(), 'Giai đoạn: Khai môn')
    await page.click('#studio [data-cmd="room.moment"]:text-is("Xuất kiếm")')
    assert(Math.abs((await v(() => window.__studio.vfx.active().frame)) - at(1420)) < 1, 'Xuất kiếm is not at 1420 ms')
    assert.equal(await phase(), 'Giai đoạn: Xuất kiếm')
    // Khóa máy: another picture at 910 ms, and the camera layer then changes nothing.
    const free = await shot(at(910))
    await page.click('#studio [data-cmd="room.motion"]')
    assert.equal(await page.getAttribute('#studio [data-cmd="room.motion"]', 'aria-pressed'), 'true')
    assert.deepEqual(await v(() => window.__studio.vfx.room().state.fixed), true)
    const fixed = await shot(at(910))
    assert.notEqual(fixed.hash, free.hash, 'Khóa máy changes nothing at 910 ms')
    await same((await shot(at(910), 'hit', ['camera'])).hash, fixed.hash, 'the camera layer moves a fixed camera')
    await cmd('room.motion', false)
    await same((await shot(at(910))).hash, free.hash, 'back from Khóa máy the picture differs')
    assert(base.bright >= 50 && base.white <= 0.12, 'the contact is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // The camera keys: a key and its field of view; the keys written out are the room's.
    await cmd('room.key', '1')
    await cmd('room.fov', 40)
    assert.equal(await page.inputValue('#studio input[data-cmd="room.fov"]'), '40')
    assert.equal((await v(() => window.__studio.vfx.room().state)).keys[1][1], 40)
    assert(Math.abs((await v(() => window.__studio.vfx.active().frame)) - at(930)) < 1, 'the key does not go to its time')
    await cmd('room.fov', 32)
    const saved = async (id) => {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click(`#studio [data-cmd="${id}"]`)])
      assert.equal(await d.failure(), null)
      return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') }
    }
    const track = await saved('room.track')
    assert.deepEqual([track.name, JSON.parse(track.text).keys], ['moon-shot.json', defaultShot])
    const vat = await saved('room.vat')
    assert.equal(vat.name, 'scarf-vat.json')
    assert.equal(JSON.parse(vat.text).data.length, 270 * 48 * 4, 'the VAT file is not 270 x 48 RGBA')
    // The RGB mask on the paint pad, at 1420 ms where the trail reads it: blue is the trail's core.
    await shot(at(1420))
    await cmd('pad.channel', '2')
    assert.equal((await pad()).channel, 2)
    const padReport = await padChecks('moon', { ink: [0.05, 0.12, 0.95, 0.12], rub: [0.05, 0.4, 0.95, 0.4], file: 'moon-mask.png' })
    assert.deepEqual([padReport.width, padReport.height], [512, 128])
    say('moon', '1520 ms', base.bright, +base.white.toFixed(4), 'gpu', gpu, 'pad', JSON.stringify(padReport))
    const left = await leave('moon', before)
    // A note's state opens the room with the camera fixed and its keys.
    const keys = defaultShot.map((k, i) => (i === 2 ? [k[0], 44, k[2], k[3]] : k))
    await v((keys) => window.__studio.vfx.open('moon', { fixed: true, keys }), keys)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), { fixed: true, keys })
    assert.equal(await page.getAttribute('#studio [data-cmd="room.motion"]', 'aria-pressed'), 'true')
    await leave('moon', before)
    report.moon = { layers: ids.length, gpu, pad: padReport, left }
  }

  if (parts.includes('wyrm')) {
    // Long Ấn: the browser checks of the library's wyrm-test.mjs at its 2320 ms; the six frames on the paint pad, the
    // core's graph as a form and its JSON, the quality tiers.
    const { graphDefault } = await import('../packages/vfx/library/wyrm-art.mjs')
    const before = await enter('wyrm')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:wyrm', 240, 'pure', 'library', 'room', 'hit,miss'])
    const layers = await v(() => window.__studio.vfx.layers())
    assert.deepEqual(layers.map((l) => [l.id, l.on]), [['slash', true], ['frames', true], ['core', true], ['dragon', true], ['world', true], ['rays', false], ['glow', true], ['choreo', true]])
    await cmd('room.motion', false)
    const base = await shot(at(2320))
    const when = { slash: 2320, frames: 2360, core: 1900, dragon: 1850, world: 1700, rays: 2270, glow: 1700, choreo: 1100 }
    for (const l of Object.keys(when)) assert.notEqual((await shot(at(when[l]), 'hit', [l])).hash, (await shot(at(when[l]))).hash, 'the layer ' + l + ' changes nothing')
    await same((await shot(at(2320))).hash, base.hash, '2320 ms differs the second time')
    // Each of the six frames, chosen on the panel, is its own picture at its time.
    const unique = (list) => new Set(list).size === list.length
    const tiles = []
    for (let i = 0; i < 6; i++) {
      await cmd('room.tile', String(i + 1))
      const f = await v(() => window.__studio.vfx.active().frame)
      assert(Math.abs(f - at(2251 + 1000 * i / 12)) < 1e-6, 'frame ' + (i + 1) + ' is at ' + f)
      assert.deepEqual(await page.$$eval('#studio [data-cmd="room.tile"]', (b) => b.map((e) => e.getAttribute('aria-pressed'))), [0, 1, 2, 3, 4, 5].map((j) => String(j === i)))
      tiles.push((await v(() => window.__studio.vfx.probe())).hash)
    }
    assert(unique(tiles), 'two of the six frames look the same')
    // A miss: no rays, so their layer changes nothing.
    const miss = await shot(at(2320), 'miss')
    assert.notEqual(miss.hash, base.hash, 'hit and miss look the same at 2320 ms')
    await same((await shot(at(2320), 'miss', ['rays'])).hash, (await shot(at(2320), 'miss')).hash, 'the rays show on a miss')
    // The core's graph: three sources and four blends are seven pictures; a tier changes the counts.
    const look = async (id, value) => (await cmd(id, value), (await shot(at(1760))).hash)
    assert(unique([await look('room.source', 'veins'), await look('room.source', 'rings'), await look('room.source', 'storm')]), 'two sources look the same')
    await cmd('room.source', 'veins')
    const blends = []
    for (const b of ['solo', 'product', 'add', 'difference']) blends.push(await look('room.blend', b))
    assert(unique(blends), 'two blends look the same')
    await cmd('room.blend', 'solo')
    const tint = await look('room.hue', '#ff4060')
    assert.notEqual(tint, await look('room.hue', graphDefault.color), 'the colour changes nothing')
    const stats = []
    for (const q of ['low', 'medium', 'high']) {
      await cmd('room.quality', q)
      await shot(at(1760))
      stats.push(await page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-note"]'))
    }
    assert.equal(new Set(stats).size, 3, 'the tiers draw the same: ' + stats.join(' | '))
    assert(stats.every((s) => / lệnh vẽ · [\d\u202f]+ △$/.test(s)), 'the counts line: ' + stats[0])
    await cmd('room.quality', 'medium')
    // An invalid graph is refused and the last one kept; the graph out and in again is the same.
    const saved = async (id) => {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click(`#studio button[data-cmd="${id}"]`)])
      assert.equal(await d.failure(), null)
      const file = path.join(process.env.STUDIO_NOTES_DIR, d.suggestedFilename())
      await d.saveAs(file)
      return file
    }
    const core = await saved('room.graphSave')
    assert.equal(path.basename(core), 'core.json')
    assert.deepEqual(JSON.parse(fs.readFileSync(core, 'utf8')), graphDefault)
    await cmd('room.source', 'rings')
    await page.setInputFiles('#studio input[data-cmd="room.graphLoad"]', core)
    await page.waitForFunction(() => window.__studio.vfx.room().state.graph.source === 'veins', null, { timeout: 10000 })
    assert.equal(await page.inputValue('#studio select[data-cmd="room.source"]'), 'veins')
    const bad = path.join(process.env.STUDIO_NOTES_DIR, 'bad-core.json')
    fs.writeFileSync(bad, JSON.stringify({ ...graphDefault, source: 'bad' }))
    const kept = await picture()
    await page.setInputFiles('#studio input[data-cmd="room.graphLoad"]', bad)
    await page.waitForTimeout(300)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state.graph), graphDefault, 'an invalid graph replaced the last one')
    await same(await picture(), kept)
    assert(base.bright >= 50 && base.white <= 0.12, 'the contact is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // The six frames' sheet out as a PNG; then the second frame on the paint pad, with the first behind it.
    const sheet = await saved('room.sheet')
    assert.equal(path.basename(sheet), 'strike.png')
    assert.deepEqual([...fs.readFileSync(sheet).subarray(16, 24)], [0, 0, 3, 0, 0, 0, 0, 128], 'the sheet is not 768 x 128')
    await cmd('room.tile', '2')
    assert.match(await page.$eval('#studio canvas[data-hook="paint-pad"]', (c) => c.style.backgroundImage), /^url\("data:image\/png/, 'no onion skin behind frame 2')
    await cmd('room.onion', false)
    assert.equal(await page.$eval('#studio canvas[data-hook="paint-pad"]', (c) => c.style.backgroundImage), '')
    await cmd('room.onion', true)
    const padReport = await padChecks('wyrm', { ink: [0.2, 0.2, 0.8, 0.8], rub: [0.5, 0.05, 0.5, 0.95], file: 'strike-2.png' })
    assert.deepEqual([padReport.width, padReport.height], [128, 128])
    say('wyrm', '2320 ms', base.bright, +base.white.toFixed(4), 'tiers', stats.join(' | '), 'pad', JSON.stringify(padReport))
    const left = await leave('wyrm', before)
    // A note's state opens the room with its camera, tier, graph and onion skin.
    const state = { fixed: true, quality: 'high', graph: { ...graphDefault, source: 'storm', blend: 'difference', color: '#ffaa00', power: 2 }, onion: false }
    await v((s) => window.__studio.vfx.open('wyrm', s), state)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), state)
    assert.equal(await page.inputValue('#studio select[data-cmd="room.blend"]'), 'difference')
    await leave('wyrm', before)
    report.wyrm = { tiles: tiles.length, tiers: stats, pad: padReport, left }
  }

  if (parts.includes('trinity')) {
    // Tam Ấn: the browser checks of the library's trinity-test.mjs; presets only through validate(), the masks on the
    // paint pad, and the 30-frame measure as a row of the room's table.
    const { presets } = await import('../packages/vfx/library/trinity-art.mjs')
    const before = await enter('trinity')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join()], ['lib:trinity', 228, 'pure', 'library', 'room', 'hit,miss'])
    const ids = (await v(() => window.__studio.vfx.layers())).map((l) => l.id)
    assert.deepEqual(ids, ['form', 'elements', 'cracks', 'light', 'camera', 'bloom'])
    await cmd('room.motion', false)
    const saved = async (id) => {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click(`#studio button[data-cmd="${id}"]`)])
      assert.equal(await d.failure(), null)
      const file = path.join(process.env.STUDIO_NOTES_DIR, d.suggestedFilename())
      await d.saveAs(file)
      return file
    }
    // Each preset: its moment, its file out and in again, three moments compared.
    const looks = []
    for (const [i, p] of presets.entries()) {
      await cmd('room.preset', p.title)
      assert(Math.abs((await v(() => window.__studio.vfx.active().frame)) - (p.strike + 0.26) * 60) < 1e-6, p.title + ' does not go to its moment')
      assert.equal((await v(() => window.__studio.vfx.room().state)).preset, i)
      assert.deepEqual((await v(() => window.__studio.vfx.active().markers)).find((m) => m.kind === 'impact').frame, p.strike * 60)
      looks.push((await v(() => window.__studio.vfx.probe())).hash)
      const file = await saved('room.presetSave')
      assert.equal(path.basename(file), p.style + '.json')
      assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), p)
      await page.click('#studio button[data-cmd="room.review"]')
      const review = JSON.parse(fs.readFileSync(await saved('room.report'), 'utf8'))
      assert.equal(review.samples.length, 3)
      assert(review.samples.every((s) => s.mean > 0 && s.mean < 0.95), p.title + ': a moment is black or white ' + JSON.stringify(review.samples))
      await cmd('room.spread', 0.7)
      assert.equal((await v(() => window.__studio.vfx.room().state)).presets[i].spread, 0.7)
      await page.setInputFiles('#studio input[data-cmd="room.presetLoad"]', file)
      await page.waitForFunction((x) => window.__studio.vfx.room().state.presets[x.i].spread === x.spread, { i, spread: p.spread }, { timeout: 10000 })
      assert.equal(+(await page.inputValue('#studio input[data-cmd="room.spread"]')), p.spread)
    }
    assert.equal(new Set(looks).size, 3, 'two presets look the same')
    // A preset validate() refuses changes nothing; a strike moves the contact marker.
    const bad = path.join(process.env.STUDIO_NOTES_DIR, 'storm-bad.json')
    fs.writeFileSync(bad, JSON.stringify({ ...presets[2], strike: -1 }))
    await page.setInputFiles('#studio input[data-cmd="room.presetLoad"]', bad)
    await page.waitForTimeout(300)
    assert.deepEqual((await v(() => window.__studio.vfx.room().state)).presets[2], presets[2], 'an invalid preset was taken')
    await cmd('room.strike', 1.5)
    assert.equal((await v(() => window.__studio.vfx.active().markers)).find((m) => m.kind === 'impact').frame, 90)
    await cmd('room.strike', presets[2].strike)
    await cmd('room.preset', presets[0].title)
    // The six layers at the lab's moments, hit against miss, the same picture twice.
    for (const l of ids) assert.notEqual((await shot(at(l === 'camera' ? 935 : 1320), 'hit', [l])).hash, (await shot(at(l === 'camera' ? 935 : 1320))).hash, 'the layer ' + l + ' changes nothing')
    const base = await shot(at(1400))
    assert.notEqual((await shot(at(1400), 'miss')).hash, base.hash, 'hit and miss look the same at 1400 ms')
    await same((await shot(at(1400))).hash, base.hash, '1400 ms differs the second time')
    const phase = () => page.textContent('#studio [data-hook="room-panel"] [data-hook="room-head"]')
    assert.equal(await phase(), 'Giai đoạn: Khai ấn')
    await shot(at(500))
    assert.equal(await phase(), 'Giai đoạn: Tụ lực')
    await shot(at(2600))
    assert.equal(await phase(), 'Giai đoạn: Tan biến')
    // Khóa máy and the shared stage's mode (Sáng, Tối; N2) change the picture; Thang xám only the canvas's look.
    const free = await shot(at(935))
    await cmd('room.motion', true)
    assert.notEqual((await shot(at(935))).hash, free.hash, 'Khóa máy changes nothing at 935 ms')
    await cmd('room.motion', false)
    await cmd('room.stage', 'light')
    assert.notEqual((await shot(at(935))).hash, free.hash, 'the stage in Sáng changes nothing')
    await cmd('room.stage', 'dark')
    await same((await shot(at(935))).hash, free.hash, 'the stage back in Tối differs')
    await cmd('room.gray', true)
    assert.equal(await page.$eval('canvas[data-hook="view"]', (c) => c.style.filter), 'grayscale(1)')
    await same((await shot(at(935))).hash, free.hash, 'Thang xám changed the picture read')
    await cmd('room.gray', false)
    assert(base.bright >= 50 && base.white <= 0.12, 'the contact is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // 50: the 30-frame measure, a row of the room's table with its median, p95 and draw calls.
    await page.click('#studio button[data-cmd="room.bench"]')
    const row = await page.$$eval('#studio table[data-hook="bench"] tbody tr', (r) => r.map((tr) => [tr.dataset.preset, ...[...tr.children].map((td) => td.textContent)]))
    assert.equal(row.length, 1)
    assert.equal(row[0][0], 'fire')
    assert.match(row[0][3], /^\d+\.\d ms$/, 'no p95 in the row')
    assert(+row[0][4] > 0, 'no draw calls in the row')
    const timing = JSON.parse(fs.readFileSync(await saved('room.report'), 'utf8'))
    assert.equal(path.basename(timing.preset.style + '-timing.json'), 'fire-timing.json')
    assert.equal(timing.times.length, 30)
    assert(timing.p95 >= timing.median && timing.draws === +row[0][4])
    // The six masks are six pictures on the pad; then the pad's checks on the upper wing at Hỏa Điệp's moment.
    const masks = []
    for (const m of ['wing', 'tail', 'petal', 'feather', 'flame', 'spark']) {
      await cmd('room.mask', m)
      masks.push((await pad()).hash)
    }
    assert.equal(new Set(masks).size, 6, 'two masks are the same picture')
    await cmd('room.mask', 'wing')
    await shot(at(1580))
    const padReport = await padChecks('trinity', { ink: [0.3, 0.6, 0.7, 0.6], rub: [0.1, 0.75, 0.9, 0.05], file: 'wing.png' })
    assert.deepEqual([padReport.width, padReport.height], [512, 512])
    say('trinity', '1400 ms', base.bright, +base.white.toFixed(4), 'bench', row[0].join(' '), 'pad', JSON.stringify(padReport))
    const left = await leave('trinity', before)
    // A note's state opens the room on its preset, settings and view.
    const state = { preset: 1, presets: presets.map((p, i) => (i === 1 ? { ...p, tint: '#22aa66', spread: 0.8 } : { ...p })), mask: 'flame', fixed: true, gray: false }
    await v((s) => window.__studio.vfx.open('trinity', s), state)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), state)
    assert.equal(await page.inputValue('#studio input[data-cmd="room.tint"]'), '#22aa66')
    await leave('trinity', before)
    report.trinity = { presets: looks.length, bench: row[0], pad: padReport, left }
  }

  if (parts.includes('koi')) {
    // Cẩm Lý: the browser checks of the library's koi-test.mjs at its 1130 ms; the refraction pass in the room's
    // composer, the flow map on the paint pad, the socket table from recordSockets().
    const { catalog } = await import('../packages/vfx/library/koi-runtime.mjs')
    const before = await enter('koi')
    const a = await v(() => window.__studio.vfx.active())
    assert.deepEqual([a.id, a.frames, a.scrub, a.origin, a.stage, a.outcomes.join(), a.state.cancelAt], ['lib:koi', 144, 'pure', 'library', 'room', 'hit,miss,cancel', 0.83 * 60])
    const ids = (await v(() => window.__studio.vfx.layers())).map((l) => l.id)
    assert.deepEqual(ids, ['trail', 'sparks', 'refraction', 'camera', 'spirit', 'transform'])
    const saved = async (id) => {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click(`#studio button[data-cmd="${id}"]`)])
      assert.equal(await d.failure(), null)
      const file = path.join(process.env.STUDIO_NOTES_DIR, d.suggestedFilename())
      await d.saveAs(file)
      return file
    }
    // Each variant out as JSON; one back in after an edit.
    const looks = []
    for (const [i, p] of catalog.entries()) {
      await cmd('room.variant', p.name)
      assert.equal((await v(() => window.__studio.vfx.room().state)).variant, i)
      looks.push((await shot(at(1130))).hash)
      const file = await saved('room.variantSave')
      assert.equal(path.basename(file), p.id + '.json')
      assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), p)
    }
    assert.equal(new Set(looks).size, 3, 'two variants look the same')
    const jade = path.join(process.env.STUDIO_NOTES_DIR, 'jade.json')
    await cmd('room.history', 0.2)
    assert.equal((await v(() => window.__studio.vfx.room().state)).variants[2].history, 0.2)
    await page.setInputFiles('#studio input[data-cmd="room.variantLoad"]', jade)
    await page.waitForFunction((h) => window.__studio.vfx.room().state.variants[2].history === h, catalog[2].history, { timeout: 10000 })
    const bad = path.join(process.env.STUDIO_NOTES_DIR, 'jade-bad.json')
    fs.writeFileSync(bad, JSON.stringify({ ...catalog[2], force: 23 }))
    await page.setInputFiles('#studio input[data-cmd="room.variantLoad"]', bad)
    await page.waitForTimeout(300)
    assert.deepEqual((await v(() => window.__studio.vfx.room().state)).variants[2], catalog[2], 'an invalid variant was taken')
    await cmd('room.force', 0.06)
    await cmd('room.variantReset')
    assert.deepEqual((await v(() => window.__studio.vfx.room().state)).variants[2], catalog[2], 'Đặt lại does not bring the variant back')
    // The search: one name for "Hồng", all three for nothing.
    await cmd('room.find', 'Hồng')
    assert.equal(await page.locator('#studio button[data-cmd="room.variant"]:visible').count(), 1)
    await cmd('room.find', '')
    assert.equal(await page.locator('#studio button[data-cmd="room.variant"]:visible').count(), 3)
    await cmd('room.variant', catalog[0].name)
    // The six layers at the lab's moments (the camera at 750 ms); at 1.12 s a hit differs from a miss and a cancel.
    for (const l of ids) assert.notEqual((await shot(at(l === 'camera' ? 750 : 1130), 'hit', [l])).hash, (await shot(at(l === 'camera' ? 750 : 1130))).hash, 'the layer ' + l + ' changes nothing')
    const base = await shot(at(1130))
    const outcomes = {}
    for (const o of ['hit', 'miss', 'cancel']) outcomes[o] = (await shot(at(1120), o)).hash
    assert.equal(new Set(Object.values(outcomes)).size, 3, 'at 1.12 s two outcomes look the same')
    await same((await shot(at(1130))).hash, base.hash, '1130 ms differs the second time')
    assert.match(await page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-note"]'), /^Va chạm 1\/3 · \d+ lệnh vẽ · [\d\u202f]+ △$/)
    await shot(at(1130), 'miss')
    assert.match(await page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-note"]'), /^Va chạm 0\/3/)
    await page.click('#studio [data-cmd="room.moment"]:text-is("Chạm")')
    assert(Math.abs((await v(() => window.__studio.vfx.active().frame)) - at(1060)) < 1e-6, 'Chạm is not at 1060 ms')
    assert(base.bright >= 50 && base.white <= 0.12, 'the contact is dark or blown out ' + JSON.stringify(base))
    const linked = await sweep(['hit', 'miss', 'cancel'], 1)
    assert.equal(linked, 0, 'playing after warm() linked ' + linked + ' programs')
    // 52: the socket table, six moments; at the contact the tip is where the stage puts the impact.
    await shot(at(1130))
    const kept = await picture()
    await page.click('#studio button[data-cmd="room.sockets"]')
    const sockets = await page.$$eval('#studio table[data-hook="sockets"] tbody tr', (r) => r.map((tr) => [tr.dataset.ms, tr.dataset.tip.split(',').map(Number), tr.children[0].textContent]))
    assert.deepEqual(sockets.map((s) => [s[0], s[2]]), [['330', 'Tụ lực'], ['690', 'Mở vệt'], ['830', 'Hủy đòn'], ['1060', 'Chạm'], ['1150', 'Hậu chấn'], ['1760', 'Thu kiếm']])
    await same(await picture(), kept, 'recording the sockets left another picture')
    // The flow map on the paint pad, at 1060 ms where the trail is longest: the ink is the stroke's direction.
    await shot(at(1000))
    const padReport = await padChecks('koi', { ink: [0.05, 0.3, 0.95, 0.5], rub: [0.05, 0.7, 0.95, 0.7], file: 'flow.png' })
    assert.deepEqual([padReport.width, padReport.height], [512, 128])
    const tip = sockets[3][1]
    say('koi', '1130 ms', base.bright, +base.white.toFixed(4), 'tip at contact', tip.map((n) => n.toFixed(3)).join(','), 'pad', JSON.stringify(padReport))
    const left = await leave('koi', before)
    const state = { variant: 1, variants: catalog.map((p, i) => (i === 1 ? { ...p, edge: '#336699', flow: 0.5 } : { ...p })) }
    await v((s) => window.__studio.vfx.open('koi', s), state)
    assert.deepEqual(await v(() => window.__studio.vfx.room().state), state)
    assert.equal(await page.inputValue('#studio input[data-cmd="room.edge"]'), '#336699')
    await leave('koi', before)
    report.koi = { variants: looks.length, outcomes, sockets: sockets.length, pad: padReport, left }
  }

  if (parts.includes('dossier')) {
    // V5: the "Hồ sơ" tab and its routes on the preview server, on a sample dossier in a temp folder ($STUDIO_VFX_REF).
    const ref = process.env.STUDIO_VFX_REF
    const dir = path.join(ref, 'sample', 'impact')
    const logBefore = fs.readFileSync(path.join(dir, 'log.md'), 'utf8')
    // node:http, so that the request's own address and headers are ours to choose.
    const ask = (url, { method = 'GET', headers = {}, body, from } = {}) =>
      new Promise((done, fail) => {
        const r = http.request(base.replace(/\/$/, '') + url, { method, headers, localAddress: from }, (res) => {
          let text = ''
          res.on('data', (c) => (text += c))
          res.on('end', () => done({ status: res.statusCode, text }))
        })
        r.on('error', fail)
        r.end(body)
      })
    const json = { 'Content-Type': 'application/json' }
    const listed = JSON.parse((await ask('/__studio/vfx/effects')).text)
    assert.deepEqual(listed.effects.map((e) => e.id), ['sample/impact'], 'the sample dossier is not the one listed')
    // Writes outside work/vfx-ref, to log.md, or from another address: 403, and nothing written.
    const out = `v5-outside-${process.pid}`
    for (const p of [`../${out}/brief.md`, `sample/../../${out}/brief.md`, `sample/impact/../../../${out}/spec.json`, path.join(os.tmpdir(), out, 'y', 'brief.md'), 'sample/brief.md', 'sample/impact/x/brief.md', 'sample/impact/notes.txt']) {
      const r = await ask('/__studio/vfx/file?path=' + encodeURIComponent(p), { method: 'PUT', headers: json, body: '{}' })
      assert.equal(r.status, 403, 'PUT ' + p + ' ' + r.text)
    }
    assert(!fs.existsSync(path.join(path.dirname(ref), out)) && !fs.existsSync(path.join(os.tmpdir(), out)) && !fs.existsSync(path.join(ref, 'sample', 'impact', 'x')), 'a PUT outside the root wrote a file')
    assert.equal((await ask('/__studio/vfx/file?path=sample/impact/log.md', { method: 'PUT', body: 'approved' })).status, 403, 'PUT log.md')
    assert.equal((await ask('/__studio/vfx/file?path=sample/impact/log.md', { method: 'POST', headers: { 'X-Studio': '1' }, body: 'approved' })).status, 403, 'POST log.md')
    assert.equal((await ask('/__studio/vfx/file?path=sample/impact/LOG.md', { method: 'PUT', body: 'approved' })).status, 403, 'PUT LOG.md')
    assert.equal(fs.readFileSync(path.join(dir, 'log.md'), 'utf8'), logBefore, 'log.md changed')
    // Another address: 127.0.0.2, or on macOS, which has no second loopback address, the machine's own on its network.
    const other = process.platform === 'darwin' ? Object.values(os.networkInterfaces()).flat().find((x) => x.family === 'IPv4' && !x.internal)?.address : '127.0.0.2'
    if (!other) console.log('no network address: the refusals of another address are not checked')
    for (const [what, opts] of [
      ...(other ? [['GET from another address', { from: other }], ['PUT from another address', { from: other, method: 'PUT', body: 'x' }]] : []),
      ['GET, foreign Origin', { headers: { Origin: 'http://evil.example' } }],
      ['PUT, foreign Host', { method: 'PUT', body: 'x', headers: { Host: 'evil.example:14241' } }],
    ]) {
      const url = opts.method === 'PUT' ? '/__studio/vfx/file?path=sample/impact/brief.md' : '/__studio/vfx/effects'
      assert.equal((await ask(url, opts)).status, 403, what)
    }
    assert.equal(fs.readFileSync(path.join(dir, 'brief.md'), 'utf8'), '# brief r1\n', 'a refused PUT wrote brief.md')
    // A new dossier: exactly one file, brief.md; again 409 and not written over; a vendor source 400.
    const from = { id: 'spec:sample', name: 'Mẫu hợp đồng khung hình', origin: 'spec', fps: 60, frames: 120, markers: [{ frame: 40, kind: 'impact' }] }
    const made = await ask('/__studio/vfx/effect', { method: 'POST', headers: json, body: JSON.stringify({ character: 'sample', effect: 'from-test', from }) })
    assert.equal(made.status, 201, made.text)
    const madeDir = path.join(ref, 'sample', 'from-test')
    assert.deepEqual(fs.readdirSync(madeDir), ['brief.md'], 'POST effect did not write exactly brief.md')
    const briefMade = fs.readFileSync(path.join(madeDir, 'brief.md'), 'utf8')
    assert(briefMade.startsWith('# VFX brief · sample · from-test') && briefMade.includes('`spec:sample`') && briefMade.includes('| 40 | 0.667 s | impact |'), 'the brief is not filled in from the source')
    const again = await ask('/__studio/vfx/effect', { method: 'POST', headers: json, body: JSON.stringify({ character: 'sample', effect: 'from-test', from: { ...from, name: 'other' } }) })
    assert.equal(again.status, 409, again.text)
    assert.equal(fs.readFileSync(path.join(madeDir, 'brief.md'), 'utf8'), briefMade, 'the second POST wrote over brief.md')
    const vendor = await ask('/__studio/vfx/effect', { method: 'POST', headers: json, body: JSON.stringify({ character: 'sample', effect: 'from-vendor', from: { ...from, id: 'vendor:fireball', origin: 'vendor' } }) })
    assert.equal(vendor.status, 400, vendor.text)
    assert(!fs.existsSync(path.join(ref, 'sample', 'from-vendor')), 'a vendor source made a folder')
    for (const bad of [{ character: 'Sample', effect: 'x' }, { character: 'sample', effect: 'a/b' }, { character: 'sample', effect: '../x' }, { character: 'sample', effect: 'log.md' }])
      assert.equal((await ask('/__studio/vfx/effect', { method: 'POST', headers: json, body: JSON.stringify({ ...bad, from }) })).status, 400, JSON.stringify(bad))
    fs.rmSync(madeDir, { recursive: true })

    // The tab, on the sample source.
    await show(page, 'VFX')
    await v(() => window.__studio.vfx.pick('spec:sample'))
    await v(() => window.__studio.tl.stop(true))
    // Until the server has answered, the tab says neither that there is no dossier nor shows the parts of one.
    let answer
    const held = new Promise((r) => (answer = r))
    await page.route(/\/vfx\/effects/, async (r) => { await held; await r.continue() })
    await v(() => window.__studio.ui.show('dock:dossier'))
    await page.waitForSelector('#studio [data-ui="tab:dossier"][data-state="loading"]', { timeout: 15000 })
    const early = await v(() => { const t = document.querySelector('#studio [data-ui="tab:dossier"]'); return { empty: t.querySelector('[data-hook="dossier-empty"]').checkVisibility(), parts: [...t.querySelectorAll('[role="tab"]')].filter((e) => e.checkVisibility()).length } })
    answer()
    assert.deepEqual(early, { empty: false, parts: 0 }, 'Hồ sơ before the server has answered')
    await page.waitForSelector('#studio [data-ui="tab:dossier"][data-state="empty"]', { timeout: 15000 })
    await page.unroute(/\/vfx\/effects/)
    assert.equal(await page.textContent('#studio [data-ui="tab:dossier"] [data-hook="dossier-empty"]'), 'Chưa mở hồ sơ nào. Chọn một hồ sơ ở trên.', 'what the tab says with a dossier in the list and none open')
    assert(await page.isVisible('#studio [data-ui="tab:dossier"] [data-hook="dossier-empty"]'), 'nothing says that no dossier is open')
    assert(await page.isVisible('#studio [data-ui="tab:dossier"] [data-cmd="dossier.create"]'), 'no "Tạo hồ sơ từ hiệu ứng này" on a spec source')
    // Its button makes a dossier and opens it, and the line says which file was written.
    await page.fill('#studio [data-ui="tab:dossier"] [data-part="source"] input >> nth=0', 'sample')
    await page.fill('#studio [data-ui="tab:dossier"] [data-part="source"] input >> nth=1', 'from-tab')
    await page.click('#studio [data-ui="tab:dossier"] [data-cmd="dossier.create"]')
    await page.waitForFunction(() => /brief\.md|undefined/.test(document.querySelector('#studio [data-hook="dossier-status"]').textContent), null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const fromTab = await v(() => { const t = document.querySelector('#studio [data-ui="tab:dossier"]'); return { state: t.dataset.state, picked: t.querySelector('select').value, says: t.querySelector('[data-hook="dossier-status"]').textContent, brief: t.querySelector('[data-hook="dossier-brief"]').value.split('\n')[0] } })
    assert.deepEqual(fromTab, { state: 'ready', picked: 'sample/from-tab', says: 'Đã tạo sample/from-tab/brief.md.', brief: '# VFX brief · sample · from-tab' }, 'a dossier made with its button')
    // Its five parts are in reach of the mouse, and each shows what it holds.
    for (const part of ['steps', 'run', 'spec', 'stills', 'brief']) {
      await page.click(`#studio [data-ui="tab:dossier"] [role="tab"][data-value="${part}"]`, { timeout: 5000 })
      const seen = await v(() => { const t = document.querySelector('#studio [data-ui="tab:dossier"]'), row = t.querySelector('[role="tablist"]').getBoundingClientRect(), p = [...t.querySelectorAll('[role="tabpanel"]')].find((x) => !x.hidden); return { out: [...t.querySelectorAll('[role="tab"]')].filter((x) => x.getBoundingClientRect().right > row.right + 1).length, tall: Math.round(p.getBoundingClientRect().height), holds: p.scrollHeight } })
      assert(seen.out === 0 && seen.tall > 60 && seen.tall >= seen.holds, `the part ${part} of a dossier: ` + JSON.stringify(seen))
    }
    fs.rmSync(path.join(ref, 'sample', 'from-tab'), { recursive: true })
    await v(() => window.__studio.commands.run('dossier.open', ''))
    await v(() => window.__studio.commands.run('dossier.refresh'))
    await v(() => window.__studio.commands.run('dossier.open', 'sample/impact'))
    await page.waitForSelector('#studio [data-ui="tab:dossier"][data-state="ready"]')
    const tab = await v(() => {
      const t = document.querySelector('#studio [data-ui="tab:dossier"]')
      return {
        steps: [...t.querySelectorAll('[data-hook="dossier-step"][data-step]')].map((n) => n.dataset.step + ':' + n.dataset.state),
        lanes: t.querySelectorAll('[data-hook="lane"][data-layer]').length,
        approve: document.querySelectorAll('[data-cmd*="approve" i]').length,
        sum: t.querySelector('[data-hook="dossier-spec"]').textContent,
        brief: t.querySelector('[data-hook="dossier-brief"]').value,
      }
    })
    say('dossier steps', tab.steps.join(' '), 'lanes', tab.lanes, '·', tab.sum)
    assert.equal(tab.steps.length, 22, '22 step rows')
    assert.deepEqual(tab.steps.map((s) => s.split(':')[0]), Array.from({ length: 22 }, (_, i) => String(i).padStart(2, '0')))
    assert.deepEqual(tab.steps.slice(0, 3), ['00:approved', '01:pending', '02:none'], 'the states read from log.md')
    assert.equal(tab.lanes, 3, 'one lane per layer of the spec')
    assert.equal(tab.approve, 0, 'an element whose data-cmd says approve')
    assert.match(tab.sum, /không lỗi, 3 lớp/)
    assert.equal(tab.brief, '# brief r1\n')
    // birth after peak: the same sentence in the tab as on the command line.
    const sample = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8'))
    const broken = structuredClone(sample)
    broken.layers[0].birth = broken.layers[0].peak + 2
    // UX10: the dossier shows one part at a time.
    await page.click('#studio [data-ui="tab:dossier"] [role="tab"][data-value="spec"]')
    await page.fill('#studio [data-ui="tab:dossier"] textarea[data-field="layers:0"]', JSON.stringify(broken.layers[0]))
    const shownChecks = await v(() => [...document.querySelectorAll('#studio [data-ui="tab:dossier"] [data-hook="dossier-check"]')].flatMap((u) => [...u.children].map((li) => ({ field: u.dataset.field, text: li.textContent }))))
    const badFile = path.join(ref, 'broken.json')
    fs.writeFileSync(badFile, JSON.stringify(broken))
    const cli = spawnSync(process.execPath, ['.agents/skills/aaa-combat-vfx/scripts/spec-check.mjs', badFile], { encoding: 'utf8' })
    const cliErrors = JSON.parse(cli.stdout).errors
    say('birth > peak: tab', JSON.stringify(shownChecks), 'cli', cli.status, JSON.stringify(cliErrors))
    assert.equal(cli.status, 1)
    assert.equal(cliErrors.length, 1)
    assert.deepEqual(shownChecks, [{ field: 'layers:0', text: cliErrors[0] }], 'the tab and the command line differ')
    fs.rmSync(badFile)
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8')), sample, 'editing wrote the spec before Lưu spec')
    // Saving keeps the file before as spec.r1.json.
    await v(() => window.__studio.commands.run('dossier.saveSpec'))
    await page.waitForFunction(() => /spec\.r1\.json/.test(document.querySelector('#studio [data-hook="dossier-status"]')?.textContent ?? ''))
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8')).layers[0].birth, broken.layers[0].birth)
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'spec.r1.json'), 'utf8')), sample, 'spec.r1.json is not the spec before')
    // Budget: the draw calls the sample adds at its hero frame, against spec.budget.drawCalls.
    const delta = await v(() => window.__studio.commands.run('dossier.measure'))
    const budgetText = await page.textContent('#studio [data-hook="dossier-budget"]')
    say('dossier draw calls added', delta, '·', budgetText)
    assert.equal(delta, 2, 'the sample at its hero frame does not add two draws')
    assert.match(budgetText, /drawCalls 3 lệnh vẽ · đo được 2/)
    // Stills: layers off and on at each accent and the hero frame, four views round the hero frame.
    const written = await v(() => window.__studio.commands.run('dossier.stills'))
    say('stills', written.join(' '))
    const want = [10, 40, 46].flatMap((f) => [`pose-${f}.png`, `take-${f}.png`]).concat([0, 1, 2, 3].map((n) => `orbit-${n}.png`))
    assert.deepEqual(written, want)
    for (const f of want) assert.equal(fs.readFileSync(path.join(dir, f)).subarray(1, 4).toString(), 'PNG', f)
    // Pictures differ by more than the GPU's one-level noise: layers off against on at the hero frame, and two views.
    const differ = await v(async ([a, b, c, d]) => {
      const load = async (n) => { const i = new Image(); i.src = '/__studio/vfx/file?path=' + encodeURIComponent('sample/impact/' + n); await i.decode(); return i }
      const px = (img) => { const k = document.createElement('canvas'); k.width = 320; k.height = 180; const g = k.getContext('2d'); g.drawImage(img, 0, 0, 320, 180); return g.getImageData(0, 0, 320, 180).data }
      const diff = async (x, y) => { const [p, q] = [px(await load(x)), px(await load(y))]; let n = 0; for (let i = 0; i < p.length; i += 4) n += +(Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 12); return n / (p.length / 4) }
      return { layers: await diff(a, b), orbit: await diff(c, d) }
    }, ['pose-46.png', 'take-46.png', 'orbit-0.png', 'orbit-1.png'])
    say('stills differ', JSON.stringify(differ))
    assert(differ.layers > 0.001, 'pose and take at the hero frame look the same')
    assert(differ.orbit > 0.01, 'two orbit views look the same')
    assert.equal(await page.locator('#studio [data-ui="tab:dossier"] [data-hook="dossier-still"]').count(), want.length)
    // A reference effect (origin vendor) has no "Tạo hồ sơ từ hiệu ứng này".
    await v(() => window.__studio.vfx.shelf('fireball'))
    assert.equal(await v(() => window.__studio.vfx.active()?.origin), 'vendor')
    await page.dispatchEvent('#studio [data-ui="tab:dossier"]', 'pointerenter')
    assert(!(await page.isVisible('#studio [data-ui="tab:dossier"] [data-cmd="dossier.create"]')), 'a vendor source shows "Tạo hồ sơ từ hiệu ứng này"')
    await v(() => window.__studio.vfx.close())
    await v(() => window.__studio.vfx.pick('spec:sample'))
    // Closed, the tab changes nothing in the DOM while the sample plays.
    await v(() => window.__studio.ui.show('dock:performance'))
    await v(() => window.__studio.tl.stop(false))
    const quiet = await v(() => new Promise((done) => {
      let records = 0
      const o = new MutationObserver((l) => (records += l.length))
      o.observe(document.querySelector('#studio [data-ui="tab:dossier"]'), { subtree: true, childList: true, attributes: true, characterData: true })
      let n = 0
      const go = () => (++n < 90 ? requestAnimationFrame(go) : (o.disconnect(), done({ records, frames: n })))
      requestAnimationFrame(go)
    }))
    say('dossier closed', JSON.stringify(quiet))
    assert.equal(quiet.records, 0, 'the closed tab changed the DOM')
    await v(() => window.__studio.tl.stop(true))
    report.dossier = { steps: tab.steps.length, lanes: tab.lanes, cost: delta, stills: written.length, differ, quiet: quiet.records }
  }

  if (parts.includes('jobs')) {
    // V6: the skill's scripts from the tab, as jobs of the preview server, on dossiers of their own in the temp root:
    // capture's button off with the reason for a dossier of a character capture.json does not have (assets/capture.json
    // has no character since the other hero went on 2026-12-20, R0, so the capture-under-a-held-lock check went with her dossier),
    // audit, measure --target, measure and compare on short videos ffmpeg makes here, the R3 table and strip, and
    // step 20's performance runs on the frame-contract sample, written to perf.md.
    const ref = process.env.STUDIO_VFX_REF
    const SKILL = '.agents/skills/aaa-combat-vfx'
    // No wait here may hang the gate: every call into the page gives up after 200 s (the longest run inside has its own 180 s).
    const v = (fn, arg) => Promise.race([page.evaluate(fn, arg), new Promise((_, no) => setTimeout(() => no(Error('the page did not answer in 200 s')), 200000).unref())])
    const sample = JSON.parse(fs.readFileSync(SKILL + '/assets/spec.sample.json', 'utf8'))
    const dossier = (id, files = {}) => {
      const d = path.join(ref, ...id.split('/'))
      fs.mkdirSync(d, { recursive: true })
      fs.writeFileSync(path.join(d, 'brief.md'), '# brief\n')
      for (const [n, text] of Object.entries(files)) fs.writeFileSync(path.join(d, n), text)
      return d
    }
    const ff = (args) => {
      const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' })
      assert.equal(r.status, 0, 'ffmpeg ' + args.join(' ') + ': ' + r.stderr)
    }
    // A white box where the sample's shock ring lives, frames 40 to 70 of the clip (16 to 28 of the 24 fps reference).
    const movie = (file, fps, n, from, to) => ff(['-f', 'lavfi', '-i', `color=c=black:s=320x180:r=${fps}`, '-vf', `drawbox=x=40:y=110:w=240:h=50:color=white:t=fill:enable='between(n,${from},${to})'`, '-frames:v', String(n), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file])
    const jobsDir = dossier('sample/jobs', { 'spec.json': JSON.stringify(sample, null, 2) + '\n', 'trace.json': fs.readFileSync(SKILL + '/assets/trace.json', 'utf8') })
    movie(path.join(jobsDir, 'clean.mp4'), 60, 121, 999, 999)
    movie(path.join(jobsDir, 'take.mp4'), 60, 121, 40, 70)
    movie(path.join(jobsDir, 'ref.mp4'), 24, 49, 16, 28)
    const r3 = structuredClone(sample)
    r3.route = 'R3'
    delete r3.reference
    const r3Dir = dossier('sample/r3', { 'spec.json': JSON.stringify(r3, null, 2) + '\n' })
    for (const f of ['clean.mp4', 'take.mp4']) fs.copyFileSync(path.join(jobsDir, f), path.join(r3Dir, f))
    for (const f of sample.accents) for (const [n, c] of [['pose', 'gray'], ['take', 'white']]) ff(['-f', 'lavfi', '-i', `color=c=${c}:s=320x180`, '-frames:v', '1', path.join(r3Dir, `${n}-${f}.png`)])
    dossier('stranger/sword')
    const T = '#studio [data-ui="tab:dossier"]'
    const jobState = async () => JSON.parse((await new Promise((done, fail) => http.get(base.replace(/\/$/, '') + '/__studio/vfx/job', { timeout: 10000 }, (res) => { let t = ''; res.on('data', (c) => (t += c)); res.on('end', () => done(t)) }).on('timeout', () => fail(Error('GET job: no answer in 10 s'))).on('error', fail))))
    const openDossier = async (id) => {
      await v((id) => window.__studio.commands.run('dossier.open', id), id)
      await page.waitForFunction(([T, id]) => document.querySelector(T)?.dataset.state === 'ready' && document.querySelector(T + ' select')?.value === id, [T, id], { timeout: 20000 })
    }
    // Every wait in this part ends: a run in the page after 120 s, a picture or a video after 20 s.
    const run = async (key) => {
      const t = Date.now()
      const r = await v((key) => Promise.race([window.__studio.commands.run('dossier.job', key), new Promise((_, no) => setTimeout(() => no(Error('dossier.job ' + key + ' did not end in 120 s')), 120000))]), key)
      return { ...r, took: Date.now() - t }
    }

    await show(page, 'VFX')
    await v(() => window.__studio.vfx.pick('spec:sample'))
    await v(() => window.__studio.tl.stop(true))
    await v(() => window.__studio.ui.show('dock:dossier'))
    await page.waitForSelector(T + '[data-state]', { timeout: 15000 })
    await v(() => window.__studio.commands.run('dossier.refresh'))
    for (const step of ['01', '10', '18', '19', '20']) assert.equal(await page.locator(`${T} [data-hook="dossier-job"][data-step="${step}"]`).count(), 1, 'no run row for step ' + step)

    // A character with no block in capture.json: "Quay bản sạch" is off and says why.
    await openDossier('stranger/sword')
    const off = await v((T) => {
      const b = document.querySelector(T + ' [data-job="01"]')
      return { text: b.textContent, disabled: b.getAttribute('aria-disabled'), why: document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '' }
    }, T)
    say('unknown character capture', JSON.stringify(off))
    assert.equal(off.text, 'Quay bản sạch')
    assert.equal(off.disabled, 'true', 'Quay bản sạch is not aria-disabled for a character capture.json does not have')
    assert.match(off.why, /"stranger" không có trong assets\/capture\.json/)
    const refused = await run('01')
    assert.equal(refused.ok, false)
    assert.equal((await jobState()).state, 'idle', 'a disabled capture started a job')

    // The other jobs need the lock free: a lock file of the test's own, which each measure takes and gives back.
    const free = path.join(ref, '.free.lock')
    process.env.STUDIO_VFX_LOCK = free
    await openDossier('sample/jobs')
    const why = await v((T) => Object.fromEntries([...document.querySelectorAll(T + ' [data-job]')].map((b) => [b.dataset.job, b.dataset.why])), T)
    say('run buttons, why not', JSON.stringify(why))
    assert.equal(why['18'], '', 'Kiểm sự kiện is off on a dossier with trace.json')
    assert.match(why['01'], /"sample" không có trong assets\/capture\.json/)
    const audit = await run('18')
    say('audit', JSON.stringify(audit))
    assert.equal(audit.ok, true, JSON.stringify(audit))
    assert.match(audit.text, /2 lượt.*không lỗi/)
    assert.match(await page.textContent(T + ' [data-hook="dossier-job"][data-step="18"] [data-hook="dossier-result"]'), /2 lượt/)
    const target = await run('10')
    say('measure --target', JSON.stringify(target))
    assert.equal(target.ok, true, JSON.stringify(target))
    assert(fs.existsSync(path.join(jobsDir, 'target-measure.json')))
    await page.waitForSelector(T + ' [data-hook="dossier-job"][data-step="10"] [data-hook="dossier-table"][data-rows="3"]', { state: 'attached', timeout: 20000 })
    const compare = await run('19')
    say('measure and compare', JSON.stringify(compare))
    assert.equal(compare.ok, true, JSON.stringify(compare))
    for (const f of ['take-measure.json', 'compare.mp4', 'accents.png', 'compare.md']) assert(fs.existsSync(path.join(jobsDir, f)), 'no ' + f)
    assert(!fs.existsSync(free), 'a job left its lock behind')
    await page.waitForSelector(T + ' [data-hook="dossier-job"][data-step="19"] [data-hook="dossier-table"][data-rows="3"]', { state: 'attached', timeout: 20000 })
    const shown = await v(async (T) => {
      const row = document.querySelector(T + ' [data-hook="dossier-job"][data-step="19"]')
      row.scrollIntoView()
      const within = (p, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error(what + ': nothing in 20 s')), 20000))])
      const img = row.querySelector('img[alt="accents.png"]')
      await within(img.decode(), 'accents.png')
      const videos = [...row.querySelectorAll('video')]
      await within(Promise.all(videos.map((x) => (x.readyState >= 1 ? null : new Promise((r) => { x.addEventListener('loadedmetadata', r); x.addEventListener('error', r) })))), 'videos')
      return { img: img.naturalWidth, videos: videos.map((x) => ({ file: x.dataset.file, muted: x.muted && x.hasAttribute('muted'), ready: x.readyState, w: x.videoWidth })), cells: [...row.querySelectorAll('[data-hook="dossier-table"] tbody tr')].map((r) => r.firstChild.textContent) }
    }, T)
    say('step 19 in place', JSON.stringify(shown))
    assert(shown.img > 0, 'accents.png does not show')
    assert.deepEqual(shown.videos.map((x) => x.file), ['take.mp4', 'compare.mp4'])
    for (const x of shown.videos) assert(x.muted && x.ready >= 1 && x.w > 0, 'a video does not load muted: ' + JSON.stringify(x))
    assert.deepEqual(shown.cells.map((c) => c.replace(/ \(shared window\)$/, '')), sample.layers.map((l) => l.name))
    // A <video> asks for byte ranges.
    const part = await new Promise((done, fail) => http.get(base.replace(/\/$/, '') + '/__studio/vfx/file?path=sample/jobs/compare.mp4', { headers: { Range: 'bytes=0-9' }, timeout: 10000 }, (res) => { let n = 0; res.on('data', (c) => (n += c.length)); res.on('end', () => done({ status: res.statusCode, n, range: res.headers['content-range'] })) }).on('timeout', () => fail(Error('Range GET: no answer in 10 s'))).on('error', fail))
    assert.equal(part.status, 206)
    assert.equal(part.n, 10)
    // R3: the table alone and a strip of the clean poses over the take, at the accents.
    await openDossier('sample/r3')
    const strip = await run('19')
    say('R3', JSON.stringify(strip))
    assert.equal(strip.ok, true, JSON.stringify(strip))
    assert(fs.existsSync(path.join(r3Dir, 'strip.png')) && fs.existsSync(path.join(r3Dir, 'compare.md')))
    assert(!fs.existsSync(path.join(r3Dir, 'compare.mp4')), 'R3 made a split movie')
    await page.waitForSelector(T + ' [data-hook="dossier-job"][data-step="19"] img[alt="strip.png"]', { state: 'attached', timeout: 20000 })
    assert.equal(await page.getAttribute(T + ' [data-job="10"]', 'aria-disabled'), 'true', 'Đo --target is on for R3')

    // Step 20: three layer modes, a cold run and three repeats each, in the performance table and perf.md.
    await openDossier('sample/jobs')
    const costsBefore = await v(() => window.__studio.perf.costs().length)
    const perf = await v(() => Promise.race([window.__studio.commands.run('dossier.perf'), new Promise((_, no) => setTimeout(() => no(Error('dossier.perf did not end in 180 s')), 180000))]))
    say('step 20', JSON.stringify({ added: perf.added, programs: perf.programs, device: perf.device, runs: perf.runs.map((r) => `${r.mode}/${r.run}: p50 ${r.p50} p95 ${r.p95} max ${r.max} calls ${r.calls}`) }))
    assert.equal(perf.runs.length, 12)
    assert.deepEqual([...new Set(perf.runs.map((r) => r.mode))], ['off', 'core', 'full'])
    assert.equal(perf.programs, 0, 'programs linked after warm()')
    assert.equal(perf.added, 2, 'the sample does not add two draw calls at most')
    assert.equal(await v(() => window.__studio.perf.costs().length), costsBefore + 12, 'the runs are not in the performance table')
    const perfMd = fs.readFileSync(path.join(jobsDir, 'perf.md'), 'utf8')
    assert.match(perfMd, /\*\*Device:\*\*/)
    assert.match(perfMd, /\*\*Resolution:\*\* \d+ × \d+/)
    assert.match(perfMd, /Programs linked after warm\(\):\*\* 0/)
    assert.equal(perfMd.split('\n').filter((l) => /^\| (Tắt|Lớp lõi|Đủ)/.test(l)).length, 12)
    await page.waitForSelector(T + ' [data-hook="dossier-job"][data-step="20"] [data-hook="dossier-table"][data-rows="12"]', { state: 'attached', timeout: 20000 })
    // U2.2: step 20 takes every pure or resim source. A HIYUKI take has no layers of its own: it is measured whole, one
    // mode ("Đủ lớp"), a cold run and three repeats, and perf.md says so.
    const take = 'clip:hiyuki:HYK_CHAIN_1'
    const itemBefore = await v(() => window.__studio.state().item)
    await v(() => window.__studio.choose('hiyuki'))
    await page.waitForFunction((id) => window.__studio.vfx.sources('clip').some((s) => s.id === id), take, { timeout: 60000 })
    await v((id) => window.__studio.vfx.pick(id), take)
    await page.waitForTimeout(300)
    const takePerf = await v(() => Promise.race([window.__studio.commands.run('dossier.perf'), new Promise((_, no) => setTimeout(() => no(Error('dossier.perf on the take did not end in 180 s')), 180000))]))
    say('step 20 on a take', JSON.stringify({ added: takePerf?.added, runs: takePerf?.runs.map((r) => `${r.mode}/${r.run}: ${r.frames} frames, calls ${r.calls}`) }))
    assert(takePerf, 'step 20 refused the take')
    assert.deepEqual(takePerf.runs.map((r) => r.mode + '/' + r.run), ['full/cold', 'full/repeat 1', 'full/repeat 2', 'full/repeat 3'])
    assert(takePerf.runs.every((r) => r.frames > 0 && r.calls > 0), 'a run of the take drew nothing')
    const takeMd = fs.readFileSync(path.join(jobsDir, 'perf.md'), 'utf8')
    assert.match(takeMd, /`clip:hiyuki:HYK_CHAIN_1`/)
    assert.match(takeMd, /no layers of its own/)
    // The parts after this one start from the item they were given: their counts of programs are of its stage.
    await v((id) => window.__studio.choose(id), itemBefore)
    await page.waitForTimeout(400)
    assert.equal(await v(() => document.querySelectorAll('[data-cmd*="approve" i]').length), 0)
    delete process.env.STUDIO_VFX_LOCK
    report.jobs = { audit: audit.text, compare: shown.cells.length, perf: { added: perf.added, programs: perf.programs, p95: perf.runs.map((r) => r.p95) }, why }
  }

  if (parts.includes('tour')) {
    // The four rooms of group A one after another, then out (V7 "Đạt khi"): each room's renderer held nothing when
    // the next one opened, and the page is left with the canvases and the main renderer's programs it had.
    await show(page, 'VFX')
    const before = { canvases: await canvasCount(), programs: await v(() => window.__studio.vfx.programs()) }
    const seen = []
    for (const id of ['arts', 'brush', 'tempest', 'bloom']) {
      await v((id) => window.__studio.vfx.open(id), id)
      await v(() => window.__studio.tl.stop(true))
      assert.equal(await v(() => document.querySelectorAll('canvas[data-hook="view"]').length), 1, id + ': not exactly one room canvas')
      const p = await shot(40)
      assert(p.bright > 0, id + ' draws nothing')
      if (seen.length) assert.deepEqual(await v(() => window.__studio.vfx.left()), { room: seen.at(-1), geometries: 0, textures: 0 }, seen.at(-1) + ' left geometries or textures on its renderer')
      seen.push(id)
    }
    await v(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
    assert.deepEqual(await v(() => window.__studio.vfx.left()), { room: 'bloom', geometries: 0, textures: 0 })
    const after = await v(() => ({ all: document.querySelectorAll('canvas').length, room: document.querySelectorAll('canvas[data-hook="view"], canvas[data-hook="paint-pad"], [data-hook="room-panel"] canvas').length, game: document.querySelectorAll('canvas[data-ready]').length }))
    assert.deepEqual(after, { all: before.canvases, room: 0, game: 1 }, 'the rooms left a canvas behind')
    assert.equal(await v(() => window.__studio.vfx.programs()), before.programs, 'the main renderer linked programs for the rooms')
    // The canvases left are the page's own: the game's and the Studio's two drawing surfaces.
    report.tour = { rooms: seen, canvases: after.all, game: after.game, kept: await v(() => [...document.querySelectorAll('canvas')].map((c) => c.id || c.className || 'canvas')) }
  }

  if (parts.includes('load')) {
    // What index.html loads first, for the log: names and bytes.
    const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
    const first = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
    report.load = first.map((f) => [f.replace(/-[\w-]{8}\.js$/, '-*.js'), fs.statSync(path.join(outDir, f)).size])
    say('first JS', JSON.stringify(report.load), 'total', report.load.reduce((n, [, b]) => n + b, 0))
    const studio = fs.readdirSync(path.join(outDir, 'assets')).filter((f) => /^studio-.*\.js$/.test(f))
    say('studio chunk', studio.map((f) => f + ' ' + fs.statSync(path.join(outDir, 'assets', f)).size).join(', '))
  }

  report.noise = await v(() => window.__probeNoise)
  await page.close()
  assert.deepEqual(errors, [], 'page errors')
  say('studio-vfx passed', JSON.stringify(report))
} catch (e) {
  console.error('FAILED', e.message)
  if (errors.length) console.error(errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
  fs.rmSync(process.env.STUDIO_VFX_REF, { recursive: true, force: true })
}
