// The character workshop's routes on the Studio Vite server (dev and preview).
// Since round A2 (docs/planning/charakuru.md section 3.2) the avatar engine (apps/api/avatar, the Charakuru kit 2.0.0
// brought into the repo) answers per project, from the project's store in AAA_HOME, and no longer takes /api:
//   ANY  /studio-api/v1/projects/<project>/avatars[/...]   the engine's routes (apps/api/avatar/studio.mjs lists them);
//                                                          forwarded to the local API when that holds the Store
// The old workshop (apps/studio/vrm/, until A9) uses the same routes for its open project, plus:
//   GET  /__vrm/status[?project=<p>]  {ready, kit, data}  (kit: the engine root, this repo; data: the project's store)
//   GET  /__vrm/walk.vrma             the walk motion (packages/avatar/assets, the test drive's Đi bộ)
//   GET  /__vrm/brand/<file>          the kit logo, Tripo marks and Nano's picture, read from the reference kit folder
//                                     when one is configured, 404 otherwise (kit branding is not in the repo; A9 drops it)
// Only the Studio's own page or a tool on this machine is served (vite-local-guard.ts); a write must carry X-Studio: 1.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { charakuruConfig } from './studio/charakuru-config.mjs'
import { fromStudio } from './vite-local-guard'

type Avatars = {
  AVATAR_ROUTE: RegExp
  avatarRoot: (project: string) => string
  serveStudio: (req: IncomingMessage, res: ServerResponse, o: { project: string; rest?: string; search?: string }) => Promise<void>
}

const ROOT = resolve(import.meta.dirname, '..')
const ROUTE = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars(?:[/?#]|$)/
let avatars: Promise<Avatars> | null = null

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

// Imported at run time by file URL, so Vite does not bundle the engine into its config; Node runs apps/api's .ts itself.
function avatarsOf() {
  avatars ??= import(pathToFileURL(resolve(ROOT, 'apps', 'api', 'avatar', 'studio.mjs')).href) as Promise<Avatars>
  return avatars
}

// The kit's brand files the old workshop shows (only these names: no path from the request reaches the disk).
const BRAND: Record<string, string> = { 'logo.svg': 'image/svg+xml', 'tripo-light.png': 'image/png', 'tripo-dark.png': 'image/png', 'nano-avatar.jpg': 'image/jpeg' }

const sendBytes = (res: ServerResponse, file: string, type: string, cache: string) => {
  const bytes = readFileSync(file)
  res.statusCode = 200
  res.setHeader('Content-Type', type)
  res.setHeader('Content-Length', bytes.length)
  res.setHeader('Cache-Control', cache)
  res.end(bytes)
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const raw = req.url ?? ''
  const path = raw.split('?')[0]
  const avatar = ROUTE.test(raw)
  if (!avatar && !path.startsWith('/__vrm/')) return next()
  const write = req.method !== 'GET' && req.method !== 'HEAD'
  if (!fromStudio(req) || (avatar && write && req.headers['x-studio'] !== '1'))
    return send(res, 403, { error: { code: 'forbidden', message: 'local only' } })
  try {
    const engine = charakuruConfig().kit
    if (avatar) {
      if (!engine) return send(res, 503, { error: { code: 'internal', message: 'Không thấy bộ máy nhân vật trong repo (apps/api/avatar).' } })
      const a = await avatarsOf()
      const [, project, rest = '', search = ''] = a.AVATAR_ROUTE.exec(raw) ?? []
      if (!project) return send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
      return await a.serveStudio(req, res, { project, rest, search })
    }
    if (write) return send(res, 405, { error: { code: 'method_not_allowed', message: 'GET only' } })
    if (path === '/__vrm/status') {
      const project = new URL(raw, 'http://localhost').searchParams.get('project') || 'studio-demo'
      const data = engine ? (await avatarsOf()).avatarRoot(project) : ''
      return send(res, 200, { ready: !!engine, kit: engine, data })
    }
    if (path === '/__vrm/walk.vrma' && engine) {
      const file = resolve(engine, 'packages', 'avatar', 'assets', 'elyth-base-walk.vrma')
      if (!existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Thiếu chuyển động đi bộ (packages/avatar/assets).' } })
      return sendBytes(res, file, 'model/gltf-binary', 'no-cache')
    }
    if (path.startsWith('/__vrm/brand/')) {
      const name = path.slice('/__vrm/brand/'.length)
      const type = BRAND[name]
      const kit = charakuruConfig().reference
      const file = kit ? resolve(kit, 'public', 'brand', name) : ''
      if (!type || !file || !existsSync(file)) return send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
      return sendBytes(res, file, type, 'max-age=3600')
    }
    send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
  } catch (err) {
    if (!res.headersSent) send(res, 500, { error: { code: 'internal', message: err instanceof Error ? err.message : String(err) } })
  }
}

export function studioVrm(): Plugin {
  const use = (server: { middlewares: { use: (f: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => void handle(req, res, next))
  }
  return { name: 'studio-vrm', configureServer: use, configurePreviewServer: use }
}
