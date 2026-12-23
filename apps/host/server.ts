// The Studio on a server (docs/planning/deploy.md). Two programs from one file:
//
//   node server.mjs landing   the front page, for everyone. It holds a small build of its own and nothing else: no store,
//                             no Studio, no secret. `/` is English and `/vi` Vietnamese. Every link of the page that
//                             opens the Studio is `/?project=…`, and goes to /studio.
//   node server.mjs studio    the Studio and its project store, for the one person the login proxy lets through. It
//                             listens on 127.0.0.1 only: the proxy runs in the same pod, and there is no other way in.
//
// The store's routes are the ones of `npm run dev` (tools/vite-*.ts), mounted here as they are. What needs the user's
// own machine is refused in words: an agent's step in the Character workshop, opening a folder. The VFX skill's jobs,
// the asset budgets and the QA folder have no route, and the page already knows how to do without them.
//
//   AAA_ORIGIN    studio  the public address, e.g. https://studio.example: the only Host and Origin accepted
//   AAA_HOME      studio  the store (docs/operations/local.md); must be named, and lie outside the program's folder
//   AAA_BACKUPS   studio  a folder for a copy of the store every night, the newest seven (apps/host/nightly.ts); none if unset
//   AAA_PRIVATE   studio  files that are in no build and no image, laid out as in public/ (assets/<...>); each must be
//                         an optional file of a project's catalogue, with the SHA-256 the catalogue gives
//   AAA_BUILD     both    the build to serve; default dist/studio or dist/landing
//   PORT          both    default 8080
//   HEALTH_PORT   studio  default 8081: GET /healthz for the cluster, on every interface, and nothing else
import { constants, accessSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { isAbsolute, join, resolve } from 'node:path'
import { hangUp } from '../api/events.ts'
import { refusalOf, workshopRefusal, type Code } from '../api/faults.ts'
import { studioRegistry } from '../../tools/project-packages'
import { opensStudio, pageFor } from '../../tools/project-route'
import { projectScope } from '../../tools/project-scope'
import { fromStudio } from '../../tools/vite-local-guard'
import { studioAvatars } from '../../tools/vite-avatars'
import { projectEditor } from '../../tools/vite-project'
import { studioNotes } from '../../tools/vite-studio-notes'
import { eteruCatalog, vendorCatalog } from '../../tools/vite-vfx-vendor'
import { THUMBS } from '../../tools/vite-vfx-thumbs'
import { nightly } from './nightly'
import { filesOf, made, send, served, sha256, type Files } from './files'

type Step = (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void

const say = (...a: unknown[]) => console.log('studio-host:', ...a)
const stop = (why: string): never => {
  console.error('studio-host: ' + why)
  process.exit(1)
}
const port = (name: string, otherwise: number) => {
  const n = Number(process.env[name] || otherwise)
  return Number.isInteger(n) && n >= 0 && n < 65536 ? n : stop(`${name} is not a port`)
}
const json = (res: ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' })
  res.end(JSON.stringify(data))
}
/** A refusal in the words every server uses (apps/api/faults.ts). */
const refuse = (res: ServerResponse, code: Code) => {
  const { status, message, hint } = refusalOf(code)
  json(res, status, { code, message, hint })
}
const build = (name: string) => {
  const dir = resolve(process.env.AAA_BUILD || 'dist/' + name)
  return existsSync(join(dir, 'index.html')) ? dir : stop(`no build in ${dir}`)
}
function common(res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
}
function listen(server: http.Server, n: number, host: string, what: string) {
  server.listen(n, host, () => say(`${what} on ${host}:${(server.address() as { port: number }).port}`))
  // The cluster stops a pod with SIGTERM: finish what is being answered, then leave.
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
      server.close(() => process.exit(0))
      hangUp()
      server.closeIdleConnections()
      setTimeout(() => process.exit(0), 8000).unref()
    })
}

function landing() {
  const files = filesOf(build('landing'), 'landing')
  const server = http.createServer((req, res) => {
    common(res)
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    const [path, query] = (req.url ?? '/').split(/\?(.*)/s)
    // Studio links are written /?project=…; there they open the Studio, which is behind the login at /studio. Any other
    // query is another site's note on its own link.
    if (path === '/' && query && opensStudio(query)) return void res.writeHead(302, { Location: '/studio?' + query, 'Cache-Control': 'no-store' }).end()
    if (path === '/healthz') return void res.writeHead(200, { 'Cache-Control': 'no-store' }).end('ok')
    const file = files.get(path === '/' ? '/index.html' : path === '/vi' ? '/vi.html' : path)
    if (!file) return void res.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('Not found')
    // Cloudflare keeps a text file for as long as the domain's browser setting says, `no-cache` or not: a crawler then
    // reads last year's rules. It does keep to `no-store`.
    send(req, res, file, path === '/robots.txt' ? 'no-store' : 'public')
  })
  listen(server, port('PORT', 8080), '0.0.0.0', 'front page')
}

/** The files a catalogue calls optional, found in AAA_PRIVATE with the right SHA-256. Never listed by name in the code. */
function privateFiles(ids: string[]): Files {
  const files: Files = new Map()
  const root = process.env.AAA_PRIVATE
  if (!root) return files
  for (const id of ids) {
    const at = join('projects', id, 'catalog')
    if (!existsSync(join(at, 'sources.json'))) continue
    const optional: string[] = JSON.parse(readFileSync(join(at, 'sources.json'), 'utf8')).optional ?? []
    const assets: { source: string; sha256: string }[] = JSON.parse(readFileSync(join(at, 'assets.json'), 'utf8')).assets
    for (const source of optional) {
      const path = join(root, source.replace(/^public\//, ''))
      const want = assets.find((a) => a.source === source)?.sha256
      if (!existsSync(path)) say(`private file not here: ${source}`)
      else if (sha256(path) !== want) say(`private file refused, its SHA-256 is not the catalogue's: ${source}`)
      else files.set(source.replace(/^public/, ''), served(path))
    }
  }
  return files
}

/** What only works on the user's own machine: the agent's side of a step, and a folder window. */
const OWN_MACHINE = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars\/(?:requests|settings\/open-folder)(?:[/?]|$)/

/** Addresses that open the store. */
const STORE = /^\/+(?:__studio|studio-api)\//
/** The one that stays open and only looks at the store: a nightly copy neither waits for it nor holds it up. */
const EVENTS = /^\/__studio\/projects\/[^/?]+\/events(?:\?|$)/

function studio() {
  const given = process.env.AAA_ORIGIN || stop('AAA_ORIGIN is not set')
  if (!URL.canParse(given) || new URL(given).origin !== given) stop('AAA_ORIGIN is not an origin like https://studio.example')
  const home = process.env.AAA_HOME || stop('AAA_HOME is not set')
  if (!isAbsolute(home)) stop('AAA_HOME is not a full path')

  const registry = studioRegistry(false)
  const { installed } = registry
  const files = new Map([...filesOf(build('studio'), 'assets'), ...privateFiles(installed.map((p) => p.id))])
  if (registry.uses('vfx-library')) {
    const { dir, assets } = vendorCatalog()
    for (const { id } of assets) files.set(`/vfx-vendor/00gamedevs/${id}.js`, served(join(dir, id + '.js')))
    for (const [name, { type, body }] of Object.entries(eteruCatalog().served)) files.set('/vfx-vendor/eteru/' + name, made(body, type))
    for (const name of Object.keys(THUMBS)) files.set('/vfx-vendor/thumbs/' + name, served(resolve('vendor/thumbs', name)))
  }
  const pages = { installed, list: '/studio/index.html' }

  try {
    mkdirSync(home, { recursive: true, mode: 0o700 }) // a new volume is empty, and the health answer looks at the folder
  } catch (e) {
    stop(`the store's folder cannot be made: ${(e as Error).message}`)
  }

  // The routes of the development server, in its order. A plugin asks its server for one thing here: where to add a step.
  const steps: Step[] = []
  for (const plugin of [projectEditor(registry), projectScope(registry), studioNotes(), studioAvatars(registry)]) {
    const add = plugin.configurePreviewServer as unknown as (server: { middlewares: { use: (s: Step) => void } }) => void
    add({ middlewares: { use: (s) => void steps.push(s) } })
  }
  const answer: Step = (req, res) => {
    const target = req.url ?? '/'
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(res, 'BAD_METHOD')
    const path = (pageFor(target, pages) ?? target).split('?')[0]
    const file = files.get(decode(path))
    if (file) send(req, res, file, 'private')
    else refuse(res, 'NOT_FOUND')
  }
  steps.push(answer)

  const backups = process.env.AAA_BACKUPS
  if (backups && !isAbsolute(backups)) stop('AAA_BACKUPS is not a full path')
  const turn = backups ? nightly(home, backups, say) : (_: ServerResponse, go: () => void) => go()

  const server = http.createServer((req, res) => {
    common(res)
    // Nobody but this reader's browser may keep an answer: the site is behind a cache that keeps pictures and scripts.
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    // Every address, files too: the one Host, and never a page of another site.
    if (!sameHost(req)) return refuse(res, 'FORBIDDEN')
    if (OWN_MACHINE.test(decode(req.url ?? '')) && req.method !== 'GET') {
      if (!fromStudio(req)) return refuse(res, 'FORBIDDEN')
      const { status, message, hint } = workshopRefusal('hosted')!
      return json(res, status, { error: { code: 'hosted', message, hint } })
    }
    let i = 0
    const next = (err?: unknown) => {
      if (err) {
        console.error('studio-host:', err)
        return res.headersSent ? void res.destroy() : refuse(res, 'INTERNAL')
      }
      // A step that throws ends its own request, never the program: an address such as `//` is no URL.
      try {
        steps[i++](req, res, next)
      } catch (e) {
        next(e)
      }
    }
    if (STORE.test(decode(req.url ?? '')) && !EVENTS.test(req.url ?? '')) turn(res, next)
    else next()
  })
  // A saved project may hold large models, and the workshop's files are larger: a slow line needs its time.
  server.requestTimeout = 15 * 60000
  listen(server, port('PORT', 8080), '127.0.0.1', `Studio for ${given}`)

  const health = http.createServer((req, res) => {
    let ok = req.method === 'GET' && req.url === '/healthz'
    if (!ok) return void res.writeHead(404).end()
    try {
      accessSync(home, constants.W_OK)
    } catch {
      ok = false
    }
    res.writeHead(ok ? 200 : 503, { 'Cache-Control': 'no-store' }).end(ok ? 'ok' : 'the store cannot be written')
  })
  health.listen(port('HEALTH_PORT', 8081), '0.0.0.0', () => say(`health on 0.0.0.0:${(health.address() as { port: number }).port}`))
  health.unref()
}
/** The Host is the hosted address. A link from another site may open a page, so its Sec-Fetch-Site is not asked here. */
const sameHost = (req: IncomingMessage) => req.headers.host === new URL(process.env.AAA_ORIGIN!).host
const decode = (path: string) => {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

const mode = process.argv[2]
if (mode === 'landing') landing()
else if (mode === 'studio') studio()
else stop('say which: landing or studio')
