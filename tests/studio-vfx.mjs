// The Studio's effect sources (STUDIO_PLAN_V2.md section 8): one contract, one frame clock (V1). Headless and muted.
//   node tests/studio-vfx.mjs <buildDir> [part...]      parts: sources sample load (default all)
// Needs a build folder (DIST or argv); exits 2 with this usage otherwise.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const USAGE = 'node tests/studio-vfx.mjs <buildDir> [part...]   (parts: sources sample load)'
const outDir = buildDir(USAGE, true)
const PARTS = ['sources', 'sample', 'load']
const want = process.argv.slice(3).filter((p) => PARTS.includes(p))
const parts = want.length ? want : PARTS
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-vfx-notes-')) // before Vite reads its config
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
  await page.goto(base + url)
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx && window.__fox?.studio, null, { timeout: 30000 })
  await page.waitForTimeout(1200)
  return page
}
const frames = (page, n) => page.evaluate((n) => new Promise((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go() }), n)

try {
  const page = await open('studio?item=rin')
  const v = (fn, arg) => page.evaluate(fn, arg)

  if (parts.includes('sources')) {
    // Every VFX drawer entry of Rin is a live source, and nothing else is in the default group.
    const rows = await page.$$eval('#studio .st-fx', (n) => n.map((b) => b.dataset.fx))
    const src = await v(() => window.__studio.vfx.sources())
    say('sources', src.length, 'rows', rows.length, rows.join(' '))
    assert.equal(src.length, rows.length, 'one source per VFX entry')
    assert(src.length >= 10, 'Rin has fewer entries than at HEAD (10)')
    assert(src.every((s) => s.scrub === 'live' && s.origin === 'game' && s.id.startsWith('game:rin:')), 'a game entry is not live')
    const clips = await v(() => window.__studio.vfx.sources('clip'))
    say('clip sources', clips.length, clips.slice(0, 4).map((s) => s.id).join(' '))
    assert(clips.length > 0 && clips.every((s) => s.scrub === 'pure'), 'clip sources')
    // A live source: the scrub bar is struck through and does not move under the mouse.
    await show(page, 'VFX')
    await v(() => window.__studio.vfx.pick('game:rin:E'))
    await page.waitForTimeout(400)
    assert.equal(await v(() => window.__studio.vfx.active()?.id), 'game:rin:E')
    const bar = await page.$('#studio .st-scrub[data-scrub="live"]')
    assert(bar, 'no .st-scrub[data-scrub="live"]')
    assert.equal(await bar.evaluate((n) => getComputedStyle(n).pointerEvents), 'none', 'the live bar takes the pointer')
    const box = await bar.boundingBox()
    const before = await bar.evaluate((n) => n.value)
    await page.mouse.move(box.x + 4, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    assert.equal(await bar.evaluate((n) => n.value), before, 'the live bar moved')
    assert(await page.isVisible('#studio .vx-source[data-scrub="live"] .vx-live'), 'no "back to frame" control')
    assert.match(await page.textContent('#studio .vx-scrubnote'), /chỉ phát lại từ đầu/)
    // Back to frame 30: played again in fixed steps, then held.
    await v(() => window.__studio.vfx.seek(30))
    await frames(page, 4)
    assert.equal(await v(() => window.__studio.replay.fixed()), true, 'not held after "back to frame"')
    assert.equal(await page.textContent('#studio .vx-progress'), '30/30')
    await page.click('#studio [data-cmd="vfx.resume"]')
    await frames(page, 2)
    assert.equal(await v(() => window.__studio.replay.fixed()), false, 'still held after "▶ Tiếp"')
    // A clip with effects is pure: the bar scrubs.
    await v((id) => window.__studio.vfx.pick(id), clips[0].id)
    await page.waitForTimeout(300)
    assert.equal(await page.getAttribute('#studio .st-scrub', 'data-scrub'), 'pure')
    report.sources = { game: src.length, clips: clips.length }
  }

  if (parts.includes('sample')) {
    // The skill's frame-contract sample on the stage, held still.
    const p0 = await v(() => window.__studio.vfx.programs())
    await v(() => window.__studio.vfx.pick('spec:sample'))
    const p1 = await v(() => window.__studio.vfx.programs())
    await v(() => window.__studio.tl.stop(true))
    await page.waitForTimeout(1500)
    assert.equal(await page.getAttribute('#studio .st-scrub', 'data-scrub'), 'pure')
    assert.equal(await v(() => window.__studio.tl.clip), 'spec:sample', 'the sample is not on the timeline')
    // Same frame, same picture.
    const at = async (f) => { await v((f) => window.__studio.vfx.seek(f), f); await frames(page, 3); return v(() => window.__studio.vfx.shot()) }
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

  if (parts.includes('load')) {
    // What index.html loads first, for the log: names and bytes.
    const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
    const first = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
    report.load = first.map((f) => [f.replace(/-[\w-]{8}\.js$/, '-*.js'), fs.statSync(path.join(outDir, f)).size])
    say('first JS', JSON.stringify(report.load), 'total', report.load.reduce((n, [, b]) => n + b, 0))
    const studio = fs.readdirSync(path.join(outDir, 'assets')).filter((f) => /^studio-.*\.js$/.test(f))
    say('studio chunk', studio.map((f) => f + ' ' + fs.statSync(path.join(outDir, 'assets', f)).size).join(', '))
  }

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
}
