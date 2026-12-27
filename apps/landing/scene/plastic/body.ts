// Chapter 2, "A drawing becomes a body." The fighter of the drawing stands there as a solid thing on the frame of the hit,
// comes apart into its numbered parts, from the outside in, goes together again in the order of a building sheet and takes
// its guard, where the cut to paper comes in.
import { Quaternion, Vector3 } from 'three'
import { hands } from '../hands'
import { HIT, pose } from '../strike'
import { along, clamp, ease, lerp, MEET, type Shot, type View } from '../world'
import { mixPoses, PARTS, places, UPRIGHT, type Part, type Places } from './fighter'
import { INKED, REDDENED, TAG, type Piece, type Table } from './table'
import type { Wake } from './wake'

type Form = 'wide' | 'tall'
const APART: Record<Form, Shot> = {
  wide: { at: [0, 1.45, 0], az: -31, el: 9, high: 3.4, fov: 22, x: 0.225, y: -0.035 },
  tall: { at: [0, 1.45, 0], az: -31, el: 9, high: 5.7, fov: 22, x: 0, y: 0.165 },
}
const BUILT: Record<Form, Shot> = {
  wide: { at: [0, 1, 0], az: -48, el: 6, high: 2.75, fov: 20, x: 0.215, y: -0.02 },
  tall: { at: [0, 1, 0], az: -48, el: 6, high: 4.7, fov: 20, x: 0.04, y: 0.17 },
}
const path = (form: Form) =>
  [
    [0, MEET.strike[form]],
    [0.3, MEET.strike[form]],
    [0.48, APART[form]],
    [0.64, { ...APART[form], az: APART[form].az + 6 }],
    [0.83, BUILT[form]],
    [0.98, MEET.guard[form]],
  ] as const

/** Where the parts hang when the figure is apart: metres along the straight axis each one is pulled off. Those of a left part
 *  are mirrored for the right one. All of them hang half a metre higher than they stand. */
const PULL: Record<string, readonly [number, number, number]> = { hat: [0, 0.27, 0], head: [0, 0.15, 0], neck: [0, 0.075, 0], scarf: [0, 0.075, -0.4], tail: [0, 0.075, -0.4], breast: [0, 0, 0.44], back: [0, 0, -0.4], core: [0, 0, 0], waist: [0, -0.055, 0], hips: [0, -0.14, 0], sword: [-0.68, -0.4, 0], skirtF: [0.12, -0.14, 0.36], skirtS: [0.34, -0.14, 0], skirtB: [0.12, -0.14, -0.36], shoulder: [0.4, 0.075, 0], upperArm: [0.19, 0, 0], foreArm: [0.19, -0.11, 0], hand: [0.19, -0.21, 0], thigh: [0.06, -0.23, 0], knee: [0.06, -0.285, 0.22], shin: [0.06, -0.33, 0], foot: [0.06, -0.42, 0] }
const HANG = 0.56
const OFF = 'sword hat shoulderR shoulderL scarf skirtFR skirtFL skirtSR skirtSL breast skirtBR skirtBL back handR handL footR footL foreArmR foreArmL kneeR kneeL head shinR shinL upperArmR upperArmL neck thighR thighL waist hips core'.split(' ') as Part[]
const ON = 'footL footR shinL shinR kneeL kneeR thighL thighR hips skirtBL skirtBR skirtSL skirtSR skirtFL skirtFR waist core back breast upperArmL upperArmR foreArmL foreArmR handL handR shoulderL shoulderR neck head scarf hat sword'.split(' ') as Part[]
/** Which part each one is pulled off from, along a red line; those with an arrow. */
export const AXES = 'hat head, head neck, neck core, scarf neck >, breast core >, back core >, waist core, hips waist, shoulderL core >, shoulderR core >, foreArmL upperArmL, foreArmR upperArmR, handL foreArmL, handR foreArmR, skirtFL hips >, skirtFR hips >, skirtSL hips >, skirtSR hips >, skirtBL hips >, skirtBR hips >, thighL hips, thighR hips, shinL thighL, shinR thighR, footL shinL, footR shinR, kneeL shinL, kneeR shinR, sword handR >'.split(', ').map((l) => l.split(' ')) as [Part, Part, string?][]
export const LINES = AXES.length + AXES.filter((a) => a[2]).length

/** The numbers of the sheet: the part, its number, the point of it that is meant, and the side it is written on. */
const TAGS: [Part, number, number, number, number, -1 | 1][] = [
  ['hat', 1, 0.2, 0.18, 0.05, 1],
  ['head', 2, 0.07, 0.08, 0.02, 1],
  ['shoulderL', 9, 0.13, -0.08, 0, 1],
  ['foreArmL', 19, 0.05, -0.1, 0, 1],
  ['skirtSL', 13, 0.03, -0.17, 0, 1],
  ['shinL', 27, 0.05, -0.2, 0, 1],
  ['footL', 29, 0.03, -0.05, 0.05, 1],
  ['shoulderR', 10, -0.09, 0.02, 0, -1],
  ['breast', 5, -0.12, 0.13, 0.08, -1],
  ['foreArmR', 20, -0.05, -0.1, 0, -1],
  ['skirtFR', 12, -0.04, -0.15, 0, -1],
  ['footR', 30, -0.03, -0.05, 0.1, -1],
]
const BONES: Part[][] = [
  ['hips', 'waist', 'core', 'neck', 'head'],
  ['core', 'upperArmL', 'foreArmL', 'handL'],
  ['core', 'upperArmR', 'foreArmR', 'handR'],
  ['hips', 'thighL', 'shinL', 'footL'],
  ['hips', 'thighR', 'shinR', 'footR'],
]

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const ONE = V(1, 1, 1)
const Y = V(0, 1, 0)
const pull = (part: Part) => {
  const [x, y, z] = PULL[part.replace(/[LRAB]$/, '')]
  return V(part.endsWith('R') ? -x : x, y, z)
}
const slot = (list: Part[], part: Part) => list.indexOf(part.startsWith('tail') ? 'scarf' : part) / (list.length - 1)

/** When a part leaves and when it comes back. */
const TIMES = Object.fromEntries(PARTS.map((part) => [part, [0.305 + 0.13 * slot(OFF, part), 0.6 + 0.15 * slot(ON, part)]])) as Record<Part, [number, number]>
const OUT = 0.085
const IN = 0.05
let standing: Places | undefined
const stood = () => (standing ??= places(UPRIGHT))
/** The sword hangs beside the figure, its tip up. */
const TIP_UP = new Quaternion().setFromAxisAngle(Y, -Math.PI / 2)
/** The last centimetres of a part: quicker and quicker, a firm stop, a hair's breadth back. */
const click = (k: number) => (k < 0.7 ? (k / 0.7) ** 2 : 1 - 0.09 * Math.sin((Math.PI * (k - 0.7)) / 0.3))

/** Every part of the figure at a moment of the chapter. It stands up from the hit while its parts leave it, each along its
 *  own axis; what still hangs comes nearer while the others are put on. */
function parts(t: number): Places {
  if (t <= 0.3) return places(pose(HIT))
  if (t >= 0.8) return places(mixPoses(UPRIGHT, pose(0), ease(0.805, 0.885, t)))
  const now = places(mixPoses(pose(HIT), UPRIGHT, ease(0.31, 0.47, t))),
    end = stood(),
    near = 1 - 0.5 * ease(0.63, 0.77, t),
    high = HANG * ease(0.33, 0.49, t) * (1 - 0.75 * ease(0.63, 0.77, t))
  for (const part of PARTS) {
    const [leave, back] = TIMES[part],
      a = ease(0, OUT, t - leave),
      b = clamp((t - back) / IN),
      { p, q } = now[part],
      by = pull(part).applyQuaternion(end[part].q.clone().invert()).applyQuaternion(q),
      way = b ? lerp(near, 0.16, ease(0, 0.66, b)) * (1 - click(clamp((b - 0.7) / 0.3))) : near * a,
      up = b ? high * (1 - ease(0, 0.66, b)) : high
    now[part] = { p: p.clone().addScaledVector(by, way).setY(p.y + by.y * way + up), q: part === 'sword' ? q.clone().slerp(TIP_UP, a * (1 - ease(0, 0.66, b))) : q }
  }
  return now
}

export function drawBody(table: Table, t: number, view: View, { man, lines, wake, red }: { man: Piece; lines: Piece; wake: Wake; red: { visible: boolean }[] }) {
  const form = view.tall ? 'tall' : 'wide',
    shot = along(path(form), t),
    now = parts(t),
    turned = new Quaternion().setFromAxisAngle(Y, ((hands.turn * Math.PI) / 180) * ease(0.32, 0.44, t) * (1 - ease(0.8, 0.9, t)))
  if (t >= 0.28) hands.step = clamp(Math.floor(((t - 0.28) / 0.62) * 7), 0, 6)
  else hands.step = 0
  if (hands.turn)
    for (const p of Object.values(now)) {
      p.p = p.p.clone().applyQuaternion(turned)
      p.q = turned.clone().multiply(p.q)
    }
  PARTS.forEach((part, i) => man.at[i].compose(now[part].p, now[part].q, ONE))
  table.aim(shot, view)
  const pixel = table.pixel(table.camera.position.distanceTo(V(...shot.at)), view),
    marks: number[] = []

  // the sweep: its tail follows the cut, and it has left before the camera moves
  const gone = ease(0.04, 0.33, t)
  for (const r of red) r.visible = gone < 0.94
  if (gone < 0.94) wake.set(gone)

  // the red lines the parts hang on
  const open = t > 0.3 && t < 0.8
  lines.mesh.visible = open
  if (open) {
    const end = stood()
    let arrow = AXES.length
    AXES.forEach(([part, on, head], i) => {
      const home = end[part].p.clone().sub(end[on].p).applyQuaternion(end[on].q.clone().invert()).applyQuaternion(now[on].q).add(now[on].p),
        way = now[part].p.clone().sub(home),
        long = way.length(),
        shown = ease(0.015, 0.06, long),
        r = Math.max(0.0024, 0.7 * pixel) * shown,
        q = new Quaternion().setFromUnitVectors(Y, way.normalize())
      lines.at[i].compose(home, q, V(r, long, r))
      if (head) lines.at[arrow++].compose(home.clone().addScaledVector(way, long * 0.5), q, V(1, 1, 1).multiplyScalar(ease(0.08, 0.2, long) * shown * (view.tall ? 1.5 : 1)))
    })
  }

  if (open) sheet(table, view, now, t, pixel, marks)
  const feet = (['footL', 'footR'] as const).map((f) => {
    const { p, q } = now[f],
      ahead = V(0, 0, 1).applyQuaternion(q),
      high = Math.max(0, p.y - 0.085)
    return [p.x + ahead.x * 0.05, p.z + ahead.z * 0.05, Math.atan2(-ahead.x, ahead.z), 0.03, 0.11, 0.035 + high * 0.5, 0.62 * Math.exp(-high * 9)] as const
  })
  const middle = now.hips.p
  table.draw({ shot, aim: V(middle.x * 0.8, lerp(1, 1.35, ease(0.34, 0.46, t) - ease(0.62, 0.78, t)), middle.z * 0.8 + 0.1), reach: 1.75, floor: [middle.x, middle.z, 2.6, lerp(0.45, 0.8, ease(0.3, 0.4, t) - ease(0.86, 0.97, t))], feet, wind: 1, ends: 0.72, marks }, view)
}

/** What a building sheet writes round the figure: numbers, then the heights that are measured, then the bones. */
function sheet(table: Table, view: View, now: Places, t: number, pixel: number, marks: number[]) {
  const r = view.ratio,
    at = (part: Part, x = 0, y = 0, z = 0) => table.spot(V(x, y, z).applyQuaternion(now[part].q).add(now[part].p), view),
    line = (a: readonly number[], b: readonly number[], w: number, kind: number, on: number) => marks.push(a[0], a[1], b[0], b[1], w * r, kind, on, 0),
    small = view.width / r < 700
  const middle = at('core')[0],
    // the columns stand clear of the figure, and inside the window
    reach = Math.min(1.17 / pixel, view.width - middle - 15 * r),
    last = { [-1]: Infinity, [1]: Infinity }
  // numbers
  const told = ease(0.455, 0.485, t) - ease(0.56, 0.585, t)
  if (told > 0)
    TAGS.forEach(([part, n, x, y, z, side], i) => {
      const p = at(part, x, y, z),
        // a number needs room under the one above it, and its part on its own side
        room = ease(small ? 19 : 22, small ? 23 : 26, Math.abs(last[side] - p[1]) / r),
        on = told * room * ease(-0.02, 0.04, ((p[0] - middle) * side) / reach) * ease(i * 0.05, 0.4 + i * 0.05, told * 1.05),
        to = middle + side * reach
      if (on <= 0) return
      if (room > 0.5) last[side] = p[1]
      line(p, p, 2.2, INKED, on)
      line(p, [to - side * 12 * r, p[1]], 0.5, INKED, on)
      marks.push(to, p[1], (small ? 11 : 13) * r, (small ? 9 : 10) * r, (small ? 11 : 13) * r, TAG, on, n)
    })
  // heights
  const measured = ease(0.565, 0.59, t) - ease(0.67, 0.7, t)
  if (measured > 0) {
    const x = middle + reach * 0.98,
      marked = [at('hat', 0, 0.367), at('head', 0.06, -0.03), at('upperArmL', 0.03), at('hips', 0.15), at('shinL', 0.05), at('footL', 0.05, -0.086)]
    marked.forEach((p, i) => {
      const on = measured * ease(i * 0.12, 0.4 + i * 0.12, measured)
      line([p[0], p[1]], [lerp(p[0], x, on), p[1]], 0.5, REDDENED, on)
      line([x - 5 * r, p[1]], [x + 5 * r, p[1]], 0.75, INKED, on)
    })
    line([x, marked[0][1]], [x, lerp(marked[0][1], marked[5][1], measured)], 0.75, INKED, measured)
  }
  // bones and joints
  const rigged = ease(0.64, 0.66, t) - ease(0.755, 0.79, t)
  if (rigged > 0)
    for (const chain of BONES) {
      const p = chain.map((part) => (part === 'core' ? at(part, 0, 0.19) : at(part)))
      p.forEach((q, i) => {
        if (i) line(p[i - 1], q, 1, REDDENED, rigged)
        line(q, q, 3.6, REDDENED, rigged)
      })
    }
}
