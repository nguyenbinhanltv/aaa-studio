// HU8 (docs/planning/humanoit.md): Xưởng nhân vật says what really happened. On harbour, on a build served by vite preview
// (headless, muted) with the project's real routes on a temporary AAA_HOME; the agent's side is asked over the same routes and
// its work is tests/lib/avatar-sample.mjs. Checks:
//   ends       nine kinds and five ends (finished, stopped while the agent works, taken back before it began, failed and
//              closed, closed after 30 minutes without a report): the line in the log, the message in another workspace and
//              the job the server keeps say the same, 45 cases; in Vietnamese one kind that moves on and one that stays;
//              ended by the user in the workshop, it is one message with the same words
//   gaps       a character deleted with a request the agent has not begun, or one that failed: the log names it and says how
//              the request ended, once, also after Ctrl+Z; four jobs that end while the page does not read (its tab is
//              hidden), three of them never seen, are each told in the order they ended; a page just opened tells none
//   same       two pictures are marked and one comes back as it was: the job completes, and the step, the log and the
//              agent's answer name that one; the line in the step goes with the next job
//   report     while the agent works the notice says when it last reported
//   warnings   three warnings of the checks are three rows in Rig, Biểu cảm, Chạy thử and Đã xong, in both languages; every
//              sentence the checks can write is known (read from their files); an unknown one stands as it is with its
//              language marked; without warnings there is no such part
//   look       while the agent works each step already passed opens, by the mouse and by the keys, and none ahead; whatever
//              is pressed, moved or typed there, nothing is sent, and no command that changes the character is on; an end that
//              comes while one looks back is said; no text of a step promises Ctrl+Z where it takes nothing back
//   words      Go back says that the work after the step cannot be brought back, and what keeps it; Delete is red in English too
//   a11y       axe (wcag2a/aa, 2.1, 2.2 aa) on the line of what came back the same, a passed step while the agent works, and
//              the warnings: 0 serious or critical
//   mock       the stand-in for the tests (?avatars=mock) knows the ends, what came back the same, the last report and warnings
// Writes <buildDir>/studio-avatar-ends.json.
//   node tests/studio-avatar-ends.mjs <buildDir>
import './lib/harbour.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import { freePort } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { buildDir, launch, still } from './lib/studio-page.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { registerImages } from '../pipelines/avatar/register-images.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import * as sample from './lib/avatar-sample.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const outDir = buildDir('node tests/studio-avatar-ends.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-ends]', ...a)
const report = {}
const KINDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/avatar-workflow.json'), 'utf8')).kinds
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const JAPANESE = /[぀-ヿ㐀-鿿]/

// demo-url.mjs gave this process a temporary AAA_HOME: the preview server keeps the project's characters there.
const store = path.join(process.env.AAA_HOME, 'projects', installed, 'avatars')
const folderOf = (id) => path.join(store, id)
const REQUEST = path.join(store, 'request.json')
const lastEnded = () => JSON.parse(fs.readFileSync(REQUEST, 'utf8')).ended[0]
/** The agent's last report is this old (the store reads request.json again). */
function age(minutes) {
  const s = JSON.parse(fs.readFileSync(REQUEST, 'utf8'))
  s.current.seenAt = new Date(Date.now() - minutes * 60000).toISOString()
  fs.writeFileSync(REQUEST, JSON.stringify(s, null, 2))
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const http = async (method, route, body) => {
  const raw = body instanceof Uint8Array
  const r = await fetch(`${base}studio-api/v1/projects/${installed}/avatars${route}`, { method, headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) }, body: raw ? body : body && JSON.stringify(body) })
  return { status: r.status, json: await r.json() }
}
/** One that must go well. */
const does = async (...a) => {
  const r = await http(...a)
  assert.ok(r.status < 300, `${a[0]} ${a[1]}: ${r.status} ${JSON.stringify(r.json)}`)
  return r.json
}
const act = (r, what) => does('POST', `/requests/${r}/${what}`, {})
const asked = async (characterId, kind, input) => (await does('POST', '/requests', { characterId, kind, input })).request.id

/** A character that has everything each kind asks for, at `step`. */
async function made(name, step, finished = false) {
  const id = (await does('POST', '', { name })).id, folder = folderOf(id)
  await does('PUT', `/${id}/early/source`, new Uint8Array(sample.png(16, 24, 0x70)))
  await registerImages(folder, { images: ['head', 'body'].flatMap((part) => ['front', 'left', 'right', 'back'].map((view) => drawing(`${part}-${view}`, 0x40))) })
  for (const work of [sample.models, sample.materials]) await updateCharacter(folder, (p, f) => void work(p, f))
  await updateCharacter(folder, (p, f) => sample.rig(p, f, sampleVRM({ name, expressions: false })))
  await updateCharacter(folder, (p, f) => void sample.expressions(p, f, sampleVRM({ name })))
  await updateCharacter(folder, (p) => void (p.app = { ...p.app, step, finished }))
  return id
}
const drawing = (key, grey) => ({ key, filename: key + '.png', bytes: new Uint8Array(sample.png(16, 16, grey)), prompt: key })
const MARKS = { seq: 2, items: [{ id: 'n1', key: 'head-front', type: 'pin', color: '#ff5a5f', points: [[500, 500]], note: 'x' }, { id: 'n2', key: 'body-back', type: 'whole', color: '#ff8a4c', points: [], note: '' }] }

// What each end is, in the words of the page.
const SAYS = {
  en: { finished: /^The agent is done: /, stopped: /^Stopped: .+as it was before the agent started/, withdrawn: /^The request is withdrawn: .+had not begun/, failed: /^The job ended with an error: .+keeps what the agent has saved/, expired: /^Closed as overdue: .+keeps what the agent has saved/ },
  vi: { finished: /^Agent đã xong: /, stopped: /^Đã dừng: .+như trước khi agent bắt đầu/, withdrawn: /^Đã rút lời nhờ: .+chưa bắt đầu/, failed: /^Việc kết thúc vì lỗi: .+giữ những gì agent đã lưu/, expired: /^Đã đóng việc quá hạn: .+giữ những gì agent đã lưu/ },
}
const ENDS = {
  withdrawn: async (r) => act(r, 'cancel'),
  stopped: async (r) => act(r, 'cancel'),
  failed: async (r, refresh) => (await act(r, 'fail'), await refresh(), await act(r, 'dismiss')),
  expired: async (r, refresh) => (age(31), await refresh(), await act(r, 'close')),
  finished: async (r) => act(r, 'complete'),
}

const browser = await launch()
const errors = []
/** The Studio in a language, on the real routes or on the stand-in, with what a test asks of it. */
async function open(studioLang, query = '') {
  const context = await browser.newContext({ studioLang, viewport: { width: 1366, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  // Every message, kept (they leave after some seconds).
  await page.addInitScript(() => {
    window.__toasts = []
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('[data-hook="toast"]')) window.__toasts.push(n.querySelector('span').textContent)
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto(demoURL(base + '?ws=animation' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const refresh = async () => {
    await v(() => window.__studio.avatar.refresh())
    await frames()
  }
  const go = async (id) => {
    await run('ui.show', 'ws:charakuru')
    await refresh()
    await v(() => window.__studio.ui.show('tab:step'))
    if (id) await run('avatar.pick', id)
    await frames()
  }
  const toasts = () => v(() => window.__toasts)
  /** The tab of the page is put behind another one, or comes back: as in a browser it draws no frame meanwhile. */
  const hidden = (on) =>
    v((on) => {
      const kept = (window.__frames ??= { ask: window.requestAnimationFrame, wait: [] })
      window.requestAnimationFrame = on ? (f) => kept.wait.push(f) : kept.ask
      if (!on) for (const f of kept.wait.splice(0)) requestAnimationFrame(f)
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') })
      document.dispatchEvent(new Event('visibilitychange'))
    }, on)
  const alert = async () => {
    await page.waitForSelector('[role="alertdialog"]', { timeout: 5000 })
    return v(() => {
      const d = document.querySelector('[role="alertdialog"]')
      return { text: d.textContent, buttons: Object.fromEntries([...d.querySelectorAll('[data-hook="dialog-footer"] button')].map((b) => [b.textContent, b.dataset.variant])) }
    })
  }
  const press = async (words) => {
    await page.click(`[role="alertdialog"] [data-hook="dialog-footer"] button:text-is("${words}")`)
    await page.waitForSelector('[role="alertdialog"]', { state: 'detached', timeout: 5000 })
  }
  await v(() => window.__studio.ui.show('panel:inspector'))
  await page.addScriptTag({ path: AXE })
  const axe = async (label) => {
    await still(page)
    const found = await v(async () => {
      const out = await window.axe.run(document.querySelector('#studio'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
      return out.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => ({ id: x.id, nodes: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
    })
    ;(report.axe ??= {})[label] = found
    assert.deepEqual(found, [], `axe on ${label}: ` + JSON.stringify(found))
  }
  return { page, v, run, st, frames, refresh, go, toasts, hidden, alert, press, axe, close: () => context.close() }
}
/** The step's line about what the last job left as it was, or null. */
const sameLine = (w) => w.v(() => [...document.querySelectorAll('#studio [data-hook="avatar-same"]')].find((n) => n.checkVisibility())?.textContent ?? null)
const warned = (w) => w.v(() => [...document.querySelectorAll('#studio [data-late="checks"] li')].filter((n) => n.checkVisibility()).map((n) => ({ text: n.textContent, lang: (n.matches('[lang]') ? n : n.querySelector('[lang]'))?.lang ?? null })))
const LATE = ['rig', 'expressions', 'review', 'finished']
/** What the step says about taking a change back. */
const undoes = (w) => w.v(() => [...document.querySelectorAll('#studio [data-hook="avatar-pane"] p, #studio [data-ui="avatar-frame"] p')].filter((n) => n.checkVisibility() && /undo|⌘Z|Ctrl\+Z/.test(n.textContent)).map((n) => n.textContent))

try {
  const A = await made('Aster', 'images'), F = await made('Fern', 'review', true)

  // ---- ends: the log, the message in another workspace and the job the server keeps
  for (const [lang, kinds] of [['en', KINDS], ['vi', KINDS.filter((k) => ['images', 'free'].includes(k.kind))]]) {
    const w = await open(lang)
    await w.go()
    await w.run('ui.show', 'ws:animation')
    // Leaving the workshop gives up the read under way, a frame later.
    await w.frames()
    const differ = []
    let cases = 0
    for (const { kind } of kinds)
      for (const [end, finish] of Object.entries(ENDS)) {
        const r = await asked(A, kind)
        await w.refresh()
        if (end !== 'withdrawn') await act(r, 'begin'), await w.refresh()
        await finish(r, w.refresh)
        await w.refresh()
        const kept = lastEnded(), [log, ...earlier] = (await w.st()).log, said = (await w.toasts()).at(-1)
        // The job by its name, as the line that said it was copied has it.
        const title = earlier.find((l) => l.endsWith(' (Aster)'))?.match(/: (.+) \(Aster\)$/)[1]
        cases++
        if (kept.id !== r || kept.end !== end || log !== said || !SAYS[lang][kept.end].test(log) || !log.includes(`: ${title} (Aster)`)) differ.push({ kind, end, kept: kept.end, log, said })
      }
    report[`ends ${lang}`] = { cases, differ: differ.slice(0, 6) }
    assert.deepEqual(differ, [], `${differ.length} of ${cases} ends are told otherwise (${lang}), such as ${JSON.stringify(differ[0])}`)
    say(`ends (${lang}): ${cases} cases, the log, the message and the saved job say the same`)
    await w.close()
  }

  // ---- gaps: a page just opened tells nothing; four jobs end while it does not read
  for (const lang of ['en', 'vi']) {
    const w = await open(lang)
    await w.go()
    assert.deepEqual((await w.st()).log, [], 'a page just opened tells what ended before it')
    await w.run('ui.show', 'ws:animation')
    await w.frames()
    const saved = () => JSON.parse(fs.readFileSync(REQUEST, 'utf8')).ended
    let r = await asked(A, 'images')
    await act(r, 'begin'), await w.refresh()
    const was = { log: (await w.st()).log.length, said: (await w.toasts()).length }
    await w.hidden(true)
    // A read that was under way.
    await w.page.waitForTimeout(500)
    await act(r, 'complete')
    await act((r = await asked(A, 'models')), 'begin'), await act(r, 'cancel')
    for (const _ of [1, 2]) await act(await asked(A, 'models'), 'cancel')
    await w.hidden(false)
    await w.refresh()
    const lines = (await w.st()).log.slice(0, -was.log).reverse(), messages = (await w.toasts()).slice(was.said), four = saved().slice(0, 4).reverse().map((e) => e.end)
    report[`gap ${lang}`] = { four, lines }
    assert.deepEqual(four, ['finished', 'stopped', 'withdrawn', 'withdrawn'])
    assert.ok(lines.length === 4 && four.every((end, i) => SAYS[lang][end].test(lines[i])), `jobs that ended unread (${lang}): ` + JSON.stringify(lines))
    assert.deepEqual(messages, lines, `the messages of jobs that ended unread (${lang})`)
    // Two lines with the same words at the same second are two lines, also after the next one.
    await act(await asked(A, 'models'), 'cancel'), await w.refresh()
    await asked(A, 'models'), await w.refresh()
    await w.run('ui.show', 'ws:charakuru')
    assert.equal(await w.run('avatar.stop'), true)
    await w.frames()
    assert.deepEqual(await w.v(() => [...document.querySelectorAll('#studio [data-hook="log-none"] ~ ol li')].map((li) => li.textContent.slice(li.querySelector('time').textContent.length + 1))), (await w.st()).log, `the log on the page (${lang})`)

    // ---- gaps: the character is deleted with its request
    for (const [end, before] of [['withdrawn', async () => {}], ['failed', async (r) => (await act(r, 'begin'), await act(r, 'fail'))]]) {
      const D = await made('Dill', 'images')
      await w.go(D)
      await before(await asked(D, 'models'))
      await w.refresh()
      const from = (await w.st()).log.length
      assert.equal(await w.run('avatar.delete', true), true)
      const told = async () => (await w.st()).log.slice(0, -from).filter((l) => !/^(Deleted|Brought|Đã xóa|Đã lấy lại) /.test(l))
      const log = await told()
      report[`deleted ${lang} ${end}`] = log
      assert.deepEqual([saved()[0].characterId, saved()[0].end], [D, end])
      assert.ok(log.length === 1 && SAYS[lang][end].test(log[0]) && log[0].includes(' (Dill)') && !log[0].includes(D), `deleted with a request that ${end} (${lang}): ` + JSON.stringify(log))
      await w.v(() => document.activeElement?.blur())
      await w.page.keyboard.press('ControlOrMeta+z')
      await w.page.waitForFunction((id) => window.__studio.avatar.state().characters.some((c) => c.id === id), D, { timeout: 10000 })
      await w.refresh()
      assert.deepEqual(await told(), log, 'told again when the character is back')
      assert.equal(await w.run('avatar.delete', true), true)
      assert.deepEqual(await told(), log, 'told again when it goes once more')
    }
    // Deleted in another window: this page cannot know how the request ended, and says no more than it knows.
    const E = await made('Dill', 'images')
    await w.go(E)
    await asked(E, 'models'), await w.refresh()
    await does('DELETE', '/' + E), await w.refresh()
    assert.match((await w.st()).log[0], lang === 'en' ? /^The job has ended: .+ \(Dill\)\.$/ : /^Việc đã kết thúc: .+ \(Dill\)\.$/)
    say(`gaps (${lang}): ` + JSON.stringify(report[`gap ${lang}`].lines))
    await w.close()
  }
  await updateCharacter(folderOf(A), (p) => void (p.app = { ...p.app, step: 'images', finished: false }))

  const w = await open('en')
  await w.go(A)

  // ---- ended by the user in the workshop: one message, the words of the log
  const one = async (what, args) => {
    const before = (await w.toasts()).length
    assert.equal(await w.run(what, args), true, what)
    await w.refresh()
    return { new: (await w.toasts()).slice(before), log: (await w.st()).log[0] }
  }
  await asked(A, 'models')
  await w.refresh()
  let told = await one('avatar.stop')
  assert.deepEqual([told.new, SAYS.en.withdrawn.test(told.log)], [[told.log], true], 'withdrawn here: ' + JSON.stringify(told))
  let r = await asked(A, 'models')
  await act(r, 'begin')
  await w.refresh()
  // ---- report: how long ago the agent spoke, while it works
  const notice = () => w.v(() => [...document.querySelectorAll('#studio [data-hook="avatar-pane"] [data-notice]')].find((n) => n.checkVisibility())?.textContent ?? '')
  assert.match(await notice(), /Last report just now/)
  age(4)
  await w.refresh()
  assert.match(await notice(), /Last report 4 min ago/)
  age(31)
  await w.refresh()
  told = await one('avatar.closeRequest', true)
  assert.deepEqual([told.new, SAYS.en.expired.test(told.log)], [[told.log], true], 'closed here: ' + JSON.stringify(told))
  say('ended here: one message with the words of the log; the last report is told in minutes')

  // ---- same: two pictures marked, one comes back as it was
  await does('PATCH', `/${A}/early`, { marks: MARKS })
  await w.refresh()
  assert.equal(await sameLine(w), null)
  r = await asked(A, 'image-fix')
  await act(r, 'begin')
  await w.refresh()
  await registerImages(folderOf(A), { images: [drawing('head-front', 0x90), drawing('body-back', 0x40)] })
  const answer = await act(r, 'complete')
  await w.refresh()
  const line = await sameLine(w), logged = (await w.st()).log[0]
  report.same = { answer, line, logged }
  assert.deepEqual(answer.same, ['body-back'], 'the agent\'s answer')
  for (const [where, words] of [['the step', line], ['the log', logged]]) assert.ok(words?.includes('Body · back') && !words.includes('Head'), `${where} does not name the one picture: ${words}`)
  await w.axe('what came back the same')
  await w.run('avatar.step', 'source')
  await w.frames()
  assert.equal(await sameLine(w), null, 'another step says it too')
  await w.run('avatar.step', 'images')
  r = await asked(A, 'models')
  await w.refresh()
  assert.equal(await sameLine(w), null, 'the line stays while the next job waits')
  await act(r, 'cancel')
  await w.refresh()
  assert.equal(await sameLine(w), null, 'the line comes back after another job')
  say('same: ' + line)

  // ---- look: the steps already passed, while the agent works
  await does('PATCH', `/${F}/early`, { marks: MARKS })
  r = await asked(F, 'free')
  await act(r, 'begin')
  await w.go(F)
  assert.ok((await w.st()).locked)
  const sent = []
  w.page.on('request', (q) => q.method() !== 'GET' && sent.push(`${q.method()} ${new URL(q.url()).pathname}`))
  const CHANGES = ['avatar.rename', 'avatar.delete', 'avatar.ask', 'avatar.remake', 'avatar.review', 'avatar.finish', 'avatar.sourcePick', 'avatar.meshSource', 'avatar.meshFile', 'avatar.meshTurn', 'avatar.toMeshes', 'avatar.markTool', 'avatar.markDelete', 'avatar.marksClear', 'avatar.whole', 'avatar.propSet', 'avatar.propReset', 'avatar.guideSet', 'avatar.guideReset', 'avatar.gazeRange', 'avatar.motionAdd']
  report.look = {}
  for (const step of ['source', 'images', 'candidates', 'proportion', 'rig', 'expressions', 'review']) {
    await w.page.click(`#studio [data-ui="avatar-steps"] [data-step="${step}"]`, { timeout: 3000 }).catch(() => assert.fail(`${step} does not open while the agent works`))
    await w.frames()
    assert.equal((await w.st()).viewing, step, `${step} does not open while the agent works`)
    if (LATE.includes(step)) await w.page.waitForFunction(() => window.__studio.avatar.late.state().facts, null, { timeout: 20000 })
    else await w.page.waitForFunction(() => window.__studio.avatar.early.state().loaded, null, { timeout: 10000 }).catch(() => {})
    await w.page.waitForTimeout(300)
    const on = await w.v((ids) => window.__studio.commands.list().filter((c) => ids.includes(c.id) && c.enabled).map((c) => c.id), CHANGES)
    assert.deepEqual(on, [], `${step}: commands that change the character are on`)
    assert.deepEqual(await undoes(w), [], `${step}: Ctrl+Z is promised while the agent works`)
    // Everything that can be pressed, moved or typed into, but the steps themselves and the agent's Stop.
    const poked = await w.v(() => {
      const seen = [...document.querySelectorAll('#studio [data-hook="avatar-pane"], #studio [data-ui="avatar-frame"], #studio [data-ui="avatar-sheet"]')].flatMap((box) => [...box.querySelectorAll('button, input, textarea, select')])
      const parts = [...new Set(seen)].filter((n) => n.checkVisibility() && !n.disabled && !n.closest('fieldset:disabled') && !['avatar.stop', 'avatar.step'].includes(n.dataset.cmd) && n.type !== 'file')
      for (const n of parts) {
        if (n.matches('button')) n.click()
        else if (n.type === 'checkbox' || n.type === 'radio') n.click()
        else if (!n.readOnly) {
          n.value = n.type === 'range' || n.type === 'number' ? n.max || '1' : n.matches('select') ? n.options[n.options.length - 1].value : 'typed'
          for (const e of ['input', 'change']) n.dispatchEvent(new Event(e, { bubbles: true }))
        }
      }
      return parts.length
    })
    // A mark drawn on the picture, a drop, and what waits to be saved (marks after 0.4 s, their pictures after 0.9 s).
    const sheet = await w.v(() => {
      const b = [...document.querySelectorAll('#studio [data-ui="avatar-sheet"] img, canvas[data-hook="view"]')].find((n) => n.checkVisibility())?.getBoundingClientRect()
      return b && [b.x + b.width / 2, b.y + b.height / 2]
    })
    if (sheet) {
      await w.page.mouse.move(...sheet)
      await w.page.mouse.down()
      await w.page.mouse.move(sheet[0] + 40, sheet[1] + 30, { steps: 3 })
      await w.page.mouse.up()
    }
    await w.page.waitForTimeout(1200)
    await w.page.keyboard.press('Escape')
    await w.run('avatar.step', step)
    report.look[step] = poked
    assert.deepEqual(sent, [], `${step}: a control sends a change while the agent works`)
  }
  assert.equal((await http('PATCH', `/${F}/early`, { features: 'x' })).json.error.code, 'locked')
  await w.axe('a passed step while the agent works')
  await w.v(() => document.activeElement?.blur())
  await w.page.keyboard.press('Shift+ArrowLeft')
  await w.frames()
  assert.equal((await w.st()).viewing, 'expressions', 'Shift+Left')
  // The agent is done while one looks back: that is said here too, for the step on view says nothing of it.
  const before = (await w.toasts()).length
  await updateCharacter(folderOf(F), (p, f) => void sample.expressions(p, f, sampleVRM({ name: 'Fern 2' })))
  await act(r, 'complete')
  await w.refresh()
  assert.match((await w.toasts()).slice(before).join(), SAYS.en.finished)
  // Nor without an agent, at a step one looks back at; at the step the character is at, Ctrl+Z takes back what is changed.
  for (const [step, at] of [['source', 'characters at most.'], ['expressions', 'Written into the VRM on export.']]) {
    await updateCharacter(folderOf(F), (p) => void (p.app = { ...p.app, step: 'review', finished: true }))
    await w.refresh()
    await w.run('avatar.step', step)
    await w.page.waitForFunction((words) => [...document.querySelectorAll('#studio [data-hook="avatar-pane"] p')].some((n) => n.checkVisibility() && n.textContent.includes(words)), at, { timeout: 20000 })
    assert.deepEqual(await undoes(w), [], `${step}: Ctrl+Z is promised at a past step`)
    await updateCharacter(folderOf(F), (p) => void (p.app = { ...p.app, step, finished: false }))
    await w.refresh()
    const now = await undoes(w)
    assert.equal(now.length, 1, `${step}, the step now: ` + JSON.stringify(now))
  }
  await updateCharacter(folderOf(F), (p) => void (p.app = { ...p.app, step: 'review', finished: true }))
  await w.refresh()
  // None ahead.
  r = await asked(A, 'models')
  await act(r, 'begin')
  await w.go(A)
  assert.deepEqual(await w.v(() => [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')].filter((b) => !b.disabled).map((b) => b.dataset.step)), ['source', 'images'])
  await act(r, 'cancel')
  say('look: seven passed steps open while the agent works, ' + JSON.stringify(report.look) + ' controls tried, nothing sent')

  // ---- words: Go back, Delete
  await w.go(F)
  await w.run('avatar.step', 'images')
  await w.frames()
  report.words = {}
  let asking = w.run('avatar.remake')
  let box = await w.alert()
  report.words.back = box
  assert.ok(/cannot be brought back/.test(box.text) && !/restore|earlier version is kept/i.test(box.text) && box.buttons['Go back on a copy'], 'Go back promises what is not there: ' + JSON.stringify(box))
  await w.press('Cancel')
  await asking
  const foot = await w.v(() => document.querySelector('#studio [data-why="step-action"]')?.textContent)
  assert.ok(foot && !/earlier version is kept|restore/i.test(foot), 'the line under Go back: ' + foot)
  asking = w.run('avatar.delete')
  box = await w.alert()
  assert.equal(box.buttons.Delete, 'destructive', 'Delete is not red in English: ' + JSON.stringify(box.buttons))
  await w.press('Cancel')
  await asking
  await w.close()
  say('words: ' + report.words.back.text)

  // ---- warnings: in both languages, in the four late steps
  const three = ['Skirt: 揺らすか固定するかの確認がありません。', '揺れものの動き: Hair_A: 揺れが発散しています。', '表情の検査: Expression has no runtime response: blink']
  const warn = (warnings) => updateCharacter(folderOf(F), (p) => void (p.springVerification = { ...p.springVerification, warnings }))
  // Every sentence the checks can write, from their files: a new one there needs its words here.
  const sentences = (file, prefix = '') => [...fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/throw Error\((`[^`]+`|'[^']+'(?:\+\w+)?(?:\+'[^']*'\+\w+\+'[^']*')?)\)/g)].map(([, s]) => prefix + s.replace(/\$\{[^}]+\}|'\+\w+\+'|'\+\w+/g, 'Part_7').replace(/^[`']|[`']$/g, ''))
  const all = [
    ...sentences('packages/avatar/spring-physics.mjs').flatMap((s) => [s, '揺れものの動き: ' + s]),
    ...sentences('pipelines/avatar/verify-vrm-expressions.mjs', '表情の検査: '),
    ...sentences('pipelines/avatar/verify-gaze.mjs', '視線の検査: '),
  ]
  assert.ok(all.length > 60 && all.some((s) => s.includes('Part_7: 物理ON/OFF')) && all.some((s) => /Nonlinear intermediate response: Part_7 \(error Part_7\)/.test(s)), 'the sentences of the checks were not found: ' + all.length + ' ' + JSON.stringify(all.slice(-14)))
  for (const lang of ['en', 'vi']) {
    const w = await open(lang)
    const rows = {}
    await warn([])
    await w.go(F)
    const seen = async (count) => {
      await w.refresh()
      // The list refresh starts a separate read of the selected character's checks.
      await w.page.waitForFunction((n) => [...document.querySelectorAll('#studio [data-late="checks"] li')].filter((row) => row.checkVisibility()).length === n, count, { timeout: 5000 })
      return warned(w)
    }
    assert.deepEqual(await seen(0), [], 'a part about warnings without one')
    await warn(three)
    for (const step of LATE) {
      await w.run('avatar.step', step)
      await w.page.waitForFunction(() => window.__studio.avatar.late.state().facts, null, { timeout: 20000 })
      const got = (rows[step] = (await seen(three.length)).map((r) => r.text))
      assert.ok(got.length === 3 && !JAPANESE.test(got.join()) && ['Skirt', 'Hair_A'].every((name) => got.join().includes(name)), `${step} (${lang}): ${JSON.stringify(got)}`)
    }
    assert.deepEqual(new Set(LATE.map((s) => rows[s].join())).size, 1)
    await warn(all)
    const known = await seen(all.length)
    const left = known.filter((r) => r.lang || JAPANESE.test(r.text))
    assert.ok(known.length === all.length && !left.length, `${lang}: ${left.length} of ${known.length} known sentences have no words: ${JSON.stringify(left.slice(0, 5))}`)
    await warn(['揺れものの動き: 新しい注意です。', '表情の検査: Something new'])
    const unknown = await seen(2)
    assert.ok(unknown[0].text.includes('新しい注意です。') && unknown[0].lang === 'ja' && unknown[1].text.includes('Something new') && unknown[1].lang === 'en', 'an unknown warning: ' + JSON.stringify(unknown))
    await w.axe(`warnings, ${lang}`)
    report[`warnings ${lang}`] = { rows: rows.rig, unknown, known: known.length }
    say(`warnings (${lang}): ` + rows.rig.join(' | '))
    await warn([])
    await w.close()
  }

  // ---- the stand-in of the tests
  const m = await open('en', '&avatars=mock')
  await m.go()
  const agent = (what, ...a) => m.v(([w, a]) => window.__studio.avatar.agent[w](...a), [what, a])
  const api = (what, ...a) => m.v(([w, a]) => window.__studio.avatar.api[w](...a), [what, a])
  const chars = (await m.st()).characters, first = chars.find((c) => c.place === 'source').id, late = chars.find((c) => c.place === 'finished').id
  const mocked = {}
  for (const [end, how] of Object.entries({ withdrawn: (r) => api('cancelJob', r), stopped: (r) => api('cancelJob', r), failed: async (r) => (await agent('fail', r, 'x'), await m.refresh(), await api('dismissFailure', r)), expired: async (r) => (await agent('idle', r), await m.refresh(), await api('closeRequest', r)), finished: (r) => agent('complete', r) })) {
    const r = (await api('requestJob', first, 'images')).request.id
    await m.refresh()
    if (end !== 'withdrawn') await agent('begin', r)
    await m.refresh()
    await how(r)
    await m.refresh()
    const kept = (await api('listCharacters')).find((c) => c.id === first).ended[0], log = (await m.st()).log[0]
    mocked[end] = log
    assert.ok(kept.id === r && kept.kind === 'images' && kept.end === end && SAYS.en[end].test(log), `the stand-in, ${end}: ${JSON.stringify({ kept, log })}`)
  }
  await m.run('avatar.pick', first)
  await api('patchEarly', first, { marks: MARKS })
  const fix = (await api('requestJob', first, 'image-fix')).request.id
  await agent('begin', fix)
  await agent('idle', fix, 4)
  await m.refresh()
  assert.match(await m.v(() => [...document.querySelectorAll('#studio [data-hook="avatar-pane"] [data-notice]')].find((n) => n.checkVisibility())?.textContent), /Last report 4 min ago/)
  assert.deepEqual((await agent('complete', fix, ['body-back'])).same, ['body-back'])
  await m.refresh()
  assert.match(await sameLine(m), /Body · back/)
  await agent('warn', late, three)
  await m.go(late)
  await m.page.waitForFunction(() => document.querySelectorAll('#studio [data-late="checks"] li').length === 3, null, { timeout: 10000 })
  await m.close()
  say('mock: the ends, what came back the same, the last report and warnings')

  assert.deepEqual(errors, [])
  fs.writeFileSync(path.join(outDir, 'studio-avatar-ends.json'), JSON.stringify(report, null, 1))
  say('OK')
} finally {
  await browser.close()
  await server.close()
}
