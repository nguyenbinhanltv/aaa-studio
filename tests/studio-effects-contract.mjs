// The effects capability's contract on the Studio's side (packages/project-api/effects.ts), in Node with no page:
//   layers   apps/studio/vfx/layers.ts knows no object, uniform or layer of its own. With no layers declared it lists
//            none and tunes nothing. A made-up project with other names (a "smoke" layer by object name, a "glow" layer
//            by its uniforms, a "burst" layer by a pool's geometry, a "jolt" shake) hides exactly what it declares for
//            the draw alone, reads and writes its tuned fields, keeps its shake's gain, and its name table finds what
//            was drawn. Studio Demo's own declaration (projects/studio-demo/studio/effects/catalog.ts) keeps the ids
//            and labels the workshop's test reads.
//   rooms    apps/studio/vfx/rooms.ts opens a room the project supplies itself first; a reference-library room only when
//            the project lists it or the library is open there; anything else is refused with its reason.
// Run: node tests/studio-effects-contract.mjs
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import * as THREE from 'three'

async function load(entry, externals = []) {
  const out = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
    external: ['three', ...externals],
  })
  const text = out.outputFiles[0].text.replaceAll(/from "three"/g, `from "${import.meta.resolve('three')}"`)
  return import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'))
}

const { skillLayers } = await load('apps/studio/vfx/layers.ts')
const { LAYERS, TUNE } = await load('projects/studio-demo/studio/effects/catalog.ts')

function shaderHost() {
  const held = {}
  return {
    keyOf: (pick) => (pick(glowMat) ? 'glow-mat' : null),
    hold(key, name, v) {
      if (v === null) delete held[`${key}|${name}`]
      else held[`${key}|${name}`] = v
      return true
    },
    heldValues: () => ({ ...held }),
  }
}
const draw = (scene) => {
  scene.onBeforeRender(null, scene, null, null, null, null)
  const shown = (name) => scene.getObjectByName(name)?.visible
  const state = { smoke: shown('smoke'), glow: shown('glowing'), pool: scene.children.filter((o) => o.name === 'pool').map((m) => m.visible) }
  scene.onAfterRender(null, scene, null, null, null, null)
  return state
}

// ---- No layers declared ----
{
  const scene = new THREE.Scene()
  const L = skillLayers({ scene, shader: shaderHost(), shake: { get: () => 1, set() {} } })
  assert.deepEqual(L.layers(), [], 'a project without layers lists some')
  assert.equal(L.blade(), null)
  assert.equal(L.progressKey(), null)
  assert.equal(L.hold(0.5), false)
  assert.equal(L.tune, undefined)
  assert.equal(L.shakes, false)
  assert.equal(L.set('blade', false), false, 'a layer the project did not declare switched')
  assert.deepEqual(L.names(), [])
  console.log('no layers: none listed, nothing tuned')
}

// ---- A made-up project with its own names ----
const glowMat = new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color(0.1, 0.2, 0.3) }, uPower: { value: 0.25 }, uPhase: { value: 0.4 } } })
{
  const scene = new THREE.Scene()
  const smoke = new THREE.Object3D()
  smoke.name = 'smoke'
  const glowing = new THREE.Mesh(new THREE.BufferGeometry(), glowMat)
  glowing.name = 'glowing'
  const ring = new THREE.BufferGeometry()
  ring.name = 'ring_shape'
  const other = new THREE.BufferGeometry()
  other.name = 'other_shape'
  const pool = [ring, other].map((g) => Object.assign(new THREE.Mesh(g), { name: 'pool' }))
  scene.add(smoke, glowing, ...pool)
  let gain = 0.8
  const L = skillLayers({
    scene,
    shader: shaderHost(),
    shake: { get: () => gain, set: (v) => void (gain = v) },
    set: {
      list: [
        { id: 'smoke', name: 'Khói', hint: '', objects: ['smoke'] },
        { id: 'glow', name: 'Sáng', hint: '', uniforms: ['uTint', 'uPower'] },
        { id: 'burst', name: 'Nổ', hint: '', named: [{ name: 'ring_shape', kind: 'geometry', file: 'x.ts' }, { name: 'gone', kind: 'object', file: 'y.ts' }], pool: 'pool' },
        { id: 'jolt', name: 'Giật', hint: '', shake: true },
      ],
      tune: {
        layer: 'glow',
        title: 'Sáng',
        none: '',
        fields: [{ key: 'tint', uniform: 'uTint', label: 'tint', kind: 'rgb' }, { key: 'power', uniform: 'uPower', label: 'power', kind: 'number', min: 0, max: 1, step: 0.01 }],
        hold: { uniform: 'uPhase', label: 'phase', title: 'Giữ phase', reset: 'Trả' },
      },
    },
  })
  assert.deepEqual(L.layers().map((l) => l.id), ['smoke', 'glow', 'burst', 'jolt'])
  assert.deepEqual(draw(scene), { smoke: true, glow: true, pool: [true, true] }, 'something hidden with every layer on')
  L.set('smoke', false)
  assert.deepEqual(draw(scene), { smoke: false, glow: true, pool: [true, true] }, 'smoke off')
  L.set('smoke', true)
  L.set('glow', false)
  assert.deepEqual(draw(scene), { smoke: true, glow: false, pool: [true, true] }, 'glow off')
  L.set('glow', true)
  L.set('burst', false)
  assert.deepEqual(draw(scene), { smoke: true, glow: true, pool: [false, true] }, 'burst off hides only its pool shape')
  L.set('burst', true)
  assert.equal(smoke.visible && glowing.visible && pool.every((m) => m.visible), true, 'the game state was changed')
  // Tuned fields.
  const b = L.blade()
  assert.deepEqual({ tint: b.tint.map((x) => +x.toFixed(3)), power: b.power, uPhase: b.uPhase }, { tint: [0.1, 0.2, 0.3], power: 0.25, uPhase: 0.4 })
  assert.equal(L.setBlade({ tint: [1, 0, 0], power: 0.5 }), true)
  assert.equal(glowMat.uniforms.uTint.value.r, 1)
  assert.equal(glowMat.uniforms.uPower.value, 0.5)
  assert.deepEqual(L.bladeFirst().power, 0.25)
  assert.equal(L.progressKey(), 'glow-mat')
  assert.equal(L.hold(0.7), true)
  assert.equal(L.holding(), 0.7)
  // The shake layer keeps its gain.
  L.set('jolt', false)
  assert.equal(gain, 0)
  assert.deepEqual(L.state().jolt, { on: false, gain: 0.8 })
  L.set('jolt', true)
  assert.equal(gain, 0.8)
  // The name table: the pool shape was drawn, the object that is gone is not found.
  assert.deepEqual(L.names().map((n) => [n.name, n.found]), [['ring_shape', true], ['gone', false]])
  console.log('own names: each layer hides what it declares, tuned fields read and written, shake gain kept')
}

// ---- Studio Demo's declaration ----
assert.deepEqual(LAYERS.map((l) => l.id), ['blade', 'trail', 'shockwave', 'shake'], 'Studio Demo layer ids')
assert.deepEqual(TUNE.fields.map((f) => f.label), ['ink (r g b)', 'qi (r g b)', 'erosion'], 'Studio Demo tuned fields')
assert.equal(TUNE.layer, 'blade')
console.log('Studio Demo: layers', LAYERS.map((l) => l.id).join(' '), '· tune', TUNE.title)

// ---- Rooms ----
{
  const { room } = await load('apps/studio/vfx/rooms.ts', ['./rooms/*', './library'])
  const own = { id: 'mine' }
  const made = await room('mine', [], async (id) => (id === 'mine' ? own : undefined))
  assert.equal(made(), own, "the project's own room")
  await assert.rejects(room('eclipse', [], undefined, false), /does not use the reference VFX library/, 'a reference room for a project that does not use the library')
  await assert.rejects(room('vendor', [], undefined, false), /does not use the reference VFX library/, 'the reference cards for a project that does not use the library')
  await assert.rejects(room('nowhere', [], undefined, true), /There is no room "nowhere"/)
  await assert.rejects(room('later', [{ id: 'later', title: 'Sau', loop: 'V9', range: '', topics: '', ready: false }], undefined, true), /is not in the Studio yet \(round V9\)/)
  console.log('rooms: own first, reference only when listed or the library is open, others refused')
}
console.log('studio-effects-contract: ok')
