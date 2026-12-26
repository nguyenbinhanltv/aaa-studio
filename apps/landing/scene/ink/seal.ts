// Chapter 7. The line of the sound runs away over the ground and the mark is pressed on the paper, stroke after stroke. Then
// the brush is the visitor's: what they draw is painted with the same ink.
import { PerspectiveCamera, Vector3 } from 'three'
import { hands } from '../hands'
import { along, clamp, ease, lerp, place, type Chapter, type Shot } from '../world'
import { scalar, type Ink, type Point, type Stroke } from './ink'
import { board } from './sweep'
import { wave } from './sound'

const SEAL: Record<'wide' | 'tall', Shot> = {
  wide: { at: [0, 1, 0], az: -6.4, el: -3.6, high: 3.28, fov: 23 },
  tall: { at: [0, 0.66, 0], az: -6.4, el: -1.2, high: 5.4, fov: 37, y: 0.17 },
}
/** The way of the sound on the board of SEAL: x and y in pixels at 0, 0.16, 0.3, 0.52, 0.76 and 1 of it. */
const WAY = {
  wide: { x: [-240, 140, 420, 690, 960, 1130], y: [1010, 868, 826, 742, 560, 470], size: 0.9 },
  tall: { x: [-160, -64, 34, 180, 290, 350], y: [560, 420, 352, 372, 402, 426], size: 0.82 },
}
const KNOTS = [0, 0.16, 0.3, 0.52, 0.76, 1]
const camera = new PerspectiveCamera()

const swell = (s: number, at: number, size: number, ring: number) => size * (s < at ? Math.exp(-(((at - s) / 0.02) ** 2)) : Math.exp((at - s) / ring))

/** The mark of the Studio (apps/studio/brand/mark.svg, 49 by 30), standing on the ground as four strokes. */
function mark(ink: Ink, tall: boolean, pressed: number) {
  const size = tall ? 0.046 : 0.066,
    left = tall ? 0 : 0.8
  const at = (x: number, y: number, z: number): Point => [left + (x - 24) * size, (30 - y) * size, z]
  const base: Omit<Stroke, 'p'> = { red: 1, thin: 1, halo: 0.007, wobble: 0.02, n: 220, flat: [0, 0, -1], hair: 0.15 }
  const to = (i: number) => ease(i * 0.2, i * 0.2 + 0.4, pressed)
  const rise = (i: number, dx: number, seed: number, z: number) =>
    ink.stroke({ ...base, seed, to: to(i), p: [at(2.4 + dx, 30.8, z), at(5.2 + dx, 25.6, z + 0.02), at(9.4 + dx, 17.6, z), at(13.6 + dx, 9.6, z - 0.02), at(17.2 + dx, 2.8, z), at(20.4 + dx, -3.6, z + 0.06)], w: [3, 2.78, 2.5, 2.05, 1.15, 0.1].map((w) => w * size), relief: [0.2, 0.45, 0.7, 0.9, 1, 1], dry: [0, 0.02, 0.12, 0.3, 0.5, 0.7], k: [0.2, 0.16, 0.13, 0.12, 0.12, 0.14], turn: [18, 12, 4, -4, -14, -24], split: 0.75, head: [1.06, 1.15, 0.94] })
  rise(0, 0, 31, 0.5)
  rise(1, 11.3, 37, 0)
  rise(2, 22.6, 33, -0.5)
  ink.stroke({ ...base, seed: 38, to: to(3), p: [at(38.8, -4.4, -0.46), at(40.2, 3, -0.4), at(41.9, 12, -0.36), at(43.9, 21, -0.36), at(46.8, 32.6, -0.38)], w: [0.35, 1.3, 1.9, 2.3, 2.6].map((w) => w * size), relief: [0.6, 0.7, 0.8, 0.7, 0.5], dry: [0.05, 0.05, 0.16, 0.3, 0.42], k: [0.3, 0.16, 0.13, 0.13, 0.18], turn: [-14, -6, 0, 6, 14], head: [3, 1, 0], tail: [0.4, 0.6, -0.5], split: 0.35, bias: 0.1 })
}

export function seal(pot: () => Ink): Chapter {
  return {
    warm: () => (pot(), true),
    dispose() {},
    draw(t, view) {
      const ink = pot(),
        form = view.tall ? 'tall' : 'wide',
        shot = SEAL[form],
        on = form === 'wide' ? board({ ...shot, y: 0 }, 1440, 900) : board({ ...shot, y: 0 }, 390, 844),
        way = WAY[form],
        // the line runs in below the words: in a low window they reach further down
        full = Math.min(view.height, view.width / 1.6),
        low = view.tall || !view.words ? 0 : clamp(((view.words[3] - (view.height - full) / 2) / full) * 900 + 74 - way.y[2], 0, 110),
        x = scalar(way.x, KNOTS),
        y = scalar(way.y.map((v, i) => v + low * [1.4, 1.2, 1, 0.55, 0.2, 0][i]), KNOTS),
        pressed = ease(0.1, 0.62, t),
        ran = ease(0, 0.4, t)
      place(camera, along([[0, { ...shot, az: shot.az - 9, high: shot.high * 1.06 }], [1, shot]], t), view)
      ink.begin([on.eye.x, on.eye.y, on.eye.z])
      ink.group(`mark ${form} ${pressed.toFixed(3)}`, () => mark(ink, view.tall, pressed))
      ink.group(`line ${form} ${low.toFixed(0)} ${ran.toFixed(3)}`, () =>
        wave(ink, {
          at: (s) => on.point(x(s), y(s), view.tall ? 3.2 * 17 ** (s ** 0.85) : 2.3 * 26 ** s),
          swing: (s) => 0.56 * way.size * Math.min(1, swell(s, 0.44, view.tall ? 1 : 0.5, 0.06) + swell(s, 0.58, 1, 0.1) + swell(s, 0.8, 0.8, 0.14)),
          turns: 150,
          thick: 0.03,
          to: ran,
        }),
      )
      ink.group(`own ${view.width} ${view.height} ${hands.drawn.length} ${hands.drawn.at(-1)?.length} ${hands.wet.toFixed(3)}`, () => own(ink))
      ink.draw(camera, view, { aperture: view.tall ? 0.018 : 0.02, focus: 7.4, fog: view.tall ? [12, 52, 1] : [9, 46, 1], floor: [0.7, 1.6, 1.1, 0, 1.75], window: [0.7, 0.7, false] })
    },
  }
}

/** Where the points of the visitor's strokes lie, once they are on the paper: the camera may move on. */
const spots = new WeakMap<readonly number[], Point>()

/** What the visitor drew, on a sheet a little nearer than the mark. */
function own(ink: Ink) {
  const eye = camera.position,
    p = new Vector3()
  ink.eye = [eye.x, eye.y, eye.z]
  hands.drawn.forEach((line, i) => {
    if (line.length < 2) return
    const points = line.map((spot) => {
      let at = spots.get(spot)
      if (!at) {
        p.set(spot[0], spot[1], 0.5).unproject(camera).sub(eye).normalize().multiplyScalar(7.2).add(eye)
        spots.set(spot, (at = [p.x, p.y, p.z]))
      }
      return at
    })
    const n = points.length,
      wide = 0.102
    ink.stroke({ p: points, w: points.map((_, k) => wide * lerp(0.55, 1, Math.sin(Math.PI * clamp((k + 0.6) / n)))), k: 0.2, dry: points.map((_, k) => 0.55 * (k / n) ** 2), relief: 0.75, seed: 60 + i, n: Math.min(500, 60 + n * 14), halo: 0.006, split: 0.3, smooth: n < 40, bias: 1 + i * 0.1, tail: [2, 0.8, 0], to: i === hands.drawn.length - 1 ? hands.wet : 1 })
  })
}
