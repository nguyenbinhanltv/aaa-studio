// What the front page's worlds share (docs/planning/landing.md). A world is one material the strike is drawn in: ink
// (ink/), moulded plastic (plastic/), cut paper (paper/). All of them draw into the one canvas of stage.ts, each on its
// side of the cut. Units are metres, y up; the fighter stands on y = 0 at the origin and faces +z, their left is +x.
import { PerspectiveCamera, Vector4 } from 'three'

/** Where the camera stands, said by what it shows. */
export interface Shot {
  /** The point it looks at. */
  at: readonly [number, number, number]
  /** Degrees round that point: 0 in front of the fighter, -90 on their right, so that they face right in the picture. */
  az: number
  /** Degrees above it. */
  el: number
  /** Metres shown from top to bottom at that point. The lens may change without the picture getting larger. */
  high: number
  /** The lens, degrees from top to bottom. */
  fov: number
  /** Where the point sits, in parts of the picture from its middle: right, up. */
  x?: number
  y?: number
}

/** What a chapter is drawn into. */
export interface View {
  /** The drawing buffer, in pixels. */
  width: number
  height: number
  /** Pixels of the buffer for one of the page. */
  ratio: number
  /** Higher than wide: a phone. Every chapter has its own composition for it. */
  tall: boolean
  dark: boolean
  /** Less detail: a phone, or a machine that could not keep up. */
  low: boolean
  /** Seconds, for what moves by itself. It stands still while the page is paused. */
  time: number
  /** The part of the picture this world may draw: pixels where x * side.x + y * side.y > side.z, y from the bottom. */
  side: Vector4
  /** The smallest upright box round that part, for a scissor: x, y from the bottom, width, height. */
  box: readonly [number, number, number, number]
  /** The pointer, -1 to 1 from the middle, smoothed; 0 where there is none. */
  lean: readonly [number, number]
  /** Where a tall picture has gone to be free of the words: every point of the phone's composition, in pixels from the top and
   *  from the middle, is drawn at `fit[0]` times its place, `fit[1]` pixels lower. */
  fit?: readonly [number, number]
  /** Where this chapter's words stand: left, top, right, bottom, in pixels of the buffer from the top left. */
  words?: readonly [number, number, number, number]
}

/** One chapter as its world draws it. `t` runs 0 to 1 while the chapter is pinned; the cut comes in at the start of it. */
export interface Chapter {
  /** Makes one more piece of what the chapter needs. True when nothing is left. Called between frames, before the
   *  chapter is reached; whatever is missing when it is drawn is made then. */
  warm(): boolean
  draw(t: number, view: View): void
  dispose(): void
}

/** The GLSL of the cut: how much of a pixel is on this world's side. Ends a shader that writes premultiplied colour. */
export const SIDE = /* glsl */ `
uniform vec4 uSide;
float side() { return clamp(dot(gl_FragCoord.xy, uSide.xy) - uSide.z + .5, 0., 1.); }`

/** Whether to spare the machine: a phone, or little memory. */
export const slim = () => Math.min(innerWidth, screen.width) < 700 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3

const D = Math.PI / 180
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** 0 before a, 1 after b, smooth between. */
export const ease = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

export function mixShots(a: Shot, b: Shot, k: number): Shot {
  if (k <= 0) return a
  if (k >= 1) return b
  const lens = Math.exp(lerp(Math.log(Math.tan((a.fov * D) / 2)), Math.log(Math.tan((b.fov * D) / 2)), k))
  return {
    at: [lerp(a.at[0], b.at[0], k), lerp(a.at[1], b.at[1], k), lerp(a.at[2], b.at[2], k)],
    az: lerp(a.az, b.az, k),
    el: lerp(a.el, b.el, k),
    high: Math.exp(lerp(Math.log(a.high), Math.log(b.high), k)),
    fov: (2 * Math.atan(lens)) / D,
    x: lerp(a.x ?? 0, b.x ?? 0, k),
    y: lerp(a.y ?? 0, b.y ?? 0, k),
  }
}

/** A path of shots: each with the moment it is reached. The camera rests on a shot that is named twice. */
export function along(path: readonly (readonly [number, Shot])[], t: number): Shot {
  let i = 0
  while (i < path.length - 2 && t > path[i + 1][0]) i++
  if (path.length < 2) return path[0][1]
  return mixShots(path[i][1], path[i + 1][1], ease(path[i][0], path[i + 1][0], t))
}

/** Where two materials meet in a cut: the fighter straight from the side, through a long lens, so that a drawing, a body and
 *  a sheet of paper cover the same place. `strike` on frame 13 (ink to plastic), `guard` on frame 0 (plastic to paper). */
export const MEET = {
  strike: {
    wide: { at: [0, 0.98, 0.8], az: -90, el: 0, high: 3, fov: 14, x: 0.13, y: -0.02 },
    tall: { at: [0, 0.98, 0.7], az: -90, el: 0, high: 4.5, fov: 14, x: 0, y: 0.15 },
  },
  guard: {
    wide: { at: [0, 0.98, -0.2], az: -90, el: 0, high: 2.9, fov: 14, x: 0.2, y: 0 },
    tall: { at: [0, 0.98, -0.3], az: -90, el: 0, high: 4.3, fov: 14, x: 0, y: 0.13 },
  },
} satisfies Record<string, Record<'wide' | 'tall', Shot>>

/** The shape a composition was made for. A window of another shape shows more round it through the same lens; a tall one
 *  gets the phone's composition as wide as it is itself, or smaller (View.fit). */
const WIDE = 1.6
const TALL = 0.46
/** Pixels from the top to the bottom of a tall composition. */
export const reach = (width: number) => width / TALL

/** Puts the camera where the shot says, leaned a little by the pointer. */
export function place(camera: PerspectiveCamera, shot: Shot, view: View, lean = 2.2) {
  const { width, height, tall } = view,
    full = tall ? reach(width) : Math.min(height, width / WIDE),
    [k, down] = tall ? (view.fit ?? [Math.min(1, height / full), 0]) : [1, (height - full) / 2],
    az = (shot.az - view.lean[0] * lean) * D,
    el = (shot.el + view.lean[1] * lean * 0.6) * D,
    far = shot.high / 2 / Math.tan((shot.fov * D) / 2)
  camera.fov = shot.fov
  camera.aspect = width / full
  camera.near = Math.max(0.02, far * 0.01)
  camera.far = far + 200
  camera.position.set(shot.at[0] + Math.sin(az) * Math.cos(el) * far, shot.at[1] + Math.sin(el) * far, shot.at[2] + Math.cos(az) * Math.cos(el) * far)
  camera.lookAt(...shot.at)
  camera.setViewOffset(width, full, -(shot.x ?? 0) * width - (width / 2) * (1 / k - 1), (shot.y ?? 0) * full - down / k, width / k, height / k)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
