// Compare two checkouts on one machine. The report holds hashes only, never a character or project.
// node tests/motion-baseline.mjs --write work/logs/motions.json
// node tests/motion-baseline.mjs --compare work/logs/motions.json
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { animation, fingerprint, of } from './lib/animation.mjs'

const lib = await animation('gate/set')
const { BODIES, SHELVES, dressed, SWORD_SET } = lib
const body = dressed(BODIES.figure())
const walk = of(lib, body, 'walk-1')
for (const [fps, arms] of [[30, 45], [60, 0], [90, 20]]) {
  const { root, clip } = lib.foreign(walk, body, { names: 'vrm', fps, arms })
  // Keep the same end points, move every other key a fraction of a frame.
  for (const { times } of clip.tracks) for (let i = 1; i < times.length - 1; i += 2) times[i] += 0.35 / fps
  const recorded = lib.recordedOf(lib.sourceOf(root), clip)
  assert.ok(!recorded.refused, recorded.refused)
  assert.ok(Math.abs(recorded.frames.length - walk.frames.length) <= 1)
}
const { presses, hits } = JSON.parse(readFileSync('packages/animation/shelf/sword-set.json'))
const { motion } = lib.chainOf(SWORD_SET, body, (id) => of(lib, body, id), presses)
assert.deepEqual(motion.hits, hits)
const trace = (motion) => fingerprint(lib, body, 'chain', motion)
const before = trace(motion)
for (const changed of [[hits[0] + 1, ...hits.slice(1)], [...hits, hits[0]]]) {
  const after = trace({ ...motion, hits: changed })
  assert.notEqual(before.events, after.events)
  assert.equal(before.tracks, after.tracks)
}
const [flag, file] = process.argv.slice(2)
if (flag) {
  assert.ok(['--write', '--compare'].includes(flag) && file)
  const all = { chain: before }
  for (const { id } of Object.values(SHELVES).flat()) all[id] = fingerprint(lib, body, id, of(lib, body, id))
  if (flag === '--write') writeFileSync(file, JSON.stringify(all, null, 2) + '\n', { flag: 'wx' })
  else assert.deepEqual(all, JSON.parse(readFileSync(file)))
  console.log('[motion-baseline]', Object.keys(all).length, 'motion fingerprints', flag)
}
console.log('[motion-baseline] irregular timestamps at 30/60/90 Hz, shifted and duplicated hit detected')
