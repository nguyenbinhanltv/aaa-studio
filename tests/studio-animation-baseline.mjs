// Optional report for comparing a build with the next one. Reuse the same viewport, camera, clip, time and generated body.
import './lib/harbour.mjs'
import { animationPage, frames, pick } from './lib/animation-page.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { release } from 'node:os'
import { digest } from './lib/animation.mjs'

await animationPage(async ({ page, browser, outDir, startup }) => {
  const name = join(outDir, 'animation-baseline')
  const report = { startup, browser: browser.version(), os: release(), node: process.version, poses: [] }
  for (const [id, frame, still] of [['stand-1', 0, false], ['walk-1', 18, false], ['walk-1', 18, true], ['wave-1', 48, false]]) {
    const start = performance.now()
    await pick(page, id, frame, still)
    await frames(page, 5)
    const ms = performance.now() - start
    // Five frames locate the pose but a camera eased by elapsed seconds will still be moving
    // by different amounts on different machines. Compare only after it settles.
    await page.evaluate(async () => {
      const camera = () => {
        const { eye, target } = window.__studio.view()
        return [...eye, ...target]
      }
      let last = camera(), count = 0
      const end = performance.now() + 30000
      while (count < 4) {
        await new Promise(requestAnimationFrame)
        const next = camera()
        count = next.every((v, i) => Math.abs(v - last[i]) < 1e-11) ? count + 1 : 0
        if (performance.now() > end) throw Error('The reference camera did not settle')
        last = next
      }
    })
    const posed = await page.evaluate(() => {
      const s = window.__studio, stand = s.characters.saved.stand(s.state().item)
      const bones = ['hips', 'head', 'leftFoot', 'rightFoot', 'leftHand', 'rightHand']
      stand.holder.updateMatrixWorld(true)
      return {
        dpr: devicePixelRatio, view: s.view(), name: s.tl.clip, dirty: !document.querySelector('#studio [data-hook="unsaved"]').hidden,
        at: bones.map((b) => stand.vrm.humanoid.getRawBoneNode(b).getWorldPosition(stand.vrm.scene.position.clone()).toArray()),
      }
    })
    assert.equal(posed.name, id)
    assert.equal(posed.dirty, false)
    assert.ok(posed.at.flat().every(Number.isFinite))
    const prefix = name + '-' + id + (still ? '-still' : '')
    const bytes = await page.screenshot({ path: prefix + '.png' })
    const clip = await page.locator('canvas[data-ready]').first().boundingBox()
    assert.ok(clip?.width > 100 && clip.height > 100)
    const stage = await page.screenshot({ path: prefix + '-stage.png', clip })
    report.poses.push({ ...posed, frame, still, ms, image: digest(bytes), clip, stage: digest(stage) })
  }
  report.seek = await page.evaluate(async () => {
    const times = [], { tl } = window.__studio
    for (let i = 0; i < 60; i++) {
      const start = performance.now()
      tl.seek(i / 60)
      times.push(performance.now() - start)
      await new Promise(requestAnimationFrame)
    }
    return { times, heap: performance.memory?.usedJSHeapSize }
  })
  writeFileSync(name + '.json', JSON.stringify(report, null, 2))
  console.log('[studio-animation-baseline]', report.browser, report.startup, name)
})
process.exit(0)
