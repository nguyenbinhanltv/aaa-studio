// Native VRM workshop on the Studio Vite server (dev and preview).
// Mounts the Charakuru kit's JSON API at /api and /__vrm/api, so the Studio UI
// and the kit's agent-session talk to the same character store. The kit folder
// stays outside this repo; the public build carries none of this.
//   GET  /__vrm/status   {ready, kit, data}
//   GET  /api/app        kit identity (agent-session)
//   GET  /__vrm/walk.vrma  the kit's walk motion (the test drive's Đi bộ)
//   GET  /__vrm/brand/<file>  the kit's logo, Tripo marks and Nano's picture (public/brand), shown as in the kit
// Only requests from this machine are served.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { charakuruConfig } from './studio/charakuru-config.mjs'
import { fromStudio } from './vite-local-guard'

type Handler = (req: IncomingMessage, res: ServerResponse, pathname: string) => Promise<boolean> | boolean

type Engine = {
  kit: string
  data: string
  handlers: Handler[]
}

let engine: Promise<Engine | null> | null = null

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

function kitUrl(kit: string, file: string) {
  return pathToFileURL(resolve(kit, file)).href
}

async function load(): Promise<Engine | null> {
  const c = charakuruConfig()
  if (!c.kit || !existsSync(resolve(c.kit, 'server.mjs'))) return null
  if (c.data) process.env.CHARAKURU_DATA_DIR = c.data
  const [{ createSettingsHandler }, { createCharactersHandler }, { createEarlyHandler }, { createLateHandler }, { createRequestsHandler }] =
    await Promise.all([
      import(kitUrl(c.kit, 'server-settings.mjs')),
      import(kitUrl(c.kit, 'server-characters.mjs')),
      import(kitUrl(c.kit, 'server-early.mjs')),
      import(kitUrl(c.kit, 'server-late.mjs')),
      import(kitUrl(c.kit, 'server-requests.mjs')),
    ])
  const root = c.data
  return {
    kit: c.kit,
    data: root,
    handlers: [
      createSettingsHandler({ root }),
      createEarlyHandler({ root }),
      createLateHandler({ root }),
      createRequestsHandler({ root, kit: c.kit, port: c.port, version: '2.0.0' }),
      createCharactersHandler({ root }),
    ],
  }
}

function engineOf() {
  engine ??= load()
  return engine
}

// The kit's brand files the workshop shows (only these names: no path from the request reaches the disk).
const BRAND: Record<string, string> = { 'logo.svg': 'image/svg+xml', 'tripo-light.png': 'image/png', 'tripo-dark.png': 'image/png', 'nano-avatar.jpg': 'image/jpeg' }

function apiPath(url: string) {
  const path = url.split('?')[0]
  if (path === '/__vrm/status') return { kind: 'status' as const, path, search: '' }
  if (path === '/__vrm/walk.vrma') return { kind: 'walk' as const, path, search: '' }
  if (path.startsWith('/__vrm/brand/')) return { kind: 'brand' as const, path: path.slice('/__vrm/brand/'.length), search: '' }
  if (path.startsWith('/__vrm/api/')) return { kind: 'api' as const, path: '/api/' + path.slice('/__vrm/api/'.length), search: url.slice(path.length) }
  if (path === '/api' || path.startsWith('/api/')) return { kind: 'api' as const, path, search: url.slice(path.length) }
  return null
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const raw = req.url ?? ''
  const route = apiPath(raw)
  if (!route) return next()
  if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
  try {
    const e = await engineOf()
    if (route.kind === 'status') {
      const c = charakuruConfig()
      return send(res, 200, { ready: !!e, kit: e?.kit ?? c.kit, data: e?.data ?? c.data })
    }
    if (route.kind === 'walk' && e) {
      const file = resolve(e.kit, 'public', 'elyth_base_walk_v1.vrma')
      if (!existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Kit không có chuyển động đi bộ.' } })
      const bytes = readFileSync(file)
      res.statusCode = 200
      res.setHeader('Content-Type', 'model/gltf-binary')
      res.setHeader('Content-Length', bytes.length)
      res.setHeader('Cache-Control', 'no-cache')
      return res.end(bytes)
    }
    if (route.kind === 'brand' && e) {
      const type = BRAND[route.path]
      const file = resolve(e.kit, 'public', 'brand', route.path)
      if (!type || !existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
      const bytes = readFileSync(file)
      res.statusCode = 200
      res.setHeader('Content-Type', type)
      res.setHeader('Content-Length', bytes.length)
      res.setHeader('Cache-Control', 'max-age=3600')
      return res.end(bytes)
    }
    if (!e) return send(res, 503, { error: { code: 'unconfigured', message: 'Chưa thấy kit Charakuru trên máy này.' } })
    req.url = route.path + route.search
    for (const handler of e.handlers) {
      if (await handler(req, res, route.path)) return
    }
    send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
  } catch (err) {
    if (!res.headersSent) send(res, 500, { error: err instanceof Error ? err.message : String(err) })
  }
}

export function studioVrm(): Plugin {
  const use = (server: { middlewares: { use: (f: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => void handle(req, res, next))
  }
  return { name: 'studio-vrm', configureServer: use, configurePreviewServer: use }
}
