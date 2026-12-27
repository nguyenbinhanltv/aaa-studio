// Studio v2 L3a: the component kit (apps/studio/ui/, plain DOM and Tailwind CSS) on /studio, headless and muted.
//   node tests/studio-kit.mjs <buildDir> [baseBuildDir]     numbers go to <buildDir>/studio-kit.json, picture to <buildDir>/kit.png
// Checks: the kit chunk is not requested before __studio.ui.kit(); with a base build given, the JS loaded first grows
// by at most 6 KB gzip; per component a keyboard check (Button Enter/Space, Field label and aria-invalid, Select keys,
// Slider arrows/PageUp/Home/End, Switch and Checkbox Space/Enter, Toggle Group roving tabindex, Tabs arrows/Home/End,
// Tooltip on focus and Esc, Dialog/Alert/Sheet focus trap and focus return, Menu arrows/typeahead/Esc, Context menu,
// Command filter and Enter, Resizable arrows and aria-valuenow, task bar 1..N and Stop, the store's one write per
// frame); axe-core finds 0 serious or critical problems on the kit page (skipped with a note when axe-core is absent).
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-kit.mjs <buildDir> [baseBuildDir]', true)
const baseDir = process.argv[3]
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const servers = []
const serve = async (dir, port) => {
  const s = await preview({ build: { outDir: dir }, preview: { host: '127.0.0.1', port, strictPort: true } })
  servers.push(s)
  return s.resolvedUrls.local[0]
}
const browser = await launch()
const errors = []
const report = { checks: {} }
const ok = (name, value) => (report.checks[name] = value ?? true)

async function open(base, dir) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()))
  page.js = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.pathname.endsWith('.js')) page.js.push(u.pathname)
  })
  await page.goto(demoURL(base + 'studio'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  page.firstJs = [...new Set(page.js)]
  // Bytes on the wire (gzip), the measure of the load budget (tools/studio/load-budget.mjs) and of the A1 ruling in
  // docs/operations/verification.md; the raw size is reported beside it.
  const file = (p) => path.join(dir, decodeURIComponent(p))
  const raw = (p) => (fs.existsSync(file(p)) ? fs.statSync(file(p)).size : 0)
  const gz = (p) => (fs.existsSync(file(p)) ? zlib.gzipSync(fs.readFileSync(file(p))).length : 0)
  page.firstBytes = page.firstJs.reduce((n, p) => n + gz(p), 0)
  page.firstRaw = page.firstJs.reduce((n, p) => n + raw(p), 0)
  return page
}

const sel = (name) => `[data-kit-page] [data-kit="${name}"]`
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
const outText = (page, name) => page.textContent(`[data-kit-out="${name}"]`)
/** What has focus: a tab's value (data-value), text or aria-label, and whether it sits inside `within`. */
const focused = (page, within) =>
  page.evaluate((w) => {
    const a = document.activeElement
    return { name: a?.dataset.value || a?.textContent.trim() || a?.getAttribute('aria-label') || a?.tagName, inside: w ? !!a?.closest(w) : null, id: a?.id }
  }, within ?? null)
const attr = (page, s, a) => page.$eval(s, (e, a) => e.getAttribute(a), a)

try {
  // ---- The chunk, before and after kit()
  const assets = fs.readdirSync(path.join(outDir, 'assets'))
  const chunk = assets.find((f) => /^kit-.*\.js$/.test(f))
  assert(chunk, 'no kit chunk in ' + outDir)
  report.kitChunkBytes = fs.statSync(path.join(outDir, 'assets', chunk)).size
  const css = assets.find((f) => /^kit-.*\.css$/.test(f))
  report.kitCssBytes = css ? fs.statSync(path.join(outDir, 'assets', css)).size : 0
  assert(!fs.readFileSync(path.join(outDir, 'index.html'), 'utf8').includes('kit-'), 'index.html loads the kit chunk')

  const base = await serve(outDir, 14244)
  const page = await open(base, outDir)
  report.firstLoadJs = page.firstBytes
  report.firstLoadFiles = page.firstJs.length
  assert(!page.js.some((p) => /\/kit-[^/]*\.js$/.test(p)), 'kit chunk requested before kit()')
  ok('kit chunk not loaded before kit()')

  if (baseDir) {
    const bp = await open(await serve(baseDir, 14245), baseDir)
    report.baseFirstLoadJs = bp.firstBytes
    report.firstLoadGrowth = page.firstBytes - bp.firstBytes
    report.firstLoadGrowthRaw = page.firstRaw - bp.firstRaw
    await bp.close()
    assert(report.firstLoadGrowth <= 6144, `first-load JS grew by ${report.firstLoadGrowth} B gzip (${report.firstLoadGrowthRaw} B raw)`)
    ok('first-load growth <= 6 KB', report.firstLoadGrowth)
  }

  await page.evaluate(() => window.__studio.ui.kit())
  await page.waitForSelector('[data-kit-page]')
  assert(page.js.some((p) => /\/kit-[^/]*\.js$/.test(p)), 'kit() did not load the kit chunk')
  assert.equal(await attr(page, '[data-kit-page]', 'role'), 'dialog')
  assert.equal(await attr(page, '[data-kit-page]', 'aria-modal'), 'true')
  ok('kit page is a modal dialog')

  // ---- The Studio's key table (apps/studio/ui/keymap.ts) leaves keys inside `.ui-portal` to the component (Studio v2 L3b):
  // Space presses a kit button, arrows move the kit's tabs, Esc closes the kit's dialog, with a clip loaded on the stage.
  await page.evaluate(() => window.__studio.tl?.pick?.('A1'))
  await page.focus(`${sel('button')} [data-kit-btn="secondary"]`)
  await page.keyboard.press('Space')
  await frame(page)
  const spaceOk = (await outText(page, 'button')) === 'Đã bấm 1 lần'
  await page.focus(`${sel('tabs')} [role=tab][aria-selected=true]`)
  await page.keyboard.press('ArrowRight')
  const arrowOk = (await page.$eval(`${sel('tabs')} [role=tab][aria-selected=true]`, (t) => t.dataset.value)) !== 'animation'
  if (arrowOk) await page.keyboard.press('ArrowLeft')
  await page.focus(`${sel('dialog')} [data-kit-open="dialog"]`)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-dialog]:not([data-kit-page])')
  await page.keyboard.press('Escape')
  const escOk = !(await page.$('[data-dialog]:not([data-kit-page])'))
  if (!escOk) await page.click('[data-dialog]:not([data-kit-page]) > [data-hook="dialog-close"]')
  report.legacyConflicts = { space: !spaceOk, arrows: !arrowOk, escape: !escOk }
  assert.deepEqual(report.legacyConflicts, { space: false, arrows: false, escape: false }, 'the Studio keymap takes keys from inside a kit popup')
  ok('the keymap leaves portal keys to the kit')

  // ---- Button: Enter and Space press it
  await page.focus(`${sel('button')} [data-kit-btn="default"]`)
  const before = +(await outText(page, 'button')).match(/\d+/)[0]
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await frame(page)
  assert.equal(await outText(page, 'button'), `Đã bấm ${before + 2} lần`)
  ok('button Enter + Space')

  // ---- Field: label[for], hint and error through aria-describedby, aria-invalid
  const f = await page.evaluate(() => {
    const read = (k) => {
      const root = document.querySelector(`[data-kit-field="${k}"]`)
      const c = document.getElementById(root.querySelector('label').htmlFor)
      return { linked: !!c && root.contains(c), invalid: c.getAttribute('aria-invalid'), described: (c.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map((id) => document.getElementById(id)?.textContent).join('|') }
    }
    return { name: read('name'), frames: read('frames') }
  })
  assert(f.name.linked && f.frames.linked, 'labels not linked')
  assert.equal(f.frames.invalid, 'true')
  assert.match(f.frames.described, /Phải từ 1 đến 240/)
  assert.match(f.name.described, /Tên hiện trong danh mục/)
  await page.click('[data-kit-field="name"] label')
  assert((await focused(page, '[data-kit-field="name"]')).inside, 'label click does not focus its input')
  await page.fill('[data-kit-field="frames"] input', '120')
  assert.equal(await attr(page, '[data-kit-field="frames"] input', 'aria-invalid'), null)
  ok('field label, hint, error')

  // ---- Select: native keys. On macOS ArrowDown opens the system's menu and moves nothing, so type ahead there.
  const selKey = process.platform === 'darwin' ? 't' : 'ArrowDown' // from Avatar, the first option since 2026-12-21, to Tân binh
  await page.focus(`${sel('select')} select`)
  await page.keyboard.press(selKey)
  const selValue = await page.$eval(`${sel('select')} select`, (s) => s.value)
  assert.equal(selValue, 'rookie', `${selKey} on the select`)
  assert.equal(await outText(page, 'select'), 'rookie')
  ok('select ' + selKey)

  // ---- Slider: arrows, PageUp, Shift+arrow, Home, End
  const range = `${sel('slider')} input[type=range]`
  const sv = () => page.$eval(range, (e) => +e.value)
  await page.focus(range)
  const steps = []
  for (const k of ['ArrowRight', 'PageUp', 'Shift+ArrowLeft', 'Home', 'End', 'ArrowLeft', 'PageDown']) {
    await page.keyboard.press(k)
    steps.push(await sv())
  }
  assert.deepEqual(steps, [41, 51, 41, 0, 100, 99, 89])
  assert.equal(await outText(page, 'slider'), '89')
  ok('slider keys', steps.join(' '))

  // ---- Switch, Checkbox: Space flips both; Enter flips the switch, not the checkbox
  await page.focus('#ui-kit-switch')
  await page.keyboard.press('Space')
  assert.equal(await attr(page, '#ui-kit-switch', 'aria-checked'), 'false')
  await page.keyboard.press('Enter')
  assert.equal(await attr(page, '#ui-kit-switch', 'aria-checked'), 'true')
  await page.focus('#ui-kit-cb1')
  await page.keyboard.press('Space')
  assert.equal(await attr(page, '#ui-kit-cb1', 'aria-checked'), 'false')
  await page.keyboard.press('Enter')
  assert.equal(await attr(page, '#ui-kit-cb1', 'aria-checked'), 'false')
  assert.equal(await attr(page, '#ui-kit-cb3', 'aria-checked'), 'mixed')
  ok('switch and checkbox keys')

  // ---- Toggle Group: one Tab stop, arrows skip the disabled item and wrap, Home/End, Space
  const grp = '[data-kit-group="single"]'
  const stops = () => page.$$eval(`${grp} button`, (b) => b.filter((x) => x.tabIndex === 0).map((x) => x.dataset.value))
  assert.deepEqual(await stops(), ['inplace'])
  await page.focus(`${grp} [data-value="inplace"]`)
  const walk = []
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) {
    await page.keyboard.press(k)
    walk.push((await page.evaluate(() => document.activeElement.dataset.value)))
  }
  assert.deepEqual(walk, ['root', 'path', 'inplace', 'path', 'inplace', 'path'])
  assert.deepEqual(await stops(), ['path'])
  await page.keyboard.press('Space')
  assert.equal(await attr(page, `${grp} [data-value="path"]`, 'aria-checked'), 'true')
  assert.equal(await attr(page, `${grp} [data-value="inplace"]`, 'aria-checked'), 'false')
  await page.keyboard.press('Tab')
  assert(!(await focused(page, grp)).inside, 'Tab stays in the toggle group')
  await page.focus('[data-kit-group="multiple"] [data-value="bones"]')
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  assert.deepEqual(await page.$$eval('[data-kit-group="multiple"] button', (b) => b.map((x) => x.getAttribute('aria-pressed'))), ['true', 'true', 'false'])
  ok('toggle group roving tabindex', walk.join(' '))

  // ---- Tabs: arrows move and select (skip disabled, wrap), Home/End, panels follow, Tab goes to the panel
  const tabWalk = []
  await page.focus(`${sel('tabs')} [role=tab][aria-selected=true]`)
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) {
    await page.keyboard.press(k)
    const s = await page.evaluate((root) => {
      const t = document.querySelector(`${root} [role=tab][aria-selected=true]`)
      const p = document.getElementById(t.getAttribute('aria-controls'))
      const shown = [...document.querySelectorAll(`${root} [role=tabpanel]`)].filter((x) => !x.hidden)
      return { id: t.dataset.value, focus: document.activeElement === t, panel: shown.length === 1 && shown[0] === p }
    }, sel('tabs'))
    assert(s.focus && s.panel, 'tab ' + JSON.stringify(s))
    tabWalk.push(s.id)
  }
  assert.deepEqual(tabWalk, ['vfx', 'arena', 'character', 'arena', 'character', 'arena'])
  assert.equal(await outText(page, 'tabs'), 'arena')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'tabpanel')
  ok('tabs keys', tabWalk.join(' '))

  // ---- Tooltip: shown 300 ms after keyboard focus, Esc hides it and leaves the kit open
  await page.focus(`${sel('tooltip')} [data-kit-tip="a"]`)
  await page.waitForTimeout(120)
  assert.equal(await page.$$eval('[role=tooltip]', (t) => t.length), 0, 'tooltip before its delay')
  await page.waitForSelector('[role=tooltip]', { timeout: 1000 })
  const tipId = await page.$eval('[role=tooltip]', (t) => t.id)
  assert.equal(await attr(page, `${sel('tooltip')} [data-kit-tip="a"]`, 'aria-describedby'), tipId)
  await page.keyboard.press('Escape')
  assert.equal(await page.$$eval('[role=tooltip]', (t) => t.length), 0, 'Esc does not hide the tooltip')
  assert(await page.$('[data-kit-page]'), 'Esc on the tooltip closed the kit')
  ok('tooltip focus, delay, Esc')

  // ---- Dialog, Alert Dialog, Sheet: focus inside, 10 Tabs stay inside, Shift+Tab, Esc, focus back, page inert
  for (const [kind, role] of [['dialog', 'dialog'], ['alert', 'alertdialog'], ['sheet', 'dialog']]) {
    const trigger = `${sel('dialog')} [data-kit-open="${kind}"]`
    await page.focus(trigger)
    await page.keyboard.press('Enter')
    const d = `[data-dialog]:not([data-kit-page])[role=${role}]`
    await page.waitForSelector(d)
    const named = await page.$eval(d, (e) => ({ modal: e.getAttribute('aria-modal'), name: document.getElementById(e.getAttribute('aria-labelledby'))?.textContent, desc: document.getElementById(e.getAttribute('aria-describedby'))?.textContent }))
    assert(named.modal === 'true' && named.name && named.desc, kind + ' not named ' + JSON.stringify(named))
    assert((await focused(page, d)).inside, kind + ': focus not moved inside')
    if (kind === 'alert') assert.equal((await focused(page)).name, 'Hủy', 'alert focuses Cancel')
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab')
      assert((await focused(page, d)).inside, `${kind}: Tab ${i + 1} left the dialog`)
    }
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Shift+Tab')
      assert((await focused(page, d)).inside, `${kind}: Shift+Tab ${i + 1} left the dialog`)
    }
    assert(await page.$eval('[data-kit-page]', (e) => !!e.closest('[inert]')), kind + ': kit page not inert under it')
    await page.keyboard.press('Escape')
    await page.waitForSelector(d, { state: 'detached' })
    assert.equal(await page.evaluate((t) => document.activeElement === document.querySelector(t), trigger), true, kind + ': focus not returned')
    assert(!(await page.$eval('[data-kit-page]', (e) => !!e.closest('[inert]'))), kind + ': kit page still inert')
  }
  await page.click(`${sel('dialog')} [data-kit-open="dialog"]`)
  await page.click('[data-dialog]:not([data-kit-page]) [data-hook="dialog-footer"] button:last-child')
  assert.match(await outText(page, 'dialog'), /Đã lưu: Huyết Nhật/)
  ok('dialog, alert, sheet: trap, Esc, focus return')

  // ---- Dropdown menu: open keys, arrows (disabled skipped), Home/End, typeahead, Esc, Enter, checkbox item
  const trig = `${sel('menu')} [data-kit-menu]`
  const item = () => page.evaluate(() => document.activeElement.closest('[role=menu]') ? document.activeElement.textContent.trim() : null)
  await page.focus(trig)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role=menu]')
  assert.equal(await attr(page, trig, 'aria-expanded'), 'true')
  const menuWalk = [await item()]
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'End', 'Home', 't', 'ArrowUp']) {
    await page.keyboard.press(k)
    menuWalk.push(await item())
  }
  assert.deepEqual(menuWalk, ['Phát lạiR', 'Lặp', 'Sao chép tên', 'Thêm ghi chúN', 'Xóa khỏi danh sách', 'Phát lạiR', 'Thêm ghi chúN', 'Sao chép tên'])
  await page.keyboard.press('Escape')
  await page.waitForSelector('[role=menu]', { state: 'detached' })
  assert.equal(await page.evaluate((t) => document.activeElement === document.querySelector(t), trig), true, 'menu Esc: focus not on trigger')
  assert.equal(await attr(page, trig, 'aria-expanded'), 'false')
  assert(await page.$('[data-kit-page]'), 'menu Esc closed the kit')
  await page.keyboard.press('ArrowUp')
  assert.equal(await item(), 'Xóa khỏi danh sách', 'ArrowUp opens on the last item')
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  assert.equal(await outText(page, 'menu'), 'Phát lại')
  assert.equal(await page.$$eval('[role=menu]', (m) => m.length), 0)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  assert.equal(await page.$eval('[role=menuitemcheckbox]', (e) => e.getAttribute('aria-checked')), 'true')
  await page.keyboard.press('Escape')
  ok('menu keys and typeahead', menuWalk.join(' | '))

  // ---- Context menu: right click opens at the pointer, arrows, Enter; the menu key is tried and recorded
  await page.click(`${sel('menu')} [data-kit-context]`, { button: 'right' })
  await page.waitForSelector('[role=menu]')
  assert.equal(await item(), 'Đặt mốc')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  assert.equal(await outText(page, 'menu'), 'Về frame đầu')
  // An entry that is off with a reason is reached and read, and does nothing; the browser's own menu stays away from this one.
  await page.click(`${sel('menu')} [data-kit-context]`, { button: 'right' })
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowUp')
  assert.equal(await item(), 'Viết ghi chú ở đây…Mục này không có khung xương')
  await page.keyboard.press('Enter')
  assert.deepEqual([await outText(page, 'menu'), await page.locator('[role=menu]').count()], ['Về frame đầu', 1])
  assert.equal(await page.$eval('[role=menu]', (m) => m.firstElementChild.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), false, 'the menu of the browser over that of the Studio')
  await page.keyboard.press('Escape')
  await page.focus(`${sel('menu')} [data-kit-context]`)
  await page.keyboard.press('Shift+F10')
  report.contextMenuKey = !!(await page.$('[role=menu]'))
  if (report.contextMenuKey) await page.keyboard.press('Escape')
  ok('context menu', report.contextMenuKey ? 'right click and Shift+F10' : 'right click (headless Chrome sends no contextmenu for Shift+F10)')

  // ---- Command: filter ignores Vietnamese marks, keywords match, empty state, arrows, End skips disabled, Enter
  const box = `${sel('command')} [role=combobox]`
  const visible = () => page.$$eval(`${sel('command')} [role=option]`, (o) => o.filter((x) => !x.hidden && x.closest('[role=group]').hidden === false).map((x) => x.dataset.id))
  const activeOpt = () => page.evaluate((b) => document.getElementById(document.querySelector(b).getAttribute('aria-activedescendant'))?.dataset.id ?? null, box)
  await page.focus(box)
  await page.keyboard.type('huyet')
  assert.deepEqual(await visible(), ['fx.E'])
  assert.equal(await activeOpt(), 'fx.E')
  await page.keyboard.press('Enter')
  assert.equal(await outText(page, 'command'), 'fx.E')
  await page.fill(box, '')
  await page.keyboard.type('cuoi')
  assert.deepEqual(await visible(), ['fx.R'])
  await page.fill(box, '')
  await page.keyboard.type('zzz')
  assert.deepEqual(await visible(), [])
  assert.equal(await page.$eval(`${sel('command')} [data-hook="command-empty"]`, (e) => e.hidden), false)
  await page.fill(box, '')
  await page.keyboard.press('Backspace')
  assert.equal((await visible()).length, 9)
  // From Avatar down past Tân binh into the next group.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  assert.equal(await activeOpt(), 'fx.E')
  await page.keyboard.press('End')
  assert.equal(await activeOpt(), 'audio.mute')
  await page.keyboard.press('Enter')
  assert.equal(await outText(page, 'command'), 'audio.mute')
  ok('command filter, arrows, Enter')

  // ---- Resizable: arrows move the handle and aria-valuenow, Home/End stop at the limits, the panel follows
  const handles = `${sel('resizable')} [role=separator]`
  const hv = (i) => page.$$eval(handles, (h, i) => {
    const e = h[i]
    const panel = document.getElementById(e.getAttribute('aria-controls'))
    const group = e.parentElement.getBoundingClientRect()
    const r = panel.getBoundingClientRect()
    const horizontal = e.getAttribute('aria-orientation') === 'vertical'
    return { now: +e.getAttribute('aria-valuenow'), share: Math.round(((horizontal ? r.width : r.height) / (horizontal ? group.width : group.height)) * 100) }
  }, i)
  assert.equal((await hv(0)).now, 25)
  await page.focus(`${handles} >> nth=0`)
  const resizeWalk = []
  for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Home', 'End', 'Shift+ArrowLeft']) {
    await page.keyboard.press(k)
    const v = await hv(0)
    assert(Math.abs(v.now - v.share) <= 2, `panel ${v.share}% for aria-valuenow ${v.now}`)
    resizeWalk.push(v.now)
  }
  assert.deepEqual(resizeWalk, [30, 25, 20, 15, 40, 20])
  const nested = await page.$$eval(handles, (h) => h.findIndex((e) => e.getAttribute('aria-orientation') === 'horizontal'))
  await page.focus(`${handles} >> nth=${nested}`)
  await page.keyboard.press('ArrowDown')
  assert.equal((await hv(nested)).now, 70)
  ok('resizable keys', resizeWalk.join(' '))

  // ---- Tasks: the bar counts 1..N, other buttons wait with a reason, Dừng stops within a step
  await page.evaluate(() => {
    window.__bar = []
    new MutationObserver(() => {
      const b = document.querySelector('[data-kit="tasks"] [role=progressbar]')
      const v = b && +b.getAttribute('aria-valuenow')
      if (b && v !== window.__bar[window.__bar.length - 1]) window.__bar.push(v)
    }).observe(document.querySelector('[data-kit="tasks"]'), { subtree: true, attributes: true, childList: true })
  })
  await page.click(`${sel('tasks')} [data-kit-run]`)
  await page.waitForSelector(`${sel('tasks')} [role=progressbar]`)
  const lock = `${sel('tasks')} [data-kit-locked]`
  assert.equal(await attr(page, lock, 'aria-disabled'), 'true')
  assert.match(await page.$eval(lock, (b) => document.getElementById(b.getAttribute('aria-describedby'))?.textContent ?? ''), /Đang có việc chạy/)
  await page.$eval(lock, (b) => b.click()) // Playwright's click would wait for aria-disabled to clear
  assert.equal(await outText(page, 'tasks'), 'Đang chạy', 'a locked button ran')
  await page.waitForFunction(() => window.__bar.includes(12), null, { timeout: 5000 })
  await page.waitForSelector(`${sel('tasks')} [role=progressbar]`, { state: 'detached', timeout: 2000 })
  const bar = await page.evaluate(() => window.__bar)
  assert.deepEqual(bar.slice(bar.indexOf(1), bar.indexOf(12) + 1), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  assert.equal(await outText(page, 'tasks'), 'Xong 12 / 12')
  await page.click(`${sel('tasks')} [data-kit-run]`)
  await page.waitForFunction(() => +document.querySelector('[data-kit="tasks"] [role=progressbar]')?.getAttribute('aria-valuenow') >= 3)
  const t0 = Date.now()
  await page.click(`${sel('tasks')} [data-stop]`)
  await page.waitForSelector(`${sel('tasks')} [role=progressbar]`, { state: 'detached', timeout: 2000 })
  report.stopMs = Date.now() - t0
  assert(report.stopMs < 650, 'stop took ' + report.stopMs + ' ms')
  assert.match(await outText(page, 'tasks'), /^Đã dừng ở \d+ \/ 12$/)
  assert.equal(await attr(page, lock, 'aria-disabled'), null)
  // U1.4: a background task has its bar and Dừng, and locks nothing.
  await page.click(`${sel('tasks')} [data-kit-background]`)
  await page.waitForSelector(`${sel('tasks')} [role=progressbar]`)
  assert.equal(await attr(page, lock, 'aria-disabled'), null, 'a background task locked a button')
  await page.waitForSelector(`${sel('tasks')} [role=progressbar]`, { state: 'detached', timeout: 3000 })
  ok('task bar 1..N, lock, stop; a background task locks nothing', `stop in ${report.stopMs} ms`)

  // ---- Store: 50 writes in one go redraw the text once, in the next frame
  await page.evaluate(() => {
    window.__storeMut = 0
    new MutationObserver((l) => (window.__storeMut += l.length)).observe(document.querySelector('[data-kit-out="store"]'), { subtree: true, childList: true, characterData: true })
  })
  await page.click(`${sel('store')} [data-kit-store]`)
  await frame(page)
  await frame(page)
  assert.equal(await outText(page, 'store'), 'n = 50, gấp đôi = 100')
  report.storeWrites = await page.evaluate(() => window.__storeMut)
  assert.equal(report.storeWrites, 1, 'store writes')
  assert.equal(await page.textContent('[data-kit-runs]'), 'effect đã chạy 2 lần')
  ok('store: 50 sets, 1 DOM write')

  // ---- axe-core on the kit page
  const axePath = path.resolve('node_modules/axe-core/axe.min.js')
  if (fs.existsSync(axePath)) {
    await page.addScriptTag({ path: axePath })
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document.querySelector('[data-kit-page]'), { resultTypes: ['violations'] })
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: v.nodes[0]?.target.join(' ') }))
    })
    report.axe = res
    for (const v of res) console.log(`  axe ${v.impact} ${v.id} x${v.n}: ${v.first}`)
    const bad = res.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    assert.equal(bad.length, 0, 'axe serious/critical: ' + bad.map((v) => v.id).join(', '))
    ok('axe serious/critical 0', `${res.length} lesser`)
  } else {
    console.log('  NOTE: node_modules/axe-core is missing; the axe check is skipped (loop L2 adds axe-core)')
    report.axe = 'skipped: axe-core not installed'
  }

  // ---- Baseline picture at 1366x768
  await page.$eval('[data-kit-page]', (e) => e.scrollTo(0, 0))
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement?.blur())
  await frame(page)
  report.screenshot = path.join(outDir, 'kit.png')
  await page.screenshot({ path: report.screenshot })

  // ---- Close button; nothing left inert; kit() opens again; Esc closes
  await page.click('[data-kit-page] > [data-hook="dialog-close"]')
  await page.waitForSelector('[data-kit-page]', { state: 'detached' })
  assert.equal(await page.$$eval('[inert]', (e) => e.length), 0, 'elements left inert')
  await page.evaluate(() => window.__studio.ui.kit())
  await page.waitForSelector('[data-kit-page]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-kit-page]', { state: 'detached' })
  assert(await page.evaluate(() => !!window.__studio.state().item), 'studio state after the kit')
  ok('close button, reopen, Esc')

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-kit.json'), JSON.stringify(report, null, 2))
  for (const [k, v] of Object.entries(report.checks)) console.log(`  ok  ${k}${v === true ? '' : ': ' + v}`)
  console.log(`studio-kit passed: kit chunk ${report.kitChunkBytes} B JS + ${report.kitCssBytes} B CSS; first-load JS ${report.firstLoadJs} B${baseDir ? ` (base ${report.baseFirstLoadJs} B, +${report.firstLoadGrowth} B)` : ''}; picture ${report.screenshot}`)
} finally {
  await browser.close()
  for (const s of servers) await s.close()
}
process.exit(0)
