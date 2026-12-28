// A set of moves (docs/planning/motion-library.md, "Movesets, and playing them"), in Node: no browser, no build, no model file. The
// package is bundled in memory by esbuild.
//   node tests/motion-set.mjs            the check, under a minute
//   node tests/motion-set.mjs --table    shows the worst numbers of every body
// Proves, on the one-handed sword: the set is plain JSON and what is wrong in one is refused with a code and its place; a press 0.18
// s early is kept and one 0.3 s early is not, one press gives one move and never two; each blow lands once at 30, 60 and 120 steps a
// second and with uneven ones, at the same moments and with the same body; the chain read by seeking is the chain that plays, and a
// frame of a cut is found in it once; out of any moment of a move, a walk or a run into the next one a foot that stands stays within
// a millimetre, no arm is in the body, no shin in the other and no forearm wrung; the arms with the sword over walk and run pass the
// rules of the gate; the sword hangs in the hand of every body where the package says it does.
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const out = await build({ entryPoints: ['packages/animation/gate/set.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const gate = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const { BODIES, chainOf, inChain, known, KEPT, movesetOf, Player, SWORD_SET, wayOf } = gate
const say = (...a) => console.log('[motion-set]', ...a)
const show = process.argv.includes('--table') ? (...a) => console.log(...a) : () => {}
const bad = []
const check = (ok, text) => ok || bad.push(text)
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by

// ---- the data
const set = movesetOf(JSON.parse(JSON.stringify(SWORD_SET)), known)
assert.deepEqual(set, SWORD_SET, 'the sword set comes back from JSON as it is written')
const broken = {
  'no object': [() => 7, 'form', 'set'],
  'no name': [(s) => delete s.name, 'form', 'name'],
  'a stance that is not there': [(s) => (s.stance = 'sword-stance-9'), 'motion', 'stance'],
  'a stance that ends': [(s) => (s.stance = 'sword-slash-1'), 'loop', 'stance'],
  'legs that do not go on': [(s) => (s.walk.legs = 'sword-slash-1'), 'loop', 'walk.legs'],
  'a third arm': [(s) => (s.run.free = 'middle'), 'form', 'run.free'],
  'a motion that is not there': [(s) => (s.moves.slash.motion = 'nothing'), 'motion', 'moves.slash.motion'],
  'a move that is not there': [(s) => (s.moves.slash.next.attack = 'nothing'), 'move', 'moves.slash.next.attack'],
  'a press nobody knows': [(s) => (s.begins.shout = 'slash'), 'form', 'begins.shout'],
  'a time that is no number': [(s) => (s.moves.slash.takes = '0.3'), 'form', 'moves.slash.takes'],
  'left before the blow': [(s) => ((s.moves.heavy.takes = 0.1), (s.moves.heavy.leaves = 0.2)), 'times', 'moves.heavy.leaves'],
  'left before it takes a press': [(s) => (s.moves.slash.takes = 0.5), 'times', 'moves.slash.takes'],
  'left after its end': [(s) => (s.moves.slash.leaves = 9), 'times', 'moves.slash.leaves'],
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

// ---- each blow once, whatever the steps are
const FIGHT = [[0.1, 'press', 'attack'], [0.4, 'press', 'attack'], [0.8, 'press', 'attack'], [1.4, 'press', 'heavy'], [2.4, 'press', 'skill'], [3.4, 'go', { x: 0, z: 1 }], [3.6, 'press', 'attack'], [4.6, 'go', { x: 1, z: 0, run: true }], [5.5, 'press', 'dodge']]
let seed = 7
const odd = () => 0.002 + 0.09 * ((seed = (seed * 16807) % 2147483647) / 2147483647)
const fights = Object.fromEntries([['60', () => 1 / 60], ['30', () => 1 / 30], ['120', () => 1 / 120], ['4', () => 1 / 4], ['uneven', odd]].map(([name, steps]) => [name, plays(FIGHT, 6.5, steps)]))
const blows = ({ hits }) => hits.map((h) => `${h.move} ${h.blow} ${h.at.toFixed(5)}`).join(', ')
const strikes = fights[60].began.filter((move) => known(set.moves[move].motion).hits?.length)
check(fights[60].hits.map((h) => h.move).join() === strikes.join(), `blows ${blows(fights[60])} of ${fights[60].began}`)
check(strikes.length >= 5, `the fight has only ${strikes.length} blows`)
/** Metres between two bodies at their worst joint. */
const apart = (a, b) => Math.max(...Array.from(a.at, ([bone, at]) => at.distanceTo(b.at.get(bone))))
for (const [name, fight] of Object.entries(fights)) {
  check(blows(fight) === blows(fights[60]), `with ${name} steps a second: ${blows(fight)}`)
  check(fight.began.join() === fights[60].began.join(), `with ${name} steps a second it plays ${fight.began}`)
  check(apart(fight.player.frame(), fights[60].player.frame()) < 1e-4, `with ${name} steps a second the body ends ${apart(fight.player.frame(), fights[60].player.frame())} m away`)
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

// ---- on every body
/** The gate's own limits hold in a blend too, but for two of its rules, which are asked in another way. A foot that stands may turn on
 *  its ball, and that moves its rim, which `planted` reads: here the spot under the ball may go a millimetre. And a cut that is
 *  broken off stops at once, so `even` allows 16 cm as in a cut. Neither may be laid to the blend where one of its two motions does
 *  as much by itself on that body: what counts is what the blend adds. Whoever is hit in the middle of a swing is thrown out of it at
 *  once, and that is meant to be seen; whoever turns into a cut has only the time up to its blow. So much more for those. */
const HOLDS = ['floor', 'arms', 'legs', 'wrist'], SLIP = 1, EVEN = 16, JOLT = 8, ROUND = 3
for (const [name, make] of Object.entries(BODIES)) {
  const body = gate.dressed(make()), motionOf = gate.library(body), worst = {}
  const keeps = (rule, much, where) => { if (!(rule in worst) || much > worst[rule].much) worst[rule] = { much, where } }
  const fails = ({ rule, worst, limit, at }) => `${rule} ${worst === null ? 'could not be read' : +worst.toFixed(2)} (at most ${limit})${at === undefined ? '' : ` at frame ${at}`}`

  // the sword in the hand
  const { off, grip } = gate.hung(body, motionOf('sword-slash-1'), 14)
  check(off < 1e-3, `${name}: the sword on the bone is ${(off * 1000).toFixed(2)} mm from where the package says`)
  check(grip > 0.02 && grip < 0.14, `${name}: the grip lies ${(grip * 100).toFixed(1)} cm from the wrist`)

  // the chain: by the rules of the gate, and by seeking
  const chain = chainOf(set, body, motionOf, ['attack', 'attack', 'attack']), { motion, parts } = chain
  const { body: rules, blade } = gate.verdicts(body, motion, 'cut')
  for (const verdict of [...rules.filter(({ rule }) => ['planted', 'even', ...HOLDS].includes(rule)), ...blade]) check(verdict.ok, `${name}, the chain: ${fails(verdict)}`)
  check(parts.map((part) => part.move ?? '-').join() === '-,slash,backhand,thrust,-', `${name}: the chain is ${parts.map((part) => part.move ?? '-')}`)
  check(parts.every((part, i) => part.to === (parts[i + 1]?.from ?? motion.frames.length)), `${name}: the parts of the chain leave a hole`)
  check(motion.hits.length === 3 && chain.swings.length === 3 && chain.swings.every(([a, b], i) => a <= motion.hits[i] && motion.hits[i] <= b), `${name}: hits ${motion.hits}, swings ${JSON.stringify(chain.swings)}`)
  check(inChain(parts, 'sword-slash-1', 22).join() === String(parts[1].from + 22) && !inChain(parts, 'sword-slash-1', 60).length, `${name}: frame 22 of the first cut is at ${inChain(parts, 'sword-slash-1', 22)}`)
  const presses = parts.slice(0, 3).map(({ move, from }) => (from + (move ? Math.round(set.moves[move].takes * FPS) : 24)) / FPS)
  for (let f = 0; f < motion.frames.length; f += name === 'figure' ? 1 : 9) {
    const p = new Player(set, body, motionOf)
    for (const at of presses) p.press('attack', at)
    p.stepTo(f / FPS)
    const far = apart(motion.frames[f], p.frame())
    if (far > 1e-5) { check(false, `${name}: frame ${f} of the chain is ${far} m off when it is sought`); break }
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
  }
  show(name.padEnd(7), Object.entries(worst).map(([rule, { much, where }]) => `${rule} ${much.toFixed(2)} (${where})`).join(' | '))
  check(worst['more slip'].much <= SLIP, `${name}: a foot that stands goes ${worst['more slip'].much.toFixed(1)} mm more than in its motions, ${worst['more slip'].where}`)
  check(worst['more even'].much <= 0, `${name}: a step changes by ${worst['more even'].much.toFixed(1)} cm more than it may, ${worst['more even'].where}`)
  for (const [rule, most] of [['floor', 3], ['arms', 0.01], ['legs', 0.01], ['wrist', 0.5]]) check(worst[rule].much <= most, `${name}: ${rule} ${worst[rule].much.toFixed(2)}, ${worst[rule].where}`)
}
// a fault put into a good chain is seen
{
  const { motion } = chainOf(set, figure, onFigure, ['attack'])
  const slid = { ...motion, frames: motion.frames.map((frame, i) => ({ turn: frame.turn, at: new Map(Array.from(frame.at, ([bone, at]) => [bone, i < 10 ? at : at.clone().setX(at.x + 0.004)])) })) }
  check(!gate.verdicts(figure, slid, 'cut').body.find(({ rule }) => rule === 'planted').ok && gate.slips(figure, slid) > SLIP, 'feet that slide 4 mm are not seen')
}

if (bad.length) { console.error(bad.map((text) => `  ${text}`).join('\n')); console.error(`[motion-set] FAIL: ${bad.length}`); process.exit(1) }
say(`ok: ${Object.keys(broken).length} broken sets, ${strikes.length} blows at five step sizes, ${Object.keys(BODIES).length} bodies`)
