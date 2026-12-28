// A reference video or picture kept with a clip (apps/studio/refvideo.ts, apps/studio/project/references.ts, apps/api/references.ts),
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
//   picture  drawn here: chosen, dropped on the stage and pasted, but not into a field, nor an address; beside, inside the stage
//            also when it is tall, and over the figure by two marks; nothing of the match with the clip, whose commands say why;
//            kept as a PNG, a JPEG and a WebP, there again after a reload, for agents only when switched on, with Undo, and only then
//            may one be asked to write its pose; a line
//            measured on it; another kind, a broken and a too large one told in words; opened over the clip's own it is not
//            taken for that one, also dropped in Character before the page knows of the clip's own; what an agent's motion was
//            written after comes with the motion, without a reload, once the user lets agents see it
// No page error, no request off this machine.
//   node tests/studio-reference.mjs <buildDir> [user | lay | agent | picture]   the last three are the parts of those names, "user" all the others
import './lib/harbour.mjs'
import { installed } from './lib/demo-url.mjs' // and AAA_HOME on a temporary folder
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { png } from './lib/avatar-sample.mjs'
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
  /** Animation with Reference open; or the workspace `ws`, whose page is told what the clips have only after `late` ms. */
  async function visit(clip, { of = item, english = false, at = `project=${project}`, ws, late } = {}) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    // The window that makes a film is worked in English (tests/lib/films.mjs).
    if (english) await page.addInitScript(() => { localStorage.setItem('aaa_studio_lang_v1', 'en'); window.__film = {} })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    if (late) await page.route('**/references', async (r) => { await new Promise((ok) => setTimeout(ok, late)); await r.continue() })
    await page.goto(`${base}editor.html?${at}&ws=${ws ?? 'animation'}&item=${of}&clip=${encodeURIComponent(clip)}`)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(async (tab) => {
      await window.__studio.ready
      if (tab) await window.__studio.ui.show('tab:reference')
      window.__studio.tl.stop(true)
    }, !ws)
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
      for (let i = 0; i < aside; i++) await v(() => void window.__studio.commands.run('camera.move.right'))
      await frames(3)
      // The camera glides after a step: it is measured once two pictures of the model in a row are the same.
      const model = () => look('visibility: hidden !important')
      let own = await model()
      for (let i = 0, was; i < 40 && JSON.stringify(own) !== was; i++) [was, own] = [JSON.stringify(own), await model()]
      const its = await look('opacity: 1 !important; mix-blend-mode: normal !important')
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

  if (does('picture')) {
    // ---- picture ----
    await page.context().close()
    // The part before this one leaves its film.
    for (const clip of ['Xoay', 'Đi']) await ask(`__studio/projects/${project}/references`, { action: 'remove', item, clip })
    page = await visit('Đi')
    const tmp = fs.mkdtempSync(path.join(process.env.AAA_HOME, 'pictures-'))
    let cdp = await page.context().newCDPSession(page)
    const keptHere = async () => (await kept()).filter((r) => r.item === item)
    const image = page.locator('[data-hook="ref-picture"]'), pane = page.locator('#studio [data-pane="reference"]')
    const keep = pane.locator('[data-hook="ref-keep"]'), agents = pane.locator('[data-hook="ref-agents"]')
    /** The commands of this panel that are off, each with the reason that the list of commands (Ctrl+K) gives. */
    const locked = async () => {
      await v(() => void window.__studio.commands.run('palette.open'))
      await page.locator('[data-dialog="palette"] [data-hook="command-input"]').waitFor()
      const all = await v(() => window.__studio.commands.list().filter((c) => c.id.startsWith('ref.') && !c.enabled).map((c) => [c.id, document.querySelector(`[data-dialog="palette"] [data-hook="command-item"][data-id="${c.id}"], [data-dialog="palette"] [data-hook="command-item"][data-id^="${c.id}#"]`)?.textContent.match(/Khóa: (.*)/)?.[1]]))
      await page.keyboard.press('Escape')
      await page.locator('[data-dialog="palette"]').waitFor({ state: 'hidden' })
      return Object.fromEntries(all)
    }
    const toast = (hasText, error = true) => page.locator('[data-hook="toast"]' + (error ? '[data-kind="error"]' : ''), { hasText }).waitFor()
    const frames = (n = 3) => v(async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)) }, n)
    /** A figure of a few shapes, from 24 px under the top to 24 px over the foot of the picture. */
    const draw = async (w, h, type = 'image/png', coat = '#b5563c') => Buffer.from(await v(async ([w, h, type, coat]) => {
      const c = new OffscreenCanvas(w, h), g = c.getContext('2d'), top = 24, k = (h - 48) / 8, x = w / 2
      const box = (colour, ...r) => { g.fillStyle = colour; g.fillRect(...r) }
      box('#dfe6e4', 0, 0, w, h)
      g.fillStyle = '#6d4c3d'
      g.beginPath()
      g.ellipse(x, top + k / 2, k * 0.42, k / 2, 0, 0, 7)
      g.fill()
      box(coat, x - k * 0.9, top + k * 1.1, k * 1.8, k * 3)
      box('#33415c', x - k * 0.7, top + k * 4.1, k * 0.6, k * 3.9)
      box('#33415c', x + k * 0.1, top + k * 4.1, k * 0.6, k * 3.9)
      const bytes = new Uint8Array(await (await c.convertToBlob({ type, quality: 0.9 })).arrayBuffer())
      return btoa(bytes.reduce((s, b) => s + String.fromCharCode(b), ''))
    }, [w, h, type, coat]), 'base64')
    const choose = (name, mimeType, buffer) => page.setInputFiles('#studio [data-act="ref-file"]', { name, mimeType, buffer })
    const middle = () => v(() => { const r = window.__studio.ui.viewport(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    const drop = async (...names) => {
      const { x, y } = await middle()
      const seen = []
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        await cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: names.map((n) => path.join(tmp, n)), dragOperationsMask: 1 } })
        await frames()
        seen.push(await page.locator('#studio [data-hook="model-drop"]').isVisible())
      }
      return seen
    }
    /** What is pasted where the keyboard is; whether somebody took it. */
    const paste = (bytes, type = 'image/png', name = 'image.png') => v(([data, type, name]) => {
      const all = new DataTransfer()
      if (data) all.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }))
      else all.setData('text/uri-list', 'https://example.com/anh.png'), all.setData('text/html', '<img src="https://example.com/anh.png">')
      return !(document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: all, bubbles: true, cancelable: true }))
    }, [bytes?.toString('base64'), type, name])
    const wide = await draw(640, 480), tall = await draw(300, 900, 'image/jpeg'), small = await draw(200, 260, 'image/webp', '#3c7a5b')

    // Chosen. It has no time, and says so.
    same([await pane.locator('[data-cmd="ref.open"]:visible').innerText(), (await locked())['ref.follow']], ['Mở video hoặc ảnh…', 'chưa có video hay ảnh tham khảo'])
    await choose('dáng.png', 'image/png', wide)
    await until({ loaded: true, picture: true, name: 'dáng.png', kept: false, videoFrame: null })
    same([await image.isVisible(), await image.getAttribute('alt'), await page.locator('[data-hook="ref-video"]').isVisible()], [true, 'Ảnh tham khảo', false], 'picture: it shows, and no video')
    same([await pane.getByText('Khớp với clip').isVisible(), await page.locator('#studio [data-hook="ref-readout"]').innerText()], [false, 'Ảnh 640 × 480 px'], 'picture: nothing to match')
    const off = await locked()
    same([Object.keys(off).sort(), off['ref.follow'], off['ref.match']], [['ref.agents', 'ref.follow', 'ref.match', 'ref.nudge', 'ref.step'], ...Array(2).fill('ảnh thì không có thời gian')], 'picture: ' + JSON.stringify(off))
    await v(() => { const { ref, tl } = window.__studio; ref.nudge(3); tl.seek(0.5) })
    same((await state()).offsetFrames, 0, 'picture: it was shifted')

    // Kept, for agents only when that is switched on.
    await keep.click()
    await until({ kept: true })
    await settled()
    same((await keptHere()).map(({ hash, ...r }) => r), [{ item, clip: 'Đi', type: 'png', name: 'dáng.png', offset: 0, fps: 30, agents: false }], 'picture: kept')
    same([await agents.getAttribute('aria-checked'), await marked(), await page.locator('[data-hook="clip-filmed"]').getAttribute('aria-label')], ['false', ['Đi'], 'có ảnh tham khảo'], 'picture: the clip is marked')
    assert.match(await pane.innerText(), /agent chỉ biết là có ảnh chứ không xem được/)
    const pose = pane.locator('[data-cmd="agent.ask"]')
    same([await pose.innerText(), await pose.isDisabled(), await pose.getAttribute('title')], ['Nhờ agent viết dáng này', true, 'cho agent xem ảnh trước đã'], 'picture: a pose of a picture no agent sees')
    await agents.click()
    await settled()
    await page.waitForFunction(() => !document.querySelector('#studio [data-pane="reference"] [data-cmd="agent.ask"]').disabled)
    await pose.click()
    const asked = await page.locator('[data-dialog="ask"] [data-field="ask-text"]').inputValue()
    assert.match(asked, /\nreference: ref-[0-9a-f]{10} \(ảnh “dáng\.png”\)\npage: docs\/studio\/agents\/poses\.md\n/, 'picture: the request')
    await page.keyboard.press('Escape')
    await page.locator('[data-dialog="ask"]').waitFor({ state: 'detached' })
    same((await keptHere()).map((r) => r.agents), [true], 'picture: for agents')

    // Over the figure: the crown and the heel, on the picture as it fills the stage.
    await page.click('#studio [data-ref-mode="over"]')
    await page.click('#studio [data-cmd="ref.fit"]')
    const lay = page.locator('[data-hook="ref-marks"]')
    for (const y of [24, 456]) { const b = await lay.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + (y * b.height) / 480) }
    const laid = () => v(() => { const { laid, tall } = window.__studio.ref.state(); return laid && { ...laid, tall } })
    const at = await laid()
    assert.ok(Math.abs(at.tall - 432) < 2 && Math.abs(at.x - 320) < 2 && Math.abs(at.y - 456) < 2, 'picture: marked: ' + JSON.stringify(at))
    const beside = () => v(() => {
      const { ref, measure } = window.__studio, { laid, tall } = ref.state(), f = measure.figure(laid.m), b = ref.image.getBoundingClientRect(), k = f.px / tall
      return Math.max(Math.abs(b.left + laid.x * k - f.x), Math.abs(b.top + laid.y * k - f.y), Math.abs(b.width - 640 * k), Math.abs(b.height - 480 * k))
    })
    await v(() => { const { yaw, pitch, zoom } = window.__studio.state().cam; return window.__studio.restore({ cam: [yaw + 0.3, pitch, zoom * 0.8] }) })
    await frames()
    assert.ok(await beside() < 0.1, 'picture: it does not lie over the figure')
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'picture-laid.png') })
    const written = () => v(async () => {
      const all = [], w = new MutationObserver((some) => all.push(...some.map((m) => `${m.type} ${m.attributeName ?? ''} of ${m.target.dataset?.hook ?? m.target.nodeName}`)))
      w.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
      for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r))
      w.disconnect()
      return all
    })
    // The camera still glides a hundredth of a pixel at a time after it was set.
    for (let i = 0; i < 20 && (await written()).length; i++);
    for (const mode of ['over', 'side', 'off']) {
      await page.click(`#studio [data-ref-mode="${mode}"]`)
      await frames(5)
      same(await written(), [], 'picture: something is written with ' + mode)
    }
    await settled()

    // A line on it, in its own pixels and its H.
    await page.click('#studio [data-ref-mode="side"]')
    await frames()
    const line = await v(() => { const b = window.__studio.ref.image.getBoundingClientRect(), x = b.x + b.width / 2, y = (n) => b.y + (n * b.height) / 480; return window.__studio.measure.line(true, [x, y(24), x, y(240)]) })
    same([Math.abs(line.video - 216) <= 1, line.text.replace(/\d+ px/, 'n px')], [true, 'n px của ảnh · 0.50 H'], 'picture: ' + JSON.stringify(line))
    same(await page.locator('#studio [data-cmd="measure.setTall"]').textContent(), 'Đặt làm 1 H của ảnh')
    await v(() => void window.__studio.measure.line(false))

    // There again after a reload, and in both themes.
    await page.reload()
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await v(() => window.__studio.ui.show('tab:reference'))
    await until({ loaded: true, picture: true, kept: true, agents: true })
    same(await laid(), at, 'picture: its marks after a reload')
    await page.addScriptTag({ path: AXE })
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme })
      await still(page)
      const found = await v(async () => (await window.axe.run('#studio [data-pane="reference"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => [x.id, x.nodes.map((n) => n.html.slice(0, 120))]))
      same(found, [], 'picture: axe: ' + theme)
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `picture-${theme}.png`) })
    }
    await page.emulateMedia({ colorScheme: 'light' })
    say('picture: chosen, kept, laid, measured, reloaded')

    // Pasted over the clip's own, from another tab: that one stays with the clip until this one is kept.
    await v(() => window.__studio.ui.show('tab:clip'))
    const field = page.locator('#studio [data-part="clips"] input').first()
    await field.focus()
    same([await paste(small), (await state()).name], [false, 'dáng.png'], 'picture: pasted into a field')
    const { x, y } = await middle()
    await page.mouse.click(x, y)
    same([await paste(null), (await state()).name], [false, 'dáng.png'], 'picture: an address is no picture')
    same(await paste(small), true)
    await page.waitForFunction(() => /^Ảnh dán \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.png$/.test(window.__studio.ref.state().name))
    await until({ loaded: true, picture: true, kept: false, tall: 0, laid: null })
    same([await pane.isVisible(), await keep.getAttribute('aria-checked'), await agents.isVisible(), (await keptHere()).map((r) => r.name)], [true, 'false', false, ['dáng.png']], 'picture: over the clip\'s own')
    await keep.click()
    await until({ kept: true, agents: false })
    await settled()
    same((await keptHere()).map((r) => [r.type, r.agents]), [['webp', false]], 'picture: by its bytes, and closed to agents')
    await v(() => void window.__studio.commands.run('history.undo'))
    await until({ name: 'dáng.png', kept: true, agents: false })
    await settled()
    same((await keptHere()).map((r) => [r.type, r.agents]), [['png', false]], 'picture: undone, and the yes was for the file of that time')

    // Dropped, with another beside it; a tall one is whole beside the figure.
    fs.writeFileSync(path.join(tmp, 'cao.jpg'), tall)
    fs.writeFileSync(path.join(tmp, 'nhỏ.webp'), small)
    fs.copyFileSync(VIDEO, path.join(tmp, 'phim.webm'))
    await v(() => window.__studio.ui.show('tab:clip'))
    same((await drop('cao.jpg', 'nhỏ.webp')).slice(1), [true, false], 'picture: dropped')
    await until({ loaded: true, picture: true, name: 'cao.jpg', kept: false })
    await toast('Chỉ mở cao.jpg', false)
    same(await pane.isVisible(), true, 'picture: where it went is shown')
    await frames(5)
    const [cell, its] = await v(() => { const r = (x) => ({ left: x.left, top: x.top, right: x.right, bottom: x.bottom, shape: (x.right - x.left) / (x.bottom - x.top) }); return [r(window.__studio.ui.viewport()), r(window.__studio.ref.image.getBoundingClientRect())] })
    assert.ok(its.left >= cell.left && its.top >= cell.top && its.right <= cell.right && its.bottom <= cell.bottom && Math.abs(its.shape - 1 / 3) < 0.01, 'picture: a tall one leaves the stage: ' + JSON.stringify([cell, its]))
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'picture-tall.png') })
    await keep.click()
    await until({ kept: true })
    await settled()
    same((await keptHere()).map((r) => r.type), ['jpeg'])
    // A video after a picture, and the picture again.
    await drop('phim.webm')
    await until({ loaded: true, picture: false, name: 'phim.webm', kept: false })
    same([await image.isVisible(), await pane.getByText('Khớp với clip').isVisible(), 'ref.nudge' in (await locked()), await shows(4)], [false, true, false, 4], 'picture: a video in its place')
    await page.click('#studio [data-pane="reference"] [data-cmd="ref.close"]')
    await until({ loaded: true, picture: true, name: 'cao.jpg', kept: true })
    say('picture: pasted, dropped, tall, and a video in between')

    // Told in words; the one there stays.
    const stays = async () => { await until({ loaded: true, name: 'cao.jpg', kept: true }); await settled() }
    await choose('động.gif', 'image/gif', Buffer.from('GIF89a'))
    await toast('Không mở được động.gif: ảnh phải là PNG, JPEG hoặc WebP.')
    await stays()
    await choose('hỏng.png', 'image/png', Buffer.from('no picture'))
    await toast('hỏng.png')
    await stays()
    // Of more than 20 MB: a PNG takes what stands after its end.
    await choose('nặng.png', 'image/png', Buffer.concat([wide, Buffer.alloc(20e6)]))
    await until({ loaded: true, name: 'nặng.png', kept: false })
    await keep.click()
    await toast('nặng.png lớn hơn 20 MB')
    same((await keptHere()).map((r) => r.name), ['cao.jpg'], 'picture: too large')
    await page.click('#studio [data-pane="reference"] [data-cmd="ref.close"]')
    await stays()
    await choose('dài.png', 'image/png', png(8193, 2))
    await until({ loaded: true, name: 'dài.png', kept: false })
    await keep.click()
    await toast('dài.png rộng hoặc cao hơn 8192 pixel')
    same((await keptHere()).map((r) => r.name), ['cao.jpg'], 'picture: too wide')
    await page.click('#studio [data-pane="reference"] [data-cmd="ref.close"]')
    await stays()
    say('picture: refused')

    // An agent writes a motion after the picture, once the user lets it see that one: the motion comes with the project, and
    // the picture a moment after it, shut to agents there.
    const { withStore } = await import('../apps/api/local.ts'), { agentWork } = await import('../apps/api/editor.ts'), { register } = await import('../apps/api/catalog.ts')
    const { hash } = (await keptHere())[0], motion = { change: 'given', item: 'figure', text: { pose: { head: [12, 0, 0] } }, name: 'Theo ảnh', reference: 'ref-' + hash.slice(0, 10) }
    const give = () => withStore(async (s) => agentWork(s, await register(s, project), project, { action: 'change', changes: [motion] }, 'Claude Code', 'agent'))
    await assert.rejects(give(), /UNKNOWN_PICTURE/, 'picture: named by an agent that may not see it')
    await agents.click()
    await until({ agents: true })
    await settled()
    const place = (r) => r.item + ' ' + r.clip, had = (await kept()).map(place)
    await v(() => window.__studio.choose('figure'))
    await page.waitForFunction(() => window.__studio.state().item === 'figure')
    await until({ loaded: false })
    const OWN = (await give()).changes[0].id.split(' ')[1]
    await page.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), OWN, { timeout: 30000 })
    await v((id) => window.__studio.commands.run('clip.play', id), OWN)
    await until({ loaded: true, picture: true, name: 'cao.jpg', kept: true, agents: false })
    same([await marked(), (await kept()).filter((r) => !had.includes(place(r))).map((r) => [place(r), r.agents]), (await keptHere()).map((r) => r.agents)], [[OWN], [['figure ' + OWN, false]], [true]], 'picture: beside the motion that was written after it')
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'picture-figure.png') })
    say('picture: beside the motion that an agent wrote after it')

    // Dropped in Character before the page was told that the clip has its own: the one that was dropped is shown.
    await page.context().close()
    page = await visit('Đi', { ws: 'character', late: 2000 })
    cdp = await page.context().newCDPSession(page)
    await drop('nhỏ.webp')
    await page.locator('#studio [data-hook="clip-filmed"]').waitFor()
    await until({ loaded: true, picture: true })
    await frames(10)
    same([await v(() => window.__studio.ref.state().name), await v(() => window.__studio.ref.state().kept), (await keptHere()).map((r) => r.name)], ['nhỏ.webp', false, ['cao.jpg']], 'picture: the clip\'s own came in place of the one that was dropped')
    say('picture')
  }

  same(errors, [], 'no page error, nothing asked off this machine')
  console.log('studio-reference: passed')
} finally {
  await browser.close()
  await server.close()
}
