import { copyFileSync, cpSync, existsSync, mkdirSync } from 'node:fs' // studio-1
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3
import { vfxVendor } from './tools/vite-vfx-vendor' // Studio v2 V3: the 98 reference effects, dev and preview only
import { vfxThumbs } from './tools/vite-vfx-thumbs' // Studio v2 V4: their thumbnail atlas, preview only
import { studioVrm } from './tools/vite-vrm' // native VRM workshop: kit API on this server
import { studioVfx } from './tools/vite-studio-vfx' // studio-v2 V6
import { studioAssets } from './tools/vite-studio-assets' // Studio v2 A2: asset manifest and budgets, dev only
import { studioQa } from './tools/vite-studio-qa' // Studio v2 A5: QA pictures and bundles into work/studio/qa, dev and preview only

// studio-1: /studio is the character studio, the same page in studio mode
// (src/main.ts reads the path). Served in dev and preview; the build gets a copy
// at studio/index.html for static hosting.
function studioRoute(): Plugin {
  let outDir = ''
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
    studioVrm(), // native VRM workshop API
    vfxVendor(),
    vfxThumbs(),
    studioVfx(), // studio-v2 V6: the VFX skill's scripts as jobs, dev and preview only
    studioAssets(), // Studio v2 A2: /__studio/assets for the Character workspace, dev only
    studioQa(), // Studio v2 A5: /__studio/qa, the testing tools' PNGs and bundles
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
  // The reference effects import Pass from three's addons: prebundle it with three, or the first one loaded reloads the page.
  optimizeDeps: { entries: ['index.html'], include: ['three/addons/postprocessing/Pass.js'] }, // scan only the app, not worktrees or work/
  build: {
    copyPublicDir: false,
    rollupOptions: {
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
