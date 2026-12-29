import assert from 'node:assert/strict'
import { of } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library()
const { body, source, edit } = fixture(lib, 'wave-1')
const { T, outputAt, sourceAt, validEdit, newLayer, spanOf, compileEdit, evaluateEdited, withClock } = lib
const identity = [0, 0, 0, 1]
const layer = newLayer('main', 'Pose', spanOf(edit))
layer.keys = [
  { bone: 'head', time: 0, turn: identity, curve: 'linear' },
  { bone: 'head', time: 1, turn: [0, -0.70710678, 0, -0.70710678], curve: 'smooth' },
]
layer.face = [{ expression: 'happy', time: 0, value: 0.5, curve: 'linear' }]
edit.layers = [layer]
const program = compileEdit(body, source, edit)
assert.ok(Math.abs(lib.localOf(body, program.pose(30), 'head').angleTo(new T.Quaternion()) - Math.PI / 4) < 1e-5)
assert.equal(program.valueAt('happy', 0.5, 0), 0.5)
assert.ok(!validEdit({ ...edit, layers: [{ ...layer, keys: [layer.keys[0], layer.keys[0]] }] }))
for (const curve of lib.CURVES) {
  const w = lib.ease(0.5, curve)
  assert.ok(w >= 0 && w < 1.1)
  if (curve === 'hold') assert.equal(w, 0)
}

const clock = [{ time: 0, source: 0 }, { time: 0.5, source: 1 }, { time: 1, source: 1, ramp: true }, { time: 2, source: edit.duration }]
const held = withClock(edit, clock)
assert.ok(validEdit(held))
assert.equal(outputAt(held, 1), 0.5)
assert.equal(sourceAt(clock, 0.75), 1)
assert.equal(held.layers[0].keys[1].time, 0.5)
assert.equal(outputAt(held, edit.duration + 0.1), null)
const built = evaluateEdited(body, { ...source, hits: [60, 90] }, held).motion
assert.deepEqual(built.hits, [30, Math.round(outputAt(held, 1.5) * 60)])
assert.equal(built.frames.length, 121)
assert.deepEqual(built.frames[30].at, built.frames[60].at)
assert.ok(!validEdit({ ...edit, clock: [{ time: 0, source: 2 }, { time: 1, source: 1 }] }))

const take = of(lib, body, 'walk-1')
const extra = { ...newLayer('take', 'Take', spanOf(edit)), from: { clip: 'walk-1', hash: 'b'.repeat(16) }, mask: ['leftUpperArm'], root: 'stay' }
edit.layers.push(extra)
assert.throws(() => compileEdit(body, source, edit))
const mixed = compileEdit(body, source, edit, () => take).pose(10)
assert.ok(lib.localOf(body, mixed, 'leftUpperArm').angleTo(lib.localOf(body, take.frames[10], 'leftUpperArm')) < 1e-6)
assert.ok(mixed.at.get('rightFoot').distanceTo(source.frames[10].at.get('rightFoot')) < 1e-6)
extra.mask = []
extra.root = 'align'
assert.ok(compileEdit(body, source, edit, () => take).pose(0).at.get('hips').clone().sub(source.frames[0].at.get('hips')).setY(0).length() < 1e-6)
assert.throws(() => compileEdit(body, source, { ...edit, layers: [extra, { ...extra, id: 'twice' }] }, () => take))
extra.muted = true
edit.grips = [{ time: 0, hand: 'left', support: [0, 0, -0.1] }, { time: 0.5, hand: 'right' }, { time: 1, hand: 'away' }]
const heldBy = compileEdit(body, source, edit)
assert.equal(heldBy.gripAt(0.25).prop.hand, 'left')
assert.equal(heldBy.gripAt(0.5).prop.hand, 'right')
assert.equal(heldBy.gripAt(1).prop, undefined)
const residuals = []
heldBy.pose(2, residuals)
assert.equal(residuals[0].bone, 'rightHand')
assert.ok(Number.isFinite(residuals[0].mm))
assert.equal(validEdit({ ...edit, pins: [{ ...heldBy.gripAt(0).support, bone: 'leftHand' }] }), false)
console.log('[motion-layers] keys, masks, source alignment, clock holds, event ownership, hand-off and prop cycle')
