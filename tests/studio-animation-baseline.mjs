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
    const ms = performance.now() - start
    const bytes = await page.screenshot({ path: name + '-' + id + (still ? '-still' : '') + '.png' })
    report.poses.push({ ...posed, frame, still, ms, image: digest(bytes) })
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
