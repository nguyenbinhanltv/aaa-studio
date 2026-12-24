import { AsyncLocalStorage } from 'node:async_hooks'
import type { Connect, Plugin } from 'vite'
import { refusalOf, type Code } from '../apps/api/faults.ts'
import type { Capability } from '../apps/api/registry.ts'
import type { StudioRegistry } from './project-packages'
import type { HomeOf } from '../apps/api/home.ts'
import { thisComputer } from './vite-home'
import { fromStudio } from './vite-local-guard'

// Keep the project attached across awaited file reads, concurrent tabs and job callbacks.
const scope = new AsyncLocalStorage<{ id: string; legacy: boolean }>()
export function toolProject() {
  const value = scope.getStore()
  if (!value) throw Error('No project selected')
  return value
}

/** What each tool needs beyond an open project: a Studio working document, or a capability the package declares. */
const NEEDS: Record<string, { editable: true } | { capability: Capability }> = {
  notes: { editable: true },
  qa: { editable: true },
  vfx: { capability: 'vfx-jobs' },
  assets: { capability: 'asset-budgets' },
}

// /__studio/projects/<id>/<tool> is decided by the one registry (apps/api/registry.ts), as the editor and avatar routes
// are. The old /__studio/<tool> without a project still means the legacy package (old links keep working; documented
// in docs/architecture/local.md#projects); with no legacy package it is refused.
export function projectScope(registry: StudioRegistry, homeOf: HomeOf = thisComputer): Plugin {
  const legacy = registry.installed.find((p) => p.legacy)
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const m = /^\/__studio\/(?:projects\/([^/]+)\/)?(notes|vfx|assets|qa)(?=[/?]|$)/.exec(req.url ?? '')
    if (!m) return next()
    const fail = (code: Code, message: string) => {
      const { status, hint } = refusalOf(code)
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ code, message, hint }))
    }
    if (!fromStudio(req)) {
      res.statusCode = 403
      res.end()
      return
    }
    const id = m[1] ?? legacy?.id
    if (!id) return fail('PROJECT_NOT_FOUND', 'No project is chosen.')
    let decision
    try {
      decision = await registry.resolve(id, homeOf(req))
    } catch (e) {
      return next(e)
    }
    if (decision.status !== 'available') return fail(decision.code as Code, decision.message)
    const need = NEEDS[m[2]]
    if ('editable' in need ? !decision.editable : !decision.capabilities.includes(need.capability))
      return fail(
        'CAPABILITY_MISSING',
        'editable' in need
          ? 'The project has data only and no Studio workspace.'
          : `The project does not declare "${need.capability}" in project.json.`,
      )
    req.url = '/__studio/' + m[2] + req.url!.slice(m[0].length)
    scope.run({ id, legacy: id === legacy?.id }, () => next())
  }
  return {
    name: 'studio-project-tools',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}
