import * as T from 'three'
import { sampleActing, type Acting } from './xiao-acting'
import type { Expression } from '../../../../packages/renderer/portrait'
import type { QClipName, QClipMeta } from '../vfx/stringblade'
import { gaze } from './xiao-gaze'

const keys = [
  'Focus',
  'BrowTense',
  'Anger',
  'Pain',
  'Call',
  'Smile',
  'Smirk',
  'Calm',
  'BrowUp',
  'Surprise',
  'LipCorners',
] as const

// Single owner for additive acting. Undo corrections before the mixer or
// inertializer samples another pose, including bones without animation tracks.
export function xiaoPerformance(model: T.Object3D) {
  const bone = (name: string) => model.getObjectByName(name)!
  const hand = bone('RightHand'),
    index = bone('RightHandIndex3')
  const spine = bone('Spine2'),
    neck = bone('Neck'),
    head = bone('Head')
  const left = bone('LeftArm'),
    right = bone('RightArm')
  const look = gaze(model, head, neck)
  let face: T.Mesh | undefined
  model.traverse((n) => {
    if ((n as T.Mesh).morphTargetDictionary?.Blink !== undefined) face = n as T.Mesh
  })
  const weights = face?.morphTargetInfluences
  const dictionary = face?.morphTargetDictionary ?? {}
  function set(key: string, value: number) {
    const i = dictionary[key]
    if (weights && i !== undefined) weights[i] = T.MathUtils.clamp(value, 0, 1)
  }
  const changes: { node: T.Object3D; rest: T.Quaternion; base: T.Quaternion; delay: number }[] = []
  model.traverse((node) => {
    if (
      node === spine ||
      node === neck ||
      node === head ||
      node === left ||
      node === right ||
      /^RightHand(Index|Middle|Ring|Pinky|Thumb)|^RightHand$|^dtl_o_(train|tail|sash|sleeve|lock)_/.test(node.name)
    )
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

  const a = new T.Vector3(),
    b = new T.Vector3(),
    dir = new T.Vector3(),
    target = new T.Vector3()
  const world = new T.Quaternion(),
    turn = new T.Quaternion(),
    identity = new T.Quaternion()
  let last: Acting | undefined,
    source: Acting | undefined,
    age = 0,
    previous = '',
    serial = -1
  let fields: (keyof Acting)[] | undefined
  function pose(
    e: Expression,
    dt: number,
    clip: QClipName,
    meta: QClipMeta,
    p: number,
    id: number,
    landed: number,
    snap: boolean,
  ) {
    const c = sampleActing(clip, meta, p, landed)
    fields ??= Object.keys(c) as (keyof Acting)[]
    if (snap || previous !== clip || (!meta.loop && serial !== id)) {
      source = snap ? undefined : last
      age = 0
      previous = clip
      serial = id
    }
    age += dt
    const blend = T.MathUtils.smoothstep(age, 0, clip.includes('Hit_React') ? 0.045 : 0.09)
    if (source && blend < 1) for (const k of fields) c[k] = T.MathUtils.lerp(source[k], c[k], blend)
    last = c
    for (const item of changes) item.base.copy(item.node.quaternion)
    applied = true
    spine.rotateX(c.lean)
    spine.rotateZ(c.roll)
    left.rotateZ(-c.open)
    right.rotateZ(c.open)
    neck.rotateX(c.nod * 0.4)
    head.rotateX(c.nod * 0.6)
    neck.rotateY(c.turn)
    // One-shot gestures use an authored release blink and never inherit
    // an idle blink from a different point on the Studio timeline.
    const recovery = clip === 'Billows_Beneath_Heaven' ? 2.51 / meta.duration : clip === 'Victory_Sheathe' ? .34 : -1
    const lid = (p - recovery) * meta.duration
    const blink = meta.loop ? e.blink : recovery < 0 ? 0 :
      T.MathUtils.smoothstep(lid,0,.067)*(1-T.MathUtils.smoothstep(lid,.089,.194))
    for (const k of keys) set(k, c[k])
    set('Blink', blink)
    look(e, dt, c.look, blink, snap, set)
    for (const item of changes) {
      const n = item.node
      if (n.name.startsWith('dtl')) {
        const lag = 0.034 * item.delay
        let pulse = 0
        for (const h of meta.hitboxWindow) {
          const delay = (p - h.start) * meta.duration - lag
          if (delay > 0) pulse += Math.exp(-7 * delay) * Math.sin(delay * 17)
        }
        const tail = n.name.includes('tail') || n.name.includes('train')
        const flutter = Math.sin(Math.PI * 2 * (p - lag)) * (tail ? 0.021 : 0.012) * c.wind
        const wave = pulse * c.seal
        n.rotateX(0.103 * wave + flutter + 0.012 * c.recoil)
        n.rotateZ((/(_2|_4|Left)$/.test(clip) ? -1 : 1) * 0.061 * wave + flutter * 0.6)
      } else if (n !== hand && n.name.startsWith('RightHand')) {
        const extended = /Index|Middle/.test(n.name)
        n.quaternion.slerp(item.rest, extended ? 0.98 : 0.82)
        if (!extended && !n.name.includes('Thumb')) n.rotateZ(0.35 * c.seal)
      }
    }
    if (c.seal > 0) {
      hand.getWorldPosition(a)
      index.getWorldPosition(b)
      dir.subVectors(b, a).normalize()
      target.set(0, 1.23, 3.2)
      model.localToWorld(target).sub(a).normalize()
      // Only follow a target inside the forward cone. Never overturn the wrist.
      b.subVectors(e.point, a).normalize()
      const follow = T.MathUtils.smoothstep(target.dot(b), 0.52, 0.94)
      target.lerp(b, follow * e.weight * (clip === 'Billows_Beneath_Heaven' ? 0.1 : 0.64)).normalize()
      hand.parent!.getWorldQuaternion(world).invert()
      turn.setFromUnitVectors(dir.applyQuaternion(world), target.applyQuaternion(world))
      hand.quaternion.premultiply(turn.slerp(identity, 1 - 0.94 * c.seal))
    }
    model.updateMatrixWorld(true)
  }
  return { restore, pose }
}
