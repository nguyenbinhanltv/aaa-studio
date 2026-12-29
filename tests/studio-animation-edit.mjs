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
    const originalState = await state()
    // At the seam, the default length wraps. An explicit interval already has both ends.
    for (const explicit of [true, false]) {
      assert.equal(await run('clip.edit'), true)
      const end = await page.evaluate(() => {
        const app = window.__studio
        return app.characters.saved.stand(app.state().item).editResult().motion.frames.length - 1
      })
      await ok('seek', { frame: end - 2 })
      assert.equal((await state()).frame, end - 2)
      await ok('pin', explicit ? { range: [0, end] } : {})
      const held = await page.evaluate(() => {
        const app = window.__studio
        return app.characters.saved.stand(app.state().item).editResult().residuals.map(r => r.frame)
      })
      assert.deepEqual(held, explicit ? Array.from({ length: end }, (_, i) => i) :
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, end - 2, end - 1])
      await run('clip.back')
      await frames(page)
      assert.deepEqual(await state(), originalState)
    }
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
    await page.keyboard.press('Control+z')
    await page.mouse.up()
    await frames(page)
    assert.deepEqual(await state(), before, 'undo during a drag must discard the sample, not the preceding pin')
    await page.evaluate(() => { window.__studio.tl.setSpeed(0.25); window.__studio.tl.stop(false) })
    await pointer()
    assert.equal((await state()).paused, true)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.equal((await state()).paused, false, 'Escape restores playback if the drag stopped it')
    await page.evaluate(() => { window.__studio.tl.seek(7 / 60); window.__studio.tl.setSpeed(1) })
    await frames(page)
    assert.deepEqual(await state(), before)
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
    // A command can release a draft while the film window still shows it. The stage
    // must not record the original, or try to pick the draft after it was released.
    const can = (id) => page.evaluate((id) => window.__studio.commands.list().find((c) => c.id === id)?.enabled, id)
    const filming = await can('video.open')
    if (filming) {
      await run('video.open')
      await page.locator('[data-hook="film-estimate"]').filter({ hasText: / MB$/ }).waitFor({ timeout: 30000 })
      assert.equal(await can('video.record'), true)
    }
    await run('clip.back')
    await frames(page)
    if (filming) {
      assert.equal(await can('video.record'), false, 'the draft is gone')
      assert.equal(await page.locator('[data-dialog="film"] [data-cmd="video.record"]').isDisabled(), true)
      assert.equal(await run('video.record'), undefined)
      await page.keyboard.press('Escape')
      await page.locator('[data-dialog="film"]').waitFor({ state: 'hidden' })
    }
    const back = await state()
    assert.deepEqual([back.id, back.frame, back.paused, back.list, back.dirty], [original, 7, true, [], false])
    assert.equal(await page.locator(handle).count(), 0)
    assert.equal(await run('clip.edit'), true)
    const give = await page.evaluate(() => {
      const app = window.__studio, stand = app.characters.saved.stand(app.state().item)
      const { body, motion } = stand.editInput('stand-1')
      const shoulder = motion.frames[7].at.get('rightUpperArm')
      return { id: 'give', bone: 'rightHand', start: 0, end: 1, space: 'world', fade: 0,
        tip: [0, 0, 0], target: [0, shoulder.y - 0.2 * body.k, 0.27 * body.k], turn: [0, 0, 0, 1] }
    })
    // A match releases a single IK sample. A partial solo layer excluding the wrist must not
    // weaken the FK pose, and splitting an eased lock must not pull neighbouring frames off target.
    await ok('bone', { bone: 'rightHand' })
    await ok('layer', { layer: { mask: ['head'], weight: 0.2, solo: true } })
    await ok('pinValue', { pin: { ...give, fade: 6 / 60 } })
    const angles = () => page.evaluate(() => {
      const app = window.__studio, result = app.characters.saved.stand(app.state().item).editResult()
      return { held: result.residuals.map(r => r.frame), frames: result.motion.frames.slice(0, 74).map(f =>
        ['rightUpperArm', 'rightLowerArm', 'rightHand'].map(b => [...f.at.get(b).toArray(), ...f.turn.get(b).toArray()])) }
    })
    const locked = await angles()
    assert.ok(locked.held.includes(7))
    await ok('match')
    const matched = await angles()
    assert.deepEqual(matched.held, locked.held.filter(i => i !== 7))
    for (const [i, list] of matched.frames.entries()) for (const [k, a] of list.entries()) {
      const b = locked.frames[i][k]
      const distance = Math.hypot(...a.slice(0, 3).map((v, j) => v - b[j]))
      const dot = Math.abs(a.slice(3).reduce((n, v, j) => n + v * b[3 + j], 0))
      assert.ok(distance < 1e-5 && 2 * Math.acos(Math.min(1, dot)) < 1e-5, 'FK pop at frame ' + i + ' bone ' + k)
    }
    assert.equal(await run('history.undo'), true)
    await settle(locked.held.length)
    assert.deepEqual(await angles(), locked)
    await run('clip.back')
    await frames(page)
    assert.equal(await run('clip.edit'), true)
    await ok('pinValue', { pin: give })
    await ok('tool', { value: 'mix' })
    await ok('grip', { value: 'right' })
    await ok('seek', { frame: 20 })
    await ok('grip', { value: 'left' })
    const hands = () => page.evaluate(() => {
      const app = window.__studio, edit = app.characters.saved.stand(app.state().item).editResult()
      return [edit.prop(19 / 60)?.hand, edit.prop(20 / 60)?.hand, edit.residuals.some(r => r.id.startsWith('pass-') && r.frame === 20 && r.mm < 2), !!edit.note]
    })
    assert.deepEqual(await hands(), ['right', 'left', true, false])
    await ok('seek', { frame: 30 })
    await ok('grip', { value: 'away' })
    await ok('goGrip', { frame: 20 })
    await ok('grip', { value: 'remove' })
    assert.deepEqual(await hands(), ['right', 'right', false, true])
    await run('clip.back')
    await frames(page)
    assert.equal((await state()).frame, 7)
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
    assert.equal(opened.notes.sword.hand, 'right')
    assert.deepEqual(opened.notes.sword.drawn, [[22, 294]])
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
