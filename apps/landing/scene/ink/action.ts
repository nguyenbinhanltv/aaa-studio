// Chapters 4 and 5. The hit in ink, with the clip's timeline painted at the fighter's feet: the red bar of the effect, the
// line of the sound, the tick of frame 13. The visitor moves the bars and plays the strike; then an agent changes the same
// sweep when it is asked to.
import { PerspectiveCamera, Vector3 } from 'three'
import { hands } from '../hands'
import { HIT, pose } from '../strike'
import { along, clamp, ease, lerp, MEET, place, type Chapter, type Shot } from '../world'
import { fighter } from './figure'
import type { Ink, Point } from './ink'
import { cutting, wave } from './sound'
import { LASTS, sweep, wake } from './sweep'

type Forms = Record<'wide' | 'tall', Shot>
const LOW: Forms = {
  wide: { at: [-0.2, 0.7, 0.7], az: -78, el: 12, high: 3.45, fov: 28, x: 0.21, y: -0.04 },
  tall: { at: [-0.2, 0.7, 0.6], az: -78, el: 12, high: 5, fov: 28, x: 0, y: 0.17 },
}
const ASKED: Forms = {
  wide: { at: [0, 1, 0.75], az: -104, el: 3, high: 3.15, fov: 30, x: -0.265, y: -0.01 },
  tall: { at: [0, 1, 0.75], az: -100, el: 3, high: 5.1, fov: 30, x: 0, y: 0.2 },
}
/** Frames the sweep is ahead of its bar when the picture stands on the hit. */
const AHEAD = 2.4
/** The timeline lies beside the fighter's right foot: frames 0 to 30 along it. */
const rail = (f: number, y = 0): Point => [-1.05, 0.012 + y, lerp(-1.0, 2.1, f / 30)]

const camera = new PerspectiveCamera()
const quick = (x: number) => String(Math.round(x * 500))

export function action(pot: () => Ink): { hit: Chapter; agents: Chapter } {
  const eye = new Vector3(-9, 1.1, 0.7)
  /** The strike as the page's hands have set it. `rails` is how much of the timeline is painted. */
  const strike = (ink: Ink, time: number, rails: number, effect = hands.effect) => {
    const { play, asks } = hands,
      f = play < 0 ? HIT : play,
      start = Math.max(0, effect - 2 * asks.earlier),
      ran = (f - start + AHEAD) / LASTS,
      over = clamp((ran - 1.25) / 1.4),
      doubt = Math.max(...[asks.wider, asks.earlier, asks.colour].map((v) => Math.sin(Math.PI * clamp(v))))
    ink.begin([0, 0, 0])
    if (ran > 0 && over < 1) ink.group(`red ${quick(start)} ${quick(ran)} ${quick(asks.wider)} ${quick(asks.colour)}`, () => sweep(ink, wake(start, 1 + 0.75 * asks.wider), { eye, to: clamp(ran), from: over * 0.7, red: 1 - asks.colour, pale: Math.max(over, doubt * 0.7), loose: 0.35, flown: clamp(ran) }))
    ink.group(`rail ${quick(rails)} ${quick(effect)} ${hands.sound} ${quick(play)}`, () => timeline(ink, rails, play, effect))
    ink.group(`man ${quick(f)} ${quick(time / 8)}`, () => fighter(ink, { f, eye, time, red: ease(start, HIT, f) * (1 - asks.colour) }))
    return f
  }
  const look = (f: number, floor: number) => {
    const d = camera.position.distanceTo(pose(f).at.hips)
    return { aperture: 0.006, focus: d, fog: [d + 5, d + 25, 0.8] as const, floor: [0.5, 0.7, 0, 0.4, floor] as const }
  }
  const common = { warm: () => (pot(), true), dispose() {} }
  return {
    hit: {
      ...common,
      draw(t, view) {
        const ink = pot(),
          form = view.tall ? 'tall' : 'wide'
        place(camera, along([[0.34, MEET.strike[form]], [0.62, LOW[form]], [1, { ...LOW[form], az: LOW[form].az - 5 }]], t), view)
        const f = strike(ink, view.time, ease(0.36, 0.62, t))
        ink.draw(camera, view, look(f, 2.4))
      },
    },
    agents: {
      ...common,
      draw(t, view) {
        const ink = pot(),
          form = view.tall ? 'tall' : 'wide'
        place(camera, along([[0, { ...LOW[form], az: LOW[form].az - 5 }], [0.42, ASKED[form]], [1, { ...ASKED[form], az: ASKED[form].az - 8 }]], t), view)
        // wherever the visitor has put the effect, the requests begin with a strike that sits right
        const rails = 1 - ease(0, 0.3, t),
          f = strike(ink, view.time, rails, lerp(7, hands.effect, rails))
        ink.draw(camera, view, look(f, 2.4))
      },
    },
  }
}

/** The line of the frames with a tick for each, the bar of the effect, the line of the sound, and where the clip stands. */
function timeline(ink: Ink, rails: number, play: number, effect: number) {
  if (rails <= 0) return
  const { sound } = hands,
    up: Point = [0, 1, 0],
    flat = { flat: up, k: 0.12, wobble: 0.02 }
  ink.stroke({ ...flat, p: [rail(-1), rail(15), rail(31)], w: 0.007, dry: 0.1, n: 60, seed: 300, bias: -0.3, to: rails })
  for (let f = 0; f <= 30; f++) {
    if (f / 30 > rails) break
    const hit = f === HIT,
      [x, y, z] = rail(f),
      long = hit ? 0.17 : f % 5 ? 0.035 : 0.065
    ink.stroke({ ...flat, p: [[x - long, y, z], [x, y, z], [x + long, y, z]], w: hit ? 0.013 : 0.005, red: hit ? 1 : 0, n: 8, seed: 301 + f, bias: -0.29 })
  }
  const bar = ease(0.4, 1, rails)
  ink.stroke({ ...flat, p: [rail(effect), rail(effect + LASTS / 2), rail(effect + LASTS)].map(([x, y, z]) => [x + 0.17, y, z]), w: [0.05, 0.058, 0.04], red: 1, dry: [0, 0.2, 0.55], relief: [0.3, 0.7, 1], split: 0.2, n: 70, seed: 340, bias: -0.28, to: bar })
  wave(ink, { at: (s) => rail(sound + s * 11 - 1.2).map((v, i) => (i ? v : v - 0.2)) as unknown as Point, swing: (s) => 0.17 * cutting(s, 1.2 / 11, 0), turns: 44, thick: 0.012, bias: -0.27, to: bar })
  if (play >= 0) ink.stroke({ ...flat, p: [rail(play)].flatMap(([x, y, z]): Point[] => [[x - 0.26, y, z], [x, y, z], [x + 0.26, y, z]]), w: 0.012, n: 10, seed: 350, bias: -0.2 })
}
