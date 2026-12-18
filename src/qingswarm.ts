/**
 * Qingxiao's small flying swords (work/xiao-ref/PLAN.md, 5.3 and 5.6).
 *
 * Every small sword is one instance of a single InstancedMesh drawn with the
 * mesh `Qingxiao_Sword_Small` of public/assets/weapons/qingxiao_jian.glb (264
 * triangles), so 48 of them cost one draw call. Their trails are one more
 * mesh, rewritten each frame. They replace the spectral sword array and the
 * volleys of src/qingvfx.ts, which drew the old sword's mesh (5,483 triangles)
 * as one mesh per sword.
 *
 * Formations, kept while the state that calls for them lasts:
 *   fan    Transcendence: six swords behind her back, hilts gathered at the
 *          waist, tips fanned up and out over 110 degrees.
 *   halo   Billows Beneath Heaven: 24 swords in a ring behind her, tips to the
 *          centre.
 *   hip    Sword Flight: four short swords standing round her hips.
 *   arrow  Sword Glide: four swords trailing behind her in a V, tips ahead.
 * A sword joining a formation gathers out of the light at `halo_anchor` (the
 * socket under Spine2) and flies to its place, 0.08 s after the one before;
 * a formation that ends flies back there and dissolves.
 *
 * Moves, sent by src/team.ts:
 *   volley   swords sent along curves into the target (taken from the fan
 *            first; Ephemeral 4 sends the whole fan).
 *   rain     a cone of large swords from the sky (Heaven's Reckoning); the
 *            fan joins it; they stand in the ground a moment.
 *   streak   one sword cutting straight through the target (Billows), taken
 *            from the halo.
 *   orbit    six swords circling her wide, leaving curved glassy ribbons
 *            (Severing Note: Ascendant, as she rises onto the sword).
 *   struck   per hit: a ring of swords falling round the point a sword is
 *            planted (Stringblade 4, plunges) with a column of light; a ring
 *            trail round her (air attacks). Heaven's Reckoning has the
 *            convergence column of qingvfx.ts already, so no column of its own.
 *   pierce   a thrust (`shape: "pierce"` on a hitbox): a straight line of
 *            light through the target in place of the curved sweep.
 *
 * No allocation per frame.
 */
import * as T from 'three'
import type { PierceShape } from './qingvfx'

// Xiao 058: hit star shapes from the kit (work/xiao-kit/kit.json, measured on xiao.mp4).
const A1_STAR: PierceShape = { starW: 0.35, rays: 1, rayN: 6, lenLo: 0.3, lenHi: 0.45, spike: 1, spikeAng: Math.PI / 2 }
const A3_STAR: PierceShape = { rays: 1, rayN: 16, lenLo: 0.3, lenHi: 0.55, spike: 1, spikeAng: Math.PI / 4 }

const V = T.Vector3
const MAX = 48
/** Trail points kept per sword, one each 1/60 s. */
const HIST = 10
const STEP = 1 / 60
/** The small sword's own length along +Y, metres (tools/blender/jian_v2.py). */
const Y0 = -0.043
const LEN = 0.521
/** Drawn this much wider than long scale: at 2 cm the blade is a hairline a few metres away. */
const WIDEN = 1.7

const enum Mode {
  Off,
  Form,
  Recall,
  Fly,
  Stuck,
  Gone,
  Orbit,
}

type Blade = {
  mode: Mode
  slot: number
  t: number
  dur: number
  delay: number
  p0: T.Vector3
  c: T.Vector3
  p1: T.Vector3
  hitAt: number
  hit: boolean
  burst: number
  stick: number
  pos: T.Vector3
  q: T.Quaternion
  dir: T.Vector3
  size: number
  show: number
  glow: number
  seed: number
  trail: number
  tw: number
  tlife: number
  across: T.Vector3
  hist: Float32Array
  hacr: Float32Array
  hn: number
  hclock: number
  // orbit
  r: number
  w: number
  a0: number
  h: number
}

type Effects = { spawnPierce(at: T.Vector3, size?: number, shape?: PierceShape): void; handOver?(): void }
type Source = { small?: { geometry: T.BufferGeometry; glowMap: T.Texture | null } | null; anchor?: T.Object3D | null }

const CRYSTAL = `
  vec3 abyss = vec3(0.015, 0.11, 0.16);
  vec3 celadon = vec3(0.07, 0.74, 0.70);
  vec3 ice = vec3(0.30, 0.97, 0.94);
  vec3 white = vec3(0.93, 1.0, 0.99);`

export function qingSwarm(scene: T.Scene, fx: Effects, src: Source) {
  const root = new T.Group()
  root.name = 'qingxiao_swarm'
  scene.add(root)
  const time = { value: 0 }

  const geometry =
    src.small?.geometry ??
    (() => {
      const g = new T.ConeGeometry(0.012, LEN, 4)
      g.translate(0, Y0 + LEN / 2, 0)
      return g
    })()
  const glowMap = src.small?.glowMap ?? null
  const on = !!src.small
  if (on) fx.handOver?.()

  // ------------------------------------------------------------------ swords
  const bladeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { time, glowMap: { value: glowMap }, useMap: { value: glowMap ? 1 : 0 } },
    vertexShader: `
      attribute vec4 aState;
      varying vec3 vN, vV, vP;
      varying vec2 vUv;
      varying float vY, vShow, vGlow, vSeed;
      void main() {
        vUv = uv;
        vP = position;
        vY = clamp((position.y - (${Y0.toFixed(3)})) / ${LEN.toFixed(3)}, 0., 1.);
        mat4 im = instanceMatrix;
        vec4 mv = viewMatrix * modelMatrix * im * vec4(position, 1.);
        vN = normalize(normalMatrix * mat3(im) * normal);
        vV = normalize(-mv.xyz);
        vShow = aState.x;
        vGlow = aState.y;
        vSeed = aState.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D glowMap;
      uniform float useMap, time;
      varying vec3 vN, vV, vP;
      varying vec2 vUv;
      varying float vY, vShow, vGlow, vSeed;
      void main() {
        // Gathers from the hilt to the tip in grains, a bright line on the edge of what is there.
        float grain = fract(sin(dot(floor(vP * vec3(420., 150., 420.)), vec3(7.7, 1.3, 3.1)) + vSeed * 13.1) * 43758.5453);
        float at = vY * .62 + grain * .38;
        if (at > vShow * 1.04) discard;
        float edge = smoothstep(.14, 0., vShow * 1.04 - at) * step(vShow, .995);
        ${CRYSTAL}
        float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0., 1.);
        float fres = pow(1. - ndv, 1.6);
        vec3 lines = useMap > .5 ? texture2D(glowMap, vUv).rgb : vec3(0.);
        float pulse = .8 + .2 * sin(time * 7. + vY * 9. + vSeed * 6.);
        // vfx-r6: luminous cyan crystal from hilt to tip (the reference), not dark glass with a rim.
        vec3 glow = mix(celadon, ice, .45 + .55 * fres) * (.6 + .6 * fres) + white * pow(fres, 3.) * .65 + lines * 1.7 * pulse;
        glow = glow * vGlow + vec3(.42, 1., .92) * 2.4 * edge;
        float body = .32 + .23 * (1. - ndv);
        gl_FragColor = vec4(mix(abyss, celadon * .45, .5) * body + glow * .86, clamp(body * .86, 0., .8));
      }`,
  })
  const state = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
  state.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('aState', state)
  const swords = new T.InstancedMesh(geometry, bladeMat, MAX)
  swords.instanceMatrix.setUsage(T.DynamicDrawUsage)
  swords.frustumCulled = false
  swords.renderOrder = 8
  swords.count = 0
  root.add(swords)

  // ------------------------------------------------------------------ trails
  // One strip of HIST+1 points per sword. A streak faces the camera; a glass ribbon is
  // the band the sword sweeps, `across` wide.
  const PTS = HIST + 1
  const tPos = new Float32Array(MAX * PTS * 2 * 3)
  const tSide = new Float32Array(MAX * PTS * 2 * 3)
  const tInfo = new Float32Array(MAX * PTS * 2 * 4)
  const tGeo = new T.BufferGeometry()
  const tPosAttr = new T.BufferAttribute(tPos, 3).setUsage(T.DynamicDrawUsage)
  const tSideAttr = new T.BufferAttribute(tSide, 3).setUsage(T.DynamicDrawUsage)
  const tInfoAttr = new T.BufferAttribute(tInfo, 4).setUsage(T.DynamicDrawUsage)
  tGeo.setAttribute('position', tPosAttr)
  tGeo.setAttribute('aSide', tSideAttr)
  tGeo.setAttribute('aInfo', tInfoAttr)
  {
    const idx: number[] = []
    for (let b = 0; b < MAX; b++)
      for (let j = 0; j < HIST; j++) {
        const v = (b * PTS + j) * 2
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
      }
    tGeo.setIndex(idx)
  }
  tGeo.setDrawRange(0, 0)
  const trailMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time },
    vertexShader: `
      attribute vec3 aSide;
      attribute vec4 aInfo; // across (-1|1), age 0..1, half width, kind (1 streak, 2 glass) * alpha sign
      varying float vAcross, vAge, vKind, vAlong, vNear;
      void main() {
        // Fades out right in front of the camera, where a band would fill the screen.
        vNear = smoothstep(1.2, 3.2, distance(cameraPosition, position));
        vec3 side;
        if (aInfo.w > 1.5) side = normalize(aSide);
        else {
          vec3 view = normalize(cameraPosition - position);
          vec3 c = cross(aSide, view);
          side = c / max(length(c), 1e-5);
        }
        float w = aInfo.z * (aInfo.w > 1.5 ? 1. - aInfo.y * .35 : 1. - aInfo.y * .8);
        vAcross = aInfo.x;
        vAge = aInfo.y;
        vKind = aInfo.w;
        vAlong = aInfo.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aInfo.x * w, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying float vAcross, vAge, vKind, vAlong, vNear;
      void main() {
        if (vAge >= 1. || vNear <= 0.) discard;
        float x = abs(vAcross);
        float life = pow(1. - vAge, 1.5);
        vec3 col;
        if (vKind > 1.5) {
          // Glass: clear in the middle, bright on both rims, a sheen sliding along.
          // vfx-r4: light running along both rims, and a faint tinted body so the band reads as a pane.
          float rim = pow(x, 7.) * .95 + pow(x, 2.) * .09;
          float run = pow(smoothstep(.7, 1., sin(vAlong * 6. - time * 9.) * .5 + .5), 2.) * pow(x, 5.) * .9;
          float sheen = smoothstep(.85, 1., sin(vAlong * 9. - time * 6.) * .5 + .5) * .25;
          col = mix(vec3(.30, .92, .90), vec3(.88, 1., .98), pow(x, 4.)) * (rim + run + .05 + sheen * (1. - x) * .6) * life;
        } else {
          float core = pow(1. - x, 2.6);
          col = mix(vec3(.16, .9, .86), vec3(.95, 1., 1.), core) * (core * 1.5 + pow(1. - x, 1.2) * .35) * life;
        }
        gl_FragColor = vec4(col * vNear, 1.);
      }`,
  })
  const trails = new T.Mesh(tGeo, trailMat)
  trails.frustumCulled = false
  trails.renderOrder = 7
  root.add(trails)

  // ------------------------------------------------------------------ columns of light
  type Slot = { mesh: T.Mesh; prog: { value: number }; t: number; dur: number }
  const pillarGeo = new T.CylinderGeometry(1, 1, 1, 24, 1, true)
  pillarGeo.translate(0, 0.5, 0)
  const pillars: Slot[] = Array.from({ length: 4 }, () => {
    const prog = { value: 0 }
    const mesh = new T.Mesh(
      pillarGeo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { time, prog },
        vertexShader: `
          varying vec2 vUv; varying float vFres;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.);
            vFres = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float time, prog;
          varying vec2 vUv; varying float vFres;
          void main() {
            float env = smoothstep(0., .08, prog) * (1. - smoothstep(.3, 1., prog));
            float up = pow(1. - vUv.y, 1.7) * smoothstep(0., .03, vUv.y);
            float bands = .65 + .35 * sin(vUv.y * 40. - time * 22.);
            // A soft beam: brightest through its middle, fading to nothing at the sides and the top.
            float core = pow(1. - vFres, 2.5);
            float k = (core * 1.25 + core * core * 1.4) * env * up * bands;
            vec3 col = mix(vec3(.16, .92, .86), vec3(.95, 1., 1.), core * core * .8 + (1. - vUv.y) * .2);
            gl_FragColor = vec4(col * k, 1.);
          }`,
      }),
    )
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 6
    root.add(mesh)
    return { mesh, prog, t: 99, dur: 0.6 }
  })
  let pillarCursor = 0

  // ------------------------------------------------------------------ ring trail round her
  const ringGeo = new T.RingGeometry(0.93, 1, 96, 1)
  const rings: Slot[] = Array.from({ length: 2 }, () => {
    const prog = { value: 0 }
    const mesh = new T.Mesh(
      ringGeo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { prog },
        vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          uniform float prog;
          varying vec2 vP;
          void main() {
            float a = atan(vP.y, vP.x) / 6.2831853 + .5;
            float head = min(prog * 1.6, 1.);
            float behind = fract(head - a + 1.);
            float tail = smoothstep(.62, 0., behind) * step(behind, .62);
            float across = 1. - abs(length(vP) - .965) / .035;
            float fade = 1. - smoothstep(.55, 1., prog);
            float k = tail * fade * pow(max(across, 0.), 1.5);
            if (k < .003) discard;
            gl_FragColor = vec4(mix(vec3(.18, .92, .88), vec3(.95, 1., 1.), pow(tail, 4.)) * k * 1.6, 1.);
          }`,
      }),
    )
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 7
    root.add(mesh)
    return { mesh, prog, t: 99, dur: 0.42 }
  })
  let ringCursor = 0

  // ------------------------------------------------------------------ thrust line
  type Line = Slot & { a: T.Vector3; b: T.Vector3; width: { value: number } }
  const lineGeo = new T.PlaneGeometry(1, 1, 1, 8)
  const lines: Line[] = Array.from({ length: 3 }, () => {
    const prog = { value: 0 }
    const a = new V()
    const b = new V()
    const width = { value: 0.2 }
    const mesh = new T.Mesh(
      lineGeo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { prog, ends: { value: [a, b] }, width },
        vertexShader: `
          uniform vec3 ends[2];
          uniform float width, prog;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            float s = clamp(prog * 6., 0., 1.); // full length in 50 ms (the video's line is whole by its second frame)
            vec3 p = mix(ends[0], mix(ends[0], ends[1], s), uv.y);
            vec3 axis = ends[1] - ends[0];
            vec3 c = cross(axis, cameraPosition - p);
            vec3 side = c / max(length(c), 1e-5);
            p += side * position.x * width * (1. - prog * .7);
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: `
          uniform float prog;
          varying vec2 vUv;
          void main() {
            float x = 1. - abs(vUv.x - .5) * 2.;
            float ends = smoothstep(0., .18, vUv.y) * smoothstep(1., .7, vUv.y);
            float env = 1. - smoothstep(.45, 1., prog);
            float k = (pow(x, 6.) * 2.2 + pow(x, 1.6) * .35) * ends * env;
            gl_FragColor = vec4(mix(vec3(.2, .95, .9), vec3(.96, 1., 1.), pow(x, 8.)) * k, 1.);
          }`,
      }),
    )
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 8
    root.add(mesh)
    return { mesh, prog, t: 99, dur: 0.26, a, b, width }
  })
  let lineCursor = 0

  // ------------------------------------------------------------------ state
  const blades: Blade[] = Array.from({ length: MAX }, (_, i) => ({
    mode: Mode.Off,
    slot: -1,
    t: 0,
    dur: 1,
    delay: 0,
    p0: new V(),
    c: new V(),
    p1: new V(),
    hitAt: 2,
    hit: false,
    burst: 0,
    stick: 0,
    pos: new V(),
    q: new T.Quaternion(),
    dir: new V(0, 1, 0),
    size: 1,
    show: 0,
    glow: 1,
    seed: (i * 0.6180339) % 1,
    trail: 0,
    tw: 0.05,
    tlife: 0.12,
    across: new V(1, 0, 0),
    hist: new Float32Array(HIST * 3),
    hacr: new Float32Array(HIST * 3),
    hn: 0,
    hclock: 0,
    r: 0,
    w: 0,
    a0: 0,
    h: 0,
  }))

  let formKind = ''
  const members: (Blade | null)[] = []
  let refill = 0

  const heroPos = new V()
  const heroQ = new T.Quaternion()
  const anchor = new V()
  const fwd = new V()
  const right = new V()
  const up = new V(0, 1, 0)
  const back = new V()
  const gather = new V()
  const tp = new V()
  const tdir = new V()
  const tface = new V()
  const tq = new T.Quaternion()
  const m4 = new T.Matrix4()
  const sc = new V()
  const xa = new V()
  const za = new V()
  const a = new V()
  const b = new V()
  const mid = new V()
  let alive = 0
  let active = false
  /** ?teamQA only: a formation held whatever the state. */
  let forced = ''

  /** Orient a sword: tip along `dir`, flat face towards `face`. */
  function aim(q: T.Quaternion, dir: T.Vector3, face: T.Vector3) {
    za.copy(face).addScaledVector(dir, -face.dot(dir))
    if (za.lengthSq() < 1e-6) za.set(dir.y, dir.z, dir.x).addScaledVector(dir, -dir.dot(za))
    za.normalize()
    xa.crossVectors(dir, za)
    m4.makeBasis(xa, dir, za)
    q.setFromRotationMatrix(m4)
  }

  function fresh(): Blade | null {
    let best: Blade | null = null
    for (const bl of blades) {
      if (bl.mode === Mode.Off) return bl
      if ((bl.mode === Mode.Gone || bl.mode === Mode.Stuck || bl.mode === Mode.Recall) && (!best || bl.show < best.show)) best = bl
    }
    return best
  }

  function reset(bl: Blade) {
    bl.slot = -1
    bl.t = 0
    bl.delay = 0
    bl.hit = false
    bl.hitAt = 2
    bl.burst = 0
    bl.stick = 0
    bl.trail = 0
    bl.hn = 0
    bl.hclock = 0
    bl.glow = 1
  }

  /** Swords leaving the formation for a move, the ones already in place first. */
  const taken: Blade[] = []
  function take(n: number) {
    taken.length = 0
    for (let i = 0; i < members.length && taken.length < n; i++) {
      const m = members[i]
      // Only swords already in place; one still arriving stays with the formation.
      if (!m || m.show < 0.9 || m.delay > 0) continue
      members[i] = null
      m.slot = -1
      taken.push(m)
    }
    if (taken.length) refill = 0.55
    return taken
  }

  function recall(bl: Blade) {
    bl.mode = Mode.Recall
    bl.slot = -1
    bl.t = 0
  }

  // ------------------------------------------------------------------ formations
  function formTarget(kind: string, slot: number, of: number, pos: T.Vector3, q: T.Quaternion) {
    const k = of > 1 ? slot / (of - 1) : 0.5
    const now = time.value
    let size = 1
    if (kind === 'fan') {
      const ang = (k - 0.5) * 1.92 + 0.04 * Math.sin(now * 2.1 + slot)
      tp.copy(anchor).addScaledVector(up, -0.42).addScaledVector(back, 0.2)
      tdir.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(right, Math.sin(ang)).addScaledVector(back, 0.3).normalize()
      pos.copy(tp).addScaledVector(tdir, 0.18)
      aim(q, tdir, back)
      size = 2.05
    } else if (kind === 'halo') {
      const outer = slot % 2
      const ang = (slot / of) * Math.PI * 2 + now * 0.22
      const r = (outer ? 1.62 : 1.38) + 0.03 * Math.sin(now * 2.6 + slot)
      tp.copy(anchor).addScaledVector(back, 0.55).addScaledVector(up, 0.18)
      tdir.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(right, Math.sin(ang))
      pos.copy(tp).addScaledVector(tdir, r)
      tdir.negate()
      aim(q, tdir, back)
      size = outer ? 1.05 : 1.3
    } else if (kind === 'hip') {
      const ang = (slot / of) * Math.PI * 2 + now * 1.25
      tdir.copy(right).multiplyScalar(Math.cos(ang)).addScaledVector(fwd, Math.sin(ang))
      pos.copy(anchor).addScaledVector(up, -0.66 + 0.05 * Math.sin(now * 2.4 + slot)).addScaledVector(tdir, 0.8)
      tface.copy(tdir)
      tdir.copy(up).addScaledVector(tface, 0.18).normalize()
      aim(q, tdir, tface)
      size = 1.15
    } else {
      // arrow
      const row = (slot >> 1) + 1
      const side = slot & 1 ? 1 : -1
      pos.copy(anchor)
        .addScaledVector(up, -0.3)
        .addScaledVector(fwd, -0.45 - row * 0.42)
        .addScaledVector(right, side * (0.22 + row * 0.3))
      tdir.copy(fwd).addScaledVector(right, -side * 0.12).normalize()
      aim(q, tdir, up)
      size = 1.5
    }
    return size
  }

  function setForm(kind: string, of: number, dt: number) {
    if (kind !== formKind) {
      formKind = kind
      // Swords already out move to the new formation; any extra fly home.
      let n = 0
      for (let i = 0; i < members.length; i++) {
        const m = members[i]
        if (!m) continue
        if (n < of) members[n++] = m
        else recall(m)
      }
      members.length = n
    }
    for (let i = of; i < members.length; i++) if (members[i]) recall(members[i]!)
    if (members.length > of) members.length = of
    refill -= dt
    if (!of || refill > 0) return
    let wave = 0
    for (let i = 0; i < of; i++) {
      if (members[i]) continue
      const bl = fresh()
      if (!bl) break
      reset(bl)
      bl.mode = Mode.Form
      // One after another; a large formation (the halo) gathers faster.
      bl.delay = wave++ * (of > 8 ? 0.022 : 0.08)
      bl.show = 0
      bl.size = 0.5
      bl.pos.copy(gather)
      bl.q.identity()
      members[i] = bl
    }
  }

  // ------------------------------------------------------------------ moves
  function launch(bl: Blade, from: T.Vector3 | null, dur: number, delay: number) {
    const own = from === null
    if (!own) {
      reset(bl)
      bl.pos.copy(from)
      bl.show = 0
    } else {
      bl.slot = -1
      bl.hn = 0
      bl.hit = false
    }
    bl.mode = Mode.Fly
    bl.t = 0
    bl.dur = dur
    bl.delay = delay
    bl.p0.copy(bl.pos)
    bl.trail = 1
    bl.tlife = 0.13
    bl.glow = 1.3
  }

  function volley(from: T.Vector3, to: T.Vector3, count = 3, spread = 1.85, all = false) {
    if (!on) return
    tdir.subVectors(to, from).setY(0)
    if (tdir.lengthSq() < 1e-4) tdir.set(0, 0, 1)
    tdir.normalize()
    xa.set(-tdir.z, 0, tdir.x)
    const out = take(all ? MAX : count)
    const n = Math.max(count, out.length)
    for (let i = 0; i < n; i++) {
      const own = out[i]
      const bl = own ?? fresh()
      if (!bl) break
      const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
      tp.copy(from).addScaledVector(xa, k * 1.05).add(a.set(0, 1.48 + (1 - Math.abs(k)) * 0.42, 0))
      launch(bl, own ? null : tp, own ? 0.36 : 0.32, i * 0.038)
      bl.c.lerpVectors(bl.p0, to, 0.46).addScaledVector(xa, k * spread * 1.18).add(a.set(0, 0.85 + Math.abs(k) * 0.52, 0))
      bl.p1.copy(to).addScaledVector(tdir, 0.72).add(a.set(0, 1.18 + k * 0.28, 0))
      bl.hitAt = 0.88
      bl.burst = 1.15
      bl.size = 1.7
      bl.tw = 0.07
    }
  }

  function rain(target: T.Vector3, count = 12) {
    if (!on) return
    const out = take(MAX)
    const n = Math.min(Math.max(count, out.length), 18)
    for (let i = 0; i < n; i++) {
      const own = out[i]
      const bl = own ?? fresh()
      if (!bl) break
      const ang = (i / n) * Math.PI * 2 + (i % 2) * 0.22
      const rad = i === 0 ? 0 : 1.2 + (i % 3) * 0.85
      tp.set(target.x + Math.cos(ang) * rad * 1.2, 8.2 + (i % 3) * 1.1, target.z + Math.sin(ang) * rad * 1.2)
      launch(bl, own ? null : tp, own ? 0.5 : 0.38, i * 0.022)
      bl.c.set(target.x + Math.cos(ang) * rad * 0.5, own ? 7 : 4.1, target.z + Math.sin(ang) * rad * 0.5)
      bl.size = i === 0 ? 3.4 : 2.5
      // The hilt stops above the ground so that a third of the blade is in it.
      const lean = i === 0 ? 0 : 0.16
      bl.p1.set(target.x + Math.cos(ang) * (rad * 0.55 + lean), LEN * bl.size * 0.66, target.z + Math.sin(ang) * (rad * 0.55 + lean))
      bl.hitAt = 0.9
      bl.burst = i === 0 ? 1.85 : 0
      bl.stick = 0.5
      bl.tw = 0.1
    }
  }

  function streak(target: T.Vector3, index: number) {
    if (!on) return
    const own = take(1)[0]
    const bl = own ?? fresh()
    if (!bl) return
    const ang = index * 2.18 + 0.45
    const elev = 1.35 + ((index % 3) - 1) * 0.65
    const dist = 5.4
    tp.set(target.x + Math.cos(ang) * dist, Math.max(0.8, 1.9 + elev), target.z + Math.sin(ang) * dist)
    launch(bl, own ? null : tp, own ? 0.26 : 0.2, 0)
    bl.c.set(target.x + Math.cos(ang + 0.35) * 1.1, 1.35, target.z + Math.sin(ang + 0.35) * 1.1)
    bl.p1.set(target.x - Math.cos(ang) * dist * 0.82, Math.max(0.45, 1.15 - elev * 0.45), target.z - Math.sin(ang) * dist * 0.82)
    bl.hitAt = 0.48
    bl.burst = 1.65
    bl.size = 2.1
    bl.tw = 0.11
  }

  /** Swords falling in a ring round `at` and standing in the ground. */
  function drop(at: T.Vector3, n: number, radius: number) {
    for (let i = 0; i < n; i++) {
      const bl = fresh()
      if (!bl) break
      const ang = (i / n) * Math.PI * 2 + 0.4
      tp.set(at.x + Math.cos(ang) * radius * 0.5, 4.4 + (i % 2) * 0.5, at.z + Math.sin(ang) * radius * 0.5)
      launch(bl, tp, 0.26, 0.05 + i * 0.035)
      bl.size = 1.6
      bl.c.set(at.x + Math.cos(ang) * radius * 0.9, 2.2, at.z + Math.sin(ang) * radius * 0.9)
      bl.p1.set(at.x + Math.cos(ang) * radius, LEN * bl.size * 0.68, at.z + Math.sin(ang) * radius)
      bl.stick = 0.55
      bl.tw = 0.05
    }
  }

  /** Six swords circling her wide with curved glass ribbons, then home. */
  function orbit(count = 6) {
    if (!on) return
    for (let i = 0; i < count; i++) {
      const bl = fresh()
      if (!bl) break
      reset(bl)
      bl.mode = Mode.Orbit
      bl.show = 0
      bl.dur = 1.45
      bl.delay = i * 0.03
      bl.r = 2.3 + (i % 2) * 0.5
      bl.w = 4.6 - (i % 3) * 0.35
      bl.a0 = (i / count) * Math.PI * 2
      bl.h = 1.05 + (i % 3) * 0.35
      bl.size = 1.5
      bl.trail = 2
      bl.tw = 0.28 // vfx-r4: a wide glass band (0.15 before)
      bl.tlife = HIST * STEP
      bl.glow = 1.15
      bl.pos.copy(gather)
    }
  }

  function pillar(at: T.Vector3, radius: number, height: number, dur: number) {
    const p = pillars[pillarCursor++ % pillars.length]
    p.t = 0
    p.dur = dur
    p.mesh.position.set(at.x, 0.02, at.z)
    p.mesh.scale.set(radius, height, radius)
    p.mesh.visible = true
  }

  function ring(center: T.Vector3, radius: number, tilt: number, yaw: number) {
    const r = rings[ringCursor++ % rings.length]
    r.t = 0
    r.dur = 0.42
    r.mesh.position.copy(center)
    r.mesh.rotation.set(-Math.PI / 2 + tilt, 0, 0)
    r.mesh.rotateOnWorldAxis(up, yaw)
    r.mesh.scale.setScalar(radius)
    r.mesh.visible = true
  }

  /** A thrust: a line of light from her through the target, and a burst on it. */
  // star: the burst's size. Xiao 057/058: the kit's A1 star is 0.65 H tip to tip, one long upright ray and six
  // short ones (A1_STAR); size 0.77 draws that (work/rin-xiao-loop/xiao/058-star-shape/extent.py).
  function pierce(from: T.Vector3, to: T.Vector3, alt: number, star = 0.77) {
    const l = lines[lineCursor++ % lines.length]
    l.t = 0
    // Xiao 055: as long and as lasting as xiao.mp4's A1 line (it crosses the screen from behind her, about
    // 3 H, and holds bright ~0.2 s); was 0.26 s and 1.7 H, from 0.8 m in front of her to 2.4 m past the target.
    l.dur = 0.3
    tdir.subVectors(to, from).setY(0)
    if (tdir.lengthSq() < 1e-4) tdir.set(0, 0, 1)
    tdir.normalize()
    l.a.copy(from).setY(1.25 + alt).addScaledVector(tdir, -1.0)
    l.b.copy(to).setY(Math.max(0.9, to.y)).addScaledVector(tdir, 1.8)
    l.width.value = 0.34
    l.mesh.visible = true
    fx.spawnPierce(a.copy(to).setY(Math.max(0.9, to.y)), star, A1_STAR)
  }

  /** What a landed hit adds, by move. */
  function struck(kind: string, stage: number, target: T.Vector3 | null, hero: T.Vector3, alt: number) {
    if (!on) return
    if ((kind === 'ground' && stage === 4) || kind === 'plunge') {
      const at = target ?? hero
      pillar(at, kind === 'plunge' ? 0.62 : 0.5, 5.5, 0.62)
      drop(at, kind === 'plunge' ? 6 : 4, kind === 'plunge' ? 1.75 : 1.4)
    } else if (kind === 'ascend' && target) {
      // Xiao 057: in xiao.mp4 E2 (19.17 s) each cut sends a thin line across the screen through the target and
      // leaves a star the kit gives as 0.83 H, like A1's; the game drew only its arc cut.
      pierce(hero, target, alt, 0.99) // 0.83 H
    } else if (kind === 'ground' && stage === 3 && target) {
      // Xiao 056/058: A3's burst of long rays where it lands, 1.57 H tip to tip along one diagonal ray about twice
      // as long as the others (A3_STAR, size 1.86).
      fx.spawnPierce(a.copy(target).setY(Math.max(0.9, target.y)), 1.86, A3_STAR)
    } else if (kind === 'air') {
      ring(a.copy(hero).setY(1.2 + alt), 1.75, stage === 1 ? 0.22 : -0.3, heroYaw() + (stage === 1 ? 0.3 : -0.4))
    }
  }

  function heroYaw() {
    return Math.atan2(fwd.x, fwd.z)
  }

  // ------------------------------------------------------------------ frame
  function bezier(bl: Blade, u: number, out: T.Vector3) {
    const v = 1 - u
    return out.copy(bl.p0).multiplyScalar(v * v).addScaledVector(bl.c, 2 * v * u).addScaledVector(bl.p1, u * u)
  }

  function update(
    dt: number,
    isActive: boolean,
    pos: T.Vector3,
    quat: T.Quaternion,
    alt: number,
    trans: boolean,
    flight: boolean,
    glide: boolean,
    ultimate: boolean,
  ) {
    time.value += dt
    active = isActive
    heroPos.copy(pos)
    heroQ.copy(quat)
    fwd.set(0, 0, 1).applyQuaternion(heroQ)
    right.set(-1, 0, 0).applyQuaternion(heroQ)
    back.copy(fwd).negate()
    if (src.anchor && active) src.anchor.getWorldPosition(anchor)
    else anchor.copy(heroPos).add(a.set(0, 1.38 + alt, 0)).addScaledVector(back, 0.12)
    gather.copy(anchor).addScaledVector(back, 0.25)

    if (!on) return
    if (forced) setForm(forced, forced === 'halo' ? 24 : forced === 'fan' ? 6 : 4, dt)
    else if (!active) setForm('', 0, dt)
    else if (ultimate) setForm('halo', 24, dt)
    else if (trans) setForm('fan', 6, dt)
    else if (flight && glide) setForm('arrow', 4, dt)
    else if (flight) setForm('hip', 4, dt)
    else setForm('', 0, dt)

    const follow = 1 - Math.exp(-dt * 16)
    let n = 0
    alive = 0
    for (const bl of blades) {
      if (bl.mode === Mode.Off) continue
      bl.delay -= dt
      const waiting = bl.delay > 0
      switch (bl.mode) {
        case Mode.Form: {
          if (waiting) break
          const target = formTarget(formKind, bl.slot >= 0 ? bl.slot : members.indexOf(bl), members.length, tp, tq)
          bl.pos.lerp(tp, follow)
          bl.q.slerp(tq, follow)
          bl.size += (target - bl.size) * follow
          bl.show = Math.min(1, bl.show + dt / 0.18)
          bl.glow = 1.1
          bl.trail = 0
          break
        }
        case Mode.Recall: {
          bl.t += dt
          bl.pos.lerp(gather, 1 - Math.exp(-dt * 9))
          bl.show = Math.max(0, bl.show - dt / 0.28)
          if (bl.show <= 0) bl.mode = Mode.Off
          break
        }
        case Mode.Fly: {
          if (waiting) {
            if (bl.show < 1 && bl.hn === 0 && bl.trail === 1 && bl.size > 0) bl.show = Math.min(1, bl.show + dt / 0.12)
            break
          }
          bl.t += dt
          const u = Math.min(1, bl.t / bl.dur)
          bezier(bl, u, bl.pos)
          bezier(bl, Math.min(1, u + 0.02), tp)
          if (u >= 0.98) tp.subVectors(bl.p1, bl.c)
          else tp.sub(bl.pos)
          if (tp.lengthSq() > 1e-8) bl.dir.copy(tp).normalize()
          aim(bl.q, bl.dir, up)
          bl.show = Math.min(1, bl.show + dt / 0.1)
          if (!bl.hit && u >= bl.hitAt) {
            bl.hit = true
            if (bl.burst > 0) fx.spawnPierce(bl.pos, bl.burst)
          }
          if (u >= 1) {
            bl.t = 0
            bl.mode = bl.stick > 0 ? Mode.Stuck : Mode.Gone
          }
          break
        }
        case Mode.Stuck: {
          bl.t += dt
          bl.glow = 1 + Math.max(0, 0.6 - bl.t * 3)
          if (bl.t > bl.stick) bl.show = Math.max(0, bl.show - dt / 0.3)
          if (bl.show <= 0) bl.mode = Mode.Off
          break
        }
        case Mode.Gone: {
          bl.t += dt
          bl.pos.addScaledVector(bl.dir, dt * 9 * Math.max(0, 1 - bl.t * 5))
          bl.show = Math.max(0, bl.show - dt / 0.16)
          if (bl.show <= 0) bl.mode = Mode.Off
          break
        }
        case Mode.Orbit: {
          if (waiting) break
          bl.t += dt
          const ang = bl.a0 + bl.w * bl.t
          const r = bl.r * Math.min(1, 0.35 + bl.t * 2.2)
          tp.set(Math.cos(ang), 0, Math.sin(ang))
          bl.pos.copy(heroPos).addScaledVector(tp, r).setY(heroPos.y + alt + bl.h + 0.35 * Math.sin(ang * 1.5 + bl.a0))
          bl.dir.set(-Math.sin(ang), 0.12 * Math.cos(ang * 1.5 + bl.a0), Math.cos(ang)).normalize()
          aim(bl.q, bl.dir, tp)
          bl.across.set(0, 1, 0).addScaledVector(tp, 0.25).normalize()
          bl.show = Math.min(1, bl.show + dt / 0.2)
          if (bl.t > bl.dur) {
            bl.trail = 0
            recall(bl)
          }
          break
        }
      }
      if (bl.mode === Mode.Off) {
        bl.hn = 0
        continue
      }
      alive++
      if (bl.show <= 0.001) continue
      sc.set(bl.size * WIDEN, bl.size, bl.size * WIDEN)
      m4.compose(bl.pos, bl.q, sc)
      swords.setMatrixAt(n, m4)
      state.setXYZW(n, bl.show, bl.glow, bl.seed, 0)
      n++
    }
    swords.count = n
    if (n) {
      swords.instanceMatrix.needsUpdate = true
      state.needsUpdate = true
    }
    writeTrails(dt)

    for (const p of pillars) {
      if (p.t >= p.dur) continue
      p.t += dt
      p.prog.value = Math.min(1, p.t / p.dur)
      const s = p.mesh.scale
      p.mesh.scale.set(s.x * (1 - dt * 0.6), s.y, s.z * (1 - dt * 0.6))
      p.mesh.visible = p.t < p.dur
    }
    for (const r of rings) {
      if (r.t >= r.dur) continue
      r.t += dt
      r.prog.value = Math.min(1, r.t / r.dur)
      r.mesh.visible = r.t < r.dur
    }
    for (const l of lines) {
      if (l.t >= l.dur) continue
      l.t += dt
      l.prog.value = Math.min(1, l.t / l.dur)
      l.mesh.visible = l.t < l.dur
    }
  }

  /** The sword's mid-blade, where its trail is drawn from. */
  function middle(bl: Blade, out: T.Vector3) {
    return out.set(0, Y0 + LEN * 0.55, 0).multiplyScalar(bl.size).applyQuaternion(bl.q).add(bl.pos)
  }

  function writeTrails(dt: number) {
    let strip = 0
    for (const bl of blades) {
      if (bl.mode === Mode.Off || !bl.trail || bl.show <= 0.001 || bl.delay > 0) {
        if (bl.mode !== Mode.Gone && bl.mode !== Mode.Stuck && bl.mode !== Mode.Recall) bl.hn = 0
        if (!bl.hn) continue
      }
      middle(bl, mid)
      // History: one point each STEP.
      bl.hclock += dt
      if (bl.hn === 0) {
        bl.hclock = 0
        bl.hist[0] = mid.x
        bl.hist[1] = mid.y
        bl.hist[2] = mid.z
        bl.hacr.set([bl.across.x, bl.across.y, bl.across.z], 0)
        bl.hn = 1
      }
      while (bl.hclock >= STEP) {
        bl.hclock -= STEP
        bl.hist.copyWithin(3, 0, (HIST - 1) * 3)
        bl.hacr.copyWithin(3, 0, (HIST - 1) * 3)
        bl.hist[0] = mid.x
        bl.hist[1] = mid.y
        bl.hist[2] = mid.z
        bl.hacr[0] = bl.across.x
        bl.hacr[1] = bl.across.y
        bl.hacr[2] = bl.across.z
        bl.hn = Math.min(HIST, bl.hn + 1)
      }
      if (bl.mode === Mode.Stuck || bl.mode === Mode.Recall || (bl.mode === Mode.Gone && bl.show < 0.5)) {
        // The trail runs out behind a sword that has stopped.
        bl.hn = Math.max(0, bl.hn - 1)
        if (!bl.hn) continue
      }
      const glass = bl.trail === 2
      const kind = glass ? 2 : 1
      const base = strip * PTS * 2
      let last = 0
      for (let j = 0; j < PTS; j++) {
        // Point 0 is the sword now, then its history.
        let age: number
        if (j === 0) {
          a.copy(mid)
          age = 0
        } else if (j <= bl.hn) {
          a.fromArray(bl.hist, (j - 1) * 3)
          age = ((j - 1) * STEP + bl.hclock) / bl.tlife
        } else {
          a.fromArray(bl.hist, (bl.hn - 1) * 3)
          age = 1
        }
        if (j > 0 && age < 1) last = j
        // Direction along the trail, or across the band for glass.
        if (glass) b.fromArray(bl.hacr, Math.max(0, Math.min(bl.hn, j) - 1) * 3)
        else {
          if (j === 0) b.fromArray(bl.hist, 0)
          else if (j < bl.hn) b.fromArray(bl.hist, j * 3)
          else b.copy(a).sub(bl.dir)
          b.sub(a).negate()
          if (b.lengthSq() < 1e-8) b.copy(bl.dir)
        }
        for (let s = 0; s < 2; s++) {
          const v = base + j * 2 + s
          a.toArray(tPos, v * 3)
          b.toArray(tSide, v * 3)
          tInfo[v * 4] = s ? 1 : -1
          tInfo[v * 4 + 1] = Math.min(1, age)
          tInfo[v * 4 + 2] = bl.tw * bl.size * (glass ? 1 : 0.6) * bl.show
          tInfo[v * 4 + 3] = kind
        }
      }
      if (last === 0) continue
      strip++
    }
    tGeo.setDrawRange(0, strip * HIST * 6)
    trails.visible = strip > 0
    if (strip) {
      tPosAttr.needsUpdate = true
      tSideAttr.needsUpdate = true
      tInfoAttr.needsUpdate = true
      tPosAttr.clearUpdateRanges()
      tPosAttr.addUpdateRange(0, strip * PTS * 2 * 3)
      tSideAttr.clearUpdateRanges()
      tSideAttr.addUpdateRange(0, strip * PTS * 2 * 3)
      tInfoAttr.clearUpdateRanges()
      tInfoAttr.addUpdateRange(0, strip * PTS * 2 * 4)
    }
  }

  function clear() {
    for (const bl of blades) {
      bl.mode = Mode.Off
      bl.hn = 0
    }
    members.length = 0
    formKind = ''
    refill = 0
    swords.count = 0
    trails.visible = false
    for (const s of [...pillars, ...rings, ...lines]) {
      s.t = 99
      s.mesh.visible = false
    }
  }

  /** Compile every program before the fight (on) and hide it all again (off). */
  function warm(onOff: boolean) {
    if (!onOff) return clear()
    const bl = blades[0]
    reset(bl)
    bl.mode = Mode.Stuck
    bl.stick = 0.05
    bl.show = 1
    bl.pos.set(0, -50, 0)
    swords.setMatrixAt(0, m4.makeTranslation(0, -50, 0))
    swords.count = 1
    trails.visible = true
    tGeo.setDrawRange(0, 6)
    for (const s of [pillars[0], rings[0], lines[0]]) {
      s.mesh.visible = true
      s.prog.value = 0.3
    }
  }

  // ?teamQA: counts for tests and capture scripts.
  if (typeof location !== 'undefined' && location.search.includes('teamQA'))
    (window as unknown as { __qingSwarm: unknown }).__qingSwarm = {
      state: () => ({ on, form: formKind, members: members.filter(Boolean).length, alive, drawn: swords.count, active }),
      // Called straight from capture scripts, with no other effect around them.
      volley: (f: number[], t: number[], n = 3) => volley(new V().fromArray(f), new V().fromArray(t), n),
      rain: (t: number[], n = 12) => rain(new V().fromArray(t), n),
      orbit: () => orbit(6),
      struck: (kind: string, stage: number, t: number[]) => struck(kind, stage, new V().fromArray(t), heroPos, 0),
      pierce: (t: number[]) => pierce(heroPos, new V().fromArray(t), 0),
      force: (f: string) => (forced = f),
      ahead: (d: number) => heroPos.clone().addScaledVector(fwd, d).toArray(),
    }

  return { on, volley, rain, streak, orbit, pierce, struck, update, clear, warm }
}
