// HIYUKI's baked combat motion as plain poses, and every switch between moves that a player or
// an authored sequence can reach. Shared by the offline studies in this folder.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { decodeMotion } from '../../projects/studio-demo/content/characters/hiyuki-combat/motion.ts'
import { kit, dodges, openers, sequences, score } from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'

const packed = readFileSync('projects/studio-demo/content/characters/hiyuki-combat/motion.bin.gz')
const raw = gunzipSync(packed)
export const sha = createHash('sha256').update(packed).digest('hex').slice(0, 12)
export const { clips, traces } = decodeMotion(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))

const rotations = (id) => clips[id].tracks.filter((t) => t.name.endsWith('.quaternion'))
export const names = rotations('G').map((t) => t.name.replace('.quaternion', ''))
for (const id in clips) assert.deepEqual(rotations(id).map((t) => t.name.replace('.quaternion', '')), names, id + ' has other joints')
const sided = (list) => list.flatMap((n) => [n + 'L', n + 'R'])
export const core = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  ...sided(['shoulder', 'upper_arm', 'lower_arm', 'hand', 'upper_leg', 'lower_leg', 'foot', 'toes'])].map((n) => names.indexOf(n))
assert.ok(core.every((i) => i >= 0), 'A body joint is missing from the motion data')

// Keys sit on every 60 Hz frame, so a whole frame needs no interpolation.
// A pose is { q: local rotations in the order of `names`, p: [0, 0, 0] }.
const cache = new Map()
export function pose(id, frame) {
  const k = Math.min(Math.max(Math.round(frame), 0), kit[id].n)
  const key = id + ':' + k
  let p = cache.get(key)
  if (!p) {
    const q = new Float64Array(4 * names.length)
    rotations(id).forEach((t, i) => {
      const at = t.times.length > 1 ? 4 * k : 0
      const len = Math.hypot(t.values[at], t.values[at + 1], t.values[at + 2], t.values[at + 3])
      for (let a = 0; a < 4; a++) q[4 * i + a] = t.values[at + a] / len
    })
    p = { q, p: [0, 0, 0] }
    cache.set(key, p)
  }
  return p
}

// The switches a player or an authored sequence can reach: chained attacks inside their window,
// a dodge out of an attack, any opener out of guard, guard (or the draw, after sheathing) once a
// move plays to its end, and the joins the authored sequences make that manual play cannot.
export function switches() {
  const cases = []
  for (const m of Object.values(kit)) {
    for (const [to, at] of Object.entries(m.next)) for (let f = at; f <= at + 3; f++) cases.push({ kind: 'chain', from: m.id, end: f, to })
    if (m.dodge !== null) for (const to of dodges) for (let f = m.dodge; f <= m.dodge + 3; f++) cases.push({ kind: 'dodge', from: m.id, end: f, to })
    if (m.id === 'G') for (const to of openers) for (let f = 0; f <= m.n; f += 20) cases.push({ kind: 'guard', from: 'G', end: f, to })
    else cases.push({ kind: 'end', from: m.id, end: m.n, to: m.id === 'OUT' ? 'IN' : 'G' })
  }
  for (const [, ids] of sequences) {
    const parts = score(ids)
    parts.slice(0, -1).forEach((m, i) => {
      const to = parts[i + 1].id
      if (!cases.some((c) => c.from === m.id && c.end === m.end && c.to === to)) cases.push({ kind: 'sequence', from: m.id, end: m.end, to })
    })
  }
  return cases
}
