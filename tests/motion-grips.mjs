import assert from 'node:assert/strict'
import { of, privateNotes } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library('grips', 'weapon', 'body', 'playset')
const { compileEdit, gripTrack, inHand, noteOf, fileOf, openMotion, bakeOf, evaluateEdited, withClock, newLayer,
  spanOf, validEdit, passPin, carry, bladeOf, gripSwings } = lib
const { body, source, edit } = fixture(lib)
const note = noteOf(body, inHand(body, 'left'), 35)
note.drawn = [[3, 12], [17, 35]]
const time = [{ time: 0, source: 0 }, { time: 2 * edit.duration, source: edit.duration }]
const remapped = withClock(edit, time)
const track = gripTrack(body, compileEdit(body, source, remapped), () => note)
assert.deepEqual(track.note.drawn, [[5, 24], [33, 70]])
assert.equal(track.at(28 / 60), undefined)
assert.equal(track.at(60 / 60).hand, 'left')
assert.equal(track.at(60 / 60).drawn(60), true)
const motion = evaluateEdited(body, source, remapped).motion
const kept = openMotion(fileOf(bakeOf(motion, body), { ...privateNotes, sword: track.note }))
assert.deepEqual(kept.notes.sword, track.note)
assert.deepEqual(gripSwings(body, { ...motion, hits: [20, 28, 60] }, track).map(([a, b]) => [a >= 5 && b <= 24, a >= 33 && b <= 70]), [[true, false], [false, true]])

const clocks = { ...edit, grips: [{ hand: 'away', time: 0 }, { hand: 'left', time: 0.5 }] }
const trimmed = withClock(clocks, [{ time: 0, source: 0.25 }, { time: 1, source: 1.25 }], t => t - 0.25)
assert.deepEqual(trimmed.grips, [{ hand: 'away', time: 0 }, { hand: 'left', time: 0.25 }])
assert.equal(gripTrack(body, compileEdit(body, source, trimmed), () => note).at(0), undefined)
const turn = [0, 0, 0, 1]
const hand = { ...edit, grips: [{ hand: 'left', time: 0 }, { hand: 'left', time: 0.5, turn }] }
assert.equal(gripTrack(body, compileEdit(body, source, hand), () => note).note, undefined, 'different sockets are not one sword note')

const incoming = { ...of(lib, body, 'walk-1'), sword: 'right' }
const mix = { ...newLayer('swing', 'Incoming sword', spanOf(edit)), from: { clip: 'walk-1', hash: 'a'.repeat(16) }, start: 0.25, fade: 0.1, fadeOut: 0 }
const over = (l) => gripTrack(body, compileEdit(body, source, { ...edit, layers: [l] }, () => incoming), () => undefined)
assert.equal(over({ ...mix, mask: ['rightHand'] }).first, undefined)
assert.equal(over({ ...mix, root: 'align', join: true }).at(0.5).hand, 'right')

let worst = 0
for (const shape of Object.keys(lib.BODIES)) {
  const { body, source, edit } = fixture(lib, 'stand-1', shape)
  const from = inHand(body, 'right'), to = inHand(body, 'left')
  const i = 20, tick = i / 60, program = compileEdit(body, source, edit)
  assert.throws(() => passPin(body, program.pose(0), program.distanceAt(0), from, to, 0, program.end, 'bad'))
  const shoulder = program.pose(i).at.get('rightUpperArm')
  edit.pins.push({ id: 'give', bone: 'rightHand', start: 0, end: spanOf(edit), space: 'world', fade: 0,
    tip: [0, 0, 0], target: [0, shoulder.y - 0.2 * body.k, 0.27 * body.k], turn: [0, 0, 0, 1] })
  edit.grips = [{ hand: 'right', time: 0 }]
  const lead = compileEdit(body, source, edit).pose(i)
  const transfer = passPin(body, lead, program.distanceAt(tick), from, to, i, program.end, 'pass-test')
  edit.grips.push({ hand: 'left', time: tick, catchPin: transfer.id })
  edit.pins.push(transfer)
  assert.ok(validEdit(edit))
  const passed = compileEdit(body, source, edit), results = []
  const result = passed.pose(i, results)
  assert.ok(results.every((v) => v.mm < 0.01 && v.degrees < 0.01), JSON.stringify([shape, results]))
  const prev = bladeOf(from, [carry(body, lead)])[0], next = bladeOf(to, [carry(body, result)])[0]
  for (const end of ['guard', 'tip', 'edge']) worst = Math.max(worst, prev[end].distanceTo(next[end]))
  assert.ok(worst < 1e-5, shape + ' ' + worst)
  const moved = gripTrack(body, passed, () => undefined)
  assert.equal(moved.note, undefined)
  assert.equal(moved.at(tick - 1 / 60).hand, 'right')
  assert.equal(moved.at(tick).hand, 'left')
  assert.deepEqual(edit.grips[1].catchPin, transfer.id)
}
console.log('[motion-grips] visibility, retimed file, gated hits, joins and handover on five bodies. Maximum socket error', (1000 * worst).toFixed(5), 'mm')
