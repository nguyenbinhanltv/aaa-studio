// Xưởng nhân vật's routes on the Studio Vite server (dev and preview).
// The avatar engine (apps/api/avatar, the Charakuru kit 2.0.0 brought into the repo in round A1) answers per project,
// from the project's store in AAA_HOME (round A2, docs/planning/charakuru.md section 3.2):
//   ANY  /studio-api/v1/projects/<project>/avatars[/...]   the engine's routes (apps/api/avatar/studio.mjs lists them);
//                                                          forwarded to the local API when that holds the Store
// Only the Studio's own page or a tool on this machine is served (vite-local-guard.ts); a write must carry X-Studio: 1.
// Which projects: the one registry's decision (apps/api/registry.ts), the same as the editor and tool routes.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { fromStudio } from './vite-local-guard'
import type { StudioRegistry } from './project-packages'

type Avatars = {
  AVATAR_ROUTE: RegExp
  serveStudio: (req: IncomingMessage, res: ServerResponse, o: { project: string; rest?: string; search?: string }) => Promise<void>
}

const ROUTE = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars(?:[/?#]|$)/
let avatars: Promise<Avatars> | null = null

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

// Imported at run time by file URL from the folder the server runs in (the repo's root, or the hosted server's), so Vite
// does not bundle the engine into its config; Node runs apps/api's .ts itself.
function avatarsOf() {
  avatars ??= import(pathToFileURL(resolve('apps/api/avatar/studio.mjs')).href) as Promise<Avatars>
  return avatars
}

async function handle(registry: StudioRegistry, req: IncomingMessage, res: ServerResponse, next: () => void) {
  const raw = req.url ?? ''
  if (!ROUTE.test(raw)) return next()
  const write = req.method !== 'GET' && req.method !== 'HEAD'
  if (!fromStudio(req) || (write && req.headers['x-studio'] !== '1')) return send(res, 403, { error: { code: 'forbidden', message: 'local only' } })
  try {
    const a = await avatarsOf()
    const [, project, rest = '', search = ''] = a.AVATAR_ROUTE.exec(raw) ?? []
    if (!project) return send(res, 404, { error: { code: 'not_found', message: 'Not found' } })
    const decision = await registry.resolve(project)
    if (decision.status !== 'available') return send(res, decision.http, { error: { code: decision.code.toLowerCase(), message: decision.message } })
    await a.serveStudio(req, res, { project, rest, search })
  } catch (err) {
    if (!res.headersSent) send(res, 500, { error: { code: 'internal', message: err instanceof Error ? err.message : String(err) } })
  }
}

export function studioAvatars(registry: StudioRegistry): Plugin {
  const use = (server: { middlewares: { use: (f: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => void handle(registry, req, res, next))
  }
  return { name: 'studio-avatars', configureServer: use, configurePreviewServer: use }
}
