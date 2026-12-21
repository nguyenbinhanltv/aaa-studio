// Check the same Three.js effect instances at different sampling rates, without a GPU.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3, Scene } from 'three'
import { kit, dir, take } from './take.mjs'

const { create } = await import(take.effect ? "./"+take.effect+".mjs" : kit === 'unity' ? '../../projects/studio-demo/content/effects/hiyuki-twin/rose.mjs' : '../../projects/studio-demo/content/effects/hiyuki-twin/rift.mjs')
const path = JSON.parse(readFileSync(dir + 'arc.json')).map(pair =>
  pair.map(p => new Vector3().fromArray(p)))
const scene = new Scene()
const first = create(path), second = create(path)
scene.add(first.root, second.root)
function state(effect) {
  effect.root.updateMatrixWorld(true)
  const list = []
  effect.root.traverseVisible(o => {
    list.push(o.matrixWorld.elements, o.intensity, o.u)
    if (o.isInstancedMesh) {
      assert(o.count <= o.instanceMatrix.count)
      list.push(o.count, Array.from(o.instanceMatrix.array.subarray(0, 16 * o.count)))
    }
  })
  return JSON.stringify(list, (_, value) => {
    if (typeof value === 'number') assert(Number.isFinite(value))
    return value
  })
}
const expected = []
for (let f = 0; f < take.length; ++f) {
  first.seek(f, true)
  expected.push(state(first))
}
for (const hz of [30, 120, 60]) {
  for (let f = 0; f < take.length; f += 60 / hz) {
    first.seek(f, true)
    const other = (take.length - 1 - Math.floor(f))
    second.seek(other, true)
    if (Number.isInteger(f)) {
      assert(state(first) === expected[f], 'sampling mismatch F' + f)
      assert(state(second) === expected[other], 'reverse seek mismatch F' + other)
    }
  }
  console.log('VFX at', hz, 'Hz, forward + reverse OK')
}
for (const hit of take.hits) {
  first.seek(hit, true)
  first.seek(hit + 1, false)
  assert.equal(state(first), '[]')
  assert.equal(first.light.intensity, 0)
  first.seek(0, true)
  assert.equal(state(first), expected[0])
  first.seek(hit, true)
  assert.equal(state(first), expected[hit])
}
console.log('Interrupted hits, FX suppression and restart OK')
