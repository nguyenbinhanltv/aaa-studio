import assert from 'node:assert/strict'
import { fingerprint } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library()
const { body, source, edit } = fixture(lib)
const tick = lib.tickAt
const range = { start: 18 / 30, end: 28 / 30, fade: 0 }
assert.deepEqual([tick(range.start), tick(range.end)], [36, 56])
const original = fingerprint(lib, body, 'source', source)
assert.equal(lib.evaluateEdited(body, source, edit).motion, source)
assert.throws(() => lib.compileEdit(body, source, { ...edit, rig: '0123456701234567' }))
const pins = lib.ENDS.map((bone, i) => lib.pinAt(body, source.frames[36], lib.travel(source, range.start), bone, range, 'pin-' + i))
assert.ok(pins[0].tip[1] < -0.01, 'the sole, not the ankle')
for (const bad of [{ end: range.start }, { target: [0, NaN, 0] }, { turn: [0, 0, 0, 0] }, { bone: 'hips' }, { space: 'prop' }]) {
  assert.equal(lib.validEdit({ ...edit, pins: [{ ...pins[0], ...bad }] }), false, JSON.stringify(bad))
}
assert.equal(lib.validEdit({ ...edit, pins: [pins[0], { ...pins[0], id: 'other' }] }), false)
assert.equal(lib.validEdit({ ...edit, unknown: {} }), false)
// Converting a pin in a translated shot preserves its goal, angle, elbow or knee pole and contact,
// even when an impossible goal and the solved end point are very different.
const at = source.frames[36], motionStep = new lib.T.Vector3(0.34, 0, -1.7)
const prop = lib.propOf(body, { time: 0, hand: 'right' })
for (const pin of [pins[0], pins[2]]) {
  const first = { ...pin, target: [2, -1.4, 5], pole: [0.57, 0.42, -2.8] }
  const wanted = lib.targetOf(body, at, first, motionStep)
  let current = first
  for (const space of ['hips', 'prop', 'world']) {
    current = lib.rebasePin(body, at, current, space, motionStep, prop)
    const goal = lib.targetOf(body, at, current, motionStep, prop)
    assert.ok(goal.target.distanceTo(wanted.target) < 1e-8)
    assert.ok(goal.pole.distanceTo(wanted.pole) < 1e-8)
    assert.ok(goal.turn.angleTo(wanted.turn) < 1e-6)
    assert.deepEqual(current.tip, first.tip)
  }
  assert.throws(() => lib.rebasePin(body, at, first, 'prop', motionStep))
}
const layer = lib.newLayer('hips', 'Hips', lib.spanOf(edit))
layer.mode = 'add'
Object.assign(layer, range)
layer.keys.push({ bone: 'hips', time: range.start, curve: 'hold', move: [0, -0.025, 0], turn: [0, 0, 0, 1] })
edit.layers = [layer]
edit.pins = pins
const { motion, residuals } = lib.evaluateEdited(body, source, edit)
assert.equal(residuals.length, 4 * 20)
assert.deepEqual([residuals[0].frame, residuals.at(-1).frame], [36, 55])
// A rotation over the limit must not be hidden by a larger position error that still passes.
const small = { ...residuals[0], mm: 1.9, degrees: null }, twisted = { ...small, frame: 38, mm: 0.01, degrees: 0.51 }
const ranked = lib.worstLocks([small, twisted, { ...twisted, weight: 0.2, mm: 100 }, { ...small, id: 'other' }])
assert.equal(ranked.worst, twisted)
assert.equal(ranked.byPin.get(small.id), twisted)
assert.equal(ranked.byPin.size, 2)
assert.equal(lib.pinError({ ...small, mm: 2, degrees: 0.5 }), 1)
assert.equal(lib.worstLocks([]).worst, undefined)
assert.equal(motion.frames[35], source.frames[35])
assert.equal(motion.frames[56], source.frames[56])
for (const r of residuals) {
  if (r.reach === 'within') assert.ok(r.mm <= 2 && r.degrees <= 0.5, JSON.stringify(r))
  assert.ok(Number.isFinite(r.mm))
}
assert.ok(residuals.filter((r) => r.reach === 'within' && r.bone === 'leftFoot').length >= 15)
assert.deepEqual(fingerprint(lib, body, 'source', source), original)
const one = lib.compileEdit(body, source, { ...edit, pins: [pins[0]] })
const two = lib.compileEdit(body, source, { ...edit, pins: [pins[0], pins[3]] })
assert.deepEqual(one.pose(40).at.get('leftFoot'), two.pose(40).at.get('leftFoot'))
const faded = { ...pins[0], fade: 3 / 60 }
assert.deepEqual([36, 39, 53, 56].map((i) => Math.round(lib.weightAt(faded, i / 60))), [0, 1, 1, 0])

// Splitting in either ramp, at the plateau and again on the right must preserve every sample.
for (const original of [faded, { ...faded, fade: 12 / 60 }, { ...pins[0], outside: [0.13, 0.07] }]) {
  for (const cut of [37, 46, 53]) {
    const mid = cut / 60
    const head = lib.pinSection(original, original.start, mid)
    const tail = lib.pinSection(original, mid, original.end, 'second')
    const parts = [head, lib.pinSection(tail, mid, 54 / 60), lib.pinSection(tail, 54 / 60, original.end, 'third')]
    assert.ok(lib.validEdit({ ...edit, pins: parts }))
    for (let i = 48; i < 132; i++) {
      const t = i / 120, selected = lib.lockAt(parts, original.bone, t)
      const wanted = lib.weightAt(original, t)
      assert.ok(Math.abs((selected ? lib.weightAt(selected, t) : 0) - wanted) < 1e-8, 'jump on split ' + i)
    }
  }
}
for (const bad of [[1], [-1, 0], [0, Infinity], [1, 2, 3]]) assert.equal(lib.validEdit({ ...edit, pins: [{ ...faded, inset: bad }] }), false)
assert.equal(lib.validEdit({ ...edit, pins: [{ ...pins[0], inset: [1, 0], outside: [1, 1] }] }), false)

// Unequal links. The annulus is [0.1, 0.5]. Coincident goals must also remain finite.
for (const [d, reach, error] of [[0.02, 'near', 80], [0, 'near', 100], [0.35, 'within', 0], [0.5, 'within', 0], [0.7, 'far', 200]]) {
  const altered = { ...body, offset: new Map(body.offset) }
  altered.offset.set('leftLowerArm', new lib.T.Vector3(0.3, 0, 0))
  altered.offset.set('leftHand', new lib.T.Vector3(0.2, 0, 0))
  const on = new lib.Standing(altered)
  on.at.set('hips', new lib.T.Vector3())
  for (const bone of body.at.keys()) on.set(bone, new lib.T.Quaternion())
  const at = on.at.get('leftUpperArm')
  const pin = { ...pins[2], target: [at.x + d, at.y, at.z], pole: [at.x, at.y, at.z + 0.4] }
  const r = lib.solvePin(on, pin, new lib.T.Vector3(), 15, 1)
  assert.equal(r.reach, reach)
  assert.ok(Math.abs(r.mm - error) < 0.1, JSON.stringify(r))
  assert.ok([...on.turn.values()].every((q) => Math.abs(q.length() - 1) < 1e-6))
  if (d === 0.35) assert.ok(on.at.get('leftLowerArm').z > at.z)
}
const loop = fixture(lib, 'walk-1')
const p = lib.pinAt(loop.body, loop.source.frames[3], lib.travel(loop.source, 3 / 60), 'leftFoot', { start: 0, end: 5 / 60, fade: 0 }, 'loop')
loop.edit.pins.push(p)
const walk = lib.evaluateEdited(loop.body, loop.source, loop.edit)
assert.equal(walk.motion.frames[0], walk.motion.frames.at(-1))
assert.equal(walk.residuals.length, 5)
for (const r of walk.residuals) assert.ok(Math.abs(r.goal[2] - p.target[2]) < 1e-8)

const program = lib.compileEdit(body, source, edit), times = []
for (let i = 0; i < 1200; i++) {
  const start = performance.now()
  program.pose(36 + i % 20)
  if (i >= 200) times.push(performance.now() - start)
}
times.sort((a, b) => a - b)
console.log('[motion-pins] four pins, FK and readback p95', times[949].toFixed(3), 'ms, max reachable residual', Math.max(...residuals.filter((r) => r.reach === 'within').map((r) => r.mm)).toFixed(4), 'mm')
