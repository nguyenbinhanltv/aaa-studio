// HU22, the view without perspective (apps/studio/camera.ts `flat`, key 9). On a build, headless and muted, in a project made
// in the Studio, whose stage follows the lens, and on harbour, whose own stage does not.
//   node tests/studio-flat.mjs <buildDir> [drawn|held|keys|effect|other|agent]
//   drawn    three posts of 1.7 m, 30 cm apart in depth, in a picture 1080 px high: from the front and from the side two ends 30 cm
//            apart lie at most 2 px apart at the edge of the picture (about 40 with perspective), each post is as tall as the
//            middle one within 0.5 %, and the middle one keeps its height within 1 % when the key is pressed. Turned, close to
//            a point and in a narrow window it is so too
//   held     sixty frames of a held clip are the same to the pixel, and turning round by itself links no shader
//   keys     9 in both rows of digits, the row of the camera's list, the button in its bar, which shows only then; every angle
//            keeps it; the link has a word for it, and one without opens as before; a note goes back to it; the ground, the
//            lines of the floor and "come close" are where they were; nothing with single keys off
//   effect   where an effect stands on the clip the key does nothing and says why; on before, the picture has perspective until
//            another clip plays, and the bar says so
//   other    on the stage of harbour nothing changes, by key, by link and by the list, and the reason is there
//   agent    a picture without perspective when it is asked for, and the user's view as it was after it; the answer says so and
//            its spot is the same either way; refused with a reason on harbour
import './lib/harbour.mjs'
import './lib/demo-url.mjs' // AAA_HOME on a temporary folder
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { buildDir, launch } from './lib/studio-page.mjs'
import { axe, loadAxe } from './lib/studio-ui-a11y.mjs'
import { clipGlb, glb } from './lib/clip-glb.mjs'

const PARTS = { drawn, held, keys, effect, other, agent }
const outDir = buildDir('node tests/studio-flat.mjs <buildDir> [' + Object.keys(PARTS).join('|') + ']', true)
const parts = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PARTS)
for (const p of parts) if (!PARTS[p]) { console.error('unknown part ' + p); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14447, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const errors = []
const say = (...a) => console.log('[studio-flat]', ...a)
const same = assert.deepEqual

async function ask(route, body) {
  const r = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  assert.ok(r.ok, `${route}: ${r.status} ${await r.clone().text()}`)
  return r.json()
}
/** Posts of 1.7 m, 6 cm wide and deep, all of one red: at the left one 30 cm nearer than that in the middle, at the right one
 *  30 cm behind it. */
const POSTS = { near: [-0.3, 0.3], middle: [0, 0], behind: [0.3, -0.3] }
function posts() {
  const w = 0.03, h = 1.7, p = [], n = [], idx = []
  for (const [normal, corners] of [
    [[0, 0, 1], [[-w, 0, w], [w, 0, w], [w, h, w], [-w, h, w]]],
    [[0, 0, -1], [[w, 0, -w], [-w, 0, -w], [-w, h, -w], [w, h, -w]]],
    [[1, 0, 0], [[w, 0, w], [w, 0, -w], [w, h, -w], [w, h, w]]],
    [[-1, 0, 0], [[-w, 0, -w], [-w, 0, w], [-w, h, w], [-w, h, -w]]],
    [[0, 1, 0], [[-w, h, w], [w, h, w], [w, h, -w], [-w, h, -w]]],
  ]) {
    const at = p.length / 3
    for (const c of corners) p.push(...c), n.push(...normal)
    idx.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  const views = [new Float32Array(p), new Float32Array(n), new Uint16Array(idx)], bufferViews = []
  let size = 0
  for (const b of views) bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.byteLength }), (size += Math.ceil(b.byteLength / 4) * 4)
  const bin = new Uint8Array(size)
  views.forEach((b, i) => bin.set(new Uint8Array(b.buffer), bufferViews[i].byteOffset))
  const names = Object.keys(POSTS)
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: names.map((_, i) => i) }], buffers: [{ byteLength: size }], bufferViews,
    nodes: names.map((name, mesh) => ({ name, mesh, translation: [POSTS[name][0], 0, POSTS[name][1]] })),
    meshes: names.map((_, material) => ({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material }] })),
    materials: names.map((name) => ({ name, pbrMetallicRoughness: { baseColorFactor: [0.2, 0, 0, 1], metallicFactor: 0, roughnessFactor: 1 } })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: p.length / 3, type: 'VEC3', min: [-w, 0, -w], max: [w, h, w] },
      { bufferView: 1, componentType: 5126, count: n.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
  }, bin)
}
const project = (await ask('__studio/projects', { name: 'Không phối cảnh' })).id
const stored = () => ask(`__studio/projects/${project}/editor`)
async function store(change, upload) {
  const doc = await stored()
  const { cues, presets, shaders, prism, ...state } = doc.state
  change(state)
  await ask(`__studio/projects/${project}/editor`, { action: 'save', base: doc.revision, state, upload })
}
await store(() => {}, { label: 'cot.glb', base64: Buffer.from(posts()).toString('base64') })
await store(() => {}, { label: 'hop.glb', base64: Buffer.from(clipGlb()).toString('base64') })
const models = (await stored()).state.models, idOf = (label) => 'model:' + models.find((m) => m.label === label).id
const [COLUMNS, BOX] = [idOf('cot.glb'), idOf('hop.glb')]
await store((s) => { s.extensions = { ...s.extensions, 'vfx.placed': { version: 1, data: JSON.stringify({ a1b2c3d4: { effect: 'eteru-weapon-clash', item: BOX, clip: 'Đi', frame: 30, offset: [0, 0, 0], scale: 1 } }) } } })
const browser = await launch()

async function open(query, of = project, size = { width: 1366, height: 768 }) {
  const context = await browser.newContext({ viewport: size, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(query + ' ' + e.message))
  await page.addInitScript(() => {
    window.__links = 0
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const link = C.prototype.linkProgram
      C.prototype.linkProgram = function (...a) { window.__links++; return link.apply(this, a) }
    }
  })
  const v = (fn, arg) => page.evaluate(fn, arg)
  const go = async (query) => {
    await page.goto(`${base}studio?project=${of}&${query}`)
    await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await v(() => window.__studio.ready)
    await v(() => document.activeElement?.blur())
  }
  await go(query)
  const view = () => v(() => { const x = window.__studio.view(); return [...x.eye, ...x.target] })
  /** The view once the camera stands still. */
  const still = async () => {
    for (let i = 0, was = ''; i < 80; i++) {
      const now = await view(), text = now.map((x) => x.toFixed(4)).join()
      if (text === was) return now
      was = text
      await page.waitForTimeout(120)
    }
    throw Error('the camera does not come to rest')
  }
  const run = (id, args) => v(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  const flat = page.locator('#studio [data-act="flat"]')
  const far = async () => { const [x, y, z, a, b, c] = await still(); return Math.hypot(x - a, y - b, z - c) }
  const toasts = () => v(() => [...document.querySelectorAll('[data-hook="toast"] > span')].map((e) => e.textContent))
  const row = () => v(() => { const o = [...document.querySelectorAll('#studio [data-act="shot"] option')].find((o) => o.value === 'flat'); return o.textContent })
  return { page, v, go, view, still, run, flat, far, toasts, row, state: () => v(() => window.__studio.snapshot()), close: () => context.close() }
}
/** Where each post begins and ends in the picture, px from its top, with parts of a pixel; and how high the picture is. */
const ends = (p) => p.v(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const from = document.querySelector('canvas[data-ready]'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })
  ;[c.width, c.height] = [from.width, from.height]
  g.drawImage(from, 0, 0)
  const { data } = g.getImageData(0, 0, c.width, c.height), out = { high: c.height }
  // How much redder than anything else each place is: first the columns of each post, half way up.
  const red = (x, y) => { const i = 4 * (y * c.width + x); return data[i] - Math.max(data[i + 1], data[i + 2]) }
  const mid = c.height >> 1, across = Array.from({ length: c.width }, (_, x) => red(x, mid)), most = Math.max(...across), runs = []
  for (const [x, m] of across.entries()) if (most > 20 && m > most * 0.8) across[x - 1] > most * 0.8 && runs.length ? runs.at(-1).push(x) : runs.push([x])
  // Then up and down from there: a row that is half of the post counts half.
  out.posts = runs.map((wide) => {
    const row = (y) => wide.reduce((sum, x) => sum + red(x, y), 0) / wide.length, full = row(mid)
    const reach = (step) => { let far = 0; for (let y = mid; y >= 0 && y < c.height; y += step) { const part = Math.min(1, row(y) / full); if (part < 0.05) break; far += part } return far }
    return [mid + 1 - reach(-1), mid + reach(1)]
  })
  done(out)
}))))
/** How far two ends 30 cm apart in depth lie apart, as at the edge of a picture 1080 px high; how much taller or shorter than the
 *  middle one the others are. */
function compared({ high, posts }) {
  assert.equal(posts.length, 3, 'the posts that show: ' + JSON.stringify(posts))
  const [near, middle, behind] = posts
  const apart = [], tall = ([a, b]) => b - a
  // From the nearest to the farthest, 60 cm, and half of it: an edge is drawn on a whole pixel.
  for (const i of [0, 1]) apart.push((Math.abs(near[i] - behind[i]) / 2) * (high / 2 / Math.abs(middle[i] - high / 2)) * (1080 / high))
  return { apart: +Math.max(...apart).toFixed(1), tall: +tall(middle).toFixed(1), off: [near, behind].map((x) => tall(x) / tall(middle) - 1) }
}

async function drawn() {
  // The stage is what is left of the window: 1080 px of it.
  for (const size of [{ width: 1920, height: 1260 }, { width: 1000, height: 1260 }]) {
    const p = await open(`ws=character&item=${COLUMNS}&shot=front`, project, size)
    const high = await p.v(() => document.querySelector('canvas[data-ready]').getBoundingClientRect().height)
    await p.page.setViewportSize({ width: size.width, height: size.height + 1080 - Math.round(high) })
    await p.still()
    const before = compared(await ends(p))
    await p.page.keyboard.press('9')
    await p.still()
    const after = compared(await ends(p))
    say(`drawn, ${size.width} px wide: 30 cm in depth ${before.apart} px apart with perspective, ${after.apart} without; lengths off by ${after.off.map((x) => (x * 100).toFixed(2) + ' %')}; the middle post ${before.tall} px, then ${after.tall}`)
    assert(before.apart > 20, 'the posts say nothing: ' + before.apart)
    assert(after.apart <= 2, `two ends 30 cm apart in depth lie ${after.apart} px apart`)
    assert(after.off.every((x) => Math.abs(x) < 0.005), 'a length before or behind the middle: ' + after.off)
    assert(Math.abs(after.tall / before.tall - 1) < 0.01, `the middle post was ${before.tall} px, and is ${after.tall}`)
    // Turned, and close to a point half way up.
    for (const near of [undefined, [0, 1.2, 0, 2]]) {
      const at = { cam: [0.35, 0, 1], near, flat: true, shot: 'full' }
      await p.v((s) => window.__studio.restore(s), at)
      await p.still()
      if (near) assert.deepEqual(await p.state().then((s) => [s.near, s.flat]), [near, true])
      const e = await ends(p)
      if (near) assert(e.posts.length, 'close to a point nothing of the posts shows')
      else assert(compared(e).apart <= 2, 'turned: ' + compared(e).apart)
    }
    await p.close()
  }
}

async function held() {
  const p = await open(`ws=animation&item=${BOX}&clip=Xoay&t=0.3&shot=front`)
  await p.v(() => window.__studio.tl.stop(true))
  await p.page.keyboard.press('9')
  await p.still()
  await p.page.waitForTimeout(600)
  const off = await p.v(() => new Promise((done) => {
    const from = document.querySelector('canvas[data-ready]'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })
    ;[c.width, c.height] = [from.width, from.height]
    let first = null, n = 0, off = 0
    const next = () => {
      g.drawImage(from, 0, 0)
      const now = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer)
      if (first) for (let i = 0; i < now.length; i++) off += +(now[i] !== first[i])
      else first = now
      if (++n < 60) requestAnimationFrame(next)
      else done({ off, colours: new Set(first).size })
    }
    requestAnimationFrame(() => requestAnimationFrame(next))
  }))
  say('held: ' + JSON.stringify(off))
  assert(off.colours > 50, 'the picture is empty')
  assert.equal(off.off, 0, 'pixels that changed in sixty frames of a held clip')
  // It turns as before, and no shader is made for it.
  const links = await p.v(() => window.__links)
  await p.run('camera.spin')
  await p.page.waitForTimeout(1500)
  await p.run('camera.spin')
  assert.equal((await p.state()).flat, true)
  await p.page.keyboard.press('9')
  await p.still()
  assert.equal(await p.v(() => window.__links), links, 'the view links shaders')
  await p.close()
}

async function keys() {
  const p = await open(`ws=character&item=${COLUMNS}`)
  const { page, flat, far, state, row } = p, shots = page.locator('#studio [data-act="shot"]')
  const was = await far(), kept = async (on, how) => {
    const now = await far()
    same([(await state()).flat, await flat.isVisible()], [on || undefined, on], how)
    assert(Math.abs(now / was - (on ? 24 : 1)) < 0.001, `${how}: ${now} m for ${was}`)
  }
  await kept(false, 'as it opens')
  same(await row(), 'Không phối cảnh · 9')
  await page.keyboard.press('9')
  await kept(true, 'the key')
  same(await row(), 'Có phối cảnh · 9')
  await loadAxe(page)
  for (const theme of ['light', 'dark']) {
    await p.run('theme.set', theme)
    await page.waitForTimeout(400)
    const { bad, contrastIncomplete } = await axe(page, '#studio [data-ui="camera"]')
    same([bad, contrastIncomplete], [[], []], `axe, ${theme}`)
  }
  await page.keyboard.press('Numpad9')
  await page.waitForTimeout(100)
  // Playwright's own Numpad9 is the key without its digit; the digit of the pad is sent as it comes.
  if ((await state()).flat) {
    const cdp = await page.context().newCDPSession(page), key = { key: '9', code: 'Numpad9', location: 3, windowsVirtualKeyCode: 105 }
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
  }
  await kept(false, 'the number pad')
  await shots.selectOption('flat')
  await kept(true, 'the row of the list')
  same(await shots.inputValue(), 'full', 'the list names the row, not the angle')
  await flat.click()
  await kept(false, 'the button in the bar')
  // Every angle keeps it, and so does another item.
  await page.keyboard.press('9')
  for (const shot of ['portrait', 'behind', 'above', 'full']) {
    await shots.selectOption(shot)
    await p.still()
    same([(await state()).shot, (await state()).flat], [shot, true])
  }
  await kept(true, 'after four angles')
  // The link, and one from before it.
  const link = await p.v(() => window.__studio.link()), q = new URL(link, base).searchParams
  same([q.get('flat'), !!q.get('cam')], ['1', true], link)
  await p.go(q.toString().replace(/project=[^&]*&?/, ''))
  await kept(true, 'the link')
  q.delete('flat')
  await p.go(q.toString().replace(/project=[^&]*&?/, ''))
  await kept(false, 'the link without the word')
  assert(!(await p.v(() => window.__studio.link())).includes('flat'), 'the word stands in a link that needs none')
  // A note written there goes back to it.
  await page.keyboard.press('9')
  await p.still()
  await page.keyboard.press('n')
  const card = page.locator('[data-dialog="note"]')
  await card.locator('textarea').fill('Nhìn không phối cảnh')
  await page.keyboard.press('Control+Enter')
  await page.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 8000 })
  await page.locator('canvas[data-ready]').hover()
  await p.v(() => document.activeElement?.blur())
  await page.keyboard.press('9')
  await kept(false, 'before the note')
  const { id, state: noted } = await p.v(() => window.__studio.notes.notes[0])
  same(noted.flat, true, 'the note has not the view')
  await p.run('notes.go', id)
  await page.waitForFunction(() => window.__studio.snapshot().flat)
  await kept(true, 'the note')
  // "Come close" counts with the distance as it looks, not as it is.
  const box = await page.locator('canvas[data-ready]').boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' })
  await page.locator('[role="menu"] [data-entry="close"]').click()
  await p.still()
  assert((await state()).near[3] <= 0.9, 'come close: ' + (await state()).near)
  // With single keys off it does nothing.
  await p.v(() => document.activeElement?.blur())
  await p.run('keys.single')
  await page.keyboard.press('9')
  same((await state()).flat, true, 'the key works with single keys off')
  await p.close()
}

async function effect() {
  const p = await open(`ws=animation&item=${BOX}&clip=${encodeURIComponent('Đi')}&t=0.5`)
  await p.v(() => window.__studio.vfx.settled())
  await p.v(() => window.__studio.tl.stop(true))
  const was = await p.far()
  await p.page.keyboard.press('9')
  await p.page.waitForFunction(() => [...document.querySelectorAll('[data-hook="toast"] > span')].some((e) => /phối cảnh.*hiệu ứng/.test(e.textContent)), null, { timeout: 3000 })
  assert(Math.abs((await p.far()) - was) < 1e-3, 'the key where an effect plays')
  same([(await p.state()).flat, await p.flat.isVisible()], [undefined, false])
  // On another clip it works; back on the one with the effect the picture has perspective, and the bar says so.
  await p.run('clip.pick', 'Xoay').catch(() => {})
  await p.v(() => window.__studio.restore({ clip: 'Xoay', t: 0.2 }))
  await p.still()
  await p.v(() => document.activeElement?.blur())
  await p.page.keyboard.press('9')
  const flat = await p.far()
  assert(flat > was * 20, 'on a clip without an effect: ' + flat)
  await p.v((clip) => window.__studio.restore({ clip, t: 0.5 }), 'Đi')
  await p.v(() => window.__studio.vfx.settled())
  assert(Math.abs((await p.far()) - was) < 0.01, 'with the effect the picture is still flat')
  assert.match(await p.flat.getAttribute('title'), /hiệu ứng/)
  same([(await p.state()).flat, await p.flat.isVisible()], [true, true])
  // The item with its effect is put away behind the Character workshop: there it can be without.
  await p.v(async () => { await window.__studio.ui.show('ws:charakuru') })
  await p.page.waitForFunction(() => window.__studio.snapshot().ws === 'charakuru')
  await p.page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'camera.flat').enabled, null, { timeout: 5000 })
  await p.v(async () => { await window.__studio.ui.show('ws:animation') })
  await p.page.waitForFunction(() => window.__studio.snapshot().ws === 'animation')
  await p.v((clip) => window.__studio.restore({ clip, t: 0.5 }), 'Đi')
  await p.still()
  // It can be put off there too.
  await p.page.keyboard.press('9')
  await p.flat.waitFor({ state: 'hidden' })
  same((await p.state()).flat, undefined)
  await p.close()
}

async function other() {
  const p = await open('ws=character&item=crane', 'harbour')
  const was = await p.still()
  await p.page.keyboard.press('9')
  await p.page.waitForFunction(() => [...document.querySelectorAll('[data-hook="toast"] > span')].some((e) => /sân của dự án này/.test(e.textContent)), null, { timeout: 3000 })
  const near = (now, how) => assert(now.every((x, i) => Math.abs(x - was[i]) < 1e-3), `${how}: ${now} for ${was}`)
  near(await p.still(), 'the key on a stage of its own')
  same([(await p.state()).flat, await p.flat.isVisible()], [undefined, false])
  await p.page.locator('#studio [data-act="shot"]').focus()
  same(await p.v(() => { const o = [...document.querySelectorAll('#studio [data-act="shot"] option')].find((o) => o.value === 'flat'); return [o.disabled, /sân của dự án này/.test(o.title)] }), [true, true])
  const found = await p.v(() => { window.__studio.palette.open(); const r = window.__studio.palette.find('phối cảnh').filter((r) => r.id === 'camera.flat'); window.__studio.palette.close(); return r })
  same([found.length, found[0]?.disabled], [1, true], 'Ctrl+K')
  await p.go('ws=character&item=crane&cam=0.35,0.06,1&flat=1')
  near(await p.still(), 'a link with the word')
  assert.match(await p.flat.getAttribute('title'), /sân của dự án này/)
  await p.flat.click()
  await p.flat.waitFor({ state: 'hidden' })
  same((await p.state()).flat, undefined)
  await p.close()
}

async function agent() {
  const p = await open(`ws=character&item=${COLUMNS}&shot=front`)
  const picture = (args) => p.v((args) => window.__studio.agent({ does: 'picture', args }).then((r) => r.answer, (e) => ({ refused: e.message })), args)
  await p.still()
  const usual = await picture({}), flat = await picture({ flat: true })
  same([usual.flat, flat.flat, (await p.state()).flat], [undefined, true, undefined], 'what the answers say, and the user\'s view after them')
  assert(!/perspective/.test(usual.view) && /without perspective/.test(flat.view), `${usual.view} / ${flat.view}`)
  assert(flat.spot.every((x, i) => Math.abs(x - usual.spot[i]) < 2e-3), `the spot: ${flat.spot} for ${usual.spot}`)
  // Its spot given back, with the word and without; from four sides; and what the user sees stays.
  const again = await picture({ spot: flat.spot, flat: true }), plain = await picture({ spot: flat.spot })
  same([again.flat, plain.flat], [true, undefined])
  assert.match(again.view, /from the spot that was given, without perspective/)
  const round = await picture({ round: [0, 90], flat: true })
  same([round.flat, round.sides.length, round.sides.every((s) => /without perspective/.test(s.from))], [true, 2, true])
  same((await p.state()).flat, undefined)
  // Of a window that has it on, an agent gets it so, and can have the other.
  await p.v(() => document.activeElement?.blur())
  await p.run('camera.flat')
  await p.still()
  const theirs = await picture({}), bent = await picture({ flat: false })
  same([theirs.flat, bent.flat, (await p.state()).flat], [true, undefined, true])
  assert.match((await picture({ flat: 'yes' })).refused, /"flat" is true or false/)
  await p.close()
  const q = await open('ws=character&item=crane', 'harbour')
  const no = await q.v(() => window.__studio.agent({ does: 'picture', args: { flat: true } }).then(() => 'taken', (e) => e.message))
  assert.match(no, /cannot be without perspective here/)
  same((await q.state()).flat, undefined)
  await q.close()
}

const failed = []
try {
  for (const name of parts) {
    try {
      await PARTS[name]()
      say(name + ': PASS')
    } catch (e) {
      failed.push(name)
      console.error(`[studio-flat] ${name}: FAIL`, e)
    }
  }
  if (errors.length) failed.push('errors'), console.error('page errors', errors)
} finally {
  await browser.close()
  await server.close()
}
if (failed.length) { console.error('studio-flat: FAIL ' + failed.join(', ')); process.exit(1) }
console.log('studio-flat: PASS')
process.exit(0)
