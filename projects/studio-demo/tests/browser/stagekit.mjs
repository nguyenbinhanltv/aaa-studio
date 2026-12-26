// The shared stage (apps/studio/stagekit/) beside Studio Demo's own places: its Phòng tập with the old arena and the ink
// backdrop, and its room Huyết Hoa. On a build with the demo, headless and muted, 1366 x 768. Everything a package
// without a fight can show is tests/studio-stagekit.mjs.
//   node projects/studio-demo/tests/browser/stagekit.mjs <buildDir>      numbers and pictures go to <buildDir>/stagekit/
// 1. A weapon (Xuyên Vũ) has no cliff behind it after the Phòng tập's old arena: the stage, no object of the old arena
//    shown, and the backdrop beside it as plain as the stage (81 % of its pixels were off before N1).
// 2. A test backdrop is chosen only in the Phòng tập, and leaving it brings the stage; scene.backdrop("arena"), the old
//    name of Đấu trường cũ, likewise (Studio U0.7). "Nền tối" in Số đo (measure.dark) turns the stage to Tối in the Phòng
//    tập too: never the old arena or its fight HUD.
// 3. The VFX library's reference room (its own renderer) has the corners of the main scene within 2 levels, in Tối and
//    Sáng: the grade of this project's picture is the one the stage kit copies. Huyết Hoa stands on the shared stage
//    through `look` with the same corners, as the Studio's own rooms do (tests/studio-stagekit.mjs).
import { apart, corners } from '../../../../tests/lib/stage-corners.mjs'
import { noCliff, referenceRoom, roomsOnStage, stagePage } from '../../../../tests/lib/stage-page.mjs'

const it = await stagePage({ usage: 'node projects/studio-demo/tests/browser/stagekit.mjs <buildDir>', port: 14281, slow: ['hiyuki', 'ta-hoi-yen'] })
const { check, frame, open, pick, report, say, stageNow } = it
const run = (page, id, arg) => page.evaluate(([i, a]) => window.__studio.commands.run(i, a), [id, arg])

try {
  // ---- 1. a weapon after the old arena ----
  const WEAPON = 'w:xuyen-vu'
  let page = await open('?item=' + WEAPON)
  await page.waitForTimeout(800)
  const ref = corners(await frame(page))
  await run(page, 'ws.show', 'arena')
  await page.waitForTimeout(300)
  await run(page, 'arena.legacy')
  await page.waitForTimeout(600)
  report.practiceArena = await stageNow(page)
  check(report.practiceArena.arena !== 'neutral-grid' && report.practiceArena.legacy > 0, 'the old arena did not come in the Phòng tập: ' + JSON.stringify(report.practiceArena))
  await run(page, 'ws.show', 'character')
  await pick(page, 'tacet')
  await pick(page, WEAPON)
  await noCliff(it, page, WEAPON, 'after-practice', ref)
  await page.close()

  // ---- 2. test backdrops only in the Phòng tập ----
  page = await open()
  const r = (report.backdrops = {})
  const ws = async (id) => { await run(page, 'ws.show', id); await page.waitForTimeout(400); return page.evaluate(() => window.__studio.arena().key) }
  await ws('character')
  await run(page, 'arena.ink')
  await page.waitForTimeout(300)
  r.inkOutside = (await stageNow(page)).arena
  check(r.inkOutside === 'neutral-grid', 'a test backdrop was chosen outside the Phòng tập')
  await run(page, 'scene.backdrop', 'arena')
  await page.waitForTimeout(300)
  r.oldArenaOutside = await stageNow(page)
  check(r.oldArenaOutside.arena === 'neutral-grid' && !r.oldArenaOutside.legacy, 'scene.backdrop put Đấu trường cũ outside the Phòng tập: ' + JSON.stringify(r.oldArenaOutside))
  await ws('arena')
  await page.evaluate(() => window.__studio.ui.show('panel:browser'))
  r.rowInPractice = await page.evaluate(() => !!document.querySelector('#studio [data-part="practice"] [data-hook="backdrop"]')?.checkVisibility())
  await run(page, 'scene.backdrop', 'arena')
  await page.waitForTimeout(400)
  r.oldArenaInside = (await stageNow(page)).arena
  check(r.oldArenaInside !== 'neutral-grid', 'scene.backdrop does not choose Đấu trường cũ in the Phòng tập: ' + r.oldArenaInside)
  await run(page, 'arena.ink')
  await page.waitForTimeout(400)
  r.inkInside = (await stageNow(page)).arena
  r.backFromPractice = await ws('character')
  check(r.rowInPractice && r.inkInside === 'ink-wash-stage', 'the Phòng tập does not choose its backdrop: ' + JSON.stringify([r.rowInPractice, r.inkInside]))
  check(r.backFromPractice === 'studio', 'leaving the Phòng tập leaves its backdrop: ' + r.backFromPractice)
  r.backToPractice = await ws('arena')
  check(r.backToPractice === 'ink-wash-stage', 'the Phòng tập forgot its backdrop: ' + r.backToPractice)
  await run(page, 'measure.dark')
  await page.waitForTimeout(400)
  r.dark = { ...(await stageNow(page)), key: await page.evaluate(() => window.__studio.arena().key), backdrop: await page.evaluate(() => document.documentElement.classList.contains('studio-backdrop')) }
  delete r.dark.palette
  check(r.dark.key === 'neutral-grid:dark' && !r.dark.legacy && r.dark.backdrop, 'Nền tối in the Phòng tập does not darken the stage: ' + JSON.stringify(r.dark))
  say('backdrops', JSON.stringify(r))
  await page.close()

  // ---- 3. the library's reference room and the project's own ----
  page = await open('?ws=library')
  const sample = await referenceRoom(it, page)
  for (const m of ['dark', 'light']) check(apart(sample[m], sample.main[m]) <= 2, `the library's room (${m}): the corners are ${apart(sample[m], sample.main[m])} levels from the main scene's ${JSON.stringify(sample[m])} vs ${JSON.stringify(sample.main[m])}`)
  await page.close()
  page = await open()
  await roomsOnStage(it, page, ['huyet-hoa'], sample)
  await page.close()
} finally {
  await it.end('studio-demo-stagekit')
}
