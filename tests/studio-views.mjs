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
//   moved   Shift and drag, or the middle button, moves the picture of the keeper and of the boathook: what the picture is
//           about goes 200 px with the mouse, within 2, from 0.4 m, 1 m and all of it. Pressing alone changes no pixel. The
//           link has the place to a millimetre; no words of the page are marked; while a line is measured every drag is the
//           line's, and it says so; the picture of the item in the grid is not taken from a moved view. What the mouse does
//           stands whole in the status bar down to 820 px, in both languages
//   close   "Close to" in the list and in Ctrl+K: the arms, the hands and the feet of the keeper, from the side one looks from; the crane
//           and the boathook have none, and the list does not offer them. Close to the feet no frame of the walk on the spot
//           has an ankle or a toe outside the picture, from any side, whichever frame it was asked on, in a narrow window too.
//           An agent sees an arm from where it did before, is told what it sees, and that a part which is none moved nothing
//   workshop  The Character workshop shows its own character whole after a close view of the item, from the same side, and
//           so does the step after Expressions when an exact side was chosen there
//   keys    No key does two things. With single keys off none of these acts, and none in a text field, with Alt on the
//           number pad, or where the picture does not show
// Nothing here links a shader program, and a held view writes nothing to the page. No page error anywhere.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
    ['Lại gần', [['left_arm', 'Tay trái'], ['right_arm', 'Tay phải'], ['left_hand', 'Bàn tay trái'], ['right_hand', 'Bàn tay phải'], ['feet', 'Bàn chân'], ['all', 'Toàn bộ · 0']]],
    ['Phối cảnh', [['flat', 'Không phối cảnh · 9']]],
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
  // Its turntable turns it, under a camera that stands still; then its right side is where the turntable took it.
  const before = await still()
  await run('camera.spin')
  await page.waitForTimeout(1500)
  assert.equal((await bar()).value, '', 'the boathook turns, and the list still names an exact side of it')
  await run('camera.spin')
  assert((await still()).every((x, i) => Math.abs(x - before[i]) < 1e-5), 'the camera goes round with the boathook')
  const turnedBy = await ev(() => window.__studio.weapon().turned)
  assert(turnedBy > 0.3, 'the boathook did not turn: ' + turnedBy)
  await run('camera.from.right')
  await stands('right', turnedBy, 'the turned boathook')
  await open('ws=character&item=crane&dummy=1')
  await still()
  await all(0, 'the crane beside the dummy')
  await open(WALK + '&shot=behind')
  await stands('behind', 0, 'opened from its link')
  say('sides: from the list, the row and the number pad, on the keeper, the crane with the dummy and the boathook')

  // ---- moved ----
  /** Where a point of the stage is in the picture: px of the page from its middle, to the right and down. */
  const place = (v, [x, y, z], tall) => {
    const { round: a, up: b } = from(v), d = [x - v[0], y - v[1], z - v[2]], along = (w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]
    const px = tall / (2 * Math.tan(PI / 12)) / along([-Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b)])
    return [along([Math.cos(a), 0, -Math.sin(a)]) * px, -along([-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]) * px]
  }
  const shown = () => ev(() => { const r = window.__studio.ui.viewport(); return { x: r.x, y: r.y, width: r.width, height: r.height } })
  async function drag(dx, dy, { shift = true, button = 'left' } = {}) {
    const r = await shown(), at = [Math.round(r.x + r.width / 2 - dx / 2), Math.round(r.y + r.height / 2 - dy / 2)]
    await page.mouse.move(...at)
    if (shift) await page.keyboard.down('Shift')
    await page.mouse.down({ button })
    if (dx || dy) await page.mouse.move(at[0] + dx, at[1] + dy, { steps: 9 })
    await page.mouse.up({ button })
    if (shift) await page.keyboard.up('Shift')
  }
  /** The picture itself, without what lies on it. */
  const pixels = async () => {
    const r = await shown()
    return (await page.screenshot({ clip: { x: r.x + 60, y: r.y + 60, width: r.width - 120, height: r.height - 160 } })).toString('base64')
  }
  /** Same picture. A pixel on an edge may come out one step beside from one drawing to the next. */
  const alike = async (a, b) => a === b || page.evaluate(async (two) => {
    const [x, y] = await Promise.all(two.map(async (png) => {
      const is = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), on = new OffscreenCanvas(is.width, is.height).getContext('2d')
      on.drawImage(is, 0, 0)
      return on.getImageData(0, 0, is.width, is.height).data
    }))
    return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) <= 1)
  }, [a, b])
  /** The picture at rest: from 0.4 m the last hundredth of a millimetre still colours an edge. */
  async function rest() {
    for (let i = 0, was = ''; i < 40; i++) {
      const now = await pixels()
      if (now === was) return now
      was = now
      await page.waitForTimeout(250)
    }
    throw Error('the picture does not come to rest')
  }
  const near = (far) => '&cam=0.35,0.06,1&near=0.05,1.1,0.05,' + far
  for (const what of [WALK, 'ws=character&item=w:boathook'])
    for (const far of ['', near(0.4), near(1)]) {
      await open(what + far)
      if (what === WALK) await ev(() => window.__studio.tl.stop(true))
      const was = await still(), before = await rest()
      await drag(0, 0)
      await drag(0, 0, { shift: false, button: 'middle' })
      await page.waitForTimeout(400)
      const pressed = await still()
      assert(pressed.every((x, i) => Math.abs(x - was[i]) < 1e-5) && await alike(await pixels(), before), `${what}${far}: pressing changes the picture`)
      for (const [dx, dy, how] of [[200, 0, {}], [0, -200, {}], [-120, 160, { shift: false, button: 'middle' }]]) {
        const a = await still()
        await drag(dx, dy, how)
        const b = await still(), [x, y] = place(b, a.slice(3), (await shown()).height)
        assert(Math.hypot(x - dx, y - dy) < 2, `${what}${far}: moved by ${x.toFixed(1)}, ${y.toFixed(1)} px for ${dx}, ${dy}`)
      }
      assert.deepEqual([(await bar()).text, await ev(() => document.querySelector('#studio [data-act="shot"]').title)], ['Tùy chỉnh', 'Bạn đã xoay, dời hoặc zoom hình: chọn một góc máy để về lại'], 'the list names a shot that was moved')
    }
  // A QA bundle carries the state: its published form names every field.
  const form = JSON.parse(readFileSync(new URL('../apps/docs/src/schemas/qa-bundle.schema.json', import.meta.url), 'utf8')).properties.state.properties
  assert.deepEqual(await ev(() => Object.keys(window.__studio.snapshot())).then((all) => [all.includes('near'), all.filter((k) => !form[k])]), [true, []], 'fields of the state that the form of a QA bundle leaves out')
  // By key, and the link of it.
  await open(WALK)
  await ev(() => window.__studio.tl.stop(true))
  const stoodAt = await still()
  await page.focus('#studio [data-hook="picture"]')
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowUp']) await page.keyboard.press('Alt+Shift+' + key)
  const byKey = await still(), tall = (await shown()).height, went = place(byKey, stoodAt.slice(3), tall)
  assert(Math.hypot(went[0] + tall / 10, went[1] + tall / 5) < 2, `three arrows with Alt and Shift: ${went}`)
  assert.equal(await ev(() => window.__studio.snapshot().t), 0.4, 'the arrows move the timeline too')
  const link = await ev(() => window.__studio.link())
  assert.match(new URL(link, base).searchParams.get('near'), /^(-?\d+(\.\d{1,3})?,){3}\d+(\.\d{1,3})?$/)
  await page.goto(new URL(link, base).href)
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await ev(() => window.__studio.ready)
  const again = await still()
  assert(again.every((x, i) => Math.abs(x - byKey[i]) < 0.004), `the link of a moved picture: ${again} for ${byKey}`)
  // Nothing of the page is marked by Shift and the mouse, after a click on words (below them stand buttons).
  await page.click('#studio [data-ui="clip-facts"] > p')
  await drag(150, 40)
  assert.equal(await ev(() => getSelection().toString()), '', 'Shift and drag marks words of the page')
  assert.deepEqual(await ev(() => [...document.querySelectorAll('#studio [data-hook="status-hints"] span')].filter((e) => e.checkVisibility()).map((e) => e.textContent)), ['Kéo để xoay', 'Shift và kéo để dời', 'Cuộn để zoom'])
  // Nothing of the status bar is cut off in a narrow window; the way to move the picture goes first.
  for (const studioLang of ['vi', 'en']) {
    const narrow = await browser.newPage({ viewport: { width: 1024, height: 700 }, studioLang })
    await narrow.goto(demoURL(base + 'studio?' + WALK))
    await narrow.waitForSelector('canvas[data-ready]', { timeout: 120000 })
    await narrow.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    for (const [width, hints] of [[1024, 3], [990, 3], [960, 2], [900, 2], [820, 2]]) {
      await narrow.setViewportSize({ width, height: 700 })
      await narrow.waitForTimeout(300)
      const got = await narrow.evaluate(() => {
        const bar = document.querySelector('#studio [data-ui="status"]').getBoundingClientRect(), right = (sel) => [...document.querySelectorAll('#studio [data-ui="status"] ' + sel)].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().right)
        const hints = right('[data-hook="status-hints"] > span'), [fps] = right('[data-hook="status-fps"]')
        return { hints: hints.length, over: Math.round(Math.max(fps, ...hints) - bar.right) }
      })
      assert(got.hints === hints && got.over <= 0, `the status bar at ${width} px, ${studioLang}: ${JSON.stringify(got)}`)
    }
    await narrow.close()
  }
  // While a line is measured every drag is the line's.
  await run('ui.show', 'dock:measure')
  await run('measure.line')
  const measured = await still(), words = () => ev(() => document.getElementById('studio').innerText)
  assert.match(await words(), /Lúc này kéo kiểu nào cũng là đo/, 'measuring a line does not say that every drag is its')
  await drag(100, 0)
  await drag(100, 0, { shift: false, button: 'middle' })
  assert.match(await words(), /Đoạn: .* H/, 'a drag with Shift or the middle button measures nothing')
  assert((await still()).every((x, i) => Math.abs(x - measured[i]) < 1e-5), 'a drag that measures moves the picture')
  await run('measure.line')
  // The grid of Nhân vật keeps the picture of the whole item.
  await page.evaluate(() => localStorage.clear())
  await open('ws=character&item=keeper&cam=0.35,0.06,1&near=0.4,1.3,0,3')
  await still()
  await page.waitForTimeout(4000)
  const tile = () => ev(() => [...document.querySelectorAll('#studio [data-item="keeper"] img')].filter((i) => i.src).length)
  assert.equal(await tile(), 0, 'the grid shows the keeper as a moved picture has it')
  await run('camera.shot', 'full')
  await page.waitForFunction(() => document.querySelector('#studio [data-item="keeper"] img')?.src, null, { timeout: 20000 })
  say('moved: 200 px with the mouse, by key, its link, the line, the grid')

  // ---- close ----
  await open(WALK)
  await ev(() => window.__studio.tl.stop(true))
  await still()
  const compiled = await ev(() => window.__links)
  const parts = () => ev(() => { const s = document.querySelector('#studio [data-act="shot"]'); s.dispatchEvent(new PointerEvent('pointerdown')); return [...s.options].filter((o) => ['left_arm', 'right_arm', 'left_hand', 'right_hand', 'feet', 'all'].includes(o.value) && !o.hidden && !o.disabled).map((o) => o.value) })
  assert.deepEqual(await parts(), ['left_arm', 'right_arm', 'left_hand', 'right_hand', 'feet', 'all'], 'what the keeper has')
  const bones = () => ev(() => Object.fromEntries(window.__studio.rig.bones().map((b) => [b.name, [...b.matrixWorld.elements].slice(12, 15)])))
  for (const [part, side] of [['left_arm', 'Left'], ['right_arm', 'Right']]) {
    const a = from(await still())
    await page.selectOption('#studio [data-act="shot"]', part)
    const v = await still(), b = from(v), at = await bones(), half = at[side + 'LowerArm'].map((x, i) => (x + at[side + 'Hand'][i]) / 2)
    assert(Math.abs(near0(b.round - a.round)) < 1e-3 && Math.abs(b.up - a.up) < 1e-3 && b.far < 1.2, `${part}: seen from elsewhere: ${JSON.stringify([a, b])}`)
    assert(Math.hypot(...half.map((x, i) => x - v[3 + i])) < 0.02, `${part}: the picture is about ${v.slice(3)}, the arm at ${half}`)
    assert.equal((await bar()).text, 'Tùy chỉnh', part)
  }
  // HU6: a hand is nearer than its arm, from the side one looks from too.
  for (const [part, side] of [['left_hand', 'Left'], ['right_hand', 'Right']]) {
    const a = from(await still())
    await page.selectOption('#studio [data-act="shot"]', part)
    const v = await still(), b = from(v), wrist = (await bones())[side + 'Hand']
    assert(Math.abs(near0(b.round - a.round)) < 1e-3 && Math.abs(b.up - a.up) < 1e-3 && b.far < 0.8, `${part}: seen from elsewhere: ${JSON.stringify([a, b])}`)
    assert(Math.hypot(...wrist.map((x, i) => x - v[3 + i])) < 0.12, `${part}: the picture is about ${v.slice(3)}, the wrist at ${wrist}`)
  }
  // An agent and the motion check see an arm from where it is seen best, as before (taken on commit 2c45270d).
  for (const [camera, was] of [['left_arm', [0.939627, 301.135861, -69.698391, 0.27, 301.019, -70.085]], ['right_arm', [-0.816748, 301.135861, -69.368252, -0.27, 301.019, -69.915]]]) {
    await ev((camera) => window.__studio.agent({ does: 'open', args: { item: 'keeper', clip: 'walk', frame: 24, camera } }), camera)
    const v = await still()
    assert(v.every((x, i) => Math.abs(x - was[i]) < 2e-5), `an agent at the ${camera}: ${v} for ${was}`)
  }
  // An agent is told what it sees.
  const told = () => ev(() => window.__studio.agent({ does: 'state', args: {} }).then((r) => r.answer.view))
  assert.match(await told(), /, close to one part$/)
  await run('camera.shot', 'full')
  await still()
  assert.match(await told(), /, all of it$/)
  await run('camera.closeTo', 'feet')
  await still()
  assert.match(await told(), /, close to one part$/, 'the feet')
  await run('camera.shot', 'full')
  await run('camera.move.left')
  await still()
  assert.match(await told(), /, not about its middle, so part of it may be outside the picture$/)
  // A part that is none: nothing moves, and an agent hears it.
  const wasAt = await still()
  for (const args of ['left_knee', 'left_foot', 'head', 'toString', undefined]) {
    assert.equal(await run('camera.closeTo', args), false, `camera.closeTo ${args} says that it went there`)
    assert((await still()).every((x, i) => Math.abs(x - wasAt[i]) < 1e-5), `camera.closeTo ${args} goes somewhere`)
  }
  const none = await ev(() => window.__studio.agent({ does: 'run', args: { command: 'camera.closeTo', args: 'left_foot' } }).then((r) => r.answer))
  assert.deepEqual([none.gave, /did nothing.*left_arm, right_arm, left_hand, right_hand or feet/.test(none.note)], [false, true], JSON.stringify(none))
  // Every frame of the walk.
  const FEET = ['LeftFoot', 'LeftToes', 'RightFoot', 'RightToes'], walk = []
  for (let f = 0; f < 72; f++) {
    await ev((t) => { window.__studio.tl.seek(t); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) }, f / 60)
    const at = await bones()
    walk.push(FEET.map((n) => at[n]))
  }
  const goes = [0, 1, 2].map((i) => { const all = walk.flat().map((p) => p[i]); return Math.max(...all) - Math.min(...all) })
  assert(goes[2] > 0.6 && goes[0] < 0.4, 'the keeper does not walk on the spot: ' + goes)
  const tight = []
  for (const size of [{ width: 1366, height: 768 }, { width: 700, height: 900 }]) {
    await page.setViewportSize(size)
    await page.waitForTimeout(400)
    const { width, height } = await shown()
    for (const f of [0, 9, 20, 41])
      for (const side of ['full', ...Object.keys(SIDES)]) {
        await run('camera.shot', side)
        await ev((t) => window.__studio.tl.seek(t), f / 60)
        await run('camera.closeTo', 'feet')
        const v = await still()
        const out = walk.flat().map((p) => place(v, p, height)).map(([x, y]) => Math.max(Math.abs(x) / (width / 2), Math.abs(y) / (height / 2)))
        assert(Math.max(...out) < 1, `close to the feet on frame ${f} from ${side}, in ${Math.round(width)}x${Math.round(height)}: a foot at ${Math.max(...out).toFixed(2)} of the way to the edge`)
        tight.push(Math.max(...out))
        assert.equal((await bar()).value, side === 'full' ? '' : side, 'close to the feet from ' + side)
      }
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  assert(Math.max(...tight) > 0.6, 'close to the feet is not close: ' + Math.max(...tight))
  // By name, from Ctrl+K.
  await run('camera.shot', 'full')
  const whole2 = from(await still())
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Control+k')
  await page.waitForFunction(() => window.__studio.palette.shown)
  await page.keyboard.type('lai gan ban chan')
  await page.waitForTimeout(300)
  await page.keyboard.press('Enter')
  assert(from(await still()).far < whole2.far * 0.7, 'Ctrl+K does not go close to the feet')
  for (const id of ['crane', 'w:boathook']) {
    await ev((id) => window.__studio.choose(id), id)
    await still()
    assert.deepEqual(await parts(), ['all'], `the list offers parts ${id} has not`)
    assert.equal(await ev(() => window.__studio.commands.list().find((c) => c.id === 'camera.closeTo').enabled), false)
  }
  await ev(() => window.__studio.choose('keeper'))
  await still()
  assert.deepEqual(await parts(), ['left_arm', 'right_arm', 'left_hand', 'right_hand', 'feet', 'all'], 'the keeper again')
  assert.equal(await ev(() => window.__links), compiled, 'going close compiles a shader program')
  say(`close: the arms, the hands, and the feet in 72 frames, at most ${Math.max(...tight).toFixed(2)} of the way to the edge; none for the crane and the boathook`)

  // ---- workshop ----
  await open('ws=character&item=keeper&avatars=mock')
  await still()
  await run('camera.from.left')
  await run('camera.closeTo', 'left_arm')
  await still()
  /** All of who stands there, from that side, with its name in the list. */
  const wholeFrom = async (side, how) => {
    await page.waitForTimeout(500)
    const v = await still(), { at, box } = await ev(() => window.__studio.view()), middle = [at[0], (box.low + box.high) / 2, at[2]], tall = (box.high - box.low) / (2 * Math.tan(PI / 12))
    assert(Math.hypot(...middle.map((x, i) => x - v[3 + i])) < 0.12 && from(v).far > tall, `${how}: ${from(v).far.toFixed(2)} m from ${v.slice(3).map((x) => +x.toFixed(2))}, its middle is ${middle.map((x) => +x.toFixed(2))}`)
    assert.deepEqual([(await bar()).value, await ev(() => window.__studio.snapshot().near ?? null)], [side, null], how)
  }
  await run('ws.show', 'charakuru')
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
  await run('avatar.pick', await ev(() => window.__studio.avatar.state().characters.find((c) => c.place === 'finished').id))
  await wholeFrom('left', "the workshop's character after an arm of the keeper")
  await run('avatar.step', 'expressions')
  await page.waitForTimeout(500)
  assert.equal((await bar()).value, 'portrait', 'Expressions does not open on the head')
  await still()
  await run('camera.from.front')
  await still()
  await run('avatar.step', 'review')
  await wholeFrom('front', 'the step after Expressions, left from the front')
  await run('avatar.step', 'expressions')
  await still()
  await run('avatar.step', 'review')
  await wholeFrom('front', 'the step after Expressions')
  await run('ws.show', 'character')
  await wholeFrom('front', 'the keeper after the workshop')
  await run('camera.shot', 'portrait')
  await run('camera.move.left')
  await still()
  await run('ws.show', 'charakuru')
  await wholeFrom('', "the workshop's character after a portrait that was moved")
  assert.equal((await bar()).shot, 'full')
  say('workshop: its character whole, after a close view and after Expressions')

  // ---- keys ----
  await open(WALK)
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
  for (const c of await ev(() => window.__studio.commands.list().filter((c) => c.id.startsWith('camera.')).flatMap((c) => c.keys)))
    assert(/^\d$/.test(c) || /Ctrl|Alt/.test(c), 'a key of the camera that goes on with single keys off: ' + c)
  await run('keys.single', true)
  await same('the number pad does something while it types no digits', (d) => page.keyboard.press('Numpad' + d))
  await same('Alt and the number pad do something', (d) => pad(d, 1))
  await page.keyboard.press('Control+k')
  await page.waitForFunction(() => window.__studio.palette.shown)
  await same('a digit typed in a field does something', (d) => page.keyboard.press('Digit' + d))
  await page.keyboard.press('Escape')
  await run('ws.show', 'library')
  await page.waitForTimeout(500)
  assert.deepEqual(await ev(() => window.__studio.commands.list().filter((c) => /^camera\.(from\.|all|move\.|closeTo)/.test(c.id)).map((c) => c.enabled)), Array(11).fill(false), 'an exact side where the picture does not show')
  say('keys: one thing each, off with single keys, not in a field, with Alt or behind a page')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
