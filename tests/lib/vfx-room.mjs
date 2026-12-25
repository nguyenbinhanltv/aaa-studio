// An effect's room on the page, for tests/studio-vfx.mjs and tests/vfx-prism.mjs.
import assert from 'node:assert/strict'

export const inRoom = (page) => ({
  /** Leave the room: one canvas fewer, the main renderer as before, nothing left on the room's renderer. */
  async leave(id, before) {
    await page.evaluate(() => window.__studio.vfx.close())
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(() => document.querySelectorAll('canvas').length), before.canvases, id + ': closing the room left a canvas')
    assert.equal(await page.evaluate(() => window.__studio.vfx.programs()), before.programs, id + ': the main renderer linked programs for the room')
    const left = await page.evaluate(() => window.__studio.vfx.left())
    assert.deepEqual(left, { room: id, geometries: 0, textures: 0 }, id + ': the room left geometries or textures on its renderer')
    return left
  },
  /** A stroke on the paint pad with the mouse, between two points given as fractions of the pad's canvas. */
  async stroke(x0, y0, x1, y1) {
    const pad = page.locator('#studio canvas[data-hook="paint-pad"]')
    await pad.scrollIntoViewIfNeeded()
    const b = await pad.boundingBox()
    await page.mouse.move(b.x + b.width * x0, b.y + b.height * y0)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width * x1, b.y + b.height * y1, { steps: 5 })
    await page.mouse.up()
  },
})
