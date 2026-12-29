import assert from 'node:assert/strict'
import { animation, of } from './lib/animation.mjs'
const lib = await animation('landmarks', 'fit')
const { blankSkeleton, marksOf, openPose, readSkeletons, projectJoint, fitPose, palette, fromSkeletonPixels } = lib
const body = lib.dressed(lib.BODIES.figure())
const start = of(lib, body, 'stand-1').frames[0]
const shot = (f, yaw, count = 25) => {
  const s = blankSkeleton(960, 1080, 1.9, yaw, count)
  for (const { mark, bone } of marksOf(s)) if (f.at.has(bone)) {
    const { x, y } = projectJoint(f.at.get(bone), s.camera)
    if (x > 0 && y > 0 && x < s.width && y < s.height) mark.splice(0, 3, x, y, 1)
  }
  return s
}
for (const [name, index, hide] of [['stand-1', 0, false], ['wave-1', 47, false], ['walk-1', 20, true]]) {
  const target = of(lib, body, name).frames[index]
  const front = shot(target, 0), side = shot(target, 90, 18)
  if (hide) front.body[4][2] = 0
  const raw = openPose(front)
  raw.people.push(structuredClone(raw.people[0]))
  const [s, second] = readSkeletons(raw, 1.9)
  assert.deepEqual(s, front)
  assert.notEqual(s.body, second.body)
  const fit = fitPose(body, start, [s, side])
  const single = fitPose(body, start, [s], -1)
  assert.equal(single.ambiguous, true)
  assert.equal(fit.ambiguous, false)
  console.log('[fit]', name, fit.scores.map((v) => [v.percent.toFixed(3), v.worst.bone, v.worst.error.toFixed(2)]), 'single', single.scores[0].percent.toFixed(3))
  for (const score of fit.scores) assert.ok(score.percent < 2)
  assert.ok(single.scores[0].percent < 2)
  if (hide) assert.ok(fit.scores[0].skipped.includes('rightHand'))
  for (const [b, p] of fit.frame.at) {
    const up = body.up.get(b)
    if (up) assert.ok(Math.abs(p.distanceTo(fit.frame.at.get(up)) - start.at.get(b).distanceTo(start.at.get(up))) < 1e-7)
  }
}
const raw = openPose(shot(start, 0, 18))
raw.people[0].hand_left_keypoints_2d = Array.from({ length: 21 }, () => [2, 1, 0.5]).flat()
assert.equal(readSkeletons(raw, 1.7)[0].left.length, 21)
assert.throws(() => readSkeletons({ people: raw.people }, 1.7))
raw.people[0].hand_left_keypoints_2d.push(4, 4, 1)
assert.throws(() => readSkeletons(raw, 1.7))
const px = new Uint8ClampedArray(512 * 512 * 4)
assert.throws(() => fromSkeletonPixels(px, 512, 512, 1.8))
for (const [i, rgb] of palette.entries()) {
  for (let j = 0; j < 16; j++) px.set([...rgb, 255], 4 * ((10 + i * 20 + Math.floor(j / 4)) * 512 + 10 + i * 20 + j % 4))
}
const png = fromSkeletonPixels(px, 512, 512, 1.8)
assert.deepEqual(png.body[6], [132, 132, 1])
assert.deepEqual(png.left, [])
px.fill(255)
assert.throws(() => fromSkeletonPixels(px, 512, 512, 1.8))
