// Who has the keyboard and the mouse (apps/studio/arenas/hands.ts): the page, the fight of the Training room, or a moveset
// somebody plays on the stage. The moveset here is a stand-in of the test's: it takes the keys and gives them back, and
// puts nothing on the stage. On harbour (tests/lib/harbour.mjs), on the dev server, whose modules a page can import.
//   node tests/studio-hands.mjs
//   take    the panels fold and the transport row shows the bar of who plays, and nothing else; no key reaches a command but
//           Esc, M and Ctrl+S, and Esc is no conflict with that of the Training room; the keys go on to who plays; the
//           guide lists what still works; the address stays, no film is offered, an agent hears that the user plays; they
//           are taken once only; the Training room neither opens nor loads
//   leave   by Esc, by another workspace and by another item, which come once the stage is as it was, however long that
//           takes and however often it is asked; the same workspace is no reason to leave, nor is a window that loses the
//           focus; one that fails to leave gives the keys back all the same
//   save    Ctrl+S saves and the play goes on; the question about a part two windows changed has the mouse and the keys
import './lib/harbour.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { launch } from './lib/studio-page.mjs'

const tmp = temporary('studio-hands-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14365, strictPort: true, hmr: false }, cacheDir: join(tmp, 'deps'), logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot (tests/lib/slot-ports.mjs)
const editor = `${base}__studio/projects/${installed}/editor`, headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
const say = (...a) => console.log('[studio-hands]', ...a)

const browser = await launch(), errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
  // Without the line to the store, a save finds by itself what another window saved.
  await context.route('**/events', (route) => route.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio?item=keeper&ws=animation'), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 240000 })
  const v = (fn, arg) => page.evaluate(fn, arg), wait = (ms) => page.waitForTimeout(ms)
  await v(async () => {
    await window.__studio.ready
    window.__studio.tl.pick('HBR_H1')
    window.__studio.tl.seek(0.5)
    const { hands } = await import('/apps/studio/arenas/hands.ts')
    const bar = Object.assign(document.createElement('div'), { className: 'st-hands', textContent: 'plays' })
    const test = (window.test = {
      hands, bar, log: [], keys: [],
      /** Takes the keys; leaving takes `ms`. */
      take(ms = 0, fails = false) {
        document.querySelector('#studio [data-ui="transport"]').append(bar)
        hands.take(async () => {
          test.log.push('asked in ' + test.ws())
          if (fails) throw new Error('it cannot leave')
          hands.giveBack()
          await new Promise((done) => setTimeout(done, ms))
          bar.remove()
          test.log.push('left in ' + test.ws() + ' with ' + window.__studio.snapshot().item)
        })
      },
      ws: () => document.querySelector('#studio').dataset.ws,
    })
    hands.on(() => test.log.push('now ' + hands.who))
    addEventListener('keydown', (e) => hands.who && test.keys.push(e.code))
  })
  await wait(700)
  const log = () => v(() => test.log.splice(0))
  /** What shows: who has the keys, the classes of the page, the panels, what stands in the transport row and over the
   *  picture, the address. */
  const now = () => v(() => ({
    who: test.hands.who,
    classes: ['studio-taken', 'studio-practice'].filter((c) => document.documentElement.classList.contains(c)),
    panels: ['browser', 'inspector', 'dock'].filter((p) => document.querySelector(`#studio > [data-ui="${p}"]`).checkVisibility()),
    row: [...document.querySelector('#studio [data-ui="transport"]').children].filter((e) => e.checkVisibility()).map((e) => e.className.split(' ')[0]),
    over: ['[data-hook="search"]', '[data-ui="camera"]', '[data-hook="status-keys"]'].filter((s) => document.querySelector('#studio ' + s).checkVisibility({ visibilityProperty: true })),
    ws: test.ws(),
    address: location.search,
  }))

  // ---- take ----
  const before = await now()
  assert.deepEqual([before.who, before.classes, before.panels.includes('browser'), before.over.length], [null, [], true, 3])
  await v(() => test.take())
  const taken = await now()
  assert.deepEqual(taken, { ...before, who: 'set', classes: ['studio-taken'], panels: [], row: ['st-hands'], over: [] })
  assert.deepEqual(await log(), ['now set'])
  assert.match(await v(() => { try { test.take() } catch (e) { return e.message } }), /taken: set/, 'taken twice')
  assert.deepEqual(await v(() => window.__studio.commands.conflicts()), [], 'Esc of a moveset and of the Training room')

  const state = () => v(() => JSON.stringify(window.__studio.snapshot()))
  const stood = await state(), pressed = ['r', 'n', '?', 'h', ' ', 'ArrowLeft', '1', '[', 'Home', 'Control+k', 'Control+z', 'Alt+1', 'F6', 'w', 'q']
  await v(() => (test.keys.length = 0))
  for (const key of pressed) await page.keyboard.press(key)
  await wait(300)
  assert.equal(await state(), stood, 'a key changed the Studio')
  assert.deepEqual(await v(() => [window.__studio.palette.shown, [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.checkVisibility()).length]), [false, 0], 'a key opened something')
  const heard = await v(() => test.keys.filter((k) => !/^(Control|Alt|Shift)/.test(k)))
  assert.deepEqual(heard, ['KeyR', 'KeyN', 'Slash', 'KeyH', 'Space', 'ArrowLeft', 'Digit1', 'BracketLeft', 'Home', 'KeyK', 'KeyZ', 'Digit1', 'F6', 'KeyW', 'KeyQ'], 'what plays hears its keys')
  const muted = () => v(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const sound = await muted()
  await page.keyboard.press('m')
  assert.equal(await muted(), !sound, 'M')
  await page.keyboard.press('m')

  await v(() => window.__studio.tl.seek(0.2))
  await wait(800)
  assert.equal((await now()).address, before.address, 'the address follows the play')
  assert.equal(await v(() => window.__studio.commands.list().find((c) => c.id === 'video.open').enabled), false, 'a film is offered')
  assert.match(await v(() => window.__studio.agent({ does: 'open', args: { item: 'crane' }, by: 'Codex' }).then(String, (e) => e.message)), /The user is playing a moveset in this window/)
  await page.click('#help')
  const works = await v(() => [...document.querySelectorAll('[data-dialog="guide"] dt')].filter((d) => d.checkVisibility()).map((d) => d.dataset.key))
  // Beside the page's own three those of who plays, the mouse too (apps/studio/mount/take.ts).
  const pages = ['Ctrl+S', 'Esc', 'M'], plays = ['W A S D', 'Shift', 'Chuột trái', 'Chuột phải', 'Q', 'E', 'Space', 'Chuột hoặc ← →']
  assert.deepEqual(works.sort(), [...pages, ...plays].sort(), 'the guide on what works')
  await page.keyboard.press('Escape')
  assert.equal((await now()).who, 'set', 'Esc closed the guide, and left')
  await v(() => window.__studio.tl.seek(0.5))
  assert.equal(await v(() => window.__studio.practice.captured || performance.getEntriesByType('resource').some((r) => /arenas\/practice\.ts/.test(r.name))), false, 'the Training room was opened')
  say(`taken: ${pressed.length} keys go to who plays, ${pages.join(', ')} are the page's`)

  // ---- leave ----
  await v(() => (dispatchEvent(new Event('blur')), document.dispatchEvent(new Event('visibilitychange'))))
  await v(() => window.__studio.commands.run('ws.show', 'animation'))
  assert.deepEqual([(await now()).who, await log()], ['set', []], 'the window lost the focus, or the same workspace was asked for')
  await page.keyboard.press('Escape')
  await wait(400)
  assert.deepEqual(await now(), before, 'after Esc')
  assert.deepEqual(await log(), ['asked in animation', 'now null', 'left in animation with keeper'])

  // By the rail, and again while it still leaves: the workspace waits for the stage.
  await v(() => test.take(500))
  await page.click('#studio [data-ui="ws:character"]')
  assert.equal((await now()).ws, 'animation', 'the workspace opened under who was leaving')
  await v(() => test.hands.leave())
  await page.waitForFunction(() => test.ws() === 'character')
  assert.deepEqual(await log(), ['now set', 'asked in animation', 'now null', 'left in animation with keeper'])
  await v(() => window.__studio.commands.run('ws.show', 'animation'))
  // Another item: choose() is done when it stands there.
  await v(() => (test.take(300), window.__studio.choose('crane')))
  assert.deepEqual([await v(() => window.__studio.snapshot().item), await log()], ['crane', ['now set', 'asked in animation', 'now null', 'left in animation with keeper']])
  await v(() => window.__studio.choose('keeper'))
  // One that fails.
  assert.equal(await v(() => (test.take(0, true), test.hands.leave().catch((e) => e.message))), 'it cannot leave')
  assert.deepEqual([(await now()).who, await log()], [null, ['now set', 'asked in animation', 'now null']])
  await v(() => test.bar.remove())
  say('left: by Esc, by another workspace, by another item, by one that fails')

  // ---- save ----
  const question = page.locator('[data-dialog="project-conflicts"]')
  const stored = async () => (await fetch(editor, { headers })).json()
  const level = async (to) => {
    await v(() => window.__studio.ui.show('ws:sfx'))
    await page.locator('#studio [data-sfx="slot:clang"]').click()
    const box = page.locator('#studio [data-hook="sfx-level"] input[type="number"]')
    await box.fill(String(to))
    await box.press('Enter')
  }
  await level(90)
  await v(() => test.take(200))
  await page.keyboard.press('Control+s')
  for (let n = 0; (await stored()).state.cues.clang !== 0.9; n++) {
    assert.ok(n < 100, 'Ctrl+S saved nothing')
    await wait(100)
  }
  assert.deepEqual([(await now()).who, await log()], ['set', ['now set']], 'a save ended the play')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => test.log.at(-1)?.startsWith('left'))
  await log()
  await level(80)
  const { revision, state: { cues, presets, shaders, prism, ...kept } } = await stored()
  kept.extensions['cue-levels'].data.clang = 0.2
  assert.equal((await fetch(editor, { method: 'POST', headers, body: JSON.stringify({ action: 'save', base: revision, state: kept }) })).status, 200)
  await v(() => {
    test.take(400)
    new MutationObserver(() => document.querySelector('[data-dialog="project-conflicts"]') && !test.log.includes('question') && test.log.push('question')).observe(document.body, { childList: true, subtree: true })
  })
  await page.keyboard.press('Control+s')
  await question.waitFor()
  assert.deepEqual(await log(), ['now set', 'asked in sfx', 'now null', 'left in sfx with keeper', 'question'], 'the question waits for the stage')
  await question.locator('[data-value="mine"]').click()
  await question.locator('[data-keep]').click()
  await question.waitFor({ state: 'detached' })
  for (let n = 0; (await stored()).state.cues.clang !== 0.8; n++) {
    assert.ok(n < 100, 'the answer was not saved')
    await wait(100)
  }
  say('save: the play goes on, and ends for a question')
  assert.deepEqual(errors, [])
  console.log('studio-hands: ok')
} finally {
  await browser.close()
  await server.close()
}
