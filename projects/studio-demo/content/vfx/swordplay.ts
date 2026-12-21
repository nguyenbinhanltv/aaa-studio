import type { BladeStyleConfig } from '../../../../packages/vfx/blade-style'
import * as T from 'three'
import type { QClipName, QClipMeta } from './stringblade'
import { spiritJian, spiritFinish } from './spirit-jian'
import { cut, jian } from '../../../../packages/vfx/tsvk/forms'
import { iceMaterial, slash, pressure, flare, crystalBody } from '../../../../packages/vfx/tsvk/ice'
import { strings } from '../../../../packages/vfx/tsvk/myriad'

const V = T.Vector3,
  up = new V(0, 1, 0),
  smooth = T.MathUtils.smoothstep
const tau = Math.PI * 2
const hash = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 72.26 + 2.71) * 3387.29, 1)
const wave = `
 float r=length(p),a=atan(p.y,p.x);
 float n=noise(8.*p+phase);
 float d=r-.9*phase+.035*(n-.5);
 float crest=band(d,.006)+.48*band(d+.059,.003);
 float wisps=exp(-abs(d)*12.)*smoothstep(.23,.76,n);
 float marks=band(sin(9.*a+.6*n),.025)*smoothstep(.02,.25,r)*(1.-smoothstep(-.19,0.,d));
 color=mix(cold,frost,crest*.63)+gold*.34*marks;
 alpha=(crest*(.34+.66*n)+.43*wisps+.62*marks)*(1.-smoothstep(.76,1.,r));
`
const pressureHalo = `
  float r=length(p);
  float a=atan(p.y,p.x);
  float eddy=noise(p*4.+vec2(clock*2.,.0));
  float core=.63+.08*sin(3.*a+phase*6.)+.064*eddy;
  float ridge=band(r-core,.007)+.42*band(r-core+.05,.004);
  float spoke=pow(abs(cos(12.*a+.37*eddy)),18.);
  float shell=exp(-abs(r-core)*14.)*(.35+spoke);
  color=mix(blue,cold,eddy)+frost*ridge+.62*gold*spoke;
  alpha=(ridge+shell)*(1.-smoothstep(.71,.97,r));
`
const silk = `
 float x=v.x,y=p.y;
 float g=noise(vec2(x*7.-phase*4.,y*12.));
 float ridge=y+.26*(g-.5);
 float stroke=band(ridge,.035)+.32*band(ridge-.46,.012);
 color=mix(blue,cold,.44+.45*g)+frost*stroke+gold*.45*band(ridge+.32,.019);
 alpha=(.17+.64*stroke+.41*exp(-abs(ridge)*4.))*smoothstep(.0,.17,x)*(1.-smoothstep(.73,1.,x));
`

// Two opposing filaments, sampled in metres along the same curve as the
// spirit swords. The blade tip and the following filament share a tangent.
function filament() {
  const geometry = new T.BufferGeometry(),
    segments = 56
  const points = new T.BufferAttribute(new Float32Array((segments + 1) * 6), 3).setUsage(T.DynamicDrawUsage)
  const uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= segments; i++) {
    uv.push(i / segments, 0, i / segments, 1)
    const k = i * 2
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
  }
  geometry.setAttribute('position', points)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  return { geometry, points, segments }
}

export function swordplay(scene: T.Scene, hero: T.Group, target: T.Vector3, camera: T.Camera, hand: T.Object3D, style: BladeStyleConfig) {
  const root = new T.Group()
  root.name = 'Xiao · Kiếm khí'
  scene.add(root)
  const plane = new T.PlaneGeometry(),
    arc = cut(),
    blade = spiritJian(true)
  const materials = new Set<T.ShaderMaterial>()
  function add<M extends T.Mesh<T.BufferGeometry, T.ShaderMaterial>>(m: M, order: number) {
    root.add(m)
    materials.add(m.material)
    m.frustumCulled = false
    m.renderOrder = order
    m.visible = false
    if (m instanceof T.InstancedMesh) m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    return m
  }
  function sheet(body: string, order = 8) {
    return add(new T.Mesh(plane, iceMaterial(body, true)), order)
  }
  const rings = [sheet(wave, 3), sheet(wave, 3)]
  for (const ring of rings) ring.rotation.x = -Math.PI / 2
  const cuts = [0, 1, 2].map(() => add(new T.Mesh(arc, iceMaterial(slash)), 7))
  const rays = [sheet(pressure), sheet(pressure)]
  const threads = sheet(strings)
  const star = sheet(flare, 10)
  star.name = 'Confirmed contact'
  const blades = add(new T.InstancedMesh(blade, spiritFinish(), 76), 5)
  blades.name = 'Forte ranks'
  style.pair(blades)
  const fragments = add(new T.InstancedMesh(jian(), iceMaterial(crystalBody), 54), 9)
  for (const m of [blades, fragments]) m.material.side = T.FrontSide
  const iris = sheet(pressureHalo, 4)
  const bursts = [sheet(pressure, 9), sheet(pressure, 9)]
  const paths = [-1, 1].map((side) => {
    const data = filament()
    return { ...data, side, mesh: add(new T.Mesh(data.geometry, iceMaterial(silk, true)), 6) }
  })
  const low = matchMedia('(pointer: coarse)')
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  const tmp = new T.Object3D(),
    inv = new T.Quaternion(),
    orient = new T.Quaternion()
  const origin = new V(),
    focus = new V(),
    finger = new V(),
    tangent = new V(),
    point = new V(),
    next = new V()
  const strikeAt = new V(),
    hit = new V(),
    axis = new V(),
    motion = new V(),
    last = new V()
  const cameraLocal = new V()
  let elapsed = 0,
    impactAge = Infinity,
    weight = 0,
    hitIndex = 0,
    travel = 0,
    departure = Infinity
  const exitAt = new V()
  function show(mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>, gain: number, phase = 0) {
    mesh.visible = gain > 0.002
    mesh.material.uniforms.gain.value = gain
    mesh.material.uniforms.phase.value = phase
  }
  function instance(m: typeof blades, i: number, w: number, h: number) {
    tmp.scale.set(w, h, w)
    tmp.updateMatrix()
    m.setMatrixAt(i, tmp.matrix)
  }
  function reset() {
    root.visible = false
    elapsed = 0
    impactAge = departure = Infinity
    travel = 0
    last.copy(hero.position)
  }
  function contact(clip: QClipName, index: number) {
    strikeAt.copy(target).setY(1.16)
    impactAge = 0
    hitIndex = index
    weight = clip === 'Heavens_Reckoning' ? 3 : /^(Plunge|MidAir_3|Stringblade_4|Ephemeral_4)$/.test(clip) ? 2 : 1
  }
  function depart() {
    departure = 0
    exitAt.copy(hero.position)
  }
  // The main camera is rebuilt before each lens pass. Never add an offset
  // to a paused frame, a reduced-motion view or the ultimate camera.
  function lens(reduced: boolean) {
    if (!root.visible || reduced || quiet.matches || impactAge > 0.16 || weight < 2) return
    const impulse = (weight === 3 ? 0.032 : 0.011) * Math.exp(-impactAge * 24)
    camera.rotateZ(impulse * Math.sin(impactAge * 92))
  }
  function warm(on: boolean) {
    root.visible = on
    for (const m of root.children) m.visible = on
    for (const m of materials) m.uniforms.gain.value = 0
  }

  // Open and close in opposite directions. Coordinates are relative to
  // the casting body, +Z toward the marked enemy.
  function braid(out: T.Vector3, u: number, s: number, phase: number, r: number, finisher: boolean) {
    const a = tau * (u * 0.83 + phase * 0.41)
    const radial = r * (0.19 + 0.81 * Math.sin(Math.PI * u))
    if (finisher) {
      out.set(
        focus.x + s * (0.09 + r * (1 - u)),
        focus.y + s * Math.sin(a) * radial * 0.39,
        focus.z + s * Math.cos(a) * radial * 0.42,
      )
    } else {
      out.lerpVectors(origin, focus, u)
      out.x += s * Math.cos(a) * radial
      out.y += s * Math.sin(a) * radial * 0.57
      out.z += s * Math.sin(a) * radial * 0.32
    }
  }
  function update(
    dt: number,
    clip: QClipName,
    meta: QClipMeta,
    p: number,
    duration: number,
    alt: number,
    active: boolean,
    steps: number,
    trans: boolean,
    reduced: boolean,
    echo: number,
  ) {
    if (clip === 'Billows_Beneath_Heaven' && active) {
      reset()
      return
    }
    elapsed += dt
    departure += dt
    impactAge += dt
    root.visible = active || departure < 0.39
    if (!root.visible) return
    for (const m of root.children) m.visible = false
    for (const m of materials) {
      m.uniforms.clock.value = elapsed
      m.uniforms.light.value = reduced ? 0.54 : 1
    }
    root.position.copy(hero.position)
    root.rotation.y = hero.rotation.y
    inv.copy(root.quaternion).invert()
    orient.copy(inv).multiply(camera.quaternion)
    if (departure < 0.39) {
      const t = departure / 0.39
      const cut = cuts[2]
      show(cut, (1 - t) * 0.76, t)
      cut.position.copy(exitAt).sub(hero.position).applyQuaternion(inv).y += 1 + t * 0.49
      cut.rotation.set(0.23, t * 1.8, -0.55)
      cut.scale.setScalar(0.45 + 0.28 * t)
    }
    if (!active) {
      impactAge = Infinity
      return
    }
    cameraLocal.copy(camera.position).sub(hero.position).applyQuaternion(inv)
    motion.subVectors(hero.position, last)
    last.copy(hero.position)
    const step = motion.length()
    if (step < 1) travel += step
    motion.applyQuaternion(inv)
    origin.set(0, 1.13 + alt, 0)
    hand.getWorldPosition(finger).sub(hero.position).applyQuaternion(inv)
    focus.copy(target).sub(hero.position).applyQuaternion(inv).setY(1.16)
    if (focus.length() > 6.25) focus.set(0, 1.18, 3.4)
    const windows = meta.hitboxWindow
    const ground = clip.startsWith('Stringblade_'),
      air = clip.startsWith('MidAir_')
    const heavy = clip === 'Heavy_Stringblade',
      finish = clip === 'Heavens_Reckoning'
    const enhanced = clip.startsWith('Ephemeral_'),
      counter = clip.endsWith('Counter')
    const judgement = clip === 'Severing_Note_Judgement',
      ascend = clip === 'Severing_Note_Ascendant'
    const intro = clip === 'Intro_Tonality_Shift',
      plunge = clip === 'Plunge' || clip === 'MidAir_3'
    const dodge = (clip.startsWith('Dodge_') && !counter) || clip === 'Sword_Dodge'
    const guarding = clip === 'Parry_Deflect',
      hurt = clip.endsWith('Hit_React')
    const glide = clip.startsWith('Sword_Glide'),
      flight = clip.startsWith('Sword_Flight')
    const sprint = clip === 'Sprint_Loop',
      pivot = clip === 'Turn_Pivot_180'
    const stage = Number(clip.at(-1)) || 1
    const first = windows[0]?.start ?? 0.32
    const age = (p - first) * duration
    const release = smooth(age, -0.184, 0.018)
    const power = smooth(p, 0, 0.085) * (1 - smooth(p, 0.81, 1))
    const altitude = 1.05 + alt
    const impact = impactAge < 0.39
    if (impact) hit.copy(strikeAt).sub(hero.position).applyQuaternion(inv)
    // Arc silhouettes are allowed on a miss. The gold star is driven
    // exclusively by confirmed damage, or an explicit inspector preview.
    if (ground || air || counter || enhanced || ascend || intro) {
      for (let j = 0; j < windows.length; j++) {
        const d = (p - windows[j].start) * duration
        if (d < -0.091 || d > 0.221) continue
        const t = smooth(d, -0.091, 0.221)
        const m = cuts[j % 3]
        const s = (stage + j) % 2 ? 1 : -1
        const angle = ascend
          ? 1.21
          : plunge
            ? 1.47
            : ground
              ? [0, 0.57, -0.21, 0.74, 1.18][stage]
              : air
                ? 0.29 + 0.34 * stage
                : counter
                  ? 0.45 + j * 0.21
                  : enhanced
                    ? 0.41 + 0.19 * stage
                    : 0.77
        const reach = ((ground && stage === 4) || plunge ? 1.12 : counter ? 0.64 : 0.84) * (0.83 + 0.29 * t)
        show(m, smooth(d, -0.091, -0.007) * (1 - smooth(d, 0.029, 0.221)) * (counter ? 0.78 : 0.96), t)
        m.position.lerpVectors(origin, focus, ground ? 0.66 : 0.81)
        m.position.y += ascend ? (t - 0.37) * 1.42 : plunge ? (1 - t) * 0.85 : (t - 0.33) * 0.32 * s
        m.rotation.set(0.15 + 0.24 * s, s * (0.68 - t) * 1.03, angle * s, 'ZXY')
        m.scale.set(reach, reach * (ground && stage < 3 ? 1.41 : 1.86), reach)
      }
    }
    if (heavy || finish || enhanced || judgement || counter || intro || ascend || (ground && stage === 4)) {
      const side = stage % 2 ? 1 : -1
      const charge = smooth(age, -0.175, 0.019)
      const close = finish ? 1 - smooth(age, 0.012, 0.177) : 1 - smooth(p, 0.63, 0.91)
      const radius = finish ? 4.47 * (1 - 0.96 * charge) : heavy ? 2.19 : enhanced ? 1.24 : judgement ? 0.22 : 0.73
      const amount = finish
        ? low.matches
          ? 48
          : 72
        : heavy
          ? low.matches
            ? 12
            : 22
          : counter
            ? 4
            : enhanced
              ? 4 + 2 * stage
              : judgement
                ? 1
                : ascend
                  ? 6
                  : 2
      if (heavy || finish || enhanced || judgement || ascend || counter) {
        for (const { points, segments, mesh, side: s } of paths) {
          const r = radius * (enhanced && s !== side ? 0.59 : 1)
          show(mesh, power * close * (finish || heavy ? 0.98 : 0.73), p)
          for (let j = 0; j <= segments; j++) {
            const u = j / segments
            braid(point, u, s, p, r, finish)
            const w = (finish ? 0.33 : heavy ? 0.22 : 0.136) * Math.sin(u * Math.PI)
            points.setXYZ(j * 2, point.x, point.y - w, point.z)
            points.setXYZ(j * 2 + 1, point.x, point.y + w, point.z)
          }
          points.needsUpdate = true
        }
      }
      blades.count = amount
      show(blades, power * close, p)
      for (let i = 0; i < amount; i++) {
        const s = i % 2 ? 1 : -1
        const idx = counter ? i : heavy ? Math.floor((i * 5) / amount) : 0
        const offset = (p - (windows[idx]?.start ?? first)) * duration
        const flightTime = smooth(offset, -0.185, 0)
        const lane = (Math.floor(i / 2) + 0.5) / Math.ceil(amount / 2)
        const u = finish
          ? lane
          : heavy
            ? (0.07 + 0.53 * lane) * (1 - flightTime) + flightTime
            : (0.028 + 0.21 * lane) * (1 - flightTime) + flightTime
        braid(point, u, s, p, radius, finish)
        braid(next, u + 0.01, s, p, radius, finish)
        tangent.subVectors(point, next).normalize()
        if (finish) {
          // Fan into thirds rather than stacking all tips at the same depth.
          const row = ((i >> 1) % 3) - 1
          point.y += (0.57 * row + 0.08 * Math.sin(2.4 * i)) * (1 - charge)
          point.z += row * 0.43 * (1 - charge)
          tangent.set(s, 0.29 * row + 0.11 * Math.sin(i), 0.19 * Math.cos(i)).normalize()
        } else {
          const fan = 1 - flightTime
          point.x += s * (0.46 + lane * 0.93) * fan
          point.y += (lane * 0.94 + (counter ? 1.04 : 0)) * fan
          if (ascend) point.y -= 1.33 * fan
          if (judgement) point.lerpVectors(finger, focus, flightTime)
          tangent.subVectors(point, focus)
          if (tangent.lengthSq() < 0.001) tangent.subVectors(origin, focus)
          tangent.normalize()
        }
        const size = finish ? 0.85 + 0.65 * lane : judgement ? 1.66 : counter ? 1.33 : heavy ? 0.87 : 1.14
        const shrink = finish ? 1 - charge * 0.89 : 1 - smooth(offset, -0.017, 0.093)
        tmp.position.copy(point)
        tmp.quaternion.setFromUnitVectors(up, tangent)
        instance(blades, i, size * 0.038 * shrink, size * shrink)
      }
      blades.instanceMatrix.needsUpdate = true
    }
    // Compress a slanted cylinder of light into the horizontal finisher.
    if (heavy || finish || (enhanced && stage === 4)) {
      const ageRing = finish ? age : p - 0.56
      const scale = finish ? 5.34 - 3.17 * smooth(age, -0.175, 0.019) : heavy ? 3.67 : 2.35
      iris.position.copy(finish ? focus : origin)
      iris.position.y += finish ? 0.3 : 0.54
      iris.rotation.set(-1.19, 0.34 * p, finish ? 0.14 : -0.34, 'YXZ')
      iris.scale.setScalar(scale)
      show(iris, power * (1 - smooth(ageRing, 0.013, 0.182)) * (finish ? 0.9 : 0.53), p)
    }
    const calling = echo > 0 && !windows.length
    if (judgement || heavy || finish || calling || clip === 'Victory_Sheathe') {
      const k = calling ? 1 - echo / 0.94 : p
      show(threads, smooth(k, 0, 0.11) * (1 - smooth(k, 0.43, 0.72)), k * 1.41)
      threads.position.copy(finger)
      threads.quaternion.copy(orient)
      threads.rotateZ(heavy ? -0.32 : calling ? 0.41 : 0.16)
      threads.scale.set(calling ? 1.16 : 2.52, calling ? 0.39 : 0.61, 1)
    }
    if (judgement || plunge) {
      const ray = rays[0]
      show(ray, smooth(age, -0.148, -0.026) * (1 - smooth(age, 0.018, 0.166)))
      if (plunge) {
        ray.position.copy(focus).y = 2.34 - 1.36 * release
        ray.rotation.set(0, 0, Math.PI * 0.5)
        ray.scale.set(3.84, 1.09, 1)
      } else {
        ray.position.lerpVectors(finger, focus, 0.6)
        axis.subVectors(finger, focus)
        ray.scale.set(Math.max(2.18, axis.length() * 1.65), 0.63, 1)
        ray.quaternion.setFromUnitVectors(up, axis.normalize())
        ray.rotateZ(Math.PI * 0.5)
      }
    }
    const floating = flight || glide || clip === 'Fall_Loop'
    const drifting = clip === 'Sword_Flight_Loop' || clip === 'Sword_Glide_Loop' || sprint || clip === 'Fall_Loop'
    if (dodge || floating || sprint || hurt || clip === 'Outro_Depart') {
      const directional = clip === 'Dodge_Left' ? -1 : clip === 'Dodge_Right' ? 1 : 0
      const gain = drifting ? (sprint ? 0.34 : glide ? 0.69 : 0.34) : power
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1,
          m = rays[i]
        const len = glide ? 2.72 : sprint ? 1.21 : dodge ? 1.78 : hurt ? 0.82 : 1.03
        axis.set(-directional, 0.086 * s, clip === 'Dodge_Back' || hurt ? 1 : -1)
        if ((glide || sprint || dodge) && step > 0.001 && step < 1) axis.copy(motion).negate()
        if (clip === 'Fall_Loop') axis.set(0.06 * s, 1, 0)
        axis.normalize()
        m.position
          .set(s * (glide ? 0.21 : 0.28), floating ? alt + 0.12 : hurt ? altitude : 0.36 + 0.17 * i, 0)
          .addScaledVector(axis, len * 0.43)
        m.quaternion.setFromUnitVectors(up, axis)
        m.rotateZ(-Math.PI * 0.5)
        m.scale.set(len * (0.89 + 0.1 * Math.sin(9 * elapsed + i)), 0.21 + 0.16 * i, 1)
        show(m, gain * (hurt ? 0.45 : 0.89))
      }
      if (clip === 'Sword_Dodge') {
        const m = cuts[1]
        m.position.set(0, 0.88, -0.48)
        m.rotation.set(0.08, p * 2.6, -0.43)
        m.scale.setScalar(0.48 + 0.23 * p)
        show(m, power * 0.69, p)
      }
    }
    const landing = clip === 'Land_Soft' || clip === 'Sword_Flight_Land'
    const stepFX =
      pivot || clip === 'Jump' || clip === 'Run_Start' || clip === 'Run_Stop' || clip === 'Sword_Flight_Takeoff'
    if (landing || stepFX || dodge || ascend || glide || sprint || clip === 'Run_Loop') {
      const m = rings[0]
      const stride = sprint || clip === 'Run_Loop'
      const k = stride ? travel % 1 : glide ? (elapsed * 2) % 1 : p
      m.position.set(0, 0.031 + (glide ? alt : 0), stride ? -0.4 * k : 0)
      m.scale.setScalar((stride ? 0.69 : ascend ? 3.42 : 2.15) * (0.46 + 0.76 * k))
      show(m, (stride ? 0.26 : glide ? 0.31 : 0.68) * Math.sin(Math.PI * k), 0.18 + 0.8 * k)
    }
    if (guarding || impact) {
      const t = guarding ? p : impactAge
      const gain = guarding ? power : 1 - smooth(t, 0.014, 0.173)
      const size = guarding ? 1.3 : 1.11 + 0.56 * weight
      show(star, gain * (quiet ? 0.59 : 0.93))
      star.position.copy(guarding ? finger : hit)
      // Offset along the actual eye ray to clear the surface of the target.
      axis.subVectors(cameraLocal, star.position)
      const offset = Math.min(0.78, axis.length() * 0.2)
      star.position.addScaledVector(axis.normalize(), offset)
      star.quaternion.copy(orient)
      star.rotateZ((guarding ? 0.23 : hitIndex * 1.34) + 0.25)
      star.scale.setScalar(size * 1.36)
      if (impact && !guarding) {
        for (let j = 0; j < 2; j++) {
          const ray = bursts[j]
          const angle = weight === 3 ? 0.067 : weight === 2 ? 1.26 : judgement ? -0.18 : 0.43 + 0.83 * hitIndex
          const extent = (j ? 0.71 : 1) * (0.61 + 0.58 * weight) * (1 + 0.36 * smooth(impactAge, 0, 0.115))
          ray.quaternion.copy(orient)
          ray.rotateZ(angle + (j ? Math.PI + 0.18 : 0))
          ray.scale.set(extent, 0.156 + 0.085 * weight, 1)
          ray.position.copy(star.position).add(axis.set(extent * 0.5, 0, 0).applyQuaternion(ray.quaternion))
          show(ray, gain * (quiet ? 0.36 : 0.72))
        }
      }
      const life = guarding ? p * 0.38 : impactAge
      const spread = 1 - Math.exp(-life * 11)
      const mass = guarding ? 1 : weight
      fragments.count = (low.matches ? 10 : 18) * mass
      show(fragments, 1 - smooth(life, 0.07, 0.38))
      for (let j = 0; j < fragments.count; j++) {
        const a = j * 2.4 + hitIndex
        axis.set(Math.cos(a), Math.sin(a) * 0.78 + 0.23, hash(j + 7) - 0.6).normalize()
        tmp.position.copy(star.position).addScaledVector(axis, (0.86 + hash(j + 13) * mass) * spread)
        tmp.position.y -= 6 * life * life
        tmp.quaternion.setFromUnitVectors(up, axis)
        const length = (0.06 + 0.29 * hash(j + 31)) * (1 - 0.63 * spread)
        instance(fragments, j, 0.093 * length, length)
      }
      fragments.instanceMatrix.needsUpdate = true
      if (impact && weight === 3) {
        const k = 1 - Math.exp(-impactAge * 10)
        iris.position.copy(hit)
        iris.rotation.set(-1.24, 0.34, 0.06)
        iris.scale.setScalar(1.5 + 6.5 * k)
        show(iris, 1 - smooth(impactAge, 0.082, 0.33), k)
      }
      if (impact && weight >= 2) {
        for (let j = 0; j < weight - 1; j++) {
          const ring = rings[j]
          const k = 1 - Math.exp(-Math.max(0, impactAge - j * 0.057) * 9)
          ring.position.copy(hit).y = 0.033
          ring.scale.setScalar((weight === 3 ? 7.2 : 4.25) * (1 - 0.19 * j))
          show(ring, (1 - smooth(impactAge, 0.12, 0.39)) * smooth(k, 0, 0.18), k)
        }
      }
    }
    if (trans && steps && !finish && !heavy) {
      // Mark only completed stages, independent of air time or counter hits.
      const start = blades.visible ? blades.count : 0
      if (!start) show(blades, 0.83)
      for (let i = 0; i < steps; i++) {
        const side = i % 2 ? 1 : -1
        tmp.position.set(side * (0.61 + 0.19 * Math.floor(i / 2)), alt + 0.92 + 0.09 * Math.sin(elapsed * 3 + i), -0.64)
        tmp.rotation.set(0, 0.16 * side, -0.41 * side)
        instance(blades, start + i, 0.033, 0.61)
      }
      blades.count = start + steps
      blades.instanceMatrix.needsUpdate = true
    }
  }
  reset()
  return { update, depart, contact, warm, reset, lens }
}
