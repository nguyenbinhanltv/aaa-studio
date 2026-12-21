// Checks for blend.mjs on synthetic one-joint motions. No model needed.
//   node pipelines/hiyuki-iai/blend-test.mjs
import assert from 'node:assert/strict'
import { qexp, qangle, qdelta, hermiteDecay, carry, springArea, transition, cost, spearman } from './blend.mjs'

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
for (const method of ['crossfade', 'inertial', 'dead']) {
  const run = transition({ method, src, dst, T, dt, frames })
  // Every method shows the source pose at the switch and the destination once the blend ends.
  near(qangle([...run[0].q], [...src(0).q]), 0, 1e-12, `${method} start pose`)
  near(run[0].p[1], 1, 1e-12, `${method} start height`)
  near(qangle([...run[frames].q], [...rest]), 0, 1e-9, `${method} end pose`)
  near(run[frames].p[1], 0.9, 1e-9, `${method} end height`)
  // Travel slows from the source speed to rest without reversing.
  for (let f = 1; f <= frames; f++) assert.ok(run[f].p[2] >= run[f - 1].p[2] - 1e-12, `${method} travel reverses`)
  assert.ok(run[frames].p[2] > 0 && run[frames].p[2] < 1.3 * T, `${method} travel bounded`)
}
// Inertialization and dead blending keep the source rate at the switch; a plain blend of two
// playing clips with smoothstep weight also does.
for (const method of ['crossfade', 'inertial', 'dead']) {
  const fine = transition({ method, src, dst, T, dt: 1e-4, frames: 1 })
  near(qangle([...fine[1].q], [...src(0).q]) / 1e-4, spin, 0.05, `${method} keeps source rate`)
}
// Identical clips need no correction in any method.
for (const method of ['crossfade', 'inertial', 'dead']) {
  const same = transition({ method, src: dst, dst, T, dt, frames })
  for (const pose of same) near(qangle([...pose.q], [...rest]), 0, 1e-12, `${method} identity`)
}

// Cost is zero for identical clips and grows with the pose offset.
near(cost({ src: dst, dst, dt, joints: [0] }), 0, 1e-12, 'zero cost')
const small = () => ({ q: Float64Array.from(qexp([0.6, 0, 0])), p: [0, 0.9, 0] })
const large = () => ({ q: Float64Array.from(qexp([1.2, 0, 0])), p: [0, 0.9, 0] })
assert.ok(cost({ src: large, dst, dt, joints: [0] }) > cost({ src: small, dst, dt, joints: [0] }))

near(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1, 1e-12, 'rank up')
near(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1, 1e-12, 'rank down')
assert.equal(spearman([1, 1, 1], [1, 2, 3]), null)
console.log('Blend methods, transition cost and rank correlation OK')
