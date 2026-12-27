// What lies under one point of the picture (apps/studio/pick.ts, docs/planning/humanoit.md, HU12). In Node, without a browser.
//   node tests/studio-pick.mjs
// The figure of tests/lib/rigged-glb.mjs, posed by a clip and by a shape of its face, stands 300 m under the middle of the
// world, as on the neutral stage. At 20 fixed spots, and all over the picture, the first hit is the one the search of
// three.js finds, for one side of a material, the other and both, also mirrored. Then: what is put away, an outline and a
// shadow are looked through; the order from front to back; the bone that moves the spot; a ring beside, over and off the figure;
// and one search of a figure of 84,000 triangles is told in milliseconds.
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { riggedGlb, turned } from './lib/rigged-glb.mjs'
import { named, picker } from '../apps/studio/pick.ts'

const say = (...a) => console.log('[studio-pick]', ...a)
const clip = [{ name: 'pose', tracks: [
  { name: 'leftUpperArm.quaternion', times: [0, 1], values: [...turned(2, -50), ...turned(2, -50)] },
  { name: 'rightLowerArm.quaternion', times: [0, 1], values: [...turned(1, 80), ...turned(1, 80)] },
  { name: 'spine.quaternion', times: [0, 1], values: [...turned(0, 20), ...turned(0, 20)] },
] }]
const file = riggedGlb((n) => n, clip), gltf = await new Promise((done, fail) => new GLTFLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '', done, fail))
const figure = gltf.scene, mixer = new T.AnimationMixer(figure)
mixer.clipAction(gltf.animations[0]).play()
mixer.setTime(0.5)
const stage = new T.Group()
stage.position.set(0, 300, -70)
stage.add(figure)
const meshes = []
figure.traverse((o) => o.isMesh && meshes.push(o))
const shaped = meshes.find((m) => m.morphTargetInfluences?.length)
if (shaped) shaped.morphTargetInfluences[0] = 0.7
say(meshes.length, 'meshes,', meshes.reduce((n, m) => n + (m.geometry.index?.count ?? 0) / 3, 0), 'triangles,', shaped ? 'a shape of the face at 0.7' : 'no shapes')

const camera = new T.PerspectiveCamera(30, 16 / 9, 0.1, 100)
const look = (x, y, z) => {
  camera.position.set(x, 300 + y, z - 70)
  camera.lookAt(0, 300.95, -70)
  camera.updateMatrixWorld(true)
}
const caster = new T.Raycaster()
/** The first hit of three.js. */
const theirs = (x, y) => {
  caster.setFromCamera(new T.Vector2(x, y), camera)
  return caster.intersectObjects(meshes, false)[0]
}
const same = (x, y, pick, where) => {
  const mine = pick.at(x, y)[0], is = theirs(x, y)
  assert.equal(!!mine, !!is, `${where} at ${x}, ${y}: ${mine ? 'a hit' : 'nothing'}`)
  if (!is) return 0
  // Two faces may lie in one plane: the place is what counts.
  assert.ok(Math.abs(mine.far - is.distance) < 1e-4 && mine.point.distanceTo(is.point) < 1e-4, `${where} at ${x}, ${y}: ${mine.far} m, three.js ${is.distance} m`)
  return 1
}

// ---- As three.js, from all sides
const SPOTS = Array.from({ length: 20 }, (_, i) => [(((i * 7) % 20) / 20 - 0.5) * 0.7, (((i * 13) % 20) / 20 - 0.5) * 1.3])
for (const [side, name] of [[T.FrontSide, 'the front'], [T.BackSide, 'the back'], [T.DoubleSide, 'both sides']])
  for (const mirrored of [false, true]) {
    for (const m of meshes) for (const x of [m.material].flat()) x.side = side
    figure.scale.x = mirrored ? -1 : 1
    stage.updateMatrixWorld(true)
    let fixed = 0, all = 0
    for (const eye of [[0, 1, 4], [3, 2, -2], [-2.5, 0.3, 1]]) {
      look(...eye)
      const pick = picker([stage], camera)
      for (const [x, y] of SPOTS) fixed += same(x, y, pick, name)
      for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) all += same((i / 20 - 1) * 0.6, j / 20 - 1, pick, name)
    }
    assert.ok(fixed >= 10 && all > 300, `${name}: ${fixed} of 60 spots and ${all} of 4800 points meet the figure`)
  }
for (const m of meshes) for (const x of [m.material].flat()) x.side = T.FrontSide
figure.scale.x = 1
say('the first hit is the one of three.js, in front, behind, on both sides and mirrored')

// ---- What it says of a spot
stage.updateMatrixWorld(true)
look(0, 1, 4)
const spot = (name) => figure.getObjectByName(name).getWorldPosition(new T.Vector3()).project(camera)
const between = (a, b) => spot(a).lerp(spot(b), 0.5)
for (const [from, to] of [['leftLowerArm', 'leftHand'], ['rightUpperLeg', 'rightLowerLeg'], ['leftUpperArm', 'leftLowerArm']]) {
  const p = between(from, to), [hit] = picker([stage], camera).at(p.x, p.y)
  assert.equal(hit?.bone, from, `the bone half way from ${from} to ${to}`)
}
// Three sheets before the body: a mirror's glass, one that is put away, an outline and a shadow are looked through.
const sheet = (z, options, name) => Object.assign(new T.Mesh(new T.PlaneGeometry(2, 2), Object.assign(new T.MeshBasicMaterial({ name }), options)), { name }).translateY(1).translateZ(z)
const front = [sheet(1.5, {}, 'glass'), sheet(1.4, { visible: false }, 'away'), sheet(1.3, { isOutline: true }, 'line'), sheet(1.2, { colorWrite: false }, 'mask'), sheet(1.1, {}, 'coat'), sheet(1, {}, 'lining'), sheet(0.9, {}, 'fourth')]
const hidden = sheet(1.6, {}, 'hidden')
hidden.visible = false
stage.add(...front, hidden)
stage.updateMatrixWorld(true)
// One hangs on a bone.
figure.getObjectByName('chest').attach(front[0])
assert.deepEqual(picker([stage], camera).at(0, 0).map((h) => [h.material.name, h.mesh.name, h.bone]), [['glass', 'glass', 'chest'], ['coat', 'coat', ''], ['lining', 'lining', '']], 'three materials, from front to back')
for (const s of [...front, hidden]) s.removeFromParent()
// Wireframe takes the body off every layer (apps/studio/rig.ts) and draws a copy of the Studio's own in its place: the body is what lies there. A figure that is
// put away whole, or stands under something that is, is nowhere.
const chest = between('chest', 'neck'), names = () => picker([figure], camera).at(chest.x, chest.y).map(named), was = names()
assert.deepEqual([was.length > 0, was[0].bone], [true, 'chest'], 'the chest, by its names')
const hid = meshes.filter((m) => m.visible), copies = hid.map((m) => { const c = m.clone(); c.material = new T.MeshBasicMaterial({ name: 'wire' }); c.userData = { studio: true }; m.parent.add(c); m.layers.mask = 0; m.userData.studioHidden = true; return c })
assert.deepEqual(names(), was, 'the same names in wireframe')
for (const c of copies) c.removeFromParent()
for (const m of hid) { m.layers.set(0); delete m.userData.studioHidden }
stage.visible = false
assert.deepEqual(names(), [], 'nothing of a figure whose stand is put away')
stage.visible = true
say('the bone that moves the spot; three materials from front to back, past what does not show')

// ---- A ring
const pick = picker([stage], camera), ring = (x, y, r) => Array.from({ length: 24 }, (_, i) => [x + (r * 9 / 16) * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)])
const arm = between('leftLowerArm', 'leftHand')
assert.equal(pick.inside(ring(arm.x, arm.y, 0.1))[0].bone, 'leftLowerArm', 'a ring round the arm')
const beside = ring(arm.x, arm.y - 0.12, 0.2)
assert.equal(pick.at(arm.x, arm.y - 0.12).length, 0, 'the middle of the ring beside the arm is empty')
assert.match(pick.inside(beside)[0].bone, /^left(LowerArm|Hand)$/, 'a ring whose middle misses the arm')
assert.deepEqual([pick.inside(ring(0.8, 0.8, 0.1)), pick.inside([])], [[], []], 'a ring off the figure, and none')
say('a ring names what is in its middle, or the nearest of the figure inside it')

// ---- A figure of 84,000 triangles
const many = new T.SkinnedMesh(new T.TorusKnotGeometry(0.4, 0.1, 1400, 30), new T.MeshBasicMaterial()), n = many.geometry.attributes.position.count
const bones = Array.from({ length: 60 }, () => new T.Bone())
many.geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i * 7) % 60), 4))
many.geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(Array(n * 4).fill(0.25), 4))
many.add(...bones)
many.bind(new T.Skeleton(bones))
const world = new T.Group().add(many)
world.position.set(0, 300.95, -70)
world.updateMatrixWorld(true)
const time = (f) => { const t = performance.now(); f(); return performance.now() - t }
const once = () => picker([world], camera).at(0.05, 0.1)
once()
const mine = Math.min(...Array.from({ length: 5 }, () => time(once))), slow = time(() => (caster.setFromCamera(new T.Vector2(0.05, 0.1), camera), caster.intersectObject(world)))
say(`${many.geometry.index.count / 3} triangles: ${mine.toFixed(1)} ms, three.js ${slow.toFixed(0)} ms`)
assert.ok(mine < slow / 3, `one search takes ${mine} ms, three.js ${slow} ms`)
say('ok')
