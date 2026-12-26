// Chapter 3, time: thirty-six frames, each a sheet of paper the fighter is cut out of. One stack of sheets plays the whole
// chapter. It lies closed on the first frame, opens into a row while the figures come down on their threads, comes apart
// into thin plies the eye flies through, and closes on frame 13. The sheet of the frame the story is on always stands at
// x = 0, so both ends are seen through the lens of the cut (world.ts, MEET) as they are.
import { BufferAttribute, BufferGeometry, Camera, Color, CustomBlending, GLSL3, Mesh, OneFactor, NearestFilter, NoBlending, OneMinusSrcAlphaFactor, PerspectiveCamera, RawShaderMaterial, RedFormat, Scene, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer } from 'three'
import { hands } from '../hands'
import { HIT, LENGTH } from '../strike'
import { MEET, along, clamp, ease, lerp, mixShots, place, slim, type Chapter, type Shot, type View } from '../world'
import { BOX, FAR, makeSheets } from './sheets'
import { FRAGMENT, INSIDE, OPENING, PLIES, SHUT, TILE, VERTEX } from './stack'

/** Everything about the stack that changes on the way; the names are those of the shader (stack.ts), without the u. */
const CLOSED = {
  /** Metres from one frame to the next; how wide the plies before the hit open. */
  Gap: 0.06, Grow: 1,
  /** The sheet that closes the hole on the first frame. */
  Shut: 1,
  /** How soon a sheet the story has passed is taken away, and in how many frames. */
  Late: 0.25, GoneOver: 0.7,
  SunK: 0.62, SkyK: 0.38, SunAt: 1, SkyAt: 0.15, Ao: 0.25, Pen: 0.5, Crease: 0.026, CreaseK: 1, Inner: 0.9, Flat: 1,
  Deep: 0, DeepFrom: 0, Slit: 0, Body: 0, Glow: 0.9, LampAt: 7, Reach: 1.6, Aper: 0,
  /** How much stronger the light is on a dark page, where the paper is nearly black. */
  Night: 1,
}
type Look = typeof CLOSED
const ROW: Look = { ...CLOSED, Gap: 1.3, Shut: 0, SunK: 0.5, SkyK: 0.42, SunAt: 0.6, SkyAt: 0.6, Ao: 0.4, CreaseK: 0, Inner: 0.98, Flat: 0, Glow: 0, Night: 5.5 }
const CAVE: Look = {
  ...CLOSED, Gap: 0.36, Shut: 0, Late: 0.3, GoneOver: 0.5, SunK: 0.5, SkyK: 0.68, SunAt: 0.6, SkyAt: 0.6, Ao: 0.13, Crease: 0.04, CreaseK: 0.88, Inner: 0.97, Flat: 0,
  Deep: 0.7, DeepFrom: -0.5, Slit: 1, LampAt: 18.5, Reach: 2, Aper: 0.0035, Night: 2.2,
}
const LAST: Look = { ...CLOSED, Gap: 0.24, Grow: 0, Shut: 0, Late: 0.04, GoneOver: 0.2, Deep: 3, DeepFrom: -0.07, Body: 0.85, Glow: 0, LampAt: 18.5 }

const PATH: Record<'wide' | 'tall', readonly (readonly [number, Shot])[]> = {
  wide: [
    [0, MEET.guard.wide],
    [0.26, MEET.guard.wide],
    [0.39, { at: [0, 1.1, 2.6], az: -52, el: 17, high: 5.2, fov: 30, x: 0.145, y: 0.09 }],
    [0.59, { at: [0, 1.1, 2.6], az: -55, el: 15, high: 5, fov: 30, x: 0.145, y: 0.09 }],
    [0.68, { at: [1.5, 1.05, 0.95], az: -102, el: 2, high: 1.9, fov: 62, x: 0.12, y: 0.04 }],
    [0.85, { at: [1.5, 1.05, 1], az: -100, el: 0, high: 1.9, fov: 62, x: 0.12, y: 0.04 }],
    [0.95, MEET.strike.wide],
    [1, MEET.strike.wide],
  ],
  tall: [
    [0, MEET.guard.tall],
    [0.26, MEET.guard.tall],
    [0.34, { at: [0.2, 1.05, 1], az: -64, el: 7, high: 6, fov: 24, x: 0, y: 0.16 }],
    [0.42, { at: [0.6, 1.1, 3.1], az: -49, el: 12, high: 7.6, fov: 34, x: -0.08, y: 0.17 }],
    [0.59, { at: [0.6, 1.1, 3.1], az: -52, el: 10, high: 7.2, fov: 34, x: -0.08, y: 0.17 }],
    [0.68, { at: [1.5, 1.05, 0.8], az: -98, el: 2, high: 2.6, fov: 78, x: 0, y: 0.17 }],
    [0.85, { at: [1.5, 1.05, 0.85], az: -97, el: 0, high: 2.6, fov: 78, x: 0, y: 0.17 }],
    [0.95, MEET.strike.tall],
    [1, MEET.strike.tall],
  ],
}
const PICKED: Record<'wide' | 'tall', Shot> = {
  wide: { at: [0.2, 1.1, 2.6], az: -57, el: 11, high: 5.1, fov: 26, x: 0.17, y: 0.11 },
  tall: { at: [0.4, 1.1, 3.2], az: -54, el: 9, high: 6.7, fov: 32, x: -0.04, y: 0.17 },
}
const LOOKS: readonly (readonly [number, Look])[] = [[0, CLOSED], [0.26, CLOSED], [0.37, ROW], [0.595, ROW], [0.68, CAVE], [0.85, CAVE], [0.93, LAST], [1, LAST]]

function mixLooks(a: Look, b: Look, k: number): Look {
  if (k <= 0) return a
  if (k >= 1) return b
  const out = { ...a }
  for (const n of Object.keys(a) as (keyof Look)[]) out[n] = n === 'Gap' ? Math.exp(lerp(Math.log(a[n]), Math.log(b[n]), k)) : lerp(a[n], b[n], k)
  return out
}
function lookAt(t: number) {
  let i = 0
  while (i < LOOKS.length - 2 && t > LOOKS[i + 1][0]) i++
  return mixLooks(LOOKS[i][1], LOOKS[i + 1][1], ease(LOOKS[i][0], LOOKS[i + 1][0], t))
}
/** The frame the story is on: it stands a moment on each of the first five, then runs to the hit. */
function frameAt(t: number) {
  const x = clamp((t - 0.39) / 0.21) * 5
  return x - (0.8 * Math.sin(2 * Math.PI * x)) / (2 * Math.PI) + ease(0.65, 0.84, t) * 6.2 + ease(0.82, 0.93, t) * (HIT - 1 / PLIES - 11.2)
}

const THEMES = {
  light: { uPaper: '#fcfcfd', uGround: '#fcfcfd', uInk: '#1b1d24', uRed: '#d3300b', uHot: '#ff4a1c', uBack: '#25262c' },
  dark: { uPaper: '#0d0e12', uGround: '#0d0e12', uInk: '#ebecef', uRed: '#cf3a14', uHot: '#ff6a40', uBack: '#ff6a40' },
}

export function time(renderer: WebGLRenderer): Chapter {
  const size = renderer.getDrawingBufferSize(new Vector2()),
    tall = size.x / size.y < 0.9,
    low = slim(),
    meet = MEET.guard[tall ? 'tall' : 'wide'],
    lens = (shot: Shot) => shot.high / 2 / Math.tan((shot.fov * Math.PI) / 360),
    ahead = new WebGLRenderTarget(1, 1, { format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }),
    sheets = makeSheets(renderer, lens(meet) * Math.max(1, (tall ? 0.46 : 1.6) / (size.x / size.y)), low, tall)

  const u: Record<string, IUniform> = {
    uFrames: { value: sheets.frames.texture }, uPlies: { value: sheets.plies.texture }, uFar: { value: sheets.far.texture }, uGrain: { value: sheets.grain }, uDigits: { value: sheets.digits }, uAhead: { value: null },
    uBoxes: { value: sheets.boxes }, uPlyBoxes: { value: sheets.plyBoxes }, uBox: { value: new Vector2(1 / BOX[0], 1 / BOX[1]) }, uFarBox: { value: new Vector4(FAR[0], FAR[1], 1 / FAR[2], 1 / FAR[3]) },
    uEye: { value: new Vector3() }, uRight: { value: new Vector3() }, uUp: { value: new Vector3() }, uFwd: { value: new Vector3() }, uLens: { value: new Vector3() }, uSun: { value: new Vector3() },
    uRes: { value: new Vector2() }, uMid: { value: new Vector2(0.35, 1.1) }, uHalf: { value: new Vector2(2.3, 1.45) }, uTab: { value: new Vector4() }, uEdge: { value: new Vector4() }, uSide: { value: new Vector4() },
    uFirst: { value: 0 }, uFrom: { value: 0 }, uTo: { value: 0 }, uAt: { value: 0 }, uGone: { value: 0 }, uThick: { value: 0.02 }, uDark: { value: 0 }, uTime: { value: 0 }, uFocus: { value: 1.35 }, uAside: { value: 4.35 },
    uFogFrom: { value: 0 }, uFogOver: { value: 12 }, uOpen: { value: 0 }, uMask: { value: 0 }, uRow: { value: 0 }, uHang: { value: 0 },
  }
  for (const n of Object.keys(CLOSED)) u[`u${n}`] ??= { value: 0 }
  for (const [n, c] of Object.entries(THEMES.light)) u[n] = { value: new Color(c) }

  const states = [SHUT, OPENING, INSIDE].map(
      (STATE) =>
        new RawShaderMaterial({
          glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: u, defines: { STATE }, depthTest: false, depthWrite: false,
          transparent: true, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
        }),
    ),
    scouts = [OPENING, INSIDE].map((STATE) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: u, defines: { STATE, AHEAD: 1 }, depthTest: false, depthWrite: false, blending: NoBlending })),
    geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
    full = new Mesh(geometry, states[SHUT]),
    scene = new Scene().add(full),
    flat = new Camera(),
    eye = new PerspectiveCamera(),
    scissor = new Vector4()
  full.frustumCulled = false
  // the programs first: they are made ready beside the page while the sheets are cut
  const work = [
    ...[...states, ...scouts].map((s) => () => {
      full.material = s
      renderer.compile(scene, flat)
    }),
    ...sheets.work,
  ]
  function warm() {
    work.shift()?.()
    return !work.length
  }

  /** The world's axes as the sheets have them: z to the right, y up, -x towards the eye. */
  const turned = (to: IUniform, x: number, y: number, z: number) => (to.value as Vector3).set(z, y, -x)

  let held = 0,
    last = -1e4
  function draw(t: number, view: View) {
    while (!warm());
    const way = view.tall ? 'tall' : 'wide',
      k = ease(0, 1, hands.picked),
      look = { ...mixLooks(lookAt(t), ROW, k) },
      now = performance.now(),
      own = frameAt(t),
      shot = mixShots(along(PATH[way], t), PICKED[way], k),
      // how far the sheets have come apart into plies
      open = ease(0.595, 0.64, t) * (1 - k),
      window = (ease(0.595, 0.63, t) - ease(0.9, 0.935, t)) * (1 - k),
      corner = ease(0.58, 0.615, t) * (1 - ease(0.92, 0.95, t)) * (1 - k),
      row = lerp(ease(0.26, 0.37, t) - ease(0.595, 0.64, t), 1, k),
      more = ease(0.595, 0.645, t) * (1 - k)
    // the page shows the number the story is on; a frame that is picked is gone to
    if (hands.picked <= 0) hands.frame = Math.round(own)
    held = hands.frame + (now - last < 500 ? (held - hands.frame) * Math.exp((last - now) / 70) : 0)
    last = now
    const at = lerp(own, held, k)
    place(eye, shot, view, lerp(2.2, 1.2, open))
    const m = eye.matrixWorld.elements,
      p = eye.projectionMatrix.elements
    turned(u.uEye, m[12], m[13], m[14])
    turned(u.uRight, m[0], m[1], m[2])
    turned(u.uUp, m[4], m[5], m[6])
    turned(u.uFwd, -m[8], -m[9], -m[10])
    u.uLens.value.set(2 / (p[5] * view.height), p[8] / p[0], p[9] / p[5])
    u.uRes.value.set(view.width, view.height)

    for (const [n, v] of Object.entries(look)) if (u[`u${n}`]) u[`u${n}`].value = v
    const state = open <= 0 ? SHUT : open < 1 ? OPENING : INSIDE
    u.uOpen.value = open
    u.uMask.value = Math.max(window, 1e-3 * corner)
    u.uHalf.value.set(2.3 + 1.7 * more, 1.45 + 1.5 * more)
    // the row with its numbers and its floor, the light from the side the sheets stand on; the figures come down on their threads
    u.uRow.value = row
    u.uSun.value.set(lerp(-0.46, 0.46, row), 0.56, 0.69).normalize()
    u.uHang.value = lerp(ease(0.3, 0.39, t) - ease(0.58, 0.63, t), 1, k)
    u.uAt.value = at
    u.uGone.value = at - look.Late
    u.uTime.value = view.time
    u.uFogFrom.value = lens(shot) + 5 + 30 * open
    u.uDark.value = view.dark ? 1 : 0
    for (const [n, c] of Object.entries(THEMES[view.dark ? 'dark' : 'light'])) u[n].value.set(c)
    if (view.dark) {
      u.uBack.value.lerp(u.uInk.value, look.Body)
      u.uSunK.value *= look.Night
      u.uSkyK.value *= look.Night
      u.uDeep.value = 0
    } else u.uGlow.value = 0

    // the sheets a ray can meet: from the first that is not taken away and stands before the eye
    const split = (HIT + 6) * PLIES,
      step = (j: number) => (open > 0 && j < split ? j + 1 : (Math.floor(j / PLIES) + 1) * PLIES),
      moment = (j: number) => Math.floor(j / PLIES) + (j < split ? ((j % PLIES) / PLIES) * open : 0)
    let first = 0
    while (u.uGone.value - moment(first) >= look.GoneOver) first = step(first)
    let from = first
    while ((at - moment(from)) * look.Gap > u.uEye.value.z) from = step(from)
    u.uFirst.value = first
    u.uFrom.value = from
    u.uTo.value = (Math.ceil(at) + (view.low ? 26 : LENGTH)) * PLIES

    // the page's own window in front of the inside: a bar for its head, a corner for its words
    const css = view.ratio,
      W = view.width / css,
      H = view.height / css,
      edge = clamp(0.044 * W, 20, 72),
      bar = W <= 820 ? 64 : 80,
      off = (1 - window) * 0.6 * W,
      away = (1 - corner) * 0.6 * W
    if (view.tall) {
      u.uTab.value.set(2 * W * css, (H - Math.max(20, 0.03 * H) - (W < 520 ? 330 : 290) + away) * css, 0, 0)
      u.uEdge.value.set((bar - off) * css, -1e4, 1e5, css)
    } else {
      const words = 0.07 * H + 129 + (W < 1200 ? 82 : 54) + 3.48 * clamp(0.032 * W, 30, 56) + 34
      u.uTab.value.set((Math.min(0.4 * W, 580) - edge + 40 - away) * css, (H - words + away) * css, 0, 0)
      u.uEdge.value.set((bar - off) * css, (edge - 8 - off) * css, (W - (W >= 1100 ? 44 : 0) + off) * css, css)
    }
    u.uSide.value.copy(view.side)

    const auto = renderer.autoClear,
      cut = renderer.getScissorTest(),
      r = renderer.getPixelRatio(),
      [x, y, w, h] = view.box
    renderer.getScissor(scissor)
    renderer.autoClear = false
    if (state !== SHUT) {
      const across = Math.ceil(view.width / TILE),
        up = Math.ceil(view.height / TILE)
      if (ahead.width !== across || ahead.height !== up) ahead.setSize(across, up)
      full.material = scouts[state - OPENING]
      u.uAhead.value = null
      renderer.setRenderTarget(ahead)
      renderer.render(scene, flat)
      u.uAhead.value = ahead.texture
    }
    full.material = states[state]
    renderer.setRenderTarget(null)
    renderer.setScissorTest(true)
    renderer.setScissor((x + 0.01) / r, (y + 0.01) / r, (w + 0.01) / r, (h + 0.01) / r)
    renderer.render(scene, flat)
    renderer.setScissorTest(cut)
    renderer.setScissor(scissor)
    renderer.autoClear = auto
  }

  return {
    warm,
    draw,
    dispose() {
      sheets.dispose()
      for (const s of [...states, ...scouts, ahead]) s.dispose()
      geometry.dispose()
    },
  }
}
