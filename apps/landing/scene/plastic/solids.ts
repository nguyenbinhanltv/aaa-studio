// Moulded shapes, computed: solids with rounded edges, turned profiles, rods and curved sheets. A shape is one indexed bag
// of triangles whose corners carry a normal and a plastic. A flat face keeps its own normal to its very edge and the narrow
// strip between two faces does the bending, so one strip is enough for an edge that looks round.
import { Euler, Matrix3, Matrix4, Quaternion, Vector3 } from 'three'

export type P = readonly [number, number, number]
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const vec = (p: P | Vector3) => (p instanceof Vector3 ? p : V(p[0], p[1], p[2]))
const D = Math.PI / 180
const m4 = new Matrix4()

export class Shape {
  p: number[] = []
  n: number[] = []
  /** The plastic of each corner. */
  t: number[] = []
  i: number[] = []
  /** Where on the print sheet a corner lies, if the shape is printed. */
  uv: number[] = []

  put(p: Vector3, n: Vector3, tone = 0) {
    this.p.push(p.x, p.y, p.z)
    this.n.push(n.x, n.y, n.z)
    return this.t.push(tone) - 1
  }
  quad(a: number, b: number, c: number, d: number) {
    this.i.push(a, b, c, a, c, d)
  }
  add(...list: Shape[]) {
    for (const s of list) {
      const first = this.t.length
      if (s.uv.length) {
        while (this.uv.length < first * 2) this.uv.push(0)
        for (const k of s.uv) this.uv.push(k)
      }
      for (const k of s.i) this.i.push(k + first)
      for (const k of s.p) this.p.push(k)
      for (const k of s.n) this.n.push(k)
      for (const k of s.t) this.t.push(k)
    }
    return this
  }
  move(m: Matrix4) {
    const v = V()
    for (let k = 0; k < this.p.length; k += 3) {
      v.fromArray(this.p, k).applyMatrix4(m).toArray(this.p, k)
      v.fromArray(this.n, k).transformDirection(m).toArray(this.n, k)
    }
    if (m.determinant() < 0) this.i.reverse()
    return this
  }
  at(x: number, y: number, z: number) {
    return this.move(m4.makeTranslation(x, y, z))
  }
  /** Degrees about x, y and z. */
  turn(x: number, y = 0, z = 0) {
    return this.move(m4.makeRotationFromEuler(new Euler(x * D, y * D, z * D)))
  }
  mirrored() {
    return new Shape().add(this).move(m4.makeScale(-1, 1, 1))
  }
}
export const join = (...list: (Shape | Shape[])[]) => new Shape().add(...list.flat())

interface Body {
  v: Vector3[]
  /** Each face: the way it looks and its corners, counter-clockwise from outside. */
  faces: { n: Vector3; ring: number[] }[]
}
/** The convex body round some points: every plane through three of them that leaves the others on one side. */
function body(points: readonly Vector3[]): Body {
  const v: Vector3[] = [],
    faces: Body['faces'] = [],
    a = V(),
    b = V()
  for (const p of points) if (!v.some((q) => q.distanceToSquared(p) < 1e-10)) v.push(p)
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++)
      for (let k = j + 1; k < v.length; k++) {
        const n = V().crossVectors(a.subVectors(v[j], v[i]), b.subVectors(v[k], v[i]))
        if (n.length() < 1e-9) continue
        n.normalize()
        const at = n.dot(v[i]),
          ring: number[] = []
        let up = false,
          down = false
        for (let m = 0; m < v.length && !(up && down); m++) {
          const d = n.dot(v[m]) - at
          if (d > 1e-5) up = true
          else if (d < -1e-5) down = true
          else ring.push(m)
        }
        if (up && down) continue
        if (up) n.negate()
        if (faces.some((f) => f.n.dot(n) > 0.99 && ring.every((m) => f.ring.includes(m)))) continue
        const c = ring.reduce((s, m) => s.add(v[m]), V()).divideScalar(ring.length),
          x = v[ring[0]].clone().sub(c),
          y = V().crossVectors(n, x),
          turn = new Map(ring.map((m) => [m, Math.atan2(a.subVectors(v[m], c).dot(y), a.dot(x))]))
        faces.push({ n, ring: ring.sort((p, q) => turn.get(p)! - turn.get(q)!) })
      }
  return { v, faces }
}
/** Where the corners go when every face moves in by r. */
function sunk({ v, faces }: Body, r: number) {
  return v.map((p, k) => {
    const e = [1e-6, 0, 0, 0, 1e-6, 0, 0, 0, 1e-6],
      s = V()
    for (const { n, ring } of faces)
      if (ring.includes(k)) {
        const w = n.toArray()
        for (let i = 0; i < 9; i++) e[i] += w[i % 3] * w[Math.floor(i / 3)]
        s.addScaledVector(n, -r)
      }
    return s.applyMatrix3(new Matrix3().fromArray(e).invert()).clampLength(0, r * 5).add(p)
  })
}
export const inset = (points: readonly P[], r: number) => sunk(body(points.map(vec)), r)

/** A convex solid given by its corners, its edges rounded by r; 0 leaves them sharp. */
export function solid(points: readonly (P | Vector3)[], r = 0.006, tone = 0): Shape {
  const b = body(points.map(vec)),
    out = new Shape(),
    low = r ? sunk(b, r) : b.v,
    edges = new Map<number, [number, number]>(),
    ids = b.faces.map(({ n, ring }, f) =>
      ring.map((k, e) => {
        edges.set(k * 256 + ring[(e + 1) % ring.length], [f, e])
        return out.put(low[k].clone().addScaledVector(n, r), n, tone)
      }),
    )
  for (const id of ids) for (let e = 1; e < id.length - 1; e++) out.i.push(id[0], id[e], id[e + 1])
  if (!r) return out
  const next = (f: number, e: number) => ids[f][(e + 1) % ids[f].length]
  for (const [key, [f, e]] of edges) {
    const other = edges.get((key % 256) * 256 + Math.floor(key / 256))
    if (other && f < other[0]) out.quad(ids[f][e], next(...other), ids[other[0]][other[1]], next(f, e))
  }
  // a corner: the faces round it, one after the other
  b.v.forEach((_, k) => {
    const first = b.faces.findIndex((f) => f.ring.includes(k)),
      round: number[] = []
    let f = first
    while (f >= 0 && round.length < 12) {
      const e = b.faces[f].ring.indexOf(k),
        to = b.faces[f].ring[(e + 1) % b.faces[f].ring.length]
      round.push(ids[f][e])
      f = edges.get(to * 256 + k)?.[0] ?? -1
      if (f === first) break
    }
    for (let e = 1; e < round.length - 1; e++) out.i.push(round[0], round[e + 1], round[e])
  })
  return out
}
/** Cuts a solid along the plane n·x = d and takes `gap` away between the halves: a panel line. */
export function split(points: readonly (P | Vector3)[], way: P, d: number, gap: number): Vector3[][] {
  const { v, faces } = body(points.map(vec)),
    n = vec(way).clone().normalize()
  return [1, -1]
    .map((s) => {
      const f = (p: Vector3) => n.dot(p) * s - d * s - gap / 2,
        out: Vector3[] = []
      for (const { ring } of faces)
        ring.forEach((k, e) => {
          const a = v[k],
            b = v[ring[(e + 1) % ring.length]],
            [fa, fb] = [f(a), f(b)]
          if (fa >= 0) out.push(a)
          if (fa * fb < 0) out.push(a.clone().lerp(b, fa / (fa - fb)))
        })
      return out
    })
    .filter((l) => l.length > 3)
}
/** Points and their mirror images. */
export const both = (points: readonly P[]): P[] => points.flatMap(([x, y, z]): P[] => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]))
/** The corners of a block that tapers: half width, half depth and height of its foot, of its head; how far each sits to +z. */
export const taper = (w0: number, d0: number, y0: number, w1: number, d1: number, y1: number, z0 = 0, z1 = 0): P[] => both([[w0, y0, z0 + d0], [w0, y0, z0 - d0], [w1, y1, z1 + d1], [w1, y1, z1 - d1]])

interface Turned {
  tone?: number
  /** How far its corners are cut. */
  r?: number
  /** Depth against width. */
  squash?: number
  /** Radians it is turned about its axis. */
  spin?: number
  /** Its sides stay flat. */
  flat?: boolean
}
/** A profile of [radius, height], from the foot over the outside to the top, turned round y. */
export function lathe(profile: readonly (readonly [number, number])[], sides: number, { tone = 0, r = 0, squash = 1, spin = 0, flat = sides < 7 }: Turned = {}): Shape {
  type End = [number, number, number, number]
  const out = new Shape(),
    parts: [End, End][] = [],
    lines = profile.slice(1).map(([x, y], k) => {
      const [x0, y0] = profile[k],
        l = Math.hypot(x - x0, y - y0)
      return { a: [x0, y0], b: [x, y], n: [(y - y0) / l, (x0 - x) / l], l, na: [0, 0], nb: [0, 0] }
    }),
    closed = profile[0][0] > 0 && profile[0][0] === profile.at(-1)![0] && profile[0][1] === profile.at(-1)![1]
  for (const o of lines) {
    o.na = o.n
    o.nb = o.n
  }
  const bevels: [End, End][] = []
  lines.forEach((o, k) => {
    const q = lines[k + 1] ?? (closed ? lines[0] : undefined)
    if (!q) return
    const dot = o.n[0] * q.n[0] + o.n[1] * q.n[1]
    if (dot > 0.78) {
      const l = Math.hypot(o.n[0] + q.n[0], o.n[1] + q.n[1])
      o.nb = q.na = [(o.n[0] + q.n[0]) / l, (o.n[1] + q.n[1]) / l]
    } else if (r) {
      const cut = Math.min(r, o.l * 0.45, q.l * 0.45),
        p = [o.b[0] + o.n[1] * cut, o.b[1] - o.n[0] * cut],
        w = [q.a[0] - q.n[1] * cut, q.a[1] + q.n[0] * cut]
      bevels.push([[p[0], p[1], o.n[0], o.n[1]], [w[0], w[1], q.n[0], q.n[1]]])
      o.b = p
      q.a = w
    }
  })
  for (const o of lines) parts.push([[o.a[0], o.a[1], o.na[0], o.na[1]], [o.b[0], o.b[1], o.nb[0], o.nb[1]]])
  const step = (Math.PI * 2) / sides,
    put = ([x, y, nx, ny]: End, k: number, look = k) => {
      const a = k * step + spin,
        b = look * step + spin
      return out.put(V(x * Math.sin(a), y, x * Math.cos(a) * squash), V(nx * Math.sin(b) * squash, ny * squash, nx * Math.cos(b)).normalize(), tone)
    }
  for (const [a, b] of parts.concat(bevels)) {
    if (a[0] < 1e-6 && b[0] < 1e-6) continue
    let left = [0, 0]
    for (let k = 0; k <= sides; k++) {
      const here = [put(a, k, flat ? k - 0.5 : k), put(b, k, flat ? k - 0.5 : k)]
      if (k) {
        if (a[0] > 1e-6) out.i.push(left[0], here[0], here[1])
        if (b[0] > 1e-6) out.i.push(left[0], here[1], left[1])
      }
      left = flat ? [put(a, k, k + 0.5), put(b, k, k + 0.5)] : here
    }
  }
  return out
}
export const ball = (r: number, sides: number, tone = 0) => {
  const rows = Math.max(4, Math.round(sides / 2))
  return lathe(Array.from({ length: rows + 1 }, (_, k): [number, number] => [k % rows ? r * Math.sin((k / rows) * Math.PI) : 0, -r * Math.cos((k / rows) * Math.PI)]), sides, { tone })
}
/** A rod from a to b with a radius at each end. */
export function rod(a: P, b: P, ra: number, rb = ra, sides = 8, tone = 0, r = 0): Shape {
  const from = vec(a),
    way = vec(b).clone().sub(from),
    long = way.length()
  return lathe([[0, 0], [ra, 0], [rb, long], [0, long]], sides, { tone, r, spin: Math.PI / sides }).move(m4.compose(from, new Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize()), V(1, 1, 1)))
}

interface Sheet {
  tone?: number
  /** It closes on itself along u. */
  close?: boolean
  /** Its creases stay sharp: each piece takes the normal from inside itself. */
  folded?: boolean
  /** Its first rim lies on another sheet and is lit like its outer face: a thin step without a dark line. */
  laid?: boolean
}
/** A curved sheet: fn(u, v) is its middle, u and v from 0 to 1. Its rim is rounded. */
export function sheet(fn: (u: number, v: number) => Vector3, us: readonly number[], vs: readonly number[], thick: number, { tone = 0, close = false, folded = false, laid = false }: Sheet = {}): Shape {
  const out = new Shape(),
    h = 1e-3,
    half = thick / 2,
    [nu, nv] = [us.length - 1, vs.length - 1]
  const look = (u: number, v: number) => {
    const [u0, u1, v0, v1] = [close ? u - h : Math.max(0, u - h), close ? u + h : Math.min(1, u + h), Math.max(0, v - h), Math.min(1, v + h)],
      du = fn(u1, v).sub(fn(u0, v)).normalize(),
      dv = fn(u, v1).sub(fn(u, v0)).normalize()
    return { du, dv, n: V().crossVectors(du, dv).normalize() }
  }
  const grid = us.map((u) => vs.map((v) => ({ p: fn(u, v), ...look(u, v) }))),
    side = (p: Vector3, n: Vector3, s: number, own = n) => out.put(p.clone().addScaledVector(n, half * s), own.clone().multiplyScalar(s), tone)
  for (const s of [1, -1]) {
    const shared = folded ? [] : grid.map((row) => row.map(({ p, n }) => side(p, n, s)))
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const corner = (a: number, b: number) => {
            if (!folded) return shared[i + a][j + b]
            const { p, n } = grid[i + a][j + b]
            return side(p, n, s, look(us[i + a] + (0.5 - a) * (0.06 * (us[i + 1] - us[i]) + 3 * h), vs[j + b]).n)
          },
          [a, b, c, d] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)]
        if (s > 0) out.quad(a, b, c, d)
        else out.quad(a, d, c, b)
      }
  }
  const rim = (path: (typeof grid)[0], out1: (g: (typeof grid)[0][0]) => Vector3, up = 0) => {
    let last: number[] = []
    for (const g of path) {
      const o = out1(g),
        here = [side(g.p, g.n, 1), out.put(g.p.clone().addScaledVector(o, half * 0.8), o.clone().addScaledVector(g.n, up).normalize(), tone), side(g.p, g.n, -1)]
      if (last.length) for (const k of [0, 1]) out.quad(last[k], last[k + 1], here[k + 1], here[k])
      last = here
    }
  }
  rim(grid.map((row) => row[0]), (g) => g.dv.clone().negate(), laid ? -1.6 : 0)
  rim(grid.map((row) => row[nv]).reverse(), (g) => g.dv)
  if (!close) {
    rim(grid[nu], (g) => g.du)
    rim([...grid[0]].reverse(), (g) => g.du.clone().negate())
  }
  return out
}
export const steps = (n: number) => Array.from({ length: n + 1 }, (_, k) => k / n)
