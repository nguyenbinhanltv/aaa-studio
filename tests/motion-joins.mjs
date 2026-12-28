// Motions that follow one another (docs/planning/motion-library.md, "Two kinds of motion"), in Node: no browser, no build, no
// model file. The package is bundled in memory by esbuild.
//   node tests/motion-joins.mjs            the check, about 20 s
//   node tests/motion-joins.mjs --table    shows every number
// Proves, on the five bodies of the gate and on the grey figure: every motion of the shelf that does not go round begins in the
// first frame of the loop before it and ends in the first frame of the one after it, each joint in its place, each bone turned
// alike and each limb with the speed it had, once the way and the turn the motion says it went are counted. So Stand, the start,
// the walk, the stop and Stand again play as one, and so do a turn and Stand turned, or sitting down, being seated and getting
// up. What a start and a stop say of their way goes over into the speed of the walk, so that nothing jumps **In place** either.
// Each loop is used by the frame it begins with, since that is where a player goes over. The same measure finds a walk that is
// joined at another moment, a stand without its breath, a way that is not told and a turn that is not.
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const from = (file) => JSON.stringify(`./packages/animation/${file}`)
const contents = `export { BODIES, dressed, figure, SHELVES } from ${from('gate/index')}
export { FPS, motionOf } from ${from('clip')}
export { STAND } from ${from('shelf/stand')}
export { Quaternion, Vector3 } from 'three'`
const out = await build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const { BODIES, dressed, figure, FPS, motionOf, Quaternion, SHELVES, STAND, Vector3 } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const show = process.argv.includes('--table') ? (...a) => console.log(...a) : () => {}
const bad = []

/** What a motion comes out of and goes into. All that are not named here stand before and after. */
const JOINS = {
  'start-1': ['stand-1', 'walk-1'],
  'halt-1': ['walk-1', 'stand-1'],
  'sit-down-1': ['stand-1', 'seated-1'],
  'stand-up-1': ['seated-1', 'stand-1'],
  'floor-down-1': ['stand-1', 'floor-seat-1'],
  'floor-up-1': ['floor-seat-1', 'stand-1'],
  'kneel-down-1': ['stand-1', 'kneeling-1'],
}
/** So far a joint may lie beside its place, a bone be turned another way, and the step of a joint change from one frame to the next,
 *  more than it does in the loop itself as that goes round: millimetres, degrees, centimetres on a leg of the texts. A body that
 *  only falls changes its step by 0.27 cm, and a knee that bends under it by a little more. */
const LIMITS = { place: 3, turn: 1.5, step: 0.4 }
/** These were on the shelf before anything began in the first frame of Stand, and what is on the shelf stays as it is. They miss the
 *  breath, and the jump falls faster than a body does. */
const OLD = { ids: ['jump-1', 'sit-down-1', 'stand-up-1', 'wave-1', 'bow-1'], limits: { place: 12, turn: 4, step: 0.6 } }
const LIMBS = ['hips', 'head', ...['left', 'right'].flatMap((side) => ['LowerArm', 'Hand', 'LowerLeg', 'Foot'].map((limb) => side + limb))]

/** Where a joint is in a frame, on a floor that lies still. */
const onFloor = ({ frames, speed, aside = 0 }, i, bone) => frames[i].at.get(bone).clone().add(new Vector3((aside * i) / FPS, 0, (speed * i) / FPS))
/** How far all of it has gone by its end, and which way it looks then. */
const endOf = ({ frames, speed, aside = 0, way, turns = 0 }) => {
  const [left, ahead] = way?.at(-1) ?? [0, 0], seconds = (frames.length - 1) / FPS
  return { gone: new Vector3(left + aside * seconds, 0, ahead + speed * seconds), turned: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (turns * Math.PI) / 180) }
}
/** Where a joint of the second motion is when that goes on from the end of the first one. `then`: the frame it begins with. */
const goesOn = (a, b, then) => {
  const { gone, turned } = endOf(a)
  return (i, bone) => onFloor(b, i, bone).sub(onFloor(b, then, bone)).add(b.frames[then].at.get(bone)).applyQuaternion(turned).add(gone)
}
/** How much the step of a joint changes there. */
const stepOf = (a, b, body, bone, then = 0) => {
  const n = a.frames.length - 1, after = goesOn(a, b, then), before = onFloor(a, n, bone).sub(onFloor(a, n - 1, bone)), next = after(then + 1, bone).sub(after(then, bone))
  return (before.distanceTo(next) / body.k) * 100
}
/** One motion after another: what is worst of the joints, the bones and the steps between them. */
function between(a, b, body, then = 0) {
  const last = a.frames.at(-1), { turned } = endOf(a), after = goesOn(a, b, then), worst = { place: [0], turn: [0], step: [0] }
  const add = (what, much, bone) => much > worst[what][0] && (worst[what] = [much, bone])
  for (const [bone] of last.at) add('place', onFloor(a, a.frames.length - 1, bone).distanceTo(after(then, bone)) * 1000, bone)
  for (const [bone, turn] of last.turn) add('turn', (turned.clone().multiply(b.frames[then].turn.get(bone)).angleTo(turn) * 180) / Math.PI, bone)
  for (const bone of LIMBS) add('step', stepOf(a, b, body, bone, then) - Math.max(0, ...[a, b].filter((m) => m.loop).map((m) => stepOf(m, m, body, bone))), bone)
  return worst
}
const told = (worst) => Object.entries(worst).map(([what, [much, bone]]) => `${what} ${much.toFixed(2)}${bone ? ` ${bone}` : ''}`).join(', ')
const holds = (worst, limits) => Object.entries(limits).every(([what, limit]) => worst[what][0] <= limit)

const bodies = { grey: figure, ...BODIES }
const BASE = SHELVES.base
let joins = 0
for (const [name, make] of Object.entries(bodies)) {
  const body = dressed(make()), made = new Map()
  const of = (id) => {
    const entry = BASE.find((e) => e.id === id)
    if (!entry) return null
    if (!made.has(id)) made.set(id, motionOf(entry.is, body))
    return made.get(id)
  }
  for (const { id } of BASE) {
    const motion = of(id)
    if (motion.loop) continue
    const [first, last] = JOINS[id] ?? ['stand-1', 'stand-1'], limits = OLD.ids.includes(id) ? OLD.limits : LIMITS
    for (const [a, b] of [[first, id], [id, last]]) {
      const [one, two] = [of(a), of(b)]
      if (!one || !two) { bad.push(`${one ? b : a}, which ${id} joins, is not on the shelf`); continue }
      const worst = between(one, two, body)
      joins++
      show(name.padEnd(7), `${a} > ${b}`.padEnd(34), told(worst))
      if (!holds(worst, limits)) bad.push(`${a}, then ${b} on ${name}: ${told(worst)} (at most ${Object.values(limits).join(', ')})`)
    }
  }

  // In place the floor goes by with the way that a start or a stop tells, and with the speed of the walk before or after it.
  const [start, walk, halt] = ['start-1', 'walk-1', 'halt-1'].map(of), by = ({ way }, i) => (way[i + 1][1] - way[i][1]) * FPS
  for (const [what, speed] of [['the start ends', by(start, start.way.length - 2)], ['the stop begins', by(halt, 0)]]) {
    show(name.padEnd(7), `${what} with`.padEnd(34), `${speed.toFixed(3)} m/s of ${walk.speed.toFixed(3)}`)
    if (Math.abs(speed - walk.speed) > 0.05 * body.k) bad.push(`${what} with ${speed.toFixed(3)} m/s on ${name}, the walk has ${walk.speed.toFixed(3)}`)
  }

  // What has to fail.
  const bare = motionOf({ keys: [{ t: 0, pose: STAND }, { t: 0.5, pose: STAND }] }, body), stand = of('stand-1')
  const BROKEN = {
    'a walk that is joined half a cycle later': between(start, walk, body, walk.frames.length >> 1),
    'a walk that is joined six frames later': between(start, walk, body, 6),
    'a stand without its breath': between(stand, bare, body),
    'a stop that does not say how far it went': between({ ...halt, way: undefined }, stand, body),
    'a turn that is not told': between({ ...of('turn-left-1'), turns: undefined }, stand, body),
    'a walk that stands still before it stops': between({ ...walk, speed: 0 }, halt, body),
  }
  for (const [what, worst] of Object.entries(BROKEN)) assert.ok(!holds(worst, LIMITS), `not found on ${name}: ${what} (${told(worst)})`)
}
for (const id of Object.keys(JOINS)) if (!BASE.some((e) => e.id === id)) bad.push(`${id} is not on the shelf`)

if (bad.length) {
  console.error(bad.map((line) => `[motion-joins] ${line}`).join('\n'))
  process.exit(1)
}
console.log(`[motion-joins] ok: ${joins} joins on ${Object.keys(bodies).length} bodies`)
