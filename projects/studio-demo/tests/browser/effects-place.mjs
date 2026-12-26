// The Thư viện VFX (apps/studio/vfx/library.ts) with what only Studio Demo has, on a build served by vite preview (headless,
// muted, port 14380). The library itself is proven on harbour in tests/vfx-library.mjs.
//   rooms    every room of the project has its cell of one picture of at most 200 kB (tools/studio/vfx-thumbs.mjs --rooms); a
//            room that is a build of its own does not offer the box of the stage
//   follow   Rock Splitter and Ember Arrow find the one swing of HYK_H1 and the three of HYK_CHAIN_1
//   place    with no anchor chosen an effect goes to the grip of HIYUKI's katana, on a clip that starts again; the fight's
//            blade is not offered, 300 m from her
//   scene    fireball at the tip anchor while HIYUKI's ue_katana_iai plays: within 5 cm of host.tip() at three sampled
//            frames; its second play links 0 programs; the scene's lights stay as many. host.tip() is the fight's
//            fighter's (the stand-in's, which stands still), not HIYUKI's katana: the anchor is checked, not the swing
//   node projects/studio-demo/tests/browser/effects-place.mjs <buildDir>
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/effects-place.mjs <buildDir>', true)
const say = (...a) => console.log('[effects-place]', ...a)
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14380, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const v = (fn, arg) => page.evaluate(fn, arg)
  await page.goto(demoURL(base + 'studio?item=hiyuki&ws=library'))
  await page.waitForFunction(() => window.__studio?.vfx?.library(), null, { timeout: 90000 })
  await v(() => window.__studio.ready)

  // ---- rooms ----
  const rooms = await v(async () => {
    const ready = (await window.__studio.vfx.rooms()).filter((r) => r.ready)
    return { bare: ready.filter((r) => !r.picture).map((r) => r.id), cells: ready.map((r) => r.picture?.cell), sheets: [...new Set(ready.map((r) => r.picture?.sheet))], shown: await window.__studio.vfx.library().group('rooms') }
  })
  assert.deepEqual([rooms.bare, rooms.sheets.length, new Set(rooms.cells).size], [[], 1, rooms.shown], 'rooms with no picture or two with one cell: run tools/studio/vfx-thumbs.mjs --rooms')
  const sheet = await page.request.get(new URL(rooms.sheets[0], base).href)
  const bytes = (await sheet.body()).length
  assert(sheet.ok() && bytes > 0 && bytes <= 200 * 1024, "the rooms' picture " + bytes + ' B')
  const boxes = {}
  for (const id of ['brush', 'crystal-prism-slash']) {
    await v((id) => window.__studio.vfx.open(id), id)
    boxes[id] = await v(() => [!!document.querySelector('#studio [data-hook="room-panel"] [data-cmd="room.stage"]')?.checkVisibility(), window.__studio.commands.list().find((c) => c.id === 'room.stage')?.enabled ?? false])
  }
  assert.deepEqual(boxes, { brush: [true, true], 'crystal-prism-slash': [false, false] }, 'where the Sân box shows, and its command works')
  await v(() => window.__studio.vfx.close())
  await v(() => window.__studio.vfx.library().group(''))
  say('rooms', rooms.shown, 'in one picture of', bytes, 'B')

  const pick = async (clip) => {
    await v((c) => window.__studio.tl.pick(c), clip)
    await page.waitForFunction((c) => window.__studio.now().name === c, clip, { timeout: 15000 })
  }
  const place = async (effect) => {
    await v((e) => window.__studio.vfx.library().pick(e), effect)
    await page.click('#studio [data-cmd="lib.place"]')
    await page.waitForFunction(() => window.__studio.vfx.library().placed(), null, { timeout: 15000 })
    return v(() => ({ ...window.__studio.vfx.library().placed(), t: window.__studio.now().t }))
  }
  const unplace = () => v(() => window.__studio.vfx.library().unplace())

  // ---- follow ----
  const seen = {}
  for (const effect of ['eteru-rock-splitter-iron', 'eteru-ember-arrow'])
    for (const [clip, count] of [['HYK_H1', 1], ['HYK_CHAIN_1', 3]]) {
      await pick(clip)
      const p = await place(effect)
      assert.deepEqual([p.anchor.kind, p.follows], ['clip', count], `${effect} on ${clip}`)
      seen[effect + ' ' + clip] = p.follows
      await unplace()
    }
  say('follow', JSON.stringify(seen))

  // ---- place ----
  // With nothing chosen the effect goes where the character on the stage holds her sword, and the clip starts again: it is seen
  // at once. The fight's blade, 300 m away, is not offered.
  const id = 'fireball', CLIP = 'ue_katana_iai'
  await pick(CLIP)
  await page.waitForFunction(() => window.__studio.now().t > 4, null, { timeout: 15000 })
  const first = await place(id)
  const off = await v(() => document.querySelector('#studio [data-hook="card-facts"] select').selectedOptions[0].parentElement.querySelectorAll('option:disabled').length)
  await v(() => window.__studio.vfx.library().place({ kind: 'pos' }))
  const ground = await v(() => window.__studio.vfx.library().placed().at)
  await unplace()
  const reach = Math.hypot(...first.at.map((x, i) => x - ground[i]))
  assert.deepEqual([first.anchor.kind, first.anchor.bone, off], ['socket', 'katana_gripR', 2], 'the anchor nobody chose: ' + JSON.stringify(first.anchor))
  assert(reach < 4 && first.t < 3, `the effect is ${reach.toFixed(2)} m from the character, the clip at ${first.t.toFixed(2)} s`)
  say('place', JSON.stringify({ bone: first.anchor.bone, reach: +reach.toFixed(2), t: +first.t.toFixed(2) }))

  // ---- scene ----
  const lights0 = await v(() => window.__studio.vfx.library().lights())
  assert(await v(() => window.__studio.vfx.library().place({ kind: 'tip', offset: [0, 0, 0], scale: 1 })), 'placing ' + id + ' failed')
  const starts = () => page.waitForFunction(() => window.__studio.now().t < 0.1, null, { timeout: 15000, polling: 16 })
  const dur = await v(() => window.__studio.now().dur)
  // First play of the clip after warm(), then the second, whose links must be 0.
  await starts()
  await page.waitForTimeout(dur * 1000 + 100)
  await starts()
  const programs = await v(() => window.__studio.vfx.programs()), samples = []
  for (const u of [0.25, 0.5, 0.8]) {
    await page.waitForFunction((x) => window.__studio.now().t >= x, u * dur, { timeout: 15000, polling: 16 })
    samples.push(await v(() => {
      const p = window.__studio.vfx.library().placed(), tip = window.__studio.tip()
      return { d: Math.hypot(...p.at.map((x, i) => x - tip[i])), clip: window.__studio.now().name, lights: p.lights }
    }))
  }
  await starts()
  assert.equal(await v(() => window.__studio.vfx.programs()), programs, 'the second play linked programs')
  for (const s of samples) assert(s.clip === CLIP && s.d <= 0.05 && s.lights === lights0, 'at the tip: ' + JSON.stringify({ ...s, lights0 }))
  await unplace()
  assert.equal(await v(() => window.__studio.vfx.library().lights()), lights0, 'lights after it was taken out')
  say('scene', JSON.stringify(samples.map((s) => +s.d.toFixed(4))))
  assert.deepEqual(errors, [], 'page errors: ' + errors.slice(0, 3).join(' | '))
  say('all good')
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
process.exit(0)
