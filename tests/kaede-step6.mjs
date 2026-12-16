// Kaede 08 step 6: her entry strike on swap-in (and the full one), her crimson theme, the afterimage on swap-out and
// dodge, the sprint's stride, the scythe's glow with her gauge, and her clips in the boss cutscenes (phase 2, clash,
// intro, victory). Headless and muted.
//   node tests/kaede-step6.mjs [outDir]       (default dist; SHOTS=1 for screenshots)
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14192 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const errors = []
const report = {}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url()) })
  await page.goto(server.resolvedUrls.local[0] + '?story=0&teamQA')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForTimeout(800)
  const wait = (ms) => page.waitForTimeout(ms)
  const team = () => page.evaluate(() => JSON.parse(document.querySelector('canvas').dataset.team))
  const k = () => page.evaluate(() => {
    const r = window.__qingQA.kaede
    return { clip: r.clip, kind: r.s.act?.kind ?? null, gauge: r.s.gauge, shown: r.model.visible, ...r.fx,
      notice: document.getElementById('notice').textContent,
      accent: document.getElementById('hud').style.getPropertyValue('--accent') }
  })
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `work/kaede08/tests/step6-${n}.jpg`, quality: 88 }) }
  const watch = async (ms, f = (q) => q.clip) => {
    const seen = new Set()
    const end = Date.now() + ms
    while (Date.now() < end) { seen.add(f(await k())); await wait(25) }
    return [...seen]
  }
  const active = (i) => page.waitForFunction((i) => JSON.parse(document.querySelector('canvas').dataset.team).active === i, i, { timeout: 5000 })

  // 1. swap in: the entry slash, her name and her crimson
  let life = (await team()).life
  await page.keyboard.press('Digit3')
  await active(2)
  const entry = await watch(500, (q) => q.kind + ':' + q.clip)
  let q = await k()
  await shot('entry')
  report.entry = { seen: entry, notice: q.notice, accent: q.accent, trail: q.trail }
  await wait(900)
  report.entry.damage = life - (await team()).life
  report.entry.hits = await page.evaluate(() => { const r = window.__qingQA.kaede, h = r.model.parent; return { hits: r.s.hits, swings: r.s.swings, miss: r.s.miss,
    d: +Math.hypot(h.position.x - r.target.x, h.position.z - r.target.z).toFixed(2) } })
  console.log('entry', JSON.stringify(report.entry))
  assert(entry.includes('entry:Scythe_1'), 'no entry slash: ' + entry)
  assert.equal(q.notice, 'Kaede · Entry')
  assert.equal(q.accent, '#ff3d5a', 'HUD accent is not her crimson')
  assert(report.entry.damage > 0, 'the entry slash did no damage')

  // 2. a dodge leaves a held afterimage
  await wait(400)
  await page.keyboard.press('ShiftLeft')
  await wait(60)
  q = await k()
  report.dodge = { clip: q.clip, ghost: +q.ghost.toFixed(2) }
  assert(q.clip.startsWith('Dodge') && q.ghost > 0 && q.ghost <= 0.3, 'no dodge afterimage: ' + JSON.stringify(report.dodge))
  await wait(900)

  // 3. sprint: W with Shift held runs the loop at 1.2
  await page.keyboard.down('KeyW')
  await wait(900)
  await page.keyboard.down('ShiftLeft')
  const rates = await watch(1200, (q) => q.clip + '@' + q.run)
  await page.keyboard.up('ShiftLeft')
  await wait(300)
  const plain = (await k()).run
  await page.keyboard.up('KeyW')
  report.sprint = { seen: rates, after: plain }
  assert(rates.includes('Run_Loop@1.2'), 'Run_Loop not at 1.2 while sprinting: ' + rates)
  assert.equal(plain, 1, 'Run_Loop not back to 1 after the sprint')
  await wait(1200)

  // 4. the scythe's glow follows her gauge
  const glow0 = (await k()).glow
  await page.evaluate(() => { window.__qingQA.kaede.s.gauge = 100 })
  await wait(800)
  const glows = await watch(900, (q) => +q.glow.toFixed(2))
  await shot('glow')
  await page.evaluate(() => { window.__qingQA.kaede.s.gauge = 0 })
  await wait(1200)
  const glowBack = (await k()).glow
  report.glow = { empty: +glow0.toFixed(2), full: [Math.min(...glows), Math.max(...glows)], back: +glowBack.toFixed(2) }
  assert(glow0 < 1.1 && Math.max(...glows) > 1.5 && Math.min(...glows) > 1.1 && glowBack < 1.15, 'glow did not follow the gauge: ' + JSON.stringify(report.glow))

  // 5. swap out: her afterimage plays where she stood
  await page.keyboard.press('Digit1')
  await active(0)
  await wait(50)
  q = await k()
  report.depart = { shown: q.shown, ghost: +q.ghost.toFixed(2) }
  assert(!q.shown && q.ghost > 0.2, 'no afterimage on swap-out: ' + JSON.stringify(report.depart))
  await shot('depart')
  await wait(600)
  assert.equal((await k()).ghost, 0)

  // 6. the full entry: the outgoing hero's concerto at 100
  await wait(400)
  await page.click('#fillIntro').catch(() => page.evaluate(() => document.getElementById('fillIntro').click()))
  life = (await team()).life
  await page.keyboard.press('Digit3')
  await active(2)
  const full = await watch(1200, (q) => q.kind + ':' + q.clip)
  q = await k()
  await shot('full-entry')
  await wait(1200)
  report.fullEntry = { seen: full, notice: q.notice, damage: life - (await team()).life }
  assert(full.includes('entry:Scythe_Heavy'), 'no full entry: ' + full)
  assert.equal(q.notice, 'Kaede · Crimson Descent')
  assert(report.fullEntry.damage > 0, 'the full entry did no damage')

  // 7. the boss cutscenes with her on the field (dev keys: Shift+2 phase 2, Shift+3 clash, B intro, 4 victory)
  const scene = async (key, ms) => {
    await wait(1500)
    if (key.startsWith('Shift')) {
      await page.keyboard.down('ShiftLeft')
      await page.keyboard.press(key.slice(6))
      await page.keyboard.up('ShiftLeft')
    } else await page.keyboard.press(key)
    const seen = await watch(ms, (q) => q.kind + ':' + q.clip + (q.trail > 8 ? '+trail' : ''))
    return seen
  }
  report.cutscenes = {}
  report.cutscenes.phase2 = await scene('Shift+Digit2', 2600)
  assert(report.cutscenes.phase2.some((c) => c.startsWith('cine:Hit_React')), 'phase 2: no Hit_React: ' + report.cutscenes.phase2)
  await wait(3000)
  report.cutscenes.clash = await scene('Shift+Digit3', 2400)
  assert(report.cutscenes.clash.some((c) => c.startsWith('cine:Scythe_Heavy')), 'clash: no Scythe_Heavy: ' + report.cutscenes.clash)
  assert(report.cutscenes.clash.some((c) => c.endsWith('+trail')), 'clash: no blade trail')
  await wait(3000)
  // back in control after the cutscenes: her moves still answer
  await page.mouse.click(800, 450)
  report.afterCutscenes = await watch(600)
  assert(report.afterCutscenes.some((c) => c.startsWith('Scythe')), 'no attack after the cutscenes: ' + report.afterCutscenes)
  await wait(1200)
  report.cutscenes.victory = await scene('Digit4', 4500)
  assert(report.cutscenes.victory.some((c) => c === 'victory:Victory'), 'victory: no Victory: ' + report.cutscenes.victory)
  await shot('victory')

  assert.deepEqual(errors, [])
  console.log(JSON.stringify(report, null, 1))
  fs.writeFileSync('work/kaede08/tests/kaede-step6.json', JSON.stringify(report, null, 1))
  console.log('kaede-step6 passed: entry and full entry with damage, crimson HUD, dodge and swap-out afterimages, sprint stride, scythe glow, cutscene clips')
} finally {
  if (errors.length) console.log('errors', errors.slice(0, 8))
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
