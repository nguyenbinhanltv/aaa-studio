// The library modules moved into src/vfxlib/ (Studio v2 V2, V7): still byte for byte the sealed library, each with its
// type file, and what can run without a browser still does. No browser, no server.
//   node tests/vfxlib.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as T from 'three'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const lib = join(root, 'src/vfxlib')
const TAG = 'vfx-library-frozen'
const OLD = '.agents/skills/aaa-combat-vfx/assets/library/'
const MOVED = ['textures', 'shaders', 'slash', 'particles', 'impact', 'cinematic', 'duel', 'eclipse-fx', 'arts', 'arts-primitives']
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim()

// ---- Byte for byte the sealed library, with a type file each
const modules = readdirSync(lib).filter((f) => f.endsWith('.mjs'))
for (const name of MOVED) assert(modules.includes(name + '.mjs'), 'missing src/vfxlib/' + name + '.mjs')
for (const f of modules) {
  const sealed = git('rev-parse', `${TAG}:${OLD}${f}`)
  const now = git('hash-object', join(lib, f))
  assert.equal(now, sealed, `src/vfxlib/${f} differs from ${TAG}`)
  assert(existsSync(join(lib, f.replace(/\.mjs$/, '.d.mts'))), `src/vfxlib/${f} has no .d.mts`)
  assert(!existsSync(join(root, OLD, f)), `${OLD}${f} is still in the skill`)
}
// Nothing left in the skill imports the old place.
for (const f of readdirSync(join(root, OLD)).filter((n) => n.endsWith('.mjs'))) {
  const text = readFileSync(join(root, OLD, f), 'utf8')
  for (const m of MOVED) assert(!text.includes(`from "./${m}.mjs"`), `${OLD}${f} still imports ./${m}.mjs`)
}
// The library's drift since the tag: R100 or D; M for a file whose room has not moved where only import lines changed
// to reach src/vfxlib, and for the shared builders build.mjs and studio-build.mjs (archive-policy.md).
const drift = git('diff', '-M100%', '--name-status', TAG, '--', OLD).split('\n').filter(Boolean)
for (const line of drift) {
  const [status, file] = line.split('\t')
  if (/^(R100|D)$/.test(status)) continue
  assert.equal(status, 'M', 'library drift: ' + line)
  // The shared builders lose a room's entry when the room moves.
  if (/\/(build|studio-build)\.mjs$/.test(file)) continue
  const changed = git('diff', '-U0', TAG, '--', file).split('\n').filter((l) => /^[-+](?![-+])/.test(l))
  const other = changed.filter((l) => !/^[-+]\s*}? ?from "(\.\/|\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/src\/vfxlib\/)[\w-]+\.mjs";?$|^[-+]import .* from "(\.\/|\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/src\/vfxlib\/)[\w-]+\.mjs";?$/.test(l))
  assert.deepEqual(other, [], file + ' changed more than its import lines')
}
console.log(`${modules.length} modules equal to ${TAG}, each with its .d.mts; library drift ${drift.length} lines, all allowed`)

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

// duel.mjs and eclipse-fx.mjs draw canvas textures: they need a browser (tests/studio-vfx.mjs, part room). The rooms
// of V7 are checked there too, one part each.
console.log('vfxlib passed')
