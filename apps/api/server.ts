import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFileSync, statfsSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { Store, ensure, Fault, id, digest, fingerprint, atomic, guardPath } from './db.ts'
import { register, list, inspect, loadRevision, ref } from './catalog.ts'
import * as bundle from './release.ts'
import * as queue from './jobs.ts'
import { keyPath, port, type Role } from './client.ts'
import { authorizedProjects, connector, context, editableProject, projectInfo } from './packages.ts'
import { insertProject, projectKeyFile } from './projects.ts'
import { editor } from './editor.ts'
import { describeProjects } from './registry.ts'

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
  const adapter = connector(p)
  return register(
    s,
    p,
    { projectId: p, sdk: 1, profile: adapter?.profile ?? 'generic' },
    adapter?.contract ?? { projectId: p, schema: 1 },
  )
}
const positive = z.number().int().positive()
const note = ref.extend({ frame: z.number().int().nonnegative(), body: z.string().trim().min(1).max(4096) })
const qa = z
  .object({
    bundle: digest,
    replayId: id,
    tick: z.number().int().nonnegative(),
    actorId: id,
    cameraProfile: id,
    outcome: z.string().max(100),
    expected: z.string().max(300),
    actual: z.string().max(300),
  })
  .strict()
function route(
  s: Store,
  p: string,
  contract: string,
  role: Role,
  path: string,
  req: IncomingMessage,
  body: unknown,
) {
  const url = new URL('http://localhost/' + path)
  const [group, a, b, c, ...rest] = url.pathname.slice(1).split('/')
  ensure(!rest.length, 'NOT_FOUND', 404)
  const post = req.method === 'POST'
  const editable = editableProject(s, p)
  if (path === 'editor') {
    ensure(role === 'owner' && editable, 'FORBIDDEN', 403)
    return editor(s, contract, post ? body : undefined, p)
  }
  const key = req.headers['idempotency-key']
  const query = (name: string) => url.searchParams.get(name) ?? ''
  if (role === 'worker') {
    ensure(post, 'FORBIDDEN', 403)
    if (group === 'worker' && a === 'claim' && !b)
      return queue.claim(s, p, z.object({ worker: id }).strict().parse(body).worker)
    if (group === 'attempts' && a && b && !c) return queue.attempt(s, p, id.parse(a), b, body)
    throw new Fault('FORBIDDEN', 403)
  }
  if (!post) {
    if (group === 'capabilities' && !a) {
      const info = projectInfo(p, s)
      return {
        project: p,
        contract,
        version: 1,
        runners: ['verify'],
        storage: 'sqlite',
        access: role,
        kind: info.kind ?? 'listed',
        editable: editable,
        features: info.capabilities,
      }
    }
    if (group === 'assets') {
      if (!a) return list(s, p, query('q'), query('cursor'))
      if (b === 'versions' && c) return inspect(s, p, id.parse(a), positive.parse(Number(c)))
    }
    if (group === 'reviews' && a && !b) return bundle.review(s, p, digest.parse(a))
    if (group === 'releases' && a && b && (!c || c === 'manifest')) {
      const release = bundle.resolveRelease(
        s,
        p,
        id.parse(a),
        positive.parse(Number(b)),
        query('hash') || undefined,
      )
      return c ? release.manifest : release
    }
    if (group === 'jobs' && a && !b) return queue.status(s, p, id.parse(a))
    if (group === 'notes' && !a && role === 'owner')
      return s.all(
        'select * from notes where project=? and asset=? and rev=? order by seq',
        p,
        id.parse(query('asset')),
        positive.parse(Number(query('rev'))),
      )
  } else {
    if (group === 'bundles' && a === 'validate' && !b) return bundle.candidate(s, p, ref.parse(body))
    if (group === 'plans' && !a) return queue.plan(s, p, body)
    ensure(role === 'owner', 'FORBIDDEN', 403)
    const fs = statfsSync(s.root)
    ensure(fs.bavail * fs.bsize > 128 * 1024 ** 2, 'DISK_FULL', 507)
    const requestKey = id.parse(key)
    const payload = fingerprint([path, body])
    const prior = s.get('select * from requests where project=? and key=?', p, requestKey)
    if (prior) {
      ensure(prior.payload === payload, 'KEY_CONFLICT', 409)
      const result = JSON.parse(prior.result)
      if (group === 'releases' && !a)
        return bundle.resolveRelease(s, p, result.manifest.bundleId, result.manifest.version, result.hash)
      if (group === 'jobs') return queue.status(s, p, result.id)
      return result
    }
    function remember<T>(result: T) {
      s.run('insert into requests values(?,?,?,?)', p, requestKey, payload, JSON.stringify(result))
      return result
    }
    if (group === 'jobs' && !a) return s.tx(() => remember(queue.submit(s, p, requestKey, body)))
    if (group === 'jobs' && b === 'cancel' && !c)
      return s.tx(() => remember(queue.cancel(s, p, id.parse(a))))
    if (group === 'assets' && a && b === 'versions' && !c) {
      ensure(!editable || (a !== 'studio-editor' && !a.startsWith('local-')), 'RESERVED_ASSET')
      ensure(req.headers['if-match'] === '"' + String((body as any)?.base) + '"', 'BASE_REQUIRED', 412)
      return remember(loadRevision(s, p, id.parse(a), contract, body))
    }
    if (group === 'bundles' && a === 'prepare' && !b) return remember(bundle.prepare(s, p, ref.parse(body)))
    if (group === 'releases' && !a) {
      const r = z.object({ bundle: digest, version: positive }).strict().parse(body)
      return remember(bundle.publish(s, p, r.bundle, r.version))
    }
    if (group === 'releases' && c === 'revoke')
      return remember(bundle.revoke(s, p, id.parse(a), positive.parse(Number(b))))
    return s.tx(() => {
      let result
      if (group === 'reviews' && a && b === 'decisions' && !c)
        result = bundle.decide(s, p, digest.parse(a), body)
      else if (group === 'notes' && !a) {
        const n = note.parse(body)
        inspect(s, p, n.asset, n.rev)
        s.run(
          'insert into notes(project,asset,rev,frame,body,created) values(?,?,?,?,?,?)',
          p,
          n.asset,
          n.rev,
          n.frame,
          n.body,
          Date.now(),
        )
        result = { saved: true }
      } else if (group === 'qa-runs' && !a) {
        const r = qa.parse(body)
        bundle.review(s, p, r.bundle)
        s.run(
          'insert into qa_runs(project,bundle,result,created) values(?,?,?,?)',
          p,
          r.bundle,
          JSON.stringify(r),
          Date.now(),
        )
        result = { saved: true }
      } else throw new Fault('NOT_FOUND', 404)
      return remember(result)
    })
  }
  throw new Fault('NOT_FOUND', 404)
}
export async function start(s: Store, projects: string[], n = port()) {
  const sessions = new Map<string, { p: string; role: Role; contract: string }>()
  // This local capability only creates empty projects. Never reuse any project's credentials.
  const createKey = randomBytes(32).toString('hex')
  atomic(projectKeyFile(s.root), createKey)
  function authorize(p: string) {
    const contract = init(s, p)
    for (const role of ['owner', 'read', 'worker'] as const) {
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
        403,
      )
      const url = req.url || ''
      // The character workshop's routes also take PUT, PATCH, DELETE and HEAD, and bodies that are not JSON.
      const avatar = /^\/studio-api\/v1\/projects\/[^/?#]+\/avatars(?:[/?#]|$)/.test(url)
      ensure(req.method === 'GET' || req.method === 'POST' || avatar, 'BAD_METHOD', 405)
      if (req.method === 'GET') {
        if (url === '/health') {
          res.end('{"ready":true}')
          return
        }
        if (['/', '/app.js', '/style.css'].includes(url)) {
          res.setHeader(
            'Content-Type',
            (url === '/' ? 'text/html' : url === '/app.js' ? 'text/javascript' : 'text/css') +
              '; charset=utf-8',
          )
          res.end(readFileSync(new URL(url === '/' ? 'index.html' : url.slice(1), import.meta.url)))
          return
        }
      }
      if (url === '/studio-api/v1/editor-projects' && req.method === 'POST') {
        ensure(req.headers.authorization === 'Bearer ' + createKey, 'UNAUTHORIZED', 401)
        ensure(req.headers['content-type'] === 'application/json', 'BAD_TYPE', 415)
        const parts: Buffer[] = []
        let length = 0
        for await (const chunk of req) {
          length += chunk.length
          ensure(length <= 1024, 'BODY_LIMIT', 413)
          parts.push(chunk)
        }
        const created = insertProject(s, JSON.parse(Buffer.concat(parts).toString()))
        authorize(created.id)
        res.end(JSON.stringify(created))
        return
      }
      const session = sessions.get(req.headers.authorization ?? '')
      ensure(session, 'UNAUTHORIZED', 401)
      const { p, role, contract } = session
      const prefix = '/studio-api/v1/projects/' + p + '/'
      if (avatar) {
        ensure(url.startsWith(prefix + 'avatars'), 'NOT_FOUND', 404)
        ensure(
          role === 'owner' || (role === 'read' && (req.method === 'GET' || req.method === 'HEAD')),
          'FORBIDDEN',
          403,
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
      ensure(url.startsWith(prefix) && !/[\\%]|\.\./.test(url.split('?')[0]), 'NOT_FOUND', 404)
      let body
      if (req.method === 'POST') {
        ensure(req.headers['content-type'] === 'application/json', 'BAD_TYPE', 415)
        const parts: Buffer[] = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          ensure(size <= 32 * 1024 ** 2, 'BODY_LIMIT', 413)
          parts.push(chunk)
        }
        body = JSON.parse(Buffer.concat(parts).toString())
      }
      const path = url.slice(prefix.length)
      const result = route(s, p, contract, role, path, req, body)
      if (path === 'jobs' && req.method === 'POST') {
        res.statusCode = 202
        res.setHeader('Location', prefix + 'jobs/' + result.id)
      }
      res.end(JSON.stringify(result))
    } catch (e) {
      const err = e as NodeJS.ErrnoException & { errcode?: number }
      const failure =
        e instanceof Fault
          ? e
          : e instanceof z.ZodError || e instanceof SyntaxError
            ? new Fault('BAD_INPUT')
            : err.code === 'ENOSPC' || err.errcode === 13
              ? new Fault('DISK_FULL', 507)
              : err.errcode === 5
                ? new Fault('BUSY', 409)
                : new Fault('INTERNAL', 500)
      res.statusCode = failure.status
      res.end(
        JSON.stringify({
          code: failure.message,
          requestId,
          retryable: failure.message === 'BUSY',
          fieldErrors: e instanceof z.ZodError ? e.issues.map((i) => i.path) : [],
        }),
      )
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
  await start(s, configuredProjects(s))
  console.log('AAA Studio http://127.0.0.1:' + port())
  for (const p of configuredProjects(s)) console.log(p, keyPath('owner', p))
  for (const r of describeProjects(context(s)).filter((r) => r.status !== 'available'))
    console.log(r.id, r.code, r.message)
}
