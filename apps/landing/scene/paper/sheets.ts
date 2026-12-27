// What the stack is drawn from, all of it computed: the cuts of the 36 frames and of the moments round the hit as distances
// to their edge, a grain, and the numbers printed on the sheets. Each piece is small, so that it fits between two frames.
import {
  BufferAttribute, BufferGeometry, Camera, CanvasTexture, CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MinEquation, NoColorSpace, OneFactor,
  RGBAFormat, RGFormat, RawShaderMaterial, RedFormat, RepeatWrapping, Scene, Sphere, UnsignedByteType, Vector4, WebGLArrayRenderTarget, WebGLRenderTarget, type WebGLRenderer,
} from 'three'
import { HIT, LENGTH } from '../strike'
import { drawn, swept, type Outline, type Point } from './figure'
import { BAND, ENCODE, PLIES, SPLIT } from './stack'

/** The part of a sheet that is kept for one moment, metres: it follows the fighter. */
export const BOX = [3, 2.5] as const
/** The hit is kept with its whole sweep, and beyond the box as far as the sheets go. */
const WHOLE = [3.96, 3.3] as const
export const FAR = [-2.1, -1.4, 6, 5.2] as const
const ACROSS = 1024
const ROWS = 4

const VERTEX = /* glsl */ `precision highp float; in vec2 position; in vec4 poly; uniform vec4 uDom; out vec2 q; flat out vec4 v;
void main() { q = position; v = poly; gl_Position = vec4((position - uDom.xy) / uDom.zw * 2. - 1., 0., 1.); }`
/** The distance to one outline, less inside. The smallest of all outlines stays: the hole is their union. */
const FRAGMENT = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D uPoints; uniform float uBand; in vec2 q; flat in vec4 v; out vec4 o;
${ENCODE}
vec2 P(int i) { return texelFetch(uPoints, ivec2(i & ${ACROSS - 1}, i / ${ACROSS}), 0).xy; }
void main() {
  int s = int(v.x), n = int(v.y); vec2 a = P(s), b = P(s + n - 1); float d = dot(q - a, q - a), g = 1.;
  for (int i = 0; i < n; i++) {
    vec2 c = P(s + i), e = b - c, w = q - c, k = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(k, k));
    bvec3 t = bvec3(q.y >= c.y, q.y < b.y, e.x * w.y > e.y * w.x); if (all(t) || all(not(t))) g = -g; b = c;
  }
  float r = g * sqrt(d) - .002; vec2 k = v.z > .5 ? vec2(uBand, r) : vec2(r, uBand);
  if (v.w > .5) k = vec2(min(k.x, k.y)); o = uBand > 1. ? vec4(k, 0., 1.) : vec4(enc(k.x), enc(k.y), 0., 1.);
}`

interface Sheets {
  frames: WebGLArrayRenderTarget
  plies: WebGLArrayRenderTarget
  far: WebGLRenderTarget
  grain: DataTexture
  digits: CanvasTexture
  /** For every frame: the corner of its box, the top of the hat. */
  boxes: Vector4[]
  /** For every moment: the corner of its box, one through its size. */
  plyBoxes: Vector4[]
  /** What is made once, each piece a few milliseconds. */
  work: (() => void)[]
  /** The pieces that cut all sheets for the form of a window: from how far the figure is seen where two materials meet, and
   *  how much of the sweep is left out. They cut into the same textures, whatever form these had. */
  cuts(far: number, from: number): (() => void)[]
  dispose(): void
}

/** The left edge of a box that holds these outlines in its middle. */
function corner(list: Outline[], wide: number): Point {
  const u = list.flatMap((o) => o.points.map((p) => p[0]))
  return [(Math.min(...u) + Math.max(...u) - wide) / 2, -0.24]
}

export function makeSheets(renderer: WebGLRenderer, low: boolean): Sheets {
  const fine = low ? [400, 334] : [704, 586],
    set = { type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const,
    frames = new WebGLArrayRenderTarget(fine[0], fine[1], LENGTH, { ...set, format: RedFormat }),
    plies = new WebGLArrayRenderTarget(fine[0], fine[1], PLIES * SPLIT + 1, { ...set, format: RGFormat }),
    wide = new WebGLRenderTarget(low ? 512 : 768, low ? 444 : 666, { ...set, type: HalfFloatType, format: RedFormat })
  const boxes = Array.from({ length: LENGTH }, () => new Vector4()),
    plyBoxes = Array.from({ length: PLIES * SPLIT + 1 }, () => new Vector4())

  const data = new Float32Array(ACROSS * ROWS * 4),
    points = new DataTexture(data, ACROSS, ROWS, RGBAFormat, FloatType),
    dom = new Vector4(),
    geometry = new BufferGeometry(),
    material = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uPoints: { value: points }, uDom: { value: dom }, uBand: { value: BAND } },
      depthTest: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor,
    }),
    mesh = new Mesh(geometry, material),
    scene = new Scene().add(mesh),
    camera = new Camera(),
    gl = renderer.getContext() as WebGL2RenderingContext
  mesh.frustumCulled = false
  geometry.boundingSphere = new Sphere()

  /** Draws the outlines into one layer: each as a box round itself, as far as distances are kept. */
  function bake(list: Outline[], target: WebGLArrayRenderTarget | WebGLRenderTarget, layer: number, box: readonly [number, number, number, number], band: number, one: boolean) {
    const at: number[] = [],
      poly: number[] = [],
      index: number[] = []
    let from = 0
    for (const { points: p, blade } of list) {
      const u = p.map((x) => x[0]),
        v = p.map((x) => x[1]),
        [l, r, d, t] = [Math.min(...u) - band, Math.max(...u) + band, Math.min(...v) - band, Math.max(...v) + band],
        c = at.length / 2
      p.forEach((x, i) => data.set(x, (from + i) * 4))
      at.push(l, d, r, d, r, t, l, t)
      for (let i = 0; i < 4; i++) poly.push(from, p.length, blade ? 1 : 0, one ? 1 : 0)
      index.push(c, c + 1, c + 2, c, c + 2, c + 3)
      from += p.length
    }
    points.needsUpdate = true
    geometry.dispose()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 2))
    geometry.setAttribute('poly', new BufferAttribute(new Float32Array(poly), 4))
    geometry.setIndex(index)
    dom.set(...box)
    material.uniforms.uBand.value = band
    const auto = renderer.autoClear,
      before = renderer.getRenderTarget()
    renderer.autoClear = false
    renderer.setRenderTarget(target, layer)
    gl.clearBufferfv(gl.COLOR, 0, band > 1 ? [band, band, 0, 1] : [1, 1, 0, 1])
    renderer.render(scene, camera)
    renderer.setRenderTarget(before)
    renderer.autoClear = auto
  }

  const [grain, fill] = makeGrain(),
    [digits, print] = makeDigits(),
    work: (() => void)[] = [fill, print, () => renderer.compile(scene, camera), ...[frames, plies, wide].map((x) => () => renderer.initRenderTarget(x))]
  function cuts(far: number, from: number) {
    const figure = drawn(far),
      { cut } = figure,
      red = swept(figure, from),
      hit = [...red.body.map((o) => ({ ...o, blade: false })), red.sweep]
    return [
      () => {
        const [x] = corner(hit, WHOLE[0])
        plyBoxes[0].set(x, -0.55, 1 / WHOLE[0], 1 / WHOLE[1])
        bake(hit, plies, 0, [x, -0.55, ...WHOLE], BAND, false)
      },
      () => bake(hit, wide, 0, FAR, 5, true),
      ...boxes.map((box, f) => () => {
        const list = cut(f),
          [x, y] = corner(list, BOX[0]),
          knob = list[KNOB].points,
          top = knob.reduce((a, b) => (b[1] > a[1] ? b : a))
        box.set(x, y, top[0], top[1])
        bake(list, frames, f, [x, y, ...BOX], BAND, true)
      }),
      ...plyBoxes.slice(1).map((box, i) => () => {
        const f = HIT + i / PLIES,
          list = i ? cut(f, f - 0.5 / PLIES, f + 0.5 / PLIES) : red.body,
          [x, y] = corner(list, BOX[0])
        box.set(x, y, 1 / BOX[0], 1 / BOX[1])
        bake(list, plies, i + 1, [x, y, ...BOX], BAND, false)
      }),
    ]
  }

  return {
    frames, plies, far: wide, grain, digits, boxes, plyBoxes, work, cuts,
    dispose() {
      for (const x of [frames, plies, wide, grain, digits, points, geometry, material]) x.dispose()
    },
  }
}

/** The place of the hat's knob in the list of parts. */
const KNOB = 10

function makeGrain(): [DataTexture, () => void] {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    t = new DataTexture(d, n, n)
  t.wrapS = t.wrapT = RepeatWrapping
  t.minFilter = t.magFilter = LinearFilter
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const layers = [1, 2, 4].map((k) => ({ k, a: Float32Array.from({ length: (n / k) ** 2 }, next) }))
  const at = ({ k, a }: (typeof layers)[number], x: number, y: number) => {
    const m = n / k,
      i = Math.floor(x / k),
      j = Math.floor(y / k),
      p = x / k - i,
      q = y / k - j,
      g = (c: number, e: number) => a[(e % m) * m + (c % m)]
    return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q
  }
  const fill = () => {
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const o = (y * n + x) * 4
        d[o] = 255 * (at(layers[0], x, y) * 0.25 + at(layers[1], x, y) * 0.35 + at(layers[2], x, y) * 0.4)
        d[o + 1] = 255 * at(layers[1], x, y)
        d[o + 2] = 255 * next()
        d[o + 3] = 255
      }
    t.needsUpdate = true
  }
  return [t, fill]
}

/** The numbers 0 to 35, six in a row, in the page's own type; drawn again when that has arrived. */
function makeDigits(): [CanvasTexture, () => void] {
  const size = 768,
    canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }),
    pen = canvas.getContext('2d')!,
    font = '700 96px Phudu',
    t = new CanvasTexture(canvas)
  t.format = RedFormat
  t.generateMipmaps = true
  t.minFilter = LinearMipmapLinearFilter
  t.colorSpace = NoColorSpace
  const write = () => {
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, size, size)
    pen.fillStyle = '#fff'
    pen.font = `${font}, system-ui`
    pen.textAlign = 'right'
    for (let i = 0; i < LENGTH; i++) pen.fillText(String(i), (i % 6) * 128 + 122, Math.floor(i / 6) * 128 + 98)
    t.needsUpdate = true
  }
  const print = () => {
    write()
    if (!document.fonts.check(font)) void document.fonts.load(font, '0123456789').then(write, () => {})
  }
  return [t, print]
}
