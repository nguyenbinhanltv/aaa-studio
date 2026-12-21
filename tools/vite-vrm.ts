// Native VRM workshop on the Studio Vite server (dev and preview).
// Mounts the avatar engine's JSON API (apps/api/avatar, the Charakuru kit 2.0.0 brought into the repo)
// at /api and /__vrm/api, so the Studio UI and pipelines/avatar/agent-session.mjs talk to the same
// character store. Nothing is read from the kit folder on drive D; the public build carries none of this.
//   GET  /__vrm/status   {ready, kit, data}  (kit: the engine root, which is this repo)
//   GET  /api/app        engine identity (agent-session)
//   GET  /__vrm/walk.vrma  the walk motion (packages/avatar/assets, the test drive's Đi bộ)
//   GET  /__vrm/brand/<file>  the old workshop's kit logo, Tripo marks and Nano's picture, read from the reference kit
//                             folder when one is configured, 404 otherwise (kit branding is not in the repo; A3/A9 drop it)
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

// The engine modules are imported at run time by file URL, so Vite does not bundle them into its config.
function kitUrl(kit: string, file: string) {
  return pathToFileURL(resolve(kit, 'apps', 'api', 'avatar', file)).href
}

async function load(): Promise<Engine | null> {
  const c = charakuruConfig()
  if (!c.kit) return null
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

// The kit's brand files the old workshop shows (only these names: no path from the request reaches the disk).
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
      const file = resolve(e.kit, 'packages', 'avatar', 'assets', 'elyth-base-walk.vrma')
      if (!existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Thiếu chuyển động đi bộ (packages/avatar/assets).' } })
      const bytes = readFileSync(file)
      res.statusCode = 200
      res.setHeader('Content-Type', 'model/gltf-binary')
      res.setHeader('Content-Length', bytes.length)
      res.setHeader('Cache-Control', 'no-cache')
      return res.end(bytes)
    }
    if (route.kind === 'brand') {
      const type = BRAND[route.path]
      const kit = charakuruConfig().reference
      const file = kit ? resolve(kit, 'public', 'brand', route.path) : ''
      if (!type || !file || !existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
      const bytes = readFileSync(file)
      res.statusCode = 200
      res.setHeader('Content-Type', type)
      res.setHeader('Content-Length', bytes.length)
      res.setHeader('Cache-Control', 'max-age=3600')
      return res.end(bytes)
    }
    if (!e) return send(res, 503, { error: { code: 'unconfigured', message: 'Không thấy bộ máy nhân vật trong repo (apps/api/avatar).' } })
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
