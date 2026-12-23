import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFileSync, statfsSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import type { z } from 'zod'
import { Store, ensure, id, fingerprint, atomic, guardPath } from './db.ts'
import { failureOf, refusalOf } from './faults.ts'
import { register, list, inspect, loadRevision, ref } from './catalog.ts'
import * as bundle from './release.ts'
import * as queue from './jobs.ts'
import { keyPath, port, type Role } from './client.ts'
import { authorizedProjects, context, editableProject, legacyProject, projectInfo } from './packages.ts'
import { insertProject, projectInput, projectKeyFile } from './projects.ts'
import { changesInput, mayEdit, settings, undoInput } from './changes.ts'
import { contents, history, index, noteOn } from './contents.ts'
import { agentWork, author, editor, headOf, savedAt } from './editor.ts'
import { hangUp, tellSaves } from './events.ts'
import { answerNote, newNote, notesStore, signed } from './notes.ts'
import { describeProjects } from './registry.ts'
import { P, ROUTES, STORE, addressOf, find, type Bytes, type Route, type RouteName } from './routes/index.ts'
import { openapi } from './routes/openapi.ts'
import { opens } from './routes/route.ts'

// The character workshop's routes (round A2), in apps/api/avatar/studio.mjs: JavaScript, so loaded by URL.
type Avatars = {
  AVATAR_ROUTE: RegExp
  avatarRoot: (p: string, h: string) => string
  callbackFrom: (header: unknown, p: string, fallback: string) => string
  serveAvatars: (req: IncomingMessage, res: ServerResponse, o: Record<string, unknown>) => Promise<void>
  syncIndex: (index: (fn: (s: Store) => unknown) => unknown, p: string, root: string) => Promise<unknown>
}
const avatars = (): Promise<Avatars> => import(new URL('./avatar/studio.mjs', import.meta.url).href)

export function init(s: Store, p: string) {
  return register(s, p, { projectId: p, sdk: 1, profile: 'generic' }, { projectId: p, schema: 1 })
}
/** A call inside a project: whose it is, and what came with it. */
interface Call {
  s: Store
  p: string
  contract: string
  role: Role
  body: unknown
  /** The headers this server reads. */
  key?: string
  base?: string
  by?: string
  /** Opens sessions for a project that was just made. */
  open(p: string): void
}
type Rows = typeof STORE
type Out<T> = T extends Record<string, z.ZodType> ? { [K in keyof T]: z.output<T[K]> } : {}
type Given<N extends keyof Rows> = Out<Rows[N] extends { params: infer T } ? T : {}> & Out<Rows[N] extends { query: infer T } ? T : {}>
/** The rows inside a project. The working document's address is editor.ts's, whichever of its commands is meant. */
type Inside = Exclude<keyof Rows, 'health' | 'index' | 'description' | 'projects.create' | `admin.${string}` | `document.${string}` | `agents.${string}` | `models.${string}` | `pictures.${string}`>

const remarks = ({ s, p }: Call, { asset, rev }: { asset: string; rev: number }) =>
  s.all('select * from notes where project=? and asset=? and rev=? order by seq', p, asset, rev)
function remark({ s, p, body }: Call) {
  const n = STORE['remarks.add'].body.parse(body)
  inspect(s, p, n.asset, n.rev)
  s.run('insert into notes(project,asset,rev,frame,body,created) values(?,?,?,?,?,?)', p, n.asset, n.rev, n.frame, n.body, Date.now())
  return { saved: true }
}
/** Who writes, for a call programs make: a name of theirs, never the Studio's own. */
const writer = ({ by }: Call) => {
  const name = author.parse(by)
  return name && !/^studio$/i.test(name) ? name : 'agent'
}
/** The user's notes, where the Studio keeps them. */
function notes(s: Store, p: string) {
  ensure(editableProject(s, p), 'NOT_EDITABLE')
  return notesStore(p, p === legacyProject(), s.root)
}

/** What answers each row of the table (routes/store.ts), with the parts of the path and the query as the row says they are. */
const ANSWER: { [N in Inside]: (c: Call, a: Given<N>) => unknown } = {
  capabilities({ s, p, contract, role }) {
    const info = projectInfo(p, s)
    return {
      project: p,
      contract,
      version: 1,
      runners: ['verify'],
      storage: 'sqlite',
      access: role,
      kind: info.kind ?? 'listed',
      editable: editableProject(s, p),
      features: info.capabilities,
    }
  },
  contents: ({ s, p }, { only, item }) => contents(s, p, only, item),
  history: ({ s, p }, { before }) => history(s, p, before),
  'changes.read'({ s, p }) {
    ensure(editableProject(s, p), 'NOT_EDITABLE')
    const head = headOf(s, p)
    return settings(s, p, savedAt(s, p, head), head)
  },
  'changes.make'(c) {
    ensure(editableProject(c.s, c.p), 'NOT_EDITABLE')
    return agentWork(c.s, c.contract, c.p, { action: 'change', ...changesInput.parse(c.body) }, writer(c), 'agent')
  },
  'changes.undo'(c) {
    ensure(editableProject(c.s, c.p), 'NOT_EDITABLE')
    return agentWork(c.s, c.contract, c.p, { action: 'undo', ...undoInput.parse(c.body) }, writer(c), 'agent')
  },
  'projects.add'(c) {
    const { s, p, body } = c
    ensure(editableProject(s, p), 'NOT_EDITABLE')
    const same = (name: string) => name.trim().toLowerCase()
    const { name } = projectInput.parse(body)
    ensure(!describeProjects(context(s)).some((x) => same(x.name ?? x.id) === same(name)), 'NAME_TAKEN')
    const made = insertProject(s, { name })
    s.audit(made.id, 'created', made.id, { by: writer(c), from: p })
    c.open(made.id)
    return made
  },
  'assets.list': ({ s, p }, { q, cursor }) => list(s, p, q, cursor),
  'assets.read': ({ s, p }, { asset, rev }) => inspect(s, p, asset, rev),
  'assets.save'({ s, p, contract, body, base }, { asset }) {
    ensure(!editableProject(s, p) || (asset !== 'studio-editor' && !asset.startsWith('local-')), 'RESERVED_ASSET')
    ensure(base === '"' + String((body as any)?.base) + '"', 'BASE_REQUIRED')
    return loadRevision(s, p, asset, contract, body)
  },
  'remarks.list': remarks,
  'remarks.add': remark,
  'remarks.old.list': remarks,
  'remarks.old.add': remark,
  'notes.list': ({ s, p }, { status, item }) => notes(s, p).load().filter((n) => (!status || n.status === status) && (!item || n.item === item)).map(signed),
  'notes.picture'({ s, p }, { note }) {
    const picture = notes(s, p).picture(note)
    ensure(picture, 'NOT_FOUND')
    return picture
  },
  'notes.add'(c) {
    const { s, p, body } = c
    const { text, ...at } = STORE['notes.add'].body.parse(body)
    const place = noteOn(s, p, at), by = writer(c)
    return notes(s, p).change((all) => (all.push(newNote(place, text, by)), signed(all.at(-1)!)))
  },
  'notes.answer'(c, { note }) {
    const { s, p, body } = c
    const { status, text } = STORE['notes.answer'].body.parse(body), by = writer(c)
    return notes(s, p).change((all) => {
      const n = all.find((x) => x.id === note)
      ensure(n, 'NOT_FOUND')
      return signed(answerNote(n, by, status, text))
    })
  },
  'bundles.validate': ({ s, p, body }) => bundle.candidate(s, p, ref.parse(body)),
  'bundles.prepare': ({ s, p, body }) => bundle.prepare(s, p, ref.parse(body)),
  'reviews.read': ({ s, p }, a) => bundle.review(s, p, a.bundle),
  'reviews.decide': ({ s, p, body }, a) => bundle.decide(s, p, a.bundle, body),
  'releases.publish'({ s, p, body }) {
    const r = STORE['releases.publish'].body.parse(body)
    return bundle.publish(s, p, r.bundle, r.version)
  },
  'releases.read': ({ s, p }, { name, version, hash }) => bundle.resolveRelease(s, p, name, version, hash || undefined),
  'releases.manifest': ({ s, p }, { name, version, hash }) => bundle.resolveRelease(s, p, name, version, hash || undefined).manifest,
  'releases.revoke': ({ s, p }, { name, version }) => bundle.revoke(s, p, name, version),
  'qa.add'({ s, p, body }) {
    const r = STORE['qa.add'].body.parse(body)
    bundle.review(s, p, r.bundle)
    s.run('insert into qa_runs(project,bundle,result,created) values(?,?,?,?)', p, r.bundle, JSON.stringify(r), Date.now())
    return { saved: true }
  },
  'jobs.plan': ({ s, p, body }) => queue.plan(s, p, body),
  'jobs.submit': ({ s, p, body, key }) => queue.submit(s, p, id.parse(key), body),
  'jobs.read': ({ s, p }, { job }) => queue.status(s, p, job),
  'jobs.cancel': ({ s, p }, { job }) => queue.cancel(s, p, job),
  'worker.claim': ({ s, p, body }) => queue.claim(s, p, STORE['worker.claim'].body.parse(body).worker),
  'worker.report': ({ s, p, body }, { job, action }) => queue.attempt(s, p, job, action, body),
}
/** These save in steps of their own; the others and their entry in "requests" are one transaction. */
const OWN_TRANSACTION = new Set<string>(['assets.save', 'bundles.prepare', 'releases.publish', 'releases.revoke'])

/** Find the row of a call, see that its key may make it, and answer. `path` is what follows projects/<id>/. */
function answer(c: Call, method: string, path: string): { row?: Route; result: unknown } {
  const { s, p, role, body } = c
  const url = new URL('http://localhost/' + path)
  ensure(url.pathname.slice(1).split('/').length <= 4, 'NOT_FOUND')
  const [hit] = find('api', method, addressOf(P, { project: p }) + url.pathname.slice(1).replace(/\/+$/, ''))
  const row = hit && ROUTES[hit.name]
  const mine = row && opens(row, role)
  if (mine && role === 'agent' && row.agent === 'edit') ensure(mayEdit(s, p) === 'edit', 'AGENTS_LOOK_ONLY')
  if (row?.api === P + 'editor') {
    ensure(mine && editableProject(s, p), 'FORBIDDEN')
    return { row, result: editor(s, c.contract, method === 'POST' ? body : undefined, p, c.by) }
  }
  // An owner is told that an address is not there; the other keys, that they may not.
  if (method === 'GET' && role !== 'worker') ensure(row && mine, (row && row.refused) ?? 'NOT_FOUND')
  else ensure(mine || role === 'owner', 'FORBIDDEN')
  const reply = () => {
    ensure(row && mine, 'NOT_FOUND')
    const given = (shape: Route['params'] = {}, value: (name: string) => unknown) =>
      Object.entries(shape).map(([name, form]) => [name, form.parse(value(name))])
    const a = Object.fromEntries([...given(row.params, (n) => hit.params[n]), ...given(row.query, (n) => url.searchParams.get(n) ?? undefined)])
    return (ANSWER[hit.name as Inside] as (c: Call, a: unknown) => unknown)(c, a)
  }
  if (row && mine && !row.once) return { row, result: reply() }
  // A write that is done once: the same key and the same content get the first answer again.
  const fs = statfsSync(s.root)
  ensure(fs.bavail * fs.bsize > 128 * 1024 ** 2, 'DISK_FULL')
  const key = id.parse(c.key)
  const payload = fingerprint([path, body])
  const prior = s.get('select * from requests where project=? and key=?', p, key)
  if (prior) {
    ensure(prior.payload === payload, 'KEY_CONFLICT')
    const was = JSON.parse(prior.result)
    if (hit?.name === 'releases.publish') return { row, result: bundle.resolveRelease(s, p, was.manifest.bundleId, was.manifest.version, was.hash) }
    if (hit?.name === 'jobs.submit' || hit?.name === 'jobs.cancel') return { row, result: queue.status(s, p, was.id) }
    return { row, result: was }
  }
  const remember = () => {
    const result = reply()
    s.run('insert into requests values(?,?,?,?)', p, key, payload, JSON.stringify(result))
    return result
  }
  return { row, result: hit && OWN_TRANSACTION.has(hit.name) ? remember() : s.tx(remember) }
}
async function json(req: IncomingMessage, limit: number) {
  ensure(req.headers['content-type'] === 'application/json', 'BAD_TYPE')
  const parts: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    ensure(size <= limit, 'BODY_LIMIT')
    parts.push(chunk)
  }
  return JSON.parse(Buffer.concat(parts).toString())
}
/** The admin page's files, by their row. */
const PAGE: Partial<Record<RouteName, string>> = { 'admin.page': 'index.html', 'admin.script': 'app.js', 'admin.style': 'style.css' }

export async function start(s: Store, projects: string[], n = port()) {
  const sessions = new Map<string, { p: string; role: Role; contract: string }>()
  // This local capability only creates empty projects. Never reuse any project's credentials.
  const createKey = randomBytes(32).toString('hex')
  atomic(projectKeyFile(s.root), createKey)
  function authorize(p: string) {
    const contract = init(s, p)
    for (const role of ['owner', 'read', 'agent', 'worker'] as const) {
      const key = randomBytes(32).toString('hex')
      atomic(guardPath(keyPath(role, p, s.root)), key)
      sessions.set('Bearer ' + key, { p, role, contract })
    }
  }
  for (const p of projects) authorize(p)
  bundle.reconcile(s)
  queue.expire(s)
  // Each project's character index follows its store, also after changes made while the API was stopped.
  for (const p of projects) {
    const a = await avatars()
    await a.syncIndex((fn) => fn(s), p, a.avatarRoot(p, s.root))
  }
  const http = createServer(async (req, res) => {
    const requestId = randomUUID()
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",
    )
    try {
      const host = '127.0.0.1:' + req.socket.localPort
      ensure(
        req.headers.host === host && (!req.headers.origin || req.headers.origin === 'http://' + host),
        'BAD_ORIGIN',
      )
      const url = req.url || ''
      // The character workshop's routes also take PUT, PATCH, DELETE and HEAD, and bodies that are not JSON.
      const avatar = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars(?:[/?#]|$)/.test(url)
      ensure(req.method === 'GET' || req.method === 'POST' || avatar, 'BAD_METHOD')
      const [open] = find('api', req.method!, url)
      if (open?.name === 'health') return void res.end('{"ready":true}')
      if (open?.name === 'index') return void res.end(JSON.stringify(index(s, [...new Set([...sessions.values()].map((x) => x.p))])))
      if (open?.name === 'description') return void res.end(JSON.stringify(openapi()))
      const page = open && PAGE[open.name]
      if (page) {
        res.setHeader('Content-Type', (ROUTES[open.name].answer as Bytes).type + '; charset=utf-8')
        return void res.end(readFileSync(new URL(page, import.meta.url)))
      }
      if (open?.name === 'projects.create') {
        ensure(req.headers.authorization === 'Bearer ' + createKey, 'UNAUTHORIZED')
        const created = insertProject(s, await json(req, 1024))
        authorize(created.id)
        return void res.end(JSON.stringify(created))
      }
      const session = sessions.get(req.headers.authorization ?? '')
      ensure(session, 'UNAUTHORIZED')
      const { p, role, contract } = session
      const prefix = '/studio-api/v1/projects/' + p + '/'
      if (avatar) {
        ensure(url.startsWith(prefix + 'avatars'), 'NOT_FOUND')
        // An agent that looks into the workshop, or reports the steps of a request the user made (the row says which).
        const [hit] = role === 'agent' && !/[\\%]|\.\./.test(url.split('?')[0]) ? find('api', req.method!, url.split('?')[0]) : []
        ensure(
          role === 'owner' || (role === 'read' && (req.method === 'GET' || req.method === 'HEAD')) || (hit && opens(ROUTES[hit.name], role)),
          'FORBIDDEN',
        )
        const a = await avatars()
        const [, , rest = '', search = ''] = a.AVATAR_ROUTE.exec(url) ?? []
        const own = 'http://' + host + prefix + 'avatars'
        await a.serveAvatars(req, res, {
          project: p,
          rest,
          search,
          // A Vite server that forwards names its own address, so the agent calls back where the screen is.
          callback: a.callbackFrom(req.headers['x-avatar-callback'], p, own),
          index: (fn: (s: Store) => unknown) => fn(s),
          root: a.avatarRoot(p, s.root),
        })
        return
      }
      ensure(url.startsWith(prefix) && !/[\\%]|\.\./.test(url.split('?')[0]), 'NOT_FOUND')
      if (open?.name === 'document.events') {
        ensure(role !== 'worker', 'FORBIDDEN')
        ensure(editableProject(s, p), 'NOT_EDITABLE')
        return tellSaves(res, p, s.root)
      }
      const body = req.method === 'POST' ? await json(req, 32 * 1024 ** 2) : undefined
      const { row, result } = answer(
        { s, p, contract, role, body, open: authorize, key: req.headers['idempotency-key'] as string, base: req.headers['if-match'], by: req.headers['x-studio-by'] as string },
        req.method!,
        url.slice(prefix.length),
      )
      if (row?.status) res.statusCode = row.status
      if (row === STORE['jobs.submit']) res.setHeader('Location', prefix + 'jobs/' + (result as { id: string }).id)
      if (Buffer.isBuffer(result)) res.setHeader('Content-Type', (row!.answer as Bytes).type)
      res.end(Buffer.isBuffer(result) ? result : JSON.stringify(result))
    } catch (e) {
      const f = failureOf(e) ?? { ...refusalOf('INTERNAL'), code: 'INTERNAL', fields: [] }
      if (f.code === 'INTERNAL') console.error(e)
      res.statusCode = f.status
      res.end(JSON.stringify({ code: f.code, message: f.message, hint: f.hint, requestId, retryable: f.code === 'BUSY', fieldErrors: f.fields }))
    }
  })
  http.requestTimeout = 30000
  await new Promise<void>((ok, fail) => {
    http.once('error', fail)
    http.listen(n, '127.0.0.1', ok)
  })
  return http
}
// The projects this API opens sessions for: the registry's policy (registry.ts), the same one Vite applies. Default:
// every installed package and every local project; AAA_PROJECTS, when set, is the owner's allow list.
export function configuredProjects(s?: Store) {
  return authorizedProjects(s)
}
if (import.meta.main) {
  const s = new Store()
  const http = await start(s, configuredProjects(s))
  // Started by another program (apps/mcp/api.ts): it ends with that one, after the calls that are under way.
  process.once('disconnect', () => {
    http.close(() => process.exit(0))
    hangUp()
    http.closeIdleConnections()
    setTimeout(() => process.exit(0), 5000).unref()
  })
  console.log('AAA Studio http://127.0.0.1:' + port())
  for (const p of configuredProjects(s)) console.log(p, keyPath('owner', p))
  for (const r of describeProjects(context(s)).filter((r) => r.status !== 'available'))
    console.log(r.id, r.code, r.message)
}
