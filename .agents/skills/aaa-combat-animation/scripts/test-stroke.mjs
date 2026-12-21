// Checks for stroke.mjs on tip paths whose timing is known by construction.
//   node .agents/skills/aaa-combat-animation/scripts/test-stroke.mjs
import assert from 'node:assert/strict'
import { speeds, stroke, peaks, settle, arc } from './stroke.mjs'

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

// After the swing: a clean stop rests with no overshoot; a tip that runs 10 cm past and comes
// back reports that distance and one turn; a tip that swings straight back never rests.
const clean = settle({ fps, rows: path(eases['slow end'], { tail: 20 }), from: 8, to: 32 })
assert.ok(clean.rest !== null && clean.past < 0.01 && clean.turns === 0 && !clean.reverses, 'clean stop')
assert.ok(clean.decay.length === 6 && clean.decay.every((x, i) => x < 1 && (i === 0 || x <= clean.decay[i - 1])), 'speed falls after the peak')
const past = (u) => (u < 0.6 ? (u / 0.6) * 1.1 : 1.1 - 0.1 * eases['slow both ends']((u - 0.6) / 0.4))
const over = settle({ fps, rows: path(past, { swing: 30, tail: 20 }), from: 8, to: 42 })
assert.ok(Math.abs(over.past - 0.1) < 0.02 && over.turns === 1, `past ${over.past}, turns ${over.turns}`)
assert.equal(clean.then, 'end')
assert.ok(clean.stop.frames >= 19 && clean.stop.dead >= clean.stop.frames - 3 && clean.stop.drift < 0.03 && clean.stop.over < 0.03, `a clean stop is a hold to the end: ${JSON.stringify(clean.stop)}`)
assert.ok(over.restMs > clean.restMs)
const back = settle({ fps, rows: path((u) => Math.sin(Math.PI * u), { swing: 30, tail: 2 }), from: 8, to: 24 })
assert.ok(back.reverses && back.then === 'back' && back.stop.frames <= 2, 'swings straight back')
assert.equal(settle({ fps, rows: path(eases.even, { tail: 3 }), from: 8, to: 32 }).rest, null)

// The path: a quarter circle bends one way; an S bends both ways; a blade that pivots on a still
// hand sweeps a known angle per frame and its tip travels while the hand does not.
const circle = Array.from({ length: 21 }, (_, f) => { const a = (f / 20) * Math.PI / 2; return { frame: f, tip: [Math.cos(a), Math.sin(a), 0], base: [0.1 * Math.cos(a), 0.1 * Math.sin(a), 0], root: [0, 0, 0] } })
const round = arc({ rows: circle, start: 0, end: 20, bend: 1 })
assert.equal(round.sides, 0)
assert.ok(Math.abs(round.turn - 4.5) < 0.01 && Math.abs(round.sweep - 4.5) < 0.01, 'quarter circle in 20 steps')
assert.ok(Math.abs(round.reach - 10) < 0.01 && Math.abs(round.step - 2 * Math.sin(Math.PI / 80)) < 1e-9)
const wave = Array.from({ length: 41 }, (_, f) => ({ frame: f, tip: [f / 40, 0.2 * Math.sin((f / 40) * 2 * Math.PI), 0], root: [0, 0, 0] }))
assert.equal(arc({ rows: wave, start: 0, end: 40, bend: 1 }).sides, 1)
// A chord of the unit circle over 4.5 degrees sits 1 - cos(2.25 deg) inside it; even steps take a
// twentieth of the travel each; a step of 0.078 m on a 0.9 m blade is not long.
assert.ok(Math.abs(round.sag - (1 - Math.cos(Math.PI / 80))) < 1e-4, `sag ${round.sag}`)
assert.ok(Math.abs(round.share1 - 0.05) < 1e-6 && Math.abs(round.share2 - 0.1) < 1e-6 && round.long.length === 0)
// Keys on even frames with the odd frames half way between them: steps come in equal pairs.
const eased = (f) => { const a = (Math.PI / 2) * (f / 20) ** 2; return [Math.cos(a), Math.sin(a), 0] }
const everyFrame = Array.from({ length: 21 }, (_, f) => ({ frame: f, tip: eased(f), root: [0, 0, 0] }))
const halfRate = everyFrame.map((r) => (r.frame % 2 ? { ...r, tip: eased(r.frame - 1).map((x, k) => (x + eased(r.frame + 1)[k]) / 2) } : r))
assert.ok(arc({ rows: everyFrame, start: 0, end: 20 }).pairs < 1.5, 'keyed every frame')
assert.ok(arc({ rows: halfRate, start: 0, end: 20 }).pairs > 20, 'in-betweens of keys at half the rate')
assert.equal(arc({ rows: wave, start: 0, end: 40 }).sweep, undefined)

assert.throws(() => stroke({ fps, rows: path(() => 0), from: 8, to: 32 }), /does not move/)
assert.throws(() => speeds({ fps, rows: [{ frame: 0, tip: [0, 0, 0], root: [0, 0, 0] }, { frame: 2, tip: [0, 0, 0], root: [0, 0, 0] }, { frame: 3, tip: [0, 0, 0], root: [0, 0, 0] }] }), /consecutive/)
console.log('Stroke holds, phases, spacing labels, peak search, settle and arc OK')
