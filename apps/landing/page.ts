// The front page's own script (docs/planning/landing.md). The words are in page.html and read without it. Here the story is
// started once they stand: played, with one canvas behind pinned chapters, or still, with one picture a chapter, where motion
// is not wanted or the window is too low. The rest is what the visitor's hands do.
import { onTheme } from '../studio/ui/theme'
import { blow } from './blow'
import type { Place } from './scene/scroll'
import type { Stage } from './scene/stage'

const vi = document.documentElement.lang === 'vi'
const root = document.documentElement
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const chapters = [...document.querySelectorAll<HTMLElement>('.chapter')]
const words = chapters.map((c) => c.querySelector<HTMLElement>('.words')!)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const dark = () => root.dataset.theme === 'dark'
const hold = $<HTMLButtonElement>('hold')

const TEXT = vi
  ? {
      pause: 'Dừng chuyển động', // words: both
      copied: 'Đã chép', // words: both
      marked: 'Trình duyệt không cho chép. Các lệnh đã được chọn sẵn.', // words: both
      fits: 'Vừa khít.', // words: both
      effect: 'Hiệu ứng', // words: both
      sound: 'Âm thanh', // words: both
      late: (what: string, n: number) => `${what} trễ ${n} frame.`, // words: both
      early: (what: string, n: number) => `${what} sớm ${n} frame.`, // words: both
      done: { wider: 'vệt chém rộng hơn', earlier: 'bắt đầu ở frame 5', colour: 'vệt chém màu đen' }, // words: both
      back: 'như lúc đầu', // words: both
    }
  : {
      pause: 'Pause motion',
      copied: 'Copied',
      marked: 'The browser did not allow it. The commands are selected.',
      fits: 'That sits right.',
      effect: 'The effect',
      sound: 'The sound',
      late: (what: string, n: number) => `${what} is ${n} ${n === 1 ? 'frame' : 'frames'} late.`,
      early: (what: string, n: number) => `${what} is ${n} ${n === 1 ? 'frame' : 'frames'} early.`,
      done: { wider: 'the sweep is wider', earlier: 'it starts on frame 5', colour: 'the sweep is black' },
      back: 'as it was',
    }

/** WebGL 2 on a graphics card; a machine that draws in software gets the words. */
function able() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !new URLSearchParams(location.search).has('scene') })
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

/** Whether every chapter's words fit into the window, so that they may stand still in it. */
function fits(free: (words: HTMLElement) => [number, number]) {
  root.classList.add('scene', 'story', 'live')
  root.classList.remove('still')
  return words.every((w) => {
    const seen = [...w.children].filter((c) => c.getClientRects().length),
      style = getComputedStyle(w),
      top = Math.min(...seen.map((c) => c.getBoundingClientRect().top)),
      foot = Math.max(...seen.map((c) => c.getBoundingClientRect().bottom))
    if (innerWidth / innerHeight < 0.9) {
      const [a, b] = free(w)
      if (b - a < 0.25 * w.clientHeight) return false
    }
    return foot - top <= w.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom) + 1
  })
}

/** A chapter, and the moment of it, 0 to 1. */
type Spot = [number, number?]

async function begin() {
  const [{ acts, free }, { Stage }, { stills }, { hands }] = await Promise.all([import('./scene/story'), import('./scene/stage'), import('./scene/still'), import('./scene/hands')])
  const all = acts(chapters)
  let stage: Stage | undefined,
    turn = 0,
    width = 0,
    height = 0,
    plain = false,
    missing = false

  /** Where the visitor is: the chapter, and in the played page the moment of it. */
  const place = (): Spot => {
    if (stage && root.classList.contains('live')) return stage.scroll.moment
    const seen = chapters.map((c) => c.getBoundingClientRect())
    // the last ones never come to the top of the window: at the end it is the one that was asked for, or the last
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const asked = chapters.findIndex((c, i) => '#' + c.id === location.hash && seen[i].bottom > 0)
      return [asked < 0 ? chapters.length - 1 : asked]
    }
    return [Math.max(0, seen.filter((r) => r.top < innerHeight / 4).length - 1)]
  }
  /** The place in the page that does not play, where the last scroll of the visitor's own ended. */
  let last = place(),
    put = -1
  /** After the page has another length: goes back to the chapter, unless it is still the one in view. */
  const stay = (at: Spot, anyway = false) => {
    if (anyway || place()[0] !== at[0]) chapters[at[0]].scrollIntoView({ behavior: 'instant' })
    last = [at[0]]
    put = scrollY
  }
  addEventListener('scroll', () => root.classList.contains('live') || scrollY === put || (last = place()), { passive: true })
  const draw = () => {
    const mine = ++turn
    stills(all, dark(), () => mine === turn, (act) => act.section.id === 'strike' && label()).catch(bare)
  }
  /** The words alone, as without a scene. */
  const bare = () => {
    const at = place()
    plain = true
    turn++
    stage?.sleep(true)
    root.classList.remove('scene', 'story', 'live', 'still')
    $('top').classList.remove('first')
    $('story').querySelectorAll('.picture').forEach((p) => p.remove())
    document.querySelector<HTMLElement>('.ruler')!.hidden = hold.hidden = true
    unhand()
    stay(at, at[0] > 0)
  }

  /** Plays the story, or shows it still. The two differ in length, and with the window: the visitor stays where they are. */
  const mode = (at = place()) => {
    if (plain) return stay(at)
    const was = root.classList.contains('still'),
      y = scrollY,
      play = !calm.matches && fits(free)
    root.classList.add('scene')
    $('top').classList.add('first')
    root.classList.toggle('story', play)
    root.classList.toggle('live', play)
    root.classList.toggle('still', !play)
    $('story').querySelectorAll('.picture').forEach((p) => play && p.remove())
    document.querySelector<HTMLElement>('.ruler')!.hidden = !play
    hold.hidden = !play
    if (play) {
      turn++
      try {
        if (stage) stage.sleep(false)
        else stage = new Stage($<HTMLCanvasElement>('stage'), all, { dark, paused: () => hold.getAttribute('aria-pressed') === 'true', told, lost }, at)
        // whoever has only begun to scroll goes on from there
        if (at[0] || at[1] !== undefined) stage.go(...at)
        else stage.scroll.settle()
      } catch {
        bare()
      }
      if (missing) bare()
    } else {
      stage?.sleep(true)
      unhand()
      if (was) scrollTo({ top: y, behavior: 'instant' })
      stay(at, !was && at[0] > 0)
      draw()
    }
  }
  /** Without a graphics card the words go on by themselves; when it is back, so does the scene. Still pictures stay. */
  const lost = (gone: boolean) => {
    missing = gone
    if (root.classList.contains('still')) return
    if (gone) bare()
    else if (plain) {
      plain = false
      mode()
    }
  }

  /** Puts the names of the four jobs where the picture has them. */
  const list = document.querySelector<HTMLElement>('.layers')!,
    names = [...list.children] as HTMLElement[]
  function label() {
    const w = innerWidth,
      h = (root.classList.contains('still') ? chapters[1] : $('stage')).clientHeight
    list.toggleAttribute('data-shown', hands.layer >= 0)
    names.forEach((li, i) => {
      const [x, y] = hands.layers[i] ?? [0, 0]
      li.style.setProperty('--x', `${Math.min(w - 112, Math.max(112, ((x + 1) / 2) * w)).toFixed(1)}px`)
      li.style.setProperty('--y', `${(((1 - y) / 2) * h).toFixed(1)}px`)
      li.toggleAttribute('data-on', i === hands.layer)
    })
  }

  const ticks = [...document.querySelectorAll<HTMLAnchorElement>('.ruler a')],
    steps = [...document.querySelectorAll<HTMLElement>('.steps li')],
    facts = [...document.querySelectorAll<HTMLElement>('#facts dl > div')]
  let here = -1
  /** Without motion nobody draws on the last page. */
  function unhand() {
    here = -1
    $('get').removeAttribute('data-draw')
  }
  /** After every picture: the page says what the picture shows. */
  function told({ chapter, t, cut }: Place) {
    const now = cut < 0.5 ? chapter - 1 : chapter
    if (now !== here) {
      here = now
      ticks.forEach((a, i) => (i === here ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')))
      $('get').toggleAttribute('data-draw', here === chapters.length - 1)
      root.dataset.at = chapters[here].id
    }
    if (chapter < 3) label()
    if (chapter === 2) steps.forEach((li, i) => li.toggleAttribute('data-on', i === hands.step))
    if (chapter === 6) facts.forEach((div, i) => div.toggleAttribute('data-on', i === Math.min(4, Math.max(0, Math.floor((t - 0.42) * 8.8)))))
    if (chapter === 3 && !hands.picked) show('frame', hands.frame)
  }
  const touch = () => stage?.touch()
  const show = (id: string, value: number) => {
    const input = $<HTMLInputElement>(id)
    input.value = String(value)
    const said = document.querySelector(`output[for="${id}"]`)!
    if (said.textContent !== String(value)) said.textContent = String(value)
  }
  /** Runs `step` with 0 to 1 over some seconds. */
  const over = (seconds: number, step: (k: number) => void, end?: () => void) => {
    const from = performance.now()
    let stopped = false
    const go = (now: number) => {
      if (stopped) return
      const k = Math.min(1, Math.max(0, (now - from) / 1000 / seconds))
      step(k)
      touch()
      if (k < 1) requestAnimationFrame(go)
      else end?.()
    }
    requestAnimationFrame(go)
    return () => (stopped = true)
  }
  const smooth = (k: number) => k * k * (3 - 2 * k)

  // the body turns
  $('turn').addEventListener('input', (e) => {
    hands.turn = Number((e.target as HTMLInputElement).value)
    touch()
  })

  // a frame is picked; scrolling lets go of it
  let letGo = () => {}
  $('frame').addEventListener('input', (e) => {
    const value = Number((e.target as HTMLInputElement).value)
    letGo()
    hands.frame = value
    show('frame', value)
    // from now on it is the visitor's, not the story's
    const from = (hands.picked = Math.max(hands.picked, 0.001)),
      y = scrollY
    const stop = over(0.35, (k) => (hands.picked = from + (1 - from) * smooth(k)))
    const away = () => {
      if (Math.abs(scrollY - y) < 60) return
      letGo()
      const held = hands.picked
      over(0.4, (k) => (hands.picked = held * (1 - smooth(k))))
    }
    addEventListener('scroll', away, { passive: true })
    letGo = () => {
      stop()
      removeEventListener('scroll', away)
    }
  })

  // the effect and the sound on the clip's timeline, and the strike played with them
  const verdict = $('verdict'),
    RIGHT = { effect: 7, sound: 13 }
  const judge = () => {
    const say = (['effect', 'sound'] as const).filter((k) => hands[k] !== RIGHT[k]).map((k) => TEXT[hands[k] > RIGHT[k] ? 'late' : 'early'](TEXT[k], Math.abs(hands[k] - RIGHT[k])))
    verdict.textContent = say.join(' ') || TEXT.fits
  }
  for (const id of ['effect', 'sound'] as const)
    $(id).addEventListener('input', (e) => {
      hands[id] = Number((e.target as HTMLInputElement).value)
      show(id, hands[id])
      verdict.textContent = ''
      touch()
    })
  let stop = () => {}
  $('play').addEventListener('click', async () => {
    stop()
    const RATE = 30,
      REST = 0.12,
      long = 36 / RATE + REST + 13 / RATE
    // the clip runs once, holds the hit for a moment, and comes round to the hit again
    const frame = (s: number) => (s < 13 / RATE ? s * RATE : s < 13 / RATE + REST ? 13 : ((s - REST) * RATE) % 36)
    const at = (f: number) => f / RATE + (f > 13 ? REST : 0)
    verdict.textContent = ''
    const quiet = await blow(at(hands.effect), at(hands.sound))
    stop()
    const still = over(
      long,
      (k) => (hands.play = k < 1 ? frame(k * long) : -1),
      () => judge(),
    )
    stop = () => {
      still()
      quiet()
    }
  })

  // an agent is asked
  const answer = $('answer'),
    undo = $<HTMLButtonElement>('undo'),
    asks = [...document.querySelectorAll<HTMLButtonElement>('[data-ask]')],
    done: (keyof typeof hands.asks)[] = []
  const carry = (what: keyof typeof hands.asks, to: number) => {
    const from = hands.asks[what]
    over(0.9, (k) => (hands.asks[what] = from + (to - from) * smooth(k)))
  }
  // the tools an agent would use for it (docs/reference/mcp-tools.md)
  const TOOL = { wider: 'place_effect', earlier: 'place_effect', colour: 'adjust_effect' }
  const say = (tool: string, what?: keyof typeof hands.asks) => {
    answer.innerHTML = `<code>${tool}</code> `
    answer.append(what ? TEXT.done[what] : TEXT.back)
  }
  for (const b of asks)
    b.addEventListener('click', () => {
      const what = b.dataset.ask as keyof typeof hands.asks
      if (done.includes(what)) return
      done.push(what)
      b.setAttribute('aria-pressed', 'true')
      carry(what, 1)
      say(TOOL[what], what)
      undo.hidden = false
    })
  undo.addEventListener('click', () => {
    const what = done.pop()
    if (!what) return
    asks.find((b) => b.dataset.ask === what)!.removeAttribute('aria-pressed')
    carry(what, 0)
    say('undo_changes', done.at(-1))
    if (!done.length) {
      asks.find((b) => b.dataset.ask === what)!.focus()
      undo.hidden = true
    }
  })

  // the visitor's own strokes on the paper
  const paper = $('get'),
    keep = (line: [number, number][]) => {
      hands.drawn.push(line)
      if (hands.drawn.length > 5) hands.drawn.shift()
    }
  let line: [number, number][] | undefined
  const spot = (e: PointerEvent): [number, number] => {
    const box = $('stage').getBoundingClientRect()
    return [((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2]
  }
  paper.addEventListener('pointerdown', (e) => {
    if (!paper.hasAttribute('data-draw') || (e.target as Element).closest('a, button, pre') || e.button) return
    hands.wet = 1
    keep((line = [spot(e)]))
    if (e.pointerType === 'mouse') e.preventDefault()
  })
  addEventListener('pointermove', (e) => {
    if (!line) return
    const p = spot(e),
      q = line[line.length - 1]
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.03) return
    line.push(p)
    touch()
  })
  for (const name of ['pointerup', 'pointercancel'] as const)
    addEventListener(name, () => {
      if (line && line.length < 3) hands.drawn.splice(hands.drawn.indexOf(line), 1)
      line = undefined
      touch()
    })
  let count = 0
  $('draw').addEventListener('click', () => {
    const n = count++,
      tall = innerWidth < innerHeight,
      mid = tall ? [0, 0.42] : [0.42, 0.05]
    keep(
      Array.from({ length: 12 }, (_, i): [number, number] => {
        const s = i / 11 - 0.5,
          lean = [0.5, -0.35, 0.15][n % 3],
          bow = [0.3, 0.42, -0.34][n % 3]
        return [mid[0] + s * (tall ? 1.5 : 0.95), mid[1] + s * lean + bow * (0.25 - s * s) * 2]
      }),
    )
    hands.wet = 0
    over(0.45, (k) => (hands.wet = smooth(k)))
  })

  // a chapter that is reached by keyboard comes on the stage
  words.forEach((w, i) =>
    w.addEventListener('focusin', (e) => {
      if (!stage || !root.classList.contains('story')) return
      const { chapter, cut } = stage.scroll.place
      if (chapter !== i || (cut < 1 && (e.target as Element).matches(':focus-visible'))) scrollTo(0, stage.scroll.rest(i))
    }),
  )
  hold.lastElementChild!.textContent = TEXT.pause
  hold.setAttribute('aria-pressed', 'false')
  hold.addEventListener('click', () => {
    hold.setAttribute('aria-pressed', String(hold.getAttribute('aria-pressed') !== 'true'))
    touch()
  })

  // the footer pushes the last words up: the bar makes room for them
  new IntersectionObserver(([foot]) => root.toggleAttribute('data-end', foot.isIntersecting)).observe(document.querySelector('footer')!)

  let soon = 0,
    at: Spot | undefined
  const size = () => {
    const from = at
    at = undefined
    // a phone's bars come and go: the height alone changes a little and nothing is moved
    if (innerWidth === width && Math.abs(innerHeight - height) < 130 && matchMedia('(pointer: coarse)').matches) return
    width = innerWidth
    height = innerHeight
    mode(from)
  }
  // A window that has changed has laid the page out anew before it says so: what counts is where the last scroll ended.
  addEventListener('resize', () => {
    at ??= root.classList.contains('live') ? place() : last
    clearTimeout(soon)
    soon = window.setTimeout(size, 120)
  })
  calm.addEventListener('change', () => mode())
  onTheme(() => (root.classList.contains('still') ? draw() : touch()))
  // A browser brings a visitor back to a height in the page, which is another one until the story is there: this page does it
  // itself, by chapter, when it is loaded again.
  const note = 'aaa_front_place ' + location.pathname
  const keepPlace = () => {
    if (!width) return // not there itself yet
    try {
      sessionStorage.setItem(note, JSON.stringify(place()))
    } catch {} // no storage: it begins at its top again
  }
  document.addEventListener('visibilitychange', () => document.hidden && keepPlace())
  addEventListener('pagehide', () => {
    history.scrollRestoration = 'manual'
    keepPlace()
  })
  addEventListener('pageshow', (e) => e.persisted && (history.scrollRestoration = 'auto'))
  // what fits is measured in the page's own letters, unless they are long in coming
  await Promise.race([document.fonts.ready, new Promise((late) => setTimeout(late, 1200))])
  try {
    const [come] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (come && ['reload', 'back_forward'].includes(come.type)) at = JSON.parse(sessionStorage.getItem(note) ?? 'null') ?? undefined
    else sessionStorage.removeItem(note)
  } catch {}
  size()
  history.scrollRestoration = 'auto'
}

const copy = $('copy').querySelector('span')!,
  offer = copy.textContent
let back = 0
$('copy').hidden = false
$('copy').addEventListener('click', async () => {
  const commands = document.querySelector('#get pre')!
  clearTimeout(back)
  $('copied').textContent = ''
  try {
    await navigator.clipboard.writeText(commands.textContent!)
    $('copied').textContent = copy.textContent = TEXT.copied
    back = window.setTimeout(() => (copy.textContent = offer), 2000)
  } catch {
    // not allowed: they are marked, ready for the visitor's own copying
    copy.textContent = offer
    getSelection()?.selectAllChildren(commands)
    $('copied').textContent = TEXT.marked
  }
})

// the words are painted first
if (able()) requestAnimationFrame(() => setTimeout(() => void begin(), 0))
else $('top').classList.remove('first')
