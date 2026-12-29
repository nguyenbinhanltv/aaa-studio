import assert from 'node:assert/strict'
import { animation } from './lib/animation.mjs'

const { T, scanSkin, correctiveDrivers } = await animation('corrective', '../../apps/studio/avatar/steps/skin-scan')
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
  return { a, b, root, mesh, w, ids, scan, back }
}

for (const width of [0.85, 1.5]) {
  const { a, b, root, mesh, w, ids, scan, back } = make(width)
  assert.deepEqual(scan().report.issues, [])
  w.setXY(12, 0.5, 0.5)
  const across = scan().report.issues[0]
  assert.deepEqual([across.reason, across.part, across.joint, across.first, across.visible], ['across', 'Sleeve', 'leftLowerArm', 12, 0])
  assert.equal(scan(back).report.issues[0].visible, 1)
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
console.log('[avatar-skin] bind, zero/sum, joint, crossing, local volume and occlusion on two shapes, exclusive driver and reset')
