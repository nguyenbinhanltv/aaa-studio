// The chapter "What you get.": the kit as it is sold. A tray with the parts in their frame, the lid with the mark behind it,
// the finished fighter on a stand. The frame lies down, the lid closes over it, and the camera rises until the mark is read
// from above.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { BONES, pose } from '../strike'
import { along, clamp, ease, lerp, type Shot, type View } from '../world'
import { BOXED, CARD, DARK, PARTS, places, WHITE, type Part, type Places } from './fighter'
import { PRINTED } from './print'
import { ball, join, rod, Shape, solid, type P } from './solids'
import type { Piece, Table } from './table'

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const ONE = V(1, 1, 1)
/** The tray: wide, deep, high. The lid goes over it. */
const W = 1.9
const DEEP = 1.3
const H = 0.24
const RIM = 0.2
const T = 0.018

const block = (x: number, y: number, z: number, w: number, h: number, d: number, tone: number) => solid([-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k): P => [x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2]))), 0.007, tone)
/** A flat print: its middle, its width, lying (looking up) or standing (looking ahead). The sheet is twice as wide as high. */
function printed([left, top, wide, high]: readonly number[], x: number, y: number, z: number, w: number, tone: number, lies: boolean) {
  const s = new Shape(),
    h = (w * high) / wide / 4,
    id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      s.uv.push(left + (wide * (i + 1)) / 2, top + (high * (1 - j)) / 2)
      return s.put(lies ? V(x + (i * w) / 2, y, z - j * h) : V(x + (i * w) / 2, y + j * h, z), lies ? V(0, 1, 0) : V(0, 0, 1), tone)
    })
  s.quad(id[0], id[1], id[2], id[3])
  return s
}
/** The four sides of a tray or a lid between two heights. */
const walls = (w: number, d: number, y0: number, y1: number, tone: number) =>
  [-1, 1].flatMap((k) => [block(0, (y0 + y1) / 2, (k * (d - T)) / 2, w, y1 - y0, T, tone), block((k * (w - T)) / 2, (y0 + y1) / 2, 0, T, y1 - y0, d - 2 * T, tone)])

const tray = () => join(block(0, T / 2, 0, W - 0.01, T, DEEP - 0.01, CARD), walls(W, DEEP, 0, H, WHITE), printed(PRINTED.name, -W / 2 + 0.54, H / 2 + 0.01, DEEP / 2 + 0.0012, 0.92, WHITE, false))
const lid = () => join(block(0, -T / 2, 0, W + 0.045, T, DEEP + 0.045, CARD), walls(W + 0.045, DEEP + 0.045, -RIM, -T * 0.5, CARD), printed(PRINTED.mark, -0.2, 0.0012, 0.02, 1.36, CARD, true), printed(PRINTED.name, -W / 2 + 0.48, -RIM / 2 - 0.002, DEEP / 2 + 0.0237, 0.8, CARD, false))
const stand = () =>
  solid(Array.from({ length: 8 }, (_, k) => (k + 0.5) * (Math.PI / 4)).flatMap((a): P[] => [[Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], [Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5], [Math.sin(a) * 0.47, 0.08, Math.cos(a) * 0.47]]), 0.005, DARK)

/** Where the parts lie in their frame: the middle of each, degrees it is turned to lie flat. The frame is flat about y = 0. */
const LAID: Partial<Record<Part, readonly [number, number, number, number?, number?]>> = {
  sword: [-0.02, -0.485, 0, 0, -90],
  hat: [-0.57, -0.115, 0], breast: [-0.07, -0.115, -90], back: [0.33, -0.115, 90], shoulderL: [0.69, -0.25, -90], shoulderR: [0.69, 0.025, -90],
  thighL: [-0.765, 0.37, -90], thighR: [-0.595, 0.37, -90], shinL: [-0.425, 0.37, -90], shinR: [-0.255, 0.37, -90], upperArmL: [-0.095, 0.37, -90], upperArmR: [0.035, 0.37, -90], foreArmL: [0.17, 0.37, -90], foreArmR: [0.305, 0.37, -90], footL: [0.45, 0.37, 0], footR: [0.58, 0.37, 0], head: [0.74, 0.37, -90],
}
const FRAME = [0.86, 0.57] as const
const BARS: [number, number, number, number][] = [[-0.86, -0.4, 0.86, -0.4], [-0.86, 0.17, 0.86, 0.17], [-0.275, -0.4, -0.275, 0.17], [0.13, -0.4, 0.13, 0.17], [0.53, -0.4, 0.53, 0.17], [0.53, -0.115, 0.86, -0.115], [-0.17, 0.17, -0.17, 0.57], [0.385, 0.17, 0.385, 0.57]]
/** Where each part that lies in the frame belongs, once its shape is known. */
const lying: Matrix4[] = []

function frame(shapes: readonly Shape[], low: boolean) {
  const out: Shape[] = [],
    sides = low ? 6 : 8,
    bar = (x0: number, z0: number, x1: number, z1: number, r = 0.0135) => out.push(rod([x0, 0, z0], [x1, 0, z1], r, r, sides, WHITE)),
    [w, d] = FRAME
  bar(-w, -d, w, -d)
  bar(-w, d, w, d)
  for (const s of [-w, w]) {
    bar(s, -d, s, d)
    for (const z of [-d, d]) out.push(ball(0.0135, sides).at(s, 0, z))
  }
  for (const b of BARS) bar(...b)
  PARTS.slice(0, BOXED).forEach((part, i) => {
    const [x, z, rx, ry = 0, rz = 0] = LAID[part]!,
      q = new Quaternion().setFromEuler(new Euler((rx * Math.PI) / 180, (ry * Math.PI) / 180, (rz * Math.PI) / 180)),
      lo = V(9, 9, 9),
      hi = V(-9, -9, -9),
      v = V()
    for (let k = 0; k < shapes[i].p.length; k += 3) {
      v.fromArray(shapes[i].p, k).applyQuaternion(q)
      lo.min(v)
      hi.max(v)
    }
    const m = lo.clone().add(hi).multiplyScalar(0.5),
      half = (hi.z - lo.z) / 2,
      [up, down] = z < -0.4 ? [-0.57, -0.4] : z > 0.3 ? [0.17, 0.57] : part === 'shoulderL' ? [-0.4, -0.115] : part === 'shoulderR' ? [-0.115, 0.17] : [-0.4, 0.17]
    lying[i] = new Matrix4().compose(V(x, 0, z).sub(m), q, ONE)
    // the gates it hangs on
    for (const k of part === 'sword' ? [-0.4, 0.3] : [0]) {
      bar(x + k, up, x + k, z - half + 0.02, 0.006)
      bar(x + k, down, x + k, z + half - 0.02, 0.006)
    }
  })
  return join(out)
}
/** The things of the box, in the order of their numbers: tray, lid, stand, frame. */
export const THINGS = [tray, lid, stand, frame] as ((shapes: readonly Shape[], low: boolean) => Shape)[]

type Form = 'wide' | 'tall'
/** Where the tray, the lid and the fighter stand: x, z, radians they are turned. */
const SET: Record<Form, Record<'tray' | 'lid' | 'man', readonly [number, number, number]>> = {
  wide: { tray: [-0.3, 0.1, 0.1], lid: [-0.12, -0.96, 0.04], man: [0.7, 0.85, 0.3] },
  tall: { tray: [-0.55, 0.15, 0.1], lid: [-0.38, -0.96, 0.04], man: [1.2, 0.55, 0.3] },
}
const path = (form: Form): [number, Shot][] => {
  const near = form === 'wide' ? ({ high: 3.7, x: 0.235, y: -0.02 } as const) : ({ high: 8.6, x: 0, y: 0.262 } as const),
    at = form === 'wide' ? ([0, 0.72, 0] as const) : ([0.16, 0.72, 0] as const)
  return [
    [0.4, { at, az: 16, el: 24, fov: 22, ...near }],
    [0.9, { at: [at[0], 0.62, at[2]], az: 4, el: 31, fov: 22, ...near, high: near.high * 0.96 }],
  ]
}

let still: Places | undefined
/** The finished figure as it stands on its foot, its feet about the middle. */
function finished() {
  if (still) return still
  still = places(pose(26.4))
  const { footL, footR } = still,
    mid = footL.p.clone().add(footR.p).multiplyScalar(0.5).setY(Math.min(footL.p.y, footR.p.y) - BONES.ankle)
  for (const p of Object.values(still)) p.p = p.p.clone().sub(mid)
  return still
}

export function drawBox(table: Table, t: number, view: View, { man, things, laid }: { man: Piece; things: Piece; laid: Piece }) {
  const form = view.tall ? 'tall' : 'wide',
    // a window that is less wide has its words farther over: the picture makes room
    narrow = view.tall ? 0 : clamp((1.6 - view.width / view.height) / 0.15),
    way = along(path(form), t),
    shot = { ...way, high: way.high * (1 + 0.1 * narrow), x: way.x! + 0.03 * narrow },
    put = SET[form],
    turned = (k: 'tray' | 'lid' | 'man') => new Quaternion().setFromAxisAngle(V(0, 1, 0), put[k][2]),
    trayAt = new Matrix4().compose(V(put.tray[0], 0, put.tray[1]), turned('tray'), ONE),
    figure = new Matrix4().compose(V(put.man[0], 0.08, put.man[1]), turned('man'), ONE),
    now = finished()
  PARTS.forEach((part, i) => man.at[i].compose(now[part].p, now[part].q, ONE).premultiply(figure))

  // the frame leans on the back of the tray, then lies down
  const down = ease(0.44, 0.56, t),
    tilt = 0.17 * (1 - down),
    lies = new Matrix4().makeRotationX(tilt).setPosition(0, lerp(0.13, 0.122, down) + Math.sin(tilt) * FRAME[1], 0)
  things.at[3].multiplyMatrices(trayAt, lies)
  lying.forEach((m, i) => laid.at[i].multiplyMatrices(things.at[3], m))

  // the lid: up and over, then straight down on the tray
  const over = ease(0.47, 0.75, t),
    drop = clamp((t - 0.73) / 0.09),
    home = V(put.tray[0], H + T + 0.002, put.tray[1]),
    from = V(put.lid[0], (DEEP + 0.045) / 2, put.lid[1]),
    above = home.clone().add(V(0, 0.2, 0)),
    top = from.clone().lerp(above, 0.42).setY(1.25),
    p = from.multiplyScalar((1 - over) ** 2).addScaledVector(top, 2 * over * (1 - over)).addScaledVector(above, over ** 2),
    q = turned('lid').slerp(turned('tray'), over).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), (Math.PI / 2) * (1 - ease(0.05, 0.92, over))))
  p.y -= 0.2 * (drop < 0.75 ? (drop / 0.75) ** 2 : 1 - 0.05 * Math.sin((Math.PI * (drop - 0.75)) / 0.25))
  things.at[0].copy(trayAt)
  things.at[1].compose(p, q, ONE)
  things.at[2].makeTranslation(put.man[0], 0, put.man[1])

  table.aim(shot, view)
  const [x, z, a] = put.tray,
    [lx, lz, la] = put.lid
  table.draw({ shot, aim: V((x + put.man[0]) / 2, 0.55, 0), reach: 1.95, lamp: [shot.az + 38, 50], floor: [0.1, -0.1, 3, 0.8], wind: 0.5, ends: 0.5, feet: [[x, z, -a, W / 2, DEEP / 2, 0.05, 0.6], [lx, lz - RIM / 2, -la, W / 2, RIM / 2, 0.05, 0.6 * (1 - ease(0, 0.12, over))], [put.man[0], put.man[1], 0, 0.38, 0.38, 0.06, 0.6]] }, view)
}
