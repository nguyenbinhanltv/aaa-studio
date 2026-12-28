import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clash } from '../picture.ts'
import { idOf } from '../reference-kinds.ts'

test('what goes with a reference in a picture', () => {
  const id = idOf({ hash: '0f'.repeat(32) }), place = { item: 'figure', clip: 'stand-1' }
  // A picture has one moment, so the sides and the moments go with it; whether it is a video only the page knows.
  for (const reference of [true, false, id]) for (const more of [{}, { frame: 3 }, { frames: [1, 2] }, { round: [0, 90] }, { round: [0], camera: 'portrait' }]) assert.equal(clash({ ...place, ...more, reference }), undefined, JSON.stringify({ reference, more }))
  // Not a name, a file, or an id of something else.
  for (const reference of ['pose.png', 'true', '', id + '0', id.toUpperCase(), 1, null, { id }]) assert.match(clash({ ...place, reference }) ?? 'goes', /^"reference" is true, for what the user keeps with the clip, or the "id" of a picture/, JSON.stringify(reference))
  const spot = [0, 1, 4, 0, 1, 0]
  assert.match(clash({ ...place, spot, reference: id })!, /^"spot" does not go with "reference"\. It is the camera of one picture/)
  assert.match(clash({ note: 'n-1', reference: id })!, /^"note" does not go with "reference"/)
  assert.match(clash({ ...place, round: [0, 90], frames: [1, 2], reference: id })!, /^"round" does not go with "frames"\. /)
  assert.equal(clash({ ...place, spot, reference: false }), undefined)
})
