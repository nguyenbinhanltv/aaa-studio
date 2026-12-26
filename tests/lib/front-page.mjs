// The site's front page (apps/landing), built and put before the Studio of a build as the site has them: `/` and `/vi` are the
// page, everything else is the Studio. For tests/landing.mjs and for the tests of a project the page's pictures open.
import { temporary } from './tmp.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { launch } from './studio-page.mjs'

process.env.AAA_HOME = temporary('landing-home-').path
process.env.STUDIO_NOTES_DIR = temporary('landing-notes-').path
const { build, preview } = await import('vite')
// The configuration reads it when a server or a build begins; the Studio's own server must not see it.
export const alone = async (begin) => {
  process.env.VITE_FRONT_ONLY = '1'
  try {
    return await begin()
  } finally {
    delete process.env.VITE_FRONT_ONLY
  }
}

/** The page before the Studio of `outDir`, a silent browser, and the errors the pages met. */
export async function frontPage(outDir) {
  const front = temporary('landing-build-').path
  await alone(() => build({ logLevel: 'error', build: { outDir: front, emptyOutDir: true } }))
  const { opensStudio } = await import('../../tools/project-route.ts')
  const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', mp4: 'video/mp4', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' }
  /** What the site's ingress does (k8s/ingress.yaml, apps/host/server.ts): the page's own addresses come from its build. */
  const site = {
    name: 'front-page', enforce: 'pre',
    configurePreviewServer: (server) => void server.middlewares.use((req, res, next) => {
      const { pathname, search } = new URL(req.originalUrl, 'http://x')
      const file = ['/', '/index.html'].includes(pathname) && !opensStudio(search) ? 'index.html' : pathname === '/vi' ? 'vi.html' : /^\/landing\/[\w.-]+$/.test(pathname) ? pathname.slice(1) : undefined
      if (!file || !fs.existsSync(path.join(front, file))) return next()
      const data = fs.readFileSync(path.join(front, file)), [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? []
      const last = to ? Math.min(+to, data.length - 1) : data.length - 1
      res.setHeader('Content-Type', TYPES[path.extname(file).slice(1)]).setHeader('Accept-Ranges', 'bytes')
      if (/html|js|css$/.test(file)) return void res.setHeader('Content-Encoding', 'gzip').end(gzipSync(data)) // as the site sends them
      if (from === undefined) return void res.end(data)
      res.writeHead(206, { 'Content-Range': `bytes ${from}-${last}/${data.length}` }).end(data.subarray(+from, last + 1))
    }),
  }
  const server = await preview({ plugins: [site], build: { outDir }, preview: { host: '127.0.0.1', port: Number(process.env.LANDING_PORT) || 0 } })
  const base = server.resolvedUrls.local[0]
  const browser = await launch()
  const errors = []
  async function open(url = base, { lang, ...options } = {}) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light', studioLang: lang ?? null, ...options })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    // A picture's file taken away on purpose is no error of the page's own.
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
    await page.goto(url)
    return page
  }
  const works = JSON.parse(fs.readFileSync('apps/landing/works.json', 'utf8'))
  return { base, works, browser, open, errors, close: async () => { await browser.close(); await server.close() } }
}
