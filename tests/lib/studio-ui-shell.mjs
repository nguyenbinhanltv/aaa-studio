// Studio v2, loop L4: the `shell` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> shell).
// The docked shell (apps/studio/ui/shell.ts) as numbers:
//   grid      at 1024x768, 1366x768, 1920x1080 and 2560x1080, as a first visit: the regions overlap by 0 px² and
//             leave only the gap between the cards free (UX4), their sizes are the default table's within 1 px, the viewport cell is 560x360 or
//             more, the page does not scroll, no rail label is cut, and __studio.ui.viewport() is the cell (L9; L4: less 12 px); the
//             same again with the dock the other way, with the browser floating (under 1280 px) and in two windows
//             too small for every panel;
//   places    the seven workspaces (Studio v3 W1; their contracts are the workspaces part): the same number of .st-item,
//             .st-clip and .st-fx in the page in each, what the plan puts
//             where (Rig, Shader, Ghi chú, the dock tabs, the library's groups and its grid), one Tab stop in every tablist, and
//             #mute shown with its icon and working, in each workspace and while the Phòng tập has the controls;
//   splitters 8 px a key press, stopping at the smallest and largest size; the layout comes back after a reload;
//   keys      F6 and Shift+F6 round the regions, Ctrl+\ hides and brings back the panels, Alt+1..7, Esc closes
//             floating layers only;
//   cell      a note's picture is cut to the viewport cell, and the fight's HUD lies in it;
//   (the lists are counted with the construct on stage: HIYUKI, the first item, has no moves, so no .st-fx)
//   requests  / then character, charakuru, animation, vfx, sfx, arena: nothing asked of the effect library or the vendor files;
//             ?qa: none of those and no studio-* chunk;
//   docks     at 1920x1080 the bottom panel starts open where it holds a tool, not where it holds Hiệu năng or the agent's
//             progress alone; asked for there it opens in that workspace, and no choice touches another's;
//   words     a number and a sentence can be selected, a tab and a row cannot, and a drag from the picture or a panel's edge takes
//             no words;
//   frames    p95 of every move of the construct (tacet) with every panel open and with all hidden, A/B/A/B:
//             recorded and compared, never a gate.
// Writes <buildDir>/studio-ui-shell.json.
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ASKS, requests } from './studio-page.mjs'

/** The default layout by window size (plan section 6, "Theo cỡ màn hình"): 0 is a panel that starts closed. */
const TABLE = {
  '1024x768': { rail: 48, browser: 0, inspector: 280, dock: 0, viewport: [688, 648] },
  '1366x768': { rail: 56, browser: 232, inspector: 304, dock: 0, viewport: [750, 648] },
  '1920x1080': { rail: 176, browser: 280, inspector: 360, dock: 260, viewport: [1080, 692] },
  '2560x1080': { rail: 176, browser: 280, inspector: 720, dock: 260, viewport: [1360, 692] },
}
const FIXED = { top: 48, transport: 40, status: 32 }
/** Between the cards, and from the last one to the window's edge (UX4). */
const gapAt = (w) => (w < 1280 ? 4 : 8)
const WORKSPACES = ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'library', 'arena']
const MIN = [560, 360]
/** The picture's least height beside a dock the user opened in a low window. */
const LOW = 240

/** The regions' boxes and what else the grid checks read, in one look at the page. */
const grid = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }
  const boxes = {}, floating = {}
  for (const e of document.querySelectorAll('#studio > [data-ui]')) {
    if (!e.checkVisibility()) continue
    ;(getComputedStyle(e).position === 'absolute' ? floating : boxes)[e.dataset.ui] = box(e)
  }
  const rail = document.querySelector('#studio [data-ui="rail"]'), rr = rail.getBoundingClientRect()
  const labels = [...rail.querySelectorAll('[role="tab"]')].map((t) => {
    const label = t.querySelector('[data-hook="rail-label"]'), tr = t.getBoundingClientRect()
    const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5
    if (!label || !label.checkVisibility()) return { id: t.dataset.ui, text: null, named: !!t.getAttribute('aria-label') && !!t.title, icon: !!t.querySelector('svg')?.checkVisibility(), fits: inside(tr, rr) }
    const range = document.createRange()
    range.selectNodeContents(label)
    return { id: t.dataset.ui, text: label.textContent, named: true, icon: !!t.querySelector('svg')?.checkVisibility(), fits: inside(range.getBoundingClientRect(), tr) && inside(tr, rr) }
  })
  scrollTo(40, 40)
  const css = getComputedStyle(document.documentElement), s = window.__studio.ui.viewport()
  return {
    W: innerWidth,
    H: innerHeight,
    boxes,
    floating,
    labels,
    railScrolls: rail.scrollHeight > rail.clientHeight + 0.5,
    scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, scrollX, scrollY],
    safe: [s.left, s.top, s.right, s.bottom],
    vp: ['left', 'top', 'width', 'height'].map((k) => parseFloat(css.getPropertyValue('--vp-' + k))),
    ws: document.querySelector('#studio').dataset.ws,
  }
})

/** The checks every layout must pass, whatever is open. */
function sound(label, g, low = MIN[1]) {
  const names = Object.keys(g.boxes)
  let overlap = 0
  for (const [i, a] of names.entries()) {
    const [ax, ay, aw, ah] = g.boxes[a]
    assert(ax >= -0.01 && ay >= -0.01 && ax + aw <= g.W + 0.01 && ay + ah <= g.H + 0.01, `${label}: ${a} leaves the window: ${g.boxes[a]}`)
    for (const b of names.slice(i + 1)) {
      const [bx, by, bw, bh] = g.boxes[b]
      overlap += Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx)) * Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by))
    }
  }
  assert(overlap < 0.01, `${label}: regions overlap by ${overlap} px²: ${JSON.stringify(g.boxes)}`)
  // Nothing is left free but the gap right of a region or under it.
  const gap = gapAt(g.W), wide = Object.values(g.boxes).map(([x, y, w, h]) => [x, y, Math.min(g.W, x + w + gap), Math.min(g.H, y + h + gap)])
  const cuts = (i, end) => [...new Set([0, end, ...wide.flatMap((b) => [b[i], b[i + 2]])])].sort((a, b) => a - b)
  const xs = cuts(0, g.W), ys = cuts(1, g.H)
  let free = 0
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const x = (xs[i - 1] + xs[i]) / 2, y = (ys[j - 1] + ys[j]) / 2
    if (!wide.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3])) free += (xs[i] - xs[i - 1]) * (ys[j] - ys[j - 1])
  }
  assert(free < 0.01, `${label}: ${free} px² are free beside the ${gap} px gaps: ${JSON.stringify(g.boxes)}`)
  const [vx, vy, vw, vh] = g.boxes.viewport
  assert(vw >= MIN[0] && vh >= low, `${label}: the viewport is ${vw}x${vh}`)
  assert.deepEqual(g.scroll, [g.W, g.H, 0, 0], `${label}: the page scrolls`)
  assert(!g.railScrolls && g.labels.length === WORKSPACES.length && g.labels.every((l) => l.fits && l.named && l.icon), `${label}: a rail label is cut: ${JSON.stringify(g.labels)}`)
  // Studio v2 L9: the canvas is the viewport cell, and __studio.ui.viewport() its box (its old name went in Studio v3 F2).
  const want = [vx, vy, vx + vw, vy + vh]
  assert(g.safe.every((v, i) => Math.abs(v - want[i]) <= 1), `${label}: __studio.ui.viewport() ${g.safe} is not the viewport ${want}`)
  assert(g.vp.every((v, i) => Math.abs(v - g.boxes.viewport[i]) <= 1), `${label}: --vp-* ${g.vp} is not the viewport ${g.boxes.viewport}`)
  return { overlap, viewport: [vw, vh] }
}

export async function shell({ open, browser, base, outDir, errors }) {
  const report = { sizes: {}, small: {}, workspaces: {}, splitters: {}, keys: {}, requests: {}, frames: {} }
  const say = (...a) => console.log(' ', ...a)
  const round = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map(Math.round).join(' ')]))

  // ---- grid: four sizes, as a first visit (a new page has no saved layout) ----
  for (const [size, want] of Object.entries(TABLE)) {
    const [w, h] = size.split('x').map(Number)
    const page = await open(w, h)
    const ui = (fn, id) => page.evaluate(([fn, id]) => window.__studio.ui[fn](id), [fn, id])
    const g = await grid(page)
    sound(size, g)
    assert.equal(g.ws, 'animation', size + ': the Studio does not open on Hoạt ảnh')
    const got = { rail: g.boxes.rail[2], browser: g.boxes.browser?.[2] ?? 0, inspector: g.boxes.inspector?.[2] ?? 0, dock: g.boxes.dock?.[3] ?? 0, top: g.boxes.top[3], transport: g.boxes.transport[3], status: g.boxes.status[3], viewport: g.boxes.viewport.slice(2) }
    const table = { ...want, ...FIXED }
    for (const [k, v] of Object.entries(table)) assert([v].flat().every((x, i) => Math.abs([got[k]].flat()[i] - x) <= 1), `${size}: ${k} is ${got[k]}, the table says ${v}`)
    assert.deepEqual(g.labels.map((l) => l.text !== null), Array(WORKSPACES.length).fill(want.rail >= 176), size + ': rail labels ' + JSON.stringify(g.labels))
    report.sizes[size] = { regions: round(g.boxes), safe: g.safe.map(Math.round) }

    // The dock the other way.
    await ui('toggle', 'panel:dock'); await page.waitForTimeout(120)
    const g2 = await grid(page)
    sound(size + ', dock toggled', g2)
    assert.equal(!!g2.boxes.dock, !want.dock, size + ': the dock did not toggle')
    report.sizes[size].dockToggled = round({ viewport: g2.boxes.viewport, ...(g2.boxes.dock ? { dock: g2.boxes.dock } : {}) })
    await ui('toggle', 'panel:dock'); await page.waitForTimeout(120)

    if (w < 1280) {
      // The browser floats over the viewport: it takes no room, and Esc closes it.
      await ui('show', 'panel:browser'); await page.waitForTimeout(120)
      const g3 = await grid(page)
      sound(size + ', browser floating', g3)
      assert(g3.floating.browser && !g3.boxes.browser, size + ': the browser does not float: ' + JSON.stringify(g3.floating))
      assert.deepEqual(g3.boxes.viewport, g.boxes.viewport, size + ': the floating browser moves the viewport')
      const [fx, fy, fw, fh] = g3.floating.browser
      assert(Math.abs(fw - 240) <= 1 && fx >= g3.boxes.rail[2] - 1 && fy >= FIXED.top - 1 && fy + fh <= h - FIXED.status + 1, size + ': the floating browser is at ' + g3.floating.browser)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Escape'); await page.waitForTimeout(120)
      assert(!(await grid(page)).floating.browser, size + ': Esc leaves the floating browser open')
      report.sizes[size].floatingBrowser = g3.floating.browser.map(Math.round).join(' ')
      // The rail is where one looks for the folded list: a press opens it, another workspace keeps it open with its own
      // list, a press on the lit one closes it; Esc from inside gives the focus back to that button.
      const rail = (id) => page.locator(`#studio [data-ui="ws:${id}"]`)
      const list = async () => ({ open: !!(await grid(page)).floating.browser, ws: await page.evaluate(() => document.querySelector('#studio').dataset.ws), says: await page.evaluate(() => document.querySelector('#studio [data-ui="rail"] [role="tab"][aria-selected="true"]').getAttribute('aria-expanded')) })
      const lit = (await list()).ws
      const other = lit === 'sfx' ? 'library' : 'sfx'
      const steps = []
      for (const id of [lit, other, other, lit]) { await rail(id).click(); await page.waitForTimeout(150); steps.push(await list()) }
      assert.deepEqual(steps, [{ open: true, ws: lit, says: 'true' }, { open: true, ws: other, says: 'true' }, { open: false, ws: other, says: 'false' }, { open: true, ws: lit, says: 'true' }], size + ': the rail and the folded list: ' + JSON.stringify(steps))
      await page.evaluate(() => [...document.querySelectorAll('#studio [data-ui="browser"] button')].find((b) => b.checkVisibility()).focus())
      await page.keyboard.press('Escape'); await page.waitForTimeout(150)
      assert.deepEqual([(await list()).open, await page.evaluate(() => document.activeElement.dataset.ui)], [false, 'ws:' + lit], size + ': Esc from the folded list')
      // Closed here, it is still open in a wide window, which never asked for it to go.
      await page.setViewportSize({ width: 1366, height: 768 }); await page.waitForTimeout(250)
      assert(await page.locator('#st-browser').isVisible(), 'closing the list in a small window hides it in a wide one')
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250)
      assert(!(await list()).open, size + ': the list is open over the picture without being asked for')
    }
    say(size, JSON.stringify(report.sizes[size].regions))
    await page.close()
  }

  // Windows too small for every panel: panels give way (dock, browser, inspector, then the rail's labels) and the
  // viewport keeps 560x360; a dock asked for opens all the same, at its least height. 1092x614 is a 1366x768 screen at
  // 125 % zoom.
  for (const [w, h] of [[1092, 614], [900, 600], [800, 560]]) {
    const page = await open(w, h)
    const g = await grid(page)
    sound(`${w}x${h}`, g)
    await page.evaluate(() => window.__studio.ui.show('dock:performance')); await page.waitForTimeout(120)
    const g2 = await grid(page)
    sound(`${w}x${h}, dock asked for`, g2, LOW)
    assert(g2.boxes.dock?.[3] >= 160, `${w}x${h}: the dock asked for did not open: ${JSON.stringify(g2.boxes)}`)
    report.small[`${w}x${h}`] = { regions: round(g.boxes), dockAskedFor: round(g2.boxes) }
    await page.close()
  }
  // Too low even for that: it stays shut, and the message says what to do.
  {
    const page = await open(1024, 500)
    await page.evaluate(() => window.__studio.ui.show('dock:performance')); await page.waitForTimeout(200)
    const g = await grid(page)
    report.small['1024x500'] = { dock: !!g.boxes.dock, says: await page.locator('[data-hook="toast"]').first().textContent() }
    assert(!g.boxes.dock && g.boxes.viewport[3] >= MIN[1] && /quá nhỏ.*thu nhỏ trang/.test(report.small['1024x500'].says), 'a dock with no room: ' + JSON.stringify(report.small['1024x500']))
    await page.close()
  }

  // The rail scrolls without a scrollbar, so a button under its edge is one nobody finds: each is in sight down to the 410 px
  // a browser leaves of that screen at 150 %, with the words in the rail too, and none is under 28 px high.
  {
    const page = await open(1366, 768)
    for (const words of [false, true]) {
      if (words) await page.evaluate(() => window.__studio.commands.run('rail.labels'))
      for (const [w, h] of [[1366, 768], [1366, 600], [1366, 560], [1366, 520], [1093, 500], [911, 410]]) {
        await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200)
        const rail = await page.evaluate(() => {
          const all = [...document.querySelectorAll('#studio [data-ui="rail"] button')].filter((b) => b.checkVisibility()).map((b) => [b.dataset.ui ?? b.dataset.cmd, b.getBoundingClientRect()])
          return { buttons: all.length, under: all.filter(([, r]) => r.bottom > innerHeight).map(([id]) => id), least: Math.round(Math.min(...all.map(([, r]) => r.height))) }
        })
        report.small[`rail ${w}x${h}${words ? ', words' : ''}`] = rail
        assert(rail.buttons > WORKSPACES.length && !rail.under.length && rail.least >= 28, `${w}x${h}${words ? ' with words' : ''}: the rail ${JSON.stringify(rail)}`)
      }
      await page.setViewportSize({ width: 1366, height: 768 })
    }
    await page.close()
  }

  // ---- places: the seven workspaces ----
  // On a first visit in a tall window the bottom panel is open where it holds a tool, and closed where it holds the numbers of
  // Hiệu năng or the agent's progress alone: there it is a choice of its own, which stays, and leaves the others as they are.
  {
    const page = await open(1920, 1080)
    const ids = ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'library', 'arena']
    const docks = async () => {
      const r = {}
      for (const id of ids) {
        await page.evaluate((x) => window.__studio.ui.show('ws:' + x), id)
        r[id] = await page.evaluate(() => document.querySelector('#studio [data-ui="dock"]').dataset.open === 'true')
      }
      return r
    }
    const tools = { character: true, animation: true, vfx: true }, quiet = { charakuru: false, sfx: false, library: false, arena: false }
    report.docks = { first: await docks() }
    await page.evaluate(() => { window.__studio.ui.show('ws:sfx'); window.__studio.ui.show('dock:performance') })
    report.docks.asked = await docks()
    await page.evaluate(() => { window.__studio.ui.show('ws:animation'); window.__studio.ui.toggle('panel:dock') })
    report.docks.closed = await docks()
    assert.deepEqual(report.docks, {
      first: { ...tools, ...quiet },
      asked: { ...tools, ...quiet, sfx: true },
      closed: { character: false, animation: false, vfx: false, ...quiet, sfx: true },
    }, 'where the bottom panel is open: ' + JSON.stringify(report.docks))
    await page.close()
  }

  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const ui = (fn, id) => ev(([fn, id]) => window.__studio.ui[fn](id), [fn, id])
  const run = (id, args) => ev(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  // The frame rate changes every second: what stands beside it does not move for it.
  report.fps = await ev(() => {
    const n = document.querySelector('#studio [data-hook="status-fps"] #fps'), keys = document.querySelector('#studio [data-hook="status-keys"]'), was = n.textContent
    const at = ['9', '60', '99', '100', '240'].map((v) => ((n.textContent = v), Math.round(keys.getBoundingClientRect().left * 10) / 10))
    n.textContent = was
    return { shown: keys.checkVisibility(), places: new Set(at).size }
  })
  assert.deepEqual(report.fps, { shown: true, places: 1 }, 'the row beside the frame rate moves with it: ' + JSON.stringify(report.fps))
  const muted = () => ev(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const mute = () => ev(() => {
    const b = document.getElementById('mute'), r = b.getBoundingClientRect(), pic = b.querySelector('svg')?.getBoundingClientRect()
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { shown: b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.width >= 24 && r.height >= 24, icon: !!pic && pic.width >= 12 && pic.height >= 12, onTop: !!top && (top === b || b.contains(top)), inBar: !!b.closest('#studio [data-ui="top"]') }
  })
  /** #mute shows with its icon, and one click flips the saved setting (a second puts it back). */
  const muteWorks = async (where) => {
    const m = await mute(), before = await muted()
    await page.click('#mute'); await wait(120)
    const after = await muted()
    await page.click('#mute'); await wait(120)
    const facts = { ...m, flips: after === !before, back: (await muted()) === before }
    assert(Object.values(facts).every(Boolean), '#mute in ' + where + ': ' + JSON.stringify(facts))
    return facts
  }
  const tablists = () => ev(() => [...document.querySelectorAll('[role="tablist"]')].map((l) => {
    const tabs = [...l.querySelectorAll('[role="tab"]')].filter((t) => t.closest('[role="tablist"]') === l)
    const stops = tabs.filter((t) => t.tabIndex === 0 && !t.disabled)
    return { label: l.getAttribute('aria-label'), tabs: tabs.length, stops: stops.length, selected: stops.every((t) => t.getAttribute('aria-selected') === 'true'), shown: !l.checkVisibility() || stops.every((t) => t.checkVisibility()) }
  }))
  const places = () => ev(() => {
    const seen = (s) => [...document.querySelectorAll(s)].some((n) => n.checkVisibility())
    const names = (s) => [...document.querySelectorAll(s)].filter((t) => t.checkVisibility()).map((t) => t.textContent.trim())
    return {
      counts: ['[data-hook="tree-item"]', '[data-clip]', '[data-cmd="fx.play"]'].map((s) => document.querySelectorAll(s).length),
      browser: { tree: seen('#studio [data-ui="browser"] [data-hook="tree"]'), picker: seen('#studio [data-ui="browser"] [data-hook="picker"]'), clips: seen('#studio [data-ui="browser"] [data-clip]'), fx: seen('#studio [data-ui="browser"] [data-cmd="fx.play"]'), practice: seen('#studio [data-ui="browser"] [data-part="practice"]') },
      inspector: names('#studio [data-ui="inspector"] [role="tablist"] [role="tab"]'),
      dock: names('#studio [data-ui="dock"] [role="tablist"] [role="tab"]'),
      rail: document.querySelector('#studio [data-ui="rail"] [aria-selected="true"]')?.dataset.ui,
      crumb: document.querySelector('#studio [data-hook="crumb"]')?.textContent,
    }
  })
  // The construct on stage, so each list (items, clips, moves) has rows: since 2026-12-21 only it has moves.
  await ev(() => window.__studio.choose('tacet')); await wait(600)
  for (const ws of WORKSPACES) {
    await ui('show', 'ws:' + ws); await ui('show', 'panel:dock'); await wait(200)
    const p = await places(), lists = await tablists()
    assert.equal(p.rail, 'ws:' + ws, 'the rail does not mark ' + ws)
    assert(lists.length >= 3 && lists.every((l) => l.stops === 1 && l.selected && l.shown), ws + ': a tablist without exactly one Tab stop: ' + JSON.stringify(lists))
    sound('workspace ' + ws, await grid(page))
    report.workspaces[ws] = { ...p, tablists: lists.map((l) => `${l.label} ${l.stops}/${l.tabs}`), mute: await muteWorks(ws) }
    say(ws.padEnd(9), 'counts', p.counts.join(' '), '· inspector:', p.inspector.join(', '), '· dock:', p.dock.join(', '))
  }
  const W = report.workspaces
  for (const ws of WORKSPACES) assert.deepEqual(W[ws].counts, W.animation.counts, 'the lists differ in ' + ws + ': ' + JSON.stringify([W[ws].counts, W.animation.counts]))
  assert(W.animation.counts.every((n) => n > 0), 'an empty list: ' + W.animation.counts)
  // What the plan puts where.
  assert(W.character.inspector.includes('Rig') && W.vfx.inspector.includes('Shader'), 'Rig is not in the inspector of character, or Shader not in that of vfx')
  for (const ws of WORKSPACES) assert(W[ws].inspector.includes('Ghi chú') && W[ws].dock.length > 0, ws + ': no Ghi chú tab, or an empty dock')
  const dockTabs = new Set(WORKSPACES.flatMap((ws) => W[ws].dock))
  for (const t of ['Hiệu năng', 'Chuyển động', 'So sánh']) assert(dockTabs.has(t), t + ' is not a dock tab')
  assert(W.character.browser.tree, 'no tree in the browser of character')
  // Studio v3 W7: the Phòng tập's browser is its practice controls, and only there.
  assert(W.arena.browser.practice && !W.arena.browser.tree, 'the Phòng tập: no practice controls, or a tree: ' + JSON.stringify(W.arena.browser))
  for (const ws of WORKSPACES.filter((w) => w !== 'arena')) assert(!W[ws].browser.practice, 'the practice controls show in ' + ws)
  // Studio v3 W4, UX10: Hoạt ảnh and Kỹ năng VFX pick their item in one row over their list.
  for (const ws of ['animation', 'vfx']) assert(W[ws].browser.picker && !W[ws].browser.tree, ws + ': no picker, or a tree: ' + JSON.stringify(W[ws].browser))
  assert(W.animation.browser.clips && W.vfx.browser.fx && !W.animation.browser.fx && !W.vfx.browser.clips, 'clips belong to animation and moves to vfx: ' + JSON.stringify([W.animation.browser, W.vfx.browser]))
  await ui('show', 'ws:library'); await wait(150)
  // UX11: the browser lists the groups; the cards of the effects and the rooms are the main region's, over the picture.
  await page.waitForSelector('#studio [data-main="library"] [data-hook="card"]')
  const groups = await ev(() => document.querySelectorAll('#studio [data-ui="browser"] [data-cmd="lib.group"]').length)
  assert(!W.library.browser.tree && groups > 2, 'the library browser: ' + JSON.stringify([W.library.browser, groups]))
  assert(!W.library.dock.includes('Thư viện') && W.library.inspector.includes('Hiệu ứng'), 'the library still has a Thư viện dock tab, or no Hiệu ứng inspector tab: ' + JSON.stringify(W.library))
  await ui('show', 'ws:animation'); await wait(150)

  // The Phòng tập: ?practice opens the arena workspace with the fight in control; #mute is still there and works.
  {
    const p2 = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p2.on('pageerror', (e) => errors.push(e.message))
    await p2.goto(demoURL(base + 'studio?practice'))
    await p2.waitForFunction(() => window.__studio?.practice?.captured, null, { timeout: 90000 })
    await p2.waitForTimeout(600)
    const facts = await p2.evaluate(() => {
      const b = document.getElementById('mute'), r = b.getBoundingClientRect(), pic = b.querySelector('svg')?.getBoundingClientRect()
      const shown = (s) => !!document.querySelector(s)?.checkVisibility()
      return { ws: document.querySelector('#studio').dataset.ws, mute: b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.width >= 24, icon: !!pic && pic.width >= 12, panels: ['browser', 'inspector', 'dock'].filter((p) => shown(`#studio > [data-ui="${p}"]`)), bar: shown('#studio [data-hook="practice-bar"]') }
    })
    const m = () => p2.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
    const before = await m()
    await p2.click('#mute'); await p2.waitForTimeout(150)
    const after = await m()
    const still = await p2.evaluate(() => window.__studio.practice.captured)
    sound('captured', await grid(p2))
    await p2.keyboard.press('Escape')
    await p2.waitForFunction(() => !window.__studio.practice.captured, null, { timeout: 15000 })
    await p2.waitForTimeout(200)
    const left = await p2.evaluate(() => ({ ws: document.querySelector('#studio').dataset.ws, inspector: !!document.querySelector('#studio > [data-ui="inspector"]')?.checkVisibility() }))
    report.workspaces.captured = { ...facts, flips: after === !before, stillCaptured: still, afterEsc: left }
    assert(facts.ws === 'arena' && facts.mute && facts.icon && facts.bar && facts.panels.length === 0, '?practice: ' + JSON.stringify(facts))
    assert(after === !before && still, '#mute while the fight has the controls: ' + JSON.stringify(report.workspaces.captured))
    assert(left.ws === 'arena' && left.inspector, 'after Esc: ' + JSON.stringify(left))
    await p2.close()
  }

  // ---- splitters ----
  const region = (id) => ev((id) => {
    const e = document.querySelector(`#studio > [data-ui="${id}"]`), r = e.getBoundingClientRect(), s = e.querySelector(':scope > [data-hook="splitter"]'), v = document.querySelector('#studio > [data-ui="viewport"]').getBoundingClientRect()
    return { size: id === 'dock' ? r.height : r.width, now: +s.getAttribute('aria-valuenow'), min: +s.getAttribute('aria-valuemin'), max: +s.getAttribute('aria-valuemax'), focused: document.activeElement === s, viewport: [v.width, v.height] }
  }, id)
  for (const [id, more, less, floor] of [['browser', 'ArrowRight', 'ArrowLeft', 200], ['inspector', 'ArrowLeft', 'ArrowRight', 280], ['dock', 'ArrowUp', 'ArrowDown', 160]]) {
    await ev((id) => document.querySelector(`#studio > [data-ui="${id}"] > [data-hook="splitter"]`).focus(), id)
    const start = await region(id)
    assert(start.focused && start.now === Math.round(start.size) && start.min === floor && start.max > start.min, id + ' splitter: ' + JSON.stringify(start))
    await page.keyboard.press(more); await wait(60)
    const one = await region(id)
    assert(Math.abs(one.size - start.size - 8) < 0.5 && one.now === start.now + 8, `${id}: one ${more} moved it ${one.size - start.size} px`)
    // On to the largest size: 8 px a press, the last one what is left; then it stays.
    const steps = []
    let was = one
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press(more); await wait(20)
      const r = await region(id)
      if (r.size === was.size) break
      steps.push(r.size - was.size)
      was = r
    }
    assert(steps.slice(0, -1).every((s) => Math.abs(s - 8) < 0.5) && was.now === was.max && Math.abs(was.size - was.max) < 0.5, `${id}: did not stop at its largest size: ${JSON.stringify(was)} steps ${steps}`)
    assert(was.viewport[0] >= MIN[0] && was.viewport[1] >= MIN[1], `${id} at its largest leaves the viewport ${was.viewport}`)
    const largest = was.size
    sound(id + ' at its largest', await grid(page))
    const down = []
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press(less); await wait(20)
      const r = await region(id)
      if (r.size === was.size) break
      down.push(was.size - r.size)
      was = r
    }
    assert(down.slice(0, -1).every((s) => Math.abs(s - 8) < 0.5) && was.now === floor && Math.abs(was.size - floor) < 0.5, `${id}: did not stop at its smallest size: ${JSON.stringify(was)} steps ${down}`)
    await page.keyboard.press('End'); await wait(40)
    const end = await region(id)
    await page.keyboard.press('Home'); await wait(40)
    const home = await region(id)
    assert(end.size === largest && home.size === floor, `${id}: End ${end.size} and Home ${home.size}, for ${largest} and ${floor}`)
    await page.keyboard.press(more); await wait(40)
    report.splitters[id] = { start: start.size, min: floor, max: largest, left: (await region(id)).size }
  }
  say('splitters', JSON.stringify(report.splitters))
  // What was set is kept: the same sizes after a reload.
  const kept = await ev(() => JSON.parse(localStorage.getItem('vesper_studio_layout_v2') || '{}'))
  assert(kept.browser === 208 && kept.inspector === 288 && kept.dock === 168, 'the saved layout: ' + JSON.stringify(kept))
  await page.reload()
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await wait(600)
  const again = await grid(page)
  sound('after a reload', again)
  assert.deepEqual([again.boxes.browser[2], again.boxes.inspector[2], again.boxes.dock[3]], [208, 288, 168], 'the layout after a reload: ' + JSON.stringify(round(again.boxes)))
  report.splitters.saved = kept
  await ev(() => localStorage.removeItem('vesper_studio_layout_v2'))
  await page.reload()
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await wait(600)

  // ---- keys ----
  const at = () => ev(() => document.activeElement?.closest('#studio > [data-ui]')?.dataset.ui ?? null)
  await ui('show', 'panel:dock'); await wait(120)
  await ev(() => document.activeElement?.blur())
  const forward = []
  for (let i = 0; i < 8; i++) { await page.keyboard.press('F6'); forward.push(await at()) }
  const backward = []
  for (let i = 0; i < 7; i++) { await page.keyboard.press('Shift+F6'); backward.push(await at()) }
  report.keys.f6 = forward
  assert.deepEqual(forward.slice(0, 7), ['top', 'rail', 'browser', 'viewport', 'transport', 'inspector', 'dock'], 'F6: ' + forward)
  assert.equal(forward[7], 'top', 'F6 does not come round: ' + forward)
  assert.deepEqual(backward, ['dock', 'inspector', 'transport', 'viewport', 'browser', 'rail', 'top'], 'Shift+F6: ' + backward)
  await ev(() => document.activeElement?.blur())
  const full = await grid(page)
  // UX5: a workspace with nothing to play has no transport row, and nothing is left free in its place.
  const wsWas = await ev(() => document.documentElement.dataset.studioWs)
  await ui('show', 'ws:charakuru'); await ui('show', 'panel:dock'); await wait(200)
  const still = await grid(page)
  sound('no transport row', still)
  assert(!still.boxes.transport && still.boxes.viewport[3] === full.boxes.viewport[3] + FIXED.transport, 'Xưởng nhân vật: ' + JSON.stringify(still.boxes))
  await ui('show', 'ws:' + wsWas); await wait(200)
  await page.keyboard.press('Control+Backslash'); await wait(120)
  const bare = await grid(page)
  sound('every panel hidden', bare)
  assert.deepEqual(Object.keys(bare.boxes).sort(), ['rail', 'status', 'top', 'transport', 'viewport'], 'Ctrl+\\ leaves ' + Object.keys(bare.boxes))
  await page.keyboard.press('Control+Backslash'); await wait(120)
  assert.deepEqual((await grid(page)).boxes, full.boxes, 'Ctrl+\\ twice does not bring the layout back')
  report.keys.bare = round({ viewport: bare.boxes.viewport })
  const byAlt = []
  for (const n of [1, 2, 4, 5, 6, 7, 3]) { await page.keyboard.press('Alt+' + n); await wait(150); byAlt.push((await grid(page)).ws) }
  report.keys.alt = byAlt
  assert.deepEqual(byAlt, ['character', 'charakuru', 'vfx', 'sfx', 'library', 'arena', 'animation'], 'Alt+1..7: ' + byAlt)
  // Esc closes the floating layers, the last opened first, and no docked panel.
  const layer = (id) => ev((id) => !!document.querySelector(`#studio [data-ui="panel:${id}"][data-hook="pop"]`)?.checkVisibility(), id)
  await ui('show', 'panel:scene'); await ui('show', 'panel:audio'); await wait(120)
  assert((await layer('scene')) && (await layer('audio')), 'Cảnh or Âm thanh does not open as a layer')
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Escape'); await wait(100)
  const afterOne = [await layer('scene'), await layer('audio')]
  await page.keyboard.press('Escape'); await wait(100)
  const afterTwo = [await layer('scene'), await layer('audio')]
  await page.keyboard.press('Escape'); await wait(100)
  report.keys.esc = { afterOne, afterTwo }
  assert.deepEqual([afterOne, afterTwo], [[true, false], [false, false]], 'Esc on two layers: ' + JSON.stringify(report.keys.esc))
  assert.deepEqual((await grid(page)).boxes, full.boxes, 'Esc closed a docked panel')
  // By keyboard no layer stays open behind: Tab or F6 out of it closes it, Esc in it gives the keyboard back to its button.
  // The mouse leaves it open.
  report.keys.layers = {}
  for (const id of ['scene', 'audio', 'layout']) {
    const button = `#studio [aria-controls="st-pop-${id}"]`
    const now = () => ev((id) => { const a = document.activeElement, p = document.getElementById('st-pop-' + id); return p.contains(a) ? 'in it' : (a.getAttribute('aria-controls') === p.id ? 'on its button' : 'elsewhere') + (p.checkVisibility() ? ', open' : ', closed') }, id)
    const into = async () => { await page.focus(button); await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); return now() }
    const seen = { tab: await into() }
    for (let i = 0; i < 40 && (await now()) === 'in it'; i++) await page.keyboard.press('Tab')
    seen.out = await now()
    await into(); await page.keyboard.press('F6'); seen.f6 = await now()
    await into(); await page.keyboard.press('Escape'); seen.esc = await now()
    await page.click(button); await page.click('#studio [data-ui="rail"] [role="tab"][aria-selected="true"]'); seen.mouse = await now()
    await page.keyboard.press('Escape')
    report.keys.layers[id] = seen
    assert.deepEqual(seen, { tab: 'in it', out: 'elsewhere, closed', f6: 'elsewhere, closed', esc: 'on its button, closed', mouse: 'elsewhere, open' }, `the ${id} layer by keyboard`)
  }

  // ---- cell: a note's picture and the fight's HUD ----
  const cell = (await grid(page)).boxes.viewport
  await run('notes.open')
  await page.waitForSelector('[data-hook="note-picture"] canvas', { timeout: 10000 })
  const pic = await ev(() => { const c = document.querySelector('[data-hook="note-picture"] canvas'); return [c.width, c.height] })
  await run('notes.close'); await wait(250)
  report.notePicture = { picture: pic, cell: cell.slice(2) }
  assert(Math.abs(pic[0] / pic[1] - cell[2] / cell[3]) < 0.01, `a note's picture is ${pic}, the viewport ${cell.slice(2)}`)
  // Studio v3 B3: the fight's HUD is in the page only in the Phòng tập; its viewport cell is measured there.
  const wsBefore = await ev(() => document.documentElement.dataset.studioWs)
  await ev(() => window.__studio.ui.show('ws:arena')); await wait(300)
  const arenaCell = (await grid(page)).boxes.viewport
  await ev(() => window.__studio.backdrop('arena')); await wait(700)
  const hud = await ev(() => {
    const b = (s) => { const e = document.querySelector(s); if (!e?.checkVisibility()) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }
    return { hud: b('#hud') }
  })
  await ev(() => window.__studio.backdrop('studio')); await wait(300)
  await ev((id) => window.__studio.ui.show('ws:' + id), wsBefore); await wait(300)
  report.hud = round(Object.fromEntries(Object.entries(hud).filter(([, v]) => v)))
  assert(hud.hud && hud.hud.every((v, i) => Math.abs(v - arenaCell[i]) <= 1), `the HUD ${hud.hud} is not laid out in the viewport ${arenaCell}`)
  assert(!(await ev(() => document.getElementById('hud'))), 'the HUD stays in the page after the Phòng tập')

  // ---- requests ----
  {
    const assets = fs.readdirSync(path.join(outDir, 'assets'))
    for (const kind of ['library', 'studio']) assert(assets.some((f) => ASKS[kind].some((re) => re.test('/assets/' + f))), `no ${kind} chunk in the build matches the counter's pattern`)
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.on('pageerror', (e) => errors.push(e.message))
    const asked = requests(p)
    await p.goto(demoURL(base))
    await p.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p.waitForFunction(() => window.__studio, null, { timeout: 30000 })
    await p.waitForTimeout(800)
    for (const ws of ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'arena']) { await p.evaluate((id) => window.__studio.ui.show(id), 'ws:' + ws); await p.waitForTimeout(500) }
    const walk = asked.counts()
    assert.deepEqual([asked.of('library'), asked.of('vendor')], [[], []], 'the walk through the workspaces asked for library or vendor files')
    assert(walk.studio > 0, 'the counter saw no studio chunk on /')
    // The counter does see the library once a room opens.
    await p.evaluate(() => window.__studio.vfx.open('eclipse'))
    await p.waitForTimeout(600)
    const room = asked.counts()
    await p.evaluate(() => window.__studio.vfx.close())
    await p.waitForTimeout(200)
    assert(room.library > 0, 'opening a room asked for no library chunk: the counter is blind')
    await p.close()

    const qa = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    qa.on('pageerror', (e) => errors.push(e.message))
    const qaAsked = requests(qa)
    await qa.goto(demoURL(base + '?qa'))
    await qa.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await qa.waitForTimeout(1000)
    report.requests = { walk, withRoom: room, qa: qaAsked.counts() }
    assert.deepEqual([qaAsked.of('library'), qaAsked.of('vendor'), qaAsked.of('studio')], [[], [], []], '?qa asked for library, vendor or studio files')
    await qa.close()
    say('requests', JSON.stringify(report.requests))
  }

  // ---- frames: p95 of each move, every panel open (A) against all hidden (B), A/B/A/B. Recorded, not a gate. ----
  {
    const frames = (ms) => ev((ms) => new Promise((done) => {
      const t = []
      let last = performance.now()
      const t0 = last
      const go = (now) => {
        t.push(now - last)
        last = now
        if (now - t0 < ms) return requestAnimationFrame(go)
        t.sort((a, b) => a - b)
        done({ n: t.length, p95: +t[Math.min(t.length - 1, Math.floor(t.length * 0.95))].toFixed(2) })
      }
      requestAnimationFrame(go)
    }), ms)
    const moves = []
    for (const item of ['tacet']) {
      await ev((i) => window.__studio.choose(i), item); await wait(700)
      for (const fx of await ev(() => [...document.querySelectorAll('[data-cmd="fx.play"]')].map((b) => b.dataset.fx))) moves.push([item, fx])
    }
    const state = { A: async () => { await ui('show', 'panel:browser'); await ui('show', 'panel:inspector'); await ui('show', 'dock:performance') }, B: async () => { if (!(await run('panels.toggle'))) await run('panels.toggle') } }
    for (const pass of ['A', 'B', 'A', 'B']) {
      await state[pass](); await wait(200)
      const shown = Object.keys((await grid(page)).boxes).filter((k) => ['browser', 'inspector', 'dock'].includes(k)).length
      assert.equal(shown, pass === 'A' ? 3 : 0, 'pass ' + pass + ' has ' + shown + ' panels open')
      let item = ''
      for (const [who, fx] of moves) {
        await ev((i) => window.__studio.choose(i), who); await wait(item === who ? 350 : 700)
        item = who
        await ev((f) => window.__studio.fx(f), fx)
        const f = await frames(900)
        ;(report.frames[`${who} ${fx}`] ??= { A: [], B: [] })[pass].push(f.p95)
      }
    }
    await state.A()
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
    let worst = ['', 0]
    for (const [k, v] of Object.entries(report.frames)) {
      v.delta = +(mean(v.A) - mean(v.B)).toFixed(2)
      if (Math.abs(v.delta) >= Math.abs(worst[1])) worst = [k, v.delta]
    }
    const all = Object.values(report.frames)
    report.framesSummary = { moves: all.length, meanA: +mean(all.map((v) => mean(v.A))).toFixed(2), meanB: +mean(all.map((v) => mean(v.B))).toFixed(2), largestDelta: worst }
    say('frames p95 ms, panels open against hidden (recorded, not a gate):', JSON.stringify(report.framesSummary))
  }

  // What is read can be selected, to copy it: a name, a sentence, a number, a message. What is pressed cannot, nor does a
  // drag that begins on the picture or on a panel's edge take the words it passes.
  await ev(() => window.__studio.choose('hiyuki'))
  for (const id of ['ws:character', 'panel:browser', 'tab:book', 'dock:performance']) await ev((x) => window.__studio.ui.show(x), id)
  await wait(500)
  const selected = async (sel) => {
    // The card's figures are written anew while the model's cost is measured: an element taken away meanwhile has no box.
    let b = null
    for (let i = 0; !b && i < 50; i++) (b = await page.locator(sel).filter({ visible: true }).first().boundingBox()) ?? (await wait(100))
    assert(b, 'nothing to select at ' + sel)
    await ev(() => getSelection().removeAllRanges())
    await page.mouse.click(b.x + Math.min(b.width / 2, 30), b.y + Math.min(b.height / 2, 8), { clickCount: 3 })
    return ev(() => getSelection().toString().trim().length > 0)
  }
  const drag = async (from, to) => {
    await ev(() => getSelection().removeAllRanges())
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 8 }); await page.mouse.up()
    return ev(() => getSelection().toString().trim())
  }
  const boxOf = (sel) => page.locator(sel).first().boundingBox()
  const stageCell = await boxOf('#studio [data-ui="viewport"]'), side = await boxOf('#studio [data-ui="inspector"]')
  report.words = {
    number: await selected('#studio [data-hook="item-figures"] dd'),
    sentence: await selected('#studio [data-hook="item-cost"] p'),
    tab: await selected('#studio [data-ui="inspector"] [role="tab"]'),
    row: await selected('#studio [role="treeitem"]'),
    picture: await drag([stageCell.x + stageCell.width / 2, stageCell.y + 120], [side.x + side.width / 2, side.y + 260]),
    edge: await drag([side.x - 4, side.y + 200], [side.x + 60, side.y + 260]),
  }
  await ev(() => getSelection().removeAllRanges())
  assert.deepEqual(report.words, { number: true, sentence: true, tab: false, row: false, picture: '', edge: '' }, 'what can be selected: ' + JSON.stringify(report.words))

  await page.close()
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-shell.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui shell ->', path.join(outDir, 'studio-ui-shell.json'))
}
