// Studio v2, loop L5: the `dock` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> dock).
// The dock's tables, timeline lanes and Compare row (apps/studio/ui/table.ts, apps/studio/ui/lanes.ts, compare.ts):
//   tables    at 1366x768 with the dock at its default 200 px: Hiệu năng shows all 7 columns and Chuyển động all 5,
//             with nothing to scroll sideways (scrollWidth <= clientWidth); the Hiệu năng panel scrolled by 300 px
//             keeps the header row's top on the top of the dock's content area; a click or Enter on a header sorts
//             and sets aria-sort; every flagged row has its icon and a reason in words (one slow frame is forced);
//   lanes     the construct's Strike_Parry in "Dòng thời gian" (a clip that declares no foot locks): the six lanes carry their
//             names, each beside a key of 14 px or less (U0.6; the diamond turned 45°), the marks' table has as many rows as the scrub bar has ticks, Ctrl+→ from the first frame visits
//             every mark in order and stops at the last, Ctrl+← comes back, a lane mark goes to its frame (the blow
//             at 1.14 s is frame 34), and .st-tl-hit on the whole page is still 1;
//   (since 2026-12-21 the construct's two strikes are the only moves: the cost rows are eight runs of them; the motion
//             table is checked for its columns only, as no item left has feet the motion lab finds)
//   compare   at 1366x768 with the dock at 260 px: after Lưu mốc and So với mốc each picture is 160x90 or more,
//             the row scrolls inside the dock, the page does not scroll, and a picture opens large.
// Writes <buildDir>/studio-ui-dock.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const LANES = ['Trúng đòn', 'Vung', 'Hit-stop', 'Hủy đòn', 'Cắt máy', 'Ghi chú']

export async function dock({ open, browser, outDir, errors }) {
  const report = {}
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const ui = (fn, id) => ev(([fn, id]) => window.__studio.ui[fn](id), [fn, id])
  const say = (...a) => console.log('  dock', ...a)

  // ---- Tables -----------------------------------------------------------------------------------------------
  await ui('show', 'panel:dock'); await wait(150)
  const dockHeight = await ev(() => document.querySelector('#studio > [data-ui="dock"]').getBoundingClientRect().height)
  assert.equal(Math.round(dockHeight), 200, 'the dock at 1366x768 opens 200 px high')
  // Rows for the cost table: the construct's two strikes, eight times, one of them with a frame held for 60 ms.
  await ev(() => window.__studio.choose('tacet')); await wait(1200)
  await ev(() => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 60); }, 900))
  for (let i = 0; i < 8; i++) await ev(() => window.__studio.perf.all())
  await ui('show', 'dock:Hiệu năng'); await wait(300)
  const table = (name) => ev((name) => {
    const t = document.querySelector(`#studio [data-table="${name}"]`), panel = t.closest('[role="tabpanel"]')
    const pr = panel.getBoundingClientRect()
    const heads = [...t.querySelectorAll('thead th')].map((th) => { const r = th.getBoundingClientRect(); return { text: th.textContent.trim(), sort: th.getAttribute('aria-sort'), shown: th.checkVisibility() && r.left >= pr.left - 0.5 && r.right <= pr.right + 0.5 && r.width > 8 } })
    const rows = [...t.querySelectorAll('tbody tr:not(.ui-table-empty)')]
    return {
      heads,
      rows: rows.length,
      flagged: rows.filter((r) => r.dataset.flag !== undefined).map((r) => ({ why: r.dataset.flag, icon: !!r.querySelector('.ui-flag svg'), text: r.querySelector('.ui-flag')?.textContent.trim() ?? '' })),
      panel: { scrollWidth: panel.scrollWidth, clientWidth: panel.clientWidth, scrollHeight: panel.scrollHeight, clientHeight: panel.clientHeight },
      table: { scrollWidth: t.scrollWidth, width: t.getBoundingClientRect().width },
    }
  }, name)
  const perf = await table('perf')
  say('Hiệu năng', perf.rows, 'rows,', perf.flagged.length, 'flagged, columns', perf.heads.map((x) => x.text).join(' | '), JSON.stringify(perf.panel))
  report.perf = perf
  assert.equal(perf.heads.length, 7, 'Hiệu năng has 7 columns')
  assert(perf.heads.every((x) => x.shown), 'a Hiệu năng column is cut: ' + JSON.stringify(perf.heads))
  assert(perf.panel.scrollWidth <= perf.panel.clientWidth && perf.table.width <= perf.panel.clientWidth + 0.5, 'Hiệu năng scrolls sideways: ' + JSON.stringify(perf))
  assert(perf.rows >= 16, 'too few cost rows to scroll: ' + perf.rows)

  // The header row stays on top of the dock's content area as the rows scroll.
  report.sticky = await ev(() => {
    const t = document.querySelector('#studio [data-table="perf"]'), panel = t.closest('[role="tabpanel"]')
    panel.scrollTop = 300
    const top = panel.getBoundingClientRect().top + panel.clientTop
    return { scrolled: panel.scrollTop, panelTop: top, headTop: t.querySelector('thead th').getBoundingClientRect().top, firstRowTop: t.querySelector('tbody tr').getBoundingClientRect().top }
  })
  say('sticky', JSON.stringify(report.sticky))
  assert.equal(report.sticky.scrolled, 300, 'the Hiệu năng panel does not scroll 300 px')
  assert(Math.abs(report.sticky.headTop - report.sticky.panelTop) <= 1, 'the header row does not stay on top: ' + JSON.stringify(report.sticky))
  await ev(() => (document.querySelector('#studio [data-table="perf"]').closest('[role="tabpanel"]').scrollTop = 0))

  // Sorting: a click on p95 orders it from the largest down; Enter on Chiêu orders by name from A.
  const column = (name, i) => ev(([name, i]) => [...document.querySelectorAll(`#studio [data-table="${name}"] tbody tr`)].map((r) => r.children[i].textContent), [name, i])
  await page.click('#studio [data-table="perf"] th[data-col="p95"] button'); await wait(100)
  const p95 = (await column('perf', 1)).map((s) => parseFloat(s))
  const sorts = async () => (await table('perf')).heads.map((x) => x.sort)
  assert.deepEqual(await sorts(), ['none', 'descending', 'none', 'none', 'none', 'none', 'none'], 'aria-sort after a click on p95')
  assert.deepEqual(p95, [...p95].sort((a, b) => b - a), 'p95 not from the largest down: ' + p95)
  await page.focus('#studio [data-table="perf"] th[data-col="move"] button'); await page.keyboard.press('Enter'); await wait(100)
  assert.deepEqual(await sorts(), ['ascending', 'none', 'none', 'none', 'none', 'none', 'none'], 'aria-sort after Enter on Chiêu')
  await page.keyboard.press('Enter'); await wait(100)
  assert.equal((await sorts())[0], 'descending', 'a second Enter turns the order round')
  await ev(() => document.activeElement?.blur())
  const flagged = (await table('perf')).flagged
  report.flagged = flagged
  assert(flagged.length > 0, 'no flagged row although a frame was held for 60 ms')
  assert(flagged.every((f) => f.icon && f.text && f.why), 'a flagged row without its icon or reason: ' + JSON.stringify(flagged))

  // The motion table's columns. No item left has feet the motion lab finds (HIYUKI's footL/toesL), so it has no rows.
  await ev(() => window.__studio.choose('hiyuki')); await wait(800)
  await ui('show', 'dock:Chuyển động'); await wait(300)
  const motion = await table('motion')
  say('Chuyển động', motion.rows, 'rows, columns', motion.heads.map((x) => x.text).join(' | '), JSON.stringify(motion.panel))
  report.motion = motion
  assert.equal(motion.heads.length, 5, 'Chuyển động has 5 columns')
  assert(motion.heads.every((x) => x.shown), 'a Chuyển động column is cut: ' + JSON.stringify(motion.heads))
  assert(motion.panel.scrollWidth <= motion.panel.clientWidth && motion.table.width <= motion.panel.clientWidth + 0.5, 'Chuyển động scrolls sideways: ' + JSON.stringify(motion))
  assert(motion.flagged.every((f) => f.icon && f.text && f.why), 'a flagged motion row without its icon or reason: ' + JSON.stringify(motion.flagged))

  // ---- Lanes ------------------------------------------------------------------------------------------------
  await ev(() => window.__studio.choose('tacet')); await wait(600)
  await ui('show', 'ws:animation'); await ui('show', 'dock:Dòng thời gian'); await wait(150)
  await ev(() => window.__studio.tl.pick('Strike_Parry')); await wait(300)
  const lanes = () => ev(() => {
    const pane = document.querySelector('#studio [data-pane="Dòng thời gian"]')
    const rows = [...pane.querySelectorAll('[data-table="marks"] tbody tr:not(.ui-table-empty)')]
    return {
      labels: [...pane.querySelectorAll('.ui-lane:not(.ui-lane-ruler)')].filter((l) => l.checkVisibility()).map((l) => l.querySelector('.ui-lane-label').textContent.trim()),
      rows: rows.length,
      current: rows.findIndex((r) => r.getAttribute('aria-current') === 'true'),
      marks: pane.querySelectorAll('.ui-lane-mark').length,
      ticks: document.querySelectorAll('#studio .st-timeline .st-tl-tick, #studio .st-timeline .st-tl-mark').length,
      hits: document.querySelectorAll('.st-tl-hit').length,
      ruler: pane.querySelectorAll('.ui-tick').length,
      label: document.querySelector('.st-tl-time').textContent,
    }
  })
  const l0 = await lanes()
  say('Strike_Parry lanes', JSON.stringify(l0))
  report.lanes = l0
  for (const name of LANES) assert(l0.labels.includes(name), `no lane named ${name}: ${l0.labels}`)
  assert(l0.labels.every((s) => s.length > 0), 'a lane without a name')
  // Studio U0.6: each lane's key is a small swatch and its name is drawn beside it, inside the label column (the
  // Hit-stop key once filled the column and hid "Hit-stop").
  report.keys = await ev(() => [...document.querySelectorAll('#studio [data-pane="Dòng thời gian"] .ui-lane:not(.ui-lane-ruler)')].filter((l) => l.checkVisibility()).map((l) => {
    const label = l.querySelector('.ui-lane-label'), key = label.querySelector('.ui-lane-key'), words = document.createRange()
    words.selectNodeContents(label); words.setStartAfter(key)
    const k = key.getBoundingClientRect(), w = words.getBoundingClientRect(), c = label.getBoundingClientRect()
    return { name: label.textContent.trim(), key: Math.round(k.width), clear: w.width > 8 && w.left >= k.right - 0.5 && w.right <= c.right + 0.5 }
  }))
  say('lane keys', JSON.stringify(report.keys))
  assert(report.keys.every((k) => k.key <= 14 && k.clear), 'a lane key covers its name: ' + JSON.stringify(report.keys))
  assert.equal(l0.rows, l0.ticks, 'the marks table and the scrub bar\'s ticks')
  assert.equal(l0.marks, l0.rows, 'marks on the lanes and rows in the table')
  assert.equal(l0.hits, 1, '.st-tl-hit on the whole page with Strike_Parry')
  assert(l0.ruler >= 2, 'no ruler')
  // Ctrl+→ from the first frame: every mark in turn, in time order; then nothing past the last; Ctrl+← back.
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Home'); await wait(120)
  const seen = [], times = []
  for (let i = 0; i < l0.rows + 1; i++) {
    await page.keyboard.press('Control+ArrowRight'); await wait(120)
    const s = await lanes()
    seen.push(s.current)
    times.push(+s.label.match(/^([\d.]+) s/)[1])
  }
  report.walk = { seen, times }
  say('Ctrl+→', seen.join(' '), '·', times.join(' '))
  assert.deepEqual(seen, [...Array(l0.rows).keys(), l0.rows - 1], 'Ctrl+→ does not visit every mark in order')
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'Ctrl+→ goes back in time')
  await page.keyboard.press('Control+ArrowLeft'); await wait(120)
  assert.equal((await lanes()).current, l0.rows - 2, 'Ctrl+← does not go to the mark before')
  // A lane mark goes to its frame: the blow at 1.14 s, frame 34 of 38.
  await page.click('#studio [data-pane="Dòng thời gian"] .ui-lane-mark[data-kind="hit"]'); await wait(150)
  report.hitLabel = (await lanes()).label
  assert.match(report.hitLabel, /frame 34\//, 'the hit mark does not go to frame 34: ' + report.hitLabel)

  // ---- Compare ------------------------------------------------------------------------------------------------
  await page.close()
  const p2 = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p2.on('pageerror', (e) => errors.push(e.message))
  await p2.addInitScript(() => localStorage.setItem('vesper_studio_layout_v2', JSON.stringify({ dock: 260, open: { dock: true } })))
  await p2.goto(page.url())
  await p2.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await p2.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await p2.waitForTimeout(800)
  await p2.evaluate(async () => { await window.__studio.choose('tacet'); window.__studio.ui.show('ws:vfx') })
  await p2.evaluate(() => window.__studio.ui.show('dock:So sánh'))
  await p2.evaluate(() => window.__studio.compare.save('parry'))
  const diffs = await p2.evaluate(() => window.__studio.compare.against('parry'))
  // Studio v2 L7: the move's own steps, as many as its baseline says.
  const steps = (await p2.evaluate(() => window.__studio.compare.info('parry'))).steps.length
  await p2.waitForTimeout(200)
  report.compare = await p2.evaluate(() => {
    const d = document.querySelector('#studio > [data-ui="dock"]').getBoundingClientRect()
    const row = document.querySelector('#studio .lab-compare'), rr = row.getBoundingClientRect()
    const thumbs = [...row.querySelectorAll('canvas.lab-thumb')].map((c) => { const r = c.getBoundingClientRect(); return [r.width, r.height] })
    const se = document.scrollingElement
    return {
      dock: Math.round(d.height),
      thumbs,
      row: { scrollWidth: row.scrollWidth, clientWidth: row.clientWidth, inDock: rr.left >= d.left - 0.5 && rr.right <= d.right + 0.5 && rr.top >= d.top - 0.5 },
      page: { scrollWidth: se.scrollWidth, scrollHeight: se.scrollHeight, W: innerWidth, H: innerHeight },
      table: document.querySelectorAll('#studio [data-table="compare"] tbody tr:not(.ui-table-empty)').length,
    }
  })
  say('So sánh', JSON.stringify({ ...report.compare, thumbs: report.compare.thumbs.length }), 'changed', diffs.map((x) => x.changed.toFixed(3)).join(' '))
  const c = report.compare
  assert.equal(c.dock, 260, 'the dock is not 260 px high')
  assert.equal(c.thumbs.length, 3 * steps, `${steps} steps, three pictures each`)
  assert(c.thumbs.every(([w, h]) => w >= 160 - 0.5 && h >= 90 - 0.5), 'a Compare picture under 160x90: ' + JSON.stringify(c.thumbs))
  assert(c.row.scrollWidth > c.row.clientWidth && c.row.inDock, 'the Compare row does not scroll inside the dock: ' + JSON.stringify(c.row))
  assert(c.page.scrollWidth <= c.page.W && c.page.scrollHeight <= c.page.H, 'the page scrolls: ' + JSON.stringify(c.page))
  assert.equal(c.table, steps, 'one table row per step')
  await p2.click('#studio .lab-compare .lab-shot >> nth=1'); await p2.waitForTimeout(250)
  const big = await p2.evaluate(() => { const c = document.querySelector('.lab-zoom canvas.lab-big'); return c ? c.getBoundingClientRect().width : 0 })
  assert(big > 400, 'a Compare picture does not open large: ' + big)
  await p2.keyboard.press('Escape'); await p2.waitForTimeout(200)
  assert(!(await p2.$('.lab-zoom')), 'Esc does not close the large picture')
  await p2.close()

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-dock.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui dock ->', path.join(outDir, 'studio-ui-dock.json'))
}
