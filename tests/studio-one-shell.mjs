// U4.8 of docs/planning/studio-upgrade.md: one shell for both editors. A project made in the Studio (data only: its saved
// models, notes and characters, no code) opens in the docked shell the installed projects have, in the build with
// harbour beside it (tests/lib/harbour.mjs). On that build served by vite preview (headless, muted), with a temporary AAA_HOME.
//   addresses  /editor.html?project=<id>, /?project=<id> and /studio?project=<id> open the project; &manage=1 opens Tài
//              nguyên and &model=<id> puts a saved model on stage, both dropped from the address after; an id nobody has,
//              and no id, end on the error screen in words with the way back to the list
//   one        one #studio, one top bar, one rail, one search; Ctrl+K opens one palette, ? one guide (without the fight's
//              keys), N writes a note that lands in the one Ghi chú list and in this project's notes alone, Ctrl+Z and
//              Ctrl+Shift+Z walk the one history; nothing of the old page (its bar, its lists, its footer) is there
//   offers     the rail shows Nhân vật, Xưởng nhân vật, Hoạt ảnh and Thư viện VFX; the others are off with a reason, a link
//              to one opens the default, and no panel names one; no Bảng âm lượng and no sound key in a project without sound
//   apart      the page asks for no file or chunk of the installed project, and at first for none of the library of effects
//   stage      an empty project says where a model comes from; Sáng and Tối draw the shared stage's own backdrop (a stage
//              without the project's arenas stayed near black), and the page's ground keeps the theme's; Góc máy puts the
//              camera back
//   models     a GLB added in Tài nguyên is an item: its figures, its clips (play, speed, scrub, Lặp, Tại chỗ); Thay tệp and a new
//              name follow, Xóa goes back to the empty stage; closed and opened again, the project is where it was left
//   library    every reference effect and the shared test room; on the empty stage nothing is placed, and the button says why; on a
//              model an effect is placed at the frame its clip is held at, also when it was tried on the stage first, moved
//              and given a colour, with the play bar beside it; saved, it is there and draws in another browser, whose page asks for
//              the library's files by itself. Whoever only looks at the project sees it too, opens no library and sends
//              nothing that changes anything
//   old view   a view the data-only editor saved ({ item, clip, t, mode }) opens as the same item, clip, moment and mode
//   workshop   a character finished in Xưởng nhân vật here is an item of Nhân vật and Hoạt ảnh, and &model=avatar:<id>
//              (an address of the data-only editor) opens it
//   axe        wcag 2.2 aa on the empty project, in both themes: 0 serious or critical
// No page error, no request off this machine. Writes <buildDir>/studio-one-shell.json.
//   node tests/studio-one-shell.mjs <buildDir>
import './lib/harbour.mjs'
import './lib/demo-url.mjs' // AAA_HOME on a temporary folder
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { clipGlb } from './lib/clip-glb.mjs'
import { apart, corners, decoder } from './lib/stage-corners.mjs'
import { ASKS, buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-one-shell.mjs <buildDir>', true)
const home = process.env.AAA_HOME
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const say = (...a) => console.log('[studio-one-shell]', ...a)
const report = {}
let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14323, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const H = { 'X-Studio': '1', 'Content-Type': 'application/json' }
async function ask(route, body, method = body === undefined ? 'GET' : 'POST') {
  const r = await fetch(base + route, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) })
  assert.ok(r.ok, `${method} ${route}: ${r.status} ${await r.clone().text()}`)
  return r.json()
}
const make = async (name) => (await ask('__studio/projects', { name })).id
const documentOf = (id) => ask(`__studio/projects/${id}/editor`)
/** Save the project's document as another client would, with a change or a file. */
async function store(id, change, upload) {
  const doc = await documentOf(id)
  const { cues, presets, shaders, prism, ...state } = doc.state
  change?.(state)
  return ask(`__studio/projects/${id}/editor`, { action: 'save', base: doc.revision, state, upload })
}
/** The files of the library of effects: its page and what places one (the chunks), and the effects themselves. */
const LIBRARY = [...ASKS.library, ...ASKS.vendor, /\/assets\/(shots|vfx-(three|pass))-[^/]+\.js$/]
const ofLibrary = (paths) => paths.filter((p) => LIBRARY.some((re) => re.test(p)))
const file = (label, bytes) => ({ label, base64: Buffer.from(bytes).toString('base64') })

const browser = await launch()
const errors = [],
  away = [],
  asked = new Set()
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (/^https?:/.test(url) && !url.startsWith(base)) return away.push(url), route.abort()
    asked.add(url)
    return route.continue()
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const wait = (fn, arg, what) =>
    page.waitForFunction(fn, arg, { timeout: 30000 }).catch(async (e) => {
      throw new Error(`${what}: ${e.message.split('\n')[0]}; ${JSON.stringify(await v(() => [window.__studio?.state(), window.__studio?.now(), document.querySelector('[data-ui="toasts"]')?.textContent, document.querySelector('[data-dialog="project"] [data-status]')?.textContent]))}`)
    })
  const open = async (url) => {
    await page.goto(base + url)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await v(() => window.__studio.ready)
  }
  const plain = (id) => 'editor.html?project=' + id
  const workspace = async (id) => {
    await page.click(`#studio [data-ui="ws:${id}"]`)
    await wait((id) => document.querySelector('#studio').dataset.ws === id, id, 'workspace ' + id)
  }
  const el = (name) => page.locator(`[data-dialog="project"] [data-${name}]`)
  const panel = async () => {
    await page.click('#studio [data-ui="rail"] [data-cmd="project.edit"]')
    await el('note').waitFor({ timeout: 15000 })
  }
  /** Saved also when the save takes the clip or the item on stage away: where the stage goes then is nothing to save. */
  const save = async () => {
    await el('save').click()
    await wait((s) => document.querySelector('[data-dialog="project"] [data-status]')?.textContent === s, 'Đã lưu', 'saved')
  }
  const items = () => v(() => [...document.querySelectorAll('[data-hook="tree"] [data-item]')].map((e) => e.dataset.item))
  const onStage = () => v(() => window.__studio.state().item)

  // ---- addresses ----
  const first = await make('Sân một')
  for (const address of [plain(first), '?project=' + first, 'studio?project=' + first]) {
    await open(address)
    same(await v(() => [window.__studio.project, document.querySelectorAll('#studio').length, document.querySelector('[data-boot]')]), [first, 1, null], 'addresses: ' + address)
    // The address bar follows the Studio and still names the project, on the same page.
    await page.waitForFunction(() => new URL(location.href).searchParams.has('item'), null, { timeout: 5000 })
    same([new URL(page.url()).pathname, new URL(page.url()).searchParams.get('project')], [new URL(base + address).pathname, first], 'addresses: the bar keeps the page and the project')
  }
  await open(plain(first) + '&manage=1')
  ok(await el('note').isVisible(), 'addresses: manage opens Tài nguyên')
  await el('done').click()
  await page.waitForFunction(() => !new URL(location.href).searchParams.has('manage'), null, { timeout: 5000 })
  const refused = {}
  for (const [address, words] of [['editor.html?project=local-00000000-0000-4000-8000-000000000000', /Không tìm thấy dự án/], ['editor.html', /chưa chọn dự án/]]) {
    await page.goto(base + address)
    await page.waitForSelector('[data-boot-state="error"]', { timeout: 30000 })
    refused[address] = await page.textContent('[data-hook="boot-view"] code')
    ok(words.test(refused[address]), `addresses: ${address} says "${refused[address]}"`)
    ok(await page.isVisible('[data-hook="boot-view"] a[href="/studio"]'), 'addresses: with the way back to the list')
  }
  report.addresses = { refused }
  say('addresses')

  // ---- one of each, and what an empty project offers ----
  asked.clear()
  await open(plain(first))
  const atFirst = [...asked].map((u) => new URL(u).pathname)
  report.first = atFirst.length
  same(ofLibrary(atFirst), [], 'apart: the first page of a project without placed effects asks for the library')
  same(
    await v(() => Object.fromEntries(['#studio', '#studio [data-ui="top"]', '#studio [data-ui="rail"]', '#studio [data-hook="search"]', '[data-cmd="history.undo"]', '[data-cmd="history.redo"]', '[data-ui="top"] [data-cmd="notes.open"]', '[data-cmd="guide.toggle"]', '[data-pane="notes"]', '[data-ui="toasts"]', 'main.editor, #entries, #project-title, body > main > footer'].map((s) => [s, document.querySelectorAll(s).length]))),
    { '#studio': 1, '#studio [data-ui="top"]': 1, '#studio [data-ui="rail"]': 1, '#studio [data-hook="search"]': 1, '[data-cmd="history.undo"]': 1, '[data-cmd="history.redo"]': 1, '[data-ui="top"] [data-cmd="notes.open"]': 1, '[data-cmd="guide.toggle"]': 1, '[data-pane="notes"]': 1, '[data-ui="toasts"]': 1, 'main.editor, #entries, #project-title, body > main > footer': 0 },
    'one: of each part, none of the old page',
  )
  // The palette.
  await page.keyboard.press('Control+k')
  await page.keyboard.type('hoat anh')
  await page.waitForTimeout(300)
  const rows = await v(() => [document.querySelectorAll('[data-dialog="palette"]').length, [...document.querySelectorAll('[data-hook="command-item"]')].filter((e) => e.checkVisibility()).map((e) => e.textContent)])
  ok(rows[0] === 1 && rows[1].some((t) => t.includes('Hoạt ảnh')), 'one: Ctrl+K opens one palette that finds Hoạt ảnh ' + JSON.stringify(rows))
  await page.keyboard.press('Escape')
  // The guide.
  await page.keyboard.press('?')
  await page.waitForSelector('[data-dialog="guide"]')
  same(await v(() => [document.querySelectorAll('[data-dialog="guide"]').length, [...document.querySelectorAll('[data-dialog="guide"] dt')].some((e) => e.dataset.key === 'Phòng tập')]), [1, false], "one: ? opens one guide, without the fight's keys")
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="guide"]', { state: 'hidden' })
  // A note, in the one list and in this project only.
  const second = await make('Sân hai')
  await page.keyboard.press('n')
  await page.fill('[data-dialog="note"] textarea', 'sân này trống quá')
  await page.keyboard.press('Control+Enter')
  await page.waitForSelector('[data-dialog="note"]', { state: 'detached' })
  await run('ui.show', 'tab:notes')
  await page.waitForSelector('[data-pane="notes"] [data-note]')
  same(await v(() => [...document.querySelectorAll('[data-note]')].map((e) => e.closest('[data-pane]')?.dataset.pane)), ['notes'], 'one: the note is in the one list')
  same([(await ask(`__studio/projects/${first}/notes`)).map((n) => [n.text, n.item]), await ask(`__studio/projects/${second}/notes`)], [[['sân này trống quá', 'stage']], []], "one: the note is this project's alone")
  // Undo and redo, by key and by the top bar.
  const mode = () => v(() => window.__studio.stage().mode)
  await v(() => document.activeElement?.blur())
  await run('arena.ground', 'dark')
  same([await mode(), await v(() => document.querySelector('[data-cmd="history.undo"]').disabled)], ['dark', false], 'one: a step to take back')
  await page.keyboard.press('Control+z')
  same(await mode(), 'light', 'one: Ctrl+Z takes it back')
  await page.click('[data-cmd="history.redo"]')
  same(await mode(), 'dark', "one: the top bar's Làm lại does it again")
  await page.keyboard.press('Control+z')
  say('one of each')

  // ---- offers ----
  const offered = await v(() => [...document.querySelectorAll('#studio [data-ui="rail"] [data-ui^="ws:"]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.ui.slice(3)))
  same(offered, ['character', 'charakuru', 'animation', 'motions', 'library'], 'offers: the rail')
  // No panel sends the user to a workspace the project does not have, or says one thing twice.
  const closed = await v(() => [...document.querySelectorAll('#studio [data-ui="rail"] [data-ui^="ws:"][hidden]')].map((e) => e.getAttribute('aria-label') || e.textContent.trim()))
  ok(closed.length === 3, 'offers: the workspaces it does not have: ' + closed)
  const sent = [],
    twice = []
  for (const ws of offered) {
    await workspace(ws)
    await run('ui.show', 'panel:dock')
    for (const region of ['inspector', 'dock']) {
      const tabs = page.locator(`#studio [data-ui="${region}"] [role="tab"]:visible`)
      for (let i = 0, n = await tabs.count(); i < n; i++) {
        await tabs.nth(i).click()
        await page.waitForTimeout(150)
        const words = await v((r) => [...document.querySelectorAll(`#studio [data-ui="${r}"] [role="tabpanel"]`)].filter((e) => e.checkVisibility()).map((e) => e.innerText).join(' '), region)
        const tab = `${ws}, ${(await tabs.nth(i).textContent()).trim()}`
        for (const name of closed) if (words.includes(name)) sent.push(`${tab}: ${name}`)
        const lines = words.split('\n').map((l) => l.trim()).filter((l) => l.length > 14)
        for (const line of new Set(lines.filter((l, k) => lines.indexOf(l) !== k))) twice.push(`${tab}: ${line}`)
      }
    }
  }
  same(sent, [], 'offers: a panel names a workspace the project does not have')
  same(twice, [], 'offers: a panel says one thing twice')
  // The timeline asks for no clip where there is none to choose, and says what the clip list says.
  await workspace('animation')
  await run('ui.show', 'dock:timeline')
  await page.waitForTimeout(300)
  same(await v(() => ['lanes-empty', 'clip-without'].map((k) => document.querySelector(`#studio [data-hook="${k}"] p`).textContent)), ['Mục này không có clip nào.', 'Mục này không có clip nào.'], 'offers: the timeline without a clip')
  // Nor do the two tabs that measure one: they say why their buttons are off.
  const asks = {}
  for (const [tab, words] of [['motion', '[data-table="motion"] [data-hook="table-empty"]'], ['measure', '[data-hook="measure-status"]']]) {
    await run('ui.show', 'dock:' + tab)
    await page.waitForTimeout(500)
    asks[tab] = await v((s) => document.querySelector('#studio ' + s)?.textContent.trim(), words)
  }
  same(asks, { motion: 'Mục này không có clip nào để đo.', measure: 'Mục này không có clip nào để đo.' }, 'offers: nothing to measure')
  await workspace('character')
  const at = () => v(() => document.querySelector('#studio').dataset.ws)
  const before = await at()
  await page.keyboard.press('Alt+7')
  same([before, await at()], ['character', 'character'], 'offers: Alt+7 opens no Phòng tập')
  same(await v(() => [!!document.querySelector('#studio [aria-label="Bảng âm lượng"]'), window.__studio.ui.has('panel:audio'), window.__studio.commands.list().find((c) => c.id === 'audio.mute').enabled]), [false, false, false], 'offers: no sound layer and no sound key')
  await open(plain(first) + '&ws=arena')
  same(await v(() => document.querySelector('#studio').dataset.ws), 'animation', 'offers: a link to a closed workspace opens the default')

  // ---- apart ----
  // Every file of this build the page asked for, but the project page's: none is the installed project's.
  const files = [...asked].map((u) => new URL(u).pathname).filter((p) => !p.startsWith('/__studio') && !p.startsWith('/studio-api'))
  const foreign = files.filter((p) => /^\/projects\/|\.(glb|gltf|ogg|mp3|wav|ktx2|hdr|vrma)$/i.test(p))
  const theirs = fs.readdirSync(path.join(outDir, 'assets')).filter((p) => p.endsWith('.js') && /harbour\/keeper\.glb|HBR_ROUND|crane_crate/.test(fs.readFileSync(path.join(outDir, 'assets', p), 'utf8'))).map((p) => '/assets/' + p)
  ok(theirs.length > 0, 'apart: the build has no chunk of harbour, so this shows nothing')
  ok(files.some((p) => p.endsWith('.js')), 'apart: the page asked for no script of the build')
  same([foreign, files.filter((p) => theirs.includes(p))], [[], []], 'apart: nothing of the installed project is asked for')
  report.files = files.length

  // ---- stage ----
  await open(plain(second))
  ok(await page.isVisible('[data-ui="stage-empty"]'), 'stage: an empty project says where a model comes from')
  // Its sheet has no number to wait for: words, and the button that opens a model.
  const sheet = () => v(() => ['[data-hook="item-figures"]', '[data-fold="tech"]', '[data-cmd="char.open"]'].map((s) => document.querySelector('#studio [data-pane="book"] ' + s).checkVisibility()))
  await run('ui.show', 'tab:book')
  same(await sheet(), [false, false, true], 'stage: the sheet of an empty stage')
  await v(() => window.__studio.ui.show('dock:performance'))
  const costs = () => v(() => [document.querySelector('#studio [data-hook="item-cost"]').checkVisibility(), document.querySelector('#studio [data-hook="perf-now"]').checkVisibility()])
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="perf-now"]')?.checkVisibility(), null, { timeout: 15000 })
  same(await costs(), [false, true], 'stage: nothing stands here, so Hiệu năng gives no cost of an item, and the live numbers alone')
  const decode = await decoder(browser)
  const picture = async () => {
    await page.waitForTimeout(500)
    const b = await page.locator('#studio [data-ui="viewport"]').boundingBox()
    return corners({ img: await decode(await page.screenshot()), cell: [b.x, b.y, b.width, b.height].map(Math.round) })
  }
  await run('arena.ground', 'light')
  const light = await picture()
  const ground = () => v(() => getComputedStyle(document.body).backgroundColor)
  const paper = await ground()
  await run('arena.ground', 'dark')
  const dark = await picture()
  same(await ground(), paper, "stage: the page's ground is the theme's, whatever the stage's mode")
  await run('arena.ground', 'light')
  report.backdrop = { light, dark }
  // Top left and right: the cyclorama's own grey (apps/studio/stagekit/palette.ts BACKDROP), light and dark.
  ok(light.slice(0, 2).every((c) => c.every((x) => x > 110)) && dark.slice(0, 2).every((c) => c.every((x) => x < 60)), 'stage: Sáng and Tối draw their backdrop ' + JSON.stringify(report.backdrop))
  ok(apart([light[0]], [light[1]]) < 12, 'stage: the backdrop is even')
  // axe, in both themes.
  await page.addScriptTag({ path: AXE })
  report.axe = {}
  for (const theme of ['light', 'dark']) {
    await run('theme.set', theme)
    await page.waitForTimeout(300)
    await still(page)
    const bad = await v(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => [x.id, x.nodes.map((n) => n.target.join(' ')).slice(0, 4)])
    })
    report.axe[theme] = bad
    same(bad, [], 'axe: the empty project, ' + theme)
  }
  await run('theme.set', 'system')
  say('offers, nothing of the installed project, the stage, axe')

  // ---- models ----
  await page.click('[data-ui="stage-empty"] [data-cmd="project.edit"]')
  await el('file').setInputFiles([{ name: 'hop.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb()) }])
  await save()
  await el('done').click()
  const [model] = (await documentOf(second)).state.models
  const BOX = 'model:' + model.id
  await workspace('character')
  same(await items(), ['stage', BOX], 'models: the saved model is an item')
  await page.click(`[data-hook="tree"] [data-item="${BOX}"]`)
  await wait((id) => window.__studio.state().item === id && window.__studio.characters.model().triangles === 12, BOX, 'the box on stage')
  await wait(() => document.querySelector('[data-hook="item-figures"] [data-stat="triangles"]')?.textContent === '12', null, "Sổ nhân vật's figures")
  ok(await page.isHidden('[data-ui="stage-empty"]'), 'models: the hint goes')
  same(await sheet(), [true, true, true], 'models: its sheet has the numbers')
  await workspace('animation')
  same(await v(() => [...document.querySelectorAll('[data-clip]')].map((e) => e.dataset.clip).sort()), ['Xoay', 'Đi'], 'models: its clips')
  await page.click('[data-clip="Đi"]')
  const t0 = await v(() => window.__studio.now().t)
  await page.waitForTimeout(400)
  ok((await v(() => window.__studio.now().t)) > t0, 'models: the clip plays')
  await run('play.speed', 0.25)
  await v(() => (window.__studio.tl.seek(0), window.__studio.tl.stop(false)))
  const [w0, s0] = await v(() => [performance.now(), window.__studio.now().t])
  await page.waitForTimeout(800)
  const [w1, s1] = await v(() => [performance.now(), window.__studio.now().t])
  const pace = (s1 - s0) / ((w1 - w0) / 1000)
  ok(pace > 0.05 && pace < 0.35, `models: a quarter of the speed (${pace.toFixed(2)} s a second)`)
  await run('play.speed', 1)
  // Tại chỗ holds the root, off it walks 2 m in 2 s; Lặp starts it again.
  await v(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1)))
  const root = () => v(() => window.__studio.subject().root)
  const held = await root()
  await page.click('#studio [data-cmd="play.still"]')
  await v(() => window.__studio.tl.seek(1))
  const walked = await root()
  ok(Math.abs(Math.hypot(walked[0] - held[0], walked[2] - held[2]) - 1) < 0.1, `models: Tại chỗ off carries it 1 m (${held} to ${walked})`)
  await v(() => (window.__studio.tl.setStill(true), window.__studio.tl.setLoop(true), window.__studio.tl.seek(1.9), window.__studio.tl.stop(false)))
  await wait(() => window.__studio.now().name === 'Đi' && window.__studio.now().t < 1.5, null, 'Lặp starts the clip again')
  // Góc máy puts the camera back.
  const cam = () => v(() => window.__studio.state().cam)
  await run('camera.shot', 'full')
  const was = await cam()
  const box = await page.locator('#studio [data-ui="viewport"]').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 150, box.y + box.height / 3 + 20, { steps: 6 })
  await page.mouse.up()
  ok(Math.abs((await cam()).yaw - was.yaw) > 0.1, 'stage: a drag turns the camera')
  await run('camera.shot', 'full')
  same(await cam(), was, 'stage: Góc máy puts it back')
  // The old page's three commands still run for a round, and no list shows them.
  const names = ['editor.workshop', 'stage.mode', 'stage.frame']
  same(await v((n) => [n.map((id) => window.__studio.commands.has(id)), window.__studio.commands.list().filter((c) => n.includes(c.id)).length, n.map((id) => window.__studio.palette.find(id).length)], names), [[true, true, true], 0, [0, 0, 0]], 'old names: known, not listed')
  await run('stage.mode')
  same(await mode(), 'dark', 'old names: stage.mode')
  await run('stage.mode')
  await run('camera.shot', 'back')
  await run('stage.frame')
  same(await cam(), was, 'old names: stage.frame')
  const wsNow = () => v(() => document.querySelector('#studio').dataset.ws)
  await run('editor.workshop')
  same(await wsNow(), 'charakuru', 'old names: editor.workshop opens the workshop')
  await run('editor.workshop')
  same(await wsNow(), 'character', 'old names: and closes it')
  await workspace('animation')
  await page.click('[data-clip="Đi"]')
  // Closed with a view, opened where it was left.
  await v(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0.5)))
  await run('arena.ground', 'dark')
  await panel()
  await save()
  await el('home').click()
  await page.waitForURL(base + 'studio')
  await open(plain(second))
  same(await v(() => [window.__studio.state().item, window.__studio.tl.clip, window.__studio.snapshot().t, window.__studio.stage().mode]), [BOX, 'Đi', 0.5, 'dark'], 'models: opened again where it was left')
  // Another file and another name, then gone: told by the panel, followed by the stage.
  await panel()
  await page.click(`[data-dialog="project"] [data-asset="${model.id}"]`)
  const chooser = page.waitForEvent('filechooser')
  await el('replace').click()
  const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
  await (await chooser).setFiles([{ name: 'mau.vrm', mimeType: 'model/gltf-binary', buffer: Buffer.from(sampleVRM({ name: 'Mẫu' })) }])
  await save()
  await el('done').click()
  await wait((id) => ((p) => p?.kind === 'vrm' && p.loaded && p.label === 'mau.vrm')(window.__studio.characters.saved.probe(id)), BOX, 'the new file on stage')
  await panel()
  await page.click(`[data-dialog="project"] [data-asset="${model.id}"]`)
  await el('name').fill('Mẫu của tôi')
  await save()
  same(await v((id) => document.querySelector(`[data-hook="tree"] [data-item="${id}"]`).textContent, BOX), 'Mẫu của tôiVRM · Tài nguyên', 'models: the new file and the new name')
  await el('remove').click()
  await el('proceed').click() // the project opens on it: asked first
  await save()
  await el('done').click()
  await wait(() => window.__studio.state().item === 'stage', null, 'back to the stage')
  same([await items(), await page.isVisible('[data-ui="stage-empty"]')], [['stage'], true], 'models: Xóa leaves the empty stage')
  say('models')

  // ---- library ----
  {
    const own = await make('Sân hiệu ứng')
    await open(plain(own))
    await workspace('library')
    await wait(() => window.__studio.vfx.library()?.count() > 200, null, 'the grid of effects')
    const all = await v(async () => (await window.__studio.vfx.catalog()).length)
    same(await v(() => [window.__studio.vfx.library().count(), document.querySelectorAll('#studio [data-group="rooms"], #studio [data-room]').length, document.querySelector('#studio [data-hook="library-search"]').placeholder]), [all, 1, 'Tìm tên, nhóm hoặc phòng thử…'], 'library: every effect and the shared room group')
    // A new project can play the same six moves as the cards, without a character or an installed package.
    const spells = await v(async () => (await window.__studio.vfx.catalog()).filter((e) => e.from === 'studio'))
    same(spells.length, 6, 'library: six Studio spells')
    await page.click('#studio [data-cmd="lib.group"][data-group="rooms"]')
    const room = page.locator('#studio [data-hook="card"][data-room="studio-spells"]')
    await room.click()
    await room.click()
    await wait(() => window.__studio.vfx.room()?.id === 'studio-spells' && window.__studio.vfx.active()?.id.startsWith('lib:studio-spells:'), null, 'the shared room')
    const moves = page.locator('#studio button[data-src^="lib:studio-spells:"]')
    same(await moves.allTextContents(), spells.map((e) => e.label), 'room: moves have their card names')
    for (const [i, spell] of spells.entries()) {
      await moves.nth(i).click()
      await wait((id) => window.__studio.vfx.active()?.id === 'lib:studio-spells:' + id, spell.id, spell.label)
      await v(() => window.__studio.tl.stop(true))
      await page.click('#studio [data-cmd="room.hero"]')
      const shot = await v(() => {
        const x = window.__studio.vfx, s = x.active()
        return [s.frames, Math.round(s.frame), s.scrub, x.layers().map((l) => l.id), x.probe().glError]
      })
      same(shot, [spell.frames, Math.round(spell.shot * 60), 'pure', ['glow', 'particles', 'floor'], 0], 'room: ' + spell.label)
    }
    await page.click('#studio [data-cmd="lib.grid"]')
    await page.click('#studio [data-cmd="lib.group"][data-group="all"]')
    const PLACE = '#studio [data-hook="card-facts"] [data-act="place"]'
    const card = async (words, id) => {
      await page.fill('#studio [data-hook="library-search"]', words)
      await page.click(`#studio [data-fx="${id}"]`)
      await wait((id) => window.__studio.vfx.library().picked() === id, id, id + ' chosen')
    }
    await card('Blazing Fireball', 'fireball')
    same(await v((s) => ((b) => [b.disabled, b.title])(document.querySelector(s)), PLACE), [true, 'đưa một model hoặc nhân vật lên sân trước'], 'library: nothing is placed on an empty stage')

    // On a model, at the frame its clip is held at.
    await store(own, null, file('hop.glb', clipGlb()))
    const item = 'model:' + (await documentOf(own)).state.models[0].id
    const clip = `editor.html?project=${own}&ws=animation&item=${item}&clip=${encodeURIComponent('Đi')}`
    await open(clip)
    await v(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0.4)))
    const bar = () => v(() => document.querySelector('#studio [data-ui="transport"]').checkVisibility())
    const EFFECT = 'eteru-weapon-clash'
    await workspace('library')
    await card('Weapon Clash', EFFECT)
    same(await bar(), false, 'library: a play bar under the grid')
    const place = async () => {
      await page.click(PLACE)
      await wait(() => window.__studio.vfx.library().placed(), null, 'the effect in the scene')
    }
    // Tried first, as the button above invites to: the clip waits under it, and the bar is where it was left.
    const ways = {}
    for (const [way, held, grid] of [['held', true, false], ['held, by the grid', true, true], ['playing', false, false]]) {
      if (!held) await v(() => window.__studio.tl.stop(false))
      await page.click('#studio [data-hook="card-facts"] [data-cmd="lib.room"]')
      await wait(() => window.__studio.vfx.active()?.frame > 10, null, 'the effect plays on its own clock')
      const rate = await v(() => window.__studio.vfx.gameRate())
      if (grid) await run('lib.grid')
      await place()
      ways[way] = await v((rate) => [window.__studio.vfx.placed().map((e) => [e.clip, e.frame]), rate, window.__studio.tl.clip, window.__studio.tl.stopped], rate)
      await run('lib.unplace')
      await run('lib.grid')
    }
    same(ways, { held: [[['Đi', 12]], 0, 'Đi', true], 'held, by the grid': [[['Đi', 12]], 0, 'Đi', true], playing: [[['Đi', 0]], 0, 'Đi', false] }, 'library: where an effect begins that was tried first, the clock under it, and the bar after')
    await v(() => window.__studio.tl.seek(0.4))
    await place()
    await page.locator('[data-hook="toast"]').waitFor()
    ok(await v(() => document.querySelector('[data-hook="toast"]').getBoundingClientRect().top >= document.querySelector('#studio [data-ui="viewport"] [data-cmd="lib.grid"]').getBoundingClientRect().bottom), 'library: the message lies over "Về lưới"')
    same(await bar(), true, 'library: no play bar beside "Starts at frame"')
    // Changed where it can be: its place, and a colour of its own.
    await page.getByLabel('Tỉ lệ: số').fill('2')
    await page.keyboard.press('Enter')
    await page.locator('#studio [data-hook="tweaks"] input[type="color"]').first().fill('#22cc44')
    const placed = () => v(async () => (await window.__studio.vfx.settled()).map(({ effect, item, clip, frame, scale, built, failed }) => ({ effect, item, clip, frame, scale, built, failed })))
    const want = [{ effect: EFFECT, item, clip: 'Đi', frame: 12, scale: 2, built: true, failed: undefined }]
    same(await placed(), want, 'library: the effect as it was placed')
    /** The most meshes it draws in the frames after it begins. */
    const drawn = (p) => p.evaluate(async () => {
      let most = 0
      for (let i = 0; i < 12; i++) {
        window.__studio.tl.seek(0.4 + i / 30)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        most = Math.max(most, ...window.__studio.vfx.placed().map((e) => e.draws))
      }
      return most
    })
    ok((await drawn(page)) > 0, 'library: the effect draws nothing')
    await panel()
    await save()
    await el('done').click()
    const parts = (await documentOf(own)).state.extensions
    const kept = [parts['vfx.placed'], parts['vfx.effects']].map((p) => JSON.parse(p.data))
    same([Object.values(kept[0]).map((p) => [p.effect, p.item, p.clip, p.frame, p.scale]), kept[1][EFFECT].colors[0]], [[[EFFECT, item, 'Đi', 12, 2]], '#22cc44'], 'library: what is saved')

    // Another browser, with nothing of this one: from the store, and the files of the library by themselves.
    const elsewhere = async (more) => {
      const other = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' })
      const p = await other.newPage(), seen = [], sent = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
      p.on('request', (r) => (seen.push(new URL(r.url()).pathname), r.method() !== 'GET' && sent.push([r.method(), new URL(r.url()).pathname, r.postDataJSON()?.action])))
      await more?.(p)
      await p.goto(base + clip)
      await p.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      await p.evaluate(() => window.__studio.ready)
      const there = await p.evaluate(async () => (await window.__studio.vfx.settled()).map(({ effect, item, clip, frame, scale, built, failed }) => ({ effect, item, clip, frame, scale, built, failed })))
      return { p, seen, sent, there, draws: await drawn(p), close: () => other.close() }
    }
    const again = await elsewhere()
    same([again.there, again.draws > 0], [want, true], 'library: the effect in another browser, from the store')
    ok(ofLibrary(again.seen).some((p) => p.startsWith('/vfx-vendor/')), 'library: its files were not asked for: ' + again.seen)
    ok(!again.seen.some((p) => /\/assets\/library-/.test(p)), 'library: the page of the library came with a placed effect')
    same(await again.p.evaluate((id) => Object.values(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('effect_tweaks_v1'))) ?? '{}'))[0]?.colors?.[0], EFFECT), '#22cc44', 'library: its colour in another browser')
    await again.close()

    // Somebody with a link, as the hosted Studio lists the project to them (tests/hosted-sharing.mjs has the server's side).
    const guest = await elsewhere((p) => p.route('**/__studio/projects', async (route) => {
      const rows = await (await route.fetch()).json()
      return route.fulfill({ json: rows.filter((r) => r.id === own).map((r) => ({ ...r, of: 'An', may: 'look' })) })
    }))
    same([guest.there, guest.draws > 0], [want, true], 'library: the effect for who only looks')
    same(await guest.p.evaluate(() => {
      const s = window.__studio, off = s.commands.list().filter((c) => ['ws.library', 'vfx.vendor'].includes(c.id)).map((c) => c.enabled)
      s.ui.show('ws:library')
      return [[...document.querySelectorAll('#studio [data-ui="rail"] [data-ui^="ws:"]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.ui.slice(3)), off, document.querySelector('#studio').dataset.ws, document.querySelector('[data-ui="toasts"]').textContent.includes('An chia sẻ dự án này chỉ để xem')]
    }), [['character', 'animation'], [false, false], 'animation', true], 'library: it opens for nobody who only looks, and says why')
    same(guest.sent.filter(([, , action]) => !['characters', 'pictures'].includes(action)), [], 'library: who looks sends something that changes the project')
    await guest.close()
  }
  say('library')

  // ---- old view ----
  const third = await make('Sân ba')
  const doc = await store(third, null, file('hop.glb', clipGlb()))
  const [old] = doc.state.models
  for (const [view, want] of [
    [{ item: old.id, clip: 'Đi', t: 1.25, mode: 'dark' }, ['model:' + old.id, 'Đi', 1.25, 'dark']],
    [{ item: '', clip: '', t: 0, mode: 'light' }, ['stage', null, undefined, 'light']],
  ]) {
    await store(third, (s) => (s.view = JSON.stringify(view)))
    await open(plain(third))
    same(await v(() => [window.__studio.state().item, window.__studio.tl.clip, window.__studio.snapshot().t, window.__studio.stage().mode]), want, 'old view: ' + JSON.stringify(view))
  }
  await open(plain(third) + '&model=' + old.id)
  same(await onStage(), 'model:' + old.id, 'addresses: model puts the saved model on stage')
  say('old view')

  // ---- workshop ----
  const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
  const { characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
  const sample = await import('./lib/avatar-sample.mjs')
  const folder = path.join(home, 'projects', third, 'avatars')
  const routes = `studio-api/v1/projects/${third}/avatars`
  await workspace('charakuru')
  await page.waitForSelector('[data-ui="avatar-start"]:visible')
  const { id: character } = await ask(routes, { name: 'Mẫu' })
  await updateCharacter(characterFolder(character, folder), (p, f) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, sampleVRM({ name: 'Mẫu', expressions: false }))
    sample.expressions(p, f, sampleVRM({ name: 'Mẫu' }))
    p.app = { ...p.app, step: 'expressions' }
  }, { root: folder })
  await ask(`${routes}/${character}/info`, { name: 'Mẫu một', author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' }, 'PATCH')
  await ask(`${routes}/${character}/review`, {})
  await v(() => window.__studio.avatar.refresh())
  await run('avatar.pick', character)
  await wait(() => window.__studio.avatar.state().place === 'review', null, 'the character at Chạy thử')
  await run('avatar.finish', true)
  await wait((id) => window.__studio.avatar.state().characters.find((c) => c.id === id)?.place === 'finished', character, 'finished')
  const MADE = 'avatar:' + character
  await workspace('character')
  await wait((id) => !!document.querySelector(`[data-hook="tree"] [data-item="${id}"]`), MADE, 'the finished character is an item')
  await page.click(`[data-hook="tree"] [data-item="${MADE}"]`)
  await wait((id) => window.__studio.state().item === id && window.__studio.characters.project.probe(id)?.loaded, MADE, 'on stage')
  await open(plain(third) + '&model=' + MADE)
  same(await onStage(), MADE, 'workshop: an address of the old editor opens the character')
  await wait((id) => window.__studio.characters.project.probe(id)?.loaded, MADE, 'its VRM')
  await workspace('animation')
  await wait(() => [...document.querySelectorAll('[data-clip]')].some((e) => e.dataset.clip === 'walk'), null, 'its walk')
  say('workshop')

  same([errors, away], [[], []], 'no page error, nothing asked off this machine')
  fs.writeFileSync(path.join(outDir, 'studio-one-shell.json'), JSON.stringify(report, null, 2))
  console.log(`studio-one-shell: passed (${checks} checks)`)
} finally {
  await browser.close()
  await server.close()
}
