// CPU profile of a fight on the dev server (unminified modules), headless and muted.
//   node tools/test/profile.mjs [url=http://localhost:5173/] [seconds=10]
// Prints self time by source file and the top functions, plus WebGL draw calls per frame.
import { demoURL } from '../../tests/lib/demo-url.mjs'
import '../../tests/lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
const url = process.argv[2] || 'http://localhost:5173/'
const secs = +(process.argv[3] || 10)
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  await page.goto(demoURL(url + '?practice'), { timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
  await page.waitForTimeout(2000)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
  await cdp.send('Profiler.start')
  const t0 = Date.now()
  await page.evaluate(() => { let n = 0; const f = () => { n++; window.__pf = n; requestAnimationFrame(f) }; requestAnimationFrame(f); return 0 })
  // fight: each character in turn, basic attacks, skill, dodge
  for (const who of ['1', '2', '3']) {
    await page.keyboard.press(who)
    const end = Date.now() + (secs * 1000) / 3
    while (Date.now() < end) {
      await page.mouse.click(683, 384)
      await page.waitForTimeout(140)
      if (Math.random() < 0.15) await page.keyboard.press('e')
      if (Math.random() < 0.08) await page.keyboard.press('Shift')
    }
  }
  const { profile } = await cdp.send('Profiler.stop')
  const elapsed = (Date.now() - t0) / 1000
  const frames = await page.evaluate(() => window.__pf)
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const self = new Map()
  const dt = profile.timeDeltas
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0)))
  const byFile = new Map(), byFn = new Map()
  for (const [id, us] of self) {
    const cf = byId.get(id).callFrame
    const file = (cf.url.split('/').pop() || cf.url || '(native)').replace(/\?.*$/, '')
    byFile.set(file, (byFile.get(file) || 0) + us)
    const key = (cf.functionName || '(anon)') + ' @ ' + file + ':' + (cf.lineNumber + 1)
    byFn.set(key, (byFn.get(key) || 0) + us)
  }
  const ms = (us) => (us / 1000 / frames).toFixed(3)
  console.log('frames', frames, 'in', elapsed.toFixed(1), 's →', (frames / elapsed).toFixed(0), 'fps; values are ms of self time per frame')
  console.log('--- by file'); [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(ms(v).padStart(7), k))
  console.log('--- by function'); [...byFn].sort((a, b) => b[1] - a[1]).slice(0, 35).forEach(([k, v]) => console.log(ms(v).padStart(7), k))
} finally {
  await browser.close()
}
