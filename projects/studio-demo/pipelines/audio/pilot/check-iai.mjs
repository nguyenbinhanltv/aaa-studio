// Run after iai.mjs. Check actual Web Audio buffers with Chrome output muted.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'

const bank = readFileSync('work/sfx-pilot/iai/mix.bin')
const size = bank.readUInt32LE()
const { rows } = JSON.parse(bank.toString('utf8', 4, size + 4))
const expected = {}
let off = size + 4
for (const [id,n] of rows) {
  let sum = 0
  for (let i = 0; i < n; i += 37) sum += bank.readInt16LE(off + i*4)
  expected[id] = sum
  off += 4*n
}
const server = process.env.STUDIO_URL ? null : await createServer({
  server: { hmr: false, watch: null, host: '127.0.0.1', port: 14248, strictPort: true }, logLevel: 'error',
})
let browser
try {
  await server?.listen()
  const url = process.env.STUDIO_URL || server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  let requests = 0
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (r.url().endsWith('/iai/mix.bin')) requests++ })
  await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace('body.add(model);', 'body.add(model); window.__rig = model;')
    await route.fulfill({ response, body })
  })
  await page.addInitScript(() => {
    window.logIai = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const b = this.buffer
      if (b?.numberOfChannels === 2 && [13517,31680].includes(b.length)) {
        const data = b.getChannelData(0)
        let sum = 0
        for (let i = 0; i < b.length; i += 37) sum += Math.round(data[i]*32768)
        logIai.push({ frame: __studio.now().t*30, length: b.length, sum, state: this.context.state })
      }
      return start.apply(this, args)
    }
  })
  await page.goto(url+'?item=hiyuki&iai=explore', { waitUntil: 'commit' })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForSelector('[data-iai="explore"]:enabled', { timeout: 90000 })
  const initial = await page.evaluate(() => __studio.now())
  assert.equal(initial.name, 'ue_katana_iai')
  assert.equal(initial.t, 0)
  assert.equal(await page.locator('[data-iai="explore"]').getAttribute('aria-pressed'), 'true')
  for (const mode of ['explore','vote','original','explore']) {
    await page.evaluate(() => { logIai.length = 0 })
    await page.click('[data-iai="'+mode+'"]')
    await page.waitForFunction(() => __studio.now().t > .75, null, { timeout: 20000 })
    const events = await page.evaluate(() => {
      __studio.tl.stop(true)
      if (!__rig.parent.getObjectByName('hiyuki_katana_fx')) throw Error('Missing Iai FX')
      return logIai
    })
    console.log(mode, events)
    assert.equal(await page.locator('[data-iai][aria-pressed=true]').getAttribute('data-iai'), mode)
    const air = events.find(e => e.length === 13517)
    const hit = events.find(e => e.length === 31680)
    assert(air && hit && Math.abs(air.frame - 13.66) < 2.3 && Math.abs(hit.frame - 17.5) < 2.3)
    assert.equal(hit.state, 'running')
    if (mode === 'original') {
      assert(!Object.values(expected).includes(air.sum))
      assert(!Object.values(expected).includes(hit.sum))
    } else {
      assert.equal(air.sum, expected[mode === 'explore' ? 'cut1-air' : 'opener'])
      assert.equal(hit.sum, expected.cut1)
    }
  }
  assert.equal(requests, 1)
  await page.evaluate(() => __studio.tl.pick('idle'))
  assert.equal(await page.locator('[data-iai]').count(), 0)
  await page.route('**/iai/mix.bin', r => r.fulfill({ status: 404, body: '' }))
  await page.goto(url+'?item=hiyuki&iai=vote', { waitUntil: 'commit' })
  await page.getByText('Không có bộ thử', { exact: false }).waitFor({ timeout: 120000 })
  assert.equal(await page.locator('[data-iai]').count(), 0)
  assert.equal(await page.evaluate(() => __studio.now().name), 'ue_katana_iai')
  assert.deepEqual(errors, [])
  console.log('Iai audition OK')
} catch (error) {
  const page = browser?.contexts()[0]?.pages()[0]
  if (page) console.log(await page.evaluate(() => [window.__studio?.now(), document.querySelector('[aria-label="Âm thanh Iai"]')?.outerHTML, window.logIai]))
  throw error
} finally {
  await browser?.close()
  await server?.close()
}
