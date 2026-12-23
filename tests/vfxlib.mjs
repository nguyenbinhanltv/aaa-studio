// The library modules moved into packages/vfx/library/ (Studio v2 V2, V7, V8, V9): still byte for byte the sealed library, each with its
// type file, and what can run without a browser still does. No browser, no server.
//   node tests/vfxlib.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as T from 'three'
import { git, LIBRARY, root, since, SINCE, TAG } from './lib/frozen.mjs'

const lib = join(root, 'packages/vfx/library')
const MOVED = ['textures', 'shaders', 'slash', 'particles', 'impact', 'cinematic', 'duel', 'eclipse-fx', 'arts', 'arts-primitives', 'brushes', 'brush-fx', 'tempest', 'bloom', 'bloom-stage', 'moon-field', 'moon-motion', 'moon-stage', 'wyrm-art', 'wyrm-stage', 'trinity-art', 'trinity-stage', 'koi-runtime', 'koi-stage', 'prism']

// ---- Byte for byte the sealed library, with a type file each
const modules = readdirSync(lib).filter((f) => f.endsWith('.mjs'))
for (const name of MOVED) assert(modules.includes(name + '.mjs'), 'missing packages/vfx/library/' + name + '.mjs')
for (const f of modules) {
  const sealed = git('rev-parse', `${TAG}:${LIBRARY}/${f}`)
  const now = git('hash-object', join(lib, f))
  assert.equal(now, sealed, `packages/vfx/library/${f} differs from ${TAG}`)
  assert(existsSync(join(lib, f.replace(/\.mjs$/, '.d.mts'))), `packages/vfx/library/${f} has no .d.mts`)
}
// The library's drift since the tag (archive-policy.md): every file moved unchanged (R100: the 25 modules to packages/vfx/library,
// the effects and the 66 material samples with their manifests to vendor/) or deleted (D: the labs, their tests and
// pages, the builders), nothing modified. Once the folder is gone from HEAD (V9), the counts are final.
const drift = git('diff', '-M100%', '--name-status', TAG, 'HEAD', '--', LIBRARY, 'src/vfxlib', 'packages/vfx/library', 'vendor').split('\n').filter(Boolean)
const count = { R100: 0, D: 0 }
let later = 0 // changed or added by 00GameDevs after the tag
for (const line of drift) {
  const [status, from, to] = line.split('\t')
  if (status === 'A' && /^(?:src\/vfxlib|packages\/vfx\/library)\/[\w-]+\.d\.mts$|^vendor\/README\.md$|^vendor\/(?:thumbs|eteru)\//.test(from)) continue // the card atlas; a second source, pinned by its own manifest (vfx-vendor.mjs)
  if (since(line)) { later++; continue }
  assert(status in count && from.startsWith(LIBRARY + '/'), 'library drift: ' + line)
  if (to) assert(/^((?:src\/vfxlib|packages\/vfx\/library)|vendor\/00gamedevs(-materials)?)\//.test(to), 'moved somewhere else: ' + line)
  count[status]++
}
const tracked = git('ls-files', '--', LIBRARY)
if (!tracked) {
  assert.deepEqual(count, { R100: 195 - SINCE.changed.length, D: 43 }, 'the final move table of archive-policy.md')
  assert.equal(later, 2 * SINCE.changed.length + SINCE.added.length, 'the files 00GameDevs changed or added since')
}
console.log(`${modules.length} modules equal to ${TAG}, each with its .d.mts; library drift ${count.R100} R100 and ${count.D} D${tracked ? ', folder not yet empty' : ', folder empty'}`)

// ---- What runs without a browser
const load = (n) => import(pathToFileURL(join(lib, n + '.mjs')).href)
const { random, textures } = await load('textures')
const a = random(71), b = random(71)
const seq = Array.from({ length: 5 }, a)
assert.deepEqual(Array.from({ length: 5 }, b), seq, 'random() is not repeatable')
assert(seq.every((x) => x >= 0 && x < 1))
const tex = textures()
for (const k of ['field', 'ramp', 'atlas']) assert(tex[k] instanceof T.DataTexture, k)
const digest = (t) => createHash('sha256').update(t.image.data).digest('hex').slice(0, 16)
const again = textures()
for (const k of ['field', 'ramp', 'atlas']) assert.equal(digest(again[k]), digest(tex[k]), `textures().${k} differs between two calls`)
again.dispose()

const { shader, energy, output } = await load('shaders')
const m = shader('void main(){gl_Position=vec4(0.);}', 'void main(){gl_FragColor=vec4(1.);', { gain: 1 })
assert(m instanceof T.ShaderMaterial && m.fragmentShader.includes(output) && m.uniforms.gain.value === 1)
assert(m.blending === T.AdditiveBlending && m.transparent, 'shader() additive by default')
assert(energy(tex).uniforms.cut, 'energy() has its cut uniform')

const { ribbon } = await load('slash')
const r = ribbon(tex, 0x44eaff, 16)
r.arc(1, 2, 2.4, 0.5)
assert.equal(r.mesh.geometry.drawRange.count, 15 * 6, 'ribbon arc draw range')
assert.throws(() => r.setPairs(17, () => {}), RangeError)
const p = r.mesh.geometry.getAttribute('position').array
assert(p.every(Number.isFinite), 'ribbon positions finite')
r.dispose()

const { particles } = await load('particles')
for (const mode of ['spark', 'ember', 'crystal', 'vortex']) {
  const s = particles({ mode, count: 32 })
  assert.equal(s.mesh.geometry.instanceCount, 32)
  s.seek(0.3)
  assert(s.mesh.visible && s.mesh.material.uniforms.age.value === 0.3, mode)
  s.seek(1.2)
  assert(!s.mesh.visible, mode + ' hides after 1.1 s')
  s.dispose()
}
assert.throws(() => particles({ mode: 'smoke' }), /Unknown particle mode/)

const { impact } = await load('impact')
const hit = impact(tex)
hit.seek(-0.1)
const before = hit.mesh.visible
hit.seek(0.1, true)
assert(hit.mesh.visible, 'a confirmed impact shows after contact')
hit.seek(0.1, false)
console.log('impact before contact visible:', before, '· unconfirmed visible:', hit.mesh.visible)
hit.dispose()

const { cinematic } = await load('cinematic')
const post = cinematic()
const target = { width: 2, height: 1, texture: null }
assert.throws(() => post.render({ getRenderTarget: () => target }, target, 0, -1, new T.Vector2()), /feedback/, 'the final pass reads its own target')
post.dispose()

// ---- Lục thức (V7): 14 spells in six families; a cast is a pure function of its seconds
const { packs, spells, cast } = await load('arts')
assert.equal(packs.length, 6, 'six families')
assert.equal(Object.keys(spells).length, 14, '14 spells')
for (const [id, [name, color, contact, duration, initial]] of Object.entries(spells)) {
  assert(typeof name === 'string' && Number.isInteger(color), id)
  assert(0 < initial && initial < duration && 0 < contact && contact < duration, id + ': its moments are out of order')
  const c = cast(id, tex)
  assert.equal(c.contact, contact)
  assert.equal(c.duration, duration)
  assert(!c.group.visible, id + ' shows before its first seek')
  // Idle, end and a cancel before the contact show nothing (the lab's "exit" check).
  for (const [t, state] of [[0, {}], [duration, {}], [contact, { cancelAt: contact * 0.72 }]]) {
    assert.equal(c.seek(t, state), 0)
    assert(!c.group.visible, `${id} shows at ${t} s ${JSON.stringify(state)}`)
  }
  // The same seconds give the same pose, whatever was shown in between.
  const pose = () => { const m = []; c.group.traverse((o) => { o.updateMatrix(); m.push(...o.matrix.elements, +o.visible); if (o.isInstancedMesh) m.push(...o.instanceMatrix.array) }); return m }
  const push = c.seek(initial, { confirmed: true })
  const first = pose()
  c.seek(contact + 0.04, { confirmed: true })
  const struck = pose()
  c.seek(contact + 0.04, { confirmed: false })
  assert.notDeepEqual(pose(), struck, id + ': a confirmed hit poses like a miss')
  assert.equal(c.seek(initial, { confirmed: true }), push)
  assert.deepEqual(pose(), first, id + ': the designed pose differs the second time')
  assert(c.group.visible)
  // Only the two finishers direct the camera.
  assert.equal(push > 0, id === 'dawn' || id === 'fall', id + ': camera weight ' + push)
  c.dispose()
  assert.throws(() => c.seek(initial), /Invalid cast seek/)
}
assert.throws(() => cast('cut', tex).seek(NaN), /Invalid cast seek/)
tex.dispose()

// ---- Nét chém (V7): four inks; the swing is a pure function of its milliseconds (contact at 300, a cancel holds at 210)
const { brushes, paintBrush, paintAtlas } = await load('brushes')
assert.deepEqual(brushes, ['silk', 'quill', 'flame', 'shard'])
assert.throws(() => paintBrush('ink'), /Unknown brush/)
assert.throws(() => paintAtlas('silk'), /Unknown atlas/)
{
  const { swing } = await load('brush-fx')
  const maps = Object.fromEntries([...brushes, 'cuts', 'rings'].map((n) => [n, new T.Texture()]))
  const s = swing({ maps })
  const [main, echo1, echo2, cuts, rings, sparks] = s.group.children
  const u = (o) => o.material.uniforms
  const hit = { confirmed: true }
  const pose = () => [...s.group.children.flatMap((o) => [+o.visible, ...Object.values(o.material.uniforms ?? {}).map((x) => (typeof x.value === 'number' ? x.value : 0))]), ...sparks.instanceMatrix.array]
  const struck = s.seek(382, hit)
  assert.deepEqual([struck.hit, struck.frame], [true, 2])
  assert(cuts.visible && rings.visible && sparks.visible && main.visible && echo1.visible && echo2.visible, 'a hit at 382 ms shows every part')
  assert.equal(u(cuts).frame.value, 2)
  const first = pose()
  // The eight drawings, at the lab's moments and at the room's frames (60 a second); nothing after the eighth.
  for (let i = 0; i < 8; i++) {
    assert.equal(s.seek(301 + (i * 1000) / 30, hit).frame, i, 'drawing ' + i + ' at the lab moment')
    assert.equal(s.seek(((19 + 2 * i) / 60) * 1000, hit).frame, i, 'drawing ' + i + ' at the room frame')
  }
  assert.equal(s.seek(300 + 8 * 34, hit).frame, -1)
  assert(!cuts.visible && !rings.visible)
  // A miss: the swing, no impact. A cancel: held at 210 ms and gone by 280.
  const miss = s.seek(382)
  assert.deepEqual(miss, { hit: false, frame: -1, kick: 0 })
  assert(main.visible && !cuts.visible && !sparks.visible)
  const stopped = { confirmed: true, cancelled: true }
  s.seek(210, stopped)
  const held = u(main).progress.value
  assert(main.visible && held > 0)
  s.seek(250, stopped)
  assert.equal(u(main).progress.value, held, 'a cancelled swing moves after 210 ms')
  assert.deepEqual(s.seek(382, stopped), { hit: false, frame: -1, kick: 0 })
  assert(!main.visible && !echo1.visible && !echo2.visible, 'a cancelled swing still shows at 382 ms')
  // The lab's switches.
  s.seek(382, { ...hit, echo: false })
  assert(main.visible && !echo1.visible && !echo2.visible, 'echo off')
  assert.equal(s.seek(382, { ...hit, burst: false }).frame, -1)
  assert(!cuts.visible && !rings.visible && !sparks.visible, 'burst off')
  s.seek(300, hit)
  const contact = u(echo2).progress.value
  s.seek(348, hit)
  assert.equal(u(echo2).progress.value, contact, 'the swing does not hold for 48 ms on a hit')
  s.seek(348, { ...hit, freeze: false })
  assert(u(echo2).progress.value > contact, 'freeze off')
  assert(Math.abs(s.seek(317, hit).kick) > 0.02, 'no camera kick after the contact')
  s.seek(382, { ...hit, brush: 'flame' })
  for (const arc of [main, echo1, echo2]) assert.equal(u(arc).ink.value, maps.flame)
  for (const bad of ['ink', 'cuts', 'rings']) assert.throws(() => s.seek(0, { brush: bad }), /Unknown brush/)
  // The same milliseconds give the same pose, whatever was shown in between.
  s.seek(382, hit)
  assert.deepEqual(pose(), first, 'the swing at 382 ms differs the second time')
  const parent = new T.Group().add(s.group)
  s.dispose()
  assert.equal(parent.children.length, 0, 'dispose leaves the swing in its parent')
}

// ---- Thiên Lôi (V7): the pure half of the library's tempest-test.mjs, then ultimate()'s layers and switches
{
  const { flow, lightning, ripple, sigil, direct, ultimate } = await load('tempest')
  const bolt = lightning(), p = flow(12), pass = ripple(), cam = new T.PerspectiveCamera(), ring = sigil()
  p.seek(1.3)
  const copy = p.instanceMatrix.array.slice()
  p.seek(0.4)
  p.seek(1.3)
  assert.deepEqual(p.instanceMatrix.array, copy, 'the flow at 1.3 s differs the second time')
  bolt.seek(1.3, false)
  assert(!bolt.visible, 'the return stroke shows on a miss')
  bolt.seek(1.3, true)
  assert(bolt.visible)
  bolt.seek(1, false)
  assert(bolt.visible, 'the leader does not show before the contact')
  ring.seek(1.3, false)
  assert.equal(ring.material.uniforms.hit.value, 0)
  ring.seek(1.3, true)
  assert.equal(ring.material.uniforms.hit.value, 1)
  direct(cam, 1.3, 2)
  pass.seek(1.3, cam, new T.Vector3())
  assert(pass.enabled, 'the ripple is off with its anchor on screen')
  pass.seek(1.3, cam, new T.Vector3(200, 0, 0))
  assert(!pass.enabled, 'the ripple runs with its anchor off screen')
  pass.seek(1, cam, new T.Vector3())
  assert(!pass.enabled, 'the ripple runs before the contact')
  pass.dispose()
  const fx = ultimate({ count: 12 })
  const [halo, particles, strike, ground] = fx.group.children
  const shot = { hit: true, controlCamera: true }
  fx.seek(1.36, cam, 16 / 9, shot)
  assert(fx.pass.enabled && halo.visible && particles.visible && strike.visible && ground.visible, 'a hit at 1.36 s shows every part')
  assert(cam.fov < 37 && cam.aspect === 16 / 9, 'the shot does not push in')
  fx.seek(1.36, cam, 16 / 9, { ...shot, layers: [false, false, false, false, false] })
  assert(!fx.pass.enabled && !halo.visible && !particles.visible && !strike.visible && !ground.visible, 'a layer shows when switched off')
  assert.equal(cam.fov, 37, 'the shot moves the camera with its layer off')
  fx.seek(1.36, cam, 16 / 9, { ...shot, hit: false })
  assert(!fx.pass.enabled && !strike.visible, 'a miss still strikes')
  fx.seek(1.36, cam, 16 / 9, { ...shot, motion: false })
  assert(!fx.pass.enabled && strike.visible && particles.visible, 'reduced motion: the ripple runs, or the bolt stops')
  assert.deepEqual([cam.fov, halo.rotation.z], [37, 0], 'reduced motion: the camera or the halo moves')
  const parent = new T.Group().add(fx.group)
  fx.dispose()
  assert.equal(parent.children.length, 0, 'dispose leaves the effect in its parent')
}

// ---- Tứ Linh (V7): the pure half of the library's bloom-test.mjs, then regalia()'s layers and its shot
{
  const { palettes, fracture, cue } = await load('bloom')
  const { regalia } = await load('bloom-stage')
  assert.deepEqual(Object.keys(palettes), ['fire', 'water', 'ice', 'wind'])
  const debris = fracture()
  debris.seek(0, false)
  const first = debris.instanceMatrix.array.slice()
  debris.seek(0.32, false)
  assert.deepEqual(debris.instanceMatrix.array, first, 'the stones move on a miss')
  debris.seek(0.32, true)
  assert.notDeepEqual(debris.instanceMatrix.array, first, 'the stones stay on a hit')
  debris.seek(0, false)
  assert.deepEqual(debris.instanceMatrix.array, first, 'the stones do not come back')
  assert.equal(cue(1.4, false).burst, 0)
  assert(cue(1.4, true).burst > 0)
  const fx = regalia(new T.Texture())
  const cam = new T.PerspectiveCamera()
  assert.deepEqual(fx.seek(1.4, { camera: cam, aspect: 2, hit: true }), cue(1.4, true))
  assert(fx.pass.enabled && cam.fov < 36 && cam.aspect === 2, 'the shot does not push in, or the grade is off')
  fx.seek(1.4, { camera: cam, aspect: 2, hit: true, layers: [true, true, true, true, true, false, false] })
  assert(!fx.pass.enabled, 'the grade runs with its layer off')
  assert.equal(cam.fov, 36, 'the shot moves the camera with its layer off')
  fx.seek(1.4, { camera: cam, aspect: 2, hit: true, motion: false })
  assert.equal(cam.fov, 36, 'the shot moves a fixed camera')
  const pose = cam.position.toArray()
  fx.seek(1.4) // the library's default: a miss, and the host keeps its camera
  assert.deepEqual(cam.position.toArray(), pose)
  const parent = new T.Group().add(fx.group)
  fx.dispose()
  assert.equal(parent.children.length, 0, 'dispose leaves the effect in its parent')
}

// ---- Nguyệt Môn (V8): the pure half of the library's moon-test.mjs, then the smoke's and the grass's miss gating
{
  const { scarf, snapshot, cut, unpackVAT, shotAt, defaultShot } = await load('moon-motion')
  const { smoke, meadow } = await load('moon-field')
  const decoded = unpackVAT({ pixels: [1, 0.5, 0, 0, 0.5, 1], channels: 3, width: 1, height: 2, frames: 1, indices: [1, 0], bounds: { min: [-2, 0, 1], max: [2, 4, 5] }, flipY: true })
  assert.deepEqual([...decoded.image.data], [2, 2, 1, 1, -2, 2, 5, 1], 'unpackVAT reads the rows in another order')
  decoded.dispose()
  assert.throws(() => unpackVAT({ pixels: [1, 2, 3, 4], width: 1, height: 1, frames: 1, indices: [1] }), /VAT vertex lookup/)
  assert.throws(() => unpackVAT({ pixels: [1, 2, 3], width: 1, height: 1, frames: 1, indices: [0] }), /VAT shape/)
  assert.equal(shotAt(defaultShot, 0.93)[0], 32)
  assert.equal(shotAt(defaultShot, 5)[0], 37)
  assert.throws(() => shotAt([], 1), /Empty track/)
  const cloth = scarf()
  assert.deepEqual([cloth.vat.image.width, cloth.vat.image.height], [270, 48])
  cloth.seek(48 / 36)
  assert.equal(cloth.material.uniforms.frame.value, 0, 'the scarf does not loop after 48 frames')
  cloth.vat.dispose()
  assert(!cut(1.7, false).confirmed, 'a miss is confirmed')
  assert(cut(1.7, true).confirmed)
  assert.deepEqual([cut(0.5).phase, cut(1.2).phase, cut(1.7).phase, cut(1.7, false).phase, cut(2.5).phase], ['Khai môn', 'Xuất kiếm', 'Xung kích', 'Thu hồi', 'Thu hồi'])
  const obj = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
  obj.position.x = 4
  const frozen = snapshot(obj)
  obj.position.x = 0
  assert(frozen.children[0].geometry.attributes.position.getX(0) > 3, 'the snapshot moves with the object')
  frozen.dispose()
  const puff = smoke()
  puff.seek(0.2, false)
  assert(!puff.visible, 'the smoke shows on a miss')
  puff.seek(0.2, true)
  assert(puff.visible && puff.material.uniforms.flash.value > 0)
  puff.seek(1.5, true)
  assert(!puff.visible, 'the smoke outlives its 1.38 s')
  const grass = meadow(12)
  grass.seek(1.9, false)
  assert.equal(grass.material.uniforms.hit.value, 0)
  grass.seek(1.9, true)
  assert.equal(grass.material.uniforms.hit.value, 1)
}

// ---- Long Ấn (V8): the pure half of the library's wyrm-test.mjs, then the graph's checks and the timing's frames
{
  const { timing, compileGraph, graphDefault, levels } = await load('wyrm-art')
  assert.throws(() => compileGraph({ ...graphDefault, source: 'bad' }), /Invalid graph/)
  assert.throws(() => compileGraph({ ...graphDefault, color: 'red' }), /Invalid graph/)
  assert.throws(() => compileGraph({ ...graphDefault, power: 5 }), /Invalid graph/)
  compileGraph(graphDefault).dispose()
  assert.equal(timing(2.25).frame, -1, 'a frame at the very contact')
  assert.equal(timing(2.75, true).frame, -1, 'a frame half a second after the contact')
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => timing(2.251 + i / 12, true).frame), [0, 1, 2, 3, 4, 5])
  assert.equal(timing(2.3, false).frame, -1, 'a frame on a miss')
  assert.deepEqual(Object.keys(levels), ['low', 'medium', 'high'])
}

// ---- Tam Ấn (V8): the pure half of the library's trinity-test.mjs, then what validate() refuses
{
  const { validate, timeline, presets } = await load('trinity-art')
  for (const p of presets) {
    assert.deepEqual(validate(p), p)
    assert(!timeline(p.strike + 0.2, p).hit, p.style + ': a hit without hit')
    assert(timeline(p.strike + 0.2, p, true).hit && !timeline(p.strike - 0.01, p, true).hit)
    assert.throws(() => validate({ ...p, strike: -1 }), /Preset/)
    assert.throws(() => validate({ ...p, tint: 'red' }), /Preset/)
    assert.throws(() => validate({ ...p, spread: 1.3 }), /Preset/)
    assert.throws(() => validate({ ...p, seed: 1.5 }), /Preset/)
  }
  assert.throws(() => validate({ ...presets[0], style: 'wind' }), /Preset/)
  assert.equal(validate({ ...presets[1], title: 'khác' }).title, presets[1].title, 'validate() keeps a title it was given')
}

// ---- Cẩm Lý (V8): the pure half of the library's koi-test.mjs: the pool of two, the event cursor, validation, the
// koi's bones, 100 lifecycle iterations of the impact pool, the trail's end at the contact
{
  const { catalog, validate, createPool, eventCursor, markers, recordSockets } = await load('koi-runtime')
  const { koi, tide } = await load('koi-stage')
  const pool = createPool(2, () => ({ n: 0 }), (o) => (o.n = 0), () => {})
  const a = pool.acquire()
  pool.acquire()
  assert.equal(pool.acquire(), null, 'a pool of two gave a third')
  a.value.n = 1
  a.release()
  assert.equal(pool.acquire().value.n, 0, 'a released item comes back uncleared')
  assert(!a.release(), 'a stale lease released twice')
  assert.equal(pool.used, 2)
  pool.dispose()
  assert.equal(pool.acquire(), null, 'a disposed pool gave an item')
  assert.throws(() => createPool(0, () => 0, () => {}, () => {}), /capacity/)
  const events = eventCursor(markers)
  assert.deepEqual(events.advance(1.2).map((e) => e.name), ['open', 'contact'])
  assert.equal(events.advance(1.2).length, 0)
  assert.equal(events.advance(0.91).length, 0, 'going back crossed an event')
  assert.deepEqual(events.advance(1.07).map((e) => e.name), ['contact'])
  assert.throws(() => events.advance(NaN), /time/)
  for (const p of catalog) assert.deepEqual(validate(p), p)
  assert.throws(() => validate({ ...catalog[0], force: 23 }), /Invalid preset/)
  assert.throws(() => validate({ ...catalog[0], id: 'carp' }), /Invalid preset/)
  assert.throws(() => validate({ ...catalog[0], edge: '#fff' }), /Invalid preset/)
  const fish = koi()
  assert.equal(fish.skeleton.bones.length, 7)
  const w = fish.geometry.attributes.skinWeight
  for (let i = 0; i < fish.geometry.attributes.position.count; i++) assert(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-6, 'skin weights at ' + i)
  fish.skeleton.dispose()
  const fx = tide(new T.Texture())
  for (let i = 0; i < 100; i++) {
    for (const mode of ['hit', 'miss', 'cancel']) assert.equal(fx.seek(1.12, catalog[0], { mode }).active, mode === 'hit' ? 1 : 0, mode + ' at 1.12 s, round ' + i)
    assert.equal(fx.seek(2.4, catalog[0], { mode: 'hit' }).active, 0, 'an impact still leased at 2.4 s')
  }
  fx.seek(1.06, catalog[0], { mode: 'hit' })
  const strip = fx.root.children.find((o) => o.geometry?.type === 'PlaneGeometry')
  const arm = fx.root.getObjectByName('arm'), tip = new T.Vector3()
  arm.children.at(-1).getWorldPosition(tip)
  assert(tip.distanceTo(fx.origin) < 0.001, 'the tip is not at the contact at 1.06 s')
  assert(new T.Vector3().fromBufferAttribute(strip.geometry.attributes.position, 80).distanceTo(tip) < 0.001, 'the trail does not end at the tip')
  // The room's socket table: recordSockets() with the stage's own clock as the mixer, at the stage's own 200 a second, gives the contact back.
  const sample = recordSockets({ time: 0, setTime: (t) => fx.seek(t, catalog[0], { mode: 'hit' }) }, fx.root, arm.children.at(-2), arm.children.at(-1), 2.4, 200)
  const base = new T.Vector3(), end = new T.Vector3()
  sample(1.06, base, end)
  assert(end.distanceTo(fx.origin) < 0.001, 'the recorded tip misses the contact: ' + end.distanceTo(fx.origin))
  assert(Math.abs(base.distanceTo(end) - 1.48) < 0.01, 'base to tip is not 1.48: ' + base.distanceTo(end))
  fx.dispose()
}

// ---- Bàn phối (V9): what the library's studio-test.mjs checked without a browser: the budget adds up to its limit for
// every count and the old test's limits, validate() refuses a bad seed, adaptPalette() takes the colours of the three
// rooms' JSON and refuses a bad one
{
  const { budget, validate, adaptPalette, recipes } = await load('prism')
  for (let n = 1; n < 8; n++)
    for (const m of [0, 1, 31, 1000, 1400]) {
      const q = budget(n, m)
      assert.equal(q.length, n)
      assert.equal(q.reduce((a, b) => a + b), m, `budget(${n}, ${m}) adds up to ${q.reduce((a, b) => a + b)}`)
      if (n > 1) assert.equal(q[0], Math.ceil(m * 0.55), `budget(${n}, ${m}): the first caster's share`)
    }
  assert.deepEqual(budget(7, 1000), [550, 75, 75, 75, 75, 75, 75])
  assert.throws(() => budget(8, 1000), /budget/)
  assert.throws(() => budget(1, 1500), /budget/)
  for (const r of recipes) assert.deepEqual(validate(r), r)
  assert.throws(() => validate({ ...recipes[0], seed: -1 }), /Invalid preset/)
  assert.throws(() => validate({ ...recipes[0], shape: 'ink' }), /Invalid preset/)
  assert.throws(() => validate({ ...recipes[0], speed: 3 }), /Invalid preset/)
  assert.deepEqual(Object.keys(validate({ ...recipes[1], extra: 1 })), Object.keys(recipes[0]), 'validate() keeps only the seven fields')
  for (const doc of [
    { style: 'fire', tint: '#ff1023', accent: '#11de34' },
    { id: 'jade', tint: '#ff1023', edge: '#fff2bf' },
    { source: 'storm', color: '#ff1023' },
  ])
    assert.equal(adaptPalette(doc).tone, '#ff1023')
  assert.throws(() => adaptPalette({ style: 'fire', tint: 'invalid' }), /Invalid preset/)
  assert.throws(() => adaptPalette({ style: 'wind' }), /Unknown palette/)
}

// duel.mjs and eclipse-fx.mjs draw canvas textures, as brushes.mjs's masks and bloom.mjs's ink: they need a browser
// (tests/studio-vfx.mjs, part room). The rooms of V7 and V8 are checked there too, one part each; moonStage() needs a
// WebGL renderer (the gate's world and the GPU embers). prism.mjs's element() and caster() draw too: tests/vfx-prism.mjs.
console.log('vfxlib passed')
