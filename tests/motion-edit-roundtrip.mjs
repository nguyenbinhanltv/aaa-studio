import assert from 'node:assert/strict'
import { ends, privateNotes } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library()
const { fileOf, recordingOf, openMotion, givenTo, bakeOf, evaluateEdited } = lib
const importIt = (bytes) => {
  const file = openMotion(bytes)
  assert.ok(file.recorded, file.refused)
  return file
}
let worst = 0
for (const shape of Object.keys(lib.BODIES)) for (const id of ['stand-1', 'walk-1']) {
  const { body, source: written, edit } = fixture(lib, id, shape)
  const notes = { ...privateNotes, of: { clip: 'Take 2', sha256: 'a'.repeat(64) }, inPlace: false }
  const original = fileOf(recordingOf(written, body), notes)
  const imported = importIt(original)
  for (const source of [written, givenTo(imported.recorded, body)]) {
    const at = 8, end = Math.min(18, source.frames.length - 1)
    const pin = lib.pinAt(body, source.frames[at], lib.travel(source, at / 60), 'rightFoot', { start: at / 60, end: end / 60, fade: 0 }, 'right')
    pin.target[1] += 0.055
    edit.pins = [pin]
    const { motion } = evaluateEdited(body, source, edit)
    const replay = (bytes) => givenTo(importIt(bytes).recorded, body)
    const diff = (m, i, b) => m.frames[i].at.get(b).distanceTo(motion.frames[i].at.get(b)) * 1000
    // A writer accidentally taking the original file must fail this comparison.
    assert.ok(diff(replay(original), at, pin.bone) > 20, shape + ' ' + id)
    const bytes = fileOf(bakeOf(motion, body), notes)
    const file = importIt(bytes), back = givenTo(file.recorded, body)
    assert.deepEqual(file.notes, notes)
    assert.equal(file.recorded.baked?.rig, edit.rig)
    assert.equal(back.frames.length, source.frames.length)
    assert.equal(back.loop, source.loop)
    for (let i = 0; i < source.frames.length; i++) for (const bone of ends) {
      const mm = diff(back, i, bone)
      assert.ok(mm <= 5, [id, shape, i, bone, mm].join(' '))
      worst = Math.max(worst, mm)
    }
    assert.deepEqual(fileOf(recordingOf(written, body), notes), original)
  }
}
console.log('[motion-edit-roundtrip] written and imported, all frames on five bodies, worst end', worst.toFixed(3), 'mm')
