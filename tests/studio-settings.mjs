// HU21, a setting found and a place of its own (apps/studio/ui/rowfilter.ts, ui/reveal.ts, mount/targets.ts), and the menu on
// the picture (mount/pickmenu.ts). On a build, headless and muted, on harbour and on the sample VRM.
//   node tests/studio-settings.mjs <buildDir> [shader|rig|link|palette|menu|big]
//   shader   the box over the settings of Shader: "toony" leaves one row for each material of the VRM, each fold open; words in
//            either language, the name in the code, nothing found; "Held only", and what is held by a row found so is held; an
//            empty box brings the material and the folds back as they were; the keyboard alone; axe in both themes
//   rig      the same over the blendshapes, which are hidden there and not made anew: the groups of the face with nothing left go
//   link     a link copied at a setting opens it from another workspace within a second, in view, with the focus and marked; a
//            plain link names none; one that is not there is said; a note keeps it, a project does not
//   palette  Ctrl+K with nothing typed lists what it listed; with words at most eight settings, by both names, and Enter goes
//            to the setting; none in the Training room
//   menu     a right click that does not drag names what is there, and each entry goes where it says; a drag turns the view
//            and opens nothing; beside the figure only a note; with the keyboard alone; none in the Character workshop
//   big      on a figure of 200,000 triangles the menu is there within 50 ms
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { buildDir, launch, still } from './lib/studio-page.mjs'
import { axe, loadAxe } from './lib/studio-ui-a11y.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { glb } from './lib/clip-glb.mjs'

const PARTS = { shader, rig, link, palette, menu, big }
const outDir = buildDir('node tests/studio-settings.mjs <buildDir> [' + Object.keys(PARTS).join('|') + ']', true)
const parts = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PARTS)
for (const p of parts) if (!PARTS[p]) { console.error('unknown part ' + p); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14445, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const say = (...a) => console.log('[studio-settings]', ...a)
const same = assert.deepEqual

async function open(query, o = {}) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...o })
  page.on('pageerror', (e) => errors.push(query + ' ' + e.message))
  await page.goto(query.startsWith('http') ? query : demoURL(base + 'studio' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const vrm = async (name = 'mau.vrm', bytes = sampleVRM()) => {
    await v(() => window.__studio.ui.show('ws:character'))
    await page.setInputFiles('#studio input[type=file][data-local]', { name, mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) })
    await page.waitForFunction(() => window.__studio.characters.local().length && window.__studio.characters.model().meshes > 0, null, { timeout: 30000 })
    await page.waitForTimeout(900)
  }
  /** The rows of a tab that show: their place, and the fold they stand in. */
  const rows = (tab) => v((tab) => [...document.querySelectorAll(`#studio [data-pane="${tab}"] [data-row]`)].filter((r) => r.checkVisibility()).map((r) => r.dataset.row.replace(/^[a-z]+:/, '')), tab)
  /** Where the focus is: the row, else the hook or the command. */
  const focus = () => v(() => { const e = document.activeElement; return e.closest('[data-row]')?.dataset.row ?? e.dataset.hook ?? e.dataset.cmd ?? e.tagName })
  const toasts = () => v(() => [...document.querySelectorAll('[data-hook="toast"] > span')].map((e) => e.textContent))
  return { page, v, vrm, rows, focus, toasts, close: () => page.close() }
}
const folds = (p, tab) => p.v((tab) => [...document.querySelectorAll(`#studio [data-pane="${tab}"] details`)].filter((d) => d.checkVisibility()).map((d) => [d.querySelector('summary').textContent, d.open]), tab)
async function clean(p, pane) {
  await loadAxe(p.page)
  for (const theme of ['light', 'dark']) {
    await p.v((t) => window.__studio.commands.run('theme.set', t), theme)
    await still(p.page)
    const { bad, contrastIncomplete } = await axe(p.page, `#studio [data-pane="${pane}"]`)
    same([bad, contrastIncomplete], [[], []], `axe, ${theme}`)
  }
}

async function shader() {
  const p = await open('?ws=character&item=keeper')
  await p.vrm()
  await p.v(() => window.__studio.ui.show('tab:shader'))
  const box = p.page.locator('#studio [data-hook="shader-find"]'), only = p.page.locator('#studio [data-pane="shader"] [data-cmd="shader.heldOnly"]'), choice = p.page.locator('#studio [data-hook="shader-material"]')
  await box.waitFor()
  await p.page.waitForFunction(() => document.querySelectorAll('#studio [data-pane="shader"] [data-row]').length > 3)
  const keys = await choice.locator('option').evaluateAll((all) => all.map((o) => o.value))
  assert.equal(keys.length, 4, 'four materials')
  // One fold of the plain list opened by hand, and the second material: both are there again in the end.
  await choice.selectOption(keys[1])
  await p.v(() => (document.querySelector('#studio [data-pane="shader"] [data-fold="uniforms"]').open = true))
  const was = [await p.rows('shader'), await folds(p, 'shader')]
  const find = async (words) => { await box.fill(words); await p.page.waitForTimeout(250); return p.rows('shader') }
  const toony = await find('toony')
  same([toony.length, new Set(toony.map((r) => r.slice(0, r.lastIndexOf('|')))).size, new Set(toony.map((r) => r.slice(r.lastIndexOf('|') + 1))).size], [4, 4, 1], 'toony: ' + toony)
  same(await p.v(() => [...document.querySelectorAll('#studio [data-pane="shader"] [data-fold="found"]')].map((d) => d.open)), [true, true, true, true], 'a fold for each material, open')
  assert.equal(await choice.isVisible(), false, 'the picker beside what was found')
  // By the name on the page without its marks, and by the English one on a Vietnamese page.
  const main = await find('mau chinh')
  assert.equal(main.length, 4, 'mau chinh: ' + main)
  same(await find('main colour'), main, 'the words of the other language')
  same(await find('litFactor'), main, 'the name in the code')
  // Nothing: said with the words, and one press brings all back.
  same(await find('zzqqx'), [])
  const none = p.page.locator('#studio [data-hook="shader-none"]')
  assert.match(await none.locator('p').textContent(), /“zzqqx”/)
  await none.locator('button').click()
  same([await box.inputValue(), await p.focus()], ['', 'shader-find'])
  same([await p.rows('shader'), await folds(p, 'shader')], was, 'an empty box brings back the material and its folds')
  // Held only: off with its reason while nothing is held; a row that was found holds as any other, and the switch leaves it.
  assert.equal(await only.isDisabled(), true)
  await find('mau chinh')
  await p.page.keyboard.press('ArrowDown')
  assert.equal(await p.focus(), 'shader:' + main[0], 'the arrow goes to the first row found')
  await p.v((row) => { const i = document.querySelector(`#studio [data-row="shader:${CSS.escape(row)}"] input`); i.value = '#20c040'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) }, main[0])
  same(Object.keys(await p.v(() => window.__studio.snapshot().held ?? {})), [main[0]], 'what is held')
  await box.fill('')
  await only.click()
  same([await p.rows('shader'), await only.getAttribute('aria-pressed')], [[main[0]], 'true'], 'held only')
  // Given back: nothing is held, so every row shows again and the switch is off.
  await p.v(() => window.__studio.commands.run('shader.releaseAll'))
  await p.page.waitForTimeout(100)
  same([await p.rows('shader'), await only.getAttribute('aria-pressed')], [was[0], 'false'], 'nothing held any more')
  // Another item while words stand in the box: what is found is of that one.
  await find('mau')
  await clean(p, 'shader')
  await p.v(() => window.__studio.choose('w:boathook'))
  await p.page.waitForTimeout(500)
  const other = await p.rows('shader')
  assert(other.length && other.every((r) => !main.some((m) => m.split('|')[0] === r.split('|')[0])), 'the rows are of the item before: ' + other)
  await p.close()
}

async function rig() {
  const p = await open('?ws=character&item=keeper')
  await p.vrm()
  await p.v(() => window.__studio.ui.show('tab:rig'))
  const box = p.page.locator('#studio [data-hook="rig-find"]'), only = p.page.locator('#studio [data-pane="rig"] [data-cmd="rig.heldOnly"]')
  await box.waitFor()
  const all = await p.v(() => [...document.querySelectorAll('#studio [data-pane="rig"] [data-row]')].map((r) => r.dataset.row))
  // Its face is two meshes with the same thirteen shapes.
  assert.equal(all.length, 26, 'the shapes of the face')
  const was = [await p.rows('rig'), await folds(p, 'rig')], made = await p.v(() => (window.row = document.querySelector('#studio [data-row$="|blinkLeft"]'), !!window.row))
  assert(made)
  await box.fill('blink')
  await p.page.waitForTimeout(250)
  same((await p.rows('rig')).map((r) => r.split('|')[1]), ['blink', 'blinkLeft', 'blinkRight', 'blink', 'blinkLeft', 'blinkRight'])
  assert.equal(await p.v(() => [...document.querySelectorAll('#studio [data-pane="rig"] [data-hook="rig-group"]')].filter((g) => g.checkVisibility()).length), 2, 'a group with no row left')
  await box.press('Enter')
  assert.match(await p.focus(), /^rig:.*\|blink$/)
  await p.page.keyboard.press('ArrowRight')
  assert.equal(await p.v(() => document.querySelector('#studio [data-row$="|blinkLeft"]') === window.row), true, 'the rows are made anew')
  await box.fill('')
  await only.click()
  same((await p.rows('rig')).map((r) => r.split('|')[1]), ['blink'], 'held only')
  await clean(p, 'rig')
  await p.v(() => window.__studio.commands.run('rig.all'))
  same([await p.rows('rig'), await folds(p, 'rig')], was, 'every shape again, and the folds as they were')
  // A weapon has none: no box over nothing.
  await p.v(() => window.__studio.choose('w:boathook'))
  await p.page.waitForTimeout(400)
  assert.equal(await box.isVisible(), false)
  await p.close()
}

async function link() {
  const p = await open('?ws=character&item=keeper')
  await p.v(() => window.__studio.ui.show('tab:shader'))
  await p.page.waitForFunction(() => document.querySelectorAll('#studio [data-pane="shader"] [data-row]').length > 1)
  const rows = await p.v(() => [...document.querySelectorAll('#studio [data-pane="shader"] [data-row]')].map((r) => r.dataset.row)), row = rows.at(-1)
  const param = (href) => new URL(href).searchParams.get('row')
  assert.equal(param(await p.v(() => window.__studio.link())), null, 'the address of the page names a setting')
  const copied = async () => {
    await p.v(() => { window.copied = ''; navigator.clipboard.writeText = async (s) => void (window.copied = s) })
    await p.v(() => window.__studio.commands.run('link.copy'))
    await p.page.waitForFunction(() => window.copied)
    return p.v(() => window.copied)
  }
  assert.equal(param(await copied()), null)
  // In a fold: the setting the user is at stands in the link, also once Ctrl+K has the focus.
  await p.v(async (r) => { await window.__studio.ui.show('row:' + r) }, row)
  assert.equal(await p.focus(), row)
  await p.page.keyboard.press('Control+k')
  await p.page.keyboard.press('Escape')
  const href = await copied()
  assert.equal(param(href), row)
  // Another thing of the panel, or the picture: about no setting.
  await p.page.locator('#studio [data-hook="shader-material"]').focus()
  assert.equal(param(await copied()), null, 'the focus went on')
  await p.v(async (r) => { await window.__studio.ui.show('row:' + r) }, row)
  await p.page.locator('canvas[data-ready]').click()
  assert.equal(param(await copied()), null, 'the picture was pressed')
  // From another workspace, within a second: in view, with the focus, marked for a moment.
  await p.v(() => window.__studio.ui.show('ws:library'))
  await p.page.waitForTimeout(300)
  const there = await p.v(async (row) => {
    const at = performance.now()
    await window.__studio.ui.show('row:' + row)
    const e = document.querySelector(`#studio [data-row="${CSS.escape(row)}"]`), b = e.getBoundingClientRect(), pane = e.closest('[role="tabpanel"]').getBoundingClientRect()
    return { ms: performance.now() - at, inside: b.top >= pane.top && b.bottom <= pane.bottom, found: e.dataset.found, focus: e.contains(document.activeElement) }
  }, row)
  say('to a setting', JSON.stringify(there))
  same([there.inside, there.found, there.focus, there.ms < 1000], [true, '', true, true])
  await p.page.waitForFunction(() => !document.querySelector('[data-found]'), null, { timeout: 4000 })
  // The link in a page of its own, and one to a setting the item has not.
  const q = await open(href)
  await q.page.waitForFunction((row) => document.activeElement.closest('[data-row]')?.dataset.row === row, row, { timeout: 5000 })
  same(await q.toasts(), [])
  await q.close()
  const gone = new URL(href)
  gone.searchParams.set('row', 'shader:khong-co|roughness')
  const lost = await open(gone.href)
  await lost.page.waitForFunction(() => document.querySelector('[data-hook="toast"]'), null, { timeout: 8000 })
  assert.match((await lost.toasts()).join(), /thông số \(roughness\)/)
  await lost.close()
  // A note written there keeps it; a project's view does not.
  await p.v(async (r) => { await window.__studio.ui.show('row:' + r) }, row)
  assert.equal((await write(p, () => p.v(() => window.__studio.commands.run('notes.open')))).state.row, row, 'a note written at a setting')
  // From the list of notes back to it: the setting shows, not the list it was chosen in.
  await p.v(async () => { await window.__studio.ui.show('tab:notes') })
  await p.page.locator('[data-pane="notes"] [data-cmd="notes.go"]').first().click()
  await p.page.waitForFunction((row) => { const on = document.activeElement.closest('[data-row]'); return on?.dataset.row === row && on.checkVisibility() }, row, { timeout: 5000 })
  await p.close()
}
/** The note that is written once `open` has opened its card. */
async function write(p, open) {
  const before = await p.v(() => window.__studio.notes.notes.map((n) => n.id))
  await open()
  const words = p.page.locator('[data-dialog="note"] textarea')
  await words.waitFor()
  await words.fill('Ở đây')
  await p.page.keyboard.press('Control+Enter')
  await words.waitFor({ state: 'detached' })
  return p.v((before) => window.__studio.notes.notes.find((n) => !before.includes(n.id)), before)
}

async function palette() {
  const p = await open('?ws=character&item=keeper')
  await p.vrm()
  const find = (words) => p.v(async (w) => { const f = () => window.__studio.palette.find(w); f(); await new Promise((r) => setTimeout(r, 300)); return f() }, words)
  await p.page.keyboard.press('Control+k')
  const none = await find('')
  same(none.filter((r) => r.id.includes('row:')), [], 'settings with nothing typed')
  const toony = (await find('toony')).filter((r) => r.id.includes('row:'))
  assert.equal(toony.length, 4, JSON.stringify(toony))
  assert((await find('a')).filter((r) => r.id.includes('row:')).length <= 8, 'more than eight settings')
  const blink = (await find('blinkleft')).filter((r) => r.id.includes('row:'))
  assert.equal(blink.length, 2, 'one for each mesh of the face')
  await p.page.keyboard.press('Enter')
  await p.page.waitForFunction(() => /\|blinkLeft$/.test(document.activeElement.closest('[data-row]')?.dataset.row ?? ''), null, { timeout: 3000 })
  assert.equal(await p.v(() => window.__studio.snapshot().tab), 'rig')
  // With nothing typed again it lists what it did, in the same order (the last thing done stands first).
  await p.page.keyboard.press('Control+k')
  const again = (await find('')).filter((r) => !r.id.startsWith('recent:'))
  same(again.map((r) => r.id), none.filter((r) => !r.id.startsWith('recent:')).map((r) => r.id))
  await p.page.keyboard.press('Escape')
  await p.close()
}

async function menu() {
  const p = await open('?ws=character&item=keeper')
  await p.vrm()
  const canvas = p.page.locator('canvas[data-ready]'), list = p.page.locator('[role="menu"]'), entry = (id) => list.locator(`[data-entry="${id}"]`).first()
  const state = () => p.v(() => window.__studio.snapshot())
  const box = await canvas.boundingBox(), middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const right = async (at) => { await p.page.mouse.move(at.x, at.y); await p.page.mouse.down({ button: 'right' }); await p.page.mouse.move(at.x + 2, at.y + 1); await p.page.mouse.up({ button: 'right' }) }
  // Of the whole figure its middle is the body, in cloth.
  await right(middle)
  await list.waitFor()
  assert.match(await list.locator('[role="presentation"]').textContent(), /^Cloth/)
  same(await p.v(() => [document.activeElement.dataset.entry, [...new Set([...document.querySelectorAll('[role="menu"] [data-entry]')].map((e) => e.dataset.entry))].filter((e) => e !== 'behind')]), ['material', ['material', 'bone', 'close', 'hide', 'note']])
  const bone = (await entry('bone').textContent()).split(' ').at(-1)
  // A second one elsewhere takes the place of the first; Esc gives the focus to the picture.
  await right({ x: box.x + 30, y: middle.y })
  assert.equal(await list.count(), 1)
  same(await p.v(() => [...document.querySelectorAll('[role="menu"] [data-entry]')].map((e) => e.dataset.entry)), ['note'], 'beside the figure')
  await p.page.keyboard.press('Escape')
  same([await list.count(), await p.v(() => document.activeElement.id)], [0, 'st-picture'])
  // A drag turns the view, and opens nothing.
  const from = (await state()).cam
  await p.page.mouse.move(middle.x, middle.y)
  await p.page.mouse.down({ button: 'right' })
  await p.page.mouse.move(middle.x + 60, middle.y, { steps: 4 })
  await p.page.mouse.up({ button: 'right' })
  assert.equal(await list.count(), 0, 'a drag opened the menu')
  assert.notDeepEqual((await state()).cam, from, 'the right button does not turn the view any more')
  await p.v(() => window.__studio.commands.run('camera.from.front'))
  await p.page.waitForTimeout(700)

  // Each entry goes where it says. The material's card, in view:
  await right(middle)
  await clean2(p)
  await entry('material').click()
  await p.page.waitForFunction(() => document.querySelector('#studio [data-pane="materials"] [data-material="Cloth"][data-found]')?.checkVisibility())
  // the weights of that bone;
  await right(middle)
  await entry('bone').click()
  await p.page.waitForFunction(() => window.__studio.rig.look().mode === 'weight')
  same([(await state()).tab, (await p.v(() => window.__studio.rig.look())).bone], ['rig', bone])
  await p.v(() => window.__studio.rig.mode('base'))
  // put away, and all shown again from the same menu;
  await right(middle)
  await entry('hide').click()
  const gone = (await state()).hide
  assert(gone?.length === 1 && /Cloth/.test(gone[0]), 'put away: ' + gone)
  await p.page.waitForTimeout(200)
  await right(middle)
  assert.doesNotMatch(await list.locator('[role="presentation"]').textContent(), /^Cloth/, 'what is put away is named')
  await entry('all').click()
  assert.equal((await state()).hide, undefined)
  // come close, twice;
  const far = () => p.v(() => { const { eye, target } = window.__studio.view(); return Math.hypot(...eye.map((v, i) => v - target[i])) })
  const steps = [await far()]
  for (let i = 0; i < 2; i++) {
    await right(middle)
    await entry('close').click()
    await p.page.waitForTimeout(900)
    steps.push(await far())
  }
  assert(steps[1] < steps[0] * 0.6 && steps[2] <= steps[1] && steps[2] >= 0.24, 'come close: ' + steps)
  // the shapes that move a spot of the face most, each a row in Rig;
  await p.v(() => window.__studio.commands.run('camera.shot', 'portrait'))
  await p.page.waitForTimeout(900)
  let shapes = []
  for (const dy of [0, 0.05, -0.05, 0.1, -0.1, 0.15, 0.2, -0.15, 0.25, 0.3]) {
    for (const dx of [0, 0.06, -0.06, 0.1, -0.1]) {
      await p.v((at) => window.__studio.commands.run('pick.menu', at), { x: middle.x + dx * box.height, y: middle.y + dy * box.height })
      shapes = await list.locator('[data-entry="shape"]').allTextContents()
      if (shapes.length) break
    }
    if (shapes.length) break
  }
  assert(shapes.length >= 1 && shapes.length <= 3, 'no shape of the face under any spot')
  await entry('shape').click()
  await p.page.waitForFunction(() => document.activeElement.closest('[data-row^="rig:"]'), null, { timeout: 2000 })
  assert.equal((await p.focus()).split('|')[1], shapes[0].split(' ').at(-1))
  // a note, with a ring at the spot and what lies under it; without words it is closed unasked.
  await right(middle)
  await entry('note').click()
  await p.page.locator('[data-dialog="note"] textarea').waitFor()
  await p.page.keyboard.press('Escape')
  await p.page.waitForFunction(() => !window.__studio.notes.writing, null, { timeout: 2000 })
  const note = await write(p, async () => { await right(middle); await entry('note').click() })
  assert.equal(note.rings?.length, 1, JSON.stringify(note.rings))

  // With the keyboard alone.
  await p.v(() => window.__studio.commands.run('camera.shot', 'full'))
  await p.v(() => document.activeElement.blur())
  for (let i = 0; i < 8 && (await p.v(() => document.activeElement.id)) !== 'st-picture'; i++) await p.page.keyboard.press('F6')
  await p.page.waitForTimeout(700)
  await p.page.keyboard.press('Shift+F10')
  await list.waitFor()
  await p.page.keyboard.press('Escape')
  assert.equal(await p.v(() => document.activeElement.id), 'st-picture')
  await p.page.keyboard.press('Shift+F10')
  await p.page.keyboard.press('ArrowDown')
  assert.equal(await p.v(() => document.activeElement.dataset.entry), 'bone')
  await p.page.keyboard.press('Enter')
  await p.page.waitForFunction(() => window.__studio.rig.look().mode === 'weight')
  assert.equal(await list.count(), 0)
  // Somebody else stands in the Character workshop.
  await p.v(() => window.__studio.ui.show('ws:charakuru'))
  await p.page.waitForTimeout(600)
  await right(middle)
  assert.equal(await list.count(), 0, 'a menu in the Character workshop')
  await p.close()
}
async function clean2(p) {
  await loadAxe(p.page)
  const { bad, contrastIncomplete } = await axe(p.page, '[role="menu"]')
  same([bad, contrastIncomplete], [[], []], 'axe, the menu')
}

/** A sheet of `n` by `n` squares, a metre wide and in front of the eye, hung on one bone. */
function sheet(n) {
  const side = n + 1, count = side * side, pos = new Float32Array(count * 3), joints = new Uint8Array(count * 4), weights = new Float32Array(count * 4), index = new Uint32Array(n * n * 6)
  for (let i = 0; i < count; i++) pos.set([(i % side) / n - 0.5, Math.floor(i / side) / n + 0.5, 0], i * 3), (weights[i * 4] = 1)
  for (let i = 0, k = 0; i < n * n; i++) { const a = i + Math.floor(i / n); index.set([a, a + 1, a + side + 1, a, a + side + 1, a + side], k); k += 6 }
  const parts = [pos, joints, weights, index], bin = Buffer.concat(parts.map((x) => Buffer.from(x.buffer)))
  let at = 0
  const bufferViews = parts.map((x) => ({ buffer: 0, byteOffset: at, byteLength: ((at += x.byteLength), x.byteLength) }))
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: 'hips' }, { name: 'sheet', mesh: 0, skin: 0 }],
    materials: [{ name: 'Paper', doubleSided: true }], meshes: [{ name: 'sheet', primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 }, indices: 3, material: 0 }] }],
    skins: [{ joints: [0] }],
    accessors: [{ bufferView: 0, componentType: 5126, count, type: 'VEC3', min: [-0.5, 0.5, 0], max: [0.5, 1.5, 0] }, { bufferView: 1, componentType: 5121, count, type: 'VEC4' }, { bufferView: 2, componentType: 5126, count, type: 'VEC4' }, { bufferView: 3, componentType: 5125, count: index.length, type: 'SCALAR' }],
    bufferViews, buffers: [{ byteLength: bin.length }],
  }, bin)
}
async function big() {
  const p = await open('?ws=character&item=keeper')
  await p.vrm('to.glb', sheet(316))
  assert((await p.v(() => window.__studio.characters.model().triangles)) >= 199000)
  await p.v(() => window.__studio.commands.run('camera.from.front'))
  await p.page.waitForTimeout(900)
  const times = await p.v(async () => {
    const out = []
    for (let i = 0; i < 7; i++) {
      const at = performance.now()
      void window.__studio.commands.run('pick.menu')
      const menu = document.querySelector('[role="menu"]')
      out.push([performance.now() - at, !!menu?.querySelector('[data-entry="material"]')])
      await new Promise((r) => setTimeout(r, 60))
    }
    return out
  })
  say('menu on 200,000 triangles, ms:', times.map(([t]) => t.toFixed(1)).join(' '))
  assert(times.every(([, there]) => there), 'the menu is not there at once, or names nothing')
  // The middle one: the machine may be busy with something else for one of them.
  assert(times.map(([t]) => t).sort((a, b) => a - b)[3] < 50, 'slower than 50 ms')
  await p.close()
}

const failed = []
try {
  for (const name of parts) {
    try {
      await PARTS[name]()
      say(name + ': PASS')
    } catch (e) {
      failed.push(name)
      console.error(`[studio-settings] ${name}: FAIL`, e)
    }
  }
  if (errors.length) failed.push('errors'), console.error('page errors', errors)
} finally {
  await browser.close()
  await server.close()
}
if (failed.length) { console.error('studio-settings: FAIL ' + failed.join(', ')); process.exit(1) }
console.log('studio-settings: PASS')
process.exit(0)
