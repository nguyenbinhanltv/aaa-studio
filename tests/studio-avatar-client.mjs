// U4.9 (docs/planning/studio-upgrade.md): the one HTTP client of the /avatars routes (apps/studio/avatar/api.ts) and the
// workshop's single-flight poll (poll() of apps/studio/ui/store.ts). On a build served by vite preview with the
// project's real routes (no ?avatars=mock) on a temporary AAA_HOME (tests/lib/demo-url.mjs), headless and muted. Checks:
//   words      Đổi tên answered by routed refusals: the kit's code, the local API's {code}, every project-registry code
//              in upper and lower case, an unknown code with an English message, an English message with no code, a
//              non-JSON 500 and no answer at all. Each toasts "Không đổi được tên: <Vietnamese words>", never a code,
//              an HTTP status or the server's English
//   picture    a file named .png that is no picture, half of one and one wider than 8,192 px are each refused as a source
//              picture with words that say so, and none is kept; the whole one is taken
//   thrown     plain errors thrown under the client (an "HTTP 404" Error, fetch's TypeError, an English SyntaxError, a
//              bare code) are worded too
//   single     with a slow server the list is read one at a time; three refresh() calls during a read coalesce into
//              one more read, which starts after them
//   leave      leaving the workspace aborts the read in flight (its signal) and asks for nothing more; the browser
//              shows no failure for it
//   timeout    a read that never answers is given up after 10 s with words, and the poll goes on
// Writes <buildDir>/studio-avatar-client.json.
//   node tests/studio-avatar-client.mjs <buildDir>
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-client.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-client]', ...a)
const report = {}
/** What must never reach a toast: a code (upper or snake case), an HTTP status, fetch's or a parser's English. */
const RAW = /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|\b[a-z]+_[a-z_]+\b|HTTP|\b[45]\d\d\b|Failed to fetch|Unexpected token|not found|Internal Server Error|Name is too long|Something/i

const freePort = () =>
  new Promise((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => done(p))
    })
  })
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  // Every toast, kept (they leave after a few seconds).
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
  const toasts = () => v(() => window.__toasts.slice())
  const line = () => v(() => document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent ?? '')

  await v(() => window.__studio.avatar.show())
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 10000 })
  assert.equal((await st()).api, 'http', 'the workshop is not on the project routes')
  const id = await run('avatar.create')
  assert(typeof id === 'string', 'create: ' + id)
  await page.waitForFunction((id) => window.__studio.avatar.state().chosen === id, id, { timeout: 5000 })

  // ---- words: routed refusals of Đổi tên
  const target = new RegExp(`/studio-api/v1/projects/[^/]+/avatars/${id}$`)
  const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
  const CASES = [
    ['kit code', json(423, { error: { code: 'locked', message: 'Character is locked' } }), 'Agent đang làm nhân vật này. Chờ xong hoặc dừng việc rồi mới sửa được.'],
    ['local API code', json(401, { code: 'UNAUTHORIZED', requestId: 'r1' }), 'Thiếu khóa của dự án: mở lại Studio từ server của dự án.'],
    ['PROJECT_NOT_FOUND', json(404, { error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found' } }), 'Không tìm thấy dự án này.'],
    ['project_not_found', json(404, { error: { code: 'project_not_found' } }), 'Không tìm thấy dự án này.'],
    ['PROJECT_NOT_AUTHORIZED', json(403, { code: 'PROJECT_NOT_AUTHORIZED', requestId: 'r2' }), 'Studio chưa được phép dùng dự án này: mở lại Studio từ server của dự án.'],
    ['project_not_authorized', json(403, { error: { code: 'project_not_authorized' } }), 'Studio chưa được phép dùng dự án này: mở lại Studio từ server của dự án.'],
    ['PROJECT_NOT_OPEN_IN_API', json(409, { error: { code: 'PROJECT_NOT_OPEN_IN_API' } }), 'Dự án chưa mở trên server của dự án: mở dự án ở đó rồi thử lại.'],
    ['project_not_open_in_api', json(409, { code: 'project_not_open_in_api' }), 'Dự án chưa mở trên server của dự án: mở dự án ở đó rồi thử lại.'],
    ['PROJECT_UNSUPPORTED', json(422, { error: { code: 'PROJECT_UNSUPPORTED' } }), 'Studio này chưa hỗ trợ kiểu dự án này.'],
    ['project_unsupported', json(422, { error: { code: 'project_unsupported' } }), 'Studio này chưa hỗ trợ kiểu dự án này.'],
    ['PROJECT_INVALID', json(400, { error: { code: 'PROJECT_INVALID' } }), 'Dữ liệu của dự án không hợp lệ.'],
    ['project_invalid', json(400, { error: { code: 'project_invalid' } }), 'Dữ liệu của dự án không hợp lệ.'],
    ['NOT_EDITABLE', json(403, { error: { code: 'NOT_EDITABLE' } }), 'Dự án này chỉ xem được, không sửa được.'],
    ['not_editable', json(403, { code: 'not_editable' }), 'Dự án này chỉ xem được, không sửa được.'],
    ['CAPABILITY_MISSING', json(501, { error: { code: 'CAPABILITY_MISSING' } }), 'Dự án này không có phần cần cho thao tác này.'],
    ['capability_missing', json(501, { error: { code: 'capability_missing' } }), 'Dự án này không có phần cần cho thao tác này.'],
    ['unknown code', json(418, { error: { code: 'WEIRD_NEW_CODE', message: 'Something odd happened' } }), 'Yêu cầu không hợp lệ.'],
    ['English, no code', json(400, { error: { message: 'Name is too long' } }), 'Yêu cầu không hợp lệ.'],
    ['non-JSON 500', { status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' }, 'Server của Studio gặp lỗi hoặc không trả lời. Thử lại.'],
    ['no answer', null, 'Không kết nối được tới server của Studio.'],
  ]
  const words = {}
  for (const [name, answer, expect] of CASES) {
    await page.route(target, (route) => (route.request().method() !== 'PATCH' ? route.fallback() : answer ? route.fulfill(answer) : route.abort('connectionrefused')))
    await v(() => (window.__toasts = []))
    await run('avatar.rename', 'Tên thử ' + name)
    await frames()
    const got = await toasts()
    await page.unroute(target)
    words[name] = got
    assert(got.some((t) => t.includes('Không đổi được tên: ' + expect)), `${name}: ${JSON.stringify(got)}`)
    assert(!got.some((t) => RAW.test(t)), `${name}: a raw code reached a toast: ${JSON.stringify(got)}`)
  }
  report.words = words

  // ---- english: the same refusals on an English page, in English
  const other = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })).newPage()
  other.on('pageerror', (e) => errors.push(e.message))
  await other.addInitScript(() => {
    window.__toasts = []
    new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('[data-hook="toast"]')) window.__toasts.push(n.textContent) }).observe(document, { childList: true, subtree: true })
  })
  await other.goto(demoURL(base + '?ws=animation'))
  await other.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await other.evaluate(() => window.__studio.ready)
  await other.evaluate(() => window.__studio.avatar.show())
  await other.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 10000 })
  await other.evaluate((id) => window.__studio.commands.run('avatar.pick', id), id)
  for (const [name, expect] of [['kit code', 'The agent is working on this character. Wait for it, or stop the task, before editing.'], ['unknown code', 'The request is not valid.'], ['non-JSON 500', "The Studio's server had an error or did not answer. Try again."], ['no answer', "The Studio's server cannot be reached."]]) {
    const answer = CASES.find((c) => c[0] === name)[1]
    await other.route(target, (route) => (route.request().method() !== 'PATCH' ? route.fallback() : answer ? route.fulfill(answer) : route.abort('connectionrefused')))
    await other.evaluate(() => (window.__toasts = []))
    await other.evaluate((n) => window.__studio.commands.run('avatar.rename', n), 'Name for ' + name)
    await other.waitForTimeout(150)
    const got = await other.evaluate(() => window.__toasts)
    await other.unroute(target)
    assert(got.some((t) => t.includes('Could not rename it: ' + expect)), `English, ${name}: ${JSON.stringify(got)}`)
  }
  await other.context().close()
  say('words:', CASES.length, 'routed refusals, each in Vietnamese words, no code or status')

  // ---- picture: what the real server and the client refuse as a source picture
  const pictures = await v(async () => {
    const draw = async (w, h) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d')
      for (let i = 0; i < 4000; i++) (g.fillStyle = `hsl(${(i * 7) % 360} 60% 50%)`), g.fillRect((i * 13) % w, (i * 29) % h, 9, 9)
      return new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())
    }
    const whole = await draw(300, 400)
    const out = {}
    for (const [name, bytes] of Object.entries({ text: new TextEncoder().encode('not a picture'), half: whole.slice(0, whole.length >> 1), wide: await draw(9000, 20), whole })) {
      window.__toasts = []
      await window.__studio.commands.run('avatar.sourcePick', new File([bytes], 'a.png', { type: 'image/png' }))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      out[name] = { toasts: window.__toasts, source: window.__studio.avatar.early.state().source }
    }
    return out
  })
  report.pictures = pictures
  for (const name of ['text', 'half', 'wide']) assert(!pictures[name].source && pictures[name].toasts.some((t) => t.includes('Không tải được ảnh nguồn: Không đọc được ảnh này')), `${name}: ${JSON.stringify(pictures[name])}`)
  assert(pictures.whole.source, 'the whole picture is refused: ' + JSON.stringify(pictures.whole))
  say('picture: not a picture, half of one and a too wide one refused in words')

  // ---- thrown: plain errors under the client
  const thrown = await v(async () => {
    const api = window.__studio.avatar.api
    const create = api.createCharacter
    const out = {}
    for (const [k, make] of [
      ['http404', () => new Error('HTTP 404')],
      ['fetchTypeError', () => new TypeError('Failed to fetch')],
      ['syntax', () => new SyntaxError('Unexpected token < in JSON at position 0')],
      ['bareCode', () => new Error('not_found')],
    ]) {
      window.__toasts = []
      api.createCharacter = () => Promise.reject(make())
      await window.__studio.commands.run('avatar.create')
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      out[k] = window.__toasts.slice()
    }
    api.createCharacter = create
    return out
  })
  report.thrown = thrown
  for (const [k, got] of Object.entries(thrown)) {
    assert(got.length && got.every((t) => t.includes('Không tạo được nhân vật: ')), `${k}: ${JSON.stringify(got)}`)
    assert(!got.some((t) => RAW.test(t)), `${k}: a raw message reached a toast: ${JSON.stringify(got)}`)
  }
  assert(thrown.fetchTypeError.some((t) => t.includes('Không kết nối được tới server của Studio.')), 'fetch TypeError: ' + JSON.stringify(thrown.fetchTypeError))
  say('thrown:', JSON.stringify(thrown))

  // ---- single: a slow server is read one read at a time
  await v(() => {
    const api = window.__studio.avatar.api
    const list = api.listCharacters
    const w = (window.__slow = { calls: 0, live: 0, most: 0, aborted: 0, started: [], signals: [], list })
    api.listCharacters = (o = {}) => {
      w.calls++
      w.most = Math.max(w.most, ++w.live)
      w.started.push(performance.now())
      if (o.signal) w.signals.push(o.signal)
      return new Promise((done, fail) => {
        const t = setTimeout(() => list.call(api, o).then(done, fail), 3000)
        o.signal?.addEventListener('abort', () => (clearTimeout(t), w.aborted++, fail(o.signal.reason ?? new DOMException('aborted', 'AbortError'))))
      }).finally(() => w.live--)
    }
  })
  // Reads of 3 s, longer than the 2 s between reads: a poll that does not wait for the last read would overlap.
  await page.waitForTimeout(7000)
  const single = await v(async () => {
    const w = window.__slow
    const before = w.calls
    // Wait for a read in flight, then ask three times during it.
    while (!w.live) await new Promise((r) => setTimeout(r, 20))
    const asked = performance.now()
    await Promise.all([window.__studio.avatar.refresh(), window.__studio.avatar.refresh(), window.__studio.avatar.refresh()])
    const after = w.calls - before
    return { calls: w.calls, most: w.most, extra: after, freshStart: w.started.some((t) => t > asked) }
  })
  report.single = single
  say('single:', JSON.stringify(single))
  assert(single.calls >= 2, 'the poll does not go on under a slow server: ' + JSON.stringify(single))
  assert.equal(single.most, 1, 'two reads of the list at once')
  assert(single.extra <= 2 && single.freshStart, 'refresh() calls do not coalesce into one fresh read: ' + JSON.stringify(single))

  // ---- leave: hiding the workspace aborts the read in flight
  const leave = await v(async () => {
    const w = window.__slow
    while (!w.live) await new Promise((r) => setTimeout(r, 20))
    const signal = w.signals[w.signals.length - 1]
    window.__studio.avatar.hide()
    await new Promise((r) => setTimeout(r, 300))
    const aborted = signal.aborted
    const calls = w.calls
    await new Promise((r) => setTimeout(r, 4500))
    return { aborted, live: w.live, more: w.calls - calls, failure: document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent ?? '' }
  })
  report.leave = leave
  say('leave:', JSON.stringify(leave))
  assert(leave.aborted && leave.live === 0, 'the read in flight is not aborted on leaving: ' + JSON.stringify(leave))
  assert.equal(leave.more, 0, 'the list is asked for after leaving')
  assert(!leave.failure, 'leaving shows a failure: ' + leave.failure)

  // ---- timeout: a read that never answers is given up with words
  await v(() => {
    const api = window.__studio.avatar.api
    api.listCharacters = (o = {}) => new Promise((_, fail) => o.signal?.addEventListener('abort', () => fail(o.signal.reason)))
    window.__studio.avatar.show()
  })
  await page.waitForFunction(() => /không trả lời kịp/.test(document.querySelector('#studio [data-pane="workshop"] [role="alert"]')?.textContent ?? ''), null, { timeout: 15000 })
  const timeoutLine = await line()
  await v(() => {
    const api = window.__studio.avatar.api
    api.listCharacters = window.__slow.list
  })
  await v(() => window.__studio.avatar.refresh())
  await frames()
  const back = await line()
  report.timeout = { line: timeoutLine, after: back }
  say('timeout:', timeoutLine, '| after:', JSON.stringify(back))
  assert.equal(timeoutLine, 'Không tải được danh sách: Server của Studio không trả lời kịp. Thử lại.')
  assert(!back, 'the line stays after the server answers again: ' + back)

  await run('avatar.delete', true)
  const all = await toasts()
  assert(!all.some((t) => RAW.test(t)), 'a raw code reached a toast: ' + JSON.stringify(all))
  assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '))
  fs.writeFileSync(path.join(outDir, 'studio-avatar-client.json'), JSON.stringify(report, null, 2))
  say('passed ->', path.join(outDir, 'studio-avatar-client.json'))
} finally {
  await browser.close()
  await server.close()
}
