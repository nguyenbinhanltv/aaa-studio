import assert from 'node:assert/strict'
import { VRMSpringBoneJoint, VRMSpringBoneManager } from '@pixiv/three-vrm'
import { animation } from './lib/animation.mjs'

const { springClock, bodyGuards, T } = await animation('secondary', 'body-guards')
function rig() {
  const scene = new T.Group(), map = new Map()
  function bone(name, parent, ...xyz) {
    const child = new T.Bone()
    child.position.set(...xyz)
    parent.add(child)
    map.set(name, child)
    child.name = name
    return child
  }
  const hips = bone('hips', scene, 0, 0.95, 0)
  const chest = bone('chest', hips, 0, 0.34, 0)
  const neck = bone('neck', chest, 0, 0.2, 0)
  const head = bone('head', neck, 0, 0.09, 0)
  const shoulder = bone('leftShoulder', chest, 0.05, 0.08, 0)
  bone('leftUpperArm', shoulder, 0.15, 0, 0)
  const leg = bone('leftUpperLeg', hips, 0.11, 0, 0)
  bone('leftLowerLeg', leg, 0, -0.43, 0)
  const hair = bone('strand', head, 0, 0.05, -0.09), mid = bone('strand-mid', hair, 0, -0.19, -0.03)
  const tip = bone('end', mid, 0, -0.14, -0.02)
  const manager = new VRMSpringBoneManager()
  scene.updateMatrixWorld(true)
  for (const [a, b] of [[hair, mid], [mid, tip]]) {
    const j = new VRMSpringBoneJoint(a, b, { stiffness: 0.72, dragForce: 0.25, gravityPower: 0.6, hitRadius: 0.02 })
    j.center = chest
    manager.addJoint(j)
  }
  manager.setInitState()
  const guards = bodyGuards({ humanoid: { getRawBoneNode: name => map.get(name) }, springBoneManager: manager })
  assert.equal(guards.count, 3)
  const play = springClock(manager, (time, dt) => {
    hips.position.x = 0.4 * Math.sin(time * 8)
    head.rotation.y = 0.8 * Math.cos(time * 4)
    scene.updateMatrixWorld(true)
    manager.update(dt)
  })
  return { play, tip, manager, guards, point() { return tip.getWorldPosition(new T.Vector3()) } }
}
const { play, point, manager, guards } = rig()
let worst = 0
const near = (a, b) => {
  const mm = a.distanceTo(b) * 1000
  worst = Math.max(worst, mm)
  assert(mm <= 5, mm + ' mm')
}
const frames = Array.from({ length: 361 }, (_, i) => { play.at(i / 60); return point() })
assert(frames[12].distanceTo(frames[36]) > 0.1)
play.restart()
for (let i = 0; i < frames.length; i += 2) { play.at(i / 60); near(point(), frames[i]) }
for (const hz of [24, 30, 60, 90, 120]) {
  play.restart()
  for (let i = 0; i <= 6 * hz; i++) {
    play.at(i / hz)
    if ((i * 60) % hz === 0) near(point(), frames[i * 60 / hz])
  }
}
for (const i of [1, 254, 30, 80, 2, 344, 60, 111, 365 - 5, 119, 7, 0]) {
  play.at(i / 60)
  near(point(), frames[i])
}
globalThis.requestAnimationFrame = (fn) => setImmediate(fn)
play.at(0.6)
const tracks = await play.sample(361, () => play.hold(), () => true)
assert.equal(tracks.length, 2)
near(point(), frames[36])
const q = new T.Quaternion()
for (let i = 0; i <= 360; i += 13) {
  play.at(i / 60)
  play.bones.forEach((b, k) => assert(b.quaternion.angleTo(q.fromArray(tracks[k], 4 * i).normalize()) < 1e-5))
}
assert.equal(await play.sample(3, () => play.hold(), () => false), undefined)
assert(guards.contacts().every(c => c.mm > 0 && Number.isFinite(c.mm)))
guards.remove()
assert([...manager.joints].every(j => !j.colliderGroups.length && j.limit === null))
console.log('[motion-secondary] 24/30/60/90/120 Hz, seeks, clip reset, centre space, capsules removed, bake, worst mm', worst)
