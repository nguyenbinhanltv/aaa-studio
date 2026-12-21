// Step 02. After rig-design.mjs, run with the same AAA_HOI_YEN_VRM.
// Build a separate rest skeleton. Never rotate the original bones under a bound mesh.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Bone, Matrix4, Quaternion, Vector3, MathUtils } from 'three'
import { TA_HOI_YEN } from '../../projects/studio-demo/content/characters/ta-hoi-yen.ts'

const dir = 'work/ta-hoi-yen'
const plan = JSON.parse(readFileSync(dir + '/01/rig.json'))
const audit = JSON.parse(readFileSync(dir + '/00/audit.json'))
const bytes = readFileSync(process.env.AAA_HOI_YEN_VRM || TA_HOI_YEN.file)
const source = createHash('sha256').update(bytes).digest('hex')
for (const hash of [plan.source, audit.source, TA_HOI_YEN.sha256]) assert.equal(source, hash)
const jsonLength = bytes.readUInt32LE(12)
const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength))
const skin = gltf.skins[0]
const accessor = gltf.accessors[skin.inverseBindMatrices]
const view = gltf.bufferViews[accessor.bufferView]
assert(accessor.type === 'MAT4' && accessor.componentType === 5126 && !view.byteStride)
assert.equal(accessor.count, plan.export.joints.length)
const start = bytes.byteOffset + 28 + jsonLength + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
const inverses = new Float32Array(bytes.buffer, start, 16 * accessor.count)
const { joints, bySlot } = plan.export
const original = new Map(), author = new Map(), nodeByName = new Map()
for (const { index, node, name } of joints) {
  const src = gltf.nodes[node]
  assert.equal(skin.joints[index], node)
  assert.equal(src.name, name)
  assert(!src.matrix)
  const bone = new Bone()
  bone.name = name
  if (src.translation) bone.position.fromArray(src.translation)
  if (src.rotation) bone.quaternion.fromArray(src.rotation)
  if (src.scale) bone.scale.fromArray(src.scale)
  original.set(name, bone)
  nodeByName.set(name, src)
  author.set(name, new Bone())
  author.get(name).name = name
}
for (const { name, parent, node } of joints) {
  if (!parent) { assert.equal(name, 'root'); continue }
  assert(nodeByName.get(parent).children.includes(node))
  for (const tree of [original, author]) tree.get(parent).add(tree.get(name))
}
original.get('root').updateMatrixWorld(true)
const pos = (tree, name) => new Vector3().setFromMatrixPosition(tree.get(name).matrixWorld)
const axis = (q, k) => new Vector3().setComponent(k, 1).applyQuaternion(q)
const rotation = bone => bone.getWorldQuaternion(new Quaternion()).normalize()
const frame = new Map()
const slots = Object.fromEntries(Object.entries(bySlot).map(([slot, name]) => [name, slot]))
const report = { lengthsMm: {}, rollDeg: {}, symmetryMm: {}, maxPivotMm: 0, maxAxisDeg: 0,
  maxBindResidual: 0, maxRebuiltResidual: 0, maxSkinMatrixDelta: 0, maxAuditMm: 0 }

// Preserve each measured pivot, including the different forearm lengths. Use +Y down
// the segment. Project character up onto arms and character forward onto legs.
// Draw no bend plane from collinear shoulder, elbow and wrist landmarks.
const align = new Map()
for (const side of ['left', 'right']) {
  for (const [keys, reference] of [
    [['Shoulder','UpperArm','LowerArm','Hand','MiddleProximal'], [0,1,0]],
    [['UpperLeg','LowerLeg','Foot','Toes'], [0,0,1]],
  ]) {
    for (let i = 0; i < keys.length - 1; i++) {
      const name = bySlot[side + keys[i]], next = bySlot[side + keys[i+1]]
      assert.equal(original.get(next).parent.name, name)
      const y = pos(original, next).sub(pos(original, name))
      report.lengthsMm[name] = 1000 * y.length()
      y.normalize()
      const x = y.clone().cross(new Vector3(...reference))
      assert(x.lengthSq() > 1e-6)
      x.normalize()
      const z = x.clone().cross(y)
      align.set(name, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).normalize())
    }
  }
}
const raw = new Map(), controls = new Map()
original.get('root').traverse(bone => {
  const { name } = bone
  const parent = bone.parent?.name
  const q = rotation(bone), aligned = align.get(name) ?? q
  raw.set(name, q)
  controls.set(name, aligned)
  const ctrl = author.get(name)
  const inverseParent = parent ? controls.get(parent).clone().invert() : new Quaternion()
  ctrl.position.copy(pos(original, name))
  if (parent) ctrl.position.sub(pos(original, parent)).applyQuaternion(inverseParent)
  ctrl.quaternion.copy(inverseParent).multiply(aligned).normalize()
  // This constant right-side offset converts an author's world orientation to the
  // original joint frame. The target keeps its own local translations and scales.
  frame.set(name, aligned.clone().invert().multiply(q).normalize())
})
author.get('root').updateMatrixWorld(true)
function roll(tree, a, b) {
  const qa = rotation(tree.get(a)), qb = rotation(tree.get(b))
  const transport = new Quaternion().setFromUnitVectors(axis(qa, 1), axis(qb, 1))
  return MathUtils.radToDeg(axis(qa, 2).applyQuaternion(transport).angleTo(axis(qb, 2)))
}
for (const side of ['left', 'right']) {
  for (const [a,b] of [['UpperArm','LowerArm'],['LowerArm','Hand'],['UpperLeg','LowerLeg'],['LowerLeg','Foot']]) {
    const pair = [bySlot[side+a], bySlot[side+b]]
    report.rollDeg[pair.join(' / ')] = { source: roll(original, ...pair), author: roll(author, ...pair) }
  }
}
const centerX = pos(original, 'hips').x
for (const key of Object.keys(bySlot).filter(k => k.startsWith('left'))) {
  const a = pos(original, bySlot[key]), b = pos(original, bySlot['right' + key.slice(4)])
  a.x = 2 * centerX - a.x
  report.symmetryMm[key.slice(4)] = a.distanceTo(b) * 1000
}

// Verify the actual child-local transforms by rebuilding the export hierarchy.
const rebuilt = new Map(), restored = new Map()
const residual = m => Math.max(...m.elements.map((v,i) => Math.abs(v - (i % 5 === 0 ? 1 : 0))))
author.get('root').traverse(ctrl => {
  const { name } = ctrl, parent = ctrl.parent?.name
  const src = original.get(name), point = pos(author, name)
  report.maxPivotMm = Math.max(report.maxPivotMm, 1000 * point.distanceTo(pos(original, name)))
  if (slots[name]) report.maxAuditMm = Math.max(report.maxAuditMm, 1000 * point.distanceTo(new Vector3(...audit.rest[slots[name]])))
  const world = rotation(ctrl).multiply(frame.get(name)).normalize()
  restored.set(name, world)
  report.maxAxisDeg = Math.max(report.maxAxisDeg, MathUtils.radToDeg(world.angleTo(raw.get(name))))
  // Apply the local change to the exact imported TRS, rather than decomposing
  // a world matrix with inherited scale back into a replacement bind pose.
  const local = parent ? restored.get(parent).clone().invert().multiply(world) : world.clone()
  const rest = parent ? raw.get(parent).clone().invert().multiply(raw.get(name)) : raw.get(name).clone()
  const delta = local.multiply(rest.invert()).normalize()
  const m = new Matrix4().compose(src.position, delta.multiply(src.quaternion), src.scale)
  if (parent) m.premultiply(rebuilt.get(parent))
  rebuilt.set(name, m)
})
const bones = joints.map(({ name, parent, index }) => {
  const ctrl = author.get(name)
  const inverse = new Matrix4().fromArray(inverses, index*16)
  // Knot anchors already have a small non-identity bind residual in the approved VRM.
  // Compare each reconstructed skin matrix against the source, including that residual.
  const before = original.get(name).matrixWorld.clone().multiply(inverse)
  const after = rebuilt.get(name).clone().multiply(inverse)
  report.maxBindResidual = Math.max(report.maxBindResidual, residual(before))
  report.maxRebuiltResidual = Math.max(report.maxRebuiltResidual, residual(after))
  report.maxSkinMatrixDelta = Math.max(report.maxSkinMatrixDelta,
    ...after.elements.map((v,i) => Math.abs(v - before.elements[i])))
  return { name, parent, index, slot: slots[name], translation: ctrl.position.toArray(),
    rotation: ctrl.quaternion.toArray(), worldToSourceOffset: frame.get(name).toArray() }
})
assert(bones.length === 81 && rebuilt.size === bones.length && align.size === 14)
assert(report.maxPivotMm < .001 && report.maxAuditMm < .001 && report.maxAxisDeg < .001)
assert(report.maxSkinMatrixDelta < 1e-6 && report.maxRebuiltResidual <= report.maxBindResidual + 1e-6)
assert(Object.values(report.rollDeg).every(v => v.author < 1))
mkdirSync(dir + '/02', { recursive: true })
writeFileSync(dir + '/02/skeleton.json', JSON.stringify({ source, units: 'm', bones, report }, null, 2) + '\n')
console.log(report)
