// Run from the repository root after publish.py. No server or audio output.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const viewer = pathToFileURL(resolve('work/vfx-ref/hiyuki/student10/Student10.html'))
const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 1460, height: 980 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(viewer.href)
  await page.waitForFunction(() => document.querySelector('#stamp').innerText.startsWith('F2249'))
  assert(await page.evaluate(() => v.muted && v.paused && v.videoWidth === 1280))
  await page.click('#pose')
  let count = 0
  for (let i = 0; i < 8; i++) {
    await page.locator('nav button').nth(i).click()
    await page.waitForFunction(() => !v.seeking)
    assert(await page.evaluate(() => frame === active.first && frame === Math.floor(v.currentTime*60)))
    if (i === 6) {
      const hasPoints = await page.evaluate(() => Boolean(points[2044]))
      if (hasPoints) assert.equal(await page.locator('svg line').count(), 12)
    }
    count += await page.evaluate(async () => {
      for (const [index,[f]] of active.beats.entries()) {
        document.querySelector('#beats').children[index].click()
        if (v.seeking) await new Promise(done => v.addEventListener('seeked', done, { once: true }))
        if (frame !== f || Math.floor(v.currentTime*60) !== f || v.error || !v.paused) {
          throw new Error('Bad seek at F'+f)
        }
      }
      return active.beats.length
    })
    await page.keyboard.press('ArrowLeft')
    assert(await page.evaluate(() => frame === active.beats.at(-1)[0]-1))
  }
  assert.equal(count, 128)
  await page.locator('nav button').nth(6).click()
  await page.selectOption('#rate', '.5')
  await page.click('#play')
  await page.waitForFunction(() => frame > 2048)
  await page.keyboard.press('Space')
  await page.click('#sound')
  assert(await page.evaluate(() => !v.muted && v.paused && v.playbackRate === .5))
  await page.click('#sound')
  await page.evaluate(() => jump(2457))
  await page.click('#play')
  await page.waitForFunction(() => frame < 2060)
  await page.click('#play')
  await page.click('#loop')
  await page.evaluate(() => jump(2457))
  await page.click('#play')
  await page.waitForFunction(() => active.first === 2460)
  await page.click('#play')
  await page.setViewportSize({ width: 390, height: 844 })
  assert(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  assert.deepEqual(errors, [])
  console.log(count, 'markers, frame stepping, playback, looping, continuous mode and mobile layout passed')
} finally {
  await browser.close()
}
