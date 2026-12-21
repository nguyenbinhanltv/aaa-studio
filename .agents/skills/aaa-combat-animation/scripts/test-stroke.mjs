// Checks for stroke.mjs on tip paths whose timing is known by construction.
//   node .agents/skills/aaa-combat-animation/scripts/test-stroke.mjs
import assert from 'node:assert/strict'
import { speeds, stroke, peaks } from './stroke.mjs'

const fps = 60
// A tip that rests, travels one metre along x with the given easing over `swing` frames, rests.
function path(ease, { rest = 10, swing = 20, tail = 10, root = () => [0, 0, 0] } = {}) {
  const rows = []
  for (let f = 0; f <= rest + swing + tail; f++) {
    const u = Math.min(Math.max((f - rest) / swing, 0), 1)
    rows.push({ frame: f, tip: [ease(u), 1, 0], root: root(f) })
  }
  return rows
}
const eases = {
  even: (u) => u,
  'slow start': (u) => u * u * u,
  'slow end': (u) => 1 - (1 - u) ** 3,
  'slow both ends': (u) => u * u * u * (u * (6 * u - 15) + 10),
}
for (const [label, ease] of Object.entries(eases)) {
  const d = stroke({ fps, rows: path(ease), from: 8, to: 32 })
  assert.equal(d.spacing, label, `${label} read as ${d.spacing}`)
  assert.ok(Math.abs(d.travel - 1) < 0.06, `${label} travel ${d.travel}`)
  assert.ok(!d.open)
}

// The hold before a release is counted in frames, and a stroke without one reports none.
const held = stroke({ fps, rows: path(eases['slow end'], { rest: 14 }), from: 10, to: 40 })
assert.ok(held.holdBefore >= 12 && held.holdBefore <= 14, 'hold of ' + held.holdBefore)
assert.ok(held.attack <= 3 && held.follow >= 12, 'a slow end peaks early and brakes long')
const late = stroke({ fps, rows: path(eases['slow start']), from: 8, to: 32 })
assert.ok(late.attack >= 12 && late.follow <= 3, 'a slow start peaks late and stops short')
assert.equal(late.attackMs, (late.attack * 1000) / fps)

// A drifting hold is still motion: no hold is reported when the tip creeps before the release.
const creep = path((u) => u, { rest: 0, swing: 20, tail: 10 }).map((r) => ({ ...r, frame: r.frame + 10 }))
const lead = Array.from({ length: 10 }, (_, f) => ({ frame: f, tip: [-(10 - f) * 0.01, 1, 0], root: [0, 0, 0] }))
assert.equal(stroke({ fps, rows: [...lead, ...creep], from: 8, to: 32 }).holdBefore, 0)

// Travel of the body is removed: a root that carries the tip along leaves the same reading.
const carried = path(eases.even, { root: (f) => [0, 0, f * 0.05] }).map((r) => ({ ...r, tip: [r.tip[0], 1, r.frame * 0.05] }))
assert.deepEqual(stroke({ fps, rows: carried, from: 8, to: 32 }).spacing, 'even')
assert.ok(Math.abs(stroke({ fps, rows: carried, from: 8, to: 32 }).travel - 1) < 0.06)

// A swing cut by the edge of the data is flagged, and the search range picks the stroke.
assert.ok(stroke({ fps, rows: path(eases.even, { rest: 0 }), from: 0, to: 20 }).open)
const bump = eases['slow both ends']
const two = [...path(bump, { swing: 10 }), ...path((u) => 1 - bump(u), { swing: 30 }).map((r) => ({ ...r, frame: r.frame + 31 }))]
assert.ok(stroke({ fps, rows: two, from: 8, to: 22 }).peak < 25)
assert.ok(stroke({ fps, rows: two, from: 38, to: 75 }).peak > 38)
const found = peaks({ fps, rows: two, share: 0.2 })
assert.equal(found.length, 2)
assert.ok(found[0].speed > found[1].speed, 'the short swing is the faster one')

assert.throws(() => stroke({ fps, rows: path(() => 0), from: 8, to: 32 }), /does not move/)
assert.throws(() => speeds({ fps, rows: [{ frame: 0, tip: [0, 0, 0], root: [0, 0, 0] }, { frame: 2, tip: [0, 0, 0], root: [0, 0, 0] }, { frame: 3, tip: [0, 0, 0], root: [0, 0, 0] }] }), /consecutive/)
console.log('Stroke holds, phases, spacing labels and peak search OK')
