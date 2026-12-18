/**
 * Qingxiao's flying sword.
 *
 * She does not hold the jian: it hangs from a bone of its own, `sword_ctrl`
 * (tools/blender/qingxiao_flysword.py), and is only seen while a clip asks for
 * it. This module decides each frame where that bone is and how much of the
 * sword is there:
 *
 *   - A clip with `swordShow` in qingxiao-frostblade-events.json shows the sword inside
 *     those shares of its length. It gathers from the hilt to the tip in 0.15 s
 *     and dissolves in 0.25 s where it is, or in 0.12 s when the move is cut
 *     short. The idle spectral swords and the scabbard are gone.
 *   - A clip marked `fly` keys the flight of `sword_ctrl`. The flight is read
 *     straight from the clip's own tracks, so a crossfade between two clips
 *     never drags the sword toward a rest pose. `swordAim` holds the point the
 *     clip was keyed at and, per frame, how far the sword has left her; that
 *     share of the way to the real target is added, so the sword lands on the
 *     target wherever it stands.
 *   - A clip not redone yet has no flight: the sword stays in her hand
 *     (`weapon_socket`), as it always did.
 *   - When one move follows another while the sword is out, it travels from
 *     where it is to where the new move wants it over a tenth of a second.
 *   - In a clip marked `swordSmall` (she rides the jian, or it is under her
 *     feet) the bone carries a small sword instead (`Qingxiao_Sword_Small`,
 *     drawn LEAD times its size): the lead sword of work/xiao-ref/PLAN.md 5.1.
 *   - A trail follows the blade while it moves fast. It is sampled SUB times
 *     per frame from the pose between two frames (position and rotation
 *     interpolated), so a spinning sword leaves an arc, not a polygon.
 *   - The jian is slim (6 cm across), so away from her it would be a hairline on
 *     screen: the further it flies the larger it is drawn (up to GROW) and the
 *     brighter the streak of light along it, a quad that turns about the blade
 *     to face the camera.
 *
 * With an export that has no `sword_ctrl` (QX_FLYSWORD=0) all of this is off
 * and the sword shows and hides as before.
 */
import * as T from 'three'

export type FlyMeta = {
  duration: number
  fly?: boolean
  swordShow?: [number, number][]
  swordAim?: { p: [number, number, number]; w: number[] }
  swordSmall?: boolean
  /** Strike windows (phase). A jian swung in her hand trails only around these. */
  hitboxWindow?: { start: number; end: number }[]
}

const APPEAR = 0.15
const DISSOLVE = 0.25
const CUT = 0.12
const HANDOVER = 0.1
/** The longest of her attack ranges (src/team.ts): the sword is not sent further than that. */
const REACH = 6.3
/** The sword is aimed at the near side of its target, this far short of the target's centre, so it is not lost inside a large body. */
const SURFACE = 1.0
/** The grip and the tip of the jian along its own Y, metres (tools/blender/jian_v2.py). */
const HILT_END = -0.15
const LENGTH = 1.26
/** How much larger the sword is drawn at the far end of its flight. */
const GROW = 2.0
/** The lead sword's scale (its own length is 0.52 m) and its blade along its own Y. */
const LEAD = 1.9
const LEAD_HILT = 0.03
const LEAD_TIP = 0.478
/** Where the trail spans on the jian: from the guard to the tip. */
const JIAN_HILT = 0.13
const JIAN_TIP = 1.11
/** Trail: samples per frame, how long a sample lasts, how many are kept. */
const SUB = 4
const TRAIL_LIFE = 0.28
/** A jian in her hand trails only around each strike, from BEFORE s ahead of its hit to AFTER s past its
 *  end (not over the hitbox `arc`: that was taken from the old rig's sword, and the new jian's fastest
 *  moment comes later), and fades longer: the video's arcs fade over 13-15 frames
 *  (work/rin-xiao-loop/xiao/036-trail-life). EDGE eases each window in and out (s). */
const HELD_LIFE = 0.42
const HELD_BEFORE = 0.12
const HELD_AFTER = 0.1
const HELD_EDGE = 0.025
const TRAIL_N = 160

type Sampler = { evaluate(t: number): ArrayLike<number> }

export function flySword(o: {
  hero: T.Object3D
  rig: T.Object3D
  clips: T.AnimationClip[]
  meta: Record<string, FlyMeta | undefined>
  sword: T.Object3D
  scabbard: T.Object3D
  ghost?: T.Object3D
  /** `Qingxiao_Sword_Small` of qingxiao_jian.glb, and the jian dressQingxiao hung on the old sword. */
  small?: T.Mesh
  jian?: T.Object3D
  /** The small swords' shape and line map, if not those of `small` (the new Qingxiao's, src/frostblade.ts). */
  swarm?: { geometry: T.BufferGeometry; glowMap: T.Texture | null } | null
  /** Where formations gather, if not the rig's own `halo_anchor` (the new Qingxiao's body, src/frostblade.ts). */
  anchor?: T.Object3D | null
  /** A jian swung in her hand (the new Qingxiao's, src/frostblade.ts): its trail is drawn while `on()`
   *  and the flying sword is not out. Its blade runs along its own Y like the dressed jian's. */
  held?: { blade: T.Object3D; on: () => boolean } | null
}) {
  const ctrl = o.rig.getObjectByName('sword_ctrl')
  const socket = o.rig.getObjectByName('weapon_socket')
  const on = !!ctrl && !!socket
  const show = { value: 0 }
  const glow = { value: 0 }
  const anchor = o.anchor ?? o.rig.getObjectByName('halo_anchor') ?? null
  // What src/qingswarm.ts draws its small swords with (before any material here is swapped).
  const smallSrc = o.swarm ?? (o.small
    ? { geometry: o.small.geometry, glowMap: (o.small.material as T.MeshStandardMaterial).emissiveMap ?? null }
    : null)
  // The lead sword: the small sword on the same frame as the jian.
  let lead: T.Mesh | null = null
  if (on && o.small && o.jian) {
    lead = new T.Mesh(o.small.geometry, o.small.material)
    lead.name = 'Qingxiao_Sword_Lead'
    lead.matrixAutoUpdate = false
    lead.matrix.copy(o.jian.matrix).multiply(new T.Matrix4().makeScale(LEAD, LEAD, LEAD))
    lead.visible = false
    lead.frustumCulled = false
    o.sword.add(lead)
  }

  function strip(root: T.Object3D) {
    if (!on) return
    for (const name of ['Qingxiao_Sword', 'Qingxiao_Scabbard']) {
      const n = root.getObjectByName(name)
      if (n) n.visible = false
    }
  }

  const flights = new Map<string, { pos: Sampler; quat: Sampler }>()
  const meshes: T.Mesh[] = []
  if (on) {
    o.scabbard.visible = false
    if (o.ghost) strip(o.ghost)
    for (const c of o.clips) {
      const p = c.tracks.find((t) => t.name === 'sword_ctrl.position')
      const r = c.tracks.find((t) => t.name === 'sword_ctrl.quaternion')
      if (p && r)
        flights.set(c.name, {
          pos: (p as unknown as { createInterpolant(): Sampler }).createInterpolant(),
          quat: (r as unknown as { createInterpolant(): Sampler }).createInterpolant(),
        })
    }
    // The sword in her hand gets materials of its own: the Sword Flight deck shares the file's.
    const made = new Map<T.Material, T.Material>()
    o.sword.traverse((n) => {
      if (!(n instanceof T.Mesh) || !(n.material instanceof T.MeshPhysicalMaterial)) return
      const src = n.material
      if (!made.has(src)) {
        const m = src.clone()
        const key = src.customProgramCacheKey()
        m.customProgramCacheKey = () => key + '-fly'
        m.onBeforeCompile = (s, r) => {
          src.onBeforeCompile(s, r)
          s.uniforms.flyShow = show
          // Gathers from the hilt to the tip in grains; a bright line runs along the edge of what is there.
          s.fragmentShader = s.fragmentShader
            .replace(
              'void main() {',
              `uniform float flyShow;
void main() {
 float flyAt = clamp((wkPos.y - (${HILT_END.toFixed(2)})) / ${LENGTH.toFixed(2)}, 0., 1.) * .62
  + wkHash(floor(wkPos.y * 150.) * 1.3 + floor(wkPos.x * 420.) * 7.7 + floor(wkPos.z * 420.) * 3.1) * .38;
 if (flyAt > flyShow * 1.04) discard;`,
            )
            .replace(
              '#include <opaque_fragment>',
              `outgoingLight += vec3(.42, 1., .92) * 2.6 * smoothstep(.16, 0., flyShow * 1.04 - flyAt) * step(flyShow, .995);
 #include <opaque_fragment>`,
            )
        }
        made.set(src, m)
      }
      n.material = made.get(src)!
      meshes.push(n)
    })
    // The streak of light along the blade, from `lo` to `hi` on the blade's own Y.
    const streak = (lo: number, hi: number, width: number) => new T.Mesh(
      new T.PlaneGeometry(1, 1, 1, 6),
      new T.ShaderMaterial({
        uniforms: { flyShow: show, flyGlow: glow },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 c = modelViewMatrix * vec4(0., mix(${lo.toFixed(3)}, ${hi.toFixed(3)}, uv.y), 0., 1.);
            vec3 axis = (modelViewMatrix * vec4(0., 1., 0., 0.)).xyz;
            vec3 side = cross(normalize(axis), normalize(c.xyz));
            c.xyz += normalize(side + 1e-5) * position.x * ${width.toFixed(3)} * length(axis) * smoothstep(0., .25, length(side));
            gl_Position = projectionMatrix * c;
          }`,
        fragmentShader: `
          uniform float flyShow, flyGlow;
          varying vec2 vUv;
          void main() {
            float across = 1. - abs(vUv.x - .5) * 2.;
            float taper = smoothstep(0., .1, vUv.y) * smoothstep(1., .55, vUv.y);
            float a = (pow(across, 5.) * 3.4 + pow(across, 1.8) * .5) * (.35 + .65 * taper) * taper;
            a *= smoothstep(flyShow * 1.04, flyShow * 1.04 - .14, vUv.y * .62 + .1) * flyGlow;
            if (a < .004) discard;
            gl_FragColor = vec4(mix(vec3(.30, .95, .86), vec3(.86, 1., .97), pow(across, 3.)) * a, 1.);
          }`,
      }),
    )
    const host = meshes.find((m) => m !== lead)
    for (const [mesh, s] of [
      [host, streak(HILT_END + 0.1, HILT_END + LENGTH + 0.1, 0.36)],
      [lead, streak(-0.02, LEAD_TIP + 0.02, 0.12)],
    ] as const) {
      s.frustumCulled = false
      s.renderOrder = 5
      mesh?.add(s)
    }
  }

  // The blade trail (PLAN 5.5): two vertices per sample, hilt and tip, newest first.
  const tPos = new Float32Array(TRAIL_N * 2 * 3)
  const tInfo = new Float32Array(TRAIL_N * 2 * 2)
  const ring = Array.from({ length: TRAIL_N }, () => ({ h: new T.Vector3(), t: new T.Vector3(), age: 0, k: 0, life: TRAIL_LIFE }))
  let head = 0
  let count = 0
  const trailGeo = new T.BufferGeometry()
  const tPosAttr = new T.BufferAttribute(tPos, 3).setUsage(T.DynamicDrawUsage)
  const tInfoAttr = new T.BufferAttribute(tInfo, 2).setUsage(T.DynamicDrawUsage)
  trailGeo.setAttribute('position', tPosAttr)
  trailGeo.setAttribute('aInfo', tInfoAttr)
  {
    const idx: number[] = []
    for (let i = 0; i < TRAIL_N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    trailGeo.setIndex(idx)
  }
  const trail = new T.Mesh(
    trailGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec2 aInfo; // x: 0 hilt, 1 tip; y: strength (age folded in)
        varying vec2 vInfo;
        void main() { vInfo = aInfo; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec2 vInfo;
        void main() {
          float s = vInfo.y;
          float u = vInfo.x;
          float core = smoothstep(.941, .997, u);
          float brush = pow(u, 3.) * (.13 + .09*sin(u*47. + s*8.));
          float split = abs(u - .79 + .061*sin(7.*s));
          float filament = 1.-smoothstep(.004,.012+fwidth(u),split);
          vec3 body = vec3(.036,.58,1.27)*(.67*pow(u,8.) + brush);
          vec3 seam = mix(vec3(.32,1.18,1.51),vec3(1.62,1.16,.55),s)*filament*.47;
          gl_FragColor = vec4((body + seam + vec3(1.26,1.82,2.1)*core)*s,1.);
        }`,
    }),
  )
  trail.frustumCulled = false
  trail.renderOrder = 6
  trail.visible = false
  if (on) o.hero.parent?.add(trail)
  const prevM = new T.Matrix4()
  const nowM = new T.Matrix4()
  const subM = new T.Matrix4()
  const pA = new T.Vector3()
  const pB = new T.Vector3()
  const qA = new T.Quaternion()
  const qB = new T.Quaternion()
  const sA = new T.Vector3()
  const sB = new T.Vector3()
  const lastTip = new T.Vector3()
  let hasPrev = false
  let trailSrc: T.Object3D | null = null

  /** Add SUB samples between last frame's blade pose and this one's. */
  function sampleTrail(dt: number, mesh: T.Object3D, lo: number, hi: number, strength: number, life = TRAIL_LIFE) {
    nowM.copy(mesh.matrixWorld)
    for (const r of ring) r.age += dt
    if (!hasPrev || strength <= 0) {
      prevM.copy(nowM)
      hasPrev = strength > 0
      lastTip.set(0, hi, 0).applyMatrix4(nowM)
      return
    }
    prevM.decompose(pA, qA, sA)
    nowM.decompose(pB, qB, sB)
    for (let k = 1; k <= SUB; k++) {
      const u = k / SUB
      subM.compose(sub.p.lerpVectors(pA, pB, u), sub.q.slerpQuaternions(qA, qB, u), sub.s.lerpVectors(sA, sB, u))
      const r = ring[head]
      head = (head + 1) % TRAIL_N
      count = Math.min(TRAIL_N, count + 1)
      r.h.set(0, lo, 0).applyMatrix4(subM)
      r.t.set(0, hi, 0).applyMatrix4(subM)
      r.age = dt * (1 - u)
      r.life = life
      // Faster blades leave brighter trails; a hovering one leaves none.
      const speed = r.t.distanceTo(lastTip) / Math.max(1e-4, dt / SUB)
      lastTip.copy(r.t)
      r.k = strength * T.MathUtils.smoothstep(speed, 3.5, 13)
    }
    prevM.copy(nowM)
  }
  const sub = { p: new T.Vector3(), q: new T.Quaternion(), s: new T.Vector3() }

  /** 0-1: how far inside one of the clip's strike windows this phase is (eased at both ends). */
  function cut(meta: FlyMeta | undefined, phase: number) {
    if (!meta?.hitboxWindow) return 0
    const e = HELD_EDGE / meta.duration
    let k = 0
    for (const h of meta.hitboxWindow) {
      const a = h.start - HELD_BEFORE / meta.duration, b = h.end + HELD_AFTER / meta.duration
      k = Math.max(k, Math.min(T.MathUtils.smoothstep(phase, a - e, a + e), 1 - T.MathUtils.smoothstep(phase, b - e, b + e)))
    }
    return k
  }

  function writeTrail() {
    let n = 0
    let lit = false
    for (let i = 0; i < count; i++) {
      const r = ring[(head - 1 - i + TRAIL_N * 2) % TRAIL_N]
      if (r.age > r.life) break
      const fade = r.k * Math.pow(1 - r.age / r.life, 1.6)
      if (fade > 0.01) lit = true
      r.h.toArray(tPos, n * 6)
      r.t.toArray(tPos, n * 6 + 3)
      tInfo[n * 4] = 0
      tInfo[n * 4 + 1] = fade
      tInfo[n * 4 + 2] = 1
      tInfo[n * 4 + 3] = fade
      n++
    }
    trail.visible = lit && n > 1
    if (!trail.visible) return
    trailGeo.setDrawRange(0, (n - 1) * 6)
    tPosAttr.needsUpdate = true
    tInfoAttr.needsUpdate = true
  }

  function clearTrail() {
    count = 0
    hasPrev = false
    trail.visible = false
  }

  // World pose of the sword bone: shown, the one a new move starts from, and the one the clip asks for.
  const cur = { p: new T.Vector3(), q: new T.Quaternion() }
  const from = { p: new T.Vector3(), q: new T.Quaternion() }
  const live = { p: new T.Vector3(), q: new T.Quaternion() }
  const scale = new T.Vector3(1, 1, 1)
  const m4 = new T.Matrix4()
  const inv = new T.Matrix4()
  const off = new T.Vector3()
  const heroQ = new T.Quaternion()
  const one = new T.Vector3()
  let target: T.Vector3 | null = null
  let vis = 0
  let mix = 1
  let away = 0
  let lastClip = ''
  let lastSerial = NaN
  let shownBy = NaN

  function rest() {
    vis = 0
    mix = 1
    away = 0
    show.value = 0
    lastSerial = NaN
    if (on) o.sword.visible = false
    clearTrail()
  }

  function aim(at: T.Vector3 | null) {
    target = at
  }

  function update(dt: number, clip: string, phase: number, serial: number, drawn: boolean) {
    if (!on) {
      o.sword.visible = drawn
      return
    }
    const meta = o.meta[clip]
    const wanted = !!meta?.swordShow?.some(([a, b]) => phase >= a && phase <= b)
    // The lead sword stands in for the jian while she rides it; the swap waits until the sword is gone.
    if (lead && o.jian && (wanted || vis <= 0.001)) {
      const small = !!meta?.swordSmall
      lead.visible = small
      o.jian.visible = !small
    }

    // Where the clip puts the sword.
    const flight = meta?.fly ? flights.get(clip) : undefined
    let far = 0
    if (wanted && flight && meta) {
      const t = phase * meta.duration
      const p = flight.pos.evaluate(t)
      live.p.set(p[0], p[1], p[2])
      const r = flight.quat.evaluate(t)
      live.q.set(r[0], r[1], r[2], r[3])
      m4.compose(live.p, live.q, ctrl!.scale).premultiply(ctrl!.parent!.matrixWorld)
      m4.decompose(live.p, live.q, scale)
      const a = meta.swordAim
      if (a && target) {
        const x = T.MathUtils.clamp(phase, 0, 1) * (a.w.length - 1)
        const i = Math.min(a.w.length - 2, Math.floor(x))
        const w = a.w[i] + (a.w[i + 1] - a.w[i]) * (x - i)
        far = w
        if (w > 0) {
          o.hero.worldToLocal(off.copy(target))
          off.y = 0
          const d = off.length()
          if (d > 1e-3) off.multiplyScalar(Math.max(1.2, Math.min(d, REACH) - SURFACE) / d)
          off.x -= a.p[0]
          off.z -= a.p[2]
          live.p.add(off.multiplyScalar(w).applyQuaternion(o.hero.getWorldQuaternion(heroQ)))
        }
      }
    } else {
      socket!.matrixWorld.decompose(live.p, live.q, scale)
    }

    // A new move while the sword is out: it travels there instead of jumping.
    if (clip !== lastClip || serial !== lastSerial) {
      lastClip = clip
      lastSerial = serial
      if (vis > 0.05) {
        from.p.copy(cur.p)
        from.q.copy(cur.q)
        mix = 0
      } else {
        mix = 1
        away = far // a sword that was gone starts at this move's own size, not the last flight's
      }
    }
    if (wanted) {
      shownBy = serial
      if (mix < 1) {
        mix = Math.min(1, mix + dt / HANDOVER)
        const k = mix * mix * (3 - 2 * mix)
        cur.p.lerpVectors(from.p, live.p, k)
        cur.q.slerpQuaternions(from.q, live.q, k)
      } else {
        cur.p.copy(live.p)
        cur.q.copy(live.q)
      }
      vis = Math.min(1, vis + dt / APPEAR)
    } else {
      vis = Math.max(0, vis - dt / (serial === shownBy ? DISSOLVE : CUT))
      // Gone: back to her hand, so the trail bones are never left far away. Until then it stays where it was.
      if (vis <= 0) {
        cur.p.copy(live.p)
        cur.q.copy(live.q)
        away = 0
      }
    }

    inv.copy(ctrl!.parent!.matrixWorld).invert()
    m4.compose(cur.p, cur.q, scale).premultiply(inv)
    m4.decompose(ctrl!.position, ctrl!.quaternion, one)
    if (wanted) away += (far - away) * Math.min(1, dt * 14)
    ctrl!.scale.setScalar(1 + (GROW - 1) * away)
    ctrl!.updateMatrixWorld(true)

    show.value = vis
    glow.value = vis * (0.3 + 0.7 * away)
    o.sword.visible = vis > 0.001
    const shadow = vis > 0.5
    for (const m of meshes) m.castShadow = shadow

    // The trail of whichever blade is out, else of the one in her hand.
    const leading = !!lead?.visible
    const blade = leading ? lead : o.jian
    const src = blade && vis > 0.05 ? blade : o.held?.on() ? o.held.blade : null
    // A new source starts its own streak (no bridge from the last blade); what was drawn fades out.
    if (src !== trailSrc) { hasPrev = false; trailSrc = src }
    if (src) {
      src.updateMatrixWorld()
      if (src === blade) sampleTrail(dt, blade, leading ? LEAD_HILT : JIAN_HILT, leading ? LEAD_TIP : JIAN_TIP, Math.min(1, vis * 1.4))
      else sampleTrail(dt, src, JIAN_HILT, JIAN_TIP, cut(meta, phase), HELD_LIFE)
    } else if (o.held && count) {
      // the new Qingxiao: a swing's streak fades out after the jian leaves her hand (the old rig clears it)
      for (const r of ring) r.age += dt
    } else clearTrail()
    writeTrail()
  }

  // ?teamQA: a handle for tests and capture scripts (work/kit/flyseq.mjs).
  if (typeof location !== 'undefined' && location.search.includes('teamQA'))
    (window as unknown as { __flySword: unknown }).__flySword = {
      sword: o.sword,
      anchor,
      meshes,
      state: () => ({
        on,
        vis,
        mix,
        clip: lastClip,
        visible: o.sword.visible,
        meshes: meshes.length,
        lead: !!lead?.visible,
        trail: trail.visible,
        flights: [...flights.keys()],
        at: ctrl ? ctrl.getWorldPosition(new T.Vector3()).toArray() : null,
        hand: socket ? socket.getWorldPosition(new T.Vector3()).toArray() : null,
        hero: o.hero.getWorldPosition(new T.Vector3()).toArray(),
      }),
    }
  return { on, update, aim, rest, strip, shown: () => vis, small: smallSrc, anchor }
}
