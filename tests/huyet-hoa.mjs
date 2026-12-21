import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { createHuyetHoa, presets } from '../projects/studio-demo/studio/effects/huyet-hoa/index.js'

const scene = new Scene()
const fx = createHuyetHoa({ lightning: true })
scene.add(fx.group)
assert.equal(new Set(presets.map(p => p.id)).size, 10)
assert.throws(() => fx.play('unknown'))

// Only compare live draw data. The unused pool slots may retain previous states.
function snapshot(effect) {
  return effect.group.children.map(child => {
    if (!child.visible) return null
    const { geometry, material } = child
    child.updateMatrix()
    const uniforms = Object.values(material.uniforms).map(u => u.value)
    const buffer = []
    for (const a of Object.values(geometry.attributes)) {
      if (!a.isInstancedBufferAttribute) continue
      assert.ok(geometry.instanceCount <= a.count)
      buffer.push(...a.array.subarray(0, geometry.instanceCount * a.itemSize))
    }
    const values = [...child.matrix.elements, ...uniforms, ...buffer]
    assert.ok(values.every(Number.isFinite))
    return values
  })
}

let samples = 0
for (const p of presets) {
  const t = (p.peak - p.start) / 60
  fx.play(p.id)
  fx.seek(t)
  const expected = snapshot(fx)
  assert.ok(expected.some(Boolean), p.id)
  fx.stop()
  assert.equal(fx.group.visible, false)
  fx.update(1)
  assert.equal(fx.time, t)
  for (const fps of [30, 60, 120]) {
    fx.play(p.id)
    const frames = Math.ceil(p.duration * fps)
    for (let i = 1; i <= frames; i++) {
      fx.update(1 / fps)
      if (i * 60 === (p.peak - p.start) * fps) {
        assert.deepEqual(snapshot(fx), expected)
      }
      samples++
    }
    assert.equal(fx.playing, false)
    assert.equal(fx.group.visible, false)
    fx.seek(t)
    assert.deepEqual(snapshot(fx), expected)
  }
}
const safe = createHuyetHoa({ reducedMotion: true, quality: 'low' })
scene.add(safe.group)
for (const effect of [safe,fx]) {
  effect.play('eclipse')
  let count = 0
  for (let frame = 3015; frame < 3035; frame++) {
    effect.seek((frame - 2810) / 60)
    if (effect.group.children.some(c => c.visible && c.material.uniforms.kind?.value === 3)) count++
  }
  assert.equal(count, effect === safe ? 0 : 8)
}
const target = new Vector3(1,0,0)
safe.place(new Vector3(), undefined, target, 2)
assert.ok(safe.group.position.equals(target))
assert.ok(new Vector3(0,0,1).applyQuaternion(safe.group.quaternion).distanceTo(target)<1e-6)
assert.equal(fx.group.scale.x,1)
const pool = fx.group.children.slice()
for (let i = 0; i < 50; i++) {
  for (const p of presets) {
    fx.play(p.id)
    fx.seek((p.peak - p.start)/60)
    fx.stop()
  }
}
assert.ok(pool.every((object,i) => fx.group.children[i] === object))
let released = 0
for (const c of pool) {
  c.material.addEventListener('dispose', () => released++)
  c.geometry.addEventListener('dispose', () => released++)
}
fx.dispose()
fx.dispose()
safe.dispose()
assert.equal(released, pool.length*2)
assert.equal(scene.children.length,0)
assert.throws(() => fx.play('rose'))
console.log('PASS', presets.length, 'presets,', samples, 'time steps, 500 restarts, pool disposal and reduced flash')
