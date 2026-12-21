// Ways to switch from one clip to another, as pure math, with the measurements that compare them.
// No renderer and no three.js here, so the same functions run in tests and in a study.
// See references/continuity.md section 5.
//
// A pose is {q: Float64Array(4n) local rotations [x,y,z,w], p: [x,y,z] root-bone position in metres}.
// `src(tau)` and `dst(tau)` return poses, tau in seconds from the switch (src accepts tau < 0).
// Horizontal root travel (x and z) is blended as velocity in every method, the way a runtime that
// owns travel would do it, so the methods differ only in pose and root height.

export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]]

// Rotation vector (axis times angle in radians) of the shortest arc.
export function qlog(q) {
  let [x, y, z, w] = q
  if (w < 0) { x = -x; y = -y; z = -z; w = -w }
  const s = Math.hypot(x, y, z)
  if (s < 1e-12) return [2 * x, 2 * y, 2 * z]
  const k = (2 * Math.atan2(s, w)) / s
  return [x * k, y * k, z * k]
}
export function qexp(v) {
  const a = Math.hypot(v[0], v[1], v[2])
  if (a < 1e-12) return [v[0] / 2, v[1] / 2, v[2] / 2, 1]
  const s = Math.sin(a / 2) / a
  return [v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2)]
}
// The offset from b to a, applied on the left: a = exp(offset) * b.
export const qdelta = (a, b) => qlog(qmul(a, qinv(b)))
export const qslerp = (a, b, t) => qmul(qexp(qdelta(b, a).map((x) => x * t)), a)
export const qangle = (a, b) => Math.hypot(...qdelta(a, b))

export const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))

// Cubic Hermite from offset x0 with rate v0 to zero offset and zero rate at T.
// This is the prototype references/continuity.md section 5 describes. It has no overshoot guard.
export function hermiteDecay(x0, v0, tau, T) {
  if (tau >= T) return 0
  const u = tau / T
  return x0 * (2 * u * u * u - 3 * u * u + 1) + T * v0 * (u * u * u - 2 * u * u + u)
}

// Quintic from offset x0 with rate v0 to zero offset, rate and acceleration, guarded so that the
// offset never grows and never changes sign. A rate that points away from zero is dropped, the
// window is shortened when the rate would carry the offset past zero, and the starting
// acceleration may brake but not push. The price is a rate change at the switch whenever the
// outgoing motion was moving away from the destination.
export function guardedDecay(x0, v0, tau, T) {
  const sign = x0 < 0 ? -1 : 1
  const x = Math.abs(x0)
  const v = Math.min(v0 * sign, 0)
  const t1 = v < 0 ? Math.min(T, (-5 * x) / v) : T
  if (!(tau < t1)) return 0
  const a = Math.max((-8 * v * t1 - 20 * x) / (t1 * t1), 0)
  const A = -(a * t1 * t1 + 6 * v * t1 + 12 * x) / (2 * t1 ** 5)
  const B = (3 * a * t1 * t1 + 16 * v * t1 + 30 * x) / (2 * t1 ** 4)
  const C = -(3 * a * t1 * t1 + 12 * v * t1 + 20 * x) / (2 * t1 ** 3)
  return sign * (((((A * tau + B) * tau + C) * tau + a / 2) * tau + v) * tau + x)
}

// Time integral of e^(-lambda s) from 0 to tau: how far a decaying velocity carries.
export function carry(tau, halfLife) {
  const lambda = Math.LN2 / halfLife
  return (1 - Math.exp(-lambda * tau)) / lambda
}

// Daniel Holden's transition cost for one channel: the area between a critically damped
// decay of offset x (rate v) and zero, counting both sides of a zero crossing.
// https://theorangeduck.com/page/inertialization-transition-cost
export function springArea(x, v, halfLife) {
  const y = (2 * Math.LN2) / halfLife
  const j = v + x * y
  const F = (t) => -Math.exp(-y * t) * (x / y + j * (t / y + 1 / (y * y)))
  const total = -F(0)
  const cross = j !== 0 ? -x / j : -1
  if (!(cross > 0)) return Math.abs(total)
  return Math.abs(F(cross) - F(0)) + Math.abs(F(cross))
}

const at = (a, i) => [a[4 * i], a[4 * i + 1], a[4 * i + 2], a[4 * i + 3]]
const put = (a, i, q) => { a[4 * i] = q[0]; a[4 * i + 1] = q[1]; a[4 * i + 2] = q[2]; a[4 * i + 3] = q[3] }

// What each method needs to know at the switch: pose offset and rate offset per joint.
// Source rate is a backward difference (the source stops here); destination rate looks forward.
export function offsets({ src, dst, dt }) {
  const s0 = src(0), sm = src(-dt), d0 = dst(0), d1 = dst(dt)
  const n = s0.q.length / 4
  const r0 = [], v0 = [], spin = []
  for (let i = 0; i < n; i++) {
    const ws = qdelta(at(s0.q, i), at(sm.q, i)).map((x) => x / dt)
    const wd = qdelta(at(d1.q, i), at(d0.q, i)).map((x) => x / dt)
    r0.push(qdelta(at(s0.q, i), at(d0.q, i)))
    v0.push(ws.map((x, k) => x - wd[k]))
    spin.push(ws)
  }
  const vs = s0.p.map((x, k) => (x - sm.p[k]) / dt)
  const vd = d1.p.map((x, k) => (x - d0.p[k]) / dt)
  return { n, s0, d0, r0, v0, spin, vs, vd }
}

// Sum of the transition cost over the listed joints, in radian seconds.
export function cost({ src, dst, dt, halfLife = 0.1, joints }) {
  const { r0, v0 } = offsets({ src, dst, dt })
  let sum = 0
  for (const i of joints) for (let k = 0; k < 3; k++) sum += springArea(r0[i][k], v0[i][k], halfLife)
  return sum
}

// Displayed poses at tau = 0, dt, 2dt ... for one method.
//   hold       the source freezes at the switch and fades out with smoothstep weight over T.
//   crossfade  both clips keep playing; smoothstep weight over T.
//   inertial   only the destination plays; the offset at the switch decays over T (cubic, no guard).
//   guarded    the same with the guarded quintic, each axis of the offset on its own.
//   dead       the source is extrapolated from its last pose and rate, the rate decaying
//              with `halfLife`, then crossfaded into the destination over T.
// hold, crossfade and dead take the shortest arc on every frame, as Quaternion.slerp does.
// With `steady` each joint keeps the side it took on the frame before, as Daniel Holden's
// dead blending does: https://theorangeduck.com/page/dead-blending
export function transition({ method, src, dst, T, dt, frames, halfLife = 0.1, steady = false }) {
  const o = offsets({ src, dst, dt })
  const lambda = Math.LN2 / halfLife
  const decay = method === 'inertial' ? hermiteDecay : method === 'guarded' ? guardedDecay : null
  const out = []
  const side = steady ? new Array(o.n).fill(null) : null
  const mix = (i, a, b, w) => {
    let r = qdelta(b, a)
    if (side) {
      const last = side[i], len = Math.hypot(r[0], r[1], r[2])
      if (last && len > 1e-9) {
        const far = r.map((c) => c * (1 - (2 * Math.PI) / len))
        const off = (u) => Math.hypot(u[0] - last[0], u[1] - last[1], u[2] - last[2])
        if (off(far) < off(r)) r = far
      }
      side[i] = r
    }
    return qmul(qexp(r.map((c) => c * w)), a)
  }
  let x = o.s0.p[0], z = o.s0.p[2]
  let ds = o.s0, dd = o.d0
  for (let f = 0; f <= frames; f++) {
    const tau = f * dt
    const w = smooth(tau / T)
    const d = dst(tau)
    const s = method === 'crossfade' ? src(tau) : method === 'hold' ? o.s0 : null
    const q = new Float64Array(4 * o.n)
    const k = carry(tau, halfLife)
    for (let i = 0; i < o.n; i++) {
      const qd = at(d.q, i)
      if (method === 'crossfade' || method === 'hold') put(q, i, mix(i, at(s.q, i), qd, w))
      else if (decay) put(q, i, qmul(qexp(o.r0[i].map((r, a) => decay(r, o.v0[i][a], tau, T))), qd))
      else put(q, i, mix(i, qmul(qexp(o.spin[i].map((r) => r * k)), at(o.s0.q, i)), qd, w))
    }
    // Horizontal travel: integrate a blended velocity, sampled at the middle of the step.
    if (f > 0) {
      const mid = tau - dt / 2, wm = smooth(mid / T)
      for (const a of [0, 2]) {
        const vd = (d.p[a] - dd.p[a]) / dt
        let v
        if (method === 'hold') v = wm * vd
        else if (method === 'crossfade') v = (1 - wm) * ((s.p[a] - ds.p[a]) / dt) + wm * vd
        else if (decay) v = vd + hermiteDecay(o.vs[a] - o.vd[a], 0, mid, T)
        else v = (1 - wm) * o.vs[a] * Math.exp(-lambda * mid) + wm * vd
        if (a === 0) x += v * dt
        else z += v * dt
      }
    }
    let y
    if (method === 'crossfade' || method === 'hold') y = (1 - w) * s.p[1] + w * d.p[1]
    else if (decay) y = d.p[1] + decay(o.s0.p[1] - o.d0.p[1], o.vs[1] - o.vd[1], tau, T)
    else y = (1 - w) * (o.s0.p[1] + o.vs[1] * k) + w * d.p[1]
    out.push({ q, p: [x, y, z] })
    if (method === 'crossfade') ds = s
    dd = d
  }
  return out
}

// Joints that two motions hold close to opposite on some frame. A blend that takes the shortest
// arc on every frame, as Quaternion.slerp does, changes side when the gap passes 180 degrees.
// `a(k)` and `b(k)` return the rotation arrays shown on frame k; `limit` is in radians.
// Each result has the joint index, its widest gap, that frame, and whether the arc changed side.
export function opposed({ a, b, frames, limit = (150 * Math.PI) / 180 }) {
  const first = a(0)
  const found = []
  for (let i = 0; i < first.length / 4; i++) {
    let widest = 0, frame = 0, flips = false, last = null
    for (let k = 0; k <= frames; k++) {
      const r = qdelta(at(a(k), i), at(b(k), i))
      const gap = Math.hypot(r[0], r[1], r[2])
      if (gap > widest) { widest = gap; frame = k }
      if (last && gap > 0.8 * limit && last.gap > 0.8 * limit && r[0] * last.r[0] + r[1] * last.r[1] + r[2] * last.r[2] < 0) flips = true
      last = { r, gap }
    }
    if (widest >= limit || flips) found.push({ joint: i, angle: widest, frame, flips })
  }
  return found
}

// Spearman rank correlation with average ranks for ties; null when a side is constant.
export function spearman(a, b) {
  const rank = (v) => {
    const order = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0])
    const r = new Array(v.length)
    for (let i = 0; i < order.length; ) {
      let j = i
      while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++
      for (let k = i; k <= j; k++) r[order[k][1]] = (i + j) / 2
      i = j + 1
    }
    return r
  }
  const ra = rank(a), rb = rank(b), n = a.length
  const mean = (n - 1) / 2
  let sab = 0, saa = 0, sbb = 0
  for (let i = 0; i < n; i++) {
    sab += (ra[i] - mean) * (rb[i] - mean)
    saa += (ra[i] - mean) ** 2
    sbb += (rb[i] - mean) ** 2
  }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : null
}
