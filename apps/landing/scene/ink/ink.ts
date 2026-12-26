// The pot of ink. A stroke is a solid swept along a curve: an elliptic section with its own width, thickness and turn at
// every point. All strokes of a picture are one draw call, sorted from back to front; shaders.ts draws them.
import { BufferAttribute, BufferGeometry, Camera, Color, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, HalfFloatType, InterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix3, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, Vector3, Vector4, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three'
import type { View } from '../world'
import { INK, SHADOW, STROKE, TILE } from './shaders'

export type Point = readonly [number, number, number]
/** One value for the whole stroke, or one for each of its points. */
type Along = number | readonly number[]
/** How an end is shaped: its length against the width; 0.5 round to 1 pointed and more; how far it slants, -1 to 1. */
type End = readonly [number, number, number]

export interface Stroke {
  p: readonly Point[]
  /** Half the width, in metres. */
  w?: Along
  /** Thickness against the width. */
  k?: Along
  /** Degrees turned away from the eye. */
  turn?: Along
  /** 0 full of ink to 1 dry, where the paper shows between the bristles. */
  dry?: Along
  /** The bristles in the surface: 0 wet and smooth to 1. */
  relief?: Along
  /** 0 ink to 1 vermilion. */
  red?: Along
  /** 0 to 1, faded into the paper. */
  pale?: Along
  /** How much the tone varies; above 1 the stroke is as round as a drop. */
  thin?: Along
  seed?: number
  /** Tiles of bristles across; without it, one for every `hair` metres. */
  grain?: number
  hair?: number
  /** Metres of torn end. */
  split?: number
  /** Metres of clear paper round the edge, where it crosses other ink. */
  halo?: number
  head?: End
  tail?: End
  /** Pieces it is made of. */
  n?: number
  wobble?: number
  /** Metres it counts as nearer when strokes are sorted. */
  bias?: number
  /** A fixed direction its flat side looks in, instead of the eye. */
  flat?: Point
  /** The part that is painted, 0 to 1. */
  from?: number
  to?: number
  /** The width the bristles are measured against, when it is not the widest. */
  scale?: number
  /** A curve whose bend is even, for long reflections. */
  smooth?: boolean
}

/** The lens and the air of a picture. */
export interface Look {
  /** Metres of the lens's opening, and the distance that is sharp. */
  aperture: number
  focus: number
  /** Where the paper starts to swallow the ink, where it has, and how much of it. */
  fog: readonly [number, number, number]
  /** The shadow on the ground: strength, reach, and the round spot it is kept to: x, z, radius. */
  floor?: readonly [number, number, number, number, number]
  /** The tall window on the left the ink mirrors: for sharp and for blurred parts, and whether it stands near the eye. */
  window?: readonly [number, number, boolean]
}

const FLOATS = 29
const FINE = 14
const PARTS = [['aP', 3], ['aT', 4], ['aW', 4], ['aS', 4], ['aI', 4], ['aX', 4], ['aY', 3], ['aZ', 3]] as const
const COLOURS = {
  light: { uPaper: '#fcfcfd', uInk: '#08090b', uInkThin: '#36383f', uRed: '#d3300b', uRedDeep: '#8e1b04', uRedLight: '#f0552c', uShade: '#80838f' },
  dark: { uPaper: '#0d0e12', uInk: '#f1f2f4', uInkThin: '#b9bbc3', uRed: '#e2461c', uRedDeep: '#8c2006', uRedLight: '#ff7a57', uShade: '#020203' },
}

/** A window that looks along (x, y, z): its right, its up and its way, as columns. */
function windowAt(x: number, y: number, z: number) {
  const c = new Vector3(x, y, z).normalize(),
    a = new Vector3(0, 1, 0).cross(c).normalize(),
    b = c.clone().cross(a)
  return new Matrix3().set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z)
}
const LEFT = windowAt(-0.9, 0.12, 0.35)
const NEAR = windowAt(-0.55, 0.18, 0.81)

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}
const wave = (x: number, s: number) => {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f)
  return (hash(i + s * 57) * (1 - u) + hash(i + 1 + s * 57) * u) * 2 - 1
}

/** The curve through the points as cubic polynomials, 12 numbers a span: centripetal Catmull-Rom, or a natural spline. */
function spans(p: readonly Point[], smooth: boolean) {
  const n = p.length,
    c = new Float64Array((n - 1) * 12)
  const far = (a: Point, b: Point) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
  if (smooth && n > 2) {
    const h = new Float64Array(n - 1),
      e = new Float64Array(n),
      f = new Float64Array(n),
      m = new Float64Array(n)
    for (let i = 0; i < n - 1; i++) h[i] = Math.max(1e-4, far(p[i + 1], p[i]) ** 0.7)
    for (let k = 0; k < 3; k++) {
      for (let i = 1; i < n - 1; i++) {
        const r = 6 * ((p[i + 1][k] - p[i][k]) / h[i] - (p[i][k] - p[i - 1][k]) / h[i - 1]),
          q = 2 * (h[i - 1] + h[i]) - h[i - 1] * e[i - 1]
        e[i] = h[i] / q
        f[i] = (r - h[i - 1] * f[i - 1]) / q
      }
      m[n - 1] = 0
      for (let i = n - 2; i >= 0; i--) m[i] = i ? f[i] - e[i] * m[i + 1] : 0
      for (let i = 0; i < n - 1; i++) {
        const o = i * 12 + k * 4,
          q = h[i] * h[i]
        c[o] = p[i][k]
        c[o + 1] = p[i + 1][k] - p[i][k] - (q * (2 * m[i] + m[i + 1])) / 6
        c[o + 2] = (q * m[i]) / 2
        c[o + 3] = (q * (m[i + 1] - m[i])) / 6
      }
    }
    return c
  }
  const past = (a: Point, b: Point): Point => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]]
  const at = (i: number) => (i < 0 ? past(p[0], p[1]) : i >= n ? past(p[n - 1], p[n - 2]) : p[i])
  const gap = (a: Point, b: Point) => Math.max(1e-4, far(a, b) ** 0.5)
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      d0 = gap(p0, p1),
      d1 = gap(p1, p2),
      d2 = gap(p2, p3)
    for (let k = 0; k < 3; k++) {
      const a = d1 * ((p1[k] - p0[k]) / d0 - (p2[k] - p0[k]) / (d0 + d1) + (p2[k] - p1[k]) / d1),
        b = d1 * ((p2[k] - p1[k]) / d1 - (p3[k] - p1[k]) / (d1 + d2) + (p3[k] - p2[k]) / d2),
        o = i * 12 + k * 4
      c[o] = p1[k]
      c[o + 1] = a
      c[o + 2] = -3 * p1[k] + 3 * p2[k] - 2 * a - b
      c[o + 3] = 2 * p1[k] - 2 * p2[k] + a + b
    }
  }
  return c
}

/** A value along the stroke through its knots, monotone between them, so that no width runs over. */
export function scalar(v: Along, knots?: readonly number[]): (t: number) => number {
  if (typeof v === 'number') return () => v
  const n = v.length
  if (n === 1) return () => v[0]
  const x = knots?.length === n ? knots : v.map((_, i) => i / (n - 1)),
    s = v.slice(1).map((b, i) => (b - v[i]) / Math.max(1e-6, x[i + 1] - x[i])),
    m = v.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 / (1 / s[i - 1] + 1 / s[i])))
  let i = 0
  return (t) => {
    if (t < x[i]) i = 0
    while (i < n - 2 && t > x[i + 1]) i++
    const w = Math.max(1e-6, x[i + 1] - x[i]),
      u = Math.min(1, Math.max(0, (t - x[i]) / w)),
      u2 = u * u,
      u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * v[i] + (u3 - 2 * u2 + u) * w * m[i] + (3 * u2 - 2 * u3) * v[i + 1] + (u3 - u2) * w * m[i + 1]
  }
}

export class Ink {
  /** Where the strokes are composed for: one with turn 0 shows this point its full width. */
  eye: Point = [0, 0, 0]
  /** Pieces against what is asked for: fewer on a weak machine. */
  fine = 1
  private readonly data: Float32Array
  private readonly index: Uint32Array
  private readonly key: Float32Array
  private readonly seg: Uint32Array
  private readonly bias: Float32Array
  private readonly heads = new Int32Array(4096)
  private readonly next: Int32Array
  private count = 0
  private segs = 0
  /** The first float that has changed since the last upload. */
  private stale = 0
  private groups: { key: string; from: number; count: number; segs: number }[] = []
  private place = 0
  private readonly geometry = new BufferGeometry()
  private readonly buffer: InterleavedBuffer
  private readonly indices: BufferAttribute
  private readonly tile: WebGLRenderTarget
  private readonly u
  private readonly ink: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly shadow: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly scene = new Scene()
  private dark?: boolean

  constructor(
    private readonly renderer: WebGLRenderer,
    small = false,
    private readonly max = 14000,
  ) {
    this.data = new Float32Array(max * 2 * FLOATS)
    this.index = new Uint32Array(max * 6)
    this.key = new Float32Array(max)
    this.seg = new Uint32Array(max)
    this.bias = new Float32Array(max)
    this.next = new Int32Array(max)
    this.buffer = new InterleavedBuffer(this.data, FLOATS)
    this.buffer.setUsage(DynamicDrawUsage)
    let o = 0
    for (const [name, size] of PARTS) {
      this.geometry.setAttribute(name, new InterleavedBufferAttribute(this.buffer, size, o))
      o += size
    }
    this.geometry.setAttribute('position', this.geometry.getAttribute('aP'))
    this.indices = new BufferAttribute(this.index, 1)
    this.indices.setUsage(DynamicDrawUsage)
    this.geometry.setIndex(this.indices)
    this.tile = this.bristles(small ? 512 : 1024)
    const colour = () => ({ value: new Vector3() })
    this.u = {
      uBristle: { value: this.tile.texture },
      uView: { value: new Matrix4() },
      uProj: { value: new Matrix4() },
      uLens: { value: new Vector4() },
      uFog: { value: new Vector4() },
      uSide: { value: new Vector4(0, 0, -1, 0) },
      uDark: { value: 0 },
      uPaper: colour(),
      uInk: colour(),
      uInkThin: colour(),
      uRed: colour(),
      uRedDeep: colour(),
      uRedLight: colour(),
      uShade: colour(),
      uKeyM: { value: windowAt(-0.5, 0.62, 0.62) },
      uRimM: { value: windowAt(0.95, 0.25, -0.1) },
      uSideM: { value: LEFT },
      uGlow: { value: new Vector4() },
      uSky: { value: new Vector3() },
      uSun: { value: new Vector4(0.351, -0.863, -0.361, 0.22) },
      uFloor: { value: new Vector3() },
      uSpot: { value: new Vector4() },
    }
    const paint = (fragmentShader: string, defines: Record<string, number>, order: number) => {
      const mesh = new Mesh(this.geometry, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: this.u, defines, vertexShader: STROKE, fragmentShader, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }))
      mesh.frustumCulled = false
      mesh.renderOrder = order
      this.scene.add(mesh)
      return mesh
    }
    this.shadow = paint(SHADOW, { SHADOW: 1 }, 0)
    this.ink = paint(INK, {}, 1)
  }

  /** Paints the tile of bristles, once. */
  private bristles(size: number) {
    const target = new WebGLRenderTarget(size, size * 2, { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(6, this.renderer.capabilities.getMaxAnisotropy()) })
    const material = new RawShaderMaterial({ glslVersion: GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; out vec2 uv; void main(){ uv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: TILE })
    const whole = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      mesh = new Mesh(whole, material),
      scene = new Scene().add(mesh)
    mesh.frustumCulled = false
    this.renderer.setRenderTarget(target)
    this.renderer.render(scene, new Camera())
    this.renderer.setRenderTarget(null)
    material.dispose()
    whole.dispose()
    return target
  }

  private paper(dark: boolean) {
    if (this.dark === dark) return
    this.dark = dark
    const c = new Color()
    for (const [name, value] of Object.entries(COLOURS[dark ? 'dark' : 'light'])) {
      c.setStyle(value, LinearSRGBColorSpace)
      this.u[name as keyof typeof COLOURS.light].value.set(c.r, c.g, c.b)
    }
    this.u.uDark.value = dark ? 1 : 0
    this.u.uGlow.value.set(...((dark ? [9, 3, 0.2, 0.05] : [20, 7, 0.9, 0.06]) as [number, number, number, number]))
    this.u.uSky.value.x = dark ? 0.4 : 1.1
  }

  /** Starts a picture composed for `eye`. */
  begin(eye: Point) {
    this.count = this.segs = this.place = 0
    this.eye = eye
  }

  /** Strokes that are painted again only when their key changes. Put those that change most often last. */
  group(key: string, paint: () => void) {
    const at = this.place++,
      old = this.groups[at]
    if (old && old.key === key && old.from === this.count) {
      this.count += old.count
      this.segs += old.segs
      return
    }
    this.groups.length = at
    const from = this.count,
      segs = this.segs
    this.stale = Math.min(this.stale, from * 2 * FLOATS)
    paint()
    this.groups.push({ key, from, count: this.count - from, segs: this.segs - segs })
  }

  stroke({ p, w = 0.05, k = 0.18, turn = 0, dry = 0, relief = 0.5, red = 0, pale = 0, thin = 0.8, seed = 0, grain, hair = 0.11, split = 0, halo = 0, head = [1, 0.5, 0.4], tail = [1, 0.5, 0], n = 60, wobble = 0.05, bias = 0, flat, from = 0, to = 1, scale, smooth = false }: Stroke) {
    const pieces = Math.max(8, Math.round(n * this.fine))
    if (this.count + pieces + 1 > this.max || to - from < 1e-3) return
    const c = spans(p, smooth),
      S = p.length - 1,
      len = new Float64Array(S * FINE + 1),
      seen = new Float64Array(S * FINE + 1),
      knots = [0],
      E = this.eye
    const pos = (i: number, u: number, a: number) => {
      const o = i * 12 + a * 4
      return c[o] + u * (c[o + 1] + u * (c[o + 2] + u * c[o + 3]))
    }
    const way = (i: number, u: number, a: number) => {
      const o = i * 12 + a * 4
      return c[o + 1] + u * (2 * c[o + 2] + u * 3 * c[o + 3])
    }
    // the length of the line, in metres and as the eye sees it: pieces are spread evenly in the picture
    let [px, py, pz] = p[0]
    for (let i = 0; i < S; i++) {
      for (let j = 1; j <= FINE; j++) {
        const q = i * FINE + j,
          x = pos(i, j / FINE, 0),
          y = pos(i, j / FINE, 1),
          z = pos(i, j / FINE, 2),
          s = Math.sqrt((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2)
        len[q] = len[q - 1] + s
        seen[q] = seen[q - 1] + s / Math.max(0.2, Math.sqrt((x - E[0]) ** 2 + (y - E[1]) ** 2 + (z - E[2]) ** 2))
        px = x
        py = y
        pz = z
      }
      knots.push(len[(i + 1) * FINE])
    }
    const all = len[S * FINE] || 1e-6
    for (let i = 0; i < knots.length; i++) knots[i] /= all
    const L = all * (to - from),
      fw = scalar(w, knots),
      fk = scalar(k, knots),
      ft = scalar(turn, knots),
      fd = scalar(dry, knots),
      fr = scalar(relief, knots),
      fred = scalar(red, knots),
      fp = scalar(pale, knots),
      fth = scalar(thin, knots),
      wide = scale ?? (typeof w === 'number' ? w : Math.max(...w)),
      d = this.data,
      first = this.count,
      many = grain ?? Math.min(1.6, Math.max(0.06, wide / hair))
    const look = (m: number) => {
      let i = 0
      while (i < S * FINE - 1 && len[i + 1] < m) i++
      return seen[i] + ((m - len[i]) / Math.max(1e-9, len[i + 1] - len[i])) * (seen[i + 1] - seen[i])
    }
    const s0 = look(all * from),
      s1 = look(all * to)
    let cell = 0,
      lastA = 0,
      lastB = 0,
      lastL = 0
    for (let i = 0; i <= pieces; i++) {
      const x = i / pieces,
        m = s0 + (s1 - s0) * (x - (Math.sin(x * Math.PI * 2) / (Math.PI * 2)) * 0.72)
      while (cell < S * FINE - 1 && seen[cell + 1] < m) cell++
      const part = Math.min(1, Math.max(0, (m - seen[cell]) / Math.max(1e-9, seen[cell + 1] - seen[cell]))),
        g = len[cell] + part * (len[cell + 1] - len[cell]),
        l = Math.max(0, g - all * from),
        t = g / all,
        span = Math.floor(cell / FINE),
        u = (cell - span * FINE + part) / FINE
      let X = pos(span, u, 0),
        Y = pos(span, u, 1),
        Z = pos(span, u, 2),
        tx = way(span, u, 0),
        ty = way(span, u, 1),
        tz = way(span, u, 2),
        q = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1e-9)
      tx *= q
      ty *= q
      tz *= q
      // the width lies across the way to the eye, then turns about the line
      const dx = flat ? flat[0] : X - E[0],
        dy = flat ? flat[1] : Y - E[1],
        dz = flat ? flat[2] : Z - E[2]
      let wx = ty * dz - tz * dy,
        wy = tz * dx - tx * dz,
        wz = tx * dy - ty * dx
      q = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1e-9)
      wx *= q
      wy *= q
      wz *= q
      const nx = ty * wz - tz * wy,
        ny = tz * wx - tx * wz,
        nz = tx * wy - ty * wx,
        a0 = (ft(t) * Math.PI) / 180,
        ca = Math.cos(a0),
        sa = Math.sin(a0)
      wx = wx * ca + nx * sa
      wy = wy * ca + ny * sa
      wz = wz * ca + nz * sa
      const full = Math.max(1e-5, fw(t)) * (wobble ? 1 + wobble * wave((l / wide) * 0.55, seed + 3) + wobble * 0.35 * wave((l / wide) * 1.9, seed + 9) : 1),
        qh = Math.min(1, l / Math.max(1e-5, head[0] * full)),
        qt = Math.min(1, (L - l) / Math.max(1e-5, tail[0] * full)),
        eh = qh >= 1 ? 1 : Math.max(0, 1 - (1 - qh) ** 2) ** head[1],
        et = qt >= 1 ? 1 : Math.max(0, 1 - (1 - qt) ** 2) ** tail[1],
        a = full * eh * et,
        b = Math.min(a, a * fk(t)),
        shift = full * ((1 - eh) * head[2] + (1 - et) * tail[2]) + (wobble ? full * wobble * 0.6 * wave((l / wide) * 0.45, seed + 21) : 0),
        // a pressed end cuts the bristles, a lifted one gathers them
        lay = eh * (tail[1] < 0.75 ? et : 1),
        off = (1 - eh) * head[2] + (tail[1] < 0.75 ? (1 - et) * tail[2] : 0)
      X += wx * shift
      Y += wy * shift
      Z += wz * shift
      const step = Math.max(1e-6, l - lastL),
        da = i ? Math.max(-4, Math.min(4, (a - lastA) / step)) : 0,
        db = i ? Math.max(-4, Math.min(4, (b - lastB) / step)) : 0
      lastA = a
      lastB = b
      lastL = l
      let o = (first + i) * 2 * FLOATS
      for (let s = -1; s < 2; s += 2, o += FLOATS) {
        // aP, aT and the side
        d[o] = X
        d[o + 1] = Y
        d[o + 2] = Z
        d[o + 3] = tx
        d[o + 4] = ty
        d[o + 5] = tz
        d[o + 6] = s
        // aW and the length so far
        d[o + 7] = wx
        d[o + 8] = wy
        d[o + 9] = wz
        d[o + 10] = l
        // aS: the section and how it changes
        d[o + 11] = a
        d[o + 12] = b
        d[o + 13] = da
        d[o + 14] = db
        // aI: dry, relief, red, tone
        d[o + 15] = fd(t)
        d[o + 16] = fr(t)
        d[o + 17] = fred(t)
        d[o + 18] = fth(t)
        // aX: where in the tile, stretch, tiles across, torn end
        d[o + 19] = hash(seed + 0.37) * 5
        d[o + 20] = 1
        d[o + 21] = many
        d[o + 22] = split
        // aY: scale, length, how pale; aZ: clear edge, the bristles' own width and place
        d[o + 23] = wide
        d[o + 24] = L
        d[o + 25] = fp(t)
        d[o + 26] = halo
        d[o + 27] = lay
        d[o + 28] = off
      }
      if (i < pieces) {
        this.seg[this.segs] = first + i
        this.bias[this.segs++] = bias
      }
    }
    this.count += pieces + 1
  }

  /** Sorts the pieces for this camera and draws them on the canvas. */
  draw(camera: PerspectiveCamera, view: View, { aperture, focus, fog, floor, window: [sharp, blurred, close] = [0.8, 0.8, false] }: Look) {
    const e = camera.matrixWorldInverse.elements,
      { data: d, segs: n, key, seg, index, heads, next } = this,
      last = heads.length - 1
    let lo = Infinity,
      hi = -Infinity
    for (let i = 0; i < n; i++) {
      const o = seg[i] * 2 * FLOATS,
        q = o + 2 * FLOATS,
        v = -(e[2] * (d[o] + d[q]) + e[6] * (d[o + 1] + d[q + 1]) + e[10] * (d[o + 2] + d[q + 2])) * 0.5 - e[14] - this.bias[i]
      key[i] = v
      // as it is kept, in 32 bits: a piece nearer than the nearest would have no place in the row
      if (key[i] < lo) lo = key[i]
      if (key[i] > hi) hi = key[i]
    }
    heads.fill(-1)
    const f = last / Math.max(1e-6, hi - lo)
    for (let i = n - 1; i >= 0; i--) {
      const b = last - Math.floor((key[i] - lo) * f)
      next[i] = heads[b]
      heads[b] = i
    }
    let k = 0
    for (let b = 0; b <= last; b++)
      for (let i = heads[b]; i >= 0; i = next[i]) {
        const a = seg[i] * 2
        index[k++] = a
        index[k++] = a + 1
        index[k++] = a + 2
        index[k++] = a + 2
        index[k++] = a + 1
        index[k++] = a + 3
      }
    if (!k) return
    this.geometry.setDrawRange(0, k)
    this.indices.clearUpdateRanges()
    this.indices.addUpdateRange(0, k)
    this.indices.needsUpdate = true
    const end = this.count * 2 * FLOATS
    if (this.stale < end) {
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(this.stale, end - this.stale)
      this.buffer.needsUpdate = true
      this.stale = Infinity
    }
    this.paper(view.dark)
    const u = this.u
    u.uView.value.copy(camera.matrixWorldInverse)
    u.uProj.value.copy(camera.projectionMatrix)
    u.uLens.value.set(aperture, focus, (view.height / 2) * camera.projectionMatrix.elements[5], view.height * 0.18)
    u.uFog.value.set(...fog, 0)
    u.uSide.value.copy(view.side)
    u.uSky.value.y = sharp
    u.uSky.value.z = blurred
    u.uSideM.value = close ? NEAR : LEFT
    this.shadow.visible = !!floor
    if (floor) {
      u.uFloor.value.set(0, floor[0], floor[1])
      u.uSpot.value.set(floor[2], floor[3], 0, floor[4])
    }
    this.renderer.setScissorTest(true)
    this.renderer.setScissor(...(view.box.map((x) => x / this.renderer.getPixelRatio()) as [number, number, number, number]))
    this.renderer.render(this.scene, camera)
    this.renderer.setScissorTest(false)
  }

  dispose() {
    this.geometry.dispose()
    this.ink.material.dispose()
    this.shadow.material.dispose()
    this.tile.dispose()
  }
}
