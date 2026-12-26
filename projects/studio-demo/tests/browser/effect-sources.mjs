// The Studio's effect sources (tests/studio-vfx.mjs proves them on harbour) with what only Studio Demo has, on a build served
// by vite preview (headless, muted, port 14381).
//   sources  HIYUKI has no VFX drawer entry, and her clips with effects are pure sources; the construct's two strikes are live
//            ones, and stay the source while the fight that plays them loads
//   qa       ?qa, the game's page without the Studio, asks for no room code and no vendor file
//   rooms    the project's fifteen rooms, Huyết Hoa of its own among them, are ready
//   take     step 20 on a clip of HIYUKI's, which has no layers of its own: measured whole, one mode ("Đủ lớp"), a cold run
//            and three repeats, and perf.md says so
//   node projects/studio-demo/tests/browser/effect-sources.mjs <buildDir>
import { temporary } from '../../../../tests/lib/tmp.mjs'
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch, show } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/effect-sources.mjs <buildDir>', true)
const say = (...a) => console.log('[effect-sources]', ...a)
// Before Vite reads its config: a dossier of the frame-contract sample, for the runs to write to.
process.env.STUDIO_NOTES_DIR = temporary('effect-sources-notes-').path
process.env.STUDIO_VFX_REF = temporary('effect-sources-ref-').path
const dossier = path.join(process.env.STUDIO_VFX_REF, 'sample', 'take')
fs.mkdirSync(dossier, { recursive: true })
fs.writeFileSync(path.join(dossier, 'brief.md'), '# brief\n')
fs.copyFileSync('.agents/skills/aaa-combat-vfx/assets/spec.sample.json', path.join(dossier, 'spec.json'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14381, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const open = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  page.on('response', (r) => { if (r.status() >= 400) errors.push(url + ' ' + r.status() + ' ' + r.url()) })
  page.asked = []
  page.on('request', (r) => page.asked.push(new URL(r.url()).pathname))
  await page.goto(demoURL(base + url))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  return page
}
try {
  // ---- qa ----
  {
    // The chunks of the rooms and the library, by strings only they carry (as tests/studio-vfx.mjs finds them).
    const assets = path.join(outDir, 'assets')
    const marked = (s) => fs.readdirSync(assets).filter((f) => f.endsWith('.js') && !/^vi-/.test(f) && fs.readFileSync(path.join(assets, f), 'utf8').includes(s))
    const chunks = [...new Set(['Read-write feedback', 'is not in the Studio yet', 'A second WebGL context for the test room'].flatMap(marked))]
    assert(chunks.length >= 2, 'the room and library chunks were not found in the build')
    const qa = await open('?qa')
    await qa.waitForTimeout(800)
    assert(qa.asked.some((p) => p.endsWith('.js')), '?qa asked for no script at all')
    assert.deepEqual(qa.asked.filter((p) => chunks.some((c) => p.endsWith('/' + c)) || /^\/(vfx-)?vendor\//.test(p)), [], '?qa asks for room code or vendor files')
    await qa.close()
    say('qa: none of', chunks.length, 'room chunks, no vendor file')
  }

  const page = await open('studio?item=hiyuki')
  const v = (fn, arg) => page.evaluate(fn, arg)
  await page.waitForFunction(() => window.__studio?.vfx && window.__studio.ready, null, { timeout: 30000 })
  await v(() => window.__studio.ready)
  const active = (id) => page.waitForFunction((id) => window.__studio.vfx.active()?.id === id, id, { timeout: 20000 })

  // ---- sources ----
  assert.equal((await v(() => window.__studio.vfx.sources())).length, 0, 'HIYUKI has game sources')
  const clips = await v(() => window.__studio.vfx.sources('clip'))
  assert(clips.length > 0 && clips.every((s) => s.scrub === 'pure' && s.id.startsWith('clip:hiyuki:')), 'clip sources: ' + JSON.stringify(clips.slice(0, 3)))
  await v(() => window.__studio.choose('tacet'))
  await page.waitForTimeout(800)
  const strikes = await v(() => window.__studio.vfx.sources())
  assert.deepEqual(strikes.map((s) => [s.id, s.scrub, s.origin]), [['game:tacet:parry', 'live', 'game'], ['game:tacet:dodge', 'live', 'game']], "the construct's two strikes are not its entries")
  // On a page opened on HIYUKI the fight loads first (behind the cover), and the strike plays then. The strike is the source
  // while it plays: it goes through the timeline (mount/moves.ts fxHost), which must not drop it.
  await show(page, 'VFX')
  await v(() => window.__studio.vfx.pick('game:tacet:parry'))
  await active('game:tacet:parry')
  await page.waitForTimeout(400)
  assert.equal(await v(() => window.__studio.vfx.active()?.id), 'game:tacet:parry', 'the strike picked is not the active source')
  assert.equal(await page.textContent('#studio [data-hook="skill-source"] strong'), strikes[0].name, 'the Kỹ năng tab does not name the strike')
  // A clip with effects: the bar scrubs.
  await v(() => window.__studio.choose('hiyuki'))
  await page.waitForTimeout(800)
  await v((id) => window.__studio.vfx.pick(id), clips[0].id)
  await active(clips[0].id)
  await page.waitForTimeout(300)
  assert.equal(await page.getAttribute('#studio [data-hook="scrub"]', 'data-scrub'), 'pure')
  say('sources:', clips.length, 'clips of HIYUKI,', strikes.length, 'strikes of the construct')

  // ---- rooms ----
  const rooms = await v(() => window.__studio.vfx.rooms())
  assert.equal(rooms.length, 15)
  assert(['huyet-hoa', 'prism', 'materials'].every((id) => rooms.some((r) => r.id === id && r.ready)), 'rooms: ' + rooms.map((r) => r.id))

  // ---- take ----
  const take = 'clip:hiyuki:HYK_CHAIN_1', T = '#studio [data-ui="tab:dossier"]'
  await v(() => window.__studio.ui.show('dock:dossier'))
  await page.waitForSelector(T + '[data-state]', { timeout: 15000 })
  await v(() => window.__studio.commands.run('dossier.open', 'sample/take'))
  await page.waitForFunction((T) => document.querySelector(T)?.dataset.state === 'ready' && document.querySelector(T + ' select')?.value === 'sample/take', T, { timeout: 20000 })
  await v((id) => window.__studio.vfx.pick(id), take)
  await active(take)
  const perf = await v(() => Promise.race([window.__studio.commands.run('dossier.perf'), new Promise((_, no) => setTimeout(() => no(Error('dossier.perf on the take did not end in 180 s')), 180000))]))
  assert(perf, 'step 20 refused the take')
  assert.deepEqual(perf.runs.map((r) => r.mode + '/' + r.run), ['full/cold', 'full/repeat 1', 'full/repeat 2', 'full/repeat 3'])
  assert(perf.runs.every((r) => r.frames > 0 && r.calls > 0), 'a run of the take drew nothing')
  const text = fs.readFileSync(path.join(dossier, 'perf.md'), 'utf8')
  assert.match(text, /`clip:hiyuki:HYK_CHAIN_1`/)
  assert.match(text, /no layers of its own/)
  say('take:', JSON.stringify(perf.runs.map((r) => `${r.mode}/${r.run}: ${r.frames} frames, calls ${r.calls}`)))
  assert.deepEqual(errors, [], 'page errors')
  say('all good')
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
process.exit(0)
