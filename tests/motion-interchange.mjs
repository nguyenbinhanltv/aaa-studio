import assert from 'node:assert/strict'
import { animation } from './lib/animation.mjs'
import { fixture } from './lib/edits.mjs'

const lib = await animation('identity','interchange','edit')
const { edit } = fixture(lib)
const doc = { format: 'neko-animation', version: 1, active: 'a', clips: [
  { id: 'a', fps: 90, length: 90, tracks: { 'Spine|q': [] },
    pins: [{ limb:'left-foot', start: 13, end: 37, pos: [10,4,0], rot: [0,0,0,1], lockRot: true, ease: 2 }] },
] }
const pair = lib.nekoPins(doc, edit, 0.01, () => 'a1')
assert.equal(pair.tracks, 1)
assert.deepEqual(pair.next.pins[0], { id:'a1', bone:'leftFoot', start:13/90, end:37/90, target:[0.1,0.04,0], tip:[0,0,0], space:'world', turn:[0,0,0,1], fade:2/90 })
assert.equal(edit.pins.length, 0)
assert.throws(() => lib.nekoPins({ ...doc, version: 2 }, edit, 1, () => 'b'))
assert.throws(() => lib.nekoPins(doc, pair.next, 1, () => 'c'))
const event = { name: 'step', time: 0.585 }
const spine = { skeleton:{spine:'4.1.24'}, ...lib.eventFragment('march',[event]) }
const [{ frame, time, action }] = lib.spineEvents(spine)
assert.deepEqual([time, action, frame],[0.585,'march',35])
assert.throws(() => lib.spineEvents({ ...spine, skeleton: { spine: '4.10' } }))
console.log('[interchange] Neko v1 pin timing and units, Spine 4.1 event timestamps')
