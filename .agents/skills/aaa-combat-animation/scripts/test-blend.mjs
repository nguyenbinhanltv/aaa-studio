// Checks for blend.mjs on synthetic one-joint motions. No model needed.
//   node .agents/skills/aaa-combat-animation/scripts/test-blend.mjs
import assert from 'node:assert/strict'
import { qexp, qangle, qdelta, hermiteDecay, guardedDecay, carry, springArea, transition, cost, opposed, spearman } from './blend.mjs'

const near = (a, b, tol, label) => assert.ok(Math.abs(a - b) <= tol, `${label}: ${a} vs ${b}`)

// Quaternion log and exp are inverse on the shortest arc, including the negated quaternion.
const v = [0.3, -0.2, 0.5]
qdelta(qexp(v), [0, 0, 0, 1]).forEach((x, k) => near(x, v[k], 1e-12, 'log exp'))
qdelta(qexp(v).map((x) => -x), [0, 0, 0, 1]).forEach((x, k) => near(x, v[k], 1e-12, 'double cover'))

// Hermite decay starts at the offset with the given rate and ends at rest.
const T = 0.2, h = 1e-6
near(hermiteDecay(0.4, -1.5, 0, T), 0.4, 0, 'start')
near((hermiteDecay(0.4, -1.5, h, T) - 0.4) / h, -1.5, 1e-4, 'start rate')
near(hermiteDecay(0.4, -1.5, T, T), 0, 0, 'end')
near(hermiteDecay(0.4, -1.5, T - h, T) / h, 0, 1e-4, 'end rate')
// A known failure this prototype has: an outward rate makes the offset grow before it decays.
assert.ok(hermiteDecay(0.1, 3, 0.05, T) > 0.1, 'no overshoot guard')

// A decaying velocity carries a bounded distance.
near(carry(1e9, 0.1), 0.1 / Math.LN2, 1e-9, 'carry limit')

// The closed-form area agrees with a numeric integral, with and without a zero crossing.
function numeric(x, vel, halfLife) {
  const y = (2 * Math.LN2) / halfLife
  let sum = 0
  const step = 1e-5
  for (let t = step / 2; t < 3; t += step) sum += Math.abs(Math.exp(-y * t) * (x + (vel + x * y) * t)) * step
  return sum
}
for (const [x, vel] of [[0.3, 0], [0.3, 2], [0.3, -20], [-0.2, 9], [0, 1.5], [0.1, -0.1 * (2 * Math.LN2) / 0.1]]) {
  near(springArea(x, vel, 0.1), numeric(x, vel, 0.1), 1e-5, `area ${x},${vel}`)
}

// One joint spinning about Y at a constant rate, then a different rest pose, root moving in z.
const spin = 2 // rad/s
const src = (tau) => ({ q: Float64Array.from(qexp([0, spin * tau, 0])), p: [0, 1, 1.3 * tau] })
const rest = Float64Array.from(qexp([0.5, 0, 0]))
const dst = () => ({ q: rest, p: [0, 0.9, 0] })
const dt = 1 / 60, frames = 24
for (const method of ['hold', 'crossfade', 'inertial', 'guarded', 'dead']) {
  const run = transition({ method, src, dst, T, dt, frames })
  // Every method shows the source pose at the switch and the destination once the blend ends.
  near(qangle([...run[0].q], [...src(0).q]), 0, 1e-12, `${method} start pose`)
  near(run[0].p[1], 1, 1e-12, `${method} start height`)
  near(qangle([...run[frames].q], [...rest]), 0, 1e-9, `${method} end pose`)
  near(run[frames].p[1], 0.9, 1e-9, `${method} end height`)
  // Travel slows from the source speed to rest without reversing.
  for (let f = 1; f <= frames; f++) assert.ok(run[f].p[2] >= run[f - 1].p[2] - 1e-12, `${method} travel reverses`)
  // A frozen source carries no travel of its own; the other methods coast to a stop.
  if (method === 'hold') near(run[frames].p[2], 0, 1e-12, 'hold travel')
  else assert.ok(run[frames].p[2] > 0 && run[frames].p[2] < 1.3 * T, `${method} travel bounded`)
}
// Inertialization and dead blending keep the source rate at the switch; a plain blend of two
// playing clips with smoothstep weight also does.
for (const method of ['crossfade', 'inertial', 'dead']) {
  const fine = transition({ method, src, dst, T, dt: 1e-4, frames: 1 })
  near(qangle([...fine[1].q], [...src(0).q]) / 1e-4, spin, 0.05, `${method} keeps source rate`)
}
// The guarded quintic: ends at rest, keeps an inward rate, and never grows or changes sign for
// any mix of offset and rate, including the rates that make the cubic overshoot.
near(guardedDecay(0.3, -1, 0, 0.2), 0.3, 1e-12, 'guarded start')
near((guardedDecay(0.3, -1, 1e-6, 0.2) - 0.3) / 1e-6, -1, 1e-4, 'guarded keeps an inward rate')
near((guardedDecay(0.3, 2, 1e-6, 0.2) - 0.3) / 1e-6, 0, 1e-3, 'guarded drops an outward rate')
for (const x0 of [-0.8, -0.05, 0, 0.02, 0.5, 2]) {
  for (const v0 of [-200, -20, -3, -0.4, 0, 0.4, 3, 20, 200]) {
    for (const span of [0.1, 0.2, 0.5]) {
      let last = Math.abs(x0)
      for (let k = 1; k <= 400; k++) {
        const x = guardedDecay(x0, v0, (k / 400) * span, span)
        assert.ok(Math.abs(x) <= last + 1e-12 && x * x0 >= -1e-15, `guarded grows or crosses at ${x0}, ${v0}, ${span}`)
        last = Math.abs(x)
      }
      near(guardedDecay(x0, v0, span * (1 - 1e-7), span), 0, 1e-6, 'guarded end')
    }
  }
}
assert.ok(Math.abs(hermiteDecay(0.02, 3, 0.03, 0.2)) > 0.02, 'the cubic overshoots where the guard holds')

// A frozen source drops its rate at once: the joint stops, which is the pop to measure.
const held = transition({ method: 'hold', src, dst, T, dt: 1e-4, frames: 1 })
near(qangle([...held[1].q], [...src(0).q]) / 1e-4, 0, 0.05, 'hold loses source rate')
// Identical clips need no correction in any method.
for (const method of ['hold', 'crossfade', 'inertial', 'guarded', 'dead']) {
  const same = transition({ method, src: dst, dst, T, dt, frames })
  for (const pose of same) near(qangle([...pose.q], [...rest]), 0, 1e-12, `${method} identity`)
}

// Cost is zero for identical clips and grows with the pose offset.
near(cost({ src: dst, dst, dt, joints: [0] }), 0, 1e-12, 'zero cost')
const small = () => ({ q: Float64Array.from(qexp([0.6, 0, 0])), p: [0, 0.9, 0] })
const large = () => ({ q: Float64Array.from(qexp([1.2, 0, 0])), p: [0, 0.9, 0] })
assert.ok(cost({ src: large, dst, dt, joints: [0] }) > cost({ src: small, dst, dt, joints: [0] }))

// A destination that swings through opposite of a frozen source: the shortest arc changes side
// and the shown joint jumps; keeping the side removes the jump.
const turned = (k) => ({ q: Float64Array.from(qexp([0, (160 + 5 * k) * Math.PI / 180, 0])), p: [0, 0, 0] })
const unturned = { q: Float64Array.from(qexp([0, 0, 0])), p: [0, 0, 0] }
const step = (steady) => {
  const run = transition({ method: 'hold', src: () => unturned, dst: (tau) => turned(Math.max(0, Math.round(tau / dt))), T: 16 * dt, dt, frames: 8, steady })
  return Math.max(...run.slice(1).map((p, k) => qangle([...p.q], [...run[k].q])))
}
assert.ok(step(false) > 1, 'shortest arc jumps when the gap passes opposite')
assert.ok(step(true) < 0.5, 'keeping the side removes the jump')

// Two joints: one stays 60 degrees from its partner, one sweeps through opposite.
const still = Float64Array.from([...qexp([0, 0, 0]), ...qexp([0, 0, 0])])
const sweep = (k) => Float64Array.from([...qexp([1.047, 0, 0]), ...qexp([0, (170 + 4 * k) * Math.PI / 180, 0])])
const found = opposed({ a: sweep, b: () => still, frames: 5 })
assert.equal(found.length, 1)
assert.equal(found[0].joint, 1)
assert.ok(found[0].flips && found[0].angle > 3.1, 'passes opposite')
const wide = opposed({ a: () => Float64Array.from([...qexp([0, 2.8, 0])]), b: () => Float64Array.from(qexp([0, 0, 0])), frames: 5 })
assert.ok(wide.length === 1 && !wide[0].flips, 'wide but steady')
assert.equal(opposed({ a: () => still, b: () => still, frames: 5 }).length, 0)

near(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1, 1e-12, 'rank up')
near(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1, 1e-12, 'rank down')
assert.equal(spearman([1, 1, 1], [1, 2, 3]), null)
console.log('Blend methods, opposite-arc check, transition cost and rank correlation OK')
