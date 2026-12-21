// Every legal switch between HIYUKI's combat moves, measured on the baked motion data.
// The rig freezes the outgoing pose and fades it out over six frames (rig.ts); this compares that
// with inertialization and dead blending on the same frames, and lists joints that the two moves
// hold close to opposite, where a shortest-arc blend can change side.
// Rotations only: the rig's foot and grip solve, finger rules and root travel are not included.
//   node pipelines/hiyuki-combat/cancel-blend.mjs <output folder under work/>
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { decodeMotion } from '../../projects/studio-demo/content/characters/hiyuki-combat/motion.ts'
import { kit, dodges, openers, sequences, score } from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import { qdelta, transition, opposed } from '../../.agents/skills/aaa-combat-animation/scripts/blend.mjs'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const DT = 1 / 60, BLEND = 6 * DT, FRAMES = 9, HALF_LIFE = 0.05
const packed = readFileSync('projects/studio-demo/content/characters/hiyuki-combat/motion.bin.gz')
const raw = gunzipSync(packed)
const { clips } = decodeMotion(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))

const rotations = (id) => clips[id].tracks.filter((t) => t.name.endsWith('.quaternion'))
const names = rotations('G').map((t) => t.name.replace('.quaternion', ''))
for (const id in clips) assert.deepEqual(rotations(id).map((t) => t.name.replace('.quaternion', '')), names, id + ' has other joints')
const sided = (list) => list.flatMap((n) => [n + 'L', n + 'R'])
const core = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  ...sided(['shoulder', 'upper_arm', 'lower_arm', 'hand', 'upper_leg', 'lower_leg', 'foot', 'toes'])].map((n) => names.indexOf(n))
assert.ok(core.every((i) => i >= 0), 'A body joint is missing from the motion data')

// Keys sit on every 60 Hz frame, so a whole frame needs no interpolation.
const cache = new Map()
function pose(id, frame) {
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

const deg = 180 / Math.PI
const METHODS = ['hold', 'inertial', 'guarded', 'dead']
const quat = (q, i) => [q[4 * i], q[4 * i + 1], q[4 * i + 2], q[4 * i + 3]]
const size = (v) => Math.hypot(v[0], v[1], v[2])
for (const c of cases) {
  const src = (tau) => pose(c.from, c.end + tau / DT)
  const dst = (tau) => pose(c.to, tau / DT)
  const before = src(-DT)
  const rate = (a, b) => core.map((i) => qdelta(quat(b.q, i), quat(a.q, i)).map((x) => x / DT))
  const spin = rate(before, src(0))
  c.sourceRate = Math.max(...spin.map(size)) * deg // deg/s the outgoing move still has at the switch
  const r0 = core.map((i) => size(qdelta(quat(src(0).q, i), quat(dst(0).q, i))))
  c.gap = Math.max(...r0) * deg // widest body-joint gap between the two poses at the switch
  for (const method of METHODS) {
    const run = transition({ method, src, dst, T: BLEND, dt: DT, frames: FRAMES, halfLife: HALF_LIFE })
    assert.ok(run.every((p) => p.q.every(Number.isFinite)), method + ' produced a broken pose')
    const after = rate(run[0], run[1])
    const offset = run.map((p, k) => core.map((i) => qdelta(quat(p.q, i), quat(dst(k * DT).q, i))))
    let kick = 0, over = 0
    for (let k = 1; k < FRAMES; k++) {
      offset[k].forEach((o, j) => {
        kick = Math.max(kick, size(o.map((x, a) => offset[k + 1][j][a] - 2 * x + offset[k - 1][j][a])) / (DT * DT))
        over = Math.max(over, size(o) - r0[j])
      })
    }
    c[method] = {
      jump: Math.max(...after.map((w, j) => size(w.map((x, a) => x - spin[j][a])))) * deg, // deg/s
      kick: kick * deg, // deg/s^2, after the first frame
      over: over * deg, // degrees a body joint's offset grows beyond its size at the switch
    }
  }
  // All joints, fingers and baked hair included: the frozen pose against each frame it is blended with.
  c.opposed = opposed({ a: () => src(0).q, b: (k) => dst(k * DT).q, frames: 6 })
    .map((o) => ({ joint: names[o.joint], angle: o.angle * deg, frame: o.frame, flips: o.flips }))
}

const median = (v) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
const p90 = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.9)]
const fmt = (x) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2))
const cell = (v) => `${fmt(median(v))} / ${fmt(p90(v))} / ${fmt(Math.max(...v))}`
const lines = [`HIYUKI combat motion sha256 ${createHash('sha256').update(packed).digest('hex').slice(0, 12)}. ${cases.length} switches, blend ${6} frames at 60 Hz.`,
  'Each cell is median / 90th percentile / worst. Body joints only, rotations only, no foot or grip solve.', '',
  '| Switches | Rate the outgoing move still has (deg/s) | Method | Rate change across the switch (deg/s) | Peak kick afterwards (deg/s²) | Offset growth (deg) |',
  '|---|---:|---|---:|---:|---:|']
for (const kind of ['chain', 'dodge', 'guard', 'end', 'sequence', 'all']) {
  const set = cases.filter((c) => kind === 'all' || c.kind === kind)
  METHODS.forEach((method, i) => {
    lines.push(`| ${i ? '' : `${kind} (${set.length})`} | ${i ? '' : cell(set.map((c) => c.sourceRate))} | ${method} | ${['jump', 'kick', 'over'].map((k) => cell(set.map((c) => c[method][k]))).join(' | ')} |`)
  })
}
const wide = cases.filter((c) => c.opposed.length)
const flipped = wide.filter((c) => c.opposed.some((o) => o.flips))
lines.push('', `Switches with a joint at least 150 degrees from the pose it blends into: ${wide.length} of ${cases.length}. With the arc changing side inside the six frames: ${flipped.length}.`)
const byJoint = {}
for (const c of wide) for (const o of c.opposed) byJoint[o.joint] = (byJoint[o.joint] ?? 0) + 1
lines.push('Joints involved: ' + (Object.entries(byJoint).sort((a, b) => b[1] - a[1]).map(([j, n]) => `${j} ${n}`).join(', ') || 'none') + '.')
for (const c of [...wide].sort((a, b) => Math.max(...b.opposed.map((o) => o.angle)) - Math.max(...a.opposed.map((o) => o.angle))).slice(0, 12)) {
  lines.push(`- ${c.from} frame ${c.end} → ${c.to} (${c.kind}): ` + c.opposed.map((o) => `${o.joint} ${o.angle.toFixed(0)}° at frame ${o.frame}${o.flips ? ', changes side' : ''}`).join('; '))
}
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'cancel-blend.json'), JSON.stringify({ blend: BLEND, halfLife: HALF_LIFE, cases }))
writeFileSync(join(folder, 'cancel-blend.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
