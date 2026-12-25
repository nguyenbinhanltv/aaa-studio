// Studio upgrade U1.4 and U1.7 (docs/planning/studio-upgrade.md): the `tasks` part of tests/studio-ui.mjs
// (node tests/studio-ui.mjs <buildDir> tasks), at 1366x768, where the bottom panel starts closed.
// U1.4, long tasks (apps/studio/ui/tasks.ts, progress.ts): Đo tất cả on Tacet Construct is an exclusive task (kind
//   "exclusive" in __studio.tasks.list()). While it runs, Lấy mọi frame (anim.markers.bake), Chuỗi frame (qa.sequence),
//   Quét tất cả, Đo clip này, the So sánh buttons and Đo tất cả itself are off in the command table, the palette's reason
//   names the job, the buttons of Lấy mọi frame and Chuỗi frame are aria-disabled with that reason, and running
//   qa.sequence starts no second task. The top bar shows the task ([data-ui="tasks-top"]: the label, n / N and Dừng) while
//   the bottom panel is closed and hides it while the panel is open; its Dừng stops the job and every lock lifts.
//   A table that is empty says that the job runs, not to press a button that is locked.
//   (A background task, the agent's request, locks nothing: tests/studio-kit.mjs and tests/studio-avatar-requests.mjs.)
// U1.7, the hold (apps/studio/vfx/player.ts): in Kỹ năng VFX, "back to frame 30" on the construct's parry holds the
//   fight, and the transport shows [data-ui="hold"] "Đang giữ khung 30" with Tiếp (vfx.resume on). Leaving for Nhân vật
//   lets the fight run (replay.fixed() false, the chip hidden, vfx.resume off); a hold ends when another item is chosen;
//   Tiếp in the chip ends one.
// Writes <buildDir>/studio-ui-tasks.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const JOBS = ['perf.measureAll', 'anim.markers.bake', 'qa.sequence', 'motion.scanAll', 'motion.record', 'motion.faults', 'compare.save', 'compare.against', 'compare.twice', 'compare.addFrame']
const TOP = '#studio [data-ui="tasks-top"]'
const HOLD = '#studio [data-ui="transport"] [data-ui="hold"]'

export async function tasks({ open, outDir }) {
  const report = {}
  const page = await open(1366, 768)
  const seen = []
  page.on('pageerror', (e) => seen.push(e.message))
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const frames = (n) => ev((n) => new Promise((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go() }), n)
  const cmds = () => ev((ids) => Object.fromEntries(window.__studio.commands.list().filter((c) => ids.includes(c.id)).map((c) => [c.id, c.enabled])), JOBS)
  const visible = (sel) => ev((sel) => !!document.querySelector(sel)?.checkVisibility(), sel)

  // ---- U1.4: Đo tất cả is exclusive and locks the other jobs ----
  assert.equal(await ev(() => document.querySelector('#studio [data-ui="dock"]').dataset.open), 'false', 'the bottom panel starts open at 1366x768')
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.state().item === 'tacet', null, { timeout: 30000 })
  await wait(600)
  report.before = await cmds()
  assert.equal(report.before['perf.measureAll'], true, 'Đo tất cả is off before any job: ' + JSON.stringify(report.before))
  assert.equal(await visible(TOP), false, 'the top-bar task shows with no task')
  await ev(() => void window.__studio.commands.run('perf.measureAll'))
  await page.waitForFunction(() => window.__studio.tasks.list().length > 0, null, { timeout: 10000 })
  report.task = await ev(() => window.__studio.tasks.list())
  assert.deepEqual(report.task.map((t) => [t.label, t.kind]), [['Đo tất cả', 'exclusive']], 'the running task: ' + JSON.stringify(report.task))
  report.during = await cmds()
  for (const id of JOBS) assert.equal(report.during[id], false, `${id} is on while Đo tất cả runs: ` + JSON.stringify(report.during))
  await frames(2) // the locks are store effects: they draw in the next frame
  report.why = await ev(() => {
    const ids = ['anim.markers.bake', 'qa.sequence']
    const out = {}
    for (const id of ids) {
      const b = document.querySelector(`#studio [data-cmd="${id}"]`)
      out[id] = b && { disabled: b.getAttribute('aria-disabled'), reason: document.getElementById(b.getAttribute('aria-describedby'))?.textContent ?? null, title: b.title }
    }
    return out
  })
  for (const [id, b] of Object.entries(report.why)) {
    assert(b, `no button for ${id}`)
    assert.equal(b.disabled, 'true', `${id}'s button is not locked`)
    assert.match(b.reason ?? '', /Đang chạy Đo tất cả/, `${id}'s reason: ` + JSON.stringify(b))
  }
  // A key or the console cannot start a second exclusive job either.
  report.second = await ev(async () => {
    const r = await window.__studio.commands.run('qa.sequence', 3)
    return { result: r ?? null, tasks: window.__studio.tasks.list().length }
  })
  assert.deepEqual(report.second, { result: null, tasks: 1 }, 'qa.sequence ran during Đo tất cả: ' + JSON.stringify(report.second))

  // ---- U1.4: the top bar shows it while the bottom panel is closed ----
  await page.waitForSelector(TOP, { state: 'visible', timeout: 5000 })
  report.top = await ev((sel) => {
    const el = document.querySelector(sel)
    return { inTop: !!el.closest('[data-ui="top"]'), text: el.textContent, stop: !!el.querySelector('[data-cmd="task.cancel"]'), open: el.querySelector('[data-cmd="ui.show"]')?.textContent ?? null }
  }, TOP)
  assert(report.top.inTop && report.top.stop && /^Đo tất cả \d+ \/ 2/.test(report.top.open ?? ''), 'the top-bar task: ' + JSON.stringify(report.top))
  await ev(() => window.__studio.ui.show('panel:dock'))
  await frames(3)
  report.dockOpen = await ev(() => document.querySelector('#studio [data-ui="dock"]').dataset.open)
  assert.equal(report.dockOpen, 'true', 'ui.show panel:dock did not open the bottom panel')
  assert.equal(await visible(TOP), false, 'the top-bar task shows with the bottom panel open')
  assert.equal(await visible('#studio [data-hook="tasks"] [role=progressbar]'), true, "the bottom panel's bar is not there")
  // An empty table asks for a press on a button that is locked now: it says what runs instead.
  const lines = () => ev(() => Object.fromEntries(['footlocks', 'compare', 'motion'].map((id) => [id, document.querySelector(`#studio [data-table="${id}"] [data-hook="table-empty"]`)?.textContent])))
  await ev(() => window.__studio.ui.show('dock:motion'))
  await wait(700)
  report.lines = { during: await lines(), running: await ev(() => window.__studio.tasks.list().length) }
  assert.equal(report.lines.running, 1, 'Đo tất cả ended before the tables were read')
  for (const [id, line] of Object.entries(report.lines.during)) assert.match(line ?? '', id === 'motion' ? /Đang chạy Đo tất cả|không có/ : /^Đang chạy Đo tất cả: chờ xong hoặc bấm Dừng\.$/, id + ' while a job runs: ' + line)
  await ev(() => window.__studio.ui.toggle('panel:dock'))
  await page.waitForSelector(TOP, { state: 'visible', timeout: 5000 })
  // Its Dừng stops the job; every lock lifts.
  // While the move it plays runs out, the button says so.
  report.stopping = await ev((sel) => {
    const b = document.querySelector(sel)
    b.click()
    return [b.textContent, window.__studio.tasks.list().length]
  }, `${TOP} [data-cmd="task.cancel"]`)
  assert.deepEqual(report.stopping, ['Đang dừng…', 1], 'Dừng pressed: ' + JSON.stringify(report.stopping))
  await page.waitForFunction(() => window.__studio.tasks.list().length === 0, null, { timeout: 30000 })
  await frames(2)
  assert.equal(await visible(TOP), false, 'the top-bar task stays after the job')
  report.lines.after = await lines()
  assert.match(report.lines.after.footlocks, /^Bật Khóa chân/, 'the empty table still speaks of the job: ' + report.lines.after.footlocks)
  report.after = await cmds()
  assert.equal(report.after['perf.measureAll'], true, 'Đo tất cả stays off after the job: ' + JSON.stringify(report.after))
  assert.equal(report.after['qa.sequence'], true, 'Chuỗi frame stays off after the job')
  assert.equal(await ev(() => document.querySelector('#studio [data-cmd="qa.sequence"]').getAttribute('aria-disabled')), null, "Chuỗi frame's button stays locked")

  // ---- U1.7: a hold, its chip, and its end on leaving the workspace ----
  const hold = async () => {
    await ev(() => window.__studio.ui.show('ws:vfx'))
    await wait(300)
    await ev(() => window.__studio.vfx.pick('game:tacet:parry'))
    await page.waitForFunction(() => window.__studio.vfx.active()?.id === 'game:tacet:parry', null, { timeout: 20000 })
    await wait(300)
    await ev(() => window.__studio.vfx.seek(30))
    await frames(4)
    return ev((sel) => {
      const chip = document.querySelector(sel)
      return { fixed: window.__studio.replay.fixed(), held: window.__studio.vfx.held(), chip: chip?.checkVisibility() ? chip.textContent : null, at: chip?.dataset.hold ?? null, resume: window.__studio.commands.list().find((c) => c.id === 'vfx.resume').enabled }
    }, HOLD)
  }
  const after = () => ev((sel) => ({ fixed: window.__studio.replay.fixed(), held: window.__studio.vfx.held(), chip: !!document.querySelector(sel)?.checkVisibility(), resume: window.__studio.commands.list().find((c) => c.id === 'vfx.resume').enabled }), HOLD)
  const held = { fixed: true, held: 30, chip: 'Đang giữ khung 30Tiếp', at: '30', resume: true }
  const free = { fixed: false, held: null, chip: false, resume: false }

  report.hold = await hold()
  assert.deepEqual(report.hold, held, 'back to frame 30: ' + JSON.stringify(report.hold))
  await ev(() => window.__studio.ui.show('ws:character'))
  await frames(3)
  report.leave = await after()
  assert.deepEqual(report.leave, free, 'the hold survives leaving Kỹ năng VFX: ' + JSON.stringify(report.leave))

  report.hold2 = await hold()
  assert.deepEqual(report.hold2, held, 'back to frame 30 again: ' + JSON.stringify(report.hold2))
  await page.click(`${HOLD} [data-cmd="vfx.resume"]`)
  await frames(3)
  report.resume = await after()
  assert.deepEqual(report.resume, free, 'Tiếp in the chip: ' + JSON.stringify(report.resume))

  report.hold3 = await hold()
  assert.deepEqual(report.hold3, held, 'back to frame 30 a third time: ' + JSON.stringify(report.hold3))
  await ev(() => window.__studio.choose('hiyuki'))
  await page.waitForFunction(() => window.__studio.state().item === 'hiyuki', null, { timeout: 30000 })
  await frames(3)
  report.item = await after()
  assert.deepEqual(report.item, free, 'the hold survives another item: ' + JSON.stringify(report.item))

  assert.deepEqual(seen, [], 'page errors: ' + seen.join(' | '))
  fs.writeFileSync(path.join(outDir, 'studio-ui-tasks.json'), JSON.stringify(report, null, 2))
  console.log('tasks: exclusive locks ' + JOBS.length + ' jobs, top-bar task ' + JSON.stringify(report.top.open) + ', hold ends on leave, Tiếp, item')
  await page.close()
}
