// A deliberately simple, closed sleeve. At the target angle the artist's test shape should
// restore the circular cross-sections lost to linear blend skinning. This says nothing about a design.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { silhouette, coverage } from '../packages/avatar/silhouette.mjs'
import { temporary } from './lib/tmp.mjs'
import { animation } from './lib/animation.mjs'

const { T, correctiveDrivers } = await animation('corrective')
const sides = 24, rows = 32, stride = sides + 1
const masks = (points, triangles) => [0, 45, 90, 135].map(deg =>
  silhouette([points], [triangles], Math.PI * deg / 180, { x: -0.12, y: -0.08, z: 0, span: 0.85 }, 384))
function volume(points, triangles) {
  const v = i => new T.Vector3().fromArray(points, 3 * triangles[i])
  let sum = 0
  for (let i = 0; i < triangles.length; i += 3) sum += v(i).dot(v(i+1).cross(v(i+2)))
  return Math.abs(sum / 6)
}

function inspect(bone, full, radius) {
  const angle = full * Math.PI / 180
  const base = [], delta = [], reference = [], indices = [], uvs = [], slots = [], weights = []
  // The shape only expands the radial displacement in the bend plane. The reference uses a
  // unit-length radial direction, with the same seam, centreline and endpoints as the base pose.
  for (let j = 0; j <= rows; j++) {
    const y = j * 0.60 / rows - 0.30
    const w = T.MathUtils.smoothstep(y, -0.14, 0.14)
    const a = 1 - w + w * Math.cos(angle), b = w * Math.sin(angle), h = Math.hypot(a, b)
    for (let i = 0; i <= sides; i++) {
      const phi = (i % sides) * Math.PI * 2 / sides
      const x = radius * Math.cos(phi), z = radius * Math.sin(phi)
      base.push(x, y, z)
      delta.push(w === 0 || w === 1 ? 0 : x * (1/h - 1), 0, 0)
      reference.push(-b*y + x * Math.cos(Math.atan2(b,a)), a*y + x * Math.sin(Math.atan2(b,a)), z)
      slots.push(0, 1, 0, 0)
      weights.push(1-w, w, 0, 0)
      uvs.push(i / sides, j / rows)
      if (i === sides || j === rows) continue
      const v = j * stride + i
      indices.push(v, v+stride, v+1, v+1, v+stride, v+stride+1)
    }
  }
  const top = rows * stride
  for (let i = 1; i < sides - 1; i++) indices.push(0, i, i+1, top, top+i+1, top+i)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(base, 3))
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(slots, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  const morph = new T.Float32BufferAttribute(delta, 3)
  morph.name = 'Round'
  geometry.morphAttributes.position = [morph]
  geometry.morphTargetsRelative = true
  const part = new T.SkinnedMesh(geometry, new T.MeshBasicMaterial())
  part.name = 'Sleeve'
  const fixed = new T.Bone(), moving = new T.Bone()
  fixed.add(moving)
  moving.name = bone
  part.add(fixed)
  part.bind(new T.Skeleton([fixed, moving]))
  const read = () => {
    part.updateMatrixWorld(true)
    const points = []
    for (let k = 0; k < base.length / 3; k++) points.push(...part.getVertexPosition(k, new T.Vector3()).toArray())
    return points
  }
  const rest = read()
  const rule = { mesh: part.name, morph: morph.name, bone, start: 15, full, gain: 1 }
  const driver = correctiveDrivers(part, name => name === bone ? moving : null, 'tube',
    { version: 1, rig: 'tube', mode: 'runtime', targets: [rule] })
  assert(driver.apply())
  assert.deepEqual(read(), rest)
  moving.rotation.z = angle
  const bent = read()
  assert(driver.apply())
  const corrected = read()
  assert(corrected.every((v, i) => Math.abs(v - reference[i]) < 1e-6))
  for (let i = 0; i <= rows; i++) {
    const k = i * stride * 3
    assert.deepEqual(corrected.slice(k, k+3), corrected.slice(k+3*sides, k+3*stride))
  }
  assert.deepEqual(corrected.slice(0, stride*3), bent.slice(0, stride*3))
  assert.deepEqual(corrected.slice(-stride*3), bent.slice(-stride*3))
  assert.deepEqual([...geometry.attributes.uv.array], [...Float32Array.from(uvs)])
  const truth = masks(reference, indices)
  const iou = points => masks(points, indices).map((mask, i) => coverage(truth[i], mask).iou)
  const ratio = points => volume(points, indices) / volume(reference, indices)
  const before = { volume: ratio(bent), iou: iou(bent) }
  const after = { volume: ratio(corrected), iou: iou(corrected) }
  assert(before.volume < 0.999 && Math.min(...before.iou) < 0.999)
  assert(Math.abs(after.volume - 1) < 1e-5 && Math.min(...after.iou) > 0.999)
  driver.reset()
  assert.deepEqual(read(), bent)
  console.log('[bend]', JSON.stringify({ bone, full, before, after }))
  return { bone, angle, base, delta, indices, weights, rest, bent, corrected }
}
const cases = [inspect('leftLowerArm', 105, 0.034), inspect('rightLowerLeg', 120, 0.042), inspect('leftUpperArm', 80, 0.039)]
if (process.argv[2]) {
  const file = join(temporary('aaa-bend-').path, 'test.json')
  writeFileSync(file, JSON.stringify(cases), { flag: 'wx' })
  execFileSync(process.argv[2], ['--background', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1',
    '--python', 'pipelines/blender/check_bend.py', '--', file], { stdio: 'inherit', windowsHide: true, timeout: 180000 })
}
