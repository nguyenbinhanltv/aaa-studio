import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Plugin } from 'vite'
import {
  assertValid,
  describeProjects,
  resolveProject,
  scanPackages,
  type Capability,
  type Context,
  type Package,
  type Resolution,
} from '../apps/api/registry.ts'

// The host discovers trusted source packages at build time, never from a browser path or AAA_HOME. One registry
// (apps/api/registry.ts) decides for Vite, the local API, the avatar routes, MCP, the worker and the command line.
export interface StudioRegistry {
  /** The installed packages this server builds and serves (none on the editor-only server). */
  installed: (Package & { assets?: number })[]
  /** Does any installed package declare this capability? Optional services start only then. */
  uses(capability: Capability): boolean
  /** The registry's decision on one id, with the local projects read when the id is one. */
  resolve(id: unknown): Promise<Resolution>
  /** Every project known here, with its decision. */
  describe(): Promise<Resolution[]>
  /** The local editor projects (apps/api/projects.ts), read from AAA_HOME. */
  locals(): Promise<{ id: string; name: string }[]>
}

/** For the project page's card: how many assets a package's catalogue lists, if it has one. */
const countAssets = (file: string): number | undefined =>
  existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).assets?.length : undefined

/** `editorOnly`: no package is built or opened, and only local projects are (VITE_EDITOR_ONLY=1). A build stops on an
 *  invalid package. `root`: the packages' folder, for a test's fixture; a running Studio always reads projects/. */
export function studioRegistry(editorOnly: boolean, root = 'projects'): StudioRegistry {
  const scan = editorOnly ? { root, packages: [], problems: [] } : assertValid(scanPackages(resolve(root)))
  const locals = async () => {
    const lib = await import(pathToFileURL(resolve('apps/api/projects.ts')).href)
    return lib.listProjects() as Promise<{ id: string; name: string }[]>
  }
  const context = async (needLocals: boolean): Promise<Context> => {
    const rows = needLocals ? await locals() : []
    return { scan, locals: () => rows, env: process.env, listed: !editorOnly }
  }
  return {
    installed: scan.packages.map((p) => ({ ...p, assets: countAssets(join(scan.root, p.id, 'catalog/assets.json')) })),
    uses: (capability) => scan.packages.some((p) => p.capabilities.includes(capability)),
    resolve: async (id) => resolveProject(id, await context(typeof id === 'string' && id.startsWith('local-'))),
    describe: async () => describeProjects(await context(true)),
    locals,
  }
}

/** The Studio's icon (docs/planning/logo.md), for every page of a project: the tab's, and a phone's home screen. */
const ICONS =
  '<link rel="icon" type="image/svg+xml" href="/apps/studio/brand/icon.svg"><link rel="apple-touch-icon" href="/apps/studio/brand/touch.png">'

/** The page the Studio supplies to a package without one of its own: nothing but the Studio's entry, which the
 *  transform below turns into the Studio's boot script. The Studio builds its frame itself. */
export const studioPage = (p: Package) =>
  `<!doctype html>\n<html lang="vi">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width,initial-scale=1" />\n    <title>${p.name.replace(/[<>&"]/g, '')} · Studio</title>\n  </head>\n  <body>\n    <!-- studio entry -->\n  </body>\n</html>\n`

/** `front`: the URL of the page a package brings for `/`; the Studio gives it its colours and its theme button. */
export function projectPackages(installed: Package[], front?: string): Plugin[] {
  let root = process.cwd()
  const pageless = installed.filter((p) => !p.ownPage)
  /** The package whose generated page this module id or URL path names. */
  const generated = (id: string) => {
    const path = id.split('?')[0].replaceAll('\\', '/')
    return pageless.find(
      (p) =>
        path === p.entry ||
        path === p.entry.slice(1) ||
        path === p.entry.replace(/index\.html$/, '') ||
        path.toLowerCase() === resolve(root, p.entry.slice(1)).replaceAll('\\', '/').toLowerCase(),
    )
  }
  const registry = installed
    .map(
      ({ id }) =>
        JSON.stringify(id) + ':()=>import("/projects/' + id + '/studio/index.ts").then(m=>m.integration)',
    )
    .join(',')
  const packages: Plugin = {
    name: 'studio-packages',
    enforce: 'pre',
    configResolved(c) {
      root = c.root
    },
    // A package without a page: the build's input at /projects/<id>/index.html, generated.
    resolveId(id) {
      const p = generated(id)
      if (p && !existsSync(resolve(root, p.entry.slice(1)))) return resolve(root, p.entry.slice(1)).replaceAll('\\', '/')
    },
    load(id) {
      const p = generated(id)
      if (p && !existsSync(id)) return studioPage(p)
    },
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/apps/studio/project/installed.ts'))
        return code.replace('/* package loaders */', registry)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(page, ctx) {
        // In the head: a browser that reads the page's body before it knows the icon asks for /favicon.ico.
        const html = page.replace('</head>', ICONS + '</head>')
        if (front && ctx.filename.replaceAll('\\', '/').endsWith(front))
          return html.replace(
            '<!-- studio front -->',
            '<link rel="stylesheet" href="/apps/studio/styles/tokens.css"><script type="module" src="/apps/studio/ui/page-theme.ts"></script>',
          )
        if (installed.some((p) => ctx.filename.replaceAll('\\', '/').endsWith(p.entry)))
          return html.replace(
            '<!-- studio entry -->',
            '<script type="module" src="/apps/studio/boot.ts"></script>',
          )
        return page
      },
    },
  }
  // The dev server's answer for a generated page. Not "pre", so it runs after the route plugin has mapped
  // /?project=<id> and /studio?project=<id> to the package's URL (vite.config.ts studioRoute).
  const page: Plugin = {
    name: 'studio-packages-page',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const p = generated(req.url ?? '')
        if (!p || req.method !== 'GET') return next()
        try {
          const html = await server.transformIndexHtml(p.entry, studioPage(p), req.originalUrl)
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(html)
        } catch (e) {
          next(e)
        }
      })
    },
  }
  return [packages, page]
}
