import assert from 'node:assert/strict'
import { VRMSpringBoneJoint, VRMSpringBoneManager } from '@pixiv/three-vrm'
import { animation } from './lib/animation.mjs'

const { springClock, bodyGuards, deepest, outOf, outOfWall, T, contactSight } =
  await animation('secondary', 'body-guards', 'springs', 'seat', 'contact-sight')
function rig(holdAt = Infinity) {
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
    time = Math.min(time, holdAt)
    hips.position.x = 0.4 * Math.sin(time * 8)
    head.rotation.y = 0.8 * Math.cos(time * 4)
    scene.updateMatrixWorld(true)
    manager.update(dt)
  })
  return { play, tip, manager, guards, map, point() { return tip.getWorldPosition(new T.Vector3()) } }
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
let checked = 0
play.at(0.6)
assert.equal(await play.walk(361, () => play.hold(), () => true, i => {
  assert.equal(checked++, i)
  near(point(), frames[i])
  assert(guards.contacts().every(c => c.mm > 0 && Number.isFinite(c.mm) && c.point.toArray().every(Number.isFinite)))
}), true)
assert.equal(checked, 361)
near(point(), frames[36])
let active = true
assert.equal(await play.walk(361, () => play.hold(), () => active, () => { active = false }), false)
near(point(), frames[36])
await assert.rejects(play.walk(361, () => play.hold(), () => true, i => { if (i === 101) throw Error('lost') }), /lost/)
near(point(), frames[36])
assert.equal(await play.walk(36002, () => play.hold(), () => true, () => assert.fail()), false)
// After the body comes to a halt, the same two joints settle. Check the tip in
// world space for the last second, including across checkpoint boundaries.
const held = rig(2)
assert.equal(held.manager.joints.size, 2)
let jitter = 0, previous
for (let i = 0; i <= 420; i++) {
  held.play.at(i / 60)
  const next = held.point()
  if (i > 360) jitter = Math.max(jitter, next.distanceTo(previous) * 1000)
  previous = next
}
assert.ok(jitter < 0.1, 'motion after settling, mm per frame: ' + jitter)
// Place each capsule start exactly on the tip between simulation steps. This
// checks the reported region, depth and contact point independently of playback.
for (const [name, radius] of [['leftShoulder', 54], ['leftUpperLeg', 65]]) {
  const at = held.point(), bone = held.map.get(name), position = bone.position.clone()
  bone.position.copy(bone.parent.worldToLocal(at.clone()))
  bone.updateWorldMatrix(true, true)
  const hit = held.guards.contacts().find(c => c.name === name)
  // The 630 mm hip-to-head span scales the 620 mm reference radii. The tip adds 20 mm.
  assert.equal(hit?.mm, Math.round((radius * 630 / 620 + 20) * 10) / 10)
  assert.ok(hit.point.distanceTo(at) < 1e-6)
  assert.equal(hit.chain, 'strand-mid')
  bone.position.copy(position)
  bone.updateWorldMatrix(true, true)
}
held.guards.remove()
assert.equal(held.manager.joints.size, 2)
console.log('[motion-secondary] settled tip, max mm per frame:', jitter)
// Compare the unchanged drape measurement with its optional location report.
const base = new T.Group()
const cloth = new T.Bone()
base.add(cloth)
base.position.set(3, 4, 5)
base.updateMatrixWorld(true)
const seat = { top: 0.5, z: [-0.4, 0.4], wide: 0.24, round: 0.01 }
const things = [v => outOf(seat, v), v => outOfWall(-0.6, v)]
for (const [y, z, index, depth] of [[-0.01, 0.7, -1, 0.01], [0.46, 0, 0, 0.04], [0.3, -0.65, 1, 0.05]]) {
  const at = new T.Vector3(0, y, z)
  const read = cb => deepest([[{ at, bone: cloth, weight: 1 }]], base, new T.Matrix4(), things, cb)
  let hit
  const value = read((i, bone, d, p) => { hit = { i, bone, d, p: p.clone() } })
  assert.equal(value, read())
  assert.equal(hit.i, index)
  assert.equal(hit.bone, cloth)
  assert(Math.abs(hit.d - depth) < 1e-6 && hit.p.distanceTo(at) < 1e-6)
}
// A contact can be in frame but behind a sleeve. Move the sleeve on its bone
// without touching the geometry, the last draw or the cached picking volumes.
{
  const eye = new T.PerspectiveCamera(30, 1, 0.01, 10)
  const sight = contactSight(eye), target = new T.Vector3(0.1, 0, -2)
  const cloth = new T.PlaneGeometry(1, 1), fabric = new T.MeshBasicMaterial()
  const bone = new T.Bone()
  cloth.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(16), 4))
  cloth.setAttribute('skinWeight', new T.Float32BufferAttribute(Array.from({ length: 16 }, (_, i) => +(i % 4 === 0)), 4))
  const shirt = new T.SkinnedMesh(cloth, fabric)
  shirt.add(bone)
  shirt.position.z = -1
  shirt.bind(new T.Skeleton([bone]))
  shirt.updateMatrixWorld(true)
  assert.equal(sight(shirt, target), 'covered')
  bone.position.x = 1.2
  shirt.updateMatrixWorld(true)
  assert.equal(sight(shirt, target), 'clear')
  bone.position.x = 0
  shirt.updateMatrixWorld(true)
  assert.equal(sight(shirt, new T.Vector3(0, 0, -0.5)), 'clear')
  fabric.alphaTest = 0.5
  assert.equal(sight(shirt, target), 'uncertain')
  fabric.alphaTest = 0
  fabric.visible = false
  assert.equal(sight(shirt, target), 'clear')
  fabric.visible = true
  shirt.layers.set(1)
  assert.equal(sight(shirt, target), 'clear')
  shirt.layers.set(0)
  cloth.setDrawRange(0, 0)
  assert.equal(sight(shirt, target), 'clear')
  cloth.setDrawRange(0, 6)
  const hidden = new T.MeshBasicMaterial({ visible: false })
  shirt.material = [hidden, fabric]
  cloth.addGroup(0, 6, 0)
  assert.equal(sight(shirt, target), 'clear')
  cloth.groups[0].materialIndex = 1
  assert.equal(sight(shirt, target), 'covered')
  assert.deepEqual(target.toArray(), [0.1, 0, -2])
}
guards.remove()
assert([...manager.joints].every(j => !j.colliderGroups.length && j.limit === null))
console.log('[motion-secondary] 24/30/60/90/120 Hz, seeks, clip reset, centre space, capsules removed, bake, worst mm', worst)
