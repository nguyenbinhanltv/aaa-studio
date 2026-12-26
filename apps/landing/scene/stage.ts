// The stage of the front page: one canvas, one picture a frame. It follows the scroll, draws the chapter whose turn it is
// and, while that one comes in, the chapter before it on the other side of the cut; the same line cuts the words. It draws
// only while something moves, gives up sharpness before it gives up speed, and builds itself again after a lost context.
import { BufferAttribute, BufferGeometry, Camera, CustomBlending, GLSL3, LinearSRGBColorSpace, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Scene, Vector2, Vector4, WebGLRenderer } from 'three'
import { Scroll, type Place } from './scroll'
import { fit, stand, type Act } from './story'
import { ease, lerp, slim, type Chapter, type View } from './world'

export interface Told {
  dark(): boolean
  paused(): boolean
  /** Called after every picture, with the place in the story. */
  told(place: Place): void
  /** The graphics card is gone and has not come back, or has come back after that. */
  lost(gone: boolean): void
}

/** The cut leans as the strokes of the mark do: 19 to the right for 30 up. */
const LEAN = 19 / 30
const N = Math.hypot(1, LEAN)
/** Pixels of the page across the vermilion line. */
const LINE = 5
const NONE = 'polygon(0 0, 0 0, 0 0)'
const DENSE = { low: 1.75, high: 2 }
const STEPS = [1, 0.8, 0.64, 0.5]

/** Watches the time between pictures. A slow machine gets smaller and smaller ones until they come in time; when even the
 *  smallest do not, the largest that came as fast as any. So a steady 30 a second that no size improves, the browser saving
 *  power, keeps the full size. */
class Governor {
  level = 0
  private seen: number[] = []
  /** The time at each size tried since the last time all was well. */
  private readonly tried = new Map<number, number>()
  private settled = false
  /** True when the size of the picture has changed. */
  tick(dt: number) {
    if (this.settled || dt > 0.25) return false
    this.seen.push(dt)
    if (this.seen.length < 45) return false
    const median = this.seen.sort((a, b) => a - b)[22]
    this.seen = []
    if (median < 0.0215) {
      this.tried.clear()
      return false
    }
    this.tried.set(this.level, median)
    if (this.level < STEPS.length - 1) {
      this.level++
      return true
    }
    const best = Math.min(...this.tried.values())
    this.settled = true
    this.level = [...this.tried].find(([, time]) => time < best * 1.1)![0]
    return this.level < STEPS.length - 1
  }
}

const later = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 600 }) : setTimeout(run, 60))

export class Stage {
  readonly scroll: Scroll
  private readonly renderer: WebGLRenderer
  private readonly line: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly lines = new Scene()
  private readonly none = new Camera()
  private readonly governor = new Governor()
  private readonly low: boolean
  private chapters: (Chapter | undefined)[] = []
  private ready: boolean[] = []
  private readonly side = [new Vector4(), new Vector4()]
  private readonly lean: [number, number] = [0, 0]
  private readonly aim: [number, number] = [0, 0]
  private readonly offsets: number[] = []
  private fits: [number, number][] = []
  private fit: [number, number] | undefined
  private tall = false
  private stands: [number, number, number, number][] = []
  private readonly clips: string[] = []
  private width = 0
  private height = 0
  private ratio = 1
  private last = 0
  private time = 0
  private odd = false
  private asleep = false
  private stale = true
  private lost = false
  private warming = false
  private raf = 0
  private life = {}
  private dense = 0
  private late = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly acts: readonly Act[],
    private readonly page: Told,
    at?: readonly [number, number?],
  ) {
    this.low = slim()
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = LinearSRGBColorSpace
    this.renderer.autoClear = false
    this.renderer.setClearColor(0, 0)
    const quad = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)).setIndex([0, 1, 2, 2, 1, 3])
    this.line = new Mesh(
      quad,
      new RawShaderMaterial({
        glslVersion: GLSL3,
        uniforms: { uLine: { value: new Vector4() }, uSize: { value: new Vector2() }, uDark: { value: 0 } },
        // x of the line's foot, of its head, half its width; how strong
        vertexShader: `in vec3 position; uniform vec4 uLine; uniform vec2 uSize; out vec2 p;
          void main(){ p = position.xy; float x = mix(uLine.x, uLine.y, p.y) + p.x * uLine.z; gl_Position = vec4(x / uSize.x * 2. - 1., p.y * 2. - 1., 0., 1.); }`,
        fragmentShader: `precision highp float; in vec2 p; out vec4 o; uniform vec4 uLine; uniform float uDark;
          void main(){ float w = .16 + .84 * pow(4. * p.y * (1. - p.y), .7); float a = clamp((w - abs(p.x)) * uLine.z + .5, 0., 1.) * uLine.w; o = vec4(mix(vec3(.827, .188, .043), vec3(.886, .275, .11), uDark) * a, a); }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    )
    this.line.frustumCulled = false
    this.lines.add(this.line)
    this.scroll = new Scroll(
      acts.map((a) => a.section),
      acts.map((a) => a.words),
    )
    canvas.addEventListener('webglcontextlost', this.gone)
    canvas.addEventListener('webglcontextrestored', this.back)
    addEventListener('pointermove', this.point, { passive: true })
    document.addEventListener('visibilitychange', this.wake)
    addEventListener('scroll', this.wake, { passive: true }) // paused, the loop has stopped
    this.resize()
    if (at) this.scroll.go(...at)
    this.fetch(this.scroll.place.chapter)
    this.wake()
  }

  /** Something the picture depends on has changed. */
  touch = () => {
    this.stale = true
    this.wake()
  }

  private wake = () => {
    if (!this.raf && !document.hidden && !this.lost && !this.asleep) {
      this.last = 0
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  /** Shows a chapter at once: the moment `t` of it, or where it rests. */
  go(i: number, t?: number) {
    this.scroll.go(i, t)
    this.touch()
  }

  /** Stops drawing while the page shows its chapters another way, and goes on. */
  sleep(asleep: boolean) {
    this.asleep = asleep
    if (asleep) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
      for (const { words } of this.acts) {
        words.style.clipPath = ''
        words.removeAttribute('data-away')
      }
      this.clips.length = 0
    } else this.resize()
  }

  private gone = (e: Event) => {
    e.preventDefault()
    this.lost = true
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.canvas.style.visibility = 'hidden'
    // now, while there is nothing to delete: the next context does not know what this one held
    this.empty()
    clearTimeout(this.late)
    this.late = window.setTimeout(() => {
      this.scroll.settle()
      this.page.lost(true)
    }, 1200)
  }

  private back = () => {
    this.lost = false
    clearTimeout(this.late)
    this.page.lost(false)
    this.canvas.style.visibility = ''
    this.fetch(this.scroll.place.chapter)
    this.touch()
  }

  private point = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    this.aim[0] = (e.clientX / innerWidth) * 2 - 1
    this.aim[1] = (e.clientY / innerHeight) * 2 - 1
    this.wake()
  }

  /** Takes the size of the window. A change of the height alone, a phone's bars coming and going, leaves the canvas as it is. */
  resize() {
    const width = this.canvas.clientWidth,
      height = this.canvas.clientHeight
    this.scroll.measure()
    this.acts.forEach((a, i) => (this.offsets[i] = a.words.getBoundingClientRect().left))
    if (width !== this.width || Math.abs(height - this.height) > 1 || devicePixelRatio !== this.dense) {
      this.width = width
      this.height = height
      this.sharpen()
    }
    this.tall = width / height < 0.9
    this.stands = this.acts.map((a) => stand(a.words))
    this.fits = this.tall ? this.acts.map((a) => fit(a, width)) : []
    this.scroll.follow(0)
    this.touch()
  }

  private sharpen() {
    this.dense = devicePixelRatio
    this.ratio = Math.min(devicePixelRatio, this.low ? DENSE.low : DENSE.high) * STEPS[this.governor.level]
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.width, this.height, false)
  }

  /** Fetches a chapter and then the others, nearest first. One whose file does not come leaves its words alone on the paper and
   *  holds up no other; a browser asks for the file again only when the page is loaded again. */
  private fetch(first: number) {
    const life = this.life,
      order = this.acts.map((_, i) => i).sort((a, b) => Math.abs(a - first - 0.1) - Math.abs(b - first - 0.1))
    const next = async () => {
      const i = order.shift()
      if (i === undefined || life !== this.life) return
      const made = await this.acts[i].load(this.renderer, this.low, life).catch(() => undefined)
      if (life !== this.life) return
      if (made) {
        this.chapters[i] = made
        this.touch()
        this.warm()
      }
      if (i === first) later(next)
      else void next()
    }
    void next()
  }

  /** Makes what the next chapters need, a small piece at a time, while nothing moves. */
  private warm() {
    if (this.warming) return
    this.warming = true
    const life = this.life
    const step = () => {
      this.warming = false
      if (life !== this.life || this.lost) return
      const here = this.scroll.place.chapter,
        i = this.chapters.map((_, k) => k).filter((k) => !this.ready[k] && this.chapters[k]).sort((a, b) => Math.abs(a - here - 0.1) - Math.abs(b - here - 0.1))[0]
      if (i === undefined) return
      if (!this.busy) this.ready[i] = this.chapters[i]!.warm()
      this.warming = true
      later(step)
    }
    later(step)
  }
  private busy = false

  private frame = (now: number) => {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60,
      paused = this.page.paused()
    this.last = now
    // a window that is moved to a sharper screen keeps its size, so nothing else tells
    if (devicePixelRatio !== this.dense) this.resize()
    const moved = this.scroll.follow(dt)
    let leaning = false
    for (const i of [0, 1] as const) {
      const d = (paused ? 0 : this.aim[i]) - this.lean[i]
      if (Math.abs(d) > 0.002) {
        this.lean[i] += d * (1 - Math.exp(-dt * 4))
        leaning = true
      }
    }
    this.busy = moved
    const alive = !!this.chapters[this.scroll.place.chapter]
    if (alive) this.time = paused ? Math.max(this.time, 4) : this.time + dt
    // what only sways in the wind is drawn every other time
    this.odd = !this.odd
    const opening = this.time < 4 && this.scroll.place.chapter === 0
    if (moved || leaning || this.stale || opening || (!paused && this.odd)) {
      this.stale = false
      this.draw()
      if (moved && this.governor.tick(dt)) {
        this.sharpen()
        this.draw()
      }
    }
    this.raf = 0
    if ((moved || leaning || this.stale || !paused) && !document.hidden && !this.asleep) this.raf = requestAnimationFrame(this.frame)
  }

  private draw() {
    const place = this.scroll.place,
      { chapter: i, t, cut } = place,
      { width, height } = this.canvas,
      r = this.renderer
    r.setRenderTarget(null)
    r.clear()
    // both sides of the cut are seen through the same camera, which goes from the place of the one to that of the other
    if (this.tall) {
      const k = ease(0, 0.6, cut),
        [from, to] = [this.fits[Math.max(0, i - 1)], this.fits[i]]
      this.fit = [lerp(from[0], to[0], k), lerp(from[1], to[1], k) * this.ratio]
    } else this.fit = undefined
    // the line goes quickly over the empty edges of the picture and slowly over the figure
    const slow = 0.5 * cut + 0.5 * (0.5 + 4 * (cut - 0.5) ** 3),
      reach = (height * LEAN) / 2 + 12 * this.ratio,
      x = -reach + slow * (width + 2 * reach),
      cutting = cut < 1,
      joined = this.acts[i].joined
    if (cutting && !joined) {
      const nx = -1 / N,
        ny = LEAN / N,
        d = nx * x + ny * (height / 2),
        left = Math.ceil(Math.min(width, Math.max(0, x + reach))),
        right = Math.floor(Math.min(width, Math.max(0, x - reach)))
      if (right < width) this.paint(i - 1, 1, this.side[0].set(-nx, -ny, -d, 0), [right, 0, width - right, height])
      if (left > 0) this.paint(i, t, this.side[1].set(nx, ny, d, 0), [0, 0, left, height])
    } else this.paint(i, t, this.side[0].set(0, 0, -1, 0), [0, 0, width, height])
    if (cutting) {
      const half = (height * LEAN) / 2,
        u = this.line.material.uniforms
      u.uLine.value.set(x - half, x + half, (LINE / 2) * this.ratio * N, 1)
      u.uSize.value.set(width, height)
      u.uDark.value = this.page.dark() ? 1 : 0
      r.render(this.lines, this.none)
    }
    this.canvas.parentElement!.toggleAttribute('data-front', i === 0)
    this.clip(i, cutting ? x / this.ratio : undefined)
    this.page.told(place)
  }

  private paint(i: number, t: number, side: Vector4, box: View['box']) {
    const chapter = this.chapters[i],
      { width, height } = this.canvas,
      [left, top, right, bottom] = this.stands[i].map((v) => v * this.ratio)
    chapter?.draw(t, { width, height, ratio: this.ratio, tall: this.tall, fit: this.fit, dark: this.page.dark(), low: this.low, time: this.time, side, box, lean: this.lean, words: [left, top, right, bottom] })
    this.renderer.setRenderTarget(null)
  }

  /** The words of a chapter stand left of the line, those of the one before it right of it; all others are cut away. They
   *  stay in the page, so a keyboard and a screen reader find them, and stand where their chapter rests, so that the browser
   *  goes there when it looks for a word (page.css, data-away). */
  private clip(i: number, x?: number) {
    const h = this.scroll.pin,
      up = (this.height / 2) * LEAN
    this.acts.forEach(({ words }, k) => {
      let clip = NONE
      if (k === i && x === undefined) clip = 'none'
      else if (x !== undefined && (k === i || k === i - 1)) {
        const top = (x + up - this.offsets[k]).toFixed(1),
          foot = (x + up - h * LEAN - this.offsets[k]).toFixed(1),
          far = k === i ? '-9999px' : '9999px'
        clip = `polygon(${far} 0, ${top}px 0, ${foot}px ${h}px, ${far} ${h}px)`
      }
      if (this.clips[k] === clip) return
      words.style.clipPath = this.clips[k] = clip
      words.toggleAttribute('data-away', clip === NONE)
    })
  }

  private empty() {
    this.life = {}
    this.warming = false
    for (const c of this.chapters) c?.dispose()
    this.chapters = []
    this.ready = []
  }
}
