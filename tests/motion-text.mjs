// A motion as an agent writes it (docs/studio/agents/poses.md), in Node: no browser, no build, no model file. The solver is
// bundled in memory by esbuild. About 6 s.
//   node tests/motion-text.mjs            the check
//   node tests/motion-text.mjs --table    how far each arm of the rule for a picture is from what was read
// Proves: apps/api/motion-library.json, from which the server and the agents' tools read the library, is what the shelves
// say; every text printed on the page has the form that the server takes, and passes every rule of the gate on the grey
// figure and on the five bodies; an arm read off a picture is put where it was read, by the rule and the numbers on the page;
// and what the page says of heights, sides, signs, units and of what turns with the body is what the solver does.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MotionText, framesOf, libraryMotions, whole } from '../apps/api/motion-text.ts'

const PAGE = 'docs/studio/agents/poses.md'
const page = readFileSync(PAGE, 'utf8').replaceAll('\r\n', '\n')
const say = (...a) => console.log('[motion-text]', ...a)
const entry = `
export { BODIES, dressed, figure, tried } from './gate/index'
export { hangsFrom, solve, stand } from './solve'
export { motionOf } from './clip'
export { carry } from './body'
export { bladeOf, inHand } from './weapon'
export { Euler, Quaternion, Vector3 } from 'three'`
const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: 'packages/animation' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const { BODIES, dressed, figure, tried, hangsFrom, solve, stand, motionOf, carry, bladeOf, inHand, Vector3 } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const GREY = 'the grey figure'
const bodies = { [GREY]: dressed(figure()), ...Object.fromEntries(Object.entries(BODIES).map(([name, make]) => [name, dressed(make())])) }
const grey = bodies[GREY]

const bad = []
const check = (ok, text) => ok || bad.push(text)
const v = (a) => new Vector3(...a)
const RAD = Math.PI / 180
const apart = (a, b) => a.angleTo(b) / RAD
const near = (a, b, by = 0.002) => a.distanceTo(b) <= by
/** A pose on a body, solved twice as a held one is: the elbows find their place once and keep it. */
const settled = (pose, body) => solve(pose, body, solve(pose, body).found)
/** The same of a pose as an agent writes it. */
const posed = (pose, body = grey) => settled(whole(MotionText.parse({ pose })).pose, body)
/** Where a direction of a bone at rest looks now. */
const looks = (frame, bone, way) => v(way).applyQuaternion(frame.turn.get(bone))
const between = (frame, a, b) => frame.at.get(b).clone().sub(frame.at.get(a))
/** The numbers in a sentence of the page, so that the test reads what an agent reads. */
const numbers = (sentence) => {
  const found = sentence.exec(page)
  assert.ok(found, `${PAGE} lost the sentence ${sentence}`)
  return found.slice(1).map(Number)
}

// ---- the library as data
execFileSync(process.execPath, ['tools/motion/texts.mjs'], { stdio: 'inherit' })
const example = [...page.matchAll(/`(\w+-\d+)`: ([\w ]+)/g)]
assert.ok(example.length, `${PAGE} names no motion to begin from`)
for (const [, id, name] of example) check(libraryMotions().find((m) => m.id === id)?.name.toLowerCase() === name, `the page calls ${id} "${name}", the library does not`)

// ---- the texts of the page
const texts = [...page.matchAll(/^```json\n([\s\S]*?)^```$/gm)].map(([, json]) => JSON.parse(json))
assert.equal(texts.length, 3, `${PAGE} has three texts`)
for (const [i, json] of texts.entries()) {
  const text = MotionText.parse(json)
  for (const [name, body] of Object.entries(bodies)) {
    const { motion, verdicts } = tried({ id: `text-${i + 1}`, is: whole(text), from: { author: 'somebody', source: '', licence: 'not stated' } }, body)
    for (const { ok, rule, worst, limit, at, side } of verdicts) check(ok, `text ${i + 1} of the page on ${name}: ${rule} ${worst} (at most ${limit}) at frame ${at} ${side ?? ''}`)
    check(motion.frames.length - 1 === framesOf(text), `text ${i + 1} has ${motion.frames.length - 1} frames on ${name}, and the server says ${framesOf(text)}`)
  }
}
const [up, sits] = texts.map(({ pose }) => pose && posed(pose))
check(up.at.get('rightHand').y > up.at.get('head').y, 'the hand of the first text is not up')
check(sits.at.get('rightHand').y > sits.at.get('head').y && sits.at.get('hips').y < 0.55, 'the second text does not sit with a hand up')

// ---- two hands, each of which may come after the other one: what the form takes, the solver lays down
{
  const ways = [{ from: 'chest' }, { from: 'chest', rest: 'trunk' }, ...[{}, { rest: 'arm' }, { rest: 'hand' }].flatMap((is) => [{ from: 'chest', ...is }, { from: 'otherHand', ...is }]).slice(1)]
  const hand = (is, side) => ({ at: is.from === 'chest' ? [side * 0.06, 0, 0.26] : [side * 0.1, 0, 0.02], palm: [0, 0, -1], ...is })
  let taken = 0
  for (const left of ways)
    for (const right of ways) {
      const text = MotionText.safeParse({ pose: { L: hand(left, 1), R: hand(right, -1) } }), both = `the left hand ${JSON.stringify(left)}, the right one ${JSON.stringify(right)}`
      if (!text.success) continue
      taken++
      try {
        check(motionOf(whole(text.data), grey).frames.every(({ at }) => [at.get('leftHand'), at.get('rightHand')].every(({ x, y, z }) => Number.isFinite(x + y + z))), `${both}: a hand is nowhere`)
      } catch (e) {
        check(false, `the form takes ${both}, and the solver stops: ${e.message}`)
      }
    }
  // Two of the seven wait for nobody.
  assert.deepEqual([ways.length, taken], [7, 2 * 7 + 5 * 2])
}

// ---- an arm from a picture
const [ofUpper, ofFore, raised] = numbers(/`at` = ([\d.]+) `u` \+ ([\d.]+) `f` \(y × ([\d.]+) when over 0\)/)
const [ofChest] = numbers(/`a` = `pelvis`'s turn \+ ([\d.]+) of `chest`'s/)
assert.ok(page.includes('`at` is [x cos a - z sin a, y, x sin a + z cos a]') && page.includes('`wrist: {"roll": 0, "bend": [0, 0]}`'))
/** Of a right arm: where the upper arm points and where the forearm does. All bent: the solver stretches no arm whole, so
 *  a straight one stays about 10 degrees beside what was read. */
const ARMS = {
  'down, the forearm raised ahead': [[-0.2, -1, 0.1], [-0.2, 0.6, 0.8]],
  'down and out, the forearm ahead': [[-0.5, -0.8, 0], [-0.2, 0.1, 1]],
  'out, the forearm ahead': [[-1, 0, 0], [-0.6, 0.05, 1]],
  'out, the forearm up': [[-1, 0, 0], [0, 1, 0]],
  'a wave': [[-0.8, -0.6, 0], [0.1, 1, 0.1]],
  'ahead': [[-0.4, -0.1, 1], [0.4, 0.1, 1]],
  'ahead, the forearm up': [[-0.1, 0, 1], [0, 1, 0.1]],
  'across the chest': [[-0.3, -0.5, 0.8], [1, 0, 0.2]],
  'up': [[-0.6, 1, 0], [0.1, 1, 0.1]],
  'over the head': [[-0.7, 0.7, 0], [0.7, 0.6, 0.1]],
  // Beside the hips: wide clothes push such a hand out.
  'a hand at the hip': [[-0.7, -0.6, -0.3], [0.6, -0.7, 0.3], 'low'],
  'back, the forearm hangs': [[-0.4, -0.6, -0.7], [-0.1, -0.5, 0.8], 'low'],
}
assert.equal(Object.keys(ARMS).length, 12)
const MOST = 5
let worst = 0
for (const [what, [upper, fore, low]] of Object.entries(ARMS))
  for (const [name, body] of Object.entries(bodies)) {
    if (low && body.room > 0.01) continue
    const row = []
    for (const [side, m] of [['right', 1], ['left', -1]])
      for (const [turn, twist] of [[0, 0], [30, 12], [-25, -12]]) {
        const [u, f] = [upper, fore].map(([x, y, z]) => v([x * m, y, z]).normalize()),
          at = u.clone().multiplyScalar(ofUpper).addScaledVector(f, ofFore),
          a = (turn + ofChest * twist) * RAD,
          // On a body with one bone for the chest the arms go with all of its turn, and the page says one number for both.
          rest = body.at.has('upperChest') ? 0 : (1 - ofChest) * Math.abs(twist)
        if (at.y > 0) at.y *= raised
        const arm = { from: 'shoulder', at: [at.x * Math.cos(a) - at.z * Math.sin(a), at.y, at.x * Math.sin(a) + at.z * Math.cos(a)], elbow: u.toArray(), wrist: { roll: 0, bend: [0, 0] } }
        const frame = posed({ pelvis: [0, turn, 0], chest: [0, twist, 0], [side === 'right' ? 'R' : 'L']: arm }, body)
        const off = [apart(between(frame, `${side}UpperArm`, `${side}LowerArm`), u), apart(between(frame, `${side}LowerArm`, `${side}Hand`), f)]
        worst = Math.max(worst, ...off.map((x) => x - rest))
        row.push(off.map((x) => x.toFixed(1)).join('/'))
        check(Math.max(...off) <= MOST + rest, `${what} on ${name}, ${side}, the body turned by ${turn} and ${twist}: ${row.at(-1)} degrees beside what was read, at most ${MOST + rest}`)
      }
    if (process.argv.includes('--table')) say(what.padEnd(32), name.padEnd(16), row.join('  '))
  }

// ---- what the page says of the numbers
const { k } = grey
{
  const [hips, chest, shoulders, aside, head, crown, arm] = numbers(/hips ([\d.]+) high, chest ([\d.]+), shoulders ([\d.]+) at x ±([\d.]+), head ([\d.]+), crown ([\d.]+), arm (\d\.\d+)/)
  let top = 0
  grey.skin(() => true, ({ at }) => void (top = Math.max(top, at.y)))
  const at = (bone) => grey.at.get(bone), long = at('leftUpperArm').distanceTo(at('leftLowerArm')) + at('leftLowerArm').distanceTo(at('leftHand'))
  for (const [what, says, is] of [['hips', hips, at('hips').y], ['chest', chest, at('chest').y], ['shoulders', shoulders, at('leftUpperArm').y], ['shoulder aside', aside, at('leftUpperArm').x], ['head', head, at('head').y], ['crown', crown, top], ['arm', arm, long]])
    check(Math.abs(says - is / k) < 0.006, `the page says ${what} ${says}, the figure has ${(is / k).toFixed(3)}`)
  const [leg] = numbers(/a leg of ([\d.]+) m/)
  check(Math.abs((at('leftUpperLeg').y - at('leftFoot').y) / k - leg) < 0.002, 'the leg of the texts has another length')
}
{
  const takes = (text) => MotionText.safeParse(text).success, arm = (more) => takes({ pose: { R: { from: 'chest', at: [-0.1, 0, 0.3], ...more } } })
  for (const [key, sentence] of [['shape', /or `shape`: ((?:`\w+`(?:, )?)+)\./], ['rest', /`rest`: ((?:`\w+`(?:, )?)+): the hand/]]) {
    const words = [...sentence.exec(page)[1].matchAll(/\w+/g)].map(([word]) => word)
    check(words.length > 3 && words.every((word) => arm({ [key]: word })), `the server does not take every ${key} of the page: ${words}`)
  }
  const [keys, seconds] = numbers(/at most (\d+) keys and (\d+) s/), [roll] = numbers(/`roll`, up to ±(\d+)/)
  const long = (count, end) => takes({ keys: Array.from({ length: count }, (_, i) => ({ t: (i * end) / (count - 1), pose: {} })) })
  check(long(keys, seconds) && !long(keys + 1, seconds) && !long(keys, seconds + 1), `the server takes another length than ${keys} keys and ${seconds} s`)
  check(arm({ wrist: { roll, bend: [0, 0] } }) && arm({ wrist: { roll: -roll, bend: [0, 0] } }), `the server does not take a roll of ${roll}`)
}
const STRAIGHT = { pelvis: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] }
for (const [part, bone] of [['pelvis', 'hips'], ['chest', 'upperChest'], ['head', 'head']]) {
  const turned = (turn) => posed({ ...STRAIGHT, [part]: turn })
  check(looks(turned([20, 0, 0]), bone, [0, 1, 0]).z > 0.3, `+ does not bow ${part} forward`)
  check(looks(turned([0, 20, 0]), bone, [0, 0, 1]).x > 0.3, `+ does not turn ${part} to its left`)
  check(looks(turned([0, 0, 20]), bone, [0, 1, 0]).x < -0.3, `+ does not lean ${part} to its right`)
}
check(Math.abs(apart(looks(posed({ pelvis: [0, 20, 0], chest: [0, 15, 0], head: [0, 10, 0] }), 'head', [0, 0, 1]), v([0, 0, 1])) - 45) < 0.1, 'the turns do not stand on top of each other')
check(near(posed({ ...STRAIGHT, hips: [0.05, -0.1, 0.08] }).at.get('hips').clone().sub(grey.at.get('hips')).divideScalar(k), v([0.05, -0.1, 0.08])), 'the hips do not go where they are told')

const TURNED = { pelvis: [10, 25, 5], chest: [5, 15, -5], head: [0, -15, 8] }
for (const [name, body] of Object.entries(bodies)) {
  const legs = { hips: [0, -0.1, 0], l: { ankle: [0.12, 0.3, 0.2] }, r: { toe: [-0.2, 0.1], yaw: 0 } }, floor = Math.min(...['left', 'right'].flatMap((side) => body.soles[side].map(({ at }) => at.y)))
  for (const trunk of [STRAIGHT, TURNED]) {
    const frame = posed({ ...trunk, ...legs }, body), seen = (bone) => frame.at.get(bone).clone().sub(v([0, floor, 0])).divideScalar(body.k)
    check(near(seen('leftFoot'), v([0.12, 0.3, 0.2]), 0.012), `the ankle on ${name} is at ${seen('leftFoot').toArray()}`)
    const ball = v(body.ball.right.toArray()).sub(body.at.get('rightFoot')).applyQuaternion(frame.turn.get('rightFoot')).add(frame.at.get('rightFoot')).divideScalar(body.k)
    check(Math.hypot(ball.x + 0.2, ball.z - 0.1) < 0.002, `the ball of the foot on ${name} stands at ${ball.toArray()}`)
  }
  const TABLE = { hips: ['hips', true], chest: ['chest', true], head: ['head', true], leftKnee: ['leftLowerLeg'], rightKnee: ['rightLowerLeg'], otherHand: ['leftHand'] }
  const PLACES = { hips: [-0.25, 0.1, 0.15], chest: [-0.2, 0.1, 0.25], head: [-0.17, 0.05, 0.13], leftKnee: [0, 0.18, -0.1], rightKnee: [0, 0.18, -0.1], otherHand: [-0.1, 0.03, 0.02], shoulder: [-0.2, 0, 0.8], floor: [-0.2, 1, 0.35] }
  for (const [from, at] of Object.entries(PLACES)) {
    const frame = posed({ ...TURNED, ...(from.includes('Knee') && { hips: [0, -0.4, -0.4], sits: true }), L: { from: 'chest', at: [-0.02, 0, 0.3] }, R: { ...(from !== 'floor' && { from }), at } }, body), hand = frame.at.get('rightHand').clone()
    const [bone, turns] = TABLE[from] ?? []
    if (bone) hand.sub(frame.at.get(bone))
    if (turns) hand.applyQuaternion(frame.turn.get(bone).clone().invert())
    if (from === 'shoulder') {
      const on = stand(whole({ pose: TURNED }).pose, body)
      hand.sub(hangsFrom(on, 'right')).applyQuaternion(on.turn.get('chest').clone().invert()).divideScalar(body.offset.get('rightLowerArm').length() + body.offset.get('rightHand').length())
    } else hand.divideScalar(body.k)
    check(near(hand, v(at), 0.005), `a hand from ${from} on ${name} is at ${hand.toArray().map((x) => x.toFixed(3))}, written ${at}`)
  }
}
{
  // The left hand of the figure looks along x and its palm down at rest, the right one the other way along x.
  const frame = posed({ pelvis: [0, 20, 0], R: { from: 'chest', at: [-0.15, 0, 0.35], elbow: [-0.6, -1, 0], fingers: [0, 0.3, 1], palm: [1, 0, 0] } })
  check(apart(looks(frame, 'rightHand', [-1, 0, 0]), v([0, 0.3, 1])) < 1 && apart(looks(frame, 'rightHand', [0, -1, 0]), v([1, 0, 0])) < 1, 'fingers and palm turn with the body')
  for (const [side, arm, m] of [['left', 'L', 1], ['right', 'R', -1]]) {
    const palm = (roll) => looks(posed({ ...STRAIGHT, [arm]: { from: 'shoulder', at: [m * 0.1, -0.5, 0.47], elbow: [0, -1, 0], wrist: { roll, bend: [0, 0] } } }), `${side}Hand`, [0, -1, 0])
    check(palm(70).y < -0.8 && palm(0).x * m < -0.8, `+ roll does not turn the palm of the ${side} hand down`)
  }
  const foot = posed({ l: { toe: [0.1, 0.1], yaw: 30 }, r: { toe: [-0.1, 0.1], yaw: 0, pitch: 30 } })
  check(looks(foot, 'leftFoot', [0, 0, 1]).x > 0.4 && looks(foot, 'rightFoot', [0, 0, 1]).y < -0.4 && foot.at.get('rightFoot').y > foot.at.get('leftFoot').y, 'yaw or pitch of a foot goes the other way')
  const bent = posed({ hips: [0, -0.3, 0], l: { toe: [0.1, 0.1], knee: [1, 0, 0.4] } })
  check(bent.at.get('leftLowerLeg').x > 0.3 * k, 'the knee does not point where it is told')
}
// A blade points and cuts where the page says it does, in either hand.
{
  const [along, across] = numbers(/`fingers` = ([\d.]+) `B` \+ ([\d.]+) `E`/)
  assert.ok(page.includes('`palm` = `B` × `E` in the right hand, `E` × `B` in the left'))
  for (const [hand, arm, m] of [['right', 'R', 1], ['left', 'L', -1]])
    for (const [B, E] of [[[0, 0.5, 1], [0, -1, 0.5]], [[0.3 * m, 0.2, 1], [1 * m, 0, -0.3]]].map((all) => all.map((a) => v(a).normalize()))) {
      const fingers = B.clone().multiplyScalar(along).addScaledVector(E, across), palm = B.clone().cross(E).multiplyScalar(m)
      const frame = posed({ [arm]: { from: 'chest', at: [-0.15 * m, -0.1, 0.35], elbow: [-0.5 * m, -1, 0], fingers: fingers.toArray(), palm: palm.toArray(), shape: 'grip' } })
      const [{ guard, tip, edge }] = bladeOf(inHand(grey, hand), [carry(grey, frame)])
      check(apart(tip.clone().sub(guard), B) < 6 && apart(edge, E) < 6, `the blade in the ${hand} hand points ${apart(tip.clone().sub(guard), B).toFixed(1)} degrees beside what the page says, its edge ${apart(edge, E).toFixed(1)}`)
    }
  const { motion } = tried({ id: 'cut-1', is: whole(MotionText.parse({ keys: [{ t: 0, pose: {} }, { t: 0.5, pose: {}, hit: true }, { t: 1, pose: {} }], sword: 'left' })), from: { author: 'somebody', source: '', licence: 'not stated' } }, grey)
  check(motion.sword === 'left' && motion.hits.join() === '30', `a blow at 0.5 s with a sword in the left hand is ${motion.sword} at ${motion.hits}`)
}
// A loop comes back to its first frame, a motion that goes somewhere has gone there, and a hand behind the back lies behind the clothes.
{
  assert.ok(['`"loop": true`, its last pose the first again', '`"goes": [x, z]`, how far on the last one stands', '`"near"`, `from: "hips"`: z from what is worn there'].every((words) => page.includes(words)), `${PAGE} says it in other words now`)
  const nods = { keys: [{ t: 0, pose: {} }, { t: 0.5, pose: { head: [14, 0, 0] } }, { t: 1, pose: {} }] }
  const { frames, loop } = motionOf(whole(MotionText.parse({ ...nods, loop: true })), grey)
  check(loop && frames.length === 61 && frames[60] === frames[0], 'a loop does not come back to its first frame')
  const step = { hips: [0.3, 0, 0.2], l: { toe: [0.4, 0.35] }, r: { toe: [0.18, 0.26] } }, air = (side, at) => ({ [side]: { ankle: at } })
  const goes = { keys: [{ t: 0, pose: {} }, { t: 0.3, pose: { hips: [0.15, 0, 0.1], ...air('l', [0.25, 0.15, 0.2]) } }, { t: 0.6, pose: { hips: [0.2, 0, 0.13], l: step.l } }, { t: 0.9, pose: { hips: [0.28, 0, 0.18], l: step.l, ...air('r', [0.05, 0.15, 0.15]) } }, { t: 1.2, pose: step }], goes: [0.3, 0.2] }
  const { way } = motionOf(whole(MotionText.parse(goes)), grey)
  check(Math.hypot(way.at(-1)[0] - 0.3 * k, way.at(-1)[1] - 0.2 * k) < 1e-6 && way[0].every((x) => !x), `it has gone ${way.at(-1)}`)
  const back = (body) => {
    const frame = posed({ ...STRAIGHT, L: { from: 'hips', at: [0.055, 0.09, -0.042], behind: 'near', elbow: [0.8, 0, -0.65], fingers: [-0.86, -0.5, 0], palm: [0.1, 0, -1] } }, body)
    return (frame.at.get('hips').z - frame.at.get('leftHand').z) / body.k
  }
  check(back(grey) > 0.05 && back(bodies.coat) > back(grey) + 0.01, `the hand is ${back(grey)} behind the hips of the figure, ${back(bodies.coat)} on a coat`)
}
// Steps out of a stand, into it and round are as long as the server says.
{
  const { gait } = libraryMotions().find(({ id }) => id === 'walk-1').text, stand = { pose: {} }
  for (const steps of [{ start: gait }, { start: { ...gait, frames: 80 } }, { stop: gait }, { turn: 40 }, { turn: 100 }, { turn: -101 }, { turn: 180 }]) {
    const is = MotionText.parse({ stand, ...steps }), long = motionOf(whole(is), grey).frames.length - 1
    check(long === framesOf(is), `${JSON.stringify(steps).slice(0, 40)} has ${long} frames, and the server says ${framesOf(is)}`)
  }
}
// The hips of somebody who kneels sink to the floor, however high they are written.
{
  const { pose } = libraryMotions().find(({ id }) => id === 'seiza-1').text, high = (y) => motionOf({ pose: { ...pose, hips: [0, y, 0] } }, grey).frames[0].at.get('hips').y
  check(Math.abs(high(-0.5) - high(-0.67)) < 0.005, 'the hips do not sink to the floor')
}
{
  const far = { pose: { R: { from: 'chest', at: [-0.9, 0.9, 0.3], elbow: [-1, 0, 0] } } }, { motion, verdicts } = tried({ id: 'far-1', is: whole(MotionText.parse(far)), from: { author: 'somebody', source: '', licence: 'not stated' } }, grey)
  check(between(motion.frames[0], 'rightUpperArm', 'rightHand').length() < 0.5 && verdicts.every(({ ok }) => ok), 'a hand out of reach does not stop short any more, or a check says so now: write it on the page')
}

// ---- the other way round: every pose of the library in a mirror, by the page's words
{
  const other = (name) => name?.replace(/left|right/, (side) => (side === 'left' ? 'right' : 'left'))
  const x = (a) => a && [-a[0], ...a.slice(1)], turn = ([bow, turns, leans]) => [bow, -turns, -leans]
  const said = (o) => JSON.parse(JSON.stringify(o))
  const arm = (a) => said({ ...a, at: x(a.at), from: other(a.from), elbow: x(a.elbow), fingers: x(a.fingers), palm: x(a.palm) })
  const leg = (l) => said({ ...l, toe: x(l.toe), ankle: x(l.ankle), knee: x(l.knee), yaw: l.yaw === undefined ? undefined : -l.yaw })
  for (const { id, text } of libraryMotions()) {
    if (!text.pose) continue
    const { pose } = text, mirrored = { ...pose, hips: x(pose.hips), pelvis: turn(pose.pelvis), chest: turn(pose.chest), head: turn(pose.head), L: arm(pose.R), R: arm(pose.L), l: leg(pose.r), r: leg(pose.l) }
    MotionText.parse({ pose: mirrored })
    const [one, two] = [pose, mirrored].map((p) => settled(p, grey))
    for (const joint of ['Hand', 'LowerArm', 'LowerLeg', 'Foot']) {
      const [l, r] = [one.at.get(`left${joint}`), two.at.get(`right${joint}`)]
      check(near(l, v([-r.x, r.y, r.z]), 0.01), `${id} in a mirror: ${joint} is ${(l.distanceTo(v([-r.x, r.y, r.z])) * 100).toFixed(1)} cm elsewhere`)
    }
  }
}

for (const text of bad) say('FAIL', text)
say(`${libraryMotions().length} motions of the library, ${texts.length} texts of the page on ${Object.keys(bodies).length} bodies, ${Object.keys(ARMS).length} arms from a picture at most ${worst.toFixed(1)} degrees beside what was read`)
if (bad.length) process.exit(1)
say('ok')
