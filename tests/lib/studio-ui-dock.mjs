// Studio v2, loop L5: the `dock` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> dock).
// The dock's tables, timeline lanes and Compare row (apps/studio/ui/table.ts, apps/studio/ui/lanes.ts, compare.ts):
//   tables    at 1366x768 with the dock at its default 200 px: Hiệu năng shows all 7 columns and Chuyển động all 5,
//             with nothing to scroll sideways (scrollWidth <= clientWidth); after Đo tất cả the header and the first move
//             of Hiệu năng are in sight under the live numbers; the Hiệu năng panel scrolled by 300 px
//             keeps the header row's top on the top of the dock's content area; a click or Enter on a header sorts
//             and sets aria-sort; every flagged row has its icon and a reason in words (one slow frame is forced);
//   lanes     the construct's Strike_Parry in "Dòng thời gian" (a clip that declares no foot locks): the six lanes carry their
//             names, each beside a key of 14 px or less (U0.6; the diamond turned 45°), the marks' table has as many rows as the scrub bar has ticks, Ctrl+→ from the first frame visits
//             every mark in order and stops at the last, Ctrl+← comes back, a lane mark goes to its frame (the blow
//             at 1.14 s is frame 34), and .st-tl-hit on the whole page is still 1;
//   transport (U3.2, U3.3, UX5) at 1366x768 the scrub is 314 px and 40% of the transport row or more; the shots are one
//             select on the picture ([data-shot] on its options) that runs and follows camera.shot, with Xoay and Cảnh; speed
//             (one select that runs and follows play.speed), Lặp and Tại chỗ are one group, a click
//             on the readout opens the typed frame field (20, Enter: frame 20, held); a click on the lanes' ruler seeks
//             there, a drag over a lane's empty track scrubs, ← and Shift+← on the lanes' scrub step 1 and 10 frames, no
//             lane mark is a Tab stop; with no clip chosen the frame steps are off and Space plays the first clip; with Lặp off a clip that runs out leaves the bar and the lanes at its last frame
//             with Chạy on the button, ← steps back from it and Space plays it again; with Lặp on the clip goes round (3
//             rounds or more in 4.5 s) and a move of the move list plays it once; an idle clip of HIYUKI shows no empty lane and the "no marks" line;
//   (since 2026-12-21 the construct's two strikes are the only moves: the cost rows are eight runs of them; the motion
//             table is checked for its columns only, as no item left has feet the motion lab finds)
//   compare   at 1366x768 with the dock at 260 px: after Lưu ảnh mốc and So với ảnh mốc one step shows, the
//             baseline and now under a divider that follows the keys, the steps in a list; the page does not scroll,
//             Chỗ khác nhau shows the difference, and Phóng to opens the picture large (UX10);
//   wide      at 2560x1440 no line of words in the dock is over 800 px long and no table over 960 px, and Soi clip keeps
//             each part whole in one of its two columns.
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
  await ui('show', 'dock:performance'); await wait(300)
  const table = (name) => ev((name) => {
    const t = document.querySelector(`#studio [data-table="${name}"]`), panel = t.closest('[role="tabpanel"]')
    const pr = panel.getBoundingClientRect()
    const heads = [...t.querySelectorAll('thead th')].map((th) => { const r = th.getBoundingClientRect(); return { text: th.textContent.trim(), sort: th.getAttribute('aria-sort'), shown: th.checkVisibility() && r.left >= pr.left - 0.5 && r.right <= pr.right + 0.5 && r.width > 8 } })
    const rows = [...t.querySelectorAll('tbody tr:not([data-hook="table-empty"])')]
    return {
      heads,
      rows: rows.length,
      flagged: rows.filter((r) => r.dataset.flag !== undefined).map((r) => ({ why: r.dataset.flag, icon: !!r.querySelector('[data-hook="flag"] svg'), text: r.querySelector('[data-hook="flag"]')?.textContent.trim() ?? '' })),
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
  report.sight = await ev(() => {
    const t = document.querySelector('#studio [data-table="perf"]'), panel = t.closest('[role="tabpanel"]')
    return { scrolled: panel.scrollTop, bottom: Math.round(panel.getBoundingClientRect().bottom), head: Math.round(t.querySelector('thead').getBoundingClientRect().bottom), first: Math.round(t.querySelector('tbody tr td:nth-child(2)').getBoundingClientRect().bottom) }
  })
  say('in sight', JSON.stringify(report.sight))
  assert(!report.sight.scrolled && report.sight.first <= report.sight.bottom, 'the first measured move is under the edge of the panel: ' + JSON.stringify(report.sight))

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
  // Seen as well as said: the arrows left in each heading, by the way they point (both where the column is not sorted).
  const arrows = () => ev(() => [...document.querySelectorAll('#studio [data-table="perf"] thead th')].map((th) => [...th.querySelectorAll('svg path')].filter((p) => getComputedStyle(p).visibility === 'visible').map((p) => { const [head, tail] = [p.getPointAtLength(p.getTotalLength() / 2), p.getPointAtLength(0)]; return head.y > tail.y ? 'down' : 'up' }).sort().join()))
  report.arrows = [await arrows()]
  assert.deepEqual(p95, [...p95].sort((a, b) => b - a), 'p95 not from the largest down: ' + p95)
  await page.focus('#studio [data-table="perf"] th[data-col="move"] button'); await page.keyboard.press('Enter'); await wait(100)
  assert.deepEqual(await sorts(), ['ascending', 'none', 'none', 'none', 'none', 'none', 'none'], 'aria-sort after Enter on Chiêu')
  report.arrows.push(await arrows())
  assert.deepEqual(report.arrows.map((a) => a.slice(0, 3)), [['down,up', 'down', 'down,up'], ['up', 'down,up', 'down,up']], 'the arrows of the headings do not say which way the table is sorted')
  await page.keyboard.press('Enter'); await wait(100)
  assert.equal((await sorts())[0], 'descending', 'a second Enter turns the order round')
  await ev(() => document.activeElement?.blur())
  // A heading answers the mouse, the sorted one too, and keeps the header's line.
  report.headHover = []
  for (const col of ['move', 'max']) {
    const th = page.locator(`#studio [data-table="perf"] th[data-col="${col}"] button`), looks = () => th.evaluate((e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.boxShadow, s.borderBottomLeftRadius] })
    await page.mouse.move(1, 1); await wait(100)
    const [before] = await looks()
    await th.hover(); await wait(100)
    const [over, line, corner] = await looks()
    report.headHover.push({ col, answers: over !== before, line: line !== 'none', corner })
  }
  await page.mouse.move(1, 1)
  assert(report.headHover.every((x) => x.answers && x.line && x.corner === '0px'), 'a heading of a table under the mouse: ' + JSON.stringify(report.headHover))
  const flagged = (await table('perf')).flagged
  report.flagged = flagged
  assert(flagged.length > 0, 'no flagged row although a frame was held for 60 ms')
  assert(flagged.every((f) => f.icon && f.text && f.why), 'a flagged row without its icon or reason: ' + JSON.stringify(flagged))

  // The motion table's columns. No item left has feet the motion lab finds (HIYUKI's footL/toesL), so it has no rows.
  await ev(() => window.__studio.choose('hiyuki')); await wait(800)
  await ui('show', 'dock:motion'); await wait(300)
  const motion = await table('motion')
  say('Chuyển động', motion.rows, 'rows, columns', motion.heads.map((x) => x.text).join(' | '), JSON.stringify(motion.panel))
  report.motion = motion
  assert.equal(motion.heads.length, 5, 'Chuyển động has 5 columns')
  assert(motion.heads.every((x) => x.shown), 'a Chuyển động column is cut: ' + JSON.stringify(motion.heads))
  assert(motion.panel.scrollWidth <= motion.panel.clientWidth && motion.table.width <= motion.panel.clientWidth + 0.5, 'Chuyển động scrolls sideways: ' + JSON.stringify(motion))
  assert(motion.flagged.every((f) => f.icon && f.text && f.why), 'a flagged motion row without its icon or reason: ' + JSON.stringify(motion.flagged))

  // ---- Lanes ------------------------------------------------------------------------------------------------
  await ev(() => window.__studio.choose('tacet')); await wait(600)
  await ui('show', 'ws:animation'); await ui('show', 'dock:timeline'); await wait(150)
  await ev(() => window.__studio.tl.pick('Strike_Parry')); await wait(300)
  const lanes = () => ev(() => {
    const pane = document.querySelector('#studio [data-pane="timeline"]')
    const rows = [...pane.querySelectorAll('[data-table="marks"] tbody tr:not([data-hook="table-empty"])')]
    return {
      labels: [...pane.querySelectorAll('[data-hook="lane"]')].filter((l) => l.checkVisibility()).map((l) => l.querySelector('[data-hook="lane-label"]').textContent.trim()),
      rows: rows.length,
      current: rows.findIndex((r) => r.getAttribute('aria-current') === 'true'),
      marks: pane.querySelectorAll('[data-hook="lane-mark"]').length,
      ticks: document.querySelectorAll('#studio [data-hook="timeline"] [data-tick]').length,
      hits: document.querySelectorAll('[data-tick="hit"]').length,
      ruler: pane.querySelectorAll('[data-hook="ruler-tick"]').length,
      label: document.querySelector('[data-cmd="time.goto"]').textContent,
    }
  })
  const l0 = await lanes()
  say('Strike_Parry lanes', JSON.stringify(l0))
  report.lanes = l0
  for (const name of LANES) assert(l0.labels.includes(name), `no lane named ${name}: ${l0.labels}`)
  assert(l0.labels.every((s) => s.length > 0), 'a lane without a name')
  // Studio U0.6: each lane's key is a small swatch and its name is drawn beside it, inside the label column (the
  // Hit-stop key once filled the column and hid "Hit-stop").
  report.keys = await ev(() => [...document.querySelectorAll('#studio [data-pane="timeline"] [data-hook="lane"]')].filter((l) => l.checkVisibility()).map((l) => {
    const label = l.querySelector('[data-hook="lane-label"]'), key = label.querySelector('[data-hook="lane-key"]'), words = document.createRange()
    words.selectNodeContents(label); words.setStartAfter(key)
    const k = key.getBoundingClientRect(), w = words.getBoundingClientRect(), c = label.getBoundingClientRect()
    return { name: label.textContent.trim(), key: Math.round(k.width), clear: w.width > 8 && w.left >= k.right - 0.5 && w.right <= c.right + 0.5 }
  }))
  say('lane keys', JSON.stringify(report.keys))
  assert(report.keys.every((k) => k.key <= 14 && k.clear), 'a lane key covers its name: ' + JSON.stringify(report.keys))
  assert.equal(l0.rows, l0.ticks, 'the marks table and the scrub bar\'s ticks')
  assert.equal(l0.marks, l0.rows, 'marks on the lanes and rows in the table')
  assert.equal(l0.hits, 1, '[data-tick="hit"] on the whole page with Strike_Parry')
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
  await page.click('#studio [data-pane="timeline"] [data-hook="lane-mark"][data-kind="hit"]'); await wait(150)
  report.hitLabel = (await lanes()).label
  assert.match(report.hitLabel, /frame 34\//, 'the hit mark does not go to frame 34: ' + report.hitLabel)

  // ---- Transport and scrubbing (U3.2, U3.3) -----------------------------------------------------------------
  // At 1366x768 the scrub takes at least 314 px and 40% of the transport row; the shots are one select on the picture
  // whose options carry [data-shot]; speed, Lặp and Tại chỗ are one group; the readout opens a typed frame field.
  report.transport = await ev(() => {
    const row = document.querySelector('#studio [data-ui="transport"]').getBoundingClientRect()
    const scrub = document.querySelector('#studio [data-hook="scrub"]').getBoundingClientRect()
    const sel = document.querySelector('#studio select[data-act="shot"]'), group = document.querySelector('#studio [data-hook="rate"]')
    return {
      row: Math.round(row.width), scrub: Math.round(scrub.width),
      shots: sel ? [...sel.options].map((o) => o.dataset.shot) : [], shotButtons: document.querySelectorAll('#studio button[data-shot]').length,
      group: group ? [...group.querySelectorAll('button, select')].filter((b) => b.checkVisibility()).map((b) => b.dataset.act) : [],
      speeds: [...(group?.querySelectorAll('[data-speed]') ?? [])].map((o) => [o.dataset.speed, o.textContent]),
      onPicture: [...document.querySelectorAll('#studio [data-ui="viewport"] > [data-ui="camera"] :is([data-act="shot"], [data-act="spin"], [data-cmd="ui.toggle"])')].filter((e) => e.checkVisibility()).length,
      cameraInRow: document.querySelectorAll('#studio [data-ui="transport"] :is([data-act="shot"], [data-act="spin"], [data-cmd="ui.toggle"])').length,
    }
  })
  say('transport', JSON.stringify(report.transport))
  const tp = report.transport
  assert(tp.scrub >= 314 && tp.scrub >= 0.4 * tp.row, `the scrub is ${tp.scrub} px of a ${tp.row} px row (314 px and 40% at least)`)
  assert.deepEqual(tp.shots, ['full', 'portrait', 'back', 'front', 'right', 'left', 'behind', 'above', 'left_arm', 'right_arm', 'feet', 'all'], 'the shots, the exact sides and the parts are not one select')
  assert.equal(tp.shotButtons, 0, 'shot buttons are left in the row')
  assert.deepEqual([tp.onPicture, tp.cameraInRow], [3, 0], 'the shots, Xoay and Cảnh do not lie on the picture')
  assert.deepEqual(tp.group, ['speed', 'loop', 'still'], 'speed, Lặp and Tại chỗ are not one group')
  assert.deepEqual(tp.speeds, [['1', '1x'], ['0.5', '0.5x'], ['0.25', '0.25x']], 'the speeds')
  const speed = () => ev(() => [window.__studio.tl.speed, document.querySelector('#studio select[data-act="speed"]').value])
  await page.selectOption('#studio select[data-act="speed"]', '0.25'); await wait(100)
  assert.deepEqual(await speed(), [0.25, '0.25'], 'the speed select does not run play.speed')
  await ev(() => window.__studio.commands.run('play.speed', 1)); await wait(100)
  assert.deepEqual(await speed(), [1, '1'], 'the speed select does not follow play.speed')
  await page.selectOption('#studio select[data-act="shot"]', 'portrait'); await wait(150)
  assert.equal(await ev(() => window.__studio.state().shot), 'portrait', 'the shot select does not run camera.shot')
  await ev(() => window.__studio.commands.run('camera.shot', 'full')); await wait(100)
  assert.equal(await ev(() => document.querySelector('#studio select[data-act="shot"]').value), 'full', 'the shot select does not follow camera.shot')
  // The typed frame: a click on the readout, 20, Enter.
  const readout = () => ev(() => document.querySelector('#studio [data-cmd="time.goto"]').textContent)
  await page.click('#studio [data-cmd="time.goto"]'); await wait(150)
  report.frameField = await ev(() => { const f = document.querySelector('#studio [data-act="frame-field"]'); return { shown: f.checkVisibility(), focused: document.activeElement === f, readout: document.querySelector('#studio [data-cmd="time.goto"]').checkVisibility() } })
  assert.deepEqual(report.frameField, { shown: true, focused: true, readout: false }, 'the readout does not open the frame field')
  await page.keyboard.type('20'); await page.keyboard.press('Enter'); await wait(200)
  report.typed = await readout()
  assert.match(report.typed, /frame 20\//, 'typing 20 and Enter does not go to frame 20: ' + report.typed)
  assert.deepEqual(await ev(() => ({ field: document.querySelector('#studio [data-act="frame-field"]').checkVisibility(), readout: document.querySelector('#studio [data-cmd="time.goto"]').checkVisibility(), stopped: window.__studio.tl.stopped })), { field: false, readout: true, stopped: true }, 'the field does not give the readout back')

  // Before a clip is chosen nothing on the row looks ready and does nothing: the steps are off, Play starts the first clip.
  const bare = await open(1366, 768)
  await bare.evaluate(() => (window.__studio.ui.show('ws:animation'), window.__studio.choose('tacet')))
  await bare.waitForFunction(() => window.__studio.state().item === 'tacet' && window.__studio.tl.list().length === 2, null, { timeout: 60000 })
  await bare.waitForTimeout(600)
  const row = () => bare.evaluate(() => ({ clip: window.__studio.tl.clip, play: document.querySelector('#studio [data-act="play"]').getAttribute('aria-label'), off: ['back', 'play', 'fwd'].filter((a) => document.querySelector(`#studio [data-act="${a}"]`).disabled) }))
  report.noClip = { start: await row() }
  await bare.evaluate(() => document.activeElement?.blur())
  await bare.keyboard.press('Space')
  await bare.waitForTimeout(300)
  report.noClip.space = await row()
  assert.deepEqual(report.noClip, { start: { clip: null, play: 'Chạy', off: ['back', 'fwd'] }, space: { clip: 'Strike_Parry', play: 'Dừng', off: [] } }, 'the transport with no clip chosen: ' + JSON.stringify(report.noClip))
  // An effect of Thư viện VFX borrows the row; in another workspace the row is about the item on stage again, on the clip
  // it plays (a stand) or on none (the boss at rest), and Space holds or plays that one.
  report.afterEffect = {}
  for (const item of ['tacet', 'hiyuki']) {
    await bare.evaluate(async (id) => { await window.__studio.ui.show('ws:animation'); await window.__studio.choose(id); await window.__studio.ui.show('ws:library') }, item)
    await bare.locator('section[data-main="library"] [data-hook="card"]').first().click()
    await bare.evaluate(() => window.__studio.commands.run('lib.room'))
    await bare.waitForFunction(() => /^vendor:/.test(window.__studio.tl.clip ?? ''), null, { timeout: 20000 })
    await bare.evaluate(() => window.__studio.ui.show('ws:animation'))
    await bare.waitForTimeout(700)
    const at = () => bare.evaluate(() => ({ clip: window.__studio.tl.clip, now: window.__studio.now().name, stopped: window.__studio.tl.stopped, facts: document.querySelector('#studio [data-ui="clip-facts"] h3').textContent }))
    const back = await at()
    await bare.evaluate(() => document.activeElement?.blur())
    await bare.keyboard.press('Space')
    await bare.waitForTimeout(300)
    report.afterEffect[item] = { back, space: await at() }
  }
  const { tacet, hiyuki } = report.afterEffect
  assert(tacet.back.clip === null && tacet.space.clip === 'Strike_Parry' && hiyuki.back.clip === 'idle' && hiyuki.back.now === 'idle' && hiyuki.back.facts === 'Đứng chờ' && hiyuki.space.clip === 'idle' && hiyuki.space.stopped, 'the row after an effect: ' + JSON.stringify(report.afterEffect))
  await bare.close()

  // With Lặp off a clip that runs out leaves the bar and the lanes at its last frame, with Chạy on the button; ← steps
  // back from there, and Space plays the clip again from its start.
  const bar = () => ev(() => ({ frame: +document.querySelector('#studio [data-cmd="time.goto"]').textContent.match(/frame (\d+)\//)[1], button: document.querySelector('#studio [data-act="play"]').getAttribute('aria-label'), lanes: +document.querySelector('#studio [data-act="lane-scrub"]').value }))
  const last = await ev(() => Math.round(window.__studio.tl.current.dur * window.__studio.tl.fps))
  const runOut = async () => {
    await ev(() => window.__studio.commands.run('clip.play', 'Strike_Parry'))
    await page.waitForFunction(() => window.__studio.now().t === undefined, null, { timeout: 8000 })
    await wait(300)
    await ev(() => document.activeElement?.blur())
  }
  await ev(() => window.__studio.commands.run('play.loop'))
  await runOut()
  report.ranOut = { last, end: await bar() }
  await page.keyboard.press('Space'); await wait(300)
  report.ranOut.space = await bar()
  await runOut()
  await page.keyboard.press('ArrowLeft'); await wait(200)
  report.ranOut.back = await bar()
  await ev(() => window.__studio.commands.run('play.loop'))
  assert.deepEqual(report.ranOut.end, { frame: last, button: 'Chạy', lanes: last }, 'a clip that ran out does not stay at its end: ' + JSON.stringify(report.ranOut))
  assert(report.ranOut.space.button === 'Dừng' && report.ranOut.space.frame > 0 && report.ranOut.space.frame < last - 5, 'Space does not play a clip that ran out again: ' + JSON.stringify(report.ranOut))
  assert(report.ranOut.back.button === 'Chạy' && report.ranOut.back.frame < last && report.ranOut.back.frame > last / 2, '← does not step back from the end: ' + JSON.stringify(report.ranOut))

  // With Lặp on the boss's clip goes round (its clock stops at the end, its name stays); a move of the move list plays
  // its clip once whatever Lặp says, or it would never be over.
  const rounds = (ms) => ev(async (ms) => {
    const end = performance.now() + ms
    let last = Infinity, n = 0
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame)
      const t = window.__studio.now().t ?? Infinity
      if (t < last - 0.05) n++
      last = t
    }
    return n
  }, ms)
  await ev(() => window.__studio.commands.run('clip.play', 'Strike_Parry'))
  report.looped = { on: await ev(() => window.__studio.tl.loop), clip: await rounds(4500) }
  await ev(() => void window.__studio.fx('parry')); await wait(100)
  report.looped.move = await rounds(4500)
  report.looped.after = (await bar()).button
  assert(report.looped.on && report.looped.clip >= 3, 'the boss clip does not go round with Lặp on: ' + JSON.stringify(report.looped))
  assert(report.looped.move <= 1 && report.looped.after === 'Chạy', 'a move of the list goes round with the bar: ' + JSON.stringify(report.looped))
  await ev(() => window.__studio.commands.run('clip.play', 'Strike_Parry')); await wait(100)

  // The ruler seeks where it is clicked; a drag over a lane's empty track scrubs; with the focus on the scrub, → steps
  // one frame and Shift+→ ten.
  const frameNow = async () => +(await readout()).match(/frame (\d+)\//)[1]
  const frames = await ev(() => Math.round(window.__studio.tl.current.dur * window.__studio.tl.fps))
  const ruler = await ev(() => { const r = document.querySelector('#studio [data-pane="timeline"] [data-hook="ruler"]').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width } })
  const xOf = (frac) => ruler.x + 6 + frac * (ruler.w - 12)
  await page.mouse.click(xOf(0.5), ruler.y); await wait(200)
  report.rulerClick = { frame: await frameNow(), want: Math.round(frames / 2), stopped: await ev(() => window.__studio.tl.stopped) }
  assert(Math.abs(report.rulerClick.frame - report.rulerClick.want) <= 1 && report.rulerClick.stopped, 'a click on the ruler does not seek there: ' + JSON.stringify(report.rulerClick))
  const lane = await ev(() => {
    // The emptiest visible lane, and a point on it at least 12 px from any mark.
    const tracks = [...document.querySelectorAll('#studio [data-pane="timeline"] [data-hook="lane"]')].filter((l) => l.checkVisibility()).map((l) => l.querySelector('[data-hook="lane-track"]'))
    const t = tracks.sort((a, b) => a.children.length - b.children.length)[0], r = t.getBoundingClientRect()
    const marks = [...t.children].map((m) => m.getBoundingClientRect())
    const free = (x) => marks.every((m) => x < m.left - 12 || x > m.right + 12)
    const from = [0.15, 0.2, 0.25, 0.3].find((f) => free(r.left + 6 + f * (r.width - 12))), to = [0.85, 0.8, 0.75, 0.7].find((f) => free(r.left + 6 + f * (r.width - 12)))
    return { x: r.left, w: r.width, y: r.top + r.height / 2, from, to }
  })
  assert(lane.from !== undefined && lane.to !== undefined, 'no free stretch on a lane: ' + JSON.stringify(lane))
  const laneX = (f) => lane.x + 6 + f * (lane.w - 12)
  await page.mouse.move(laneX(lane.from), lane.y); await page.mouse.down()
  for (let k = 1; k <= 8; k++) await page.mouse.move(laneX(lane.from + ((lane.to - lane.from) * k) / 8), lane.y)
  await page.mouse.up(); await wait(200)
  report.laneDrag = { frame: await frameNow(), want: Math.round(lane.to * frames) }
  assert(Math.abs(report.laneDrag.frame - report.laneDrag.want) <= 1, 'a drag on a lane does not scrub: ' + JSON.stringify(report.laneDrag))
  await ev(() => document.querySelector('#studio [data-act="lane-scrub"]').focus())
  const f0 = await frameNow()
  await page.keyboard.press('ArrowLeft'); await wait(150)
  const f1 = await frameNow()
  await page.keyboard.press('Shift+ArrowLeft'); await wait(150)
  const f2 = await frameNow()
  report.laneKeys = [f0, f1, f2]
  assert.deepEqual(report.laneKeys, [f0, f0 - 1, f0 - 11], 'the lanes\' scrub does not step with ← and Shift+←: ' + report.laneKeys)
  // The lanes' marks take no Tab: the scrub is the timeline's one stop, the table has a button per mark.
  assert.equal(await ev(() => [...document.querySelectorAll('#studio [data-hook="lane-mark"]')].filter((b) => b.tabIndex >= 0).length), 0, 'a lane mark is a Tab stop')
  await ev(() => document.activeElement?.blur())

  // The keys under the lanes stand on the line of the words that say what they do.
  const keysOf = () => ev(() => [...document.querySelectorAll('#studio [data-hook="lanes-hint"] kbd')].filter((k) => k.checkVisibility()).map((k) => {
    let words = k.nextSibling
    while (words && !(words.nodeType === 3 && words.data.trim())) words = words.nextSibling
    const r = document.createRange(), at = words.data.search(/\S/)
    r.setStart(words, at)
    r.setEnd(words, at + 1)
    const a = k.getBoundingClientRect(), b = r.getBoundingClientRect()
    return { key: k.textContent, beside: b.top < a.bottom && b.bottom > a.top }
  }))
  report.laneHint = { marks: await keysOf() }
  assert(report.laneHint.marks.length === 4 && report.laneHint.marks.every((k) => k.beside), 'a key left the words it is about: ' + JSON.stringify(report.laneHint))

  // An idle clip (no combat mark): no empty combat lane, one line that says so, the ruler still scrubs.
  await ev(() => window.__studio.choose('hiyuki')); await wait(1500)
  const idle = await ev(() => {
    const plain = (c) => !(c.hits?.length || c.swings?.length || c.stops?.length || c.cuts?.length || c.phases?.length || c.footLocks?.length || (c.cancel !== undefined && c.cancel < c.dur - 1e-3))
    return window.__studio.tl.list().find(plain)?.name ?? null
  })
  assert(idle, 'HIYUKI has no clip without combat marks')
  await ev((n) => window.__studio.tl.pick(n), idle); await wait(300)
  await ui('show', 'dock:timeline'); await wait(200)
  report.idle = await ev(() => {
    const pane = document.querySelector('#studio [data-pane="timeline"]')
    const shown = [...pane.querySelectorAll('[data-hook="lane"]')].filter((l) => l.checkVisibility())
    return {
      lanes: shown.map((l) => ({ name: l.querySelector('[data-hook="lane-label"]').textContent.trim(), marks: l.querySelectorAll('[data-hook="lane-mark"]').length })),
      none: pane.querySelector('[data-hook="lanes-none"]').checkVisibility(), ruler: pane.querySelector('[data-hook="ruler"]').checkVisibility(), scrub: pane.querySelector('[data-act="lane-scrub"]').checkVisibility(),
    }
  })
  say('idle clip', idle, JSON.stringify(report.idle))
  assert(report.idle.lanes.every((l) => l.marks > 0), 'an idle clip shows an empty lane: ' + JSON.stringify(report.idle))
  assert(report.idle.ruler && report.idle.scrub, 'an idle clip has no ruler to scrub')
  assert.equal(report.idle.none, report.idle.lanes.length === 0, 'the "no marks" line does not match the lanes')
  report.laneHint.idle = (await keysOf()).length
  assert.equal(report.laneHint.idle, report.idle.none ? 2 : 4, 'the keys that go to a mark, on a clip with none')
  // The number of a beat stands in the middle of its box, on the lane's ground (the playhead starts on the first).
  await ev(() => { window.__studio.tl.pick(window.__studio.tl.list().find((c) => c.phases?.length > 2).name); window.__studio.tl.seek(0) }); await wait(400)
  report.beats = await ev(() => [...document.querySelectorAll('#studio [data-hook="lane-mark"][data-kind="phase"]')].map((b) => {
    const r = document.createRange()
    r.selectNodeContents(b)
    const t = r.getBoundingClientRect(), k = b.getBoundingClientRect(), box = getComputedStyle(b, '::before')
    return { n: b.textContent, off: Math.round(Math.hypot((t.left + t.right - k.left - k.right) / 2, (t.top + t.bottom - k.top - k.bottom) / 2) * 10) / 10, inside: t.width <= parseFloat(box.width) - 4, ground: box.backgroundColor === getComputedStyle(b.parentElement).backgroundColor }
  }))
  assert(report.beats.length > 2 && report.beats.every((b) => b.off <= 1 && b.inside && b.ground), 'the number of a beat in its box: ' + JSON.stringify(report.beats))
  // Back where the lanes part left the page (Compare opens its address again).
  await ev(() => window.__studio.choose('tacet')); await wait(1200)
  await ev(() => { window.__studio.tl.pick('Strike_Parry'); window.__studio.tl.seek(34 / 30) }); await wait(400)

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
  await p2.evaluate(() => window.__studio.ui.show('dock:compare'))
  await p2.waitForTimeout(300)
  // With no picture yet the buttons lie in one row; the narrow column is for beside the pictures.
  const tops = await p2.evaluate(() => [...new Set([...document.querySelectorAll('#studio [data-ui="dock"] [data-cmd^="compare."]')].filter((b) => b.checkVisibility()).map((b) => Math.round(b.getBoundingClientRect().top)))])
  assert.equal(tops.length, 1, 'the buttons of So sánh stand in rows of their own on a wide window: ' + tops)
  const how = () => p2.evaluate(() => { const p = document.querySelector('#studio [data-pane="compare"] [aria-live]'); return p.checkVisibility() ? p.textContent : '' })
  assert.equal(await how(), 'Chưa so. Bấm Lưu ảnh mốc, sửa, rồi So với ảnh mốc.', 'So sánh does not say how to begin')
  // The one main button is the next step: a baseline first, then the comparison with it.
  const main = () => p2.evaluate(() => [...document.querySelectorAll('#studio [data-pane="compare"] [data-variant="default"]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd))
  assert.deepEqual(await main(), ['compare.save'], 'the main button with no baseline')
  await p2.evaluate(() => window.__studio.compare.save('parry'))
  assert(/đã lưu ảnh mốc/i.test(await how()), 'after Lưu ảnh mốc: ' + await how())
  await p2.waitForFunction(() => document.querySelector('#studio [data-cmd="compare.against"]').dataset.variant === 'default', null, { timeout: 5000 })
  assert.deepEqual(await main(), ['compare.against'], 'the main button once a baseline is saved')
  const diffs = await p2.evaluate(() => window.__studio.compare.against('parry'))
  // Studio v2 L7: the move's own steps, as many as its baseline says.
  const steps = (await p2.evaluate(() => window.__studio.compare.info('parry'))).steps.length
  await p2.waitForTimeout(200)
  report.compare = await p2.evaluate(() => {
    const d = document.querySelector('#studio > [data-ui="dock"]').getBoundingClientRect()
    const row = document.querySelector('#studio [data-hook="compare"]'), rr = row.getBoundingClientRect()
    const view = row.querySelector('[data-hook="compare-view"] [data-compare]'), vr = view.getBoundingClientRect()
    const se = document.scrollingElement
    return {
      dock: Math.round(d.height),
      view: { kind: view.dataset.compare, w: vr.width, h: vr.height, canvases: view.querySelectorAll('canvas').length },
      steps: [...row.querySelectorAll('[data-hook="compare-steps"] [data-step]')].map((b) => b.getAttribute('aria-pressed')),
      row: { inDock: rr.left >= d.left - 0.5 && rr.right <= d.right + 0.5 && rr.top >= d.top - 0.5 },
      page: { scrollWidth: se.scrollWidth, scrollHeight: se.scrollHeight, W: innerWidth, H: innerHeight },
      table: document.querySelectorAll('#studio [data-table="compare"] tbody tr:not([data-hook="table-empty"])').length,
    }
  })
  say('So sánh', JSON.stringify(report.compare), 'changed', diffs.map((x) => x.changed.toFixed(3)).join(' '))
  const c = report.compare
  assert.equal(c.dock, 260, 'the dock is not 260 px high')
  // UX10: one step at a time, the baseline and now in one picture under a divider; the steps in a list beside it.
  assert.equal(c.steps.length, steps, 'one row per step')
  assert.equal(c.steps.filter((x) => x === 'true').length, 1, 'one step is shown')
  assert(c.view.kind === 'split' && c.view.canvases === 2 && c.view.w >= 300 && c.view.h >= 160, 'the Compare picture: ' + JSON.stringify(c.view))
  assert(c.row.inDock, 'the Compare row leaves the dock: ' + JSON.stringify(c.row))
  const split = () => p2.evaluate(() => document.querySelectorAll('#studio [data-hook="compare-view"] canvas')[1].style.clipPath)
  const half = await split()
  await p2.focus('#studio [data-hook="compare-view"] [data-act="split"]'); await p2.keyboard.press('Home')
  assert(half !== (await split()) && / 0(%|px)?\)$/.test(await split()), 'the divider does not follow the keys: ' + half + ' ' + (await split()))
  await p2.evaluate(() => window.__studio.commands.run('compare.diff'))
  assert.equal(await p2.getAttribute('#studio [data-hook="compare-view"] [data-compare]', 'data-compare'), 'diff', 'Chỗ khác nhau shows no difference picture')
  await p2.evaluate(() => window.__studio.commands.run('compare.diff'))
  assert(c.page.scrollWidth <= c.page.W && c.page.scrollHeight <= c.page.H, 'the page scrolls: ' + JSON.stringify(c.page))
  assert.equal(c.table, steps, 'one table row per step')
  await p2.click('#studio [data-hook="compare"] [data-cmd="compare.zoom"]'); await p2.waitForTimeout(250)
  const big = await p2.evaluate(() => { const c = document.querySelector('[data-dialog="compare-zoom"] [data-compare] canvas'); return c ? c.getBoundingClientRect().width : 0 })
  assert(big > 400, 'a Compare picture does not open large: ' + big)
  await p2.keyboard.press('Escape'); await p2.waitForTimeout(200)
  assert(!(await p2.$('[data-dialog="compare-zoom"]')), 'Esc does not close the large picture')
  await p2.close()

  // ---- Wide ---------------------------------------------------------------------------------------------------
  const p3 = await open(2560, 1440)
  await p3.evaluate(() => window.__studio.ui.show('ws:animation'))
  report.wide = {}
  for (const id of ['timeline', 'performance', 'motion', 'measure']) {
    await p3.evaluate((id) => window.__studio.ui.show('dock:' + id), id)
    await p3.waitForTimeout(300)
    report.wide[id] = await p3.evaluate(() => {
      const seen = (sel) => [...document.querySelectorAll('#studio [data-ui="dock"] ' + sel)].filter((e) => e.checkVisibility())
      const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width }
      return { words: Math.round(Math.max(0, ...seen('p').map(words))), tables: seen('table').map((e) => Math.round(e.getBoundingClientRect().width)) }
    })
  }
  report.wide.clip = await p3.evaluate(async () => {
    await window.__studio.ui.show('tab:clip')
    const left = (e) => Math.round(e.getBoundingClientRect().left)
    const seen = (list) => [...list].filter((e) => e.checkVisibility())
    // The first and the last thing that shows of each part, by the column they stand in.
    return seen(document.querySelectorAll('#studio [data-pane="clip"] section')).map((s) => [left(seen(s.children)[0]), left(seen(s.children).at(-1))])
  })
  say('wide', JSON.stringify(report.wide))
  for (const id of ['timeline', 'performance', 'motion', 'measure']) assert(report.wide[id].words <= 800 && report.wide[id].tables.every((w) => w <= 960), `the dock at 2560 px, ${id}: ` + JSON.stringify(report.wide[id]))
  assert(report.wide.clip.length === 4 && report.wide.clip.every(([a, b]) => a === b), 'a part of Soi clip goes over two columns: ' + JSON.stringify(report.wide.clip))
  await p3.close()

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-dock.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui dock ->', path.join(outDir, 'studio-ui-dock.json'))
}
