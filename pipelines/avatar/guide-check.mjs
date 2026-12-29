import * as T from 'three'
import { coverage, silhouette } from '../../packages/avatar/silhouette.mjs'

const ray = new T.Ray(), here = new T.Vector3(), there = new T.Vector3(), v = new T.Vector3()
/** Strict interior crossings. Faces on a common cap and the two sides of the longitudinal seam can touch. */
function cuts(a, b, t) {
  const length = a.distanceTo(b)
  if (length < 1e-7) return false
  ray.set(a, v.subVectors(b, a).normalize())
  return !!ray.intersectTriangle(t.a, t.b, t.c, false, here) && here.distanceToSquared(a) > 1e-14 && here.distanceToSquared(b) > 1e-14 && here.distanceTo(a) < length
}
function intersects(a, b) {
  const x = a.triangle, y = b.triangle
  const crosses = (r, s) => cuts(r.a, r.b, s) || cuts(r.b, r.c, s) || cuts(r.c, r.a, s)
  if (!a.extent.intersectsBox(b.extent)) return false
  // The ray lies in both planes on a shared edge. Tiny rounding in its normalization can move the hit inside.
  const shared = p => Number(p.equals(y.a) || p.equals(y.b) || p.equals(y.c))
  if (shared(x.a) + shared(x.b) + shared(x.c) >= 2) return false
  return crosses(x, y) || crosses(y, x)
}
function inside(t, { a, b, radius }) {
  const distance = p => p.distanceTo(t.closestPointToPoint(p, there))
  if (distance(a) < radius || distance(b) < radius || cuts(a, b, t)) return true
  const segment = v.subVectors(b, a), length = segment.length()
  if (length < 1e-7) return false
  ray.set(a, segment.normalize())
  for (const [p, q] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const d2 = ray.distanceSqToSegment(p, q, here)
    if (d2 < radius * radius && here.distanceTo(a) <= length) return true
  }
  return false
}

export function inspect(g, mesh) {
  const { p, weights, joints, indices, uv, normal, n, m, band } = mesh
  const at = i => new T.Vector3().fromArray(p, i * 3)
  const bad = { area: 0, winding: 0, normal: 0, seam: 0, uv: 0, skin: 0, crossings: 0, body: 0 }
  const blocks = Array.from({ length: n + 2 }, () => ({ box: new T.Box3(), faces: [] }))
  const obstacles = g.obstacles.map(o => ({ a: new T.Vector3().fromArray(o.a), b: new T.Vector3().fromArray(o.b), radius: o.radius }))
  for (let i = 0; i < p.length / 3; i++) {
    const N = new T.Vector3().fromArray(normal, i * 3)
    if (!Number.isFinite(N.length()) || Math.abs(1 - N.length()) > 1e-4) bad.normal++
    let total = 0
    for (let j = i * 4; j < i * 4 + 4; j++) {
      if (!(weights[j] >= 0 && weights[j] <= 1) || joints[j] >= g.joints) bad.skin++
      total += weights[j]
    }
    if (Math.abs(total - 1) > 1e-5) bad.skin++
    if (!(uv[i * 2] >= 0 && uv[i * 2] <= 1 && uv[i * 2 + 1] >= 0 && uv[i * 2 + 1] <= 1)) bad.uv++
  }
  for (let i = 0; i <= n; i++) {
    const j = i * (m + 1)
    if (!at(j).equals(at(j + m)) || uv[2 * j] === uv[2 * (j + m)]) bad.seam++
  }
  const A = new T.Vector2(), B = new T.Vector2(), C = new T.Vector2()
  for (let j = 0; j < indices.length; j += 3) {
    const [a, b, c] = indices.subarray(j, j + 3)
    const t = new T.Triangle(at(a), at(b), at(c)), size = t.getArea()
    const index = j < n * m * 6 ? Math.floor(j / (6 * m)) : n + Math.floor((j - n * m * 6) / (m * 3))
    if (!(size > 1e-11)) bad.area++
    const point = t.getMidpoint(new T.Vector3())
    const outward = index < n ? point.clone().sub(band[index].origin.clone().lerp(band[index + 1].origin, (j / 3 % 2 + 1) / 3))
      : band[index === n ? 0 : n].tangent.clone().multiplyScalar(index === n ? -1 : 1)
    if (t.getNormal(here).dot(outward) <= 0) bad.winding++
    A.fromArray(uv, 2 * a); B.fromArray(uv, 2 * b); C.fromArray(uv, 2 * c)
    // The grid and the two cap fans occupy disjoint rectangles. Every cap
    // triangle starts at the centre, so check the rim before forming the edge vectors.
    if ([A, B, C].some(v => index < n ? v.y > 0.721 : v.y < 0.759 || (index === n ? v.x > 0.4 : v.x < 0.6))) bad.uv++
    if (!(B.sub(A).cross(C.sub(A)) > 1e-10)) bad.uv++
    if (obstacles.some(o => inside(t, o))) bad.body++
    const extent = new T.Box3().setFromPoints([t.a, t.b, t.c])
    blocks[index].box.union(extent)
    blocks[index].faces.push({ triangle: t, extent })
  }
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i; j < blocks.length; j++) {
      const a = blocks[i], b = blocks[j]
      if (!a.box.intersectsBox(b.box)) continue
      for (let k = 0; k < a.faces.length; k++) for (let l = i === j ? k + 1 : 0; l < b.faces.length; l++) {
        if (intersects(a.faces[k], b.faces[l])) bad.crossings++
      }
    }
  }
  return { faults: bad, pass: Object.values(bad).every(n => !n), checkedBody: obstacles.length > 0 }
}

export function pictures(parts, resolution) {
  const bounds = new T.Box3().setFromArray(parts[0].p)
  const { x, y, z } = bounds.getCenter(new T.Vector3())
  const span = bounds.getSize(new T.Vector3()).length()
  const masks = parts.map(d => Array.from({ length: 8 }, (_, i) =>
    silhouette([d.p], [d.indices], i * Math.PI / 4, { x, y, z, span }, resolution)))
  return masks.map(row => ({ row, iou: row.map((m, i) => coverage(masks[0][i], m).iou) }))
}
