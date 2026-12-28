// A motion written as text (motion-text.ts): every one of the library passes the form an agent's text has to pass, is told
// short and read whole again as the same; and what is wrong with a text is said so that it can be put right.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brief, framesOf, libraryMotions, MotionText, whole } from '../motion-text.ts'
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
})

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
    [{}, /Give "pose", "keys" or "gait", one of the three/],
    [{ poses: {} }, /There is no "poses": the name is "pose"/],
    [{ pose, keys: [{ t: 0, pose }, { t: 1, pose }] }, /one of the three/],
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
    [{ keys: [{ t: 0.5, pose }, { t: 1, pose }] }, /The first key is at 0/],
    [{ keys: [{ t: 0, pose }, { t: 1, pose }, { t: 0.5, pose }] }, /Key 3 is not after key 2: keys are at least 1\/60 s apart/],
    [{ keys: [{ t: 0, pose }, { t: 31, pose }] }, /At most 30 s/],
    [{ gait: { frames: 41 } }, /gait/],
  ] as const)
    assert.match(says(text), why, JSON.stringify(text))
  // One hand may wait for the other, whichever it is.
  for (const one of WAITS) for (const [a, b] of [['L', 'R'], ['R', 'L']]) assert.equal(says({ pose: { [a]: { ...L, ...one }, [b]: { ...L, rest: 'trunk' } } }), '', `${a} ${JSON.stringify(one)}`)
})
