// Where the visitor is in the story. The page scrolls natively; a spring follows it so that a notched wheel moves the camera
// smoothly. A jump (a link, a key, a dragged bar) is not followed but taken at once.

/** Seconds after which half of the way is made up. */
const WHEEL = 0.08
const TOUCH = 0.05
/** Screens; a longer way in one frame is a jump. */
const JUMP = 1.6

export interface Place {
  /** The chapter whose turn it is, and how far it has played, 0 to 1. */
  chapter: number
  t: number
  /** How far it has been cut in, 0 to 1; 1 for the first. */
  cut: number
}

export class Scroll {
  /** The height that is pinned, in pixels: the smallest the window gets while the browser's bars show. */
  pin = 1
  private from: number[] = []
  private long: number[] = []
  private x = -1
  private v = 0
  private readonly half = matchMedia('(pointer: coarse)').matches ? TOUCH : WHEEL

  constructor(
    private readonly sections: readonly HTMLElement[],
    private readonly words: readonly HTMLElement[],
  ) {}

  measure() {
    this.pin = this.words[0].offsetHeight || innerHeight
    let at = 0
    this.from = []
    this.long = this.sections.map((s) => {
      this.from.push(at)
      const len = (Number.parseFloat(s.style.getPropertyValue('--len')) / 100) * this.pin
      at += len
      return len
    })
  }

  /** Follows the page for `dt` seconds. True while it is still on its way. */
  follow(dt: number): boolean {
    const to = Math.max(0, scrollY),
      gap = this.x - to
    if (this.x < 0 || Math.abs(gap) > JUMP * this.pin) {
      this.x = to
      this.v = 0
      return gap !== 0
    }
    if (gap === 0 && this.v === 0) return false
    const w = 1.678 / this.half,
      e = Math.exp(-w * dt),
      k = (this.v + w * gap) * dt
    this.x = to + (gap + k) * e
    this.v = (this.v - w * k) * e
    if (Math.abs(this.x - to) < 0.2 && Math.abs(this.v) < 4) {
      this.x = to
      this.v = 0
    }
    return true
  }

  get place(): Place {
    let i = this.from.length - 1
    while (i > 0 && this.x < this.from[i]) i--
    const on = this.x - this.from[i]
    return { chapter: i, t: Math.min(1, on / this.long[i]), cut: i ? Math.min(1, on / this.pin) : 1 }
  }

  /** The same to come back to with `go`: past 1 below the last chapter, where the page's foot is. */
  get moment(): [number, number] {
    const { chapter } = this.place
    return [chapter, (this.x - this.from[chapter]) / this.long[chapter]]
  }

  /** Goes to a chapter at once: to the moment `t` of it, or where it rests. */
  go(i: number, t?: number) {
    scrollTo({ top: Math.round(t === undefined ? this.rest(i) : this.from[i] + t * this.long[i]), behavior: 'instant' })
    this.settle()
  }

  /** Is where the page is, without a way there. */
  settle() {
    this.x = Math.max(0, scrollY)
    this.v = 0
  }

  /** The place in the page where a chapter rests. */
  rest(i: number) {
    return this.from[i] + (Number.parseFloat(this.sections[i].style.getPropertyValue('--rest')) / 100) * this.pin
  }
}
