// The Shader tab's material keys (Studio upgrade U2.4, apps/studio/shaderkeys.ts), in Node with three: no build or
// browser.
//   node tests/studio-shader-keys.mjs
// Proves: a key is the scene path and the material's name (or type and first uniform), numbered in scene order only
// where two read the same; hiding and showing objects changes no key (the old keys did change); the same scene built
// again (a reload) gives the same keys, so a key saved before finds the same material; an old key, a uuid and a stable
// key each find their material, an unknown key finds none, and a stable key never falls back to an old one.
import assert from 'node:assert/strict'
import * as T from 'three'

const { scanMaterials, findEntry, titleOf, placeOf } = await import('../apps/studio/shaderkeys.ts')

const mat = (name, uniforms) => Object.assign(new T.ShaderMaterial({ uniforms }), { name })
/** A fight-like scene: an effect group, a pool of three sparks (each its own material, as pools clone them), a flash
 *  with a named material at the root, and an unnamed mesh drawing the trail's material a second time. */
function build() {
  const scene = new T.Scene()
  const fx = new T.Group()
  fx.name = 'fx'
  const trailMat = mat('', { time: { value: 0 }, uProgress: { value: 0 }, uColor: { value: new T.Color(1, 0, 0) } })
  const trail = new T.Mesh(new T.PlaneGeometry(), trailMat)
  trail.name = 'Trail'
  fx.add(trail, new T.Mesh(new T.PlaneGeometry(), trailMat))
  const pool = new T.Group()
  pool.name = 'pool'
  const sparks = [0, 1, 2].map(() => new T.Mesh(new T.PlaneGeometry(), mat('Spark', { uProgress: { value: 0 } })))
  pool.add(...sparks)
  const flash = new T.Mesh(new T.PlaneGeometry(), mat('Flash', { uIntensity: { value: 1 } }))
  // Not a shader material, and a shader material with no uniform: neither is listed.
  const plain = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
  const empty = new T.Mesh(new T.PlaneGeometry(), new T.ShaderMaterial())
  scene.add(fx, pool, flash, plain, empty)
  return { scene, fx, sparks, flash, trail }
}

const a = build()
// The pool waits hidden, as a game's pool does between hits; the middle spark shows.
a.sparks.forEach((s, i) => (s.visible = i === 1))
const first = scanMaterials(a.scene)
const keys = first.map((e) => e.key)
assert.deepEqual(keys, ['/fx/Trail/ShaderMaterial:uProgress', '/pool/Spark', '/pool/Spark#2', '/pool/Spark#3', '/Flash'])
assert.equal(first[0].objects, 2, 'the trail material is drawn twice')
assert.deepEqual(first.map((e) => e.visible), [true, false, true, false, true])
// The old keys, worked out as the old lab did: visible ones first, then numbered by name.
assert.deepEqual(first.map((e) => e.legacy), ['Trail', 'Spark#2', 'Spark', 'Spark#3', 'Flash'])
console.log('keys', JSON.stringify(keys))
// What the list calls them: what tells two apart first, no type every row shares, no id; a named place before the
// unnamed ones of the scene, the Studio's floor last.
assert.deepEqual(first.map(titleOf), ['uProgress · Trail', 'Spark · pool', 'Spark #2 · pool', 'Spark #3 · pool', 'Flash'])
{
  const s = new T.Scene(), at = (name, m) => { const g = new T.Group(); g.name = name; g.add(new T.Mesh(new T.PlaneGeometry(), m)); s.add(g) }
  s.add(new T.Mesh(new T.PlaneGeometry(), mat('', { strength: { value: 1 } })))
  at('stage:floor', mat('studio-grid', { uSize: { value: 1 } }))
  at('node_01a26e75-a6b6-77d7-a36c-85b1e5a0cd81', mat('', { time: { value: 0 } }))
  assert.deepEqual(scanMaterials(s).sort((a, b) => placeOf(a) - placeOf(b)).map(titleOf), ['time · node', 'strength', 'studio-grid · stage:floor'])
}
// Of the hidden ones, the parts of what stands on stage come before what draws nothing: a pool's free slots, an item
// away (its group shows, with everything in it hidden). The scene has them the other way round.
{
  const s = new T.Scene(), group = (name, ...kids) => Object.assign(new T.Group(), { name }).add(...kids)
  const part = (name, u, visible) => Object.assign(new T.Mesh(new T.PlaneGeometry(), mat('', { [u]: { value: 0 } })), { name, visible })
  s.add(part('slot', 'sheet', false), part('slot', 'sheet', false), group('boss', part('cape', 'tint', false)), group('hero', group('hero_fx', part('', 'glow', false), part('', 'flow', true))))
  assert.deepEqual(scanMaterials(s).sort((a, b) => placeOf(a) - placeOf(b)).map((e) => titleOf(e) + (e.visible ? '' : ' (hidden)')), ['glow · hero_fx (hidden)', 'flow · hero_fx', 'sheet · slot (hidden)', 'sheet #2 · slot (hidden)', 'tint · cape (hidden)'])
}

// Toggling visibility: another spark shows, the first one too, the effect group hides. No key moves.
const byMaterial = (list) => new Map(list.map((e) => [e.material, e.key]))
const before = byMaterial(first)
const legacyBefore = new Map(first.map((e) => [e.material, e.legacy]))
a.sparks.forEach((s, i) => (s.visible = i !== 1))
a.fx.visible = false
const toggled = scanMaterials(a.scene)
for (const e of toggled) assert.equal(e.key, before.get(e.material), `visibility moved ${before.get(e.material)} to ${e.key}`)
const movedOld = toggled.filter((e) => e.legacy !== legacyBefore.get(e.material)).length
assert(movedOld > 0, 'the old keys were expected to move with visibility')
console.log('toggled: 0 stable keys moved,', movedOld, 'old keys moved')
// A layer mask of 0 or an instanced mesh with no instance draws nothing: still the same key.
a.flash.layers.mask = 0
assert.equal(findEntry(scanMaterials(a.scene), '/Flash')?.material, a.flash.material)
assert.equal(scanMaterials(a.scene).find((e) => e.key === '/Flash').visible, false)
a.flash.layers.enableAll()
// Only what draws, when asked: the keys stay those of the whole scene's scan.
const shownOnly = scanMaterials(a.scene, false)
for (const e of shownOnly) assert(e.visible && e.key.startsWith('/'), JSON.stringify(e.key))

// A reload: the same scene built again, other objects shown. Every saved key finds the material in the same place.
const b = build()
b.sparks.forEach((s, i) => (s.visible = i === 2))
const again = scanMaterials(b.scene)
assert.deepEqual(again.map((e) => e.key), keys, 'a reload gives other keys')
const place = (s, m) => (m === s.trail.material ? 'trail' : m === s.flash.material ? 'flash' : 'spark' + s.sparks.findIndex((x) => x.material === m))
for (const e of first) assert.equal(place(b, findEntry(again, e.key).material), place(a, e.material), 'after a reload ' + e.key)
console.log('reload: every key finds the same place')

// Old keys still find a material: the one the old lab would have picked on this scan.
const now = scanMaterials(b.scene)
for (const e of now) assert.equal(findEntry(now, e.legacy)?.material, e.material, 'old key ' + e.legacy)
assert.equal(findEntry(now, now[3].material.uuid)?.material, now[3].material, 'uuid')
assert.equal(findEntry(now, '/pool/Spark#9'), undefined)
assert.equal(findEntry(now, 'Nothing'), undefined)
// A stable key that finds nothing does not fall back to an old key of the same text.
assert.equal(findEntry(now, '/Spark'), undefined)
console.log('studio-shader-keys: ok')
