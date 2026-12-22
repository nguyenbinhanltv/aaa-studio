// Time from navigation to canvas[data-ready] for a side build, over a throttled link.
//   node tools/test/loadtime.mjs <outDir> [runs=3] [mbps=50]
// Headless Chrome with --mute-audio; a fresh browser context per run, so nothing is cached.
import { demoURL } from '../../tests/lib/demo-url.mjs'
import '../../tests/lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const outDir = process.argv[2] || 'dist'
const runs = +(process.argv[3] || 3)
const mbps = +(process.argv[4] || 50)
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4231 } })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })
const times = []
let bytes = 0
try {
  for (let i = 0; i < runs; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 40,
      downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: (20 * 1e6) / 8,
    })
    let got = 0
    cdp.on('Network.loadingFinished', (e) => { got += e.encodedDataLength })
    const t0 = Date.now()
    await page.goto(demoURL(server.resolvedUrls.local[0] + '?practice'), { waitUntil: 'commit' })
    await page.waitForSelector('canvas[data-ready]', { timeout: 300000 })
    times.push((Date.now() - t0) / 1000)
    bytes = got
    await ctx.close()
  }
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
times.sort((a, b) => a - b)
console.log(JSON.stringify({ outDir, mbps, runs: times, median: times[Math.floor(times.length / 2)], MB: +(bytes / 1e6).toFixed(1) }))
