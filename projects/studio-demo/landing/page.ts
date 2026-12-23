// The front page's behaviour (docs/planning/landing.md). Without it the page still has its pictures, words and links.
//   One picture moves at a time: a calm round over those in view, or the one under the pointer, the finger or the focus.
//   The button in the bar stops them all; with reduced motion they start stopped.
//   A picture that was playing opens the Studio on the frame just seen.
//   Without HIYUKI's model her pictures say so before they open an empty stage.
const vi = document.documentElement.lang === 'vi'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const hold = $<HTMLButtonElement>('hold')
const stage = $<HTMLAnchorElement>('stage')
const moving = (e: Element) => e.querySelector('video')
const tiles = [...document.querySelectorAll<HTMLAnchorElement>('.tile')].filter(moving)
const groups = [...document.querySelectorAll<HTMLButtonElement>('[data-move]')]

const seen = new Set<Element>()
let playing: HTMLElement | null = null
let held = matchMedia('(prefers-reduced-motion: reduce)').matches
let chosen = false // the pointer, a finger or the focus is on a picture
let turn = 0

function stop() {
  if (!playing) return
  playing.classList.remove('playing')
  moving(playing)?.pause()
  playing = null
}
function play(e: HTMLElement) {
  if (playing === e) return
  stop()
  playing = e
  const video = moving(e)!
  video.currentTime = 0
  // Shown only once it runs, so a slow or refused loop leaves the still.
  video.play().then(
    () => playing === e && e.classList.add('playing'),
    () => {},
  )
}
const clip = () => stage.querySelector<HTMLElement>('.clip:not([hidden])')!
function next() {
  if (held || chosen || document.hidden) return
  const shown: HTMLElement[] = tiles.filter((t) => seen.has(t))
  if (seen.has(stage)) shown.push(clip())
  if (shown.length) play(shown[turn++ % shown.length])
  else stop()
}

const watch = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) seen.add(e.target)
      else seen.delete(e.target)
    }
    if (playing && !seen.has(playing.closest('.tile, .stage')!)) stop()
  },
  { threshold: 0.6 },
)
for (const t of [...tiles, stage]) {
  watch.observe(t)
  const enter = () => {
    chosen = true
    play(t === stage ? clip() : t)
  }
  const leave = () => {
    chosen = false
    if (held) stop()
  }
  t.addEventListener('pointerenter', enter)
  t.addEventListener('pointerleave', leave)
  // Only the keyboard's focus: a click that comes back to the page must not keep one picture running.
  t.addEventListener('focus', () => t.matches(':focus-visible') && enter())
  t.addEventListener('blur', leave)
}

/** The time in the clip that the loop shows now, put into the link before the browser follows it. */
function onFrame(link: HTMLAnchorElement, from: string | undefined) {
  const e = link === stage ? clip() : link
  if (playing !== e || !e.classList.contains('playing') || !from) return
  const url = new URL(link.href)
  url.searchParams.set('t', (Number(from) + moving(e)!.currentTime).toFixed(3))
  link.href = url.href
}
for (const t of tiles) for (const type of ['click', 'auxclick']) t.addEventListener(type, () => onFrame(t, t.dataset.from))
for (const type of ['click', 'auxclick']) stage.addEventListener(type, () => onFrame(stage, groups.find((g) => g.ariaPressed === 'true')?.dataset.from))

// Her model is not in Git (docs/production/assets.md). It is asked for at the first click on one of her pictures, so the
// page itself loads nothing of the Studio; a server that cannot tell lets the visitor through.
const without = $<HTMLDialogElement>('without')
let model: Promise<boolean> | undefined
const hasModel = () =>
  (model ??= fetch('/assets/hiyuki/HIYUKI.glb', { method: 'HEAD' }).then(
    (r) => r.ok && !r.headers.get('content-type')?.includes('text/html'), // some servers answer a lost file with a page
    () => true,
  ))
for (const link of document.querySelectorAll<HTMLAnchorElement>('[href*="ws=animation&item=hiyuki"]'))
  link.addEventListener('click', async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return // a new tab or window is the browser's
    e.preventDefault()
    if (await hasModel()) return location.assign(link.href)
    without.querySelector('a')!.href = link.href
    without.showModal()
  })

for (const g of groups)
  g.addEventListener('click', () => {
    stop()
    for (const other of groups) other.ariaPressed = String(other === g)
    for (const c of stage.querySelectorAll<HTMLElement>('.clip')) c.hidden = c.dataset.clip !== g.dataset.move
    stage.href = g.dataset.href!
    if (!held) play(clip())
  })

// The seven workspaces: the line under the pointer or the focus shows its screen.
const lines = [...document.querySelectorAll<HTMLAnchorElement>('[data-screen]')]
const screens = [...document.querySelectorAll<HTMLElement>('[data-shown]')]
function show(line: HTMLAnchorElement) {
  for (const l of lines) l.toggleAttribute('data-on', l === line)
  for (const s of screens) s.hidden = s.dataset.shown !== line.dataset.screen
}
for (const l of lines) for (const type of ['pointerenter', 'focus']) l.addEventListener(type, () => show(l))
if (lines[0]) show(lines[0])

function say() {
  hold.textContent = held ? (vi ? 'Cho chạy' : 'Play pictures') : vi ? 'Dừng hình' : 'Stop pictures' // words: both
}
hold.addEventListener('click', () => {
  held = !held
  say()
  if (held) stop()
  else next()
})
hold.hidden = false
say()
setTimeout(next, 700)
setInterval(next, 4200)
