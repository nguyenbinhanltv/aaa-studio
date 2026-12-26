// HU10 (docs/planning/humanoit.md): the character around the agent's last job in Xưởng nhân vật, on a build served by vite
// preview (headless, muted, port 14303) with the in-browser mock API. The server's half is in tests/avatar-requests.mjs and
// tests/avatar-engine.mjs, and one job on the real routes in tests/studio-avatar-requests.mjs. Checks:
//   images    after an image-fix of two pictures exactly those two say Đã đổi, in the sheet and by their name; Trước khi
//             làm shows both as they were, with the marks of then, and nothing can be marked or asked of that state; Bây giờ,
//             Shift+Z, another step and another character go back to now; what is asked of the agent is of now
//   meshes    after a Dựng lại of the head: before and now by turns, turned as far, ten changes compile nothing and leave
//             the geometries as they were; the body, which is the same, stays
//   vrm       on the finished character after a free request: two figures, the walk goes on at its moment, ten changes
//             compile nothing and leave the memory as it was; the expression chosen stays; the bones in Rig
//   back      Trả lại như trước asks first and names what the user changed since; the character, its step and its last job say
//             so; Ctrl+Z brings the result back, redo takes it back again; Lấy lại kết quả; off with a reason while a request
//             waits and while the agent works, and nothing can be taken back once the next job began; an entry of a job before
//             the last one is left alone; Cancel changes nothing; after a failed job too
//   copy      Giữ một bản sao trước, off at first: the copy is in the list before the text is copied and the job goes to the
//             character itself; a refused request makes no second copy
//   a11y      axe on the pair of states and the notice; an idle step writes no DOM; no page errors
// Writes <buildDir>/studio-avatar-last-job.json, -images.png, -vrm.png and -pane.png.
//   node tests/studio-avatar-last-job.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-last-job.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-last-job]', ...a)
const report = {}
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14303, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + '?ws=animation&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const enabled = (id) => v((id) => window.__studio.commands.list().find((c) => c.id === id).enabled, id)
  const st = () => v(() => window.__studio.avatar.state())
  const early = () => v(() => window.__studio.avatar.early.state())
  const probe = () => v(() => window.__studio.avatar.late.probe())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const agent = (what, ...a) => v(([w, a]) => window.__studio.avatar.agent[w](...a), [what, a])
  const refresh = async () => (await v(() => window.__studio.avatar.refresh()), await frames())
  const until = (fn, arg, what = String(fn)) => page.waitForFunction(fn, arg, { timeout: 15000 }).catch(() => { console.error(errors); throw Error('never: ' + what) })
  const chosen = async () => { const s = await st(); return s.characters.find((c) => c.id === s.chosen) }
  /** The other state is read, and the step can show it. */
  const comes = () => until(() => window.__studio.avatar.lastJob().can, null, 'the state from before the job')
  const looking = () => v(() => window.__studio.avatar.lastJob().looking)
  const states = () => v(() => {
    const row = document.querySelector('#studio [data-hook="avatar-states"]')
    return row.checkVisibility() ? [...row.children].map((b) => [b.textContent, b.getAttribute('aria-pressed')]) : null
  })
  const notice = () => v(() => { const n = document.querySelector('#studio [data-hook="avatar-last-job"]'); return n.checkVisibility() ? { words: n.firstChild.textContent, button: n.lastChild.textContent, off: n.lastChild.disabled || n.lastChild.getAttribute('aria-disabled') === 'true', title: n.lastChild.title } : null })
  const note = () => v(() => document.querySelector('#studio [data-ui="avatar-frame"] [data-hook="avatar-frame-note"]')?.textContent ?? '')
  const ask = async (args, keep = false) => {
    const asked = run('avatar.ask', args)
    await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
    if (keep) await page.click('[data-dialog="request"] [data-hook="request-keep"]')
    const text = await v(() => document.querySelector('[data-dialog="request"] textarea').value)
    await page.click('[data-dialog="request"] [data-act="copy-request"]')
    await asked
    await until(() => window.__studio.avatar.state().request?.stage === 'copied', null, 'a copied request')
    return { id: (await st()).request.id, text }
  }
  const finish = async (rid, ...keep) => {
    await agent('begin', rid)
    await agent('complete', rid, ...keep)
    await refresh()
  }
  const dialog = async (button) => {
    const d = page.getByRole('alertdialog')
    await d.waitFor({ timeout: 5000 })
    const words = await d.textContent()
    await d.getByRole('button', { name: button, exact: true }).click()
    await d.waitFor({ state: 'detached', timeout: 5000 })
    return words
  }
  const memory = () => v(() => { const m = window.__studio.perf.memory(); return { programs: m.programs, geometries: m.geometries, textures: m.textures } })
  await page.addScriptTag({ path: AXE })
  const axe = async (label) => {
    await still(page)
    const r = await v(async () => {
      const out = await window.axe.run(document.querySelector('#studio'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return out.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => ({ id: x.id, nodes: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
    })
    ;(report.axe ??= {})[label] = r
    assert.deepEqual(r, [], `axe on ${label}: ` + JSON.stringify(r))
  }
  await v(() => ['panel:dock', 'panel:inspector', 'ws:charakuru', 'tab:step'].forEach((n) => window.__studio.ui.show(n)))
  await until(() => window.__studio.avatar.state().loaded && window.__studio.avatar.state().chosen)
  const byName = async (name) => (await st()).characters.find((c) => c.name === name)
  const pick = async (id) => {
    await run('avatar.pick', id)
    await until((id) => window.__studio.avatar.early.state().id === id && window.__studio.avatar.early.state().loaded, id, 'the character on view')
    await frames()
  }

  // ---- images ----
  const b = await byName('Nhân vật mẫu B')
  await pick(b.id)
  assert.equal(await notice(), null, 'a job can be taken back where there was none')
  assert.equal(await enabled('avatar.takeBack'), false)
  await run('avatar.step', 'images')
  await run('avatar.remake', { from: 'images', copy: false })
  await refresh()
  await until(() => window.__studio.avatar.state().viewing === 'images' && window.__studio.avatar.early.state().loaded, null, 'back on Images')
  for (const k of ['head-front', 'body-left']) {
    await run('avatar.image', k)
    await run('avatar.whole')
  }
  await v(() => document.activeElement?.blur())
  await run('avatar.imageBack')
  await v(() => window.__studio.avatar.early.flush())
  const sheet = () => v(() => Object.fromEntries([...document.querySelectorAll('#studio [data-hook="avatar-images"] button[data-image]')].map((n) => [n.dataset.image, { url: n.querySelector('img')?.src, changed: !!n.querySelector('[data-hook="avatar-changed"]')?.checkVisibility(), redo: !!n.querySelector('[data-hook="avatar-redo"]')?.checkVisibility(), name: n.getAttribute('aria-label') }])))
  const was = await sheet()
  const fix = await ask('image-fix')
  await finish(fix.id)
  await comes()
  await frames()
  const is = await sheet()
  report.changed = Object.keys(is).filter((k) => is[k].changed)
  assert.deepEqual(report.changed.sort(), ['body-left', 'head-front'], 'the pictures that say they changed')
  assert.deepEqual(Object.keys(is).filter((k) => is[k].url !== was[k].url).sort(), ['body-left', 'head-front'], 'the pictures drawn again')
  assert(is['head-front'].name.includes('Đã đổi') && !is['head-left'].name.includes('Đã đổi'), 'the names: ' + is['head-front'].name)
  assert.deepEqual(await states(), [['Trước khi làm', 'false'], ['Bây giờ', 'true']])
  await axe('images, now')
  await page.click('#studio [data-hook="avatar-other"]')
  await frames()
  const past = await sheet()
  assert.deepEqual(Object.fromEntries(Object.entries(past).map(([k, c]) => [k, c.url])), Object.fromEntries(Object.entries(was).map(([k, c]) => [k, c.url])), 'the pictures from before')
  assert(past['head-front'].redo && past['body-left'].redo && !is['head-front'].redo, 'the marks of then')
  assert.deepEqual(await states(), [['Trước khi làm', 'true'], ['Bây giờ', 'false']])
  assert.deepEqual([await enabled('avatar.marksClear'), await enabled('avatar.meshSource')], [false, false], 'the state from before can be changed')
  report.note = await note()
  assert.equal(await looking(), true)
  await axe('images, before')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-last-job-images.png') })
  // The open picture too, and Shift+Z.
  await run('avatar.image', 'head-front')
  await frames()
  const open = () => v(() => document.querySelector('#studio [data-hook="avatar-art"] img').src)
  const seen = [await open()]
  await page.keyboard.press('Shift+Z')
  await frames()
  seen.push(await open())
  assert.deepEqual(seen, [was['head-front'].url, is['head-front'].url], 'Shift+Z on an open picture')
  await run('avatar.imageBack')
  // Another step, and the way back: at Now.
  await run('avatar.before', 'other')
  assert.equal(await looking(), true)
  await run('avatar.step', 'source')
  await frames()
  assert.deepEqual([await looking(), await states()], [false, null], 'the step Source shows no other state')
  await run('avatar.step', 'images')
  await comes()
  assert.equal(await looking(), false, 'back on Images the other state is still on view')
  // Asked of the agent: the character as it is.
  await run('avatar.before', 'other')
  const models = await ask('models')
  assert.equal(await looking(), false)
  // The button is drawn anew a frame after the request is there; more on a slow computer.
  await until(() => /rút lại trước/.test(document.querySelector('#studio [data-hook="avatar-last-job"]').lastChild.title), null, 'the button says that a request waits')
  assert.equal((await notice()).off, true)
  await run('avatar.stop', true)
  await until(() => !window.__studio.avatar.state().request, null, 'the request withdrawn')
  await frames()
  assert.equal((await notice()).off, false, 'after a withdrawn request the job before it cannot be taken back')
  say('images: exactly 2 of 8 say Đã đổi; before, now, Shift+Z; look only')

  // ---- back ----
  await v((id) => window.__studio.avatar.api.renameCharacter(id, 'Cảng trưởng'), b.id)
  await refresh()
  const images = async () => (await v((id) => window.__studio.avatar.api.getEarly(id).then((e) => [e.images['head-front'].url, e.marks.items.length]), b.id))
  const after = await images()
  let going = run('avatar.takeBack')
  report.asks = await dialog('Hủy')
  assert.equal(await going, false)
  assert.deepEqual(await images(), after, 'Cancel changed the character')
  assert.match(report.asks, /Phần bạn đã sửa từ lúc đó cũng đổi theo: tên/, 'the user is not told what goes with it: ' + report.asks)
  going = page.click('#studio [data-hook="avatar-last-job"] button')
  await dialog('Trả lại như trước')
  await going
  await until(() => window.__studio.avatar.lastJob().kept?.side === 'before', null, 'the job taken back')
  assert.deepEqual([await images(), (await chosen()).name], [[was['head-front'].url, 2], 'Nhân vật mẫu B'])
  await comes()
  await frames()
  assert.deepEqual(await states(), [['Bây giờ', 'true'], ['Sau khi làm', 'false']])
  assert.match((await notice()).words, /^Đã trả lại như trước: /)
  assert.equal((await notice()).button, 'Lấy lại kết quả')
  await page.locator('#studio [data-ui="inspector"]').screenshot({ path: path.join(outDir, 'studio-avatar-last-job-pane.png') })
  await axe('the job taken back')
  await run('avatar.before', 'other')
  await frames()
  assert.equal((await sheet())['head-front'].url, is['head-front'].url, 'After the job does not show its picture')
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await until(() => window.__studio.avatar.lastJob().kept?.side === 'after', null, 'Ctrl+Z')
  assert.deepEqual([await images(), (await chosen()).name], [after, 'Cảng trưởng'], 'Ctrl+Z does not bring the result back whole')
  assert(await v(() => window.__studio.history.redo()))
  await until(() => window.__studio.avatar.lastJob().kept?.side === 'before', null, 'redo')
  assert.equal(await run('avatar.takeBack', true), true)
  await until(() => window.__studio.avatar.lastJob().kept?.side === 'after', null, 'Lấy lại kết quả')
  assert.deepEqual(await images(), after)
  // The agent's next job: nothing of the one before can be taken back, also not by Ctrl+Z.
  await until(() => !window.__studio.avatar.early.state().marks.length, null, 'the marks of now')
  await frames()
  const next = await ask('models')
  await agent('begin', next.id)
  await refresh()
  assert.equal(await notice(), null, 'a job can be taken back while the agent works')
  assert.equal(await enabled('avatar.takeBack'), false)
  await agent('complete', next.id)
  await refresh()
  await until(() => window.__studio.avatar.state().viewing === 'candidates')
  assert.equal(await states(), null, 'Meshes shows a state from before that had no meshes')
  await v(() => (document.activeElement?.blur(), document.querySelectorAll('[data-hook="toast"]').forEach((n) => n.remove())))
  const [before2] = [await images()]
  await page.keyboard.press('Control+z')
  await frames()
  report.old = await v(() => [...document.querySelectorAll('[data-hook="toast"] span')].map((n) => n.textContent))
  assert.deepEqual(await images(), before2, 'Ctrl+Z took back a job before the last one')
  assert.match(report.old[0] ?? '', /một việc trước việc gần nhất/, 'why Ctrl+Z does nothing: ' + JSON.stringify(report.old))
  say('back: asked with what goes with it, Ctrl+Z, redo, brought back; off while a request waits or the agent works')

  // ---- meshes ----
  const mesh = async () => (await early()).meshes
  await until(() => window.__studio.avatar.early.state().meshes.head?.state === 'ready' && window.__studio.avatar.early.state().meshes.body.state === 'ready', null, 'both meshes')
  const one = await mesh()
  const regen = await ask({ kind: 'regenerate', input: { part: 'head' } })
  await finish(regen.id)
  await comes()
  await until((key) => window.__studio.avatar.early.state().meshes.head.state === 'ready' && window.__studio.avatar.early.state().meshes.head.key !== key, one.head.key, 'the head built again')
  const two = await mesh()
  assert.equal(two.body.key, one.body.key)
  await run('avatar.meshPart', 'head')
  await run('avatar.before', 'other')
  await until((key) => window.__studio.avatar.early.state().meshes.head.key === key && window.__studio.avatar.early.state().meshes.head.state === 'ready', one.head.key, 'the head from before')
  await run('avatar.before', 'now')
  await frames()
  const m0 = await memory()
  for (let i = 0; i < 10; i++) {
    await run('avatar.before')
    await frames()
    assert.equal((await mesh()).head.key, (i % 2 ? two : one).head.key, 'change ' + i)
  }
  report.meshes = { before: m0, after: await memory() }
  assert.deepEqual(report.meshes.after, m0, 'ten changes of the mesh')
  // One that cannot be read: the mesh of now does not stand under the words of the other one.
  await v(() => {
    const { api } = window.__studio.avatar, own = api.lookBack
    api.lookBack = async (...a) => ((b) => ((b.early.candidates.head = { ...b.early.candidates.head, path: 'broken.fbx', url: 'data:application/octet-stream;base64,AAAA' }), b))(structuredClone(await own.apply(api, a)))
    window.ownLookBack = own
  })
  await v((id) => window.__studio.avatar.api.patchEarly(id, { features: 'Tóc dài' }), b.id) // saved since: both are read again
  await refresh()
  await until(() => window.__studio.avatar.lastJob().since.includes('features') && window.__studio.avatar.lastJob().can, null, 'the state from before, read again')
  await run('avatar.before', 'other')
  await until(() => window.__studio.avatar.early.state().meshes.head.state === 'error', null, 'a mesh from before that cannot be read')
  assert.equal((await early()).stands, null, 'the mesh of now stands there as the one from before')
  await run('avatar.before', 'now')
  await until((key) => window.__studio.avatar.early.state().stands === key, two.head.key, 'the mesh of now again')
  await v(() => void (window.__studio.avatar.api.lookBack = window.ownLookBack))
  assert.equal(await looking(), false)
  say('meshes: ten changes, ' + JSON.stringify(m0))

  // ---- vrm ----
  const c = await byName('Nhân vật mẫu C')
  await run('avatar.pick', c.id)
  const stands = (place, n = 1) => until(([p, n]) => { const s = window.__studio.avatar.stage(), q = window.__studio.avatar.late.probe(); return s.place === p && !s.loading && q?.place === p && q.figures >= n }, [place, n], 'the figure in ' + place)
  await stands('finished')
  const first = (await probe()).url
  const words = async (text) => (await page.fill('#studio [data-field="free-text"]', text), await frames())
  await words('Tóc đỏ')
  const free = await ask('free')
  await finish(free.id)
  await comes()
  await until((url) => window.__studio.avatar.late.probe()?.url !== url, first, 'the new figure')
  await run('avatar.face', 'happy')
  await frames()
  const second = await probe()
  await run('avatar.before', 'other')
  await until((url) => window.__studio.avatar.late.probe()?.url === url, first, 'the figure from before')
  const old = await probe()
  assert.deepEqual([old.figures, old.motion, old.playing], [2, second.motion, true])
  assert(old.morph > 0.5, 'the expression chosen is not on the figure from before: ' + old.morph)
  await still(page)
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-last-job-vrm.png') })
  await run('avatar.before', 'now')
  await frames()
  const v0 = await memory()
  const clips = []
  for (let i = 0; i < 10; i++) {
    const [a, b, swayed] = await v(async () => {
      const p = () => window.__studio.avatar.late.probe()
      await new Promise((r) => setTimeout(r, 130))
      const a = p().clip
      await window.__studio.commands.run('avatar.before')
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      return [a, p().clip, p().hair]
    })
    clips.push([a, b, swayed])
    assert.equal((await probe()).url, i % 2 ? second.url : first, 'change ' + i)
  }
  report.vrm = { before: v0, after: await memory(), clips }
  assert.deepEqual(report.vrm.after, v0, 'ten changes of the figure')
  // The walk is a loop: how far it went on is counted over its end. One that began again would be as far back as it was in.
  const long = (await probe()).clipLength
  assert(long > 0.5 && clips.every(([a, b]) => typeof a === 'number' && (b - a + long) % long < 0.25), 'the walk jumps: ' + JSON.stringify({ clips, long }))
  assert(clips.some(([a]) => a > 0.25 && a < long - 0.25), 'every change fell on the start of the walk: ' + JSON.stringify(clips))
  // How far the eyes turn is of each state: changed since the job, the figure from before turns as it did.
  const outer = async () => (await frames(), (await probe()).lookOuter)
  const eyes = await outer()
  await v((id) => window.__studio.avatar.api.patchGaze(id, 2).then(() => window.__studio.avatar.api.patchInfo(id, { version: '2' })), c.id)
  await refresh()
  await until((was) => window.__studio.avatar.late.probe().lookOuter > was * 1.9, eyes, 'the eyes of now turn twice as far')
  await until(() => window.__studio.avatar.lastJob().since.includes('gaze') && window.__studio.avatar.lastJob().can, null, 'the state from before, read again')
  await run('avatar.before', 'other')
  assert.equal(await outer(), eyes, 'the figure from before turns its eyes as far as the one of now')
  // Exported is the character as it is, and that is then on the stage.
  await run('avatar.exportKit')
  await frames()
  assert.deepEqual([await looking(), await outer()], [false, eyes * 2], 'an export while the state from before is on the stage')
  assert.equal(await v(() => document.querySelector('#studio [data-hook="avatar-frame-note"]').getAttribute('aria-live')), 'polite', 'Shift+Z tells a screen reader nothing')
  // Taken back: the figure from before is the character's, and there is nothing more to read.
  assert.equal(await run('avatar.takeBack', true), true)
  await until((url) => window.__studio.avatar.late.probe()?.url === url && window.__studio.avatar.lastJob().can, first, 'the figure taken back to')
  assert.deepEqual([(await probe()).figures, (await chosen()).place], [2, 'finished'])
  // In Rig, looked back at, the bones of both.
  await run('avatar.step', 'rig')
  await stands('rig')
  await run('avatar.before', 'other')
  await until((url) => window.__studio.avatar.late.probe()?.url === url, second.url, 'the figure after the job, in Rig')
  await frames()
  assert((await probe()).bonesShown > 20, 'no bones on the other figure')
  await run('avatar.step', 'finished')
  await stands('finished')
  say('vrm: two figures, the walk goes on, ten changes, ' + JSON.stringify(v0))

  // ---- a failed job ----
  await words('Tóc xanh')
  const bad = await ask('free')
  await agent('begin', bad.id)
  await agent('fail', bad.id, 'Hết giờ')
  await refresh()
  assert.equal((await notice()).off, false, 'a failed job cannot be taken back')
  assert.equal(await run('avatar.takeBack', true), true)
  await until(() => !window.__studio.avatar.state().request && window.__studio.avatar.lastJob().kept?.side === 'before', null, 'a failed job taken back, its error closed')

  // ---- copy ----
  const names = async () => (await st()).characters.map((c) => c.name)
  const listed = await names()
  await words('Áo trắng')
  const live = run('avatar.ask', 'free')
  await page.waitForSelector('[data-dialog="request"] [data-hook="request-keep"]', { timeout: 5000 })
  assert.equal(await v(() => document.querySelector('[data-dialog="request"] [data-hook="request-keep"]').getAttribute('aria-checked')), 'false', 'Giữ một bản sao trước is on at first')
  await page.click('[data-dialog="request"] [data-hook="request-keep"]')
  // The server refuses the first time; the copy is there already the second time.
  await v(() => {
    const api = window.__studio.avatar.api,
      real = api.requestJob
    window.__when = []
    const copy = api.duplicateCharacter
    api.duplicateCharacter = (...a) => (window.__when.push('copy'), copy.apply(api, a))
    api.requestJob = async (id, kind, o) => {
      if (!o?.preview) window.__when.push('ask ' + window.__studio.avatar.state().characters.length)
      if (!o?.preview && !window.__refused) throw (window.__refused = new Error('Không kết nối được'))
      return real.call(api, id, kind, o)
    }
  })
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await until(() => document.querySelector('[data-dialog="request"] [data-hook="request-error"]')?.checkVisibility(), null, 'the refusal')
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await live
  await until(() => window.__studio.avatar.state().request?.stage === 'copied', null, 'the request with a copy')
  report.copy = { order: await v(() => window.__when), name: (await names()).filter((n) => !listed.includes(n)) }
  assert.deepEqual(report.copy.order, ['copy', `ask ${listed.length + 1}`, `ask ${listed.length + 1}`], 'the copy is not in the list before the request')
  assert(report.copy.name.length === 1 && report.copy.name[0].startsWith('Nhân vật mẫu C, trước khi nhờ: '), 'the copy: ' + report.copy.name)
  assert.equal((await st()).request.characterId, c.id, 'the job went to the copy')
  assert.equal((await chosen()).id, c.id)
  await run('avatar.stop', true)
  say('copy: “' + report.copy.name + '” before the request, once')

  // ---- idle ----
  await v(() => document.querySelectorAll('[data-hook="toast"]').forEach((n) => n.remove()))
  assert.equal(await states(), null, 'a failed job that left the VRM as it was offers two states')
  await page.waitForTimeout(800)
  report.idle = await v(() => new Promise((done) => {
    let n = 0
    const o = new MutationObserver((l) => (n += l.length))
    for (const s of ['[data-ui="inspector"]', '[data-ui="avatar-frame"]']) o.observe(document.querySelector('#studio ' + s), { childList: true, subtree: true, characterData: true })
    setTimeout(() => (o.disconnect(), done(n)), 2000)
  }))
  assert.equal(report.idle, 0, 'an idle step writes')
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-avatar-last-job.json'), JSON.stringify(report, null, 2))
  say('passed ->', path.join(outDir, 'studio-avatar-last-job.json'))
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
