// Exact values with the mouse, and the way back out of a drag (apps/studio/ui/gesture.ts, slider.ts, bars.ts, field.ts;
// docs/planning/humanoit.md, HU3), on a build with harbour, headless and muted.
//   node tests/studio-drags.mjs <buildDir>
//   exact      on the 304 px inspector the slider of a uniform, 62 px for 200 steps, is set to exactly 0.35 with the mouse alone:
//              with Shift the hand goes ten times as far for a step. One step to undo; the row's hint says what Shift does
//   way back   Esc, a drag the system breaks off and a window that loses the focus, for a uniform, a bar of the timeline, a point
//              of the speed curve (one that was there, one just added) and the handle in Tỉ lệ: the value is the one from
//              before, the steps to undo and to redo are the same, the handle and its number send nothing, and the hand that
//              goes on with the button down changes nothing. A drag that ends where it began is no step either. So too how far
//              the eyes turn, which is not saved while the slider is in the hand. A bar taken out in its drag, with Delete or by
//              a program, stays out, and comes back where it was; so do a sound and an effect whose own slider is dragged
//   undo       Ctrl+Z in a drag takes that drag back, also one that makes its step only at its end (the curve, the handle in Tỉ
//              lệ, its numbers, the three-view image): what is on the screen is what the server has, nothing of it comes again
//              however the hand goes on, and it can be redone. A value set by an agent meanwhile stands
//   keys       in a drag the arrow keys, Page Up, Page Down, Home and End set nothing, in the slider, the bar or the box that has
//              the keyboard, and no key ends the step of a bar
//   slider     a value typed between two steps comes back as typed; another button and a second finger change nothing; one that
//              is off, or goes off or off the page in a drag; a finger that scrolls, taps and slides; the arrow keys, Home and End;
//              events of a program; a project's volume, a level in a dialog (which stays open, on the project page too, also when
//              Esc is held down) and a slider of a test room
//   seek       the two scrub bars go where they are pressed, with Shift too, and Esc leaves them there
//   fields     the arrow keys in a number box go by the row's step, with Shift by ten, and it has no small arrows; #f80, ff8800
//              and a pasted #FF8800 are one colour, what is no colour gives way to the one that is set, Esc to what was there;
//              the button that gives a value back names it
//   axe        wcag 2.2 aa on the Shader tab in both themes: 0 serious or critical
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-drags.mjs <buildDir>', true)
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const say = (...a) => console.log('[studio-drags]', ...a)
const same = assert.deepEqual

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14361, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []

/** The Studio at `query`; with none the project page. */
async function open(query, more = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', ...more })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(query ? demoURL(base + 'studio?' + query) : base)
  if (query) {
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
  }
  const v = (fn, arg) => page.evaluate(fn, arg)
  /** Two pictures later: what the pointer did is on the screen. */
  const drawn = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
  const rows = () => v(() => window.__studio?.history.rows())
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const middle = async (what) => {
    const at = typeof what === 'string' ? page.locator(what).first() : what
    await at.scrollIntoViewIfNeeded()
    const b = await at.boundingBox()
    return [b.x + b.width / 2, b.y + b.height / 2, b]
  }
  /** A place on a slider: the middle of its thumb when it stands there (0 to 1). */
  const across = (what, share) => async () => { const [, y, b] = await middle(what); return [b.x + 8 + (b.width - 16) * share, y] }
  /** Press at `from`, move to `to`, and leave the button down. */
  const hold = async (from, to) => {
    await page.mouse.move(...(await from()))
    await page.mouse.down()
    const [x, y] = await to()
    await page.mouse.move(x - 2, y)
    await page.mouse.move(x, y)
    await drawn()
  }
  return { page, v, drawn, rows, run, middle, across, hold }
}

/** Every way out of a drag from `at` to `to`; `read` gives what must be as it was. Esc is the keyboard's, the other two what the
 *  browser tells the page. `rest` runs after each: what is open is still open. */
const WAYS = {
  Esc: (page) => page.keyboard.press('Escape'),
  'broken off': (page) => page.evaluate(() => document.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }))),
  'no focus': (page) => page.evaluate(() => dispatchEvent(new Event('blur'))),
}
async function wayBack(name, { page, drawn, rows }, at, to, read, rest = () => {}) {
  for (const [way, act] of Object.entries(WAYS)) {
    await drawn()
    const [x, y] = await at(), [x2, y2] = await to(), before = [await read(), await rows()]
    await page.mouse.move(x, y)
    await drawn()
    await page.mouse.down()
    for (const k of [0.3, 0.7, 1]) await page.mouse.move(x + (x2 - x) * k, y + (y2 - y) * k)
    await drawn()
    assert.notDeepEqual(await read(), before[0], `${name}, ${way}: the drag changed nothing`)
    await act(page)
    await drawn()
    same([await read(), await rows()], before, `${name}, ${way}: what is there after it`)
    await page.mouse.move(x2 + 9, y2 - 5)
    await page.mouse.move(x2 - 9, y2 + 3)
    await page.mouse.up()
    await drawn()
    same([await read(), await rows()], before, `${name}, ${way}: the hand that goes on changes something`)
    await rest()
  }
  say('way back:', name)
}

/** Ctrl+Z with the button down takes the drag back, as if it had been let go before: nothing of it comes again however the hand
 *  goes on, it is no step, and it can be redone. `read` gives what is on the screen and what is kept: the same once it is over. */
async function undoIn(name, { page, drawn, rows, run, hold }, at, to, read) {
  const steps = async () => { const { undo, redo } = await rows(); return [undo.length, redo.length] }
  for (const [way, act] of Object.entries({ ...WAYS, 'let go': () => {} })) {
    const [first] = await read(), [count] = await steps()
    await hold(at, to)
    const [far] = await read()
    assert.notDeepEqual(far, first, `${name}, Ctrl+Z, ${way}: the drag changed nothing`)
    await page.keyboard.press('ControlOrMeta+z')
    await act(page)
    const [x, y] = await to()
    await page.mouse.move(x + 7, y - 4)
    await page.mouse.up()
    await drawn()
    same([await read(), await steps()], [[first, first], [count, 1]], `${name}: Ctrl+Z in a drag, then ${way}`)
    await run('history.redo')
    await drawn()
    same([await read(), await steps()], [[far, far], [count + 1, 0]], `${name}: Ctrl+Z in a drag, then ${way}, redone`)
    await run('history.undo')
    await drawn()
  }
  say('Ctrl+Z in a drag:', name)
}

/** The level of a sound in the dialog Tài nguyên, which the Studio and the project page open: no way out of a drag closes it. */
async function level(name, on) {
  const { page, v, drawn, across, hold } = on, gain = page.locator('[data-dialog="project"] [data-gain]')
  await gain.waitFor()
  await gain.scrollIntoViewIfNeeded()
  const said = () => v(() => { const d = document.querySelector('[data-dialog="project"]'); return d && [d.querySelector('[data-gain]').value, d.querySelector('[data-level]').textContent, /^Chưa lưu$|thay đổi chưa lưu/.test(d.querySelector('[data-status]').textContent)] })
  const stays = async () => assert(await gain.isVisible(), name + ': the dialog closed')
  await wayBack(name, on, across(gain, 0.5), across(gain, 0.8), said, stays)
  // Held down, Esc says itself again: that is still the drag's.
  await hold(across(gain, 0.5), across(gain, 0.8))
  await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 3; i++) await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  await drawn()
  await stays()
  same(await said(), ['100', '100%', false], name + ': Esc held down')
  await page.mouse.up()
  // A press of its own closes it, and nothing is unsaved: it goes without asking.
  await page.keyboard.press('Escape')
  await gain.waitFor({ state: 'detached', timeout: 5000 })
  return said
}

try {
  // ---- The Shader tab: the lines of the ground, which nothing else moves ---------------------------------------------
  const shader = await open('item=crane&ws=vfx')
  const { page, v, drawn, rows, run, middle, across, hold } = shader
  const key = await v(async () => {
    await window.__studio.ui.show('tab:shader')
    return window.__studio.shader.scan().find((m) => m.uniforms.some((u) => u.name === 'uMinor')).key
  })
  const pick = (to = key) =>
    v((key) => {
      const s = document.querySelector('#studio [data-hook="shader-material"]')
      s.value = key
      s.dispatchEvent(new Event('change', { bubbles: true }))
      document.querySelector('#studio [data-pane="shader"] [data-fold="uniforms"]').open = true
    }, to)
  await pick()
  const ROW = '#studio [data-uniform="uMinor"]', slider = page.locator(`${ROW} input[type="range"]`), box = page.locator(`${ROW} input[type="number"]`)
  /** The uniform, whether it is held, what the slider and its box say. */
  const now = () => v(([key, row]) => {
    const s = window.__studio.shader, el = document.querySelector(row)
    return [s.value(key, 'uMinor'), s.held(), ...[...el.querySelectorAll('input')].map((i) => +i.value), !el.querySelector('button').disabled]
  }, [key, ROW])
  /** Where the middle of the thumb is for a value (0 to 1). */
  const thumb = async (value) => {
    const [, y, b] = await middle(slider)
    return [b.x + 8 + (b.width - 16) * (value ?? +(await slider.inputValue())), y]
  }
  const drag = async (from, to, during) => {
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move((from[0] + to[0]) / 2, to[1])
    await page.mouse.move(...to)
    await during?.()
    await page.mouse.up()
    await drawn()
  }

  // ---- exact ----
  const wide = await v((row) => [document.querySelector('#studio [data-ui="inspector"]').offsetWidth, ...['min', 'max', 'step'].map((k) => +document.querySelector(row + ' input')[k])], ROW)
  same([wide, Math.round((await slider.boundingBox()).width)], [[304, 0, 1, 0.005], 62], 'exact: the row that is tried')
  same(await now(), [0.12, 0, 0.12, 0.12, false], 'exact: before')
  let [x, y] = await thumb()
  await page.mouse.move(x, y)
  await page.mouse.down()
  same((await now())[0], 0.12, 'exact: a press on the thumb moves it')
  await page.mouse.move((x += 10), y)
  const coarse = (await now())[0]
  assert(coarse > 0.3 && coarse < 0.35, 'exact: ten pixels: ' + coarse)
  await page.keyboard.down('Shift')
  await page.mouse.move(x, y)
  same((await now())[0], coarse, 'exact: Shift alone changes the value')
  const seen = [coarse]
  while (seen.at(-1) < 0.35 && seen.length < 60) {
    await page.mouse.move(++x, y)
    seen.push((await now())[0])
  }
  await page.keyboard.up('Shift')
  await page.mouse.up()
  say('exact: with Shift a pixel at a time', JSON.stringify(seen))
  same(await now(), [0.35, 1, 0.35, 0.35, true], 'exact: 0.35 with the mouse alone')
  assert(seen.every((n, i) => !i || +(n - seen[i - 1]).toFixed(9) <= 0.005), 'exact: with Shift a pixel jumps over a step: ' + seen)
  assert(seen.length > 5, 'exact: the hand does not go ten times as far: ' + seen)
  same((await rows()).undo.length, 1, 'exact: more than one step')
  assert.match(await slider.getAttribute('title'), /Shift.*chuột.*mười.*mũi tên.*mười bước/, 'exact: the hint')
  // Beside the thumb: the thumb comes to the hand. With Shift it stays, and goes on from where it is.
  await page.mouse.click(...(await thumb(0.8)))
  same((await now())[0], 0.8, 'exact: a click beside the thumb')
  await page.keyboard.down('Shift')
  await drag(await thumb(0.2), await thumb(0.7))
  await page.keyboard.up('Shift')
  same((await now())[0], 0.85, 'exact: a drag with Shift from beside the thumb')
  // Past the end and back: the value waits at the end until the hand is there again.
  await drag(await thumb(), await thumb(1.6), async () => (same((await now())[0], 1), await page.mouse.move(...(await thumb(1.2))), same((await now())[0], 1), await page.mouse.move(...(await thumb(0.5)))))
  same((await now())[0], 0.5, 'exact: past the end and back')
  for (let i = 0; i < 4; i++) await v(() => window.__studio.history.undo())
  same([await now(), (await rows()).undo.length], [[0.12, 0, 0.12, 0.12, false], 0], 'exact: undone')

  // ---- way back: a uniform ----
  await wayBack('a uniform', shader, () => thumb(), () => thumb(0.6), now)
  same(await v(() => document.activeElement.getAttribute('aria-label')), 'uMinor', 'a uniform: where the keyboard goes on')
  // Held already, at a number between two steps.
  await box.fill('0.3512')
  await box.press('Enter')
  await wayBack('a typed number', shader, () => thumb(), () => thumb(0.9), async () => (await now()).slice(0, 3))
  const typed = await rows()
  await drag(await thumb(), await thumb(0.7), async () => page.mouse.move(...(await thumb(0.35))))
  same([(await now())[0], await rows()], [0.3512, typed], 'a drag that ends where it began')
  await page.mouse.click(...(await thumb()))
  same([(await now())[0], await rows()], [0.3512, typed], 'a press that moves nothing')
  // The slider has the keyboard in its drag. A key that set it then was a step of its own, which stayed when the drag was given up.
  await hold(() => thumb(), () => thumb(0.6))
  const inHand = await now()
  for (const k of ['ArrowRight', 'ArrowDown', 'Shift+ArrowRight', 'Alt+Shift+ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']) await page.keyboard.press(k), same(await now(), inHand, 'a key in a drag: ' + k)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await drawn()
  same([(await now())[0], await rows()], [0.3512, typed], 'keys in a drag that is given up')

  // ---- slider ----
  const [rx, ry] = await thumb(0.8)
  await page.mouse.click(rx, ry, { button: 'right' })
  await page.keyboard.press('Escape')
  same((await now())[0], 0.3512, 'slider: the right button moves it')
  // Within a drag it opens the browser's menu, which takes the pointer away: a drag that is broken off.
  await drag(await thumb(), await thumb(0.6), async () => {
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
    await page.mouse.move(...(await thumb(0.55)))
  })
  same([(await now())[0], await rows()], [0.3512, typed], 'slider: the right button within a drag')
  await page.keyboard.press('Escape')
  await drag(await thumb(), await thumb(0.55))
  same([(await now())[0], (await rows()).undo.length], [0.55, 2], 'slider: a drag after it')
  // The same material chosen again leaves the row, and the drag, as they are; another one's rows come in its place, and the
  // next move finds it gone.
  await page.mouse.move(...(await thumb()))
  await page.mouse.down()
  await page.mouse.move(...(await thumb(0.9)))
  same((await now())[0], 0.9)
  await pick()
  await page.mouse.move(...(await thumb(0.8)))
  same((await now())[0], 0.8, 'slider: its material chosen again in a drag')
  const on = [await thumb(0.95), await thumb(0.97)]
  const anew = async () => pick(await v((key) => window.__studio.shader.scan().find((m) => m.key !== key).key, key))
  await anew()
  for (const at of on) await page.mouse.move(...at)
  await page.mouse.up()
  await drawn()
  await pick()
  same([(await now())[0], (await rows()).undo.length], [0.55, 2], 'slider: taken off the page in a drag')
  // Off, before a drag and in one.
  await slider.evaluate((b) => (b.disabled = true))
  await drag(await thumb(), await thumb(0.9))
  same((await now())[0], 0.55, 'slider: one that is off')
  await slider.evaluate((b) => (b.disabled = false))
  await drag(await thumb(), await thumb(0.9), async () => {
    await slider.evaluate((b) => (b.disabled = true))
    await page.mouse.move(...(await thumb(0.8)))
  })
  same([(await now())[0], (await rows()).undo.length], [0.55, 2], 'slider: one that goes off in a drag')
  // Made again and given back.
  await anew()
  await pick()
  await page.click(`${ROW} button`)
  // The keyboard, and a program that writes a value and says so.
  await slider.focus()
  const keys = []
  for (const k of ['ArrowRight', 'ArrowDown', 'Shift+ArrowRight', 'Shift+ArrowLeft', 'PageUp', 'Home', 'End']) await page.keyboard.press(k), keys.push((await now())[0])
  same(keys, [0.125, 0.12, 0.17, 0.12, 0.17, 0, 1], 'slider: the arrow keys, Page Up, Home and End')
  const steps = (await rows()).undo.length
  await slider.evaluate((b) => {
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77 }))
    for (const to of ['0.2', '0.25']) (b.value = to), b.dispatchEvent(new Event('input', { bubbles: true }))
    b.dispatchEvent(new Event('change', { bubbles: true }))
  })
  same([await now(), (await rows()).undo.length], [[0.25, 1, 0.25, 0.25, true], steps + 1], 'slider: events of a program')
  // Nothing is dragged: nothing is written.
  same(await v(async () => {
    const seen = [], watch = new MutationObserver((all) => seen.push(...all.map((m) => m.target.nodeName + ' ' + (m.attributeName ?? m.type))))
    watch.observe(document.querySelector('#studio [data-ui="inspector"]'), { subtree: true, childList: true, attributes: true, characterData: true })
    for (let i = 0; i < 40; i++) await new Promise(requestAnimationFrame)
    watch.disconnect()
    return seen
  }), [], 'slider: the inspector is written to while nothing is dragged')
  say('slider: buttons, off, off the page, keys, a program')

  // ---- fields ----
  await box.fill('0.3512')
  await box.press('Enter')
  // The browser's own small arrows went by 1, whatever the row's step: there are none.
  const edge = await box.boundingBox()
  for (const dy of [-3, 4]) {
    await page.mouse.move(edge.x + edge.width - 9, edge.y + edge.height / 2 + dy)
    await drawn()
    await page.mouse.down()
    await page.mouse.up()
    same([(await now())[0], await box.inputValue()], [0.3512, '0.3512'], 'fields: a press at the edge of a number box')
  }
  const boxed = []
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'Shift+ArrowUp', 'Shift+ArrowDown']) await page.keyboard.press(k), boxed.push((await now())[0])
  same(boxed, [0.3562, 0.3612, 0.3562, 0.4062, 0.3562], 'fields: the arrows in a number box')
  await page.keyboard.press('ControlOrMeta+z')
  same([(await now())[0], await box.inputValue()], [0.4062, '0.406'], 'fields: one step for each press')
  same(await v((row) => { const b = document.querySelector(row + ' button'); return [b.title, b.getAttribute('aria-label')] }, ROW), ['Trả uniform này cho game: 0.12', 'uMinor: Trả uniform này cho game: 0.12'], 'fields: what the button gives back')
  await page.click(`${ROW} button`)
  same([await now(), await page.getAttribute(`${ROW} button`, 'aria-label')], [[0.12, 0, 0.12, 0.12, false], 'uMinor: Trả uniform này cho game'], 'fields: given back')
  const LINE = '#studio [data-uniform="uLine"]', code = page.locator(`${LINE} input[type="text"]`), was = await code.inputValue()
  const colour = () => v(([key, row]) => [window.__studio.shader.value(key, 'uLine'), ...[...document.querySelectorAll(row + ' input')].map((i) => i.value)], [key, LINE])
  same([await colour(), await code.getAttribute('aria-label')], [[was, was, was], 'uLine: mã màu'], 'fields: the code of a colour')
  const enter = async (text, how = 'Enter') => {
    await code.focus()
    await page.keyboard.press('ControlOrMeta+a')
    // In one go, as a paste.
    await page.keyboard[how === 'paste' ? 'insertText' : 'type'](text)
    await page.keyboard.press(how === 'paste' ? 'Enter' : how)
    return colour()
  }
  const orange = ['#ff8800', '#ff8800', '#ff8800'], white = ['#ffffff', '#ffffff', '#ffffff']
  same(await enter('#f80'), orange, 'fields: #f80')
  same(await enter('fff', 'Tab'), white, 'fields: fff, and leaving the box')
  same(await enter('ff8800'), orange, 'fields: ff8800')
  same(await enter('#ffffff'), white)
  same(await enter(' #FF8800', 'paste'), orange, 'fields: #FF8800, pasted')
  const four = await rows()
  for (const text of ['orange', '#ff88', '#ff88001', '', '#ff880g']) same(await enter(text), orange, `fields: "${text}" is no colour`)
  same(await enter('#123456', 'Escape'), orange, 'fields: half typed, then Esc')
  same(await v(() => document.activeElement.value), '#ff8800', 'fields: the box keeps the focus after Esc')
  same(await rows(), four, 'fields: a step for what set nothing')
  await page.keyboard.press('ControlOrMeta+z')
  same(await colour(), white, 'fields: Ctrl+Z in the box after Enter')
  same(await page.getAttribute(`${LINE} button`, 'title'), 'Trả uniform này cho game: ' + was, 'fields: what the button gives back')
  await page.click(`${LINE} button`)
  same(await colour(), [was, was, was])
  say('fields')

  // ---- axe ----
  await v(([key]) => window.__studio.shader.hold(key, 'uMinor', 0.4), [key])
  await pick()
  await page.addScriptTag({ path: AXE })
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme })
    await still(page)
    const found = await v(async () => (await window.axe.run('#studio [data-ui="inspector"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => [x.id, x.nodes.map((n) => n.html.slice(0, 120))]))
    same(found, [], 'axe: ' + theme)
  }
  say('axe')

  // ---- way back: a point of the speed curve, on what could be redone ----
  await v(async () => {
    await window.__studio.ui.show('tab:skill')
    await window.__studio.skill.setRamp([[0, 1], [0.5, 1], [1, 1]])
  })
  await run('skill.gain', 0.4)
  await v(() => window.__studio.history.undo())
  assert((await rows()).redo.length, 'the curve: nothing to redo')
  const plot = page.locator('#studio [data-hook="skill-pane"] canvas'), curve = () => v(() => window.__studio.skill.current().ramp)
  // The points as apps/studio/vfx/skill.ts draws them: 8 px of 240 x 96 round the edge, the rate 1 where the flat curve is.
  const spot = async (t, up = 0) => { const [, , b] = await middle(plot); const h = await v(() => window.__flat ??= 0.5); return [b.x + ((8 + t * 224) * b.width) / 240, b.y + b.height * h - up] }
  const flat = await v(() => {
    const c = document.querySelector('#studio [data-hook="skill-pane"] canvas'), d = c.getContext('2d').getImageData(120, 0, 1, c.height).data
    const line = []
    for (let i = 0; i < c.height; i++) if (d[i * 4 + 3] > 200) line.push(i)
    return (window.__flat = (line[0] + line.at(-1)) / 2 / c.height)
  })
  assert(flat > 0 && flat < 1, 'the curve: where the flat line is')
  await wayBack('a point of the speed curve', shader, () => spot(0.5), () => spot(0.7, 20), curve)
  await wayBack('a point just added', shader, () => spot(0.25, 14), () => spot(0.3, 25), curve)
  const stood = await rows()
  await page.mouse.move(...(await spot(0.5)))
  await page.mouse.down()
  await page.mouse.up()
  same([await curve(), await rows()], [[[0, 1], [0.5, 1], [1, 1]], stood], 'the curve: a press that moves nothing')

  while (await v(() => window.__studio.history.undo()));
  await undoIn('a point of the speed curve', shader, () => spot(0.5), () => spot(0.7, 20), async () => [await curve(), await curve()])
  // Another curve, set by an agent meanwhile, stands: the point in the hand is not on it.
  const ours = await curve(), theirs = [[0, 1], [1, 0.5]]
  for (const key of ['Escape', null]) {
    const count = (await rows()).undo.length
    await hold(() => spot(0.5), () => spot(0.7, 20))
    assert.notDeepEqual(await curve(), ours)
    await run('skill.ramp', theirs)
    await page.mouse.move(...(await spot(0.6, 10)))
    if (key) await page.keyboard.press(key)
    await page.mouse.up()
    await drawn()
    same([await curve(), (await rows()).undo.length], [theirs, count + 1], 'the curve: set by an agent in the drag of a point, then ' + (key ?? 'let go'))
    await run('skill.ramp', ours)
  }

  // ---- a row that stays while the value goes back: the factor of the shake ----
  const shake = page.locator('#studio input[data-skill="gain"]'), typing = shake.locator('xpath=../input[@type="number"]')
  const factor = async () => [await v(() => window.__studio.skill.current().layers.shake.gain), +(await shake.inputValue()), (+(await typing.inputValue())).toFixed(2)]
  await typing.fill('0.512')
  await typing.press('Enter')
  same(await factor(), [0.512, 0.5, '0.51'], 'the shake: typed between two steps')
  await wayBack('a typed number in a row that stays', shader, across(shake, 0.5), across(shake, 0.9), factor)
  // What the box holds, not only what it says: an arrow goes on from there.
  await typing.press('ArrowUp')
  same(await factor(), [0.562, 0.55, '0.56'], 'the shake: the number after a drag that was given up')
  // Ctrl+Z with the button still down takes the drag back, for good: letting go sets nothing again, and it can be redone.
  const undos = async () => { const r = await rows(); return [r.undo.length, r.redo.length, r.redo.at(-1)?.label] }
  const [steps1] = await undos()
  for (const end of ['let go', 'Esc']) {
    await hold(across(shake, 0.55), across(shake, 0.2))
    same((await factor())[0], 0.2)
    await page.keyboard.press('ControlOrMeta+z')
    await drawn()
    if (end === 'Esc') await page.keyboard.press('Escape')
    await page.mouse.up()
    await drawn()
    same([await factor(), await undos()], [[0.562, 0.55, '0.56'], [steps1, 1, 'Hệ số rung']], `Ctrl+Z in a drag, then ${end}`)
  }
  // Twice: the step before it too.
  await hold(across(shake, 0.55), across(shake, 0.2))
  for (let i = 0; i < 2; i++) await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await drawn()
  same([await factor(), await undos()], [[0.512, 0.5, '0.51'], [steps1 - 1, 2, 'Hệ số rung']], 'Ctrl+Z twice in a drag, then Esc')
  // A uniform's rows are drawn again by the undo: the slider in the hand is gone.
  await v(() => window.__studio.ui.show('tab:shader'))
  const [value] = await now(), [steps2] = await undos()
  await hold(() => thumb(), () => thumb(0.9))
  assert.notEqual((await now())[0], value)
  await page.keyboard.press('ControlOrMeta+z')
  await drawn()
  await page.mouse.up()
  await drawn()
  same([(await now())[0], await undos()], [value, [steps2, 1, 'Uniform uMinor']], 'Ctrl+Z in the drag of a uniform')
  say('Ctrl+Z in a drag')

  // ---- a level in a dialog, a project's volume, a room's slider ----
  await run('project.edit')
  const said = await level('a level in a dialog', shader), gain = page.locator('[data-dialog="project"] [data-gain]')
  const front = await open()
  await front.page.getByRole('button', { name: 'Tài nguyên của Harbour' }).click()
  await level('a level on the project page', front)
  await front.page.context().close()
  await v(() => window.__studio.ui.show('panel:audio'))
  const volume = page.locator('#studio [data-ctl="volMaster"]')
  const heard = () => v(() => [document.querySelector('#studio [data-ctl="volMaster"]').value, document.querySelector('#studio [data-ctl="volMaster"]').getAttribute('aria-valuetext'), document.querySelector('#studio [data-hook="control-range"] input[type="number"]').value])
  const loud = +(await volume.inputValue()) / 100
  await wayBack("a project's volume", shader, across(volume, loud), across(volume, loud > 0.5 ? 0.2 : 0.9), heard, async () => assert(await volume.isVisible(), "a project's volume: its panel closed"))
  await page.keyboard.press('Escape')
  await run('project.edit')
  await gain.focus()
  await page.keyboard.press('ArrowRight')
  same(await said(), ['101', '101%', true], 'a level in a dialog: an arrow key')
  say('slider: a dialog, a volume')
  await page.context().close()

  // ---- a finger, and two ----
  const touch = await open('item=crane&ws=vfx', { hasTouch: true })
  {
    const { page, v, drawn } = touch
    await v(async (key) => {
      await window.__studio.ui.show('tab:shader')
      window.__studio.shader.scan()
      const s = document.querySelector('#studio [data-hook="shader-material"]')
      s.value = key
      s.dispatchEvent(new Event('change', { bubbles: true }))
      document.querySelector('#studio [data-pane="shader"] [data-fold="uniforms"]').open = true
      // Something to scroll.
      document.querySelector('#studio [data-pane="shader"]').style.paddingBottom = '2000px'
    }, key)
    const cdp = await page.context().newCDPSession(page)
    const value = (name) => v(([k, n]) => window.__studio.shader.value(k, n), [key, name])
    const spotOf = async (name, share) => { const b = await page.locator(`#studio [data-uniform="${name}"] input[type="range"]`).boundingBox(); return { x: b.x + 8 + (b.width - 16) * share, y: b.y + b.height / 2 } }
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const slide = async (from, to, ...more) => { for (let i = 1; i <= 10; i++) await send('touchMove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, ...more) }
    const held = () => v(() => [window.__studio.shader.held(), window.__studio.history.rows().undo.length])
    // Up: the panel's.
    let a = await spotOf('uMinor', 0.7)
    await send('touchStart', a)
    await slide(a, { x: a.x + 2, y: a.y - 60 })
    await send('touchEnd')
    await drawn()
    same([await value('uMinor'), await held()], [0.12, [0, 0]], 'a finger that scrolls')
    await v(() => { for (let e = document.querySelector('#studio [data-uniform="uMinor"]'); e; e = e.parentElement) e.scrollTop = 0 })
    await drawn()
    a = await spotOf('uMinor', 0.7)
    await send('touchStart', a)
    await send('touchEnd')
    await drawn()
    same([await value('uMinor'), await held()], [0.7, [1, 1]], 'a finger that taps')
    a = await spotOf('uMinor', 0.7)
    const b = await spotOf('uMinor', 0.3), c = await spotOf('uMajor', 0.9), d = await spotOf('uMajor', 0.4)
    await send('touchStart', { ...a, id: 0 })
    await slide(a, b)
    same(await value('uMinor'), 0.3, 'a finger that slides')
    await send('touchStart', { ...b, id: 0 }, { ...c, id: 1 })
    for (let i = 1; i <= 8; i++) await send('touchMove', { ...b, id: 0 }, { x: c.x + ((d.x - c.x) * i) / 8, y: c.y, id: 1 })
    same([await value('uMinor'), await value('uMajor')], [0.3, 0.24], 'a second finger')
    await send('touchCancel')
    await drawn()
    same([await value('uMinor'), await held()], [0.7, [1, 1]], 'a finger the system takes away')
    // A pen is as the mouse. (The row made again counts to twice its value.)
    const pen = (type, at, buttons) => cdp.send('Input.dispatchMouseEvent', { type, ...at, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1, pointerType: 'pen' })
    const top = +(await page.getAttribute('#studio [data-uniform="uMinor"] input[type="range"]', 'max')), third = +(0.3 * top).toFixed(3)
    const release = () => pen('mouseReleased', b, 0)
    for (const end of [release, () => page.keyboard.press('Escape')]) {
      const from = await spotOf('uMinor', (await value('uMinor')) / top)
      await pen('mouseMoved', from, 0)
      await pen('mousePressed', from, 1)
      await pen('mouseMoved', { x: b.x + 20, y: b.y }, 1)
      assert.notEqual(await value('uMinor'), third, 'a pen')
      if (end === release) await pen('mouseMoved', b, 1)
      await end()
      await drawn()
      same([await value('uMinor'), await held()], [third, [1, 2]], 'a pen')
      await pen('mouseReleased', b, 0)
    }
    say('slider: a finger, a pen')
    await page.context().close()
  }

  // ---- way back: a bar of the timeline ----
  const line = await open('item=keeper&ws=animation')
  {
    const { page, v, drawn, rows, run, middle, across, hold } = line
    await v(async () => {
      window.__studio.tl.pick('HBR_ROUND')
      window.__studio.tl.stop(true)
      window.__studio.tl.seek(5)
      await window.__studio.ui.show('dock:timeline')
    })
    await run('time.sound')
    await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx' && document.querySelector('#studio [data-sfx]'))
    await run('sfx.pick', await page.locator('#studio [data-sfx]').first().getAttribute('data-sfx'))
    await run('sfx.place')
    await run('ws.show', 'animation')
    await v(() => window.__studio.ui.show('dock:timeline'))
    const bar = page.locator('#studio [data-kind="sound"] [data-hook="bar"]')
    await bar.waitFor()
    const at = async () => (await drawn(), +(await bar.getAttribute('aria-valuenow')))
    const start = await at()
    await bar.focus()
    await page.keyboard.press('Shift+ArrowRight')
    same(await at(), start + 10)
    await page.keyboard.press('ControlOrMeta+z')
    same([await at(), (await rows()).redo.length], [start, 1], 'a bar: something to redo')
    const grip = (by) => async () => { const [, y, b] = await middle(bar); return [b.x + 5 + by, y] }
    await wayBack('a bar of the timeline', line, grip(0), grip(90), at)
    const kept = await rows(), [gx, gy] = await grip(0)()
    await page.mouse.move(gx, gy)
    await page.mouse.down()
    await page.mouse.move(gx + 60, gy)
    await drawn()
    await page.mouse.move(gx, gy)
    await page.mouse.up()
    same([await at(), await rows()], [start, kept], 'a bar: a drag that ends where it began')
    // A click still goes to its first frame.
    await v(() => window.__studio.tl.seek(0))
    await page.mouse.click(gx, gy)
    await drawn()
    same(await v(() => Math.round(window.__studio.tl.at().t * window.__studio.tl.list().find((c) => c.name === 'HBR_ROUND').fps)), start, 'a bar: a click')
    await page.mouse.move(gx, gy)
    await page.mouse.down()
    for (const by of [20, 50, 90]) await page.mouse.move(gx + by, gy), await drawn()
    await page.mouse.up()
    const far = await at()
    assert(far > start + 20, 'a bar: a drag that is let go: ' + far)
    same((await rows()).undo.length, kept.undo.length + 1, 'a bar: one step for a drag')
    await page.keyboard.press('ControlOrMeta+z')
    same(await at(), start)
    // A key in the drag ends no step: Shift tapped, an arrow.
    await page.mouse.move(gx, gy)
    await page.mouse.down()
    for (const key of ['Shift', 'ArrowRight', 'Shift+ArrowRight']) {
      await page.mouse.move(gx + (await at()) + 20, gy)
      const frame = await at()
      await page.keyboard.press(key)
      same(await at(), frame, 'a bar: a key in its drag moves it: ' + key)
    }
    await page.mouse.move(gx + 90, gy)
    await page.mouse.up()
    same([await at(), (await rows()).undo.length], [far, kept.undo.length + 1], 'a bar: keys in its drag')
    await page.keyboard.press('ControlOrMeta+z')
    same(await at(), start, 'a bar: keys in its drag, undone')
    // Taken out with the button still down. With Delete the drag is given up first: the bar comes back where it was.
    const bars = () => page.locator('#studio [data-kind="sound"] [data-hook="bar"]').count(), label = async () => (await rows()).undo.at(-1).label, count = kept.undo.length
    await hold(grip(0), grip(90))
    await page.keyboard.press('Delete')
    await drawn()
    await page.mouse.move(gx + 40, gy)
    await page.mouse.up()
    await drawn()
    same([await bars(), (await rows()).undo.length], [0, count + 1], 'a bar: Delete in its drag')
    assert.match(await label(), /^Đã gỡ .* khỏi clip$/)
    await page.keyboard.press('ControlOrMeta+z')
    same([await at(), (await rows()).undo.length], [start, count], 'a bar: Delete in its drag, undone')
    // By a program or another window: it is not written back. What the drag did is a step below that one.
    await hold(grip(0), grip(90))
    const half = await at()
    assert(half > start + 20)
    await run('sfx.unplace', await bar.getAttribute('data-bar'))
    await drawn()
    await page.mouse.move(gx + 40, gy)
    await page.mouse.up()
    await drawn()
    same([await bars(), (await rows()).undo.length], [0, count + 2], 'a bar: taken out by a program in its drag')
    await page.keyboard.press('ControlOrMeta+z')
    same(await at(), half)
    await page.keyboard.press('ControlOrMeta+z')
    same([await at(), (await rows()).undo.length], [start, count], 'a bar: taken out by a program in its drag, undone')

    // ---- a sound and an effect on a clip, taken out by a program while a slider of theirs is in the hand ----
    const goes = async (what, slider, to, cmd, placed) => {
      const [[id, was]] = await placed(), { length } = (await rows()).undo
      for (const [way, act] of Object.entries({ ...WAYS, 'let go': () => {} })) {
        await slider.scrollIntoViewIfNeeded()
        const share = await slider.evaluate((b) => (b.value - b.min) / (b.max - b.min))
        await hold(across(slider, share), across(slider, to))
        const [[, set]] = await placed()
        assert.notDeepEqual(set, was, `${what}, ${way}: the drag changed nothing`)
        await run(cmd, id)
        await drawn()
        await act(page)
        await page.mouse.move(5, 5)
        await page.mouse.up()
        await drawn()
        same([await placed(), (await rows()).undo.length], [[], length + 2], `${what}, taken out in the drag of its slider, then ${way}`)
        await v(() => window.__studio.history.undo())
        same(await placed(), [[id, set]], `${what}, ${way}: it comes back as the hand left it`)
        await v(() => window.__studio.history.undo())
        await drawn()
        same([await placed(), (await rows()).undo.length], [[[id, was]], length], `${what}, ${way}: undone`)
        if (!(await slider.isVisible())) await run(cmd === 'sfx.unplace' ? 'sfx.placed' : 'lib.placed', id), await drawn()
      }
      say('taken out in the drag of its slider:', what)
    }
    const laid = (kind) => () => v((kind) => Object.entries(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(`_${kind}_placements_v1`))) ?? '{}')), kind)
    const its = (hook) => page.locator(`#studio [data-hook="${hook}"] input[type="range"]`)
    await run('ws.show', 'sfx')
    await run('sfx.placed', await v(() => document.querySelector('#studio [data-kind="sound"] [data-bar]').dataset.bar))
    await its('sfx-loud').waitFor()
    await goes('how loud a sound is', its('sfx-loud'), 0.1, 'sfx.unplace', laid('sound'))
    await goes('when a sound plays', its('sfx-frame'), 0.9, 'sfx.unplace', laid('sound'))
    await run('ws.show', 'library')
    await page.waitForFunction(() => window.__studio.vfx.library()?.count() > 0)
    await v(() => window.__studio.vfx.library().pick('fireball'))
    const large = page.locator('#studio [data-hook="card-facts"]').getByRole('slider', { name: 'Tỉ lệ', exact: true })
    await large.waitFor()
    await wayBack('how large an effect is that is on no clip yet', { page, drawn, rows }, async () => across(large, await large.evaluate((b) => (b.value - b.min) / (b.max - b.min)))(), across(large, 0.9), () => large.inputValue())
    await run('lib.place')
    await its('placed-frame').waitFor()
    await goes('when an effect plays', its('placed-frame'), 0.9, 'lib.unplace', laid('effect'))
    await goes('how large an effect is', large, 0.9, 'lib.unplace', laid('effect'))
    await run('ws.show', 'animation')
    await v(() => window.__studio.ui.show('dock:timeline'))

    // ---- seek: under the picture, and over the ruler of the timeline ----
    for (const [name, what] of [['the scrub bar', '[data-hook="scrub"]'], ["the timeline's", '[data-act="lane-scrub"]']]) {
      const scrub = page.locator('#studio ' + what), second = async () => (await drawn(), v(() => window.__studio.tl.at().t / 18)), [, , sb] = await middle(scrub), sy = sb.y + Math.min(8, sb.height / 2), sx = (u) => sb.x + 8 + (sb.width - 16) * u
      assert.doesNotMatch((await scrub.getAttribute('title')) ?? '', /Shift/, `seek: ${name} promises a finer drag`)
      await page.keyboard.down('Shift')
      await page.mouse.move(sx(0.2), sy)
      await page.mouse.down()
      await page.mouse.move(sx(0.4), sy)
      await page.mouse.move(sx(0.6), sy)
      const went = await second()
      assert(Math.abs(went - 0.6) < 0.02, `seek: ${name} with Shift: ${went}`)
      await page.keyboard.up('Shift')
      await page.keyboard.press('Escape')
      same(await second(), went, `seek: Esc took ${name} away`)
      await page.mouse.move(sx(0.3), sy)
      assert(Math.abs((await second()) - 0.3) < 0.02, `seek: Esc ended the drag of ${name}`)
      await page.mouse.up()
    }
    say('seek')

    // ---- a test room: its sliders are the kit's, and leave no step ----
    await run('ws.show', 'library')
    await page.waitForFunction(() => window.__studio.vfx.library()?.count() > 0)
    await run('vfx.room.open', 'koi')
    const tuned = page.locator('#studio [data-cmd^="room."][type="range"]').first()
    await tuned.waitFor({ timeout: 60000 })
    const says = () => tuned.evaluate((b) => [b.value, b.parentElement.querySelector('output').textContent])
    const reach = await tuned.evaluate((b) => (b.value - b.min) / (b.max - b.min))
    await wayBack('a slider of a test room', line, across(tuned, reach), across(tuned, reach > 0.5 ? 0.1 : 0.9), says)
    await page.context().close()
  }

  // ---- way back: the handle in Tỉ lệ and its numbers, on the workshop's stand-in ----
  const work = await open('ws=animation&avatars=mock')
  {
    const { page, v, drawn, rows, run, hold } = work
    // In the middle of the pane: at its foot the step's buttons lie over a number that counts as in view.
    const across = (what, share) => async () => (await what.evaluate((n) => n.scrollIntoView({ block: 'center' })), work.across(what, share)())
    await v(async () => {
      await window.__studio.ui.show('panel:inspector')
      await window.__studio.ui.show('ws:charakuru')
    })
    await page.waitForFunction(() => window.__studio.avatar.state().loaded)
    await v(async () => {
      const a = window.__studio.avatar, b = a.state().characters.find((c) => c.name === 'Nhân vật mẫu B').id
      await window.__studio.ui.show('tab:step')
      const { request } = await a.api.requestJob(b, 'materials')
      await a.agent.begin(request.id)
      await a.agent.complete(request.id)
      await a.refresh()
      await window.__studio.commands.run('avatar.pick', b)
    })
    await page.waitForFunction(() => window.__studio.avatar.proportion.state().status === 'ready')
    await v(async () => {
      const a = window.__studio.avatar, patch = a.api.patchEarly
      await a.proportion.settled()
      window.__sent = []
      a.api.patchEarly = (...x) => (window.__sent.push(x), patch.apply(a.api, x))
    })
    await run('avatar.propSet', { part: 'head', key: 'y', value: 1.234 })
    await run('avatar.propSet', { part: 'head', key: 'z', value: 1 })
    await v(async () => (window.__studio.history.undo(), window.__studio.avatar.proportion.settled()))
    const state = () => v(() => { const s = window.__studio.avatar.proportion.state(); return [s.proportion, s.dims, s.gizmo.dragging, window.__sent.length, document.querySelector('#studio [data-ui="avatar-proportion"] [data-num="y"] input[type="number"]').value] })
    const hand = (dx, dy) => async () => { const h = await v(() => window.__studio.avatar.proportion.handles().z); return [h.x + dx, h.y + dy] }
    assert((await rows()).redo.length, 'the handle: nothing to redo')
    await wayBack('the handle in Tỉ lệ', work, hand(0, 0), hand(0, -40), state)
    const num = page.locator('#studio [data-num="y"] input[type="range"]')
    await wayBack('a number in Tỉ lệ', work, across(num, 0.51234), across(num, 0.9), state)
    const guide = page.locator('#studio [data-guide="opacity"] input[type="range"]')
    await wayBack('a number of the three-view image', work, across(guide, 0.4), across(guide, 0.8), () => v(() => [window.__studio.avatar.proportion.state().threeView, window.__sent.length]))
    // What is on the screen, and what the server has, which keeps the places of the parts: to a tenth of a millimetre. A number's
    // own row says the same.
    const kept = (key, what) => () => v(async ([key, what]) => {
      const { proportion, state, api } = window.__studio.avatar
      await proportion.settled()
      const server = await api.getEarly(state().chosen), row = document.querySelector(`#studio ${what} input[type="number"]`)
      const near = (_, v) => (typeof v === 'number' ? +v.toFixed(4) + 0 : v)
      return [proportion.state(), server].map((s) => [JSON.parse(JSON.stringify(s[key], near)), row.value])
    }, [key, what])
    // The messages of Ctrl+Z lie over the handle.
    await page.addStyleTag({ content: '[data-ui="toasts"] { display: none }' })
    const guided = '[data-guide="opacity"]', numbered = '[data-num="y"]'
    await undoIn('the handle in Tỉ lệ', work, hand(0, 0), hand(0, -40), kept('proportion', numbered))
    await undoIn('a number in Tỉ lệ', work, across(num, 0.51234), across(num, 0.9), kept('proportion', numbered))
    await undoIn('a number of the three-view image', work, across(guide, 0.4), across(guide, 0.8), kept('threeView', guided))
    const take = async (at, to) => {
      const [was] = await state()
      await hold(at, to)
      assert.notDeepEqual((await state())[0], was, 'the drag changed nothing')
    }
    const undo = async (n = 1) => {
      await v(async (n) => { for (let i = 0; i < n; i++) window.__studio.history.undo(); await window.__studio.avatar.proportion.settled() }, n)
      await drawn()
    }
    // Set by an agent meanwhile: that is what giving the drag up leaves or goes back to, and where the hand goes on and lets go it
    // is the hand's again, on the screen and on the server.
    for (const [name, at, to] of [['the handle', hand(0, 0), hand(0, -40)], ['its number', across(num, 0.51234), across(num, 0.9)]])
      for (const [on, up] of [[false, 'Esc'], [true, 'Esc'], [true, 'let go']]) {
        const count = (await rows()).undo.length
        await take(at, to)
        await run('avatar.propSet', { part: 'head', key: 'y', value: 7.5 })
        await drawn()
        const [x, y] = await to()
        if (on) await page.mouse.move(x + 5, y - 5)
        await drawn()
        if (up === 'Esc') await page.keyboard.press('Escape')
        await page.mouse.up()
        await drawn()
        const [there, server] = await kept('proportion', numbered)(), more = (await rows()).undo.length - count
        same([there, there[1] === '7.5', more], [server, up === 'Esc', up === 'Esc' ? 1 : 2], `${name}: set by an agent in its drag, ${on ? 'gone on with, ' : ''}${up}`)
        await undo(more)
      }
    // The keyboard stays where it was, in a row of numbers: its arrows do nothing meanwhile. Shift+P goes to the other part, and the
    // hand keeps the one it took.
    const inRow = [await state(), await rows()]
    for (const box of [num, page.locator('#studio [data-num="y"] input[type="number"]')]) {
      await box.focus()
      await take(hand(0, 0), hand(0, -40))
      for (const k of ['ArrowUp', 'ArrowDown']) await page.keyboard.press(k)
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await drawn()
      same([await state(), await rows()], inRow, 'the handle: an arrow key in its drag')
    }
    await page.evaluate(() => document.activeElement.blur())
    await take(hand(0, 0), hand(0, -40))
    // A key of the Studio's own commands too: this one goes to the step before.
    await page.keyboard.press('Shift+ArrowLeft')
    await drawn()
    assert(await num.isVisible(), 'the handle: Shift+ArrowLeft in its drag leaves the step')
    await page.keyboard.press('Escape')
    await page.mouse.up()
    // The other part, or the other view of the three-view image, is not chosen while a number of this one is in the hand.
    for (const [name, at, to, other, what] of [
      ['a number in Tỉ lệ', across(num, 0.5), across(num, 0.9), () => page.keyboard.press('Shift+P'), ['proportion', numbered]],
      ['a number of the three-view image', across(page.locator('#studio [data-guide="x"] input[type="range"]'), 0.5), across(page.locator('#studio [data-guide="x"] input[type="range"]'), 0.8), () => run('avatar.guideView', 'side'), ['threeView', '[data-guide="x"]']],
    ])
      for (const [up, own] of [['Esc', 0], ['Esc', 10], ['let go', 0], ['let go', 10], ['Ctrl+Z', 0]]) {
        for (const part of ['head', 'body']) await run('avatar.part', part), await run('avatar.propReset')
        await run('avatar.part', 'head')
        if (own) await run('avatar.propSet', { part: 'head', key: 'y', value: own }), await run('avatar.guideSet', { key: 'x', value: own })
        await drawn()
        const read = kept(...what), [was] = await read(), count = (await rows()).undo.length
        await hold(at, to)
        await other()
        const [far] = await read()
        assert.notDeepEqual(far, was, name + ': the drag changed nothing')
        if (up !== 'let go') await page.keyboard.press(up === 'Esc' ? 'Escape' : 'ControlOrMeta+z')
        await page.mouse.up()
        await drawn()
        const now = up === 'let go' ? far : was
        same([await read(), (await rows()).undo.length - count], [[now, now], +(up === 'let go')], `${name}: another one chosen in its drag, then ${up}`)
        if (up === 'let go') await undo()
      }
    const { bodyScale, bodyOff } = (await state())[0]
    await take(hand(0, 0), hand(0, -40))
    await page.keyboard.press('Shift+P')
    const [px, py] = await hand(0, 0)()
    await page.mouse.move(px, py - 50)
    await page.mouse.up()
    await drawn()
    const [moved] = await state()
    same([moved.bodyScale, moved.bodyOff], [bodyScale, bodyOff], 'the handle: Shift+P in its drag moves the other part')
    assert.notDeepEqual(moved.headOff, inRow[0][0].headOff)
    await run('avatar.part', 'head')
    await undo()
    // Another character in a drag: nothing of the one is written on the other.
    const c = await v(() => window.__studio.avatar.state().characters.find((c) => c.name === 'Nhân vật mẫu C').id), before = await state()
    const [hx, hy] = await hand(0, 0)()
    await page.mouse.move(hx, hy)
    await drawn()
    await page.mouse.down()
    await page.mouse.move(hx, hy - 30)
    assert.notDeepEqual((await state())[0], before[0])
    await run('avatar.pick', c)
    await drawn() // The panel is the other one's from the next picture on; let go before it, the drag is a change of the first.
    await page.mouse.up()
    await drawn()
    // (The other one, seen for the first time, keeps where its images lie.)
    same(await v((n) => window.__sent.slice(n).filter(([id, p]) => id !== window.__studio.avatar.state().chosen || p.proportion), before[3]), [], 'the handle: another character chosen in a drag')
    say('way back: the handle, its numbers')

    // ---- way back: how far the eyes turn, which is saved a moment after the last change: not while it is in the hand ----
    await run('avatar.step', 'expressions')
    await run('avatar.remake', { from: 'expressions', copy: false })
    await v(() => window.__studio.avatar.refresh())
    await page.waitForFunction(() => window.__studio.avatar.state().place === 'expressions' && window.__studio.avatar.late.state().facts?.gaze)
    await v(() => {
      const { api } = window.__studio.avatar, patch = api.patchGaze
      window.__turned = []
      api.patchGaze = (...x) => (window.__turned.push(x[1]), patch.apply(api, x))
    })
    const turn = page.locator('#studio [data-cmd="avatar.gazeRange"]'), eyes = () => v(() => [window.__studio.avatar.late.state().gazeScale, document.querySelector('#studio [data-cmd="avatar.gazeRange"]').value, window.__turned])
    // Clear of the step's action, which stands over the foot of the panel.
    const eye = (share) => async () => (await turn.evaluate((b) => b.scrollIntoView({ block: 'center' })), across(turn, share)())
    // Longer than the moment.
    const rest = () => page.waitForTimeout(700)
    same(await eyes(), [1, '100', []], 'the eyes: before')
    await wayBack('how far the eyes turn', work, eye(0.25), eye(0.75), eyes, rest)
    const looked = await rows()
    await hold(eye(0.25), eye(0.75))
    await rest()
    same(await eyes(), [2, '200', []], 'the eyes: saved while the slider is in the hand')
    await page.keyboard.press('Escape')
    await rest()
    same([await eyes(), await rows()], [[1, '100', []], looked], 'the eyes: saved, though the drag was given up')
    await page.mouse.up()
    await hold(eye(0.25), eye(0.75))
    await rest()
    await page.mouse.up()
    await rest()
    same([await eyes(), (await rows()).undo.length], [[2, '200', [2]], looked.undo.length + 1], 'the eyes: let go')
    say('the eyes')
    await page.context().close()
  }

  same(errors, [], 'page errors')
  console.log('studio-drags: passed')
} finally {
  await browser.close()
  await server.close()
}
