// The pictures of the front page (apps/landing) that open a frame of Studio Demo, headless and muted: a picture opens the
// Studio on the frame just seen, held; a clip of HIYUKI's (left out without HIYUKI.glb) and a room.
//   node projects/studio-demo/tests/browser/front-page-links.mjs <buildDir>
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { frontPage } from '../../../../tests/lib/front-page.mjs'
import { buildDir } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/front-page-links.mjs <buildDir>', true)
const { works, open, errors, close } = await frontPage(outDir)
const held = (page) => page.evaluate(() => { const s = window.__studio; return { clip: s.tl.clip, t: Number(document.querySelector('[data-cmd="time.goto"]').textContent.match(/[\d.]+/)[0]), stopped: s.tl.stopped, room: s.vfx.active()?.id ?? null } })
try {
  const model = fs.existsSync(path.join(outDir, 'assets/hiyuki/HIYUKI.glb'))
  if (!model) console.log('HIYUKI.glb is not installed: the links to its clips are not opened')
  for (const [id, clip] of [...(model ? [['hong-nguyet', 'Hiyuki_Moon']] : []), ['long-an', 'lib:wyrm']]) {
    const page = await open(), w = works.works.find((w) => w.id === id), tile = page.locator(`.tile:has(img[src*="${id}"])`)
    await tile.scrollIntoViewIfNeeded()
    await tile.hover()
    await page.waitForFunction((id) => { const v = document.querySelector(`.tile.playing video[src*="${id}"]`); return v && v.currentTime > 0.3 }, id, { timeout: 8000 })
    // The frame on show just before the click: the link may ask for it or for one of the moments until the click came.
    const seen = await page.evaluate((id) => document.querySelector(`.tile.playing video[src*="${id}"]`).currentTime, id), since = performance.now()
    await tile.click()
    const took = (performance.now() - since) / 1000
    await page.waitForURL(/project=studio-demo/)
    const asked = Number(new URL(page.url()).searchParams.get('t'))
    assert(asked > w.from + 0.25 && asked <= w.from + w.seconds + 0.05, `${id} asks for ${asked}`)
    const late = (asked - w.from - seen + 0.05 + w.seconds) % w.seconds - 0.05 // the loop may have begun again
    assert(late < took + 0.05, `${id} asks for ${asked}, ${late.toFixed(2)} s after the frame seen ${took.toFixed(2)} s before the page left`)
    await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 75000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForTimeout(1500)
    const a = await held(page)
    await page.waitForTimeout(700)
    assert.deepEqual(await held(page), a, id + ' plays on')
    assert.deepEqual([a.clip, a.stopped], [clip, true])
    assert(Math.abs(a.t - asked) < 0.02, `${id}: asked for ${asked}, holds ${a.t}`)
    assert.equal(await page.getByText('Không khôi phục được').count(), 0)
    console.log('link ok:', id, 'asked', asked, 'holds', a.t)
    await page.context().close()
  }
  assert.deepEqual(errors, [])
} finally {
  await close()
}
process.exit(0)
