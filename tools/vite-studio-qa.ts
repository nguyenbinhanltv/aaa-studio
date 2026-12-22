// Studio v2 A5: the Studio's QA pictures and bundles on the local Vite server (dev and preview). The page posts a PNG
// (a "P" shot, a frame of a fixed-step run) or a QA bundle's JSON; it is written under work/<project id>/qa/<date>/ and
// nowhere else (STUDIO_QA_DIR moves that folder, for the tests). Only this machine's own Studio page is served
// (tools/vite-local-guard.ts); a build on a static host has no such route, and the page downloads the files instead.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { fromStudio } from './vite-local-guard'

const LIMIT = 64 * 1024 * 1024
/** <date>/<name>.png or .json: one folder a day, plain names, no way up. */
const NAME = /^(\d{4}-\d{2}-\d{2})\/([a-z0-9][a-z0-9_-]{0,160})\.(png|json)$/
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** The folder the files go to. */
import { toolProject } from './project-scope'
const qaDir = () => {
  const {id,legacy} = toolProject()
  return resolve((legacy && process.env.STUDIO_QA_DIR) || 'work/'+id+'/qa')
}

function body(req: IncomingMessage): Promise<Buffer> {
  return new Promise((done, fail) => {
    let size = 0
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > LIMIT) {
        fail(new Error('too large'))
        req.destroy()
      } else parts.push(c)
    })
    req.on('end', () => done(Buffer.concat(parts)))
    req.on('error', fail)
  })
}

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? '', 'http://local')
  if (url.pathname !== '/__studio/qa' && !url.pathname.startsWith('/__studio/qa/')) return next()
  // This machine's Studio page only: same origin, and a POST with the X-Studio header (no other site can send it
  // without a preflight this server never answers).
  if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
  try {
    if (url.pathname === '/__studio/qa' && req.method === 'GET') return send(res, 200, { ok: true })
    if (url.pathname !== '/__studio/qa/file') return send(res, 404, { error: 'no such route' })
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
    if (req.headers['x-studio'] !== '1') return send(res, 403, { error: 'X-Studio header missing' })
    const m = NAME.exec(url.searchParams.get('name') ?? '')
    if (!m) return send(res, 400, { error: 'bad name' })
    const data = await body(req)
    if (m[3] === 'png' && !data.subarray(0, 8).equals(PNG)) return send(res, 400, { error: 'not a PNG' })
    if (m[3] === 'json') JSON.parse(data.toString('utf-8'))
    const dir = resolve(qaDir(), m[1])
    mkdirSync(dir, { recursive: true })
    const file = resolve(dir, `${m[2]}.${m[3]}`)
    writeFileSync(file, data)
    send(res, 200, { file: relative(process.cwd(), file).replace(/\\/g, '/'), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') })
  } catch (e) {
    send(res, 500, { error: String(e) })
  }
}

export function studioQa(): Plugin {
  return {
    name: 'studio-qa',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}
