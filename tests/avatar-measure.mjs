// The LOD gate and the workshop agree down to an orthographic pixel. No source models or images.
import assert from 'node:assert/strict'
import { coverage } from '../packages/avatar/silhouette.mjs'
import { animation } from './lib/animation.mjs'

const { T, SIZE, captureShape, ratios, photograph, overlap } = await animation('../../apps/studio/avatar/steps/outline')
const marks = {
  top: [0.5, 0.1], feet: [0.5, 0.9], chin: [0.48, 0.2], hip: [0.5, 0.5],
  shoulderA: [0.2, 0.3], shoulderB: [0.8, 0.3], hipA: [0.26, 0.5], hipB: [0.74, 0.5],
}
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' != ' + b)
const values = ratios(marks, 600, 900, true)
near(values.heads, 8)
near(values.shoulders, 0.5)
near(values.legs, 0.5)
near(values.hips, 0.4)
assert.equal(ratios(marks, 900, 600, false).shoulders, undefined)
assert.deepEqual(ratios({ ...marks, feet: marks.top }, 600, 900, true), {})

for (const height of [1.1, 1.95]) {
  const root = new T.Group()
  const member = (x, y, z, w, h, d) => {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d))
    root.add(part)
    part.position.set(x, y, z)
    return part
  }
  member(0, height / 2, 0, 0.48, height, 0.25)
  member(-0.24, height * 0.6, 0.22, 0.15, 0.32, 0.35)
  const head = member(0, height + 0.2, 0, 0.3, 0.4, 0.3)
  const aid = member(0, 0, 0, 100, 100, 100)
  aid.userData.aid = true
  const base = captureShape({ root, head }, 0)
  const full = captureShape({ root }, 0)
  assert(coverage(base.at('front'), full.at('front')).iou < 0.97)
  head.visible = false
  root.position.set(2, -1, 0)
  root.rotation.y = 0.82
  root.updateMatrixWorld(true)
  const copy = new T.ObjectLoader().parse(root.toJSON())
  const shape = captureShape({ root: copy }, 0.82)
  for (const view of ['front', 'left', 'right', 'back']) {
    const mask = base.at(view)
    const same = coverage(mask, shape.at(view))
    assert(same.iou >= 0.98, view + ' ' + JSON.stringify(same))
    const image = new Uint8ClampedArray(mask.length * 4)
    mask.forEach((v, i) => { image[4 * i + 3] = v ? 255 : 0 })
    const shot = photograph(image, SIZE, SIZE)
    const diff = overlap(shot, {}, shape, view)
    assert(diff.iou >= 0.98, view + ' ' + diff.iou)
    assert.equal(overlap(shot, { top: [0.5, 0.8], feet: [0.5, 0.1] }, shape, view), undefined)
  }
  assert(coverage(shape.at('left'), shape.at('right')).iou < 0.97)
}
console.log('[avatar-measure] ratios, four views, two heights, part exclusion and alignment after reload within 2%')
