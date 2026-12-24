// A project on its way here from the Studio on the person's computer (docs/planning/project-online.md, AX13):
//
//   /api/v1/deliveries/<id>                 GET how it stands; POST the list of what comes
//   /api/v1/deliveries/<id>/files/<sha256>  POST one file of it, once the person has said yes
//   /api/v1/deliveries/<id>/finish          POST: put it in place, all of it or nothing
//   /arriving/<id>                          where the person reads the list, and says yes or no
//   /arriving/<id>?computer=<word>          the same, for a browser that the Studio on their computer sent: by that word it
//                                           knows whose account the ticket is for (postgres/011-computer.sql)
//
// The first three open for the ticket that receive_project gave (apps/mcp/receive.ts), the page for the person's own cookie,
// and neither for the other. How a delivery stands is apps/api/deliveries.ts; what is taken is apps/api/delivery.ts.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Account } from '../api/account.ts'
import type { Delivery } from '../api/deliveries.ts'
import type { Contents } from '../api/delivery.ts'
import { failureOf, type Code } from '../api/faults.ts'
import type { Person } from '../api/people.ts'
import { planOf } from '../api/plans.ts'
import type { Program } from '../api/programs.ts'
import type { SignIn } from '../api/signin.ts'
import type { Receiving } from '../mcp/receive.ts'
import { api } from '../../tools/vite-home'
import { arrivingPage, type Around } from './pages'
import { signature } from './sharing'

export interface Kit {
  sign: SignIn
  home(id: string): Account
  origin: string
  page(res: ServerResponse, html: string, status?: number): void
  go(res: ServerResponse, to: string, status?: number): void
  form(req: IncomingMessage): Promise<URLSearchParams | undefined>
  arrive(person: Person, req: IncomingMessage, res: ServerResponse): Code | undefined
  /** Whether so many bytes more may come today. */
  today(person: Person, bytes: number): boolean
  json(res: ServerResponse, status: number, data: unknown): void
  no(res: ServerResponse, code: Code, headers?: Record<string, string>): void
  failed(res: ServerResponse, e: unknown): void
  secret(req: IncomingMessage): string | undefined
  body(req: IncomingMessage, most: number): Promise<string | undefined>
}
/** A list of a hundred models, each with all that may be said of it. */
const LIST = 1_000_000
const ID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const DOOR = new RegExp(`^/api/v1/deliveries/(${ID})(?:/files/([0-9a-f]{64})|/(finish))?$`)
const PAGE = new RegExp(`^/arriving/(${ID})$`)
/** What a file is refused for although it is the one on the list: it would be refused each time it comes. */
const HOPELESS: (Code | undefined)[] = ['DELIVERY_NEWER', 'DELIVERY_MISMATCH', 'INVALID_GLB', 'EXTERNAL_URI', 'JSON_LIMIT', 'RIGHTS_FORBIDDEN']
/** The word of the computer that sends, from the first address until the person is signed in: ten minutes. */
const WORD = /^[\w-]{43}$/
const KEPT = new RegExp(`(?:^|; )__Host-studio\\.computer=(${ID})\\.([\\w-]{43})(?:;|$)`)
const keep = (res: ServerResponse, value: string, seconds: number) => res.appendHeader('Set-Cookie', `__Host-studio.computer=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`)
/** How long the page waits for the list, in seconds: it comes right after the visit that brought the word. */
const WAIT = 10

export function deliveryDoors({ sign, home, origin, page, go, form, arrive, today, json, no, failed, secret, body }: Kit) {
  const { people, programs, deliveries } = sign
  const rules = async () => (await api('delivery.ts')) as typeof import('../api/delivery.ts')
  const states = async () => (await api('deliveries.ts')) as typeof import('../api/deliveries.ts')
  const pageOf = (id: string) => `${origin}/arriving/${id}`

  /** Whether the account has room for it, before anything of it comes. The store asks again when it is put in place. */
  async function room(person: Person, bytes: number) {
    const plan = planOf(person.plan)
    if (!plan) return
    const { useOf, within } = (await api('usage.ts')) as typeof import('../api/usage.ts')
    const was = await useOf(home(person.id).store)
    within(plan, was, { ...was, projects: was.projects + 1, bytes: was.bytes + bytes })
  }
  async function roomFor(person: Person, list: Contents) {
    const bytes = (await rules()).bytesOf(list)
    await room(person, bytes)
    if (!today(person, bytes)) throw Error('PLAN_TODAY')
  }
  const left = async (d: Delivery) => (await rules()).missing(home(d.account).store.files, d.project, d.list!)
  const place = (d: Delivery) => `${origin}/studio?project=${d.project}`

  /** What a call with the ticket is told. The Studio that sends has to know whose account this is: by its id, and in words the
   *  person knows. The whole address is told to no program. */
  async function told(d: Delivery, { id, name, email }: Person) {
    return {
      delivery: d.id, state: d.state, name: d.name, until: d.until, page: pageOf(d.id), account: { id, name, email: email.replace(/^(.).*(?=@)/, '$1…') },
      computer: d.computer, listed: d.listed, // both only as fingerprints: whether its word came here, and whether the list is its own
      ...(d.state === 'agreed' && { missing: await left(d) }),
      ...(d.state === 'done' && { project: d.project, revision: d.revision, open: place(d) }),
    }
  }
  async function door(req: IncomingMessage, res: ServerResponse, url: URL) {
    try {
      const [, id, file, finish] = DOOR.exec(url.pathname) ?? [], ticket = secret(req)
      /** The delivery as it is now, while everything that allowed it is still so. */
      const now = async () => {
        const d = id && ticket ? await deliveries.byTicket(id, ticket) : undefined, person = d && (await people.person(d.account))
        if (!d || !person || person.blocked || person.leaving) return
        ;(await states()).mayBring(d, person.plan)
        return { d, person }
      }
      const open = await now()
      if (!open) return no(res, 'TICKET_REFUSED', { 'WWW-Authenticate': 'Bearer' })
      const { d, person } = open
      programs.hurry('delivery:' + d.id)
      if (req.method === 'GET' && !file && !finish) return json(res, 200, await told(d, person))
      if (req.method !== 'POST') return no(res, 'BAD_METHOD', { Allow: file || finish ? 'POST' : 'GET, POST' })
      // How large it is has to be said, and it comes as it is: what grows when it is unpacked could not be counted.
      if (req.headers['transfer-encoding'] || req.headers['content-encoding']) return no(res, 'BODY_LIMIT')
      if (file) await take(d, person, file, req, res)
      else if (finish) await end(d.account, now)
      else await list(d, person, req)
      const then = await now()
      if (!then) return no(res, 'TICKET_REFUSED', { 'WWW-Authenticate': 'Bearer' })
      if (then.d.state === 'ended') return no(res, 'DELIVERY_OVER')
      json(res, 200, await told(then.d, then.person))
    } catch (e) {
      failed(res, e)
    }
  }
  async function list(d: Delivery, person: Person, req: IncomingMessage) {
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw Error('BAD_TYPE')
    const said = await body(req, LIST)
    if (said === undefined) throw Error('BODY_LIMIT')
    const it = (await rules()).readContents(JSON.parse(said))
    if (d.state === 'open' || d.state === 'listed') await roomFor(person, it)
    await deliveries.list(d.id, it)
  }
  async function take(d: Delivery, person: Person, hash: string, req: IncomingMessage, res: ServerResponse) {
    if (d.state === 'ended') throw Error('DELIVERY_OVER')
    if (d.state === 'done') return // it is here, or it was not on the list; either way nothing more is taken
    if (d.state !== 'agreed') throw Error('DELIVERY_WAITS')
    const { takeListed } = await rules(), full = arrive(person, req, res)
    if (full) throw Error(full)
    // One that the person stops while a file comes keeps what came until the night, which takes it away.
    try {
      await takeListed(home(d.account).store.files, d.project, d.list!, hash, req, req.headers['content-length'])
    } catch (e) {
      if (HOPELESS.includes(failureOf(e)?.code)) await deliveries.fail(d.id)
      throw e
    }
  }
  let turns: import('../api/db.ts').Turns | undefined
  /** One at a time for an account: each has the whole document in memory while it waits for the store. */
  async function end(account: string, now: () => Promise<{ d: Delivery } | undefined>) {
    const { Turns } = (await api('db.ts')) as typeof import('../api/db.ts'), { putInPlace } = await rules(), { endOf } = await states()
    const { freeName } = (await api('changing.ts')) as typeof import('../api/changing.ts')
    turns ??= new Turns()
    await turns.take(account, async () => {
      const d = (await now())?.d
      if (!d || d.state === 'done') return // the one before made it, or nobody may any more: the answer says which
      if (d.state === 'ended') throw Error('DELIVERY_OVER')
      if (d.state !== 'agreed') throw Error('DELIVERY_WAITS')
      if ((await left(d)).length) throw Error('DELIVERY_FILES')
      // The name was free when the delivery began; the files are here, and are not sent again for a name.
      const { store } = home(account), name = await freeName(store, d.name)
      await putInPlace(store, { project: d.project, name, contents: d.list!, by: d.program, delivery: d.id }, endOf({ ...d, name }))
    })
  }

  /** The word leaves the address at once, whoever asks: a page for signing in would show it, and who reads it there could give
   *  it to somebody else. */
  function came(res: ServerResponse, url: URL) {
    const id = PAGE.exec(url.pathname)?.[1], word = url.searchParams.get('computer') ?? ''
    if (id && WORD.test(word)) keep(res, `${id}.${word}`, 600)
    go(res, url.pathname)
  }
  const waiting = new Set<string>()
  /** The delivery, once its list is here or the time is over. One wait at a time for an account: each asks the database again
   *  and again, over the few connections that every program's call needs. */
  async function awaited(d: Delivery, res: ServerResponse): Promise<Delivery | undefined> {
    if (d.state !== 'open' || waiting.has(d.account)) return d
    waiting.add(d.account)
    try {
      let now: Delivery | undefined = d
      for (let i = 0; i < WAIT && now?.state === 'open' && !res.destroyed; i++) {
        await sleep(1000)
        now = await deliveries.of(d.account, d.id)
      }
      return now
    } finally {
      waiting.delete(d.account)
    }
  }
  /** The person's side. A delivery that is not theirs is not there. */
  async function arriving(req: IncomingMessage, res: ServerResponse, url: URL, at: Around & { person: Person }) {
    const { person } = at, id = PAGE.exec(url.pathname)?.[1], visit = req.method === 'GET'
    if (visit) {
      try {
        programs.hurry('arriving:' + person.id)
      } catch (e) {
        return failed(res, e)
      }
      const [, of, word] = KEPT.exec(req.headers.cookie ?? '') ?? []
      if (id && of === id) {
        await deliveries.seen(person.id, id, word)
        keep(res, '', 0)
      }
    }
    let d = id ? await deliveries.of(person.id, id) : undefined
    if (visit && d) d = await awaited(d, res)
    const show = async (error?: string) => page(res, arrivingPage(at, d && { ...d, open: place(d), left: d.state === 'agreed' ? (await left(d)).length : 0, error }), !d ? 404 : error ? 400 : 200)
    if (req.method !== 'POST' || !d) return show()
    const f = await form(req)
    if (f?.get('do') === 'stop') await deliveries.stop(person.id, d.id)
    // Another list may have come while they read this one: the yes is to what stood on the page.
    else if (f?.get('do') !== 'yes' || !(await deliveries.agree(person.id, d.id, f.get('listed') ?? ''))) return show(d.state === 'agreed' ? undefined : 'other_list')
    go(res, '/arriving/' + d.id)
  }

  /** For the tool receive_project of a program that may bring a project. */
  const receiving = (person: Person, program: Program): Receiving => {
    const said = async (d: Delivery) => ({
      delivery: d.id, state: d.state, name: d.name, account: person.name, until: d.until.toISOString(), page: pageOf(d.id),
      ...(d.state === 'agreed' && { missing: (await left(d)).length }),
      ...(d.state === 'done' && { project: d.project, open: place(d) }),
    })
    return {
      async open(name) {
        ;(await states()).mayBring(program, person.plan)
        const { store } = home(person.id), { ensureNew } = (await api('changing.ts')) as typeof import('../api/changing.ts')
        await ensureNew(store, name)
        await room(person, 0)
        const { ticket, delivery } = await deliveries.open(person.id, { name: signature(program.name, 'A program'), consent: program.consent }, name)
        // With the delivery's id, so that the agent carries one thing. The door takes the part after the dot.
        return { ...(await said(delivery)), ticket: `${delivery.id}.${ticket}` }
      },
      async look(id) {
        const d = await deliveries.of(person.id, id)
        if (!d) throw Error('DELIVERY_GONE')
        return said(d)
      },
    }
  }
  return { door, came, arriving, receiving, now: deliveries.now }
}
