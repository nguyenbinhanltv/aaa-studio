// Kaede 08 step 4: Kaede plays. Swap in with 3, run, jump, dodge, the four-strike combo, the heavy (E), the swap back,
// all without browser errors, at a frame rate like the other heroes'. Headless and muted.
//   node tests/kaede.mjs [outDir]       (default dist, after npm run build; SHOTS=1 for screenshots in work/kaede08/tests)
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14191 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const errors = []
const report = {}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url()) })
  const t0 = Date.now()
  await page.goto(server.resolvedUrls.local[0] + '?story=0&teamQA')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  report.loadSeconds = +((Date.now() - t0) / 1000).toFixed(1)
  await page.waitForTimeout(800)
  const team = () => page.evaluate(() => JSON.parse(document.querySelector('canvas').dataset.team))
  const k = () => page.evaluate(() => {
    const q = window.__qingQA, r = q.kaede, h = r.model.parent
    return { clip: r.clip, acting: r.acting, gauge: r.s.gauge, alt: r.s.alt, gait: r.s.gait, shown: r.model.visible, trail: r.fx.trail,
      x: +h.position.x.toFixed(3), z: +h.position.z.toFixed(3), yaw: +h.rotation.y.toFixed(3) }
  })
  const wait = (ms) => page.waitForTimeout(ms)
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `work/kaede08/tests/kaede-${n}.jpg`, quality: 88 }) }
  // clips seen while something plays
  const watch = async (ms) => {
    const seen = new Set()
    const end = Date.now() + ms
    while (Date.now() < end) { seen.add((await k()).clip); await wait(30) }
    return [...seen]
  }

  const cards = await page.$$eval('#roster .member', (els) => els.map((e) => e.className))
  assert.equal(cards.length, 3)
  assert(!cards[2].includes('locked'), 'Kaede is still locked')

  await page.keyboard.press('Digit3')
  await page.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).active === 2, null, { timeout: 5000 })
  await wait(900)
  assert.equal(await page.textContent('#fighter'), 'Kaede')
  let s = await k()
  assert(s.shown, 'Kaede not shown after swapping in')
  await page.waitForFunction(() => window.__qingQA.kaede.fx.sounds === 8, null, { timeout: 15000 })
  await shot('idle')

  // run
  const before = await k()
  await page.keyboard.down('KeyW')
  const runClips = await watch(1600)
  await page.keyboard.up('KeyW')
  const stopClips = await watch(900)
  const after = await k()
  report.run = { clips: runClips, stop: stopClips, moved: +Math.hypot(after.x - before.x, after.z - before.z).toFixed(2) }
  assert(runClips.includes('Run_Loop'), 'no Run_Loop while W is held')
  assert(report.run.moved > 2, 'she did not move')

  // jump
  await page.keyboard.press('Space')
  let maxAlt = 0
  const jumpClips = new Set()
  for (let i = 0; i < 50; i++) { const q = await k(); maxAlt = Math.max(maxAlt, q.alt); jumpClips.add(q.clip); await wait(30) }
  report.jump = { clips: [...jumpClips], maxAlt: +maxAlt.toFixed(2) }
  assert(maxAlt > 0.5 && jumpClips.has('Land'), 'jump did not leave the ground and land: ' + JSON.stringify(report.jump))
  await wait(600)

  // the combo on the construct: face it, close in, four strikes
  const lifeBefore = (await team()).life
  await page.evaluate(() => { const r = window.__qingQA.kaede; r.model.parent.position.set(r.target.x, 0, r.target.z + 2.6) })
  await wait(200)
  const combo = new Set()
  let trailMax = 0, trailShot = false
  // mash as a player does: a click every 120 ms until the next stage starts
  for (let i = 1; i <= 4; i++) {
    for (let j = 0; j < 25 && (await k()).clip !== 'Scythe_' + i; j++) {
      await page.mouse.click(800, 450)
      for (let w = 0; w < 3; w++) {
        const q = await k(); combo.add(q.clip); trailMax = Math.max(trailMax, q.trail)
        if (q.trail > 56 && !trailShot) { trailShot = true; await shot('trail') }
        await wait(40)
      }
    }
    combo.add((await k()).clip)
  }
  for (let j = 0; j < 30; j++) { const q = await k(); combo.add(q.clip); trailMax = Math.max(trailMax, q.trail); await wait(40) }
  await shot('combo')
  const lifeAfter = (await team()).life
  report.combo = { clips: [...combo].filter((c) => c.startsWith('Scythe')), damage: lifeBefore - lifeAfter, gauge: (await k()).gauge, trailMax }
  assert(['Scythe_1', 'Scythe_2', 'Scythe_3', 'Scythe_4'].every((c) => combo.has(c)), 'combo did not reach Scythe_4: ' + [...combo])
  const hs = await page.evaluate(() => { const s = window.__qingQA.kaede.s; return { hits: s.hits, swings: s.swings, miss: s.miss } })
  Object.assign(report.combo, hs)
  assert(lifeAfter < lifeBefore, 'the combo did no damage: ' + JSON.stringify(report.combo))
  assert(trailMax >= 8, 'no blade trail during the combo')
  const buttons = () => page.$$eval('#abilities .skill', (els) => Object.fromEntries(els.map((e) => [e.querySelector('kbd').textContent, e.querySelector('i').textContent])))
  report.combo.buttons = await buttons()
  assert.equal(report.combo.buttons.R, Math.floor(report.combo.gauge) + '%', 'R does not show her gauge')
  assert.equal(report.combo.buttons.F, '', 'F should be dark for Kaede')

  // heavy (E) and a dodge (Shift)
  await wait(500)
  await page.keyboard.press('KeyE')
  const heavy = await watch(700)
  await wait(1400)
  await page.keyboard.press('ShiftLeft')
  const dodge = await watch(500)
  report.heavy = heavy.filter((c) => c.startsWith('Scythe'))
  report.dodge = dodge.filter((c) => c.startsWith('Dodge'))
  assert(heavy.includes('Scythe_Heavy'), 'E did not play Scythe_Heavy')
  assert(dodge.some((c) => c.startsWith('Dodge')), 'Shift did not dodge')
  await wait(900)

  // Crimson Harvest: fill her gauge, R
  await page.evaluate(() => { window.__qingQA.kaede.s.gauge = 100 })
  await wait(300)
  report.ultButtons = await buttons()
  assert.equal(report.ultButtons.R, '', 'R not ready at 100')
  await page.evaluate(() => { const r = window.__qingQA.kaede; r.model.parent.position.set(r.target.x, 0, r.target.z + 2.6) })
  const lifeU = (await team()).life
  await page.keyboard.press('KeyR')
  const ult = await watch(1500)
  await shot('ult')
  report.ult = { clips: ult.filter((c) => c.startsWith('Scythe')), damage: lifeU - (await team()).life, gauge: (await k()).gauge }
  assert(ult.includes('Scythe_4') && report.ult.damage > 0 && report.ult.gauge === 0, 'R did not unleash Crimson Harvest: ' + JSON.stringify(report.ult))
  await wait(800)
  report.played = await page.evaluate(() => window.__qingQA.kaede.fx.played)
  for (const n of ['draw', 'swing', 'heavy', 'harvest']) assert(report.played[n] > 0, 'no ' + n + ' sound: ' + JSON.stringify(report.played))

  // frame time with her on screen
  const ms = await page.evaluate(() => new Promise((done) => {
    const out = []
    let last = 0
    const f = (t) => { if (last) out.push(t - last); last = t; if (out.length < 240) requestAnimationFrame(f); else done(out) }
    requestAnimationFrame(f)
  }))
  ms.sort((a, b) => a - b)
  report.frames = { meanFps: Math.round(1000 / (ms.reduce((a, b) => a + b, 0) / ms.length)), p95ms: +ms[Math.floor(ms.length * 0.95)].toFixed(1),
    over33ms: ms.filter((x) => x > 33).length }

  // swap away and back
  await page.keyboard.press('Digit1')
  await page.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).active === 0, null, { timeout: 5000 })
  await wait(300)
  assert(!(await k()).shown, 'Kaede still shown with Rin active')
  await wait(1000)
  await page.keyboard.press('Digit2')
  await page.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).active === 1, null, { timeout: 5000 })
  await wait(1000)
  await page.keyboard.press('Digit3')
  await page.waitForFunction(() => JSON.parse(document.querySelector('canvas').dataset.team).active === 2, null, { timeout: 5000 })
  await wait(400)
  assert((await k()).shown)
  await shot('back')
  report.draw = await page.evaluate(() => { const i = window.__qingQA.device.info.render; return { calls: i.calls, triangles: i.triangles } })

  assert.deepEqual(errors, [])
  console.log(report)
  fs.writeFileSync('work/kaede08/tests/kaede.json', JSON.stringify(report, null, 1))
  console.log('kaede passed: swap in/out, run, jump, combo with damage and blade trail, heavy, dodge, Crimson Harvest, her sounds, no browser errors')
} finally {
  if (errors.length) console.log('errors', errors.slice(0, 8))
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
