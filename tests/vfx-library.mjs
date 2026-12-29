// Studio v2 V4: the card grid of the "Thư viện VFX" workspace, on harbour, on a build served by vite preview (headless, muted,
// port 14247). Studio Demo's own rooms and the blade of its fight are in projects/studio-demo/tests/browser/effects-place.mjs.
// The bars of docs/studio/guide.md:
//   grid     a card for every effect of manifest.json; "impact-frame" leaves 2; the group screen leaves 2; opening the grid asks for exactly one image,
//            the atlas, at most 1.5 MB, and no .js under /vfx-vendor/; (UX11) at 1366 x 768 at least 12 cards are
//            whole in the main region and a scroll of 120 frames has a median frame of at most 17.5 ms
//            "chém lửa" and "fire slash" find what they mean, on an English page too, a name with the word itself first
//            Hiệu ứng kế goes through the cards found, not the whole catalogue
//   filters  (V3) "water" and "continuous" are two clicks and leave the one effect that is both; the groups count what is
//            left; a chip pressed again is off; Bỏ lọc clears; the filters are not over the test rooms
//   adjust   (V3) an Eteru effect on the stage has three colours and five numbers: a colour changes the picture and links no
//            program, Ctrl+Z and "Về bản gốc" give the picture before back exactly, a speed changes the bar's length, the
//            changes are copied as the engine reads them and a reload keeps them (the card says "Đã sửa" and the new
//            length); an effect of 00GameDevs has no such controls. That they are saved: tests/project-windows.mjs
//   rooms    (UX11) the test rooms are cards of the group Phòng thử: Mở phòng shows one in place of the grid, with no frame
//            of the item on stage between them, Về lưới brings the grid back, and the card keeps the room's last picture. A room not opened yet has its cell of the
//            project's one picture, asked for when the group shows; a room the project has none of, the icon. Harbour has no
//            picture of the rooms: the test lends it one sheet
//   groups   while a room or an effect shows, the list marks the group it is in, and Về lưới comes back to its card; a
//            group pressed then goes back to the grid, on that group
//   card     choosing a card asks for nothing, Thử trên sân for exactly its one effect file (an Eteru card: the engine and its
//            presets); the inspector shows the source's licence ("MIT · © 2026 00GameDevs", "Apache-2.0 · SunneV, …"), the
//            page, the first 12 characters of the sha256 and the two three versions; no kit or dossier button
//   thumbs   every sha256 of vendor/thumbs/thumbs.json equals manifest.json (Node)
//   follow   (V7) an effect that can follow a move offers it first and takes it when a clip plays: Rock Splitter finds the one
//            swing of HBR_H1 and draws at it, the two of HBR_H2 once that clip is picked, Boot Prints in Clay the steps of
//            jog, Ember Arrow its throws; the second round of each links 0 programs, the lights stay as many, and nothing is
//            left in the scene. What the trails and prints touch is checked in Node (tests/vfx-follow.mjs)
//   place    with no anchor chosen an effect goes to the hand that holds the boathook; the blade of a fight is not
//            offered, harbour has none; the play bar is there with the keeper, and not under the grid
//   scene    fireball in that hand while the keeper hooks twice: within 5 cm of the bone at three sampled frames, the hand
//            having moved in between; its second play links 0 programs; the scene's lights stay as many
//   left     a reload brings back the group, the card chosen and where it goes on the character
//   cost     the frame-contract sample at frame 44 adds 2 draw calls
//   panel    with the effect on the stage every control of Hiệu ứng has a name in words, a list's arrow is in its box and
//            the link has the text's colour
//   esc      Esc goes back from an effect to the grid, after a number half typed and the field; a test room stays open
//   absent   no "Đặt vào cảnh" in the DOM for an effect outside tools/studio/vfx-scene-ok.json
//   fail     (U1.2, HU1, seven pages of its own; alone with `fail` after the folder) gone: the grid's, the rooms' and the
//            project panel's chunks and one card's file, each answered with 404, or with the page in its place, as after an
//            update: the grid's page shows "Không mở được …" (role=alert, data-lazy="failed"), a room and a command a
//            message, the card's Hiệu ứng tab data-fail, each saying what helps when, with Thử lại (lib.load, lib.room; in a
//            command's message Chép chi tiết) and Tải lại trang (page.reload) beside it, reached with Tab. With a sound level
//            not saved the browser asks before it reloads, and staying keeps everything; the command pressed again after
//            that says it again. Thử lại asks the server again, and
//            with the file let through it opens what failed, with its styles. Then two cards picked at once, the first one's
//            file held back 1.5 s: the second stays the one shown.
//            cut: every file cut off at once, as when the network goes: Thử lại brings the grid, Hồ sơ and a room with all
//            they import. A chunk with a bug in it has Thử lại alone. Tải lại trang loads the same address again
//            searched: the search (Ctrl+K) asks for the grid's chunk while the network is gone, then the grid opens with its
//            styles. beside: while the grid's file is missing, and a look for it breaks off or gets no answer, a room and Hồ sơ open
//            as ever, and the grid's Thử lại says what helps, at the latest when its time is up
//            in place: a page (200) where the styles or all files of a part are asked for, which Chrome takes for a
//            stylesheet without rules: the grid and Hồ sơ say so and come with their styles after Thử lại; a room that a
//            loaded file with a lost import keeps shut has Tải lại trang alone
//            own: what the project loads itself (harbour's list of sounds) has Tải lại trang alone, as asking again brings
//            nothing in Chrome: the Thư viện SFX, with every file cut off, and the sounds on a character
//   node tests/vfx-library.mjs <buildDir> [fail]
import './lib/harbour.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { buildDir, launch, requests } from './lib/studio-page.mjs'

const USAGE = 'node tests/vfx-library.mjs <buildDir>'
const outDir = buildDir(USAGE, true)
const manifest = JSON.parse(readFileSync('vendor/00gamedevs/manifest.json', 'utf8'))
const eteru = JSON.parse(readFileSync('vendor/eteru/manifest.json', 'utf8'))
const spells = (await import('../tools/studio/vfx-spells.mjs')).studioSpells()
const ALL = manifest.assets.length + eteru.assets.length + spells.assets.length
const thumbs = JSON.parse(readFileSync('vendor/thumbs/thumbs.json', 'utf8'))
const sceneOk = JSON.parse(readFileSync('tools/studio/vfx-scene-ok.json', 'utf8'))
const say = (...a) => console.log('[vfx-library]', ...a)

// ---- thumbs (Node) ----
{
  const sha = Object.fromEntries(manifest.assets.map((e) => [e.id, e.sha256]))
  assert.equal(thumbs.effects.length, manifest.assets.length, 'thumbs.json has ' + thumbs.effects.length + ' effects')
  for (const t of thumbs.effects) assert.equal(t.sha256, sha[t.id], 'thumbs.json sha256 of ' + t.id)
  const bytes = statSync('vendor/thumbs/00gamedevs.webp').size
  assert(bytes <= 1.5 * 1024 * 1024, 'atlas ' + bytes + ' B')
  // Eteru's sheet: a cell for each effect shown, taken from the preset it has now.
  const presets = JSON.parse(readFileSync('vendor/eteru/presets.json', 'utf8')), own = JSON.parse(readFileSync('vendor/thumbs/eteru.json', 'utf8'))
  assert.deepEqual(own.effects.map((t) => [t.id, t.sha256]), eteru.assets.map((e) => [e.id, createHash('sha256').update(JSON.stringify(presets[e.preset])).digest('hex')]), 'eteru.json')
  assert(statSync('vendor/thumbs/eteru.webp').size <= 1.5 * 1024 * 1024)
  const studio = JSON.parse(readFileSync('vendor/thumbs/studio.json', 'utf8'))
  assert.deepEqual(studio.effects, spells.assets.map(({ id, sha256 }, cell) => ({ id, cell, sha256 })), 'studio.json')
  const size = statSync('vendor/thumbs/studio.webp').size
  assert(size > 0 && size <= 1.5 * 1024 * 1024)
  say('thumbs: ' + ALL + ' from three sources, Studio atlas', size, 'B')
}

// ---- fail (U1.2, HU1): lazy chunks and card files that do not load, and fast picks ----
const HELPS = 'Phần này của trang không tải về được. Nếu mạng vừa ngắt một lúc, hãy thử lại. Nếu Studio đã được cập nhật sau khi bạn mở trang này, hãy tải lại trang.'
const ALONE = 'Phần này của trang không tải về được, và thử lại cũng không lấy được nó. Hãy tải lại trang.'
const TOASTS = 'section[data-ui="toasts"]'
const GRID = '#studio [data-main="library"] [data-lazy="failed"]'
async function failPage() {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const v = (fn, arg) => p.evaluate(fn, arg)
  /** Answer the requests whose path matches `re` as `how` says until let through: "gone", with a 404, or "page", with the
   *  page in its place, as servers do after an update; "cut", as when the network goes; "never"; else with that text as the file.
   *  Returns the release; `asked` counts them. */
  async function block(re, how = 'gone') {
    const hit = (u) => re.test(new URL(u).pathname)
    const handler = (route) => {
      release.asked++
      if (how === 'never') return
      if (how === 'cut') return route.abort()
      if (how === 'gone' || how === 'page') return route.fulfill({ status: how === 'gone' ? 404 : 200, contentType: 'text/html', body: '<!doctype html><p>Not found' })
      return route.fulfill({ contentType: 'text/javascript', body: how })
    }
    const release = Object.assign(() => p.unroute(hit, handler), { asked: 0 })
    await p.route(hit, handler)
    return release
  }
  /** What a block that failed says, and its buttons. */
  const told = (sel) => v((sel) => { const e = document.querySelector(sel); return { role: e.getAttribute('role'), says: [...e.querySelectorAll('p, :scope > span')].map((x) => x.textContent), buttons: [...e.querySelectorAll('button')].map((b) => [b.dataset.cmd ?? '', b.textContent]) } }, sel)
  /** The rules of a stylesheet that is in the page, 0 for one that did not come (which may not be read). The grid's is ui/thumbgrid.css,
   *  which Thư viện động tác uses too. */
  const rules = (name) => v((name) => [...document.styleSheets].filter((x) => x.href?.includes('/assets/' + name + '-')).reduce((n, x) => { try { return n + x.cssRules.length } catch { return n } }, 0), name)
  const focused = () => v(() => document.activeElement.dataset.cmd || document.activeElement.textContent)
  const ready = async () => {
    await p.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
    // With what the project loads itself at the start, which is not what is cut off here.
    await v(async () => void (await window.__studio.ready))
  }
  await p.goto(demoURL(base + 'studio?item=keeper'))
  await ready()
  return { p, v, errors, block, told, rules, focused, ready }
}
const BOTH = (cmd) => [[cmd, 'Thử lại'], ['page.reload', 'Tải lại trang']]

async function failures() {
  const { p, v, errors, block, told, rules, focused } = await failPage()
  const report = {}
  try {
    // Work that only this page has: a level of a sound.
    await v(() => window.__studio.ui.show('ws:sfx'))
    await p.click('#studio [data-sfx="slot:clang"]')
    const level = p.locator('#studio [data-hook="sfx-level"] input[type="number"]')
    await level.fill('140')
    await level.press('Enter')
    const leaving = []
    p.on('dialog', (d) => (leaving.push(d.type()), d.dismiss()))

    // The grid's chunk, gone with its styles.
    const lib = await block(/\/assets\/(library-[^/]+|thumbgrid-[^/]+\.css)$/)
    await v(() => window.__studio.ui.show('ws:library'))
    await p.waitForSelector(GRID, { timeout: 15000 })
    report.grid = { ...(await told(GRID)), built: await v(() => !!window.__studio.vfx.library()) }
    assert.deepEqual(report.grid, { role: 'alert', says: ['Không mở được lưới hiệu ứng.', HELPS], buttons: BOTH('lib.load'), built: false }, 'grid chunk gone: ' + JSON.stringify(report.grid))
    report.grid.beside = await v((sel) => new Set([...document.querySelectorAll(sel + ' button')].map((b) => b.offsetTop)).size === 1, GRID)
    assert(report.grid.beside, 'the two buttons are not beside each other')
    // Still gone: the server is asked again, and both stay.
    const first = lib.asked
    await p.click(GRID + ' button')
    await p.waitForSelector(GRID, { timeout: 15000 })
    report.grid.still = { asked: lib.asked > first, buttons: (await told(GRID)).buttons.length }
    assert.deepEqual(report.grid.still, { asked: true, buttons: 2 }, 'Thử lại while the file is gone: ' + JSON.stringify(report.grid.still))
    // By keyboard: Tab goes from one to the other, Enter asks about the level first, and staying keeps the page.
    await v(() => (window.__stayed = true))
    await p.focus(GRID + ' [data-cmd="lib.load"]')
    await p.keyboard.press('Tab')
    report.grid.tab = await focused()
    await p.keyboard.press('Enter')
    await p.waitForTimeout(800)
    report.grid.reload = { leaving: [...leaving], stayed: await v(() => !!window.__stayed), buttons: (await told(GRID)).buttons.length }
    assert.deepEqual([report.grid.tab, report.grid.reload], ['page.reload', { leaving: ['beforeunload'], stayed: true, buttons: 2 }], 'Tải lại trang with a level not saved: ' + JSON.stringify(report.grid))
    await lib()
    await p.focus(GRID + ' [data-cmd="lib.load"]')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 15000 })
    report.grid.again = { ...(await v(() => ({ cards: window.__studio.vfx.library().count(), left: document.querySelectorAll('#studio [data-main="library"] [data-lazy]').length }))), styled: (await rules('thumbgrid')) > 0 }
    assert.deepEqual(report.grid.again, { cards: ALL, left: 0, styled: true }, 'Thử lại on the grid: ' + JSON.stringify(report.grid.again))

    // The rooms' chunk: the message offers both, and is held while the focus goes from one to the other.
    const rooms = await block(/\/assets\/rooms-[^/]+\.js$/, 'page')
    report.room = { thrown: await v(() => window.__studio.vfx.open('eclipse').then(() => null, (e) => e.message)), ...(await told(TOASTS + ' [role="alert"]')) }
    assert(report.room.thrown, 'the room opened without its chunk')
    assert.deepEqual([report.room.says, report.room.buttons.map((b) => b[1])], [['Không mở được phòng "eclipse": ' + HELPS], ['Thử lại', 'Tải lại trang']], 'room chunk gone: ' + JSON.stringify(report.room))
    const roomToast = p.locator(TOASTS + ' [role="alert"]', { hasText: 'Không mở được phòng' })
    await roomToast.getByRole('button', { name: 'Thử lại' }).focus()
    await p.keyboard.press('Tab')
    report.room.tab = [await focused(), await v((s) => document.querySelector(s).hasAttribute('data-paused'), TOASTS)]
    assert.deepEqual(report.room.tab, ['Tải lại trang', true])
    await p.keyboard.press('Enter')
    await p.waitForTimeout(800)
    assert.deepEqual([leaving.length, await v(() => !!window.__stayed)], [2, true], 'Tải lại trang in the message with a level not saved')
    await v(() => window.__studio.vfx.open('eclipse').catch(() => {}))
    await rooms()
    await roomToast.last().getByRole('button', { name: 'Thử lại' }).click()
    await p.waitForFunction(() => window.__studio.vfx.room()?.id === 'eclipse', null, { timeout: 15000 })
    await v(() => window.__studio.vfx.close())

    // A command whose chunk is gone: its message has the details too; pressed again once the file is there, it works.
    const panel = await block(/\/assets\/panel-[^/]+$/)
    await v(() => window.__studio.commands.list().find((c) => c.id === 'project.edit').title).then((title) => (report.command = { title }))
    await p.locator('#studio [data-cmd="project.edit"]').first().click()
    const commandToast = p.locator(TOASTS + ' [role="alert"]', { hasText: report.command.title })
    await commandToast.waitFor({ timeout: 15000 })
    Object.assign(report.command, { says: await commandToast.locator('span').textContent(), buttons: await commandToast.locator('button').allTextContents() })
    assert.deepEqual([report.command.says, report.command.buttons], [report.command.title + ': ' + HELPS, ['Tải lại trang', 'Chép chi tiết']], 'a command whose chunk is gone: ' + JSON.stringify(report.command))
    // Tải lại trang closes it; whoever then stays and presses the command again is told again.
    await commandToast.getByRole('button', { name: 'Tải lại trang' }).click()
    await p.waitForTimeout(300)
    assert.deepEqual([leaving.length, await commandToast.count()], [3, 0])
    await p.locator('#studio [data-cmd="project.edit"]').first().click()
    await commandToast.waitFor({ timeout: 5000 })
    // It still reaches the console, as every failure of a command does.
    await p.waitForTimeout(200)
    assert.equal(errors.splice(0).length, 2)
    await panel()
    await p.locator('#studio [data-cmd="project.edit"]').first().click()
    await p.waitForSelector('[data-dialog]', { timeout: 15000 })
    await p.keyboard.press('Escape')
    await p.waitForSelector('[data-dialog]', { state: 'detached', timeout: 5000 })

    // One card's file.
    const file = await block(/\/vfx-vendor\/00gamedevs\/fireball\.js$/)
    report.card = { picked: await v(() => window.__studio.vfx.library().view('fireball')) }
    const fail = '#studio [data-hook="card-facts"] [data-fail="fireball"]'
    await p.waitForSelector(fail, { timeout: 5000 })
    report.card.state = { ...(await told(fail)), progress: await v(() => [...document.querySelectorAll('[data-hook="progress"]')].filter((x) => !x.hidden && x.textContent.startsWith('Đang tải')).length) }
    assert.equal(report.card.picked, false, 'a card whose file failed picked as ' + report.card.picked)
    assert(report.card.state.role === 'alert' && report.card.state.says[0].startsWith('Không mở được ') && report.card.state.says[1] === HELPS && report.card.state.progress === 0, 'card file gone: ' + JSON.stringify(report.card))
    assert.deepEqual(report.card.state.buttons, BOTH('lib.room'))
    await file()
    await p.click(fail + ' button')
    await p.waitForFunction(() => window.__studio.vfx.room()?.state?.id === 'fireball', null, { timeout: 15000 })
    report.card.again = await v(() => !document.querySelector('#studio [data-hook="card-facts"] [data-fail]'))
    assert(report.card.again, 'the failure stayed after Thử lại')

    // Two quick picks; the first one's file comes 1.5 s late. The last pick stays shown.
    const [a, b] = manifest.assets.map((e) => e.id).filter((id) => id !== 'fireball').slice(0, 2)
    const late = (u) => new URL(u).pathname === '/vfx-vendor/00gamedevs/' + a + '.js'
    await p.route(late, async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue() })
    report.race = await v(async ([a, b]) => {
      const L = window.__studio.vfx.library()
      const first = L.view(a)
      await new Promise((r) => setTimeout(r, 50))
      await Promise.all([first, L.view(b)])
      return { a, b, room: window.__studio.vfx.room()?.state?.id, picked: L.picked() }
    }, [a, b])
    await p.waitForTimeout(1800)
    report.race.later = await v(() => ({ room: window.__studio.vfx.room()?.state?.id, picked: window.__studio.vfx.library().picked(), active: window.__studio.vfx.active()?.id ?? null }))
    await p.unroute(late)
    assert(report.race.room === b && report.race.picked === b && report.race.later.room === b && report.race.later.picked === b, 'fast picks: ' + JSON.stringify(report.race))
    assert.deepEqual(errors, [], 'page errors in fail: ' + errors.slice(0, 3).join(' | '))
    say('fail, gone', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

/** The network goes for a moment, a part has a bug, and the page is loaded again. */
async function cutOff() {
  const { p, v, errors, block, told, rules, ready } = await failPage()
  const report = {}
  try {
    // Nothing comes: neither the grid's chunk nor its styles nor what it imports, and once the network is back all of it does.
    const grid = await block(/\/assets\/[^/]+\.(js|css)$/, 'cut')
    await v(() => window.__studio.ui.show('ws:library'))
    await p.waitForSelector(GRID, { timeout: 15000 })
    await p.waitForTimeout(300)
    report.grid = { cut: grid.asked, buttons: (await told(GRID)).buttons }
    assert(grid.asked > 3, 'only ' + grid.asked + ' files of the grid were cut off')
    assert.deepEqual(report.grid.buttons, BOTH('lib.load'))
    await p.click(GRID + ' button') // too early: still no network
    await p.waitForSelector(GRID, { timeout: 15000 })
    await grid()
    await p.click(GRID + ' button')
    await p.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 15000 })
    report.grid.styled = await rules('thumbgrid')
    assert(report.grid.styled > 0, 'the grid came without its styles')
    // A room with what it imports; the rooms' own chunk is there by then.
    await v(() => window.__studio.vfx.open('eclipse').then(() => window.__studio.vfx.close()))
    const room = await block(/\/assets\/[^/]+\.(js|css)$/, 'cut')
    await v(() => window.__studio.vfx.open('bloom').catch(() => {}))
    report.room = { cut: room.asked }
    assert(room.asked > 1, 'only ' + room.asked + ' files of the room were cut off')
    await room()
    await p.locator(TOASTS + ' [role="alert"]', { hasText: 'Không mở được phòng' }).getByRole('button', { name: 'Thử lại' }).click()
    await p.waitForFunction(() => window.__studio.vfx.room()?.id === 'bloom', null, { timeout: 15000 })
    // The same chunk asked for from elsewhere is the one that came: the shelf's room is in the grid's.
    await v(() => window.__studio.vfx.shelf('fireball'))
    assert.equal(await v(() => window.__studio.vfx.room()?.state?.id), 'fireball')
    await v(() => window.__studio.vfx.close())

    // Hồ sơ, a pane of the dock.
    const dock = await block(/\/assets\/[^/]+\.(js|css)$/, 'cut')
    await v(() => window.__studio.ui.show('dock:dossier'))
    const dossier = '#studio section[data-pane="dossier"] [data-lazy="failed"]'
    await p.waitForSelector(dossier, { timeout: 15000 })
    report.dossier = await told(dossier)
    assert.deepEqual(report.dossier, { role: 'alert', says: ['Không mở được Hồ sơ.', HELPS], buttons: BOTH('dossier.load') })
    await dock()
    await p.click(dossier + ' button')
    await p.waitForFunction(() => { const s = document.querySelector('#studio section[data-pane="dossier"]'); return !s.querySelector('[data-lazy]') && s.children.length > 0 }, null, { timeout: 15000 })

    // A bug in a part is no reason to load the page again.
    const bug = await block(/\/assets\/panel-[^/]+\.js$/, 'throw new Error("Lỗi thử trong tệp")')
    await v(() => window.__studio.ui.show('ws:sfx'))
    const sfx = '#studio section[data-pane="sounds"] [data-lazy="failed"]'
    await p.waitForSelector(sfx, { timeout: 15000 })
    report.bug = { ...(await told(sfx)), code: await p.textContent(sfx + ' code') }
    assert.deepEqual(report.bug, { role: 'alert', says: ['Không mở được thư viện âm.'], buttons: [['sfx.load', 'Thử lại']], code: 'Lỗi thử trong tệp' }, 'a bug in a chunk: ' + JSON.stringify(report.bug))
    await bug()

    // Nothing unsaved: the page loads again at once, at the address as it stands.
    await v(() => (window.__stayed = true))
    const at = p.url()
    await v(() => window.__studio.commands.run('page.reload'))
    await p.waitForFunction(() => !window.__stayed, null, { timeout: 30000 })
    await ready()
    assert.equal(p.url(), at)
    assert.deepEqual(errors, [], 'page errors in cut: ' + errors.slice(0, 3).join(' | '))
    say('fail, cut', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

const ALL_FILES = /\/assets\/[^/]+\.(js|css)$/
/** The search asks for the grid's chunk before the grid does. */
async function searched() {
  const { p, v, errors, block, rules } = await failPage()
  const report = {}
  try {
    // It wants the names of the effects, which are in the grid's chunk, while there is no network.
    const cut = await block(ALL_FILES, 'cut')
    await p.keyboard.press('Control+k')
    await p.waitForFunction(() => window.__studio.palette.shown)
    await p.keyboard.type('lua')
    await p.waitForTimeout(1500)
    report.cut = cut.asked
    assert(cut.asked > 3, 'the search asked for ' + cut.asked + ' files')
    await v(() => window.__studio.palette.close())
    await cut()
    await v(() => window.__studio.ui.show('ws:library'))
    await p.waitForFunction((sel) => window.__studio.vfx.library() || document.querySelector(sel), GRID, { timeout: 15000 })
    if (await p.locator(GRID).count()) {
      report.failed = true
      await p.click(GRID + ' button')
      await p.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 15000 })
    }
    report.styled = await rules('thumbgrid')
    assert(report.styled > 0, 'the grid came without its styles after the search had asked for them')
    assert.deepEqual(errors, [], 'page errors in searched: ' + errors.slice(0, 3).join(' | '))
    say('fail, searched', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

/** A file of the grid is missing while other parts open. */
async function beside() {
  const { p, v, errors, block, told } = await failPage()
  const report = {}
  try {
    const lib = await block(/\/assets\/library-[^/]+\.js$/)
    await v(() => window.__studio.ui.show('ws:library'))
    await p.waitForSelector(GRID, { timeout: 15000 })
    // From now on a look for a missing file breaks off in the middle ("cut"), or never gets an answer.
    await v(() => {
      const real = window.fetch
      window.__looks = 0
      window.fetch = (url, o) => {
        if (!/again=/.test(url)) return real(url, o)
        window.__looks++
        if (window.__look !== 'cut') return new Promise((_, fail) => o?.signal?.addEventListener('abort', () => fail(o.signal.reason)))
        const body = new ReadableStream({ start: (c) => (c.enqueue(new Uint8Array(500)), void setTimeout(() => c.error(new TypeError('network error')), 50)) })
        return Promise.resolve(new Response(body, { headers: { 'Content-Type': 'text/javascript' } }))
      }
      window.__look = 'cut'
    })
    const opens = (id) => v((id) => Promise.race([window.__studio.vfx.open(id).then(() => 'open', (e) => e.message), new Promise((r) => setTimeout(r, 6000, 'still waiting'))]), id)
    report.cut = { room: await opens('eclipse') }
    assert.equal(report.cut.room, 'open', 'a room while a look for the file of the grid breaks off: ' + report.cut.room)
    await v(() => window.__studio.vfx.close())
    await p.click(GRID + ' button')
    await p.waitForFunction(() => window.__looks > 0, null, { timeout: 5000 })
    await p.waitForSelector(GRID, { timeout: 5000 })
    assert.deepEqual(await told(GRID), { role: 'alert', says: ['Không mở được lưới hiệu ứng.', HELPS], buttons: BOTH('lib.load') }, 'the grid, with a look that broke off')
    await v(() => (window.__look = 'none'))
    const at = Date.now()
    await p.click(GRID + ' button')
    report.none = { room: await opens('bloom') }
    assert.equal(report.none.room, 'open', 'a room while a look for the file of the grid gets no answer: ' + report.none.room)
    await v(() => window.__studio.vfx.close())
    await v(() => window.__studio.ui.show('dock:dossier'))
    await p.waitForFunction(() => { const s = document.querySelector('#studio section[data-pane="dossier"]'); return !s.querySelector('[data-lazy]') && s.children.length > 0 }, null, { timeout: 6000 })
    await p.waitForSelector(GRID, { state: 'attached', timeout: 30000 }) // Hồ sơ is in another workspace
    report.none.seconds = Math.round((Date.now() - at) / 1000)
    assert.deepEqual((await told(GRID)).says[1], HELPS)
    await lib()
    assert.deepEqual(errors, [], 'page errors in beside: ' + errors.slice(0, 3).join(' | '))
    say('fail, beside', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

/** A page in the place of a stylesheet, which Chrome takes for one, and a file that stands between a room and the missing one. */
async function inPlace() {
  const { p, v, errors, block, told, rules } = await failPage()
  const report = {}
  try {
    const css = await block(/\/assets\/[^/]+\.css$/, 'page')
    await v(() => window.__studio.ui.show('ws:library'))
    await p.waitForSelector(GRID, { timeout: 15000 })
    report.css = { buttons: (await told(GRID)).buttons }
    assert.deepEqual(report.css.buttons, BOTH('lib.load'), 'the grid without its styles')
    await css()
    await p.click(GRID + ' button')
    await p.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 15000 })
    report.css.styled = await rules('thumbgrid')
    assert(report.css.styled > 0, 'the grid came without its styles after a page in their place')
    // Hồ sơ with a page in the place of all its files.
    const all = await block(ALL_FILES, 'page')
    await v(() => window.__studio.ui.show('dock:dossier'))
    const dossier = '#studio section[data-pane="dossier"] [data-lazy="failed"]'
    await p.waitForSelector(dossier, { timeout: 15000 })
    await all()
    await p.click(dossier + ' button')
    await p.waitForFunction(() => { const s = document.querySelector('#studio section[data-pane="dossier"]'); return !s.querySelector('[data-lazy]') && s.children.length > 0 }, null, { timeout: 15000 })
    report.bare = await v(() => [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => { try { return !l.sheet?.cssRules.length } catch { return true } }).map((l) => l.href))
    assert.deepEqual(report.bare, [], 'stylesheets without a rule')

    // Both rooms import the textures, trinity by trinity-stage too. That one came, and a Chrome that remembers for it that
    // the textures did not opens trinity with no file of the server: only the reload is offered. Chrome 159 asks for the
    // textures again, and the room opens.
    await v(() => window.__studio.ui.show('ws:library'))
    const textures = await block(/\/assets\/textures-[^/]+\.js$/)
    await v(() => window.__studio.vfx.open('tempest').catch(() => {}))
    assert(textures.asked > 0, 'tempest does not ask for the textures')
    report.tempest = (await told(TOASTS + ' [role="alert"]')).buttons.map((b) => b[1])
    assert.deepEqual(report.tempest, ['Thử lại', 'Tải lại trang'], 'the room whose own import is gone')
    await textures()
    await v(() => window.__studio.vfx.open('trinity').catch(() => {}))
    if (await v(() => window.__studio.vfx.room()?.id === 'trinity')) report.between = 'open'
    else {
      const room = p.locator(TOASTS + ' [role="alert"]', { hasText: 'phòng "trinity"' })
      report.between = { says: await room.locator('span').textContent(), buttons: await room.locator('button').allTextContents() }
      assert.deepEqual([report.between.says.endsWith(ALONE), report.between.buttons], [true, ['Tải lại trang']], 'a room behind a file that lost an import: ' + JSON.stringify(report.between))
    }
    assert.deepEqual(errors, [], 'page errors in inPlace: ' + errors.slice(0, 3).join(' | '))
    say('fail, in place', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

/** What the project loads itself: only a reload brings it. */
async function byItself() {
  const { p, v, errors, block, told } = await failPage()
  const report = {}
  try {
    const sfx = '#studio section[data-pane="sounds"] [data-lazy="failed"]'
    // The Studio's file is gone and the project's gets no answer: the first is told, and does not wait for ever.
    const other = await failPage()
    try {
      await other.block(/\/assets\/panel-[^/]+\.js$/)
      await other.block(/\/assets\/sound-list-[^/]+\.js$/, 'never')
      await other.v(() => window.__studio.ui.show('ws:sfx'))
      await other.p.waitForSelector(sfx, { timeout: 8000 })
      assert.deepEqual((await other.told(sfx)).buttons, BOTH('sfx.load'), 'the sound library, its panel gone and the list of sounds without an answer')
    } finally {
      await other.p.close()
    }
    const cut = await block(ALL_FILES, 'cut')
    await v(() => window.__studio.ui.show('ws:sfx'))
    await p.waitForSelector(sfx, { timeout: 15000 })
    await cut()
    report.sfx = { ...(await told(sfx)), again: await v(() => window.__studio.commands.list().find((c) => c.id === 'sfx.load')?.enabled ?? false) }
    assert.deepEqual(report.sfx, { role: 'alert', says: ['Không mở được thư viện âm.', ALONE], buttons: [['page.reload', 'Tải lại trang']], again: false }, 'the sound library of the project: ' + JSON.stringify(report.sfx))

    // A sound laid on the character that stands there, as another window of this browser would do it. Cut off once more:
    // Chrome 159 would ask for the file again, and bring it.
    const more = await block(ALL_FILES, 'cut')
    await v(() => {
      const key = new URLSearchParams(location.search).get('project') + ':vesper_studio_sound_placements_v1'
      localStorage.setItem(key, JSON.stringify({ a1b2c3d4: { sound: 'slot:clang', item: 'keeper', clip: 'idle', frame: 1, level: 1 } }))
      dispatchEvent(new StorageEvent('storage', { key }))
    })
    const placed = TOASTS + ' [data-hook="toast"]'
    await p.locator(placed, { hasText: 'Không tải được các âm' }).waitFor({ timeout: 5000 })
    report.placed = await told(placed)
    await more()
    assert.deepEqual([report.placed.says[0].endsWith(ALONE), report.placed.buttons.map((b) => b[1])], [true, ['Tải lại trang']], 'the sounds on a character: ' + JSON.stringify(report.placed))

    assert.deepEqual(errors, [], 'page errors in own: ' + errors.slice(0, 3).join(' | '))
    say('fail, own', JSON.stringify(report))
  } finally {
    await p.close()
  }
}

// ---- english: an English page finds by the Vietnamese words too ----
async function english() {
  const p = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })).newPage()
  try {
    await p.goto(demoURL(base + 'studio?item=keeper&ws=library'))
    await p.waitForFunction(() => window.__studio?.vfx?.library(), null, { timeout: 90000 })
    await p.click('#studio [data-hook="library-search"]')
    await p.keyboard.type('kiếm lửa')
    await p.waitForSelector('#studio [data-hook="card"][data-fx="fire-god-sword"]', { timeout: 5000 }).catch(() => {})
    const cards = await p.$$eval('#studio [data-hook="card"][data-fx]', (l) => l.map((c) => c.dataset.fx))
    assert(cards.length > 0 && cards.length < 10 && cards.includes('fire-god-sword'), '"kiếm lửa" on an English page finds ' + cards)
    say('english', cards.join(' '))
  } finally {
    await p.context().close()
  }
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14247, strictPort: true } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
let page
try {
  if (process.argv[3] === 'fail') {
    await failures()
    await cutOff()
    await searched()
    await beside()
    await inPlace()
    await byItself()
    console.log('vfx-library fail passed')
    await browser.close()
    process.exit()
  }
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  const asked = requests(page)
  await page.goto(demoURL(base + 'studio?item=keeper'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  await page.waitForTimeout(800)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  assert.deepEqual(asked.of('vendor'), [], 'the Studio asked for vendor files before the library opened')
  assert.equal(await v(() => window.__studio.vfx.library()), null, 'the grid was built before the workspace opened')

  // ---- grid ----
  const before = asked.paths.length
  await v(() => window.__studio.ui.show('ws:library'))
  await page.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 30000 })
  await wait(800)
  const opened = asked.paths.slice(before)
  const images = opened.filter((p) => /\.(webp|png|jpe?g|avif|gif)$/.test(p))
  const vendorJs = opened.filter((p) => p.startsWith('/vfx-vendor/') && p.endsWith('.js'))
  const grid = await v(() => {
    const L = window.__studio.vfx.library()
    const cards = [...document.querySelectorAll('#studio [data-hook="card"][data-fx]')].filter((c) => c.checkVisibility())
    const vp = window.__studio.ui.viewport()
    return { count: L.count(), dom: cards.length, shown: L.shown().length, atlas: L.atlas(), room: !!document.querySelector('canvas[data-hook="view"]'), item: window.__studio.state().item, viewport: [vp.width, vp.height], dockTab: document.querySelector('#studio [data-ui="dock"] [role="tab"][aria-selected="true"]')?.textContent }
  })
  say('grid', JSON.stringify({ ...grid, images, vendorJs }))
  assert.equal(grid.count, ALL, 'the grid holds ' + grid.count + ' cards')
  assert(grid.dom > 0 && grid.dom < ALL && grid.dom === grid.shown, 'cards in the DOM (only the rows in view): ' + grid.dom + ', grid says ' + grid.shown)
  assert.deepEqual(images, [new URL(grid.atlas, base).pathname], 'opening the grid asked for these images: ' + images)
  assert.deepEqual(vendorJs, [], 'opening the grid asked for effect files: ' + vendorJs)
  assert(!grid.room && grid.item === 'keeper', 'a room is open, or the subject changed, with the grid open: ' + JSON.stringify(grid))
  const firstRow = await v(() => {
    const g = document.querySelector('#studio [data-hook="thumb-grid"]').getBoundingClientRect()
    const cards = [...document.querySelectorAll('#studio [data-hook="card"][data-fx]')].filter((c) => c.checkVisibility())
    const top = Math.min(...cards.map((c) => c.getBoundingClientRect().top))
    return { grid: [g.top, g.bottom], cards: cards.filter((c) => c.getBoundingClientRect().top === top).map((c) => {
      const bottom = Math.max(...[...c.querySelectorAll('[data-hook="card-name"], [data-hook="card-meta"]')].map((n) => n.getBoundingClientRect().bottom))
      return [c.dataset.fx, c.getBoundingClientRect().top, bottom]
    }) }
  })
  say('first row', JSON.stringify(firstRow))
  assert(firstRow.cards.length > 0 && firstRow.cards.every(([, t, b]) => t >= firstRow.grid[0] - 0.5 && b <= firstRow.grid[1] + 0.5), 'the first row of cards is cut: ' + JSON.stringify(firstRow))
  // UX11: the grid is the main region's: at least 12 whole cards at 1366 x 768, and scrolling it keeps the frame rate.
  const whole = await v(() => {
    const g = document.querySelector('#studio [data-hook="thumb-grid"]').getBoundingClientRect()
    return [...document.querySelectorAll('#studio [data-hook="card"]')].filter((c) => { const r = c.getBoundingClientRect(); return r.top >= g.top - 0.5 && r.bottom <= g.bottom + 0.5 }).length
  })
  assert(whole >= 12, 'whole cards in view at 1366 x 768: ' + whole)
  const scroll = await v(() => new Promise((done) => {
    const g = document.querySelector('#studio [data-hook="thumb-grid"]'), gaps = []
    let last = performance.now()
    const step = (now) => {
      gaps.push(now - last); last = now; g.scrollTop += 24
      if (gaps.length < 120) return requestAnimationFrame(step)
      gaps.sort((a, b) => a - b); const dom = document.querySelectorAll('#studio [data-hook="card"]').length
      g.scrollTop = 0
      done({ median: +gaps[60].toFixed(1), p95: +gaps[114].toFixed(1), dom })
    }
    requestAnimationFrame(step)
  }))
  say('whole cards', whole, 'scroll', JSON.stringify(scroll))
  assert(scroll.median <= 17.5 && scroll.dom < 60, 'scrolling the grid: ' + JSON.stringify(scroll))
  await wait(100)
  const atlasResponse = await page.request.get(base.replace(/\/$/, '') + new URL(grid.atlas, base).pathname)
  assert.equal(atlasResponse.status(), 200, 'atlas status')
  assert((await atlasResponse.body()).length <= 1.5 * 1024 * 1024, 'atlas over 1.5 MB')
  // A project gives its rooms cells of one picture. Harbour has none, so it is lent one before the first card of a room is
  // drawn; one room is left without.
  const bare = 'materials', lent = '/harbour-rooms.webp'
  await page.route('**' + lent, (route) => route.fulfill({ path: 'vendor/thumbs/eteru.webp' }))
  const own = await v(async ([bare, sheet]) => {
    const all = (await window.__studio.vfx.rooms()).filter((r) => r.ready), own = all.filter((r) => r.picture).length
    all.forEach((r, cell) => { if (r.id !== bare) r.picture = { sheet, columns: 4, rows: 4, cell } })
    return own
  }, [bare, lent])
  assert.equal(own, 0, 'harbour has pictures of its rooms: the test need not lend it one')
  const found = await v(() => window.__studio.vfx.library().search('impact-frame'))
  const shownIds = await v(() => [...document.querySelectorAll('#studio [data-hook="card"][data-fx]')].filter((c) => c.isConnected).map((c) => c.dataset.fx))
  assert.equal(found, 2, '"impact-frame" leaves ' + found)
  assert.deepEqual(shownIds.sort(), ['impact-frame', 'impact-frame-2'], 'cards left: ' + shownIds)
  const accents = await v(() => window.__studio.vfx.library().search('hoa than kiem'))
  assert(accents >= 1, '"hoa than kiem" finds ' + accents + ' (Hỏa thần kiếm)')
  // The words of a wish, in either language: no name has them both, their meaning does; a name that has the word comes first.
  const wishes = await v(async () => {
    const out = {}
    for (const q of ['chém lửa', 'kiếm lửa', 'fire slash', 'sword']) {
      await window.__studio.vfx.library().search(q)
      out[q] = [...document.querySelectorAll('#studio [data-hook="card"][data-fx]')].map((c) => [c.getBoundingClientRect(), c.dataset.fx]).sort(([a], [b]) => a.top - b.top || a.left - b.left).map(([, id]) => id)
    }
    return out
  })
  for (const q of ['chém lửa', 'kiếm lửa', 'fire slash']) assert(wishes[q].includes('fire-god-sword'), `"${q}" finds ` + wishes[q])
  assert(['fire-god-sword', 'energy-sword-wave', 'precision-sword-rain'].every((id) => wishes.sword.slice(0, 3).includes(id)) && wishes.sword.includes('weapon-smear'), '"sword" finds ' + wishes.sword)
  // Hiệu ứng kế steps through what the grid lists, in its order.
  const turn = await v(async () => {
    const wait = (n) => new Promise((r) => setTimeout(r, n))
    await window.__studio.vfx.library().search('impact-frame')
    const seen = [], now = () => window.__studio.vfx.room()?.state?.id
    await window.__studio.vfx.library().view('impact-frame')
    for (let i = 0; i < 2; i++) {
      const was = now()
      document.querySelector('#studio [data-cmd="room.next"]').click()
      for (let k = 0; k < 100 && now() === was; k++) await wait(50)
      seen.push(now())
    }
    await window.__studio.commands.run('lib.grid')
    return seen
  })
  assert.deepEqual(turn, ['impact-frame-2', 'impact-frame'], 'Hiệu ứng kế among the two found')
  await v(() => window.__studio.vfx.library().search(''))
  const screen = await v(() => window.__studio.vfx.library().group('screen'))
  assert.equal(screen, 2, 'group screen leaves ' + screen)
  await v(() => window.__studio.vfx.library().group(''))
  say('search: impact-frame 2, "hoa than kiem"', accents, ', group screen 2')

  // ---- rooms (UX11): cards of the same grid ----
  const rooms = await v(async () => ({ shown: await window.__studio.vfx.library().group('rooms'), all: (await window.__studio.vfx.rooms()).filter((r) => r.ready).length }))
  assert(rooms.shown > 0 && rooms.shown === rooms.all, 'the group Phòng thử: ' + JSON.stringify(rooms))
  await wait(500)
  const roomCards = await v(() => [...document.querySelectorAll('#studio [data-hook="card"][data-room]')].map((c) => {
    const look = getComputedStyle(c.firstElementChild)
    return { id: c.dataset.room, icon: !!c.querySelector('svg'), cell: look.backgroundImage === 'none' ? null : look.backgroundPosition }
  }))
  // A search above may have shown rooms, and effects of the other source with their own sheet.
  const sheet = asked.paths.slice(before).filter((p) => /\.(webp|png|jpe?g|avif|gif)$/.test(p) && !p.startsWith('/vfx-vendor/thumbs/'))
  assert.equal(roomCards.length, rooms.all, 'every room card is in the DOM')
  assert.deepEqual(roomCards.filter((c) => c.icon || !c.cell).map((c) => [c.id, c.icon, c.cell]), [[bare, true, null]], 'the only card with an icon and no picture')
  assert.equal(new Set(roomCards.map((c) => c.cell)).size, rooms.all, 'two rooms show the same cell: ' + JSON.stringify(roomCards))
  assert.deepEqual(sheet, [lent], 'the rooms asked for these images')
  say('room cards', roomCards.length, 'one picture')
  await page.click('#studio [data-hook="card"][data-room="eclipse"]')
  // Frame by frame from the press: the grid stays until the room is in the picture. The stage below shows the item, which
  // stood there for a quarter of a second.
  await v(() => {
    window.__bare = 0
    const look = () => {
      if (document.querySelector('#studio [data-main="library"]').hidden && !window.__studio.vfx.room()) window.__bare++
      window.__looking = requestAnimationFrame(look)
    }
    look()
  })
  await page.click('#studio [data-hook="card-facts"] [data-cmd="vfx.room.open"]')
  await page.waitForFunction(() => window.__studio.vfx.room()?.id === 'eclipse' && document.querySelector('#studio [data-main="library"]').hidden, null, { timeout: 15000 })
  const onStageMeanwhile = await v(() => (cancelAnimationFrame(window.__looking), window.__bare))
  assert.equal(onStageMeanwhile, 0, 'frames that showed the item on stage between the grid and the room: ' + onStageMeanwhile)
  await wait(500)
  // Esc leaves a test room open: it may hold a drawing.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await wait(300)
  assert.equal(await v(() => window.__studio.vfx.room()?.id), 'eclipse', 'Esc closed a test room')
  // Về lưới by keyboard: the button goes with the room, and the focus is on the grid, at the room's card.
  await page.focus('#studio [data-cmd="lib.grid"]')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.__studio.vfx.room() && !document.querySelector('#studio [data-main="library"]').hidden, null, { timeout: 15000 })
  // The grid shows a moment before the focus comes to it.
  await page.waitForFunction(() => document.activeElement?.dataset.hook === 'thumb-grid', null, { timeout: 2000 }).catch(() => {})
  assert.deepEqual(await v(() => { const g = document.activeElement; return [g.dataset.hook, document.getElementById(g.getAttribute('aria-activedescendant'))?.dataset.room] }), ['thumb-grid', 'eclipse'], 'Về lưới drops the focus')
  assert(await v(() => !!document.querySelector('#studio [data-hook="card"][data-room="eclipse"] img')), "the room's card did not keep its last picture")
  // Sân is offered only where it changes the picture: Nhật thực's duel has a scene of its own, and the ink effect is
  // always on light paper.
  const offered = () => v(() => [!!document.querySelector('#studio [data-hook="room-panel"] [data-cmd="room.stage"]')?.checkVisibility(), window.__studio.commands.list().find((c) => c.id === 'room.stage').enabled])
  const stageBox = async (room, state) => { await v(([r, s]) => window.__studio.vfx.open(r, s), [room, state]); return offered() }
  const boxes = { brush: await stageBox('brush'), ink: await stageBox('vendor', { id: 'comic-ink-arcs' }), effect: await stageBox('vendor', { id: 'plasma-bolt' }), duel: await stageBox('eclipse', { scene: 'duel' }) }
  await page.click('#studio [data-cmd="room.scene"][data-scene="orbit"]')
  boxes.orbit = await offered()
  await page.click('#studio [data-cmd="room.scene"][data-scene="duel"]')
  boxes.back = await offered()
  const [yes, no] = [[true, true], [false, false]]
  assert.deepEqual(boxes, { brush: yes, ink: no, effect: yes, duel: no, orbit: yes, back: no }, 'where the Sân box shows, and its command works')
  await v(() => window.__studio.commands.run('lib.grid'))
  await v(() => window.__studio.vfx.library().group(''))
  say('rooms', JSON.stringify(rooms))

  // ---- groups: where one is while something shows, and the way back by a group ----
  const where = async () => {
    await wait(400)
    return v(() => {
      const marked = [...document.querySelectorAll('#studio [data-cmd="lib.group"][aria-pressed="true"]')].map((b) => b.dataset.group).join()
      if (document.querySelector('#studio [data-main="library"]').hidden) return [marked, window.__studio.vfx.room()?.id ?? null, 'stage']
      return [marked, window.__studio.vfx.room()?.id ?? null, 'grid', document.querySelector('#studio [data-hook="card"][aria-selected="true"]')?.dataset.room ?? null]
    })
  }
  const walk = {}
  await v(() => window.__studio.commands.run('vfx.room.open', 'moon'))
  walk.room = await where()
  await page.click('#studio [data-cmd="lib.grid"]')
  walk.back = await where()
  await v(() => window.__studio.vfx.library().group('smoke'))
  await v(() => window.__studio.commands.run('lib.room', 'ice-shard'))
  walk.effect = await where()
  await page.click('#studio [data-cmd="lib.group"][data-group="beam"]')
  walk.group = await where()
  assert.deepEqual(walk, { room: ['rooms', 'moon', 'stage'], back: ['rooms', null, 'grid', 'moon'], effect: ['projectile', 'vendor', 'stage'], group: ['beam', null, 'grid', null] }, 'the group marked, the room, what shows, the card chosen')
  await v(() => window.__studio.vfx.library().group(''))
  // The way back is to the card of what showed, far down the grid too: opened from elsewhere, or reached by Hiệu ứng kế. One
  // pressed at the grid's edge stays where it is, under the second press of a double click.
  const inSight = () => v(() => {
    const c = document.querySelector('#studio [data-hook="card"][aria-selected="true"]'), g = document.querySelector('#studio [data-hook="thumb-grid"]')
    const r = c?.getBoundingClientRect(), k = g.getBoundingClientRect()
    return [c?.dataset.fx ?? null, !!c && r.top >= k.top - 1 && r.bottom <= k.bottom + 1]
  })
  const backTo = {}
  await v(() => { document.querySelector('#studio [data-hook="thumb-grid"]').scrollTop = 0; return window.__studio.commands.run('lib.room', 'thousand-slashes') })
  await wait(400)
  await page.click('#studio [data-cmd="lib.grid"]')
  await wait(400)
  backTo.far = await inSight()
  await v(() => window.__studio.commands.run('lib.room', 'ice-shard'))
  for (let i = 0; i < 18; i++) await v(() => window.__studio.commands.run('room.next'))
  await wait(600)
  const last = await v(() => window.__studio.vfx.room()?.state?.id)
  await page.click('#studio [data-cmd="lib.grid"]')
  await wait(400)
  backTo.next = await inSight()
  assert.deepEqual(backTo, { far: ['thousand-slashes', true], next: [last, true] }, 'Về lưới does not come back to the card')
  const edge = await v(async () => {
    const g = document.querySelector('#studio [data-hook="thumb-grid"]')
    g.scrollTop = 60
    await new Promise((r) => setTimeout(r, 200))
    const k = g.getBoundingClientRect(), c = [...document.querySelectorAll('#studio [data-hook="card"]')].map((e) => [e.dataset.fx, e.getBoundingClientRect()]).find(([, r]) => r.top < k.top - 10 && r.bottom > k.top + 10)
    return { id: c[0], x: c[1].left + c[1].width / 2, y: (k.top + c[1].bottom) / 2 }
  })
  await page.mouse.click(edge.x, edge.y)
  await wait(300)
  assert.equal(await v(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-hook="card"]')?.dataset.fx, edge), edge.id, 'a card pressed at the edge moves away from under the mouse')
  await v(() => { document.querySelector('#studio [data-hook="thumb-grid"]').scrollTop = 0 })

  // ---- card ----
  const id = 'fireball'
  const at = asked.paths.length
  await v((x) => window.__studio.vfx.library().pick(x), id)
  await wait(300)
  assert.deepEqual(asked.paths.slice(at).filter((p) => p.startsWith('/vfx-vendor/') && p.endsWith('.js')), [], 'choosing a card alone asked for its file')
  await page.click('#studio [data-hook="card-facts"] [data-cmd="lib.room"]')
  await page.waitForFunction((x) => window.__studio.vfx.active()?.id === 'vendor:' + x, id, { timeout: 15000 })
  await wait(600)
  const files = asked.paths.slice(at).filter((p) => p.startsWith('/vfx-vendor/') && p.endsWith('.js'))
  assert.deepEqual(files, ['/vfx-vendor/00gamedevs/' + id + '.js'], 'picking a card asked for ' + files)
  const card = await v(() => {
    const p = document.querySelector('#studio [data-hook="card-facts"]')
    const fact = (k) => p.querySelector(`[data-fact="${k}"]`)?.textContent ?? null
    const buttons = [...p.querySelectorAll('button')].map((b) => b.textContent)
    return { licence: fact('licence'), page: p.querySelector('[data-fact="page"] a')?.href, sha: fact('sha'), three: fact('three'), cost: fact('cost'), buttons, room: window.__studio.vfx.room()?.id, active: window.__studio.vfx.active()?.id, calls: window.__studio.vfx.library().cost('fireball') }
  })
  say('card', JSON.stringify(card))
  const entry = manifest.assets.find((e) => e.id === id)
  assert.equal(card.licence, 'MIT · © 2026 00GameDevs')
  assert.equal(card.page, entry.page)
  assert.equal(card.sha, entry.sha256.slice(0, 12))
  assert(card.three.includes(manifest.three) && card.three.includes('0.180.0'), 'three versions: ' + card.three)
  assert(card.room === 'vendor' && card.active === 'vendor:' + id, 'the room does not show ' + id)
  assert(!card.buttons.some((b) => /bộ chiêu|hồ sơ/i.test(b)), 'a kit or dossier button: ' + card.buttons)
  assert(card.calls && card.calls.calls > 0 && !card.calls.whole, 'no cost of its own: ' + JSON.stringify(card.calls))

  // The panel is the inspector's: every control says its name in words, a list's arrow stands in its box, and the link has
  // the colour of the text, not the browser's own.
  const look = await v(() => {
    const p = document.querySelector('#studio [data-hook="card-facts"]').parentElement, inside = (a, b) => a.left >= b.left && a.right <= b.right
    const shown = (s) => [...p.querySelectorAll(s)].filter((e) => e.checkVisibility())
    return {
      controls: shown('button, input, select').length,
      nameless: shown('button, input, select').map((e) => e.getAttribute('aria-label') ?? e.labels?.[0]?.textContent ?? e.textContent).filter((n) => !/\p{L}{2}/u.test(n)),
      arrowsOut: shown('select').filter((s) => !inside(s.parentElement.querySelector('svg').getBoundingClientRect(), s.getBoundingClientRect())).length,
      link: getComputedStyle(p.querySelector('[data-fact="page"] a')).color === getComputedStyle(p.querySelector('[data-fact="page"]')).color,
    }
  })
  say('panel', JSON.stringify(look))
  assert(look.controls >= 9 && !look.nameless.length && !look.arrowsOut && look.link, 'the panel of an effect on the stage: ' + JSON.stringify(look))
  // ---- card, Eteru ----
  {
    // While the room is open a card chosen is shown there, so it is closed first.
    await v(() => window.__studio.vfx.close())
    const one = eteru.assets[1], from = asked.paths.length
    const files = () => asked.paths.slice(from).filter((p) => p.startsWith('/vfx-vendor/') && !p.includes('/thumbs/'))
    await v((x) => window.__studio.vfx.library().pick(x), one.id)
    await wait(300)
    assert.deepEqual(files(), [], 'choosing an Eteru card alone asked for its engine')
    await page.click('#studio [data-hook="card-facts"] [data-cmd="lib.room"]')
    await page.waitForFunction((x) => window.__studio.vfx.active()?.id === 'vendor:' + x, one.id, { timeout: 30000 })
    assert.deepEqual(files().sort(), ['/vfx-vendor/eteru/effect.mjs', '/vfx-vendor/eteru/presets.json'])
    const facts = await v(() => Object.fromEntries([...document.querySelectorAll('#studio [data-hook="card-facts"] [data-fact]')].map((e) => [e.dataset.fact, e.querySelector('a')?.href ?? e.textContent])))
    say('card, Eteru', JSON.stringify(facts))
    assert.equal(facts.licence, 'Apache-2.0 · SunneV, Eteru-ThreeJS-VFX')
    assert.equal(facts.page, one.page)
    assert(facts.three.includes(eteru.three) && facts.three.includes('0.180.0'), 'three versions: ' + facts.three)
  }

  // ---- filters (V3) ----
  {
    await v(() => window.__studio.vfx.close())
    await v(() => window.__studio.ui.show('ws:library'))
    const chip = (key) => page.click(`#studio [data-hook="library-filters"] [data-filter="${key}"]`)
    const left = () => v(() => ({
      ids: window.__studio.vfx.library().shown(),
      on: [...document.querySelectorAll('#studio [data-hook="library-filters"] [aria-pressed="true"]')].map((b) => b.dataset.filter),
      groups: Object.fromEntries([...document.querySelectorAll('#studio [data-cmd="lib.group"]')].map((b) => [b.dataset.group, Number(b.querySelector('small').textContent)]).filter(([g, n]) => n && g !== 'rooms')),
    }))
    await page.waitForFunction(() => document.querySelector('#studio [data-hook="library-filters"] [data-filter]')?.checkVisibility(), null, { timeout: 10000 })
    // The chips run on from one kind to the next: no line of its own for the one that did not fit, and the kinds stay apart.
    const row = await v(() => {
      const kinds = [...document.querySelectorAll('#studio [data-hook="library-filters"] [role="group"]')].map((g) => [...g.querySelectorAll('[data-filter]')].map((b) => b.getBoundingClientRect()))
      const all = kinds.flat(), gaps = kinds.slice(1).map((k, i) => [k[0], kinds[i].at(-1)]).filter(([a, b]) => a.top === b.top).map(([a, b]) => Math.round(a.left - b.right))
      return { kinds: kinds.length, lines: new Set(all.map((r) => r.top)).size, gaps, starts: [...new Set(all.map((r) => r.top))].map((top) => Math.min(...all.filter((r) => r.top === top).map((r) => r.left))) }
    })
    assert(row.kinds === 4 && row.lines <= 2 && row.gaps.length > 0 && row.gaps.every((g) => g >= 14) && new Set(row.starts).size === 1, 'the chips at 1366 x 768: ' + JSON.stringify(row))
    const top = () => v(() => document.querySelector('#studio [data-hook="thumb-grid"]').getBoundingClientRect().top)
    const rest = await top()
    await chip('element:water')
    await chip('plays:on')
    assert.equal(await top(), rest, 'the grid moves when a filter comes on')
    const both = await left()
    assert.deepEqual(both.on, ['element:water', 'plays:on'])
    assert(both.ids.includes('steam-jet') && !both.ids.includes('tidal-surge') && !both.ids.includes('eteru-splash-crown'), 'water, continuous: ' + both.ids)
    assert.equal(both.groups.all, both.ids.length, 'the groups count something else: ' + JSON.stringify(both.groups))
    // The groups the filters leave effects in stand out from those with none, and each title has the number shown.
    const looks = () => v(() => [...document.querySelectorAll('#studio [data-cmd="lib.group"]:not([data-group="rooms"]):not([aria-pressed="true"])')].map((b) => ({ n: Number(b.querySelector('small').textContent), colour: getComputedStyle(b).color, title: Number(b.title.split(': ').pop()) })))
    const rows = await looks(), colours = (left) => [...new Set(rows.filter((r) => !!r.n === left).map((r) => r.colour))]
    assert(colours(true).length === 1 && colours(false).length === 1 && colours(true)[0] !== colours(false)[0] && rows.every((r) => r.title === r.n), 'groups with and without effects left: ' + JSON.stringify(rows))
    await chip('plays:on')
    await chip('source:eteru')
    const own = await left()
    assert(own.ids.includes('eteru-splash-crown') && own.ids.every((x) => x.startsWith('eteru-')), 'water, Eteru: ' + own.ids)
    await page.click('#studio [data-cmd="lib.filter.clear"]')
    assert.deepEqual(await v(() => [window.__studio.vfx.library().count(), !!document.querySelector('#studio [data-cmd="lib.filter.clear"]')?.checkVisibility()]), [ALL, false], 'Bỏ lọc')
    assert.equal(new Set((await looks()).map((r) => r.colour)).size, 1, 'the groups look unlike each other with no filter')
    await chip('source:studio')
    assert.deepEqual((await left()).ids.sort(), spells.assets.map((e) => e.id).sort())
    const entries = await v(async () => (await window.__studio.vfx.catalog()).filter((e) => e.from === 'studio'))
    assert.deepEqual(entries.map((e) => e.label), ['Nhật Lăng', 'Triều Bậc', 'Kiếm Phiến', 'Giếng Sao', 'Lôi Chỉ', 'Thủy Điệp'])
    assert(entries.every((e) => e.origin === 'library' && e.seconds === e.frames / 60))
    await chip('source:studio')
    // What follows a move, and what the project has of its own: as it is placed, changed and taken back.
    const titled = () => v(() => document.querySelector('#studio [data-filter="own:yes"]').title)
    await chip('move:yes')
    const follows = await left()
    assert(follows.groups.all === 23 && ['weapon-smear', 'spatial-smear'].every((id) => follows.ids.includes(id)) && !follows.ids.includes('fireball'), 'follows the move: ' + JSON.stringify(follows.groups))
    await chip('move:yes')
    await chip('own:yes')
    const owned = [await left(), await titled()]
    assert.deepEqual([owned[0].ids, owned[1]], [[], 'Của dự án này: 0'], 'an effect of the project before there is one')
    await v(async () => (await window.__studio.vfx.library().pick('fireball'), await window.__studio.vfx.library().place(), await window.__studio.ui.stage(false)))
    assert.deepEqual([(await left()).ids, await titled()], [['fireball'], 'Của dự án này: 1'], 'a placed effect')
    await v(() => window.__studio.vfx.library().unplace())
    assert.deepEqual((await left()).ids, [], 'an effect taken out of the scene')
    // An effect that the grid does not list brings the grid to its group, without the filters: pressed again with it open.
    const changed = async (id, args) => {
      await v(async ([id, args]) => (await window.__studio.vfx.library().view('eteru-haste-amber'), await window.__studio.commands.run(id, args), await window.__studio.vfx.close(), window.__studio.vfx.library().group('')), [id, args])
      if (!(await left()).on.includes('own:yes')) await chip('own:yes')
      return [(await left()).ids, await titled()]
    }
    assert.deepEqual(await changed('lib.tweak', { key: 'scale', value: 1.5 }), [['eteru-haste-amber'], 'Của dự án này: 1'], 'a changed effect')
    // On a page that opened with it. The address leaves the room that was closed a moment later: reloaded before, it opens again.
    await page.waitForFunction(() => !new URLSearchParams(location.search).has('room'), null, { timeout: 20000 })
    await page.reload()
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await v(() => window.__studio.ready)
    await v(() => window.__studio.ui.show('ws:library'))
    await page.waitForFunction(() => window.__studio.vfx.library() && document.querySelector('#studio [data-filter="own:yes"]')?.checkVisibility(), null, { timeout: 20000 })
    await chip('own:yes')
    assert.deepEqual([(await left()).ids, await titled()], [['eteru-haste-amber'], 'Của dự án này: 1'], 'a changed effect after a reload')
    await v(async () => (await window.__studio.vfx.library().view('eteru-haste-amber'), await window.__studio.commands.run('lib.tweak.reset'), await window.__studio.vfx.close()))
    assert.deepEqual([(await left()).ids, await titled()], [[], 'Của dự án này: 0'], 'an effect as its author made it')
    await chip('own:yes')
    await v(() => window.__studio.vfx.library().group('rooms'))
    assert(await v(() => !document.querySelector('#studio [data-hook="library-filters"]').checkVisibility()), 'the filters stand over the test rooms')
    await v(() => window.__studio.vfx.library().group(''))
    say('filters: water + continuous', both.ids.join(), '; water + Eteru', own.ids.join())
  }

  // ---- adjust (V3) ----
  {
    const id = 'eteru-haste-amber', KEY = installed + ':vesper_studio_effect_tweaks_v1'
    const show = async () => {
      assert(await v((x) => window.__studio.vfx.library().view(x), id), id + ' does not open')
      await v(() => window.__studio.tl.stop(true))
    }
    /** The picture 40 % into the effect. */
    const picture = async () => {
      await v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      return v(() => {
        const x = window.__studio.vfx, view = document.querySelector('canvas[data-hook="view"]')
        x.seek(0.4 * (x.active().frames - 1))
        const c = new OffscreenCanvas(480, 270).getContext('2d', { willReadFrequently: true })
        c.drawImage(view, 0, 0, 480, 270)
        return [...c.getImageData(0, 0, 480, 270).data]
      })
    }
    const apart = (a, b) => a.reduce((n, x, i) => n + (Math.abs(x - b[i]) > 6), 0) / a.length
    const run = (key, value, at) => v((a) => window.__studio.commands.run('lib.tweak', a), { key, value, at })
    const kept = () => v((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY)
    await show()
    const controls = await v(() => {
      const p = document.querySelector('#studio [data-hook="tweaks"]')
      return { colours: p.querySelectorAll('input[type="color"]').length, numbers: [...p.querySelectorAll('[data-hook="tweak"]')].map((e) => e.dataset.setting), reset: p.querySelector('[data-cmd="lib.tweak.reset"]').checkVisibility() }
    })
    assert.deepEqual(controls, { colours: 3, numbers: ['scale', 'density', 'turbulence', 'rate', 'seed'], reset: false })
    // At 1366 x 768, with nothing scrolled, what can be done with the effect is in sight; whose it is and what it costs comes
    // under that. The facts stood between, and "Đặt vào cảnh" 135 px under the edge.
    const order = await v(() => {
      const p = document.querySelector('#studio [data-hook="card-facts"]'), box = p.closest('[role="tabpanel"]')
      box.scrollTop = 0
      const place = p.querySelector('[data-cmd="lib.place"]').getBoundingClientRect()
      return { under: Math.round(place.bottom - box.getBoundingClientRect().bottom), facts: Math.round(p.querySelector('dl').getBoundingClientRect().top - place.bottom) }
    })
    say('details', JSON.stringify(order))
    assert(order.under <= 0 && order.facts > 0, '"Đặt vào cảnh" is under the edge of the panel, or under the facts: ' + JSON.stringify(order))
    // The settings whose own button back to the original can be pressed.
    const backs = () => v(() => [...document.querySelectorAll('#studio [data-hook="tweaks"] [data-cmd="lib.tweak"]:enabled')].map((b) => b.parentElement.dataset.setting ?? 'colour ' + [...document.querySelectorAll('#studio [data-hook="tweaks"] input[type="color"]')].indexOf(b.parentElement.querySelector('input'))))
    assert.deepEqual(await backs(), [], 'an effect as it was made offers to take a setting back')
    const first = await picture(), programs = await v(() => window.__studio.vfx.programs())
    await run('colors', '#0a7cff', 1)
    assert.deepEqual(await backs(), ['colour 1'])
    const blue = await picture()
    assert(apart(first, blue) > 0.02, 'another main colour is the same picture')
    assert.equal(await v(() => window.__studio.vfx.programs()), programs, 'a colour links programs')
    await v(() => window.__studio.commands.run('history.undo'))
    // A translucent pixel here and there is rounded differently by the GPU (tests/lib/studio-page.mjs, twice): one number of
    // half a million was, once.
    assert(apart(first, await picture()) < 0.0001, 'undo gives another picture')
    assert.equal(await kept(), null, 'an effect with nothing changed is kept')
    await v(() => window.__studio.commands.run('history.redo'))
    // The slider itself, by the keyboard: five steps of 5 % are one step back.
    await page.focus('#studio [data-hook="tweak"][data-setting="density"] input[type="range"]')
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
    assert.deepEqual((await kept())[id].density, 1.25)
    const frames = await v(() => window.__studio.vfx.active().frames)
    await run('rate', 0.5)
    await picture()
    const slow = await v(() => ({ frames: window.__studio.vfx.active().frames, bar: Number(document.querySelector('#studio [data-ui="transport"] input[type="range"]').max) }))
    assert(Math.abs(slow.frames - 2 * frames) <= 2 && Math.abs(slow.bar - slow.frames / 60) < 0.02, 'half the speed: ' + frames + ' frames, then ' + JSON.stringify(slow))
    assert.deepEqual(await backs(), ['colour 1', 'density', 'rate'])
    const text = JSON.parse(await v(() => window.__studio.commands.run('lib.tweak.copy')))
    assert(text.preset === 2597 && text.colors[1] === '#0a7cff' && text.density === 1.25 && text.rate === 0.5 && !('seed' in text), 'copied ' + JSON.stringify(text))
    const changed = await picture()
    await page.reload()
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
    await v(() => window.__studio.ready)
    await wait(800)
    await v(() => window.__studio.ui.show('ws:library'))
    await page.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 30000 })
    await show()
    assert(apart(changed, await picture()) <= 0.002, 'a reload gives another picture')
    await v(() => window.__studio.vfx.library().search('tang toc'))
    await v(() => window.__studio.commands.run('lib.grid'))
    const meta = await v((x) => document.querySelector(`#studio [data-hook="card"][data-fx="${x}"] [data-hook="card-meta"]`)?.textContent, id)
    assert(meta?.includes('Đã sửa') && /5[.,]4\d* s/.test(meta), 'its card says ' + meta)
    await v(() => window.__studio.vfx.library().search(''))
    await show()
    await page.click('#studio [data-hook="tweaks"] [data-cmd="lib.tweak.reset"]')
    assert(apart(first, await picture()) <= 0.002, '"Về bản gốc" gives another picture')
    assert.deepEqual(await backs(), [])
    assert.equal(await kept(), null)
    // A setting that changes nothing in an effect has no control; the measured GPU time is told, and why a heavy one stays here.
    const facts = (x) => v(async (x) => {
      await window.__studio.vfx.library().view(x)
      const p = document.querySelector('#studio [data-hook="card-facts"]')
      return { colours: p.querySelectorAll('[data-hook="tweaks"] input[type="color"]').length, numbers: [...p.querySelectorAll('[data-hook="tweak"]')].map((e) => e.dataset.setting), gpu: p.querySelector('[data-fact="gpu"]')?.textContent ?? '', scene: p.querySelector('[data-fact="scene-gpu"]')?.textContent ?? '', place: !!p.querySelector('[data-cmd="lib.place"], [data-cmd="lib.unplace"]'), text: p.textContent }
    }, x)
    const rain = await facts('eteru-downpour'), snow = await facts('eteru-light-snow'), wall = await facts('eteru-curtain-of-fire'), camp = await facts('eteru-campfire')
    assert.deepEqual([rain.colours, rain.numbers, snow.colours], [3, ['scale', 'density', 'rate', 'seed'], 2], 'controls: ' + JSON.stringify([rain, snow]))
    assert(eteru.assets.every((e) => e.gpu) && /ms/.test(rain.gpu) && !rain.scene && /^[\d.]+\sms/.test(camp.scene), 'GPU: ' + rain.gpu + ' | ' + camp.gpu + ' | ' + camp.scene)
    // Each time on one line of the card, a number with its unit.
    const lines = await v(async (ids) => {
      const bad = []
      for (const id of ids) {
        await window.__studio.vfx.library().view(id)
        for (const e of document.querySelectorAll('#studio [data-hook="card-facts"] :is([data-fact="gpu"], [data-fact="scene-gpu"])')) {
          const r = document.createRange()
          r.selectNodeContents(e)
          const n = new Set([...r.getClientRects()].map((k) => Math.round(k.top))).size
          if (n !== 1) bad.push(`${id}: ${n} lines: ${e.textContent}`)
        }
      }
      return bad
    }, eteru.assets.filter((e) => e.sceneGpu).map((e) => e.id))
    assert(eteru.assets.some((e) => e.sceneGpu) && !lines.length, lines.length + ' GPU times on more than one line: ' + lines[0])
    assert(camp.place && !wall.place && /bản nhẹ nhất/.test(wall.text), 'the heavy one: ' + wall.text)
    await v(() => window.__studio.vfx.library().view('fireball'))
    assert.equal(await v(() => document.querySelectorAll('#studio [data-hook="card-facts"] [data-hook="tweaks"]').length), 0, 'an effect of 00GameDevs has controls')
    await v(() => window.__studio.vfx.close())
    say('adjust', JSON.stringify({ frames, slow, text, meta }))
  }

  // ---- absent ----
  const outside = manifest.assets.map((e) => e.id).find((x) => !sceneOk.ok.includes(x))
  if (outside) {
    await v((x) => window.__studio.vfx.library().pick(x), outside)
    await wait(400)
    const place = await v(() => [...document.querySelectorAll('#studio [data-cmd="lib.place"]')].length)
    assert.equal(place, 0, '"Đặt vào cảnh" shown for ' + outside)
    say('absent: no "Đặt vào cảnh" for', outside)
  }

  // ---- follow ----
  {
    const pick = async (clip) => {
      await v((c) => window.__studio.tl.pick(c), clip)
      await page.waitForFunction((c) => window.__studio.now().name === c, clip, { timeout: 15000 })
    }
    const place = async (effect) => {
      await v((e) => window.__studio.vfx.library().pick(e), effect)
      await page.click('#studio [data-cmd="lib.place"]')
      await page.waitForFunction(() => window.__studio.vfx.library().placed(), null, { timeout: 15000 })
    }
    const look = () => v(() => {
      const p = window.__studio.vfx.library().placed(), box = document.querySelector('#studio [data-hook="card-facts"] select')
      return { kind: p.anchor.kind, follows: p.follows, note: document.querySelector('#studio [data-hook="follows"]').textContent, first: box.options[0].value, has: [...box.options].map((o) => o.value) }
    })
    /** The clip played for `n` rounds: what the last one links, the most the effect draws at once, and the most lights the
     *  scene has (a move brings lights of its own). */
    const rounds = (n) => v(async (n) => {
      const s = window.__studio, lib = s.vfx.library(), dur = s.now().dur, frame = () => new Promise((r) => requestAnimationFrame(r))
      let most = 0, lights = 0, before = 0
      for (let i = 0; i < n; i++) {
        before = s.vfx.programs()
        for (const end = performance.now() + dur * 1000 + 100; performance.now() < end; ) await frame(), (most = Math.max(most, lib.placed()?.draws ?? 0)), (lights = Math.max(lights, lib.lights()))
      }
      return { linked: s.vfx.programs() - before, most, lights }
    }, n)
    const seen = {}
    for (const [effect, clip, count, next, then] of [
      ['eteru-rock-splitter-iron', 'HBR_H1', [1, 1], 'HBR_H2', [2, 2]],
      ['eteru-hiking-boots-clay', 'jog', [2, 12]],
      ['eteru-ember-arrow', 'HBR_H1', [1, 1], 'HBR_H2', [2, 2]],
    ]) {
      await pick(clip)
      const own = await rounds(1)
      await place(effect)
      const a = await look(), r = await rounds(2)
      seen[effect] = { [clip]: a.follows, ...r }
      assert.deepEqual([a.kind, a.first, r.lights], ['clip', 'clip', own.lights], effect + ': ' + JSON.stringify(a))
      assert(a.follows >= count[0] && a.follows <= count[1] && a.note.includes(String(a.follows)), `${effect} on ${clip}: ${a.follows}, "${a.note}"`)
      assert(r.linked === 0 && r.most > 0, `${effect} on ${clip}: ${JSON.stringify(r)}`)
      if (next) {
        await pick(next)
        await page.waitForFunction((n) => window.__studio.vfx.library().placed().follows >= n[0] && window.__studio.vfx.library().placed().follows <= n[1], then, { timeout: 15000 })
        const b = await look(), q = await rounds(2)
        seen[effect][next] = b.follows
        await v(() => window.__studio.vfx.library().unplace())
        const alone = await rounds(1)
        assert.equal(q.lights, alone.lights, `${effect} on ${next}: lights`)
        assert(q.linked === 0 && q.most > 0 && b.note.includes(String(b.follows)), `${effect} on ${next}: ${JSON.stringify({ ...q, ...b })}`)
      }
      await v(() => window.__studio.vfx.library().unplace())
      assert.equal(await v(() => window.__studio.vfx.library().placed()), null, effect + ' is still placed')
    }
    // An effect with nothing to follow by does not offer the move.
    await v((x) => window.__studio.vfx.library().pick(x), id)
    await wait(300)
    assert.deepEqual(await v(() => [...document.querySelector('#studio [data-hook="card-facts"] select').options].map((o) => o.value)), ['pos', 'tip', 'hilt', 'socket'], 'the places of ' + id)
    say('follow', JSON.stringify(seen))
  }

  // Where an effect goes stands at the end of long details. Placed, placed again, another chosen in the list, one taken out:
  // the part in use stays where it was and the keyboard's place is seen. The panel went back up at each press.
  {
    await v(() => window.__studio.vfx.library().pick('eteru-haste-amber'))
    await wait(500)
    const press = async (sel, part) => {
      const at = page.locator('#studio [data-hook="card-facts"] ' + sel).first()
      await at.scrollIntoViewIfNeeded()
      const top = () => v((s) => document.querySelector(s).getBoundingClientRect().top, part), was = await top()
      await at.click()
      await wait(1200)
      return { moved: Math.round((await top()) - was), seen: await v(() => { const a = document.activeElement.getBoundingClientRect(), p = document.activeElement.closest('[role="tabpanel"]')?.getBoundingClientRect(); return !!p && a.top >= p.top && a.bottom <= p.bottom }) }
    }
    const WHERE = '#studio [role="group"][aria-label="Đặt vào cảnh"]', LIST = '#studio [data-hook="placed-list"]'
    const steps = { place: await press('[data-cmd="lib.place"]', WHERE), again: await press('[data-cmd="lib.place"]', WHERE), other: await press('[data-hook="placed-list"] [data-cmd="lib.placed"][aria-pressed="false"]', LIST), out: await press('[data-hook="placed-list"] [data-cmd="lib.unplace"]', LIST) }
    await v(() => window.__studio.commands.run('lib.unplace'))
    say('placed, the panel', JSON.stringify(steps))
    // The list ends the panel: a row less, and the end comes down by its height.
    for (const [what, s] of Object.entries(steps)) assert(Math.abs(s.moved) <= (what === 'out' ? 40 : 2) && s.seen, `${what}: the panel moved ${s.moved} px, or the focus is out of sight: ` + JSON.stringify(s))
  }

  // ---- scene ----
  assert(sceneOk.ok.includes(id), id + ' is not in vfx-scene-ok.json')
  await v((x) => window.__studio.vfx.library().pick(x), id)
  await wait(400)
  assert.equal(await v(() => [...document.querySelectorAll('#studio [data-cmd="lib.place"]')].length), 1, 'no "Đặt vào cảnh" for ' + id)
  const CLIP = 'HBR_H2', HAND = 'RightHand'
  await v((c) => window.__studio.tl.pick(c), CLIP)
  await wait(300)
  // With nothing chosen the effect goes to the hand that holds the boathook. The blade of a fight is not offered: harbour has
  // none. That a clip which plays starts again is asked of HIYUKI (projects/studio-demo/tests/browser/effects-place.mjs): the
  // Studio does it through the project's stage (apps/studio/mount/effects.ts), which has no hold on a VRM's clip.
  await page.click('#studio [data-cmd="lib.place"]')
  await page.waitForFunction(() => window.__studio.vfx.library().placed(), null, { timeout: 15000 })
  const first = await v(() => ({ ...window.__studio.vfx.library().placed(), t: window.__studio.now().t, off: [...document.querySelectorAll('#studio [data-hook="card-facts"] select')][0].selectedOptions[0].parentElement.querySelectorAll('option:disabled').length }))
  // Its settings go to the clipboard, to write down.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.click('#studio [data-cmd="lib.copy"]')
  await wait(200)
  const copied = await v(async () => [await navigator.clipboard.readText(), [...document.querySelectorAll('[data-hook="toast"]')].map((x) => x.textContent).at(-1)])
  assert.deepEqual([JSON.parse(copied[0] || 'null'), copied[1]], [{ effect: id, name: 'Blazing Fireball', clip: CLIP, frame: 0, anchor: 'socket', bone: HAND, offset: [0, 0, 0], scale: 1 }, 'Đã chép thông số.'], 'Chép thông số')
  // The bar of her clip is under the picture, for the frame the effect starts at; the grid of cards has none.
  const bar = () => v(() => document.querySelector('#studio [data-ui="transport"]').checkVisibility())
  const bars = [await bar(), await v(() => window.__studio.commands.run('lib.grid')).then(bar)]
  await v(() => window.__studio.vfx.library().place({ kind: 'pos' }))
  assert.deepEqual([...bars, await bar()], [true, false, true], 'the play bar with a character on the stage, over the grid and back')
  const ground = await v(() => window.__studio.vfx.library().placed().at)
  await v(() => window.__studio.vfx.library().unplace())
  const reach = Math.hypot(...first.at.map((x, i) => x - ground[i]))
  say('placed first', JSON.stringify({ anchor: first.anchor, reach: +reach.toFixed(2), t: +first.t.toFixed(2), off: first.off }))
  assert.deepEqual([first.anchor.kind, first.anchor.bone, first.off], ['socket', HAND, 2], 'the anchor nobody chose: ' + JSON.stringify(first))
  assert(reach < 4, `the effect is ${reach.toFixed(2)} m from the character`)
  const lights0 = await v(() => window.__studio.vfx.library().lights())
  const placedOk = await v(() => window.__studio.vfx.library().place({ kind: 'socket', bone: 'RightHand', offset: [0, 0, 0], scale: 1 }))
  assert(placedOk, 'placing ' + id + ' failed')
  const sample = () => v(() => {
    const p = window.__studio.vfx.library().placed()
    const bone = window.__studio.rig.bones().find((b) => b.name === 'RightHand'), hand = bone.getWorldPosition(bone.position.clone()).toArray()
    return { at: p.at, hand, d: Math.hypot(...p.at.map((x, i) => x - hand[i])), t: window.__studio.now().t, clip: window.__studio.now().name, lights: p.lights, room: window.__studio.vfx.room() }
  })
  const dur = await v(() => window.__studio.now().dur)
  const programs = () => v(() => window.__studio.vfx.programs())
  // First play of the clip after warm(), then the second, whose links must be 0.
  await page.waitForFunction(() => window.__studio.now().t < 0.1, null, { timeout: 15000, polling: 16 })
  await wait(dur * 1000 + 100)
  await page.waitForFunction(() => window.__studio.now().t < 0.1, null, { timeout: 15000, polling: 16 })
  const p0 = await programs()
  const samples = []
  for (const u of [0.25, 0.5, 0.8]) {
    await page.waitForFunction((x) => window.__studio.now().t >= x, u * dur, { timeout: 15000, polling: 16 })
    samples.push(await sample())
  }
  await page.waitForFunction(() => window.__studio.now().t < 0.1, null, { timeout: 15000, polling: 16 })
  const linked = (await programs()) - p0
  say('scene', JSON.stringify({ dur, linked, samples: samples.map((s) => ({ t: +s.t.toFixed(3), d: +s.d.toFixed(4), clip: s.clip, lights: s.lights })) }))
  for (const s of samples) {
    assert.equal(s.clip, CLIP, 'clip ' + s.clip)
    assert(s.d <= 0.05, `effect root ${s.d.toFixed(3)} m from the hand at t ${s.t}`)
    assert.equal(s.room, null, 'the room stayed open over the stage')
  }
  const ways = samples.slice(1).map((s, i) => Math.hypot(...s.hand.map((x, k) => x - samples[i].hand[k])))
  assert(ways.every((d) => d > 0.05), 'the hand stands still, so nothing says that the effect goes with it: ' + ways)
  assert.equal(linked, 0, 'the second play linked ' + linked + ' programs')
  await v(() => window.__studio.vfx.library().unplace())
  const after = await v(() => ({ placed: window.__studio.vfx.library().placed(), lights: window.__studio.vfx.library().lights() }))
  assert.equal(after.placed, null, 'still placed after unplace')
  // The scene's visible lights: as many before, while and after the effect is there (its own lights are hidden).
  assert(samples.every((s) => s.lights === lights0) && after.lights === lights0, `lights ${lights0} → ${samples.map((s) => s.lights)} → ${after.lights}`)

  // ---- esc ----
  // With an effect on the stage Esc takes what is on top, one at a time: a number half typed, the field, the effect. Back
  // in the grid the focus is on it, at the card the effect came from.
  await v((x) => window.__studio.vfx.library().view(x), id)
  const box = page.locator('#studio [data-ui="inspector"]').getByLabel('Tỉ lệ: số')
  await box.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('2')
  const esc = []
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape')
    await wait(400)
    esc.push(await v(() => ({ room: window.__studio.vfx.room()?.id ?? null, grid: !document.querySelector('#studio [data-main="library"]').hidden, focus: document.activeElement.dataset.hook ?? document.activeElement.tagName })))
    if (!i) assert.equal(await box.inputValue(), '1', 'Esc did not give the number back')
  }
  say('esc', JSON.stringify(esc))
  assert.deepEqual(esc, [{ room: 'vendor', grid: false, focus: 'INPUT' }, { room: 'vendor', grid: false, focus: 'BODY' }, { room: null, grid: true, focus: 'thumb-grid' }], 'Esc with an effect on the stage')
  assert.equal(await v(() => { const g = document.activeElement; return document.getElementById(g.getAttribute('aria-activedescendant'))?.dataset.fx }), id, 'the grid is not at the card the effect came from')

  // ---- cost ----
  await v(() => window.__studio.ui.show('ws:vfx'))
  await wait(300)
  await v(() => window.__studio.vfx.pick('spec:sample'))
  await wait(300)
  await v(() => window.__studio.vfx.seek(44))
  await wait(300)
  const cost = await v(() => window.__studio.vfx.cost())
  say('cost of the frame sample at 44', JSON.stringify(cost))
  assert(cost && !cost.whole && cost.calls === 2, 'the sample at frame 44 adds ' + JSON.stringify(cost))
  const live = await v(async () => {
    const s = window.__studio.vfx.sources('fx')[0]
    if (!s) return null
    await window.__studio.vfx.pick(s.id)
    return window.__studio.vfx.cost()
  })
  if (live) assert(live.whole, 'a live move is not reported as the whole frame: ' + JSON.stringify(live))

  // ---- left ----
  const asLeft = async () => ({
    copy: JSON.parse((await v(() => window.__studio.commands.run('lib.copy'))) ?? 'null'),
    ...(await v(() => ({ group: document.querySelector('#studio [data-cmd="lib.group"][aria-pressed="true"]')?.firstChild.textContent, scale: +[...document.querySelectorAll('#studio [data-hook="card-facts"] input[type="number"]')].at(-1).value }))),
  })
  await v(() => window.__studio.ui.show('ws:library'))
  await v(() => window.__studio.commands.run('lib.group', 'projectile'))
  await v((x) => window.__studio.vfx.library().pick(x), id)
  for (const a of [{ kind: 'pos' }, { offset: 1, value: 0.3 }, { scale: 1.4 }]) await v((x) => window.__studio.commands.run('lib.anchor', x), a)
  const left = await asLeft()
  await page.reload()
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await v(() => window.__studio.ui.show('ws:library'))
  await page.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 30000 })
  await wait(500)
  const back = await asLeft()
  say('left', JSON.stringify(back))
  assert.deepEqual([left.copy.effect, left.copy.anchor, left.copy.offset, left.copy.scale, left.scale], [id, 'pos', [0, 0.3, 0], 1.4, 1.4], 'the settings before the reload: ' + JSON.stringify(left))
  assert.deepEqual(back, left, 'the library is not as it was left')

  assert.deepEqual(errors, [], 'page errors: ' + errors.slice(0, 3).join(' | '))
  await page.close()
  page = null
  await failures()
  await cutOff()
  await searched()
  await beside()
  await inPlace()
  await byItself()
  await english()
  console.log('vfx-library passed')
} catch (e) {
  console.error('FAILED', e.message)
  process.exitCode = 1
} finally {
  await page?.close()
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
