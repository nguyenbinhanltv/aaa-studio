// An animator should be able to start a draft, type a bounded pin, see the checks and back out with the keyboard.
import './lib/harbour.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import { axe, loadAxe } from './lib/studio-ui-a11y.mjs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const problems = []
await animationPage(async ({ page: initial, open, outDir }) => {
  for (const studioLang of ['vi', 'en']) {
    const en = studioLang === 'en'
    const page = en ? await open('', { studioLang, deviceScaleFactor: 2, colorScheme: 'light' }) : initial
    const size = en ? { width: 1024, height: 768 } : { width: 1366, height: 768 }
    const fire = (id, args) => command(page, id, args)
    const panel = page.locator('[data-hook="edit-motion"]')
    const keys = (key) => page.keyboard.press(key)
    const active = () => page.evaluate(() => document.activeElement?.outerHTML.slice(0, 190))
    const reached = async (selector, steps = 20) => {
      for (let i = 0; i <= steps; i++) {
        if (await page.evaluate(sel => document.activeElement?.matches(sel), selector)) return
        await keys('Tab')
      }
      assert.fail('Tab did not reach ' + selector + '. Last focus ' + await active())
    }
    await page.setViewportSize(size)
    await fire('theme.set', en ? 'light' : 'dark')
    assert.equal(await page.evaluate(() => document.documentElement.lang), studioLang)
    await pick(page, 'stand-1', 2)
    await frames(page)
    await loadAxe(page)
    await panel.locator('[data-cmd="clip.edit"]').focus()
    await keys('Enter')
    await panel.locator('[data-edit="pin"]').waitFor()
    const reachesEditor = await page.evaluate(() => !!document.activeElement.closest('[data-hook="edit-motion"]'))
    if (!reachesEditor) problems.push([studioLang, 'Opening the copy lost focus', await active()])
    if (!reachesEditor) await panel.locator('input').first().focus()
    await reached('[data-hook="edit-motion"] input[type="number"]')
    await keys('Control+a')
    await page.keyboard.type('12')
    await keys('Tab')
    await reached('[data-edit="pin"]', 2)
    await keys('Enter')
    await page.waitForFunction(() => {
      const app = window.__studio
      return app.characters.saved.stand(app.state().item).editResult()?.residuals.length === 12
    })
    await frames(page, 5)
    const layouts = await page.evaluate(async () => {
      const root = document.querySelector('[data-hook="edit-handles"]')
      const tl = window.__studio.tl, get = root.getBoundingClientRect
      let reads = 0
      root.getBoundingClientRect = function () { reads++; return get.call(this) }
      try {
        tl.stop(false)
        for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame)
      } finally {
        delete root.getBoundingClientRect
        tl.seek(2 / 60)
      }
      return reads
    })
    assert.ok(layouts <= 3, 'a stable stage should not measure the overlay on every tick: ' + layouts)
    await frames(page, 3)
    const before = await active()
    await keys('F6')
    assert.notEqual(await active(), before)
    await keys('Shift+F6')
    await keys('Control+k')
    await page.waitForSelector('[data-dialog="palette"] [data-hook="command-input"]')
    await keys('Escape')
    await page.waitForSelector('[data-dialog="palette"]', { state: 'hidden' })
    const clip = await page.evaluate(() => window.__studio.tl.clip)
    assert.match(clip, /^edit-/)
    for (const tool of ['pin', 'pose', 'mix', 'fit', 'cues', 'file', 'check']) {
      const tab = panel.locator('[data-edit="tool"][data-option="' + tool + '"]')
      await tab.focus()
      await keys('Enter')
      await frames(page)
      assert.equal(await tab.getAttribute('aria-pressed'), 'true', tool)
      if (tool === 'cues') {
        await fire('edit.change', { op: 'cueScan' })
        await fire('edit.change', { op: 'cueTimes' })
      }
      if (tool === 'check') await fire('edit.inspect')
      const widths = await panel.evaluate(root => [root.scrollWidth - root.clientWidth, document.body.scrollWidth - innerWidth])
      if (widths.some(n => n > 2)) problems.push([studioLang, tool, 'overflow', widths])
      if (tool === 'pin' || tool === 'check') await page.screenshot({ path: join(outDir, 'author-' + studioLang + '-' + tool + '.png') })
      const { bad, lesser, contrastIncomplete } = await axe(page)
      console.log('[keyboard]', studioLang, tool, 'serious', bad.length, 'lesser', lesser.length, 'contrast incomplete', contrastIncomplete.length)
      if (bad.length) problems.push([studioLang, tool, bad])
    }
    if (!en) {
      const canvas = page.locator('[data-hook="edit-handles"] canvas')
      const width = await canvas.evaluate(c => c.width)
      await page.setViewportSize({ width: 2880, height: 1024 })
      await frames(page, 6)
      assert.ok(await canvas.evaluate((c, width) => c.width > width && Math.abs(c.getBoundingClientRect().width * devicePixelRatio - c.width) <= 1, width))
      // On a wide stage the marks occupy only part of the viewport. The buffer
      // must contain the skeleton, with transparent space at both cropped sides.
      const ink = await canvas.evaluate(c => {
        const { width, height } = c, parent = c.parentElement.getBoundingClientRect()
        const bytes = c.getContext('2d').getImageData(0, 0, width, height).data
        let count = 0, clipped = 0
        for (let i = 0; i < width * height; i++) if (bytes[i * 4 + 3]) {
          count++
          if (i % width === 0 || i % width === width - 1) clipped++
        }
        return { count, clipped, fraction: width * height / (parent.width * parent.height * devicePixelRatio ** 2) }
      })
      assert.ok(ink.count > 100 && !ink.clipped && ink.fraction < 0.8, JSON.stringify(ink))
      assert.ok(await panel.evaluate(root => root.scrollWidth <= root.clientWidth + 2))
    }
    await fire('clip.back')
    assert.equal(await page.evaluate(() => window.__studio.tl.clip), 'stand-1')
    assert.ok(await page.locator('[data-hook="unsaved"]').isHidden())
    await page.close()
  }
})
assert.deepEqual(problems, [])
console.log('[keyboard] 14 editor states, keyboard input, focus, palette, frame count, widths, two languages, themes and DPRs')
process.exit(0)
