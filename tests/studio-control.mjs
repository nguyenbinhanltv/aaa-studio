// The character on the stage in the hands of the user, with the set of the one-handed sword (apps/studio/motions/take/). On
// harbour, on the dev server, whose modules a page can import: the grey figure plays, and nothing of it comes from a file.
//   node tests/studio-control.mjs [keys|back|last|window|post|laid|cost]
//   keys    by the button, the keys and the mouse as a hand has them: one press is one move, held down too; a press 0.15 s before it
//           counts is kept and one 0.3 s before is not; the guard ends with its button; W goes away from the camera and D to its
//           right, Shift runs; the mouse, the arrows and the wheel move the view, and never under the ground; no key reaches a
//           command but M and Esc; the Training room neither opens nor loads
//   back    after Esc, after the browser took Esc for itself, after another workspace and another item: all that a snapshot says, the
//           camera within 1 mm, the bones, what was tried and its bar, the steps of the history and the document byte for byte;
//           the keyboard is on the button again. Esc while the moves are made ready calls it off
//   last    what was played is the first row: the moves in their order, the effect and the sound of a cut in each of them; nothing is
//           laid on it or kept beside it, no link and no snapshot names it, a note is about the move that is seen; the next run
//           takes its place; saved as a file it opens again; the page loaded again has none
//   window  Ctrl+S saves and the play goes on; a window that loses the focus stops the walk and the guard and is no reason to leave, and
//           the next press only catches the mouse, also when it comes at once; no key stays down after Cmd; where the browser keeps no mouse the bar says so, the arrows and the middle button
//           turn; what is written in the guide or set with the sliders of the sound stays there; nothing of the bar is cut off at 1366, 1024, 800 and 700 px; axe finds nothing in either theme; without a mouse
//           the button is off and says why
//   post    a post stands where the first cut has its point as it lands, and that cut goes through it; three cuts are three hits
//           and a heavy one goes through it too; a cut that is turned away is none. Hit, it shakes for a third of a second, or shows
//           another shade where less motion is wanted; it shows through while it stands before the character; hips that come near slide it along and never go through it. Leaving puts
//           all back to the last bone, also of the hair: clip, moment, disc, seat, no sword, no post; so does another clip that is
//           asked for meanwhile, and a player that is given up half made leaves nothing behind
//   laid    an effect and a sound on a cut begin at their frame each time that cut is played, those on a walk with each round of it;
//           the effects of all moves are built before the first press, and one that follows a move draws nothing
//   cost    the median picture of twelve seconds while somebody plays wildly, and the longest once all is made ready
// The parts post, laid and cost play by the driver itself (take/drive.ts), without keys. SHOTS=<folder> keeps pictures of the part window.
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { demoURL, installed } from './lib/demo-url.mjs'
import { launch } from './lib/studio-page.mjs'
import { axe, loadAxe } from './lib/studio-ui-a11y.mjs'
import { temporary } from './lib/tmp.mjs'

const PARTS = ['keys', 'back', 'last', 'window', 'post', 'laid', 'cost']
const part = process.argv[2], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error(`unknown part ${part}: node tests/studio-control.mjs [${PARTS.join('|')}]`)
const say = (...a) => console.log('[studio-control]', ...a), same = assert.deepEqual
const tmp = temporary('studio-control-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')

/** The stands are nobody's business outside the Studio. For this test the page keeps each by its character: `stands.figure`. */
const kept = {
  name: 'kept-stands',
  enforce: 'pre',
  transform(code, id) {
    if (!/\/apps\/studio\/vrm-stand\.ts$/.test(id.split('?')[0])) return
    const made = code.replace('export function vrmStand(', 'export const vrmStand: typeof makes = (...of) => (((window as any).stands ??= {})[of[2].id] = makes(...of));\nfunction makes(')
    assert.notEqual(made, code, 'the stand is made elsewhere now')
    return made
  },
}
const { createServer } = await import('vite')
const server = await createServer({ plugins: [kept], server: { host: '127.0.0.1', port: 14367, strictPort: true, hmr: false }, cacheDir: join(tmp, 'deps'), logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot (tests/lib/slot-ports.mjs)
const browser = await launch(), errors = []

const { localEditor } = await import('../apps/api/editor.ts'), { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const { state, revision } = await localEditor()
/** A character with hair that swings. */
const HAIRY = 'model:' + (await localEditor({ action: 'save', base: revision, state, upload: { label: 'sample.vrm', base64: Buffer.from(sampleVRM({ name: 'Sample' })).toString('base64') } })).state.models.at(-1).id

/** Somebody in Animation, the grey figure, its clip held at a moment. `o`: what the browser says of the user. */
async function open(o = {}, item = 'figure') {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block', ...o }), page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(`${base}studio?item=${item}&ws=animation`), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 240000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction((item) => window.__studio.state().item === item && window.__studio.tl.clip && window.stands?.[item]?.now().name, item, { timeout: 60000 })
  await page.evaluate(async (item) => {
    const { driving } = await import('/apps/studio/motions/take/drive.ts')
    const { tl } = window.__studio, { frame } = tl, picture = () => new Promise((done) => requestAnimationFrame(done))
    /** The character in the hands of the test. Seconds are those of the player, so a slow page plays the same fight. */
    window.hand = {
      stand: window.stands[item], driven: null, told: 0, picture,
      steps: () => driving(hand.stand, 'one-handed-sword-1'),
      async takes() {
        const steps = hand.steps()
        while (!hand.driven) {
          const step = steps.next()
          if (step.done) hand.driven = step.value
          else await picture()
        }
        hand.told = 0
        hand.driven.on(() => hand.told++)
        // The bar plays its own clip again as soon as it sees another one. Whoever has the keys keeps it from looking (mount/take.ts).
        tl.frame = () => {}
        tl.stop(false)
      },
      /** Leaves with the clip held where it was. */
      leaves() {
        tl.stop(true)
        const run = hand.driven.stop()
        hand.driven = null
        tl.frame = frame
        return run
      },
      seconds: () => hand.stand.now().t,
      post: () => hand.stand.holder.getObjectByName('post'),
      hips: () => hand.driven.player.frame().at.get('hips'),
      /** Plays what is on the list, [second, press or where the keys point], up to that second, and looks at each picture. */
      async plays(list, until, look = () => {}) {
        const from = hand.seconds(), left = [...list]
        for (;;) {
          const t = hand.seconds() - from
          while (left.length && left[0][0] <= t) ((what) => (typeof what === 'string' ? hand.driven.press(what) : hand.driven.go(what)))(left.shift()[1])
          look(t)
          if (t >= until) return hand.driven.hits
          await picture()
        }
      },
      /** Every bone, and what else of the stand could stay behind. */
      state() {
        const { holder, now, sword } = hand.stand, bones = []
        holder.updateWorldMatrix(true, true)
        holder.traverse((o) => o.isBone && bones.push(...o.matrixWorld.elements))
        return { bones, now: now(), sword: sword(), post: !!hand.post(), things: holder.children.map((c) => [c.name, c.visible]), tl: [tl.clip, tl.stopped, tl.speed, tl.loop, tl.still] }
      },
    }
    tl.seek(0.7)
  }, item)
  return page
}

// ---- As a hand has it: the button, the keyboard, the mouse ----------------------------------------------------------------
const SET = 'one-handed-sword-1', TAKE = '[data-cmd="control.take"]'
const editor = `${base}__studio/projects/${installed}/editor`, headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
const stored = async () => (await fetch(editor, { headers })).text()
/** The grey figure tries the set. `mine.ran` are the commands that ran, `mine.ws` the workspaces that opened. */
async function user(o) {
  const page = await open(o)
  await page.evaluate(async () => {
    const [{ commands }, { history }, { hands }, { SETS }] = await Promise.all(['ui/commands', 'ui/history', 'arenas/hands', 'motions/given'].map((f) => import(`/apps/studio/${f}.ts`)))
    const { run } = commands, root = document.querySelector('#studio'), { tl } = window.__studio
    window.mine = { ran: [], ws: [], hands, history, set: SETS.find((r) => r.id === 'one-handed-sword-1').moveset, fig: window.stands.figure, tl }
    commands.run = (id, ...more) => (mine.ran.push(id), run(id, ...more))
    new MutationObserver(() => mine.ws.push(root.dataset.ws)).observe(root, { attributeFilter: ['data-ws'] })
    /** The moves that were played, and what was between them, each once: a loop has a part for each of its rounds, the next one too. */
    mine.moves = () => { const { t } = mine.fig.now(); return mine.fig.open().parts.filter((p) => p.from <= t).map((p) => p.clip).filter((clip, i, all) => clip !== all[i - 1]) }
    mine.until = async (when) => { while (!when(mine.fig.now().t)) await new Promise((r) => requestAnimationFrame(r)) }
    mine.shown = (s) => [...document.querySelectorAll('#studio ' + s)].find((e) => e.checkVisibility())
  })
  await run(page, 'motions.try', SET)
  await page.waitForFunction((set) => window.__studio.tl.clip === set && document.querySelector('[data-ui="trying"]').dataset.motion === set, SET)
  return page
}
const run = (page, id, args) => page.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const who = (page) => page.evaluate(() => mine.hands.who)
const taken = (page) => page.waitForFunction(() => mine.hands.who === 'set' && document.querySelector('[data-hook="take-bar"]'), null, { timeout: 60000 })
const left = (page) => page.waitForFunction(() => !mine.hands.who && !document.querySelector('[data-hook="take-bar"]'))
const takes = async (page, where = '[data-ui="trying"]') => (await page.click(`${where} ${TAKE}`), await taken(page))
/** So many seconds of the play. */
const plays = (page, s) => page.evaluate(async (s) => { const from = mine.fig.now().t; await mine.until((t) => t >= from + s) }, s)
const count = (list, x) => list.filter((y) => y === x).length

async function keys() {
  const page = await user(), v = (fn, arg) => page.evaluate(fn, arg), asked = []
  page.on('request', (r) => asked.push(r.url()))
  await takes(page)
  const { moves, begins } = await v(() => mine.set), move = (press) => moves[begins[press]].motion, READY = await v(() => mine.set.stance)
  await v(() => (mine.ran.length = 0))
  await page.mouse.move(700, 400)
  // Held down, a key says again and again that it is.
  for (const [key, press] of [['KeyQ', 'heavy'], ['KeyE', 'skill'], ['Space', 'dodge']]) {
    const before = (await v(() => mine.moves())).length
    for (let i = 0; i < 4; i++) await page.keyboard.down(key)
    await plays(page, 2.2)
    await page.keyboard.up(key)
    same((await v(() => mine.moves())).slice(before), [move(press), READY], `keys: ${key}`)
  }
  for (let i = 0; i < 2; i++) {
    const before = (await v(() => mine.moves())).length
    await page.mouse.click(700, 400)
    await plays(page, 1.8)
    same((await v(() => mine.moves())).slice(before), [move('attack'), READY], 'keys: the left button')
  }
  // The heavy cut, and the skill pressed so long before a press counts in it.
  const early = (by) => v(async (by) => {
    const before = mine.moves().length, { t } = mine.fig.now(), press = (code) => ['keydown', 'keyup'].map((type) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })))
    press('KeyQ')
    await mine.until((now) => now >= t + mine.set.moves.heavy.takes - by)
    press('KeyE')
    await mine.until((now) => now >= t + 3)
    return mine.moves().slice(before)
  }, by)
  same([await early(0.15), await early(0.3)], [[move('heavy'), move('skill'), READY], [move('heavy'), READY]], 'keys: a press before it counts')
  await page.mouse.down({ button: 'right' })
  await plays(page, 1.5)
  const held = (await v(() => mine.moves())).at(-1)
  await page.mouse.up({ button: 'right' })
  await plays(page, 0.7)
  same([held, (await v(() => mine.moves())).at(-1)], [move('guard'), READY], 'keys: the guard')

  // Where it goes, as the picture shows it: so far to the right and so far ahead.
  const goes = (...codes) => v(async (codes) => {
    const press = (type) => codes.forEach((code) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))), view = () => window.__studio.view()
    const { at: a, eye, target } = view(), [x, z] = [target[0] - eye[0], target[2] - eye[2]].map((n, _, [x, z]) => n / Math.hypot(x, z)), { t } = mine.fig.now()
    press('keydown')
    await mine.until((now) => now >= t + 1.6)
    const { at: b } = view(), by = [b[0] - a[0], b[2] - a[2]], way = mine.moves().at(-1)
    press('keyup')
    await mine.until((now) => now >= t + 2.4)
    return { right: by[1] * x - by[0] * z, ahead: by[0] * x + by[1] * z, way, after: mine.moves().at(-1) }
  }, codes)
  const [w, d, both, runs] = [await goes('KeyW'), await goes('KeyD'), await goes('KeyS', 'KeyA'), await goes('ShiftLeft', 'KeyW')]
  same([w.way, runs.way, w.after, runs.after], ['walk-1', 'run-1', READY, READY], 'keys: walking and running')
  assert.ok(w.ahead > 0.8 && Math.abs(w.right) < 0.3, `keys: W went ${w.ahead} ahead and ${w.right} to the right`)
  assert.ok(d.right > 0.8 && Math.abs(d.ahead) < 0.45, `keys: D went ${d.ahead} ahead and ${d.right} to the right`)
  assert.ok(both.right < -0.4 && both.ahead < -0.4, `keys: S and A went ${both.ahead} ahead and ${both.right} to the right`)
  assert.ok(runs.ahead > 1.8 * w.ahead, `keys: Shift ran ${runs.ahead}, not much farther than ${w.ahead}`)

  // Looking round: how far round and how high the eye is, and how far away.
  const eye = async () => (await page.waitForTimeout(900), v(() => { const { eye, target, at } = window.__studio.view(), d = eye.map((n, i) => n - target[i]); return { round: Math.atan2(d[0], d[2]), high: d[1], far: Math.hypot(...d), y: eye[1] - at[1] } }))
  const turned = (a, b) => Math.atan2(Math.sin(b.round - a.round), Math.cos(b.round - a.round))
  const caught = await v(() => !!document.pointerLockElement), one = await eye()
  await v(() => (window.moves = (x, y) => document.querySelector('#studio').dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true }))))
  assert.ok(caught, 'keys: the browser did not keep the mouse on the picture')
  await v(() => moves(100, 0))
  const two = await eye()
  assert.ok(Math.abs(turned(one, two) + 0.3) < 0.02, `keys: 100 px to the right turned the view by ${turned(one, two)}`)
  // The jump that a browser makes when it catches the mouse.
  await v(() => moves(4000, 0))
  assert.ok(Math.abs(turned(two, await eye()) + 0.45) < 0.02, 'keys: a jump of the mouse is not cut')
  await v(() => moves(0, 90))
  const high = await eye()
  assert.ok(high.high > one.high + 0.3, 'keys: the mouse drawn back does not look down')
  await v(() => { for (let i = 0; i < 20; i++) moves(0, -100) })
  const low = await eye()
  assert.ok(low.y > 0.12 && low.y < 0.5, `keys: looking up the eye is ${low.y} m high`)
  await page.mouse.wheel(0, 300)
  const far = await eye()
  assert.ok(Math.abs(far.far / low.far - Math.exp(0.36)) < 0.03 && far.y > 0.12, `keys: the wheel went ${far.far / low.far} times as far, ${far.y} m high`)
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(400)
  await page.keyboard.up('ArrowLeft')
  assert.ok(turned(far, await eye()) > 0.4, 'keys: the arrow to the left')

  // Nothing of all this was a command, nor is any other key.
  const others = ['r', 'n', '?', 'h', '1', '[', 'Home', 'Enter', 'Control+k', 'Control+z', 'Alt+1', 'F6']
  for (const key of others) await page.keyboard.press(key)
  same(await v(() => mine.ran.splice(0)), [], 'keys: a key reached a command')
  for (const key of ['m', 'm', 'Escape']) await page.keyboard.press(key)
  await left(page)
  same((await v(() => mine.ran.splice(0))).slice(0, 3), ['audio.mute', 'audio.mute', 'control.leave'], 'keys: M and Esc')
  same([asked.filter((u) => /arenas\/practice\.ts/.test(u)), await v(() => mine.ws.includes('arena')), await v(() => window.__studio.practice.captured)], [[], false, false], 'keys: the Training room')
  await page.keyboard.press('KeyR')
  assert.ok((await v(() => mine.ran.length)) > 0, 'keys: the page has its keys again')
  await page.context().close()
  say(`keys: W ${w.ahead.toFixed(2)} m ahead, with Shift ${runs.ahead.toFixed(2)} m; ${others.length} other keys do nothing`)
}

async function back() {
  const page = await user(), v = (fn, arg) => page.evaluate(fn, arg)
  /** All there is to put back. */
  const now = () => v(() => { const { snapshot, view } = window.__studio, { undo, redo } = mine.history.list(); return { snapshot: snapshot(), view: view(), body: hand.state(), steps: [undo, redo], trying: document.querySelector('[data-ui="trying"]').checkVisibility() && document.querySelector('[data-ui="trying"]').dataset.motion, shows: ['browser', 'inspector', 'dock'].filter((p) => document.querySelector(`#studio > [data-ui="${p}"]`).checkVisibility()), focus: document.activeElement.dataset.cmd ?? document.activeElement.tagName } })
  /** Where two of them differ: the whole of one is hundreds of numbers. */
  const unlike = (a, b, at = '') => (a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => unlike(a[k], b[k], `${at}.${k}`)) : Object.is(a, b) ? [] : [`${at}: ${a} is ${b}`])
  const alike = (a, b, what) => {
    const { view: va, ...ra } = a, { view: vb, ...rb } = b
    same(unlike(ra, rb).slice(0, 12), [], what)
    for (const k of ['eye', 'target', 'at']) assert.ok(Math.hypot(...va[k].map((n, i) => n - vb[k][i])) < 1e-3, `${what}: the camera's ${k} is ${vb[k]}, not ${va[k]}`)
  }
  const fights = async () => {
    await page.mouse.move(650, 380)
    await page.mouse.move(760, 300)
    await page.mouse.wheel(0, 200)
    await page.keyboard.down('KeyW')
    await plays(page, 0.6)
    await page.mouse.down()
    await page.mouse.up()
    await page.keyboard.up('KeyW')
    await plays(page, 0.5)
  }
  await run(page, 'play.speed', 0.5)
  await v(() => { const { tl } = window.__studio; tl.stop(true); tl.seek(0.75); tl.setStill(false); window.__studio.commands.run('camera.shot', 'portrait') })
  await page.waitForTimeout(1500)
  const doc = await stored()
  // By the keyboard, and by Esc as a key.
  await page.focus(`[data-ui="trying"] ${TAKE}`)
  const before = await now()
  same([before.trying, before.focus, before.snapshot.speed], [SET, 'control.take', 0.5], 'back: how it began')
  await page.keyboard.press('Enter')
  await taken(page)
  same(await v(() => [document.activeElement.tagName, mine.shown('[data-ui="trying"]') ?? null, document.documentElement.classList.contains('studio-taken')]), ['BODY', null, true], 'back: the stage has the keys')
  await fights()
  await page.keyboard.press('Escape')
  await left(page)
  await page.waitForTimeout(300)
  alike(before, await now(), 'back: after Esc')
  // The browser keeps Esc for itself while it has the mouse; and a run without a press leaves nothing.
  await takes(page)
  await page.waitForFunction(() => document.pointerLockElement)
  await v(() => ((mine.ran.length = 0), document.exitPointerLock()))
  await left(page)
  await page.waitForTimeout(300)
  alike(before, await now(), 'back: after the browser let the mouse go')
  same(await stored(), doc, 'back: the document')

  // Another workspace, while the clip plays; the set is in the list now, and a cut of it is on the bar.
  await run(page, 'clip.keep')
  await page.waitForFunction((set) => window.__studio.tl.list().some((c) => c.name === set), SET)
  await run(page, 'clip.play', 'sword-slash-1')
  await v(() => (window.__studio.tl.stop(false), window.__studio.ui.show('tab:clip')))
  await page.waitForFunction(() => window.__studio.now().name === 'sword-slash-1')
  await page.locator(`[data-ui="clip-motion"] ${TAKE}`).waitFor()
  const kept = await now(), text = await stored(), still = ({ snapshot: { t, fps, run, ws, tab, dock, ...rest } }) => rest
  await takes(page, '[data-ui="clip-motion"]')
  await fights()
  await run(page, 'ws.show', 'character')
  await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'character')
  const there = await now()
  same([await who(page), unlike(still(kept), still(there)), there.body.post, there.body.things], [null, [], false, kept.body.things], 'back: another workspace')
  assert.ok(await v(() => !window.__studio.tl.stopped), 'back: the clip is held in another workspace')
  await run(page, 'ws.show', 'animation')
  same((await now()).steps, kept.steps, 'back: the history after another workspace')

  // Another item, asked for while somebody plays.
  await takes(page, '[data-ui="clip-motion"]')
  await fights()
  await v(() => window.__studio.choose('keeper'))
  same(await v(() => [window.__studio.snapshot().item, mine.hands.who, !!hand.post(), mine.fig.sword()]), ['keeper', null, false, null], 'back: another item')
  await v(() => window.__studio.choose('figure'))
  await page.waitForTimeout(300)
  same([(await now()).steps, await stored()], [kept.steps, text], 'back: the history and the document')

  // The set goes out of the list while somebody plays, as when another window takes it out.
  const outOf = async (page) => {
    await run(page, 'clip.play', SET)
    await takes(page, '[data-ui="clip-motion"]')
    await run(page, 'clip.takeOut', SET)
    await page.waitForFunction((set) => !window.__studio.tl.list().some((c) => c.name === set), SET)
    same(await who(page), 'set', 'back: the play goes on without its clip')
    await page.keyboard.press('Escape')
    await left(page)
    await page.waitForTimeout(500)
    return page.evaluate(() => [window.__studio.tl.clip, window.__studio.now().name])
  }
  same(await outOf(page), ['stand-1', 'stand-1'], 'back: from a set that is gone, with a run before')
  await page.context().close()

  // Esc while the moves are made ready.
  const fresh = await user()
  const waits = await fresh.evaluate(async () => {
    const b = document.querySelector('[data-ui="trying"] [data-cmd="control.take"]')
    b.click()
    await new Promise((r) => requestAnimationFrame(r))
    const says = [b.getAttribute('aria-busy'), b.textContent]
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    return says
  })
  same(waits, ['true', 'Đang chuẩn bị…'], 'back: the button while it is made ready')
  await fresh.waitForFunction(() => document.querySelector('[data-ui="trying"] [data-cmd="control.take"]').getAttribute('aria-busy') === 'false')
  await fresh.waitForTimeout(1500)
  same([await who(fresh), await fresh.evaluate(() => document.querySelector('[data-ui="trying"]').dataset.motion), await fresh.evaluate(() => !!hand.post())], [null, SET, false], 'back: called off')
  await run(fresh, 'clip.keep')
  await fresh.waitForFunction((set) => window.__studio.tl.list().some((c) => c.name === set), SET)
  await fresh.evaluate(() => window.__studio.ui.show('tab:clip'))
  same(await outOf(fresh), ['stand-1', 'stand-1'], 'back: from a set that is gone, and nothing was ever played')
  await fresh.context().close()
  say('back: Esc, the mouse let go, another workspace, another item, a set that is gone, called off')
}

async function last() {
  const CUT = 'sword-slash-1', AT = 22, SPARK = 'aaaa0001', CLANG = 'aaaa0002'
  const { state, revision } = JSON.parse(await stored()), on = { item: 'figure', clip: CUT, frame: AT, rated: true }
  const laid = (list) => ({ version: 1, data: JSON.stringify(list) })
  const extensions = { ...state.extensions, 'vfx.placed': laid({ [SPARK]: { ...on, effect: 'eteru-weapon-clash', offset: [0, 0, 0], scale: 1 } }), 'sfx.placed': laid({ [CLANG]: { ...on, sound: 'slot:clang' } }) }
  assert.equal((await fetch(editor, { method: 'POST', headers, body: JSON.stringify({ action: 'save', base: revision, state: { ...state, extensions } }) })).status, 200)
  const page = await user(), v = (fn, arg) => page.evaluate(fn, arg), doc = await stored()
  const played = async (press) => {
    await takes(page)
    await page.mouse.move(700, 400)
    await press()
    const moves = await v(() => mine.moves())
    await page.keyboard.press('Escape')
    await left(page)
    await page.waitForFunction(() => window.__studio.tl.list()[0].name === 'last-run', null, { timeout: 60000 })
    return moves
  }
  const moves = await played(async () => {
    for (let i = 0; i < 2; i++) await page.mouse.click(700, 400), await plays(page, 1.6)
    await page.keyboard.press('KeyQ')
    // The return to stance can fall between reading the moves and pressing Esc.
    await page.waitForFunction(() => {
      const moves = mine.moves()
      return moves.at(-2) === 'sword-heavy-1' && moves.at(-1) === mine.set.stance
    })
  })
  assert.equal(count(moves, CUT), 2, 'last: the first cut twice')
  await page.locator('[data-hook="toast"]').filter({ hasText: 'Lượt vừa chơi đã có trong danh sách' }).getByRole('button', { name: 'Phát' }).click()
  await page.waitForFunction(() => window.__studio.tl.clip === 'last-run' && window.__studio.now().name === 'last-run')
  const row = await v(() => { const [first, ...more] = window.__studio.tl.list(); return { ...first, others: more.filter((c) => c.name === 'last-run').length, plays: !window.__studio.tl.stopped, ws: document.querySelector('#studio').dataset.ws, first: document.querySelector('#studio [data-clip]').textContent } })
  same([row.label, row.parts.map((p) => p.clip).filter((c, i, all) => c !== all[i - 1]), row.others, row.plays, row.ws], ['Lượt vừa chơi', moves, 0, true, 'animation'], 'last: the row')
  assert.match(row.first, /^Lượt vừa chơi/, 'last: it is the first of the list')

  // The effect and the sound of the cut, in each time that it was played.
  await v(() => window.__studio.ui.show('dock:timeline'))
  const starts = row.parts.filter((p) => p.clip === CUT).map((p) => Math.round((p.from - p.at) * 60) + AT)
  const rows = (kind) => v(async (kind) => { for (let i = 0; i < 3; i++) await hand.picture(); return [...document.querySelectorAll(`#studio [data-pane="timeline"] [data-kind="${kind}"] [data-hook="bar"]`)].filter((b) => b.checkVisibility()).map((b) => [b.dataset.bar, +b.getAttribute('aria-valuenow')]) }, kind)
  await page.waitForFunction(() => document.querySelector('#studio [data-pane="timeline"] [data-kind="sound"] [data-hook="bar"]'))
  same([await rows('effect'), await rows('sound')], [SPARK, CLANG].map((id) => starts.map((f) => [`${id}@${f}`, f])), 'last: what is laid on the cut')

  // Held in the second cut: nothing is laid there.
  await v((t) => { const { tl } = window.__studio; tl.stop(true); tl.seek(t) }, starts[1] / 60)
  await page.waitForTimeout(300)
  const LAY = 'Hãy đặt lên chính chiêu đó', KEEP = 'Hãy chọn chính chiêu đó'
  const reasons = await v(() => Object.fromEntries(['time.effect', 'time.sound', 'version.keep'].map((cmd) => { const b = mine.shown(`[data-cmd="${cmd}"]`) ?? document.querySelector(`#studio [data-cmd="${cmd}"]`); return [cmd, [b?.disabled, b?.title.slice(0, 26), window.__studio.commands.list().find((c) => c.id === cmd).enabled]] })))
  for (const [cmd, says] of [['time.effect', LAY], ['time.sound', LAY], ['version.keep', KEEP]]) assert.ok(reasons[cmd][2] === false && (cmd === 'version.keep' || (reasons[cmd][0] && says.startsWith(reasons[cmd][1].slice(0, 20)))), `last: ${cmd} is ${reasons[cmd]}`)
  // Nor a picture as its reference, and the panel says why.
  await v(() => window.__studio.ui.show('tab:reference'))
  await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'the-pose.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await page.waitForFunction((says) => { const b = document.querySelector('#studio [data-hook="ref-keep"]'); return b.checkVisibility() && b.disabled && b.title.startsWith(says) }, KEEP)
  await run(page, 'ws.show', 'sfx')
  await page.waitForFunction(() => window.__studio.commands.list().some((c) => c.id === 'sfx.place'))
  await run(page, 'sfx.pick', 'slot:clang')
  same([await run(page, 'sfx.place'), JSON.parse(await stored()).state.extensions['sfx.placed']], [undefined, extensions['sfx.placed']], 'last: a sound from its library')
  await run(page, 'ws.show', 'animation')
  const { clip } = await v(() => window.__studio.snapshot())
  same([clip, /last-run/.test(await v(() => window.__studio.link() + location.href)), await stored()], [undefined, false, doc], 'last: it is in a link or in the document')
  // The note is written where the second cut is held.
  await run(page, 'notes.open')
  await page.locator('[data-dialog="note"] textarea').first().fill('Nhát này còn chậm')
  await run(page, 'notes.save')
  await page.waitForFunction(() => window.__studio.notes.notes.length)
  const note = await v(() => { const { clip, clipName, frame, state } = window.__studio.notes.notes.at(-1); return { clip, clipName, frame, there: state?.clip } })
  same(note, { clip: CUT, clipName: 'Chém chéo xuống', frame: AT, there: CUT }, 'last: a note on it')

  // As a file, which opens again after the page is gone with its last run.
  const [file] = await Promise.all([page.waitForEvent('download'), run(page, 'clip.saveFile', 'last-run')]), path = join(tmp, 'last.vrma')
  await file.saveAs(path)
  await run(page, 'motions.try', SET)
  await page.waitForFunction((set) => document.querySelector('[data-ui="trying"]').dataset.motion === set, SET)
  same((await played(async () => { await page.keyboard.press('KeyE'); await plays(page, 1.5) })).at(1), 'sword-whirl-1', 'last: the next run')
  same(await v(() => window.__studio.tl.list().filter((c) => c.name === 'last-run').map((c) => c.parts.some((p) => p.clip === 'sword-slash-1'))), [false], 'last: it takes the place of the one before')
  await page.reload({ waitUntil: 'commit' })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 240000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction(() => window.__studio.tl.list().length > 5)
  same(await v(() => window.__studio.tl.list().filter((c) => c.name === 'last-run').length), 0, 'last: after a reload')
  await page.setInputFiles('[data-ui="trying"] input[type="file"]', path)
  await page.waitForFunction(() => document.querySelector('[data-ui="trying"]').dataset.motion && window.__studio.tl.current?.dur)
  const { dur } = await v(() => ({ dur: window.__studio.tl.current.dur }))
  assert.ok(Math.abs(dur - row.dur) < 0.02, `last: the file is ${dur} s long, the run was ${row.dur}`)
  await page.context().close()
  say(`last: ${moves.length} parts in ${row.dur.toFixed(2)} s, the cut's spark and clang at frames ${starts.join(' and ')}`)
}

async function windows() {
  const page = await user(), v = (fn, arg) => page.evaluate(fn, arg), READY = await v(() => mine.set.stance)
  const parts = () => v(() => mine.moves())
  await run(page, 'clip.arms', 3)
  await takes(page)
  await page.keyboard.press('Control+s')
  for (let n = 0; !/"arms":\s*3|arms\\":3/.test(await stored()); n++) {
    assert.ok(n < 100, 'window: Ctrl+S saved nothing')
    await page.waitForTimeout(100)
  }
  assert.equal(await who(page), 'set', 'window: a save ended the play')

  // Another window comes to the front with W and the guard held.
  await page.mouse.move(700, 400)
  await page.keyboard.down('KeyW')
  await plays(page, 0.6)
  same((await parts()).at(-1), 'walk-1')
  await page.mouse.down({ button: 'right' })
  await plays(page, 0.4)
  same((await parts()).at(-1), 'sword-guard-1')
  await v(() => window.dispatchEvent(new Event('blur')))
  await plays(page, 0.8)
  same([(await parts()).at(-1), await who(page), await v(() => !!document.pointerLockElement)], [READY, 'set', false], 'window: another one is in front')
  await page.keyboard.up('KeyW')
  await page.mouse.up({ button: 'right' })
  const n = (await parts()).length
  await page.mouse.click(700, 400)
  await page.waitForFunction(() => document.pointerLockElement)
  await plays(page, 0.5)
  same((await parts()).length, n, 'window: the press that catches the mouse again is a blow')
  await page.mouse.click(700, 400)
  await plays(page, 0.3)
  same((await parts()).at(-1), 'sword-slash-1', 'window: the next press')
  // A Mac never says that W went up while Cmd was down.
  const code = (type, code, key) => v(([type, code, key]) => document.body.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true })), [type, code, key])
  await plays(page, 1.2)
  await code('keydown', 'KeyW', 'w')
  await plays(page, 0.5)
  same((await parts()).at(-1), 'walk-1')
  for (const type of ['keydown', 'keyup']) await code(type, 'MetaLeft', 'Meta')
  await plays(page, 0.6)
  same((await parts()).at(-1), READY, 'window: W stays down after a key of the Mac')
  // Back so soon that the page has not heard yet that the mouse is gone, and a browser that takes its time to catch it again.
  await v(() => {
    const canvas = document.querySelector('canvas[data-ready]'), lock = canvas.requestPointerLock.bind(canvas)
    canvas.requestPointerLock = async () => (await new Promise((r) => setTimeout(r, 300)), delete canvas.requestPointerLock, lock())
    window.dispatchEvent(new Event('blur'))
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  })
  await page.waitForTimeout(1000)
  same([await who(page), await v(() => !!document.pointerLockElement)], ['set', true], 'window: another one was in front for a moment')
  // A field has its keys while somebody plays: M would mute, W walk and the arrows turn.
  await plays(page, 1.5)
  await run(page, 'guide.toggle')
  const search = page.locator('[data-dialog="guide"] input[type="search"]')
  await search.focus()
  await v(() => (mine.ran.length = 0))
  await page.keyboard.type('m wasd')
  same([await search.inputValue(), await v(() => mine.ran.splice(0)), (await parts()).at(-1)], ['m wasd', [], READY], 'window: writing in the guide')
  await search.fill('')
  await page.keyboard.press('Escape')
  await search.waitFor({ state: 'hidden' })
  assert.equal(await who(page), 'set', 'window: Esc closed the guide and ended the play too')
  await run(page, 'ui.toggle', 'panel:audio')
  const slider = page.locator('[data-ui="panel:audio"] input[type="range"]').first(), turned = () => v(() => { const { eye, target } = window.__studio.view(); return Math.atan2(eye[0] - target[0], eye[2] - target[2]) })
  await slider.waitFor()
  await page.waitForTimeout(600)
  const [level, eye] = [+(await slider.inputValue()), await turned()]
  await slider.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(300)
  assert.ok(+(await slider.inputValue()) < level, 'window: the arrows do not move the slider of the sound')
  assert.ok(Math.abs((await turned()) - eye) < 0.02, 'window: the arrows on a slider turn the view')
  await run(page, 'control.leave')
  await left(page)
  await page.context().close()

  for (const colorScheme of ['light', 'dark']) {
    const free = await user({ colorScheme }), w = (fn, arg) => free.evaluate(fn, arg)
    await w(() => (HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new DOMException('not here'))))
    await loadAxe(free)
    await takes(free)
    const note = free.locator('[data-hook="take-note"]')
    await note.waitFor()
    assert.match(await note.textContent(), /xoay bằng phím mũi tên/, 'window: the bar says that the mouse is not caught')
    const round = () => w(() => { const { eye, target } = window.__studio.view(); return Math.atan2(eye[0] - target[0], eye[2] - target[2]) })
    const at = await round()
    await free.keyboard.down('ArrowRight')
    await free.waitForTimeout(500)
    await free.keyboard.up('ArrowRight')
    await free.waitForTimeout(600)
    const by = await round()
    assert.ok(by < at - 0.3, 'window: the arrow does not turn')
    await free.mouse.move(700, 400)
    await free.mouse.down({ button: 'middle' })
    await free.mouse.move(600, 400, { steps: 4 })
    await free.mouse.up({ button: 'middle' })
    await free.mouse.move(400, 400)
    await free.waitForTimeout(600)
    assert.ok(Math.abs((await round()) - by - 0.3) < 0.03, 'window: the middle button does not turn')
    for (const width of [1366, 1024, 800, 700]) {
      await free.setViewportSize({ width, height: 768 })
      await free.waitForTimeout(500)
      if (process.env.SHOTS) await free.screenshot({ path: `${process.env.SHOTS}/control-${colorScheme}-${width}.png` })
      const bar = await w(() => {
        const bar = document.querySelector('[data-hook="take-bar"]'), row = bar.parentElement.getBoundingClientRect(), list = [...bar.children].filter((e) => e.checkVisibility())
        const boxes = list.map((e) => e.getBoundingClientRect())
        return { out: boxes.some((b) => b.left < row.left - 0.5 || b.right > row.right + 0.5 || b.top < row.top - 0.5 || b.bottom > row.bottom + 0.5), over: boxes.some((b, i) => i && b.left < boxes[i - 1].right - 0.5), cut: list.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map((e) => `${e.dataset.hook ?? e.tagName} ${e.scrollWidth} in ${e.clientWidth}, ${e.scrollHeight} in ${e.clientHeight}`), has: list.map((e) => e.dataset.hook ?? e.dataset.cmd ?? e.tagName) }
      })
      same([bar.out, bar.over, bar.cut], [false, false, []], `window: the bar at ${width} px`)
      assert.ok(['STRONG', 'take-hits', 'control.leave'].every((x) => bar.has.includes(x)) && bar.has.includes('take-keys') === width > 1000, `window: at ${width} px the bar has ${bar.has}`)
    }
    const seen = await axe(free, '[data-ui="transport"]')
    same([seen.bad, seen.contrastIncomplete], [[], []], `window: axe, ${colorScheme}`)
    await free.context().close()
  }

  const touch = await user({ hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } })
  if (await touch.evaluate(() => !matchMedia('(any-pointer: fine)').matches)) same(await touch.evaluate(() => { const b = document.querySelector('[data-ui="trying"] [data-cmd="control.take"]'); return [b.disabled, b.title] }), [true, 'Tự điều khiển cần chuột và bàn phím'], 'window: without a mouse')
  else say('window: this browser has a mouse in spite of being a tablet, so the button is not off')
  await touch.context().close()
  say('window: saved, lost and found, without the mouse, four widths, two themes')
}

try {
  if (does('post')) {
    const page = await open(), v = (fn, arg) => page.evaluate(fn, arg)
    const before = await v(() => hand.state())
    // Given up half made.
    await v(async () => {
      const steps = hand.steps()
      for (let i = 0; i < 9; i++) steps.next(), await hand.picture()
      steps.return()
    })
    same(await v(() => hand.state()), before, 'a player that was given up left something')
    /** A fresh start, the presses, then leaving. */
    const fight = (list, until = 2.5) => v(async ([list, until]) => {
      await hand.takes()
      const post = hand.post(), { k } = hand.driven.player.body, stood = post.position.clone(), leans = []
      let near = Infinity, last = -1, shakes = [Infinity, -Infinity]
      const hits = await hand.plays(list, until, (t) => {
        const { x, z } = hand.hips(), angle = 2 * Math.acos(Math.min(1, Math.abs(post.quaternion.w)))
        near = Math.min(near, Math.hypot(post.position.x - x, post.position.z - z) / k)
        if (hand.driven.hits > last) (last = hand.driven.hits), leans.push(0)
        leans[leans.length - 1] = Math.max(leans[leans.length - 1], angle)
        if (angle > 1e-4) shakes = [Math.min(shakes[0], t), Math.max(shakes[1], t)]
      })
      const said = { hits, told: hand.told, near, leans, shakes: shakes[1] - shakes[0], moved: post.position.distanceTo(stood) / k, stood: stood.toArray(), blade: hand.stand.sword(), name: hand.stand.now().name }
      return { ...said, run: hand.leaves().inputs.length }
    }, [list, until])
    const one = await fight([[0.1, 'attack']], 1.5)
    same([one.hits, one.told, one.blade, one.name, one.run], [1, 1, 'grey', 'last-run', 1], 'the first cut from the start')
    assert.ok(one.stood[1] === 0 && one.stood[2] > 0.8, 'the post stands at ' + one.stood)
    assert.ok(one.leans[0] === 0 && one.leans[1] > 0.02 && one.leans[1] < 0.12 && one.shakes < 0.4, `it leans ${one.leans} for ${one.shakes} s`)
    const three = await fight([[0.1, 'attack'], [0.55, 'attack'], [1, 'attack']])
    same([three.hits, three.told], [3, 3], 'three cuts')
    assert.ok(three.moved > 0.3 && three.near > 0.4, `the hips came within ${three.near} and moved it by ${three.moved}`)
    same((await fight([[0.1, 'heavy']])).hits, 1, 'the heavy cut')
    // Seen from the front the post stands before the character, and from behind it is beyond.
    const shows = await v(async () => {
      const { commands } = window.__studio, seen = []
      await hand.takes()
      for (const side of ['front', 'behind']) {
        await commands.run('camera.from.' + side)
        for (const until = performance.now() + 1500; performance.now() < until; ) await hand.picture()
        seen.push(hand.post().material.opacity)
      }
      hand.leaves()
      await commands.run('camera.shot', 'full')
      for (const until = performance.now() + 1500; performance.now() < until; ) await hand.picture()
      return seen
    })
    assert.ok(shows[0] < 0.4 && shows[1] === 1, `before the character the post is ${shows[0]} of itself, behind it ${shows[1]}`)
    const away = await fight([[0.05, { x: 0, z: -1 }], [0.1, 'attack'], [0.2, { x: 0, z: 0 }]])
    same([away.hits, away.told, away.leans], [0, 0, [0]], 'a cut turned away')
    const walked = await fight([[0.1, { x: one.stood[0], z: one.stood[2] }]], 3)
    assert.ok(walked.moved > 1 && walked.near > 0.45 && walked.hits === 0, `walked into, it moved by ${walked.moved} with the hips ${walked.near} away`)
    same(await v(() => hand.state()), before, 'it is not as it was')

    // Another clip is asked for: whoever drives has left before it plays.
    await v(async () => (await hand.takes(), hand.plays([[0.1, 'attack']], 0.3)))
    same(await v(async () => (hand.stand.play('walk-1'), [hand.stand.now().name, !!hand.post(), hand.stand.sword()])), ['walk-1', false, null], 'another clip')
    await page.context().close()

    const other = await open({}, HAIRY)
    for (const [clip, still] of [['run-1', true], ['walk-1', false], ['seated-1', true], ['one-handed-sword-1', true]]) {
      const [was, is, swung] = await other.evaluate(async ([clip, still]) => {
        const { tl, commands } = window.__studio
        // A set that is only tried, or a clip of the list.
        await commands.run(tl.list().some((c) => c.name === clip) ? 'clip.play' : 'clip.add', clip)
        for (let n = 0; hand.stand.now().name !== clip; await hand.picture()) if (++n > 1500) throw Error(clip + ' does not play')
        tl.setStill(still)
        tl.stop(false)
        for (const until = performance.now() + 1500; performance.now() < until; ) await hand.picture()
        tl.stop(true)
        await hand.picture()
        const was = hand.state()
        await hand.takes()
        await hand.plays([[0.1, 'attack'], [0.5, 'skill']], 1)
        const swung = hand.state().bones.some((x, i) => Math.abs(x - was.bones[i]) > 0.05)
        hand.leaves()
        await hand.picture()
        await hand.picture()
        return [was, hand.state(), swung]
      }, [clip, still])
      assert.ok(swung, clip + ': nobody moved')
      same(is, was, `it is not as it was in ${clip}`)
    }
    await other.context().close()

    const calm = await open({ reducedMotion: 'reduce' })
    const quiet = await calm.evaluate(async () => {
      await hand.takes()
      const post = hand.post(), shades = new Set()
      let leans = 0
      const colour = () => post.material.color.getHexString(), was = colour()
      const hits = await hand.plays([[0.1, 'attack']], 1.5, () => ((leans = Math.max(leans, 1 - Math.abs(post.quaternion.w))), shades.add(colour())))
      return { hits, leans, shades: shades.size, back: colour() === was }
    })
    same(quiet, { hits: 1, leans: 0, shades: 2, back: true }, 'with less motion')
    await calm.context().close()
    say(`post: 1, 3, 1 and no hits; it leans over by ${(one.leans[1] * 57.3).toFixed(1)} degrees for ${one.shakes.toFixed(2)} s; walked into it slides ${walked.moved.toFixed(1)} m along`)
  }

  if (does('laid')) {
    const page = await open()
    if ((await page.getAttribute('#mute', 'aria-pressed')) === 'true') await page.click('#mute')
    const CLASH = 'eteru-weapon-clash', [CUT, WALK] = ['sword-slash-1', 'walk-1']
    const got = await page.evaluate(async ([CLASH, CUT, WALK]) => {
      const [{ placed }, { placedSounds }] = await Promise.all([import('/apps/studio/vfx/placed.ts'), import('/apps/studio/sfx/placed.ts')]), { vfx, sounds } = window.__studio
      const on = (clip, frame, more) => ({ item: 'figure', clip, frame, rated: true, ...more }), effect = (clip, frame, more) => on(clip, frame, { effect: CLASH, offset: [0, 0, 0], scale: 1, ...more })
      placed.keep([['cut', effect(CUT, 22)], ['walk', effect(WALK, 10)], ['later', effect('sword-heavy-1', 30)], ['trail', effect(CUT, 0, { effect: 'eteru-rock-splitter-iron', anchor: 'clip' })]])
      placedSounds.keep([['ring', on(CUT, 22, { sound: 'slot:clang', level: 1 })], ['step', on(WALK, 10, { sound: 'slot:clang', level: 1 })]])
      const starts = [], start = AudioBufferSourceNode.prototype.start
      let clock
      AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
        if (this.context instanceof AudioContext && this.buffer.duration > 0.01 && !this.loop) (clock = this.context), starts.push(Math.max(when, clock.currentTime))
        return start.call(this, when, ...more)
      }
      await hand.takes()
      // The first sound of a page wakes the browser's audio, whose clock may stand still for a moment then.
      await hand.plays([[0.1, 'attack']], 1.5)
      await vfx.settled()
      await sounds.settled()
      const built = vfx.placed().map((e) => [e.id, e.built, e.here]), seen = [], from = hand.seconds()
      starts.length = 0
      await hand.plays([[0.1, 'attack'], [1.4, 'attack'], [2.6, { x: 0, z: 1 }], [5.2, { x: 0, z: 0 }]], 6, () => seen.push({ t: hand.seconds(), clock: clock.currentTime, effects: Object.fromEntries(vfx.placed().map((e) => [e.id, e.seconds])), draws: vfx.placed().find((e) => e.id === 'trail').draws }))
      const { player } = hand.driven, laid = player.laid.filter(({ at }) => at >= from).map(({ motion, at, frame }) => ({ motion, at, frame })), { parts, open } = hand.stand.open()
      const round = player.motion(WALK).frames.length - 1
      hand.leaves()
      await hand.picture()
      await hand.picture()
      return { built, seen, starts, laid, parts, open, round, after: vfx.placed().map((e) => e.here) }
    }, [CLASH, CUT, WALK])
    same(got.built, [['cut', true, true], ['walk', true, true], ['later', true, true], ['trail', true, true]], 'what may come is not there')
    assert.ok(got.open.length > 9 && new Set(got.open).size === got.open.length && got.parts.every((p) => got.open.includes(p.clip)), 'the clips that may come')
    same([got.after, Math.max(...got.seen.map((s) => s.draws))], [[false, false, false, false], 0], 'after leaving, and the trail')
    // When they have to begin: the frame of the clip each time that motion was laid, and in each round of the walk.
    const cuts = got.laid.filter((l) => l.motion === CUT).map((l) => l.at + 22 / 60), walk = got.laid.find((l) => l.motion === WALK), ends = got.laid.find((l) => l.at > walk.at).at
    const steps = [0, 1, 2, 3, 4, 5].map((n) => walk.at + (10 - walk.frame + n * got.round) / 60).filter((t) => t >= walk.at && t < ends)
    assert.ok(cuts.length === 2 && steps.length > 1, `${cuts.length} cuts and ${steps.length} rounds`)
    /** Where an effect began anew, by the second it was in when it was seen first. */
    const begins = (id) => got.seen.flatMap(({ t, effects }, i) => (effects[id] !== null && (!i || got.seen[i - 1].effects[id] === null || effects[id] < got.seen[i - 1].effects[id]) && effects[id] < 0.2 ? [t - effects[id]] : []))
    const near = (got, want, by, what) => (assert.equal(got.length, want.length, `${what}: ${got} for ${want}`), Math.max(...got.map((t, i) => Math.abs(t - want[i])))), off = (is, by, what) => (assert.ok(is < by, `${what} is ${is} s off`), (1000 * is).toFixed(0))
    const heard = got.starts.map((at) => ((s) => s.t - (s.clock - at))(got.seen.find((s) => s.clock >= at) ?? got.seen.at(-1)))
    const late = [off(near(begins('cut'), cuts, 'cut'), 0.02, 'the spark of the cut'), off(near(begins('walk'), steps), 0.02, 'the spark of the walk'), off(near(heard, [...cuts, ...steps]), 0.06, 'a sound')]
    await page.context().close()
    say(`laid: 2 cuts and ${steps.length} rounds of a walk; the sparks are ${late[0]} and ${late[1]} ms off their frames at worst, the sounds ${late[2]} ms`)
  }

  if (does('cost')) {
    const page = await open()
    const cost = await page.evaluate(async () => {
      const middle = (list, share = 0.5) => [...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))]
      const steps = [], next = hand.steps, long = []
      hand.steps = function* () {
        for (const made = next(); ; ) {
          const from = performance.now(), step = made.next()
          steps.push(performance.now() - from)
          if (step.done) return step.value
          yield
        }
      }
      let seed = 7
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, one = (list) => list[Math.floor(chance() * list.length)]
      await hand.takes()
      const { stand } = hand, { tick } = stand, own = []
      stand.tick = (...of) => {
        const from = performance.now()
        tick.apply(stand, of)
        own.push(performance.now() - from)
      }
      let last = performance.now(), at = 0
      while (long.length < 300 || hand.seconds() < 12) {
        const t = hand.seconds()
        if (t >= at) {
          at = t + 0.1 + chance() * 0.5
          const way = chance() * 2 * Math.PI
          if (chance() < 0.4) hand.driven.go({ x: Math.sin(way), z: Math.cos(way), run: chance() < 0.5 })
          else hand.driven.press(one(['attack', 'attack', 'attack', 'heavy', 'skill', 'dodge', 'hurt']))
        }
        await hand.picture()
        const now = performance.now()
        long.push(now - last)
        last = now
      }
      stand.tick = tick
      const moves = hand.driven.player.laid.length, hits = hand.driven.hits
      hand.leaves()
      return { pictures: long.length, steps: [steps.length, middle(steps), Math.max(...steps)], long: [middle(long), middle(long, 0.95), Math.max(...long)], own: [middle(own), middle(own, 0.95), Math.max(...own)], moves, hits }
    })
    const ms = (list) => list.map((x) => x.toFixed(1)).join(' / ')
    say(`cost: made ready in ${cost.steps[0]} steps, ${ms(cost.steps.slice(1))} ms (median, longest); ${cost.pictures} pictures with ${cost.moves} motions and ${cost.hits} hits: ${ms(cost.long)} ms from one to the next (median, 95 of 100, longest), the stand alone ${ms(cost.own)} ms`)
    assert.ok(cost.long[0] <= 17.5, `a picture takes ${cost.long[0]} ms`)
    await page.context().close()
  }

  if (does('keys')) await keys()
  if (does('back')) await back()
  if (does('last')) await last()
  if (does('window')) await windows()

  same(errors, [])
  console.log('studio-control: ok')
} finally {
  await browser.close()
  await server.close()
}
