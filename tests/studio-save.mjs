// HU7: what is not in the project yet is said on the Project button, and Ctrl+S saves it (apps/studio/project/unsaved.ts,
// save.ts, ui/keymap.ts); and a saved model comes back out of it (model-file.ts). On harbour.
//   node tests/studio-save.mjs <buildDir> [mark|quiet|view|keys|assets|room|limit|windows|look|offline|download]
//   mark     a preset saved, an effect placed, a uniform held, a level moved: within 1.5 s the button has the dot and names
//            that part, and that part alone, with words in the rail and with icons only; an undo takes it away again;
//            Ctrl+S puts it out and says when the project was saved
//   quiet    the camera turned, a clip chosen and ten seconds of playing light nothing; one look takes under 1 ms, and nothing
//            is written to the page while nothing changes; a hidden page is not looked at
//   view     opened from an address on another view than the project's, the key saves that view, on the stage and in Assets;
//            opened on the project's own, or again with F5, there is nothing to save
//   keys     Ctrl+S and Cmd+S on the stage, in a text box, with a number half typed, in the middle of a drag, with the guide,
//            a note and Ctrl+K open save once, and the browser never gets the key; held down it saves once; with nothing to
//            save no request goes out; two presses while the store is slow save once; a note half written is said to be not
//            saved, and a box that saves when it is left (VRM details) is saved, once
//   assets   with Assets open it is that panel's save: a changed name and a waiting file go together, in the Studio and on the
//            project list; a question or a save that runs keeps the key; an undo from a message is no other window's save
//   room     a drawing in an effect room lights no mark, as no save can take it; the key names it, on the stage and in Assets
//   limit    presets over the limit are named, stay in this browser through a save, a reload and another window's save, and go
//            into the project once they are small enough, beside what the other window made: no save that leaves them out,
//            by the key or in Assets, gives that up or brings an older copy of it back. One that is small and
//            not saved yet stays through another save and a reload, also when the project has no such part yet
//   windows  two windows: different parts are joined and said, one part changed twice is asked about, Cancel keeps the edits
//   look     who may only look sees no mark, and Ctrl+S says why with no request
//   offline  a build with no store behind it: no mark, no error, Ctrl+S says that nothing answers
//   download the file of a saved model comes out byte for byte, the newest version and an older one, from Assets in the Studio
//            and on the project list and from Ctrl+K, named as it is called with the ending of what it holds, once; a guest
//            and a finished character have no such button; a file that is gone is said
// No page error anywhere.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'
import { clipGlb } from './lib/clip-glb.mjs'
import { inRoom } from './lib/vfx-room.mjs'

const outDir = buildDir('node tests/studio-save.mjs <buildDir> [mark|quiet|view|keys|assets|room|limit|windows|look|offline|download]', true)
const parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
const tmp = temporary('studio-save-').path
process.env.AAA_HOME = join(tmp, 'store')
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14341, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const editor = `${base}__studio/projects/${installed}/editor`
const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
const say = (...a) => console.log('[studio-save]', ...a)
const same = assert.deepEqual
const stored = async () => (await fetch(editor, { headers })).json()
/** The project saved by a program, as another browser would. */
async function saveElsewhere(change, { to = editor, upload } = {}) {
  const doc = await (await fetch(to, { headers })).json()
  const { cues, presets, shaders, prism, ...state } = doc.state
  change(state)
  const r = await fetch(to, { method: 'POST', headers, body: JSON.stringify({ action: 'save', base: doc.revision, state, upload }) })
  assert.equal(r.status, 200, await r.clone().text())
}
const errors = []
const browser = await launch()

/** A browser of its own on the project; `before` prepares the page, `at` is another address. */
async function visit({ query = '?item=keeper', before, context, at = demoURL(base + 'studio' + query) } = {}) {
  const ctx = context ?? (await browser.newContext({ viewport: { width: 1700, height: 900 }, serviceWorkers: 'block' }))
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  // Heard before the Studio hears it: whether the browser would have got the key.
  await page.addInitScript(() => {
    window.pressed = []
    addEventListener('keydown', (e) => (e.ctrlKey || e.metaKey) && e.code === 'KeyS' && setTimeout(() => window.pressed.push(e.defaultPrevented)), true)
  })
  const saves = []
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/editor') && r.postData()?.includes('"action":"save"') && saves.push(r))
  await before?.(page)
  await page.goto(at)
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 120000 })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a).then(() => {}), [id, args])
  /** What the Project button says: the parts named, or '' without the dot. */
  const mark = () =>
    v(() => {
      const b = document.querySelector('#studio [data-ui="rail"] [data-cmd="project.edit"]'), dot = b.querySelector('[data-hook="unsaved"]')
      const named = /, chưa lưu: (.*)$/.exec(b.getAttribute('aria-label'))?.[1] ?? ''
      const box = dot?.checkVisibility() && dot.getBoundingClientRect()
      if (!!box !== !!named) return `the dot and the words disagree: ${!!box} "${named}"`
      if (named && !b.title.includes('Chưa lưu: ' + named)) return 'the tooltip does not say it: ' + b.title
      return named && (box.width < 6 ? 'the dot is ' + box.width + ' px' : named)
    })
  /** Until the mark says `words`, in ms from now. */
  async function lit(words, why, most = 4000) {
    const from = Date.now()
    let last
    while ((last = await mark()) !== words) {
      if (Date.now() - from > most) assert.equal(last, words, why)
      await page.waitForTimeout(40)
    }
    return Date.now() - from
  }
  /** The messages, with the keys named as on a computer that is no Mac. */
  const toasts = () => v(() => [...document.querySelectorAll('[data-ui="toasts"] > *')].map((t) => t.textContent.replaceAll('⌘', 'Ctrl+')))
  /** Press the key; what was sent for it once all is quiet: the number of saves, whether the browser got it, the last message. */
  async function press(key = 'Control+s', times = 1) {
    const was = saves.length
    await v(() => (window.pressed = []))
    for (let i = 0; i < times; i++) await page.keyboard.press(key)
    await page.waitForTimeout(700)
    return { saves: saves.length - was, kept: await v(() => window.pressed.every(Boolean) && window.pressed.length), told: (await toasts()).at(-1) ?? '' }
  }
  const el = (name) => page.locator(`[data-dialog="project"] [data-${name}]`)
  const status = () => el('status').textContent()
  const check = (words) =>
    page.waitForFunction((w) => document.querySelector('[data-dialog="project"] [data-status]')?.textContent.includes(w), words).catch(async () => assert.fail(`"${words}" expected, got "${await status()}"`))
  /** A level of the SFX library moved, or the box's own text for a level half typed. */
  async function level(to, enter = true) {
    await v(() => window.__studio.ui.show('ws:sfx'))
    await page.locator('#studio [data-sfx="slot:clang"]').click()
    const box = page.locator('#studio [data-hook="sfx-level"] input[type="number"]')
    await box.waitFor()
    await box.fill(String(to))
    if (enter) await box.press('Enter')
    return box
  }
  return { ctx, page, v, run, mark, lit, toasts, press, saves, el, status, check, level }
}
const HELD = 'Giá trị shader đang giữ', LEVELS = 'Mức âm thanh dự án', PRESETS = 'Preset Kỹ năng VFX', PLACED = 'Hiệu ứng đặt trên nhân vật', SHADERS = 'Preset Shader'
const ONCE = { saves: 1, kept: 1, told: 'Đã lưu' }, NOTHING = { saves: 0, kept: 1, told: 'Dự án không có gì mới để lưu' }

try {
  if (wants('mark')) {
    const { ctx, page, v, run, mark, lit, press, level } = await visit({ query: '?item=crane&ws=vfx' })
    const took = {}
    same(await mark(), '', 'a project just opened')
    // A preset of the Skill tab.
    await v(async () => {
      await window.__studio.ui.show('tab:skill')
      await window.__studio.fx('drop')
    })
    await page.waitForFunction(() => !!window.__studio.skill?.current())
    await v(() => window.__studio.skill.save('mark'))
    took.preset = await lit(PRESETS, 'a preset saved')
    same(await press(), ONCE)
    await lit('', 'saved')
    assert.match(await v(() => document.querySelector('#studio [data-ui="rail"] [data-cmd="project.edit"]').title), /\nLưu lần cuối: .*\d/, 'when it was saved last')
    // A uniform held in the Shader tab: named, though it is part of the view.
    await v(() => window.__studio.ui.show('tab:shader'))
    await v(() => {
      const { shader } = window.__studio
      const m = shader.scan().find((e) => e.uniforms.some((u) => u.kind === 'number'))
      const u = m.uniforms.find((x) => x.kind === 'number')
      shader.hold(m.key, u.name, u.value + 0.25)
    })
    took.uniform = await lit(HELD, 'a uniform held')
    await run('history.undo')
    await lit('', 'given back')
    await run('history.redo')
    await lit(HELD, 'held again')
    same(await press(), ONCE)
    await lit('', 'the held value is saved with the view')
    await run('shader.releaseAll')
    // An effect placed on a clip.
    await v(() => window.__studio.choose('keeper'))
    await v(async () => {
      await window.__studio.ui.show('ws:library')
      while (!window.__studio.vfx.library()?.count()) await new Promise((r) => setTimeout(r, 50))
    })
    await run('lib.pick', 'fireball')
    await run('lib.place')
    took.effect = await lit(PLACED, 'an effect placed')
    // With icons only the dot shows as well, and the words are the button's name.
    await run('rail.labels')
    same(await page.locator('#studio [data-ui="rail"] [data-cmd="project.edit"] [data-hook="rail-label"]').isVisible(), false)
    same(await mark(), PLACED, 'with icons only')
    await run('rail.labels')
    // A level: two parts are named together, and Ctrl+Z takes the second one off.
    await level(140)
    took.level = await lit(`${PLACED}, ${LEVELS}`, 'a level moved')
    await run('history.undo')
    await lit(PLACED, 'the level taken back')
    await run('history.redo')
    await lit(`${PLACED}, ${LEVELS}`)
    same(await press(), ONCE)
    await lit('', 'all of it saved')
    const { state } = await stored()
    same([Object.keys(JSON.parse(state.presets)), state.cues, Object.keys(JSON.parse(state.extensions['vfx.placed'].data)).length], [['mark'], { clang: 1.4 }, 1], 'what is in the project')
    for (const [what, ms] of Object.entries(took)) assert.ok(ms < 1500, `${what}: the mark came after ${ms} ms`)
    say('mark: named after', took, 'ms')
    await ctx.close()
  }

  if (wants('quiet')) {
    const { ctx, page, v, run, mark, lit, press } = await visit({
      query: '?item=keeper&ws=animation',
      // How long each timer of a second keeps the page: the look is one of them, and what it starts runs right after it.
      before: (p) => p.addInitScript(() => {
        window.seconds = []
        const later = window.setTimeout, after = new MessageChannel()
        let from = 0
        after.port1.onmessage = () => window.seconds.push(performance.now() - from)
        window.setTimeout = (fn, ms, ...args) => later(ms === 1000 && typeof fn === 'function' ? () => ((from = performance.now()), after.port2.postMessage(0), fn()) : fn, ms, ...args)
      }),
    })
    const seen = []
    const watch = async (what, ms = 1500) => {
      for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(100)) {
        const now = await mark()
        if (now) seen.push(what + ': ' + now)
      }
    }
    const box = await page.locator('canvas[data-ready]').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    await watch('the camera turned')
    await run('camera.spin')
    await watch('it goes round by itself')
    await run('camera.spin')
    await v(() => window.__studio.tl.pick(window.__studio.tl.list()[3].name))
    await watch('a clip chosen')
    await v(() => window.__studio.tl.stop(false))
    await watch('ten seconds of playing', 10000)
    await v(() => window.__studio.ui.show('ws:character'))
    await watch('another workspace')
    same(seen, [])
    // The mark is for work. The key saves the view alone too, as closing the project would ask about it.
    same(await press(), ONCE, 'the view alone')
    same(await press(), NOTHING, 'and once')
    // Nothing changes: nothing is written to the page. The clip stands still for it; the frame rate has a number of its own.
    await v(() => window.__studio.ui.show('ws:animation'))
    await page.waitForTimeout(1000)
    await v(() => window.__studio.tl.stop(true))
    await page.waitForTimeout(4500) // the messages have gone
    await v(() => (window.seconds.length = 0))
    await v(() => {
      window.wrote = []
      new MutationObserver((list) => list.forEach((m) => {
        const at = m.target.nodeType === 1 ? m.target : m.target.parentElement
        if (at?.id !== 'fps') window.wrote.push(`${m.type} ${m.attributeName ?? ''} in ${at?.closest('[data-ui]')?.dataset.ui}: ${at?.outerHTML.slice(0, 120)}`)
      })).observe(document.querySelector('#studio'), { subtree: true, childList: true, attributes: true, characterData: true })
    })
    await page.waitForTimeout(6500)
    same([...new Set(await v(() => window.wrote))], [], 'written to the page while nothing changed')
    const took = (await v(() => window.seconds)).sort((a, b) => a - b)
    assert.ok(took.length >= 5, 'nobody looked once a second: ' + took)
    const middle = took[took.length >> 1]
    assert.ok(middle < 1, `a look takes ${middle} ms`)
    // Hidden, the page is not looked at; it is as soon as it shows again.
    const hide = (state) => v((state) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
    }, state)
    await hide('hidden')
    await v(() => window.__studio.shader.save('hidden'))
    await page.waitForTimeout(2500)
    same(await mark(), '', 'a hidden page was looked at')
    await hide('visible')
    assert.ok((await lit(SHADERS, 'shown again')) < 700)
    await press()
    say(`quiet: ${took.length} looks in 6.5 s, ${middle.toFixed(2)} ms each (at most ${took.at(-1).toFixed(2)})`)
    await ctx.close()
  }

  if (wants('view')) {
    const shown = async () => JSON.parse((await stored()).state.view || '{}')
    const first = await visit()
    await first.press()
    same([(await shown()).item, await first.press()], ['keeper', NOTHING])
    await first.ctx.close()
    // An address asks for another view: no work, so no mark, and the project does not have it yet.
    const other = await visit({ query: '?item=crane&ws=animation&cam=0.5,0.1,1.2' })
    await other.page.waitForTimeout(1500)
    same([await other.mark(), await other.press()], ['', ONCE], 'opened on another view than the project’s')
    const { item, ws, cam } = await shown()
    same([item, ws, cam, await other.press()], ['crane', 'animation', [0.5, 0.1, 1.2], NOTHING])
    await other.ctx.close()
    // HU5: clay, the wireframe and the weights are a way to look for now. They are no work, a save leaves them out, and the
    // project opens in Original, also when another program wrote one into its view.
    const clay = await visit()
    await clay.press()
    const looks = async (p) => p.v(() => window.__studio.rig.ready().then(() => window.__studio.rig.mode()))
    for (const mode of ['weight', 'clay']) {
      await clay.run('rig.mode', mode)
      same([await looks(clay), await clay.mark(), await clay.press()], [mode, '', NOTHING], mode + ' is something to save')
    }
    await clay.run('camera.shot', 'back')
    await clay.page.waitForTimeout(800)
    same([await clay.press(), (await shown()).shot, 'mode' in (await shown()), 'bone' in (await shown())], [ONCE, 'back', false, false], 'a project saved in clay')
    await clay.ctx.close()
    for (const written of [undefined, 'clay']) {
      if (written) await saveElsewhere((s) => (s.view = JSON.stringify({ ...JSON.parse(s.view), mode: written })))
      const again = await visit({ query: '' })
      same([await looks(again), await again.v(() => window.__studio.rig.added()), await again.v(() => window.__studio.state().shot), await again.mark()], ['base', 0, 'back', ''], 'opened again, with the mode ' + written)
      await again.ctx.close()
    }
    // In Assets it is the button.
    const assets = await visit()
    await assets.run('project.edit')
    await assets.el('note').waitFor()
    same([(await assets.press()).saves, (await shown()).item], [1, 'keeper'], 'the same in Assets')
    same([(await assets.press()).saves, await assets.status()], [0, NOTHING.told])
    // On the project's own view nothing is sent, whatever that is.
    await assets.el('done').click()
    for (const [what, go] of [
      ['a clip at a frame, on the dark ground', async () => {
        await assets.v(async () => {
          const { tl, ui } = window.__studio
          await ui.show('ws:animation')
          await tl.pick(tl.list()[1].name)
          tl.stop(true)
          tl.seek(0.4167)
        })
        await assets.run('arena.ground')
      }],
      ['a picture moved by hand', async () => {
        const { page } = assets, b = await page.locator('canvas[data-ready]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2
        await page.mouse.move(x, y)
        await page.keyboard.down('Shift')
        await page.mouse.down()
        await page.mouse.move(x + 77, y + 31, { steps: 3 })
        await page.mouse.up()
        await page.keyboard.up('Shift')
      }],
      ['an effect room', async () => {
        await assets.v(() => window.__studio.ui.show('ws:library'))
        await assets.v(() => window.__studio.vfx.open('brush'))
      }],
      ['the sounds', () => assets.v(() => window.__studio.ui.show('ws:sfx'))],
    ]) {
      await go()
      await assets.page.waitForTimeout(500)
      same(await assets.press(), ONCE, what)
      const again = await visit({ query: '' })
      same(await again.press(), NOTHING, 'opened again on ' + what)
      await again.ctx.close()
      // F5: from the address, which keeps three decimals of a number.
      await assets.page.reload()
      await assets.v(async () => {
        while (!window.__studio?.ready) await new Promise((r) => setTimeout(r, 50))
        await window.__studio.ready
      })
      same(await assets.press(), NOTHING, 'after F5 on ' + what)
    }
    say('view')
    await assets.ctx.close()
  }

  if (wants('keys')) {
    let slow = 0, down = false
    const { ctx, page, v, run, mark, lit, press, toasts, saves, level } = await visit({
      before: (p) => p.route('**/editor', async (route) => {
        if (route.request().method() !== 'POST') return route.continue()
        if (down) return route.abort()
        if (slow) await new Promise((r) => setTimeout(r, slow))
        return route.continue()
      }),
    })
    let n = 0
    /** Something new to save, made without touching what has the focus. */
    const more = async () => {
      await v((name) => window.__studio.shader.save(name), 'k' + ++n)
      await lit(SHADERS, 'a new preset')
    }
    const kept = async () => Object.keys(JSON.parse((await stored()).state.shaders)).filter((k) => /^k\d/.test(k)).length
    await press() // the view this address opened on
    same(await press(), NOTHING, 'a project just opened')
    for (const key of ['Control+s', 'Meta+s']) {
      await more()
      same(await press(key), ONCE, key + ' on the stage')
      await lit('')
    }
    // Text boxes: the tree's search, and a note being written, which stays as it is.
    const search = page.locator('#studio [data-ui="browser"] input[type="search"]:visible').first()
    await search.fill('ke')
    await more()
    same(await press(), ONCE, 'in a search box')
    same([await search.inputValue(), await search.evaluate((e) => e === document.activeElement)], ['ke', true])
    await search.fill('')
    await search.blur()
    await page.keyboard.press('n')
    const note = page.locator('textarea:focus')
    same(await press(), NOTHING, 'a note with no word yet')
    await note.fill('chưa xong')
    const noted = 'Chưa lưu: Ghi chú đang viết (Ctrl+Enter để lưu)'
    await more()
    same(await press(), { ...ONCE, told: 'Đã lưu. ' + noted }, 'while a note is written')
    same(await press(), { ...NOTHING, told: noted }, 'with nothing but the note')
    /** Whether a reload or a closed tab would ask first. */
    const asks = () => v(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })))
    same([await note.inputValue(), await mark(), await asks()], ['chưa xong', '', true])
    await note.fill('')
    await page.keyboard.press('Escape')
    await note.waitFor({ state: 'detached' })
    same([await press(), await asks()], [NOTHING, false], 'the note is gone')
    // Over the guide, the search of commands and a dialog; each stays open.
    for (const [what, open, shown] of [
      ['the guide', () => run('guide.toggle'), '[data-dialog="guide"]'],
      ['Ctrl+K', () => page.keyboard.press('Control+k'), '[data-dialog="palette"]'],
      ['a dialog', () => run('agent.ask'), '[data-dialog="ask"]'],
    ]) {
      await open()
      const there = page.locator(shown).first()
      await there.waitFor()
      await more()
      same(await press(), ONCE, 'with ' + what + ' open')
      assert.ok(await there.isVisible(), what + ' closed')
      await page.keyboard.press('Escape')
      await there.waitFor({ state: 'hidden' })
    }
    // A number half typed counts, as when its box is left.
    const number = await level(100)
    await number.selectText()
    await page.keyboard.type('77')
    same(await press(), ONCE, 'a number half typed')
    same([(await stored()).state.cues, await number.evaluate((e) => e === document.activeElement)], [{ clang: 0.77 }, true])
    // In the middle of a drag: what the slider says at that moment. The drag goes on, is not saved, and is one step.
    const slide = await page.locator('#studio [data-hook="sfx-level"] input[type="range"]').boundingBox()
    const at = (x) => page.mouse.move(slide.x + slide.width * x, slide.y + slide.height / 2)
    await at(0.385)
    await page.mouse.down()
    await at(0.5)
    await at(0.6)
    const then = Number(await number.inputValue())
    same(await press(), ONCE, 'in the middle of a drag')
    same((await stored()).state.cues.clang, then / 100)
    await lit('')
    await at(0.9)
    await lit(LEVELS, 'the drag went on')
    await page.mouse.up()
    assert.ok(Number(await number.inputValue()) > then)
    await number.blur()
    await run('history.undo')
    same(await number.inputValue(), '77', 'the whole drag is one step')
    same(await press(), ONCE)
    // So too in the drag of a bar of the timeline: the key that comes up again ends no step.
    await v(() => {
      window.__studio.tl.pick('HBR_ROUND')
      window.__studio.tl.stop(true)
      window.__studio.tl.seek(5)
    })
    await run('sfx.place')
    await run('ws.show', 'animation')
    await v(() => window.__studio.ui.show('dock:timeline'))
    const bar = page.locator('#studio [data-kind="sound"] [data-hook="bar"]')
    await bar.waitFor()
    /** The frame it begins at, once it is drawn. */
    const begins = async () => (await page.waitForTimeout(100), Number(await bar.getAttribute('aria-valuenow')))
    const from = await begins(), grip = await bar.boundingBox()
    const pull = (by) => page.mouse.move(grip.x + 5 + by, grip.y + grip.height / 2)
    await pull(0)
    await page.mouse.down()
    await pull(20)
    await pull(40)
    same(await press(), ONCE, "in the middle of a bar's drag")
    await pull(90)
    await page.mouse.up()
    assert.ok((await begins()) > from + 10)
    await run('history.undo')
    same(await begins(), from, "a bar's whole drag is one step")
    await run('sfx.unplace', await bar.getAttribute('data-bar'))
    await run('ws.show', 'sfx')
    same(await press(), ONCE)
    // Held down, the browser asks again and again: saved once, and it gets none of them.
    await more()
    await v(() => (window.pressed = []))
    const before = saves.length
    await page.keyboard.down('Control')
    for (let i = 0; i < 6; i++) await page.keyboard.down('s')
    await page.keyboard.up('s')
    await page.keyboard.up('Control')
    await page.waitForTimeout(700)
    same([saves.length - before, await v(() => window.pressed)], [1, Array(6).fill(true)], 'held down')
    // The letter counts as the keyboard writes it, as for the browser; Ctrl+Shift+S is another key.
    const other = (o) => v((o) => !dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, bubbles: true, cancelable: true, ...o })), o)
    same([await other({ key: 's', code: 'Semicolon' }), await other({ key: 'о', code: 'KeyS' }), await other({ key: 'o', code: 'KeyS' }), await other({ key: 'S', code: 'KeyS', shiftKey: true })], [true, true, false, false], 'another keyboard')
    await page.waitForTimeout(500)
    // Pressed twice while the store is slow: once. Something new in between is saved after it.
    slow = 500
    await more()
    same((await press('Control+s', 2)).saves, 1, 'twice while it saves')
    await page.waitForTimeout(700)
    await lit('')
    await more()
    await page.keyboard.press('Control+s')
    await page.waitForTimeout(100)
    await v(() => window.__studio.shader.save('k-later'))
    await page.keyboard.press('Control+s')
    // Two saves, one after the other, each slower by half a second a request: on a busy computer that took eight seconds.
    await lit('', 'what was changed while it saved', 20000)
    assert.ok(JSON.parse((await stored()).state.shaders)['k-later'])
    slow = 0
    // The store is away: said, the mark stays, and the next press saves.
    down = true
    await more()
    const failed = await press()
    same([failed.saves, failed.kept, /Chưa kết nối/.test(failed.told)], [1, 1, true], failed.told)
    await lit(SHADERS)
    down = false
    same(await press(), ONCE)
    same(await kept(), n, 'every one of them is in the project')
    same((await toasts()).filter((t) => /Có lỗi|Lỗi/.test(t)), [])
    say('keys')
    await ctx.close()

    // A box that saves when it is left, in the workshop: the key takes what is typed in it, as Tab would, and that is one step.
    const its = `${base}studio-api/v1/projects/${installed}/avatars`
    const { id } = await (await fetch(its, { method: 'POST', headers, body: JSON.stringify({ name: 'Người thử' }) })).json()
    const author = async () => (await (await fetch(`${its}/${id}`)).json()).info.author
    const shop = await visit({ query: '?ws=charakuru' }), sent = []
    shop.page.on('request', (r) => r.method() === 'PATCH' && sent.push(r.postDataJSON()))
    await shop.run('avatar.pick', id)
    await shop.v(() => window.__studio.ui.show('tab:vrm'))
    const words = shop.page.locator('#studio [data-info="author"]')
    await words.click()
    await shop.press()
    same([await shop.press(), sent], [NOTHING, []], 'a box nobody typed in')
    await words.fill('Vesper')
    same([await shop.press(), await author(), sent], [NOTHING, 'Vesper', [{ author: 'Vesper' }]], 'a box that saves when it is left')
    same([await words.inputValue(), await words.evaluate((e) => e === document.activeElement)], ['Vesper', true])
    await shop.page.keyboard.press('Tab')
    await shop.page.waitForTimeout(300)
    same(sent.length, 1, 'left after that')
    await shop.run('history.undo')
    await shop.page.waitForTimeout(300)
    same(await author(), '')
    await shop.ctx.close()
    say('keys: a box of the workshop')

    // Before the Studio is there the browser does not get the key either.
    const early = await browser.newPage()
    await early.addInitScript(() => {
      window.pressed = []
      addEventListener('keydown', (e) => setTimeout(() => window.pressed.push(e.key + e.defaultPrevented)), true)
    })
    await early.route('**/*.glb', () => {}) // the character never comes
    await early.goto(demoURL(base + 'studio'))
    await early.locator('[data-hook="boot-view"]').waitFor()
    for (const key of ['Control+s', 'Meta+s', 's']) await early.keyboard.press(key)
    await early.waitForTimeout(200)
    same((await early.evaluate(() => window.pressed)).filter((k) => /^s/.test(k)), ['strue', 'strue', 'sfalse'], 'while the page loads')
    await early.close()
    say('keys: while the page loads')
  }

  if (wants('assets')) {
    let slow = 0
    const { ctx, page, v, run, press, el, status, check, level, saves } = await visit({
      before: (p) => p.route('**/editor', async (route) => {
        if (slow && route.request().method() === 'POST' && route.request().postData().includes('"save"')) await new Promise((r) => setTimeout(r, slow))
        return route.continue()
      }),
    })
    const file = { name: 'Phao.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb({ fps: 30 })) }
    await press() // the view this address opened on
    await run('project.edit')
    await el('note').waitFor()
    same([(await press()).saves, await status()], [0, NOTHING.told], 'nothing to save')
    await page.locator('[data-asset]').first().click()
    const asset = await page.locator('[data-asset][aria-selected="true"]').getAttribute('data-asset')
    await el('file').setInputFiles(file)
    await el('name').fill('Tên mới')
    const both = await press()
    same([both.saves, both.kept], [1, 1], 'a changed name and a waiting file')
    await check('Đã lưu')
    let { state } = await stored()
    same([state.labels[asset], state.models.map((m) => m.label)], ['Tên mới', ['Phao.glb']])
    // A question at its foot waits for its answer.
    await page.click('[data-dialog="project"] details:has([data-reset]) > summary')
    await el('reset').click()
    const question = await status()
    same([(await press()).saves, await status(), await el('proceed').isVisible()], [0, question, true], 'over a question')
    await el('stay').click()
    await el('done').click()
    // A save that was on its way as the panel opened is this window's own, and so is one from a message.
    await level(60)
    slow = 1500
    await page.keyboard.press('Control+s')
    await run('project.edit')
    await el('note').waitFor()
    const told = []
    for (const end = Date.now() + 2500; Date.now() < end; await page.waitForTimeout(50)) told.push(await status())
    same(told.filter((t) => t.includes('cửa sổ khác')), [], 'its own save is told as another window’s')
    same((await stored()).state.cues, { clang: 0.6 })
    slow = 0
    await el('note').fill('đang viết')
    same((await press()).saves, 1)
    await check('Đã lưu')
    await el('done').click()
    same(saves.length, 4)

    // What an agent changed, taken back from the message over the panel: this window did it, no other one.
    const { LocalStore } = await import('../apps/api/local.ts'), { start } = await import('../apps/api/server.ts'), { keyPath } = await import('../apps/api/client.ts')
    const store = await LocalStore.open(), api = await start(store, [installed], 0)
    process.env.AAA_PORT = String(api.address().port) // the Studio's own server asks it from now on
    try {
      const may = await fetch(editor, { method: 'POST', headers, body: JSON.stringify({ action: 'agents', may: 'edit' }) })
      assert.equal(may.status, 200, await may.clone().text())
      const r = await fetch(`http://127.0.0.1:${api.address().port}/studio-api/v1/projects/${installed}/changes`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + readFileSync(keyPath('agent', installed, process.env.AAA_HOME), 'utf8'), 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(), 'X-Studio-By': 'Codex' },
        body: JSON.stringify({ changes: [{ change: 'note', text: 'Agent viết' }] }),
      })
      assert.equal(r.status, 200, await r.clone().text())
      const message = page.locator('[data-ui="toasts"] > *', { hasText: 'Codex vừa đổi dự án' })
      await message.waitFor()
      await run('project.edit')
      await el('note').waitFor()
      assert.match(await el('note').inputValue(), /Agent viết/)
      await message.getByRole('button', { name: 'Hoàn tác' }).click()
      const heard = []
      for (const end = Date.now() + 2000; Date.now() < end; await page.waitForTimeout(50)) heard.push(await status())
      same([heard.filter((t) => t.includes('cửa sổ khác')), await el('note').inputValue()], [[], 'đang viết'], 'its own undo is told as another window’s')
    } finally {
      delete process.env.AAA_PORT
      api.closeAllConnections()
      await new Promise((ok) => api.close(ok))
      await store.close()
    }
    await ctx.close()

    // The same panel on the project list, where nothing else of the Studio is.
    const list = await browser.newContext({ viewport: { width: 1366, height: 768 } }), home = await list.newPage(), sent = []
    home.on('pageerror', (e) => errors.push(e.message))
    home.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/editor') && r.postData().includes('"save"') && sent.push(r))
    await home.goto(base + 'studio')
    await home.click('#manage-project')
    await home.locator('[data-dialog="project"] [data-note]').fill('từ danh sách')
    await home.evaluate(() => addEventListener('keydown', (e) => (window.gone = true)))
    await home.keyboard.press('Control+s')
    await home.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-status]').textContent === 'Đã lưu')
    same([sent.length, (await stored()).state.note, await home.evaluate(() => !!window.gone)], [1, 'từ danh sách', false], 'on the list of projects')
    await list.close()
    say('assets')
  }

  if (wants('room')) {
    const { ctx, page, v, run, mark, lit, press, el, status } = await visit({ query: '?item=keeper&ws=library' })
    await v(() => window.__studio.vfx.open('brush'))
    await v(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    await press()
    same(await press(), NOTHING, 'a room with nothing drawn')
    await inRoom(page).stroke(0.3, 0.12, 0.9, 0.12)
    await page.waitForFunction(() => window.__studio.vfx.pad().changes > 0)
    await page.waitForTimeout(2500)
    same(await mark(), '', 'a mark for what no save can take')
    const drawn = 'Chưa lưu: Hình vẽ ở Nét chém (giữ lại bằng Xuất PNG)'
    same(await press(), { ...NOTHING, told: drawn }, 'a drawing alone')
    await run('project.edit')
    await el('note').waitFor()
    same([(await press()).saves, await status()], [0, drawn], 'a drawing alone, in Assets')
    await el('note').fill('có hình vẽ')
    same([(await press()).saves, await status()], [1, drawn], 'the note is saved, the drawing is not')
    await el('done').click()
    await v(() => window.__studio.shader.save('room'))
    await lit(SHADERS, 'a preset beside a drawing')
    same(await press(), { ...ONCE, told: 'Đã lưu. ' + drawn })
    await lit('')
    say('room')
    await ctx.close()
  }

  // A project of its own, so its first save is one that leaves the part out. A new project has the first of these parts, empty,
  // and not the second.
  for (const [part, kept, name] of wants('limit') ? [['shader.presets', 'studio_shader_presets_v1', SHADERS], ['motion.meant', 'vesper_studio_motion_meant_v1', 'Những chỗ soát lỗi đã đánh dấu là cố ý']] : []) {
    const { id } = await (await fetch(base + '__studio/projects', { method: 'POST', headers, body: JSON.stringify({ name: 'Nhiều preset' }) })).json()
    const at = `${base}editor.html?project=${id}`, to = `${base}__studio/projects/${id}/editor`
    let meanwhile
    const { ctx, page, v, run, lit, press, mark, el, status } = await visit({
      at,
      before: (p) => p.route('**/editor', async (route) => {
        if (route.request().postData()?.includes('"save"')) await meanwhile?.()
        meanwhile = undefined
        return route.continue()
      }),
    })
    const key = `${id}:${kept}`
    const here = (p = page) => p.evaluate((k) => Object.keys(JSON.parse(localStorage.getItem(k) ?? '{}')).sort(), key)
    const there = async () => Object.keys(JSON.parse((await (await fetch(to, { headers })).json()).state.extensions[part]?.data || '{}')).sort()
    same(part in (await (await fetch(to, { headers })).json()).state.extensions, part === 'shader.presets')
    // Not saved yet: a save elsewhere that has nothing of it leaves it here, and so does a reload.
    await v((k) => localStorage.setItem(k, JSON.stringify({ mới: {} })), key)
    await lit(name, 'not saved yet')
    await saveElsewhere((s) => (s.note = 'từ nơi khác'), { to })
    await page.waitForTimeout(1500)
    same([await here(), await mark()], [['mới'], name], 'another window saved something else')
    const opened = await visit({ at, context: ctx })
    same(await here(opened.page), ['mới'], 'and the page was opened again')
    await opened.page.close()
    const big = () => v((k) => localStorage.setItem(k, JSON.stringify({ lớn: { x: 'a'.repeat(510000) } })), key)
    await big()
    await lit(name, 'over the limit')
    // Made small enough while a save that leaves it out is on its way: it is here, and still to be saved.
    meanwhile = () => v((k) => localStorage.setItem(k, JSON.stringify({ nhỏ: {} })), key)
    same([(await press()).saves, await here(), await mark()], [1, ['nhỏ'], name], 'small enough during a save')
    await big()
    const refused = `Đã lưu. ${name} vượt hạn mức 500 nghìn ký tự`
    for (const what of ['the first save', 'the next one']) {
      const { saves, told } = await press()
      same([saves, told.startsWith(refused), await here(), await there(), await mark()], [1, true, ['lớn'], [], name], what + ': ' + told)
    }
    // Assets says the same as the mark, and closing the project asks about them.
    await run('project.edit')
    await el('note').waitFor()
    same(await status(), 'Chưa lưu: ' + name)
    await el('home').click()
    same(await status(), `Bạn có thay đổi chưa lưu: ${name}.`)
    await el('cancel').click()
    await el('done').click()
    // One of another window comes in later: what is here stays, and nothing of the other's is lost once this one fits.
    await saveElsewhere((s) => (s.extensions[part] = { version: 1, data: JSON.stringify({ kia: {}, cũ: {} }) }), { to })
    await page.waitForTimeout(1500)
    same([await here(), await mark()], [['lớn'], name], 'another window saved')
    // Left out of the next saves too, of the key and of Assets: the other's stays the other's, also when it changes meanwhile.
    same([(await press()).saves, await there()], [1, ['cũ', 'kia']], 'left out once more')
    await run('project.edit')
    await el('note').fill('bên cạnh')
    await saveElsewhere((s) => (s.extensions[part].data = JSON.stringify({ kia: { n: 2 } })), { to })
    await page.waitForTimeout(1500)
    same([(await press()).saves, await there(), await here()], [1, ['kia'], ['lớn']], 'left out in Assets: ' + (await status()))
    await el('done').click()
    const again = await visit({ at, context: ctx })
    same([await here(again.page), await again.lit(name, 'after a reload') < 4000], [['lớn'], true])
    // Made small enough, and the page is opened again before a save: joined with the other's, and still to be saved.
    await again.v((k) => localStorage.setItem(k, JSON.stringify({ lớn: { x: 'a' } })), key)
    const last = await visit({ at, context: ctx })
    same(await here(last.page), ['kia', 'lớn'], 'small enough')
    await last.lit(name, 'small enough')
    same(await last.press(), ONCE)
    await last.lit('')
    same(await there(), ['kia', 'lớn'])
    // Assets has an edit and stands open while another window's comes in: what this window started from is what it was given then,
    // not what was there when the panel opened. So one deleted since stays deleted, whoever made it, over the limit or under it.
    const put = (names) => last.v(([k, names]) => localStorage.setItem(k, JSON.stringify(Object.fromEntries(names.map((n) => [n, n === 'lớn' ? { x: 'a'.repeat(480000) } : {}])))), [key, names])
    for (const [much, over, shared] of [['a'.repeat(30000), true], ['a', false], ['b'.repeat(30000), true, true]]) {
      await put([])
      same([(await last.press()).saves, await there()], [1, []])
      await put(['lớn'])
      if (!over) same((await last.press()).saves, 1)
      await last.run('project.edit')
      await last.el('note').fill('đang viết ' + over)
      // The first tab may put the combined map in localStorage before this window
      // hears about the same save. Exercise that ordering on every run.
      if (shared) await last.v(([k, x]) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), kia: { x } })), [key, much])
      await saveElsewhere((s) => (s.extensions[part].data = JSON.stringify({ ...JSON.parse(s.extensions[part].data || '{}'), kia: { x: much } })), { to })
      await last.page.waitForTimeout(1500)
      same(await here(last.page), ['kia', 'lớn'], 'another window saved while Assets was open')
      if (over) same([(await last.press()).saves, await there()], [1, ['kia']], 'left out in Assets')
      await put(['lớn'])
      same([(await last.press()).saves, await there(), await here(last.page)], [1, ['lớn'], ['lớn']], 'deleted here since' + (shared ? ', shared by a second tab' : over ? ', over the limit before' : ''))
      await last.el('done').click()
    }
    say('limit: ' + part)
    await ctx.close()
  }

  if (wants('windows')) {
    // The line to the store is down, so the save itself finds what another one wrote.
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    await ctx.route('**/events', (route) => route.abort())
    const { page, press, lit, level, v } = await visit({ context: ctx })
    await level(90)
    await saveElsewhere((s) => (s.note = 'từ cửa sổ kia'))
    same(await press(), { saves: 2, kept: 1, told: 'Đã lưu. Đã ghép từ cửa sổ khác: Ghi chú dự án' }, 'different parts')
    let { state } = await stored()
    same([state.note, state.cues.clang], ['từ cửa sổ kia', 0.9])
    // The same level in both: asked, once however often the key is pressed.
    await level(80)
    await saveElsewhere((s) => (s.extensions['cue-levels'].data.clang = 0.2))
    const question = page.locator('[data-dialog="project-conflicts"]')
    await page.keyboard.press('Control+s')
    await question.waitFor()
    same([(await press()).saves, await question.count()], [0, 1], 'while it asks')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    same([await question.count(), (await stored()).state.cues.clang], [0, 0.2], 'Cancel')
    assert.ok((await v(() => document.querySelector('[data-ui="toasts"]').textContent)).includes('Chưa lưu. Thay đổi của bạn vẫn còn ở đây.'))
    await lit(LEVELS, 'the edit is still here')
    await page.keyboard.press('Control+s')
    await question.locator('[data-value="mine"]').click()
    await question.locator('[data-keep]').click()
    await lit('')
    same((await stored()).state.cues.clang, 0.8)
    say('windows')
    await ctx.close()
  }

  if (wants('look')) {
    // A project made in the Studio, as only those are shared: its owner's page, and a guest's.
    const made = await (await fetch(base + '__studio/projects', { method: 'POST', headers, body: JSON.stringify({ name: 'Của An' }) })).json()
    const at = `${base}editor.html?project=${made.id}`
    await saveElsewhere(() => {}, { to: `${base}__studio/projects/${made.id}/editor`, upload: { label: 'Phao.glb', base64: Buffer.from(clipGlb({ fps: 30 })).toString('base64') } })
    const owner = await visit({ at })
    await owner.v(() => window.__studio.shader.save('look'))
    await owner.lit(SHADERS, 'its owner')
    await owner.ctx.close()
    const { ctx, page, v, mark, press } = await visit({
      at,
      before: (p) => p.route('**/__studio/projects', async (route) => {
        const rows = await (await route.fetch()).json()
        return route.fulfill({ json: rows.filter((r) => r.id === made.id).map((r) => ({ ...r, of: 'An', may: 'look' })) })
      }),
    })
    same(await v(() => document.documentElement.dataset.shared), 'look')
    await v(() => window.__studio.shader.save('look'))
    await page.waitForTimeout(2500)
    same(await mark(), '', 'a mark for who only looks')
    same(await press(), { saves: 0, kept: 1, told: 'An chia sẻ dự án này chỉ để xem' })
    say('look')
    await ctx.close()
  }

  if (wants('offline')) {
    // The build's files and nothing else, as any web server gives them.
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
    const files = createServer((req, res) => {
      const at = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = join(outDir, at.replace(/\/$/, '/index.html'))
      if (!existsSync(file) || !statSync(file).isFile()) return res.writeHead(404, { 'Content-Type': 'text/html' }).end('<p>no</p>')
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
      createReadStream(file).pipe(res)
    })
    await new Promise((ok) => files.listen(0, '127.0.0.1', ok))
    try {
      const { ctx, page, v, mark, press } = await visit({ at: demoURL(`http://127.0.0.1:${files.address().port}/projects/${installed}/?item=keeper`) })
      await v(() => window.__studio.shader.save('offline'))
      await page.waitForTimeout(2500)
      const { saves, kept, told } = await press()
      same([await mark(), saves, kept, /^Chưa kết nối/.test(told)], ['', 0, 1, true], told)
      await ctx.close()
    } finally {
      files.closeAllConnections()
      files.close()
    }
    say('offline')
  }

  if (wants('download')) {
    const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
    const crane = [clipGlb({ fps: 30 }), clipGlb({ fps: 24 })].map((b) => Buffer.from(b)), keeper = readFileSync('projects/harbour/public/assets/harbour/keeper.glb')
    // Called as people call them: an ending twice, one that is not true, one that is part of the name.
    await saveElsewhere(() => {}, { upload: { label: 'Cần cẩu 1.5.glb.GLB', base64: crane[0].toString('base64') } })
    const { id } = (await stored()).state.models.find((m) => m.label.startsWith('Cần'))
    await saveElsewhere(() => {}, { upload: { label: 'Cần cẩu 1.5.glb.GLB', replace: id, base64: crane[1].toString('base64') } })
    await saveElsewhere(() => {}, { upload: { label: 'Người gác.glb', base64: keeper.toString('base64') } })
    const { modelHashes, state } = await stored(), guard = state.models.find((m) => m.label.startsWith('Người')).id
    same([modelHashes[id], modelHashes[guard]], [sha256(crane[1]), sha256(keeper)])
    /** The name and the SHA-256 of what `press` brings out. */
    const out = async (page, press) => {
      const [d] = await Promise.all([page.waitForEvent('download'), press()])
      return [d.suggestedFilename(), sha256(readFileSync(await d.path()))]
    }
    const button = '[data-dialog="project"] [data-download]'
    const { ctx, page, v, el, check, toasts } = await visit()
    await v(() => window.__studio.ui.show('ws:animation'))
    await v(() => window.__studio.commands.run('project.edit'))
    await page.locator(`[data-asset="${id}"]`).click()
    await page.locator('[data-dialog="project"] [data-version="1"]').waitFor()
    const size = async () => (await page.locator(button).textContent()).trim()
    const kb = (b) => `Tải về (${Math.round(b.length / 1024)} KB)`
    same([await size(), await out(page, () => page.click(button))], [kb(crane[1]), ['Cần cẩu 1.5.glb', sha256(crane[1])]], 'the newest version')
    await page.locator('[data-dialog="project"] [data-version="1"]').click()
    same([await size(), await out(page, () => page.click(button))], [kb(crane[0]), ['Cần cẩu 1.5.glb', sha256(crane[0])]], 'an older one')
    // By the keyboard, under the name just typed; and a VRM called .glb gets its own ending.
    await el('name').fill('Cẩu')
    await page.locator(button).focus()
    same(await out(page, () => page.keyboard.press('Enter')), ['Cẩu.glb', sha256(crane[0])])
    // An ending with spaces round it is one too.
    for (const name of ['Cẩu.glb ', ' Cẩu .glb.vrm ']) {
      await el('name').fill(name)
      same((await out(page, () => page.click(button)))[0], 'Cẩu.glb', JSON.stringify(name))
    }
    await page.locator(`[data-asset="${guard}"]`).click()
    same(await out(page, () => page.click(button)), ['Người gác.vrm', sha256(keeper)], 'a VRM')
    // Nothing of this is an item of the package: those have no file in the project's store.
    await page.locator('[data-asset]:not([data-kind="local"])').first().click()
    same(await page.locator(button).count(), 0, 'an item of the package')
    await page.locator(`[data-asset="${id}"]`).click()
    // Its file is gone: said, and nothing comes.
    await page.route('**/models/**', (route) => route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } }))
    let came = 0
    page.on('download', () => came++)
    await page.click(button)
    await page.waitForFunction(() => /Không tìm thấy model này trong kho/.test(document.querySelector('[data-ui="toasts"]')?.textContent), null, { timeout: 5000 }).catch(async () => assert.fail('a file that is gone: ' + (await toasts())))
    same(came, 0)
    await page.unroute('**/models/**')
    // Ctrl+K has a row for each saved model, the version in use. (The name typed above is given up.)
    await page.keyboard.press('Escape')
    await el('discard').click()
    await page.keyboard.press('Control+k')
    await page.keyboard.type('tai model ve')
    await page.waitForTimeout(200)
    same((await v(() => window.__studio.palette.find('tai model ve').map((r) => [r.label, !!r.disabled]))).filter(([l]) => l.startsWith('Tải model về')), state.models.map((m) => ['Tải model về: ' + m.label, false]))
    await page.keyboard.type(' nguoi')
    await page.waitForTimeout(200)
    same(await out(page, () => page.keyboard.press('Enter')), ['Người gác.vrm', sha256(keeper)], 'from Ctrl+K')
    await ctx.close()

    // On the project list, where no command of the Studio is.
    const list = await browser.newContext({ viewport: { width: 1366, height: 768 } }), at = await list.newPage()
    at.on('pageerror', (e) => errors.push(e.message))
    await at.goto(base + 'studio')
    await at.click('#manage-project')
    await at.locator(`[data-asset="${id}"]`).click()
    await at.locator('[data-dialog="project"] [data-version="1"]').click()
    same(await out(at, () => at.click(button)), ['Cần cẩu 1.5.glb', sha256(crane[0])], 'on the list of projects')
    await list.close()

    // A guest who may edit opens Assets without the way out. A finished character has its own, in the workshop.
    const shared = await (await fetch(base + '__studio/projects', { method: 'POST', headers, body: JSON.stringify({ name: 'Của Bình' }) })).json(), its = `${base}__studio/projects/${shared.id}/editor`
    await saveElsewhere(() => {}, { to: its, upload: { label: 'Phao.glb', base64: crane[0].toString('base64') } })
    const [phao] = (await (await fetch(its, { headers })).json()).state.models
    const finished = { id: 'c_12345678', label: 'Tuyết', rev: 1, hash: 'a'.repeat(64), versions: 1, rights: { scope: 'private', author: '', source: '', licence: '', forbids: false } }
    for (const may of ['edit', undefined]) {
      const who = await visit({
        at: `${base}editor.html?project=${shared.id}`,
        before: async (p) => {
          if (may) await p.route('**/__studio/projects', async (route) => route.fulfill({ json: (await (await route.fetch()).json()).filter((r) => r.id === shared.id).map((r) => ({ ...r, of: 'Bình', may })) }))
          await p.route('**/editor', (route) => (route.request().postData()?.includes('"characters"') ? route.fulfill({ json: { characters: [finished] } }) : route.continue()))
        },
      })
      await who.v(() => window.__studio.commands.run('project.edit'))
      await who.page.locator(`[data-asset="${phao.id}"]`).click()
      await who.page.locator('[data-dialog="project"] [data-replace]').waitFor()
      const has = await who.page.locator(button).count(), on = await who.v(() => window.__studio.commands.list().find((c) => c.id === 'model.download').enabled)
      same([has, on], may ? [0, false] : [1, true], may ? 'a guest' : 'its owner')
      await who.page.locator(`[data-asset="${finished.id}"]`).click()
      await who.page.locator('[data-dialog="project"] [data-workshop]').waitFor()
      same(await who.page.locator(button).count(), 0, 'a finished character')
      await who.ctx.close()
    }
    say('download')
  }
} finally {
  await browser.close()
  await server.close()
}
same(errors, [])
say('passed')
