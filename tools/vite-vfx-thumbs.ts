// Studio v2 V4: the thumbnail atlas of the reference effects (vendor/thumbs, written by tools/studio/vfx-thumbs.mjs)
// for the card grid of the "Thư viện VFX" workspace. Like the effect files (tools/vite-vfx-vendor.ts) it is never copied
// into a build: dev serves vendor/thumbs/ from the tree by itself, and preview gets this middleware at
// /vfx-vendor/thumbs/, which answers only for the files of that folder. The Studio picks the path from the vendor base.
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const PREVIEW = '/vfx-vendor/thumbs/'
/** A picture sheet and its index for each source. */
export const THUMBS: Record<string, string> = { '00gamedevs.webp': 'image/webp', 'thumbs.json': 'application/json; charset=utf-8', 'eteru.webp': 'image/webp', 'eteru.json': 'application/json; charset=utf-8', 'studio.webp': 'image/webp', 'studio.json': 'application/json; charset=utf-8' }

export function vfxThumbs(): Plugin {
  let dir = resolve('vendor/thumbs')
  return {
    name: 'vfx-thumbs',
    configResolved(c) {
      dir = resolve(c.root, 'vendor/thumbs')
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!path.startsWith(PREVIEW)) return next()
        const name = path.slice(PREVIEW.length)
        const file = join(dir, name)
        if (!THUMBS[name] || !existsSync(file)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', THUMBS[name])
        res.setHeader('Cache-Control', 'no-cache')
        res.end(readFileSync(file))
      })
    },
  }
}
