// Parallel transport on a centripetal curve. Geometry and the joint positions are in metres, relative to the anchor.
import * as T from 'three'

const TYPES = ['hair', 'cloth', 'accessory']
const ANCHORS = ['head', 'neck', 'chest', 'spine', 'hips', 'leftHand', 'rightHand', 'leftShoulder', 'rightShoulder']
const vector = v => Array.isArray(v) && v.length === 3 && v.every(x => Number.isFinite(x) && Math.abs(x) <= 5)
const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi
const check = (test, what) => { if (!test) throw new Error('Check the part guide · ' + what) }
const whole = (v, a, b) => Number.isInteger(v) && between(v, a, b)
const vec = p => new T.Vector3().fromArray(p)

export function guideOf(data) {
  check(data?.version === 1 && TYPES.includes(data.kind), 'version 1 and kind')
  const { kind, points } = data
  const rigid = kind === 'accessory'
  check(Array.isArray(points) && between(points.length, 2, 32) && points.every(vector), '2 to 32 points in anchor space')
  for (let i = 1; i < points.length; i++) check(vec(points[i]).distanceTo(vec(points[i - 1])) > 0.001, 'coincident points')
  const g = {
    version: 1, kind, points, anchor: data.anchor ?? (rigid ? 'rightHand' : kind === 'cloth' ? 'hips' : 'head'),
    width: data.width, thickness: data.thickness, segments: data.segments ?? 48, sides: data.sides ?? 12,
    taper: data.taper ?? (kind === 'hair' ? 0.92 : 0), twist: data.twist ?? 0,
    seed: data.seed ?? 0, joints: data.joints ?? (rigid ? 1 : 5), spring: data.spring ?? !rigid,
    axis: data.axis ?? [1, 0, 0], obstacles: data.obstacles ?? [],
  }
  check(ANCHORS.includes(g.anchor) && vector(g.axis) && vec(g.axis).lengthSq() > 1e-8, 'anchor and initial width axis')
  check(between(g.width, 0.002, 2) && between(g.thickness, 0.001, g.width), 'width and thickness')
  check(whole(g.segments, 8, 192) && whole(g.sides, 4, 32) && g.sides % 2 === 0, 'segments 8–192 and even side count 4–32')
  check(whole(g.joints, 1, 12) && (rigid ? g.joints === 1 : g.joints >= 2) && typeof g.spring === 'boolean' && !(rigid && g.spring), 'joint count or spring')
  check(between(g.taper, 0, 0.98) && between(g.twist, -270, 270) && whole(g.seed, 0, 0x7fffffff), 'taper, twist in degrees and seed')
  check(Array.isArray(g.obstacles) && g.obstacles.length <= 32 && g.obstacles.every(o =>
    o && vector(o.a) && vector(o.b) && between(o.radius, 0.001, 2)), 'body capsules')
  // Optional bone positions on the normalized curve. Neighbouring sections share two influences.
  // Omitting the fields keeps the original v1 guide and its source id unchanged.
  if (data.knots !== undefined) {
    const a = data.knots
    check(!rigid && Array.isArray(a) && a.length === g.joints && a[0] === 0 && a.at(-1) === 1 &&
      a.every((x, i) => between(x, 0, 1) && (!i || x - a[i - 1] >= 0.005)), 'joint spacing')
    g.knots = a.slice()
  }
  if (data.dynamics !== undefined) {
    const d = data.dynamics
    check(g.spring && d && between(d.stiffness, 0, 4) && between(d.gravity, 0, 2) && between(d.drag, 0, 1), 'spring')
    g.dynamics = { stiffness: d.stiffness, gravity: d.gravity, drag: d.drag }
  }
  for (const k of Object.keys(data)) check(Object.hasOwn(g, k), 'unknown field ' + k)
  return g
}

const shape = (x, power) => Math.abs(x) < 1e-10 ? 0 : Math.sign(x) * Math.pow(Math.abs(x), power)

export function surface(g, lod) {
  const n = Math.max(2, Math.round(g.segments / (1 << lod)))
  const m = g.sides, stride = m + 1
  const curve = new T.CatmullRomCurve3(g.points.map(vec), false, 'centripetal')
  curve.arcLengthDivisions = 512
  const length = curve.getLength()
  check(length > 0.005 && length <= 8, 'length')
  const p = [], uv = [], indices = [], weights = [], joints = [], colours = []
  const band = [], bones = Array.from({ length: g.joints }, (_, i) => curve.getPointAt(g.knots?.[i] ?? i / Math.max(1, g.joints - 1)))
  function vertex(at, x, y, t, seam) {
    const along = (g.joints - 1) * t
    let a = Math.floor(along), f = along - a
    if (g.knots) {
      a = Math.max(0, g.knots.findIndex(x => x >= t) - 1)
      f = (t - g.knots[a]) / (g.knots[a + 1] - g.knots[a])
    }
    joints.push(a, Math.min(a + 1, g.joints - 1), 0, 0)
    weights.push(1 - f, f, 0, 0)
    colours.push(t, seam ? 1 : 0, 1 - t)
    uv.push(x, y)
    p.push(at.x, at.y, at.z)
  }
  const u = vec(g.axis), last = curve.getTangentAt(0)
  u.addScaledVector(last, -last.dot(u))
  if (u.lengthSq() < 1e-8) {
    u.set(0, 0, 1)
    if (Math.abs(u.dot(last)) > 0.97) u.set(0, 1, 0)
    u.addScaledVector(last, -last.dot(u))
  }
  u.normalize()
  const power = g.kind === 'cloth' ? 0.33 : g.kind === 'accessory' ? 0.65 : 1
  const phases = (Math.imul(g.seed, 1664525) + 1013904223 >>> 0) / 4294967296 * 2 * Math.PI
  const section = j => {
    const a = j % m * Math.PI * 2 / m
    return [shape(Math.cos(a), power), shape(Math.sin(a), power)]
  }
  for (let i = 0; i <= n; i++) {
    const t = i / n, origin = curve.getPointAt(t), tangent = curve.getTangentAt(t)
    check(tangent.lengthSq() > 0.9 && tangent.dot(last) > -0.9, 'sharp reversal near section ' + i)
    u.applyQuaternion(new T.Quaternion().setFromUnitVectors(last, tangent)).normalize()
    last.copy(tangent)
    const axis = u.clone().applyAxisAngle(tangent, T.MathUtils.degToRad(g.twist * t))
    const across = tangent.clone().cross(axis).normalize()
    const radius = 0.5 * (1 - g.taper * t * t)
    const variation = g.seed && g.kind !== 'accessory' ? 1 + 0.025 * Math.sin(t * 6 + phases) * Math.sin(t * Math.PI) : 1
    const bounds = new T.Box3()
    for (let j = 0; j <= m; j++) {
      const [x, y] = section(j)
      const at = origin.clone().addScaledVector(axis, x * g.width * radius * variation).addScaledVector(across, y * g.thickness * radius)
      vertex(at, 0.02 + 0.96 * j / m, 0.02 + 0.70 * t, t, j === 0 || j === m)
      bounds.expandByPoint(at)
      if (i < n && j < m) {
        const k = i * stride + j
        indices.push(k, k + 1, k + stride, k + 1, k + 1 + stride, k + stride)
      }
    }
    band.push({ origin, bounds, axis, across, tangent })
  }
  for (const end of [0, 1]) {
    const ring = end * n * stride, centre = p.length / 3, x0 = end ? 0.75 : 0.25
    vertex(band[end * n].origin, x0, 0.86, end, true)
    for (let j = 0; j < m; j++) {
      const [x, y] = section(j)
      vertex(new T.Vector3().fromArray(p, (ring + j) * 3), x0 + (end ? 0.10 : -0.10) * x, 0.86 + 0.10 * y, end, true)
      const a = centre + 1 + j, b = centre + 1 + (j + 1) % m
      indices.push(...(end ? [centre, a, b] : [centre, b, a]))
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (let i = 0; i <= n; i++) {
    const a = i * stride, b = a + m
    const avg = new T.Vector3().fromBufferAttribute(normal, a).add(new T.Vector3().fromBufferAttribute(normal, b)).normalize()
    for (const k of [a, b]) normal.setXYZ(k, avg.x, avg.y, avg.z)
  }
  return {
    lod, n, m, length, band, bones, p: geometry.getAttribute('position').array, normal: normal.array,
    uv: Float32Array.from(uv), indices: Uint16Array.from(indices), joints: Uint16Array.from(joints),
    weights: Float32Array.from(weights), colours: Float32Array.from(colours),
  }
}
