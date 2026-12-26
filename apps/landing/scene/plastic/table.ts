// The table the plastic stands on: its lamp and lens, the pictures in between and the passes that make them (shaders.ts).
// It owns everything that lives on the graphics card. Both plastic chapters share one table.
import { BufferAttribute, BufferGeometry, Camera, CanvasTexture, Color, CustomBlending, DepthTexture, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PerspectiveCamera, RawShaderMaterial, RedFormat, RGFormat, Scene, SrcColorFactor, UnsignedIntType, UnsignedShortType, Vector2, Vector3, Vector4, WebGLRenderTarget, ZeroFactor, type IUniform, type ShaderMaterialParameters, type WebGLRenderer } from 'three'
import { place, reach, type Shot, type View } from '../world'
import { CLEAR, CLEAR_VERTEX, CORNERS, FLOOR, FLOOR_VERTEX, FULL, MARK, MARK_VERTEX, NOTHING, partsVertex, PLASTIC, POOL, TOGETHER } from './shaders'
import { NUMBERS, print } from './print'
import type { Shape } from './solids'

/** What is on the table in one picture. */
interface Look {
  shot: Shot
  /** The middle of what the lamp lights, and metres from there to the rim of its light. */
  aim: Vector3
  reach: number
  /** Degrees the lamp stands to the left of the lens, and above. */
  lamp?: readonly [number, number]
  /** The part of the floor that takes shadows: x, z of its middle, half its width; how dark they are, 0 to 1. */
  floor: readonly [number, number, number, number]
  /** What stands on the floor: x, z, how it is turned; half its size, how soft and how strong its shade is. */
  feet?: readonly (readonly [number, number, number, number, number, number, number])[]
  /** The wind in the scarf, 0 to 1. */
  wind?: number
  /** Where the picture ends in a tall composition, shadows included, in parts of its height. */
  ends: number
  /** Lines, dots and tags over the picture: from, to in pixels, half width, kind, strength, what. */
  marks?: number[]
}
/** Kinds of marks. */
export const INKED = 0
export const REDDENED = 1
export const TAG = 2

/** Places a bag may have. All bags have the same number, so that they share one program. */
const SLOTS = 44
/** A bag of rigid parts drawn in one call: one matrix for each. */
export class Piece {
  readonly at = Array.from({ length: SLOTS }, () => new Matrix4())
  readonly mesh: Mesh<BufferGeometry, RawShaderMaterial>
  readonly shade?: Mesh<BufferGeometry, RawShaderMaterial>
  constructor(table: Table, geometry: BufferGeometry, throws: boolean) {
    const own = { ...table.u, uParts: { value: this.at } }
    this.mesh = table.mesh(geometry, own, partsVertex(SLOTS, false), PLASTIC)
    if (throws) this.shade = table.mesh(geometry, own, partsVertex(SLOTS, true), NOTHING, { side: DoubleSide })
  }
}

const COLOURS = {
  light: { ground: [252, 252, 253], ink: [34, 36, 43], red: [211, 48, 11], sun: [0.88, 0.868, 0.845], shade: [0.44, 0.455, 0.49], rim: 0, hold: 1, tones: [['#e9e9e6', 0.4, 1.5, 0.12, 0.45, 1.5], ['#212329', 0.42, 1.1, 0.02, 0, 3.5], ['#181a20', 0.36, 1, 0.01, 0, 7], ['#e0360e', 0.38, 1.1, 0.16, 0.25, 1.1], ['#a9adb4', 0.42, 1.4, 0.1, 0.3, 1.4], ['#1b1d23', 0.5, 0.8, 0, 0, 0.5]], room: [[0.17, 0.178, 0.196], [0.33, 0.342, 0.362], [0.42, 0.432, 0.455], [0.27, 0.268, 0.27], [0.28, 0.29, 0.31], [0.23, 0.238, 0.256]] },
  dark: { ground: [13, 14, 18], ink: [241, 242, 244], red: [226, 70, 28], sun: [0.86, 0.85, 0.83], shade: [0.2, 0.2, 0.22], rim: 0.16, hold: 7, tones: [['#d9dbe0', 0.42, 1.4, 0.1, 0.2, 1.8], ['#383c47', 0.42, 1.3, 0.04, 0, 3], ['#f1f2f0', 0.36, 1.2, 0.1, 0.1, 2], ['#ee4a1c', 0.38, 1.1, 0.16, 0.2, 1.1], ['#7b808c', 0.42, 1.4, 0.08, 0.2, 1.6], ['#2b2e38', 0.5, 1, 0, 0, 0.5]], room: [[0.09, 0.096, 0.115], [0.2, 0.21, 0.235], [0.26, 0.27, 0.3], [0.1, 0.1, 0.112], [0.17, 0.178, 0.2], [0.12, 0.125, 0.142]] },
} as const
/** What clear vermilion takes from light, in metres of plastic, and what it holds. */
const TAKE = [26, 230, 340] as const
const HOLD = [0.34, 0.016, 0.003] as const

const D = Math.PI / 180
const HALF = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
type Uniforms = Record<string, IUniform>

export class Table {
  readonly camera = new PerspectiveCamera()
  /** The things on it. Set `visible` before a draw. */
  readonly parts = new Scene()
  readonly u: Uniforms = {
    uSun: { value: new Vector3() },
    uRight: { value: new Vector3() },
    uUp: { value: new Vector3() },
    uSunCol: { value: new Vector3() },
    uAmb: { value: Array.from({ length: 6 }, () => new Vector3()) },
    uTone: { value: Array.from({ length: 6 }, () => new Vector4()) },
    uGlaze: { value: Array.from({ length: 6 }, () => new Vector4()) },
    uLamp: { value: new Matrix4() },
    uShadow: { value: new Vector3() },
    uRim: { value: 0 },
    uWind: { value: new Vector2() },
    tShadow: { value: null },
    tPrint: { value: null },
    uGround: { value: new Vector3() },
    uInk: { value: new Vector3() },
    uRed: { value: new Vector3() },
    uShade: { value: new Vector3() },
    uSpot: { value: new Vector4() },
    uFoot: { value: Array.from({ length: 16 }, () => new Vector4()) },
    uSoft: { value: new Vector2() },
    uMap: { value: 0 },
    uSize: { value: new Vector2() },
    tPool: { value: null },
    uEdge: { value: new Vector4() },
    uDark: { value: 1 },
    uTake: { value: new Vector4(...TAKE, 0) },
    uHold: { value: new Vector4() },
    tCol: { value: null },
    tDepth: { value: null },
    tCorners: { value: null },
    uLens: { value: new Vector4() },
    uReach: { value: new Vector4() },
    uClip: { value: new Vector2() },
    uFit: { value: new Vector4() },
    uSoften: { value: 0 },
    uAlong: { value: 0 },
    uSide: { value: new Vector4() },
    uCanvas: { value: new Vector2() },
    uDigits: { value: new Vector4(...NUMBERS) },
    uRatio: { value: 1 },
  }
  private readonly lamp = new OrthographicCamera()
  private readonly none = new Camera()
  private readonly shades = new Scene()
  private readonly shadow: WebGLRenderTarget
  private readonly pool: WebGLRenderTarget
  private main?: WebGLRenderTarget
  private corners?: WebGLRenderTarget
  private readonly full = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  private readonly quad = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)).setIndex([0, 1, 2, 0, 2, 3])
  private readonly pieces: Piece[] = []
  private readonly passes: Record<'pool' | 'corners' | 'together' | 'marks', Scene>
  private readonly tags = new InstancedBufferGeometry()
  private readonly from = new InstancedBufferAttribute(new Float32Array(96 * 4), 4).setUsage(DynamicDrawUsage)
  private readonly how = new InstancedBufferAttribute(new Float32Array(96 * 4), 4).setUsage(DynamicDrawUsage)
  private readonly clears: Mesh[] = []
  private print?: CanvasTexture
  /** The canvas: its width, its height, how much of that is used from the top. */
  private canvas: [number, number, number] = [0, 0, 0]
  private tiny?: WebGLRenderTarget
  private readonly floor: Mesh
  private readonly first: Piece
  private dark?: boolean

  constructor(
    private readonly renderer: WebGLRenderer,
    readonly low: boolean,
  ) {
    const near = { minFilter: NearestFilter, magFilter: NearestFilter } as const,
      size = low ? 768 : 1024
    this.shadow = new WebGLRenderTarget(size, size, { format: RedFormat, ...near, depthTexture: new DepthTexture(size, size, UnsignedShortType) })
    this.pool = new WebGLRenderTarget(low ? 256 : 512, low ? 256 : 512, { format: RGFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
    const { u } = this
    u.tShadow.value = this.shadow.depthTexture
    u.tPool.value = this.pool.texture
    u.uMap.value = this.pool.width
    const pass = (mesh: Mesh) => new Scene().add(mesh),
      whole = (fragment: string, more = {}) => pass(this.mesh(this.full, u, FULL, fragment, { depthTest: false, depthWrite: false, ...more })),
      over = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false } as const
    this.tags.setIndex(this.quad.index).setAttribute('position', this.quad.attributes.position).setAttribute('aFrom', this.from).setAttribute('aHow', this.how)
    this.passes = {
      pool: whole(POOL),
      corners: whole(CORNERS.replaceAll('TAPS', low ? '6' : '10')),
      together: whole(TOGETHER, over),
      marks: pass(this.mesh(this.tags, u, MARK_VERTEX, MARK, over)),
    }
    this.floor = this.mesh(this.quad, u, FLOOR_VERTEX, FLOOR, { side: DoubleSide, depthTest: false, depthWrite: false })
    this.floor.renderOrder = -1
    this.parts.add(this.floor)
    this.first = new Piece(this, this.full, true)
  }

  mesh(geometry: BufferGeometry, uniforms: Uniforms, vertexShader: string, fragmentShader: string, more: ShaderMaterialParameters = {}) {
    const mesh = new Mesh(geometry, new RawShaderMaterial({ glslVersion: GLSL3, uniforms, vertexShader, fragmentShader, blending: NoBlending, side: FrontSide, ...more }))
    mesh.frustumCulled = false
    mesh.matrixAutoUpdate = false
    return mesh
  }

  /** Puts a bag of parts on the table. */
  piece(geometry: BufferGeometry, throws = true) {
    const p = new Piece(this, geometry, throws)
    this.pieces.push(p)
    this.parts.add(p.mesh)
    if (p.shade) this.shades.add(p.shade)
    return p
  }
  /** The first shapes of a bag that is on the table already. */
  some({ mesh }: Piece, count: number) {
    const all = mesh.geometry,
      g = new BufferGeometry().setIndex(all.index)
    for (const name in all.attributes) g.setAttribute(name, all.attributes[name])
    g.setDrawRange(0, all.userData.ends[count - 1])
    return g
  }
  /** A thing of clear vermilion. */
  clear(geometry: BufferGeometry) {
    const kind = (shine: boolean) => {
      const m = this.mesh(geometry, { ...this.u, uShine: { value: shine } }, CLEAR_VERTEX, CLEAR, { transparent: true, blending: CustomBlending, blendSrc: shine ? OneFactor : ZeroFactor, blendDst: shine ? OneFactor : SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, depthWrite: false })
      m.renderOrder = shine ? 3 : 2
      this.clears.push(m)
      this.parts.add(m)
      return m
    }
    return [kind(false), kind(true)]
  }
  /** Prints the sheet for the card and the number tags. */
  ink() {
    const sheet = new CanvasTexture(print(() => (sheet.needsUpdate = true)))
    sheet.flipY = false
    sheet.minFilter = LinearMipmapLinearFilter
    sheet.anisotropy = 4
    this.print = sheet
    this.u.tPrint.value = sheet
    this.renderer.initTexture(sheet)
  }

  /** The picture between: as large as its part of the canvas, or as large as the memory allows. A tall canvas leaves out
   *  what lies under the picture; the picture moves during a cut, so its place only grows, by steps, until the canvas changes. */
  private fit(view: View, ends: number) {
    if (view.width !== this.canvas[0] || view.height !== this.canvas[1]) this.canvas = [view.width, view.height, 0]
    const [k0, down] = view.fit ?? [Math.min(1, view.height / reach(view.width)), 0],
      step = view.height / 16,
      deep = view.tall ? Math.min(view.height, Math.ceil((k0 * ends * reach(view.width) + down) / step) * step) : view.height
    this.canvas[2] = Math.max(this.canvas[2], Math.round(deep))
    const under = view.height - this.canvas[2],
      wide = view.width,
      high = view.height - under,
      many = wide * high,
      samples = !this.low && many <= 1.36e6 ? 4 : 2,
      room = this.low ? 0.72e6 : samples === 4 ? many : 3e6,
      k = Math.min(1, Math.sqrt(room / many)),
      [w, h] = [Math.round(wide * k), Math.round(high * k)]
    if (!this.main || this.main.width !== w || this.main.height !== h || this.main.samples !== samples) {
      this.main?.dispose()
      this.corners?.dispose()
      this.main = new WebGLRenderTarget(w, h, { samples, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(w, h, UnsignedIntType) })
      this.corners = new WebGLRenderTarget(w, h, { format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
      this.u.tCol.value = this.main.texture
      this.u.tDepth.value = this.main.depthTexture
      this.u.tCorners.value = this.corners.texture
    }
    return { main: this.main, corners: this.corners!, under, k: w / wide }
  }

  private paint(dark: boolean) {
    if (dark === this.dark) return
    this.dark = dark
    const { u } = this,
      c = COLOURS[dark ? 'dark' : 'light'],
      hue = new Color()
    for (const [name, v] of [['uGround', c.ground], ['uInk', c.ink], ['uRed', c.red]] as const) u[name].value.fromArray(v).divideScalar(255)
    u.uSunCol.value.fromArray(c.sun)
    u.uShade.value.fromArray(c.shade)
    u.uRim.value = c.rim
    u.uHold.value.set(...HOLD, 0).multiplyScalar(c.hold)
    c.room.forEach((v, i) => u.uAmb.value[i].fromArray(v))
    c.tones.forEach(([hex, rough, shine, carried, flag, window], i) => {
      hue.set(hex)
      u.uTone.value[i].set(hue.r, hue.g, hue.b, rough)
      u.uGlaze.value[i].set(shine, carried, flag, window)
    })
  }

  /** Where a point of the world lies on the canvas, in pixels from its lower left corner, for the shot that is set. */
  spot(p: Vector3, view: View) {
    const q = p.clone().project(this.camera)
    return [(q.x * 0.5 + 0.5) * view.width, (q.y * 0.5 + 0.5) * view.height] as const
  }
  /** Metres in a pixel of the canvas at a distance from the lens. */
  pixel(far: number, view: View) {
    return far / ((this.camera.projectionMatrix.elements[5] * view.height) / 2)
  }
  /** Sets the camera, so that marks can be laid before the picture is drawn. */
  aim(shot: Shot, view: View) {
    place(this.camera, shot, view)
    const far = this.camera.position.distanceTo(new Vector3(...shot.at))
    this.camera.near = Math.max(0.2, far - 6)
    this.camera.far = far + 9
    this.camera.updateProjectionMatrix()
  }

  /** Has the program of one thing made, which the graphics card does beside the page, or draws the thing alone, a few
   *  pixels large, so that nothing of it is left for the first picture. */
  ready(mesh: Mesh, draw: boolean) {
    const { renderer: r } = this,
      alone = new Scene()
    alone.children = [mesh]
    if (!draw) return void r.compile(alone, this.camera)
    const before = r.getRenderTarget()
    r.setRenderTarget((this.tiny ??= new WebGLRenderTarget(4, 4)))
    r.render(alone, this.none)
    r.setRenderTarget(before)
  }
  /** One of each program that every picture uses: the parts, their shadow, the floor and the four passes. */
  usual(k: number) {
    const { mesh, shade } = this.first
    return [mesh, shade!, this.floor, ...Object.values(this.passes).map((s) => s.children[0] as Mesh)][k]
  }

  /** Draws the picture. `aim` has set the camera. */
  draw(look: Look, view: View) {
    const { renderer: r, u, camera, lamp } = this,
      { main, corners, under, k } = this.fit(view, look.ends),
      before = { target: r.getRenderTarget(), auto: r.autoClear, colour: r.getClearColor(new Color()), alpha: r.getClearAlpha(), cut: r.getScissor(new Vector4()), cuts: r.getScissorTest() },
      ground = new Color()
    this.paint(view.dark)
    r.autoClear = false
    // the lamp goes with the lens: the figure turns, the light stays
    const [left, up] = look.lamp ?? [52, 50],
      az = (look.shot.az - left) * D,
      sun = u.uSun.value.set(Math.sin(az) * Math.cos(up * D), Math.sin(up * D), Math.cos(az) * Math.cos(up * D)) as Vector3,
      e = look.reach,
      deep = e * 3.4
    lamp.left = lamp.bottom = -e
    lamp.right = lamp.top = e
    lamp.near = 0
    lamp.far = deep
    lamp.position.copy(look.aim).addScaledVector(sun, deep / 2)
    lamp.lookAt(look.aim)
    lamp.updateMatrixWorld()
    lamp.updateProjectionMatrix()
    u.uRight.value.setFromMatrixColumn(lamp.matrixWorld, 0)
    u.uUp.value.setFromMatrixColumn(lamp.matrixWorld, 1)
    u.uLamp.value.copy(HALF).multiply(lamp.projectionMatrix).multiply(lamp.matrixWorldInverse)
    u.uShadow.value.set(this.shadow.width, (e / this.shadow.width) * 3, (2 * e) / deep)
    u.uSoft.value.set(deep, 0.11)
    u.uSpot.value.set(look.floor[0], look.floor[1], look.floor[2], 0)
    u.uDark.value = look.floor[3]
    u.uWind.value.set(view.time, look.wind ?? 0)
    for (let i = 0; i < 8; i++) {
      const f = look.feet?.[i]
      u.uFoot.value[i * 2].set(f?.[0] ?? 0, f?.[1] ?? 0, Math.cos(f?.[2] ?? 0), Math.sin(f?.[2] ?? 0))
      u.uFoot.value[i * 2 + 1].set(f?.[3] ?? 0, f?.[4] ?? 0, f?.[5] ?? 1, f?.[6] ?? 0)
    }
    for (const p of this.pieces) if (p.shade) p.shade.visible = p.mesh.visible
    r.setRenderTarget(this.shadow)
    r.clear()
    r.render(this.shades, lamp)
    r.setRenderTarget(this.pool)
    r.render(this.passes.pool, this.none)

    // the picture, in its own size: only the part that is on this side of the cut
    const [w, h] = [view.width * k, view.height * k],
      foot = main.height - h,
      [x, y, bw, bh] = view.box,
      x0 = Math.max(0, Math.floor(x * k) - 4),
      y0 = Math.max(0, Math.floor(y * k + foot) - 4),
      box = [x0, y0, Math.max(1, Math.min(main.width, Math.ceil((x + bw) * k) + 4) - x0), Math.max(1, Math.min(main.height, Math.ceil((y + bh) * k + foot) + 4) - y0)] as const
    main.viewport.set(0, foot, w, h)
    for (const t of [main, corners]) {
      t.scissor.set(...box)
      t.scissorTest = true
    }
    u.uEdge.value.set(main.width, main.height, 0, 0)
    r.setRenderTarget(main)
    r.setClearColor(ground.setRGB(...(u.uGround.value.toArray() as [number, number, number])), 1)
    r.clear()
    r.render(this.parts, camera)
    const m = camera.projectionMatrix.elements
    // the picture between shows the upper part of the lens
    const q = h / main.height
    u.uLens.value.set(m[0], m[5] * q, m[8], (m[9] + 1) * q - 1)
    u.uClip.value.set(camera.near, camera.far)
    u.uReach.value.set(0.13, 1.2, 1.25, 90 * k * view.ratio)
    u.uSize.value.set(main.width, main.height)
    r.setRenderTarget(corners)
    r.render(this.passes.corners, this.none)

    r.setRenderTarget(before.target)
    const css = r.getPixelRatio()
    r.setScissorTest(true)
    r.setScissor(x / css, y / css, bw / css, bh / css)
    u.uSide.value.copy(view.side)
    u.uFit.value.set(0, under, 1 / view.width, 1 / (view.height - under))
    u.uSoften.value = k > 0.99 ? 0 : this.low ? 0.4 : 1
    u.uAlong.value = this.low ? 0 : 2.2
    r.render(this.passes.together, this.none)
    const marks = look.marks?.length ?? 0
    if (marks) {
      const n = Math.min(96, marks / 8)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 4; j++) {
          this.from.array[i * 4 + j] = look.marks![i * 8 + j]
          this.how.array[i * 4 + j] = look.marks![i * 8 + 4 + j]
        }
      this.from.needsUpdate = true
      this.how.needsUpdate = true
      this.tags.instanceCount = n
      u.uCanvas.value.set(view.width, view.height)
      u.uRatio.value = view.ratio
      u.uDigits.value.w = (view.width / view.ratio < 700 ? 20 : 24) * view.ratio
      r.render(this.passes.marks, this.none)
    }
    r.setScissor(before.cut)
    r.setScissorTest(before.cuts)
    r.setClearColor(before.colour, before.alpha)
    r.autoClear = before.auto
  }

  dispose() {
    for (const scene of [this.parts, this.shades, ...Object.values(this.passes)])
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.geometry.dispose()
        o.material.dispose()
      })
    this.first.mesh.material.dispose()
    this.first.shade!.material.dispose()
    for (const t of [this.shadow, this.pool, this.main, this.corners, this.tiny]) {
      t?.depthTexture?.dispose()
      t?.dispose()
    }
    this.print?.dispose()
  }
}

/** Shapes as one bag for the graphics card: the number of the shape is the number of its part. */
export function bag(shapes: readonly Shape[]): BufferGeometry {
  const corners = shapes.reduce((s, g) => s + g.t.length, 0),
    p = new Float32Array(corners * 3),
    n = new Int8Array(corners * 4),
    kind = new Uint8Array(corners * 4),
    printed = shapes.some((s) => s.uv.length),
    uv = new Float32Array(printed ? corners * 2 : 0),
    index = new Uint32Array(shapes.reduce((s, g) => s + g.i.length, 0))
  const ends: number[] = []
  let at = 0,
    first = 0
  shapes.forEach((s, part) => {
    p.set(s.p, first * 3)
    if (printed) uv.set(s.uv, first * 2)
    for (let i = 0; i < s.t.length; i++) {
      for (let k = 0; k < 3; k++) n[(first + i) * 4 + k] = Math.round(s.n[i * 3 + k] * 127)
      kind[(first + i) * 4] = s.t[i]
      kind[(first + i) * 4 + 1] = part
    }
    for (const i of s.i) index[at++] = i + first
    ends.push(at)
    first += s.t.length
  })
  const g = new BufferGeometry()
  g.userData.ends = ends
  g.setAttribute('position', new BufferAttribute(p, 3)).setAttribute('normal', new BufferAttribute(n, 4, true)).setAttribute('aKind', new BufferAttribute(kind, 4))
  if (printed) g.setAttribute('uv', new BufferAttribute(uv, 2))
  return g.setIndex(new BufferAttribute(index, 1))
}
