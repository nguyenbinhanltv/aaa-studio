// The avatar engine reads an FBX in its real size (packages/avatar/fbx.mjs, models.mjs parseModel). No browser, no
// Blender. The kit's own copy of three's FBXLoader passed on the file's axes and unit and could leave the pictures out;
// three's from npm does neither, so every character the assemble step wrote was read 100 times too small.
//   assembled   a part written by the assemble step's own export (pipelines/avatar/production.py `export`: unit 100,
//               picture embedded) has its size in metres, upright, front and sides the right way round
//   pictures    ignoreTextures reads it in Node, where there is no window to make a picture in: a mesh, no map
//   unit        the same file with unit 1 (a source from outside) is 100 times smaller, and the bytes given are not changed
//   wide        the same file with 64-bit records (FBX 7.5) reads the same
//   other       a file with no unit reads as unit 1; a file cut short is refused
// The fixture: a box, x -0.1 to 0.3, depth -0.05 to 0.15, height 0 to 1.5 (Blender metres, Z up).
//   node tests/avatar-fbx.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3 } from 'three'
import { parseModel } from '../packages/avatar/models.mjs'
import { fbxSettings } from '../packages/avatar/fbx.mjs'

const file = readFileSync(new URL('fixtures/avatar-fbx/assembled-part.fbx', import.meta.url))
const BOX = [-0.1, 0, -0.15, 0.3, 1.5, 0.05] // three: Y up, the depth turned to face +Z

async function boxOf(bytes) {
  const root = await parseModel(bytes, { ignoreTextures: true })
  const b = new Box3().setFromObject(root, true)
  return { root, box: [...b.min.toArray(), ...b.max.toArray()] }
}
const near = (got, want, what) => got.forEach((v, i) => assert(Math.abs(v - want[i]) < 1e-6, `${what}: ${got.map((n) => n.toFixed(4))} instead of ${want}`))

/** The place of the unit's number in the file: the record's name, then the four texts, then a double. */
function unitAt(bytes) {
  const at = bytes.indexOf('UnitScaleFactor')
  const d = bytes.indexOf('D', bytes.indexOf('Number', at) + 'Number'.length)
  assert(at > 0 && d > at && d - at < 60, 'the fixture has no unit')
  return d + 1
}
/** The records of a 7.4 file written again as 7.5 writes them: 64-bit offsets. */
function wide(bytes) {
  const out = [bytes.subarray(0, 27)]
  let at = 27
  const push = (b) => (out.push(b), (at += b.length))
  const list = (from, to) => {
    while (from < to) {
      const end = bytes.readUInt32LE(from), count = bytes.readUInt32LE(from + 4), size = bytes.readUInt32LE(from + 8), name = bytes.readUInt8(from + 12)
      if (!end) return void push(Buffer.alloc(25))
      const head = Buffer.alloc(25)
      head.writeBigUInt64LE(BigInt(count), 8)
      head.writeBigUInt64LE(BigInt(size), 16)
      head.writeUInt8(name, 24)
      push(head)
      push(bytes.subarray(from + 13, from + 13 + name + size))
      list(from + 13 + name + size, end)
      head.writeBigUInt64LE(BigInt(at), 0)
      from = end
    }
    return from
  }
  // The top level ends with an empty record; the footer after it is copied as it is.
  let top = 27
  while (bytes.readUInt32LE(top)) top = bytes.readUInt32LE(top)
  list(27, top)
  push(Buffer.alloc(25))
  push(bytes.subarray(top + 13))
  const all = Buffer.concat(out)
  all.writeUInt32LE(7500, 23)
  return all
}

// ---- assembled ----
assert.equal(fbxSettings(file).UnitScaleFactor, 100, "the assemble step's unit")
const { root, box } = await boxOf(file)
near(box, BOX, 'the assembled part')

// ---- pictures ----
assert.equal(typeof globalThis.window, 'undefined')
let meshes = 0
root.traverse((o) => {
  if (!o.isMesh) return
  meshes++
  for (const m of [o.material].flat()) assert(!m.map, 'a picture was read')
})
assert.equal(meshes, 1)

// ---- unit ----
const one = Buffer.from(file)
one.writeDoubleLE(1, unitAt(one))
const before = Buffer.from(one)
near((await boxOf(one)).box, BOX.map((v) => v / 100), 'the part with unit 1')
assert(one.equals(before), 'reading changed the bytes it was given')

// ---- wide ----
const big = wide(file)
assert.deepEqual(fbxSettings(big), fbxSettings(file))
near((await boxOf(big)).box, BOX, 'the part with 64-bit records')

// ---- other ----
const none = Buffer.from(file)
none.write('_', none.indexOf('GlobalSettings'))
assert.deepEqual(fbxSettings(none), {})
near((await boxOf(none)).box, BOX.map((v) => v / 100), 'the part with no unit')
assert.deepEqual(fbxSettings(file.subarray(0, 40)), {})
await assert.rejects(boxOf(file.subarray(0, 400)))

console.log('[avatar-fbx] assembled part', box.map((v) => v.toFixed(2)).join(' '), '· no pictures in Node · units 1 and 100 · 32 and 64-bit records')
