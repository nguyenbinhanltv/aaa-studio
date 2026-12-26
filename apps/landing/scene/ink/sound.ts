// A sound as a line of ink that shivers. It runs through the points it is given; `env` says how hard it swings at each.
import { clamp, lerp } from '../world'
import type { Ink, Point, Stroke } from './ink'

export interface Wave extends Omit<Stroke, 'p' | 'w'> {
  /** The still line, 0 to 1. */
  at(s: number): Point
  /** How far it swings there, in metres, up and down. */
  swing(s: number): number
  /** Half swings along the whole line. */
  turns: number
  thick?: number
}

/** The swing of a cut: the blade in the air until `hit`, then the blow that rings out. */
export const cutting = (s: number, hit: number, air = 0.34) => Math.max(air * Math.exp(-(((s - hit + 0.16) / 0.1) ** 2)), s < hit ? Math.exp(-(((s - hit) / 0.012) ** 2)) : Math.exp((hit - s) / 0.13))

const TURN = [[-0.2, 0.86], [0, 1], [0.2, 0.86]] as const

export function wave(ink: Ink, { at, swing, turns, thick = 0.017, ...more }: Wave) {
  const p: Point[] = [],
    w: number[] = []
  // a turn is round: three points to each, the outer ones a little lower
  for (let i = 0; i <= turns; i++) {
    const jag = 0.6 + 0.4 * Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1)
    for (const [off, low] of TURN) {
      const s = clamp((i + off) / turns),
        [x, y, z] = at(s),
        size = swing(s)
      p.push([x, y + (i % 2 ? 1 : -1) * size * jag * low, z])
      w.push(lerp(thick, thick / 2.6, clamp(size * 5)))
    }
  }
  ink.stroke({ k: 0.5, dry: 0.12, relief: 0.6, thin: 0.8, seed: 40, n: turns * 15, halo: 0.005, wobble: 0.01, scale: 0.05, ...more, p, w })
}
