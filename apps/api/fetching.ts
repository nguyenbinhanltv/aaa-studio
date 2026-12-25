// Brings a project from the user's account online to this computer, with the ticket of send_project there
// (docs/planning/project-online.md, AX17). There is one at a time, on disk, and it goes on after a new start.
//
//   asked     the user has the link. A ticket alone brings nothing, wherever it comes from
//   coming    they said yes on the site, and their browser took a word from there to this computer: the list, then the files
//   compare   it goes into a project that is here. The page of the link says what changes, and asks where both sides did
//   placed    it is in the project, and the site has to be told
//   stopped   something stands in the way; it can go on
//   over      what became of it, for a day
//
// Both answers are the user's own: the first is given on the site, signed in; the second on the page here, by the one browser
// that came from there. A program that opens the link is sent to the site, where it is nobody.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { IncomingHttpHeaders } from 'node:http'
import { join } from 'node:path'
import { mayEdit } from './changes.ts'
import { freeName } from './changing.ts'
import { port } from './client.ts'
import { going } from './characters.ts'
import { type Answers, arrivingOf, bytesOf, compare, type Compared, type Contents, type Ends, filesOf, meant, missing, putInPlace, putInto, readContents, type Since, sinceOf, takeListed, takeOwn, type Yes } from './delivery.ts'
import { ensure, Fault, fingerprint, hash, nameOf, Turns } from './db.ts'
import { Door, DoorSays } from './door.ts'
import { failureOf } from './faults.ts'
import type { Lang } from './html.ts'
import { atomic, type LocalStore } from './local.ts'
import { accountOf, siteOf, type Account } from './online.ts'
import { projectInfo } from './packages.ts'
import { besideIn, documentOf, lastOf } from './packing.ts'
import { newProjectId } from './projects.ts'
import { meaning, wordsOf } from './sending.ts'
import type { Fetches } from './routes/store.ts'

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR
/** In milliseconds. A test makes them short. */
const CLOCK = { begin: 20 * SECOND, watch: 5 * SECOND, pause: 2 * SECOND, longest: MINUTE, quiet: MINUTE, answer: 5 * MINUTE, least: SECOND }
const NOT_HERE = 'You said no or stopped it, a new one took its place, or its time was over. Nothing was changed on this computer.'
/** So many documents of earlier deliveries stay beside a project. */
const LAST = 4

export interface Live {
  site: string
  delivery: string
  ticket: string
  /** The end of this computer's own link. */
  link: string
  account: Account
  name: string
  /** The project online, and where it goes here: into a project that is here, or as a new one. */
  from: string
  project: string
  joins: boolean
  /** The program that asked for it. */
  by: string
  until: string
  state: 'asked' | 'coming' | 'compare' | 'placed' | 'stopped'
  /** What the browser brought along, and the SHA-256 of what it got here in return. */
  word?: string
  browser?: string
  lang?: Lang
  list?: Contents
  /** What the user chose on the page here. `again`: something is new since. */
  yes?: Yes
  again?: true
  /** Nothing in the project had to be another. */
  same?: true
  why?: string
}
interface Over {
  delivery: string
  link: string
  browser?: string
  lang?: Lang
  at: number
  told: Fetches
}
/** What the page of the link shows (fetching-page.ts). */
export interface Shown {
  lang: Lang
  state: Fetches['state']
  name: string
  into?: string
  list?: Contents
  compared?: Compared & { seen: string }
  again?: boolean
  same?: boolean
  left?: number
  why?: string
  error?: 'open_question' | 'other_list'
}
export class Fetching {
  #s: LocalStore
  #port: () => number
  /** A new project is here: the API opens it (server.ts). */
  made: (project: string) => Promise<void> = async () => {}
  #clock: typeof CLOCK
  #file: string
  #now: Live | Over | undefined
  #turns = new Turns()
  #loop: Promise<void> | undefined
  #woken = false
  #ring = () => {}
  #cut = new AbortController()
  #closed = false
  #tried = 0
  /** Why it waits just now; in memory only. */
  #why: string | undefined

  constructor(s: LocalStore, { port: at = port, clock = {} }: { port?(): number; clock?: Partial<typeof CLOCK> } = {}) {
    this.#s = s
    this.#port = at
    this.#clock = { ...CLOCK, ...clock }
    this.#file = join(s.root, 'sessions', 'fetching.json')
    try {
      this.#now = JSON.parse(readFileSync(this.#file, 'utf8'))
    } catch {} // none, or one that says nothing: the site ends its delivery by itself
  }
  get #live() {
    return this.#now && 'ticket' in this.#now ? this.#now : undefined
  }
  get #over() {
    return this.#now && 'told' in this.#now && Date.now() - this.#now.at < DAY ? this.#now : undefined
  }

  // ---- What the rows ask (server.ts) ----

  read(): Fetches {
    const r = this.#live
    if (!r) return this.#over?.told ?? { state: 'none' }
    const why = r.why ?? this.#why, asks = r.state === 'asked' || r.state === 'compare'
    return {
      state: r.state === 'placed' ? 'coming' : r.state, name: r.name, account: { name: r.account.name, email: r.account.email }, ...(r.joins && { into: r.project }),
      ...(asks && { link: this.#linkOf(r) }), until: r.until, ...(r.list && { bytes: bytesOf(r.list) }), ...(why && { why }),
    }
  }
  /** With a ticket it begins; without one it goes on with what stopped. */
  async begin({ ticket: given, into, by = 'An agent' }: { ticket?: string; into?: string; by?: string }): Promise<Fetches> {
    return this.#turns.take('', async () => {
      const r = this.#live
      if (given === undefined) {
        if (r?.state === 'stopped') this.#goOn(r)
        return this.read()
      }
      const [, delivery, ticket] = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(aaat_[\w-]{43})$/.exec(given.trim()) ?? []
      ensure(delivery, 'SEND_TICKET')
      if (r?.delivery === delivery && r.ticket === ticket) {
        ensure(!into || into === r.project, 'TICKET_USED')
        if (r.state === 'stopped') this.#goOn(r)
        return this.read()
      }
      if (this.#over?.delivery === delivery) return this.read()
      // The site lets an account have one under way: with another ticket the one before is over, unless it only has to be told.
      ensure(r?.state !== 'placed', 'SEND_BUSY')
      const site = siteOf(this.#s.root), signal = AbortSignal.any([AbortSignal.timeout(this.#clock.begin), this.#cut.signal])
      const told = await new Door(site, delivery, ticket, this.#clock).how(signal).catch((e) => {
        throw new Fault(e instanceof DoorSays && e.status < 500 ? (failureOf(e)?.code ?? 'TICKET_REFUSED') : 'SITE_SILENT')
      })
      ensure(told.back, 'DELIVERY_KIND')
      ensure(told.state === 'open' || told.state === 'agreed', 'TICKET_USED')
      const mine = accountOf(this.#s.root)
      ensure(!mine || mine.id === told.account.id, 'SEND_ACCOUNT')
      const { project, joins } = await this.#place(site, told.account.id, told.back.project, into)
      if (joins) ensure((await mayEdit(this.#s, project)) === 'edit', 'AGENTS_LOOK_ONLY')
      if (r) await this.#clear(r)
      this.#write({ site, delivery, ticket, link: randomBytes(16).toString('base64url'), account: told.account, name: told.name ?? project, from: told.back.project, project, joins, by, until: told.until, state: 'asked' }, true)
      this.#tried = 0
      this.#wake()
      return this.read()
    })
  }
  /** The browser opens the link. Where it goes on to, with what it keeps; or the page. Nothing for a program that is no
   *  browser, and for a link that is over: an agent could carry the word of the site, or press yes here. */
  async visit(link: string, { word, lang }: { word?: string; lang?: string }, headers: IncomingHttpHeaders): Promise<{ to: string; cookie?: string } | { shown: Shown } | undefined> {
    if (headers['sec-fetch-mode'] !== 'navigate' || headers['sec-fetch-dest'] !== 'document' || this.#now?.link !== link) return
    const r = this.#live
    if (word !== undefined) {
      // The word leaves the address at once, good or not.
      const back = { to: `/online/${link}` }
      if (!r || !/^[\w-]{43}$/.test(word)) return back
      const told = await new Door(r.site, r.delivery, r.ticket, this.#clock, word).how(AbortSignal.any([AbortSignal.timeout(this.#clock.begin), this.#cut.signal])).catch(() => undefined)
      if (!told?.back?.carried || this.#now !== r) return back
      const cookie = randomBytes(32).toString('base64url')
      this.#keep(r, { word, browser: hash(cookie), lang: lang === 'vi' ? 'vi' : 'en', until: told.until, ...(r.state === 'asked' && { state: 'coming' }) })
      this.#wake()
      return { ...back, cookie }
    }
    if (this.#knows(headers)) return { shown: await this.#shown() }
    return r && { to: `${r.site}/arriving/${r.delivery}?back=${this.#port()}.${r.link}` }
  }
  /** The form of the page. */
  async answer(link: string, form: URLSearchParams, headers: IncomingHttpHeaders, answersIn: (form: URLSearchParams, asks: Compared['asks']) => Answers | undefined): Promise<{ to: string } | { shown: Shown } | undefined> {
    if (this.#now?.link !== link || !this.#knows(headers) || headers['sec-fetch-site'] !== 'same-origin') return
    return this.#turns.take('', async () => {
      const r = this.#live, back = { to: `/online/${link}` }
      if (!r) return back
      if (form.get('do') === 'stop') {
        if (r.state === 'placed') return back
        await new Door(r.site, r.delivery, r.ticket, this.#clock, r.word).stop(AbortSignal.timeout(this.#clock.begin)).catch(() => {}) // else it ends there by itself
        await this.#end(r, 'ended', 'You stopped it. Nothing was changed on this computer.')
        return back
      }
      if (r.state !== 'compare') return back
      const it = await this.#compared(r)
      if (form.get('do') !== 'yes' || it.seen !== form.get('seen')) return { shown: { ...(await this.#shown(it)), error: 'other_list' } }
      const keep = answersIn(form, it.asks)
      if (!keep) return { shown: { ...(await this.#shown(it)), error: 'open_question' } }
      this.#keep(r, { yes: { keep: { ...r.yes?.keep, ...keep }, at: it.at, before: it.before, takes: it.takes }, again: undefined, state: 'coming' })
      this.#wake()
      return back
    })
  }
  /** While something is under way the API stays open. */
  now = () => !!this.#live && this.#live.state !== 'stopped'
  resume() {
    if (this.#live) this.#wake()
  }
  async close() {
    this.#closed = true
    this.#cut.abort()
    this.#ring()
    await this.#loop
  }

  // ---- Where it goes, and what is known of the last time ----

  async #place(site: string, account: string, from: string, named?: string): Promise<{ project: string; joins: boolean }> {
    const kindOf = async (p: string) => (await projectInfo(p, this.#s).catch(() => undefined))?.kind
    // One that comes with the Studio is the same everywhere, and nothing else goes into it.
    if ((await kindOf(from)) === 'package') {
      ensure(!named || named === from, 'DELIVERY_ELSEWHERE')
      return { project: from, joins: true }
    }
    if (named) {
      const kind = await kindOf(named)
      ensure(kind === 'local' || kind === 'package', 'NOT_FOUND')
      ensure(kind === 'local', 'DELIVERY_ELSEWHERE')
      return { project: named, joins: true }
    }
    const rows = await this.#s.all("select project,detail from audit_events where event in ('sent','brought') order by seq desc limit 2000")
    for (const { project, detail } of rows) {
      const it = JSON.parse(detail as string)
      if (it.site === site && it.account === account && it.there.project === from && (await kindOf(project as string)) === 'local') return { project: project as string, joins: true }
    }
    return { project: newProjectId(), joins: false }
  }
  /** The list as it is read here: with this project in the place of the one it is there. */
  #contents(r: Live, since?: Since): Contents {
    const { into, ...fresh } = r.list!
    return r.joins ? { ...fresh, into: { project: r.project, from: r.from, without: into?.without ?? [], ...(since && { since: since.document }) } } : fresh
  }
  async #since(r: Live): Promise<Since | undefined> {
    const last = r.joins ? await lastOf(this.#s, r.project, r.site, r.account.id, r.from) : undefined
    if (!last?.models) return
    const name = nameOf(r.project, 'delivered', last.document + '.json')
    if (!(await this.#s.files.has(name))) {
      // What went from here is made again from its save, while the history has that.
      const made = last.event === 'sent' ? await this.#s.look((t) => documentOf(t, r.project, last.revision, last.without ?? [])).catch(() => undefined) : undefined
      if (!made || hash(made) !== last.document) return
      await this.#s.files.add(name, made)
    }
    return { document: last.document, models: last.models }
  }
  async #compared(r: Live) {
    const since = await this.#since(r), { at, it } = await compare(this.#s, r.project, this.#contents(r, since), since, r.yes?.keep)
    return { ...it, at, seen: fingerprint(it) }
  }

  // ---- The page ----

  #linkOf = (r: Live) => `http://127.0.0.1:${this.#port()}/online/${r.link}`
  #knows({ cookie = '' }: IncomingHttpHeaders) {
    const mine = /(?:^|; )aaa-studio-online=([\w-]{43})(?:;|$)/.exec(cookie)?.[1]
    return !!mine && !!this.#now?.browser && hash(mine) === this.#now.browser
  }
  async #shown(compared?: Shown['compared']): Promise<Shown> {
    const r = this.#live
    if (!r) {
      const { told, lang = 'en' } = this.#now as Over
      return { lang, state: told.state, name: told.name ?? '', ...(told.into && { into: told.into }), ...(told.same && { same: true }), ...(told.why && { why: told.why }) }
    }
    const { state, why } = this.read(), into = r.joins ? ((await projectInfo(r.project, this.#s).catch(() => undefined))?.name ?? r.project) : undefined
    const left = r.state === 'coming' && r.list ? (await missing(this.#s, r.project, r.list)).length : undefined
    return { lang: r.lang ?? 'en', state, name: r.name, into, list: r.list, ...(r.state === 'compare' && { compared: compared ?? (await this.#compared(r)) }), ...(r.again && { again: true }), ...(left !== undefined && { left }), ...(why && { why }) }
  }

  // ---- The file ----

  #write(next: Live | Over, must = false) {
    try {
      atomic(this.#file, JSON.stringify(next))
    } catch (e) {
      if (must) throw e
      console.error('How a project comes here could not be written:', (e as { code?: string }).code ?? (e as Error).message)
    }
    this.#now = next
  }
  #keep(r: Live, change: Partial<Live>) {
    if (this.#now === r) this.#write(Object.assign(r, change))
  }
  #goOn(r: Live) {
    this.#keep(r, { state: r.word ? 'coming' : 'asked', why: undefined })
    this.#tried = 0
    this.#wake()
  }
  async #end(r: Live, state: 'done' | 'ended', why?: string) {
    if (this.#now !== r) return
    const { name, account, into, bytes } = this.read()
    this.#why = undefined
    this.#write({ delivery: r.delivery, link: r.link, browser: r.browser, lang: r.lang, at: Date.now(), told: { state, name, account, ...(state === 'done' ? { project: r.project } : into && { into }), ...(bytes !== undefined && { bytes }), ...(into && state === 'done' && { into }), ...(r.same && { same: true }), ...(why && { why }) } })
    await this.#clear(r, state === 'done').catch((e) => console.error('Files of a delivery that is over were not taken away:', e))
  }
  /** What came, and is in no project: all of a new one that was not made; of another one what is only read at the end. */
  async #clear(r: Live, done = false) {
    const { files } = this.#s, remove = async (folder: string, stays: (name: string) => boolean = () => false) => {
      for (const f of await files.list(folder)) if (!stays(f.name)) await files.remove(f.name)
    }
    if (!done && !r.joins) return (await this.#s.get('select 1 from projects where id=?', r.project)) ? undefined : remove(nameOf(r.project))
    await remove(arrivingOf(r.project))
    await remove(nameOf(r.project, 'avatars', 'files')) // copied into the characters' own folders
    const rows = await this.#s.all("select detail from audit_events where project=? and event in ('sent','brought') order by seq desc limit ?", r.project, LAST), kept = new Set(rows.map((x) => JSON.parse(x.detail as string).document + '.json'))
    await remove(nameOf(r.project, 'delivered'), (name) => kept.has(name.slice(name.lastIndexOf('/') + 1)))
  }

  // ---- The loop ----

  #wake() {
    this.#woken = true
    this.#ring()
    if (!this.#closed) this.#loop ??= this.#run()
  }
  async #run() {
    while (!this.#closed) {
      this.#woken = false
      const r = this.#live, wait = await this.#step()
      // It was stopped, or another one took its place, while a file came.
      if (r && this.#now !== r && r.state !== 'placed') await this.#clear(r).catch(() => {})
      if (this.#woken || this.#closed) continue
      await new Promise<void>((ok) => {
        const timer = setTimeout(ok, wait).unref()
        this.#ring = () => { clearTimeout(timer); ok() }
      })
    }
  }
  /** One step, and after how many milliseconds the next. It does not throw. */
  async #step(): Promise<number> {
    const r = this.#live
    if (!r) return HOUR
    const door = new Door(r.site, r.delivery, r.ticket, this.#clock, r.word)
    try {
      if (r.state !== 'coming' && r.state !== 'placed') {
        if (r.state === 'stopped' && Date.now() < Date.parse(r.until)) return MINUTE
        // The user may have said no there.
        if (Date.now() > Date.parse(r.until) || (await door.how(this.#cut.signal)).state === 'ended') await this.#end(r, 'ended', NOT_HERE)
        this.#tried = 0
        return r.state === 'asked' ? this.#clock.watch : MINUTE
      }
      if (r.state === 'coming') await this.#come(r, door)
      if (this.#now === r && (r.state as Live['state']) === 'placed') {
        await door.finish(this.#cut.signal).catch((e) => {
          // It is here. The site did not hear of it in time: the next delivery asks where it could have known.
          if (meaning(e) === 'pause' || meaning(e) === 'wait') throw e
        })
        await this.#end(r, 'done')
      }
      this.#tried = 0
      this.#why = undefined
      return MINUTE
    } catch (e) {
      if (this.#closed || this.#now !== r) return 0
      const means = meaning(e)
      if ((means === 'pause' || means === 'wait' || means === 'again') && Date.now() < Date.parse(r.until) + HOUR) {
        this.#why = 'The Studio online does not answer just now. It is tried again by itself.'
        return means === 'wait' ? Math.max((e as DoorSays).after ?? MINUTE, this.#clock.least) : Math.min(this.#clock.pause * 2 ** this.#tried++, this.#clock.longest)
      }
      if (means === 'stopped') this.#keep(r, { state: 'stopped', why: wordsOf(e) })
      else await this.#end(r, 'ended', e instanceof DoorSays && e.message === 'DELIVERY_OVER' ? NOT_HERE : wordsOf(e))
      return MINUTE
    }
  }
  /** The list, the files that are not here, and then the project; or the page, when the user is needed once more. */
  async #come(r: Live, door: Door) {
    if (!r.list) {
      const list = readContents(await door.contents(this.#cut.signal))
      if (this.#now !== r) return
      this.#keep(r, { list })
    }
    const list = r.list!, all = filesOf(list), left = new Set(await missing(this.#s, r.project, list))
    if (r.joins && list.characters && left.size) await takeOwn(this.#s.files, r.project, list, left, (await going(this.#s, r.project, [])).flatMap((c) => [...c.from]))
    if (this.#now !== r) return
    for (const [h, { bytes }] of [...all].filter(([h]) => left.has(h)).sort(([, a], [, b]) => Number(b.as.has('document')) - Number(a.as.has('document')) || a.bytes - b.bytes)) {
      await takeListed(this.#s.files, r.project, list, h, door.bring(h, bytes, this.#cut.signal), String(bytes))
      if (this.#now !== r) return
      this.#tried = 0
    }
    const since = await this.#since(r), contents = this.#contents(r, since), { project, joins, by, delivery } = r, it = { project, contents, by, delivery }
    meant(contents, joins ? project : undefined)
    const ends = this.#ends(r, since)
    if (!joins) {
      const name = await freeName(this.#s, r.name)
      await putInPlace(this.#s, { ...it, name }, ends)
      await this.made(project)
      return this.#keep(r, { state: 'placed', name })
    }
    if (!r.yes || r.again) return this.#keep(r, { state: 'compare' })
    try {
      const { yes } = r
      await this.#s.inTurn(project, () => putInto(this.#s, it, since, yes, ends))
      this.#keep(r, { state: 'placed' })
    } catch (e) {
      if (failureOf(e)?.code !== 'DELIVERY_ASKS') throw e
      this.#keep(r, { state: 'compare', again: true }) // something was saved here since
    }
  }
  #ends(r: Live, last?: Since): Ends {
    const { site, account, from, delivery } = r, contents = this.#contents(r, last), { document, models } = sinceOf(contents, last)
    return {
      before: async (t) => {
        ensure(this.#now === r, 'DELIVERY_OVER') // it was stopped just now
        const was = await t.get("select detail from audit_events where project=? and event='brought' and subject=?", r.project, delivery)
        return was && Number(JSON.parse(was.detail as string).revision)
      },
      after: async (t, revision, made) => {
        if (!made) r.same = true
        await t.audit(r.project, 'brought', delivery, { site, account: account.id, revision, there: { project: from }, document, models, characters: !!contents.characters, notes: !!contents.notes, beside: besideIn(contents) })
      },
    }
  }
}
