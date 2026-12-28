// A motion written as text (motion-text.ts): every one of the library passes the form an agent's text has to pass, is told
// short and read whole again as the same; and what is wrong with a text is said so that it can be put right.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brief, framesOf, hitsOf, libraryMotions, librarySets, MotionText, whole } from '../motion-text.ts'
import { read } from '../form.ts'

test('every motion of the library passes the form, and is the same after it was told short', () => {
  const all = libraryMotions()
  assert.ok(all.length > 50)
  for (const { id, text, frames } of all) {
    const is = MotionText.parse(text)
    assert.equal(framesOf(is), frames, id)
    const short = brief(whole(is))
    assert.deepEqual(whole(MotionText.parse(short)), whole(is), id)
    assert.ok(JSON.stringify(short).length <= JSON.stringify(whole(is)).length, id)
  }
  // A sword, a closed hand and the frames of the blows stay with it.
  const slash = brief(all.find((m) => m.id === 'sword-slash-1')!.text)
  assert.ok('keys' in slash && slash.sword === 'right' && slash.keys.some((k) => k.pose.R?.shape === 'grip'))
  assert.deepEqual(hitsOf(slash), [18])
  // Each move of a set is a motion of its own.
  for (const { moves, hits } of librarySets()) assert.deepEqual([moves.filter((id) => !all.some((m) => m.id === id)), moves.length, hits.length], [[], 10, 3])
  // Short is what stands beside standing: of the steps out of it nothing but the walk.
  const { text } = all.find((m) => m.id === 'start-1')!
  assert.deepEqual(brief(text), { stand: { pose: {}, sway: 1 }, start: WALK })
})

const { gait: WALK } = libraryMotions().find((m) => m.id === 'walk-1')!.text as Extract<MotionText, { gait: unknown }>
/** An arm that hangs and may go on into steps. */
const HANGS = { from: 'shoulder', at: [0.2, -0.9, 0.05], elbow: [0.3, 0, -1], wrist: { roll: 0, bend: [0, 0] }, curl: 0.3 }
/** A hand that comes after the other one. */
const WAITS = [{ from: 'otherHand' }, { rest: 'arm' }, { rest: 'hand' }, { from: 'otherHand', rest: 'hand' }]

test('what is wrong with a text is said in words', () => {
  const says = (text: unknown) => {
    try {
      read(MotionText, text, {})
    } catch (e) {
      return (e as { said?: string }).said ?? String(e)
    }
    return ''
  }
  const L = { at: [0.2, 0.9, 0.2] }, pose = { head: [10, 0, 0] }
  for (const [text, why] of [
    [{}, /Give "pose", "keys", "gait" or "stand", one of the four/],
    [{ poses: {} }, /There is no "poses": the name is "pose"/],
    [{ pose, keys: [{ t: 0, pose }, { t: 1, pose }] }, /one of the four/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }], sway: 1 }, /"sway" goes with "pose"/],
    [{ pose: { head: [200, 0, 0] } }, /pose\.head\.0/],
    [{ pose: { head: 'up' } }, /pose\.head/],
    [{ pose: { arm: L } }, /There is no "arm" in "pose": it takes hips, pelvis, chest, head, L, R, l, r/],
    [{ pose: { L: { ...L, from: 'knee' } } }, /pose\.L\.from.*leftKnee/s],
    [{ pose: { L: { ...L, palm: [0, 1, 0], wrist: { roll: 0, bend: [0, 0] } } } }, /"wrist" takes the place of "fingers" and "palm"/],
    [{ pose: { L: { at: [0, 2, 0], from: 'shoulder' } } }, /in lengths of the arm: each at most 1\.2/],
    // Neither of the two could be laid down first.
    ...WAITS.flatMap((left) => WAITS.map((right) => [{ pose: { L: { ...L, ...left }, R: { ...L, ...right } } }, /Each hand waits for the other: only one of "L" and "R"/] as const)),
    [{ pose: { l: {} } }, /A foot stands \("toe"\) or is in the air \("ankle"\): give one of the two/],
    [{ pose: { l: { toe: [0, 0], ankle: [0, 0.2, 0] } } }, /give one of the two/],
    [{ pose: { l: { toe: [0, 0], lies: true } } }, /"lies" goes with "ankle"/],
    [{ keys: [{ t: 0, pose }] }, /keys/],
    ...[{}, { loop: true }, { goes: [1, 0] }].map((more) => [{ keys: [], ...more }, /keys/] as const),
    [{ keys: [{ t: 0.5, pose }, { t: 1, pose }] }, /The first key is at 0/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }, { t: 0.5, pose }] }, /Key 3 is not after key 2: keys are at least 1\/60 s apart/],
    [{ keys: [{ t: 0, pose }, { t: 31, pose }] }, /At most 30 s/],
    [{ keys: Array.from({ length: 81 }, (_, i) => ({ t: i / 10, pose })) }, /keys/],
    // A loop, a motion that goes somewhere, a hand behind the back.
    [{ pose, loop: true }, /"loop" goes with "keys"/],
    [{ pose, goes: [0, 1] }, /"goes" goes with "keys"/],
    [{ keys: [{ t: 0, pose: {} }, { t: 1, pose }], loop: true }, /keys\.1\.pose.*With "loop" the last pose is the first one again/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }], loop: true, goes: [0, 1] }, /"goes" is of a motion that ends somewhere else/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }], goes: [0, 0] }, /It goes nowhere: leave "goes" out/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }], goes: [0.5, 0] }, /keys\.1\.pose.*all of it ends 0\.5 to its left and 0 ahead, so the last pose stands there/],
    [{ pose: { L: { ...L, behind: 'near' } } }, /"behind": "near" goes with "from": "hips"/],
    // A sword and the blows.
    [{ pose, sword: 'both' }, /sword.*left.*right/s],
    [{ gait: WALK, sword: 'right' }, /"sword" goes with "pose" or "keys"/],
    [{ stand: { pose: {}, sword: 'right' }, turn: 90 }, /There is no "sword" in "stand"/],
    [{ pose, hit: true }, /There is no "hit"/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose, hit: 0.5 }] }, /keys\.1\.hit/],
    [{ pose: { R: { ...L, shape: 'grab' } } }, /pose\.R\.shape.*grip/s],
    // A way of going, and steps between it and a stand.
    [{ gait: { ...WALK, frames: 41 } }, /"frames" is an even number/],
    [{ gait: { ...WALK, stance: 0.3 } }, /has a foot on the floor all the time: "stance" at least 0\.5, or "run"/],
    [{ gait: { ...WALK, aside: 'left', back: true } }, /"aside" and "back" do not go together/],
    [{ pose, turn: 90 }, /"start", "stop" and "turn" go with "stand"/],
    [{ stand: { pose: {} } }, /"stand" goes with "start", "stop" or "turn", one of the three/],
    [{ stand: { pose: {} }, turn: 90, start: WALK }, /one of the three/],
    [{ stand: { pose: {} }, turn: 0 }, /It turns nowhere: 1 to 180 degrees/],
    [{ stand: { pose: {} }, turn: 270 }, /turn/],
    [{ stand: { pose: { L } }, turn: 90 }, /stand\.pose.*both arms hang/],
    [{ stand: { pose: { sits: true } }, turn: 90 }, /stand\.pose.*in a plain stand/],
    [{ stand: { pose: { L: { ...HANGS, shape: 'point' } } }, turn: 90 }, /stand\.pose.*and nothing else/],
    [{ stand: { pose: { r: { toe: [-0.1, 0.1], yaw: 0, pitch: 20 } } }, turn: 90 }, /stand\.pose.*both feet are flat on the floor/],
    [{ stand: { pose: {} }, start: { ...WALK, run: true } }, /start.*These steps are of a walk ahead/],
    [{ stand: { pose: {} }, stop: { ...WALK, speed: 0 } }, /stop.*"speed" at least 0\.1/],
  ] as const)
    assert.match(says(text), why, JSON.stringify(text))
  // What stands on the shelves, written by somebody else.
  for (const text of [{ keys: [{ t: 0, pose: {} }, { t: 1, pose }, { t: 2, pose: { hips: [0, -0.012, 0] } }], loop: true }, { keys: [{ t: 0, pose: {} }, { t: 1, pose: { hips: [0.5, -0.012, 0] } }], goes: [0.5, 0] }, { pose: { L: { ...L, from: 'hips', behind: 'near' } } }, { gait: { ...WALK, aside: 'right', surge: 0.02, bent: 0.5, loose: 10, hands: { roll: 20, bend: [0, 0] } } }, { stand: { pose: { hips: [0, -0.02, 0], L: HANGS } }, turn: -120 }, { pose: { R: { ...L, shape: 'grip' } }, sword: 'right' }, { keys: [{ t: 0, pose }, { t: 0.5, pose, hit: true }, { t: 1, pose }], sword: 'left' }])
    assert.equal(says(text), '', JSON.stringify(text))
  // One hand may wait for the other, whichever it is.
  for (const one of WAITS) for (const [a, b] of [['L', 'R'], ['R', 'L']]) assert.equal(says({ pose: { [a]: { ...L, ...one }, [b]: { ...L, rest: 'trunk' } } }), '', `${a} ${JSON.stringify(one)}`)
})
