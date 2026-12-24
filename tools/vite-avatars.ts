// Xưởng nhân vật's routes on the Studio Vite server (dev and preview).
// The avatar engine (apps/api/avatar, the Charakuru kit 2.0.0 brought into the repo in round A1) answers per project,
// from the project's store in AAA_HOME (round A2, docs/planning/charakuru.md section 3.2):
//   ANY  /studio-api/v1/projects/<project>/avatars[/...]   the engine's routes (apps/api/avatar/studio.mjs lists them);
//                                                          forwarded to the local API when that holds the Store
// Only the Studio's own page or a tool on this machine is served (vite-local-guard.ts); a write must carry X-Studio: 1.
// Which projects: the one registry's decision (apps/api/registry.ts), the same as the editor and tool routes.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { workshopRefusal } from '../apps/api/faults.ts'
import type { HomeOf } from '../apps/api/home.ts'
import { thisComputer } from './vite-home'
import { fromStudio } from './vite-local-guard'
import type { StudioRegistry } from './project-packages'

const ROUTE = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars(?:[/?#]|$)/
/** [, project, rest, search] of such an address. */
const PARTS = /^\/studio-api\/v1\/projects\/([^/?#]+)\/avatars(\/[^?#]*)?(\?[^#]*)?$/

const refuse = (res: ServerResponse, code: string, said?: string) => {
  const { status, message, hint } = workshopRefusal(code)!
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ error: { code, message: said ?? message, hint } }))
}

async function handle(registry: StudioRegistry, homeOf: HomeOf, req: IncomingMessage, res: ServerResponse, next: () => void) {
  const raw = req.url ?? ''
  if (!ROUTE.test(raw)) return next()
  const write = req.method !== 'GET' && req.method !== 'HEAD'
  if (!fromStudio(req) || (write && req.headers['x-studio'] !== '1')) return refuse(res, 'forbidden')
  try {
    const [, project, rest = '', search = ''] = PARTS.exec(raw) ?? []
    if (!project) return refuse(res, 'not_found')
    const home = homeOf(req)
    const decision = await registry.resolve(project, home)
    if (decision.status !== 'available') return refuse(res, decision.code.toLowerCase(), decision.message)
    await home.workshop(req, res, { project, rest, search })
  } catch (err) {
    if (!res.headersSent) refuse(res, 'internal', err instanceof Error ? err.message : String(err))
  }
}

export function studioAvatars(registry: StudioRegistry, homeOf: HomeOf = thisComputer): Plugin {
  const use = (server: { middlewares: { use: (f: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => void handle(registry, homeOf, req, res, next))
  }
  return { name: 'studio-avatars', configureServer: use, configurePreviewServer: use }
}
