// Character Wizard on harbour, on real local routes in a temporary AAA_HOME.
//   node tests/studio-avatar-wizard.mjs <buildDir>
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { freePort } from './lib/avatar-agent.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'

const outDir = buildDir('node tests/studio-avatar-wizard.mjs <buildDir>', true)
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = [], report = {}
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const shot = (page, name) => page.screenshot({ path: path.join(outDir, 'studio-avatar-wizard-' + name + '.png') })
async function check(page, key) {
  await page.addScriptTag({ path: axe })
  const issues = await page.evaluate(async () => {
    const r = await window.axe.run({ include: ['[data-ui="avatar-wizard"]', '[data-hook="wizard-review"]'] })
    return r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])])
  })
  report[key] = issues
  assert.deepEqual(issues, [], key + ' accessibility')
}

try {
  for (const [lang, colorScheme, ws] of [['en', 'light', 'charakuru'], ['vi', 'dark', 'vrm']]) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, colorScheme, permissions: ['clipboard-read', 'clipboard-write'] })
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
    await page.addInitScript(lang => {
      localStorage.setItem('aaa_studio_lang_v1', lang)
      window.drew = 0
      const gl = WebGL2RenderingContext.prototype
      for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const old = gl[name]
        gl[name] = function (...args) {
          if (this.canvas.matches?.('canvas[data-ready]')) window.drew++
          return old.apply(this, args)
        }
      }
    }, lang)
    page.setDefaultTimeout(12000)
    const cmd = id => page.locator('[data-cmd="' + id + '"]:visible').first()
    const card = id => page.locator('[data-wizard-node="' + id + '"]')
    const run = (cmd, args) => page.evaluate(([cmd, args]) => window.__studio.commands.run(cmd, args), [cmd, args])
    const state = () => page.evaluate(() => window.__studio.avatar.wizard.state())
    const graph = page.locator('[data-ui="avatar-wizard"]')
    const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 })
    const frames = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    try {
      await page.goto(demoURL(base + '?ws=' + ws))
      await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      await page.evaluate(() => window.__studio.ready)
      await until(() => window.__studio.avatar.state().loaded)
      await run('ui.show', 'tab:step')
      if (lang === 'en') await cmd('wizard.new').click()
      await graph.waitFor()
      assert.equal(await page.locator('[data-wizard-node]').count(), 8)
      assert.equal(await graph.locator('.wz-wires path').count(), 10)
      assert.equal((await state()).statuses.hair, 'locked')
      assert.equal((await state()).statuses.ideation, 'ready')
      await card('hair').click()
      assert.equal((await state()).selected, 'hair')
      assert.equal((await state()).mode, 'graph')
      await card('ideation').focus()
      await page.keyboard.press('Enter')
      await graph.waitFor({ state: 'hidden' })
      await cmd('wizard.open').click()
      await graph.waitFor()
      await shot(page, lang)
      await check(page, lang)
      for (const [width, height] of [[1024, 700], [1920, 1080], [2560, 1440], [1366, 768]]) {
        await page.setViewportSize({ width, height })
        await frames()
        await run('wizard.fit')
        await frames()
        const outside = await page.evaluate(() => {
          const field = document.querySelector('[data-hook="wizard-graph"]').getBoundingClientRect()
          return [...document.querySelectorAll('[data-wizard-node]')].filter(n => {
            const b = n.getBoundingClientRect()
            return b.left < field.left || b.right > field.right || b.top < field.top || b.bottom > field.bottom
          }).map(n => n.dataset.wizardNode)
        })
        assert.deepEqual(outside, [], 'Fit all at ' + width)
      }
      const start = (await state()).camera
      await cmd('wizard.in').click()
      const field = await page.locator('[data-hook="wizard-graph"]').boundingBox()
      await page.mouse.move(field.x + 8, field.y + 8)
      await page.mouse.down()
      await page.mouse.move(field.x + 45, field.y + 26, { steps: 5 })
      await page.mouse.up()
      const zoom = (await state()).camera
      assert(zoom.scale > start.scale && zoom.x > 0)
      await cmd('wizard.out').click()
      await cmd('wizard.fit').click()
      await cmd('wizard.pause').click()
      await until(() => window.__studio.avatar.wizard.state().paused)
      await cmd('wizard.resume').click()
      await until(() => !window.__studio.avatar.wizard.state().paused)
      await cmd('wizard.steps').click()
      await graph.waitFor({ state: 'hidden' })
      assert(await page.locator('[data-ui="avatar-steps"]').isVisible())
      await cmd('wizard.open').click()
      await graph.waitFor()
      await until(() => {
        const now = window.drew, last = window.lastDraw
        if (now !== last?.n) window.lastDraw = { n: now, t: performance.now() }
        return now > 0 && now === last?.n && performance.now() - last.t > 500
      })
      if (lang === 'en') {
        const mem = () => page.evaluate(() => {
          const { programs, geometries, textures } = window.__studio.perf.memory()
          return { programs, geometries, textures, canvas: document.querySelectorAll('canvas[data-ready]').length }
        })
        const before = await mem()
        for (let i = 0; i < 20; i++) {
          await run('wizard.node', 'ideation')
          await frames()
          await run('wizard.open')
          await frames()
        }
        assert.deepEqual(await mem(), before, 'twenty changes between the graph and the shared stage')
      }
    } catch (e) {
      console.log(await state().catch(() => null))
      await shot(page, 'error')
      throw e
    } finally {
      await page.close()
    }
  }
  assert.deepEqual(errors, [])
  fs.writeFileSync(path.join(outDir, 'studio-avatar-wizard.json'), JSON.stringify(report, null, 2))
  console.log('[studio-avatar-wizard] passed')
} finally {
  await browser.close()
  await server.close()
}
