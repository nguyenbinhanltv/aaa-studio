// Xưởng nhân vật, round A7 (docs/planning/charakuru.md sections 2 and 3.5): the agent request in the Studio, on a build
// served by vite preview with the project's real routes (no ?avatars=mock) on a temporary AAA_HOME
// (tests/lib/demo-url.mjs), headless and muted. A simulated agent answers: pipelines/avatar/agent-session.mjs run as a
// process against the address the copied text names, and the registration commands (tests/lib/avatar-sample.mjs) for
// its work. Nothing calls a paid service. Checks:
//   dialog     Nhờ agent: the route between steps, the server's text (edit, Đặt lại, edit), Chép lời nhờ copies the
//              edited text (clipboard) and makes the request with it; the dialog waits (Chép lại, Rút lại, Đóng);
//              closing it keeps the request; avatar.recopy; axe on the dialog; a request the server refuses
//              (request_busy) shows the reason and leaves the clipboard as it was (U0.5)
//   lock       begin: the dialog closes, the character locks (strip, rename), a task, the notice
//   progress   the work list in Vietnamese (the server sends its store's English), the step, the line, the task
//   stop       avatar.stop asks first (Hủy keeps the work), then stops: the request ends, the agent is told to stop
//   complete   the agent registers 8 images and completes: the character moves to Ảnh, also said in another workspace
//   fail       the reason in the notice and the browser's badge until Đóng lỗi
//   away       in another workspace a message says what the agent did, and Mở xưởng leads to its character
//   take back  Rút lại in the waiting dialog: the request ends, the agent's begin is told to stop
//   time limit past the limit: Quá hạn in the notice, the row and Tiến trình; Đóng việc (asked) keeps what the agent
//              saved; Rút lại (asked) puts the character back
//   remake     from a step already passed, on the real store
//   free       Đã xong: the kind of change, the words (needed), the switch; the copy sends the picture of the view
//              (PNG, at most 1280 px wide) kept with the character and listed by begin; complete keeps it finished
//   redo       (HU11) Làm lại biểu cảm with what to change and a picture: the text, begin's one picture, the words still there
//              after a failure and gone once the agent made new expressions
//   last job   (HU10) Giữ một bản sao trước puts a copy in the project before the request, which goes to the character
//              itself; after the job Trước khi làm shows the VRM of before; Trả lại như trước puts project.json back as it
//              was, byte for byte, and Ctrl+Z the agent's; the lists of the project have both
//   errors     another character's request while one works (request_busy in the dialog), the local API's {code}
//              refusal and a server that does not answer (the browser's line), an unknown request id and a wrong state
//              (Vietnamese words, never a bare HTTP status)
//   a11y       axe (wcag2a/aa, 2.1, 2.2 aa) on the notices and the dialog: 0 serious or critical
// Writes <buildDir>/studio-avatar-requests.json.
//   node tests/studio-avatar-requests.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { freePort } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const outDir = buildDir('node tests/studio-avatar-requests.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-requests]', ...a)
const report = {}
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
// demo-url.mjs gave this process a temporary AAA_HOME: the preview server keeps harbour's characters there.
const home = process.env.AAA_HOME
const store = path.join(home, 'projects', 'harbour', 'avatars')
const folderOf = (id) => path.join(store, id)
const project = (id) => JSON.parse(fs.readFileSync(path.join(folderOf(id), 'project.json'), 'utf8'))
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { parseRequestText } = await import('../apps/api/avatar/requests/text.mjs')
const { REQUEST_LIMIT_MS } = await import('../apps/api/avatar/requests/store.mjs')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const sample = await import('./lib/avatar-sample.mjs')

const node = (script, ...args) =>
  new Promise((done) =>
    execFile(process.execPath, [path.join(ROOT, script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60000, env: process.env }, (e, out, err) => done({ code: e ? (e.code ?? 1) : 0, out, err })),
  )
/** The simulated agent. */
const agent = (...args) => node('pipelines/avatar/agent-session.mjs', ...args)
const EIGHT = ['head', 'body'].flatMap((part) => ['front', 'left', 'right', 'back'].map((view) => `${part}-${view}`))
function imagesConfig() {
  const dir = fs.mkdtempSync(path.join(home, 'images-'))
  const images = EIGHT.map((key, i) => (fs.writeFileSync(path.join(dir, key + '.png'), sample.png(16, 16, 0x40 + i)), { key, file: key + '.png', prompt: 'sample ' + key }))
  const threeViews = ['front', 'side', 'back'].map((view) => (fs.writeFileSync(path.join(dir, view + '.png'), sample.png(16, 32, 0x30)), { view, file: view + '.png' }))
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ images, threeViews }))
  return path.join(dir, 'config.json')
}
/** Time passes past the limit with no sign from the agent (the store reads request.json again). */
function age() {
  const file = path.join(store, 'request.json')
  const s = JSON.parse(fs.readFileSync(file, 'utf8'))
  const then = new Date(Date.now() - REQUEST_LIMIT_MS - 60000).toISOString()
  Object.assign(s.current, { seenAt: then, updatedAt: then })
  fs.writeFileSync(file, JSON.stringify(s, null, 2))
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const routes = `${base}studio-api/v1/projects/harbour/avatars`
const http = async (method, route, body, headers = {}) => {
  const raw = body instanceof Uint8Array
  const r = await fetch(routes + route, { method, headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) })
  return { status: r.status, json: (r.headers.get('content-type') || '').includes('json') ? await r.json() : null }
}
const browser = await launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  // Every toast, kept (they leave after 1.8 s).
  await page.addInitScript(() => {
    window.__toasts = []
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('[data-hook="toast"]')) window.__toasts.push(n.textContent)
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto(demoURL(base + '?ws=animation'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(600)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const refresh = async () => {
    await v(() => window.__studio.avatar.refresh())
    await frames()
    await frames()
  }
  const enabled = (id) => v((id) => window.__studio.commands.list().find((c) => c.id === id).enabled, id)
  const toasts = () => v(() => [...window.__toasts, ...[...document.querySelectorAll('[data-hook="toast"]')].map((n) => n.textContent)])
  const notice = () =>
    v(() => {
      const n = document.querySelector('#studio [data-hook="avatar-pane"] [data-notice]')
      return n && !n.hidden ? { state: n.dataset.notice, text: n.querySelector('[data-hook="notice-text"]').textContent, error: n.querySelector('[data-hook="request-fault"]').hidden ? '' : n.querySelector('[data-hook="request-fault"]').textContent, buttons: [...n.querySelectorAll('button')].filter((b) => !b.hidden).map((b) => b.dataset.act + ':' + b.textContent) } : null
    })
  const row = (id) => v((id) => document.querySelector(`#studio [data-avatar="${id}"] [data-hook="avatar-state"]`)?.textContent ?? '', id)
  await v(() => window.__studio.ui.show('panel:dock'))
  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
  await v(() => window.__studio.ui.show('tab:step'))
  await page.addScriptTag({ path: AXE })
  const axe = async (label, selector = '#studio') => {
    // A dialog fades in: read its colours once every animation in the page has ended.
    await v(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
    const r = await v(async (sel) => {
      const out = await window.axe.run(document.querySelector(sel), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return out.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => ({ id: x.id, nodes: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
    }, selector)
    ;(report.axe ??= {})[label] = r
    assert.deepEqual(r, [], `axe on ${label}: ` + JSON.stringify(r))
  }
  /** Ask for a kind through the dialog and copy: { id, text, url }. */
  const ask = async (kind, o = {}) => {
    const asked = run('avatar.ask', kind)
    await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 10000 })
    const text = await v(() => document.querySelector('[data-dialog="request"] [data-field="request-text"]').value)
    if (o.edit) await o.edit(text)
    await page.click('[data-dialog="request"] [data-act="copy-request"]')
    await asked
    if (o.refused) return { text }
    await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 10000 })
    await page.waitForSelector('[data-dialog="request"][data-stage="copied"] [data-act="recopy"]', { timeout: 10000 })
    const id = (await st()).request.id
    if (o.keep !== true) {
      await page.click('[data-dialog="request"] [data-act="hide"]')
      await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
    }
    return { id, text, url: parseRequestText(text).url }
  }
  /** Answer the alert the command opened: the button with these words. */
  const answer = async (words) => {
    await page.waitForSelector('[role="alertdialog"]', { timeout: 5000 })
    const title = await v(() => document.querySelector('[role="alertdialog"] [data-hook="dialog-title"]').textContent)
    await page.click(`[role="alertdialog"] [data-hook="dialog-footer"] button:has-text("${words}")`)
    await page.waitForSelector('[role="alertdialog"]', { state: 'detached', timeout: 5000 })
    return title
  }

  // ---- the project's routes, empty
  let s = await st()
  assert(s.api === 'http' && s.characters.length === 0, 'the workspace is not on the project\'s routes: ' + JSON.stringify(s))
  const A = await run('avatar.create')
  assert(/^c_[0-9a-z]{8}$/.test(A), 'avatar.create: ' + A)
  assert.equal((await http('PUT', `/${A}/early/source`, new Uint8Array(sample.png(16, 24, 0x70)), { 'X-Filename': 'nguon.png' })).status, 200)
  await refresh()
  await page.waitForFunction(() => window.__studio.avatar.early.state().loaded, null, { timeout: 10000 })

  // ---- dialog: read, edit, reset, copy, wait
  const asked = run('avatar.ask', 'images')
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 10000 })
  await asked
  const dialogUi = await v(() => ({ title: document.querySelector('[data-dialog="request"] [data-hook="dialog-title"]').textContent, route: document.querySelector('[data-dialog="request"] [data-hook="request-route"]').textContent, text: document.querySelector('[data-dialog="request"] [data-field="request-text"]').value }))
  let original = dialogUi.text
  assert(dialogUi.title === 'Nhờ agent: Vẽ 8 ảnh và 3 ảnh ba mặt' && /Bước 1 · Nguồn → Bước 2 · Ảnh/.test(dialogUi.route), 'the dialog: ' + JSON.stringify(dialogUi))
  let parsed = parseRequestText(original)
  assert(parsed.characterId === A && parsed.kind === 'images' && parsed.url === routes.replace(/\/$/, '') && original.includes(`agent-session.mjs begin ${parsed.url} ${parsed.requestId}`), 'the server\'s text: ' + original)
  await axe('dialog: draft', '[data-dialog="request"]')
  let edited = original + '\nGhi chú của người dùng: giữ màu tóc.'
  await page.fill('[data-dialog="request"] [data-field="request-text"]', original + '\nsẽ bỏ')
  await page.click('[data-dialog="request"] [data-act="reset-request"]')
  assert.equal(await v(() => document.querySelector('[data-dialog="request"] [data-field="request-text"]').value), original, 'Đặt lại does not bring the server\'s text back')
  await page.fill('[data-dialog="request"] [data-field="request-text"]', edited)
  // An edited request is the user's: Esc asks, Viết tiếp keeps every word, and only Bỏ lời nhờ throws it away. An untouched one just closes.
  const open_ = (name) => page.locator(`[data-dialog="${name}"]`).count()
  const askAgain = async () => {
    const again = run('avatar.ask', 'images')
    await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 10000 })
    await again
  }
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="request-discard"]', { timeout: 5000 })
  await axe('dialog: discard the edited request', '[data-dialog="request-discard"]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="request-discard"]', { state: 'detached', timeout: 5000 })
  assert.equal(await v(() => document.querySelector('[data-dialog="request"] [data-field="request-text"]')?.value), edited, 'Esc lost the edited request')
  await page.click('[data-dialog="request"] [data-hook="dialog-close"]')
  await page.click('[data-dialog="request-discard"] [data-act="discard-request"]')
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  await askAgain()
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  assert.equal(await open_('request-discard'), 0, 'an untouched request asks before it closes')
  await askAgain()
  original = await v(() => document.querySelector('[data-dialog="request"] [data-field="request-text"]').value)
  parsed = parseRequestText(original)
  edited = original + '\nGhi chú của người dùng: giữ màu tóc.'
  await page.fill('[data-dialog="request"] [data-field="request-text"]', edited)
  // Windows' clipboard keeps line ends as CRLF.
  const clipboard = async () => (await v(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
  // U0.5: the server keeps the request before it is copied. Refused (request_busy here), the dialog says why and the
  // clipboard keeps what it held.
  const requestsRoute = '**/studio-api/v1/projects/harbour/avatars/requests'
  await v(() => navigator.clipboard.writeText('giữ nguyên'))
  await page.route(requestsRoute, (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: { code: 'request_busy' } }) }) : route.fallback()))
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await page.waitForSelector('[data-dialog="request"] [data-hook="request-error"]:not([hidden])', { timeout: 5000 })
  assert.equal(await v(() => document.querySelector('[data-dialog="request"] [data-hook="request-error"]').textContent), 'Chưa nhờ được: Agent đang làm nhân vật khác. Chờ việc đó xong.', 'a refused request in words')
  assert.equal(await clipboard(), 'giữ nguyên', 'a refused request reached the clipboard')
  assert.equal(await v(() => document.querySelector('[data-dialog="request"]').dataset.stage), 'preview', 'a refused request left the draft')
  await page.unroute(requestsRoute)
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await page.waitForSelector('[data-dialog="request"][data-stage="copied"] [data-act="recopy"]', { timeout: 10000 })
  assert.equal(await clipboard(), edited, 'the clipboard does not hold the edited text')
  let cur = (await http('GET', '/requests/current')).json
  assert(cur.stage === 'copied' && cur.id === parsed.requestId && cur.text === edited, 'the request is not the edited one: ' + JSON.stringify(cur))
  await axe('dialog: waiting', '[data-dialog="request"]')
  await page.click('[data-dialog="request"] [data-act="hide"]')
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  await refresh()
  let n = await notice()
  assert(n?.state === 'copied' && n.buttons.some((b) => b.startsWith('recopy')) && n.buttons.some((b) => b === 'stop:Rút lại'), 'closing the dialog lost the request: ' + JSON.stringify(n))
  await v(() => navigator.clipboard.writeText(''))
  assert.equal(await run('avatar.recopy'), true, 'avatar.recopy')
  assert.equal(await clipboard(), edited, 'avatar.recopy does not copy the request')
  await v(() => window.__studio.ui.show('dock:progress'))
  assert.equal(await v(() => document.querySelector('#studio [data-hook="request-now"] [data-field="request-copied"]')?.value), edited, 'Tiến trình does not show the copied text')
  await axe('notice: copied')
  report.dialog = { route: dialogUi.route, edited: true }
  say('dialog: route, server text, edit, Đặt lại, copied edited text, waiting, closed and kept, Chép lại')

  // ---- lock and progress
  let r = await agent('begin', parsed.url, parsed.requestId)
  assert.equal(r.code, 0, 'begin: ' + r.err)
  await refresh()
  s = await st()
  const lockUi = await v(() => ({
    // The steps already passed stay open to look at (HU8).
    strip: [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')].every((b) => b.disabled === (b.dataset.state === 'ahead')),
    rename: window.__studio.commands.list().find((c) => c.id === 'avatar.rename').enabled,
    tasks: window.__studio.tasks.list().map((t) => t.label),
    kinds: window.__studio.tasks.list().map((t) => t.kind),
    // U1.4: the request is a background task: Chuỗi frame and Quét tất cả stay on. (Đo tất cả needs an item with moves.)
    jobs: window.__studio.commands.list().filter((c) => c.id === 'qa.sequence' || c.id === 'motion.scanAll').map((c) => c.enabled),
  }))
  n = await notice()
  assert(s.locked && s.request.stage === 'lock' && lockUi.strip && !lockUi.rename && lockUi.tasks.includes('Agent: Vẽ 8 ảnh và 3 ảnh ba mặt') && n.state === 'working', 'begin does not lock: ' + JSON.stringify({ s: s.request, lockUi, n }))
  assert.deepEqual([lockUi.kinds, lockUi.jobs], [['background'], [true, true]], 'the agent request locks the jobs: ' + JSON.stringify(lockUi))
  r = await agent('progress', parsed.url, parsed.requestId, '--step', '2/5', '--line', 'vẽ đầu')
  assert.equal(r.code, 0, 'progress: ' + r.err)
  await refresh()
  // Each item starts with its mark (✓ ▸ ·).
  const dock = await v(() => ({ now: document.querySelector('#studio [data-hook="request-steps"] li[data-state="now"]')?.textContent.slice(1), all: [...document.querySelectorAll('#studio [data-hook="request-steps"] li')].map((li) => li.textContent.slice(1)), line: document.querySelector('#studio [data-hook="request-line"]')?.textContent, task: window.__studio.tasks.list()[0]?.done }))
  assert(dock.now === 'Vẽ đầu bốn hướng' && dock.all.length === 5 && dock.line === 'vẽ đầu' && dock.task === 2, 'progress in Tiến trình: ' + JSON.stringify(dock))
  assert((await st()).log.some((l) => l === 'Bước 2/5: Vẽ đầu bốn hướng · vẽ đầu'), 'the log does not follow the steps in Vietnamese')
  report.progress = dock
  say('lock and progress:', dock.now, '·', dock.line)

  // ---- stop, asked first
  let stopping = run('avatar.stop')
  assert.equal(await answer('Hủy'), 'Dừng việc của agent?')
  assert.equal(await stopping, false, 'Hủy stopped the work')
  assert((await st()).locked, 'Hủy unlocked the character')
  stopping = run('avatar.stop')
  await answer('Dừng việc')
  assert.equal(await stopping, true)
  await refresh()
  s = await st()
  assert(!s.request && !s.locked && !(await v(() => window.__studio.tasks.list().length)), 'stop: ' + JSON.stringify(s.request))
  r = await agent('progress', parsed.url, parsed.requestId, '--line', 'x')
  assert(r.code === 2 && /Stopped/.test(r.err), 'stop: the agent is not told to stop: ' + r.code + ' ' + r.err)
  say('stop: asked, Hủy keeps the work, Dừng việc ends it, the agent is told to stop')

  // ---- complete
  let q = await ask('images', { keep: true })
  assert.equal((await agent('begin', q.url, q.id)).code, 0)
  await refresh()
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  r = await node('pipelines/avatar/register-images.mjs', folderOf(A), imagesConfig())
  assert.equal(r.code, 0, 'register-images: ' + r.err)
  assert.equal((await agent('progress', q.url, q.id, '--step', '5/5', '--line', 'ghi ảnh')).code, 0)
  // Another workspace shows when the agent ends: a message says it there.
  await refresh()
  await run('ui.show', 'ws:animation')
  r = await agent('complete', q.url, q.id)
  assert.equal(r.code, 0, 'complete: ' + r.err)
  await page.waitForFunction(() => window.__toasts.some((t) => /^Agent đã xong: .+ \(.+\)/.test(t)), null, { timeout: 20000 })
  await run('ui.show', 'ws:charakuru')
  await refresh()
  s = await st()
  assert(!s.request && s.place === 'images' && s.log.some((l) => /^Agent đã xong: .+ sang Bước 2 · Ảnh\.$/.test(l)), 'complete: ' + JSON.stringify({ place: s.place, log: s.log.slice(0, 4) }))
  say('complete: the dialog closed at begin, the character moved to Ảnh')

  // ---- fail
  q = await ask('models')
  await agent('begin', q.url, q.id)
  assert.equal((await agent('fail', q.url, q.id, '--reason', 'Tripo hết lượt')).code, 0)
  await refresh()
  n = await notice()
  assert(n.state === 'failed' && n.error === 'Agent báo lỗi: Tripo hết lượt' && n.buttons.includes('stop:Đóng lỗi') && (await row(A)) === 'Lỗi' && !(await st()).locked, 'fail: ' + JSON.stringify(n))
  await axe('notice: failed')
  await page.click('#studio [data-hook="avatar-pane"] [data-notice] [data-act="stop"]')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  say('fail: the reason until Đóng lỗi')

  // ---- from another workspace: what the agent did is said there, with the way back
  q = await ask('models')
  await run('ui.show', 'ws:animation')
  await agent('begin', q.url, q.id)
  await page.waitForFunction(() => window.__studio.avatar.state().request?.stage !== 'copied', null, { timeout: 20000 })
  assert.equal((await agent('fail', q.url, q.id, '--reason', 'Tripo hết lượt')).code, 0)
  await page.waitForFunction(() => document.querySelector('[data-hook="toast"][data-kind="error"]')?.textContent.includes('Tripo'), null, { timeout: 20000 })
  report.away = { ws: await v(() => window.__studio.ui.workspace().id), said: await v(() => document.querySelector('[data-hook="toast"][data-kind="error"] span').textContent) }
  await page.click('[data-hook="toast"][data-kind="error"] button:has-text("Mở xưởng")')
  await page.waitForFunction(() => window.__studio.ui.workspace().id === 'charakuru', null, { timeout: 5000 })
  report.away.back = (await st()).chosen === A
  assert.deepEqual([report.away.ws, /^Agent đã dừng: .+ \(.+\)\. .*Tripo hết lượt/.test(report.away.said), report.away.back], ['animation', true, true], 'away: ' + JSON.stringify(report.away))
  await refresh()
  await run('avatar.stop')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  say('away: a failure is said in another workspace, Mở xưởng leads back')

  // ---- take back from the waiting dialog
  q = await ask('models', { keep: true })
  await page.click('[data-dialog="request"] [data-act="withdraw"]')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  await refresh()
  await page.waitForSelector('[data-dialog="request"]', { state: 'detached', timeout: 5000 })
  r = await agent('begin', q.url, q.id)
  assert(r.code === 2 && (await toasts()).some((t) => t.startsWith('Đã rút lời nhờ: ')), 'take back: ' + r.code + ' ' + JSON.stringify(await toasts()))
  say('take back: Rút lại in the dialog, begin is told to stop')

  // ---- time limit: close keeps what the agent saved
  q = await ask('models')
  await agent('begin', q.url, q.id)
  await updateCharacter(folderOf(A), (p) => void (p.name = 'Agent đã đổi tên'))
  // Reproduce a poll spanning the timeout. Only the request endpoint has seen the new state.
  const lockedList = (await http('GET', '')).json
  assert(lockedList.some((c) => c.id === A && c.job?.stage === 'lock' && !c.job.stale))
  await page.route(routes, (route) => route.fulfill({ json: lockedList }))
  age()
  await refresh()
  n = await notice()
  await page.unroute(routes)
  const staleUi = { notice: n, row: await row(A), dock: await v(() => document.querySelector('#studio [data-hook="request-stage"]')?.textContent), close: await enabled('avatar.closeRequest') }
  assert(n.state === 'stale' && /chưa báo gì từ .*quá 30 phút/.test(n.text) && n.buttons.includes('stop:Rút lại') && n.buttons.includes('close:Đóng việc') && staleUi.row === 'Quá hạn, agent chưa báo' && staleUi.dock === 'Quá hạn, agent chưa báo' && staleUi.close, 'time limit: ' + JSON.stringify(staleUi))
  assert((await st()).locked, 'time limit: unlocked by itself')
  await axe('notice: stale')
  await page.click('#studio [data-hook="avatar-pane"] [data-notice] [data-act="close"]')
  assert.equal(await answer('Đóng việc'), 'Đóng việc quá hạn?')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  await refresh()
  s = await st()
  assert(s.characters.find((c) => c.id === A).name === 'Agent đã đổi tên' && project(A).app.step === 'images', 'close: what the agent saved is gone: ' + JSON.stringify(s.characters))
  r = await agent('progress', q.url, q.id, '--line', 'muộn')
  assert.equal(r.code, 2, 'close: the agent is not told to stop')
  report.stale = staleUi
  say('time limit: Quá hạn shown; Đóng việc (asked) keeps the agent\'s save, the agent is told to stop')

  // ---- time limit: take back puts the character back
  q = await ask('models')
  await agent('begin', q.url, q.id)
  await updateCharacter(folderOf(A), (p) => void (p.name = 'Agent làm dở'))
  age()
  await refresh()
  assert.equal((await notice()).state, 'stale')
  await page.click('#studio [data-hook="avatar-pane"] [data-notice] [data-act="stop"]')
  assert.equal(await answer('Dừng việc'), 'Dừng việc của agent?')
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  await refresh()
  assert.equal(project(A).name, 'Agent đã đổi tên', 'take back past the limit: the character is not back')
  say('time limit: Rút lại (asked) puts the character back')

  // ---- remake on the real store
  assert(await run('avatar.step', 'source'))
  await frames()
  assert.equal(await run('avatar.remake', { from: 'source', copy: false }), A)
  await refresh()
  assert((await st()).place === 'source' && project(A).app.step === 'source', 'remake: ' + JSON.stringify(await st()))
  say('remake: back to Nguồn')

  // ---- the free request with the picture of the view
  const F = (await http('POST', '', { name: 'Đã xong F' })).json.id
  for (const step of ['models', 'materials']) await updateCharacter(folderOf(F), sample[step])
  // Two different VRMs (each is a document of its own, as in tests/avatar-export.mjs).
  await updateCharacter(folderOf(F), (p, f) => sample.rig(p, f, sampleVRM({ name: 'Đã xong F', expressions: false })))
  await updateCharacter(folderOf(F), (p, f) => void sample.expressions(p, f, sampleVRM({ name: 'Đã xong F' })))
  // HU11: the expressions made again, with what to change and a picture of the figure.
  {
    await updateCharacter(folderOf(F), (p) => void (p.app = { ...(p.app || {}), step: 'expressions' }))
    await refresh()
    assert(await run('avatar.pick', F))
    await refresh()
    await page.waitForFunction(() => window.__studio.avatar.late.probe() && !window.__studio.avatar.stage().loading, null, { timeout: 20000 })
    const WORDS = '#studio [data-again="expressions-redo"] textarea', words = 'Cười rõ hơn.\nMắt khép ít hơn'
    const typed = () => v((sel) => document.querySelector(sel).value, WORDS)
    await page.fill(WORDS, words)
    await page.click('#studio [data-again="expressions-redo"] [data-cmd="avatar.redoAttach"]')
    await axe('what to change in the expressions')
    for (const how of ['fail', 'complete']) {
      const q = await ask('expressions-redo')
      assert(q.text.includes('What to change: ' + words + '\nA picture of the current screen is attached'), 'the text of the redo: ' + q.text)
      const file = path.join(folderOf(F), 'work', 'requests', q.id, 'screen.png')
      for (let i = 0; i < 50 && !fs.existsSync(file); i++) await page.waitForTimeout(100)
      const begun = JSON.parse((await agent('begin', q.url, q.id)).out)
      assert.deepEqual([begun.input, begun.attachments.map((f) => path.resolve(f).toLowerCase())], [{ note: words, attach: true }, [file.toLowerCase()]], 'begin does not give the agent the words and the picture')
      if (how === 'complete') await updateCharacter(folderOf(F), (p, f) => void sample.expressions(p, f, sampleVRM({ name: 'Đã xong F, lần hai' })))
      const r = await agent(how, q.url, q.id, ...(how === 'fail' ? ['--reason', 'hết lượt'] : []))
      assert.equal(r.code, 0, `the redo: ${how} ` + r.err)
      await refresh()
      if (how === 'fail') assert(await run('avatar.stop', true))
      await refresh()
      assert.equal(await typed(), how === 'fail' ? words : '', `the words after ${how}`)
    }
    assert.equal((await st()).place, 'expressions', 'the redo approved something')
    await run('avatar.redoAttach', false)
  }
  await updateCharacter(folderOf(F), (p) => void (p.app = { ...(p.app || {}), step: 'review', finished: true }))
  await refresh()
  assert(await run('avatar.pick', F))
  await refresh()
  assert.equal((await st()).place, 'finished')
  const freeUi = await v(() => ({ shown: !document.querySelector('#studio [data-slot="free-request"]').hidden, skills: [...document.querySelectorAll('#studio [data-hook="request-skills"] button')].map((b) => b.dataset.skill + ':' + b.getAttribute('aria-pressed')), attach: document.querySelector('#studio [data-slot="free-request"] [role="switch"]').getAttribute('aria-checked'), ask: document.querySelector('#studio [data-ask="free"]')?.disabled }))
  assert(freeUi.shown && freeUi.skills.length === 5 && freeUi.skills[0] === 'color:true' && freeUi.attach === 'true' && freeUi.ask === true, 'the free request panel: ' + JSON.stringify(freeUi))
  await run('avatar.ask', 'free')
  assert((await toasts()).includes('Chưa nhờ được: chưa ghi việc cần làm.'), 'the free request went without words')
  // The message stands under the row of steps: over it, it hid half of a button for some seconds.
  const under = await v(() => { const box = (sel) => document.querySelector(sel)?.getBoundingClientRect(), m = box('[data-hook="toast"]'), s = box('#studio [data-ui="avatar-steps"] ol, #studio [data-ui="avatar-steps"] ul'); return m && s ? Math.round(m.top - s.bottom) : null })
  assert(under === null || under >= 4, `a message ${under} px under the steps`)
  assert.equal(await run('avatar.freeSkill', 'shape'), true)
  await page.fill('#studio [data-field="free-text"]', 'Cắt mái ngắn hơn một chút')
  await frames()
  assert.equal(await v(() => document.querySelector('#studio [data-ask="free"]').disabled), false, 'the free request stays off with words')
  await axe('free request panel')
  q = await ask('free', { keep: true })
  assert(/Request: Cắt mái ngắn hơn một chút/.test(q.text) && /picture of the current screen is attached/.test(q.text), 'the free text: ' + q.text)
  const shotFile = path.join(folderOf(F), 'work', 'requests', q.id, 'screen.png')
  for (let i = 0; i < 50 && !fs.existsSync(shotFile); i++) await page.waitForTimeout(100)
  const shot = fs.readFileSync(shotFile)
  const size = { w: shot.readUInt32BE(16), h: shot.readUInt32BE(20) }
  assert(shot.subarray(1, 4).toString() === 'PNG' && size.w > 0 && size.w <= 1280 && size.h > 0, 'the picture of the view: ' + JSON.stringify(size))
  assert((await st()).log.includes('Đã gửi ảnh màn hình kèm lời nhờ'), 'the log does not name the picture')
  assert.equal((await http('GET', '/requests/current')).json.input.skill, 'shape', 'the kind of change')
  r = await agent('begin', q.url, q.id)
  assert.equal(r.code, 0, 'free: begin ' + r.err)
  assert.deepEqual(JSON.parse(r.out).attachments.map((f) => path.resolve(f).toLowerCase()), [shotFile.toLowerCase()], 'begin does not list the picture')
  await refresh()
  // Another character while this one works: Nhờ agent is off, and the server's refusal reads in words.
  assert(await run('avatar.pick', A))
  await refresh()
  assert.equal(await enabled('avatar.ask'), false, 'Nhờ agent is on while another character works')
  const busyWords = await v(async (id) => {
    try {
      await window.__studio.avatar.api.requestJob(id, 'images')
      return 'no error'
    } catch (e) {
      return e.message
    }
  }, A)
  assert.equal(busyWords, 'Agent đang làm nhân vật khác. Chờ việc đó xong.', 'request_busy in words')
  r = await agent('complete', q.url, q.id)
  assert.equal(r.code, 0, 'free: complete ' + r.err)
  await refresh()
  s = await st()
  assert(!s.request && s.characters.find((c) => c.id === F).place === 'finished', 'free: complete: ' + JSON.stringify(s.characters))
  // A picture that cannot be made is told in the Studio's own words (SaidError), not as an unknown error.
  assert(await run('avatar.pick', F))
  await refresh()
  await page.fill('#studio [data-field="free-text"]', 'Thêm một lần nữa')
  await frames()
  await v(() => { window.__encode = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = (done) => done(null) })
  q = await ask('free', { keep: true })
  await page.waitForTimeout(500)
  await v(() => { HTMLCanvasElement.prototype.toBlob = window.__encode })
  const lost = await toasts()
  assert(lost.some((t) => t.includes('Không gửi được ảnh màn hình: Không đọc được hình trên sân')), 'the picture that failed: ' + JSON.stringify(lost))
  for (const step of ['begin', 'complete']) assert.equal((r = await agent(step, q.url, q.id)).code, 0, `free without its picture: ${step} ` + r.err)
  await refresh()

  // ---- the last job on the real store: a copy made first, before and now, taken back and brought again
  const sha = () => createHash('sha256').update(fs.readFileSync(path.join(folderOf(F), 'project.json'))).digest('hex')
  const all = async () => (await st()).characters.map((c) => c.name)
  const lastJob = (side) => page.waitForFunction((side) => window.__studio.avatar.lastJob().kept?.side === side, side, { timeout: 15000 })
  const stands = (url) => page.waitForFunction((url) => { const p = window.__studio.avatar.late.probe(); return p && !window.__studio.avatar.stage().loading && (p.url === url[0]) === url[1] }, url, { timeout: 20000 })
  await page.fill('#studio [data-field="free-text"]', 'Tóc đỏ hơn')
  await frames()
  const known = await all()
  q = await ask('free', { edit: () => page.click('[data-dialog="request"] [data-hook="request-keep"]') })
  const copies = (await all()).filter((n) => !known.includes(n))
  assert(copies.length === 1 && copies[0].startsWith('Đã xong F, trước khi nhờ: Đã xong, '), 'the copy made first: ' + JSON.stringify(copies))
  assert.equal((await http('GET', '/requests/current')).json.characterId, F, 'the request went to the copy')
  const shas = [sha()]
  assert.equal((r = await agent('begin', q.url, q.id)).code, 0, 'last job: begin ' + r.err)
  await updateCharacter(folderOf(F), (p, f) => void sample.expressions(p, f, sampleVRM({ name: 'Đã xong F, tóc đỏ' })))
  assert.equal((r = await agent('complete', q.url, q.id)).code, 0, 'last job: complete ' + r.err)
  shas.push(sha())
  assert.notEqual(shas[1], shas[0])
  await refresh()
  await page.waitForFunction(() => window.__studio.avatar.lastJob().can && window.__studio.avatar.late.probe(), null, { timeout: 20000 })
  await stands(['', false])
  const red = await v(() => window.__studio.avatar.late.probe().url)
  assert.equal(await run('avatar.before', 'other'), true)
  await stands([red, false])
  assert.equal(await run('avatar.takeBack', true), true)
  await lastJob('before')
  assert.equal(sha(), shas[0], 'the character is not byte for byte as it was before the job')
  await stands([red, false])
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await lastJob('after')
  assert.equal(sha(), shas[1], 'Ctrl+Z does not give the agent\'s work back byte for byte')
  await stands([red, true])
  report.lastJob = { copy: copies[0], shas }
  say('last job: “' + copies[0] + '” first; before, now; taken back and brought again, the same bytes')
  assert(await run('avatar.pick', A))
  await refresh()
  report.free = { picture: size, skill: 'shape' }
  say('free: words needed, kind of change, the picture', `${size.w}x${size.h}`, 'kept and listed by begin; request_busy in words')

  // ---- errors in words
  await page.route('**/studio-api/v1/projects/harbour/avatars', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'UNAUTHORIZED', requestId: 'r1', retryable: false, fieldErrors: [] }) }))
  await refresh()
  const keyLine = await v(() => document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent)
  await page.unroute('**/studio-api/v1/projects/harbour/avatars')
  await page.route('**/studio-api/v1/projects/harbour/avatars', (route) => route.abort('connectionrefused'))
  await refresh()
  const downLine = await v(() => document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent)
  await page.unroute('**/studio-api/v1/projects/harbour/avatars')
  await page.route('**/studio-api/v1/projects/harbour/avatars', (route) => route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }))
  await refresh()
  const gatewayLine = await v(() => document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent)
  await page.unroute('**/studio-api/v1/projects/harbour/avatars')
  await refresh()
  const fine = await v(() => document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.hidden)
  q = await ask('images') // A is back at Nguồn
  const words = await v(async ([rid]) => {
    const api = window.__studio.avatar.api
    const out = {}
    for (const [k, fn] of [
      ['unknown', () => api.cancelJob('r_0000000000')],
      ['closeEarly', () => api.closeRequest(rid)],
      ['dismissCopied', () => api.dismissFailure(rid)],
    ])
      try {
        await fn()
        out[k] = 'no error'
      } catch (e) {
        out[k] = e.message
      }
    return out
  }, [q.id])
  await run('avatar.stop')
  const lines = { key: keyLine, down: downLine, gateway: gatewayLine, ...words }
  report.errors = lines
  assert.equal(keyLine, 'Không tải được danh sách: Thiếu khóa của dự án: mở lại Studio từ server của dự án.', 'the local API\'s {code}')
  assert.equal(downLine, 'Không tải được danh sách: Không kết nối được tới server của Studio.', 'the server down')
  assert.equal(gatewayLine, 'Không tải được danh sách: Server của Studio gặp lỗi hoặc không trả lời. Thử lại.', 'a non-JSON 502')
  assert(fine, 'the line stays after the server answers again')
  assert.deepEqual(words, { unknown: 'Không còn việc này: agent hoặc thao tác khác vừa kết thúc nó.', closeEarly: 'Việc này không làm được thao tác đó lúc này.', dismissCopied: 'Việc này không làm được thao tác đó lúc này.' }, 'request errors in words')
  assert(!Object.values(lines).some((l) => /HTTP|\b40\d\b|\b50\d\b/.test(l)), 'a bare HTTP status shows: ' + JSON.stringify(lines))
  say('errors:', JSON.stringify(lines))

  assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '))
  fs.writeFileSync(path.join(outDir, 'studio-avatar-requests.json'), JSON.stringify(report, null, 2))
  say('passed ->', path.join(outDir, 'studio-avatar-requests.json'))
} finally {
  await browser.close()
  await server.close()
}
