import assert from 'node:assert/strict'
import { fixture, library } from './lib/edits.mjs'

const lib = await library('interchange')
const { edit, body, source } = fixture(lib)
const doc = { format: 'neko-animation', version: 1, active: 'a', clips: [
  { id: 'a', fps: 90, length: 90, tracks: { 'Spine|q': [] },
    pins: [{ limb:'left-foot', start: 13, end: 37, pos: [10,4,0], rot: [0,0,0,1], lockRot: true, ease: 2 }] },
] }
const pair = lib.nekoPins(doc, edit, 0.01, () => 'a1')
assert.equal(pair.tracks, 1)
assert.deepEqual(pair.next.pins[0], { id:'a1', bone:'leftFoot', start:13/90, end:37/90, target:[0.1,0.04,0], tip:[0,0,0], space:'world', turn:[0,0,0,1], fade:0, outside:[2/90,2/90] })
assert.equal(edit.pins.length, 0)
assert.throws(() => lib.nekoPins({ ...doc, version: 2 }, edit, 1, () => 'b'))
assert.throws(() => lib.nekoPins(doc, pair.next, 1, () => 'c'))
// Neko v1 eases OUTSIDE [start,end). In particular an eased pin is fully weighted
// at the first and last integer frames of that interval, even for a three-frame pin.
const pin = pair.next.pins[0]
for (const [frame, weight] of [[11,0], [12,0.5], [13,1], [14,1], [36,1], [37,1], [38,0.5], [39,0]]) {
  assert(Math.abs(lib.weightAt(pin,frame/90) - weight) < 1e-10, 'bad ease at ' + frame)
}
const locked = lib.evaluateEdited(body,source,pair.next).residuals
assert.equal(locked[0].frame, 8)
assert(Math.abs(locked[0].weight - 0.5) < 1e-10)
assert.equal(locked.at(-1).frame,25)
assert(locked.slice(1,-1).every(sample => sample.weight === 1))
assert.equal(lib.firstTick(14/90),10)
assert.equal(lib.firstTick(36/60),36)
const neighbor = { ...pin, id:'a2', start:39/90, end:65/90, outside:[4/90,0] }
assert(lib.validEdit({ ...pair.next,pins:[pin,neighbor] }))
assert.equal(lib.lockAt([pin,neighbor], pin.bone, 36/90), pin)
assert.equal(lib.lockAt([pin,neighbor], pin.bone, 38/90), neighbor)
assert.equal(lib.lockAt([pin,neighbor], pin.bone, 40/90), neighbor)
assert.equal(lib.lockAt([pin,neighbor], pin.bone, 65/90), undefined)
const errors = [{fade:1/90}, {outside:[1]}, {outside:[0,-1]}, {outside:[0,NaN]}, {outside:[0,700]}]
for (const bad of errors) assert.equal(lib.validEdit({ ...pair.next, pins:[{ ...pin,...bad }] }), false)
const at30 = { ...doc, clips:[{ ...doc.clips[0], fps:30, length:30,
  pins:[{...doc.clips[0].pins[0],start:4,end:6,ease:2}] }] }
const p30 = lib.nekoPins(at30,edit,1,() => 'a30').next
const changed = lib.withClock(p30,[{time:0,source:0},{time:edit.duration*2,source:edit.duration}],t=>t*2)
assert(Math.abs(changed.pins[0].outside[0] - 4/30) < 1e-7)
assert.equal(changed.pins[0].start,8/30)
assert.equal(changed.pins[0].end,12/30)
const tooShort = { ...doc, clips:[{ ...doc.clips[0], fps:240, pins:[{...doc.clips[0].pins[0],start:1,end:2}] }] }
assert.throws(() => lib.nekoPins(tooShort,edit,1,() => 'subframe'))
const event = { name: 'step', time: 0.585 }
const spine = { skeleton:{spine:'4.1.24'}, ...lib.eventFragment('march',[event]) }
const [{ frame, time, action }] = lib.spineEvents(spine)
assert.deepEqual([time, action, frame],[0.585,'march',35])
assert.throws(() => lib.spineEvents({ ...spine, skeleton: { spine: '4.10' } }))
console.log('[interchange] Neko v1 pin timing and units, Spine 4.1 event timestamps')
