// Load a side build headless (muted) and print console errors, failed requests and whether it got ready.
//   node tools/test/probe-load.mjs <outDir>
import { demoURL } from '../../tests/lib/demo-url.mjs'
import '../../tests/lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const outDir = process.argv[2] || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4232 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const page = await browser.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console.' + m.type(), m.text().slice(0, 300)) })
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)))
  page.on('requestfailed', (r) => console.log('requestfailed', r.url(), r.failure()?.errorText))
  page.on('response', (r) => { if (r.status() >= 400) console.log('http', r.status(), r.url()) })
  await page.goto(demoURL(server.resolvedUrls.local[0] + '?practice'))
  const ok = await page.waitForSelector('canvas[data-ready]', { timeout: 60000 }).then(() => true, () => false)
  console.log('ready', ok)
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
