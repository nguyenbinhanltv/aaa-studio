// The sounds laid on frames of a clip (apps/studio/sfx/placed.ts, player.ts), in harbour, a project with a sound library, on a
// clip of its keeper that has no sound of its own. In a Chrome that is silent itself; the project is unmuted in it.
//   put        "Đặt âm thanh ở đây" holds the frame, opens the library; "Đặt vào frame" puts the sound there, the message leads
//              back; the same sound on the same frame again is the one that lies there
//   time       it begins at its frame: the mixer's clock against the clip's, measured from outside, at full, half and quarter
//              speed; once each time the clip begins again; as loud as it was set
//   quiet      muted, held or on another clip nothing begins; a jump takes back what was about to; a jump past it does not
//              sound it; what sounds stops with the clip
//   timeline   a drag, the keys, Enter, Delete and Ctrl+Z, as for an effect; both kinds of rows on one clip
//   library    its frame, its loudness and its take, each one step back; the list of all on the character
//   axe        wcag 2.2 aa on the timeline and on the library's page, in both themes
//   kept       saved, another browser has the same; who only looks hears them and can change nothing
// No page error, no request off this machine. That a film has them is in tests/studio-video.mjs, part sound.
//   node tests/timeline-sounds.mjs <buildDir>
import './lib/harbour.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/timeline-sounds.mjs <buildDir>', true)
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const say = (...a) => console.log('[timeline-sounds]', ...a)
const same = assert.deepEqual
const CLIP = 'HBR_HALT_1', OTHER = 'idle'

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14331, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
/** Every sound that begins, on the mixer's clock, and at each picture that clock beside the clip's. */
const ears = () => {
  const w = (window.__heard = { starts: [], stops: 0, clock: [] }), start = AudioBufferSourceNode.prototype.start, stop = AudioScheduledSourceNode.prototype.stop, connect = AudioNode.prototype.connect
  let context
  AudioNode.prototype.connect = function (to, ...more) {
    if (this instanceof AudioBufferSourceNode) this.__to = to
    return connect.call(this, to, ...more)
  }
  AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
    if (this.context instanceof AudioContext && this.buffer.duration > 0.01 && !this.loop) {
      context = this.context
      this.__mine = { at: Math.max(when, this.context.currentTime), told: this.context.currentTime, rate: this.playbackRate.value, gain: this.__to?.gain?.value ?? null, long: +this.buffer.duration.toFixed(3) }
      w.starts.push(this.__mine)
    }
    return start.call(this, when, ...more)
  }
  AudioBufferSourceNode.prototype.stop = function (...a) {
    if (this.__mine) this.__mine.stopped = this.context.currentTime
    return stop.apply(this, a)
  }
  const after = new MessageChannel()
  after.port1.onmessage = () => {
    const now = context && window.__studio?.now?.()
    if (now?.t !== undefined) w.clock.push([context.currentTime, now.t, now.name])
    if (w.clock.length > 20000) w.clock.splice(0, 10000)
  }
  const each = () => (after.port2.postMessage(0), requestAnimationFrame(each))
  requestAnimationFrame(each)
}
try {
  async function visit(more) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    await page.addInitScript(ears)
    await more?.(page)
    await page.goto(demoURL(`${base}?ws=animation&item=keeper`))
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForFunction((c) => window.__studio.tl.list().some((x) => x.name === c), CLIP, { timeout: 60000 })
    await page.evaluate(async (c) => { window.__studio.tl.pick(c); await window.__studio.ui.show('dock:timeline') }, CLIP)
    // The project's own mute off.
    if ((await page.getAttribute('#mute', 'aria-pressed')) === 'true') await page.click('#mute')
    return page
  }
  const page = await visit()
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args, p = page) => p.evaluate(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const drawn = (p = page) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
  const bars = async (p = page) => {
    await drawn(p)
    return p.evaluate(() => [...document.querySelectorAll('#studio [data-pane="timeline"] [data-kind="sound"] [data-hook="bar"]')].filter((b) => b.checkVisibility()).map((b) => [+b.getAttribute('aria-valuenow'), b.dataset.bar]))
  }
  const frames = async (p) => (await bars(p)).map(([n]) => n)
  const placed = () => v(() => window.__studio.sounds.settled())
  const { fps, dur } = await v((c) => { const { fps = 30, dur } = window.__studio.tl.list().find((x) => x.name === c); return { fps, dur } }, CLIP)
  const last = Math.round(dur * fps) - 1
  say(`${CLIP}: ${dur.toFixed(2)} s, ${fps} frames a second`)
  const MSG = /rồi bấm Đặt vào frame/
  const told = () => v((re) => [...document.querySelectorAll('[data-hook="toast"]')].filter((e) => new RegExp(re).test(e.textContent)).length, MSG.source)

  // ---- put ----
  const AT = 10
  await v((t) => window.__studio.tl.seek(t), AT / fps)
  same(await v(() => typeof window.__studio.sounds), 'object', 'put: the project has a sound library')
  await page.click('#studio [data-pane="timeline"] [data-cmd="time.sound"]')
  await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx' && document.querySelector('#studio [data-sfx]'))
  await page.locator('[data-hook="toast"]').filter({ hasText: MSG }).waitFor()
  const SOUND = await page.locator('#studio [data-sfx^="slot:"]').first().getAttribute('data-sfx')
  await run('sfx.pick', SOUND)
  const put = page.locator('#studio [data-hook="sfx-onclip"] [data-cmd="sfx.place"]')
  assert.match(await put.textContent(), new RegExp(`^Đặt vào frame ${AT} của `), 'put: the button says where')
  await put.click()
  same([await told(), (await placed()).map(({ id, ...p }) => p)], [0, [{ sound: SOUND, item: 'keeper', clip: CLIP, frame: AT, level: 1 }]], 'put: what lies there')
  await put.click()
  same((await placed()).length, 1, 'put: the same again')
  await page.getByRole('button', { name: 'Về dòng thời gian' }).last().click()
  await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'animation' && document.querySelector('#studio [data-kind="sound"] [data-hook="bar"]')?.checkVisibility())
  same([await frames(), await v(() => window.__studio.tl.clip)], [[AT], CLIP], 'put: its row on the timeline')
  const FIRST = (await placed())[0].id
  say('put:', SOUND)

  // ---- time ----
  const fresh = () => v(() => Object.assign(window.__heard, { starts: [], clock: [] }))
  /** Play the clip `times` times over at a speed: for each sound that began, how far the clip was from `at` (ms), from the
   *  picture after it. */
  async function play(speed, times, at = AT) {
    await run('play.speed', speed)
    await v(() => { const s = window.__studio; if (!s.snapshot().loop) s.commands.run('play.loop'); s.tl.seek(0) })
    await fresh()
    await v(() => window.__studio.tl.stop(false))
    await page.waitForTimeout((times * dur * 1000) / speed + 150)
    await v(() => window.__studio.tl.stop(true))
    const { starts, clock } = await v(() => window.__heard)
    let begun = 1
    for (let i = 1; i < clock.length; i++) if (clock[i][1] < clock[i - 1][1] - 0.05) begun++
    return {
      starts, begun,
      late: starts.map((s) => {
        const next = clock.find(([c]) => c >= s.at)
        return next ? Math.round((next[1] - (next[0] - s.at) * speed - at / fps) * 1000 / speed) : null
      }).filter((x) => x !== null),
    }
  }
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1]
  for (const [speed, times] of [[1, 6], [0.5, 3], [0.25, 2]]) {
    const { starts, late, begun } = await play(speed, times)
    say(`time: speed ${speed}: ${starts.length} sounds, the clip began ${begun} times, off by ${late.join(', ')} ms`)
    assert(starts.length >= times && starts.length <= begun, `time: speed ${speed}: ${starts.length} sounds for ${begun} times`)
    assert(Math.abs(middle(late)) <= 17 && late.every((x) => Math.abs(x) <= 60), `time: speed ${speed}: not on its frame`)
    assert(starts.every((s) => s.rate === starts[0].rate), 'time: another pitch')
  }
  // On the first frame: there is nothing before it to tell it from, so it comes with the picture.
  await v(([id]) => window.__studio.commands.run('time.soundOpen', id), [FIRST])
  await run('sfx.start', 0)
  await run('ws.show', 'animation')
  same(await frames(), [0], 'time: on the first frame')
  const zero = await play(1, 6, 0)
  say(`time: on the first frame: ${zero.starts.length} sounds, ${zero.begun} times, off by ${zero.late.join(', ')} ms`)
  assert(zero.starts.length >= zero.begun - 1 && zero.starts.length <= zero.begun && Math.abs(middle(zero.late)) <= 25, 'time: on the first frame')
  // What was done in the library is undone there.
  await run('ws.show', 'sfx')
  await run('history.undo')
  await run('ws.show', 'animation')
  same(await frames(), [AT], 'time: back on its frame')
  say('time')

  // ---- quiet ----
  const starts = () => v(() => window.__heard.starts.length)
  await page.click('#mute')
  same((await play(1, 2)).starts.length, 0, 'quiet: muted')
  await page.click('#mute')
  await v((t) => window.__studio.tl.seek(t), (AT + 3) / fps)
  await fresh()
  for (const f of [AT, AT - 1, AT, 0]) await v((t) => window.__studio.tl.seek(t), f / fps), await drawn()
  same(await starts(), 0, 'quiet: held')
  // Gone on from past its frame: not before the clip begins again.
  await run('play.speed', 0.25)
  await v((t) => window.__studio.tl.seek(t), (AT + 6) / fps)
  await fresh()
  await v(() => window.__studio.tl.stop(false))
  await page.waitForTimeout(400)
  same(await starts(), 0, 'quiet: gone on from past its frame')
  // Held while it sounds: it stops there and then.
  await v((t) => { const { tl } = window.__studio; tl.stop(true); tl.seek(t) }, (AT - 2) / fps)
  await v(() => window.__studio.tl.stop(false))
  await page.waitForFunction(() => window.__heard.starts.length === 1)
  await page.waitForTimeout(60)
  await v(() => window.__studio.tl.stop(true))
  await drawn()
  const [one] = await v(() => window.__heard.starts)
  assert(one.stopped !== undefined && one.stopped - one.at < 0.3 && one.long > 0.05, `quiet: held, it sounds on: ${JSON.stringify(one)}`)
  // Another clip has none of it.
  await run('play.speed', 1)
  await run('clip.play', OTHER)
  await v(() => window.__studio.tl.stop(true))
  same(await frames(), [], 'quiet: the row of another clip')
  await run('clip.play', CLIP)
  await v(() => window.__studio.tl.stop(true))
  say('quiet')

  // ---- timeline ----
  const bar = (id) => page.locator(`#studio [data-pane="timeline"] [data-bar="${id}"]`)
  await v((t) => window.__studio.tl.seek(t), 0)
  const box = await bar(FIRST).boundingBox(), track = await bar(FIRST).locator('..').boundingBox()
  const x = box.x + 6, y = box.y + box.height / 2, frame = (track.width - 12) / (dur * fps)
  await page.mouse.move(x, y)
  await page.mouse.down()
  const seen = []
  for (const by of [5, 10, 15]) await page.mouse.move(x + by * frame, y), seen.push((await frames())[0])
  await page.mouse.up()
  same(seen, [AT + 5, AT + 10, AT + 15], 'timeline: dragged')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  same(await frames(), [last], 'timeline: no frame after the last')
  const back = []
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z'), back.push((await frames())[0])
  same(back, [AT + 6, AT + 16, AT + 15, AT], 'timeline: a step back for each press and for the drag')
  await bar(FIRST).focus()
  await page.keyboard.press('Delete')
  same([await frames(), await v(() => document.activeElement.dataset.cmd)], [[], 'time.sound'], 'timeline: Delete, and where the keyboard goes on')
  await page.keyboard.press('Control+z')
  same(await frames(), [AT], 'timeline: undone')
  await bar(FIRST).focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx' && document.querySelector('#studio [data-hook="sfx-frame"]')?.checkVisibility())
  say('timeline')

  // ---- library ----
  const boxes = () => v(() => ['sfx-frame', 'sfx-loud'].map((k) => +document.querySelector(`#studio [data-hook="${k}"] input[type="number"]`).value))
  same([await v(() => window.__studio.commands && document.querySelector('#studio [data-sfx][aria-pressed="true"]')?.dataset.sfx), await boxes()], [SOUND, [AT, 100]], 'library: Enter opens its settings')
  const type = async (hook, n) => { const e = page.locator(`#studio [data-hook="${hook}"] input[type="number"]`); await e.fill(String(n)); await e.press('Enter'); await drawn() }
  await type('sfx-frame', 20)
  await type('sfx-loud', 50)
  same((await placed()).map(({ frame, level }) => [frame, level]), [[20, 0.5]], 'library: its frame and its loudness')
  // The stage is not to be seen here: the clip is heard on the timeline.
  same((await play(1, 1, 20)).starts.length, 0, 'library: the clip sounds where it is not to be seen')
  const loud = async () => { await run('ws.show', 'animation'); const r = await play(1, 2, 20); await run('ws.show', 'sfx'); return r }
  const half = await loud()
  await type('sfx-loud', 100)
  const full = await loud()
  assert(half.starts.length && Math.abs(full.starts[0].gain / half.starts[0].gain - 2) < 0.01, `library: half as loud: ${half.starts[0]?.gain} and ${full.starts[0]?.gain}`)
  assert(Math.abs(middle(half.late)) <= 17, 'library: heard at its new frame')
  for (const want of [[20, 0.5], [20, 1], [AT, 1]]) {
    await run('history.undo')
    same((await placed()).map(({ frame, level }) => [frame, level]), [want], 'library: one step back each')
  }
  // Another sound, and a take of one that has several.
  const many = await v(async (first) => {
    for (const e of document.querySelectorAll('#studio [data-sfx^="slot:"]')) {
      if (e.dataset.sfx === first) continue
      await window.__studio.commands.run('sfx.pick', e.dataset.sfx)
      if ([...document.querySelectorAll('#studio select')].some((s) => s.checkVisibility() && /^1 \/ \d/.test(s.options[0]?.text ?? ''))) return e.dataset.sfx
    }
  }, SOUND)
  assert(many, 'library: no sound with several takes')
  await v((t) => window.__studio.tl.seek(t), 30 / fps)
  await run('sfx.place')
  await run('sfx.variant', 1)
  const SECOND_ID = (await placed()).find((p) => p.id !== FIRST).id
  same((await placed()).map(({ sound, frame, variant }) => [sound, frame, variant ?? 0]), [[SOUND, AT, 0], [many, 30, 1]], 'library: another, and its take')
  same(await v(() => [...document.querySelectorAll('#studio [data-hook="sfx-placed"] [data-placed]')].map((e) => [e.dataset.placed, e.querySelector('button').getAttribute('aria-pressed')])), [[FIRST, 'false'], [SECOND_ID, 'true']], 'library: the list of them')
  await page.locator(`#studio [data-hook="sfx-placed"] [data-placed="${FIRST}"] button`).first().click()
  await drawn()
  same([await v(() => document.querySelector('#studio [data-sfx][aria-pressed="true"]').dataset.sfx), await boxes()], [SOUND, [AT, 100]], 'library: one of the list chosen')
  await page.locator('#studio [data-hook="sfx-onclip"] [data-cmd="sfx.unplace"]').click()
  same((await placed()).map((p) => p.id), [SECOND_ID], 'library: taken off')
  await run('history.undo')
  same((await placed()).length, 2, 'library: and put back')
  // One sound twice with two takes: to choose one, on whichever page, changes neither.
  await run('sfx.pick', many)
  await v((t) => window.__studio.tl.seek(t), 40 / fps)
  await run('sfx.variant', 0)
  same((await placed()).find((p) => p.id === SECOND_ID).variant ?? 0, 0, 'library: the first take again')
  await run('history.undo')
  await run('sfx.pick', SOUND)
  await run('sfx.pick', many)
  same(await v(() => [...document.querySelectorAll('#studio select')].find((s) => s.checkVisibility() && /^1 \/ \d/.test(s.options[0]?.text ?? '')).value), '1', 'library: the page shows the take that lies on the clip')
  await run('sfx.place')
  const THIRD = (await placed()).find((p) => ![FIRST, SECOND_ID].includes(p.id)).id
  await run('sfx.variant', 0)
  const kept = JSON.stringify(await placed())
  for (const id of [SECOND_ID, THIRD, SECOND_ID, FIRST, THIRD, FIRST, SECOND_ID]) {
    await run('sfx.placed', id)
    same(JSON.stringify(await placed()), kept, `library: ${id} chosen, and nothing written`)
    const want = (await placed()).find((p) => p.id === id).variant ?? 0
    if (id !== FIRST) same(await v(() => [...document.querySelectorAll('#studio select')].find((s) => s.checkVisibility() && /^1 \/ \d/.test(s.options[0]?.text ?? '')).value), String(want), 'library: its take is shown')
  }
  await run('sfx.unplace', THIRD)
  await run('ws.show', 'animation')
  const both = await play(1, 3)
  assert(both.starts.length >= 2 * (both.begun - 1), `library: both sound: ${both.starts.length} in ${both.begun} times`)
  say('library')

  // ---- axe ----
  await page.addScriptTag({ path: AXE })
  for (const [ws, where] of [['sfx', '#studio [data-sfx]'], ['animation', '#studio [data-ui="dock"]']]) {
    await run('ws.show', ws)
    if (ws === 'sfx') await run('sfx.placed', FIRST)
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme })
      await still(page)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${ws}-${theme}.png` })
      const found = await v(async (at) => (await window.axe.run(at, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => x.id + ': ' + x.nodes.map((n) => n.target).join(' ')), ws === 'sfx' ? '#studio' : where)
      same(found, [], `axe: ${ws}, ${theme}`)
    }
  }
  say('axe')

  // ---- kept ----
  await page.click('#studio [data-ui="rail"] [data-cmd="project.edit"]')
  await page.click('[data-dialog="project"] [data-save]')
  await page.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-status]')?.textContent === 'Đã lưu')
  const now = await placed()
  const doc = await (await fetch(`${base}__studio/projects/${installed}/editor`, { headers: { 'X-Studio': '1' } })).json()
  same(Object.entries(JSON.parse(doc.state.extensions['sfx.placed'].data)).map(([id, p]) => ({ id, ...p })), now, 'kept: what is saved')
  await page.close()
  // An installed project is nobody's to share: the page is told so as the list of projects tells it of a shared one.
  const looks = await visit((p) => p.route((url) => url.pathname === '/', async (route) => {
    const page = await route.fetch()
    return route.fulfill({ response: page, body: (await page.text()).replace('<html', '<html data-shared="look" data-owner="An"') })
  }))
  await looks.waitForFunction(() => document.querySelectorAll('#studio [data-kind="sound"] [data-hook="bar"]').length === 2)
  same((await frames(looks)).sort(), [AT, 30], 'kept: in another browser')
  // A click, which Chrome waits for before a page may sound; then the clip goes on from there.
  await looks.locator(`#studio [data-bar="${FIRST}"]`).click({ position: { x: 5, y: 8 } })
  await looks.evaluate(() => window.__studio.tl.stop(false))
  await looks.waitForFunction(() => window.__heard.starts.length > 1)
  await looks.locator(`#studio [data-bar="${FIRST}"]`).focus()
  for (const key of ['ArrowRight', 'Delete']) await looks.keyboard.press(key)
  same([(await frames(looks)).sort(), await looks.locator('#studio [data-cmd="time.sound"]').count()], [[AT, 30], 0], 'kept: who only looks changed something, or is offered to')
  say('kept')

  same(errors, [], 'no page error, nothing asked off this machine')
  console.log('timeline-sounds: passed')
} finally {
  await browser.close()
  await server.close()
}
