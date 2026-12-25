// The Studio on a server (docs/planning/deploy.md). Two programs from one file:
//
//   node server.mjs landing   the front page, for everyone. It holds a small build of its own and nothing else: no store,
//                             no Studio, no secret. `/` is English and `/vi` Vietnamese; `/agents` and `/vi/agents` say how
//                             to connect an agent. Every link of the page that opens the Studio is `/?project=…`, and goes
//                             to /studio.
//   node server.mjs studio    the Studio and its project store. With AAA_AUTH_SECRET it asks people itself who they are
//                             (people.ts) and everybody works in an account of their own. Without it, it is for the one
//                             person a login proxy lets through, and listens on 127.0.0.1 only: the proxy runs in the
//                             same pod, and there is no other way in.
//
// The store's routes are the ones of `npm run dev` (tools/vite-*.ts), mounted here as they are. What needs the user's
// own machine is refused in words: an agent's step in the Character workshop, opening a folder. The VFX skill's jobs,
// the asset budgets and the QA folder have no route, and the page already knows how to do without them.
//
//   AAA_ORIGIN    studio  the public address, e.g. https://studio.example: the only Host and Origin accepted
// Where the store is, one of the two:
//   AAA_HOME      studio  a folder (docs/operations/local.md), outside the program's own
//     AAA_BACKUPS         a folder for a copy of the store every night, the newest seven (apps/host/nightly.ts); none if unset
//     AAA_PRIVATE         files that are in no build and no image, laid out as in public/ (assets/<...>); each must be
//                         an optional file of a project's catalogue, with the SHA-256 the catalogue gives
//   AAA_DATABASE_URL  studio  PostgreSQL, signed in as studio_app, straight and not through a pooler (apps/api/saves.ts)
//     AAA_S3_ENDPOINT, AAA_S3_BUCKET, AAA_S3_KEY, AAA_S3_SECRET   the files
//     then one of the two:
//     AAA_ACCOUNT         the account everybody who passes the login proxy works in, a UUID
//     AAA_AUTH_SECRET     32 characters or more that sign the cookies; with it
//       AAA_GOOGLE_ID, AAA_GOOGLE_SECRET, AAA_GITHUB_ID, AAA_GITHUB_SECRET   one pair or both; they send people back to
//                         <AAA_ORIGIN>/auth/callback/google and /auth/callback/github
//       AAA_CONTACT       the e-mail address on the page about personal data
//
//   AAA_BUILD     both    the build to serve; default dist/studio or dist/landing
//   PORT          both    default 8080
//   HEALTH_PORT   studio  default 8081, for the cluster, on every interface, and nothing else: GET /healthz says that the
//                         program runs (and its folder can be written), GET /readyz that the store answers
import { constants, accessSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { isAbsolute, join, resolve } from 'node:path'
import type { Account } from '../api/account.ts'
import { hangUp } from '../api/events.ts'
import { failureOf, refusalOf, workshopRefusal, type Code } from '../api/faults.ts'
import { sendKept } from '../api/ranges.ts'
import { studioRegistry } from '../../tools/project-packages'
import { opensStudio, pageFor } from '../../tools/project-route'
import { projectScope } from '../../tools/project-scope'
import { studioAvatars } from '../../tools/vite-avatars'
import { api, thisComputer } from '../../tools/vite-home'
import { fromStudio } from '../../tools/vite-local-guard'
import { projectEditor } from '../../tools/vite-project'
import { studioNotes } from '../../tools/vite-studio-notes'
import { eteruCatalog, vendorCatalog } from '../../tools/vite-vfx-vendor'
import { THUMBS } from '../../tools/vite-vfx-thumbs'
import { eachNight, nightly } from './nightly'
import { doors } from './people'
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
function listen(server: http.Server, n: number, host: string, what: string, close = async () => {}) {
  server.listen(n, host, () => say(`${what} on ${host}:${(server.address() as { port: number }).port}`))
  // The cluster stops a pod with SIGTERM: finish what is being answered, then leave.
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
      server.close(() => void close().finally(() => process.exit(0)))
      hangUp()
      server.closeIdleConnections()
      setTimeout(() => process.exit(0), 8000).unref()
    })
}

function landing() {
  const files = filesOf(build('landing'), 'landing', 'docs/_a')
  // The docs (apps/docs): a page is a folder with its index.html, and has one address, without a slash behind it.
  const docsOf = (path: string) => (path === '/llms.txt' ? files.get('/docs/llms.txt') : /^\/docs(\/|$)/.test(path) ? (files.get(path) ?? files.get(path + '/index.html')) : undefined)
  const nothing = files.get('/docs/404.html')
  const server = http.createServer((req, res) => {
    common(res)
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    const [path, query] = (req.url ?? '/').split(/\?(.*)/s)
    // Studio links are written /?project=…; there they open the Studio, which is behind the login at /studio. Any other
    // query is another site's note on its own link.
    if (path === '/' && query && opensStudio(query)) return void res.writeHead(302, { Location: '/studio?' + query, 'Cache-Control': 'no-store' }).end()
    if (path === '/healthz') return void res.writeHead(200, { 'Cache-Control': 'no-store' }).end('ok')
    if (/^\/docs\/.*[^/]\/$|^\/docs\/$/.test(path) && docsOf(path.slice(0, -1))) return void res.writeHead(301, { Location: path.slice(0, -1) + (query ? '?' + query : ''), 'Cache-Control': 'public, no-cache' }).end()
    const file = docsOf(path) ?? files.get(path === '/' ? '/index.html' : ['/vi', '/agents', '/vi/agents'].includes(path) ? path + '.html' : path)
    if (!file && nothing && /^\/docs(\/|$)/.test(path)) return void res.writeHead(404, { 'Content-Type': nothing.type, 'Cache-Control': 'no-store', 'Content-Length': nothing.size }).end(req.method === 'HEAD' ? undefined : readFileSync(nothing.path))
    if (!file) return void res.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('Not found')
    // Cloudflare keeps a text file for as long as the domain's browser setting says, `no-cache` or not: a crawler then
    // reads last year's rules. It does keep to `no-store`.
    send(req, res, file, path.endsWith('.txt') ? 'no-store' : 'public')
  })
  listen(server, port('PORT', 8080), '0.0.0.0', 'front page')
}

/** The files found in AAA_PRIVATE with the right SHA-256. */
function privateFiles(wanted: Map<string, string>): Files {
  const files: Files = new Map()
  const root = process.env.AAA_PRIVATE
  if (!root) return files
  for (const [address, want] of wanted) {
    const path = join(root, address)
    if (!existsSync(path)) say(`private file not here: ${address}`)
    else if (sha256(path) !== want) say(`private file refused, its SHA-256 is not the catalogue's: ${address}`)
    else files.set(address, served(path))
  }
  return files
}

/** The store when it is a folder: who may write there, and a copy of it every night. */
function folder(wanted: Map<string, string>) {
  const home = process.env.AAA_HOME || stop('AAA_HOME is not set, nor AAA_DATABASE_URL')
  if (!isAbsolute(home)) stop('AAA_HOME is not a full path')
  const backups = process.env.AAA_BACKUPS
  if (backups && !isAbsolute(backups)) stop('AAA_BACKUPS is not a full path')
  try {
    mkdirSync(home, { recursive: true, mode: 0o700 }) // a new volume is empty, and the health answer looks at the folder
  } catch (e) {
    stop(`the store's folder cannot be made: ${(e as Error).message}`)
  }
  const writable = async () => accessSync(home, constants.W_OK)
  return {
    homeOf: thisComputer,
    files: privateFiles(wanted),
    own: undefined as Step | undefined,
    doors: undefined as ReturnType<typeof doors> | undefined,
    turn: backups ? nightly(home, backups, say) : (_: ServerResponse, go: () => void) => go(),
    alive: writable,
    ready: writable,
    close: async () => {},
  }
}

/** The store when it is PostgreSQL and a bucket: the accounts of it. Copies are made in the cluster, not here. */
async function servers(wanted: Map<string, string>, origin: string) {
  if (process.env.AAA_HOME) stop('AAA_HOME and AAA_DATABASE_URL are both set: which store is it?')
  const { openAccounts, serversOf } = (await api('account.ts')) as typeof import('../api/account.ts')
  const { signIn, signInOf } = (await api('signin.ts')) as typeof import('../api/signin.ts')
  let at, who
  try {
    at = serversOf()
    who = signInOf(origin)
  } catch (e) {
    return stop((e as Error).message)
  }
  const tenant = process.env.AAA_ACCOUNT ?? ''
  if (who && tenant) stop('AAA_ACCOUNT and AAA_AUTH_SECRET are both set: does a login proxy stand before this, or not?')
  if (!who && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(tenant)) stop('AAA_ACCOUNT is not a UUID')
  const contact = process.env.AAA_CONTACT ?? ''
  if (who && !/^\S+@\S+$/.test(contact)) stop('AAA_CONTACT is not an e-mail address')
  const accounts = openAccounts(at), sign = who && signIn(who, at.database)
  const people = sign && doors({ sign, home: accounts.of, origin, contact, refuse, say })
  const accountOf = people ? people.accountOf : (): Account => accounts.of(tenant)
  const homeOf = people ? people.homeOf : (): Account => accounts.of(tenant)
  eachNight(async () => {
    if (people) return 'tidied: ' + ((await people.night()) ?? 'another server does it')
    const { tidy } = (await api('tidy.ts')) as typeof import('../api/tidy.ts')
    return `swept ${(await tidy(accounts.of(tenant), undefined)).unnamed} files that nothing names`
  }, say)
  // A file that is one account's alone: the account has it, and it is the one the catalogue means.
  const own: Step = (req, res, next) => {
    const path = decode((req.url ?? '').split('?')[0])
    const want = wanted.get(path)
    const account = accountOf(req)
    if (!want || !account || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
    account
      .own(path.slice(1))
      .then((file) => (file?.hash === want ? sendKept(req, res, file, 'model/gltf-binary') : next()))
      .catch(next)
  }
  return {
    homeOf,
    files: new Map() as Files,
    own: own as Step | undefined,
    doors: people,
    turn: (_: ServerResponse, go: () => void) => go(),
    alive: async () => {},
    ready: accounts.ready,
    close: async () => {
      await sign?.close()
      await accounts.close()
    },
  }
}

/** The files the catalogues call optional, by address, with their SHA-256. Never listed by name in the code. */
function optionalFiles(ids: string[]) {
  const wanted = new Map<string, string>()
  for (const id of ids) {
    const at = join('projects', id, 'catalog')
    if (!existsSync(join(at, 'sources.json'))) continue
    const assets: { source: string; sha256: string }[] = JSON.parse(readFileSync(join(at, 'assets.json'), 'utf8')).assets
    for (const source of (JSON.parse(readFileSync(join(at, 'sources.json'), 'utf8')).optional ?? []) as string[])
      wanted.set(source.replace(/^public/, ''), assets.find((a) => a.source === source)?.sha256 ?? '')
  }
  return wanted
}

/** What only works on the user's own machine: the agent's side of a step, and a folder window. */
const OWN_MACHINE = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars\/(?:requests|settings\/open-folder)(?:[/?]|$)/

/** Addresses that open the store. */
const STORE = /^\/+(?:__studio|studio-api)\//
/** The one that stays open and only looks at the store: a nightly copy neither waits for it nor holds it up. */
const EVENTS = /^\/__studio\/projects\/[^/?]+\/events(?:\?|$)/

async function studio() {
  const given = process.env.AAA_ORIGIN || stop('AAA_ORIGIN is not set')
  if (!URL.canParse(given) || new URL(given).origin !== given) stop('AAA_ORIGIN is not an origin like https://studio.example')
  const registry = studioRegistry(false)
  const { installed } = registry
  const built = filesOf(build('studio'), 'assets')
  const wanted = optionalFiles(installed.map((p) => p.id))
  const store = process.env.AAA_DATABASE_URL ? await servers(wanted, given) : folder(wanted)
  const files = new Map([...built, ...store.files])
  // The page knows that it is on a server, which keeps no reference videos (apps/studio/project/references.ts). With accounts it
  // knows that too: it links to the person's own, and leaves out what they have no file for (project-api, lacks()).
  const marks = 'data-hosted ' + (store.doors ? 'data-account="/account" ' : '')
  for (const [at, f] of built) if (at.endsWith('.html')) files.set(at, made(readFileSync(f.path, 'utf8').replace('<html ', '<html ' + marks), f.type))
  if (registry.uses('vfx-library')) {
    const { dir, assets } = vendorCatalog()
    for (const { id } of assets) files.set(`/vfx-vendor/00gamedevs/${id}.js`, served(join(dir, id + '.js')))
    for (const [name, { type, body }] of Object.entries(eteruCatalog().served)) files.set('/vfx-vendor/eteru/' + name, made(body, type))
    for (const name of Object.keys(THUMBS)) files.set('/vfx-vendor/thumbs/' + name, served(resolve('vendor/thumbs', name)))
  }
  const pages = { installed, list: '/studio/index.html' }

  // The routes of the development server, in its order. A plugin asks its server for one thing here: where to add a step.
  const steps: Step[] = []
  for (const plugin of [projectEditor(registry, store.homeOf), projectScope(registry, store.homeOf), studioNotes(store.homeOf), studioAvatars(registry, store.homeOf)]) {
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
  if (store.own) steps.push(store.own)
  steps.push(answer)

  const server = http.createServer((req, res) => {
    common(res)
    // Nobody but this reader's browser may keep an answer: the site is behind a cache that keeps pictures and scripts.
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    // Every address, files too: the one Host, and never a page of another site.
    if (!sameHost(req)) return refuse(res, 'FORBIDDEN')
    let i = 0
    function next(err?: unknown) {
      if (err) {
        console.error('studio-host:', err)
        return res.headersSent ? void res.destroy() : refuse(res, failureOf(err)?.code ?? 'INTERNAL')
      }
      // A step that throws ends its own request, never the program: an address such as `//` is no URL.
      try {
        steps[i++](req, res, next)
      } catch (e) {
        next(e)
      }
    }
    function work() {
      const address = decode(req.url ?? '')
      if (OWN_MACHINE.test(address) && req.method !== 'GET') {
        if (!fromStudio(req)) return refuse(res, 'FORBIDDEN')
        const { status, message, hint } = workshopRefusal('hosted')!
        return json(res, status, { error: { code: 'hosted', message, hint } })
      }
      const large = store.doors?.body(req, res)
      if (large) return refuse(res, large)
      if (STORE.test(address) && !EVENTS.test(req.url ?? '')) store.turn(res, next)
      else next()
    }
    if (store.doors) store.doors.enter(req, res, (err) => (err ? next(err) : work()))
    else work()
  })
  // A saved project may hold large models, and the workshop's files are larger: a slow line needs its time.
  server.requestTimeout = 15 * 60000
  listen(server, port('PORT', 8080), store.doors ? '0.0.0.0' : '127.0.0.1', `Studio for ${given}`, store.close)

  const health = http.createServer((req, res) => {
    const look = req.method !== 'GET' ? undefined : req.url === '/healthz' ? store.alive : req.url === '/readyz' ? store.ready : undefined
    if (!look) return void res.writeHead(404).end()
    const say = (ok: boolean) => res.writeHead(ok ? 200 : 503, { 'Cache-Control': 'no-store' }).end(ok ? 'ok' : 'the store does not answer, or cannot be written')
    look().then(
      () => say(true),
      (e: Error) => (console.error('studio-host: not ready: ' + e.message), say(false)),
    )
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
else if (mode === 'studio') await studio()
else stop('say which: landing or studio')
