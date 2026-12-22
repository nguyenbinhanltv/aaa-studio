// Studio v2 A2: the asset manifest and budgets for the Studio's Character workspace, on the dev server only.
//   GET /__studio/assets          { manifest, budgets }: work/<id>/asset-manifest.json (schema studio-manifest/1) and
//                                 the project catalog’s budgets.json. With no manifest yet, it is written first.
//   GET /__studio/assets?fresh=1  writes the manifest again (node tools/studio/manifest.mjs --quiet) before answering.
// Only the Studio's own page or a tool on this machine is answered (tools/vite-local-guard.ts). Reads only; the one file it
// has written is the manifest under work/<id>/. A build has no server: the Studio then shows the numbers of the scene.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {toolProject} from './project-scope'
import { fromStudio } from './vite-local-guard'

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

export function studioAssets(): Plugin {
  let root = process.cwd()
  const manifest = () => resolve(root, 'work',toolProject().id,'asset-manifest.json')
  function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = req.url ?? ''
    if (!/^\/__studio\/assets(\?|$)/.test(url)) return next()
    if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
    if (req.method !== 'GET') return send(res, 405, {})
    try {
      if (url.includes('fresh=1') || !existsSync(manifest())) {
        // Exit 1 means a budget is broken, which the table shows; the file is written either way.
        spawnSync(process.execPath, [resolve(root, 'tools/studio/manifest.mjs'), '--quiet','--project',toolProject().id,'--out',manifest()], { cwd: root, timeout: 60000 })
      }
      const read = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf-8')) : null)
      send(res, 200, { manifest: read(manifest()), budgets: read(resolve(root,'projects',toolProject().id,'catalog/budgets.json')) })
    } catch (e) {
      send(res, 500, { error: String((e as Error).message ?? e) })
    }
  }
  return {
    name: 'studio-assets',
    apply: 'serve',
    configResolved(c) {
      root = c.root
    },
    configureServer(server) {
      server.middlewares.use(handle)
    },
  }
}
