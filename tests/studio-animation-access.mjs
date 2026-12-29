// Real windows, one origin, a private motion and an older reader. This uses the same store as the local Studio.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'

await animationPage(async ({ page, ready, localEditor, item, open }) => {
  const rows = 'harbour:aaa_studio_motion_layers_v1'
  const edits = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), rows)
  const id = p => p.evaluate(() => window.__studio.tl.clip)
  const clean = p => p.waitForFunction(() => document.querySelector('#studio [data-hook="unsaved"]').hidden)
  const change = (p, op, rest = {}) => command(p, 'edit.change', { op, ...rest })
  const draft = async (p, clip, name) => {
    await pick(p, clip, 6)
    await frames(p)
    assert.equal(await command(p, 'clip.edit'), true)
    assert.equal(await change(p, 'name', { value: name }), true)
    return id(p)
  }
  async function panelNote(p, text) {
    await command(p, 'project.edit')
    const panel = p.locator('[data-dialog="project"]')
    await panel.locator('[data-note]').fill(text)
    await panel.locator('[data-save]').click()
    await p.waitForFunction(word => document.querySelector('[data-dialog="project"] [data-status]')?.textContent.includes(word), 'Đã lưu')
    await p.keyboard.press('Escape')
    await clean(p)
  }
  const hear = (p, clip) => p.waitForFunction(clip => window.__studio.tl.list().some(x => x.name === clip), clip, { timeout: 30000 })
  const a = page, b = await page.context().newPage()
  await b.goto(a.url())
  await ready(b)
  const first = await draft(a, 'wave-1', 'Greetings')
  const second = await draft(b, 'stand-1', 'Balance')
  assert.notEqual(first, second)
  await change(a, 'tool', { value: 'pose' })
  assert(await change(a, 'bone', { bone: 'rightUpperArm' }))
  assert(await change(a, 'rotate', { point: [15, 10, -5] }))
  const [card] = await Promise.all([a.waitForEvent('download'), change(a, 'stillSave')])
  const pose = JSON.parse(readFileSync(await card.path()))
  assert(!pose.pins.length && pose.clock[0].source === pose.clock[1].source)
  assert(pose.layers[0].keys.some(k => k.bone === 'rightUpperArm' && k.time === 0))
  assert(await change(a, 'option', { id: 'count', value: 90 }))
  assert(await change(a, 'stillPose'))
  const shape = p => p.evaluate(() => {
    const s = window.__studio
    const { motion } = s.characters.saved.stand(s.state().item).editResult()
    const arm = f => f.turn.get('rightUpperArm').toArray()
    return { first: arm(motion.frames[0]), last: arm(motion.frames.at(-1)), count: motion.frames.length }
  })
  const frozen = await shape(a)
  assert.equal(frozen.count, 90)
  assert.deepEqual(frozen.first, frozen.last)
  assert(await change(b, 'tool', { value: 'pose' }))
  assert(await change(b, 'stillRest'))
  assert.equal((await shape(b)).count, 121)
  const paste = async data => {
    const chooser = b.waitForEvent('filechooser')
    const done = change(b, 'stillOpen')
    await (await chooser).setFiles({ name: 'a.pose.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
    return done
  }
  assert.equal(await paste({ ...pose, rig: '0123456789abcdef' }), false)
  assert(await paste(pose))
  assert.deepEqual((await shape(b)).first, frozen.first)
  assert(await change(b, 'tool', { value: 'pin' }))
  assert(await change(b, 'pin'))
  await change(b, 'tool', { value: 'file' })
  const saveDraft = async () => {
    const [d] = await Promise.all([b.waitForEvent('download'), change(b, 'saveEdit')])
    return JSON.parse(readFileSync(await d.path()))
  }
  const active = await saveDraft()
  assert.ok(active.pins[0].tip.some(n => Math.abs(n) > 0.001))
  const foreign = structuredClone(active)
  foreign.rig = '0000000000000000'
  foreign.source.hash = '1111111111111111'
  foreign.name = 'Other size'
  foreign.scope = 'redistributable'
  foreign.pins[0].tip = [0, -0.35, 0.14]
  const tryFile = async (op, content) => {
    const chooser = b.waitForEvent('filechooser')
    const request = change(b, op)
    await (await chooser).setFiles({ name: 'other.motion.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) })
    return request
  }
  assert.equal(await tryFile('openEdit', foreign), false, 'ordinary Open must not change the binding')
  assert.deepEqual(await saveDraft(), active)
  assert(await tryFile('rebindEdit', foreign))
  assert.equal(await command(b, 'clip.keep'), false)
  assert.equal(await change(b, 'pin'), false)
  assert(await change(b, 'seek', { frame: 6 }))
  assert(await change(b, 'reject'))
  await b.waitForFunction(() => !document.querySelector('[data-hook="edit-motion"] [data-edit="reject"]'))
  assert.deepEqual(await saveDraft(), active, 'rejection returns the entire draft')
  assert.equal(await command(b, 'history.redo'), undefined, 'discarded suggestions do not enter history')
  assert(await tryFile('rebindEdit', foreign))
  assert(await change(b, 'accept'))
  const bound = await saveDraft()
  assert.equal(bound.name, 'Other size')
  assert.deepEqual(bound.source, active.source)
  assert.deepEqual([bound.rig,bound.item,bound.id,bound.scope], [active.rig,item,second,'private'])
  assert.deepEqual(bound.pins, active.pins, 'the receiving sole must replace the foreign offset')
  assert(await command(b, 'history.undo'))
  await b.waitForFunction(() => window.__studio.commands.list().some(c => c.id === 'history.redo' && c.enabled))
  assert.deepEqual(await saveDraft(), active)
  assert.deepEqual(await edits(a), {})
  await a.context().setOffline(true)
  try {
    assert(await command(a, 'clip.keep'))
    assert(await command(b, 'clip.keep'))
    const kept = await edits(a) // The second window must re-read before appending.
    assert.deepEqual(Object.keys(kept).sort(), [first, second].sort())
    assert(kept[second].poseSources.some(o => o.clip === 'wave-1'))
    assert.equal((await localEditor()).state.extensions['motion.layers'], undefined)
  } finally { await a.context().setOffline(false) }
  const common = { item, clip: second, frame: 6, rated: true }
  const sound = { chime: { ...common, sound: 'slot:bell', level: 0.8 } }
  const effect = { ring: { ...common, effect: 'eteru-haste-amber', scale: 1, offset: [0, 0, 0] } }
  await a.evaluate(([sound, effect]) => {
    localStorage.setItem('harbour:vesper_studio_sound_placements_v1', JSON.stringify(sound))
    localStorage.setItem('harbour:vesper_studio_effect_placements_v1', JSON.stringify(effect))
  }, [sound, effect])
  await command(a, 'project.save')
  await clean(a)
  await hear(b, first)
  const saved = await localEditor()
  assert.deepEqual(JSON.parse(saved.state.extensions['sfx.placed'].data), sound)
  assert.deepEqual(JSON.parse(saved.state.extensions['vfx.placed'].data), effect)
  const baked = saved.state.extensions['motion.layers']
  assert.equal(baked.version, 1)
  assert.deepEqual(JSON.parse(baked.data), await edits(b))
  await b.close()
  await a.close()

  const disabled = await open('&motionEdit=0&actorLook=0&motionSprings=0&correctives=0')
  await pick(disabled, 'stand-1')
  await frames(disabled, 16)
  assert.equal(await disabled.locator('[data-hook="edit-motion"] [data-cmd="clip.edit"]').isVisible(), false)
  assert.equal(await disabled.evaluate(() => performance.getEntriesByType('resource').some(r => /\/desk-[^/]+\.js/.test(r.name))), false)
  await panelNote(disabled, 'Keep both takes')
  assert.equal(new URL(disabled.url()).searchParams.get('motionEdit'), '0')
  const notes = await localEditor()
  assert.equal(notes.state.note, 'Keep both takes')
  assert.deepEqual(notes.state.extensions['motion.layers'], baked)
  await disabled.close()
  const cleared = await localEditor({ action: 'reset', base: notes.revision })
  assert.equal(cleared.state.extensions['motion.layers'], undefined)
  const restored = await localEditor({ action: 'restore', base: cleared.revision, revision: notes.revision })
  assert.deepEqual(restored.state.extensions, notes.state.extensions)
  assert.deepEqual(JSON.parse(restored.state.extensions['sfx.placed'].data), sound)
  assert.deepEqual(JSON.parse(restored.state.extensions['vfx.placed'].data), effect)
  const again = await open()
  await hear(again, second)
  await pick(again, second)
  await frames(again, 6)
  assert.equal(await id(again), second)
  const third = await draft(again, 'stand-1', 'Reused')
  assert(await change(again, 'tool', { value: 'pose' }))
  assert(await change(again, 'stillInsert', { id: first }))
  assert(await command(again, 'clip.keep'))
  assert((await edits(again))[third].poseSources?.length)
  await command(again, 'project.save')
  await clean(again)
  await again.close()

  const latest = await localEditor()
  const newer = { version: 9, data: { future: ['do not interpret'] } }
  const state = { ...latest.state, extensions: { ...latest.state.extensions, 'motion.layers': newer, 'shader.actors': newer } }
  await localEditor({ action: 'save', base: latest.revision, state })
  const opaque = await open()
  await pick(opaque, 'stand-1')
  assert.notEqual(await command(opaque, 'clip.edit'), true)
  await panelNote(opaque, 'Older reader')
  const after = await localEditor()
  assert.equal(after.state.note, 'Older reader')
  for (const key of ['motion.layers', 'shader.actors']) assert.deepEqual(after.state.extensions[key], newer)
  assert.equal(after.state.models.at(-1).id, item.slice('model:'.length))
  console.log('[animation-access] two windows, offline keeps, same-rig pose, re-open, disabled reader, restore and future parts OK')
})
