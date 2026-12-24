// The doors for programs, on a hosted Studio that knows its people (docs/planning/hosted-accounts.md, H7):
//
//   /api/v1/…     the personal API, for a key the person made. Without one, 401.
//   /mcp          the Studio's tools for an agent, for a token this server gave a program the person allowed.
//   /.well-known/oauth-…, /auth/oauth2/…    how such a program finds the way, asks, and gets its token. The sign-in
//                 library (apps/api/signin.ts) answers; what of it is not named here is not open.
//   /connect      where the person says yes or no, and for which projects
//   /programs     the keys and the connected programs, to see, make and remove
//
// Below /api/v1/deliveries a project comes from the person's computer, for a ticket: deliveries.ts.
//
// A browser's cookie opens none of the first three, and a key or a token none of the pages.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import type { Account } from '../api/account.ts'
import { failureOf, refusalOf, type Code } from '../api/faults.ts'
import type { Person } from '../api/people.ts'
import { LIVES } from '../api/plans.ts'
import type { Program } from '../api/programs.ts'
import type { SignIn } from '../api/signin.ts'
import { api } from '../../tools/vite-home'
import { deliveryDoors } from './deliveries'
import { backPage, connectPage, notConnectedPage, programsPage, type Around } from './pages'
import { signature } from './sharing'

export interface Kit {
  sign: SignIn
  home(id: string): Account
  origin: string
  /** What of a browser's request the sign-in library is told: its cookie, where it comes from. */
  headersOf(req: IncomingMessage): Headers
  page(res: ServerResponse, html: string, status?: number): void
  go(res: ServerResponse, to: string, status?: number): void
  form(req: IncomingMessage): Promise<URLSearchParams | undefined>
  /** Whether a file as large as this call says may come in now (people.ts). */
  arrive(person: Person, req: IncomingMessage, res: ServerResponse): Code | undefined
  /** Whether so many bytes more may come today. */
  today(person: Person, bytes: number): boolean
}
type Asked = Around & { person: Person }
interface Caller {
  person: Person
  program: Program
}
/** The body of a call that is no file: a hundred changes, or a whole preset. */
const MESSAGE = 1_000_000
const ISSUER = '/auth'
const RESOURCE = '/.well-known/oauth-protected-resource'
const SERVER = '/.well-known/oauth-authorization-server' + ISSUER
/** Of what the library says of itself, the part that is open here. */
const SAID = ['issuer', 'authorization_endpoint', 'token_endpoint', 'revocation_endpoint', 'response_types_supported', 'response_modes_supported', 'grant_types_supported', 'code_challenge_methods_supported', 'scopes_supported', 'authorization_response_iss_parameter_supported', 'client_id_metadata_document_supported']

export function programDoors({ sign, home, origin, headersOf, page, go, form, arrive, today }: Kit) {
  const { auth, people, programs, resource } = sign
  const store = async () => (await api('remote.ts')) as typeof import('../api/remote.ts')
  /** The account as this program may see and change it. */
  const reachOf = async ({ person, program }: Caller) =>
    (await store()).remote({
      home: home(person.id), origin, projects: program.projects,
      by: signature(program.name, 'A program'),
      closed: !program.edits ? 'PROGRAM_LOOKS' : person.plan === 'free' ? 'PLAN_EDITS' : undefined,
    })
  // The tools stand beside the store's code and are loaded the same way (tools/vite-home.ts).
  const tools = () => import(pathToFileURL(resolve('apps/mcp/hosted.ts')).href) as Promise<typeof import('../mcp/hosted.ts')>

  const json = (res: ServerResponse, status: number, data: unknown, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...headers })
    res.end(JSON.stringify(data))
  }
  const no = (res: ServerResponse, code: Code, headers = {}, said?: string) => {
    const { status, message, hint } = refusalOf(code)
    json(res, status, { code, message: said ?? message, hint }, headers)
  }
  /** A refusal of the store, in the same words as everywhere; one that ends by itself says when. */
  const failed = (res: ServerResponse, e: unknown) => {
    const why = failureOf(e)
    if (!why || why.code === 'INTERNAL') console.error('studio-host:', e)
    const after = (e as { after?: number }).after
    no(res, why?.code ?? 'INTERNAL', after === undefined ? {} : { 'Retry-After': String(after) }, why?.code === 'BAD_INPUT' ? why.message : undefined)
  }
  const secret = (req: IncomingMessage) => /^Bearer +([\w~+/.-]+=*)$/i.exec(req.headers.authorization ?? '')?.[1]
  /** The person a program works for, while the account is open. */
  async function caller(program: Program | undefined): Promise<Caller | undefined> {
    const person = program && (await people.person(program.account))
    return person && !person.blocked && !person.leaving ? { person, program } : undefined
  }
  async function body(req: IncomingMessage, most: number) {
    const parts: Buffer[] = []
    let size = 0
    for await (const part of req) {
      if ((size += part.length) > most) return
      parts.push(part)
    }
    return Buffer.concat(parts).toString()
  }
  const deliveries = deliveryDoors({ sign, home, origin, page, go, form, arrive, today, json, no, failed, secret, body })
  const answer = async (res: ServerResponse, r: Response) => {
    r.headers.forEach((value, name) => name !== 'set-cookie' && res.setHeader(name, value))
    res.writeHead(r.status, { 'Cache-Control': 'no-store' })
    if (!r.body) return void res.end()
    await pipeline(Readable.fromWeb(r.body as import('node:stream/web').ReadableStream), res).catch(() => void res.destroy())
  }

  async function personal(req: IncomingMessage, res: ServerResponse, url: URL) {
    const key = secret(req), who = key ? await caller(await programs.byKey(key)) : undefined
    if (!who) return no(res, 'KEY_REFUSED', { 'WWW-Authenticate': 'Bearer' })
    try {
      programs.hurry(who.person.id)
      const read = req.method === 'GET' || req.method === 'HEAD'
      if (!read && req.method !== 'POST') return no(res, 'BAD_METHOD', { Allow: 'GET, HEAD, POST' })
      await programs.count(who.person)
      const reach = await reachOf(who), { name, params } = reach.row(req.method!, url.pathname)
      const out = await reach.ask(name, params, url.searchParams, read ? {} : await sentWith(name, who.person, req, res))
      if (!Buffer.isBuffer(out)) return json(res, 200, out)
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': out.length, 'Cache-Control': 'private, no-store' })
      res.end(out)
    } catch (e) {
      failed(res, e)
    }
  }

  /** What a call brings: a file goes on as it comes, anything else is JSON and is read first. Refuses with a code (failureOf). */
  async function sentWith(name: string, person: Person, req: IncomingMessage, res: ServerResponse) {
    if (name === 'models.send') {
      const full = arrive(person, req, res)
      if (full) throw Error(full)
      return { file: { parts: req, length: req.headers['content-length'] } }
    }
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw Error('BAD_TYPE')
    const said = await body(req, MESSAGE)
    if (said === undefined) throw Error('BODY_LIMIT')
    return { body: JSON.parse(said), key: String(req.headers['idempotency-key'] ?? '') }
  }

  async function mcp(req: IncomingMessage, res: ServerResponse) {
    // A page of another site that a browser shows here has nothing to ask.
    if (req.headers.origin && req.headers.origin !== origin) return no(res, 'FORBIDDEN')
    const token = secret(req), who = token ? await caller(await programs.byToken(token)) : undefined
    if (!who) return no(res, 'TOKEN_REFUSED', { 'WWW-Authenticate': `Bearer ${token ? 'error="invalid_token", ' : ''}resource_metadata="${origin}${RESOURCE}/mcp", scope="projects"` })
    try {
      const said = await body(req, MESSAGE)
      if (said === undefined) return no(res, 'BODY_LIMIT')
      let many = 1
      try {
        const message = JSON.parse(said)
        if (Array.isArray(message)) many = message.length
      } catch {
        // The library says what is wrong with it.
      }
      programs.hurry(who.person.id, many)
      const { answer: tool, hosted } = await tools()
      const reach = hosted(await reachOf(who), origin, () => programs.count(who.person), deliveries.receiving(who.person, who.program))
      const headers = new Headers(Object.entries(req.headers).filter((h): h is [string, string] => typeof h[1] === 'string' && !['authorization', 'cookie', 'connection', 'content-length', 'transfer-encoding'].includes(h[0])))
      const gone = new AbortController()
      res.once('close', () => gone.abort())
      await answer(res, await tool(new Request(resource, { method: req.method, headers, signal: gone.signal, ...(req.method === 'POST' && { body: said }) }), reach))
    } catch (e) {
      failed(res, e)
    }
  }

  /** What the program finds under /.well-known: the library's words, without what is closed here. */
  async function described(res: ServerResponse, path: string) {
    const own = (await (await auth.handler(new Request(origin + path))).json()) as Record<string, unknown>
    if (path !== SERVER) return json(res, 200, { resource: own.resource, resource_name: 'AAA Studio', authorization_servers: own.authorization_servers, bearer_methods_supported: own.bearer_methods_supported, scopes_supported: own.scopes_supported })
    // No program has a secret here.
    json(res, 200, { ...Object.fromEntries(SAID.map((k) => [k, own[k]])), token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'] })
  }
  /** A program gets its token, renews it or gives it back. It has no cookie, and one that nobody signed in ever named
   *  here is told so before the library would go and read what stands at its address. */
  async function token(req: IncomingMessage, res: ServerResponse, url: URL) {
    const f = await form(req), client = f?.get('client_id')
    if (!f || !client || !(await programs.known(client))) return json(res, 401, { error: 'invalid_client', error_description: 'This program was never connected here, or not for a long time. Connect it again.' })
    await programs.forget()
    await answer(res, await auth.handler(new Request(origin + url.pathname, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: f })))
  }

  /** A program sent the person here. Always ask, also when it was allowed before: a page that opens by itself proves nothing. */
  async function authorize(req: IncomingMessage, res: ServerResponse, url: URL, at: Asked) {
    const q = new URLSearchParams([...url.searchParams].filter(([k]) => k !== 'prompt' && k !== 'max_age'))
    q.set('prompt', 'consent')
    const r = await auth.handler(new Request(`${origin}${url.pathname}?${q}`, { headers: headersOf(req) }))
    const to = r.headers.get('location')
    if (to?.startsWith('/connect?')) return go(res, to, 302)
    // Its question had a mistake. A program this person connected is told so; any other address that a link names gets no
    // visitor from here, and the person reads it on this page.
    if (to && URL.canParse(to) && (await programs.asks(at.person.id, q.get('client_id') ?? ''))?.known) return go(res, to, 302)
    const why = to ? new URL(to, origin).searchParams.get('error') : ((await r.json().catch(() => ({}))) as { error?: string }).error
    page(res, notConnectedPage(at, why ?? String(r.status)), 400)
  }
  const projectsOf = async (person: Person) => ((await (await store()).remote({ home: home(person.id), origin, projects: null, by: '', closed: 'PROGRAM_LOOKS' }).ask('index')) as { projects: { id: string; name: string }[] }).projects.map(({ id, name }) => ({ id, name }))
  /** All of them (null) or the ones ticked; undefined when nothing sensible was chosen. */
  async function chosen(f: URLSearchParams, person: Person) {
    if (f.get('which') === 'all') return null
    const has = new Set((await projectsOf(person)).map((p) => p.id)), some = [...new Set(f.getAll('project'))].filter((id) => has.has(id))
    return some.length ? some : undefined
  }
  async function connect(req: IncomingMessage, res: ServerResponse, url: URL, at: Asked) {
    const { person } = at, f = req.method === 'POST' ? await form(req) : undefined
    if (req.method === 'POST' && !f) return page(res, notConnectedPage(at, 'invalid_request'), 400)
    const query = f ? (f.get('query') ?? '') : url.searchParams.toString(), q = new URLSearchParams(query)
    const client = q.get('client_id') ?? '', back = q.get('redirect_uri') ?? ''
    const asks = await programs.asks(person.id, client)
    if (!asks || !URL.canParse(back) || !URL.canParse(client)) return page(res, notConnectedPage(at, 'invalid_client'), 400)
    const show = async (error?: string) => page(res, connectPage(at, { ...asks, client, back, query, all: await projectsOf(person), error }), error ? 400 : 200)
    if (!f) return show()
    const accept = f.get('do') === 'allow', projects = accept ? await chosen(f, person) : null
    if (projects === undefined) return show('choose')
    // The library writes that it is allowed, may then read the program's address once more, and fail there. So nothing may be
    // left that would open more than was chosen now: no token of an earlier time, and of an allowed one only what both name.
    const before = asks.projects, edits = f.get('may') === 'edit'
    if (accept && !asks.known) await programs.disconnect(person.id, client)
    else if (accept) await programs.give(person.id, client, { projects: before && projects ? before.filter((p) => projects.includes(p)) : (before ?? projects), edits: edits && !!asks.edits })
    let to: string
    try {
      to = (await auth.api.oauth2Consent({ body: { accept, oauth_query: query }, headers: headersOf(req) })).url
    } catch (e) {
      // Ten minutes went by, or somebody changed the address.
      return page(res, notConnectedPage(at, (e as { body?: { error?: string } }).body?.error ?? 'invalid_request'), 400)
    }
    // Before the program hears of it. Its name for the code is not known to anybody until then.
    if (accept) await programs.give(person.id, client, { projects, edits })
    page(res, backPage(at, { name: asks.name, client, to, accept }))
  }

  async function mine(req: IncomingMessage, res: ServerResponse, at: Asked) {
    const { person } = at
    const show = async (more: { made?: string; error?: string } = {}) => {
      const [keys, connected, calls, all, coming] = await Promise.all([programs.keys(person.id), programs.connected(person.id), programs.calls(person.id), projectsOf(person), deliveries.now(person.id)])
      page(res, programsPage(at, { origin, resource, keys, connected, calls, all, coming, ...more }), more.error ? 400 : 200)
    }
    if (req.method !== 'POST') return show()
    const f = await form(req), edits = f?.get('may') === 'edit'
    switch (f?.get('do')) {
      case 'make': {
        const name = f.get('name')?.trim().slice(0, 80), days = Number(f.get('days')), projects = await chosen(f, person)
        if (projects === undefined) return show({ error: 'choose' })
        if (!name || !LIVES.includes(days)) return no(res, 'BAD_INPUT')
        try {
          return await show({ made: await programs.make(person, { name, projects, edits, days }) })
        } catch (e) {
          if (failureOf(e)?.code === 'PLAN_KEYS') return show({ error: 'keys' })
          throw e
        }
      }
      case 'remove':
      case 'let-key': {
        const id = f.get('key') ?? ''
        if (!/^[0-9a-f-]{36}$/.test(id)) return no(res, 'BAD_INPUT')
        await (f.get('do') === 'remove' ? programs.remove(person.id, id) : programs.letKey(person.id, id, edits))
        return go(res, '/programs')
      }
      case 'let-program':
        await programs.letProgram(person.id, f.get('client') ?? '', edits)
        return go(res, '/programs')
      case 'disconnect':
        await programs.disconnect(person.id, f.get('client') ?? '')
        return go(res, '/programs')
    }
    no(res, 'BAD_INPUT')
  }

  return {
    /** Answers what a program asks, before anybody is asked for a cookie; false for every other address. */
    async program(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
      const { pathname: path } = url, read = req.method === 'GET' || req.method === 'HEAD'
      if (/^\/api\/v1\/deliveries(?:\/|$)/.test(path)) await deliveries.door(req, res, url)
      else if (/^\/api\/v1(?:\/|$)/.test(path)) await personal(req, res, url)
      else if (path === '/mcp') await mcp(req, res)
      else if ([RESOURCE, RESOURCE + '/mcp', SERVER].includes(path) && read) await described(res, path)
      else if ((path === '/auth/oauth2/token' || path === '/auth/oauth2/revoke') && req.method === 'POST') await token(req, res, url)
      else return false
      return true
    },
    authorize,
    connect,
    mine,
    came: deliveries.came,
    arriving: deliveries.arriving,
  }
}
