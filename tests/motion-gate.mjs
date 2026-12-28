// The gate of the Motion library (docs/planning/motion-library.md, "The gate every entry passes"), in Node: no browser, no
// build, no model file. The package is bundled in memory by esbuild.
//   node tests/motion-gate.mjs            the check, about a minute: each body has a thread of its own
//   node tests/motion-gate.mjs --write    writes the numbers beside the shelves (packages/animation/shelf/*.json) anew
//   node tests/motion-gate.mjs --table    shows every number
//   node tests/motion-gate.mjs --bodies <file>   measures real characters too: a list {"name": "path of a VRM"} that stays
//                                         on this computer, work/motion-library/bodies.json when there is one
// Proves: every motion and pose of the shelves passes every rule on five bodies made in code and on the grey figure of the
// cards, read on the clip as it plays; the
// arithmetic the rules read the skin by is what three.js draws, within 0.1 mm; a broken example of each rule fails that
// rule, and what cannot be read fails too; a character is read alike when it was turned and moved, when its clothes took the
// place of its skin, when they have few faces, and when it holds something; a foot may be up from the first key to the last; hands lie on the skin and the clothes they should
// touch, and whoever sits, kneels or leans is on seat, floor or wall; each of the five bodies shows the faults its shoes and clothes were made for, when
// a foot is held at its toe joint and the arms get no room; the numbers and the places of hands, feet, hips and head and
// the tags are those kept beside the shelf, so a change of the solver that moves an approved motion shows; ids, names, rights and groups are as
// the library needs them, and the page's cards were drawn from the texts as they are. Rules that come with a later round are named and not counted as passed. A real character is
// measured only where its file lies; what breaks a rule on it is said and stops nothing, since its clothes and its skin are
// not the library's.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

const PINS = (shelf) => `packages/animation/shelf/${shelf}.json`
/** What each entry of all shelves is found by: a file of its own, because the Studio reads it. */
const TAGGED = 'packages/animation/shelf/tags.json'
const code = isMainThread
  ? (await build({ entryPoints: ['packages/animation/gate/index.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })).outputFiles[0].contents
  : workerData.code
const gate = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
const { SHELVES, BODIES, BROKEN, LIMITS, LATER } = gate
const BASE = SHELVES.base, ALL = Object.values(SHELVES).flat()
const say = (...a) => console.log('[motion-gate]', ...a)
const round = (x) => (x === null ? null : Math.round(x * 100) / 100 + 0)

// ---- one body, in a thread of its own: what the rules say of every entry on it
if (!isMainThread) {
  const { name, file } = workerData
  const body = gate.dressed(file ? await gate.fileRig(readFileSync(file)) : name === 'grey' ? gate.figure() : BODIES[name]())
  const found = {}
  for (const entry of ALL) {
    const { motion, verdicts } = gate.tried(entry, body)
    found[entry.id] = { frames: motion.frames.length - 1, verdicts, ...(name === 'figure' && { places: gate.placesOf(motion), tags: gate.tagsOf(motion, body) }) }
  }
  parentPort.postMessage({ k: body.k, room: body.room, found })
  process.exit(0)
}
const on = (name, file) =>
  new Promise((done, fail) => {
    const thread = new Worker(new URL(import.meta.url), { workerData: { code, name, file } })
    thread.once('message', done).once('error', fail).once('exit', (code) => code && fail(new Error(`the thread of ${name} ended with ${code}`)))
  })

const bad = []
const check = (ok, text) => ok || bad.push(text)
const told = ({ rule, worst, limit, at, side }) => `${rule} ${worst === null ? 'could not be read' : `${+worst.toFixed(3)} ${LIMITS[rule].unit}`} (at most ${limit})${at === undefined ? '' : ` at frame ${at}`}${side ? `, ${side}` : ''}`

// ---- the shelves themselves
assert.equal(new Set(ALL.map((e) => e.id)).size, ALL.length, 'two entries have one id')
for (const e of ALL) {
  assert.match(e.id, /^[a-z]+(-[a-z]+)*-\d+$/, `${e.id}: a word and a number`)
  assert.ok(e.name.en && e.name.vi, `${e.id} has no name in both languages`)
}
for (const lang of ['en', 'vi']) assert.equal(new Set(ALL.map((e) => e.name[lang])).size, ALL.length, `two entries have one name (${lang})`)
for (const use of ['stand', 'walk', 'run']) assert.equal(ALL.filter((e) => e.as === use).length, 1, `one entry is what a character uses to ${use}`)
for (const shelf of Object.values(SHELVES)) assert.deepEqual(shelf.map((e) => e.order), shelf.map((e) => e.order).sort((a, b) => a - b), 'a shelf is not in its order')

// ---- the page: each entry in one group, and with a picture drawn from the text it has now
const pictures = JSON.parse(readFileSync('apps/studio/motions/cards/cards.json', 'utf8'))
for (const [shelf, entries] of Object.entries(SHELVES)) {
  const grouped = gate.GROUPS[shelf].flatMap((g) => g.has)
  assert.deepEqual([...grouped].sort(), entries.map((e) => e.id).sort(), `an entry of ${shelf} is in no group of packages/animation/shelf/groups.ts, or in two`)
  const old = entries.filter((e) => pictures[shelf].cells[e.id]?.of !== createHash('sha256').update(JSON.stringify(e.is)).digest('hex').slice(0, 8)).map((e) => e.id)
  assert.deepEqual([old, Object.keys(pictures[shelf].cells).length], [[], entries.length], 'cards that do not show the text as it is: node tools/motion/sheet.mjs --cards')
}

// ---- every motion on every body, and on real characters where the computer has them
const asked = process.argv.indexOf('--bodies')
const listed = asked > 0 ? process.argv[asked + 1] : 'work/motion-library/bodies.json'
const real = asked > 0 || existsSync(listed) ? Object.entries(JSON.parse(readFileSync(listed, 'utf8'))) : []
const names = Object.keys(BODIES)
const threads = await Promise.all([...[...names, 'grey'].map((name) => on(name)), ...real.map(([name, file]) => on(name, file))])
const made = Object.fromEntries(names.map((name, i) => [name, threads[i]]))
const rules = Object.keys(LIMITS).filter((r) => r !== 'source')
const numbers = (verdicts) => Object.fromEntries(verdicts.filter((v) => v.rule !== 'source').map((v) => [v.rule, round(v.worst)]))
const now = {}, found = {}
for (const { id } of ALL) {
  const { frames, places, tags } = made.figure.found[id]
  now[id] = { frames, gate: {}, places }
  found[id] = tags
  for (const [name, { found: all }] of [...Object.entries(made), ['the grey figure', threads[names.length]]]) {
    for (const v of all[id].verdicts) check(v.ok, `${id} on ${name}: ${told(v)}`)
    assert.equal(all[id].frames, frames, `${id} has another length on ${name}`)
    if (made[name]) now[id].gate[name] = numbers(all[id].verdicts)
  }
  check(tags.length, `${id} has no tag, so no search by what it does finds it`)
}
function table(name, { k, room, found }) {
  console.log(`\n${name}: leg ${(k * 0.767).toFixed(2)} m, arms out ${Math.round(room * 100)} cm`)
  console.log(['', ...rules].map((x, i) => x.padStart(i ? 9 : 18)).join(' '))
  for (const { id } of ALL) {
    const of = numbers(found[id].verdicts)
    console.log([id, ...rules.map((r) => String(of[r]))].map((x, i) => x.padStart(i ? 9 : 18)).join(' '))
  }
}
if (process.argv.includes('--table')) for (const [name, thread] of Object.entries(made)) table(name, thread)
for (const [i, [name]] of real.entries()) {
  const thread = threads[names.length + 1 + i]
  if (process.argv.includes('--table') || asked > 0) table(name, thread)
  for (const [id, { verdicts }] of Object.entries(thread.found)) for (const v of verdicts) if (!v.ok) say(`${id} breaks a rule on ${name}: ${told(v)}`)
}
const bodies = Object.fromEntries(names.map((name) => [name, gate.dressed(BODIES[name]())]))
for (const [name, file] of real) {
  const body = gate.dressed(await gate.fileRig(readFileSync(file)))
  for (const id of ['walk-1', 'run-1']) {
    const apart = gate.skinApart(gate.tried(BASE.find((e) => e.id === id), body).clip, body)
    check(apart < 0.1, `${id} on ${name}: the rules read the skin ${apart.toFixed(3)} mm beside what three.js draws`)
  }
}

// ---- the arithmetic
for (const [name, body] of Object.entries(bodies))
  for (const id of ['walk-1', 'run-1']) {
    const apart = gate.skinApart(gate.tried(BASE.find((e) => e.id === id), body).clip, body)
    check(apart < 0.1, `${id} on ${name}: the rules read the skin ${apart.toFixed(3)} mm beside what three.js draws`)
  }

// ---- what has to fail
for (const [what, { rule, on = 'figure', verdicts }] of Object.entries(BROKEN)) {
  const v = verdicts(bodies[on]).find((v) => v.rule === rule)
  check(!v.ok, `not found: ${what} (${told(v)})`)
}
check(gate.ALLOWED.verdicts(bodies.figure).find((v) => v.rule === 'behind').ok, 'a hand that the text holds behind the back counts as a fault')
check(Object.keys(LIMITS).every((rule) => Object.values(BROKEN).some((b) => b.rule === rule)), 'a rule has no broken example')
// Skin and shoes switched off: nobody can say how the feet stand and where the hands are.
const rig = BODIES.figure()
rig.root.traverse((o) => { if (/^(body|shoes)$/.test(o.name)) o.visible = false })
const unread = gate.tried(BASE[0], gate.dressed(rig)).verdicts.filter((v) => ['planted', 'floor', 'clothes'].includes(v.rule))
check(unread.length === 3 && unread.every((v) => !v.ok && v.worst === null), `a body whose feet and hands cannot be read passes: ${unread.map(told).join('; ')}`)

// ---- what files bring that these bodies do not have by themselves
const walk = BASE.find((e) => e.as === 'walk')
// Hands go from the knees up the thighs, and hair and cloth come to lie on the seat.
const sits = BASE.find((e) => e.id === 'sit-down-1')
const same = (what, odd, plain, off) => check(Object.entries(plain).every(([k, x]) => Math.abs(odd[k] - x) <= off), `${what}: ${JSON.stringify(odd)}, else ${JSON.stringify(plain)}`)
const readOf = (body) => ({ leg: body.k, room: body.room, heel: Math.min(...body.soles.left.map((s) => s.at.z)), tip: Math.max(...body.soles.left.map((s) => s.at.z)) })
const passes = (what, body) => { for (const e of [walk, sits]) for (const v of gate.tried(e, body).verdicts) check(v.ok, `${e.id} of ${what}: ${told(v)}`) }
for (const name of ['stiff', 'coat']) {
  const body = gate.dressed(gate.ODD.moved(BODIES[name]()))
  same(`${name}, turned and moved before it is read`, readOf(body), readOf(bodies[name]), 1e-6)
  passes(`${name}, turned and moved`, body)
}
const layered = gate.dressed(gate.ODD.layered(BODIES.figure()))
check(!BROKEN['a hand is written into the chest'].verdicts(layered).find((v) => v.rule === 'arms').ok, 'a hand in the chest does not show where the clothes took the place of the skin')
passes('a figure without skin under its clothes', layered)
const staff = gate.dressed(gate.ODD.staff(BODIES.figure()))
same('a figure with a staff in its hand', readOf(staff), readOf(bodies.figure), 1e-6)
passes('a figure with a staff in its hand', staff)
const coarse = gate.dressed(gate.coarse())
// Straight from ring to ring it is narrower than the fine one.
check(coarse.room > 0.06, `the arms beside a coat of large faces hang out ${coarse.room} m, ${bodies.coat.room} m beside the fine one`)
passes('a coat of large faces', coarse)

// ---- a foot that never comes down, which no text of the shelves has
const STAND = BASE.find((e) => e.as === 'stand').is.pose, SEATED = BASE.find((e) => e.id === 'seated-1').is.pose
const shifts = [-0.06, -0.03, 0], held = { ankle: [0.1, 0.16, -0.32], yaw: 8, pitch: 62 }, higher = { ankle: [0.1, 0.24, -0.34], yaw: 8, pitch: 70 }
const inAir = (sg, y, z) => ({ ankle: [sg * 0.1, y, z], pitch: 10 })
const UP = {
  'one foot always up': [{ t: 0, pose: { ...STAND, hips: shifts, l: held } }, { t: 1, pose: { ...STAND, hips: shifts, l: higher } }, { t: 2, pose: { ...STAND, hips: shifts, l: held } }],
  'both feet always up, on a seat': [{ t: 0, pose: { ...SEATED, l: inAir(1, 0.25, 0.3), r: inAir(-1, 0.25, 0.3) } }, { t: 1.2, pose: { ...SEATED, l: inAir(1, 0.32, 0.32), r: inAir(-1, 0.25, 0.3) } }],
}
for (const [what, keys] of Object.entries(UP)) for (const [name, body] of Object.entries(bodies)) {
  try {
    for (const v of gate.tried({ id: 'up-1', is: { keys }, from: BASE[0].from }, body).verdicts) check(v.ok, `${what}, on ${name}: ${told(v)}`)
  } catch (e) { check(false, `${what}, on ${name}: ${e.message}`) }
}

// ---- what the five bodies are for
for (const [name, body] of Object.entries(bodies)) {
  const { planted, floor, clothes } = Object.fromEntries(gate.careless(BASE.find((e) => e.as === 'walk'), body).map((v) => [v.rule, v]))
  check(planted.worst > 20 && floor.worst > 10, `a shoe held at its toe joint does not show on ${name}: ${told(planted)}, ${told(floor)}`)
  if (name === 'robe' || name === 'coat') check(clothes.worst > 2, `arms without room do not show on ${name}: ${told(clothes)}`)
}

// ---- the numbers beside the shelves
// Another processor rounds the last digit another way.
const near = (a, b, by) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= by : a === b)
/** The names in a part of the file, each with the names in it: a new rule or a new body has no number there yet. */
const inside = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).map(([k, v]) => `${k}(${inside(v)})`).join() : Array.isArray(o) ? o.flat().length : '')
for (const [shelf, entries] of Object.entries(SHELVES)) {
  const pins = PINS(shelf), ids = entries.map((e) => e.id)
  if (process.argv.includes('--write')) {
    const line = (o) => JSON.stringify(o).replaceAll(',"', ', "').replaceAll('":', '": ')
    const block = (o) => Object.entries(o).map(([k, v]) => `      ${JSON.stringify(k)}: ${line(v)}`).join(',\n')
    writeFileSync(pins, '{\n' + ids.map((id) => `  ${JSON.stringify(id)}: {\n    "frames": ${now[id].frames},\n    "gate": {\n${block(now[id].gate)}\n    },\n    "places": {\n${block(now[id].places)}\n    }\n  }`).join(',\n') + '\n}\n')
    say(`wrote ${pins}`)
    continue
  }
  const kept = JSON.parse(readFileSync(pins, 'utf8'))
  check(Object.keys(kept).join() === ids.join(), `${pins} has other entries than the shelf`)
  for (const [id, was] of Object.entries(kept)) {
    const is = now[id]
    if (!is) continue
    if (inside(was) !== inside(is)) { check(false, `${id} has other bodies, rules or places than ${pins}: --write`); continue }
    check(is.frames === was.frames, `${id} has ${is.frames} frames, ${was.frames} are kept`)
    for (const [body, rules] of Object.entries(was.gate)) for (const [rule, x] of Object.entries(rules)) check(near(is.gate[body]?.[rule], x, 0.02), `${id} on ${body}: ${rule} is ${is.gate[body]?.[rule]}, ${x} is kept`)
    for (const [bone, at] of Object.entries(was.places)) check(at.flat().every((x, i) => near(is.places[bone].flat()[i], x, 1)), `${id}: ${bone} is not where it was: ${JSON.stringify(is.places[bone])}, kept ${JSON.stringify(at)}`)
  }
}

if (process.argv.includes('--write')) writeFileSync(TAGGED, '{\n' + ALL.map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(found[id]).replaceAll(',"', ', "')}`).join(',\n') + '\n}\n')
else {
  const kept = JSON.parse(readFileSync(TAGGED, 'utf8'))
  check(Object.keys(kept).join() === Object.keys(found).join(), `${TAGGED} has other entries than the shelves`)
  for (const [id, was] of Object.entries(kept)) if (found[id]) check(found[id].join() === was.join(), `${id} is found by ${found[id].join(', ')}, kept is ${was.join(', ')}`)
}

for (const text of bad) say('FAIL', text)
say(`${BASE.length} motions and ${SHELVES.poses.length} poses on ${names.length} bodies made in code and ${real.length || 'no'} real ${real.length === 1 ? 'one' : 'ones'}, ${Object.keys(BROKEN).length} broken examples. Not checked yet: ${Object.entries(LATER).map(([what, when]) => `${what} (${when})`).join(', ')}`)
if (bad.length) process.exit(1)
say('ok')
