import assert from 'node:assert/strict'
import { zipOf } from './lib/kit-zip.mjs'
import { unzip, zipMember } from '../packages/avatar/archive.mjs'
import { fixture, library } from './lib/edits.mjs'

const lib = await library('interchange')
const { edit, body, source } = fixture(lib)
const doc = { format: 'neko-animation', version: 1, active: 'a', clips: [
  { id: 'a', fps: 90, length: 90, tracks: { 'Spine|q': [] },
    pins: [{ limb:'left-foot', start: 13, end: 37, pos: [10,4,0], rot: [0,0,0,1], lockRot: true, ease: 2 }] },
] }
// A .nekoanim contains its model and may have pictures under names like "props/picture:...".
const entry = { name: 'project.json', data: Buffer.from(JSON.stringify(doc)), deflate: true }
const file = (...entries) => new Blob([zipOf(entries)])
const read = (blob, max = 4_000_000) => zipMember(blob, entry.name, max)
const model = Buffer.alloc(5_000_000)
const slices = []
class Monitored extends Blob {
  slice(from, to) { slices.push([from, to]); return super.slice(from, to) }
  async arrayBuffer() { throw Error('The reader must not copy the whole project') }
}
const pack = new Monitored([zipOf([entry, { name: 'model.bin', data: model }, { name: 'props/picture:01', data: Buffer.from('ref') }])])
const decoded = JSON.parse(new TextDecoder().decode(await read(pack)))
assert.deepEqual(decoded, doc)
assert.ok(slices.reduce((sum, [a, b]) => sum + b - a, 0) < 70000)
assert.deepEqual(JSON.parse(new TextDecoder().decode(await read(file({ ...entry, deflate: false })))), doc)
await assert.rejects(read(pack, entry.data.length - 1))
await assert.rejects(read(file({ ...entry, size: 8 })))
await assert.rejects(read(file(entry, entry)))
await assert.rejects(read(file({ ...entry, name: 'model.bin' })))
const bad = zipOf([{ ...entry, deflate: false }])
bad[30 + entry.name.length + 1] ^= 1
await assert.rejects(read(new Blob([bad])))
bad[30] ^= 1
await assert.rejects(read(new Blob([bad])), /header/)
assert.deepEqual(Buffer.from((await unzip(zipOf([entry])))['project.json']), entry.data)
await assert.rejects(unzip(zipOf([entry, { name:'props/picture:01', data: Buffer.alloc(1) }])), 'The kit still checks every member')
const pair = lib.nekoPins(decoded, edit, 0.01, () => 'a1')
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
// The frame selected in the editor is rounded. The event in the file still has its original time.
for (const fps of [24, 25, 30, 50, 60, 90, 120, 240]) {
  const steps = Array.from({ length: 240 }, (_, i) => ({
    name: ['hit', 'leftFoot', 'rightFoot'][i % 3], time: (i + (i % 2 ? 0.5 : 0.125)) / fps,
  }))
  steps.push({ name: 'hit', time: 0 }, { name: 'leftFoot', time: 0 }, { name: 'rightFoot', time: 600 })
  const exchange = JSON.parse(JSON.stringify(lib.eventFragment('motion', steps)))
  const events = lib.spineEvents({ skeleton: spine.skeleton, ...exchange })
  assert.deepEqual(events.map(({ name, time }) => ({ name, time })), steps.sort((a, b) => a.time - b.time))
  for (const { action, frame, time } of events) {
    assert.equal(action, 'motion')
    assert.ok(Math.abs(frame / 60 - time) <= 1 / 120 + 1e-8)
  }
}
for (const v of ['4.0', '4.2', '4.10']) assert.throws(() => lib.spineEvents({ ...spine, skeleton: { spine: v } }))
assert.equal(lib.spineEvents({ skeleton: { spine: '4.1' }, animations: { Idle: { events: [{ name: 'start' }] } } })[0].time, 0)
console.log('[interchange] Neko v1 pin timing and units, Spine 4.1 event timestamps')
