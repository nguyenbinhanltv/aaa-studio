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
//   axe      wcag 2.2 aa on the panel, in both themes: 0 serious or critical
// No page error, no request off this machine.
//   node tests/studio-reference.mjs <buildDir> [user | agent]   "agent" is the part of that name, "user" all the others
import './lib/harbour.mjs'
import './lib/demo-url.mjs' // AAA_HOME on a temporary folder
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { clipGlb } from './lib/clip-glb.mjs'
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
  async function visit(clip) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    await page.goto(`${base}editor.html?project=${project}&ws=animation&item=${item}&clip=${encodeURIComponent(clip)}`)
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

  if (does('agent')) {
    // ---- agent ----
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
    same([(await state()).agents, (await kept()).map((r) => r.agents)], [true, [false]], 'agent: taken back in another window')
    await v(() => window.__studio.ref.nudge(1))
    await settled()
    same((await kept()).map((r) => [Math.round(r.offset * 30), r.agents]), [[6, false]], 'agent: matching it here does not open it again')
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
    same([(await agent('state')).answer.reference, (await kept()).map((r) => r.agents)], [{ open: false }, [true]], 'agent: the store still has the old yes')
    assert.match((await agent('picture', { item, clip: 'Xoay', frame: 3, reference: true })).refused ?? '', /did not answer/, 'agent: no picture meanwhile')
    // A yes that does not arrive either takes nothing from the no before it.
    await allow.click()
    await settled()
    await page.unroute('**/__studio/projects/*/references', cut)
    same([(await agent('state')).answer.reference, (await kept()).map((r) => r.agents)], [{ open: false }, [false]], 'agent: said again, and it arrived')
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
