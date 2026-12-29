// Denser test bodies made in memory. Keep the original skin, spring, face morphs and materials.
// Each flat quad of Body becomes a grid with the very same winding, corners, joint and normal.
import assert from 'node:assert/strict'
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import { chunks, join } from './vrm-kinds.mjs'

export function actorLoad(wanted = 50000, name = 'Sample') {
  const { json, bin } = chunks(sampleVRM({ name }))
  const pieces = [bin], body = json.meshes.find((m) => m.name === 'Body')
  const faces = body.primitives.reduce((n, p) => n + json.accessors[p.attributes.POSITION].count / 4, 0)
  const other = json.meshes.filter((m) => m !== body).flatMap((m) => m.primitives).reduce((n, p) => n + json.accessors[p.indices].count / 3, 0)
  const edge = Math.sqrt((wanted - other) / (faces * 2)), small = Math.floor(edge)
  const high = Math.round((edge ** 2 - small ** 2) * faces / (2 * small + 1))
  assert.ok(small > 0 && edge < 64)
  let offset = bin.length, face = 0, triangles = other
  const append = (accessor, a, width, index = false) => {
    const bufferView = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: a.byteLength, target: index ? 34963 : 34962 }) - 1
    Object.assign(accessor, { bufferView, byteOffset: 0, count: a.length / width, componentType: index ? 5125 : accessor.componentType })
    pieces.push(Buffer.from(a.buffer))
    offset += a.byteLength
    assert.equal(offset % 4, 0)
  }
  for (const p of body.primitives) {
    assert.ok(!p.targets)
    const attr = p.attributes, sizes = Array.from({ length: json.accessors[attr.POSITION].count / 4 }, () => small + (face++ < high ? 1 : 0))
    const count = sizes.reduce((n, s) => n + (s + 1) ** 2, 0)
    const indices = new Uint32Array(sizes.reduce((n, s) => n + s * s * 6, 0))
    for (const [key, ix] of Object.entries(attr)) {
      const a = json.accessors[ix], width = Number(a.type.at(-1))
      const type = a.componentType === 5123 ? Uint16Array : Float32Array
      const src = new type(a.count * width), dest = new type(count * width)
      if (a.bufferView != null) {
        const start = (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0)
        Buffer.from(src.buffer).set(bin.subarray(start, start + src.byteLength))
      }
      let at = 0
      for (const [f, s] of sizes.entries()) {
        for (let y = 0; y <= s; y++) for (let x = 0; x <= s; x++) for (let k = 0; k < width; k++) {
          const i = 4 * width * f + k, v = src[i]
          dest[at++] = key === 'POSITION' ? v + x / s * (src[i + width] - v) + y / s * (src[i + width * 3] - v) : v
        }
      }
      assert.equal(at, dest.length)
      append(a, dest, width)
    }
    let first = 0, i = 0
    for (const s of sizes) {
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const a = first + y * (s + 1) + x, b = a + s + 1
        indices.set([a, a + 1, b + 1, a, b + 1, b], i)
        i += 6
      }
      first += (s + 1) ** 2
    }
    triangles += indices.length / 3
    append(json.accessors[p.indices], indices, 1, true)
  }
  json.buffers[0].byteLength = offset
  assert.ok(Math.abs(triangles - wanted) < wanted * 0.002)
  return { model: join(json, Buffer.concat(pieces)), triangles }
}
