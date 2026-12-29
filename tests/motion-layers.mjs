import assert from 'node:assert/strict'
import { of } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library('seams')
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

// A second join must meet the last take, not the stationary tail of the original. Only explicit joins may overlap.
const a = fixture(lib, 'stand-1')
const walk = of(lib, a.body, 'walk-1'), wave = of(lib, a.body, 'wave-1')
const t0 = a.edit.duration, t1 = t0 + (walk.frames.length - 7) / 60, t2 = t1 + (wave.frames.length - 7) / 60
function join(id, start, end) {
  return { ...newLayer(id, id, end + 1/60), start: start - 0.1, fade: 0.1, fadeOut: 0,
    from: { clip: id, hash: 'c'.repeat(16) }, root: 'align', join: true }
}
const seq = { ...a.edit, clock: [{ time: 0, source: 0 }, { time: t0, source: t0 }, { time: t2, source: t0 }],
  layers: [join('walk-1', t0, t1), join('wave-1', t1, t2)] }
const sources = ({ clip }) => clip === 'walk-1' ? walk : { ...wave, hits: [14] }
const linked = evaluateEdited(a.body, a.source, seq, sources).motion
assert.equal(linked.loop, false)
const joins = lib.seams(seq, linked)
assert.deepEqual(joins.map(r => r.label), ['walk-1', 'wave-1'])
for (const { first, last, step, turn, speed, ankle } of joins) {
  assert.ok(first < last && last < linked.frames.length)
  assert.ok(step.at >= first && step.at <= last)
  assert.ok(step.value < 120 && turn.value < 75 && Number.isFinite(speed.value))
  assert.ok(ankle === undefined || Number.isFinite(ankle.value))
}
const loop = lib.seams(a.edit, a.source).at(-1)
assert.equal(loop.last, a.source.frames.length - 1)
assert.ok(loop.ankle && loop.ankle.value < 1)
const jumped = a.source.frames.slice()
const hips = new Map(jumped.at(-1).at)
hips.set('hips', hips.get('hips').clone().add(new T.Vector3(1, 0, 0)))
jumped[jumped.length - 1] = { ...jumped.at(-1), at: hips }
const broken = lib.seams(a.edit, { ...a.source, frames: jumped }).at(-1)
assert.equal(broken.step.at, jumped.length - 1)
assert.ok(broken.step.value > 900 && broken.speed.value > 50)
assert.deepEqual(linked.hits, [Math.round(t1 * 60) + 8])
const stride = linked.frames.slice(1).map((f, i) => f.at.get('hips').distanceTo(linked.frames[i].at.get('hips')))
assert.ok(Math.max(...stride) < 0.12, 'discontinuity ' + Math.max(...stride))
assert.ok(linked.way.at(-1)[1] > 0.2)
assert.ok(lib.localOf(a.body, linked.frames.at(-1), 'rightUpperArm').angleTo(lib.localOf(a.body, wave.frames.at(-1), 'rightUpperArm')) < 0.0001)
const later = withClock(seq, seq.clock.map((k) => ({ ...k, time: k.time * 2 })), (s) => s * 2)
assert.ok(validEdit(later))
assert.equal(later.layers.at(-1).rate, 0.5)
assert.ok(Math.abs(later.layers.at(-1).start - seq.layers.at(-1).start * 2) < 1 / 60)
console.log('[motion-layers] joined walk → wave, max root step', Math.max(...stride).toFixed(4), 'm')

// The take owning each limb supplies its contacts. A zero-weight root cannot turn a walk into an in-place, non-loop clip.
const walking = fixture(lib, 'walk-1')
const silent = { ...extra, muted: false, weight: 0, end: spanOf(walking.edit) }
const noChange = compileEdit(walking.body, walking.source, { ...walking.edit, layers: [silent] })
assert.equal(noChange.loop, walking.source.loop)
assert.equal(noChange.evaluate().next().value.motion, walking.source)
assert.deepEqual(noChange.distanceAt(0.3), lib.travel(walking.source, 0.3))
const atFrame = (spans, i) => spans.some(([s, e]) => i >= s && i <= e)
const hand = { ...silent, id: 'hand', weight: 1, mask: ['rightHand'], root: 'stay' }
const planted = { ...walking.source, free: { left: [], right: [] }, rests: { left: [], right: [{ span: [3, 12], on: 'leg' }] }, down: [[3, 12]] }
const arm = evaluateEdited(walking.body, walking.source, { ...walking.edit, layers: [hand] }, () => planted).motion
assert.deepEqual(arm.rests.right, planted.rests.right)
assert.equal(atFrame(arm.free.right, 6), false)
assert.equal(atFrame(arm.free.left, 6), true)
assert.deepEqual(arm.down, walking.source.down)
const group = { ...hand, root: 'align', mask: [] }
const changed = evaluateEdited(walking.body, walking.source, { ...walking.edit, layers: [group] }, () => planted).motion
assert.deepEqual(changed.down, planted.down)
assert.deepEqual(changed.rests.right, planted.rests.right)
const heldOne = evaluateEdited(walking.body, walking.source, { ...walking.edit, grips: [{ time: 0, hand: 'right' }] }).motion
assert.equal(atFrame(heldOne.free.left, 4), true)
assert.equal(atFrame(heldOne.free.right, 4), false)
console.log('[motion-layers] the take of each limb owns its contacts, hidden layers do not drive travel')
