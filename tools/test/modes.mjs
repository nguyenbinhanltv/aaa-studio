// Loads a side build in the modes that must keep working (?rin=classic, ?kit=classic, ?showcase, and the
// trailer capture ?showcase=1, stepped frame by frame as scripts/render-trailer.mjs does),
// plays a few seconds of each and fails on any page error or console error.
//   node tools/test/modes.mjs work/<outDir>
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const outDir = process.argv[2] || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4233 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
let bad = 0
try {
  for (const q of ['?story=0&rin=classic', '?story=0&kit=classic', '?showcase', '?showcase=1&ratio=16x9']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errs = []
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()) })
    await page.goto('http://127.0.0.1:4233/' + q, { timeout: 180000 })
    if (q.startsWith('?showcase=1')) {
      await page.waitForFunction(() => window.__showcaseReady, null, { timeout: 180000 })
      const t = await page.evaluate(async () => { await window.__showcaseReady; let t = 0; for (let i = 0; i < 240; i++) t = window.__stepFrame(1 / 60); return t })
      if (t !== 240) errs.push('stepped 240 frames, the film is at ' + t)
    } else await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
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
