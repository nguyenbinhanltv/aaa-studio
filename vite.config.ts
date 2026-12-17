import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs' // studio-1
import { extname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3

const VIRTUAL_AUDIO_ID = 'virtual:combat-audio-files'
const RESOLVED_VIRTUAL_AUDIO_ID = '\0' + VIRTUAL_AUDIO_ID
const AUDIO_EXTS = new Set(['.ogg', '.mp3', '.wav'])
// Folders of recorded sound effects that the game no longer plays.
const UNSHIPPED = [resolve('public/assets/audio'), resolve('public/assets/sfx')]

function scanAudioFolders(): Record<string, string[]> {
  const map: Record<string, string[]> = {}
  // Music only. Sound effects are synthesized in src/audio/sfxSynth.ts and never loaded from disk.
  for (const sub of ['bgm'] as const) {
    const dir = resolve('public/assets', sub)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir)) {
      const ext = extname(name).toLowerCase()
      if (!AUDIO_EXTS.has(ext)) continue
      const stem = name.slice(0, -ext.length)
      // Group numbered takes (bgm_phase1_duel_02.ogg) under their slot
      const slot = stem.replace(/(?:[_-](?:v?\d+))$/i, '')
      const url = `/assets/${sub}/${name}`
      ;(map[slot] ??= []).push(url)
    }
  }
  for (const key of Object.keys(map)) map[key].sort()
  return map
}

// studio-1: /studio is the character studio, the same page in studio mode
// (src/main.ts reads the path). Served in dev and preview; the build gets a copy
// at studio/index.html for static hosting.
function studioRoute(): Plugin {
  let outDir = ''
  const atlasPage = 'studio/00gamedevs.html'
  async function atlas() {
    const builder = resolve('.agents/skills/vesper-combat-vfx/assets/library/gallery-build.mjs')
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

function combatAudioDiscovery(): Plugin {
  return {
    name: 'combat-audio-discovery',
    resolveId(id) {
      if (id === VIRTUAL_AUDIO_ID) return RESOLVED_VIRTUAL_AUDIO_ID
      return null
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_AUDIO_ID) return null
      const files = scanAudioFolders()
      return `export const AVAILABLE_AUDIO_FILES = ${JSON.stringify(files)};\n`
    },
  }
}

export default defineConfig({
  // Sound effects are procedural: recordings left in public/assets are not shipped.
  plugins: [
    studioRoute(), // studio-1
    studioNotes(), // studio-3
    combatAudioDiscovery(),
    {
      name: 'combat-assets',
      apply: 'build',
      writeBundle({ dir }) {
        cpSync('public', dir!, {
          recursive: true,
          filter: (path) => !UNSHIPPED.includes(resolve(path)),
        })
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
