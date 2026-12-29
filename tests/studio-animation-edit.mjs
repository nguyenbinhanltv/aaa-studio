// End-to-end edits on a generated local VRM. The project is temporary and never contains an installed character.
import './lib/harbour.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { library } from './lib/edits.mjs'

const { openMotion } = await library()

await animationPage(async ({ page, ready, outDir, localEditor, item }) => {
  const run = (id, args) => command(page, id, args)
  const edit = (op, a = {}) => run('edit.change', { op, ...a })
  const ok = async (op, a) => assert.equal(await edit(op, a), true, op)
  const state = () => page.evaluate(() => {
    const app = window.__studio, stand = app.characters.saved.stand(app.state().item)
    const result = stand.editResult()
    return {
      id: app.tl.clip, list: app.tl.list().map((c) => c.name).filter((id) => id.startsWith('edit-')),
      frame: Math.round(app.tl.at().t * 60), paused: app.tl.stopped,
      n: result?.residuals.length ?? 0, first: result?.residuals[0],
      dirty: !document.querySelector('#studio [data-hook="unsaved"]').hidden,
    }
  })
  const original = 'stand-1'
  const screenshot = (what) => page.screenshot({ path: join(outDir, 'animation-' + what + '.png') })
  const clicked = '[data-hook="edit-motion"] [data-cmd="clip.edit"]'
  const handle = '[data-hook="edit-handles"] [data-handle="leftFoot"]'
  const settle = (n) => page.waitForFunction((n) => {
    const app = window.__studio, who = app.characters.saved.stand(app.state().item)
    return (who.editResult()?.residuals.length ?? 0) === n
  }, n)
  try {
    await pick(page, original, 7)
    await frames(page)
    assert.equal(await page.locator(clicked).isVisible(), true, 'Edit in Animation')
    await page.click(clicked)
    await page.waitForSelector(handle)
    const start = await state()
    assert.match(start.id, /^edit-/)
    assert.deepEqual([start.frame, start.paused, start.list, start.dirty], [7, true, [], false])
    await ok('pin')
    await settle(12)
    assert.equal((await state()).dirty, false, 'a trial does not write')
    const before = await state()
    const box = await page.locator(handle).boundingBox()
    assert.ok(box)
    const pointer = async () => {
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 20, y - 26, { steps: 3 })
      await frames(page, 2)
    }
    await pointer()
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await frames(page)
    assert.deepEqual(await state(), before, 'Escape cancels the gesture only')
    await pointer()
    await page.mouse.up()
    await page.waitForFunction((first) => {
      const app = window.__studio, who = app.characters.saved.stand(app.state().item)
      return JSON.stringify(who.editResult()?.residuals[0]) !== JSON.stringify(first)
    }, before.first)
    await frames(page)
    await screenshot('pins')
    assert.equal(await run('history.undo'), true)
    await page.waitForFunction((first) => {
      const app = window.__studio, who = app.characters.saved.stand(app.state().item)
      return JSON.stringify(who.editResult()?.residuals[0]) === JSON.stringify(first)
    }, before.first)
    assert.equal(await run('history.undo'), true)
    await settle(0)
    assert.equal(await run('history.redo'), true)
    await settle(12)
    assert.equal(await edit('pin'), false, 'conflicting hard lock')
    assert.equal(await run('edit.inspect'), true)
    await screenshot('checks')
    await run('clip.back')
    await frames(page)
    const back = await state()
    assert.deepEqual([back.id, back.frame, back.paused, back.list, back.dirty], [original, 7, true, [], false])
    assert.equal(await page.locator(handle).count(), 0)
    assert.equal(await run('clip.edit'), true)
    await ok('name', { value: 'Studio take' })
    await ok('pin')
    await ok('tool', { value: 'pose' })
    await ok('bone', { bone: 'rightUpperArm' })
    await ok('rotate', { point: [10, 5, 0] })
    assert.equal(await run('clip.keep'), false, 'unkeyed FK cannot be mistaken for a kept pose')
    await ok('key')
    await ok('seek', { frame: 22 })
    await ok('toggle', { value: 'auto' })
    await ok('rotate', { point: [20, 10, -15] })
    await ok('select', { range: [7, 22] })
    await ok('copy')
    await ok('curve', { value: 'smooth' })
    await ok('toggle', { value: 'trail' })
    await screenshot('pose')
    await ok('tool', { value: 'mix' })
    await ok('option', { id: 'take', value: 'wave-1' })
    await ok('take')
    await ok('hold', { value: 6 })
    await ok('grip', { value: 'right' })
    await screenshot('mix')
    const { id } = await state()
    assert.equal(await run('clip.keep'), true)
    await frames(page)
    assert.deepEqual((await state()).list, [id])
    assert.equal(await run('history.undo'), true)
    await frames(page)
    assert.deepEqual((await state()).list, [])
    assert.equal(await run('history.redo'), true)
    await frames(page)
    assert.deepEqual((await state()).list, [id])
    await run('project.save')
    await page.waitForFunction(() => document.querySelector('#studio [data-hook="unsaved"]').hidden)
    const saved = JSON.stringify((await localEditor()).state)
    assert.ok(saved.includes('motion.layers') && saved.includes(id) && saved.includes('Studio take'))
    await page.reload()
    await ready(page)
    await pick(page, id, 7)
    await settle(12)
    assert.equal((await state()).id, id)
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 45000 }), run('clip.saveFile')])
    const bytes = readFileSync(await d.path())
    const opened = openMotion(bytes)
    assert.ok('recorded' in opened)
    assert.ok(opened.recorded.baked)
    assert.match(d.suggestedFilename(), /Studio take.*vrma/)
    const url = new URL(page.url())
    url.searchParams.set('motionEdit', '0')
    await page.goto(url.href)
    await ready(page)
    await pick(page, original)
    assert.equal(await page.locator(clicked).isVisible(), false)
    assert.deepEqual((await state()).list, [])
    await run('project.save')
    url.searchParams.delete('motionEdit')
    await page.goto(url.href)
    await ready(page)
    assert.deepEqual((await state()).list, [id])
    await pick(page, id)
    assert.equal(await run('clip.dropEdit'), true)
    await frames(page)
    assert.deepEqual((await state()).list, [])
    assert.equal(await run('history.undo'), true)
    await frames(page)
    assert.deepEqual((await state()).list, [id])
    console.log('[studio-animation-edit] passed', item, bytes.length)
  } catch (error) {
    console.error('Editor failure', error, await state().catch(() => null))
    await screenshot('failure').catch(() => {})
    throw error
  }
})
process.exit(0)
