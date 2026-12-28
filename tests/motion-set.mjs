// A set of moves (docs/planning/motion-library.md, "Movesets, and playing them"), in Node: no browser, no build, no model file. The
// package is bundled in memory by esbuild.
//   node tests/motion-set.mjs            the check, about a minute
//   node tests/motion-set.mjs --table    shows the worst numbers of every body
// Proves, on the one-handed sword: the set is plain JSON and what is wrong in one is refused with a code and its place; a press 0.18
// s early is kept and one 0.3 s early is not, one press gives one move and never two; each blow lands once at 30, 60 and 120 steps a
// second and with uneven ones, at the same moments and with the same body; the chain read by seeking is the chain that plays, and a
// frame of a cut is found in it once; out of any moment of a move, a walk or a run into the next one a foot that stands stays within
// a millimetre, no arm is in the body, no shin in the other and no forearm wrung; the arms with the sword over walk and run pass the
// rules of the gate; the sword hangs in the hand of every body where the package says it does. And in fights made up by chance: no
// joint jumps when something changes, nobody drags a foot or turns it against his hips, every fight ends in the stance.
// For the Studio: the chain worked out in steps is the chain in one go, it is as long on every body as the file beside the set says and
// ends with nothing but the stance; a sword goes through a file and comes back within 1 mm and 0.1 degrees, and what the file says of it is
// what is read off a character that plays; one frame put on the bones is the clip at that moment; after a warm-up no press solves anything.
// A run is what somebody played, kept as what he pressed and when: played in pictures of 5 to 100 ms or in even ones, its clip has the
// same moves, the same blows within a frame, each part where the machine has it, and ends where the run ended; a guard held longer than
// its loop, hurt and win in it, nothing pressed, less than a frame, a minute that begins in the middle of a swing; ten minutes are
// wound to their last one in one call, and the time that takes is written down.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'
import { build } from 'esbuild'

const out = await build({ entryPoints: ['packages/animation/gate/set.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const gate = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const { BODIES, chainOf, chaining, inChain, known, KEPT, movesetOf, partsOf, Player, replaying, SWORD_SET, wayOf } = gate
const say = (...a) => console.log('[motion-set]', ...a)
const show = process.argv.includes('--table') ? (...a) => console.log(...a) : () => {}
const bad = []
const check = (ok, text) => ok || bad.push(text)
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by
/** Metres between two bodies at their worst joint. */
const apart = (a, b) => Math.max(...Array.from(a.at, ([bone, at]) => at.distanceTo(b.at.get(bone))))
/** Degrees between two turns. */
const turned = (a, b) => (360 / Math.PI) * Math.acos(Math.min(1, Math.abs(a.dot(b))))

// ---- the data
const set = movesetOf(JSON.parse(JSON.stringify(SWORD_SET)), known)
assert.deepEqual(set, SWORD_SET, 'the sword set comes back from JSON as it is written')
const broken = {
  'no object': [() => 7, 'form', 'set'],
  'no name': [(s) => delete s.name, 'form', 'name'],
  'a stance that is not there': [(s) => (s.stance = 'sword-stance-9'), 'motion', 'stance'],
  'a stance that ends': [(s) => (s.stance = 'sword-slash-1'), 'loop', 'stance'],
  'legs that do not go on': [(s) => (s.walk.legs = 'sword-slash-1'), 'loop', 'walk.legs'],
  'legs that go nowhere': [(s) => (s.walk.legs = 'sword-ready-1'), 'legs', 'walk.legs'],
  'legs that go backwards': [(s) => (s.run.legs = 'back-1'), 'legs', 'run.legs'],
  'legs that go aside': [(s) => (s.walk.legs = 'side-left-1'), 'legs', 'walk.legs'],
  'a third arm': [(s) => (s.run.free = 'middle'), 'form', 'run.free'],
  'a motion that is not there': [(s) => (s.moves.slash.motion = 'nothing'), 'motion', 'moves.slash.motion'],
  'a move that is not there': [(s) => (s.moves.slash.next.attack = 'nothing'), 'move', 'moves.slash.next.attack'],
  'a press nobody knows': [(s) => (s.begins.shout = 'slash'), 'form', 'begins.shout'],
  'a time that is no number': [(s) => (s.moves.slash.takes = '0.3'), 'form', 'moves.slash.takes'],
  'left before the blow': [(s) => ((s.moves.heavy.takes = 0.1), (s.moves.heavy.leaves = 0.2)), 'times', 'moves.heavy.leaves'],
  'left before it takes a press': [(s) => (s.moves.slash.takes = 0.5), 'times', 'moves.slash.takes'],
  'left after its end': [(s) => (s.moves.slash.leaves = 9), 'times', 'moves.slash.leaves'],
  'closed before it may be left': [(s) => (s.moves.slash.closes = 0.4), 'times', 'moves.slash.closes'],
  'a time before its beginning': [(s) => (s.moves.slash.takes = -0.1), 'times', 'moves.slash.takes'],
  'a blend that goes on and on': [(s) => (s.moves.hurt.fade = 2), 'times', 'moves.hurt.fade'],
  'an aim nobody knows': [(s) => (s.moves.slash.aims = 'head'), 'form', 'moves.slash.aims'],
  'a last frame of something that goes on': [(s) => (s.moves.guard.stays = true), 'loop', 'moves.guard.stays'],
  'an attack that never ends': [(s) => (s.begins.attack = 'guard'), 'loop', 'begins.attack'],
  'a guard that ends': [(s) => (s.begins.guard = 'slash'), 'loop', 'begins.guard'],
  'no moves': [(s) => (s.moves = {}), 'form', 'moves'],
  'a move that is another object’s': [(s) => (s.begins.attack = 'toString'), 'move', 'begins.attack'],
}
for (const [what, [breaks, code, at]] of Object.entries(broken)) {
  const data = JSON.parse(JSON.stringify(SWORD_SET)),
    given = breaks(data)
  const said = movesetOf(what === 'no object' ? given : data, known)
  check(said.refused === code && said.at === at, `${what}: ${JSON.stringify(said).slice(0, 90)}, not ${code} at ${at}`)
}

{
  // 4.1 seconds are 246 frames, and 245.99999999999997 for a computer
  const late = JSON.parse(JSON.stringify(SWORD_SET))
  Object.assign(late.moves.heavy, { takes: 4, leaves: 4.1 })
  const said = movesetOf(late, (id) => (id === late.moves.heavy.motion ? { ...known(id), frames: 300, hits: [246] } : known(id)))
  check(!said.refused, `a move that is left on its blow is refused: ${JSON.stringify(said).slice(0, 90)}`)
}

// ---- presses, on the grey figure
const FPS = 60
const figure = gate.dressed(BODIES.figure()), onFigure = gate.library(figure)
const player = () => new Player(set, figure, onFigure)
/** What happens when these are told at their seconds, in steps of that many. */
function plays(tells, until, steps = () => 1 / FPS) {
  const p = player(), began = [], hits = []
  for (const [at, does, x] of tells) p[does](x, at)
  while (p.now.time < until - 1e-9) { const now = p.step(Math.min(steps(), until - p.now.time)); began.push(...now.began); hits.push(...now.hits) }
  return { began: began.map((b) => b.move), at: began.map((b) => b.at), hits, player: p }
}
const from = 0.1, { takes, leaves } = set.moves.heavy
const second = (early) => plays([[from, 'press', 'heavy'], [from + takes - early, 'press', 'dodge']], 3).began
assert.equal(KEPT, 0.18)
check(second(0.18).join() === 'heavy,dodge', `a press 0.18 s early gives ${second(0.18)}`)
check(second(0.3).join() === 'heavy', `a press 0.3 s early gives ${second(0.3)}`)
check(near(plays([[from, 'press', 'heavy'], [from + takes - 0.1, 'press', 'dodge']], 3).at[1], from + leaves, 1e-6), 'a kept press begins its move when the one before may be left')
for (let ms = 0; ms <= 1700; ms += 50) {
  const { began } = plays([[from, 'press', 'attack'], [from + ms / 1000, 'press', 'attack']], 3)
  check(began.length <= 2 && began[0] === 'slash' && ['slash', 'backhand', undefined].includes(began[1]), `presses ${ms} ms apart give ${began}`)
  if (ms / 1000 >= set.moves.slash.takes) check(began.length === 2, `the second press, ${ms} ms after the first, is lost`)
}
check(plays([[from, 'press', 'attack'], [from + 0.3, 'press', 'attack'], [from + 0.72, 'press', 'attack']], 3).began.join() === 'slash,backhand,thrust', 'three presses are three cuts')
check(plays([[from, 'press', 'attack'], [from + 0.3, 'press', 'attack'], [from + 0.35, 'press', 'dodge']], 3).began.join() === 'slash,dodge', 'whoever changes his mind gets what he pressed last')
check(plays([[from, 'press', 'attack'], [from + 0.1, 'press', 'hurt']], 3).began.join() === 'slash,hurt', 'a blow breaks into a cut')
check(plays([[from, 'press', 'attack'], [from + 0.1, 'press', 'hurt']], 3).hits.length === 0, 'a cut that was broken off does not land')
{
  const held = plays([[from, 'press', 'guard'], [1, 'release', 'guard']], 0.9), over = plays([[from, 'press', 'guard'], [1, 'release', 'guard']], 2)
  check(held.player.now.move === 'guard' && over.player.now.does === 'stance', 'a guard lasts as long as its key is held')
  const after = plays([[from, 'press', 'attack'], [0.2, 'press', 'guard']], 1.5)
  check(after.player.now.move === 'guard' && after.began.join() === 'slash,guard', 'a guard held in a cut comes after it')
}

{
  // Whoever holds a key to walk goes on out of the first cut at once. The second one still counts until its time closes.
  const walks = (at, x = 'attack') => plays([[0, 'go', { x: 0, z: 1 }], [from, 'press', 'attack'], [from + at, 'press', x]], 3).began.join()
  check(walks(0.5) === 'slash,backhand', `a second press while he walks on gives ${walks(0.5)}`)
  check(walks(0.6) === 'slash,slash', `a second press too late, while he walks on, gives ${walks(0.6)}`)
  check(walks(0.5, 'dodge') === 'slash,dodge', `another press while he walks on gives ${walks(0.5, 'dodge')}`)
}
{
  // a set that says more than the sword's: a cut out of the guard alone, and a guard that only a cut leads to
  const more = JSON.parse(JSON.stringify(SWORD_SET))
  Object.assign(more.moves, { answer: more.moves.thrust, block: { motion: 'sword-guard-1', next: { attack: 'answer' } } })
  more.moves.slash.next.guard = 'block'
  delete more.begins.guard
  const other = movesetOf(more, known)
  check(!other.refused, `a set with an answer out of the guard is refused: ${JSON.stringify(other).slice(0, 80)}`)
  const p = new Player(other, figure, onFigure), began = []
  for (const [at, does, x] of [[0.1, 'press', 'attack'], [0.3, 'press', 'guard'], [1.5, 'press', 'attack'], [1.6, 'release', 'guard']]) p[does](x, at)
  for (let i = 1; i <= 240; i++) began.push(...p.stepTo(i / FPS).began.map((b) => b.move))
  check(began.join() === 'slash,block,answer' && p.now.does === 'stance', `a guard that follows a cut, and a cut that follows the guard: ${began}, then ${p.now.does}`)
}
{
  // motions that somebody else named: "walk" and "run" are ids like any other
  const plain = JSON.parse(JSON.stringify(SWORD_SET)), ids = { walk: 'sword-guard-1', run: 'sword-slash-1' }
  plain.moves.guard.motion = 'walk'
  plain.moves.slash.motion = 'run'
  const other = movesetOf(plain, (id) => known(ids[id] ?? id)), p = new Player(other, figure, (id) => onFigure(ids[id] ?? id)), q = player()
  let far = 0
  for (const one of [p, q]) for (const [at, does, x] of [[0.1, 'press', 'guard'], [1, 'release', 'guard'], [1.1, 'press', 'attack'], [2, 'go', { x: 0, z: 1 }]]) one[does](x, at)
  for (let i = 1; i <= 180; i++) { for (const one of [p, q]) one.stepTo(i / FPS); far = Math.max(far, apart(p.frame(), q.frame())) }
  check(far === 0, `a set whose own motions are called walk and run goes ${far.toFixed(2)} m another way`)
}
{
  // what a page may tell by mistake
  const keys = { x: 0, z: 1 }, p = player()
  p.go(keys); p.stepTo(0.5); keys.z = 0
  check(p.step(NaN).hits.length === 0 && p.now.time === 0.5, 'a step of no length at all is taken')
  p.stepTo(1)
  check(p.now.does === 'walk', 'the page changes its own keys and he stops')
  p.go({ x: NaN, z: 0 }); p.stepTo(2)
  check(p.now.does === 'stance' && Number.isFinite(p.now.at.x), 'a stick that says NaN is taken for a way')
  // In a thread, since a machine that waits for that second waits for ever.
  const thread = new Worker(`import('data:text/javascript;base64,${Buffer.from(out.outputFiles[0].contents).toString('base64')}').then(({ BODIES, dressed, library, Player, SWORD_SET }) => {
    const body = dressed(BODIES.figure()), p = new Player(SWORD_SET, body, library(body)), told = []
    for (const [does, x] of [['press', 'attack'], ['go', { x: 0, z: 1 }], ['release', 'guard']]) { p[does](x, NaN); told.push(...p.step(0.05).began.map(({ move }) => move)) }
    require('node:worker_threads').parentPort.postMessage(told.join())
  })`, { eval: true })
  const said = await Promise.race([new Promise((done) => (thread.once('message', done), thread.once('error', done))), new Promise((done) => setTimeout(done, 30000, 'nothing within 30 s').unref())])
  await thread.terminate()
  check(said === 'slash', `something told at a time that is no number: ${said}`)
}
{
  // a guard that is the stance itself, to the last bit: nothing changes, and that takes no time
  const still = JSON.parse(JSON.stringify(SWORD_SET)), { frames, ...stand } = onFigure('stand-1')
  still.stance = still.moves.guard.motion = 'stand-1'
  for (let f = 0; f < 10; f++) {
    const same = { ...stand, frames: frames.map(() => frames[f]) }, p = new Player(still, figure, (id) => (id === still.stance ? same : onFigure(id)))
    p.press('guard', 0.1); p.release('guard', 0.5)
    let far = Infinity
    try { p.stepTo(0.3); far = apart(p.frame(), same.frames[0]); p.stepTo(1) } catch (error) { far = error.message }
    check(far < 1e-6 && p.now.does === 'stance', `a guard that is frame ${f} of the stance: ${far}, then ${p.now.does}`)
  }
}

// ---- each blow once, whatever the steps are
const FIGHT = [[0.1, 'press', 'attack'], [0.4, 'press', 'attack'], [0.8, 'press', 'attack'], [1.4, 'press', 'heavy'], [2.4, 'press', 'skill'], [3.4, 'go', { x: 0, z: 1 }], [3.6, 'press', 'attack'], [4.6, 'go', { x: 1, z: 0, run: true }], [5.5, 'press', 'dodge']]
let seed = 7
const odd = () => 0.002 + 0.09 * ((seed = (seed * 16807) % 2147483647) / 2147483647)
const fights = Object.fromEntries([['60', () => 1 / 60], ['30', () => 1 / 30], ['120', () => 1 / 120], ['2', () => 1 / 2], ['uneven', odd]].map(([name, steps]) => [name, plays(FIGHT, 6.5, steps)]))
const blows = ({ hits }) => hits.map((h) => `${h.move} ${h.blow} ${h.at.toFixed(5)}`).join(', ')
const strikes = fights[60].began.filter((move) => known(set.moves[move].motion).hits?.length)
check(fights[60].hits.map((h) => h.move).join() === strikes.join(), `blows ${blows(fights[60])} of ${fights[60].began}`)
check(strikes.length >= 5, `the fight has only ${strikes.length} blows`)
for (const [name, fight] of Object.entries(fights)) {
  check(blows(fight) === blows(fights[60]), `with ${name} steps a second: ${blows(fight)}`)
  check(fight.began.join() === fights[60].began.join(), `with ${name} steps a second it plays ${fight.began}`)
  check(apart(fight.player.frame(), fights[60].player.frame()) < 1e-4, `with ${name} steps a second the body ends ${apart(fight.player.frame(), fights[60].player.frame())} m away`)
}
{
  // blows on the first frame, on the last one, and two of them
  const hits = [0, 20, known('sword-slash-1').frames], text = (id) => (id === 'sword-slash-1' ? { ...known(id), hits } : known(id)), slash = { ...onFigure('sword-slash-1'), hits }, motionOf = (id) => (id === 'sword-slash-1' ? slash : onFigure(id))
  const more = JSON.parse(JSON.stringify(SWORD_SET))
  for (const time of ['takes', 'leaves', 'closes']) delete more.moves.slash[time]
  const other = movesetOf(more, text), says = hits.map((hit, blow) => `${blow} ${(0.1 + hit / FPS).toFixed(5)}`).join()
  for (const steps of [1 / 60, 1 / 30, 1 / 2, 3]) {
    const p = new Player(other, figure, motionOf), landed = []
    p.press('attack', 0.1)
    for (let i = 1; i * steps <= 3 + 1e-9; i++) landed.push(...p.stepTo(i * steps).hits)
    check(landed.map(({ blow, at }) => `${blow} ${at.toFixed(5)}`).join() === says, `blows at ${hits}, in steps of ${steps.toFixed(3)} s: ${landed.map(({ blow, at }) => `${blow} ${at.toFixed(5)}`)}`)
  }
  const { motion, parts } = chainOf(other, figure, motionOf, ['attack'])
  check(motion.hits.join() === hits.map((hit) => parts[1].from + hit).join(), `a chain with blows at ${hits} from ${parts[1].from} on has them at ${motion.hits}`)
}

// ---- fights by chance
{
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (list) => list[Math.floor(rnd() * list.length)]
  for (const name of ['figure', 'robe']) {
    const body = name === 'figure' ? figure : gate.dressed(BODIES[name]()), motionOf = name === 'figure' ? onFigure : gate.library(body)
    const own = Math.max(...['walk-1', 'run-1', ...Object.values(set.moves).map(({ motion }) => motion)].map((id) => gate.slips(body, motionOf(id))))
    let jump = 0, drags = 0, open = 0, other = 0, where = ''
    for (let n = 0; n < 60; n++) {
      const tells = []
      let at = 0.05
      for (let i = 0; i < 8; i++) {
        at += rnd() * (rnd() < 0.5 ? 0.12 : 0.6)
        const way = rnd() * 7
        tells.push(rnd() < 0.35 ? [at, 'go', { x: Math.sin(way), z: Math.cos(way), run: rnd() < 0.5 }] : [at, 'press', pick(['attack', 'attack', 'heavy', 'skill', 'dodge', 'guard', 'hurt'])])
      }
      tells.push([at + 0.2, 'go', { x: 0, z: 0 }], [at + 0.3, 'release', 'guard'])
      // Once by the moments in which something is told, and a millionth of a second before and after each of them; once by pictures.
      const p = new Player(set, body, motionOf), q = new Player(set, body, motionOf), ends = at + 0.5, frames = [], stood = [], said = [[], []]
      for (const [when, does, x] of tells) for (const one of [p, q]) one[does](x, when)
      const sees = (one, until, into) => { const { began, hits } = one.stepTo(until); into.push(...began.map((b) => `${b.move} ${b.at.toFixed(6)}`), ...hits.map((h) => `${h.move} lands ${h.at.toFixed(6)}`)); return one.frame() }
      for (const [when] of tells) {
        const [a, b] = [-1e-6, 1e-6].map((by) => sees(p, when + by, said[0])), far = Math.max(1000 * apart(a, b), ...Array.from(a.turn, ([bone, turn]) => turned(turn, b.turn.get(bone))))
        if (far > jump) (jump = far), (where = tells.map(([at, , x]) => `${at.toFixed(2)} ${typeof x === 'string' ? x : 'go'}`) + `, at ${when.toFixed(2)}`)
      }
      sees(p, ends, said[0])
      for (let i = 0; i / FPS < ends; i++) { frames.push(sees(q, i / FPS, said[1])); stood.push(q.now.stands) }
      sees(q, ends, said[1])
      other += +(said[0].sort().join() !== said[1].sort().join())
      // A foot that stays from one motion into the next brings what both of them do by themselves.
      drags = Math.max(drags, gate.slips(body, gate.madeOf(frames, stood)) - 2 * own)
      p.stepTo(at + 4)
      open += +(p.now.does !== 'stance')
    }
    check(jump < 0.1, `${name}: a joint jumps by ${jump.toFixed(2)} mm or degrees: ${where}`)
    check(drags < 1, `${name}: a foot that stands goes ${drags.toFixed(1)} mm more than in the motions`)
    check(!other, `${name}: ${other} fights go another way in other steps`)
    check(!open, `${name}: ${open} fights never come back to the stance`)
  }
}

// ---- where it goes
{
  const { speed } = onFigure('walk-1'), { at } = plays([[0, 'go', { x: 0, z: 1 }]], 2).player.now
  check(Math.abs(at.z - 2 * speed) < 0.25 && Math.abs(at.x) < 0.1, `two seconds of walking end at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
  for (const [right, ahead, yaw, x, z] of [[0, 1, 0, 0, 1], [1, 0, 0, -1, 0], [0, 1, Math.PI / 2, 1, 0], [1, 0, Math.PI, 1, 0]]) { const way = wayOf(right, ahead, yaw); check(near(way.x, x) && near(way.z, z), `keys ${right}, ${ahead} at ${yaw} point to ${way.x}, ${way.z}`) }
  for (const [x, z] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const p = plays([[0.1, 'press', 'dodge'], [0.05, 'go', { x, z }], [0.11, 'go', { x: 0, z: 0 }]], 1).player.now.at
    check(p.x * x + p.z * z > 0.5, `a dodge towards ${x}, ${z} ends at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`)
  }
}

// ---- before somebody plays
{
  const body = gate.dressed(BODIES.small()), motionOf = gate.library(body)
  let asked = 0
  const counts = (id) => (asked++, motionOf(id)), one = new Player(set, body, counts), other = new Player(set, body, motionOf)
  let steps = 0
  for (const _ of gate.warm(one)) steps++
  const before = asked
  for (const p of [one, other]) for (const [at, does, x] of FIGHT) p[does](x, at)
  let off = 0
  for (let i = 1; i <= 390; i++) { for (const p of [one, other]) p.stepTo(i / FPS); off = Math.max(off, apart(one.frame(), other.frame())); check(one.now.swing === other.now.swing, `frame ${i}: a player that was warmed up cuts at other moments`) }
  check(steps >= 3 * 12, `the warm-up of the set takes only ${steps} steps`)
  check(before > 0 && asked === before, `after the warm-up ${asked - before} motions are asked for in a fight`)
  check(off === 0, `a player that was warmed up goes ${off} m another way`)
}

// ---- the chain beside the set, for a list that shows it before it is worked out
const PINNED = JSON.parse(readFileSync('packages/animation/shelf/sword-set.json', 'utf8'))
/** How far the last frame of a chain is from its last motion alone, wherever it stands on the floor and looks: degrees at the worst bone. */
function endsIn({ motion, parts }, motionOf) {
  const part = parts.at(-1), own = motionOf(part.motion), n = own.frames.length - 1, at = part.at + motion.frames.length - 1 - part.from
  const [is, says] = [motion.frames.at(-1), own.frames[own.loop ? at % n : Math.min(at, n)]].map(({ turn }) => { const back = turn.get('hips').clone().invert(); return new Map(Array.from(turn, ([bone, q]) => [bone, back.clone().multiply(q)])) })
  return Math.max(...Array.from(is, ([bone, q]) => turned(q, says.get(bone))))
}
function chainsAlike(name, body, motionOf) {
  const chain = chainOf(set, body, motionOf, PINNED.presses)
  const says = JSON.stringify(gate.pinned(chain, PINNED.presses))
  check(says === JSON.stringify(PINNED), `${name}: the chain is ${says}, and packages/animation/shelf/sword-set.json says something else: node tools/motion/chain.mjs --write`)
  for (const presses of [PINNED.presses, ...Object.keys(set.begins).map((press) => [press])]) {
    const made = presses === PINNED.presses ? chain : chainOf(set, body, motionOf, presses), off = endsIn(made, motionOf)
    check(off < 0.01, `${name}: a chain of ${presses} ends ${off.toFixed(2)} degrees beside ${made.parts.at(-1).motion}`)
  }
  return chain
}
{
  // the grey figure of the page, and the steps
  const body = gate.dressed(gate.figure()), chain = chainsAlike('the grey figure', body, gate.library(body))
  for (const most of [1, 8]) {
    // Solved anew, so that nothing is left over from the chain in one go.
    const steps = chaining(set, body, gate.library(body), PINNED.presses, most)
    let count = 0, step = steps.next()
    for (; !step.done; step = steps.next()) count++
    const { motion, ...rest } = step.value, { motion: whole, ...said } = chain
    check(count > PINNED.frames / most + 10, `the chain in steps of ${most} frames stops only ${count} times`)
    check(JSON.stringify(rest) === JSON.stringify(said) && motion.frames.length === whole.frames.length, `the chain in steps of ${most} frames says something else`)
    const other = motion.frames.findIndex((frame, i) => ['at', 'turn'].some((what) => Array.from(frame[what]).some(([bone, is]) => !is.equals(whole.frames[i][what].get(bone)))))
    check(other < 0, `the chain in steps of ${most} frames has another frame ${other}`)
  }
}

// ---- a run: what somebody played, kept as what he pressed and when, and made a clip of afterwards
/** Everything of a clip but its frames. */
const marks = ({ motion: { hits, stands, frames }, parts, swings, leaves }) => JSON.stringify({ hits, stands, frames: frames.length, parts, swings, leaves })
/** A generator in one go, and how often it stopped on the way. */
const whole = (steps) => { for (let count = 0; ; count++) { const step = steps.next(); if (step.done) return { is: step.value, count } } }
const replayed = (run, body, motionOf) => whole(replaying(run, set, body, motionOf, 8)).is
/** Somebody at the controls, as a page has him: what he does is told for now, when a picture is drawn, and every picture says where his
 *  keys point, seen by a camera that he turns. `tells`: a press, a release or his keys, each in the first picture after its second. */
function atControls(body, motionOf, tells, until, steps, looks = () => {}) {
  const p = new Player(set, body, motionOf), began = [], hits = []
  let i = 0, keys = [0, 0, false], pictures = 0
  for (let t = 0; t < until - 1e-9; t = p.now.time, pictures++) {
    for (; i < tells.length && tells[i][0] <= t; i++) { const [, does, ...x] = tells[i]; if (does === 'keys') keys = x; else p[does](x[0]) }
    p.go({ ...wayOf(keys[0], keys[1], 0.4 * t), run: keys[2] })
    const said = p.step(Math.min(steps(), until - t))
    began.push(...said.began); hits.push(...said.hits)
    looks(p)
  }
  return { player: p, run: p.run, began, hits, pictures }
}
/** What a hand does that goes everywhere: a second or two on the keys, presses alone and three cuts in a row, somebody who hits back, and
 *  wins. */
function hand(chance, until) {
  const rnd = () => (chance = (chance * 16807) % 2147483647) / 2147483647, pick = (list) => list[Math.floor(rnd() * list.length)], tells = []
  for (let at = 0.3 + rnd(); at < until; at += rnd() < 0.5 ? 0.02 + 0.3 * rnd() : 1.5 * rnd()) {
    if (rnd() < 0.35) tells.push([at, 'keys', pick([-1, 0, 0, 1]), pick([-1, 0, 1, 1]), rnd() < 0.5])
    else if (rnd() < 0.2) tells.push([at, 'press', 'guard'], [at + rnd(), 'release', 'guard'])
    else if (rnd() < 0.2) for (const after of [0, 0.4, 0.8]) tells.push([at + after, 'press', 'attack'])
    else tells.push([at, 'press', pick(['attack', 'attack', 'attack', 'heavy', 'skill', 'dodge', 'hurt', 'win'])])
  }
  return tells.sort(([a], [b]) => a - b)
}
/** Holds the clip of a run against the run as it was played, and gives the clip. */
function keeps(name, { player: p, run, began, hits }, body, motionOf) {
  const { is: chain, count } = whole(replaying(run, set, body, motionOf, 8)), { motion, parts } = chain, last = motion.frames.length - 1, start = run.to - last / FPS
  const says = (ok, text) => check(ok, `${name}: ${text}`)
  says(last === Math.max(1, Math.min(3600, Math.ceil(run.to * FPS - 1e-6))), `${run.to.toFixed(3)} s give ${last} frames`)
  // the same moves, each where it began. One that lasted less than a frame may be left out.
  const kept = parts.filter((part, i) => part.move && !part.again && (i || part.at === 0)), after = began.filter(({ at }) => at > start - 0.4 / FPS)
  let k = 0
  for (const { move, at } of after) {
    if (kept[k]?.move === move && near(kept[k].from / FPS + start, at, 0.51 / FPS)) k++
    else says(p.laid[p.laid.findIndex((is) => is.at === at && is.move === move) + 1]?.at - at < 1 / FPS, `the ${move} at ${at.toFixed(3)} is not in the clip, which has ${kept[k]?.move} at frame ${kept[k]?.from}`)
  }
  says(k === kept.length, `the clip has ${kept.length} moves, ${k} of them were played`)
  // the same blows, each where the frame of the blow lies: there an effect of the cut begins
  const landed = hits.filter(({ at }) => at > start - 0.4 / FPS)
  says(landed.length === motion.hits.length && landed.every(({ at }, i) => near(motion.hits[i] / FPS + start, at, 1 / FPS)), `blows at ${landed.map(({ at }) => ((at - start) * FPS).toFixed(1))}, in the clip at ${motion.hits}`)
  // unless he was hit himself in that very frame: a part ends where the next one begins.
  landed.forEach(({ motion: id, blow, move }, i) => says(inChain(parts, id, motionOf(id).hits[blow]).includes(motion.hits[i]) || parts.some(({ from, move }) => from === motion.hits[i] && move === 'hurt'), `the blow of the ${move} at frame ${motion.hits[i]} is not where its frame lies`))
  // the parts follow each other without a hole, and each shows its motion where the machine has it
  says(parts[0].from === 0 && parts.every(({ from, to }, i) => to > from && to === (parts[i + 1]?.from ?? last + 1)), `the parts leave a hole: ${parts.map(({ from, to }) => `${from}-${to}`)}`)
  const again = new Player(set, body, motionOf), swing = []
  for (const input of run.inputs) 'goes' in input ? again.go(input.goes, input.at) : input.press ? again.press(input.press, input.at) : again.release(input.release, input.at)
  let place, off = 0, astray = 0
  for (let i = 0, on = 0; i <= last; i++) {
    again.stepTo(Math.max(0, start + i / FPS))
    const { motion: id, move, frame, at, swing: cuts } = again.now
    place ??= at
    while (parts[on].to <= i) on++
    if (cuts !== null) swing.push(i)
    const part = parts[on], { loop, frames } = motionOf(id), long = frames.length - 1, shown = part.at + i - part.from, by = Math.abs((loop ? shown : Math.min(shown, long)) - frame)
    // Where a part begins the machine may still be less than half a frame before that.
    if (i && part.from === i) continue
    if (part.motion !== id || part.move !== move) astray++
    else off = Math.max(off, loop ? Math.min(by, long - by) : by)
  }
  says(!astray, `${astray} frames lie in a part of another motion`)
  says(off <= 1, `a part shows its motion ${off.toFixed(2)} frames off`)
  const cuts = chain.swings.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))
  says(cuts.every((i) => [-1, 0, 1].some((by) => swing.includes(i + by))) && swing.every((i) => [-1, 0, 1].some((by) => cuts.includes(i + by))), `the blade cuts in ${swing}, the clip says ${JSON.stringify(chain.swings)}`)
  says(chain.leaves.length === parts.filter(({ move, again }) => move && !again).length && parts.filter(({ move, again }) => move && !again).every(({ from, to }, i) => chain.leaves[i] >= from && chain.leaves[i] <= to), `the moves may be left at ${chain.leaves}`)
  // where its first frame stands is where a motion stands, and it ends where the run ended: in the machine that was played, not in this one
  const home = motionOf(set.stance).frames[0].at.get('hips'), up = home.clone().set(0, 1, 0)
  const back = (at) => at.clone().setX(at.x - place.x).setZ(at.z - place.z).applyAxisAngle(up, -place.yaw).add(home.clone().setY(0)), ends = motion.frames[last].at, first = motion.frames[0].at.get('hips')
  says(Math.hypot(first.x - home.x, first.z - home.z) < 1e-6, `the first frame stands ${Math.hypot(first.x - home.x, first.z - home.z)} m aside`)
  const far = Math.max(...Array.from(p.frame().at, ([bone, at]) => back(at).distanceTo(ends.get(bone))))
  says(far < 1e-3, `the run ends ${(1000 * far).toFixed(3)} mm from where its clip ends`)
  return { ...chain, far, count }
}
let longest = ''
{
  const uneven = (chance) => () => 0.005 + 0.095 * ((chance = (chance * 16807) % 2147483647) / 2147483647)
  const met = new Set()
  let far = 0
  // by chance: with pictures of 5 to 100 ms, and with even ones, where what happens by itself falls into the very moment of a picture
  for (const [n, name] of ['figure', 'robe', 'small', 'stiff', 'coat'].entries()) {
    const body = name === 'figure' ? figure : gate.dressed(BODIES[name]()), motionOf = name === 'figure' ? onFigure : gate.library(body)
    for (const [how, steps] of [['uneven pictures', uneven(5 + n)], ['60 pictures a second', () => 1 / FPS]]) {
      const seen = [], played = atControls(body, motionOf, hand(21 + n, 20), 20.0123, steps, (p) => seen.push([p.run.to, p.frame()])), { motion, parts, far: ends } = keeps(`${name}, a run with ${how}`, played, body, motionOf)
      far = Math.max(far, ends)
      for (const { move } of parts) met.add(move)
      // what was seen in a picture is in the clip at that moment, but for what lies between two of its frames
      const start = played.run.to - (motion.frames.length - 1) / FPS
      let beside = 0
      for (const [t, frame] of seen) {
        const f = (t - start) * FPS, i = Math.min(motion.frames.length - 2, Math.max(0, Math.floor(f))), [a, b] = [motion.frames[i].at, motion.frames[i + 1].at]
        for (const [bone, at] of frame.at) beside = Math.max(beside, at.distanceTo(a.get(bone).clone().lerp(b.get(bone), f - i)))
      }
      check(beside < 0.04, `${name}, a run with ${how}: a joint of a picture is ${(100 * beside).toFixed(1)} cm beside the clip`)
      const slid = gate.slips(body, motion), own = Math.max(...['walk-1', 'run-1', ...Object.values(set.moves).map(({ motion }) => motion)].map((id) => gate.slips(body, motionOf(id))))
      check(slid < 2 * own + 1, `${name}, a run with ${how}: a foot that stands goes ${slid.toFixed(1)} mm`)
      show(name.padEnd(7), `a run with ${how}: ${played.pictures} pictures, ${played.run.inputs.length} inputs, ${parts.length} parts, ends ${(1000 * ends).toFixed(6)} mm off, a picture ${(100 * beside).toFixed(2)} cm beside the clip`)
    }
  }
  check(Object.keys(set.moves).every((move) => met.has(move)), `the runs by chance never play ${Object.keys(set.moves).filter((move) => !met.has(move))}`)

  // what is pressed at a moment and what happens by itself at that moment come in the order in which they came
  for (const press of ['attack', 'dodge', 'guard']) for (const [first, keys] of [['attack', [0, 1, false]], ['heavy', [1, 0, true]], ['dodge', [0, 0, false]]]) {
    const move = set.moves[set.begins[first]], leaves = 30 + Math.round(move.leaves * FPS)
    for (const at of [leaves, leaves + 1]) {
      const p = new Player(set, figure, onFigure)
      for (let i = 1; i <= 100; i++) { p.go({ x: keys[0], z: keys[1], run: keys[2] }); if (i - 1 === 30) p.press(first); if (i - 1 === at) p.press(press); p.stepTo(i / FPS) }
      const { motion } = replayed(p.run, figure, onFigure), off = apart(motion.frames.at(-1), p.frame())
      check(off < 1e-6, `${press} pressed ${at - leaves} pictures after a ${first} may be left: the clip ends ${(1000 * off).toFixed(2)} mm off`)
    }
  }

  // a guard held longer than its loop, a walk longer than its own, hurt and win in it
  const guard = onFigure('sword-guard-1').frames.length - 1, walk = onFigure('walk-1').frames.length - 1
  const long = atControls(figure, onFigure, [[0.5, 'press', 'guard'], [0.5 + 2.3 * (guard / FPS), 'release', 'guard'], [12.6, 'keys', 0, 1, false], [16, 'press', 'hurt'], [17, 'keys', 0, 0, false], [17.2, 'press', 'win']], 21, uneven(3))
  const { parts, leaves } = keeps('a long guard', long, figure, onFigure), held = parts.filter(({ move }) => move === 'guard'), step = inChain(parts, 'walk-1', 5), mark = inChain(parts, 'sword-guard-1', 100)
  check(held.length === 3 && held.every(({ from, to, at, again }, i) => at === 0 && !!again === i > 0 && (i === 2 || to - from === guard)), `a guard held for 2.3 rounds: ${JSON.stringify(held)}`)
  check(mark.length === 2 && mark[1] - mark[0] === guard, `what lies on frame 100 of the guard comes at ${mark}`)
  check(step.length >= 2 && step.slice(1).every((at, i) => at - step[i] === walk), `what lies on a step of the walk comes at ${step}`)
  check(parts.filter(({ move, again }) => move && !again).map(({ move }) => move).join() === 'guard,hurt,win' && leaves.length === 3, `the long guard's moves are ${parts.map(({ move }) => move)}`)
  // It is a round that goes on and no second guard.
  check(leaves[0] === held[0].from, `a guard may be left at ${leaves[0]}`)

  // nothing at all, less than a frame, and a hand that is quicker than the pictures
  const still = keeps('a run with nothing pressed', atControls(figure, onFigure, [], 1.0071, uneven(4)), figure, onFigure)
  check(still.parts.length === 1 && still.parts[0].motion === set.stance && !still.motion.hits.length && !still.leaves.length && !still.swings.length, `a run with nothing pressed has ${marks(still)}`)
  check(atControls(figure, onFigure, [], 3, uneven(4)).run.inputs.length === 0, 'where nobody presses anything something is written down')
  for (const to of [0, 0.004]) for (const press of [null, 'attack']) {
    const p = player()
    if (press) p.press(press)
    if (to) p.stepTo(to)
    const { motion, parts } = replayed(p.run, figure, onFigure), clip = whole(gate.clipping('short', motion, figure)).is
    check(motion.frames.length === 2 && near(clip.duration, 1 / FPS) && parts[0].from === 0 && parts.at(-1).to === 2, `a run of ${to} s with ${press ?? 'nothing'} has ${motion.frames.length} frames and is ${clip.duration} s long`)
    check(apart(motion.frames.at(-1), p.frame()) < 1e-6, `a run of ${to} s with ${press ?? 'nothing'} ends somewhere else`)
  }
  {
    const quick = plays([[0.5, 'press', 'attack'], [0.504, 'press', 'hurt']], 2), { parts, leaves } = keeps('a cut broken off at once', { ...quick, run: quick.player.run, began: quick.player.laid.filter(({ move }) => move) }, figure, onFigure)
    check(quick.began.join() === 'slash,hurt' && parts.map(({ move }) => move ?? '-').join() === '-,hurt,-' && leaves.length === 1, `a cut that was never seen: ${parts.map(({ move }) => move ?? '-')}`)
  }

  // a minute that begins in the middle of a swing
  {
    const at = 46, { hits: [blow] } = known('sword-heavy-1'), leaves = Math.round(set.moves.heavy.leaves * FPS)
    const { parts, motion, swings, leaves: left } = keeps('a minute from the middle of a cut', atControls(figure, onFigure, [[0.49, 'press', 'heavy'], [1.6, 'keys', 1, 1, false], [3, 'keys', 0, 0, false]], 60.5 + at / FPS, () => 1 / FPS), figure, onFigure)
    check(JSON.stringify(parts[0]) === JSON.stringify({ motion: 'sword-heavy-1', move: 'heavy', from: 0, to: parts[1].from, at }) && motion.hits.join() === String(blow - at) && left.join() === String(leaves - at) && swings.length === 1 && swings[0][0] === 0, `a minute from frame ${at} of a cut: ${marks({ motion, parts: parts.slice(0, 2), swings, leaves: left })}`)
  }

  // a camera that turns slowly is no new way in every picture, and what is kept goes through JSON and onto another body
  const turns = atControls(figure, onFigure, [[0, 'keys', 0, 1, false]], 5, () => 1 / FPS)
  check(turns.run.inputs.length > 100 && turns.run.inputs.length <= Math.ceil(0.4 * 5 * (180 / Math.PI)) + 1, `a camera that turns by 115 degrees is ${turns.run.inputs.length} ways in 300 pictures`)
  const played = atControls(figure, onFigure, hand(77, 12), 12, uneven(9)), clip = replayed(played.run, figure, onFigure)
  check(marks(replayed(JSON.parse(JSON.stringify(played.run)), figure, onFigure)) === marks(clip), 'a run that went through JSON is another one')
  const small = gate.dressed(BODIES.small()), onSmall = gate.library(small), other = replayed(played.run, small, onSmall)
  // It takes up a walk in another step.
  const moves = ({ parts, motion }) => JSON.stringify([parts.filter(({ move }) => move), motion.hits])
  check(moves(other) === moves(clip), `the same run on another body has other moves or blows: ${moves(other)}, not ${moves(clip)}`)
  // while it is played its parts are known already
  const exact = atControls(figure, onFigure, hand(78, 12), 12, () => 1 / FPS)
  check(JSON.stringify(partsOf(exact.player.laid, 0, 721, onFigure)) === JSON.stringify(replayed(exact.run, figure, onFigure).parts), 'the parts while it is played are not those of its clip')

  // the chain is a run too: told what the chain presses, the same comes out
  const chain = chainOf(set, figure, onFigure, ['attack', 'attack', 'attack']), same = replayed({ set: set.id, inputs: chain.parts.slice(0, 3).map(({ move, from }) => ({ press: 'attack', at: (from + (move ? Math.round(set.moves[move].takes * FPS) : 24)) / FPS })), to: (chain.motion.frames.length - 1) / FPS }, figure, onFigure)
  check(marks(same) === marks(chain), `the chain as a run is ${marks(same)}`)
  check(chain.motion.frames.every((frame, i) => apart(frame, same.motion.frames[i]) < 1e-6), 'the chain as a run has other frames')

  // ten minutes: wound on in one call, and in the steps of a page
  const all = atControls(figure, onFigure, hand(5, 600), 600, uneven(6)), one = player()
  for (const input of all.run.inputs) 'goes' in input ? one.go(input.goes, input.at) : input.press ? one.press(input.press, input.at) : one.release(input.release, input.at)
  const before = performance.now()
  one.stepTo(all.run.to - 60)
  const wound = performance.now() - before
  one.stepTo(all.run.to)
  check(apart(one.frame(), all.player.frame()) < 1e-6, `ten minutes in one call end ${apart(one.frame(), all.player.frame())} m away`)
  const { motion, parts: lie, count: steps } = keeps('ten minutes', all, figure, onFigure)
  check(motion.frames.length === 3601 && steps > 3601 / 8 + all.began.length, `ten minutes are ${motion.frames.length} frames in ${steps} steps`)
  // The camera turns all the time, so the keys point elsewhere every few pictures: the page is held up by a few of those at a time.
  let read = 0, most = 0
  const turning = all.run.inputs.map((input) => ('goes' in input ? Object.defineProperty({ at: input.at }, 'goes', { enumerable: true, get: () => (read++, input.goes) }) : input))
  for (const winds = replaying({ ...all.run, inputs: turning }, SWORD_SET, figure, onFigure, 8); !winds.next().done; read = 0) most = Math.max(most, read)
  check(turning.length > 5000 && most > 0 && most <= 20, `of ${turning.length} inputs of ten minutes ${most} were heard in one step`)
  // Nine minutes with some 400 moves. If all motions that were ever laid are looked at for each new one it is minutes, not seconds.
  check(wound < 20000, `nine minutes are wound on in ${(wound / 1000).toFixed(1)} s`)
  const { is: bones, count } = whole(gate.clipping('last-run', motion, figure)), at = Object.fromEntries(bones.tracks.map((track) => [track.name, track]))
  check(near(bones.duration, 60, 1e-4) && count === new Set(Object.keys(at).map((name) => name.split('.')[0])).size, `the clip of a minute is ${bones.duration} s long and made in ${count} steps`)
  longest = `a run of ten minutes (${all.run.inputs.length} inputs, ${all.began.length} moves) wound to its last minute in one call in ${wound.toFixed(0)} ms, its clip has ${lie.length} parts`
  show('runs   ', `end ${(1000 * far).toFixed(6)} mm off at most; ${longest}`)
}

// ---- on every body
/** The note of the first body, which the others are given. */
const noted = {}
/** The gate's own limits hold in a blend too, but for two of its rules, which are asked in another way. A foot that stands may turn on
 *  its ball, and that moves its rim, which `planted` reads: here the spot under the ball may go a millimetre. And a cut that is
 *  broken off stops at once, so `even` allows 16 cm as in a cut. Neither may be laid to the blend where one of its two motions does
 *  as much by itself on that body: what counts is what the blend adds. Whoever is hit in the middle of a swing is thrown out of it at
 *  once, and that is meant to be seen; whoever turns into a cut has only the time up to its blow. So much more for those. */
const HOLDS = ['floor', 'arms', 'legs', 'wrist'], SLIP = 1, EVEN = 16, JOLT = 8, ROUND = 3, TWIST = 90
for (const [name, make] of Object.entries(BODIES)) {
  const body = gate.dressed(make()), motionOf = gate.library(body), worst = {}
  const keeps = (rule, much, where) => { if (!(rule in worst) || much > worst[rule].much) worst[rule] = { much, where } }
  const fails = ({ rule, worst, limit, at }) => `${rule} ${worst === null ? 'could not be read' : +worst.toFixed(2)} (at most ${limit})${at === undefined ? '' : ` at frame ${at}`}`

  // the sword in the hand
  const { off, grip } = gate.hung(body, motionOf('sword-slash-1'), 14)
  check(off < 1e-3, `${name}: the sword on the bone is ${(off * 1000).toFixed(2)} mm from where the package says`)
  check(grip > 0.02 && grip < 0.14, `${name}: the grip lies ${(grip * 100).toFixed(1)} cm from the wrist`)

  for (const hand of ['left', 'right']) {
    const { note, mm, deg, says } = gate.noted(body, motionOf('sword-slash-1'), hand, noted[hand])
    noted[hand] ??= note
    show(name.padEnd(7), `a file says how the ${hand} hand holds it: ${mm.toFixed(4)} mm and ${deg.toFixed(4)} degrees off`)
    check(mm < 1 && deg < 0.1, `${name}: a sword in the ${hand} hand comes ${mm.toFixed(2)} mm and ${deg.toFixed(2)} degrees off out of a file`)
    check(says === `${hand}, on its bone, true,true,false`, `${name}: the file says of the sword in the ${hand} hand: ${says}`)
    const rough = gate.noted(body, motionOf('sword-slash-1'), hand, { ...note, turn: note.turn.map((x) => x * 1.009) })
    check(rough.mm < 1 && rough.deg < 0.1, `${name}: a note whose turn is 1.009 long lays the sword in the ${hand} hand ${rough.mm.toFixed(2)} mm and ${rough.deg.toFixed(2)} degrees off`)
  }
  for (const [id, at] of [['sword-slash-1', 18], ['sword-whirl-1', 40], ['sword-dodge-1', 20], ['walk-1', 13]]) {
    const { off, moved } = gate.posed(body, motionOf(id), at)
    check(off < 1e-4 && moved > 5, `${name}: frame ${at} of ${id} on the bones is ${off} beside its clip, and turns a bone by ${moved.toFixed(1)} degrees`)
  }

  // the chain: by the rules of the gate, and by seeking
  const chain = chainsAlike(name, body, motionOf), { motion, parts } = chain
  const { body: rules, blade } = gate.verdicts(body, motion, 'cut')
  for (const verdict of [...rules.filter(({ rule }) => ['planted', 'even', ...HOLDS].includes(rule)), ...blade]) check(verdict.ok, `${name}, the chain: ${fails(verdict)}`)
  check(parts.map((part) => part.move ?? '-').join() === '-,slash,backhand,thrust,-', `${name}: the chain is ${parts.map((part) => part.move ?? '-')}`)
  check(parts.every((part, i) => part.to === (parts[i + 1]?.from ?? motion.frames.length)), `${name}: the parts of the chain leave a hole`)
  check(motion.hits.length === 3 && chain.swings.length === 3 && chain.swings.every(([a, b], i) => a <= motion.hits[i] && motion.hits[i] <= b), `${name}: hits ${motion.hits}, swings ${JSON.stringify(chain.swings)}`)
  check(inChain(parts, 'sword-slash-1', 22).join() === String(parts[1].from + 22) && !inChain(parts, 'sword-slash-1', 60).length, `${name}: frame 22 of the first cut is at ${inChain(parts, 'sword-slash-1', 22)}`)
  {
    const cuts = new Player(set, body, motionOf), swing = []
    for (const at of [24, 42, 65]) cuts.press('attack', at / FPS)
    for (let f = 0; f < motion.frames.length; f++) { cuts.stepTo(f / FPS); if (cuts.now.swing !== null) swing.push(f) }
    check(swing.join() === chain.swings.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).join(), `${name}: the blade cuts in ${swing}, the chain says ${JSON.stringify(chain.swings)}`)
  }
  const presses = parts.slice(0, 3).map(({ move, from }) => (from + (move ? Math.round(set.moves[move].takes * FPS) : 24)) / FPS)
  for (let f = 0; f < motion.frames.length; f += name === 'figure' ? 1 : 9) {
    const p = new Player(set, body, motionOf)
    for (const at of presses) p.press('attack', at)
    p.stepTo(f / FPS)
    const far = apart(motion.frames[f], p.frame())
    if (far > 1e-5) { check(false, `${name}: frame ${f} of the chain is ${far} m off when it is sought`); break }
  }

  if (name === 'figure') {
    // a guard is let go again, a last pose ends, a press that does nothing holds nobody up, and a move that is broken off is left there
    const less = JSON.parse(JSON.stringify(SWORD_SET)), chained = (set, ...presses) => { const { motion, parts, leaves } = chainOf(set, body, motionOf, presses); const begun = parts.filter((part) => !part.again); return `${begun.map((part) => part.move ?? '-')} ${motion.frames.length < 400} ${begun.filter((part) => part.move).every((part, i) => leaves[i] >= part.from && leaves[i] <= part.to)}` }
    delete less.begins.heavy
    for (const move of Object.values(less.moves)) for (const time of ['takes', 'leaves', 'closes']) delete move[time]
    check(chained(set, 'attack', 'guard', 'heavy') === '-,slash,guard,heavy,- true true', `a chain with a guard: ${chained(set, 'attack', 'guard', 'heavy')}`)
    check(chained(set, 'win') === '-,win true true', `a chain that ends in a pose: ${chained(set, 'win')}`)
    check(chained(set, 'attack', 'hurt', 'attack') === '-,slash,hurt,slash,- true true', `a chain that is broken off: ${chained(set, 'attack', 'hurt', 'attack')}`)
    const off = chainOf(set, body, motionOf, ['attack', 'hurt'])
    check(JSON.stringify(off.swings) === JSON.stringify([[off.parts[1].from + 12, off.parts[1].to - 1]]), `a cut that is broken off at ${off.parts[1].to} goes on cutting: ${JSON.stringify(off.swings)}`)
    const goes = JSON.parse(JSON.stringify(SWORD_SET))
    goes.moves.guard.motion = 'walk-1'
    check(chained(goes, 'attack', 'guard', 'heavy') === '-,slash,guard,heavy,- true true', `a chain with a guard that walks: ${chained(goes, 'attack', 'guard', 'heavy')}`)
    check(chained(less, 'attack', 'attack') === '-,slash,backhand,- true true', `a chain of moves without times: ${chained(less, 'attack', 'attack')}`)
    check(chained(less, 'heavy', 'attack') === '-,slash,- true true', `a chain with a press that does nothing: ${chained(less, 'heavy', 'attack')}`)
  }

  // the arms with the sword over the legs of walk and run
  for (const run of [false, true]) {
    const p = new Player(set, body, motionOf), says = run ? 'run' : 'walk', frames = [], stood = []
    p.go({ x: 0, z: 1, run })
    for (let i = 60; i <= 150; i++) { p.stepTo(i / FPS); frames.push(p.frame()); stood.push(p.now.stands) }
    const carries = gate.madeOf(frames, stood), { body: rules, blade } = gate.verdicts(body, carries, says)
    for (const verdict of [...rules.filter(({ rule }) => ['planted', 'even', ...HOLDS].includes(rule)), ...blade]) check(verdict.ok, `${name}, the sword in a ${says}: ${fails(verdict)}`)
  }

  // out of any moment into the next
  const alone = new Map()
  const own = (id) => {
    if (!alone.has(id)) { const motion = motionOf(id); alone.set(id, { slip: gate.slips(body, motion), even: gate.verdicts(body, motion, 'cut').body.find(({ rule }) => rule === 'even').worst }) }
    return alone.get(id)
  }
  /** How far a foot looks away from where the hips look, degrees. One that hangs down looks nowhere. */
  const looks = ({ x, y, z, w }) => [2 * (x * z + w * y), 1 - 2 * (x * x + y * y)]
  const twist = (hips, foot) => { const [[a, b], [c, d]] = [looks(hips), looks(foot)]; return Math.hypot(c, d) < 0.7 ? 0 : Math.abs(Math.atan2(c * b - d * a, d * b + c * a)) * (180 / Math.PI) }
  const every = name === 'figure' ? 7 : 19
  const goes = (label, tells, at) => {
    const p = new Player(set, body, motionOf), frames = [], stood = [], ids = new Set()
    for (const [when, does, x] of tells) p[does](x, when / FPS)
    for (let i = at - 3, over = 0; over < 3 && i < at + 45; i++) {
      p.stepTo(i / FPS)
      frames.push(p.frame())
      stood.push(p.now.stands)
      for (const { motion } of p.now.seen) ids.add(motion)
      if (i > at && p.now.seen.length === 1) over++
    }
    const blend = gate.madeOf(frames, stood)
    const most = (what) => Math.max(...Array.from(ids, (id) => own(id)[what])), slip = gate.slips(body, blend)
    keeps('slip', slip, label)
    for (const { turn } of frames) for (const side of ['left', 'right']) keeps('twist', twist(turn.get('hips'), turn.get(`${side}Foot`)), label)
    keeps('more slip', slip - most('slip'), label)
    for (const { rule, worst } of gate.verdicts(body, blend, 'cut').body) {
      if (['planted', 'even', ...HOLDS].includes(rule)) keeps(rule, worst ?? Infinity, label)
      if (rule === 'even') keeps('more even', worst - Math.max(EVEN, most('even')) - (label.endsWith('for hurt') ? JOLT : /towards [1-9]/.test(label) ? ROUND : 0), label)
    }
  }
  const all = ['attack', 'heavy', 'skill', 'dodge', 'guard', 'hurt', 'win']
  for (const first of ['attack', 'heavy', 'skill', 'dodge', 'hurt']) {
    const move = set.moves[set.begins[first]]
    for (let f = 2; f < known(move.motion).frames; f += every) for (const next of f >= move.leaves * FPS ? all : ['hurt']) goes(`${first} left at ${f} for ${next}`, [[5, 'press', first], [5 + f, 'press', next]], 5 + f)
  }
  for (const run of [false, true])
    for (let f = 0; f < 60; f += every) {
      const legs = [5, 'go', { x: 0, z: 1, run }], says = run ? 'run' : 'walk'
      for (const next of all) goes(`${says} left at ${f} for ${next}`, [legs, [40 + f, 'press', next]], 40 + f)
      goes(`${says} stopped at ${f}`, [legs, [40 + f, 'go', { x: 0, z: 0 }]], 40 + f)
      goes(`${says} changed at ${f}`, [legs, [40 + f, 'go', { x: 0, z: 1, run: !run }]], 40 + f)
    }
  for (const yaw of [0, 90, 180, 270]) {
    const go = { x: Math.sin((yaw * Math.PI) / 180), z: Math.cos((yaw * Math.PI) / 180) }
    for (const next of ['attack', 'heavy', 'dodge']) goes(`${next} towards ${yaw}`, [[9, 'go', go], [9, 'press', next]], 9)
    goes(`walk towards ${yaw}`, [[9, 'go', go]], 9)
    // out of another move, too
    for (const [first, at] of [['attack', 30], ['skill', 80], ['dodge', 33]]) for (const next of ['attack', 'guard']) goes(`${first}, then ${next} towards ${yaw}`, [[5, 'press', first], [5 + at, 'go', go], [5 + at, 'press', next]], 5 + at)
    // on out of a cut, and then the second one
    goes(`attack, on towards ${yaw}, attack`, [[5, 'press', 'attack'], [30, 'go', go], [35, 'press', 'attack']], 35)
  }
  show(name.padEnd(7), Object.entries(worst).map(([rule, { much, where }]) => `${rule} ${much.toFixed(2)} (${where})`).join(' | '))
  check(worst['more slip'].much <= SLIP, `${name}: a foot that stands goes ${worst['more slip'].much.toFixed(1)} mm more than in its motions, ${worst['more slip'].where}`)
  check(worst['more even'].much <= 0, `${name}: a step changes by ${worst['more even'].much.toFixed(1)} cm more than it may, ${worst['more even'].where}`)
  for (const [rule, most] of [['twist', TWIST], ['floor', 3], ['arms', 0.01], ['legs', 0.01], ['wrist', 0.5]]) check(worst[rule].much <= most, `${name}: ${rule} ${worst[rule].much.toFixed(2)}, ${worst[rule].where}`)
}
// a fault put into a good chain is seen
{
  const { motion } = chainOf(set, figure, onFigure, ['attack'])
  const slid = { ...motion, frames: motion.frames.map((frame, i) => ({ turn: frame.turn, at: new Map(Array.from(frame.at, ([bone, at]) => [bone, i < 10 ? at : at.clone().setX(at.x + 0.004)])) })) }
  check(!gate.verdicts(figure, slid, 'cut').body.find(({ rule }) => rule === 'planted').ok && gate.slips(figure, slid) > SLIP, 'feet that slide 4 mm are not seen')
}

if (bad.length) { console.error(bad.map((text) => `  ${text}`).join('\n')); console.error(`[motion-set] FAIL: ${bad.length}`); process.exit(1) }
say(`ok: ${Object.keys(broken).length} broken sets, ${strikes.length} blows at five step sizes, a chain of ${PINNED.frames} frames, ${Object.keys(BODIES).length} bodies, ${longest}`)
