// A project on its way here from the Studio on the person's computer (docs/planning/project-online.md, AX13):
//
//   /api/v1/deliveries/<id>                 GET how it stands; POST the list of what comes
//   /api/v1/deliveries/<id>/files/<sha256>  POST one file of it, once the person has said yes; the document of a project that
//                                           comes again before that, because the page says what it changes
//   /api/v1/deliveries/<id>/finish          POST: put it in place, all of it or nothing
//   /api/v1/deliveries/<id>/model           POST the file of a single model, once the person has said yes, which ends it
//   /api/v1/deliveries/<id>/contents        GET, of one that goes back: the list of what goes. This, its files (GET) and its end
//                                           (POST finish, once all is in place there, or stop) need the word below as well
//   /arriving/<id>                          where the person reads the list, and says yes or no
//   /arriving/<id>?computer=<word>          the same, for a browser that the Studio on their computer sent: by that word it
//                                           knows whose account the ticket is for (postgres/011-computer.sql)
//
//   /arriving/<id>?back=<port>.<link>       the page of one that goes back, for a browser that the Studio on their computer sent.
//                                           With the yes it goes on to that Studio, on the computer it runs on, and takes a word
//                                           along: files go to who shows it, so a ticket that got elsewhere brings nothing
//
// The calls open for the ticket that receive_project, add_model or send_project gave (apps/mcp/receive.ts), the page for the person's own
// cookie, and neither for the other. How a delivery stands is apps/api/deliveries.ts; what is taken is apps/api/delivery.ts.
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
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
import { answersIn } from '../api/joining'
import { arrivingPage, leavingPage, type Around } from './pages'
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
const ID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const DOOR = new RegExp(`^/api/v1/deliveries/(${ID})(?:/files/([0-9a-f]{64})|/(finish|model|contents|stop))?$`)
const PAGE = new RegExp(`^/arriving/(${ID})$`)
/** What a file is refused for although it is the one on the list: it would be refused each time it comes. */
const HOPELESS: (Code | undefined)[] = ['DELIVERY_NEWER', 'DELIVERY_MISMATCH', 'INVALID_GLB', 'EXTERNAL_URI', 'JSON_LIMIT', 'RIGHTS_FORBIDDEN', 'DELIVERY_LIMIT']
/** The word of the computer that sends, from the first address until the person is signed in: ten minutes. */
const WORD = /^[\w-]{43}$/
const KEPT = new RegExp(`(?:^|; )__Host-studio\\.computer=(${ID})\\.([\\w-]{43})(?:;|$)`)
/** The delivery that the computer that sends had before. */
const LAST = new RegExp(`^${ID}$`)
/** The Studio on their own computer that gets a project: its port there, and the link it gave them. */
const HOME = /^([1-9]\d{3,4})\.([\w-]{22})$/
const LED = new RegExp(`(?:^|; )__Host-studio\\.back=(${ID})\\.([\\w.-]{27,28})(?:;|$)`)
const lead = (res: ServerResponse, value: string) => res.appendHeader('Set-Cookie', `__Host-studio.back=${value}; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax`)
const keep = (res: ServerResponse, value: string, seconds: number) => res.appendHeader('Set-Cookie', `__Host-studio.computer=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`)
/** How long the page waits for the list, in seconds: it comes right after the visit that brought the word. */
const WAIT = 10

export function deliveryDoors({ sign, home, origin, page, go, form, arrive, today, json, no, failed, secret, body }: Kit) {
  const { people, programs, deliveries } = sign
  const rules = async () => (await api('delivery.ts')) as typeof import('../api/delivery.ts')
  const states = async () => (await api('deliveries.ts')) as typeof import('../api/deliveries.ts')
  const pageOf = (id: string) => `${origin}/arriving/${id}`

  /** Whether the account has room for it, before anything of it comes. The store asks again when it is put in place. */
  async function room(person: Person, bytes: number, projects: 0 | 1, characters = 0) {
    const plan = planOf(person.plan)
    if (!plan) return
    const { useOf, within } = (await api('usage.ts')) as typeof import('../api/usage.ts')
    const was = await useOf(home(person.id).store)
    within(plan, was, { projects: was.projects + projects, bytes: was.bytes + bytes, characters: was.characters + characters })
  }
  async function roomFor(d: Delivery, person: Person, list: Contents) {
    const { bytesOf, filesOf, missing } = await rules(), all = filesOf(list)
    const bytes = d.joins ? (await missing(home(d.account).store, d.project, list)).reduce((sum, h) => sum + all.get(h)!.bytes, 0) : bytesOf(list)
    const { grows } = (await api('characters.ts')) as typeof import('../api/characters.ts'), { characters } = list
    // How many more there are is known with the answers: this is the least.
    await room(person, bytes, d.joins ? 0 : 1, characters && Math.max(0, await grows(home(d.account).store, d.project, characters, list.into?.without ?? [])))
    if (!today(person, bytes)) throw Error('PLAN_TODAY')
  }
  const left = async (d: Delivery): Promise<string[]> => d.one ? [] : (await rules()).missing(home(d.account).store, d.project, d.list!)
  /** The document of one that comes again is here, so that it can be compared. */
  const readable = async (d: Delivery) => d.joins && !d.one && d.state === 'listed' && !(await left(d)).includes(d.list!.document.hash)
  const since = (d: Delivery) => deliveries.since(d.account, d.project, d.list!.into?.since, d.last)
  let turns: import('../api/db.ts').Turns | undefined
  /** One at a time: of an account, or of all (''), where the largest documents are in memory, three of them at once. */
  async function inTurn<T>(name: string, work: () => Promise<T>) {
    turns ??= new ((await api('db.ts')) as typeof import('../api/db.ts')).Turns()
    return turns.take(name, work)
  }
  /** While two documents are joined nobody is served. An account whose documents take long waits four times as long before the
   *  next, so that no more than a fifth of the server is its own. */
  const rested = new Map<string, number>()
  const paced = <T>(account: string, work: () => Promise<T>) =>
    inTurn('join ' + account, async () => {
      await sleep(Math.max(0, (rested.get(account) ?? 0) - Date.now()))
      return inTurn('', async () => {
        const begun = Date.now()
        try {
          return await work()
        } finally {
          const took = Date.now() - begun
          if (took > 200) rested.set(account, Date.now() + 4 * took)
          else rested.delete(account)
        }
      })
    })
  /** What they answered before still counts, for the values it was given to. */
  const compared = (d: Delivery) =>
    paced(d.account, async () => {
      const { at, it } = await (await rules()).compare(home(d.account).store, d.project, d.list!, await since(d), d.answers?.keep)
      return { ...it, at, seen: ((await api('db.ts')) as typeof import('../api/db.ts')).fingerprint(it) }
    })
  const place = (d: Delivery) => `${origin}/studio?project=${d.project}${d.answers?.model ? `&item=${encodeURIComponent('model:' + d.answers.model)}` : ''}`

  /** What a call with the ticket is told. The Studio that sends has to know whose account this is: by its id, and in words the
   *  person knows. The whole address is told to no program. */
  async function told(d: Delivery, { id, name, email }: Person) {
    return {
      delivery: d.id, state: d.state, name: d.name, until: d.until, page: pageOf(d.id), account: { id, name, email: email.replace(/^(.).*(?=@)/, '$1…') },
      computer: d.computer, listed: d.listed, // both only as fingerprints: whether its word came here, and whether the list is its own
      ...(d.joins && { into: d.project }),
      ...(d.state === 'agreed' && !d.one && { missing: await left(d) }),
      ...(d.state === 'listed' && d.joins && !d.one && { missing: (await left(d)).filter((h) => h === d.list!.document.hash) }), // the rest after the yes
      ...(d.state === 'done' && { project: d.project, revision: d.revision, open: place(d) }),
    }
  }
  async function door(req: IncomingMessage, res: ServerResponse, url: URL) {
    try {
      const [, id, file, last] = DOOR.exec(url.pathname) ?? [], ticket = secret(req)
      /** The delivery as it is now, while everything that allowed it is still so. */
      const now = async () => {
        const d = id && ticket ? await deliveries.byTicket(id, ticket) : undefined, person = d && (await people.person(d.account))
        if (!d || !person || person.blocked || person.leaving) return
        const { mayBring, mayGive } = await states()
        if (d.back) mayGive(d, d.project)
        else mayBring(d, person.plan, d.joins ? d.project : undefined)
        return { d, person }
      }
      const open = await now()
      if (!open) return no(res, 'TICKET_REFUSED', { 'WWW-Authenticate': 'Bearer' })
      const { d, person } = open
      programs.hurry('delivery:' + d.id)
      if (d.back) return await give(d, person, req, res, file, last)
      if (last === 'contents' || last === 'stop') return no(res, 'DELIVERY_KIND')
      if (req.method === 'GET' && !file && !last) return json(res, 200, await told(d, person))
      if (req.method !== 'POST') return no(res, 'BAD_METHOD', { Allow: file || last ? 'POST' : 'GET, POST' })
      // How large it is has to be said, and it comes as it is: what grows when it is unpacked could not be counted.
      if (req.headers['transfer-encoding'] || req.headers['content-encoding']) return no(res, 'BODY_LIMIT')
      if (!!d.one !== (last === 'model') && d.state !== 'ended') return no(res, 'DELIVERY_KIND')
      let unread: string[] | undefined
      if (last === 'model') unread = await takeOne(d, person, req, res, now)
      else if (file) await take(d, person, file, req, res)
      else if (last) await end(d.account, now)
      else await list(d, person, req)
      const then = await now()
      if (!then) return no(res, 'TICKET_REFUSED', { 'WWW-Authenticate': 'Bearer' })
      if (then.d.state === 'ended') return no(res, 'DELIVERY_OVER')
      json(res, 200, { ...(await told(then.d, then.person)), ...(unread?.length && { unread }) })
    } catch (e) {
      failed(res, e)
    }
  }
  /** One that goes back. How it stands is told to its ticket; all else only with the word that the person's browser took to
   *  that computer. */
  async function give(d: Delivery, person: Person, req: IncomingMessage, res: ServerResponse, file?: string, last?: string) {
    const word = req.headers['studio-word'], carried = deliveries.carried(d, typeof word === 'string' ? word : undefined)
    const tell = async (now: Delivery) => json(res, 200, { ...(await told({ ...now, joins: false, state: now.state === 'agreed' ? 'listed' : now.state }, person)), state: now.state, back: { project: now.project, carried } })
    if (!file && !last) {
      if (req.method === 'GET') return tell(d)
      // The computer says which link is its own. Anything else that comes this way is meant for another kind.
      const [, link] = /^\{"link":"([0-9a-f]{64})"\}$/.exec((await body(req, 200)) ?? '') ?? []
      if (!link) return no(res, 'DELIVERY_KIND')
      await deliveries.meet(d.id, link)
      return tell(d)
    }
    if (last === 'model') return no(res, 'DELIVERY_KIND')
    const ends = last === 'finish' || last === 'stop'
    if (req.method !== (ends ? 'POST' : 'GET')) return no(res, 'BAD_METHOD', { Allow: ends ? 'POST' : 'GET' })
    if (d.state === 'ended' || (d.state === 'done' && last !== 'finish')) return no(res, 'DELIVERY_OVER')
    if (d.state === 'open' || !carried) return no(res, 'DELIVERY_WAITS')
    if (last === 'contents') return json(res, 200, d.list)
    if (last) {
      if (last === 'stop') await deliveries.stop(d.account, d.id)
      else if (d.state !== 'done') await deliveries.gone(d)
      return tell((await deliveries.of(d.account, d.id))!)
    }
    const { bytes, parts } = (await rules()).placed(home(d.account).store.files, d.project, d.list!, file!), it = parts[Symbol.asyncIterator]()
    const first = await it.next() // a file that is lost is refused in words, not in the middle
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': bytes, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    await pipeline(Readable.from((async function* () { if (!first.done) yield first.value; yield* { [Symbol.asyncIterator]: () => it } })()), res).catch(() => res.destroy())
  }
  async function list(d: Delivery, person: Person, req: IncomingMessage) {
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw Error('BAD_TYPE')
    const { readContents, meant, LIST_LIMIT } = await rules(), said = await body(req, LIST_LIMIT)
    if (said === undefined) throw Error('BODY_LIMIT')
    const it = readContents(JSON.parse(said))
    meant(it, d.joins ? d.project : undefined)
    if (d.state === 'open' || d.state === 'listed') await roomFor(d, person, it)
    const last = req.headers['studio-last']
    await deliveries.list(d.id, it, typeof last === 'string' && LAST.test(last) ? last : undefined)
    const was = d.joins && d.list?.document.hash
    if (was && was !== it.document.hash) await deliveries.drop(d.account, d.project, was, home(d.account).store.files)
  }
  async function take(d: Delivery, person: Person, hash: string, req: IncomingMessage, res: ServerResponse) {
    if (d.state === 'ended') throw Error('DELIVERY_OVER')
    if (d.state === 'done') return // it is here, or it was not on the list; either way nothing more is taken
    const first = d.joins && d.state === 'listed' && hash === d.list!.document.hash
    if (d.state !== 'agreed' && !first) throw Error('DELIVERY_WAITS')
    const { takeListed } = await rules(), full = arrive(person, req, res)
    if (full) throw Error(full)
    // One that the person stops while a file comes keeps what came until the night, which takes it away.
    try {
      await takeListed(home(d.account).store.files, d.project, d.list!, hash, req, req.headers['content-length'], (work) => paced(d.account, work))
      if (first) await compared(d) // whether the two can be one project at all
    } catch (e) {
      if (HOPELESS.includes(failureOf(e)?.code)) await deliveries.fail(d.id)
      throw e
    }
  }
  /** The one file of a delivery that brings a model. It is refused like any other, and can come again: only the person's yes
   *  and the time they gave decide how long. It answers with what the Studio cannot read in the file, once. */
  async function takeOne(d: Delivery, person: Person, req: IncomingMessage, res: ServerResponse, now: () => Promise<{ d: Delivery } | undefined>) {
    if (d.state === 'ended') throw Error('DELIVERY_OVER')
    if (d.state === 'done') return
    if (d.state !== 'agreed') throw Error('DELIVERY_WAITS')
    const { takeModel, MODEL_LIMIT } = (await api('uploads.ts')) as typeof import('../api/uploads.ts'), bytes = Number(req.headers['content-length'] ?? 0)
    if (bytes > MODEL_LIMIT) throw Error('BODY_LIMIT')
    await room(person, bytes, 0)
    if (!today(person, bytes)) throw Error('PLAN_TODAY')
    const full = arrive(person, req, res)
    if (full) throw Error(full)
    const { store } = home(d.account), file = await takeModel(store.files, d.project, req, req.headers['content-length'])
    const { addSent } = (await api('editor.ts')) as typeof import('../api/editor.ts'), { endOfOne } = await states()
    const { gltfHead } = (await api('rights.ts')) as typeof import('../api/rights.ts'), { unreadIn } = (await api('unread.ts')) as typeof import('../api/unread.ts')
    return inTurn(d.account, async () => {
      const it = (await now())?.d
      if (!it || it.state === 'done') return
      if (it.state !== 'agreed') throw Error('DELIVERY_OVER')
      try {
        await addSent(store, it.project, it.one!, file, it.program, endOfOne(it))
      } catch (e) {
        // The model it was the next version of is gone: no other try ends in another way.
        if (failureOf(e)?.code === 'UNKNOWN_MODEL') await deliveries.fail(it.id)
        throw e
      }
      // It is saved: what is said of it now may be missing, but it makes no error of it.
      return unreadIn(await store.look((t) => gltfHead(t, it.project, file.hash)).catch(() => null))
    })
  }
  /** One at a time for an account: each has the whole document in memory while it waits for the store. */
  async function end(account: string, now: () => Promise<{ d: Delivery } | undefined>) {
    const { putInPlace, putInto, workshopOf } = await rules(), { endOf } = await states()
    const { freeName } = (await api('changing.ts')) as typeof import('../api/changing.ts')
    await inTurn(account, async () => {
      const d = (await now())?.d
      if (!d || d.state === 'done') return // the one before made it, or nobody may any more: the answer says which
      if (d.state === 'ended') throw Error('DELIVERY_OVER')
      if (d.state !== 'agreed') throw Error('DELIVERY_WAITS')
      if ((await left(d)).length) throw Error('DELIVERY_FILES')
      if (d.joins) {
        try {
          const last = await since(d), { keep = {}, at = 0, before = false, takes = '' } = d.answers ?? {}, { store } = home(account), it = { project: d.project, contents: d.list!, by: d.program, delivery: d.id }
          // Many files are looked at one after the other: nobody else waits for that.
          const workshop = await workshopOf(store, it, (work) => paced(account, work))
          await paced(account, () => putInto(store, it, last, { keep, at, before, takes }, endOf(d, last), workshop))
        } catch (e) {
          const { code } = failureOf(e) ?? {}
          if (code === 'DELIVERY_ASKS') await deliveries.ask(d.id) // the page asks, and the answer says that it waits again
          else if (HOPELESS.includes(code)) await deliveries.fail(d.id)
          if (code !== 'DELIVERY_ASKS') throw e
        }
        return
      }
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
    const back = url.searchParams.get('back') ?? ''
    if (id && HOME.test(back)) lead(res, `${id}.${back}`)
    go(res, url.pathname)
  }
  const waiting = new Set<string>()
  /** The delivery, once its list is here or the time is over. One wait at a time for an account: each asks the database again
   *  and again, over the few connections that every program's call needs. */
  async function awaited(d: Delivery, res: ServerResponse): Promise<Delivery | undefined> {
    const still = async (now: Delivery | undefined) => !!now && (now.state === 'open' || (now.joins && !now.one && now.state === 'listed' && !(await readable(now))))
    if (!(await still(d)) || waiting.has(d.account)) return d
    waiting.add(d.account)
    try {
      let now: Delivery | undefined = d
      for (let i = 0; i < WAIT && (await still(now)) && !res.destroyed; i++) {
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
    if (d?.back) return leaving(req, res, at, d)
    if (visit && d) d = await awaited(d, res)
    const show = async (error?: string) => {
      const missing = d && (d.state === 'agreed' || (d.joins && d.state === 'listed')) ? await left(d) : []
      const it = d && (await readable(d)) ? await compared(d) : undefined
      // Without the document there is nothing to say yes to yet.
      page(res, arrivingPage(at, d && { ...d, ...(d.joins && !d.one && d.state === 'listed' && !it && { state: 'open' as const }), open: place(d), left: missing.length, missing, compared: it, error }), !d ? 404 : error ? 400 : 200)
    }
    if (req.method !== 'POST' || !d) return show()
    const f = await form(req)
    if (f?.get('do') === 'stop') await deliveries.stop(person.id, d.id)
    // Another list may have come while they read this one, or a change of the project: the yes is to what stood on the page.
    else {
      if (f?.get('do') !== 'yes' || d.state === 'agreed') return show(d.state === 'agreed' ? undefined : 'other_list')
      const it = (await readable(d)) ? await compared(d) : undefined
      if (d.joins && !d.one && (!it || it.seen !== f.get('seen'))) return show('other_list')
      const keep = it && answersIn(f, it.asks)
      if (it && !keep) return show('open_question')
      // With what they chose, a character may stay as a copy.
      if (d.list?.characters && keep) {
        const { grows } = await compared({ ...d, answers: { ...d.answers, keep: { ...d.answers?.keep, ...keep } } } as Delivery)
        try {
          await room(person, 0, 0, grows)
        } catch (e) {
          if (failureOf(e)?.code !== 'PLAN_CHARACTERS') throw e
          return show('many_characters')
        }
      }
      if (!(await deliveries.agree(person.id, d.id, f.get('listed') ?? '', it ? { keep: { ...d.answers?.keep, ...keep }, at: it.at, before: it.before, takes: it.takes } : { agents: f.get('agents') === 'edit' }))) return show('other_list')
    }
    go(res, '/arriving/' + d.id)
  }

  /** What would go back now. What cannot go stays, and is said to stay: else it would be taken for deleted over there. */
  const packed = (d: Delivery) =>
    paced(d.account, async () => {
      const { pack } = (await api('packing.ts')) as typeof import('../api/packing.ts'), { store } = home(d.account), into = { project: d.project, characters: true }
      let { notes } = d.picks!
      const once = (without: string[]) => pack(store, d.project, { notes, into, without })
      let it = await once([])
      const stay = [...it.models, ...it.characters].filter((m) => m.cannot), lost = it.notes.cannot
      if (lost) notes = false
      if (stay.length || lost) it = await once(stay.map((m) => m.id))
      return { ...it, stay: stay.map((m) => m.name), lost: !!lost, listed: ((await api('db.ts')) as typeof import('../api/db.ts')).fingerprint(it.list) }
    })
  /** The person's side of one that goes back. */
  async function leaving(req: IncomingMessage, res: ServerResponse, at: Around & { person: Person }, d: Delivery) {
    const { person } = at, f = req.method === 'POST' ? await form(req) : undefined, [, of, led] = LED.exec(req.headers.cookie ?? '') ?? []
    const said = f?.get('back') ?? (of === d.id ? led : ''), [, at_, link] = HOME.exec(said ?? '') ?? [], port = deliveries.led(d, link) ? at_ : undefined
    const show = async (now: Delivery, { error, word }: { error?: string; word?: string } = {}) => {
      const goes = now.state === 'open' ? await packed(now) : undefined
      page(res, leavingPage(at, { ...now, goes, home: port ? said! : undefined, to: word && `http://127.0.0.1:${port}/online/${link}?word=${word}&lang=${at.lang}`, error }), error ? 400 : 200)
    }
    if (!f) return show(d)
    if (f.get('do') === 'stop') {
      await deliveries.stop(person.id, d.id)
      return go(res, '/arriving/' + d.id)
    }
    if (f.get('do') !== 'yes' || (d.state !== 'open' && d.state !== 'agreed')) return show(d)
    if (!port) return show(d, { error: 'no_computer' })
    const word = randomBytes(32).toString('base64url')
    if (d.state === 'open') {
      const it = await packed(d)
      if (it.cannot || it.listed !== f.get('listed')) return show(d, { error: 'other_list' })
      try {
        const { putAside } = await rules()
        await inTurn(d.account, () => putAside(home(d.account).store.files, d.project, it))
      } catch (e) {
        // A picture was drawn again just now.
        if (!['CHECKSUM_FAILED', 'MISSING_ARTIFACT', 'DELIVERY_FILE'].includes(failureOf(e)?.code ?? '')) throw e
        return show(d, { error: 'other_list' })
      }
      if (!(await deliveries.hand(person.id, d.id, it.list, it.revision, word))) return show((await deliveries.of(person.id, d.id))!, { error: 'other_list' })
    } else await deliveries.carry(person.id, d.id, word)
    const now = (await deliveries.of(person.id, d.id))!
    await show(now, now.state === 'agreed' ? { word } : {})
  }

  /** For the tools receive_project and add_model of a program that may bring something, and for send_project. */
  const receiving = (person: Person, program: Program): Receiving => {
    const said = async (d: Delivery) => ({
      delivery: d.id, state: d.state, name: d.name, account: person.name, until: d.until.toISOString(), page: pageOf(d.id),
      ...(d.back ? { back: true as const, project: d.project } : d.one ? { model: d.one.name } : d.state === 'agreed' && { missing: (await left(d)).length }),
      ...(d.state === 'done' && { project: d.project, open: place(d) }),
    })
    const by = { name: signature(program.name, 'A program'), consent: program.consent }
    return {
      async open({ name, project }) {
        const { mayBring, ensureOpen } = await states(), { store } = home(person.id)
        mayBring(program, person.plan, project)
        if (project) {
          const { projectInfo } = (await api('packages.ts')) as typeof import('../api/packages.ts'), info = await projectInfo(project, store)
          if (info.kind !== 'package' && info.kind !== 'local') throw Error('NOT_FOUND')
          await store.look((t) => ensureOpen(t, project))
          name = info.name ?? project
        } else await ((await api('changing.ts')) as typeof import('../api/changing.ts')).ensureNew(store, name!)
        await room(person, 0, project ? 0 : 1)
        const { ticket, delivery } = await deliveries.open(person.id, by, name!, project)
        // With the delivery's id, so that the agent carries one thing. The door takes the part after the dot.
        return { ...(await said(delivery)), ticket: `${delivery.id}.${ticket}` }
      },
      async one(project, model) {
        const { mayBring, ensureOpen } = await states(), { store } = home(person.id)
        mayBring(program, person.plan, project)
        const { projectInfo } = (await api('packages.ts')) as typeof import('../api/packages.ts'), info = await projectInfo(project, store)
        if (info.kind !== 'package' && info.kind !== 'local') throw Error('NOT_FOUND')
        const { modelsNow, MODELS } = (await api('editor.ts')) as typeof import('../api/editor.ts'), { clean } = (await api('changes.ts')) as typeof import('../api/changes.ts')
        const there = await store.look(async (t) => (await ensureOpen(t, project), modelsNow(t, project))), was = there.find((m) => m.id === model.replace)
        if (model.replace && !was) throw Error('UNKNOWN_MODEL')
        if (!was && there.length >= MODELS) throw Error('MODELS_FULL')
        const { ticket, delivery } = await deliveries.open(person.id, by, info.name ?? project, project, { one: { ...model, ...(was && { was: clean(was.label) }) } })
        const { delivery: id, name, account, until, page } = await said(delivery)
        // The file goes past the agent. "-T" sends it as it lies on the disk, whatever its size, and "-g" lets its name have brackets.
        return { delivery: id, project, name, account, until, page, send: `curl -gsS --fail-with-body -X POST -H "Authorization: Bearer ${ticket}" -T "FILE" ${origin}/api/v1/deliveries/${id}/model`, open: `${origin}/studio?project=${project}` }
      },
      async back(project, notes) {
        const { store } = home(person.id)
        ;(await states()).mayGive(program, project)
        const { projectInfo } = (await api('packages.ts')) as typeof import('../api/packages.ts'), info = await projectInfo(project, store)
        if (info.kind !== 'package' && info.kind !== 'local') throw Error('NOT_FOUND')
        const { headOf } = (await api('editor.ts')) as typeof import('../api/editor.ts')
        if (!(await headOf(store, project))) throw Error('SEND_UNSAVED')
        const { ticket, delivery } = await deliveries.open(person.id, by, info.name ?? project, project, { picks: { notes } })
        const it = await packed(delivery)
        if (it.cannot) {
          await deliveries.stop(person.id, delivery.id)
          throw Error(it.cannot)
        }
        return { ...(await said(delivery)), ticket: `${delivery.id}.${ticket}`, bytes: it.bytes, ...(it.stay.length && { stays: it.stay }) }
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
