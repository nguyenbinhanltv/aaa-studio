// The files of a build, answered by a plain HTTP server. The list is read once, when the server starts: an address that
// is not in it is not a file, so no path can climb out of the folder.
import { createHash } from 'node:crypto'
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, relative } from 'node:path'

export interface Served {
  path: string
  /** What to send when it is not the file as it lies on the disk. */
  body?: Buffer
  size: number
  etag: string
  type: string
  /** Its name changes with its content (Vite's -XXXXXXXX), so a browser may keep it for good. */
  fixed: boolean
}
export type Files = Map<string, Served>

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  // Read by the page itself (DecompressionStream): never named as an encoding, or the browser would unpack it first.
  '.gz': 'application/gzip',
}

export const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')

export function served(path: string, fixed = false): Served {
  return { path, size: statSync(path).size, etag: `"${sha256(path).slice(0, 32)}"`, type: TYPES[extname(path)] ?? 'application/octet-stream', fixed }
}

/** An answer made here, not a file. */
export function made(text: string, type: string): Served {
  const body = Buffer.from(text)
  return { path: '', body, size: body.length, etag: `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`, type, fixed: false }
}

/** Every file under `root` by its address. `hashed`: the folder Vite writes named-by-content files to. */
export function filesOf(root: string, hashed: string): Files {
  const files: Files = new Map()
  for (const e of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue
    const path = join(e.parentPath, e.name)
    const at = '/' + relative(root, path).replaceAll('\\', '/')
    files.set(at, served(path, new RegExp(`^/${hashed}/[^/]+-[\\w-]{8}\\.[a-z0-9]+$`).test(at)))
  }
  return files
}

/** `kept`: who may keep a copy. `private` is the reader's browser alone, never a cache on the way; `no-store` nobody. */
export function send(req: IncomingMessage, res: ServerResponse, file: Served, kept: 'public' | 'private' | 'no-store') {
  res.setHeader('Content-Type', file.type)
  res.setHeader('ETag', file.etag)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Cache-Control', kept === 'no-store' ? kept : kept + (file.fixed ? ', max-age=31536000, immutable' : ', no-cache'))
  if (req.headers['if-none-match'] === file.etag) return void res.writeHead(304).end()
  let from = 0,
    to = file.size - 1
  // One range, as browsers ask for a film or a sound; anything else gets the whole file.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  const same = !req.headers['if-range'] || req.headers['if-range'] === file.etag
  if (range && (range[1] || range[2]) && same) {
    if (range[1]) {
      from = Number(range[1])
      if (range[2]) to = Math.min(to, Number(range[2]))
    } else from = Math.max(0, file.size - Number(range[2]))
    if (from > to) return void res.writeHead(416, { 'Content-Range': `bytes */${file.size}` }).end()
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${from}-${to}/${file.size}`)
  }
  res.setHeader('Content-Length', to - from + 1)
  if (req.method === 'HEAD' || !file.size) return void res.end()
  if (file.body) return void res.end(file.body.subarray(from, to + 1))
  createReadStream(file.path, { start: from, end: to })
    .on('error', () => res.destroy())
    .pipe(res)
}
