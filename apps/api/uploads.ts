// A model on its way in, as the file it is: written to this computer's temporary folder while it comes, so that a large one
// on a slow line needs no memory, then counted, looked at, and put with the project's files under its SHA-256. No row names
// it yet: the save that follows does ("upload": {"hash"}, editor.ts). One that is never saved is swept (catalog.ts).
// The files of a project that comes from another Studio come the same way (delivery.ts).
import { createHash } from 'node:crypto'
import { mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setImmediate as others } from 'node:timers/promises'
import { ensure, ensureRoom, objectOf, type FileReads, type Files } from './db.ts'
import { openJson } from './json.ts'

/** The largest model a project takes: a hosted Studio's largest call (plans.ts), and Cloudflare, before it, ends at 100. */
export const MODEL_LIMIT = 90e6
/** The largest description in it. Pictures and shapes stand behind it; the largest here has half a megabyte. */
const HEAD_LIMIT = 16e6

/** Refuses what is no GLB or VRM with everything in it. `read` gives a part of the file, which has `size` bytes; the answer
 *  is its JSON. */
export async function checkGlb(size: number, read: (start: number, length: number) => Buffer | Promise<Buffer>): Promise<Record<string, any>> {
  ensure(size <= MODEL_LIMIT, 'BODY_LIMIT')
  ensure(size > 20, 'INVALID_GLB')
  const head = await read(0, 20)
  const json = head.readUInt32LE(12)
  ensure(
    head.toString('ascii', 0, 4) === 'glTF' && head.readUInt32LE(4) === 2 && head.readUInt32LE(8) === size && head.toString('ascii', 16, 20) === 'JSON' && json <= size - 20,
    'INVALID_GLB',
  )
  ensure(json <= HEAD_LIMIT, 'JSON_LIMIT')
  const doc = openJson(await read(20, json)) as Record<string, any> | null
  ensure(doc?.asset?.version === '2.0' && Array.isArray(doc.scenes), 'INVALID_GLB')
  for (const group of [doc.buffers, doc.images]) ensure(group === undefined || (Array.isArray(group) && group.every((e) => !e?.uri)), 'EXTERNAL_URI')
  return doc
}

/** What is asked of a file on its way in. */
export interface Asked {
  most: number
  /** How large the caller says it is. One that says too much is told so before it has sent everything. */
  length?: string
  /** What it was said to be before it came. Another one is not kept. */
  expected?: { hash: string; bytes: number }
  /** Refuses one that is not what it should be, before it is kept. */
  check(size: number, read: (start: number, length: number) => Promise<Buffer>): Promise<unknown>
  /** The name it is kept under. */
  to(hash: string): string
}
export async function takeFile(files: Files, body: AsyncIterable<Buffer>, { most, length, expected, check, to }: Asked) {
  ensure(!(Number(length) > most), 'BODY_LIMIT')
  ensure(!expected || length === undefined || Number(length) === expected.bytes, 'DELIVERY_FILE')
  await ensureRoom({ files })
  const dir = await mkdtemp(join(tmpdir(), 'aaa-upload-'))
  try {
    const path = join(dir, 'model'), sum = createHash('sha256')
    const file = await open(path, 'wx+', 0o600)
    let bytes = 0
    try {
      for await (const part of body) {
        ensure((bytes += part.length) <= most, 'BODY_LIMIT')
        ensure(!expected || bytes <= expected.bytes, 'DELIVERY_FILE')
        sum.update(part)
        await file.appendFile(part)
      }
      const hash = sum.digest('hex')
      ensure(!expected || (hash === expected.hash && bytes === expected.bytes), 'DELIVERY_FILE')
      await check(bytes, async (start, length) => (await file.read(Buffer.alloc(length), 0, length, start)).buffer)
      await files.take(to(hash), path, hash)
      return { hash, bytes }
    } finally {
      await file.close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
export const takeModel = (files: Files, project: string, body: AsyncIterable<Buffer>, length?: string) =>
  takeFile(files, body, { most: MODEL_LIMIT, length, check: checkGlb, to: (hash) => objectOf(project, hash) })

const PART = 4 * 1024 ** 2
/** A file of the store, a part at a time; other work goes on between two parts. A damaged one breaks off before its last. */
export async function* kept(files: FileReads, name: string, f: { hash: string; bytes: number }): AsyncGenerator<Buffer> {
  const sum = createHash('sha256')
  for (let at = 0; at < f.bytes; await others()) {
    const part = await files.part(name, at, Math.min(PART, f.bytes - at))
    sum.update(part)
    at += part.length
    ensure(part.length && (at < f.bytes || sum.digest('hex') === f.hash), 'CHECKSUM_FAILED')
    yield part
  }
}
