// Props on a character as the project declares them (packages/project-api/characters.ts AttachPoint, Attachment,
// Rig.fitted), in Node with three.js objects and no browser. The VRM stand (apps/studio/vrm-stand.ts) uses these helpers
// (apps/studio/characters/attach.ts) and nothing else to hang props, so they decide what any project can hold:
//   - none: no props at all (left out, empty), nothing moves and nothing breaks
//   - left hand, right hand, and two weapons at once, on the normalized bones a motion drives
//   - raw bones (the skin's), kept apart from the normalized ones of the same name
//   - a rig with no humanoid (a creature): props on any named node; a humanoid point on it hangs nothing and warns
//   - fitted props taken off at play go back on the node they hung from, whichever it was
//   - the Tạ Hồi Yến cycle as the demo declares it (fitted XuyenVu on the raw right hand, the held sword on the
//     normalized right hand): rest -> play -> rest -> play keeps one sword on her at a time
//   node tests/attachments.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import { attachPoint, hold, letGo, putBack, takeOff } from '../apps/studio/characters/attach.ts'

/** A humanoid-like model: raw and normalized bones by VRM name, as three-vrm gives them. */
function humanoid() {
  const scene = new T.Group()
  const raw = {}, norm = {}
  for (const name of ['hips', 'leftHand', 'rightHand']) {
    raw[name] = Object.assign(new T.Object3D(), { name: 'raw_' + name })
    norm[name] = Object.assign(new T.Object3D(), { name: 'norm_' + name })
    scene.add(raw[name])
    scene.add(norm[name])
  }
  return {
    scene, raw, norm,
    humanoid: { getRawBoneNode: (n) => raw[n] ?? null, getNormalizedBoneNode: (n) => norm[n] ?? null },
  }
}
const prop = (name) => Object.assign(new T.Object3D(), { name })
const warnings = []
console.warn = (...a) => warnings.push(a)

// ---- none
{
  const m = humanoid()
  assert.equal(hold(m, undefined), 0)
  assert.equal(hold(m, []), 0)
  letGo(undefined)
  letGo([])
  assert.deepEqual(takeOff(m, undefined), [])
  assert.deepEqual(takeOff(m, ['NoSuchProp']), [], 'a fitted name the model lacks takes nothing off')
  putBack([])
  assert.equal(warnings.length, 0)
}

// ---- right hand, left hand, two weapons, on the normalized bones
{
  const m = humanoid()
  const right = prop('right'), left = prop('left')
  assert.equal(hold(m, [{ prop: right, at: { bone: 'rightHand' } }]), 1)
  assert.equal(right.parent, m.norm.rightHand, 'right hand: the normalized bone')
  letGo([{ prop: right, at: { bone: 'rightHand' } }])
  assert.equal(right.parent, null)

  assert.equal(hold(m, [{ prop: left, at: { bone: 'leftHand' } }]), 1)
  assert.equal(left.parent, m.norm.leftHand, 'left hand: the normalized bone')
  letGo([{ prop: left, at: { bone: 'leftHand' } }])

  const pair = [{ prop: right, at: { bone: 'rightHand' } }, { prop: left, at: { bone: 'leftHand' } }]
  right.position.set(0.1, 0, 0)
  assert.equal(hold(m, pair), 2, 'two weapons')
  assert.equal(right.parent, m.norm.rightHand)
  assert.equal(left.parent, m.norm.leftHand)
  assert.deepEqual(right.position.toArray(), [0.1, 0, 0], 'a prop keeps its place on its point')
  letGo(pair)
  assert.ok(!right.parent && !left.parent)
}

// ---- raw bones are their own points
{
  const m = humanoid()
  assert.equal(attachPoint(m, { bone: 'rightHand', raw: true }), m.raw.rightHand)
  assert.equal(attachPoint(m, { bone: 'rightHand' }), m.norm.rightHand)
  assert.equal(attachPoint(m, { bone: 'tail' }), undefined, 'a bone the humanoid lacks')
}

// ---- a rig with no humanoid: any named node
{
  const scene = new T.Group()
  const jaw = Object.assign(new T.Object3D(), { name: 'Jaw' })
  const claw = Object.assign(new T.Object3D(), { name: 'Claw.L' })
  scene.add(jaw)
  jaw.add(claw)
  const creature = { scene }
  const gem = prop('gem'), blade = prop('blade')
  assert.equal(attachPoint(creature, { node: 'Claw.L' }), claw)
  assert.equal(hold(creature, [{ prop: gem, at: { node: 'Jaw' } }, { prop: blade, at: { node: 'Claw.L' } }]), 2)
  assert.equal(gem.parent, jaw)
  assert.equal(blade.parent, claw)
  warnings.length = 0
  const orphan = prop('orphan')
  assert.equal(hold(creature, [{ prop: orphan, at: { bone: 'rightHand' } }]), 0, 'no humanoid: a bone point hangs nothing')
  assert.equal(orphan.parent, null)
  assert.equal(warnings.length, 1, 'and says so')
  assert.equal(hold(creature, [{ prop: orphan, at: { node: 'Wing' } }]), 0, 'a node the model lacks')
  letGo([{ prop: gem, at: { node: 'Jaw' } }, { prop: blade, at: { node: 'Claw.L' } }])
  assert.ok(!gem.parent && !blade.parent)
  // A fitted prop on a creature goes back where it hung.
  const saddle = prop('Saddle')
  jaw.add(saddle)
  const off = takeOff(creature, ['Saddle'])
  assert.equal(saddle.parent, null)
  putBack(off)
  assert.equal(saddle.parent, jaw)
}

// ---- fitted props: several, each back on its own node
{
  const m = humanoid()
  const sheath = prop('Sheath'), charm = prop('Charm')
  m.raw.hips.add(sheath)
  m.raw.leftHand.add(charm)
  const off = takeOff(m, ['Sheath', 'Charm'])
  assert.equal(off.length, 2)
  assert.ok(!sheath.parent && !charm.parent)
  putBack(off)
  assert.equal(sheath.parent, m.raw.hips)
  assert.equal(charm.parent, m.raw.leftHand)
}

// ---- A fighter as Studio Demo's package declares Tạ Hồi Yến: a sword on her in the file, another one made with the motion
{
  const m = humanoid()
  // ?equip=xuyen-vu: fit() hangs the fitting copy on the raw right hand.
  const fitting = prop('XuyenVu')
  m.raw.rightHand.add(fitting)
  const rig = { fitted: ['XuyenVu'] }
  const swords = () => { let n = 0; m.scene.traverse((o) => { if (o.name === 'XuyenVu') n++ }); return n }
  // First play: the fitting copy comes off, the motion is made and puts its sword on the normalized hand.
  let fitted = takeOff(m, rig.fitted)
  const sword = prop('XuyenVu')
  m.norm.rightHand.add(sword)
  const held = [{ prop: sword, at: { bone: 'rightHand' } }]
  assert.equal(swords(), 1, 'playing: one sword')
  assert.equal(sword.parent, m.norm.rightHand)
  for (let round = 0; round < 2; round++) {
    // Rest: the held sword off, the fitting copy back on the raw hand.
    letGo(held)
    putBack(fitted)
    assert.equal(fitting.parent, m.raw.rightHand, 'rest: the fitting copy on the raw right hand')
    assert.equal(swords(), 1, 'rest: one sword')
    // Play again: the fitting copy off, the held sword back on the normalized hand.
    fitted = takeOff(m, rig.fitted)
    assert.equal(hold(m, held), 1)
    assert.equal(sword.parent, m.norm.rightHand, 'playing: the sword on the normalized right hand')
    assert.equal(fitting.parent, null)
    assert.equal(swords(), 1, 'playing again: one sword')
  }
}
console.log('attachments: none, left, right, two, raw, non-humanoid, fitted and the Tạ Hồi Yến cycle ok')
