// The effects placed on a clip, as rows of Dòng thời gian (apps/studio/ui/bars.ts), in a project made in the Studio with a
// model whose file has 60 frames a second, and with an effect that was placed while the Studio counted it at 30.
//   rate       the bar counts the model's clip at 60, another clip with five keys at 30; the old effect begins at the second
//              it began at, reads as that frame, and is written down anew only when it is moved
//   move       a drag moves the start and the picture follows while it goes on; ← → Shift Home End move it and stay in the
//              clip; one Ctrl+Z per drag and per press; a click goes to its first frame
//   add        "Đặt hiệu ứng ở đây" holds the frame, opens the library, and the message after placing leads back
//   settings   Enter opens the effect in the library; one that plays on every clip stays where it is and says why
//   remove     Delete takes it out, the keyboard goes on to the next row, Ctrl+Z brings it back
//   kept       saved, another browser has the same frames; who only looks can move nothing
//   gone       (HU1) the file that shows them answers 404: the message has Thử lại and Tải lại trang and stands once, also
//              when the next character has an effect too; with the file there again Thử lại puts them on the stage and in
//              the tab, and the library, which needs that file as well, opens at the first try
//   axe        wcag 2.2 aa on the tab, in both themes: 0 serious or critical
// No page error, no request off this machine.
//   node tests/timeline-effects.mjs <buildDir>
import './lib/harbour.mjs'
import './lib/demo-url.mjs' // AAA_HOME on a temporary folder
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { clipGlb } from './lib/clip-glb.mjs'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/timeline-effects.mjs <buildDir>', true)
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const say = (...a) => console.log('[timeline-effects]', ...a)
const same = assert.deepEqual

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14327, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
async function ask(route, body) {
  const r = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  assert.ok(r.ok, `${route}: ${r.status} ${await r.clone().text()}`)
  return r.json()
}
const project = (await ask('__studio/projects', { name: 'Sân thời gian' })).id
const stored = () => ask(`__studio/projects/${project}/editor`)
async function store(change, upload) {
  const doc = await stored()
  const { cues, presets, shaders, prism, ...state } = doc.state
  change(state)
  await ask(`__studio/projects/${project}/editor`, { action: 'save', base: doc.revision, state, upload })
}
const EFFECT = 'eteru-weapon-clash', OLD = 'a1b2c3d4'
await store(() => {}, { label: 'hop.glb', base64: Buffer.from(clipGlb({ fps: 60 })).toString('base64') })
const item = 'model:' + (await stored()).state.models[0].id
const old = { effect: EFFECT, item, clip: 'Đi', frame: 30, offset: [0, 0, 0], scale: 1 }
await store((s) => { s.extensions = { ...s.extensions, 'vfx.placed': { version: 1, data: JSON.stringify({ [OLD]: old }) } } })

const browser = await launch()
const errors = []
try {
  /** The clip on the timeline, in a browser of its own; `gone`: its effects do not come, so nobody waits for them. */
  async function visit(more, gone = false) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    await more?.(page)
    await page.goto(`${base}editor.html?project=${project}&ws=animation&item=${item}&clip=${encodeURIComponent('Đi')}`)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(async (gone) => {
      await window.__studio.ready
      await window.__studio.ui.show('dock:timeline')
      window.__studio.tl.stop(true)
      if (!gone) await window.__studio.vfx.settled()
    }, gone)
    return page
  }
  const page = await visit()
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  /** Two pictures later: what a key or the pointer did is on the screen. */
  const drawn = (p = page) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
  const bars = async (p = page) => {
    await drawn(p)
    return p.evaluate(() => [...document.querySelectorAll('#studio [data-pane="timeline"] [data-hook="bar"]')].map((b) => [+b.getAttribute('aria-valuenow'), b.getAttribute('aria-valuetext').replace(/[\u00a0\u202f]/g, ' '), b.getAttribute('aria-readonly')]))
  }
  const frames = async () => (await bars()).map(([n]) => n)
  const kept = (id) => v((id) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /effect_?placements/i.test(k))) ?? '{}')[id], id)
  /** Seconds into the effect at a second of the clip; null while it does not show. */
  const into = async (t, id = OLD) => {
    await v((t) => window.__studio.tl.seek(t), t)
    await drawn()
    const s = await v((id) => window.__studio.vfx.placed().find((e) => e.id === id).seconds, id)
    return s === null ? null : Math.round(s * 1000)
  }

  // ---- rate ----
  same(await v(() => window.__studio.tl.list().map((c) => [c.name, c.fps])), [['Xoay', 30], ['Đi', 60]], 'rate: the frames a second of each clip')
  same(await bars(), [[60, 'frame 60, 1.00 s', 'false']], 'rate: frame 30 at 30 a second is frame 60 at 60')
  same([await into(0.9), await into(1), await into(1.2)], [null, 0, 200], 'rate: the old effect moved')
  same(await kept(OLD), old, 'rate: it was written anew without a change')
  say('rate')

  // ---- move ----
  const bar = page.locator(`#studio [data-bar="${OLD}"]`)
  const box = await bar.boundingBox(), track = await bar.locator('..').boundingBox()
  const x = box.x + 6, y = box.y + box.height / 2, frame = (track.width - 12) / 120
  await v(() => window.__studio.tl.seek(1.2))
  await page.mouse.move(x, y)
  await page.mouse.down()
  const seen = []
  for (const by of [-10, -20, -30]) {
    await page.mouse.move(x + by * frame, y)
    const [now] = await frames()
    seen.push([now, await v((id) => Math.round(window.__studio.vfx.placed().find((e) => e.id === id).seconds * 1000), OLD)])
  }
  await page.mouse.up()
  same(seen, [[50, 367], [40, 533], [30, 700]], 'move: the bar and the picture while it is dragged')
  same(await kept(OLD), { ...old, frame: 30, rated: true }, 'move: what is written down')
  await page.keyboard.press('ArrowRight')
  same(await frames(), [31], 'move: → after the drag, with no click before')
  await page.keyboard.press('Shift+ArrowLeft')
  same(await frames(), [21], 'move: Shift+←')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  same(await frames(), [0], 'move: no frame before the first')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  same(await frames(), [119], 'move: no frame after the last')
  const back = []
  for (let i = 0; i < 5; i++) await page.keyboard.press('Control+z'), back.push((await frames())[0])
  same(back, [0, 21, 31, 30, 60], 'move: a step back for each press and for the drag')
  same(await kept(OLD), old, 'move: undone, it is as it was')
  await v(() => window.__studio.tl.seek(0))
  await bar.click({ position: { x: 5, y: 8 } })
  await drawn()
  same(await v(() => [Math.round(window.__studio.tl.at().t * 60), window.__studio.tl.stopped]), [60, true], 'move: a click goes to its first frame')
  say('move')

  // ---- add ----
  await v(() => window.__studio.tl.seek(0.4))
  await page.click('#studio [data-pane="timeline"] [data-cmd="time.effect"]')
  await page.waitForFunction(() => window.__studio.vfx.library()?.count() > 0)
  await page.fill('#studio [data-hook="library-search"]', 'Blazing Fireball')
  await page.click('#studio [data-fx="fireball"]')
  await page.click('#studio [data-hook="card-facts"] [data-act="place"]')
  await page.getByRole('button', { name: 'Về dòng thời gian' }).click()
  await page.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'animation' && document.querySelectorAll('#studio [data-hook="bar"]').length === 2)
  same([await frames(), await v(() => window.__studio.tl.clip)], [[60, 24], 'Đi'], 'add: the new one begins at the frame that was held')
  same(await v(() => [...document.querySelectorAll('[data-hook="toast"]')].filter((e) => /bấm Đặt vào cảnh/.test(e.textContent)).length), 0, 'add: the message that says what to do is still there')
  same(await v(() => [...document.querySelectorAll('#studio [data-pane="timeline"] [data-hook="lane"]')].filter((l) => l.checkVisibility()).length), 0, 'add: empty lanes of marks beside the effects')
  say('add')

  // ---- settings ----
  const second = await v((old) => window.__studio.vfx.placed().find((e) => e.id !== old).id, OLD)
  await page.locator(`#studio [data-bar="${second}"]`).focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction((id) => document.querySelector('#studio').dataset.ws === 'library' && window.__studio.vfx.library()?.placed()?.placement === id, second)
  await run('lib.start', { clip: '' })
  await run('ws.show', 'animation')
  same((await bars())[1], [0, 'frame 0, 0.00 s', 'true'], 'settings: one that plays on every clip')
  await page.locator(`#studio [data-bar="${second}"]`).focus()
  await page.keyboard.press('ArrowRight')
  same((await frames())[1], 0, 'settings: it was moved')
  assert.match(await page.getAttribute(`#studio [data-bar="${second}"]`, 'title'), /phát trên mọi clip/)
  await run('clip.play', 'Xoay')
  same(await frames(), [0], 'settings: the rows of another clip')
  await run('clip.play', 'Đi')
  // What was done in the library is undone there.
  await run('ws.show', 'library')
  await run('history.undo')
  await run('ws.show', 'animation')
  same(await frames(), [60, 24], 'settings: undone')
  say('settings')

  // ---- remove ----
  await bar.focus()
  await page.keyboard.press('Delete')
  same([await frames(), await v(() => document.activeElement.dataset.bar)], [[24], second], 'remove: Delete, and where the keyboard goes on')
  await page.keyboard.press('Delete')
  same([await frames(), await v(() => document.activeElement.dataset.cmd)], [[], 'time.effect'], 'remove: the last one')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  same((await frames()).sort(), [24, 60], 'remove: undone')
  say('remove')

  // ---- axe ----
  await page.addScriptTag({ path: AXE })
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme })
    await still(page)
    const found = await v(async () => (await window.axe.run('#studio [data-ui="dock"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => [x.id, x.nodes.map((n) => n.html.slice(0, 120))]))
    same(found, [], 'axe: ' + theme)
  }
  say('axe')

  // ---- kept ----
  await page.click('#studio [data-ui="rail"] [data-cmd="project.edit"]')
  await page.click('[data-dialog="project"] [data-save]')
  await page.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-status]')?.textContent === 'Đã lưu')
  const parts = JSON.parse((await stored()).state.extensions['vfx.placed'].data)
  same([parts[OLD], parts[second].frame, parts[second].rated], [old, 24, true], 'kept: what is saved')
  await page.close()
  const looks = await visit((p) => p.route('**/__studio/projects', async (route) => {
    const rows = await (await route.fetch()).json()
    return route.fulfill({ json: rows.filter((r) => r.id === project).map((r) => ({ ...r, of: 'An', may: 'look' })) })
  }))
  await looks.waitForFunction(() => document.querySelectorAll('#studio [data-hook="bar"]').length === 2)
  same((await bars(looks)).map(([n, , fixed]) => [n, fixed]).sort(), [[24, 'true'], [60, 'true']], 'kept: in another browser, for who only looks')
  await looks.locator(`#studio [data-bar="${OLD}"]`).focus()
  for (const key of ['ArrowRight', 'Delete']) await looks.keyboard.press(key)
  same([(await bars(looks)).map(([n]) => n).sort(), await looks.locator('#studio [data-cmd="time.effect"]').count()], [[24, 60], 0], 'kept: who only looks changed something, or is offered to')
  say('kept')

  // ---- gone ----
  const more = []
  for (const label of ['hop-2.glb', 'hop-3.glb']) {
    await store(() => {}, { label, base64: Buffer.from(clipGlb({ fps: 30 })).toString('base64') })
    more.push('model:' + (await stored()).state.models.at(-1).id)
  }
  await store((s) => {
    const { version, data } = s.extensions['vfx.placed']
    s.extensions = { ...s.extensions, 'vfx.placed': { version, data: JSON.stringify({ ...JSON.parse(data), ...Object.fromEntries(more.map((item, i) => ['c1b2c3d' + i, { ...old, item }])) }) } }
  })
  const scene = (u) => /\/assets\/scene-[^/]+\.js$/.test(u.pathname), before = errors.length
  const late = await visit((p) => p.route(scene, (r) => r.fulfill({ status: 404, contentType: 'text/html', body: 'Not found' })), true)
  const message = late.locator('[data-hook="toast"]', { hasText: 'Không tải được các hiệu ứng đặt ở đây' })
  await message.waitFor()
  same(await message.locator('button').allTextContents(), ['Thử lại', 'Tải lại trang'], 'gone: ' + (await message.textContent()))
  for (const id of [...more, item]) {
    await late.evaluate((id) => window.__studio.choose(id), id)
    await drawn(late)
    await late.waitForTimeout(500)
    same(await message.count(), 1, 'gone: the same message after going to ' + id)
  }
  await late.evaluate(() => window.__studio.commands.run('clip.play', 'Đi'))
  await late.unroute(scene)
  assert.ok(errors.splice(before).every((e) => /^404 .*\/assets\/scene-/.test(e)), 'gone: ' + errors)
  await message.getByRole('button', { name: 'Thử lại' }).click()
  await late.waitForFunction(() => document.querySelectorAll('#studio [data-hook="bar"]').length === 2)
  same((await late.evaluate(() => window.__studio.vfx.settled())).length, 4, 'gone: they are not there after Thử lại')
  await late.evaluate(() => window.__studio.ui.show('ws:library'))
  await late.waitForFunction(() => window.__studio.vfx.library() || document.querySelector('#studio [data-main="library"] [data-lazy="failed"]'))
  same(await late.locator('#studio [data-main="library"] [data-lazy="failed"]').allTextContents(), [], 'gone: the library after Thử lại')
  say('gone')

  same(errors, [], 'no page error, nothing asked off this machine')
  console.log('timeline-effects: passed')
} finally {
  await browser.close()
  await server.close()
}
