// The videos and pictures kept with the clips of a project, for the Studio on this computer alone (apps/api/references.ts):
// dev and preview. A hosted Studio does not carry this file, so none can come to it.
//   GET  /__studio/projects/<id>/references            what each clip has
//   POST /__studio/projects/<id>/references            keep one with a clip, or take it away
//   POST /__studio/projects/<id>/references/file       a file as it is; the call that keeps it names it
//   GET  /__studio/projects/<id>/references/<sha256>.<kind>   the file, whole or a part (apps/api/reference-kinds.ts)
import type { ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'
import { failureOf, refusalOf, type Code } from '../apps/api/faults.ts'
import { openJson } from '../apps/api/json.ts'
import { sendKept } from '../apps/api/ranges.ts'
import { KEPT, KINDS, type Kind } from '../apps/api/reference-kinds.ts'
import type { StudioRegistry } from './project-packages'
import { api, thisComputer } from './vite-home'
import { fromStudio } from './vite-local-guard'

const ADDRESS = new RegExp(`^/__studio/projects/([^/]+)/references(?:/(file|${KEPT}))?$`)
export function studioReferences(registry: StudioRegistry): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const match = ADDRESS.exec((req.url ?? '').split('?')[0])
    if (!match) return next()
    const [, project, what] = match
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    const fail = (code: Code, message = refusalOf(code).message) => {
      const { status, hint } = refusalOf(code)
      res.statusCode = status
      res.end(JSON.stringify({ code, message, hint }))
    }
    const kept = what !== undefined && what !== 'file'
    // The page's <video> and <img> send no header of their own; they only read.
    if (!fromStudio(req) || (req.headers['x-studio'] !== '1' && !kept)) return fail('FORBIDDEN')
    if (what === 'file' ? req.method !== 'POST' : kept ? req.method !== 'GET' : req.method !== 'GET' && req.method !== 'POST') return fail('BAD_METHOD')
    try {
      const decision = await registry.resolve(project, thisComputer())
      if (decision.status !== 'available') return fail(decision.code as Code, decision.message)
      if (!decision.editable) return fail('NOT_EDITABLE')
      const { references, changeReference, takeReference, referenceFile } = await api('references.ts')
      const files = await thisComputer().files()
      if (kept) return await sendKept(req, res as ServerResponse, await referenceFile(files, project, what), KINDS[what.split('.')[1] as Kind])
      let answer
      if (what === 'file') answer = await takeReference(files, project, req, req.headers['content-length'])
      else if (req.method === 'GET') answer = await references(files, project)
      else {
        if (req.headers['content-type'] !== 'application/json') return fail('BAD_TYPE')
        const parts: Buffer[] = []
        let size = 0
        for await (const part of req) {
          if ((size += part.length) > 64 * 1024) return fail('BODY_LIMIT')
          parts.push(part)
        }
        answer = await changeReference(files, project, openJson(Buffer.concat(parts)))
      }
      res.end(JSON.stringify(answer))
    } catch (err) {
      if (res.headersSent) return void res.destroy()
      const f = failureOf(err)
      fail(f?.code ?? 'STORE_UNAVAILABLE', f?.message)
    }
  }
  return {
    name: 'studio-references',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
