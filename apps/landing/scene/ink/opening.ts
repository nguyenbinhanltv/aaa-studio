// Chapters 0 and 1. The strike is painted before the visitor's eyes and stops on the hit; then it comes apart into its four
// jobs, a body, its motion, an effect and a sound, and closes again on frame 13, seen from the side, where the cut to
// plastic comes in.
import { PerspectiveCamera, Vector3 } from 'three'
import { hands } from '../hands'
import { HIT, pose } from '../strike'
import { along, clamp, ease, lerp, MEET, mixShots, place, type Chapter, type Shot, type View } from '../world'
import { fighter } from './figure'
import type { Ink, Point } from './ink'
import { cutting, wave } from './sound'
import { between, board, even, lay, sweep, wake, type Row, type Sweep } from './sweep'

const HERO: Record<'wide' | 'tall', Shot> = {
  wide: { at: [0.2, 0.86, 0.69], az: -74, el: -3.9, high: 2.76, fov: 23, x: 0.12, y: 0.01 },
  tall: { at: [0.2, 1.3, 0.8], az: -74, el: -6, high: 4.6, fov: 41, x: 0, y: 0.115 },
}
/** Where the hero has gone when the four jobs begin to part. */
const LEAVE: Record<'wide' | 'tall', Shot> = {
  wide: { at: [0.1, 0.95, 0.75], az: -52, el: 4, high: 2.7, fov: 26, x: 0.16, y: 0 },
  tall: { at: [0.1, 1, 0.75], az: -56, el: 4, high: 4.3, fov: 34, x: 0, y: 0.1 },
}
const APART: Record<'wide' | 'tall', Shot> = {
  wide: { at: [0, 0.95, 0.6], az: -42, el: 10, high: 3.8, fov: 26, x: 0.1, y: -0.05 },
  tall: { at: [0, 1, 0.6], az: -46, el: 10, high: 5.4, fov: 26, x: 0, y: 0.15 },
}
/** The great stroke, drawn on a board of 1440 by 900 (390 by 844) seen from HERO. */
const GREAT: Record<'wide' | 'tall', readonly Row[]> = {
  wide: [[-620, 700, 1.7, 220, 0, 0, 0.12], [-150, 868, 2.4, 176, 6, 0.03, 0.25], [330, 884, 3.6, 120, 14, 0.1, 0.5], [740, 806, 5, 94, 20, 0.2, 0.75], [1030, 626, 6.4, 82, 14, 0.32, 0.9], [1168, 414, 7.6, 66, 0, 0.42, 0.95], [1124, 236, 8.6, 50, -16, 0.56, 1], [930, 156, 9.2, 36, -16, 0.72, 1]],
  tall: [[-210, 540, 1.5, 116, 0, 0, 0.12], [-20, 640, 2.2, 88, 6, 0.03, 0.25], [130, 676, 3.4, 62, 14, 0.1, 0.5], [252, 650, 4.8, 50, 20, 0.2, 0.75], [326, 566, 6.2, 42, 14, 0.32, 0.9], [350, 456, 7.5, 32, 0, 0.42, 0.95], [322, 352, 8.5, 25, -16, 0.56, 1], [246, 304, 9.1, 18, -16, 0.72, 1]],
}
/** In a very wide window more of its beginning is seen: there it comes from lower down, below the words. */
const BROAD: readonly Row[] = [[-620, 1000, 1.7, 220, 0, 0, 0.12], [-150, 930, 2.4, 176, 6, 0.03, 0.25], ...GREAT.wide.slice(2)]
/** Metres between two of the four jobs. */
const GAP = { wide: 1.2, tall: 0.62 }

/** Metres the fighter counts as nearer than they are, to stand on the great stroke and not in it. */
const LIFT = 4

/** Seconds of the opening: the fighter is painted, draws back, strikes. */
const PAINTED = 0.55
const DRAWN = 0.95
const STRUCK = 1.25

interface Built {
  hero: Vector3
  great: Sweep
  own: Sweep
  side: Vector3
}
const built = new Map<string, Built>()
function build(form: 'wide' | 'tall', broad: boolean): Built {
  const key = broad ? 'broad' : form
  let b = built.get(key)
  if (!b) {
    const flat = { ...HERO[form], x: 0, y: 0 },
      on = form === 'wide' ? board(flat, 1440, 900) : board(flat, 390, 844)
    b = { hero: on.eye, great: even(lay(on, broad ? BROAD : GREAT[form])), own: wake(), side: new Vector3(-9, 1.1, 0.7) }
    built.set(key, b)
  }
  return b
}

const camera = new PerspectiveCamera()
const quick = (x: number) => String(Math.round(x * 500))

export function opening(pot: () => Ink): { top: Chapter; strike: Chapter } {
  const formOf = (view: View) => (view.tall ? 'tall' : 'wide'),
    broadly = (view: View) => view.width / view.height > 1.85
  const common = { warm: () => (pot(), true), dispose() {} }
  return {
    top: {
      ...common,
      draw(t, view) {
        const ink = pot(),
          form = formOf(view),
          broad = broadly(view),
          { hero, great } = build(form, broad),
          age = Math.max(view.time, t * 12),
          drawn = clamp(age / PAINTED),
          hit = ease(DRAWN, STRUCK, age),
          f = age < DRAWN ? lerp(0, 6.5, ease(PAINTED, DRAWN, age)) : lerp(6.5, HIT, hit),
          wind = lerp(0.35, 1, ease(DRAWN, STRUCK + 0.4, age)),
          flown = 1 - Math.exp(-Math.max(0, age - STRUCK) * 1.1)
        place(camera, mixShots(HERO[form], LEAVE[form], ease(0, 1, t)), view)
        ink.begin([0, 0, 0])
        ink.group(`great ${form} ${broad} ${quick(hit)} ${quick(flown)}`, () => sweep(ink, great, { eye: hero, to: hit, flown, n: 620, loose: hit > 0.5 ? 1 : 0 }))
        ink.group(`man ${form} ${quick(f)} ${quick(drawn)} ${quick(view.time / 8)}`, () => fighter(ink, { f, eye: hero, drawn, red: hit, lift: LIFT, time: view.time, wind }))
        ink.draw(camera, view, { aperture: 0.03, focus: camera.position.distanceTo(pose(f).at.hips), fog: [8, 22, 0.8], floor: [0.5, 0.7, 0, 0.4, 1.9] })
      },
    },
    strike: {
      ...common,
      draw(t, view) {
        const ink = pot(),
          form = formOf(view),
          broad = broadly(view),
          { hero, great, own, side } = build(form, broad),
          open = ease(0.08, 0.34, t) - ease(0.76, 0.9, t),
          near = ease(0, 0.3, t),
          eye = hero.clone().lerp(side, near),
          gap = GAP[form] * open,
          step = clamp((t - 0.34) / 0.42) * 4,
          on = open > 0.6 && t > 0.3 ? Math.min(3, Math.floor(step)) : -1,
          shown = (i: number) => (on < 0 ? 0 : (on === i ? 0 : 0.72) * ease(0.6, 1, open)),
          x = [-1.5, -0.5, 0.5, 1.5].map((k) => k * gap),
          shot = along([[0, LEAVE[form]], [0.34, APART[form]], [0.74, { ...APART[form], az: APART[form].az + 7 }], [0.94, MEET.strike[form]]], t)
        place(camera, shot, view)
        ink.begin([0, 0, 0])
        ink.group(`red ${form} ${broad} ${quick(near)} ${quick(gap)} ${quick(shown(2))}`, () => sweep(ink, between(great, own, near), { eye, x: x[2], pale: shown(2), loose: lerp(1, 0.35, near) }))
        ink.group(`motion ${quick(gap)} ${quick(open)} ${quick(shown(1))}`, () => motion(ink, x[1], eye, open, shown(1)))
        ink.group(`sound ${quick(gap)} ${quick(open)} ${quick(shown(3))} ${quick(on === 3 ? view.time : 0)}`, () => sound(ink, x[3], eye, open, shown(3), on === 3 ? view.time : 0))
        ink.group(`man ${quick(near)} ${quick(gap)} ${quick(shown(0))} ${quick(view.time / 8)}`, () => fighter(ink, { f: HIT, eye, x: x[0], red: 1 - open, pale: shown(0), lift: LIFT * (1 - near), time: view.time }))
        const focus = camera.position.distanceTo(new Vector3(0, 1, 0.6))
        ink.draw(camera, view, { aperture: lerp(0.03, 0.004, near), focus, fog: [focus + lerp(1.6, 5, near), focus + lerp(15.6, 25, near), 0.8], floor: [0.5, 0.7, 0, 0.4, lerp(1.9, 4, open)] })
        hands.layer = on
        const by = [pose(HIT).at.crown, pose(15).at.tip, new Vector3(...own.p[5]), new Vector3(0, 1, 1.5)]
        hands.layers = by.map((p, i) => {
          const q = new Vector3(x[i], p.y + [0.2, 0, -0.28, -0.5][i], p.z - (i === 1 ? 0.48 : 0)).project(camera)
          return [q.x, q.y]
        })
      },
    },
  }
}

/** The blade on every frame from 5 to 17, and the way of its tip with a bead a frame. */
function motion(ink: Ink, x: number, eye: Vector3, open: number, pale: number) {
  if (open <= 0) return
  const at = (f: number, k: number): Point => {
    const { guard, tip } = pose(f).at,
      p = guard.clone().lerp(tip, k)
    return [p.x + x, p.y, p.z]
  }
  ink.eye = [eye.x, eye.y, eye.z]
  for (let f = 5; f <= 17; f++) {
    const hit = f === HIT
    ink.stroke({ p: [at(f, 0), at(f, 0.5), at(f, 1)], w: [0.006, hit ? 0.02 : 0.013, 0.001], k: 0.4, dry: hit ? 0 : 0.25, relief: 0.6, pale, seed: 200 + f, n: 24, halo: 0.004, tail: [0.3, 1, 0], to: ease(0, 0.8, open), bias: 0.01 * f })
  }
  const way = Array.from({ length: 25 }, (_, i) => at(5 + i / 2, 1))
  ink.stroke({ p: way, w: 0.006, k: 0.8, relief: 0.2, pale, seed: 230, n: 160, halo: 0.004, to: open })
  for (let f = 5; f <= 17; f++) {
    const [a, b, c] = at(f, 1),
      r = f === HIT ? 0.036 : 0.02
    ink.stroke({ p: [[a, b - r, c], [a, b, c], [a, b + r, c]], w: r, k: 0.95, relief: 0, thin: 1.9, pale, seed: 240 + f, n: 12, wobble: 0, bias: 0.2, halo: 0.006, to: open > 0.5 ? 1 : 0 })
  }
}

/** The sound of the cut, beside the frames it belongs to. */
function sound(ink: Ink, x: number, eye: Vector3, open: number, pale: number, time: number) {
  if (open <= 0) return
  ink.eye = [eye.x, eye.y, eye.z]
  wave(ink, { at: (s) => [x, 1.12, lerp(-1.1, 2.3, s)], swing: (s) => 0.62 * cutting(s, 0.5) * (1 + 0.12 * Math.sin(time * 9 + s * 40)), turns: 96, pale, to: open })
}
