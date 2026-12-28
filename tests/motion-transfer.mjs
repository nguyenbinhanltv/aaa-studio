// Recorded motion on another body (docs/planning/motion-library.md, "Motion from elsewhere"), in Node: no browser, no build, no
// model file. The package is bundled in memory by esbuild.
//   node tests/motion-transfer.mjs            the check, about two minutes
//   node tests/motion-transfer.mjs --table    shows every number
// Proves: a motion of the library that lies in a file as another program makes it is read within 2 degrees at its keys and comes
// back within 2 degrees, a walk within 3 to 4.5 where the file has 24 or 30 keys a second or no toes; whatever the skeleton is
// called, however it rests, in metres or centimetres, under a scaled armature, lying, turned round, with two to five bones in its
// back, without fingers, and without the last key of its loop; hands are found on hip and thigh without a skin; feet that slide in
// a file stand here; a motion solved on one body and given to another passes the rules there and is close to its text solved on
// that body; what only turns the bones fails, and so does a fault put into a good one; a file goes there and back, three-vrm reads
// the same turns in it, and what its record says is kept only where it makes sense; a broken file, a skeleton that is no person's
// and a clip that turns nothing are refused with a code, and nothing in a file can stop the reader or take its memory. The same
// motions as whole files of other programs, .glb, .gltf and .fbx, are read within half a degree, with their clips' names, their
// maker, their rest pose from the skin and their numbers packed or not, and so is one that Blender wrote with nothing changed in
// its window (tests/fixtures/motion-files/walk.fbx); what is no such file is refused with a code too.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { build } from 'esbuild'
import { MeshoptEncoder } from 'meshoptimizer'
import { AnimationClip, Matrix4 } from 'three'
import { binaryFbx, fbxOf, glbOf, record, VALUE } from './lib/motion-files.mjs'
import { records, START } from '../packages/avatar/fbx-records.mjs'

const out = await build({ entryPoints: ['packages/animation/gate/given.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const gate = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const { BASE, BODIES, LIMITS } = gate
const say = (...a) => console.log('[motion-transfer]', ...a)
const show = process.argv.includes('--table') ? (...a) => console.log(...a) : () => {}
const bad = []
const check = (ok, text) => ok || bad.push(text)
const told = ({ rule, worst, limit, at, side }) => `${rule} ${worst === null ? 'could not be read' : `${+worst.toFixed(3)} ${LIMITS[rule].unit}`} (at most ${+limit.toFixed(2)})${at === undefined ? '' : ` at frame ${at}`}${side ? `, ${side}` : ''}`
const entry = (id) => BASE.find((e) => e.id === id)
const bodies = Object.fromEntries(Object.entries(BODIES).map(([name, make]) => [name, gate.dressed(make())]))
const { figure } = bodies
const FINGER = /Thumb|Index|Middle|Ring|Little/

// ---- files of other programs
const SHAPES = {
  'a VRM': { names: 'vrm' },
  'a VRM 0.x, which looks the other way': { names: 'vrm', turned: true },
  'VRoid, arms at 45°': { names: 'vroid', arms: 45 },
  'Mixamo in centimetres': { names: 'mixamo', units: 100, axes: [90, 0, 0] },
  'Mixamo under a scaled armature, 30 a second': { names: 'mixamo', armature: 0.01, axes: [0, 0, 90], fps: 30, late: 3 },
  'Mixamo, 30 a second, the last key left out': { names: 'mixamo', fps: 30, open: true, late: 3, only: 'walk-1' },
  "Unreal's mannequin, a back of five": { names: 'unreal', units: 100, back: 5, axes: [0, 90, 90], arms: 45 },
  'Blender, lying at rest, a back of two': { names: 'blender', back: 2, lies: 'rest', axes: [0, 0, 90] },
  'Blender without its dots, lying in the clip too, 24 a second': { names: 'blender', dots: 'dropped', lies: 'always', fps: 24, late: 4 },
  'no fingers, no toes, a back of four': { names: 'mixamo', fingers: false, toes: false, back: 4, late: 4.5 },
}
for (const id of ['walk-1', 'wave-1'])
  for (const [what, { late = 2, only = id, ...shape }] of Object.entries(SHAPES)) {
    // A wave ends as still as it began: there nobody sees that a key is missing.
    if (only !== id) continue
    const motion = gate.motionOf(entry(id).is, figure)
    const { root, clip } = gate.foreign(motion, figure, shape)
    const source = gate.sourceOf(root), recorded = source.refused ? source : gate.recordedOf(source, clip)
    if (recorded.refused) { check(false, `${id}, ${what}: refused, ${recorded.refused}, without ${recorded.missing}`); continue }
    // Bones that the file does not have cannot come back, and a back of two or four shares its turns another way.
    const has = (bone) => (shape.fingers !== false || !FINGER.test(bone)) && (shape.toes !== false || !bone.endsWith('Toes')) && (![2, 4].includes(shape.back) || !/spine|chest/i.test(bone))
    // A slow file says something at its keys only: every second frame, or every second key in every fifth one.
    const step = { 30: 2, 24: 5 }[shape.fps] ?? 1
    const read = gate.turnsApart(recorded.frames.filter((_, i) => i % step === 0), motion.frames, has)
    const { motion: here, verdicts } = gate.given(recorded, figure)
    const back = gate.turnsApart(here.frames, motion.frames, has)
    show(id.padEnd(8), what.padEnd(62), `read ${read.much.toFixed(2)}°, given ${back.much.toFixed(2)}° (${back.bone} at ${back.at})`)
    check(read.much < 2, `${id}, ${what}: read ${read.much.toFixed(2)}° beside, ${read.bone} at frame ${read.at}`)
    // Between two keys nobody sees when a foot lands, and a foot in one piece rolls another way.
    check(back.much < (id === 'walk-1' ? late : 2), `${id}, ${what}: comes back ${back.much.toFixed(2)}° beside, ${back.bone} at frame ${back.at}`)
    check(Math.abs(recorded.speed - motion.speed / figure.k) < 0.03, `${id}, ${what}: travels ${recorded.speed} m/s, ${motion.speed / figure.k} it was`)
    for (const v of verdicts) check(v.ok, `${id}, ${what}: ${told(v)}`)
  }
{
  const motion = gate.motionOf(entry('wave-1').is, figure), { root, clip } = gate.foreign(motion, figure, { names: 'mixamo', slides: 0.03 })
  const recorded = gate.recordedOf(gate.sourceOf(root), clip), { motion: here } = gate.given(recorded, figure)
  const now = gate.toldOf(figure, here.frames, here, Math.min(...figure.soles.left.map((s) => s.at.y)))
  show('sliding feet:', recorded.own.slides.toFixed(1), 'mm in the file,', now.slides.toFixed(3), 'mm here')
  check(recorded.own.slides > 25 && recorded.own.slides < 35, `feet that slide 3 cm are told as ${recorded.own.slides} mm`)
  check(now.slides < 1, `feet that slid still slide ${now.slides} mm`)
}
// A bare skeleton has no skin that could say where a hand lies.
for (const [id, on] of [['ease-1', { left: 'trunk' }], ['seated-1', { left: 'leg', right: 'leg' }], ['bow-1', { left: 'leg', right: 'leg' }]]) {
  const motion = gate.motionOf(entry(id).is, figure), { root, clip } = gate.foreign(motion, figure, { names: 'mixamo', units: 100 })
  const recorded = gate.recordedOf(gate.sourceOf(root), clip), { motion: here, verdicts } = gate.given(recorded, figure), back = gate.turnsApart(here.frames, motion.frames)
  assert.deepEqual(Object.fromEntries(Object.entries(recorded.rests).filter(([, list]) => list.length).map(([side, list]) => [side, list.map((rest) => rest.on).join()])), on, `${id}: hands of a bare skeleton lie on something else`)
  check(back.much < 2, `${id} of a bare skeleton comes back ${back.much.toFixed(2)}° beside, ${back.bone} at frame ${back.at}`)
  for (const v of verdicts) check(v.ok, `${id} of a bare skeleton: ${told(v)}`)
}

// ---- from body to body
const on = (from, id) => { const motion = gate.motionOf(entry(id).is, bodies[from]); return { motion, recorded: gate.recordedOf(gate.sourceOfBody(bodies[from]), gate.clipOf(id, motion, bodies[from])) } }
/** How far a joint is beside its place at most, centimetres. `further`: so far all of the first one has gone beyond the other by right. */
const apart = (a, b, bone, further) =>
  100 * Math.max(...a.frames.map((f, i) => {
    const { x, y, z } = b.frames[Math.min(i, b.frames.length - 1)].at.get(bone), [left, ahead] = further?.[i] ?? [0, 0], at = f.at.get(bone)
    return Math.hypot(at.x - left - x, at.y - y, at.z - ahead - z)
  }))
/** A stop ends where the shoe that landed takes it: written for a longer foot it goes on for longer, but its recording goes as far as it
 *  went on the figure, by the leg. That much lies between the two in each frame, and hips and head are compared without it. Nothing else
 *  has a way that depends on the shoe. */
const furtherOn = (body, motion, text) => motion.way?.map((far, i) => [0, 1].map((c) => (far[c] * body.k) / figure.k - text.way[i][c]))
for (const { id } of BASE) {
  const { motion, recorded } = on('figure', id)
  for (const [name, body] of Object.entries(bodies)) {
    const { motion: here, verdicts } = gate.given(recorded, body)
    for (const v of verdicts) check(v.ok, `${id} of the figure on ${name}: ${told(v)}`)
    check(here.frames.length === motion.frames.length, `${id} has ${here.frames.length - 1} frames on ${name}, ${motion.frames.length - 1} on the figure`)
    const text = gate.motionOf(entry(id).is, body)
    const further = 'stop' in entry(id).is ? furtherOn(body, motion, text) : undefined, [hips, head] = ['hips', 'head'].map((bone) => apart(here, text, bone, further))
    const [hands, feet] = ['Hand', 'Foot'].map((limb) => Math.max(...['left', 'right'].map((side) => apart(here, text, side + limb))))
    show(id.padEnd(11), name.padEnd(7), `hips ${hips.toFixed(1)} head ${head.toFixed(1)} hands ${hands.toFixed(1)} feet ${feet.toFixed(1)} cm beside the text`)
    // The clothes of each body hold the arms out, and wide shoes stand wider.
    check(hips < 2 && head < 2 && feet < 7 && hands < 15, `${id} on ${name} is beside its text: hips ${hips.toFixed(1)}, head ${head.toFixed(1)}, hands ${hands.toFixed(1)}, feet ${feet.toFixed(1)} cm`)
    if (name !== 'figure') continue
    const turns = gate.turnsApart(here.frames, motion.frames)
    check(turns.much < 2.1, `${id} comes back to its own body ${turns.much.toFixed(2)}° beside, ${turns.bone} at frame ${turns.at}`)
  }
}
for (const [from, to] of [['coat', 'small'], ['small', 'coat'], ['robe', 'figure'], ['stiff', 'robe']])
  for (const id of ['walk-1', 'run-1', 'jump-1', 'seated-1', 'wave-1']) for (const v of gate.given(on(from, id).recorded, bodies[to]).verdicts) check(v.ok, `${id} of ${from} on ${to}: ${told(v)}`)
{
  const { recorded } = on('figure', 'seated-1')
  check(recorded.rests.left[0]?.on === 'leg' && recorded.rests.right[0]?.on === 'leg', `hands in the lap are not found: ${JSON.stringify(recorded.rests)}`)
}

// ---- what has to fail
for (const [what, { rule, of, spoil }] of Object.entries(gate.SPOILT)) {
  const v = gate.spoilt(on('figure', of).recorded, figure, spoil).find((v) => v.rule === rule)
  check(!v.ok, `not found: ${what} (${told(v)})`)
}
// A stop that goes 3 cm less or more than it should, on a leg of the texts, also where that brings it nearer to its text there.
for (const more of [-0.03, 0.03]) {
  const { motion, recorded } = on('figure', 'halt-1')
  recorded.frames.forEach(({ at }, i, { length }) => (at.get('hips').z += (more * i) / (length - 1)))
  for (const name of ['stiff', 'coat']) {
    const text = gate.motionOf(entry('halt-1').is, bodies[name]), hips = apart(gate.given(recorded, bodies[name]).motion, text, 'hips', furtherOn(bodies[name], motion, text))
    show(`halt-1, ${more * 100} cm further on ${name}: hips ${hips.toFixed(1)} cm beside the text`)
    check(hips > 2, `not found: a stop that goes ${more * 100} cm further on ${name} (hips ${hips.toFixed(1)} cm)`)
  }
}
for (const name of ['stiff', 'small', 'coat']) {
  const { planted, floor } = Object.fromEntries(gate.careless(on('figure', 'walk-1').recorded, bodies[name]).map((v) => [v.rule, v]))
  check(!planted.ok || !floor.ok, `turning the bones is enough on ${name}: ${told(planted)}, ${told(floor)}`)
}

// ---- a motion as a file
const { recorded } = on('figure', 'walk-1')
const notes = { rights: { scope: 'local-test', author: 'Nguyễn An', source: 'https://example.com/walk', licence: 'CC BY 4.0' }, of: { clip: 'walk', sha256: 'a1'.repeat(32) }, inPlace: true, sword: { hand: 'right', at: [0.05, -0.02, 0.01], turn: [0, 0.6, 0, 0.8], drawn: [[3, 40]] } }
const says = ({ loop, speed, aside, stands, down, rests, hilts, own }) => ({ loop, speed, aside, stands, down, rests, hilts, own })
for (const id of ['walk-1', 'jump-1', 'seated-1', 'side-left-1', 'kneeling-1']) {
  const { motion, recorded } = on('figure', id), file = gate.fileOf(recorded, notes), opened = gate.openMotion(file)
  if (opened.refused) { check(false, `${id}: its own file is refused, ${opened.refused}`); continue }
  const seconds = (recorded.frames.length - 1) / 60, turns = gate.turnsApart(opened.recorded.frames, recorded.frames), others = gate.turnsApart(await gate.readByOthers(file), recorded.frames)
  show(id.padEnd(11), `${(file.length / 1024).toFixed(0)} KB for ${seconds.toFixed(1)} s, turns ${turns.much.toFixed(2)}° beside, ${others.much.toFixed(2)}° in three-vrm`)
  check(turns.much < 0.3 && others.much < 0.3, `${id}: the file turns ${turns.bone} ${turns.much.toFixed(2)}° another way, and ${others.bone} ${others.much.toFixed(2)}° in three-vrm`)
  check(file.length < 20480 + 10240 * seconds, `${id} takes ${file.length} bytes`)
  assert.deepEqual(says(opened.recorded), says(recorded), `${id}: the file says something else of its motion`)
  assert.deepEqual(opened.notes, notes, `${id}: the file says something else of its rights`)
  assert.equal(opened.credit, 'Nguyễn An, CC BY 4.0, https://example.com/walk')
  // A written motion that is on a body already goes the same way.
  const straight = gate.openMotion(gate.fileOf(gate.recordingOf(motion, figure), notes))
  check(!straight.refused && gate.turnsApart(straight.recorded.frames, motion.frames).much < 0.3, `${id}: straight from its body it comes back another way`)
  assert.deepEqual([straight.recorded.stands, straight.recorded.rests], [motion.stands, motion.rests])
  for (const v of gate.given(opened.recorded, bodies.coat).verdicts) check(v.ok, `${id} from its file on coat: ${told(v)}`)
}
// Whatever a motion of the library ends with, also with the frame in which a foot lands, it is given from the file the Studio writes of it.
for (const { id, is } of BASE) {
  const opened = gate.openMotion(gate.fileOf(gate.recordingOf(gate.motionOf(is, figure), figure), notes))
  if (opened.refused) { check(false, `${id}: its file is refused, ${opened.refused}`); continue }
  let verdicts = []
  try { verdicts = gate.given(opened.recorded, bodies.coat).verdicts } catch (error) { check(false, `${id} from its file cannot be given: ${error.message}`) }
  for (const v of verdicts) check(v.ok, `${id} straight from its body, from its file on coat: ${told(v)}`)
}
// Knees that come down in the last frame of a loop stay down over its seam.
{
  const { recorded } = on('figure', 'kneeling-1'), n = recorded.frames.length - 1
  for (const down of [[[n, n]], [[0, 10], [n, n]], [[0, n - 40], [n, n]]])
    try { for (const v of gate.given({ ...recorded, down }, bodies.coat).verdicts) check(v.ok, `kneeling-1, down in ${JSON.stringify(down)}: ${told(v)}`) } catch (error) { check(false, `kneeling-1, down in ${JSON.stringify(down)}, cannot be given: ${error.message}`) }
}
assert.deepEqual(gate.SCOPES.flatMap((a) => gate.SCOPES.map((b) => gate.stricter(a, b))), ['private', 'private', 'private', 'private', 'local-test', 'local-test', 'private', 'local-test', 'redistributable'])

// ---- files from anywhere
const good = gate.fileOf(recorded, notes)
/** The same file with other words in it, and other numbers behind them. */
function changed(by, cut = (bin) => bin) {
  const view = new DataView(good.buffer), end = 20 + view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(good.subarray(20, end)))
  const head = new TextEncoder().encode(JSON.stringify(by(json) ?? json)), wide = Math.ceil(head.length / 4) * 4, bin = cut(good.slice(end + 8))
  const file = new Uint8Array(28 + wide + bin.length).fill(32), to = new DataView(file.buffer)
  file.set(good.subarray(0, 20)), file.set(head, 20), file.set(bin, 28 + wide)
  to.setUint32(8, file.length, true), to.setUint32(12, wide, true), to.setUint32(20 + wide, bin.length, true), to.setUint32(24 + wide, 0x004e4942, true)
  return file
}
const refused = (file) => gate.openMotion(file).refused
/** The same file with curves in place of its straight ways, `many` lists of times and of turns with so many keys each, up to
 *  `last` seconds. `on`: which list of times and which of turns the channel of a node takes. `more`: nodes beside the person. */
function curved({ many = 1, count = 20, last = 1, more = 0, on = () => [0, 0] }) {
  const lists = [...Array(many).fill(Float32Array.from({ length: count }, (_, i) => (i * last) / (count - 1))), ...Array(many).fill(Float32Array.from({ length: count * 12 }, (_, i) => +(i % 12 === 7)))].map((list) => Buffer.from(list.buffer))
  let from = 0
  return changed((json) => {
    const { accessors, bufferViews, buffers, nodes, animations: [animation] } = json, first = accessors.length, at = buffers[0].byteLength
    for (const [i, list] of lists.entries()) {
      bufferViews.push({ buffer: 0, byteOffset: at + from, byteLength: list.length }), (from += list.length)
      accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: i < many ? count : count * 3, type: i < many ? 'SCALAR' : 'VEC4' })
    }
    buffers[0].byteLength = at + from
    for (let i = 0; i < more; i++) nodes.push({})
    animation.samplers = nodes.map((_, node) => { const [times, turns] = on(node); return { input: first + times, output: first + many + turns, interpolation: 'CUBICSPLINE' } })
    animation.channels = nodes.map((_, node) => ({ sampler: node, target: { node, path: 'rotation' } }))
  }, (bin) => Buffer.concat([bin, ...lists]))
}
/** Of another program: nothing is said of the feet, and what is said may be anything. */
const plain = gate.openMotion(changed((json) => void delete json.extras))
check(!plain.refused && plain.recorded.loop && Math.abs(plain.recorded.speed - recorded.speed) < 0.05 && plain.recorded.stands.left.length === 1, `a file without our record is read as ${JSON.stringify(plain.recorded && says(plain.recorded))}`)
assert.deepEqual(plain.notes, { rights: { scope: 'private', author: '', source: '', licence: '' } }, 'a file that says nothing goes further than this computer')
for (const extras of [7, [], 'x', { motion: null }, { motion: { rights: { scope: 'anywhere', author: { a: 1 }, licence: '\u202ea\u0000  b\n' + 'c'.repeat(9999) }, of: { clip: 'x', sha256: '../../x' }, sword: { hand: 'tail' }, frames: 64, loop: true, speed: 1e99, stands: { left: [[5, 2]] } } }]) {
  const opened = gate.openMotion(changed((json) => void (json.extras = extras)))
  if (opened.refused) { check(false, `odd extras are a reason to refuse: ${opened.refused}`); continue }
  check(opened.notes.rights.scope === 'private' && !opened.notes.of && !opened.notes.sword && opened.notes.rights.author === '' && opened.notes.rights.licence.length <= 300 && !/[\p{Cc}\p{Cf}]/u.test(opened.notes.rights.licence), `odd extras come through: ${JSON.stringify(opened.notes).slice(0, 200)}`)
  assert.deepEqual(says(opened.recorded), says(plain.recorded), 'odd extras change the motion')
}
const BROKEN = {
  'no file at all': [new Uint8Array(), 'format'],
  'some text': [new TextEncoder().encode('{"asset": {"version": "2.0"}, "nodes": []}'), 'format'],
  'a model without an animation': [changed((json) => void delete json.extensions), 'format'],
  'a file that was cut off': [good.slice(0, good.length - 400), 'broken'],
  'words that are cut off': [good.slice(0, 900), 'broken'],
  'numbers that are cut off': [changed(() => {}, (bin) => bin.slice(0, 2000)), 'broken'],
  'a count without end': [changed((json) => void (json.accessors[1].count = 2 ** 40)), 'broken'],
  'a count that is none': [changed((json) => void (json.accessors[1].count = -4)), 'broken'],
  'a list that begins behind its end': [changed((json) => void (json.accessors[1].byteOffset = 1e9)), 'broken'],
  'the same numbers read over and over': [changed((json) => { json.accessors.forEach((a) => Object.assign(a, { bufferView: 1, byteOffset: 0, count: a.type === 'VEC4' ? 800 : a.count })) }), 'broken'],
  'a bone that is not there': [changed((json) => void (json.extensions.VRMC_vrm_animation.humanoid.humanBones.head.node = 999)), 'broken'],
  'a bone under itself': [changed((json) => void json.nodes[1].children.push(0)), 'broken'],
  'a place without numbers': [changed((json) => void (json.nodes[3].translation = ['a', null, 0])), 'broken'],
  'a bone called by a word': [changed((json) => void (json.extensions.VRMC_vrm_animation.humanoid.humanBones.head.node = 'length')), 'broken'],
  'a bone called by what every list has': [changed((json) => void (json.extensions.VRMC_vrm_animation.humanoid.humanBones.head.node = 'map')), 'broken'],
  'a bone between two': [changed((json) => void (json.extensions.VRMC_vrm_animation.humanoid.humanBones.head.node = 1.5)), 'broken'],
  'numbers of a kind that every object has': [changed((json) => void (json.accessors[1].componentType = 'constructor')), 'broken'],
  'numbers of a kind written as a word': [changed((json) => void (json.accessors[1].componentType = '5122')), 'broken'],
  'a few curves in every mixture': [curved({ many: 8, count: 2000, on: (node) => [node >> 3 & 7, node & 7] }), 'broken'],
  'a curve of many days': [curved({ last: 1e6 }), 'long'],
  'five minutes of a person with fingers': [curved({ last: 300 }), 'long'],
  'time that goes back': [changed(() => {}, (bin) => { new Float32Array(bin.buffer, 0, 8).reverse(); return bin }), 'broken'],
  'nobody': [changed((json) => void (json.extensions.VRMC_vrm_animation.humanoid = {})), 'skeleton'],
  'somebody without arms': [changed((json) => { const { humanBones } = json.extensions.VRMC_vrm_animation.humanoid; for (const bone in humanBones) if (/Arm/.test(bone)) delete humanBones[bone] }), 'skeleton'],
  'a body without any length': [changed((json) => { for (const node of json.nodes) node.translation = [0, 0, 0] }), 'skeleton'],
  'a bone a thousand kilometres away': [changed((json) => void (json.nodes[1].translation = [0, 1e6, 0])), 'skeleton'],
  'no animation': [changed((json) => void delete json.animations), 'clip'],
}
for (const [what, [file, code]] of Object.entries(BROKEN)) assert.equal(refused(file), code, what)
// A skeleton that is odd and still a person's: toes on one foot, a finger without its middle.
for (const bones of [['rightToes'], ['leftMiddleIntermediate']]) {
  const odd = gate.openMotion(changed((json) => { for (const bone of bones) delete json.extensions.VRMC_vrm_animation.humanoid.humanBones[bone]; delete json.extras }))
  check(!odd.refused && gate.given(odd.recorded, bodies.coat).verdicts.every(({ rule, ok }) => ok || rule === 'even'), `a skeleton without ${bones}: ${odd.refused ?? 'breaks a rule'}`)
}
assert.deepEqual(gate.openMotion(BROKEN['somebody without arms'][0]).missing, ['leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm'])
// Four thousand nodes that all go the way of one long curve: it is made once, and only for the person.
{
  const file = curved({ count: 20000, last: 10, more: 4000 }), before = process.memoryUsage().arrayBuffers, began = performance.now(), opened = gate.openMotion(file)
  const [took, room] = [performance.now() - began, (process.memoryUsage().arrayBuffers - before) / 2 ** 20]
  show('one curve for 4000 nodes:', Math.round(took), 'ms,', Math.round(room), 'MB')
  check(!opened.refused && took < 5000 && room < 60, `a curve shared by 4000 nodes: ${opened.refused ?? 'read'}, ${Math.round(took)} ms, ${Math.round(room)} MB`)
}
// Whatever is wrong in a file, it is read or refused, and soon. The same file every time.
let seed = 7
const ODDS = 1000
const random = (below) => (seed = (seed * 48271) % 2147483647) % below
const ODD = [null, true, 'length', 'constructor', '', -1, 0, 1.5, 1e308, 2 ** 31, [], {}, [null], 'CUBICSPLINE', 5126, 'VEC3', 7]
/** One word or number of the file, anywhere in it, is another one. */
const twisted = () => changed((json) => {
  for (let at = json; ;) {
    const words = Object.keys(at), word = words[random(words.length)]
    if (at[word] && typeof at[word] === 'object' && Object.keys(at[word]).length && random(6)) at = at[word]
    else return void (at[word] = structuredClone(ODD[random(ODD.length)]))
  }
})
const bytes = (i) => {
  const file = good.slice(0, i % 4 ? good.length : 20 + random(good.length - 20))
  for (let n = 1 + random(6); n; n--) file[random(file.length)] = random(256)
  return file
}
for (let i = 0; i < ODDS; i++) {
  const file = i % 2 ? twisted() : bytes(i / 2)
  const began = performance.now()
  try { gate.openMotion(file) } catch (e) { check(false, `file ${i} of the odd ones stops the reader: ${e.message}`) }
  check(performance.now() - began < 3000, `file ${i} of the odd ones takes ${Math.round(performance.now() - began)} ms`)
}

// ---- skeletons and clips that are none
{
  const motion = gate.motionOf(entry('wave-1').is, figure), clip = gate.clipOf('wave-1', motion, figure), { root } = gate.foreign(motion, figure, { names: 'mixamo' })
  assert.deepEqual(gate.recordedOf(gate.sourceOf(root), clip), { refused: 'clip', missing: [] }, 'a clip of another skeleton plays')
  // As long as a clip may be, of a person without fingers: about 100 000 places of soles to go through.
  const walk = gate.motionOf(entry('walk-1').is, figure), bare = gate.foreign(walk, figure, { names: 'vrm', fingers: false }), source = gate.sourceOf(bare.root)
  const often = (seconds) => { const { clip } = bare, all = clip.clone(), rounds = Math.floor(seconds / clip.duration), step = clip.duration + 1 / 60; for (const track of all.tracks) { const { times, values } = track; track.times = Float32Array.from({ length: times.length * rounds }, (_, i) => times[i % times.length] + Math.floor(i / times.length) * step); track.values = Float32Array.from({ length: values.length * rounds }, (_, i) => values[i % values.length]) } return all.resetDuration() }
  const began = performance.now(), long = gate.recordedOf(source, often(290))
  show('five minutes without fingers:', long.refused ?? long.frames.length, Math.round(performance.now() - began), 'ms')
  check(!long.refused && long.stands.left.length > 200, `five minutes of a walk: ${long.refused ?? long.stands.left.length + ' steps'}`)
  assert.deepEqual(gate.recordedOf(source, often(420)), { refused: 'long', missing: [] }, 'a clip may take any memory')
  root.traverse((o) => { if (/Leg|Foot/.test(o.name)) o.name = 'tentacle' })
  assert.deepEqual(gate.sourceOf(root), { refused: 'skeleton', missing: ['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'] })
}

// ---- whole files of other programs
let files = 0
{
  await MeshoptEncoder.ready
  // What the reader says of a broken file goes to the console of the page.
  console.info = () => {}
  const FILES = {
    '.glb, Mixamo in centimetres': [{ names: 'mixamo', units: 100, axes: [90, 0, 0] }, glbOf],
    '.glb, packed': [{ names: 'vroid', arms: 45 }, (root, clips) => glbOf(root, clips, { pack: MeshoptEncoder })],
    ".gltf, Unreal's mannequin": [{ names: 'unreal', units: 100, back: 5, axes: [0, 90, 90], arms: 45 }, (root, clips) => glbOf(root, clips, { gltf: true })],
    '.fbx, Mixamo in centimetres': [{ names: 'mixamo', units: 100, axes: [90, 0, 0] }, fbxOf],
    '.fbx, 30 a second, counted from frame 1': [{ names: 'mixamo', units: 100, fps: 30 }, (root, clips) => fbxOf(root, clips, { late: 1 / 30 })],
    '.fbx, Blender with z up': [{ names: 'blender', back: 2, lies: 'always', axes: [0, 0, 90] }, (root, clips) => fbxOf(root, clips, { up: 2 })],
    '.fbx, each angle with keys of its own': [{ names: 'mixamo' }, (root, clips) => fbxOf(root, clips, { thin: 0.05 })],
    // Blender leaves a figure in the file as it stood on the frame of the export.
    '.glb, bent in the file, straight in its skin': [{ names: 'mixamo' }, (root, clips) => {
      root.updateMatrixWorld(true)
      const skin = {}
      root.traverse((o) => { if (o.isBone) skin[o.name] = new Matrix4().copy(o.matrixWorld) })
      for (const { name, values } of clips[0].tracks) if (name.endsWith('.quaternion')) root.getObjectByProperty('uuid', name.split('.')[0]).quaternion.fromArray(values, 40)
      return glbOf(root, clips, { skin })
    }],
  }
  const made = (id, shape, make) => {
    const motion = gate.motionOf(entry(id).is, figure), { root, clip } = gate.foreign(motion, figure, shape)
    clip.name = id
    return { motion, root, clip, file: make?.(root, [clip]) }
  }
  for (const id of ['walk-1', 'wave-1', 'jump-1'])
    for (const [what, [shape, make]] of Object.entries(FILES)) {
      const { motion, file } = made(id, shape, make), began = performance.now(), is = await gate.openFile(file), read = is.refused ? is : is.read(0)
      if (read.refused) { check(false, `${id}, ${what}: refused, ${read.refused}, without ${read.missing}`); continue }
      const { frames, loop, speed } = read.recorded
      const far = gate.turnsApart(frames.filter((_, i) => i % (shape.fps ? 2 : 1) === 0), motion.frames, (bone) => shape.back !== 2 || !/spine|chest/i.test(bone))
      show(id.padEnd(8), what.padEnd(46), `read ${far.much.toFixed(2)}°, ${Math.round(performance.now() - began)} ms`)
      check(far.much < 0.5, `${id}, ${what}: read ${far.much.toFixed(2)}° beside, ${far.bone} at frame ${far.at}`)
      assert.deepEqual([is.vrma, is.clips.map((c) => c.name), Math.round(is.clips[0].seconds * 30)], [false, [id], Math.round((motion.frames.length - 1) / 2)], what)
      // A wave ends as it began: it may go round too.
      check((loop || !motion.loop) && Math.abs(speed - motion.speed) < 0.05, `${id}, ${what}: loop ${loop}, ${speed} m/s`)
      files++
    }
  const blender = new Uint8Array(readFileSync(new URL('fixtures/motion-files/walk.fbx', import.meta.url))), walk = await gate.openFile(blender)
  assert.deepEqual([walk.refused, walk.clips?.map((c) => [c.name, c.seconds.toFixed(3)])], [undefined, [['walk', '1.067']]])
  {
    const { frames, loop, speed } = walk.read(0).recorded, { motion } = made('walk-1', { names: 'mixamo' }), far = gate.turnsApart(frames, motion.frames, (bone) => !FINGER.test(bone))
    show("Blender's own file:", `read ${far.much.toFixed(2)}° (${far.bone} at ${far.at}), ${speed.toFixed(2)} m/s`)
    check(far.much < 0.6 && loop && Math.abs(speed - motion.speed) < 0.06, `Blender's own file: read ${far.much.toFixed(2)}° beside, ${far.bone} at frame ${far.at}, loop ${loop}, ${speed} m/s for ${motion.speed}`)
  }
  // Several clips, of which one moves nobody; who made it, as Sketchfab writes it, and in the one place glTF has for it.
  const { root, clip, file } = made('wave-1', { names: 'mixamo' }, glbOf), again = clip.clone(), still = new AnimationClip('nothing', 1, [])
  again.name = 'once\u0000 more'
  const three = await gate.openFile(glbOf(root, [clip, still, again], { asset: { copyright: 'not this one', extras: { author: ' A  maker ', source: 'https://example.com/m', license: 'CC-BY-4.0', title: 7 } } }))
  assert.deepEqual([three.clips.map((c) => c.name), three.credit, three.own], [['wave-1', 'once more'], { author: 'A maker', source: 'https://example.com/m', licence: 'CC-BY-4.0' }, undefined])
  assert.deepEqual(three.read(1).notes, { rights: { scope: 'private', author: '', source: '', licence: '' } }, 'a file from elsewhere stays here')
  assert.deepEqual((await gate.openFile(glbOf(root, [clip], { asset: { copyright: '2026 A maker', extras: 'x' } }))).credit, { author: '2026 A maker', source: '', licence: '' })
  // One of ours is what openMotion says it is.
  const ours = await gate.openFile(good)
  assert.deepEqual([ours.vrma, ours.clips.length, ours.own, ours.read(0).recorded.frames.length], [true, 1, notes.rights, recorded.frames.length])

  const text = (make) => new TextEncoder().encode(JSON.stringify(make(JSON.parse(new TextDecoder().decode(glbOf(root, [clip], { gltf: true }))))))
  const legless = made('wave-1', { names: 'mixamo' })
  legless.root.traverse((o) => { if (/Leg|Foot/.test(o.name)) o.name = 'tentacle' })
  // In the middle of a step, and no skin that knows better.
  const caught = made('walk-1', { names: 'mixamo' })
  for (const { name, values } of caught.clip.tracks) if (name.endsWith('.quaternion')) caught.root.getObjectByProperty('uuid', name.split('.')[0]).quaternion.fromArray(values, 40)
  /** A copy whose longest packed list was changed: how many it says it has, and what lies in it. */
  const longest = (fbx, change) => {
    const copy = fbx.slice(), view = new DataView(copy.buffer), found = []
    const look = (from, to) => {
      for (const { name, values, inside, end } of records(copy, from, to)) {
        // The curves are read by us, all else by three.js.
        if (name === 'AnimationCurve') continue
        if (inside > values && 'bcifld'.includes(String.fromCharCode(copy[values])) && view.getUint32(values + 5, true)) found.push([values, view.getUint32(values + 9, true)])
        look(inside, end)
      }
    }
    look(START, copy.length)
    const [at, long] = found.sort((a, b) => b[1] - a[1])[0]
    change({ count: new DataView(copy.buffer, at + 1, 4), body: copy.subarray(at + 13, at + 13 + long) })
    return copy
  }
  const { text: word, id, list } = VALUE, LANES = Array.from({ length: 3000 }, (_, i) => i + 100), KEYS = 1e5, TICKS = Array.from({ length: KEYS }, (_, i) => i * 1e6)
  /** A hundred numbers, and 60 MB after them. */
  const trailing = binaryFbx(['Objects', [], [['Geometry', [id(1), word('a'), word('Mesh')], [['Vertices', [list('d', 100, Buffer.concat([deflateSync(Buffer.alloc(800)), Buffer.alloc(6e7)]))]]]]]])
  /** One curve that three thousand joints share. */
  const shared = binaryFbx(
    ['Objects', [], [
      ['Model', [id(1), word('Hips'), word('LimbNode')]], ['AnimationStack', [id(2), word('a'), word('')]], ['AnimationLayer', [id(3), word('l'), word('')]],
      ['AnimationCurve', [id(7), word('c'), word('')], [['KeyTime', [list('l', KEYS, deflateSync(Buffer.from(BigInt64Array.from(TICKS, BigInt).buffer)))]], ['KeyValueFloat', [list('f', KEYS, deflateSync(Buffer.alloc(4 * KEYS)))]]]],
      ...LANES.map((i) => ['AnimationCurveNode', [id(i), word('R'), word('')]]),
    ]],
    ['Connections', [], [[1, 0], [3, 2], ...LANES.flatMap((i) => [[i, 3], [i, 1, 'Lcl Rotation'], [7, i, 'd|X']])].map(([a, b, as]) => ['C', [word(as ? 'OP' : 'OO'), id(a), id(b), ...(as ? [word(as)] : [])]])],
  )
  const sharedText = (times, values, { stacks = 1 } = {}) => new TextEncoder().encode(['; FBX 7.4.0 project file', ...record('FBXHeaderExtension: ', 'FBXVersion: 7400'),
    ...record('Objects: ', record('Model: 1, "Model::Hips", "LimbNode"'), ...Array.from({ length: stacks }, (_, i) => record(`AnimationStack: ${2 + i * 1e4}, "AnimStack::a", ""`)), record('AnimationLayer: 3, "AnimLayer::l", ""'),
      record('AnimationCurve: 7, "AnimCurve::", ""', [['KeyTime', times], ['KeyValueFloat', values]].map(([name, list]) => record(`${name}: *${KEYS}`, 'a: ' + list)).flat()), ...LANES.map((i) => record(`AnimationCurveNode: ${i}, "AnimCurveNode::R", ""`))),
    ...record('Connections: ', 'C: "OO",1,0', ...Array.from({ length: stacks }, (_, i) => `C: "OO",3,${2 + i * 1e4}`), ...LANES.flatMap((i) => [`C: "OO",${i},3`, `C: "OP",${i},1, "Lcl Rotation"`, `C: "OP",7,${i}, "d|X"`])), ''].join('\n'))
  const REFUSED = {
    'nothing': [new Uint8Array(), 'format'],
    'a picture': [Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10), 'format'],
    'some JSON': [new TextEncoder().encode('{"name": "x"}'), 'format'],
    'a .gltf with its numbers beside it': [text((json) => ((json.buffers[0].uri = 'wave.bin'), json)), 'parts'],
    'a .gltf that names an address': [text((json) => ((json.buffers[0].uri = 'https://example.com/wave.bin'), json)), 'parts'],
    'addresses that no list of buffers shows': [text((json) => ({ ...json, buffers: { 0: { byteLength: 64, uri: 'https://example.com/wave.bin' }, length: 1 } })), 'broken'],
    'a buffer that is not there': [text((json) => ((json.bufferViews[3].buffer = 7), json)), 'broken'],
    'a .gltf that was cut off': [glbOf(root, [clip], { gltf: true }).slice(0, 5000), 'broken'],
    'a .glb that was cut off': [file.slice(0, 5000), 'broken'],
    'an FBX of a kind that nobody reads': [new TextEncoder().encode('Kaydara FBX Binary  \0\x1a\0' + 'x'.repeat(80)), 'broken'],
    'no clip': [glbOf(root, []), 'clip'],
    'a clip that moves nobody': [glbOf(root, [still]), 'clip'],
    'a skeleton caught in a step, .glb': [glbOf(caught.root, [caught.clip]), 'rest'],
    'a skeleton caught in a step, .fbx': [fbxOf(caught.root, [caught.clip]), 'rest'],
    'a turn without end, .fbx': [new TextEncoder().encode(new TextDecoder().decode(fbxOf(root, [clip])).replace(/KeyTime: \*(\d+) \{\s*a: [^\n]*(\s*\}\s*KeyValueFloat: \*\d+ \{\s*)a: [^\n]*/g, (_, n, rest) => `KeyTime: *2 {\na: 0,${46186158000 * 1e9}${rest}a: 0,1e15`)), 'long'],
    'a list that holds more than it says, .fbx': [longest(blender, ({ body }) => body.set(deflateSync(Buffer.alloc(body.length * 900)))), 'broken'],
    'a list that says more than it holds, .fbx': [longest(blender, ({ count }) => count.setUint32(0, count.getUint32(0, true) + 1, true)), 'broken'],
    'lists without end, .fbx': [longest(blender, ({ count }) => count.setUint32(0, 2 ** 32 - 1, true)), 'big'],
    'a list with much behind it, .fbx': [trailing, 'broken'],
    'one long curve on three thousand joints, .fbx': [shared, 'long'],
    'the same in a text, .fbx': [sharedText(TICKS.join(), TICKS.join()), 'long'],
    'a curve of nothing but commas, .fbx': [sharedText(','.repeat(4e6), ','.repeat(4e6)), 'skeleton'],
    'twenty thousand clips of one layer, .fbx': [sharedText('', '', { stacks: 20_000 }), 'long'],
    'no person, .glb': [glbOf(legless.root, [legless.clip]), 'skeleton'],
    'no person, .fbx': [fbxOf(legless.root, [legless.clip]), 'skeleton'],
  }
  // Nothing is asked of any address.
  const asked = [], { fetch } = globalThis
  globalThis.fetch = (url, ...more) => (asked.push(String(url.url ?? url)), fetch(url, ...more))
  for (const [what, [bytes, code]] of Object.entries(REFUSED)) {
    const began = performance.now(), is = await gate.openFile(bytes)
    assert.ok(performance.now() - began < 10_000, `${what}: it took ${performance.now() - began} ms to say no`)
    assert.deepEqual([is.refused, is.missing?.length > 0], [code, code === 'skeleton'], what)
  }
  assert.deepEqual(asked.filter((url) => !/^(data|blob):/.test(url)), [], 'a file may have the page ask an address')
  // Nothing in a file stops the page.
  const { warn, error } = console
  console.warn = console.error = () => {}
  const kinds = [file, glbOf(root, [clip], { gltf: true }), fbxOf(root, [clip]), blender], codes = new Set()
  for (let i = 0; i < 320; i++) {
    const odd = kinds[i % 4].slice()
    for (let n = 1 + random(5); n; n--) odd[random(i % 8 < 4 ? 6000 : odd.length)] = random(256)
    const began = performance.now()
    try {
      const is = await gate.openFile(odd)
      if (!is.refused) for (const n of is.clips.keys()) is.read(n)
      codes.add(is.refused ?? 'read')
    } catch (e) { check(false, `odd file ${i} of another program stops the reader: ${e.message}`) }
    check(performance.now() - began < 3000, `odd file ${i} of another program takes ${Math.round(performance.now() - began)} ms`)
  }
  Object.assign(console, { warn, error })
  show('odd files of other programs:', [...codes].join(', '))
}

for (const text of bad) console.error('  ' + text)
if (bad.length) { say(`${bad.length} faults`); process.exit(1) }
say(`${Object.keys(SHAPES).length} kinds of files, ${BASE.length} motions from body to body, ${Object.keys(BROKEN).length + ODDS} broken files, ${files} whole files of other programs`)
say('ok')
