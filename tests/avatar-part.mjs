// The source is just a short curve in metres. Check the GLBs separately from the generator's geometry checks.
import assert from 'node:assert/strict'
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readGLB } from '../pipelines/avatar/lod.mjs'
import { guideOf, surface } from '../pipelines/avatar/guide-surface.mjs'
import { inspect } from '../pipelines/avatar/guide-check.mjs'
import { makePart } from '../pipelines/avatar/part.mjs'
import { temporary } from './lib/tmp.mjs'
import { animation, of } from './lib/animation.mjs'

const lib = await animation()
const body = lib.dressed(lib.BODIES.figure())
const worn = ['bow-1', 'run-1', 'turn-round-1', 'sit-down-1'].map(name => of(lib, body, name).frames)
let anchorError = 0, poses = 0

const root = temporary('part-').path
const base = { version: 1, kind: 'hair', points: [[0, 0, 0], [0, -0.2, -0.03], [0.03, -0.45, -0.02]],
  segments: 48, width: 0.042, thickness: 0.008, seed: 42, obstacles: [{ a: [0, 0, 0.15], b: [0, -0.5, 0.15], radius: 0.1 }] }
for (const patch of [
  { version: 2 }, { thickness: -1 }, { points: [[0,0,0],[0,0,0]] }, { anchor: 'unknown' }, { segments: 250 },
  { joints: 13 }, { joints: 1 }, { kind: 'accessory', spring: true }, { seed: NaN }, { path: '../asset' },
  { sides: 7 }, { axis: [0,0,0] }, { twist: Infinity }, { obstacles: [true] },
]) assert.throws(() => guideOf({ ...base, ...patch }), /guide/)

const dest = process.argv[2]
if (dest) await mkdir(dest)
for (const kind of ['hair', 'cloth', 'accessory']) {
  const guide = { ...base, kind, width: kind === 'cloth' ? 0.19 : base.width }
  const where = dest ? join(dest, kind) : join(root, kind), repeat = join(root, kind + '-repeat')
  const report = await makePart(guide, where)
  const again = await makePart(guide, repeat)
  assert(report.pass, JSON.stringify(report.levels.map(l => l.faults)))
  assert.deepEqual(report.levels, again.levels)
  const manifest = JSON.parse(await readFile(join(where, 'manifest.json')))
  assert.equal(manifest.approval, 'pending')
  assert.equal(manifest.candidates.length, 3)
  assert.equal((await readdir(where)).filter(f => f.endsWith('.png')).length, 24)
  const loader = new GLTFLoader()
  let triangles = Infinity
  for (const level of report.levels) {
    const { file, iou, checkedBody, views } = level
    assert(checkedBody && level.triangles < triangles)
    triangles = level.triangles
    assert.equal(views.length, 8)
    assert.equal(level.rating, 'candidate', String(iou))
    assert.equal((await readFile(join(where, views[1]))).readUInt32BE(), 0x89504e47)
    const bytes = await readFile(join(where, file))
    assert(bytes.equals(await readFile(join(repeat, file))))
    const { json } = readGLB(bytes)
    assert.equal(json.extras.studioPart.source, manifest.source)
    assert.equal(json.extras.studioPart.kind, kind)
    assert.equal(json.extras.studioPart.lod, level.lod)
    const springs = json.extensions?.VRMC_springBone?.springs
    assert.equal(springs?.[0].joints.length ?? 0, kind === 'accessory' ? 0 : 5)
    const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
    let mesh
    scene.traverse(n => { if (n.isSkinnedMesh) mesh = n })
    const { skeleton, geometry } = mesh
    assert.equal(skeleton.bones.length, kind === 'accessory' ? 1 : 5)
    assert.equal(geometry.index.count, triangles * 3)
    assert.equal(geometry.attributes.uv.count, level.vertices)
    assert.equal(geometry.attributes._studio_mask.count, level.vertices)
    const original = new T.Vector3(), now = new T.Vector3()
    const { skinWeight: weights, skinIndex: indices } = geometry.attributes
    for (let v = 0; v < level.vertices; v++) {
      let sum = 0
      for (let k = 0; k < weights.itemSize; k++) {
        const w = weights.getComponent(v, k)
        if (!w) continue
        const i = indices.getComponent(v, k)
        assert(w > 0 && i < skeleton.bones.length)
        sum += w
      }
      assert(weights.itemSize <= 4 && Math.abs(1 - sum) < 1e-5)
    }
    // The part has an isolated rig. An anchor can carry it across a turn or a deep
    // bend without borrowing weights from the body's left or right leg.
    const anchor = manifest.guide.anchor, parent = new T.Group()
    parent.add(scene)
    for (const clip of worn) for (const frame of clip) {
      parent.position.copy(frame.at.get(anchor))
      parent.quaternion.copy(frame.turn.get(anchor))
      parent.updateMatrixWorld(true)
      poses++
      for (let v = 0; v < level.vertices; v++) {
        mesh.getVertexPosition(v, now).applyMatrix4(mesh.matrixWorld)
        original.fromBufferAttribute(geometry.attributes.position, v).applyQuaternion(parent.quaternion).add(parent.position)
        anchorError = Math.max(anchorError, now.distanceTo(original))
      }
    }
    parent.remove(scene)
    assert(anchorError < 1e-5, 'anchor drift in metres: ' + anchorError)
    for (const [bend, turn] of [[0, 0], [0.6, 0], [-0.5, 0.25], [0.2, 1.3], [1.2, -0.4]]) {
      skeleton.bones.forEach((b, i) => b.rotation.set(bend / skeleton.bones.length, i ? 0 : turn, 0))
      scene.updateMatrixWorld(true)
      let furthest = 0
      for (let i = 0; i < level.vertices; i++) {
        original.fromBufferAttribute(geometry.attributes.position, i)
        mesh.getVertexPosition(i, now)
        assert(now.length() < 0.7)
        furthest = Math.max(furthest, original.distanceTo(now))
      }
      assert(bend || turn ? furthest > 0.015 : furthest < 1e-6)
    }
  }
  if (dest) await writeFile(join(dest, kind + '.json'), JSON.stringify(guide))
  await assert.rejects(makePart(guide, where), /new folder/)
  console.log(kind, report.elapsedMs, 'ms', report.levels.map(l => [l.triangles, Math.min(...l.iou).toFixed(3), l.geometryBytes]))
}
console.log('avatar-part: bow, run, turn and sit', poses, 'anchored poses, worst mm', anchorError * 1000)
const blocked = join(root, 'blocked')
const bad = await makePart({ ...base, obstacles: [{ a: [0,0,0], b: [0,-0.5,0], radius: 0.08 }] }, blocked)
assert(!bad.pass && bad.levels.every(l => l.faults.body > 0))
assert(!(await readdir(blocked)).some(s => s.endsWith('.glb')))
const cancelled = new AbortController()
const task = makePart(base, join(root, 'gone'), cancelled.signal)
setImmediate(() => cancelled.abort())
await assert.rejects(task, { name: 'AbortError' })
assert(!(await readdir(root)).some(name => name === 'gone' || name.startsWith('.part-')))
const g = guideOf({ ...base, points: [[-0.1,0,0],[0.1,-0.25,0],[0.1,0,0],[-0.1,-0.25,0]], obstacles: [] })
assert(inspect(g, surface(g, 0)).faults.crossings > 0)
// Moving a cap rim into the other UV island can keep both triangles wound correctly.
const overlap = surface(guideOf(base), 0)
const rim = (overlap.n + 1) * (overlap.m + 1) + 1 + overlap.m / 2
assert(Math.abs(overlap.uv[2 * rim] - 0.35) < 1e-5)
overlap.uv[2 * rim] = 0.85
assert.equal(inspect(guideOf(base), overlap).faults.uv, 2, 'both faces crossing the cap atlas boundary')
const mesh = surface(guideOf(base), 0)
mesh.weights.fill(0, 0, 4)
mesh.uv[0] = 2
mesh.indices[0] = mesh.indices[1]
const { faults } = inspect(guideOf(base), mesh)
assert(faults.skin && faults.area && faults.uv)
console.log('avatar-part: repeatable GLBs, bounded weights, four bends, invalid guides and collisions, cancellation OK')
