import { AsyncLocalStorage } from 'node:async_hooks'
import type { Connect, Plugin } from 'vite'
import type { Project } from '../packages/project-api'
import { fromStudio } from './vite-local-guard'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// Keep the project attached across awaited file reads, concurrent tabs and job callbacks.
const scope = new AsyncLocalStorage<{ id: string; legacy: boolean }>()
export function toolProject() {
  const value = scope.getStore()
  if (!value) throw Error('No project selected')
  return value
}

export function projectScope(packs: Project[]): Plugin {
  const legacy = packs.find((p) => p.legacy)
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const m = /^\/__studio\/(?:projects\/([^/]+)\/)?(notes|vfx|assets|qa)(?=[/?]|$)/.exec(req.url ?? '')
    if (!m) return next()
    if (!fromStudio(req)) {
      res.statusCode = 403
      res.end()
      return
    }
    const id = m[1] ?? legacy?.id
    let known = !!id && packs.some((p) => p.id === id)
    if (id && !known && m[2] === 'notes' && /^local-[a-f0-9-]{36}$/.test(id)) {
      try {
        const lib = await import(pathToFileURL(resolve('apps/api/projects.ts')).href)
        known = lib.listProjects().some((p: Project) => p.id === id)
      } catch (e) {
        return next(e)
      }
    }
    if (!id || !known) {
      res.statusCode = 404
      res.end()
      return
    }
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
