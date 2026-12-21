import { spiritJian, spiritFinish } from '../../../projects/studio-demo/content/vfx/spirit-jian'
import type { BladeStyleConfig } from '../blade-style'
import * as T from 'three'
import { jian, forgedSword, cut } from './forms'
import { swordHost, shafts, strings } from './myriad'
import { sealMaterial, convergenceMaterial } from './thienQuang'
import {
  iceMaterial,
  swordSurface,
  crystalBody,
  skySplit,
  sunSeal,
  floorIce,
  slash,
  flare,
  pressure,
  plunge,
  shockFront,
  rupture,
} from './ice'
import type { QClipMeta } from '../../../projects/studio-demo/content/vfx/stringblade'

const V = T.Vector3
const up = new V(0, 1, 0)
const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b)
const hash = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 78.419 + 1.52) * 43758.5453, 1)

// One pool per party. All tracks sample the action clock, including during hit-stop.
export function frostHeaven(scene: T.Scene, camera: T.PerspectiveCamera, hand: T.Object3D, meta: QClipMeta, style: BladeStyleConfig) {
  const root = new T.Group()
  root.name = 'Xiao · Thiên Sương Vạn Kiếm'
  scene.add(root)
  root.visible = false
  const times = meta.hitboxWindow.map((h) => h.start * meta.duration)
  const end = times[times.length - 1]
  const materials = new Set<T.ShaderMaterial>()
  const spearAngles = [0.27, 0.12, -0.11, 0.53]
  const plane = new T.PlaneGeometry()
  const blade = jian(),
    flying = spiritJian(true),
    ribbon = cut()
  function add<B extends T.Mesh<T.BufferGeometry, T.ShaderMaterial>>(mesh: B, order: number) {
    mesh.renderOrder = order
    mesh.frustumCulled = false
    materials.add(mesh.material)
    root.add(mesh)
    return mesh
  }
  const sheet = (shader: string, order: number, additive = false) =>
    add(new T.Mesh(plane, iceMaterial(shader, additive)), order)
  // Depth-tested twilight behind both combatants.
  const dusk = sheet(
    `
    float h=clamp(world.y*.25,0.,1.);
    color=mix(vec3(.006,.018,.065),vec3(.002,.004,.022),h);
    alpha=(.8+.2*h)*smoothstep(-1.2,1.2,world.y);
  `,
    -2,
  )
  const tails = add(new T.InstancedMesh(plane, iceMaterial(pressure, true), 10), 5)
  const rift = sheet(skySplit, 1)
  const thread = sheet(strings, 4, true)
  const halo = sheet(sunSeal, 1, true)
  halo.name = 'Nhật Luân'
  const court = add(new T.InstancedMesh(flying, spiritFinish(), 12), 3)
  court.name = 'Thiên Phạt'
  const floor = sheet(floorIce, 2, true)
  floor.name = 'Frost fracture'
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.034
  const sentinels = add(new T.InstancedMesh(flying, spiritFinish(), 2), 4)
  const array = add(new T.InstancedMesh(flying, spiritFinish(), 10), 4)
  const sword = add(new T.Mesh(forgedSword(true), iceMaterial(swordSurface(true))), 5)
  // The studio's weapon stand copies it by this name (apps/studio/weapons.ts).
  sword.name = 'Thiên Sương đại kiếm'
  const wake = sheet(plunge, 4, true)
  const sparks = add(new T.InstancedMesh(plane, iceMaterial(rupture, true), 32), 7)
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sparks.name = 'Sword rupture'
  const shock = add(new T.Mesh(new T.CylinderGeometry(1, 0.66, 1, 96, 1, true), iceMaterial(shockFront, true)), 8)
  shock.name = 'Frost shock'
  const crystal = add(new T.InstancedMesh(blade, iceMaterial(crystalBody), 52), 6)
  const debris = add(new T.InstancedMesh(blade, iceMaterial(crystalBody), 128), 8)
  for (const m of [array, sword, crystal, debris, sentinels, court]) {
    m.material.side = T.FrontSide
    if (m instanceof T.InstancedMesh) m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const cuts = Array.from({ length: 3 }, () => add(new T.Mesh(ribbon, iceMaterial(slash)), 7))
  const rays = [sheet(pressure, 9, true), sheet(pressure, 9, true)]
  // Two displaced slivers wrap behind the jian before bursting outward.
  const gyres = [add(new T.Mesh(ribbon, iceMaterial(slash)), 8), add(new T.Mesh(ribbon, iceMaterial(slash)), 8)]
  const splinters = add(new T.InstancedMesh(blade, iceMaterial(crystalBody), 48), 9)
  splinters.material.side = T.FrontSide
  splinters.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const mark = sheet(flare, 10, true)
  const flash = sheet(flare, 11, true)
  const sigil = add(new T.Mesh(plane, sealMaterial()), 9)
  const convergence = add(new T.Mesh(plane, convergenceMaterial()), 2)
  convergence.name = 'Thiên Quang V2'
  const glow = sheet(`color=cold;alpha=.48*exp(-dot(p,p)*5.)*(1.-smoothstep(.68,1.,length(p)));`, 0, true)
  const temp = new T.Object3D()
  const base = new V(),
    aim = new V(),
    focus = new V(),
    eye = new V(),
    line = new V()
  const orientation = new T.Quaternion(),
    original = new T.Quaternion()
  const hitAt = new V(0, 1.24, 0)
  const groundAnchor = new V()
  const iceSheet = new T.Group()
  root.add(iceSheet)
  iceSheet.add(floor, crystal, court, shock)
  const lowMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const lowPower = matchMedia('(pointer: coarse)')
  const host = add(swordHost(false, lowPower.matches), 3)
  const ranks = host.geometry.instanceCount
  host.name = 'Myriad swords'
  const crown = add(swordHost(true, false), 2)
  crown.name = 'Sword corona'
  for (const m of [court, sentinels, array, sword, host, crown]) style.pair(m)
  const sunbeams = sheet(shafts, 0, true)
  const slot = (mesh: typeof array, index: number, w: number, h: number) => {
    temp.scale.set(w, h, w)
    temp.updateMatrix()
    mesh.setMatrixAt(index, temp.matrix)
  }

  function show(mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>, gain: number, phase = 0) {
    mesh.visible = gain > 0.001
    mesh.material.uniforms.gain.value = gain
    mesh.material.uniforms.phase.value = phase
  }

  // Rebuild framing from the game camera each tick, including during hit-stop.
  // The first hit and the tracking cut share one world-space flight path.
  const entry = new V(3.17, 4.58, 0.94)
  const lead = new V()
  const leadAxis = entry.clone().sub(hitAt).normalize()
  function frame(t: number, pos: T.Vector3, dir: T.Vector3, cinematic: boolean, confirmed: number, reduced: boolean) {
    const distance = pos.distanceTo(base)
    const yaw = Math.atan2(-dir.x, -dir.z)
    const angle = lowMotion.matches ? 0.36 : 0.88
    root.rotation.y = yaw + angle
    lead.lerpVectors(entry, hitAt, ease(t, 0.71, times[0]))
    if (!cinematic) return
    const enter = (lowMotion.matches ? ease(t, 0, 0.44) : 1) * (1 - ease(t, 2.47, 2.89))
    const calm = lowMotion.matches
    const aspect = Math.min(1, camera.aspect / 1.45)
    const radius = Math.max(6.35, 4.25 + distance * 0.68) / aspect
    const d = t - end
    const close = !calm && t < 0.766
    const face = ease(t, 0.295, 0.323)
    const release = ease(t, 0.555, 0.763)
    const recoil = confirmed & (1 << 10) ? ease(d, 0, 0.157) * (1 - ease(d, 0.2, 0.58)) : 0
    let orbit = yaw + angle
    let roll = 0
    if (close) {
      hand.getWorldPosition(aim)
      focus
        .copy(pos)
        .setY(1.53)
        .lerp(aim, 1 - 0.84 * face)
      orbit = yaw + 1.64 + 1.43 * face + 0.26 * release
      const boom = (0.49 + 0.59 * face + 0.83 * release) / aspect
      eye.set(Math.sin(orbit) * boom, focus.y + 0.08 - 0.31 * face + 0.54 * release, Math.cos(orbit) * boom)
      roll = 0.062 * (1 - face) - 0.087 * release
    } else if (!calm && t < 0.935) {
      focus.copy(lead).addScaledVector(leadAxis, 0.48).applyQuaternion(root.quaternion).add(base)
      eye.set(-0.44, 0.36, 1.48 / aspect).applyQuaternion(root.quaternion)
      eye.y += focus.y
      roll = 0.106
    } else {
      const dive = calm ? 0 : 1 - ease(t, 0.82, 1.38)
      const wide = calm ? 0 : ease(t, 1.27, 1.93)
      focus.lerpVectors(pos, base, 0.57 + 0.08 * dive).y = 2.04 + 0.68 * dive + 0.27 * wide - 0.32 * recoil
      orbit += dive * 0.57 - 0.19 * wide
      const boom = radius * (1.02 + 0.18 * dive + 0.15 * wide - 0.125 * ease(t, 1.95, end) + 0.19 * recoil)
      eye.set(
        Math.sin(orbit) * boom,
        2.27 + 0.15 * distance + 2.86 * dive - 1.02 * wide + 1.13 * recoil,
        Math.cos(orbit) * boom,
      )
      roll = 0.123 * dive - 0.062 * wide * (1 - ease(d, 0, 0.28))
      if (!calm && !reduced) {
        let shake = 0
        for (let i = 0; i < times.length; i++) {
          const age = t - times[i]
          if (age >= 0 && confirmed & (1 << i)) shake += (i === 10 ? 0.138 : 0.024) * Math.exp(-age * 16)
        }
        eye.y += shake * Math.cos(d * 112)
        focus.x += shake * 0.74 * Math.sin(d * 163)
        roll += shake * 0.156 * Math.cos(d * 137)
      }
    }
    eye.x += focus.x
    eye.z += focus.z
    original.copy(camera.quaternion)
    // Cut to the seal rather than crossing the hero in the first few frames.
    camera.position.lerp(eye, enter)
    camera.lookAt(focus)
    camera.rotateZ(roll)
    camera.quaternion.slerp(original, 1 - enter)
    camera.updateMatrixWorld()
  }

  function update(
    t: number,
    pos: T.Vector3,
    target: T.Vector3,
    dir: T.Vector3,
    confirmed: number,
    reduced: boolean,
    cinematic: boolean,
  ) {
    root.visible = true
    style.uProgress.value = t / meta.duration
    // Never place a distant miss or its camera on an unreachable target.
    if (pos.distanceTo(target) < 24) base.copy(target)
    else base.copy(pos).addScaledVector(dir, 3.1)
    base.y = 0
    root.position.copy(base)
    frame(t, pos, dir, cinematic, confirmed, reduced)
    orientation.copy(root.quaternion).invert().multiply(camera.quaternion)
    const d = t - end
    const open = ease(t, 0.41, 0.83) * (1 - ease(d, 0.09, 0.54))
    const fold = ease(t, times[9], end - 0.06)
    // Align the point at contact without braking just before the hit.
    const fallTime = T.MathUtils.clamp(1 + d / 0.225, 0, 1)
    const drop = fallTime ** 2.4
    const quiet = reduced || lowMotion.matches
    const landed = !!(confirmed & (1 << 10))
    const fade = 1 - ease(d, 0.23, 0.732)
    const light = reduced ? 0.54 : 1
    for (const m of materials) {
      m.uniforms.clock.value = t
      m.uniforms.light.value = light
    }
    const seal = ease(t, 0.08, 0.32) * (1 - ease(t, 0.52, 0.81))
    show(sigil, seal)
    hand.getWorldPosition(sigil.position).sub(base).applyQuaternion(temp.quaternion.copy(root.quaternion).invert())
    sigil.position.y += 0.105
    sigil.position.z += 0.036
    sigil.quaternion.copy(orientation)
    sigil.scale.setScalar((0.28 + 0.16 * seal) * (0.42 + 0.58 * ease(t, 0.276, 0.4)))
    show(thread, quiet ? 0 : ease(t, 0, 0.13) * (1 - ease(t, 0.156, 0.25)), ease(t, 0.04, 0.34))
    thread.position.copy(sigil.position).add(line.set(0.03, -0.204, -0.169).applyQuaternion(orientation))
    thread.quaternion.copy(orientation)
    thread.rotateZ(-0.24)
    thread.rotateX(-0.47)
    thread.scale.set(2.4, 0.35, 1)
    const dawn = ease(t, 0.282, 0.353) * (1 - ease(t, 0.633, 0.766))
    show(halo, 0.76 * dawn, dawn)
    halo.position.copy(pos).sub(base).applyQuaternion(temp.quaternion.copy(root.quaternion).invert())
    halo.position.y += 1.84
    halo.position.add(line.set(0, 0, -0.49).applyQuaternion(orientation))
    halo.quaternion.copy(orientation)
    halo.scale.setScalar(1.29 + 0.54 * dawn)
    show(crown, dawn * (quiet ? 0.49 : 1), ease(t, 0.28, 0.75))
    crown.position.copy(halo.position)
    crown.quaternion.copy(orientation)
    crown.scale.setScalar(1.24 + 0.31 * ease(t, 0.295, 0.555))
    const rain = d >= 0 && !landed ? 0 : ease(t, 1.933, 2.031) * (1 - ease(d, 0.025, 0.167))
    host.geometry.instanceCount = t > 1.933 ? 480 : ranks
    show(
      host,
      Math.max(ease(t, 0.89, 1.05) * (1 - ease(t, 1.88, 1.933)), 0.85 * rain) * (quiet ? 0.37 : 0.87),
      t > 1.933 ? 1 : 0,
    )
    show(
      sunbeams,
      (0.48 * open + 0.68 * (landed ? 1 - ease(d, 0.06, 0.38) : 0)) * (quiet ? 0.42 : 1),
      ease(t, 0.85, 2.1),
    )
    sunbeams.position.set(0, 3, -3)
    sunbeams.scale.set(14, 9, 1)
    sunbeams.quaternion.copy(orientation)
    dusk.quaternion.copy(orientation)
    dusk.position.copy(camera.position).sub(base).applyQuaternion(temp.quaternion.copy(root.quaternion).invert())
    const depth = base.distanceTo(camera.position) + 2.25
    line.set(0, 0, -depth).applyQuaternion(orientation)
    dusk.position.add(line)
    dusk.scale.set(depth * camera.aspect * 1.7, depth * 1.7, 1)
    show(dusk, ease(t, 0, 0.35) * fade * (0.885 + 0.105 * fold * (1 - drop)))
    // Run V2 behind the target. Its bright lobes can frame the blade but
    // never paint over opaque actors or follow the player's camera as a HUD.
    const lightStart = times[5]
    const sweep = ease(t, lightStart, times[9])
    const inkStart = end - 6 / 60
    const inkBeat = t >= inkStart && d < 0 && !reduced && !lowMotion.matches
    const wash = ease(d, 0, 0.48)
    const sourceFrame = landed
      ? 554 + 74 * wash
      : inkBeat
        ? 462 + 4 * Math.min(2, Math.floor((t - inkStart) * 30))
        : 396 + 37 * sweep
    const envelope = landed
      ? (0.32 + 0.55 * ease(d, 0, 0.105)) * (1 - wash)
      : d >= 0
        ? 0
        : ease(t, lightStart, times[6]) * (0.48 + 0.29 * sweep)
    show(convergence, envelope * (reduced ? 0.42 : 1), sourceFrame)
    if (convergence.visible) {
      // Move away along the actual eye ray so the vanishing point remains
      // on the chest in both landscape and portrait views.
      line.copy(camera.position).sub(base).applyQuaternion(temp.quaternion.copy(root.quaternion).invert())
      convergence.position.subVectors(hitAt, line).normalize().multiplyScalar(0.62).add(hitAt)
      convergence.quaternion.copy(orientation)
      const height = 6.4 + 1.4 * sweep + 2.1 * wash
      convergence.scale.set((height * 16) / 9, height, 1)
    }
    show(rift, open * 0.58, open * (1 - 0.52 * fold) + drop * 0.3)
    rift.position.set(-0.31, 3.97, -1.23)
    rift.rotation.set(-0.36, 0.08, 0.22)
    rift.scale.set(9.7 * open, 3.15, 1)
    show(glow, 0.21 * open + 0.32 * drop * fade)
    glow.position.set(-0.32, 3.65, -1.85)
    glow.scale.set(7.9, 3.2, 1)
    glow.rotation.z = 0.24

    // Paired gate swords are distinct from the ten falling ice scales.
    show(sentinels, ease(t, 0.57, 0.81) * (1 - ease(t, 1.84, 2.03)))
    if (sentinels.visible) {
      for (let j = 0; j < 2; j++) {
        const s = j ? 1 : -1
        const y = 2.78 + 0.28 * j + 0.058 * Math.sin(6 * t + j)
        temp.position.set(0.17 * s, y, -0.47)
        temp.rotation.set(0, 0.25 * s, 0.04 * s)
        slot(sentinels, j, 0.054, 1.53)
      }
      sentinels.instanceMatrix.needsUpdate = true
    }

    const tracking = cinematic && !lowMotion.matches && t >= 0.766 && t < 0.935
    const drive = landed ? ease(d, 0.012, 0.104) : 0
    const lift = 3.54 * (1 - drop) - 1.17 * drive
    // The same ten facets fly, recoil, then lock onto the spine as five pairs.
    show(array, ease(t, 0.69, 0.765) * (1 - ease(d, -0.104, -0.032)))
    let last = -1
    tails.count = 0
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1,
        k = Math.floor(i / 2)
      const age = t - times[i]
      const charge = ease(t, 0.784 + k * 0.018, 0.849 + k * 0.016)
      const h = (1.72 - 0.13 * k + (s < 0 ? -0.12 : 0.09)) * charge
      const x = s * (0.72 + 0.53 * k + 0.18 * Math.sin(k * 1.7) * s),
        y = 2.61 + 0.25 * k + 0.14 * s
      const launch = ease(age, -0.054, 0)
      temp.position.set(x, y, -0.12 - 0.18 * k).lerp(hitAt, launch)
      line.set(x, y + h - 1.24, -0.15 - 0.16 * k).normalize()
      temp.quaternion.setFromUnitVectors(up, line)
      let height = h,
        width = 0.03 * h
      if (tracking) {
        const lateral = s * (0.53 + 0.185 * k + 0.052 * Math.sin(19 * t + i))
        temp.position.copy(lead).addScaledVector(leadAxis, 1.76 + 0.28 * k - (t - 0.766) * (18 + 2.4 * k))
        temp.position.x += leadAxis.y * lateral
        temp.position.y -= leadAxis.x * lateral
        temp.position.z -= 0.34 + 0.12 * k
        temp.quaternion.setFromUnitVectors(up, leadAxis)
        height = 0.94 + 0.12 * k
        width = 0.031 * height
      } else if (i === 0 && age < 0) {
        temp.position.copy(lead)
        temp.quaternion.setFromUnitVectors(up, leadAxis)
        height = 2.53
        width = 0.086
      }
      if (age >= 0) {
        last = i
        const recoil = ease(age, 0, 0.172)
        temp.position.set(s * (1.46 + 0.23 * k), 2.92 + 0.26 * k, -0.47 + 0.14 * k).lerp(hitAt, 1 - recoil)
        const seat = 1.21 + 0.49 * k
        aim.set(0.282 * (seat + lift) + s * 0.26, hitAt.y + seat + lift, -0.09)
        temp.position.lerp(aim, fold)
        temp.rotation.set(0.1, s * 0.19, -s * (0.64 - 0.21 * fold) + 0.18)
        height = (i === 0 ? 2.53 : h) * (1 - recoil) + 0.56 * recoil + 0.42 * fold
        width = 0.035 * height
      }
      slot(array, i, width, height)
      if (age > -0.054 && age < 0.105) {
        // Brush taper follows the same flight path as the ice facet.
        const length = 3.4 * (1 - ease(age, 0.005, 0.105))
        line.set(x, y + h - 1.24, -0.15 - 0.16 * k).normalize()
        if (i === 0) line.copy(leadAxis)
        temp.position
          .copy(i === 0 && age < 0 ? lead : hitAt)
          .addScaledVector(line, length * 0.5 + (i === 0 ? 0 : (1 - launch) * 2))
        temp.rotation.set(0, -Math.asin(line.z), Math.atan2(line.y, line.x), 'ZYX')
        temp.scale.set(length, 0.49, 0.8)
        temp.updateMatrix()
        tails.setMatrixAt(tails.count++, temp.matrix)
      }
    }
    array.instanceMatrix.needsUpdate = true
    tails.instanceMatrix.needsUpdate = true
    show(tails, tails.count ? 0.87 : 0)
    for (let j = 0; j < cuts.length; j++) {
      const i = last - j,
        age = t - times[i]
      const mesh = cuts[j]
      if (i < 0 || age > 0.215 || d >= 0) {
        mesh.visible = false
        continue
      }
      const s = i % 2 ? 1 : -1
      const p = ease(age, 0, 0.215)
      show(mesh, (1 - p) ** 1.53, p)
      mesh.position.copy(hitAt)
      mesh.rotation.set(0.26 * s, 0.38 * s * (1 - p), s * (0.18 + 0.058 * i), 'ZXY')
      const reach = (i === 0 ? 0.46 : 0.79 + 0.036 * i) * (0.78 + 0.54 * p)
      mesh.scale.set(reach, reach * (1.48 - 0.65 * p), reach)
    }
    show(sword, ease(d, -0.235, -0.169) * (1 - ease(d, 0.103, 0.323)), 1)

    if (tracking) {
      show(sword, 1, 1)
      sword.position.copy(lead).addScaledVector(leadAxis, -0.22 - (t - 0.766) * 10.5)
      sword.quaternion.setFromUnitVectors(up, leadAxis)
      sword.scale.set(0.49, 5.98, 0.49)
    } else {
      sword.position.set(0.282 * lift, hitAt.y + lift, -0.48)
      sword.rotation.set(0, -0.08, -0.275)
      sword.scale.set(1.47, 10.3, 1.47)
    }
    show(wake, ease(d, -0.12, -0.039) * (1 - ease(d, 0.008, 0.133)) * (quiet ? 0.32 : 0.86))
    wake.rotation.z = sword.rotation.z
    wake.position.copy(sword.position).add(line.set(0, 2.6, -0.12).applyQuaternion(sword.quaternion))
    wake.scale.set(6.24, 6.1, 1)
    const after = last >= 0 ? t - times[last] : Infinity
    const firstGlow = last >= 0 && confirmed & (1 << last) ? 1 - ease(after, 0, 0.09) : 0
    const burst = landed ? 1 - ease(d, 0.012, 0.197) : 0
    show(flash, Math.max(burst * 0.37, firstGlow * 0.81))
    flash.position.copy(hitAt)
    flash.position.z = 0.54
    flash.quaternion.copy(orientation)
    flash.rotateZ(0.13)
    flash.scale.setScalar(burst > 0 ? 4.1 : 1.57)
    show(mark, seal * 0.3, 1)
    mark.position.copy(sigil.position)
    mark.quaternion.copy(orientation)
    mark.scale.setScalar(0.34)
    for (let j = 0; j < 2; j++) {
      const ray = rays[j],
        s = j === 0 ? 1 : -1
      show(ray, burst * (j ? 0.52 : 0.94))
      ray.rotation.set(-0.12, 0.32, 0.53 + (j ? Math.PI + 0.28 : 0), 'ZYX')
      ray.scale.set(j ? 3.1 : 6.1, j ? 0.74 : 1.58, 1)
      ray.position
        .set(ray.scale.x * 0.5, 0, 0)
        .applyQuaternion(ray.quaternion)
        .add(hitAt)
      ray.position.z += s * 0.04
    }

    // Ground fracture stays at the point of impact when the victim recoils.
    iceSheet.position.copy(groundAnchor).sub(base).applyQuaternion(temp.quaternion.copy(root.quaternion).invert())
    for (let j = 0; j < 2; j++) {
      const mesh = gyres[j]
      const age = d + 0.119 - j * 0.036
      const release = ease(age, 0.106, 0.42)
      const spin = ease(age, 0, 0.25)
      show(mesh, ease(age, 0, 0.097) * (1 - release) * 0.79, release)
      mesh.position.set(-0.44 + 0.34 * spin, 3.97 - j * 0.68 - 1.58 * spin, 0)
      mesh.rotation.set(0.16 + j * 0.24, 4.9 * spin + j * Math.PI, 0.27 - j * 0.44, 'ZXY')
      mesh.scale.setScalar(0.55 + 0.58 * release + 0.16 * j)
    }
    const ice = landed ? fade : 0
    // The hit-stop pose already carries a golden fracture. Let the
    // trailing edge catch up to each tip as the blue wave takes over.
    const blast = 1 - Math.exp(-Math.max(0, d) * 15)
    show(sparks, landed ? (quiet ? 0.3 : 0.91) * (1 - ease(d, 0.041, 0.226)) : 0, blast)
    if (sparks.visible) {
      sparks.count = lowPower.matches ? 18 : 32
      for (let i = 0; i < sparks.count; i++) {
        const side = i % 2 ? 1 : -1
        const angle = i < 4 ? spearAngles[i] : hash(i + 23) * 1.91 - 0.74
        const reach = i < 4 ? 4.6 - i * 0.38 : 1.26 + hash(i + 81) * 2.47
        const start = 0.26 + reach * blast * 0.84 + 0.21 * hash(i + 19)
        const length = reach * (1 - 0.79 * blast)
        temp.rotation.set(0.08, 0.29 * (hash(i + 11) - 0.5), side > 0 ? angle : Math.PI - angle, 'YXZ')
        temp.position
          .set(start + length * 0.5, 0, 0)
          .applyQuaternion(temp.quaternion)
          .add(hitAt)
        temp.position.z -= 0.12
        temp.scale.set(length, (i < 4 ? 0.17 : 0.024 + 0.072 * hash(i + 48)) * (1 - 0.68 * blast), 1)
        temp.updateMatrix()
        sparks.setMatrixAt(i, temp.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
    const front = 1 - Math.exp(-Math.max(0, d - 0.018) * 6.3)
    show(shock, landed ? ease(d, 0.018, 0.067) * (1 - ease(d, 0.144, 0.391)) * (quiet ? 0.33 : 0.92) : 0, front)
    const radius = 0.42 + 6.37 * front
    const height = 2.05 - 1.32 * front
    shock.scale.set(radius, height, radius)
    shock.position.y = 0.045 + height * 0.5
    // Studio Thiên Phạt. Split the falling rank around the hero blade.
    // Each pair touches down later, following the ice front outwards.
    show(court, landed ? ease(d, 0.052, 0.13) * (1 - ease(d, 0.36, 0.63)) : 0)
    if (court.visible) {
      court.count = lowPower.matches ? 8 : 12
      for (let i = 0; i < court.count; i++) {
        const side = i % 2 ? 1 : -1
        const k = Math.floor(i / 2)
        const age = d - 0.022 * k
        const fall = ease(age, 0.047, 0.164)
        const retreat = ease(age, 0.32, 0.53)
        const h = (1.48 + 0.28 * k + 0.43 * (k % 2)) * (1 - retreat)
        const x = 1.02 + 0.43 * k
        temp.position.set(side * (x + 0.35 * (1 - fall)), 0.035 + 4.8 * (1 - fall), -1.88 + 0.26 * k)
        temp.rotation.set(-0.12, side * 0.29, -side * (0.13 + 0.037 * k))
        slot(court, i, 0.029 * h, h)
      }
      court.instanceMatrix.needsUpdate = true
    }
    show(splinters, landed ? 1 - ease(d, 0.071, 0.335) : 0)
    if (splinters.visible) {
      const push = 1 - Math.exp(-d * 10)
      for (let i = 0; i < splinters.count; i++) {
        const a = i * 2.4
        const scatter = hash(i + 29)
        line.set(Math.cos(a), Math.sin(a) * 0.7 + 0.16, hash(i + 12) - 0.55).normalize()
        temp.position.copy(hitAt).addScaledVector(line, 0.35 + (1 + 2.2 * scatter) * push)
        temp.position.y -= 3 * d * d
        temp.quaternion.setFromUnitVectors(up, line)
        slot(splinters, i, 0.009 + 0.018 * hash(i + 19), (0.21 + 0.72 * scatter) * (1 - 0.73 * push))
      }
      splinters.instanceMatrix.needsUpdate = true
    }
    const spread = 1 - Math.exp(-Math.max(0, d) * 7)
    show(floor, ice * ease(d, 0, 0.032), spread)
    floor.scale.setScalar(10)
    show(crystal, ice * ease(d, 0.01, 0.07))
    if (crystal.visible) {
      crystal.count = lowPower.matches ? 28 : 52
      for (let j = 0; j < crystal.count; j++) {
        const a = j * 2.39996,
          r = hash(j) * 1.75 + 0.37
        const h =
          ease(d, 0.018 * r, 0.085 + 0.066 * r) * fade * (0.48 + hash(70 + j) * 1.55) * (Math.cos(a) > 0.68 ? 0.49 : 1)
        line.set(Math.sin(a), 1.3 - 0.32 * r, Math.cos(a)).normalize()
        temp.position.set(Math.sin(a) * r * spread, 0.02, Math.cos(a) * r * spread)
        temp.position.addScaledVector(line, h * 0.86)
        temp.quaternion.setFromUnitVectors(up, line.negate())
        slot(crystal, j, 0.203 * h, h)
      }
      crystal.instanceMatrix.needsUpdate = true
    }
    // Closed-form ballistic fragments. No dependence on previous frames or random seeks.
    show(debris, Math.max(open * 0.79, ice))
    if (debris.visible) {
      debris.count = lowPower.matches ? 64 : 128
      for (let j = 0; j < debris.count; j++) {
        const a = j * 2.39996,
          u = hash(j + 93),
          v = hash(j + 237)
        const flying = landed && d >= 0
        const r = flying ? 0.31 + d * (2 + v * 6) : 0.63 + u * 2.76
        const y = flying ? 0.18 + d * (2.9 + u * 7) - 12 * d * d : 0.13 + ((v * 4 + t * (0.7 + u)) % 4)
        const h = (flying ? 0.073 + 0.3 * v : 0.026 + 0.073 * v) * fade
        temp.position.set(r * Math.sin(a), y, r * Math.cos(a))
        temp.rotation.set(t * (flying ? 8 : 1) + j, a, t * 2 - a)
        slot(debris, j, h * (flying ? 0.31 : 0.19), h)
      }
      debris.instanceMatrix.needsUpdate = true
    }
  }

  function warm(on: boolean) {
    root.visible = on
    if (on) {
      root.traverse((child) => {
        child.visible = true
      })
      for (const m of materials) m.uniforms.gain.value = 0
    }
  }
  function anchor(at: T.Vector3) {
    groundAnchor.copy(at).setY(0)
  }
  return {
    update,
    warm,
    anchor,
    hide() {
      root.visible = false
    },
  }
}
