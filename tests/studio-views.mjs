// The views of the stage's camera on a build, headless and muted, on harbour (the numbers of the camera itself, for every
// kind of figure, are tests/studio-camera.mjs's):
//   node tests/studio-views.mjs <buildDir>       (or DIST=<buildDir>)
//   links   Links from before the exact sides open as they did (the keeper held in a walk, the crane with the dummy out, the
//           boathook on its turntable; also cam=0,0,1 and near=): eye and target as taken on commit 2c45270d. An exact side
//           is a word of its own in the link and opens again
//   sides   The camera's list has the three shots and the five exact sides with their keys. Chosen from the list, by the row
//           of digits and by the number pad the camera stands there, from the figure's own front: the keeper in a walk, the
//           crane beside the dummy, the boathook turned on its turntable. The list shows the name until the picture is
//           turned, and another item keeps it. "0" goes back to all of it
//   keys    No key does two things. With single keys off none of these acts, and none in a text field, with Alt on the
//           number pad, or where the picture does not show
// Nothing here links a shader program, and a held view writes nothing to the page. No page error anywhere.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { buildDir, launch, mutations } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-views.mjs <buildDir>', true)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14351, strictPort: false } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const say = (...a) => console.log('  ' + a.join(' '))
const near0 = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const { PI } = Math

const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript(() => {
  window.__links = 0
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const link = C.prototype.linkProgram
    C.prototype.linkProgram = function (...a) { window.__links++; return link.apply(this, a) }
  }
})
const ev = (fn, arg) => page.evaluate(fn, arg)
const run = (id, args) => ev(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const open = async (query) => {
  await page.goto(demoURL(base + 'studio?' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await ev(() => window.__studio.ready)
}
const view = () => ev(() => { const v = window.__studio.view(); return [...v.eye, ...v.target] })
/** The view once the camera stands still. */
async function still() {
  let was = ''
  for (let i = 0; i < 80; i++) {
    const v = await view(), now = v.map((x) => x.toFixed(5)).join()
    if (now === was) return v
    was = now
    await page.waitForTimeout(150)
  }
  throw Error('the camera does not come to rest')
}
/** A key of the number pad while it types digits; Playwright's own `Numpad5` is the one that does not (Clear, Home). */
const cdp = await page.context().newCDPSession(page)
const pad = async (d, modifiers = 0) => {
  const key = { key: d, code: 'Numpad' + d, location: 3, windowsVirtualKeyCode: 96 + +d, modifiers }
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
}
/** From where it looks: round from +z and up. */
const from = ([x, y, z, tx, ty, tz]) => ({ round: Math.atan2(x - tx, z - tz), up: Math.atan2(y - ty, Math.hypot(x - tx, z - tz)), far: Math.hypot(x - tx, y - ty, z - tz) })
const bar = () => ev(() => { const s = document.querySelector('#studio [data-act="shot"]'); return { value: s.value, text: s.selectedOptions[0]?.textContent, shot: window.__studio.snapshot().shot } })

const WALK = 'ws=animation&item=keeper&clip=walk&t=0.4'
const SIDES = { front: [0, 0, '5'], right: [-PI / 2, 0, '4'], left: [PI / 2, 0, '6'], behind: [PI, 0, '7'], above: [0, (89.9 * PI) / 180, '8'] }

try {
  // ---- links ----
  const BEFORE = {
    [WALK]: [1.390375, 301.193579, -66.19105, 0, 300.95, -70],
    [WALK + '&shot=portrait']: [0.262485, 301.518999, -69.08718, 0, 301.5, -70],
    [WALK + '&shot=back']: [-1.188685, 301.516837, -73.842694, 0, 300.95, -70],
    [WALK + '&cam=0,0,1']: [0, 300.95, -65.93791, 0, 300.95, -70],
    [WALK + '&shot=portrait&cam=-1.2,1.25,1.7']: [-0.474637, 303.03261, -69.815471, 0, 301.5, -70],
    [WALK + '&cam=0.31,0.15,1&near=0.31,1.12,0.2,0.9']: [0.58147, 301.254494, -68.952524, 0.31, 301.12, -69.8],
    'ws=character&item=crane': [1.819963, 1.568838, 4.985811, 0, 1.25, 0],
    'ws=character&item=crane&dummy=1': [8.259109, 1.947388, 0.585693, 0, 1.45, 0],
    'ws=character&item=crane&cam=0,0,1&dummy=1': [7.571173, 1.45, 3.388312, 0, 1.45, 0],
    'ws=character&item=w:boathook': [1.521489, 301.511549, 74.168138, 0, 301.245, 70],
    'ws=character&item=w:boathook&cam=0,0,1': [0, 301.245, 74.445149, 0, 301.245, 70],
    'ws=character&item=w:boathook&shot=portrait': [0.262485, 300.725799, 70.91282, 0, 300.7068, 70],
  }
  for (const [link, was] of Object.entries(BEFORE)) {
    await open(link)
    const now = await still()
    assert(now.every((x, i) => Math.abs(x - was[i]) < 2e-5), `${link}: ${now.map((x) => +x.toFixed(6))} for ${was}`)
  }
  say(`links: ${Object.keys(BEFORE).length} from before open as they did`)

  // ---- sides ----
  await open(WALK)
  await still()
  const list = await ev(() => [...document.querySelectorAll('#studio [data-act="shot"] optgroup')].map((g) => [g.label, [...g.children].map((o) => [o.dataset.shot, o.textContent])]))
  assert.deepEqual(list, [
    ['Góc máy', [['full', 'Toàn thân'], ['portrait', 'Chân dung'], ['back', 'Phía sau']]],
    ['Góc chính xác', [['front', 'Chính diện · 5'], ['right', 'Bên phải · 4'], ['left', 'Bên trái · 6'], ['behind', 'Sau lưng · 7'], ['above', 'Từ trên · 8']]],
  ], 'the list of the camera')
  /** The camera stands on that side of a figure whose own front is `front`, and the bar says its name. */
  async function stands(side, front, how) {
    const v = await still(), { round, up } = from(v), off = [near0(round - front - SIDES[side][0]), up - SIDES[side][1]]
    assert(off.every((x) => Math.abs(x) < 0.002), `${how}, ${side}: ${off.map((x) => x.toFixed(4))} rad beside it`)
    const b = await bar()
    assert.deepEqual([b.value, b.shot, b.text.endsWith(SIDES[side][2])], [side, side, true], `${how}, ${side}: ${JSON.stringify(b)}`)
    return v
  }
  /** Every side: from the list, by the row and by the number pad. */
  async function all(front, how) {
    for (const side of Object.keys(SIDES)) {
      await page.selectOption('#studio [data-act="shot"]', side)
      await stands(side, front, how + ', from the list')
    }
    await ev(() => document.activeElement?.blur())
    for (const side of Object.keys(SIDES)) {
      await page.keyboard.press('Digit' + SIDES[side][2])
      await stands(side, front, how + ', by its key')
    }
    for (const side of Object.keys(SIDES)) {
      await pad(SIDES[side][2])
      await stands(side, front, how + ', from the number pad')
    }
  }
  const links = await ev(() => window.__links)
  await all(0, 'the keeper in a walk')
  // The link has the word alone; opened again it stands there. Turned, it has the angle too.
  await run('camera.from.left')
  await still()
  assert.deepEqual(await ev(() => { const q = new URL(window.__studio.link(), location.href).searchParams; return [q.get('shot'), q.get('cam')] }), ['left', null], 'the link of an exact side')
  const doc = await mutations(page)
  await run('play.toggle')
  await page.waitForTimeout(900)
  const idle = await doc()
  await run('camera.shot', 'full')
  await still()
  const doc2 = await mutations(page)
  await page.waitForTimeout(900)
  assert(idle <= (await doc2()) * 1.5 + 5, `an exact side writes to the page: ${idle}`)
  await run('camera.from.left')
  await run('time.start')
  await still()
  const cell = await ev(() => { const r = window.__studio.ui.viewport(); return [r.x + r.width / 2, r.y + r.height / 2] })
  await page.mouse.move(...cell)
  await page.mouse.wheel(0, -300)
  await still()
  assert.equal((await bar()).value, 'left', 'zoomed, an exact side has no name any more')
  await page.mouse.down()
  await page.mouse.move(cell[0] + 40, cell[1], { steps: 4 })
  await page.mouse.up()
  const turned = await still(), named = await bar()
  assert.deepEqual([named.value, named.text], ['', 'Tùy chỉnh'], 'turned by hand, the list still names the exact side')
  assert(Math.abs(near0(from(turned).round - PI / 2 + 0.32)) < 1e-3, 'a drag of an exact side starts elsewhere')
  // All of it, from there.
  await page.keyboard.press('0')
  const whole = from(await still())
  assert(Math.abs(near0(whole.round - from(turned).round)) < 1e-4 && whole.far > from(turned).far * 1.2, '"0" does not show all of it from the same side')
  // Straight down is as far as a drag goes.
  await page.mouse.move(cell[0], cell[1] - 200)
  for (let i = 0; i < 2; i++) { await page.mouse.down(); await page.mouse.move(cell[0], cell[1] + 200, { steps: 8 }); await page.mouse.up(); await page.mouse.move(cell[0], cell[1] - 200) }
  assert(Math.abs(from(await still()).up - SIDES.above[1]) < 1e-3, 'a drag does not look down to 89.9°')
  assert.equal(await ev(() => window.__links), links, 'a view compiles a shader program')

  // Another item keeps an exact side, and the dummy and the turntable do not move it.
  await run('camera.from.right')
  await ev(() => window.__studio.choose('crane'))
  await stands('right', 0, 'the crane after the keeper')
  await ev(() => window.__studio.choose('w:boathook'))
  await stands('right', 0, 'the boathook after the crane')
  await run('camera.spin')
  await page.waitForTimeout(1500)
  assert.equal((await bar()).value, '', 'the boathook turns, and the list still names an exact side of it')
  await run('camera.spin')
  const stood = await still()
  await run('camera.from.right')
  const seen = await still()
  assert(Math.abs(near0(from(seen).round - from(stood).round)) > 0.3, 'the exact side of a turned boathook is not from its own front')
  await stands('right', near0(from(seen).round + PI / 2), 'the turned boathook')
  await open('ws=character&item=crane&dummy=1')
  await still()
  await all(0, 'the crane beside the dummy')
  await open(WALK + '&shot=behind')
  await stands('behind', 0, 'opened from its link')
  say('sides: from the list, the row and the number pad, on the keeper, the crane with the dummy and the boathook')

  // ---- keys ----
  assert.deepEqual(await ev(() => window.__studio.commands.conflicts()), [], 'two commands share a key')
  const DIGITS = [...'0123456789']
  const same = async (what, press) => {
    const was = await still(), s = JSON.stringify(await ev(() => window.__studio.snapshot()))
    for (const d of DIGITS) await press(d)
    assert.deepEqual([(await still()).map((x) => +x.toFixed(4)), JSON.stringify(await ev(() => window.__studio.snapshot()))], [was.map((x) => +x.toFixed(4)), s], what)
  }
  await run('camera.shot', 'full')
  await run('keys.single', false)
  await same('with single keys off a digit does something', (d) => page.keyboard.press('Digit' + d))
  await same('with single keys off the number pad does something', pad)
  await run('keys.single', true)
  await same('the number pad does something while it types no digits', (d) => page.keyboard.press('Numpad' + d))
  await same('Alt and the number pad do something', (d) => pad(d, 1))
  await page.keyboard.press('Control+k')
  await page.waitForFunction(() => window.__studio.palette.shown)
  await same('a digit typed in a field does something', (d) => page.keyboard.press('Digit' + d))
  await page.keyboard.press('Escape')
  await run('ws.show', 'library')
  await page.waitForTimeout(500)
  assert.deepEqual(await ev(() => window.__studio.commands.list().filter((c) => /^camera\.(from\.|all)/.test(c.id)).map((c) => c.enabled)), [false, false, false, false, false, false], 'an exact side where the picture does not show')
  say('keys: one thing each, off with single keys, not in a field, with Alt or behind a page')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
