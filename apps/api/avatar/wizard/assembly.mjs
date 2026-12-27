// Blender writes a fresh timestamp and local object numbers on every export, even when
// assembling exactly the same body again. Only the review compares these static parts
// by content. Registration, file checks, job publication and VRM versions use every byte.
import { createHash } from 'node:crypto'
import { START, isBinary, records, within } from '../../../../packages/avatar/fbx-records.mjs'
import { hasAssembly } from '../../../../packages/avatar/journey.mjs'
import { digest } from '../store/atomic.mjs'

const clock = new Set(['Year', 'Month', 'Day', 'Hour', 'Minute', 'Second', 'Millisecond'])
const kinds = new Set(['Geometry', 'Model', 'Material', 'Texture', 'Video'])

/** Feed the original bytes in order, substituting only the date and the same object
 *  number at both ends of every link. A different link, surface, UV, picture or transform
 *  still changes the key. For any other layout fall back to the exact file. */
export function assemblyKey(bytes) {
  if (!isBinary(bytes)) return
  const top = () => records(bytes, START, bytes.length)
  const children = name => within(bytes, top(), name)
  let blender = false
  for (const r of children('FBXHeaderExtension')) {
    if (r.name === 'Creator' && bytes.toString('ascii', r.values + 5, r.values + 12) === 'Blender') blender = true
  }
  if (!blender) return
  const hash = createHash('sha256'), ids = new Map([[0n, 0n]]), value = Buffer.alloc(8)
  let from = 0
  function put(at, n, size) {
    if (at < from) return false
    hash.update(bytes.subarray(from, at))
    value.writeBigUInt64LE(n)
    hash.update(value.subarray(0, size))
    from = at + size
    return true
  }
  for (const r of within(bytes, children('FBXHeaderExtension'), 'CreationTimeStamp')) {
    if (!clock.has(r.name)) continue
    if (r.inside - r.values !== 5 || bytes[r.values] !== 73 || !put(r.values + 1, 0n, 4)) return
  }
  for (const group of ['Documents', 'Objects']) {
    for (const r of children(group)) {
      if (group === 'Documents' && r.name === 'Count') continue
      if (group === 'Documents' ? r.name !== 'Document' : !kinds.has(r.name)) return
      if (r.inside - r.values < 9 || bytes[r.values] !== 76 || ids.size > 65536) return
      const id = bytes.readBigUInt64LE(r.values + 1)
      if (ids.has(id)) return
      const number = BigInt(ids.size)
      if (!put(r.values + 1, number, 8)) return
      ids.set(id, number)
    }
  }
  let linked = false
  for (const r of children('Connections')) {
    // C records start with the two-letter connection type and two 64-bit ids.
    if (r.name !== 'C' || r.inside - r.values < 25 || bytes[r.values] !== 83 || bytes.readUInt32LE(r.values + 1) !== 2) return
    for (const at of [r.values + 7, r.values + 16]) {
      if (bytes[at] !== 76) return
      const number = ids.get(bytes.readBigUInt64LE(at + 1))
      if (number === undefined || !put(at + 1, number, 8)) return
    }
    linked = true
  }
  if (linked) return hash.update(bytes.subarray(from)).digest('hex')
}

// The graph is polled. Keep a bounded list of digests, never a model or a path.
// A file with unexpected content must not seed this cache, even on an ordinary read.
const cache = new Map()
export async function assemblyKeys(c, project) {
  const keys = {}
  if (!hasAssembly(project)) return keys
  for (const role of ['body', 'head_neutral', 'hair']) {
    const a = project.assets.find(item => item.role === role)
    if (!a) continue
    if (!cache.has(a.sha256)) {
      const bytes = await c.read(a.path)
      if (!bytes || digest(bytes) !== a.sha256) continue
      if (cache.size >= 128) cache.delete(cache.keys().next().value)
      cache.set(a.sha256, assemblyKey(bytes) ?? a.sha256)
    }
    keys[a.role] = cache.get(a.sha256)
  }
  return keys
}
