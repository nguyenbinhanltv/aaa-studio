import assert from 'node:assert/strict'
import { animation, of } from './lib/animation.mjs'
import { fixture } from './lib/edits.mjs'
const lib = await animation('identity', 'edit', 'evaluate', 'timing', 'playset', '../../apps/studio/editing/beats',
  '../../apps/studio/vfx/swings', '../../apps/studio/project/starts')
const { body, source, edit } = fixture(lib, 'walk-1')
const walk = lib.suggestions(body, source, {})
assert.ok(walk.some(({ kind }) => kind === 'step'))
assert.ok(walk.every(({ kind }) => kind === 'step'))
const take = Object.values(lib.SHELVES).flat().find((e) => e.is.sword && lib.timesOf(e.is).hits?.length)
assert.ok(take)
const sword = of(lib, body, take.id), hits = [...sword.hits]
const seconds = (spans) => spans.map((s) => s.map((v) => v / 60))
const clip = { swings: seconds(lib.swingsOf(body, sword)) }
const strike = lib.suggestions(body, sword, clip)
assert.deepEqual(strike.filter((s) => s.kind === 'burst').map((s) => s.frame), hits)
assert.equal(strike.filter((s) => s.kind === 'trail').length, 1)
assert.ok(strike.some((s) => s.kind === 'whoosh'))
assert.deepEqual(sword.hits, hits)
const n = 60
const samples = Array.from({ length: n }, (_, i) => ({ root: [i, 1, 0] }))
const tip = new Float32Array(samples.flatMap((s) => s.root))
const read = { samples, blades: [{ tip }], dt: 1 / 60, n, clip: {} }
assert.deepEqual(lib.swingBeats(read), [], 'root motion is not a swing')
for (let i = 0; i < n; i++) tip[3*i+2] = Math.max(0, Math.min(14, i - 10)) * 0.1
assert.equal(lib.swingBeats(read).length, 1)
assert.equal(lib.swingBeats({ ...read, clip: { hits: [0.28] } })[0].blow, 0.28)
const chain = { name: 'chain', dur: 2, parts: [{ clip: 'walk', at: 0, from: 0, to: 0.5 }, { clip: 'walk', at: 0.1, from: 1, to: 1.6 }] }
assert.deepEqual(lib.beginsOn(chain, 'walk', 12, 60), [{ frame: 12, to: 30 }, { frame: 66, to: 96 }])
assert.deepEqual(lib.beginsOn(chain, 'walk', 48, 60), [])
const seq = { ...edit, clock: [{ time: 0, source: 0 }, { time: 3, source: edit.duration }],
  layers: [{ ...lib.newLayer('layer', 'Walk', 3), from: { clip: 'walk', hash: 'b'.repeat(16) }, rate: 1, root: 'travel' }] }
const compiled = lib.compileEdit(body, source, seq, () => source)
const times = compiled.occurrences('walk', 0.2)
assert.ok(times.length > 1)
assert.equal(times[1] - times[0], source.frames.length - 1)
assert.deepEqual(compiled.occurrences(edit.source.clip, 0.2), [], 'source no longer owns this time')
console.log('[motion-cues] steps', walk.length, 'swing', take.id, 'markers', hits, 'loop occurrences', times)
