import './lib/harbour.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'

await animationPage(async ({ page, item, outDir }) => {
  const key = 'harbour:vesper_studio_sound_placements_v1'
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), key)
  const edit = async (op, more) => assert.equal(await command(page, 'edit.change', { op, ...more }), true, op)
  const original = { sound: 'slot:bell', item, clip: 'walk-1', frame: 10, rated: true, level: 0.75 }
  const snapshot = { source: original }
  const shot = (what) => page.screenshot({ path: join(outDir, 'author-' + what + '.png') })
  try {
    const filename = join(process.env.STUDIO_NOTES_DIR, 'notes.json')
    const at = '2026-12-22T08:00:00.000Z', text = 'Only the time goes to the review'
    const note = { id: 'n20261222-080000-abc', created: at, updated: at, status: 'new', text, item, itemName: 'Sample',
      clip: original.clip, frame: 10, fps: 30, history: [{ at, status: 'new' }] }
    writeFileSync(filename, JSON.stringify([note]))
    await page.evaluate(async ([k, data]) => {
      localStorage.setItem(k, JSON.stringify(data))
      await window.__studio.notes.reload()
    }, [key, snapshot])
    await pick(page, original.clip, 1)
    await frames(page)
    assert.equal(await command(page, 'clip.edit'), true)
    await edit('option', { id: 'rate', value: 0.5 })
    await edit('speed')
    await edit('tool', { value: 'cues' })
    await edit('cueScan')
    const panel = page.locator('[data-hook="edit-motion"]')
    assert.equal(await panel.locator('[data-edit="cueTimes"]').count(), 1)
    await edit('cueTimes')
    const report = await panel.innerText()
    assert.ok(report.includes('0.333 s → 0.667 s'), report.slice(0, 620))
    assert.equal(report.includes(text), false, 'only the time is compared')
    assert.deepEqual(JSON.parse(readFileSync(filename, 'utf8')), [note])
    await shot('timing')
    await edit('cueTimes')
    const toggle = () => page.locator('[data-hook="edit-motion"] [data-edit="cuePick"]')
    assert.equal(await toggle().count(), 1, 'one old placement')
    await edit('cueAsset', { id: 'step', value: 'slot:rope' })
    assert.ok(await toggle().count() > 1)
    await edit('cueAll', { value: true })
    await frames(page)
    await shot('cues')
    assert.deepEqual(await read(), snapshot)
    await edit('name', { value: 'Later' })
    assert.equal(await command(page, 'clip.keep'), false, 'a change invalidates proposed cues')
    await edit('cueScan')
    await edit('cueAnchor')
    await edit('cuePick', { value: 0 })
    await command(page, 'clip.back')
    assert.deepEqual(await read(), snapshot)
    await pick(page, original.clip, 1)
    await frames(page)
    assert.equal(await command(page, 'clip.edit'), true)
    await edit('option', { id: 'rate', value: 0.5 })
    await edit('speed')
    await edit('tool', { value: 'cues' })
    await edit('cueScan')
    await edit('cuePick', { value: 0 })
    const id = await page.evaluate(() => window.__studio.tl.clip)
    // Simulate the last of the three writes failing. No partial sound, clip or Undo entry.
    const failed = await page.evaluate(async () => {
      const save = Storage.prototype.setItem
      try {
        Storage.prototype.setItem = function (key, value) {
          if (key.endsWith('aaa_studio_motion_layers_v1')) throw new DOMException('full', 'QuotaExceededError')
          return save.call(this, key, value)
        }
        return await window.__studio.commands.run('clip.keep')
      } finally { Storage.prototype.setItem = save }
    })
    assert.equal(failed, false)
    assert.deepEqual(await read(), snapshot)
    assert.equal(await command(page, 'clip.keep'), true)
    const kept = await read()
    assert.equal(Object.keys(kept).length, 2)
    const [k, cue] = Object.entries(kept).find(([k]) => k !== 'source')
    assert.deepEqual(cue, { ...original, clip: id, frame: 20 })
    assert.deepEqual(kept.source, original)
    assert.equal(await command(page, 'history.undo'), true)
    assert.deepEqual(await read(), snapshot)
    assert.equal(await command(page, 'history.redo'), true)
    assert.deepEqual(await read(), kept)
    await page.evaluate(([key, k, data]) => {
      data[k].level = 0.36
      localStorage.setItem(key, JSON.stringify(data))
    }, [key, k, kept])
    await command(page, 'history.undo').catch(() => {})
    assert.equal((await read())[k].level, 0.36, 'a later change survives')
    console.log('[studio-animation-cues] mute review, speed, copy, storage rollback, grouped undo, redo and conflict')
  } catch (e) {
    console.log('cue review', await page.locator('[data-hook="edit-motion"]').innerText(), await read())
    await shot('cue-failure')
    throw e
  }
})
process.exit(0)
