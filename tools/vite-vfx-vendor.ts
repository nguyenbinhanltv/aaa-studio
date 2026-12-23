// The third-party references of 00GameDevs (MIT) in the Studio, byte for byte (docs/studio/guide.md): the
// 98 reference effects (vendor/00gamedevs) and the 66 material samples (vendor/00gamedevs-materials).
// At start: every file must match the sha256 in its manifest.json and carry "The MIT License", or the server or build
// stops. The material samples also: shared.js matches the manifest's sharedSHA256, and each of the 38 samples that
// import it gives its original download's sha256 (sourceSHA256) back once shared.js's body is put in place of the
// import, as the library's materials/build.mjs checked; and each carries 00GameDevs' copyright line.
// Dev: Vite serves /vendor/<package>/<id>.js from the tree (its own module graph resolves "three").
// Preview: a middleware serves the same bytes at /vfx-vendor/<package>/<id>.js, unchanged.
// Build: no vendor file is copied; the hosted Studio (apps/host/server.ts) serves the 98 effects beside its build. Two mask chunks re-export the
// app's own three and Pass, and an import map at the top of <head> points the files' bare imports at them, so an
// effect and the Studio share one three (two copies on one renderer would clash on ids).
// virtual:vfx-vendor also says which effects may be put in the Studio scene ("Đặt vào cảnh"): `sceneOk`, read from
// tools/studio/vfx-scene-ok.json (written by tests/vfx-vendor-all.mjs), so the Studio's source imports nothing of tools/.
// A missing file, or no project with the library, gives an empty list.
// Only when an installed project declares the "vfx-library" capability (project.json, apps/api/registry.ts) does any of
// this run, checks included. Otherwise the two virtual modules answer with an empty catalogue: the Studio's VFX library
// shows nothing, no vendor file is read, and a project without VFX builds on a machine without vendor/.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const DIR = 'vendor/00gamedevs'
const VIRTUAL = 'virtual:vfx-vendor'
const PREVIEW = '/vfx-vendor/00gamedevs/'
const MATERIALS = { dir: 'vendor/00gamedevs-materials', virtual: 'virtual:vfx-materials', preview: '/vfx-vendor/00gamedevs-materials/' }
/** The line a sample sharing the runtime starts its body with, and what shared.js's body is cut between. */
const SHARED_IMPORT = 'import {adapter,buildDemo,createEffect} from "./shared.js";\n'
const SHARED_BODY = ['var __vfxModule =', 'export {adapter,buildDemo,createEffect};']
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
interface MaterialEntry {
  id: string
  kind: 'shader' | 'object'
  name: string
  url: string
  category?: string
  origin?: string | null
  animations?: string[]
  sourceEffect?: string
  version?: string
  shared?: boolean
  sha256: string
  sourceSHA256: string
}
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const SCENE_OK = 'tools/studio/vfx-scene-ok.json'
/** The effects cleared for the Studio scene, as module code; none without a root (no project with the library). */
function sceneOk(root?: string) {
  const at = root === undefined ? null : resolve(root, SCENE_OK)
  const ok: string[] = at && existsSync(at) ? (JSON.parse(readFileSync(at, 'utf8')) as { ok: string[] }).ok : []
  return 'export const sceneOk = ' + JSON.stringify({ ok }) + ';\n'
}

/** Read the manifest and check every file; throws on the first that does not match. */
export function vendorCatalog(root = process.cwd()) {
  const dir = resolve(root, DIR)
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { assets: Entry[] }
  for (const e of manifest.assets) {
    if (!/^[a-z0-9-]+$/.test(e.id)) throw Error(`vfx-vendor: bad id "${e.id}" in manifest.json`)
    const bytes = readFileSync(join(dir, e.id + '.js'))
    const sum = sha(bytes)
    if (sum !== e.sha256) throw Error(`vfx-vendor: ${DIR}/${e.id}.js does not match manifest.json (sha256 ${sum})`)
    if (!bytes.includes('The MIT License')) throw Error(`vfx-vendor: ${DIR}/${e.id}.js has lost its MIT notice`)
  }
  return { dir, assets: manifest.assets }
}

/** The material samples' manifest, every file checked as the library's materials/build.mjs did; throws on the first
 *  that does not match. */
export function materialCatalog(root = process.cwd()) {
  const at = MATERIALS.dir
  const dir = resolve(root, at)
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { sharedSHA256: string; assets: MaterialEntry[] }
  const shared = readFileSync(join(dir, 'shared.js'), 'utf8')
  if (sha(shared) !== manifest.sharedSHA256) throw Error(`vfx-vendor: ${at}/shared.js does not match sharedSHA256 in manifest.json`)
  if (!shared.includes('The MIT License')) throw Error(`vfx-vendor: ${at}/shared.js has lost its MIT notice`)
  const body = shared.slice(shared.indexOf(SHARED_BODY[0]), shared.lastIndexOf(SHARED_BODY[1]))
  for (const e of manifest.assets) {
    if (!/^[\w-]+$/.test(e.id) || e.id === 'shared') throw Error(`vfx-vendor: bad id "${e.id}" in ${at}/manifest.json`)
    const source = readFileSync(join(dir, e.id + '.js'), 'utf8')
    if (sha(source) !== e.sha256) throw Error(`vfx-vendor: ${at}/${e.id}.js does not match manifest.json (sha256 ${sha(source)})`)
    const original = e.shared ? source.replace(SHARED_IMPORT, () => body) : source
    if (sha(original) !== e.sourceSHA256) throw Error(`vfx-vendor: ${at}/${e.id}.js does not give its download's sha256 back`)
    if (!source.includes('The MIT License') || !source.includes('Copyright (c) 2026 00GameDevs')) throw Error(`vfx-vendor: ${at}/${e.id}.js has lost its MIT notice`)
  }
  return { dir, assets: manifest.assets }
}

/** The catalogues a project without the "vfx-library" capability gets: empty, so nothing under vendor/ is read. */
function emptyVendor(): Plugin {
  return {
    name: 'vfx-vendor',
    resolveId(id) {
      if (id === VIRTUAL || id === MATERIALS.virtual) return '\0' + id
    },
    load(id) {
      if (id === '\0' + VIRTUAL) return 'export const base = "";\nexport const catalog = [];\n' + sceneOk()
      if (id === '\0' + MATERIALS.virtual) return 'export const base = "";\nexport const catalog = [];\n'
    },
  }
}

export function vfxVendor(enabled = true): Plugin {
  if (!enabled) return emptyVendor()
  let command: 'serve' | 'build' = 'serve'
  let root = process.cwd()
  let catalog: ReturnType<typeof vendorCatalog>
  let materials: ReturnType<typeof materialCatalog>
  // What each preview path may serve: the effects by id; the samples by id and their shared runtime.
  const served = () => [
    { prefix: PREVIEW, dir: catalog.dir, ids: new Set(catalog.assets.map((e) => e.id)) },
    { prefix: MATERIALS.preview, dir: materials.dir, ids: new Set([...materials.assets.map((e) => e.id), 'shared']) },
  ]
  return {
    name: 'vfx-vendor',
    configResolved(c) {
      command = c.command
      root = c.root
      catalog = vendorCatalog(c.root)
      materials = materialCatalog(c.root)
    },
    resolveId(id) {
      if (id === VIRTUAL || id === MATERIALS.virtual || Object.values(MASKS).some((m) => m.id === id)) return '\0' + id
    },
    load(id) {
      if (id === '\0' + VIRTUAL) {
        const list = catalog.assets.map(({ id, name, category, seconds, page, sha256 }) => ({ id, name, category, seconds, page, sha256 }))
        return `export const base = ${JSON.stringify(command === 'serve' ? '/' + DIR + '/' : PREVIEW)};\nexport const catalog = ${JSON.stringify(list)};\n` + sceneOk(root)
      }
      if (id === '\0' + MATERIALS.virtual) {
        const list = materials.assets.map(({ id, kind, name, url, category, origin, animations, sourceEffect, version, sha256 }) => ({ id, kind, name, url, category, origin, animations, sourceEffect, version, sha256 }))
        return `export const base = ${JSON.stringify(command === 'serve' ? '/' + MATERIALS.dir + '/' : MATERIALS.preview)};\nexport const catalog = ${JSON.stringify(list)};\n`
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
        if (!ctx.bundle || ! /\/projects\/[a-z0-9_-]+\/index\.html$/.test(ctx.filename.replaceAll("\\", "/"))) return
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
        const pack = served().find((p) => path.startsWith(p.prefix))
        if (!pack) return next()
        const id = path.slice(pack.prefix.length).replace(/\.js$/, '')
        if (!pack.ids.has(id)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        res.end(readFileSync(join(pack.dir, id + '.js')))
      })
    },
  }
}
