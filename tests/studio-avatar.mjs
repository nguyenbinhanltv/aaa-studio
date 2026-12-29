// Round A3 (docs/planning/charakuru.md section 4): Xưởng nhân vật, the new workspace shell, on a build served by vite
// preview (headless, muted, port 14295) with its in-browser mock API (apps/studio/avatar/mock.ts). Checks:
//   shell     the workspace `charakuru` is named Xưởng nhân vật; the browser lists the mock's characters (thumbnail,
//             step, request state); the strip shows the seven steps and Đã xong at the top of the viewport cell; the
//             inspector has Bước and Thông tin VRM, the dock Tiến trình; no kit branding (Charakuru, Sponsored by Tripo,
//             Made by Nano) and no English toggle in the workspace; no __studio.charakuru alias (round A9)
//   webgl     one WebGL context in the window: none is made while the workspace opens and goes through every step,
//             and the page holds one WebGL canvas
//   memory    going through every step three times leaves the renderer's geometries and textures where they were, and
//             the workshop's spot holds only the step on view
//   browser   create, duplicate, rename, delete (asked, then confirmed) and import a .charakit, each by its command;
//             a file that is not a .charakit is refused with the Vietnamese words; F2 with no name or a name in use
//             says so under the field and stays open; one file imported twice gives two rows that can be told apart
//   steps     a step already passed opens to review and back; a step ahead does not open; the stage shows the step
//   request   Nhờ agent opens the draft, "Chép lời nhờ" makes the request (copied); the agent's begin locks the
//             character (steps ahead closed, rename refused, a task in ui/tasks.ts); progress shows in Tiến trình; the task's
//             Dừng puts the character back; asked again and completed, the character moves to the kind's step; a
//             failure shows its reason until avatar.stop closes it
//             UX8: the pane's foot has the step's one main button, on screen however long the tools are, and says
//             why it is off; while the agent works the progress is there in its place
//   undo      Đặc điểm cần giữ and a field of Thông tin VRM are saved, undone (Ctrl+Z) and redone
//   remake    "Làm lại từ bước này" from a step already passed moves the character back
//   poll      the list is asked for again only while the workspace shows; an idle workspace writes no DOM
//   start     UX8: with no character the page says so once, in the viewport, with two cards (Tạo nhân vật mới, Nhập
//             tệp .charakit) and the seven steps in Bước; a card makes the first one and its drop zone is there at once,
//             the keyboard on the new character in the list
//   drop      a file dropped anywhere on the workshop stays out of the browser's hands: a picture is the source picture
//             (of a new character when there is none; past Nguồn a message says why not), a .charakit is imported,
//             of a model in another format or any other file a message says what the step takes
// Writes <buildDir>/studio-avatar.json and studio-avatar.png.
//   node tests/studio-avatar.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar]', ...a)
const report = {}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14295, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  // Every WebGL context the page makes, counted from the first script on.
  await page.addInitScript(() => {
    window.__gl = []
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest)
      if (c && /webgl/.test(kind) && !window.__gl.some((x) => x.c === c)) window.__gl.push({ c, canvas: this, at: performance.now() })
      return c
    }
  })
  await page.goto(demoURL(base + '?ws=animation&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(600)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  // DOM effects run in one requestAnimationFrame (ui/store.ts): wait two frames before reading the page.
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const refresh = async () => {
    await v(() => window.__studio.avatar.refresh())
    await frames()
  }
  const agent = (what, ...a) => v(([w, a]) => window.__studio.avatar.agent[w](...a), [what, a])

  // Animation starts with the workshop closed. A key or a saved inspection handle must
  // keep its meaning when the workshop arrives. No command should run on the empty stage.
  const workshopCommands = () => v(() => window.__studio.commands.list()
    .filter(({ id }) => /^(avatar|wizard)\./.test(id)).sort((a, b) => a.id.localeCompare(b.id)))
  const descriptions = (items) => items.map(({ id, group, title, keys, scope }) => ({ id, group, title, keys, scope }))
  const idleCommands = await workshopCommands()
  assert(idleCommands.length && idleCommands.every((c) => !c.enabled))
  assert(idleCommands.some((c) => c.id === 'avatar.stop' && c.keys.includes('Shift+X')))
  const saved = await page.evaluateHandle(() => {
    const a = window.__studio.avatar
    return { wizard: a.wizard, early: a.early, step: a.slots.stepTools, frame: a.slots.frame }
  })
  assert.deepEqual(await v(() => {
    const a = window.__studio.avatar
    return [a.state().loaded, a.chosenId(), a.wizard.covered(), a.early.state().loaded, a.late.probe(), a.proportion.state().status,
      a.proportion.figure(), document.querySelector('[data-ui="avatar-start"]')?.hidden]
  }), [false, null, false, false, null, 'idle', null, true])

  // ---- webgl (before) ----
  const glBefore = await v(() => window.__gl.length)
  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await v(() => window.__studio.ui.show('panel:dock')) // Closed here until asked for, whatever the other workspaces have.
  await page.waitForFunction(() => window.__studio.avatar.state().loaded && window.__studio.avatar.state().chosen, null, { timeout: 15000 })
  await page.waitForTimeout(300)

  assert.deepEqual(descriptions(await workshopCommands()), descriptions(idleCommands))
  assert(await saved.evaluate(({ wizard, early, step, frame }) => {
    const a = window.__studio.avatar
    return a.wizard === wizard && a.early === early && a.slots.stepTools === step && a.slots.frame === frame && frame.isConnected
  }))
  await saved.dispose()
  const hooks = await v(() => window.__studio.renderHooks().rows.filter((r) => r.id.startsWith('proportion.')))
  assert.deepEqual(hooks.map(({ id, count }) => [id, count]), [['proportion.gizmo', 1], ['proportion.views', 1]])

  // ---- shell ----
  const shell = await v(() => {
    const shown = (n) => !!n && n.checkVisibility()
    const vp = document.querySelector('#studio [data-ui="viewport"]').getBoundingClientRect()
    const strip = document.querySelector('#studio [data-ui="avatar-steps"]')
    const sr = strip?.getBoundingClientRect()
    const tabs = (where) => [...document.querySelectorAll(`#studio [data-ui="${where}"] [role="tablist"] [role="tab"]`)].filter(shown).map((t) => t.textContent.trim())
    const rows = [...document.querySelectorAll('#studio [data-part="charakuru"] [data-avatar]')].filter(shown)
    const text = document.querySelector('#studio').innerText
    return {
      crumb: document.querySelector('#studio [data-hook="crumb"]')?.textContent,
      rail: document.querySelector('#studio [data-ui="ws:charakuru"]')?.getAttribute('aria-label'),
      rows: rows.map((r) => ({ id: r.dataset.avatar, step: r.dataset.step, name: r.querySelector('[data-hook="avatar-name"]')?.textContent, stepText: r.querySelector('[data-hook="avatar-step"]')?.textContent, thumb: shown(r.querySelector('[data-hook="avatar-thumb"]')) })),
      strip: shown(strip) ? [...strip.querySelectorAll('[data-step]')].map((b) => [b.dataset.step, b.querySelector('[data-hook="avatar-step-label"]').textContent]) : null,
      stripInTop: !!sr && sr.top >= vp.top && sr.top < vp.top + 60 && sr.left >= vp.left && sr.right <= vp.right,
      frame: shown(document.querySelector('#studio [data-ui="avatar-frame"]')),
      inspector: tabs('inspector'),
      dock: tabs('dock'),
      brand: /Charakuru|Sponsored|Tripo|Made by Nano|English/.test(text),
      english: [...document.querySelectorAll('#studio button')].some((b) => shown(b) && /^(EN|English|日本語)$/.test(b.textContent.trim())),
      alias: 'charakuru' in window.__studio,
      api: window.__studio.avatar.state().api,
    }
  })
  report.shell = shell
  say('shell:', shell.crumb, '·', shell.rows.length, 'characters ·', shell.strip?.map((s) => s[1]).join(' > '), '· inspector', shell.inspector.join(', '), '· dock', shell.dock.join(', '))
  assert.equal(shell.crumb, 'Xưởng nhân vật')
  assert.equal(shell.rail, 'Xưởng nhân vật')
  assert.equal(shell.api, 'mock', 'the workspace does not run on the mock API')
  assert.equal(await v(() => window.__studio.avatar.wizard.state().available), false)
  assert.equal(await page.locator('#studio [data-cmd="wizard.open"]').count(), 0, 'the mock has no local review store')
  assert.equal(shell.rows.length, 3, 'the mock has three characters: ' + JSON.stringify(shell.rows))
  assert(shell.rows.every((r) => r.name && r.stepText && r.thumb), 'a row without its name, step or thumbnail: ' + JSON.stringify(shell.rows))
  assert.deepEqual(shell.strip?.map((s) => s[1]), ['Nguồn', 'Ảnh', 'Kiểm mesh', 'Tỉ lệ', 'Rig', 'Biểu cảm', 'Chạy thử', 'Đã xong'], 'the strip')
  assert(shell.stripInTop && shell.frame, 'the strip is not at the top of the viewport cell, or no frame: ' + JSON.stringify(shell))
  assert.deepEqual(shell.inspector, ['Bước', 'Thông tin VRM', 'Ghi chú'])
  assert.deepEqual(shell.dock, ['Tiến trình', 'Hiệu năng'])
  // Nothing has happened yet: both halves of Tiến trình say so.
  const progressPane = () => v(() => { const line = document.querySelector('#studio [data-hook="log-none"]'); return { says: !!line?.checkVisibility() && line.textContent, lines: line?.closest('section').querySelectorAll('li').length } })
  await v(() => window.__studio.ui.show('dock:progress'))
  assert.deepEqual(await progressPane(), { says: 'Chưa có gì. Việc bạn và agent làm ở đây được ghi lại cho tới khi tải lại trang.', lines: 0 }, 'an empty log says nothing')
  assert(!shell.brand && !shell.english, 'kit branding or an English toggle in the workspace')
  assert(!shell.alias, '__studio.charakuru is still there')

  // ---- steps ----
  const byName = async (name) => (await st()).characters.find((c) => c.name === name)
  const b = await byName('Nhân vật mẫu B')
  assert.equal(b.place, 'candidates')
  assert(await run('avatar.pick', b.id))
  assert(await run('avatar.step', 'source'), 'a step already passed does not open')
  await frames()
  let s = await st()
  assert(s.viewing === 'source' && s.place === 'candidates', 'reviewing: ' + JSON.stringify(s))
  assert.equal((await v(() => window.__studio.avatar.stage())).place, 'source', 'the stage does not show the step on view')
  assert.equal(await run('avatar.step', 'rig'), false, 'a step ahead opened')
  await frames()
  const pressed = await v(() => [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')].map((b) => [b.dataset.step, b.dataset.state, b.getAttribute('aria-pressed'), b.disabled]))
  report.strip = pressed
  assert.deepEqual(pressed.find((p) => p[0] === 'source'), ['source', 'done', 'true', false])
  assert.deepEqual(pressed.find((p) => p[0] === 'candidates'), ['candidates', 'current', 'false', false])
  assert.equal(pressed.find((p) => p[0] === 'rig')[3], true, 'a step ahead is not closed')
  await run('avatar.stepNext')
  await run('avatar.stepNext')
  assert.equal((await st()).viewing, 'candidates', 'Shift+→ does not come back to the current step')

  // ---- webgl and memory ----
  const mem = () => v(() => ({ ...window.__studio.perf.memory(), spot: window.__studio.avatar.stage() }))
  // Every step's content once, so programs and the stage's own buffers are made, then measured around three rounds. On a
  // busy computer a step can be left before its model came: round again until the count is the same twice. One that grows
  // at every round never is, and grows on below.
  const c = (await byName('Nhân vật mẫu C')).id
  await run('avatar.pick', c)
  const round = async () => {
    for (const p of ['source', 'images', 'candidates', 'proportion', 'rig', 'expressions', 'review', 'finished']) {
      await run('avatar.step', p)
      await page.waitForTimeout(60)
    }
    // Round A6: steps 5-7 and Đã xong load the character's VRM after they show.
    await page.waitForFunction(() => !window.__studio.avatar.stage().loading, null, { timeout: 20000 })
    await page.waitForTimeout(200)
  }
  let m0 = null
  for (let i = 0, same = false; i < 5 && !same; i++) {
    await round()
    const m = await mem()
    same = m.geometries === m0?.geometries && m.textures === m0?.textures
    m0 = m
  }
  for (let i = 0; i < 3; i++) await round()
  const m1 = await mem()
  report.memory = { before: { geometries: m0.geometries, textures: m0.textures, spot: m0.spot }, after: { geometries: m1.geometries, textures: m1.textures, spot: m1.spot } }
  say('memory: geometries', m0.geometries, '->', m1.geometries, '· textures', m0.textures, '->', m1.textures, '· spot', JSON.stringify(m1.spot))
  assert.equal(m1.geometries, m0.geometries, 'geometries grew going through the steps')
  assert.equal(m1.textures, m0.textures, 'textures grew going through the steps')
  assert.deepEqual([m1.spot.geometries, m1.spot.textures], [m0.spot.geometries, m0.spot.textures], 'the spot holds more than the step on view')
  const gl = await v(() => ({ made: window.__gl.length, canvases: [...document.querySelectorAll('canvas')].filter((c) => window.__gl.some((x) => x.canvas === c)).length }))
  report.webgl = { before: glBefore, ...gl }
  say('webgl: contexts made', glBefore, 'before the workspace,', gl.made, 'after; WebGL canvases in the page', gl.canvases)
  assert.equal(gl.made, glBefore, 'the workspace made a WebGL context')
  assert.equal(gl.canvases, 1, 'more than one WebGL canvas in the window')

  // ---- browser ----
  const n0 = (await st()).characters.length
  const made = await run('avatar.create')
  assert(made && (await st()).chosen === made && (await st()).characters.length === n0 + 1, 'create')
  assert.equal(await run('avatar.rename', 'Thử đổi tên'), 'Thử đổi tên')
  // F2 with no name or another character's name: the dialog says so under the field and waits for another one.
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('F2')
  const box = page.locator('[data-dialog] input')
  const wrong = () => box.evaluate((e) => [e.getAttribute('aria-invalid'), document.getElementById(e.getAttribute('aria-describedby'))?.textContent ?? '', document.activeElement === e])
  await box.fill('  ')
  await box.press('Enter')
  assert.deepEqual(await wrong(), ['true', 'Cần một tên.', true], 'F2 without a name')
  await box.fill(' nhân vật MẪU b ')
  await page.click('[data-dialog] [data-hook="dialog-footer"] button:last-child')
  assert.deepEqual(await wrong(), ['true', 'Đã có nhân vật tên “nhân vật MẪU b”. Đặt tên khác cho nhân vật này.', true], 'F2 with a name in use')
  await box.fill('Tên khác')
  assert.deepEqual(await wrong(), [null, '', true], 'the words stay while another name is typed')
  await box.press('Enter')
  await page.waitForFunction((id) => window.__studio.avatar.state().characters.find((c) => c.id === id).name === 'Tên khác', made, { timeout: 5000 })
  assert.equal(await run('avatar.rename', 'Thử đổi tên'), 'Thử đổi tên')
  const copy = await run('avatar.duplicate')
  assert(copy && copy !== made && (await byName('Thử đổi tên (bản sao)')), 'duplicate')
  // Delete asks first: the dialog, then Hủy keeps it.
  const asking = run('avatar.delete')
  await page.waitForSelector('[data-dialog][role="alertdialog"]', { timeout: 5000 })
  await page.keyboard.press('Escape')
  await asking
  assert((await st()).characters.some((x) => x.id === copy), 'Hủy deleted the character')
  assert.equal(await run('avatar.delete', true), true)
  assert(!(await st()).characters.some((x) => x.id === copy), 'delete')
  // The bin gives it back: Ctrl+Z whatever character is chosen by then, Ctrl+Shift+Z again, and the message's Hoàn tác.
  const has = (on) => page.waitForFunction(([id, want]) => { const s = window.__studio.avatar.state(); return s.characters.some((x) => x.id === id) === want && (!want || s.chosen === id) }, [copy, on], { timeout: 5000 })
  const said = page.locator('[data-hook="toast"]').filter({ hasText: 'Đã xóa Thử đổi tên (bản sao)' }).locator('button').first()
  assert.equal(await said.textContent(), 'Hoàn tác', 'the message of a delete has no Hoàn tác')
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z'); await has(true)
  await page.keyboard.press('Control+Shift+z'); await has(false)
  await page.keyboard.press('Control+z'); await has(true)
  assert.equal(await run('avatar.delete', true), true)
  await page.locator('[data-hook="toast"]').filter({ hasText: 'Đã xóa Thử đổi tên (bản sao)' }).locator('button').last().click(); await has(true)
  assert.equal((await v(() => window.__studio.avatar.state().characters.find((x) => x.id === window.__studio.avatar.state().chosen))).name, 'Thử đổi tên (bản sao)', 'the character came back under another name')
  assert.equal(await run('avatar.delete', true), true)
  const imported = await v(() => window.__studio.commands.run('avatar.import', new File([new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])], 'Nhập thử.charakit')))
  assert(imported && (await byName('Nhập thử')), 'import')
  // The same file again is taken; the two rows say when each was last changed (or its id), the others nothing more.
  const twinsOf = (name) => v((n) => [...document.querySelectorAll('#studio [data-avatar]')].filter((r) => r.querySelector('[data-hook="avatar-name"]').textContent === n).map((r) => r.querySelector('[data-hook="avatar-twin"]').textContent), name)
  await frames() // its row is drawn in the next frame
  assert.deepEqual(await twinsOf('Nhập thử'), [''])
  const twice = await v(() => window.__studio.commands.run('avatar.import', new File([new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])], 'Nhập thử.charakit')))
  await frames()
  const twins = await twinsOf('Nhập thử')
  report.twins = twins
  assert(twins.length === 2 && twins[0] !== twins[1] && twins.every(Boolean), 'two characters of one name look the same: ' + twins)
  assert.deepEqual(await twinsOf('Nhân vật mẫu C'), [''])
  assert(await run('avatar.pick', twice) && (await run('avatar.delete', true)), 'the second import is not deleted')
  // Shift+N pressed twice at once: two characters, each with its own name.
  const pair = await v(() => Promise.all([0, 1].map(() => window.__studio.commands.run('avatar.create'))))
  const names = (await st()).characters.filter((c) => pair.includes(c.id)).map((c) => c.name)
  assert(names.length === 2 && names[0] !== names[1], 'two characters made at once share a name: ' + names)
  for (const id of pair) assert(await run('avatar.pick', id) && (await run('avatar.delete', true)), 'not deleted')
  await run('avatar.pick', imported)
  await v(() => window.__studio.commands.run('avatar.import', new File([new Uint8Array([1, 2, 3])], 'hỏng.charakit')))
  const refused = await v(() => window.__studio.avatar.state().log[0])
  assert(/Không nhập được: .*charakit/.test(refused), 'a bad .charakit: ' + refused)
  say('browser: create, rename, duplicate, delete (asked), import; bad file:', refused)

  // ---- request ----
  // UX8: the pane's foot. One main button (the kit's default variant), inside the inspector, with its words on screen.
  const foot = () =>
    v(() => {
      const box = document.querySelector('#studio [data-ui="avatar-action"]'),
        seen = [...box.querySelectorAll('button')].filter((n) => n.checkVisibility()),
        pane = document.querySelector('#studio [data-ui="inspector"]').getBoundingClientRect(),
        r = box.getBoundingClientRect(),
        bar = box.querySelector('[role="progressbar"]'),
        note = document.querySelector('#studio [data-ui="inspector"] [data-why="step-action"]')
      return {
        main: seen.filter((n) => n.dataset.variant === 'default').map((n) => [n.textContent, n.disabled]),
        inside: r.height > 0 && r.top >= pane.top && r.bottom <= pane.bottom + 1,
        note: note.checkVisibility() ? note.textContent : '',
        progress: bar.checkVisibility() ? bar.getAttribute('aria-valuenow') : null,
        step: document.querySelector('#studio [data-ui="avatar-steps"] [aria-current="step"]')?.dataset.step,
        camera: document.querySelector('#studio [data-ui="camera"]').checkVisibility(),
      }
    })
  report.foot = {}
  for (const c of (await st()).characters) {
    await run('avatar.pick', c.id)
    await page.waitForTimeout(900)
    const f = (report.foot[c.place] = await foot())
    assert(f.inside && f.main.length === 1 && f.step === c.place, `${c.place}: the pane's foot ${JSON.stringify(f)}`)
    // The two picture steps lie over the whole picture: no camera bar on them.
    assert.equal(f.camera, !['source', 'images'].includes(c.place), `${c.place}: the camera bar`)
    if (c.place !== 'finished') assert(f.note && (!f.main[0][1] || /^Chưa nhờ được: /.test(f.note)), `${c.place}: the button is off without a word: ${JSON.stringify(f)}`)
  }
  say('foot:', JSON.stringify(report.foot))
  await run('avatar.pick', b.id)
  const asked = run('avatar.ask', 'materials')
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
  const draftText = await v(() => document.querySelector('[data-dialog="request"] textarea').value)
  assert(/Tách phần, UV, texture và ghép/.test(draftText), 'the draft: ' + draftText)
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await asked
  await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
  const rid = (await st()).request.id
  await agent('begin', rid)
  await refresh()
  s = await st()
  const lockedUi = await v(() => ({
    // The steps already passed stay open to look at (HU8).
    strip: [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')].every((b) => b.disabled === (b.dataset.state === 'ahead')),
    rename: window.__studio.commands.list().find((c) => c.id === 'avatar.rename').enabled,
    tasks: window.__studio.tasks.list().map((t) => t.label),
    row: document.querySelector(`#studio [data-avatar][aria-pressed="true"]`)?.dataset.job,
  }))
  report.locked = lockedUi
  assert(s.locked && lockedUi.strip && !lockedUi.rename && lockedUi.row === 'lock', 'begin does not lock: ' + JSON.stringify({ s, lockedUi }))
  assert(lockedUi.tasks.some((t) => /Agent: Tách phần/.test(t)), 'no task for the agent: ' + lockedUi.tasks)
  await agent('progress', rid, { step: 2, line: 'đang trải UV' })
  await refresh()
  const working = await foot()
  assert(working.progress === '43' && !working.main.length && working.inside, 'the progress beside the step: ' + JSON.stringify(working))
  await v(() => window.__studio.ui.show('dock:progress'))
  const dock = await v(() => ({ now: document.querySelector('#studio [data-hook="request-steps"] li[data-state="now"]')?.textContent, line: document.querySelector('#studio [data-hook="request-line"]')?.textContent, task: window.__studio.tasks.list()[0] }))
  const logged = await progressPane()
  assert(logged.lines > 0 && logged.says === false, 'the log says it is empty beside its lines: ' + JSON.stringify(logged))
  assert(/Trải UV/.test(dock.now) && dock.line === 'đang trải UV' && dock.task.done === 3, 'progress in the dock: ' + JSON.stringify(dock))
  await v(() => window.__studio.tasks.cancel(window.__studio.tasks.list()[0].id))
  await page.waitForFunction(() => !window.__studio.avatar.state().request, null, { timeout: 5000 })
  await frames()
  s = await st()
  assert(!s.locked && s.place === 'candidates' && !(await v(() => window.__studio.tasks.list().length)), 'Dừng: ' + JSON.stringify(s))
  // Again, to the end.
  const again = run('avatar.ask', 'materials')
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await again
  await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
  const rid2 = (await st()).request.id
  await agent('begin', rid2)
  await agent('progress', rid2, { step: 4 })
  await agent('complete', rid2)
  await refresh()
  s = await st()
  assert(!s.request && s.place === 'proportion', 'complete does not move the character on: ' + JSON.stringify(s))
  // A failure stays until closed.
  const third = run('avatar.ask')
  await page.waitForSelector('[data-dialog="request"] [data-act="copy-request"]', { timeout: 5000 })
  await page.click('[data-dialog="request"] [data-act="copy-request"]')
  await third
  await page.waitForFunction(() => window.__studio.avatar.state().request?.stage === 'copied', null, { timeout: 5000 })
  const rid3 = (await st()).request.id
  await agent('begin', rid3)
  await agent('fail', rid3, 'Tripo hết lượt')
  await refresh()
  const failed = await v(() => document.querySelector('#studio [data-hook="request-fault"]')?.textContent)
  assert(/Tripo hết lượt/.test(failed), 'the failure is not shown: ' + failed)
  assert.equal(await run('avatar.stop'), true)
  assert(!(await st()).request, 'avatar.stop did not close the failure')
  report.request = { log: (await st()).log.slice(0, 12) }
  say('request: copied, locked, progress, stopped, completed (to Tỉ lệ), failed and closed')

  // ---- undo ----
  const a = await byName('Nhân vật mẫu A')
  await run('avatar.pick', a.id)
  await v(() => window.__studio.ui.show('tab:step'))
  await page.waitForTimeout(200)
  const setBox = (sel, value) => v(([sel, value]) => { const e = document.querySelector(sel); e.value = value; e.dispatchEvent(new Event('change')) }, [sel, value])
  const early = () => v((id) => window.__studio.avatar.api.getEarly(id).then((e) => e.features), a.id)
  await setBox('#studio [data-field="features"]', 'Tóc bạc, mắt xanh')
  await page.waitForTimeout(150)
  assert.equal(await early(), 'Tóc bạc, mắt xanh')
  assert(await v(() => window.__studio.history.undo()))
  await page.waitForTimeout(150)
  assert.equal(await early(), '', 'undo does not take the features back')
  assert(await v(() => window.__studio.history.redo()))
  await page.waitForTimeout(150)
  assert.equal(await early(), 'Tóc bạc, mắt xanh', 'redo')
  await v(() => window.__studio.ui.show('tab:vrm'))
  await page.waitForTimeout(200)
  const author = () => v((id) => window.__studio.avatar.api.getCharacter(id).then((d) => d.info.author), a.id)
  await setBox('#studio [data-info="author"]', 'Vesper')
  await page.waitForTimeout(150)
  assert.equal(await author(), 'Vesper')
  await page.keyboard.press('Escape')
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(200)
  assert.equal(await author(), '', 'Ctrl+Z does not take the author back')
  // A name in use is refused under the box, as F2 does, and stays to be corrected, a poll later too; a free one is saved.
  const nameBox = page.locator('#studio [data-info="name"]')
  const b0 = (await byName('Nhân vật mẫu B')).name
  const named = async (name) => {
    await nameBox.fill(name)
    await nameBox.press('Tab')
    await v(() => window.__studio.avatar.refresh())
    await page.waitForTimeout(200)
    return [await nameBox.inputValue(), await nameBox.evaluate((e) => (e.hasAttribute('aria-invalid') ? document.getElementById(e.getAttribute('aria-describedby')).textContent : '')), (await st()).characters.find((x) => x.id === a.id).name]
  }
  report.name = [await named(b0), await named(''), await named('Nhân vật mẫu A2'), await named(a.name)]
  assert.deepEqual(report.name, [[b0, `Đã có nhân vật tên “${b0}”. Đặt tên khác cho nhân vật này.`, a.name], ['', 'Cần một tên.', a.name], ['Nhân vật mẫu A2', '', 'Nhân vật mẫu A2'], [a.name, '', a.name]], 'the name in Thông tin VRM: ' + JSON.stringify(report.name))
  report.undo = await v(() => window.__studio.history.list())
  say('undo: features and author saved, undone, redone')

  // ---- remake ----
  await run('avatar.pick', b.id)
  // ---- drop: past Nguồn a picture is refused in words, and never opened by the browser
  const drop = async (sel, kind, name) => {
    const at = page.locator(`#studio ${sel}:visible`).first()
    await at.waitFor({ timeout: 5000 })
    return at.evaluate(dropped, [kind, name])
  }
  const dropped = async (at, [kind, name]) => {
    const c = Object.assign(document.createElement('canvas'), { width: 30, height: 40 })
    c.getContext('2d').fillRect(5, 5, 20, 30)
    const file = kind === 'png' ? new File([await new Promise((r) => c.toBlob(r, 'image/png'))], name, { type: 'image/png' }) : new File([new Uint8Array(kind === 'kit' ? [0x50, 0x4b, 3, 4, 0, 0] : [1, 2, 3])], name)
    const data = new DataTransfer()
    data.items.add(file)
    return ['dragover', 'drop'].map((type) => {
      const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data })
      at.dispatchEvent(e)
      return e.defaultPrevented
    })
  }
  assert.deepEqual(await drop('[data-avatar]', 'png', 'a.png'), [true, true], 'the browser opens a dropped picture')
  const says = (hasText) => page.locator('[data-hook="toast"]').filter({ hasText }).waitFor({ timeout: 5000 })
  await says('Chưa nhận ảnh: chỉ ở bước Nguồn.')
  // A model in another format, or any other file, is no broken .charakit: the message says what this step takes.
  await drop('[data-avatar]', 'other', 'keeper.glb')
  await says('Chưa nhận keeper.glb: ở bước này chỉ thả được tệp .charakit')
  await run('avatar.step', 'images')
  // Looking back: going back undoes the steps after, so it is offered, but nothing here is the page's main button.
  await run('ui.show', 'tab:step')
  await page.waitForFunction(() => document.querySelector('#studio [data-cmd="avatar.remake"]')?.checkVisibility(), null, { timeout: 5000 })
  report.lookingBack = await v(() => [...document.querySelectorAll('#studio [data-ui="avatar-action"] button')].filter((e) => e.checkVisibility()).map((e) => [e.dataset.cmd, e.dataset.variant]))
  assert.deepEqual(report.lookingBack, [['avatar.remake', 'outline']], 'the buttons of a step looked back on')
  const back = await run('avatar.remake', { copy: false })
  s = await st()
  assert(back === b.id && s.place === 'images' && s.viewing === 'images', 'remake: ' + JSON.stringify(s))
  await page.waitForFunction(() => window.__studio.avatar.early.state().loaded, null, { timeout: 5000 })
  await drop('[data-avatar]', 'other', 'đầu.obj')
  await says('Chưa nhận đầu.obj: để dùng mesh của bạn, chọn “Tệp FBX của tôi”')
  await run('avatar.meshSource', 'file')
  await drop('[data-avatar]', 'other', 'đầu.vrm')
  await says('Chưa nhận đầu.vrm: bước này nhận mesh của bạn dạng tệp FBX nhị phân')
  await run('avatar.meshSource', 'tripo')
  say('remake: back to', s.place)

  // ---- poll and idle ----
  await v(() => {
    const api = window.__studio.avatar.api
    window.__lists = 0
    const list = api.listCharacters
    api.listCharacters = (...x) => (window.__lists++, list.apply(api, x))
  })
  await page.waitForTimeout(4500)
  const shownPolls = await v(() => window.__lists)
  const idle = await v(() => new Promise((done) => {
    let n = 0
    const o = new MutationObserver((l) => (n += l.filter((r) => r.type === 'childList' && r.target.closest?.('[data-ui="browser"], [data-ui="inspector"], [data-ui="dock"], [data-ui="avatar-steps"], [data-ui="avatar-frame"]')).length))
    o.observe(document.querySelector('#studio'), { subtree: true, childList: true })
    setTimeout(() => (o.disconnect(), done(n)), 4500)
  }))
  await page.screenshot({ path: path.join(outDir, 'studio-avatar.png') })
  await v(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForTimeout(300)
  await v(() => (window.__lists = 0))
  await page.waitForTimeout(4500)
  const hiddenPolls = await v(() => window.__lists)
  report.poll = { shown: shownPolls, hidden: hiddenPolls, idleChildList: idle }
  say('poll: in 4.5 s', shownPolls, 'while shown,', hiddenPolls, 'while hidden; idle childList records', idle)
  assert(shownPolls >= 2, 'the list is not asked for again while the workspace shows')
  assert.equal(hiddenPolls, 0, 'the list is asked for while the workspace is hidden')
  assert.equal(idle, 0, 'the idle workspace writes the DOM')
  assert.equal((await v(() => window.__studio.avatar.stage())).visible, false, 'the spot stays on stage after leaving')

  // ---- start ----
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await refresh()
  if ((await st()).request) await run('avatar.stop', true)
  for (const c of (await st()).characters) {
    await run('avatar.pick', c.id)
    assert(await run('avatar.delete', true), 'not deleted: ' + c.name)
  }
  await frames()
  const start = await v(() => {
    const seen = (n) => !!n && n.checkVisibility(),
      box = document.querySelector('#studio [data-ui="avatar-start"]')
    return {
      shown: seen(box),
      said: document.querySelector('#studio').innerText.match(/Chưa có nhân vật/g)?.length ?? 0,
      chosen: /Chưa chọn nhân vật/.test(document.querySelector('#studio').innerText),
      cards: [...box.querySelectorAll('button')].map((n) => n.dataset.cmd),
      road: [...document.querySelectorAll('#studio [data-hook="avatar-road"] li')].filter(seen).length,
      rest: ['[data-ui="avatar-steps"]', '[data-ui="avatar-frame"]', '[data-hook="avatar-tools"]', '[data-ui="camera"]', '[data-ui="avatar-action"]'].filter((q) => [...document.querySelectorAll('#studio ' + q)].some(seen)),
    }
  })
  report.start = start
  assert.deepEqual(start, { shown: true, said: 1, chosen: false, cards: ['avatar.create', 'avatar.import'], road: 7, rest: [] }, 'the first page')
  await page.focus('#studio [data-ui="avatar-start"] [data-cmd="avatar.create"]')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__studio.avatar.state().characters.length === 1, null, { timeout: 5000 })
  await page.waitForSelector('#studio [data-act="source-drop"]', { state: 'visible', timeout: 5000 })
  assert.equal(await v(() => document.querySelector('#studio [data-ui="avatar-start"]').checkVisibility()), false, 'the cards stay after the first character')
  assert.equal(await v(() => document.activeElement.dataset.avatar), (await st()).chosen, 'the keyboard is lost after the first character')
  say('start: one message, two cards, seven steps; a card made the first character')

  // ---- drop ----
  const sourced = () => page.waitForFunction(() => window.__studio.avatar.state().characters.length === 1 && window.__studio.avatar.early.state().source?.width === 30, null, { timeout: 5000 })
  assert.deepEqual(await drop('[data-hook="avatar-tips"]', 'png', 'a.png'), [true, true], 'a picture on the Bước pane')
  await sourced()
  assert(await run('avatar.delete', true))
  await frames()
  assert.deepEqual(await drop('[data-ui="avatar-start"] [data-cmd="avatar.create"]', 'png', 'a.png'), [true, true], 'a picture on the first card')
  await sourced()
  assert.deepEqual(await drop('[data-avatar]', 'kit', 'Thả vào.charakit'), [true, true], 'a .charakit on the list')
  await page.waitForFunction(() => window.__studio.avatar.state().characters.some((c) => c.name === 'Thả vào'), null, { timeout: 5000 })
  await drop('[data-avatar]', 'other', 'ghi chú.txt')
  await says('Chưa nhận ghi chú.txt: bước này nhận ảnh (PNG, JPEG hoặc WebP) hoặc tệp .charakit.')
  await drop('[data-avatar]', 'other', 'thân.OBJ')
  await says('Mesh của bạn thì đưa vào ở bước sau, bước Ảnh, dạng tệp FBX nhị phân.')
  assert.deepEqual(await drop('[data-avatar]', 'other', 'hỏng.charakit'), [true, true], 'a broken .charakit on the list')
  await page.waitForFunction(() => /^Không nhập được: /.test(window.__studio.avatar.state().log[0]), null, { timeout: 5000 })
  say('drop: a picture and a .charakit taken anywhere, another file refused with what the step takes')
  await page.close()
  assert.deepEqual(errors, [], 'page errors')
} finally {
  fs.writeFileSync(path.join(outDir, 'studio-avatar.json'), JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
say('passed ->', path.join(outDir, 'studio-avatar.json'))
