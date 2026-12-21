import { projectEditor } from './tools/vite-project'
const editorOnly = process.env.VITE_EDITOR_ONLY === '1'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3
import { vfxVendor } from './tools/vite-vfx-vendor' // Studio v2 V3: the 98 reference effects, dev and preview only
import { vfxThumbs } from './tools/vite-vfx-thumbs' // Studio v2 V4: their thumbnail atlas, preview only
import { studioAvatars } from './tools/vite-avatars' // Xưởng nhân vật: the avatar engine's routes per project
import { studioVfx } from './tools/vite-studio-vfx' // studio-v2 V6
import { studioAssets } from './tools/vite-studio-assets' // Studio v2 A2: asset manifest and budgets, dev only
import { studioQa } from './tools/vite-studio-qa' // Local QA pictures and bundles, dev and preview only

// Leave the demo import graph out entirely, including worker builds and emitted audio.
function emptyLauncher(): Plugin {
  return {
    name: 'empty-launcher',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace(/<article class="project-row"[\s\S]*?<\/article>/, '')
        .replace('Chọn dự án để bắt đầu chỉnh sửa.', 'Máy này chưa có dự án.')
        .replace('<script type="module" src="/apps/studio/home.ts"></script>', '<link rel="stylesheet" href="/apps/studio/styles/home.css">')
    }
  }
}

// Both routes start with an empty session unless given an explicit project or a QA hook.
function studioRoute(): Plugin {
  let outDir = ''
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const m = req.url?.match(/^\/studio\/?(\?.*)?$/)
    const url = new URL(req.url || '/', 'http://localhost')
    if (url.pathname.startsWith('/projects/studio-demo/') && (editorOnly || (url.searchParams.has('project') && url.searchParams.get('project') !== 'studio-demo')) && /\/(?:index\.html)?$/.test(url.pathname)) {
      req.url = '/index.html' + url.search
    }
    if (m || url.pathname === '/' || url.pathname === '/index.html') {
      const project = url.searchParams.get('project')
      if (!editorOnly && (project === 'studio-demo' || (!project && (url.searchParams.has('qa') || url.searchParams.has('teamQA'))))) {
        req.url = '/projects/studio-demo/index.html' + url.search
      } else if (m) req.url = '/index.html' + url.search
    }
    next()
  }
  return {
    name: 'studio-route',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
    closeBundle() {
      const page = resolve(outDir, 'index.html')
      if (!existsSync(page)) return
      mkdirSync(resolve(outDir, 'studio'), { recursive: true })
      copyFileSync(page, resolve(outDir, 'studio', 'index.html'))
    },
  }
}

export default defineConfig({
  publicDir: editorOnly ? false : 'public',
  plugins: [
    studioRoute(),
    editorOnly && emptyLauncher(),
    !editorOnly && projectEditor(), // studio-1
    !editorOnly && studioNotes(), // studio-3
    !editorOnly && studioAvatars(), // Xưởng nhân vật's routes, dev and preview
    !editorOnly && vfxVendor(),
    !editorOnly && vfxThumbs(),
    !editorOnly && studioVfx(), // studio-v2 V6: the VFX skill's scripts as jobs, dev and preview only
    !editorOnly && studioAssets(), // Studio v2 A2: /__studio/assets for the Character workspace, dev only
    !editorOnly && studioQa(), // Studio v2 A5: /__studio/qa, the testing tools' PNGs and bundles
    {
      name: 'combat-assets',
      apply: 'build',
      writeBundle({ dir }) {
        if (editorOnly) return
        // A private export or a developer's preview in public/ must not enter the demo build.
        const catalog = JSON.parse(readFileSync('projects/studio-demo/catalog/assets.json', 'utf8'))
        if (catalog.project !== 'studio-demo' || catalog.scope !== 'private') throw Error('Invalid demo catalog')
        for (const entry of catalog.assets) {
          if (!entry.source.startsWith('public/')) continue
          if (!/^public\/assets\/[a-z0-9_./-]+$/i.test(entry.source) || entry.source.includes('..')) throw Error('Invalid demo source')
          if (!existsSync(entry.source)) continue // optional externally built model
          const data = readFileSync(entry.source)
          if (createHash('sha256').update(data).digest('hex') !== entry.sha256) throw Error('Asset changed: ' + entry.id)
          const target = resolve(dir!, entry.source.slice('public/'.length))
          mkdirSync(dirname(target), {recursive:true})
          copyFileSync(entry.source, target)
        }
      },
    },
  ],
  // vite-watch: side builds and renders land in these folders; watching them crashed the dev server (EBUSY).
  server: {
    watch: { ignored: ['**/work/**', '**/dist/**', '**/exports/**'] },
  },
  // The reference effects import Pass from three's addons: prebundle it with three, or the first one loaded reloads the page.
  optimizeDeps: { entries: editorOnly ? ['index.html'] : ['index.html', 'projects/studio-demo/index.html'], include: ['three/addons/postprocessing/Pass.js'] }, // scan only the app, not worktrees or work/
  build: {
    copyPublicDir: false,
    rollupOptions: {
      input: editorOnly ? {home:'index.html'} : {home:'index.html', index:'projects/studio-demo/index.html'},
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'webgl'
          // Studio v2 V3: the reference effects' import map points at Pass; kept with three so the first files stay the same.
          if (id.endsWith('/three/examples/jsm/postprocessing/Pass.js')) return 'webgl'
        },
      },
    },
  },
})
