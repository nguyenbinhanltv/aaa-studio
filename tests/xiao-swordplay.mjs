import { chromium } from 'playwright-core'
import { createServer } from 'vite'

import assert from 'node:assert/strict'

const server = await createServer({ server: { host: '127.0.0.1', port: 5297, open: false }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('No target node')) {
      errors.push(m.text())
      if (errors.length <= 3) console.error(m.text().slice(0, 690))
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await page.goto(server.resolvedUrls.local[0] + '?story=0&qa&teamQA')
  await page.waitForFunction(() => !!window.__qa, null, { timeout: 90000 })

  const results = await page.evaluate(() => {
    const { party, hero, scene, tick } = window.__qa
    document.querySelector('#fillEnergy').click()
    for (let i = 0; i < 32; i++) tick(1 / 24)
    const start = hero.position.clone()
    const zero = start.clone().setScalar(0)
    const fx = scene.getObjectByName('Xiao · Kiếm khí')
    const star = fx.getObjectByName('Confirmed contact')
    const swords = fx.getObjectByName('Forte ranks')
    const step = (dt) => {
      party.tick(dt, dt, zero, false)
      party.visual(dt, dt)
    }
    function attack(miss) {
      party.previewClip('Idle_Graceful')
      party.settle()
      hero.position.copy(start)
      if (miss) hero.position.x += 48
      party.input('attack', false, zero)
      const name = party.action?.clip
      for (let i = 0; i < 15; i++) step(1 / 60)
      return [name, fx.visible && star.visible]
    }
    const live = [attack(true), attack(false)]
    const names = Object.keys(party.meta).filter((n) => n !== 'Billows_Beneath_Heaven')
    const rates = [30, 60, 120].map((hz) => {
      let hits = 0,
        peak = 0
      for (const name of names) {
        party.settle()
        hero.position.copy(start)
        party.previewClip(name)
        const a = party.action
        const windows = party.meta[name].hitboxWindow
        const frames = a ? Math.ceil(a.duration * hz) + 1 : 4
        for (let i = 0; i < frames; i++) {
          const before = a?.hitCursor
          step(1 / hz)
          if (swords.visible && name === 'Heavens_Reckoning') peak = Math.max(peak, swords.count)
          if (a && a.hitCursor > before) {
            if (!fx.visible || !star.visible) throw Error(name + ' contact ' + i + ' @' + hz)
            hits += a.hitCursor - before
          }
          if (a && party.action !== a) break
        }
        if ((a?.hitCursor ?? 0) !== windows.length) throw Error(name + ' missed marker')
      }
      return { hz, hits, peak }
    })
    party.settle()
    return { live, count: names.length, rates, hidden: !fx.visible }
  })
  console.log(results)
  assert.deepEqual(errors, [])
  assert.deepEqual(results.live, [
    ['Stringblade_1', false],
    ['Stringblade_1', true],
  ])
  assert.equal(results.count, 46)
  assert.ok(results.hidden)
  for (const { hits, peak } of results.rates) {
    assert.equal(hits, 31)
    assert.equal(peak, 72)
  }
} finally {
  await browser?.close()
  await server.close()
}
