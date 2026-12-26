// A reference video kept with a clip (apps/studio/refvideo.ts, apps/studio/project/references.ts, apps/api/references.ts),
// in a project made in the Studio with a model of two clips. tests/fixtures/studio-ref.webm shows its own frame number.
//   keep     the switch under the video keeps it; the clip is marked in the list; another clip shows no video
//   back     a new browser on the same project has it again with that clip, on the same frame, with its offset
//   settings the offset and FPS changed after that are kept too, one Ctrl+Z each
//   remove   taken away with Undo in the message; switched off it stays on the stage and is with no clip
//   files    the file is in the store once; no save of the project, and nothing a delivery reads, names it
//   agent    told of a video and shown none until the user lets it; then the stage and the frame that goes with it in one
//            picture, up to 8 moments, whatever the panel shows; no way to switch it on by itself
//   wrong    a file that is no video is told in words, and the one there stays
//   lay      HU16, on a pole of 1.7 m: the film the Studio makes of a clip, marked at the crown and the heel, lies over the same
//            clip with both within 3 px of the figure's, also after the camera went twice as close and round; marked with the
//            mouse, and with the arrows and Enter; the wrong way round is told, Esc stops; it is one Ctrl+Z, and "Phủ kín sân"
//            another; Opacity and Difference work on it; it is there again with the clip in a new browser; no other mode, no
//            closed video and no still camera writes anything in the page
//   axe      wcag 2.2 aa on the panel, in both themes: 0 serious or critical
// No page error, no request off this machine.
//   node tests/studio-reference.mjs <buildDir> [user | lay | agent]   "lay" and "agent" are the parts of those names, "user" all the others
import './lib/harbour.mjs'
import { installed } from './lib/demo-url.mjs' // and AAA_HOME on a temporary folder
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { clipGlb } from './lib/clip-glb.mjs'
import { film } from './lib/films.mjs'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-reference.mjs <buildDir>', true)
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const part = process.argv[3]
const does = (name) => !part || part === name
const VIDEO = 'tests/fixtures/studio-ref.webm'
const say = (...a) => console.log('[studio-reference]', ...a)
const same = assert.deepEqual

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14329, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
async function ask(route, body) {
  const r = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  assert.ok(r.ok, `${route}: ${r.status} ${await r.clone().text()}`)
  return r.json()
}
const project = (await ask('__studio/projects', { name: 'Video mẫu' })).id
const editor = `__studio/projects/${project}/editor`
{
  const { revision, state } = await ask(editor)
  const { cues, presets, shaders, prism, ...rest } = state
  await ask(editor, { action: 'save', base: revision, state: rest, upload: { label: 'hop.glb', base64: Buffer.from(clipGlb()).toString('base64') } })
}
const item = 'model:' + (await ask(editor)).state.models[0].id
const kept = () => ask(`__studio/projects/${project}/references`)
const folder = path.join(process.env.AAA_HOME, 'projects', project, 'references')
const files = () => (fs.existsSync(folder) ? fs.readdirSync(folder) : []).map((f) => path.extname(f)).sort()

const browser = await launch()
const errors = []
try {
  async function visit(clip, { of = item, english = false, at = `project=${project}` } = {}) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    // The window that makes a film is worked in English (tests/lib/films.mjs).
    if (english) await page.addInitScript(() => { localStorage.setItem('aaa_studio_lang_v1', 'en'); window.__film = {} })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    await page.goto(`${base}editor.html?${at}&ws=animation&item=${of}&clip=${encodeURIComponent(clip)}`)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(async () => {
      await window.__studio.ready
      await window.__studio.ui.show('tab:reference')
      window.__studio.tl.stop(true)
    })
    return page
  }
  let page = await visit('Đi')
  const v = (fn, arg) => page.evaluate(fn, arg)
  const state = () => v(() => { const { loaded, kept, agents, name, fps, offsetFrames } = window.__studio.ref.state(); return { loaded, kept, agents, name, fps, offsetFrames } })
  const until = (want) => page.waitForFunction((want) => { const s = window.__studio.ref.state(); return Object.entries(want).every(([k, x]) => s[k] === x) }, want)
  /** The frame number the video shows, with the clip held on a frame (30 a second). */
  const shows = (frame) => v(async (t) => {
    window.__studio.tl.seek(t)
    await window.__studio.ref.settled()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    await window.__studio.ref.settled()
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 180
    const g = c.getContext('2d')
    g.drawImage(window.__studio.ref.video, 0, 0, 320, 180)
    let n = 0
    for (let k = 0; k < 8; k++) if (g.getImageData(20 + 40 * k, 90, 1, 1).data[0] > 128) n |= 1 << k
    return n
  }, frame / 30)
  const marked = () => page.locator('#studio [data-clip]:has([data-hook="clip-filmed"])').evaluateAll((all) => all.map((b) => b.dataset.clip))
  const keep = page.locator('#studio [data-hook="ref-keep"]'), agents = page.locator('#studio [data-hook="ref-agents"]')
  const settled = () => v(() => window.__studio.ref.saved())

  if (does('user')) {
    // ---- keep ----
    await page.setInputFiles('#studio [data-act="ref-file"]', VIDEO)
    await until({ loaded: true, kept: false })
    same([await keep.getAttribute('aria-checked'), await agents.isVisible(), await kept()], ['false', false, []], 'keep: nothing is kept that nobody kept')
    await v(() => window.__studio.ref.nudge(1))
    await keep.click()
    await until({ kept: true })
    await settled()
    const [one, ...more] = await kept()
    same([more, { ...one, hash: one.hash.length }], [[], { item, clip: 'Đi', hash: 64, type: 'webm', name: 'studio-ref.webm', offset: 1 / 30, fps: 30, agents: false }], 'keep: what is kept')
    same([await agents.isVisible(), await agents.getAttribute('aria-checked'), await marked()], [true, 'false', ['Đi']], 'keep: agents see nothing unless asked, and the clip is marked')
    same([await shows(0), await shows(12)], [1, 13], 'keep: the frame that goes with the clip')
    await v(() => window.__studio.commands.run('clip.play', 'Xoay'))
    await until({ loaded: false, kept: false })
    await v(() => window.__studio.commands.run('clip.play', 'Đi'))
    await until({ loaded: true, kept: true, offsetFrames: 1 })
    say('keep')

    // ---- settings ----
    await v(() => window.__studio.tl.stop(true))
    await v(() => { for (let i = 0; i < 4; i++) window.__studio.ref.nudge(1) })
    await page.fill('#studio [data-hook="ref-fps"] input', '60')
    await page.keyboard.press('Enter')
    await until({ fps: 60 })
    await settled()
    same((await kept()).map((r) => [Math.round(r.offset * 60), r.fps]), [[10, 60]], 'settings: kept as they are now')
    await v(() => { window.__studio.commands.run('history.undo') })
    await until({ fps: 30, offsetFrames: 5 })
    await agents.click()
    await settled()
    same((await kept()).map((r) => [Math.round(r.offset * 30), r.fps, r.agents]), [[5, 30, true]], 'settings: undone, and the switch for agents')
    say('settings')

    // ---- axe ----
    await page.addScriptTag({ path: AXE })
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme })
      await still(page)
      const found = await v(async () => (await window.axe.run('#studio [data-pane="reference"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => [x.id, x.nodes.map((n) => n.html.slice(0, 120))]))
      same(found, [], 'axe: ' + theme)
  }
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'reference.png') })
  say('axe')

  // ---- back ----
  await page.context().close()
  page = await visit('Đi')
  await until({ loaded: true, kept: true, agents: true, offsetFrames: 5 })
  same([await shows(0), await shows(20), await marked()], [5, 25, ['Đi']], 'back: the same frame in a new browser')
  say('back')

  // ---- remove ----
  await page.click('#studio [data-pane="reference"] [data-cmd="ref.close"]')
  await until({ loaded: false, kept: false })
  await settled()
  same([await kept(), await marked()], [[], []], 'remove: it is with no clip')
  await page.locator('[data-hook="toast"]', { hasText: 'studio-ref.webm' }).getByRole('button', { name: 'Hoàn tác' }).click()
  await until({ loaded: true, kept: true, offsetFrames: 5 })
  await settled()
  same((await kept()).length, 1, 'remove: undone, it is back')
  await page.locator('#studio [data-hook="ref-keep"]').click()
  await until({ loaded: true, kept: false })
  await v(() => window.__studio.commands.run('clip.play', 'Xoay'))
  await v(() => window.__studio.tl.stop(true))
  same([(await state()).loaded, await shows(3)], [true, 8], 'remove: switched off, it stays on the stage, with any clip')
  await page.locator('#studio [data-hook="ref-keep"]').click()
  await until({ kept: true })
  await settled()
  same((await kept()).map((r) => r.clip), ['Xoay'], 'remove: kept with the other clip, without sending the file again')
  say('remove')

  // ---- files ----
  same(files(), ['.json', '.json', '.webm'], 'files: the video is there once')
  const { state: document } = await ask(editor)
  assert.ok(!JSON.stringify(document).includes(one.hash) && !JSON.stringify(document).includes('studio-ref'), 'files: the project names the video')
  for (const [route, no] of [[`${project}/references/${one.hash}.mp4`, 404], [`khong-co/references`, 404]])
    same((await fetch(base + '__studio/projects/' + route, { headers: { 'X-Studio': '1' } })).status, no, 'files: ' + route)
  same((await fetch(`${base}__studio/projects/${project}/references`)).status, 403, 'files: only the Studio reads what is kept')
  same((await fetch(`${base}__studio/projects/${project}/references/${one.hash}.webm`, { headers: { origin: 'https://example.com' } })).status, 403, 'files: no other site gets the video')
  say('files')

  // ---- wrong ----
  await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'hong.mp4', mimeType: 'video/mp4', buffer: Buffer.from('no video') })
  await page.locator('[data-hook="toast"][data-kind="error"]', { hasText: 'hong.mp4' }).waitFor()
  await until({ loaded: true, kept: true, name: 'studio-ref.webm' })
  fs.rmSync(path.join(folder, one.hash + '.webm'))
  await page.context().close()
  const before = errors.length
  page = await visit('Xoay')
  await page.waitForFunction(() => /studio-ref\.webm/.test(document.querySelector('#studio [data-pane="reference"]').innerText) && !window.__studio.ref.state().loaded)
  assert.match(await page.locator('#studio [data-pane="reference"]').innerText(), /Không mở được studio-ref\.webm/, 'wrong: a video whose file is gone is told')
  // The clip is let go of in the store: the next part opens it again, and nothing may ask for the lost file then.
  await v(([url, body]) => fetch(url, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body }), [`${base}__studio/projects/${project}/references`, JSON.stringify({ action: 'remove', item, clip: 'Xoay' })])
  same([await kept(), errors.splice(before).filter((e) => !e.startsWith('404'))], [[], []], 'wrong: an error of the page')
  say('wrong')
  }

  if (does('lay')) {
    // ---- lay ----
    const asked = await ask(editor), { cues, presets, shaders, prism, ...rest } = asked.state
    await ask(editor, { action: 'save', base: asked.revision, state: rest, upload: { label: 'sao.glb', base64: Buffer.from(clipGlb({ size: [0.12, 1.7, 0.02] })).toString('base64') } })
    const pole = 'model:' + (await ask(editor)).state.models.find((m) => m.label === 'sao.glb').id
    await page.context().close()
    page = await visit('Đi', { of: pole, english: true })
    await v(() => window.__studio.tl.seek(0))
    const { bytes } = await film(page, { range: [0, 30], size: '1280x720', quality: 'full' })
    await page.context().close()
    page = await visit('Đi', { of: pole })
    await v(() => window.__studio.tl.seek(0))
    await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'quay.mp4', mimeType: 'video/mp4', buffer: bytes })
    await until({ loaded: true })
    await page.locator('#studio [data-hook="ref-keep"]').click()
    await until({ kept: true })

    /** Where the pole stands on the video, in its own pixels, or on the stage in a picture of the page: warm on a cool ground. */
    const stood = (picture) => v(async (picture) => {
      let from = window.__studio.ref.video
      if (picture) await Object.assign((from = new Image()), { src: 'data:image/png;base64,' + picture }).decode()
      const w = from.videoWidth ?? from.width, h = from.videoHeight ?? from.height, g = new OffscreenCanvas(w, h).getContext('2d')
      const cell = picture ? window.__studio.ui.viewport() : { left: 0, top: 0, right: w, bottom: h }
      g.drawImage(from, 0, 0)
      const d = g.getImageData(0, 0, w, h).data, x = [], y = []
      for (let j = Math.ceil(cell.top); j < cell.bottom; j++) for (let i = Math.ceil(cell.left); i < cell.right; i++) { const k = (j * w + i) * 4; if (d[k] - d[k + 2] > 18 && d[k] > d[k + 1] + 5) x.push(i), y.push(j) }
      const top = x.filter((_, i) => y[i] < y[0] + 4)
      return { crown: y[0], heel: y.at(-1) + 1, at: (Math.min(...top) + Math.max(...top) + 1) / 2, middle: (x.reduce((a, b) => Math.min(a, b)) + x.reduce((a, b) => Math.max(a, b)) + 1) / 2 }
    }, picture)
    const frames = (n = 2) => v(async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)) }, n)
    const look = async (css) => {
      const style = await page.addStyleTag({ content: `[data-hook="ref-video"] { ${css} } #studio [data-ui="camera"], [data-hook="toast"] { visibility: hidden }` })
      const seen = await stood((await page.screenshot()).toString('base64'))
      await style.evaluate((e) => e.remove())
      return seen
    }
    /** The film's pole against the stage's, in px of the window. */
    const lies = async (when, zoom, turned = 0, { up = 0, aside = 0, crown = false } = {}) => {
      await v(([zoom, turned, up]) => { const { yaw, pitch } = window.__studio.state().cam; return window.__studio.restore({ cam: [yaw + turned, pitch + up, zoom] }) }, [zoom, turned, up])
      if (aside) {
        // The two screenshots need the same camera position. Let the pan start after
        // the cut, then wait for the projected crown to move and come to rest.
        await frames(1)
        await v(async (steps) => {
          const { measure, ref, commands } = window.__studio, { m } = ref.state().laid
          const start = measure.figure(m).x, until = performance.now() + 10000
          for (let i = 0; i < steps; i++) commands.run('camera.move.right')
          let last = start, still = 0
          while (performance.now() < until) {
            await new Promise((r) => requestAnimationFrame(r))
            const x = measure.figure(m).x
            still = Math.abs(x - last) < 0.01 ? still + 1 : 0
            if (x > start + 1 && still >= 3) return
            last = x
          }
          throw Error('The camera did not move right and settle')
        }, aside)
      }
      await frames(3)
      const [its, own] = [await look('opacity: 1 !important; mix-blend-mode: normal !important'), await look('visibility: hidden !important')]
      const off = (crown ? ['crown', 'at'] : ['crown', 'heel', 'middle']).map((k) => its[k] - own[k])
      say(`lay: ${when}: ${crown ? 'crown, down and across,' : 'crown, heel and middle'} ${off.map((x) => x.toFixed(1)).join(', ')} px off, ${own.heel - own.crown} px high`)
      assert.ok(off.every((x) => Math.abs(x) <= 3), `lay: ${when}: ` + JSON.stringify([its, own]))
      return own.heel - own.crown
    }
    let lay, said, over, fit, fill
    /** The parts of the page that is open now. */
    const parts = () => {
      lay = page.locator('[data-hook="ref-marks"]')
      said = lay.getByRole('status')
      over = page.locator('#studio [data-hook="ref-lies"]')
      fit = over.locator('[data-cmd="ref.fit"]')
      fill = over.locator('[data-cmd="ref.fill"]')
    }
    parts()
    const laid = () => v(() => { const { laid, tall, marking } = window.__studio.ref.state(); return { laid, tall, marking } })
    const on = () => Promise.all([fill, fit].map((b) => b.getAttribute('aria-pressed')))
    const none = { laid: null, tall: 0, marking: false }

    // By mouse, the wrong way round first. The heel is pressed beside the middle, as a heel is.
    assert.ok(await over.isHidden(), 'lay: only with "Chồng"')
    await page.click('#studio [data-ref-mode="over"]')
    same(await on(), ['true', 'false'], 'lay: it fills the picture')
    await fit.click()
    const mark = await stood(), size = await v(() => [window.__studio.ref.video.videoWidth, window.__studio.ref.video.videoHeight])
    const press = async (x, y) => { const b = await lay.boundingBox(); await page.mouse.click(b.x + (x * b.width) / size[0], b.y + (y * b.height) / size[1]) }
    same([await on(), (await laid()).marking, await lay.evaluate((e) => e === document.activeElement)], [['false', 'true'], true, true], 'lay: it asks')
    assert.match(await said.innerText(), /đỉnh đầu/)
    await press(mark.middle, mark.heel)
    await press(mark.middle, mark.crown)
    assert.match(await said.innerText(), /Gót chân nằm dưới đỉnh đầu/, 'lay: the wrong way round')
    // What is open over it goes first, and a number half typed.
    const focus = () => v(() => document.activeElement?.dataset.cmd ?? document.activeElement?.tagName)
    const marking = async () => (await laid()).marking
    await v(() => void window.__studio.commands.run('palette.open'))
    await page.locator('[data-ui="palette"] [data-hook="command-input"]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('[data-ui="palette"] [data-hook="command-input"]').waitFor({ state: 'detached' })
    same(await marking(), true, 'lay: Esc closes the list of commands first')
    await page.keyboard.press('Escape')
    same([await laid(), await focus(), await v(() => window.__studio.tl.stopped)], [none, 'BODY', true], 'lay: Esc stops, and does nothing else; begun with the mouse, the stage has the keys')
    await page.keyboard.press('Space')
    same([await marking(), await v(() => window.__studio.tl.stopped)], [false, false], 'lay: Space plays')
    await page.keyboard.press('Space')
    await v(() => window.__studio.tl.seek(0))
    await fit.focus()
    await page.keyboard.press('Enter')
    same(await marking(), true)
    await page.keyboard.press('Escape')
    same(await focus(), 'ref.fit', 'lay: begun with the keys, the button has them again')
    // From Beside, by its name: given up, the video is beside again.
    await v(() => window.__studio.commands.run('ref.mode', 'side'))
    await v(() => void window.__studio.commands.run('ref.fit'))
    same(await v(() => window.__studio.ref.state().mode), 'over')
    await page.keyboard.press('Escape')
    same([await v(() => window.__studio.ref.state().mode), await marking()], ['side', false], 'lay: as it was before')
    await v(() => void window.__studio.commands.run('ref.fill'))
    same(await v(() => window.__studio.ref.state().mode), 'over', 'lay: Fill the stage means over it')
    await fit.click()
    await press(mark.middle, mark.crown)
    assert.match(await said.innerText(), /gót chân/)
    await press(mark.middle + 20, mark.heel)
    const first = await laid()
    assert.ok(!first.marking && first.laid.m === 1.7 && Math.abs(first.tall - (mark.heel - mark.crown)) < 2, 'lay: ' + JSON.stringify([first, mark]))
    same(await on(), ['false', 'true'], 'lay: it lies')
    const far = await lies('from 2.2 times as far', 2.2), near = await lies('twice as close', 1.1)
    assert.ok(near / far > 1.8, `lay: the camera did not go twice as close: ${far} and ${near}`)
    await lies('half round', 1.4, 2.4)
    const level = await v(() => { const { yaw, pitch, zoom } = window.__studio.state().cam; return [yaw, pitch, zoom] })
    await lies('from above and beside the middle', 1.4, 0, { up: 0.5, aside: 3, crown: true })
    const straight = () => v((cam) => (window.__studio.commands.run('camera.shot', 'full'), window.__studio.restore({ cam })), level)
    await straight()
    // Drawn with the camera of the very frame, and nothing of it outside the stage.
    const turned = await v(async () => {
      const { ref, measure, ui } = window.__studio, { laid, tall } = ref.state(), { yaw, pitch } = window.__studio.state().cam, seen = new Set()
      let worst = 0
      for (let i = 1; i < 25; i++) {
        window.__studio.restore({ cam: [yaw + i * 0.06, pitch + 0.2, 1.2 - i * 0.03] })
        await new Promise((r) => requestAnimationFrame(r))
        const f = measure.figure(laid.m), b = ref.video.getBoundingClientRect(), k = f.px / tall
        seen.add(Math.round(f.px))
        worst = Math.max(worst, Math.abs(b.left + laid.x * k - f.x), Math.abs(b.top + laid.y * k - f.y))
      }
      const cut = getComputedStyle(ref.video).clipPath.match(/[\d.]+px/g).map(parseFloat), b = ref.video.getBoundingClientRect(), cell = ui.viewport()
      return { worst, seen: seen.size, inside: b.top + cut[0] >= cell.top - 1 && b.right - cut[1] <= cell.right + 1 && b.bottom - cut[2] <= cell.bottom + 1 && b.left + cut[3] >= cell.left - 1, large: b.height > cell.bottom - cell.top }
    })
    assert.ok(turned.worst < 0.1 && turned.seen > 10 && turned.inside && turned.large, 'lay: in the very frame, within the stage: ' + JSON.stringify(turned))
    await straight()

    // A step of the history, and back to the whole picture.
    const undo = (id) => v((id) => void window.__studio.commands.run(id), id)
    await undo('history.undo')
    same(await laid(), none, 'lay: one Ctrl+Z')
    await undo('history.redo')
    await fill.click()
    same([(await laid()).laid, (await laid()).tall, await on()], [null, first.tall, ['true', 'false']], 'lay: it fills the picture again, and 1 H stays')
    await undo('history.undo')
    same(await laid(), first, 'lay: and it lies again')

    // Opacity and Difference.
    await page.click('#studio [data-cmd="ref.diff"]')
    await lies('with Difference on', 1.1)
    const box = await v(() => { const b = window.__studio.ref.video.getBoundingClientRect(), s = getComputedStyle(window.__studio.ref.video); return [s.mixBlendMode, s.opacity, b.width > 0] })
    same(box, ['difference', '1', true], 'lay: Difference')
    await page.click('#studio [data-cmd="ref.diff"]')
    same(await v(() => getComputedStyle(window.__studio.ref.video).opacity), '0.5', 'lay: Opacity')

    // Nothing is written while the camera and the clip stand still.
    const written = () => v(async () => {
      let n = 0
      const w = new MutationObserver((all) => (n += all.length))
      w.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
      for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r))
      w.disconnect()
      return n
    })
    await frames(5)
    same(await written(), 0, 'lay: something is written with a still camera')

    // With the keys: from the crown it went to near the heel by itself.
    await undo('history.undo')
    await fit.focus()
    await page.keyboard.press('Enter')
    const cross = () => v(() => { const c = document.querySelector('[data-hook="ref-cross"]').getBoundingClientRect(), b = document.querySelector('[data-hook="ref-marks"]').getBoundingClientRect(), k = window.__studio.ref.video.videoWidth / b.width; return [(c.x - b.x) * k, (c.y - b.y) * k, k] })
    const go = async (y) => {
      const [, now, k] = await cross(), steps = Math.round((y - now) / k), key = steps < 0 ? 'ArrowUp' : 'ArrowDown'
      for (let i = 0; i < Math.floor(Math.abs(steps) / 10); i++) await page.keyboard.press('Shift+' + key)
      for (let i = 0; i < Math.abs(steps) % 10; i++) await page.keyboard.press(key)
      await page.keyboard.press('Enter')
    }
    await go(mark.crown)
    await go(mark.heel)
    same((await laid()).marking, false, 'lay: marked with the keys')
    await lies('marked with the keys', 1.1)
    const second = await laid()
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'reference-laid.png') })

    // It is kept with the clip.
    await settled()
    same((await kept()).filter((r) => r.item === pole).map((r) => [r.laid, r.tall]), [[second.laid, second.tall]], 'lay: kept')
    await page.context().close()
    page = await visit('Đi', { of: pole })
    parts()
    await until({ loaded: true, kept: true })
    await v(() => window.__studio.tl.seek(0))
    await page.click('#studio [data-ref-mode="over"]')
    same(await laid(), second, 'lay: in a new browser')
    await v(() => window.__studio.ref.settled())
    await lies('in a new browser', 1.1)
    for (const mode of ['side', 'off']) {
      await page.click(`#studio [data-ref-mode="${mode}"]`)
      await frames(5)
      same(await written(), 0, 'lay: something is written with ' + mode)
    }
    await page.click('#studio [data-ref-mode="over"]')
    // On another clip the same file, kept with none: what is done and undone there leaves this clip's marks alone.
    await v(() => window.__studio.commands.run('clip.play', 'Xoay'))
    await v(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0)))
    await until({ loaded: false })
    await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'quay.mp4', mimeType: 'video/mp4', buffer: bytes })
    await until({ loaded: true, kept: false })
    await fill.click()
    await fit.click()
    await press(mark.middle + 60, mark.crown + 40)
    await press(mark.middle + 60, mark.heel)
    const other = await laid()
    assert.ok(other.laid.x !== second.laid.x && other.tall !== second.tall)
    await v(() => window.__studio.commands.run('clip.play', 'Đi'))
    await until({ kept: true })
    await undo('history.undo')
    await undo('history.redo')
    await settled()
    same([await laid(), (await kept()).find((r) => r.item === pole).laid], [second, second.laid], 'lay: another clip took the marks of this one')

    // Whoever comes on the stage starts without them, and marking ends; and marking ends.
    await v(() => window.__studio.commands.run('clip.play', 'Xoay'))
    await until({ kept: false })
    same(await laid(), other)
    await fit.click()
    await press(mark.middle, mark.crown)
    await v((id) => window.__studio.choose(id), item)
    await page.waitForFunction((id) => window.__studio.state().item === id, item)
    await frames(3)
    same([(await laid()).laid, await marking()], [null, false], 'lay: over somebody else')
    await page.context().close()

    // On somebody with bones, an arm held up is not how tall she is.
    page = await visit('idle', { of: 'keeper', at: 'project=' + installed })
    parts()
    await page.setInputFiles('#studio [data-act="ref-file"]', { name: 'quay.mp4', mimeType: 'video/mp4', buffer: bytes })
    await until({ loaded: true })
    const high = []
    for (const [clip, t] of [['idle', 0], ['HBR_FLAG_D', 0.3]]) {
      await v(([clip, t]) => { window.__studio.tl.pick(clip); window.__studio.tl.stop(true); window.__studio.tl.seek(t) }, [clip, t])
      await frames(3)
      await v(() => void window.__studio.commands.run('ref.fit'))
      await frames(2)
      // Pressed beside it and slid there, as a finger does: it counts where it is let go. The line stays clear of the camera's bar.
      const b = await lay.boundingBox()
      await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.4)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.2, { steps: 4 })
      same(await marking(), true)
      await page.mouse.up()
      const [line, bar] = await Promise.all([said.boundingBox(), page.locator('#studio [data-ui="camera"]').boundingBox()])
      assert.ok(line.y + line.height <= bar.y || line.x + line.width <= bar.x, 'lay: the camera bar covers the line')
      await press(size[0] / 2, size[1] * 0.9)
      const one = await laid()
      assert.ok(Math.abs(one.laid.x - size[0] / 2) < 3 && Math.abs(one.tall - size[1] * 0.7) < 3, 'lay: where it is let go: ' + JSON.stringify(one))
      high.push(one.laid.m)
    }
    assert.ok(high[0] > 1.5 && Math.abs(high[0] - high[1]) < 0.05, 'lay: an arm held up counts: ' + high)
    say('lay: ' + high.map((m) => m.toFixed(3)).join(' and ') + ' m, arms down and one held up')
    say('lay')
  }

  if (does('agent')) {
    // ---- agent ----
    /** Those of the item of this part: the part before left one with its own. */
    const keptHere = async () => (await kept()).filter((r) => r.item === item)
    const agent = (does, args = {}) => v((call) => window.__studio.agent(call).then((r) => r, (e) => ({ refused: e.message })), { does, args })
    /** What the picture shows of the video, moment by moment: the bars of the right part of each cell, whose sizes `sheet` chose. */
    const numbers = (picture, cells, across) => v(async ([data, cells, across]) => {
      const img = new Image()
      img.src = 'data:image/jpeg;base64,' + data
      await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const down = Math.ceil(cells / across), cw = (img.width - 8 * (across - 1)) / across, ch = (img.height - 8 * (down - 1)) / down
      return Array.from({ length: cells }, (_, i) => {
        const x = (i % across) * (cw + 8), y = Math.floor(i / across) * (ch + 8) + 24 + (ch - 24) / 2
        // The video is as wide as the stage or as high: here, wider than high, it fills the right half.
        const w = cw / 2
        let n = 0
        for (let k = 0; k < 8; k++) if (g.getImageData(x + cw - w + (w * (k + 0.5)) / 8, y, 1, 1).data[0] > 128) n |= 1 << k
        return n
      })
    }, [picture, cells, across])
    const place = { item, clip: 'Đi' }
    // The user keeps a video with the other clip.
    await page.context().close()
    const asked = errors.length
    page = await visit('Xoay')
    await page.setInputFiles('#studio [data-act="ref-file"]', VIDEO)
    await until({ loaded: true })
    await v(() => { for (let i = 0; i < 5; i++) window.__studio.ref.nudge(1) })
    await page.locator('#studio [data-hook="ref-keep"]').click()
    await until({ kept: true })
    await settled()
    // The last step before took the file away, so this page asked for one that is gone.
    same(errors.splice(asked).filter((e) => !e.startsWith('404')), [], 'agent: an error of the page')
    const none = await agent('picture', { ...place, frame: 3, reference: true })
    assert.match(none.refused, /No reference video is kept with the clip "Đi"/, 'agent: none is kept')
    let told = await agent('picture', { item, clip: 'Xoay', frame: 3, reference: true })
    assert.match(told.refused, /does not let agents see it/, 'agent: not allowed')
    assert.ok(!/studio-ref/.test(JSON.stringify([told, await agent('state')])), 'agent: its name is told')
    same((await agent('state')).answer.reference, { open: false }, 'agent: it is told that there is one')
    for (const command of ['ref.keep', 'ref.agents', 'ref.open', 'ref.close']) assert.match((await agent('run', { command })).refused ?? '', /is not for an agent/, 'agent: ' + command)
    const allow = page.locator('#studio [data-hook="ref-agents"]')
    await allow.click()
    same((await agent('state')).answer.reference, { open: true, name: 'studio-ref.webm' }, 'agent: allowed')
    // The user's own look at the video stays as it is: let go of the clip, on a frame of their own.
    await v(async () => { window.__studio.commands.run('ref.follow'); window.__studio.ref.video.currentTime = 2.05; await new Promise((r) => window.__studio.ref.video.addEventListener('seeked', r, { once: true })) })
    told = await agent('picture', { item, clip: 'Xoay', frame: 3, reference: true })
    same(told.answer?.moments, [{ frame: 3, video: 8 }], 'agent: one moment ' + told.refused)
    same(await numbers(told.picture, 1, 1), [8], 'agent: the frame in the picture')
    if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'pair.jpg'), Buffer.from(told.picture, 'base64'))
    told = await agent('picture', { item, clip: 'Xoay', frames: [0, 4, 8, 12, 16, 20, 25, 30], reference: true })
    same(told.answer?.moments.map((m) => m.video), [5, 9, 13, 17, 21, 25, 30, 35], 'agent: eight moments ' + told.refused)
    if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'sheet.jpg'), Buffer.from(told.picture, 'base64'))
    same(await numbers(told.picture, 8, 2), [5, 9, 13, 17, 21, 25, 30, 35], 'agent: the frames in the picture')
    same(await v(() => [window.__studio.ref.state().follow, window.__studio.ref.video.currentTime.toFixed(2)]), [false, '2.05'], "agent: the user's look at the video is as it was")
    // Another window of the same project takes it back: this one still shows it as open, and asks the store first.
    await v(() => window.__studio.commands.run('ref.follow'))
    const other = await page.context().newPage()
    await other.goto(page.url())
    await other.waitForFunction(() => window.__studio?.ready && window.__studio.ref.state().kept, null, { timeout: 60000 })
    await other.locator('#studio [data-hook="ref-agents"]').click()
    await other.evaluate(() => window.__studio.ref.saved())
    same([(await state()).agents, (await keptHere()).map((r) => r.agents)], [true, [false]], 'agent: taken back in another window')
    await v(() => window.__studio.ref.nudge(1))
    await settled()
    same((await keptHere()).map((r) => [Math.round(r.offset * 30), r.agents]), [[6, false]], 'agent: matching it here does not open it again')
    same((await agent('state')).answer.reference, { open: false }, 'agent: told so')
    assert.match((await agent('picture', { item, clip: 'Xoay', frame: 3, reference: true })).refused ?? '', /does not let agents see it/, 'agent: no picture any more')
    await until({ agents: false })
    await other.close()
    // Taken back here while the store cannot be reached: nothing is shown until it has arrived.
    await allow.click()
    same((await agent('state')).answer.reference, { open: true, name: 'studio-ref.webm' }, 'agent: allowed anew')
    const cut = (route) => (route.request().method() === 'POST' ? route.abort() : route.continue())
    await page.route('**/__studio/projects/*/references', cut)
    await allow.click()
    await settled()
    same([(await agent('state')).answer.reference, (await keptHere()).map((r) => r.agents)], [{ open: false }, [true]], 'agent: the store still has the old yes')
    assert.match((await agent('picture', { item, clip: 'Xoay', frame: 3, reference: true })).refused ?? '', /did not answer/, 'agent: no picture meanwhile')
    // A yes that does not arrive either takes nothing from the no before it.
    await allow.click()
    await settled()
    await page.unroute('**/__studio/projects/*/references', cut)
    same([(await agent('state')).answer.reference, (await keptHere()).map((r) => r.agents)], [{ open: false }, [false]], 'agent: said again, and it arrived')
    told = await agent('picture', { item, clip: 'Đi', frames: [0, 30] })
    same(told.answer?.moments, [{ frame: 0 }, { frame: 30 }], 'agent: moments without a video ' + told.refused)
    for (const [args, why] of [[{ frames: [] }, /1 to 8/], [{ frames: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, /1 to 8/], [{ frames: [999] }, /frames 0 to/], [{ frames: [1], frame: 1 }, /not both/], [{ frames: '3' }, /1 to 8/]])
      assert.match((await agent('picture', { item, clip: 'Đi', ...args })).refused ?? '', why, 'agent: ' + JSON.stringify(args))
    say('agent')

  }

  same(errors, [], 'no page error, nothing asked off this machine')
  console.log('studio-reference: passed')
} finally {
  await browser.close()
  await server.close()
}
