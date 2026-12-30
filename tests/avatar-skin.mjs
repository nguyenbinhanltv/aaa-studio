import assert from 'node:assert/strict'
import { animation } from './lib/animation.mjs'

const { T, BODIES, scanSkin, correctiveDrivers } = await animation('corrective', '../../apps/studio/avatar/steps/skin-scan')
function make(width) {
  const root = new T.Group()
  const geo = new T.PlaneGeometry(width, 1, 4, 4)
  const n = geo.attributes.position.count
  const a = new T.Bone(), b = new T.Bone()
  a.name = 'leftLowerArm'
  b.name = 'rightLowerArm'
  const ids = new T.Uint16BufferAttribute(new Uint16Array(n * 4), 4)
  const w = new T.Float32BufferAttribute(new Float32Array(n * 4), 4)
  geo.setAttribute('skinIndex', ids)
  geo.setAttribute('skinWeight', w)
  for (let i = 0; i < n; i++) { ids.setY(i, 1); w.setX(i, 1) }
  const before = geo.attributes.position.clone()
  before.setZ(12, 0.1)
  before.name = 'Bend'
  geo.morphAttributes.position = [before]
  const mesh = new T.SkinnedMesh(geo, new T.MeshBasicMaterial())
  mesh.name = 'Sleeve'
  root.add(mesh, a, b)
  mesh.bind(new T.Skeleton([a, b]))
  const obstacle = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.1))
  obstacle.position.z = 0.35
  root.add(obstacle)
  const front = new T.PerspectiveCamera(45, 1, 0.001, 1000)
  front.position.z = 3
  const back = front.clone()
  back.position.z = -3
  back.lookAt(0, 0, 0)
  const scan = (camera = front) => scanSkin(root, camera)
  return { a, b, root, mesh, w, ids, scan, back, obstacle }
}

for (const width of [0.85, 1.5]) {
  const { a, b, root, mesh, w, ids, scan, back, obstacle } = make(width)
  assert.deepEqual(scan().report.issues, [])
  w.setXY(12, 0.5, 0.5)
  const across = scan().report.issues[0]
  assert.deepEqual([across.reason, across.part, across.joint, across.first, across.visible], ['across', 'Sleeve', 'leftLowerArm', 12, 0])
  assert.equal(scan(back).report.issues[0].visible, 1)
  obstacle.material.visible = false
  assert.equal(scan().report.issues[0].visible, 1, 'a hidden material cannot hide a skin finding')
  obstacle.material.visible = true
  obstacle.layers.set(1)
  assert.equal(scan().report.issues[0].visible, 1, 'a layer outside the camera cannot hide a skin finding')
  obstacle.layers.set(0)
  const hidden = obstacle.material.clone()
  hidden.visible = false
  // Both faces along the view ray are hidden. Four side walls remain.
  obstacle.material = [...Array(4).fill(obstacle.material), hidden, hidden]
  assert.equal(scan().report.issues[0].visible, 1)
  obstacle.material = obstacle.material[1]
  obstacle.geometry.setDrawRange(0, 0)
  assert.equal(scan().report.issues[0].visible, 1)
  obstacle.geometry.setDrawRange(0, Infinity)
  assert.equal(scan().report.issues[0].visible, 0)
  w.setX(1, 0)
  w.setX(2, 0.5)
  ids.setX(3, 45)
  b.rotation.y = Math.PI
  const report = scan().report
  for (const why of ['empty', 'sum', 'joint', 'volume']) assert(report.issues.some((i) => i.reason === why), why)
  mesh.skeleton.boneInverses[1].makeScale(1, 0, 1)
  assert(scan().report.issues.some((i) => i.reason === 'bind'))
  assert.equal(w.getX(2), 0.5)
  assert.equal(ids.getX(3), 45)

  const data = { version: 1, mode: 'runtime', rig: 'example', targets: [{ mesh: mesh.name, morph: 'Bend', bone: a.name, start: 20, full: 120, gain: 1 }] }
  const node = (id) => id === a.name ? a : null
  const driver = (changes = {}, taken) => correctiveDrivers(root, node, 'example', { ...data, ...changes }, taken)
  for (const changes of [{ rig: 'new' }, { version: 2 }, { mode: 'baked' }, { targets: [...data.targets, ...data.targets] }]) assert(!driver(changes))
  assert(!driver({}, () => true))
  const local = driver()
  assert(local.apply())
  assert.equal(mesh.morphTargetInfluences[0], 0)
  a.rotation.x = 70 * Math.PI / 180
  assert(local.apply())
  assert(Math.abs(mesh.morphTargetInfluences[0] - 0.5) < 1e-8)
  local.reset()
  assert.equal(mesh.morphTargetInfluences[0], 0)
  const other = driver()
  assert(other.apply())
  mesh.morphTargetInfluences[0] = 0.2
  assert.equal(other.apply(), false)
  assert.equal(mesh.morphTargetInfluences[0], 0.2)
}
// The existing dressed figures exercise actual joint maps, including a second VRM
// skeleton. Turning the camera can change which findings show, never the diagnosis.
const stresses = {
  rest: {}, shoulder: { leftUpperArm: ['z', 135] }, elbow: { leftLowerArm: ['y', -145] },
  knee: { leftLowerLeg: ['x', 148] }, twist: { spine: ['y', 120] },
  seat: { leftUpperLeg: ['x', -95], rightUpperLeg: ['x', -95], leftLowerLeg: ['x', 105], rightLowerLeg: ['x', 105] },
}
for (const shape of ['figure', 'small']) {
  const { root, bones, skin, follow } = BODIES[shape]()
  const names = new Map([...(skin ?? bones)].map(([id, bone]) => [bone, id]))
  const rest = new Map([...bones.values()].map((bone) => [bone, bone.quaternion.clone()]))
  for (const [pose, turns] of Object.entries(stresses)) {
    for (const [bone, rotation] of rest) bone.quaternion.copy(rotation)
    for (const [joint, [axis, degrees]] of Object.entries(turns)) {
      const bone = bones.get(joint)
      bone.rotateOnAxis(new T.Vector3().setComponent('xyz'.indexOf(axis), 1), degrees * Math.PI / 180)
    }
    root.updateMatrixWorld(true)
    follow?.()
    let expected
    const seen = []
    for (const [x, z] of [[0, 3], [3, 0], [0, -3], [-3, 0]]) {
      const camera = new T.PerspectiveCamera(42, 1, 0.01, 12)
      camera.position.set(x, 0.8, z)
      camera.lookAt(0, 0.8, 0)
      const { report, visible } = scanSkin(root, camera, names)
      assert.ok(report.vertices > 0 && !report.limited)
      const totals = report.issues.map(({ part, joint, reason, total }) => [part, joint, reason, total]).sort()
      expected ??= totals
      assert.deepEqual(totals, expected)
      assert.ok(report.issues.every((issue, i, all) => issue.visible <= issue.total && (!i || all[i - 1].visible >= issue.visible)))
      seen.push(visible.length / 3)
    }
    const deformation = expected.some(([, , reason]) => reason === 'area' || reason === 'volume')
    assert.equal(deformation, pose !== 'rest', shape + ' ' + pose)
    assert.ok(new Set(seen).size > 1, shape + ' ' + pose + ' has view-dependent findings')
  }
}
console.log('[avatar-skin] 48 dressed views, bind, zero/sum, joint, crossing, local volume and occlusion on two shapes, exclusive driver and reset')
