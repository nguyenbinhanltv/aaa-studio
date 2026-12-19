// The 98 third-party reference effects (vendor/00gamedevs, MIT) in the Studio, byte for byte (STUDIO_PLAN_V2.md loop V3).
// At start: every file must match the sha256 in manifest.json and carry "The MIT License", or the server or build stops.
// Dev: Vite serves /vendor/00gamedevs/<id>.js from the tree (its own module graph resolves "three").
// Preview: a middleware serves the same bytes at /vfx-vendor/00gamedevs/<id>.js, unchanged.
// Build: no vendor file is copied (the user's answer to question 5: local builds only). Two mask chunks re-export the
// app's own three and Pass, and an import map at the top of <head> points the files' bare imports at them, so an
// effect and the Studio share one three (two copies on one renderer would clash on ids).
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const DIR = 'vendor/00gamedevs'
const VIRTUAL = 'virtual:vfx-vendor'
const PREVIEW = '/vfx-vendor/00gamedevs/'
// The bare imports the files make, and the mask module for each.
const MASKS: Record<string, { id: string; name: string; code: string }> = {
  three: { id: VIRTUAL + '/three', name: 'vfx-three', code: 'export * from "three";' },
  'three/addons/postprocessing/Pass.js': { id: VIRTUAL + '/pass', name: 'vfx-pass', code: 'export * from "three/addons/postprocessing/Pass.js";' },
}
interface Entry {
  id: string
  name: string
  category: string
  seconds: number
  page: string
  sha256: string
}

/** Read the manifest and check every file; throws on the first that does not match. */
export function vendorCatalog(root = process.cwd()) {
  const dir = resolve(root, DIR)
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { assets: Entry[] }
  for (const e of manifest.assets) {
    if (!/^[a-z0-9-]+$/.test(e.id)) throw Error(`vfx-vendor: bad id "${e.id}" in manifest.json`)
    const bytes = readFileSync(join(dir, e.id + '.js'))
    const sum = createHash('sha256').update(bytes).digest('hex')
    if (sum !== e.sha256) throw Error(`vfx-vendor: ${DIR}/${e.id}.js does not match manifest.json (sha256 ${sum})`)
    if (!bytes.includes('The MIT License')) throw Error(`vfx-vendor: ${DIR}/${e.id}.js has lost its MIT notice`)
  }
  return { dir, assets: manifest.assets }
}

export function vfxVendor(): Plugin {
  let command: 'serve' | 'build' = 'serve'
  let catalog: ReturnType<typeof vendorCatalog>
  const ids = () => new Set(catalog.assets.map((e) => e.id))
  return {
    name: 'vfx-vendor',
    configResolved(c) {
      command = c.command
      catalog = vendorCatalog(c.root)
    },
    resolveId(id) {
      if (id === VIRTUAL || Object.values(MASKS).some((m) => m.id === id)) return '\0' + id
    },
    load(id) {
      if (id === '\0' + VIRTUAL) {
        const list = catalog.assets.map(({ id, name, category, seconds, page, sha256 }) => ({ id, name, category, seconds, page, sha256 }))
        return `export const base = ${JSON.stringify(command === 'serve' ? '/' + DIR + '/' : PREVIEW)};\nexport const catalog = ${JSON.stringify(list)};\n`
      }
      const mask = Object.values(MASKS).find((m) => '\0' + m.id === id)
      if (mask) return mask.code
    },
    buildStart() {
      if (command !== 'build') return
      for (const m of Object.values(MASKS)) this.emitFile({ type: 'chunk', id: m.id, name: m.name, preserveSignature: 'strict' })
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!ctx.bundle) return
        const imports: Record<string, string> = {}
        for (const [spec, m] of Object.entries(MASKS)) {
          const chunk = Object.values(ctx.bundle).find((c) => c.type === 'chunk' && c.facadeModuleId === '\0' + m.id)
          if (!chunk) throw Error('vfx-vendor: the mask chunk for ' + spec + ' is missing')
          imports[spec] = '/' + chunk.fileName
        }
        // Before every module script: an import map applies only to what loads after it.
        return [{ tag: 'script', attrs: { type: 'importmap' }, children: JSON.stringify({ imports }), injectTo: 'head-prepend' }]
      },
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!path.startsWith(PREVIEW)) return next()
        const id = path.slice(PREVIEW.length).replace(/\.js$/, '')
        if (!ids().has(id)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        res.end(readFileSync(join(catalog.dir, id + '.js')))
      })
    },
  }
}
