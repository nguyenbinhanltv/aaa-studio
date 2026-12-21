// Step 01. Run tools/audit/ta-hoi-yen.mjs first with AAA_HOI_YEN_VRM set.
// This emits a control specification only. The VRM, its bind hierarchy and the sword stay read-only.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { TA_HOI_YEN } from '../../projects/studio-demo/content/characters/ta-hoi-yen.ts'
import { xuyenVuSword } from '../../projects/studio-demo/content/weapons/xuyen-vu.ts'

const base = 'work/ta-hoi-yen'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const bytes = readFileSync(process.env.AAA_HOI_YEN_VRM || TA_HOI_YEN.file)
assert.equal(digest(bytes), TA_HOI_YEN.sha256)
const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
const audit = JSON.parse(readFileSync(base + '/00/audit.json', 'utf8'))
assert.equal(audit.source, TA_HOI_YEN.sha256)
const vrm = gltf.extensions.VRMC_vrm
const nodes = gltf.nodes
const skin = gltf.skins[0].joints
const parents = new Map()
for (const i of skin) for (const child of nodes[i].children ?? []) {
  assert(!parents.has(child), 'Ambiguous joint parent')
  parents.set(child, i)
}
const bySlot = Object.fromEntries(Object.entries(vrm.humanoid.humanBones).map(([slot, { node }]) => {
  assert(skin.includes(node) && audit.rest[slot], slot)
  return [slot, nodes[node].name]
}))
const weighted = new Set(audit.meshes.flatMap(m => m.bones))
const joints = skin.map((i, index) => ({
  index, node: i, name: nodes[i].name, parent: nodes[parents.get(i)]?.name ?? null,
  weighted: weighted.has(nodes[i].name),
}))
const byName = new Map(joints.map(j => [j.name, j]))
assert.equal(byName.size, 81)
assert.equal(joints.filter(j => j.weighted).length, 75)
assert.equal(Object.keys(bySlot).length, 54)
assert.equal(vrm.lookAt.type, 'bone')
assert.deepEqual(gltf.meshes.flatMap(m => m.extras?.targetNames ?? []), audit.morphs)
assert.equal(audit.morphs.length, 26)

// Rows are in dependency order. An input space is never a second writer.
const controls = []
function group(id, inputs, space, outputs, mode) {
  assert(!controls.some(c => c.id === id), id)
  for (const input of inputs) assert(controls.some(c => c.id === input), id + ' depends on ' + input)
  for (const name of outputs) {
    const joint = byName.get(name)
    assert(joint && !joint.owner, 'Unknown or multiply controlled joint: ' + name)
    joint.owner = id
  }
  controls.push({ id, inputs, space, outputs, mode })
}
function chain(id, inputs, space, slots, mode) {
  const names = slots.map(slot => bySlot[slot])
  for (let i = 1; i < names.length; i++) assert.equal(byName.get(names[i]).parent, names[i - 1])
  group(id, inputs, space, names, mode)
}
group('travel', [], 'world', ['root'], 'external actor XZ and yaw once, root stays at bind')
chain('pelvis', ['travel'], 'actor', ['hips'], 'local weight shift, height and rotation')
for (const side of ['left', 'right']) {
  chain(side + 'Leg', ['pelvis'], 'world contact / actor swing',
    ['UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map(k => side + k),
    'heel and forefoot contacts, knee pole, ankle roll, no stretch')
}
chain('torso', ['pelvis'], 'hips', ['spine', 'chest', 'upperChest'], 'FK, distribute turn')
chain('head', ['torso'], 'upperChest', ['neck', 'head'], 'FK, follow aim')
group('gaze', ['head'], 'head', [bySlot.leftEye, bySlot.rightEye], 'one binocular aim, disable automatic tracking')
group('expression', ['head'], 'face', [], 'one mixer for blink, brows, affect and mouth')

const sword = xuyenVuSword()
const sockets = {}
for (const [name, role] of Object.entries({
  Socket_Hand_R: 'primary mount', Socket_Hand_L: 'optional support target',
  Socket_Weapon_Base: 'read only', Socket_Weapon_Tip: 'read only',
})) {
  const hits = sword.getObjectsByProperty('name', name)
  assert.equal(hits.length, 1, name)
  assert.equal(hits[0].parent, sword)
  sockets[name] = { role, position: hits[0].position.toArray() }
}
const spacing = sword.getObjectByName('Socket_Hand_R').position.distanceTo(sword.getObjectByName('Socket_Hand_L').position)
assert(Math.abs(spacing - .16) < 1e-6)
assert.equal(audit.fit.parent, 'handR')
const reach = {}
for (const side of ['right', 'left']) {
  const arm = side + 'Arm'
  const primary = side === 'right'
  chain(arm, primary ? ['torso'] : ['torso', 'sword'], primary ? 'actor' : 'actor / Socket_Hand_L',
    ['Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map(k => side + k),
    primary ? 'FK arc or wrist target, elbow pole' : 'free FK, optional wrist target only within reach')
  for (const digit of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) {
    // VRM thumb metacarpal maps to thumb_proximal, not thumb_intermediate.
    const parts = digit === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']
    chain(side + digit, [arm], bySlot[side + 'Hand'], parts.map(k => side + digit + k),
      digit === 'Thumb' ? 'opposition and curl' : 'spread and individual phalanx curls')
  }
  if (primary) group('sword', [arm], bySlot.rightHand, [], 'fixed palm mount times inverse Socket_Hand_R')

  // In fitXuyenVu the shoulders are still at rest. Use the same wrist-to-grip
  // radius on both sides as a proxy, not a test of a solved two-handed pose.
  const [a,b,c] = ['UpperArm','LowerArm','Hand'].map(k => new Vector3(...audit.rest[side + k]))
  const socket = audit.fit[side]
  const target = a.distanceTo(new Vector3(socket.x, socket.y, socket.z))
  const armLength = a.distanceTo(b) + b.distanceTo(c)
  const gripRadius = Math.hypot(.065, .027, .003)
  reach[side] = { armLength, gripRadius, target, margin: armLength + gripRadius - target }
}
assert(reach.right.margin > 0 && reach.left.margin < 0, 'Reassess support policy for changed fit')
for (const s of gltf.extensions.VRMC_springBone.springs) {
  const names = s.joints.map(j => nodes[j.node].name)
  const parent = byName.get(names[0]).parent
  const driver = byName.get(parent).owner
  names.forEach((name, i) => assert.equal(byName.get(name).parent, i ? names[i - 1] : parent))
  const end = names.pop()
  assert(!byName.get(end).weighted && end.endsWith('_CharakitEnd'))
  group(s.name, [driver], parent, names, 'VRM spring only, reset history on seek')
  byName.get(end).owner = 'passive end'
}
assert(joints.every(j => j.owner))
const design = {
  source: audit.source, units: 'm', up: '+Y', forward: '+Z',
  export: { joints, bySlot, morphs: audit.morphs, additionalBones: 0, exportControls: false },
  controls, weapon: { parent: bySlot.rightHand, sockets, spacing, reach, defaultSupport: false },
}
mkdirSync(base + '/01', { recursive: true })
writeFileSync(base + '/01/rig.json', JSON.stringify(design, null, 2) + '\n')
console.log({ groups: controls.length, joints: joints.length, spacing, reach })
