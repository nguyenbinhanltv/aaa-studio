// Studio v2, loop L0: the Studio's interface as numbers, so the shell loops (L1–L9) have a baseline to compare with.
// On harbour (tests/lib/harbour.mjs), which has no fight: the Phòng tập and what else only Studio Demo has is in
// projects/studio-demo/tests/browser/studio-ui.mjs.
//   node tests/studio-ui.mjs <buildDir> [baseline]     headless and muted; writes <buildDir>/studio-ui.json
//   node tests/studio-ui.mjs <buildDir> keys           (L1) writes <buildDir>/studio-ui-keys.json; see the keys part below
//   node tests/studio-ui.mjs <buildDir> tokens         (L2) the theme checks in tests/lib/studio-ui-tokens.mjs
//   node tests/studio-ui.mjs <buildDir> shell          (L4) the docked shell in tests/lib/studio-ui-shell.mjs
//   node tests/studio-ui.mjs <buildDir> dock           (L5) the dock's tables, lanes and Compare row in tests/lib/studio-ui-dock.mjs
//   node tests/studio-ui.mjs <buildDir> fields         (L6) inspector controls, the tree's roles, undo and redo in tests/lib/studio-ui-fields.mjs
//   node tests/studio-ui.mjs <buildDir> state          (L7) state round trips, links, baselines, Ctrl+K in tests/lib/studio-ui-state.mjs
//   node tests/studio-ui.mjs <buildDir> viewport       (L9) the canvas is the viewport cell, resizes, ultra-wide in tests/lib/studio-ui-viewport.mjs
//   node tests/studio-ui.mjs <buildDir> workspaces     (v3 W1) the workspaces and their contracts in tests/lib/studio-ui-workspaces.mjs
//   node tests/studio-ui.mjs <buildDir> a11y           (v3 F2) axe in 11 states and the old game's words in tests/lib/studio-ui-a11y.mjs
//   node tests/studio-ui.mjs <buildDir> keyboard       (v3 F2) the main tasks with the keyboard only in tests/lib/studio-ui-keyboard.mjs
//   node tests/studio-ui.mjs <buildDir> errors         (U1.1, U1.3) the error channel and the messages, with axe, in tests/lib/studio-ui-errors.mjs
//   node tests/studio-ui.mjs <buildDir> tasks          (U1.4, U1.7) exclusive tasks, the top-bar task, the hold's end in tests/lib/studio-ui-tasks.mjs
//   node tests/studio-ui.mjs <buildDir> theme          (UX2) the interface theme's switch, first paint and memory in tests/lib/studio-ui-theme.mjs
//   node tests/studio-ui.mjs <buildDir> language       (languages L1) the switch, the same frame after it, English without vi.json in tests/lib/studio-ui-language.mjs
//   node tests/studio-ui.mjs <buildDir> screens        (languages L8) every screen in both languages: no Vietnamese in English, no cut-off text, in tests/lib/studio-ui-screens.mjs
//   node tests/studio-ui.mjs <buildDir> search         one name typed six ways finds the same rows in every search box, in tests/lib/studio-ui-search.mjs
//   node tests/studio-ui.mjs <buildDir> palette        (U3.12) Ctrl+K ranked with marks, Vừa dùng by argument, guarded storage, focus in tests/lib/studio-ui-palette.mjs
//   node tests/studio-ui.mjs <buildDir> links          (U1.6) link hygiene: portable stage mode, kept parameters, project, item before ws in tests/lib/studio-ui-links.mjs
// Every part runs in the light theme (a headless Chrome's computer is light, and the Studio follows the computer); with
// `dark` after the part's name the computer is dark: the gate runs tokens and a11y in both.
// For each window size: the boxes of the main regions, and accessibility counts (focusable controls without a visible
// focus style, controls without a name, text under 4.5:1 contrast, click targets under 24 px).
// For three moves (the crane's two, the keeper's clip HBR_H1 looped): DOM mutations per second and CDP layout and style counts per
// second, with the cost drawer closed and open. Frame times are not measured here: they are noise on a busy machine.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, closeLayers, launch, metrics, mutations, section, toggle } from './lib/studio-page.mjs'
import { tokens } from './lib/studio-ui-tokens.mjs'
import { shell } from './lib/studio-ui-shell.mjs'
import { dock } from './lib/studio-ui-dock.mjs'
import { fields } from './lib/studio-ui-fields.mjs'
import { state } from './lib/studio-ui-state.mjs'
import { viewport } from './lib/studio-ui-viewport.mjs'
import { workspaces } from './lib/studio-ui-workspaces.mjs'
import { a11y } from './lib/studio-ui-a11y.mjs'
import { keyboard } from './lib/studio-ui-keyboard.mjs'
import { errors as errorsPart } from './lib/studio-ui-errors.mjs'
import { tasks as tasksPart } from './lib/studio-ui-tasks.mjs'
import { palette as palettePart } from './lib/studio-ui-palette.mjs'
import { theme as themePart } from './lib/studio-ui-theme.mjs'
import { language as languagePart } from './lib/studio-ui-language.mjs'
import { links as linksPart } from './lib/studio-ui-links.mjs'
import { screens as screensPart } from './lib/studio-ui-screens.mjs'
import { search as searchPart } from './lib/studio-ui-search.mjs'

const outDir = buildDir('node tests/studio-ui.mjs <buildDir> [baseline|keys|tokens|shell|dock|fields|state|viewport|workspaces|a11y|keyboard|errors|tasks]', true)
const part = process.argv[3] || 'baseline'
const colorScheme = process.argv[4] === 'dark' ? 'dark' : 'light'
if (!['baseline', 'keys', 'tokens', 'shell', 'dock', 'fields', 'state', 'viewport', 'workspaces', 'a11y', 'keyboard', 'errors', 'tasks', 'palette', 'theme', 'links', 'language', 'screens', 'search'].includes(part)) { console.error('usage: node tests/studio-ui.mjs <buildDir> [baseline|keys|tokens|shell|dock|fields|state|viewport|workspaces|a11y|keyboard|errors|tasks|palette|theme|links] [dark]'); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14261 } })
const browser = await launch()
const base = server.resolvedUrls.local[0]
const errors = []
const report = { sizes: {}, moves: {} }

// query: e.g. '?avatars=mock', Xưởng nhân vật on its in-browser mock (the project's routes are the default since round A7).
async function open(w, h, query = '', options = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme, ...options })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(800)
  return page
}

// ---- Part keys (Studio v2 L1): commands, the key table and the __studio v2 contract ----
// 0 version 1 members missing against tests/contracts/studio-api.json; 0 shown buttons in #studio without data-cmd or
// naming no command (every drawer, Lab section, and the shader list after a scan); M flips
// vesper_audio_mix_v1.muted and #mute with the focus on the page, in a list and back on the stage after a click; no two
// commands share a key where both work (U3.12, __studio.commands.conflicts(), which catches a planted pair); C is
// no key (Studio v3 W7: "Bảng màu" went); one Tab round passes 20 or more controls and comes back, Shift+Tab goes the other way; Space on
// [data-act="loop"] focused by keyboard toggles the loop, not the timeline; #reduceFlash shows in the Studio and is
// the command scene.reduceFlash; the project's controls (Bloom, Độ nét, the mixer's mute) run as commands with the
// fight's HUD out of the page, undo to the value before and round-trip as bloom and q. The fight keys outside the
// Phòng tập are Studio Demo's practice tests' (the one leak test).
async function keys() {
  const report = {}
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const contract = JSON.parse(fs.readFileSync(new URL('./contracts/studio-api.json', import.meta.url), 'utf8'))
  report.contract = await ev((c) => {
    const s = window.__studio, missing = []
    for (const [k, type] of Object.entries(c.members)) if (typeof s[k] !== type || s[k] === null) missing.push(`${k} (${typeof s[k]})`)
    for (const [k, names] of Object.entries(c.nested)) for (const n of names) if (!s[k] || !(n in s[k])) missing.push(k + '.' + n)
    const st = s.state()
    for (const k of c.state) if (!(k in st)) missing.push('state().' + k)
    const r = s.ui.viewport()
    return { missing, version: s.version, commands: s.commands.list().length, ui: s.ui.list(), viewport: [r.width, r.height].map(Math.round) }
  }, contract)
  assert.deepEqual(report.contract.missing, [], 'version 1 members missing')
  assert.equal(report.contract.version, '3.0.0')
  assert(report.contract.viewport[0] > 100 && report.contract.viewport[1] > 100, 'ui.viewport(): ' + report.contract.viewport)

  // Every shown button runs a known command.
  const unbound = () => ev(() => [...document.querySelectorAll('#studio button')]
    .filter((b) => b.checkVisibility() && !(b.dataset.cmd && window.__studio.commands.has(b.dataset.cmd)))
    .map((b) => (b.dataset.cmd || '') + ' ' + (b.className || '') + ' "' + b.textContent.trim().slice(0, 24) + '"'))
  const bad = new Set(), seenCmds = new Set()
  const scan = async (where) => {
    for (const b of await unbound()) bad.add(where + ': ' + b)
    for (const c of await ev(() => [...document.querySelectorAll('#studio button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd))) seenCmds.add(c)
  }
  for (const item of ['keeper', 'crane', 'w:boathook']) {
    await ev((i) => window.__studio.choose(i), item); await wait(500)
    for (const id of await ev(() => window.__studio.ui.list())) {
      await ev((id) => window.__studio.ui.show(id), id)
      if (id === 'dock:shader') { await ev(() => window.__studio.commands.run('shader.scan')); await wait(200) }
      await scan(item + ' ' + id)
    }
  }
  report.buttons = { unbound: [...bad], commandsOnButtons: seenCmds.size }
  assert.deepEqual(report.buttons.unbound, [], 'buttons without a command')
  // U3.12: no two commands one key press could both reach, with every workspace's commands registered (the scan above
  // showed them all); and the check itself catches a planted pair (the same key in places both reach, spelt apart).
  report.conflicts = await ev(() => {
    const c = window.__studio.commands
    return {
      live: c.conflicts(),
      planted: c.conflicts([
        { id: 'a', keys: ['Ctrl+Shift+Z'], scope: ['global'] },
        { id: 'b', keys: ['Shift+Ctrl+Z'], scope: ['list'] },
        { id: 'c', keys: ['Ctrl+Shift+Z'], scope: ['captured'] },
        { id: 'd', keys: ['?'], scope: ['viewport'] },
        { id: 'e', keys: ['Shift+?'], scope: ['global'] },
      ]).map((k) => `${k.key} ${k.ids.join('+')} ${k.where.join(',')}`),
    }
  })
  assert.deepEqual(report.conflicts.live, [], 'commands sharing a key: ' + JSON.stringify(report.conflicts.live))
  assert.deepEqual(report.conflicts.planted, ['Ctrl+Shift+Z a+b list', '? d+e viewport'], 'the key conflict check: ' + JSON.stringify(report.conflicts.planted))
  // Close the floating layers the scan opened (Cảnh, Âm thanh), as Esc would.
  await closeLayers(page)

  // M with the focus on the page, in a list, and on the stage after a mouse click on a button.
  const muted = () => ev(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const muteShows = () => ev(() => /M31 19L42 30/.test(document.getElementById('mute').innerHTML))
  report.mute = []
  // In Hoạt ảnh, whose clip list is the list: the scan above ends wherever the last tab of ui.list() lives (since F1
  // the list names every contract tab, so a dock tab of the Thư viện VFX or SFX, with no tree or clips).
  // With the keeper on stage: the scan ends on an item without clips.
  await ev(async () => { await window.__studio.choose('keeper'); await window.__studio.ui.show('ws:animation') })
  await page.waitForFunction(() => [...document.querySelectorAll('#studio [data-clip]')].some((n) => n.checkVisibility()), null, { timeout: 30000 })
  for (const where of ['page', 'list', 'stage']) {
    if (where === 'page') await ev(() => document.activeElement?.blur())
    // Studio v3 W4: Hoạt ảnh has no tree, so its clip list is the list.
    if (where === 'list') await ev(() => [...document.querySelectorAll('#studio [data-hook="tree-item"][aria-selected="true"], #studio [data-clip]')].find((n) => n.checkVisibility()).focus())
    // A click on a button by the stage gives the focus back to it: Xoay twice, which changes nothing.
    if (where === 'stage') { await page.click('#studio [data-act="spin"]'); await page.click('#studio [data-act="spin"]') }
    const focus = await ev(() => document.activeElement === document.body ? 'body' : document.activeElement.className || document.activeElement.tagName)
    const m0 = await muted()
    await page.keyboard.press('m'); await wait(200)
    const m1 = await muted(), shows = await muteShows()
    report.mute.push({ where, focus, before: m0, after: m1, icon: shows })
    assert(m1 === !m0 && shows === m1, 'M with the focus ' + where + ': ' + JSON.stringify(report.mute.at(-1)))
  }
  if (!(await muted())) { await page.keyboard.press('m'); await wait(200) }
  // C: "Bảng màu" went (Studio v3 W7): no button, no command, no key.
  await ev(() => document.activeElement?.blur())
  report.palette = await ev(() => ({ button: !!document.getElementById('theme'), command: window.__studio.commands.has('palette.next'), key: window.__studio.commands.list().some((c) => c.keys.includes('C')) }))
  assert.deepEqual(report.palette, { button: false, command: false, key: false }, 'C: ' + JSON.stringify(report.palette))

  // One Tab round and back.
  const here = () => ev(() => {
    const a = document.activeElement
    if (!a || a === document.body) return null
    a.dataset.tabid ??= String((window.__tabid = (window.__tabid || 0) + 1))
    return a.dataset.tabid
  })
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Tab')
  const first = await here(), forward = [first]
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab')
    const h = await here()
    if (h === first) break
    if (h && forward.at(-1) !== h) forward.push(h)
  }
  const back = [first]
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Shift+Tab')
    const h = await here()
    if (h === first) break
    if (h && back.at(-1) !== h) back.push(h)
  }
  report.tab = { forward: forward.length, distinct: new Set(forward).size, back: back.length, reversed: JSON.stringify(back.slice(1).reverse()) === JSON.stringify(forward.slice(1)) }
  assert(report.tab.distinct >= 20 && forward.length < 400, 'one Tab round: ' + JSON.stringify(report.tab))
  assert(report.tab.reversed, 'Shift+Tab does not go back the same way: ' + JSON.stringify(report.tab))

  // Space on the loop button focused by keyboard: the loop, not the timeline.
  await ev(async () => { await window.__studio.choose('keeper'); window.__studio.tl.pick('HBR_H1') }); await wait(400)
  await ev(() => document.querySelector('#studio [data-hook="timeline"] [data-act="loop"]').focus())
  const s0 = await ev(() => ({ loop: window.__studio.tl.loop, stopped: window.__studio.tl.stopped }))
  await page.keyboard.press('Space'); await wait(200)
  const s1 = await ev(() => ({ loop: window.__studio.tl.loop, stopped: window.__studio.tl.stopped, cmd: document.activeElement.dataset.cmd }))
  report.spaceOnLoop = [s0, s1]
  assert(s1.loop === !s0.loop && s1.stopped === s0.stopped && s1.cmd === 'play.loop', 'Space on the loop button: ' + JSON.stringify(report.spaceOnLoop))
  await page.keyboard.press('Space'); await wait(100)

  // "Giảm chớp" in the Studio, as a command.
  await ev(() => window.__studio.ui.show('panel:scene'))
  const flash = () => ev(() => JSON.parse(localStorage.getItem('vesper_display_v1') || '{}').reduceFlash === true)
  const box = await ev(() => { const b = document.getElementById('reduceFlash'); return { inStudio: !!b?.closest('#studio'), shown: !!b?.checkVisibility(), cmd: b?.dataset.cmd } })
  const f0 = await flash(), r1 = await ev(() => window.__studio.commands.run('scene.reduceFlash')), f1 = await flash()
  await ev(() => window.__studio.commands.run('scene.reduceFlash', false))
  report.reduceFlash = { ...box, before: f0, ran: r1, after: f1, restored: await flash() }
  assert(box.inStudio && box.shown && box.cmd === 'scene.reduceFlash', '#reduceFlash: ' + JSON.stringify(box))
  assert(f1 === !f0 && r1 === f1 && !report.reduceFlash.restored, 'scene.reduceFlash: ' + JSON.stringify(report.reduceFlash))

  // The project's controls (packages/project-api/controls.ts, apps/studio/controls.ts): the Studio builds their
  // elements and calls their typed functions, with the fight's HUD out of the page. Bloom and Độ nét undo to the value
  // before; snapshot() and restore() carry them as bloom and q; the mixer's mute button says what a press does.
  report.controls = await ev(async () => {
    const s = window.__studio, run = (id, a) => s.commands.run(id, a), look = () => (({ bloom, q }) => ({ bloom, q }))(s.snapshot())
    const el = (id) => document.getElementById(id)
    const out = { hud: !!el('hud'), start: look() }
    await run('scene.bloom'); await run('scene.quality'); await run('scene.quality')
    out.changed = { ...look(), bloom: el('mapBloom').textContent, pressed: el('mapBloom').getAttribute('aria-pressed'), q: el('mapQuality').textContent, state: look() }
    await run('history.undo'); out.undoQ = look()
    await run('history.undo'); await run('history.undo'); out.undone = look()
    out.restored = (await s.restore({ ...s.snapshot(), bloom: false, q: '75' })).skipped
    out.after = look()
    await s.restore({ ...s.snapshot(), bloom: true, q: 'auto' })
    const mute = el('audioMuteBtn'), before = mute?.textContent
    await run('audio.mixMute'); await new Promise((r) => setTimeout(r, 100))
    out.mute = { inStudio: !!mute?.closest('#studio'), before, after: mute?.textContent, cmd: mute?.dataset.cmd }
    await run('audio.mixMute')
    return out
  })
  const c = report.controls
  assert(!c.hud && c.start.bloom === true && c.start.q === 'auto', 'controls at start: ' + JSON.stringify(c))
  assert.deepEqual(c.changed, { bloom: 'Bloom: tắt', pressed: 'false', q: 'Độ nét: 75%', state: { bloom: false, q: '75' } }, 'scene.bloom and scene.quality')
  assert.deepEqual([c.undoQ, c.undone], [{ bloom: false, q: 'full' }, { bloom: true, q: 'auto' }], 'undo of Bloom and Độ nét')
  assert(!c.restored.some((p) => p === 'bloom' || p === 'q') && c.after.bloom === false && c.after.q === '75', 'restore of bloom and q: ' + JSON.stringify(c))
  assert(c.mute.inStudio && c.mute.cmd === 'audio.mixMute' && ['Tắt tiếng', 'Bật tiếng'].includes(c.mute.before) && ['Tắt tiếng', 'Bật tiếng'].includes(c.mute.after) && c.mute.before !== c.mute.after, 'audio.mixMute: ' + JSON.stringify(c.mute))

  await page.close()
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-keys.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui keys ->', path.join(outDir, 'studio-ui-keys.json'))
  console.log('  commands:', report.contract.commands, '· on shown buttons:', report.buttons.commandsOnButtons, '· tab round:', report.tab.distinct, '· panels:', report.contract.ui.length)
}

try {
  if (part === 'keys') await keys()
  else if (part === 'shell') await shell({ open, browser, base, outDir, errors })
  else if (part === 'dock') await dock({ open, browser, outDir, errors })
  else if (part === 'fields') await fields({ open, outDir, errors })
  else if (part === 'state') await state({ open, browser, base, outDir, errors })
  else if (part === 'viewport') await viewport({ browser, base, outDir, errors })
  else if (part === 'workspaces') await workspaces({ open, browser, base, outDir, errors })
  else if (part === 'a11y') await a11y({ open, outDir, errors, colorScheme })
  else if (part === 'keyboard') await keyboard({ open, outDir, errors })
  // Its forced errors are page errors on purpose: the part checks its page's errors itself (only the forced ones).
  else if (part === 'errors') await errorsPart({ open, outDir })
  else if (part === 'tasks') await tasksPart({ open, outDir })
  else if (part === 'palette') await palettePart({ open, outDir })
  else if (part === 'theme') await themePart({ open, browser, base, outDir, errors })
  else if (part === 'language') await languagePart({ browser, base, errors })
  else if (part === 'screens') await screensPart({ browser, base, errors, colorScheme })
  else if (part === 'search') await searchPart({ browser, base, errors })
  else if (part === 'links') await linksPart({ open, browser, base, outDir, errors })
  else if (part === 'tokens') {
    await tokens({ open, outDir, colorScheme })
    assert.deepEqual(errors, [], 'page errors')
  } else {
    for (const [w, h] of [[1024, 768], [1366, 768], [1920, 1080], [2560, 1080]]) {
      const page = await open(w, h)
      report.sizes[`${w}x${h}`] = await page.evaluate(() => {
        const box = (sel) => {
          const e = document.querySelector(sel)
          if (!e || !(e instanceof HTMLElement) || e.offsetParent === null) return null
          const r = e.getBoundingClientRect()
          return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
        }
        // Any CSS colour (the L2 theme is oklch) through a 1 px canvas to sRGB.
        const px = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
        const lum = (c) => {
          px.clearRect(0, 0, 1, 1)
          px.fillStyle = '#000'
          px.fillStyle = c
          px.fillRect(0, 0, 1, 1)
          const [r, g, b] = [...px.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const bgOf = (e) => {
          for (let n = e; n; n = n.parentElement) {
            const c = getComputedStyle(n).backgroundColor
            if (c && !/rgba\(.*, 0\)$|\/ 0\)$/.test(c) && c !== 'transparent') return c
          }
          return 'rgb(0,0,0)'
        }
        const controls = [...document.querySelectorAll('#studio button, #studio input, #studio select, #studio [tabindex], #studio a')]
          .filter((e) => e.offsetParent !== null)
        const texts = [...document.querySelectorAll('#studio *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
        let lowContrast = 0
        for (const e of texts) {
          const a = lum(getComputedStyle(e).color), b = lum(bgOf(e))
          if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) lowContrast++
        }
        return {
          // The docked shell's regions since L4; `drawer` is the inspector, which took the drawers' place.
          regions: { tree: box('#studio [data-hook="tree"]'), picker: box('#studio [data-hook="picker"]'), drawer: box('#studio [data-ui="inspector"]'), bar: box('#studio [data-hook="timeline"]'), title: box('#studio [data-hook="title"]') },
          controls: controls.length,
          unnamed: controls.filter((e) => !(e.getAttribute('aria-label') || e.title || e.textContent.trim() || e.getAttribute('placeholder'))).length,
          small: controls.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24 }).length,
          lowContrast,
        }
      })
      if (w === 1366) {
        // Focus style: tab through the first 30 controls and count those whose outline and box-shadow do not change.
        report.sizes['1366x768'].noFocusStyle = await page.evaluate(async () => {
          let n = 0
          const list = [...document.querySelectorAll('#studio button, #studio input')].filter((e) => e.offsetParent !== null).slice(0, 30)
          for (const e of list) {
            const before = getComputedStyle(e).outline + getComputedStyle(e).boxShadow
            e.focus({ focusVisible: true })
            const after = getComputedStyle(e).outline + getComputedStyle(e).boxShadow
            if (before === after) n++
          }
          return n
        })
      }
      await page.close()
    }

    const page = await open(1366, 768)
    const moves = [['crane raise', 'crane', 'raise'], ['crane drop', 'crane', 'drop'], ['HBR_H1 loop', 'keeper', null]]
    for (const drawerOpen of [false, true]) {
      if (drawerOpen) await section(page, 'Hiệu năng')
      for (const [label, item, fx] of moves) {
        await page.evaluate((i) => window.__studio.choose(i), item)
        await page.waitForTimeout(600)
        const stop = await mutations(page)
        const m0 = await metrics(page)
        if (fx) await page.evaluate((f) => window.__studio.fx(f), fx)
        else await page.evaluate(() => { const s = window.__studio; s.tl?.pick?.('HBR_H1'); s.looped?.(true) })
        await page.waitForTimeout(2000)
        const m1 = await metrics(page)
        const muts = await stop()
        report.moves[`${label}${drawerOpen ? ' · drawer' : ''}`] = {
          mutationsPerS: Math.round(muts / 2),
          layoutsPerS: +((m1.LayoutCount - m0.LayoutCount) / 2).toFixed(1),
          styleRecalcsPerS: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / 2).toFixed(1),
        }
        await page.evaluate(() => window.__studio.looped?.(false))
      }
      if (drawerOpen) await toggle(page, 'panel:dock')
    }
    await page.close()

    for (const k of ['1024x768', '1366x768', '1920x1080', '2560x1080']) assert(report.sizes[k]?.controls > 0, 'no controls at ' + k)
    assert.equal(Object.keys(report.moves).length, 6, 'six move readings')
    assert.deepEqual(errors, [], 'page errors')
    fs.writeFileSync(path.join(outDir, 'studio-ui.json'), JSON.stringify(report, null, 2))
    console.log('studio-ui baseline ->', path.join(outDir, 'studio-ui.json'))
    for (const [k, v] of Object.entries(report.moves)) console.log(' ', k, JSON.stringify(v))
  }
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
