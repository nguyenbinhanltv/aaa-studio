// U4.5, project lifecycle v2: what closing would lose is asked or kept, a second window is told at once, and a save
// joins what two windows changed (apps/studio/project/session.ts, rebase.ts, windows.ts, conflicts.ts, errors.ts).
//   node tests/project-windows.mjs <buildDir> [close|windows|outside|agents|placed|errors|files|editor|saves]
// On harbour (tests/lib/harbour.mjs). Port 14277, a temporary AAA_HOME, headless Chrome with --mute-audio, every request off the machine refused. The two
// windows are two pages of one browser context, so they share localStorage and the BroadcastChannel as two real windows
// do; "another browser" is a save sent straight to the store.
//   close    opening and closing asks nothing; with a changed view Đóng dự án names it and keeps the page; Hủy, Lưu and
//            Bỏ thay đổi do what they say; a tab closed with a changed view offers it back; an unsaved preset is still
//            there after a reload and goes only by Bỏ thay đổi; a level moved in the Thư viện SFX and an effect
//            changed in the Thư viện VFX are named and saved
//   windows  the other window is told within a second of the save and has the new document; a clean panel shows it, an
//            edited one keeps its edits; different fields are joined, one field changed twice is asked by name, Hủy
//            keeps the edits, each side can be kept, axe-core finds nothing in either theme; the same from another browser while the store's own
//            line is down; a reset waits for a second look; a disposed session holds no channel
//   outside  a save by a program is told in every window within two seconds, with its name, without a reload; the document is
//            the new one, a view and an edit not saved stay; one window of the browser has the line to the store and the next
//            takes it over; the history says who saved; the same with the local API running
//   agents   the switch in Tài nguyên lets agents edit; what one changes is told in every window in words, with an Undo that
//            puts it back, and stands in the panel's list with the same; unsaved work stays through both; what was changed
//            again since has no Undo; switched off, the agent is refused; axe-core finds nothing in either theme
//   placed   an effect placed at a frame of a clip, moved, undone and saved: another browser that opens the project shows it
//            from that frame, on that clip only; one taken out in one browser leaves the other after the save; an effect's
//            own colours follow too; a project saved before there were any opens as it was, and shows none
//   errors   each refusal of the store is said in its own words, never as a code or as a lost connection
//   files    five files chosen at once, three of them no model it can open: those are left out by name with why, the others and the note
//            are saved and shown; a file left out alone still saves the edits, and keeps the panel open when it was closing.
//            A project with no model says how to add one, with the focus on it: chosen from there, the focus goes to Lưu
//            and stays there after the save; the last model deleted, it says so again
//   editor   a project made in the Studio (data only, in the same shell since U4.8): the same notice, the same question
//            on closing
//   saves    HU14: every save stands under Sao lưu và khôi phục with when it was, whose and what it was, asked for only when that
//            is opened and 50 at a time; one says what differs from now, and which of its models is gone for good; brought back
//            it makes a new save, and all the others are still there; one that was cleared away says so; by the keys alone from
//            Ctrl+K; axe-core finds nothing in either theme
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { clipGlb } from './lib/clip-glb.mjs'
import { launch, buildDir, still } from './lib/studio-page.mjs'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const outDir = buildDir('node tests/project-windows.mjs <buildDir> [close|windows|outside|agents|placed|errors|files|editor|saves]', true)
const parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
using tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-windows-'))
process.env.AAA_HOME = join(tmp.path, 'store')
process.env.STUDIO_NOTES_DIR = join(tmp.path, 'notes')
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14277, strictPort: true } })
const base = server.resolvedUrls.local[0]
const home = base + '?project=harbour'
const say = (...a) => console.log('[project-windows]', ...a)
const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
const editor = base + '__studio/projects/harbour/editor'
/** The store as another browser or a tool on this machine sees it. */
const stored = async () => (await fetch(editor, { headers })).json()
async function saveElsewhere(change, by) {
  const doc = await stored()
  const { cues, presets, shaders, prism, ...state } = doc.state
  change(state)
  const res = await fetch(editor, { method: 'POST', headers: { ...headers, ...(by && { 'X-Studio-By': encodeURIComponent(by) }) }, body: JSON.stringify({ action: 'save', base: doc.revision, state }) })
  assert.equal(res.status, 200, await res.clone().text())
  return res.json()
}
let browser
try {
  browser = await launch()
  const leaks = [], errors = []
  const context = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    await ctx.route('**/*', (route) => {
      const url = route.request().url()
      if (!url.startsWith(base) && /^https?:/.test(url)) return leaks.push(url), route.abort()
      return route.continue()
    })
    // The channels a page holds open.
    await ctx.addInitScript(() => {
      window.channels = new Set()
      window.BroadcastChannel = class extends BroadcastChannel {
        constructor(name) {
          super(name)
          window.channels.add(this)
        }
        close() {
          super.close()
          window.channels.delete(this)
        }
      }
      // And its lines to the store.
      window.lines = new Set()
      window.EventSource = class extends EventSource {
        constructor(url) {
          super(url)
          window.lines.add(this)
        }
        close() {
          super.close()
          window.lines.delete(this)
        }
      }
    })
    return ctx
  }
  const page = async (ctx, url = home) => {
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await open(p, url)
    return p
  }
  const open = async (p, url = home) => {
    await p.goto(url)
    await p.waitForFunction(() => !!window.__studio?.ready, null, { timeout: 120000 })
    await p.evaluate(() => window.__studio.ready)
  }
  const el = (p, name) => p.locator(`[data-dialog="project"] [data-${name}]`)
  const status = (p) => el(p, 'status').textContent()
  const check = async (p, text) => {
    try {
      await p.waitForFunction((t) => document.querySelector('[data-dialog="project"] [data-status]')?.textContent.includes(t), text, { timeout: 15000 })
    } catch {
      throw Error(`"${text}" expected, got "${await status(p)}" ${errors.join(', ')}`)
    }
  }
  const panel = async (p) => {
    await p.click('[data-cmd="project.edit"]')
    await el(p, 'note').waitFor({ timeout: 15000 })
  }
  const save = async (p) => {
    await el(p, 'save').click()
    await check(p, 'Đã lưu')
  }
  const item = (p) => p.evaluate(() => window.__studio.state().item)
  const choose = (p, id) => p.evaluate((id) => window.__studio.choose(id), id)
  const toasts = (p) => p.locator('[data-ui="toasts"] > *')
  const told = async (p, text) => {
    const at = toasts(p).filter({ hasText: text })
    await at.first().waitFor({ timeout: 5000 }).catch(async () => {
      throw Error(`message "${text}" expected, got ${JSON.stringify(await toasts(p).allInnerTexts())}`)
    })
    return at.first()
  }

  if (wants('close')) {
    const ctx = await context()
    const p = await page(ctx)
    const first = await item(p)
    // Nothing changed: watching the idle clip play is no work. A project never saved asks nothing either.
    await p.waitForTimeout(1500)
    await panel(p)
    await check(p, 'Sẵn sàng')
    await el(p, 'home').click()
    await p.waitForURL(base + 'studio')
    say('a project opened and closed asks nothing')

    // A changed view: named, and the page stays until it is answered.
    await open(p)
    const other = first === 'crane' ? 'keeper' : 'crane'
    await choose(p, other)
    await panel(p)
    await check(p, 'Chưa lưu: Góc nhìn')
    await el(p, 'home').click()
    await check(p, 'Bạn có thay đổi chưa lưu: Góc nhìn.')
    assert.equal(new URL(p.url()).searchParams.get('project'), 'harbour', 'the page waits for the answer')
    await el(p, 'cancel').click()
    assert.ok(await el(p, 'note').isVisible())
    // Closing the panel alone loses nothing of the Studio's, so it does not ask.
    await el(p, 'done').click()
    await p.locator('[data-dialog="project"]').waitFor({ state: 'detached' })
    await panel(p)
    await el(p, 'home').click()
    await el(p, 'save').click()
    await p.waitForURL(base + 'studio')
    assert.equal(JSON.parse((await stored()).state.view).item, other, 'Lưu keeps the view, then closes')
    await open(p)
    assert.equal(await item(p), other, 'the project opens on the saved view')
    await panel(p)
    await el(p, 'home').click()
    await p.waitForURL(base + 'studio')
    say('a changed view is asked about; saved, the project opens on it and closes without a question')

    // Turned away from: the view goes, and nothing is offered afterwards.
    await open(p)
    await choose(p, first)
    await panel(p)
    await el(p, 'home').click()
    await check(p, 'Góc nhìn')
    await el(p, 'discard').click()
    await p.waitForURL(base + 'studio')
    await open(p)
    assert.equal(await item(p), other)
    assert.equal(await toasts(p).filter({ hasText: 'Lần trước' }).count(), 0, 'what was given up is not offered back')

    // The camera is part of the view: dragged with the mouse, then the tab goes with no question at all.
    const box = await p.locator('canvas#field').boundingBox()
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 4 })
    await p.mouse.up()
    const cam = await p.evaluate(() => window.__studio.snapshot().cam)
    await p.goto(base)
    await open(p)
    assert.notDeepEqual(await p.evaluate(() => window.__studio.snapshot().cam), cam)
    await (await told(p, 'Lần trước bạn rời dự án khi chưa lưu')).getByRole('button', { name: 'Về chỗ đó' }).click()
    await p.waitForFunction((cam) => JSON.stringify(window.__studio.snapshot().cam) === JSON.stringify(cam), cam, { timeout: 5000 })
    say('a tab closed with a changed view offers it back')

    // A preset made and never saved, on a project with a saved document: a reload does not take it away.
    const presets = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('harbour:studio_skill_presets_v1') || '{}')))
    await choose(p, 'crane')
    await p.evaluate(async () => {
      const api = window.__studio
      await api.ui.show('ws:vfx')
      await api.ui.show('tab:skill')
      await api.fx('raise')
    })
    await p.waitForFunction(() => !!window.__studio.skill?.current())
    await p.evaluate(() => window.__studio.skill.save('chua-luu'))
    await open(p)
    assert.deepEqual(await presets(), ['chua-luu'], 'the unsaved preset is still there after a reload')
    await told(p, 'Chưa lưu vào dự án: Preset Kỹ năng VFX')
    // A second window opening on the project does not take it away either.
    const second = await page(ctx)
    assert.deepEqual(await presets(), ['chua-luu'], 'nor does a second window')
    await second.close()
    await panel(p)
    await check(p, 'Preset Kỹ năng VFX')
    await el(p, 'home').click()
    await el(p, 'discard').click()
    await p.waitForURL(base + 'studio')
    await open(p)
    assert.deepEqual(await presets(), [], 'Bỏ thay đổi takes it away')
    say('an unsaved preset lives until it is saved or given up')

    // A level moved in the Thư viện SFX and not saved there: named, and the panel's save carries it.
    await p.evaluate(async () => {
      await window.__studio.ui.show('ws:sfx')
    })
    await p.locator('#studio [data-sfx]').first().waitFor({ timeout: 20000 })
    const cue = await p.evaluate(async () => {
      const ids = [...document.querySelectorAll('#studio [data-sfx]')].map((r) => r.dataset.sfx)
      for (const id of ids) {
        await window.__studio.commands.run('sfx.pick', id)
        await new Promise((r) => setTimeout(r, 60))
        if (document.querySelector('#studio [data-hook="sfx-level"]')?.checkVisibility()) return id
      }
    })
    assert.ok(cue, 'a sound with a level of its own')
    const number = p.locator('#studio [data-hook="sfx-level"] input').first()
    await number.fill('42')
    await number.press('Enter')
    await panel(p)
    await check(p, 'Mức âm thanh dự án')
    await save(p)
    assert.ok(Object.values((await stored()).state.extensions['cue-levels'].data).includes(0.42), 'the level is in the document')
    await el(p, 'done').click()
    await p.waitForFunction(() => document.querySelector('#studio [data-hook="sfx-level"] button[data-act="save-level"]')?.disabled)
    say('a level not saved in the Thư viện SFX is saved with the project')

    // An effect changed in the Thư viện VFX (V3): named after a reload, and the panel's save carries it.
    await p.evaluate(async () => {
      const x = window.__studio
      await x.ui.show('ws:library')
      while (!x.vfx.library()) await new Promise((r) => setTimeout(r, 50))
      await x.vfx.library().view('eteru-haste-amber')
      await x.commands.run('lib.tweak', { key: 'density', value: 1.5 })
    })
    await open(p)
    await told(p, 'Chưa lưu vào dự án: Hiệu ứng đã chỉnh trong Thư viện VFX')
    await panel(p)
    await save(p)
    assert.deepEqual(JSON.parse((await stored()).state.extensions['vfx.effects'].data), { 'eteru-haste-amber': { density: 1.5 } })
    say('an effect changed in the Thư viện VFX is saved with the project')
    await ctx.close()
  }

  if (wants('windows')) {
    const ctx = await context()
    await ctx.route('**/events', (route) => route.abort()) // what happens without the line to the store
    const a = await page(ctx),
      b = await page(ctx)
    // Told at once: the time from the store's answer in A to the message in B.
    await b.evaluate(() => {
      new MutationObserver(() => {
        window.heard ??= [...document.querySelectorAll('[data-ui="toasts"] > *')].some((t) => t.textContent.includes('cửa sổ khác')) ? Date.now() : undefined
      }).observe(document.body, { childList: true, subtree: true })
    })
    await panel(a)
    await el(a, 'note').fill('Từ cửa sổ A')
    await save(a)
    const saved = await a.evaluate(() => Date.now())
    await told(b, 'Dự án vừa được lưu ở cửa sổ khác: Ghi chú dự án')
    const late = Math.max(0, (await b.evaluate(() => window.heard)) - saved)
    assert.ok(late < 1000, `told ${late} ms after the first window said it had saved`)
    await panel(b)
    assert.equal(await el(b, 'note').inputValue(), 'Từ cửa sổ A', 'the second window has the new document without a reload')
    say(`the second window is told ${late} ms after the first one says it has saved, and has the document`)

    // Its panel open and clean: shown at once.
    await el(a, 'note').fill('A lần hai')
    await save(a)
    await check(b, 'Bảng này đã nạp bản mới')
    assert.equal(await el(b, 'note').inputValue(), 'A lần hai')
    // Edited: the edits stay, and different fields are joined by the save.
    await b.locator('[data-asset]').first().click()
    const asset = await b.locator('[data-asset][aria-selected="true"]').getAttribute('data-asset')
    await el(b, 'name').fill('Tên từ B')
    await el(a, 'note').fill('A lần ba')
    await save(a)
    await check(b, 'Thay đổi của bạn vẫn còn')
    assert.equal(await el(b, 'name').inputValue(), 'Tên từ B')
    await save(b)
    assert.match(await status(b), /Đã ghép từ cửa sổ khác: Ghi chú dự án/)
    let doc = await stored()
    assert.equal(doc.state.note, 'A lần ba')
    assert.equal(doc.state.labels[asset], 'Tên từ B')
    await check(a, 'Bảng này đã nạp bản mới')
    say('different fields of two windows are joined, and said')

    // One field changed in both: asked by name, nothing chosen beforehand.
    const conflict = b.locator('[data-dialog="project-conflicts"]')
    await el(b, 'note').fill('B viết')
    await el(a, 'note').fill('A viết')
    await save(a)
    await check(b, 'Thay đổi của bạn vẫn còn')
    await el(b, 'save').click()
    await conflict.waitFor()
    assert.deepEqual(await conflict.locator('[data-conflict]').evaluateAll((n) => n.map((e) => e.dataset.conflict)), ['note'])
    const words = await conflict.innerText()
    for (const w of ['Ghi chú dự án', 'B viết', 'A viết']) assert.ok(words.includes(w), w + ' in ' + words)
    assert.ok(await conflict.locator('[data-keep]').isDisabled(), 'nothing is chosen for the user')
    await b.addScriptTag({ path: AXE })
    for (const theme of ['light', 'dark']) {
      await b.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
      await b.waitForTimeout(250)
      await still(b)
      if (process.env.STUDIO_PROJECT_SHOTS) await b.screenshot({ path: `work/project-conflict-${theme}.png` })
      const bad = await b.evaluate(async () =>
        (await window.axe.run('[data-dialog="project-conflicts"]', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target)))
      assert.deepEqual(bad, [], 'the question in ' + theme)
    }
    assert.equal(await b.evaluate(() => document.activeElement.textContent), 'Hủy')
    await b.keyboard.press('Escape')
    await check(b, 'Chưa lưu. Thay đổi của bạn vẫn còn')
    assert.equal(await el(b, 'note').inputValue(), 'B viết')
    assert.equal((await stored()).state.note, 'A viết', 'nothing was written')
    await el(b, 'save').click()
    await conflict.locator('[data-value="mine"]').click()
    await conflict.locator('[data-keep]').click()
    await check(b, 'Đã lưu')
    assert.equal((await stored()).state.note, 'B viết')
    // And the other side.
    await check(a, 'Bảng này đã nạp bản mới')
    await el(a, 'note').fill('A giữ')
    await el(b, 'note').fill('B đổi')
    await save(b)
    await check(a, 'Thay đổi của bạn vẫn còn')
    await el(a, 'save').click()
    await a.locator('[data-dialog="project-conflicts"] [data-value="theirs"]').click()
    await a.locator('[data-dialog="project-conflicts"] [data-keep]').click()
    await check(a, 'Đã lưu')
    assert.equal((await stored()).state.note, 'B đổi')
    assert.equal(await el(a, 'note').inputValue(), 'B đổi')
    say('a field both changed is asked by name; Hủy keeps the edits, either side can be kept')

    // Both windows moved to a view of their own: the saved view is a field like the others.
    await el(a, 'done').click()
    await el(b, 'done').click()
    const [one, two] = ['crane', 'keeper']
    await choose(a, one)
    await a.evaluate(() => window.__studio.commands.run('camera.shot', 'back'))
    await choose(b, two)
    await b.evaluate(() => window.__studio.commands.run('camera.shot', 'portrait'))
    await panel(a)
    await save(a)
    await told(b, 'Trùng với phần bạn chưa lưu: Góc nhìn đã lưu')
    await panel(b)
    await el(b, 'save').click()
    await conflict.waitFor()
    assert.deepEqual(await conflict.locator('[data-conflict]').evaluateAll((n) => n.map((e) => e.dataset.conflict)), ['view'])
    await conflict.locator('[data-value="theirs"]').click()
    await conflict.locator('[data-keep]').click()
    await check(b, 'Đã lưu')
    const kept = JSON.parse((await stored()).state.view)
    assert.deepEqual([kept.item, kept.shot], [one, 'back'])
    assert.equal(await item(b), two, 'the stage itself is not touched')

    // Another browser, with the line down: no message comes, the save finds it (STALE_BASE) and joins all the same.
    await saveElsewhere((s) => (s.note = 'Trình duyệt khác'))
    await b.locator('[data-asset]').first().click()
    await el(b, 'name').fill('Tên B hai')
    await save(b)
    assert.match(await status(b), /Đã ghép từ cửa sổ khác: Ghi chú dự án/)
    doc = await stored()
    assert.equal(doc.state.note, 'Trình duyệt khác')
    assert.equal(doc.state.labels[asset], 'Tên B hai')
    // Saved over by yet another save while the question is open: only what changed again is asked again.
    await saveElsewhere((s) => (s.note = 'X1'))
    await el(b, 'note').fill('B cuối')
    await el(b, 'save').click()
    await conflict.waitFor()
    await saveElsewhere((s) => (s.labels.hit = 'Đòn'))
    await conflict.locator('[data-value="mine"]').click()
    await conflict.locator('[data-keep]').click()
    await check(b, 'Đã lưu')
    doc = await stored()
    assert.equal(doc.state.note, 'B cuối')
    assert.equal(doc.state.labels.hit, 'Đòn')
    say("another browser's save is joined at the next save")

    // A reset over a document nobody here has seen: refused, shown, and asked again.
    await check(a, 'Bảng này đã nạp bản mới')
    await saveElsewhere((s) => (s.note = 'Chưa ai thấy'))
    await a.click('[data-dialog="project"] details:has([data-reset]) > summary')
    await el(a, 'reset').click()
    await el(a, 'proceed').click()
    await check(a, 'nên chưa đặt lại')
    assert.equal(await el(a, 'note').inputValue(), 'Chưa ai thấy')
    assert.equal((await stored()).state.note, 'Chưa ai thấy')
    // Closing the page lets the channel go.
    assert.equal(await a.evaluate(() => window.channels.size), 1)
    assert.equal(await a.evaluate(() => (dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })), window.channels.size)), 0)
    await ctx.close()
  }

  if (wants('outside')) {
    const ctx = await context()
    const windows = [await page(ctx), await page(ctx)]
    const [a, b] = windows
    for (const p of windows) await p.evaluate(() => { window.stayed = true })
    const lines = () => Promise.all(windows.filter((p) => !p.isClosed()).map((p) => p.evaluate(() => window.lines.size)))
    const one = async () => {
      for (const end = Date.now() + 5000; (await lines()).reduce((x, y) => x + y) !== 1; ) {
        assert.ok(Date.now() < end, 'lines to the store: ' + (await lines()))
        await a.context().pages()[0].waitForTimeout(50)
      }
      return (await lines()).indexOf(1)
    }
    await one()

    // One window has a view of its own and an edit in its panel; neither is touched.
    await choose(b, 'crane')
    await b.evaluate(() => window.__studio.commands.run('camera.shot', 'back'))
    await panel(b)
    await b.locator('[data-asset]').first().click()
    const asset = await b.locator('[data-asset][aria-selected="true"]').getAttribute('data-asset')
    await el(b, 'name').fill('Tên chưa lưu')
    const began = Date.now()
    await saveElsewhere((s) => (s.note = 'Từ trợ lý'), 'Trợ lý <b>')
    await Promise.all(windows.map((p) => told(p, 'Trợ lý <b> vừa lưu dự án: Ghi chú dự án')))
    const late = Date.now() - began
    assert.ok(late < 2000, `told after ${late} ms`)
    await check(b, 'Thay đổi của bạn vẫn còn')
    assert.deepEqual([await el(b, 'name').inputValue(), await item(b)], ['Tên chưa lưu', 'crane'])
    await save(b)
    let doc = await stored()
    assert.deepEqual([doc.state.note, doc.state.labels[asset]], ['Từ trợ lý', 'Tên chưa lưu'])
    await panel(a)
    assert.equal(await el(a, 'note').inputValue(), 'Từ trợ lý')
    // A program that gives no name is told of as another window is.
    await saveElsewhere((s) => (s.note = 'Không tên'))
    await Promise.all(windows.map((p) => told(p, 'Dự án vừa được lưu ở cửa sổ khác: Ghi chú dự án')))
    assert.deepEqual(await Promise.all(windows.map((p) => p.evaluate(() => window.stayed))), [true, true], 'a window was reloaded')
    say(`a program's save is told in both windows ${late} ms after it began, by name; unsaved work stays`)

    // The window with the line closes: the other one takes it over.
    const holder = windows[await one()], other = windows.find((p) => p !== holder)
    await holder.close()
    await one()
    // The same with the local API running: the save goes through it, and the history knows the name.
    const { LocalStore } = await import('../apps/api/local.ts'), { start } = await import('../apps/api/server.ts'), { keyPath } = await import('../apps/api/client.ts')
    const store = await LocalStore.open(), api = await start(store, ['harbour'], 0)
    process.env.AAA_PORT = String(api.address().port)
    try {
      await saveElsewhere((s) => (s.note = 'Qua API'), 'Máy phụ')
      await told(other, 'Máy phụ vừa lưu dự án: Ghi chú dự án')
      const key = readFileSync(keyPath('read', 'harbour', process.env.AAA_HOME), 'utf8')
      const { revisions } = await (await fetch(`http://127.0.0.1:${api.address().port}/studio-api/v1/projects/harbour/history`, { headers: { Authorization: 'Bearer ' + key } })).json()
      assert.deepEqual(revisions.slice(0, 4).map((r) => r.by), ['Máy phụ', null, 'Studio', 'Trợ lý <b>'])
    } finally {
      delete process.env.AAA_PORT
      api.closeAllConnections()
      await new Promise((ok) => api.close(ok))
      await store.close()
    }
    assert.equal(await other.evaluate(() => (dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })), window.lines.size + window.channels.size)), 0)
    say('one window has the line to the store, the next takes it over; the same through the local API')
    await ctx.close()
  }

  if (wants('agents')) {
    const { LocalStore } = await import('../apps/api/local.ts'), { start } = await import('../apps/api/server.ts'), { keyPath } = await import('../apps/api/client.ts')
    const store = await LocalStore.open(), api = await start(store, ['harbour'], 0)
    process.env.AAA_PORT = String(api.address().port)
    const ask = async (role, at, body) => {
      const r = await fetch(`http://127.0.0.1:${api.address().port}/studio-api/v1/projects/harbour/${at}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + readFileSync(keyPath(role, 'harbour', process.env.AAA_HOME), 'utf8'), 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(), 'X-Studio-By': 'Codex' },
        body: body && JSON.stringify(body),
      })
      return { status: r.status, doc: await r.json() }
    }
    try {
      const ctx = await context()
      const a = await page(ctx), b = await page(ctx)
      const sounds = (await ask('read', 'contents?only=sounds')).doc.sounds.filter((x) => x.level)
      const level = (sound, to) => ask('agent', 'changes', { changes: [{ change: 'level', sound: sound.id, level: to }] })
      const levels = async () => (await stored()).state.extensions['cue-levels']?.data ?? {}
      const before = await levels()
      const sets = a.locator('[data-dialog="project"] [data-agent-set]')
      const may = el(a, 'agents-may')
      assert.equal((await level(sounds[0], 0.4)).status, 403)
      await panel(a)
      await may.waitFor()
      assert.deepEqual([await may.getAttribute('aria-checked'), await sets.count()], ['false', 0])
      await may.focus()
      await a.keyboard.press('Space')
      await check(a, 'Từ giờ agent được sửa dự án này')

      // Told in both windows, in words; undone from the message.
      const made = await level(sounds[0], 0.4)
      assert.equal(made.status, 200, JSON.stringify(made.doc))
      const words = /Codex vừa đổi dự án: mức âm của .+: .+ → 40%/
      const [, there] = await Promise.all([a, b].map((p) => told(p, words)))
      await sets.first().waitFor()
      assert.match(await sets.first().innerText(), /^Mức âm của .+ → 40%[^]*Codex/)
      await there.getByRole('button', { name: 'Hoàn tác' }).click()
      await told(b, 'Đã hoàn tác: mức âm của')
      assert.deepEqual(await levels(), before)
      await a.waitForFunction(() => document.querySelector('[data-agent-set]')?.textContent.includes('Đã hoàn tác'))
      say('what an agent changed is told in words in both windows, and undone from the message')

      // Undone from the panel, with an edit there that is not saved.
      await ask('agent', 'changes', { changes: [{ change: 'note', text: 'Agent viết' }] })
      await a.waitForFunction(() => document.querySelectorAll('[data-agent-set]').length === 2)
      await a.locator('[data-asset]').first().click()
      const asset = await a.locator('[data-asset][aria-selected="true"]').getAttribute('data-asset')
      await el(a, 'name').fill('Tên chưa lưu')
      await level(sounds[1], 0.7)
      await check(a, 'Thay đổi của bạn vẫn còn')
      await sets.nth(1).getByRole('button', { name: /^Hoàn tác/ }).click()
      await check(a, 'Đã hoàn tác: ')
      assert.equal(await el(a, 'name').inputValue(), 'Tên chưa lưu')
      await save(a)
      const doc = await stored()
      assert.deepEqual([doc.state.labels[asset], doc.state.note.includes('Agent viết'), Object.values(doc.state.extensions['cue-levels'].data).includes(0.7)], ['Tên chưa lưu', false, true])
      say('an undo from the panel keeps the edits not saved there, and the other changes of the agent')

      // Changed again by the user: nothing of it is the agent's any more.
      await saveElsewhere((s) => { for (const id in s.extensions['cue-levels'].data) if (s.extensions['cue-levels'].data[id] === 0.7) s.extensions['cue-levels'].data[id] = 0.8 })
      await a.waitForFunction(() => !document.querySelector('[data-agent-set] button'))

      // Several changes at once stand one a line in the panel, for one Undo.
      const two = await ask('agent', 'changes', { changes: [{ change: 'note', text: 'Hai việc' }, { change: 'level', sound: sounds[2].id, level: 0.5 }] })
      assert.equal(two.status, 200, JSON.stringify(two.doc))
      await a.waitForFunction(() => document.querySelector('[data-agent-set] button'))
      const lines = await sets.first().locator('ul li').allInnerTexts()
      assert.equal(lines.length, 2, JSON.stringify(lines))
      assert.match(lines[0], /ghi chú dự án.*Hai việc”$/)
      assert.match(lines[1], /^Mức âm của .+ → 50%$/)
      assert.equal(await sets.first().getByRole('button', { name: /^Hoàn tác: .*ghi chú dự án.*Hai việc”; mức âm của/ }).count(), 1)
      say('the changes of one call stand one a line, for one Undo')

      // An effect an agent places stands on the character in the open window at once, and goes with the Undo.
      const onKeeper = async (many) => {
        await b.waitForFunction(async (many) => (await window.__studio.vfx.settled()).length === many, many, { timeout: 15000 })
        return b.evaluate(() => window.__studio.vfx.placed().map(({ effect, clip, frame }) => [effect, clip, frame]))
      }
      await b.evaluate(() => window.__studio.choose('keeper'))
      const put = await ask('agent', 'changes', { changes: [{ change: 'placed-effect', effect: 'fireball', item: 'keeper', clip: 'HBR_H1', frame: 20 }] })
      assert.equal(put.status, 200, JSON.stringify(put.doc))
      // The message has the keeper's English name in Vietnamese too (apps/studio/project/agents.ts takes the store's one name).
      const KEEPER = '(Người gác cảng|Harbour keeper)'
      const putTold = await told(b, new RegExp(`Codex vừa đổi dự án: đặt hiệu ứng Cầu lửa lên ${KEEPER}: HBR_H1, từ frame 20`))
      assert.deepEqual(await onKeeper(1), [['fireball', 'HBR_H1', 20]])
      await putTold.getByRole('button', { name: 'Hoàn tác' }).click()
      await told(b, new RegExp('Đã hoàn tác: gỡ hiệu ứng Cầu lửa khỏi ' + KEEPER))
      assert.deepEqual(await onKeeper(0), [])
      // So does a sound: on the clip in the open window, by its name there, and gone with the Undo.
      const rings = () => b.evaluate(async () => (await window.__studio.sounds.settled()).map(({ sound, clip, frame, level }) => [sound, clip, frame, level]))
      const rung = await ask('agent', 'changes', { changes: [{ change: 'placed-sound', sound: 'slot:rope', item: 'keeper', clip: 'HBR_H1', frame: 24, level: 0.5 }] })
      assert.equal(rung.status, 200, JSON.stringify(rung.doc))
      const rungTold = await told(b, new RegExp(`Codex vừa đổi dự án: đặt âm thanh .+ lên ${KEEPER}: HBR_H1, frame 24`))
      assert.deepEqual(await rings(), [['slot:rope', 'HBR_H1', 24, 0.5]])
      await rungTold.getByRole('button', { name: 'Hoàn tác' }).click()
      await told(b, new RegExp(`Đã hoàn tác: gỡ âm thanh .+ khỏi ${KEEPER}`))
      assert.deepEqual(await rings(), [])
      await ask('agent', 'changes', { changes: [{ change: 'effect', effect: 'eteru-haste-amber', settings: { rate: 2 } }] })
      await told(b, /Codex vừa đổi dự án: màu và thông số của hiệu ứng /)
      await ask('agent', 'changes', { changes: [{ change: 'effect', effect: 'eteru-haste-amber', settings: null }] })
      await told(b, /Codex vừa đổi dự án: hiệu ứng .+ trở lại như bản gốc/)
      say('an effect and a sound an agent places are in the open window at once, and go with the Undo')

      await a.addScriptTag({ path: AXE })
      for (const theme of ['light', 'dark']) {
        await a.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
        await a.waitForTimeout(250)
        await still(a)
        await el(a, 'agents').scrollIntoViewIfNeeded()
        if (process.env.STUDIO_PROJECT_SHOTS) await a.screenshot({ path: `work/project-agents-${theme}.png` })
        const bad = await a.evaluate(async () =>
          (await window.axe.run('[data-agents]', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target)))
        assert.deepEqual(bad, [], 'the agents\' part in ' + theme)
      }
      // A project an agent made opens like one of the user's, and is closed to agents.
      const made2 = await ask('agent', 'projects', { name: 'Rừng thử' })
      assert.equal(made2.status, 200, JSON.stringify(made2.doc))
      const c = await page(ctx, base + 'editor.html?project=' + made2.doc.id)
      assert.deepEqual(await c.evaluate(() => [window.__studio.project, window.__studio.ui.workspace().id]), [made2.doc.id, 'character'])
      await panel(c)
      await el(c, 'agents-may').waitFor()
      assert.equal(await el(c, 'agents-may').getAttribute('aria-checked'), 'false')
      await c.close()
      say('a project an agent made opens, and starts closed to agents')

      await may.click()
      await check(a, 'Từ giờ agent chỉ được xem dự án này')
      assert.equal((await level(sounds[0], 0.2)).status, 403)
      say('switched off, the agent is refused')
      await ctx.close()
    } finally {
      delete process.env.AAA_PORT
      api.closeAllConnections()
      await new Promise((ok) => api.close(ok))
      await store.close()
    }
  }

  if (wants('placed')) {
    const CLIP = 'HBR_H1', FRAME = 20, FX = 'fireball'
    const at = home + '&item=keeper'
    const v = (p, fn, arg) => p.evaluate(fn, arg)
    const settled = (p) => v(p, () => window.__studio.vfx.settled())
    /** What shows, with the clip held on a frame. */
    const heldAt = async (p, frame, clip = CLIP) => {
      await v(p, async ([clip, frame]) => {
        const s = window.__studio
        await s.tl.pick(clip)
        while (s.now().name !== clip) await new Promise((r) => requestAnimationFrame(r))
        s.tl.seek(frame / s.tl.fps)
      }, [clip, frame])
      return (await settled(p)).map(({ effect, here, shows, seconds, draws }) => ({ effect, here, shows, seconds: seconds && +seconds.toFixed(3), draws: draws > 0 }))
    }
    const library = async (p) => {
      await v(p, () => window.__studio.ui.show('ws:library'))
      await p.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 30000 })
    }
    const held = async () => JSON.parse((await stored()).state.extensions['vfx.placed']?.data || '{}')

    const one = await context(), a = await page(one, at)
    assert.deepEqual([await v(a, () => window.__studio.vfx.placed()), (await stored()).state.extensions['vfx.placed']?.data ?? ''], [[], ''], 'a project of before has none')
    // Placed at the frame the timeline is held at.
    await heldAt(a, FRAME)
    const fps = await v(a, () => window.__studio.tl.fps)
    await library(a)
    await v(a, (x) => window.__studio.vfx.library().pick(x), FX)
    await a.click('#studio [data-cmd="lib.place"]')
    await a.waitForFunction(() => window.__studio.vfx.library().placed(), null, { timeout: 30000 })
    const first = await v(a, () => window.__studio.vfx.library().placed())
    assert.deepEqual([first.clip, first.frame, first.anchor.kind], [CLIP, FRAME, 'socket'], JSON.stringify(first))
    // The message that asks to save the project has the button that goes where it is saved, and goes with the effect.
    const KEEP = 'Lưu dự án để giữ lại.'
    await told(a, KEEP)
    const asks = () => toasts(a).filter({ hasText: KEEP }).allInnerTexts()
    assert.match((await asks()).join(), /Mở Dự án$/, 'the message asks to save the project and shows no way there')
    // Five frames later, by its field.
    const field = a.locator('#studio [data-hook="placed-frame"] input[type="number"]')
    await field.fill(String(FRAME + 5))
    await field.press('Enter')
    const frame = () => v(a, () => window.__studio.vfx.placed()[0]?.frame)
    assert.equal(await frame(), FRAME + 5)
    assert.equal(await v(a, () => document.activeElement?.closest('[data-hook]')?.dataset.hook), 'placed-frame', 'the field keeps the keyboard')
    await v(a, () => window.__studio.commands.run('history.undo'))
    assert.equal(await frame(), FRAME, 'one Undo')
    await v(a, () => window.__studio.commands.run('history.undo'))
    assert.deepEqual(await v(a, () => window.__studio.vfx.placed()), [], 'undone altogether')
    assert.deepEqual(await asks(), [], 'nothing is placed, and the message still asks to save it')
    await v(a, () => window.__studio.commands.run('history.redo'))
    assert.equal(await frame(), FRAME)
    const before = await heldAt(a, FRAME - 5), after = await heldAt(a, FRAME + 5)
    assert.deepEqual([before[0].shows, after], [false, [{ effect: FX, here: true, shows: true, seconds: +(5 / fps).toFixed(3), draws: true }]])
    await panel(a)
    await check(a, 'Hiệu ứng đặt trên nhân vật')
    await save(a)
    await el(a, 'done').click()
    assert.match(await a.locator('#studio [data-fact="scene-cost"]').innerText(), /^[1-9]\d* lệnh vẽ/, 'what it costs in the scene')
    const [id] = Object.keys(await held())
    assert.deepEqual(await held(), { [id]: { effect: FX, item: 'keeper', clip: CLIP, frame: FRAME, anchor: 'socket', bone: 'RightHand', offset: [0, 0, 0], scale: 1 } })
    say('an effect placed at frame', FRAME, 'of', CLIP, 'is undone, redone and saved')

    // Another browser: nothing of this one's is kept there.
    const two = await context(), b = await page(two, at)
    assert.deepEqual([(await heldAt(b, FRAME - 5))[0].shows, await heldAt(b, FRAME + 5)], [false, after], 'shown in another browser')
    assert.deepEqual((await heldAt(b, 5, 'jog')).map((x) => [x.here, x.shows]), [[false, false]], 'not on another clip')
    // Without the library's own page: its grid was never asked for.
    assert.equal(await v(b, () => !!window.__studio.vfx.library()), false)
    await library(b)
    await heldAt(b, FRAME + 5)
    const row = b.locator(`#studio [data-hook="placed-list"] [data-placed="${id}"]`)
    assert.match(await row.innerText(), new RegExp('frame ' + FRAME))
    say('another browser shows it from its frame, on its clip')

    // A second one there, on every clip, with colours of its own; the first one goes.
    await v(b, () => window.__studio.vfx.library().pick('eteru-haste-amber'))
    await b.click('#studio [data-cmd="lib.place"]')
    await b.waitForFunction(() => window.__studio.vfx.library().placed()?.id === 'eteru-haste-amber', null, { timeout: 30000 })
    await (await told(b, KEEP)).getByRole('button', { name: 'Mở Dự án' }).click()
    await el(b, 'save').waitFor({ timeout: 15000 })
    await check(b, 'Hiệu ứng đặt trên nhân vật')
    await b.keyboard.press('Escape')
    await el(b, 'save').waitFor({ state: 'hidden', timeout: 5000 })
    await v(b, () => window.__studio.commands.run('lib.tweak', { key: 'scale', value: 1.5 }))
    await b.locator('#studio [data-hook="placed-clip"] select').selectOption('')
    await row.getByRole('button', { name: /^Gỡ / }).click()
    assert.deepEqual((await settled(b)).map((x) => [x.effect, x.clip ?? null, x.here]), [['eteru-haste-amber', null, true]])
    await panel(b)
    await save(b)
    await told(a, 'Hiệu ứng đặt trên nhân vật')
    const there = await heldAt(a, 3, 'jog')
    assert.deepEqual([there.map((x) => x.effect), there[0].draws], [['eteru-haste-amber'], true], 'the first browser shows what the second saved')
    assert.deepEqual(await v(a, () => JSON.parse(localStorage.getItem('harbour:vesper_studio_effect_tweaks_v1'))), { 'eteru-haste-amber': { scale: 1.5 } })
    say('what the second browser saves, the first one shows')
    await one.close()
    await two.close()
  }

  if (wants('errors')) {
    const ctx = await context()
    const p = await page(ctx)
    await panel(p)
    let answer
    await p.route(editor, (route) => (answer && route.request().method() === 'POST' ? answer(route) : route.continue()))
    const refuse = (status, code) => (route) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code }) })
    const cases = [
      [refuse(409, 'UNKNOWN_MODEL'), /không còn trong kho/],
      [refuse(409, 'BAD_MODEL'), /model trong kho không đọc được/],
      [refuse(409, 'PROJECT_CONFLICT'), /không phải tài liệu của Studio/],
      [refuse(503, 'STORE_UNAVAILABLE'), /có trả lời nhưng không mở được/],
      [refuse(503, 'PROJECT_NOT_OPEN_IN_API'), /chưa mở dự án này/],
      [refuse(409, 'DISK_FULL'), /không đủ chỗ/],
      [refuse(500, 'SOMETHING_NEW'), /một lỗi chưa rõ/],
      [(route) => route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }), /Chưa kết nối được kho/],
      [(route) => route.abort(), /Chưa kết nối được kho/],
    ]
    for (const [reply, expected] of cases) {
      answer = reply
      await el(p, 'note').fill('lỗi ' + expected.source)
      await el(p, 'save').click()
      await p.waitForFunction((re) => new RegExp(re).test(document.querySelector('[data-dialog="project"] [data-status]').textContent), expected.source, { timeout: 5000 }).catch(async () => {
        throw Error(`${expected} expected, got "${await status(p)}"`)
      })
      assert.doesNotMatch(await status(p), /[A-Z]{3,}_[A-Z]/, 'a code reached the panel')
    }
    answer = undefined
    // A view too large for the document: the rest is saved, and the view is named as the part that was not.
    await p.evaluate(() => {
      const api = window.__studio, was = api.snapshot
      api.snapshot = () => ({ ...was(), held: { x: 'y'.repeat(17000) } })
    })
    await save(p)
    assert.match(await status(p), /Góc nhìn dài 1\d nghìn ký tự/)
    assert.match((await stored()).state.note, /^lỗi/)
    say(cases.length + ' refusals of the store in words, and a view too large named')
    await ctx.close()
  }
  if (wants('files')) {
    const ctx = await context()
    const { id } = await (await fetch(base + '__studio/projects', { method: 'POST', headers, body: JSON.stringify({ name: 'Dự án đầu tiên' }) })).json()
    const p = await page(ctx, base + 'editor.html?project=' + id)
    const state = async () => (await (await fetch(base + `__studio/projects/${id}/editor`, { headers })).json()).state
    const file = (name, bytes) => ({ name, mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) })
    const glbOf = (more) => {
      const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [], ...more }), json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4))
      return Buffer.concat([Buffer.from(new Uint32Array([0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a]).buffer), json])
    }
    // A GLB whose buffer is another file, and one of lists in lists (apps/api/json.ts).
    const apart = glbOf({ buffers: [{ uri: 'x.bin', byteLength: 4 }] }), deep = glbOf({ extras: JSON.parse('['.repeat(200) + ']'.repeat(200)) })
    const shown = () => p.evaluate(() => ['[data-asset]', '[data-upload] > span'].map((s) => [...document.querySelectorAll('[data-dialog="project"] ' + s)].map((e) => e.title || e.textContent)))
    await panel(p)
    const first = p.locator('[data-hook="assets-empty"]')
    const empty = async () => [await first.isVisible(), await p.getByText('Không có tài nguyên nào khớp').isVisible(), await p.evaluate(() => document.activeElement.textContent)]
    // Waited for before the page is asked something else: Chrome is told to hand the chooser over only then, and without
    // a window it cancels at once one that opens sooner (6 of 40 on a busy machine).
    const chooser = p.waitForEvent('filechooser')
    assert.deepEqual(await empty(), [true, false, 'Thêm model'], 'a project with no model says how to add one')
    assert.match(await first.textContent(), /^Chưa có model nào\. Thêm tệp GLB hoặc VRM/)
    await p.keyboard.press('Enter')
    await (await chooser).setFiles([file('một.glb', clipGlb())])
    await p.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-upload]').textContent.includes('một.glb'))
    assert.deepEqual(await empty(), [false, false, 'Lưu dự án'], 'a file chosen: the save is next')
    await el(p, 'upload').locator('button').click()
    assert.ok(await first.isVisible(), 'the file left out')
    await el(p, 'note').fill('Năm tệp')
    await el(p, 'file').setInputFiles([file('hỏng.glb', 'không phải model'), file('một.glb', clipGlb()), file('rời.glb', apart), file('rối.glb', deep), file('hai.glb', clipGlb())])
    await save(p)
    assert.equal(await status(p), 'Đã lưu. Đã bỏ hỏng.glb ra: đây không phải tệp GLB hoặc VRM mà Studio đọc được. Đã bỏ rời.glb ra: một phần dữ liệu của tệp nằm ở tệp khác. Xuất lại thành một tệp GLB duy nhất. Đã bỏ rối.glb ra: tệp quá phức tạp nên Studio không mở được. Xuất lại với ít node hoặc clip hơn.')
    assert.deepEqual(await shown(), [['một.glb', 'hai.glb'], []], 'the two models are shown, no file waits')
    assert.equal((await empty())[2], 'Lưu dự án', 'the focus stays on Lưu after a save')
    let now = await state()
    assert.deepEqual([now.note, now.models.map((m) => m.label)], ['Năm tệp', ['một.glb', 'hai.glb']])
    // Alone, and saved on the way out: the edits are saved, the panel stays to say what was left out.
    await el(p, 'note').fill('Một tệp hỏng')
    await el(p, 'file').setInputFiles([file('hỏng.vrm', 'x')])
    await el(p, 'done').click()
    await check(p, 'Bạn có thay đổi chưa lưu')
    await save(p)
    assert.match(await status(p), /Đã bỏ hỏng\.vrm ra/)
    assert.ok(await el(p, 'cancel').isHidden(), 'the question about closing is over')
    now = await state()
    assert.deepEqual([now.note, now.models.length], ['Một tệp hỏng', 2])
    for (let n = 2; n; n--) await el(p, 'remove').press('Enter')
    assert.deepEqual(await empty(), [true, false, 'Thêm model'], 'the last model deleted')
    say('files that are no model are left out by name, the rest is saved; an empty project says how to add one')
    await ctx.close()
  }
  if (wants('editor')) {
    const ctx = await context()
    const made = await (await fetch(base + '__studio/projects', { method: 'POST', headers, body: JSON.stringify({ name: 'Hai cửa sổ' }) })).json()
    const url = base + 'editor.html?project=' + made.id
    const a = await page(ctx, url),
      b = await page(ctx, url)
    const assets = async (p) => {
      await p.click('[data-cmd="project.edit"]')
      await el(p, 'note').waitFor()
    }
    await assets(a)
    await el(a, 'note').fill('Từ A')
    await save(a)
    await told(b, 'Dự án vừa được lưu ở cửa sổ khác: Ghi chú dự án')
    if (process.env.STUDIO_PROJECT_SHOTS) await b.screenshot({ path: 'work/project-editor-notice.png' })
    await assets(b)
    assert.equal(await el(b, 'note').inputValue(), 'Từ A')
    await el(b, 'done').click()
    // The view: the stage's light. Given up, the project closes and opens as it was.
    const light = () => b.evaluate(() => window.__studio.stage().mode)
    await b.evaluate(() => window.__studio.commands.run('arena.ground', 'dark'))
    assert.equal(await light(), 'dark')
    await assets(b)
    await el(b, 'home').click()
    await check(b, 'Bạn có thay đổi chưa lưu: Góc nhìn.')
    await el(b, 'cancel').click()
    await el(b, 'done').click()
    // Gone without an answer (the address of the list): offered back.
    await b.goto(base + 'studio')
    await open(b, url)
    assert.equal(await light(), 'light')
    await (await told(b, 'Lần trước bạn rời dự án khi chưa lưu')).getByRole('button', { name: 'Về chỗ đó' }).click()
    await b.waitForFunction(() => window.__studio.stage().mode === 'dark', null, { timeout: 5000 })
    await assets(b)
    await el(b, 'home').click()
    await el(b, 'discard').click()
    await b.waitForURL(base + 'studio')
    say('a project made in the Studio tells and asks the same')
    await ctx.close()
  }
  if (wants('saves')) {
    const send = async (at, body, by = 'Studio') => {
      const r = await fetch(base + '__studio/projects' + at, { method: 'POST', headers: { ...headers, 'X-Studio-By': encodeURIComponent(by) }, body: JSON.stringify(body) })
      assert.equal(r.status, 200, await r.clone().text())
      return r.json()
    }
    const { id } = await send('', { name: 'Nhiều bản lưu' }), to = '/' + id + '/editor'
    let doc = await (await fetch(base + '__studio/projects' + to, { headers })).json()
    const put = async (more, rest = {}, by) => {
      const { cues, presets, shaders, prism, ...state } = doc.state
      doc = await send(to, { action: 'save', base: doc.revision, state: { ...state, ...more }, ...rest }, by)
    }
    const kept = async () => (await send(to, { action: 'saves' })).revisions
    await put({ note: 'một' })
    await put({}, { upload: { label: 'Thùng', base64: Buffer.from(clipGlb()).toString('base64') } })
    await put({ note: 'ba' })
    const third = doc.state, crate = third.models[0].id
    await put({ models: [] })
    await put({ note: 'của agent' }, {}, 'Claude Code')
    for (let i = 6; i <= 10; i++) await put({ note: 'lần ' + i })
    const ten = await kept()

    const ctx = await context(), p = await ctx.newPage(), asked = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => r.postData()?.startsWith('{"action":"save') && !r.postData().startsWith('{"action":"save"') && asked.push(JSON.parse(r.postData()).action))
    const url = base + 'editor.html?project=' + id
    await open(p, url)
    const list = p.locator('[data-saves] > li'), at = (n) => p.locator(`[data-save="${n}"]`), fold = el(p, 'backups').locator('summary')
    await panel(p)
    assert.deepEqual(asked, [], 'nothing is asked before the list is opened')
    await fold.click()
    await list.nth(9).waitFor({ timeout: 8000 }).catch(async () => { throw Error('ten rows expected: ' + (await el(p, 'backups').innerText()) + JSON.stringify([asked, errors])) })
    assert.deepEqual([await list.count(), asked], [10, ['saves']])
    assert.match(await at(10).innerText(), /\d{1,2}:\d{2}[^]*Bản lưu 10 · Đã lưu[^]*Đang dùng/)
    assert.equal(await at(10).locator('button').count(), 0, 'the one in use is not brought back')
    assert.match(await at(5).innerText(), /Bản lưu 5 · Đã lưu · Claude Code/)

    // One says what differs, and is brought back after a question.
    await at(3).locator('button').first().click()
    await at(3).getByText('Khác với bây giờ: Ghi chú dự án, Model.').waitFor()
    // Everybody with a link sees a model that is there and not private: none sees one that is not there.
    assert.equal(await at(3).getByText('Có thể được chia sẻ rộng hơn').count(), 0, 'a private one goes to nobody')
    const seen = () => at(3).locator('button').last().evaluate((b) => { const r = b.getBoundingClientRect(), s = b.closest('.overflow-auto').getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1 })
    assert.ok(await seen(), 'what a pressed row says is brought into view')
    await el(p, 'save-restore').click()
    await check(p, 'Thay trạng thái hiện tại bằng bản lưu ')
    await el(p, 'stay').click()
    assert.equal((await kept()).length, 10)
    await el(p, 'save-restore').click()
    await Promise.all([p.waitForEvent('load'), el(p, 'proceed').click()])
    await p.waitForFunction(() => !!window.__studio?.ready, null, { timeout: 120000 })
    await p.evaluate(() => window.__studio.ready)
    const eleven = await kept()
    doc = await (await fetch(base + '__studio/projects' + to, { headers })).json()
    assert.deepEqual([doc.revision, doc.state, eleven.slice(1), eleven[0].action], [11, third, ten, 'restore'])
    say('ten saves, the third brought back as the eleventh, and all ten are still there')

    // A model that is gone for good is named and stays out; the list goes on by itself when a program saves.
    await put({ models: [] })
    await send(to, { action: 'purge', id: crate })
    asked.length = 0
    await p.evaluate(() => void window.__studio.commands.run('project.saves'))
    await list.nth(11).waitFor()
    assert.equal(await p.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.textContent), 'SUMMARY Sao lưu và khôi phục')
    await at(3).locator('button').first().click()
    await at(3).getByText('Không còn được giữ nên không khôi phục được: Thùng.').waitFor()
    await put({ note: 'mới' }, {}, 'Codex')
    await at(13).getByText('Codex').waitFor()
    assert.match(await list.first().innerText(), /Bản lưu 13 [^]*Đang dùng/)
    say('a model deleted for good is named, and a save of a program comes into the open list')

    // Deleted for good while its row stands open: the question names it, and so does the row, when it was deleted here.
    await put({ models: doc.state.models }, { upload: { label: 'Xuồng', base64: Buffer.from(clipGlb({ boxes: 2 })).toString('base64') } })
    const fourteen = doc.state
    await put({ models: [] })
    await at(14).locator('button').first().click()
    await at(14).getByText('Khác với bây giờ: Model.').waitFor()
    await send(to, { action: 'purge', id: fourteen.models[0].id })
    await el(p, 'save-restore').click()
    await check(p, 'bằng bản lưu 14, lúc ')
    assert.match(await status(p), /Không còn được giữ nên không khôi phục được: Xuồng\./)
    await el(p, 'stay').click()

    // What a link would show again is said: of a model that was made private since, and of one that is not there at all now.
    const raft = { scope: 'redistributable', author: 'Thợ mộc', source: 'tự làm', licence: 'CC0' }
    await put({}, { upload: { label: 'Bè', base64: Buffer.from(clipGlb({ boxes: 3 })).toString('base64') } })
    const its = doc.state.models[0].id, may = (r) => ({ rights: [{ id: its, hash: doc.modelHashes[its], ...r }] })
    await put({}, may(raft))
    const wide = doc.revision
    await put({}, may({ ...raft, scope: 'private' }))
    const wider = at(wide).getByText('Có thể được chia sẻ rộng hơn bây giờ, theo quyền sử dụng của bản này: Bè.')
    await at(doc.revision).waitFor()
    await at(wide).locator('button').first().click()
    await wider.waitFor()
    await put({ models: [] })
    await at(doc.revision).waitFor()
    await at(wide).locator('button').first().click()
    await wider.waitFor()
    // And what an older save did not have is taken out by going back to it.
    await put({ models: [{ id: its, label: 'Bè', rev: 3 }] })
    await at(doc.revision).waitFor()
    await at(2).locator('button').first().click()
    await at(2).getByText('Sẽ được gỡ ra và nằm ở mục Đã gỡ: Bè.').waitFor()

    // Two rows pressed one after the other: the answer about the first comes last, and changes nothing.
    let first
    const gate = new Promise((go) => (first = go)), late = (r) => r.request().postData()?.includes('"revision":4}')
    await p.route('**/editor', async (r) => { if (late(r)) await gate; await r.fallback() })
    await at(4).locator('button').first().click()
    await at(5).locator('button').first().click()
    await at(5).getByText('Khác với bây giờ').waitFor()
    const answered = p.waitForResponse((r) => r.request().postData()?.includes('"revision":4}'))
    first()
    await answered
    await p.waitForTimeout(100)
    assert.deepEqual([await list.locator('[aria-expanded="true"]').count(), await at(4).getByText('Khác với bây giờ').count()], [1, 0], 'a late answer opens nothing')
    await p.unroute('**/editor')
    say('what goes, what does not come back and what would be shared again is named before the question')

    // The keys alone, and the look of an open row in both themes.
    await fold.focus()
    for (let i = 0; i < 60 && (await p.evaluate(() => document.activeElement?.closest('[data-save]')?.dataset.save)) !== '12'; i++) await p.keyboard.press('Tab')
    await p.keyboard.press('Enter')
    await at(12).getByText('Khác với bây giờ: Ghi chú dự án').waitFor()
    assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-expanded')), 'true', 'the row keeps the focus')
    await p.addScriptTag({ path: AXE })
    for (const theme of ['light', 'dark']) {
      await p.evaluate((t) => void (document.documentElement.dataset.theme = t), theme)
      await still(p)
      const bad = await p.evaluate(async () => (await window.axe.run('[data-backups]', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target)))
      assert.deepEqual(bad, [], 'the earlier saves in ' + theme)
      if (process.env.STUDIO_PROJECT_SHOTS) await p.screenshot({ path: `work/project-saves-${theme}.png` })
    }
    await p.keyboard.press('Tab')
    await p.keyboard.press('Enter')
    await check(p, 'Thay trạng thái hiện tại bằng bản lưu ')
    await el(p, 'stay').click()

    // Fifty at a time. More than that came while the list was closed: it begins anew, without a hole.
    await fold.click()
    while (doc.revision < 120) await put({ note: 'nữa ' + doc.revision })
    await fold.click()
    await at(120).waitFor()
    assert.deepEqual([await list.count(), await list.last().getAttribute('data-save')], [50, '71'], 'no hole in the list')
    await open(p, url)
    asked.length = 0
    await panel(p)
    assert.deepEqual(asked, [])
    await fold.click()
    await list.nth(49).waitFor()
    assert.equal(await list.count(), 50)
    const more = el(p, 'saves-more')
    await more.focus()
    await p.keyboard.press('Enter')
    await list.nth(99).waitFor()
    assert.equal(await p.evaluate(() => document.activeElement?.closest('[data-save]')?.dataset.save), '70', 'the focus goes on with the first of them')
    await more.click()
    await list.nth(119).waitFor()
    assert.deepEqual([await list.count(), await more.isVisible(), asked], [120, false, ['saves', 'saves', 'saves']])

    // One that was cleared away meanwhile (apps/api/tidy.ts).
    const { LocalStore } = await import('../apps/api/local.ts'), { shorten } = await import('../apps/api/tidy.ts')
    const store = await LocalStore.open()
    await shorten(store, id, { last: 5 }, Date.now() + 1000 * 86400_000).finally(() => store.close())
    await at(20).locator('button').first().click()
    await at(20).getByText('Bản lưu này không còn được giữ').waitFor()
    assert.equal((await kept()).length, 5)
    say('a hundred and twenty saves come fifty at a time, and one that is not kept any more says so')
    await ctx.close()
  }
  assert.deepEqual(leaks, [], 'requests off the machine')
  assert.deepEqual(errors, [], 'page errors')
  console.log('project-windows: passed')
} finally {
  await browser?.close()
  await server.close()
}
