// Loads a side build in the modes that must keep working (?showcase, ?rin=classic, ?kit=classic),
// plays a few seconds of each and fails on any page error or console error.
//   node tools/test/modes.mjs work/<outDir>
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const outDir = process.argv[2] || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4233 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
let bad = 0
try {
  for (const q of ['?story=0&rin=classic', '?story=0&kit=classic', '?showcase']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errs = []
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
    await page.goto('http://127.0.0.1:4233/' + q, { timeout: 180000 })
    await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
    if (!q.includes('showcase')) {
      for (const k of ['click', 'click', 'click', 'click', 'e', 'q', 'f', 'Shift', 'click', 'r', 't']) {
        if (k === 'click') await page.mouse.click(640, 360); else await page.keyboard.press(k)
        await page.waitForTimeout(350)
      }
    }
    await page.waitForTimeout(3000)
    console.log(q.padEnd(24), errs.length ? 'ERRORS\n  ' + errs.slice(0, 8).join('\n  ') : 'ok, no errors')
    bad += errs.length
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
process.exitCode = bad ? 1 : 0
