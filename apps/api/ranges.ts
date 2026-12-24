// An answer that is a file: whole, or the one part of it that is asked for, as browsers ask for a film or a large model.
// Nothing but Node: the Vite configuration bundles this file.
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { KeptFile } from './home.ts'

const PART = 4 * 1024 ** 2

/** The part that is asked for: null for the whole file, 'none' when it ends before that part begins. */
export function rangeOf(headers: IncomingMessage['headers'], size: number, etag: string): { from: number; to: number } | 'none' | null {
  const range = /^bytes=(\d*)-(\d*)$/.exec(headers.range ?? '')
  if (!range || (!range[1] && !range[2]) || (headers['if-range'] && headers['if-range'] !== etag)) return null
  const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
  const to = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  return from > to ? 'none' : { from, to }
}

/** Send a file kept by its content, a part at a time, so that a large one takes no memory. The whole file is checked against
 *  its SHA-256 on the way: a damaged one breaks off before its last part, and the reader sees that it did not arrive. */
export async function sendKept(req: IncomingMessage, res: ServerResponse, { files, name, hash, bytes }: KeptFile, type: string) {
  const etag = `"${hash}"`
  res.setHeader('ETag', etag)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Cache-Control', 'private, no-cache')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.headers['if-none-match'] === etag) return void res.writeHead(304).end()
  const range = rangeOf(req.headers, bytes, etag)
  if (range === 'none') return void res.writeHead(416, { 'Content-Range': `bytes */${bytes}` }).end()
  const { from, to } = range ?? { from: 0, to: bytes - 1 }
  // The first part before the headers: a file that is not there is a refusal in words.
  const read = (at: number) => files.part(name, at, Math.min(PART, to - at + 1))
  let part = req.method === 'HEAD' ? undefined : await read(from)
  res.writeHead(range ? 206 : 200, { 'Content-Type': type, 'Content-Length': to - from + 1, ...(range && { 'Content-Range': `bytes ${from}-${to}/${bytes}` }) })
  if (!part) return void res.end()
  const sum = createHash('sha256')
  for (let at = from; ; part = await read(at)) {
    sum.update(part)
    at += part.length
    const last = at > to
    if (!part.length || (last && !range && sum.digest('hex') !== hash)) {
      console.error(`CHECKSUM_FAILED: ${name}`)
      return void res.destroy()
    }
    if (last) return void res.end(part)
    if (!res.write(part)) {
      const heard = new AbortController() // whichever comes first, neither goes on listening
      await Promise.race(['drain', 'close'].map((what) => once(res, what, heard))).finally(() => heard.abort())
    }
    if (res.destroyed) return // its reader left
  }
}
