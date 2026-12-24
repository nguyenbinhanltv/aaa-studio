// A .charakit written by hand, also one that lies: what readKit (apps/api/avatar/store/project-folder.mjs) has to refuse.
import { createHash } from 'node:crypto'
import zlib from 'node:zlib'
import { newProject } from '../../packages/avatar/project.mjs'

/** A ZIP. `deflate`: packed; `size`: what the directory says the file has, when that is not true. */
export function zipOf(files) {
  const parts = [], central = []
  let at = 0
  for (const { name, data, deflate = false, size = data.length } of files) {
    const title = Buffer.from(name), packed = deflate ? zlib.deflateRawSync(data) : data, local = Buffer.alloc(30), entry = Buffer.alloc(46)
    const said = [deflate ? 8 : 0, 0, zlib.crc32(data), packed.length, size, title.length]
    local.writeUInt32LE(0x04034b50, 0), local.writeUInt16LE(20, 4), local.writeUInt16LE(0x800, 6)
    entry.writeUInt32LE(0x02014b50, 0), entry.writeUInt16LE(20, 4), entry.writeUInt16LE(20, 6), entry.writeUInt16LE(0x800, 8), entry.writeUInt32LE(at, 42)
    for (const [head, from] of [[local, 8], [entry, 10]]) {
      head.writeUInt16LE(said[0], from)
      head.writeUInt32LE(said[2], from + 6), head.writeUInt32LE(said[3], from + 10), head.writeUInt32LE(said[4], from + 14), head.writeUInt16LE(said[5], from + 18)
    }
    parts.push(local, title, packed)
    central.push(entry, title)
    at += 30 + title.length + packed.length
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0), end.writeUInt16LE(files.length, 8), end.writeUInt16LE(files.length, 10), end.writeUInt32LE(directory.length, 12), end.writeUInt32LE(at, 16)
  return Buffer.concat([...parts, directory, end])
}
/** A character with these files among its documents, packed. `more`: other files of the ZIP; `change`: of its project.json. */
export function kitOf(contents, { more = [], change = () => {}, deflate = true } = {}) {
  const p = newProject()
  p.name = 'Kit'
  p.documents = contents.map(({ data, sha256 }, i) => ({ path: `documents/${i}.bin`, sha256: sha256 ?? createHash('sha256').update(data).digest('hex'), filename: i + '.bin' }))
  change(p)
  return zipOf([...contents.map((c, i) => ({ name: `documents/${i}.bin`, deflate, ...c })), ...more, { name: 'project.json', data: Buffer.from(JSON.stringify(p)) }])
}
