import { studioRegistry, projectPackages } from './tools/project-packages'
import { projectScope } from './tools/project-scope'
import { opensStudio, pageFor } from './tools/project-route'
import { agentPages, frontPage, robots, sitemap, siteOf } from './tools/front-page'
import { projectEditor } from './tools/vite-project'
import { sourceFile } from './apps/api/registry.ts'
const editorOnly = process.env.VITE_EDITOR_ONLY === '1'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { basename, dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3
import { studioReferences } from './tools/vite-references'
import { vfxVendor } from './tools/vite-vfx-vendor' // Studio v2 V3: the 98 reference effects, dev and preview only
import { vfxThumbs } from './tools/vite-vfx-thumbs' // Studio v2 V4: their thumbnail atlas, preview only
import { studioAvatars } from './tools/vite-avatars' // Xưởng nhân vật: the avatar engine's routes per project
import { studioVfx } from './tools/vite-studio-vfx' // studio-v2 V6
import { studioAssets } from './tools/vite-studio-assets' // Studio v2 A2: asset manifest and budgets, dev only
import { langBoot } from './apps/studio/lang/setting'
import { THEME_BOOT } from './apps/studio/ui/theme'
import { studioWindow } from './tools/vite-studio-window' // The windows of the Studio open to agents, dev and preview only
import { studioQa } from './tools/vite-studio-qa' // Local QA pictures and bundles, dev and preview only

// The site's front page (apps/landing, docs/planning/landing.md), alone: VITE_FRONT_ONLY=1 builds and serves it for a site
// that shows it to everyone while the Studio is behind a login (docs/planning/deploy.md). Its files go to landing/, and
// nothing of the Studio is built with it. AAA_SITE is that site's address, for the page's canonical address, its two
// languages and the sitemap (tools/front-page.ts). In the Studio itself `/` is the project list.
const FRONT = 'apps/landing/page.html'
const frontOnly = process.env.VITE_FRONT_ONLY === '1'
const site = frontOnly ? siteOf(process.env.AAA_SITE) : undefined
const isFront = (file: string) => file.replaceAll('\\', '/').endsWith('/' + FRONT)

// The one project registry (apps/api/registry.ts): which packages are installed and what each declares. Optional
// services start only for a declared capability, never because some package is installed. A broken one is left out and named,
// in the terminal and in the project list; a build stops on it (projectPackages).
const registry = studioRegistry(editorOnly || frontOnly, 'projects', true)
const installed = registry.installed
const entries = Object.fromEntries(installed.map((p) => ['project-' + p.id, p.entry.slice(1)]))
// The dependency scan reads files: a page the Studio supplies (no "entry" in project.json) has none on disk.
const pages = installed.filter((p) => p.ownPage).map((p) => p.entry.slice(1))

const DOCS_SITE = 'https://studio3d.alandev.io.vn'

/** Adds files of LICENSES to the build's page of notices, or makes the page: the fonts of the front page, and in the Studio the
 *  icons and the code of others inside three. Vite writes that page by package (build.license). */
const notices = (page: string, names: string[]): Plugin => ({
  name: 'studio-notices',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const own = bundle[page]
      const parts = names.map((name) => '## LICENSES/' + name + '.txt\n\n' + readFileSync('LICENSES/' + name + '.txt', 'utf8').trim() + '\n')
      const source = [own?.type === 'asset' ? String(own.source).trimEnd() + '\n' : '# Licenses\n', ...parts].join('\n')
      if (own?.type === 'asset') own.source = source
      else this.emitFile({ type: 'asset', fileName: page, source })
    },
  },
})

function studioRoute(): Plugin {
  let outDir = ''
  // The docs are a site of their own (apps/docs): a server here has none, so their address leads to the published ones.
  // `front`: the file of the front page in each language, where this server shows it.
  const rewrite = (front?: { '/': string; '/vi': string }) => (req: { url?: string }, res: ServerResponse, next: () => void) => {
    const url = req.url ?? '/', [path, query = ''] = url.split(/\?(.*)/s)
    if (/^\/docs(?:\/|$)/.test(path)) return void res.writeHead(302, { location: DOCS_SITE + url }).end()
    const page = opensStudio('?' + query) ? undefined : front?.[path as '/']
    req.url = page ?? pageFor(url, { installed, list: '/index.html' }) ?? url
    next()
  }
  // In development a package's own public files answer at the addresses that a build gives them.
  const ownFiles = (req: { url?: string }, _res: ServerResponse, next: () => void) => {
    const path = (req.url ?? '').split('?')[0]
    if (/^\/assets\/[\w./-]+$/.test(path) && !path.includes('..')) {
      const own = installed.map((p) => `projects/${p.id}/public${path}`).find((f) => existsSync(f))
      if (own) req.url = '/' + own
    }
    next()
  }
  return {
    name: 'studio-route',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(rewrite(frontOnly ? { '/': '/' + FRONT, '/vi': '/' + FRONT } : undefined))
      server.middlewares.use(ownFiles)
    },
    // In development the front page answers at `/` and `/vi`, out of its own folder: its relative addresses are written in
    // full. A build writes its own, and is cut into its two languages at the end, when the files of both are in it.
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) =>
        ctx.server && isFront(ctx.filename)
          ? frontPage(html, /^\/vi(?:\?|$)/.test(ctx.originalUrl ?? '') ? 'vi' : 'en').replace(/(\s(?:src|href|poster)=")(?:\.\/)?(?![a-z]+:|[/#"])/g, (_, at) => at + '/' + dirname(FRONT) + '/')
          : html,
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite(frontOnly ? { '/': '/index.html', '/vi': '/vi.html' } : undefined))
    },
    closeBundle() {
      const page = resolve(outDir, 'index.html')
      if (!frontOnly) {
        if (!existsSync(page)) return
        mkdirSync(resolve(outDir, 'studio'), { recursive: true })
        return copyFileSync(page, resolve(outDir, 'studio', 'index.html'))
      }
      const both = resolve(outDir, FRONT)
      if (!existsSync(both)) return // the build stopped with an error
      const html = readFileSync(both, 'utf8')
      writeFileSync(page, frontPage(html, 'en', site))
      writeFileSync(resolve(outDir, 'vi.html'), frontPage(html, 'vi', site))
      rmSync(both)
      for (let dir = dirname(both); dir !== outDir && !readdirSync(dir).length; dir = dirname(dir)) rmdirSync(dir)
      writeFileSync(resolve(outDir, 'robots.txt'), robots(site))
      if (!site) return
      writeFileSync(resolve(outDir, 'sitemap.xml'), sitemap(site))
      // The front page's icon and the look of the site's other plain pages (apps/host/pages.ts), under a name that changes with it.
      const css = readFileSync('apps/studio/styles/tokens.css', 'utf8') + readFileSync('apps/host/pages.css', 'utf8')
      const styles = `/landing/agents-${createHash('sha256').update(css).digest('hex').slice(0, 8)}.css`
      writeFileSync(resolve(outDir, styles.slice(1)), css)
      const look = `${/<link rel="icon"[^>]*>/.exec(html)![0]}\n    <link rel="stylesheet" href="${styles}">`
      mkdirSync(resolve(outDir, 'vi'), { recursive: true })
      const packaged = JSON.parse(readFileSync('plugins/aaa-studio-online/.mcp.json', 'utf8')).mcpServers['aaa-studio-online'].url
      for (const { file, html } of agentPages(readFileSync('apps/host/agents.html', 'utf8'), look, site, packaged)) writeFileSync(resolve(outDir, file), html)
    },
  }
}

// The interface theme (UX2): first in every page's <head>, so nothing is painted in the other theme.
function studioTheme(): Plugin {
  return {
    name: 'studio-theme',
    transformIndexHtml: () => [{ tag: 'script', children: THEME_BOOT, injectTo: 'head-prepend' }],
  }
}

// The interface language (L1): first in every page's <head> too. A Vietnamese page gets apps/studio/lang/vi.json as a
// plain script before its modules; an English page asks for nothing. The front page has its language in its address.
function studioWords(): Plugin {
  const file = resolve('apps/studio/lang/vi.json'),
    dev = '/apps/studio/lang/vi.js'
  const script = () => 'self.studioWords=' + JSON.stringify(Object.assign({}, ...Object.values(JSON.parse(readFileSync(file, 'utf8')))))
  return {
    name: 'studio-words',
    configureServer(server) {
      server.middlewares.use(dev, (_, res) => res.setHeader('content-type', 'text/javascript').setHeader('cache-control', 'no-cache').end(script()))
      server.watcher.add(file).on('change', (f) => resolve(f) === file && server.ws.send({ type: 'full-reload' }))
    },
    generateBundle() {
      if (!frontOnly) this.emitFile({ type: 'asset', name: 'vi.js', source: script() })
    },
    transformIndexHtml: {
      order: 'post',
      handler(_, ctx) {
        if (isFront(ctx.filename)) return
        const built = Object.values(ctx.bundle ?? {}).find((f) => f.type === 'asset' && f.names.includes('vi.js'))
        return [{ tag: 'script', children: langBoot(built ? '/' + built.fileName : dev), injectTo: 'head-prepend' }]
      },
    },
  }
}

export default defineConfig({
  // Worktrees share node_modules through a link: each checkout keeps a cache of its own, or their servers rebuild each other's.
  cacheDir: 'node_modules/.vite/' + basename(process.cwd()),
  publicDir: false, // a package's public files are in its own folder, served and copied from there (project-assets)
  define: { 'import.meta.env.STUDIO_PACKAGES': JSON.stringify(installed), 'import.meta.env.STUDIO_BROKEN': JSON.stringify(registry.broken) },
  plugins: [
    tailwindcss(), // the Studio's own look: apps/studio/styles/tailwind.css
    studioRoute(),
    frontOnly ? notices('landing/licenses.md', ['be-vietnam-pro', 'phudu']) : notices('assets/licenses.md', ['in-three', 'lucide']),
    studioTheme(),
    studioWords(),
    projectPackages(registry),
    projectEditor(registry), // studio-1
    studioReferences(registry), // the videos kept with clips; not in a hosted Studio
    projectScope(registry),
    studioNotes(), // studio-3
    studioAvatars(registry), // Xưởng nhân vật's routes, dev and preview
    !frontOnly && [vfxVendor(), vfxThumbs()], // the library of effects
    registry.uses('vfx-jobs') && studioVfx(), // studio-v2 V6: the VFX skill's scripts as jobs, dev and preview only
    registry.uses('asset-budgets') && studioAssets(), // Studio v2 A2: /__studio/assets for the Character workspace, dev only
    studioWindow(), // AX6: /__studio/windows, an agent's calls to a window the user opened to it
    studioQa(), // Studio v2 A5: /__studio/qa, the testing tools' PNGs and bundles (installed and local projects)
    {
      name: 'project-assets',
      apply: 'build',
      writeBundle({ dir }) {
        if (frontOnly) return
        const copied = new Map<string, string>()
        for (const { id } of installed) {
          const path = 'projects/' + id + '/catalog/'
          if (!existsSync(path + 'assets.json')) continue
          const catalog = JSON.parse(readFileSync(path + 'assets.json', 'utf8'))
          const sources = JSON.parse(readFileSync(path + 'sources.json', 'utf8'))
          if (catalog.project !== id || catalog.scope !== 'private')
            throw Error('Invalid project catalog ' + id)
          for (const entry of catalog.assets) {
            if (!entry.source.startsWith('public/')) continue
            if (
              !/^public\/assets\/[a-z0-9_./-]+$/i.test(entry.source) ||
              entry.source.includes('..') ||
              !sources.public.includes(entry.source)
            )
              throw Error('Invalid project source ' + entry.source)
            const file = sourceFile(id, entry.source, resolve('projects'))
            if (!existsSync(file) && sources.optional?.includes(entry.source)) continue
            const data = readFileSync(file)
            if (createHash('sha256').update(data).digest('hex') !== entry.sha256)
              throw Error('Asset changed: ' + entry.id)
            const target = resolve(dir!, entry.source.slice('public/'.length))
            const key = target.toLowerCase()
            if (copied.has(key) && copied.get(key) !== entry.sha256)
              throw Error('Conflicting asset ' + target)
            copied.set(key, entry.sha256)
            mkdirSync(dirname(target), { recursive: true })
            copyFileSync(file, target)
          }
        }
      },
    },
  ],
  // vite-watch: side builds and renders land in these folders; watching them crashed the dev server (EBUSY).
  server: {
    watch: { ignored: ['**/work/**', '**/dist/**', '**/exports/**'] },
  },
  // The reference effects import Pass from three's addons: prebundle it with three, or the first one loaded reloads the page.
  optimizeDeps: {
    // The project packages load through a generated import the scan cannot follow, so their code is named here. A library
    // found only once the page is open rebuilds the cache under it: 504, and the Studio does not open.
    entries: frontOnly ? [FRONT] : ['index.html', 'editor.html', ...pages, ...Object.values(entries), ...installed.map((p) => 'projects/' + p.id + '/studio/index.ts')],
    include: ['three/addons/postprocessing/Pass.js'],
  }, // scan only the app, not worktrees or work/
  build: {
    copyPublicDir: false,
    assetsDir: frontOnly ? 'landing' : 'assets',
    // The notices that three.js and three-vrm ask for go wherever their code goes; notices() adds what no package names.
    license: { fileName: (frontOnly ? 'landing' : 'assets') + '/licenses.md' },
    rollupOptions: {
      input: frontOnly ? { front: FRONT } : { home: 'index.html', editor: 'editor.html', ...entries },
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'webgl'
          // Studio v2 V3: the reference effects' import map points at Pass; kept with three so the first files stay the same.
          if (id.endsWith('/three/examples/jsm/postprocessing/Pass.js')) return 'webgl'
          // Every page asks for the language first; its file is named after what it is, and holds Vite's own first lines too.
          if (/\/apps\/studio\/lang\/(index|setting)\.ts$|vite\/modulepreload-polyfill/.test(id)) return 'lang'
        },
      },
    },
  },
})
