import { copyFileSync, cpSync, existsSync, mkdirSync } from 'node:fs' // studio-1
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3
import { studioCharakuru } from './tools/vite-charakuru'
import { studioVfx } from './tools/vite-studio-vfx' // studio-v2 V6

// studio-1: /studio is the character studio, the same page in studio mode
// (src/main.ts reads the path). Served in dev and preview; the build gets a copy
// at studio/index.html for static hosting.
function studioRoute(): Plugin {
  let outDir = ''
  const atlasPage = 'studio/00gamedevs.html'
  async function atlas() {
    const builder = resolve('.agents/skills/aaa-combat-vfx/assets/library/gallery-build.mjs')
    const { gallery } = await import(pathToFileURL(builder).href)
    return gallery()
  }
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const m = req.url?.match(/^\/studio\/?(\?.*)?$/)
    if (m) req.url = '/index.html' + (m[1] ?? '')
    next()
  }
  return {
    name: 'studio-route',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(rewrite)
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split('?')[0] !== '/' + atlasPage) return next()
        try {
          const page = await atlas()
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(page)
        } catch (error) {
          next(error)
        }
      })
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: atlasPage, source: await atlas() })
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
  plugins: [
    studioRoute(), // studio-1
    studioNotes(), // studio-3
    studioCharakuru(), // Charakuru, the kit's own app outside this repo
    studioVfx(), // studio-v2 V6: the VFX skill's scripts as jobs, dev and preview only
    {
      name: 'combat-assets',
      apply: 'build',
      writeBundle({ dir }) {
        cpSync('public', dir!, { recursive: true })
      },
    },
  ],
  // vite-watch: side builds and renders land in these folders; watching them crashed the dev server (EBUSY).
  server: {
    watch: { ignored: ['**/work/**', '**/dist/**', '**/exports/**'] },
  },
  build: {
    copyPublicDir: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'webgl'
        },
      },
    },
  },
})
