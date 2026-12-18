import * as T from 'three'
import { BladeStyleConfig } from './blade-style'
import { skyJian } from './sky-jian'
import { spiritJian, spiritFinish } from './spirit-jian'
import type { QClipMeta } from './stringblade'

const V = T.Vector3,
  Q = T.Quaternion,
  up = new V(0, 1, 0)
const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b)
export function swordRig(q: T.Object3D, model: T.Object3D) {
  const style = new BladeStyleConfig()
  const root = new T.Group(),
    gimbal = new T.Group(),
    bank = new T.Group()
  root.name = 'sword_rig_root'
  gimbal.name = 'velocity_aim'
  bank.name = 'sword_bank'
  q.add(root)
  root.add(gimbal)
  gimbal.add(bank)
  const hero = new T.Mesh(spiritJian(), spiritFinish())
  hero.name = 'Xiao spirit jian'
  hero.renderOrder = 6
  hero.scale.set(3, 2.62, 3)
  hero.position.y = -0.52
  bank.add(hero)
  style.pair(hero)
  const mount = skyJian(style)
  root.add(mount)
  const hilt = new T.Object3D(),
    tip = new T.Object3D()
  hilt.position.y = 0.12
  tip.position.y = 0.478
  hero.add(hilt, tip)
  const bone = (name: string) => model.getObjectByName(name)!
  const hand = bone('RightHand'),
    index = bone('RightHandIndex3')
  const changes: { node: T.Object3D; rest: T.Quaternion; base: T.Quaternion; delay: number }[] = []
  model.traverse((node) => {
    if (/^RightHand(Index|Middle|Ring|Pinky|Thumb)|^RightHand$|^dtl_o_(train|tail|sash|sleeve|lock)_/.test(node.name))
      changes.push({
        node,
        rest: node.quaternion.clone(),
        base: node.quaternion.clone(),
        delay: Number(node.name.slice(-1)) || 1,
      })
  })
  let applied = false
  function restore() {
    if (applied) for (const c of changes) c.node.quaternion.copy(c.base)
    applied = false
  }
  const identity = new Q(),
    a = new V(),
    b = new V(),
    dir = new V(),
    target = new V(),
    world = new Q(),
    turn = new Q()
  const count = 15,
    pos = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const ribbon = new T.BufferGeometry(),
    ids: number[] = [],
    uv: number[] = []
  for (let i = 0; i < count; i++) {
    const j = i * 2
    uv.push(i / (count - 1), 0, i / (count - 1), 1)
    if (i) ids.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  ribbon.setAttribute('position', pos)
  ribbon.setIndex(ids)
  ribbon.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const wake = new T.Mesh(
    ribbon,
    new T.ShaderMaterial({
      uniforms: { uProgress: style.uProgress },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float uProgress;varying vec2 v;void main(){
    float f=pow(1.-v.x,1.8);float d=v.y-.75-.14*sin(11.*v.x+uProgress*5.);
    gl_FragColor=vec4(.21,.92,1.8,f*(.18+.67*exp(-abs(d)*26.)));}`,
    }),
  )
  wake.material.forceSinglePass = true
  wake.frustumCulled = false
  wake.renderOrder = 5
  q.add(wake)
  const left = bone('LeftFoot'),
    right = bone('RightFoot')
  function pose(clip: string, meta: QClipMeta, p: number, flying: boolean, drawn: boolean) {
    const r = clip === 'Billows_Beneath_Heaven',
      hits = meta.hitboxWindow
    const t = p * meta.duration
    style.uProgress.value = p
    const ride = flying && clip.startsWith('Sword_')
    const attacking = hits.length > 0
    const cue = attacking ? ease(t, 0, 0.095) * (1 - ease(p, 0.73, 1)) : 0
    const side = /(_2|_4|Left)$/.test(clip) ? -1 : 1
    // Sum successive cuts so the trajectory stays continuous between hit windows.
    function path(s: number, v: T.Vector3) {
      let sweep = 0,
        travel = 0
      for (let j = 0; j < hits.length; j++) {
        const d = s - hits[j].start * meta.duration
        sweep += (j % 2 ? -1 : 1) * ease(d, -0.176, 0.092)
        travel += Math.sin(Math.PI * ease(d, -0.195, 0.204))
      }
      const k = ease(s, 0, 0.15) * (1 - ease(s / meta.duration, 0.7, 1))
      const angle = side * (1.19 - 2.38 * sweep)
      return v.set(
        0.78 * side + (Math.sin(angle) * 1.15 - 0.78 * side) * k,
        1.18 + 0.075 * Math.sin(s * 5) + k * (0.41 * Math.sin(angle * 1.85) + 0.16 * travel),
        -0.48 + k * (1.4 + 0.76 * Math.cos(angle) + 0.16 * travel),
      )
    }
    root.visible = ride || attacking || drawn
    const gain = r ? 1 - ease(t, 0.45, 0.74) : attacking && !drawn ? cue : 1
    root.visible &&= gain > 0.001
    const u = hero.material.uniforms
    u.gain.value = gain
    u.clock.value = t
    style.offset.set(side * 0.055 * cue, 0.033 * Math.sin(6 * t) * cue, -0.1 * cue)
    path(t, root.position)
    path(t + 0.002, a)
    path(t - 0.002, b)
    dir.subVectors(a, b)
    const speed = dir.length() / 0.004
    dir.normalize().multiplyScalar(ease(speed, 1.5, 6) * cue)
    dir.add(a.set(side * 0.21, 0.84, 0.64).multiplyScalar(1 - dir.length())).normalize()
    gimbal.visible = !ride
    mount.visible = ride
    const anchor = ride ? mount : hero
    if (tip.parent !== anchor) {
      anchor.add(hilt, tip)
      hilt.position.set(0, ride ? 0 : 0.12, ride ? -0.74 : 0)
      tip.position.set(0, ride ? 0 : 0.478, ride ? 1.82 : 0)
    }
    if (ride) {
      q.worldToLocal(left.getWorldPosition(a))
      q.worldToLocal(right.getWorldPosition(b))
      root.position.lerpVectors(a, b, 0.5)
      root.position.y = Math.min(a.y, b.y) - 0.164
      dir.subVectors(a, b).setY(0).normalize()
      // Stay forward-facing as the feet cross during landing.
      const yaw = Math.asin(T.MathUtils.clamp(dir.x * T.MathUtils.clamp(dir.z * 5, -1, 1), -0.48, 0.48))
      mount.rotation.y = yaw
      const deploy =
        clip === 'Sword_Flight_Takeoff' ? ease(p, 0, 0.35) : clip === 'Sword_Flight_Land' ? 1 - ease(p, 0.18, 0.52) : 1
      mount.scale.set(0.5 + 0.5 * deploy, 1, 0.32 + 0.68 * deploy)
      mount.material.depthWrite = deploy >= 0.999
      mount.material.uniforms.gain.value = deploy
      mount.material.uniforms.flow.value = p
    }
    gimbal.quaternion.setFromUnitVectors(up, dir)
    bank.rotation.y = ride ? Math.PI * 0.5 : side * (0.23 + 0.84 * Math.sin(4 * t) * cue)
    wake.visible = root.visible && !ride && speed > 1.2 && cue > 0.05
    if (wake.visible) {
      for (let i = 0; i < count; i++) {
        const k = i / (count - 1)
        path(Math.max(0, t - 0.114 * k), a)
        const w = (1 - k) * 0.096 * cue
        pos.setXYZ(i * 2, a.x, a.y - w, a.z)
        pos.setXYZ(i * 2 + 1, a.x, a.y + w, a.z)
      }
      pos.needsUpdate = true
    }
    for (const c of changes) {
      const n = c.node
      c.base.copy(n.quaternion)
      if (n.name.startsWith('dtl')) {
        let pulse = 0
        for (const hit of hits) {
          const lag = t - hit.start * meta.duration - 0.034 * c.delay
          if (lag > 0) pulse += Math.exp(-7 * lag) * Math.sin(lag * 17)
        }
        n.rotateX(0.13 * pulse * cue)
        n.rotateZ(side * 0.077 * pulse * cue)
      } else if (n !== hand) {
        const seal = /Index|Middle/.test(n.name)
        n.quaternion.slerp(c.rest, seal ? 0.98 : 0.82)
        if (!seal && !n.name.includes('Thumb')) n.rotateZ(0.35 * cue)
      }
    }
    applied = true
    if (cue > 0) {
      hand.getWorldPosition(a)
      index.getWorldPosition(b)
      dir.subVectors(b, a).normalize()
      target.set(0, 1.23, 3.2)
      q.localToWorld(target).sub(a).normalize()
      hand.parent!.getWorldQuaternion(world).invert()
      turn.setFromUnitVectors(dir.applyQuaternion(world), target.applyQuaternion(world))
      hand.quaternion.premultiply(turn.slerp(identity, 1 - 0.94 * cue))
    }
    model.updateMatrixWorld(true)
    root.updateMatrixWorld(true)
  }
  return { style, restore, pose, hilt, tip }
}
