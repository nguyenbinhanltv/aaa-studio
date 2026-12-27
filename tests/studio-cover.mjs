// The stage is not drawn while a page covers it (HU20: packages/renderer/covered.ts, apps/studio/mount/cover.ts), on harbour,
// on a build served by vite preview (headless, muted, port 14297 or STUDIO_COVER_PORT). The drawings, and the shader
// programs linked, are counted where the browser takes them, for the stage's canvas and a room's apart.
//   facts   (in Node) needs are counted and each is given back once, also when the work throws; a picture that is kept is sharp
//   rests   five seconds under the VFX library, the SFX library and in an open effect room: the stage draws nothing, under
//           a library its clip goes on, and the strip in the status bar says that nothing is drawn. The browser's processor
//           time is told beside that with ?cover=0, and has to be less: on a busy computer the second falls, so the
//           drawings are what is counted
//   back    the stage is there whole in the first two frames after each of them and links no program; also on a page that
//           opened in the SFX library, after another item came meanwhile, and after an effect was placed
//   work    who needs a drawn frame gets it: a scan of every clip started under the SFX library measures every clip, and taking every
//           frame of a clip, which reads what is drawn, goes on when the library opens;
//           a picture (P), a note and a picture for an agent, taken there of a clip held on a frame, are the stage's own,
//           at full sharpness, and nothing is drawn after them. What goes on for long lets the stage rest: a move that is
//           looped, and a hold on a frame that another one took the place of
//   node tests/studio-cover.mjs <buildDir> [facts|rests|back|work]
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { demoURL } from './lib/demo-url.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-cover.mjs <buildDir> [facts|rests|back|work]', true)
const wants = (part) => !process.argv[3] || process.argv[3] === part
const say = (...a) => console.log('[studio-cover]', ...a)

if (wants('facts')) {
  const { coverPicture, needPicture, pictureRests, pictureScale, pictureSharp, withPicture } = await import('../packages/renderer/covered.ts')
  // Come down to 0.64 on a slow computer: a picture that is kept is drawn whole all the same.
  const now = () => (assert.equal(pictureScale(0.64), pictureSharp() ? 1 : 0.64), [pictureRests(), pictureSharp()])
  assert.deepEqual(now(), [false, false], 'nothing lies over it')
  coverPicture(true)
  assert.deepEqual(now(), [true, false])
  const one = needPicture(), two = needPicture(true)
  assert.deepEqual(now(), [false, true])
  one()
  one()
  assert.deepEqual(now(), [false, true], 'one need given back twice takes another away')
  two()
  assert.deepEqual(now(), [true, false])
  await assert.rejects(withPicture(async () => assert.deepEqual(now(), [false, true]) ?? Promise.reject(Error('x')), true), /^Error: x$/)
  assert.deepEqual(now(), [true, false], 'work that throws keeps its need')
  assert.equal(await withPicture(() => 7), 7)
  coverPicture(false)
  assert.deepEqual(now(), [false, false])
  say('facts: needs are counted')
  if (!wants('rests')) process.exit(0)
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: Number(process.env.STUDIO_COVER_PORT || 14297), strictPort: true }, logLevel: 'error' })
const browser = await launch()
const errors = []

/** In the page: what each canvas draws and what is linked, from the first call on. */
const count = () => {
  const n = (window.drawn = { stage: 0, room: 0, links: 0 }),
    gl = WebGL2RenderingContext.prototype
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const was = gl[name]
    gl[name] = function (...a) {
      if (this.canvas.dataset?.hook === 'view') n.room++
      else if (this.canvas.matches?.('canvas[data-ready]')) n.stage++
      return was.apply(this, a)
    }
  }
  const url = URL.createObjectURL
  URL.createObjectURL = (b) => (b.type === 'image/png' && (window.picture = b), url.call(URL, b))
  const link = gl.linkProgram
  gl.linkProgram = function (p) {
    n.links++
    return link.call(this, p)
  }
}
async function open(more = '') {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(count)
  // Pictures go to the browser and not to a folder: the last one is window.picture.
  await page.route('**/__studio/projects/*/qa', (r) => r.fulfill({ status: 404, body: '' }))
  await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio?item=keeper&clip=HBR_BELL' + more))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  return page
}
const show = (page, id) => page.evaluate((id) => window.__studio.ui.show(id), id)
const drawn = (page) => page.evaluate(() => ({ ...window.drawn }))
/** Until the stage has drawn nothing for half a second. */
const rested = async (page, where) => {
  await page.evaluate(() => delete window.last)
  await page.waitForFunction(() => {
    const n = window.drawn.stage, was = (window.last ??= { n: -1, at: 0 })
    if (n !== was.n) window.last = { n, at: performance.now() }
    return n === was.n && performance.now() - was.at > 500
  }, null, { timeout: 30000 }).catch(() => assert.fail('the stage is drawn on and on under ' + where))
}
/** Back to the stage: the drawings of each of the first frames, and what was linked in the second after. */
const back = (page, ws = 'ws:animation') =>
  page.evaluate(async (ws) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r)), was = { ...window.drawn }, each = []
    void window.__studio.ui.show(ws)
    for (let i = 0, n = was.stage; i < 40; i++) {
      await frame()
      each.push(window.drawn.stage - n)
      n = window.drawn.stage
    }
    await new Promise((r) => setTimeout(r, 1000))
    return { each, links: window.drawn.links - was.links }
  }, ws)
const whole = (b, where) => {
  const usual = b.each.at(-1), first = b.each.findIndex((n) => n > 0)
  assert.ok(usual > 0 && first >= 0 && first < 2 && b.each[first] >= usual, `after ${where} the stage comes late or in parts: ${b.each}`)
  assert.equal(b.links, 0, `after ${where} the stage links ${b.links} programs`)
}

const COVERS = [
  ['the VFX library', async (p) => void (await show(p, 'ws:library'))],
  ['the SFX library', async (p) => void (await show(p, 'ws:sfx'))],
  ['an effect room', async (p) => (await show(p, 'ws:library'), await p.waitForFunction(() => window.__studio.vfx.library()), assert.ok(await p.evaluate(() => window.__studio.vfx.library().view('fireball'))))],
]
const leave = async (page) => void (await page.evaluate(() => window.__studio.vfx.close()))

try {
  if (wants('rests')) {
    const sys = await browser.newBrowserCDPSession(),
      cpu = async () => (await sys.send('SystemInfo.getProcessInfo')).processInfo.reduce((n, p) => n + p.cpuTime, 0),
      took = []
    for (const more of ['', '&cover=0']) {
      const page = await open(more)
      await page.evaluate(() => window.__studio.commands.run('perf.hud', true))
      const shares = []
      for (const [name, enter] of COVERS) {
        await enter(page)
        if (!more) await rested(page, name)
        else await page.waitForTimeout(1000)
        const from = [await drawn(page), await cpu(), Date.now()]
        const clock = await page.evaluate(() => window.__studio.now())
        await page.waitForTimeout(5000)
        const to = [await drawn(page), await cpu(), Date.now()]
        shares.push((to[1] - from[1]) / ((to[2] - from[2]) / 1000))
        const { strip, now } = await page.evaluate(() => ({ strip: document.querySelector('#studio [data-hook="perf-hud"]').textContent, now: window.__studio.now() }))
        if (more) assert.ok(to[0].stage > from[0].stage, '?cover=0 does not draw under ' + name)
        else {
          assert.equal(to[0].stage - from[0].stage, 0, 'the stage is drawn under ' + name)
          if (name !== 'an effect room') assert.notEqual(now.t, clock.t, 'the clip stands still under ' + name)
          if (name === 'an effect room') assert.ok(to[0].room > from[0].room && / FPS/.test(strip), 'the room is not drawn, or its numbers are not told: ' + strip)
          else assert.equal(strip, 'Sân không được vẽ ở đây')
        }
      }
      await leave(page)
      await show(page, 'ws:animation')
      await page.waitForFunction(() => / FPS/.test(document.querySelector('#studio [data-hook="perf-hud"]').textContent), null, { timeout: 5000 })
      took.push(shares)
      await page.close()
    }
    COVERS.forEach(([name], i) => {
      const [is, was] = took.map((s) => s[i])
      say(`${name}: ${(is * 100).toFixed(0)} % of a processor, with ?cover=0 ${(was * 100).toFixed(0)} %`)
      assert.ok(is < was, `${name} takes ${is} s a second, drawn on ${was}`)
    })
  }

  if (wants('back')) {
    const page = await open()
    for (const [name, enter] of COVERS) {
      await enter(page)
      await rested(page, name)
      if (name === 'an effect room') await leave(page)
      whole(await back(page), name)
    }
    // Another item comes while the page is open: it is drawn until it stands there ready.
    await show(page, 'ws:sfx')
    await rested(page, 'the SFX library')
    const other = await page.evaluate(async () => {
      const was = window.drawn.stage
      await window.__studio.restore({ item: 'crane' })
      for (let i = 0; i < 300 && window.drawn.stage === was; i++) await new Promise((r) => requestAnimationFrame(r))
      return [window.__studio.snapshot().item, window.drawn.stage - was]
    })
    assert.ok(other[0] === 'crane' && other[1] > 0, 'another item under the page is not made ready: ' + other)
    await rested(page, 'the SFX library, with another item')
    whole(await back(page, 'ws:character'), 'another item came')
    // An effect placed from the grid.
    await page.evaluate(() => window.__studio.restore({ item: 'keeper', clip: 'HBR_BELL' }))
    // Held on a frame: a burst has more parts later than at its start, and one frame is compared with another.
    await page.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0.4)))
    await show(page, 'ws:library')
    await rested(page, 'the VFX library')
    assert.ok(await page.evaluate(async () => {
      const l = window.__studio.vfx.library()
      await l.pick('fireball')
      return (await l.place()) && !!(await window.__studio.vfx.placed()).length
    }), 'the effect is not placed')
    // It shows the stage by itself.
    await show(page, 'ws:sfx')
    await rested(page, 'the SFX library, with an effect placed')
    whole(await back(page), 'an effect was placed')
    await page.close()

    const there = await open('&ws=sfx')
    await rested(there, 'a page that opened in the SFX library')
    whole(await back(there), 'a page opened in the SFX library')
    await there.close()
    say('back: whole in the first two frames, no program linked')
  }

  if (wants('work')) {
    const page = await open()
    const { measured, frames, all } = await page.evaluate(async () => {
      const s = window.__studio, all = s.timeline.list().map((c) => c.name).sort()
      await s.ui.show('ws:sfx')
      await new Promise((r) => setTimeout(r, 400))
      const out = await s.motion.scan()
      return { measured: out.map((m) => m.clip).sort(), frames: Math.min(...out.map((m) => m.frames)), all }
    })
    assert.deepEqual(measured, all, 'the clips measured under the SFX library')
    assert.ok(all.length > 5 && frames > 10, `scanned under the SFX library: ${all.length} clips, ${frames} frames at the least`)
    await rested(page, 'the SFX library, after the scan')
    say(`scan: ${measured.length} clips under the SFX library, at least ${frames} frames each`)

    // What reads the frames as they are drawn has them all, though the page opens over it.
    await show(page, 'ws:animation')
    const taken = await page.evaluate(async () => {
      const s = window.__studio, i = s.inspect
      i.play('keeper:HBR_H2')
      i.markers({ feet: true })
      const run = i.bake()
      await new Promise((r) => setTimeout(r, 300))
      const going = s.tasks.list().length
      await s.ui.show('ws:sfx')
      const n = (await run)?.length
      i.markers({ feet: false })
      return { going, n, frames: Math.round(s.tl.current.dur * s.tl.fps) }
    })
    assert.ok(taken.going === 1 && taken.n >= taken.frames, 'the frames taken under the SFX library: ' + JSON.stringify(taken))
    await rested(page, 'the SFX library, after the frames were taken')

    // A clip held on a frame, as the stage shows it and from under the page.
    await show(page, 'ws:sfx')
    const held = async (stage) => {
      await page.evaluate((on) => window.__studio.ui.stage(on), stage)
      if (!stage) await rested(page, 'the SFX library')
      else await page.waitForTimeout(1000)
      return page.evaluate(async () => {
        const s = window.__studio, small = (c) => {
          const g = new OffscreenCanvas(160, 90).getContext('2d')
          g.drawImage(c, 0, 0, 160, 90)
          return [...g.getImageData(0, 0, 160, 90).data]
        }
        const shot = await s.qa.shot()
        const agent = await s.qa.frame(true)
        await s.notes.open()
        const note = document.querySelector('[data-dialog="note"] [data-hook="note-picture"] canvas')
        const out = { shot: [shot.w, shot.h], buffer: [agent.width, agent.height], agent: small(agent), note: small(note), aspect: note.width / note.height }
        await s.commands.run('notes.close')
        const n = window.drawn.stage
        await new Promise((r) => setTimeout(r, 500))
        return { ...out, key: small(await createImageBitmap(window.picture)), after: window.drawn.stage - n }
      })
    }
    await page.evaluate(async () => {
      const s = window.__studio
      await s.restore({ item: 'keeper', clip: 'HBR_BELL' })
      s.tl.stop(true)
      s.tl.seek(0.4)
    })
    const on = await held(true), under = await held(false)
    const apart = (a, b) => a.reduce((n, x, i) => n + (Math.abs(x - b[i]) > 8), 0) / a.length,
      colours = (a) => new Set(Array.from({ length: a.length / 4 }, (_, n) => `${a[n * 4] >> 4},${a[n * 4 + 1] >> 4},${a[n * 4 + 2] >> 4}`)).size
    for (const what of ['key', 'agent', 'note']) {
      assert.ok(colours(under[what]) > 12, `${what}: a blank picture, ${colours(under[what])} colours`)
      assert.ok(apart(on[what], under[what]) < 0.01, `${what}: ${(apart(on[what], under[what]) * 100).toFixed(1)} % of the picture is not the stage's`)
    }
    assert.deepEqual([under.shot, under.buffer, under.after], [on.shot, on.buffer, 0], 'the picture of P, and what is drawn after it')
    assert.ok(on.after > 0, 'the stage itself stands still')
    say('pictures: P, a note and an agent have the stage from under the SFX library')

    // Two holds, the second before the first has landed: both come to an end, and leave nothing behind.
    await show(page, 'ws:vfx')
    const holds = await page.evaluate(async () => {
      const s = window.__studio
      await s.choose('crane')
      await s.vfx.pick('game:crane:raise')
      for (let i = 0; i < 300 && s.vfx.active()?.id !== 'game:crane:raise'; i++) await new Promise((r) => requestAnimationFrame(r))
      const first = s.vfx.seek(90)
      await new Promise((r) => setTimeout(r, 100))
      const both = await Promise.race([Promise.all([first, s.vfx.seek(20)]).then(() => 'both'), new Promise((r) => setTimeout(r, 10000, 'one hangs'))])
      const at = document.querySelector('#studio [data-hook="progress"]').textContent
      await s.commands.run('vfx.resume')
      return [both, at, s.replay.fixed(), /native/.test(String(Math.random))]
    })
    assert.deepEqual(holds, ['both', '20/20', false, true], 'a hold that another took the place of')
    await show(page, 'ws:sfx')
    await rested(page, 'the SFX library, after two holds')
    // A move that plays again and again: its rounds do not ask for the picture.
    await show(page, 'ws:vfx')
    await page.evaluate(() => window.__studio.commands.run('fx.loop', 'raise'))
    await show(page, 'ws:library')
    await rested(page, 'the VFX library, with a move looped')
    const round = await page.evaluate(async () => {
      const n = window.drawn.stage, costs = window.__studio.perf.costs().length, looped = () => window.__studio.vfx.active()?.id
      await new Promise((r) => setTimeout(r, 6000))
      return { drawn: window.drawn.stage - n, more: window.__studio.perf.costs().length - costs, looped: looped() }
    })
    assert.deepEqual([round.drawn, round.more], [0, 0], 'a looped move keeps the stage drawn, or writes records of rounds that were not')
    say('for long: two holds and a looped move let the stage rest')
    await page.close()
  }
  assert.deepEqual(errors, [], 'page errors')
} finally {
  await browser.close()
  await server.httpServer.close()
}
say('ok')
