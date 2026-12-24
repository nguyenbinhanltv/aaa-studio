// Sends a project of this computer to the user's own account online, with the ticket of receive_project there
// (docs/planning/project-online.md, AX14). The site decides: every step begins with how its door says the delivery stands, so
// that a sleep, a broken line and a new start of this program all go on in the same way, from the top.
//
//   beside   a ticket whose account is not known to be the user's. In memory only, and nothing but the question whose it is
//            goes there, until a browser that this computer sent has shown that its user is signed in to that account
//   live     the one sending of this computer, on disk: list, the yes on the site, files, done. Its account is proven
//   over     what became of it, for a day. The ticket is off the disk then
//
// One loop (#run) does the steps, one function writes the file (#write), and one table says what a refusal means (MEANS).
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import type { IncomingHttpHeaders } from 'node:http'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { port } from './client.ts'
import { bytesOf, filesOf, type Contents } from './delivery.ts'
import { ensure, Fault, fingerprint, hash, objectOf, Turns } from './db.ts'
import { Door, DoorSays, LineBroke, type Told } from './door.ts'
import { headOf } from './editor.ts'
import { failureOf, refusalOf, type Code } from './faults.ts'
import { atomic, type LocalStore } from './local.ts'
import { accountOf, remember, siteOf, type Account } from './online.ts'
import { projectInfo } from './packages.ts'
import { documentOf, kept, pack, type Pack } from './packing.ts'
import type { Stands } from './routes/store.ts'

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR
/** In milliseconds. A test makes them short. */
const CLOCK = {
  /** begin answers after this. */
  begin: 20 * SECOND,
  /** A word is good for so long, and the door is asked for it so often. */
  word: 10 * MINUTE, prove: SECOND,
  /** How often the door is asked for the yes: at first, and after `patient`. */
  soon: 3 * SECOND, patient: 2 * MINUTE, later: 10 * SECOND,
  /** During a file: whether it is still wanted. */
  watch: 10 * SECOND,
  /** After a broken line, doubling each time; and the most. */
  pause: 2 * SECOND, longest: MINUTE,
  /** The site breaks a call off after a quarter of an hour: a file that needs so long never gets there. */
  slow: 14 * MINUTE,
  quiet: MINUTE, answer: 5 * MINUTE,
  /** The least it is left alone when it asks for that. */
  least: SECOND,
}
const TRIES = 10

/** What one save has to send. The document is made again from the revision; its hash is in the list. */
interface Goes {
  revision: number
  saved: number
  without: string[]
  stays: Pack['stays']
  list: Contents
}
interface Live {
  site: string
  delivery: string
  ticket: string
  project: string
  /** The project there that it goes into; else it becomes a new one. */
  into?: string
  account: Account
  /** Newest first. The user may have said yes to an earlier one, which was still on the page. */
  lists: Goes[]
  /** "open": the list is not there yet, or the door has to be asked anew. */
  state: 'open' | 'listed' | 'agreed' | 'stopped'
  why?: string
  until: string
}
interface Over {
  delivery: string
  at: number
  told: Stands
}
interface Beside extends Pick<Live, 'site' | 'delivery' | 'ticket' | 'project' | 'into' | 'account' | 'until'> {
  pack: Pack
  without: string[]
  link: string
  /** The SHA-256 of the words that visits took along. */
  words: { sha: string; until: number }[]
  tries: number
  at: number
  /** Why nothing comes of it any more. */
  ended?: string
}

/** What a refusal of the door means. One that is not here stops the sending, in the door's words; a 5xx is a pause. */
const MEANS: Partial<Record<string, 'pause' | 'wait' | 'again' | 'ended'>> = {
  BUSY: 'pause', INTERNAL: 'pause',
  TOO_FAST: 'wait',
  // How it stands is not what this computer thought: it asks, and goes on from there.
  DELIVERY_FILES: 'again', DELIVERY_WAITS: 'again', DELIVERY_AGREED: 'again', DELIVERY_UNLISTED: 'again', DELIVERY_FILE: 'again', MISSING_ARTIFACT: 'again', CHECKSUM_FAILED: 'again',
  TICKET_REFUSED: 'ended', DELIVERY_OVER: 'ended', DELIVERY_NEWER: 'ended', DELIVERY_MISMATCH: 'ended',
  // The site ends a delivery with a file that it can never take.
  INVALID_GLB: 'ended', EXTERNAL_URI: 'ended', JSON_LIMIT: 'ended', RIGHTS_FORBIDDEN: 'ended', DELIVERY_LIMIT: 'ended',
}
/** It cannot go on without the user. */
class Stop extends Error {}
/** The door takes what comes, and says the same as before, or wants more than there is. */
class Circle extends Stop {}
/** The most steps without a pause: the list, a hundred models, the document, the end, and as many again for what is asked anew. */
const STEPS = 250
const meaning = (e: unknown) => (e instanceof LineBroke ? 'pause' : e instanceof Circle ? 'again' : e instanceof DoorSays ? (MEANS[e.message] ?? (e.status >= 500 ? 'pause' : 'stopped')) : 'stopped')
const wordsOf = (e: unknown) => {
  if (e instanceof Stop) return e.message
  const known = failureOf(e) // a code of the door is one of ours, or of a newer site
  if (known) return `${known.message} ${known.hint}`.trim()
  if (e instanceof DoorSays) return `The Studio online refused it (${e.message}), for a reason this older Studio does not know.`
  console.error('A sending stopped:', e)
  return refusalOf('INTERNAL').message
}

const ENDED = 'You said no or stopped it, a new one took its place, or its time was over. Nothing was made or changed.'
const NO_LINE = 'The Studio online does not answer just now. It is tried again by itself.'
const NO_ROOM = 'The Studio online cannot take it just now. It is tried again by itself.'
const LOOK_THERE = 'You had said yes to this delivery, and the Studio online tells no more how it ended. Look there whether the project has come before you send it again.'
const OUT_OF_REACH = 'The Studio online could not be reached before the time of this delivery was over. Look there whether the project has come.'
const OTHER_LIST = 'Another list stands there: somebody else has the ticket. Nothing of yours was sent. Press No on the page, then begin again.'
const USED = `${refusalOf('TICKET_USED').message} ${refusalOf('TICKET_USED').hint}`
const OTHER_YES = 'The yes was to another list. No file was sent.'
/** Why a model cannot go, or the whole project. */
const CANNOT: Partial<Record<Code, string>> = {
  BODY_LIMIT: 'It is larger than the Studio online takes: 90 MB for a model, 32 MB for the rest of a project.',
  BAD_INPUT: 'Its name or its rights hold something that cannot be sent.',
}
const cannotWords = (code: Code) => CANNOT[code] ?? refusalOf(code).message

const pause = (ms: number, signal?: AbortSignal) => sleep(ms, true, { signal, ref: false }).catch(() => false)
const size = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
const pageOf = (at: Pick<Live, 'site' | 'delivery'>) => `${at.site}/arriving/${at.delivery}`
const goesOf = ({ revision, saved, stays, list }: Pack, without: string[]): Goes => ({ revision, saved, stays, list, without })
const listedAs = (r: Live, told: Told) => r.lists.find((l) => fingerprint(l.list) === told.listed)
const stopsIt = (p: Pack) =>
  p.cannot ? cannotWords(p.cannot) : p.models.some((m) => m.cannot) ? `${p.models.filter((m) => m.cannot).map((m) => m.name).join(', ')} cannot go: see "cannot". Nothing was asked and nothing was sent. The user decides whether the rest goes without it.` : undefined

export class Sending {
  #s: LocalStore
  #port: () => number
  #clock: typeof CLOCK
  #file: string
  #now: Live | Over | undefined
  #beside: Beside | undefined
  /** The link of the ticket whose account was proven last: pressed again, it leads to the same page. */
  #led: { link: string; to: string } | undefined

  // Of the sending that is live, in memory only.
  #why: string | undefined
  #sent: number | undefined
  #since = 0
  #tried = { pause: 0, again: 0, hash: '', cut: 0, slow: 0, checked: false }

  /** One ticket at a time: what two calls find, and which of them takes the place. */
  #turns = new Turns()
  #loop: Promise<void> | undefined
  #woken = false
  #ring = () => {}
  /** Cuts what is on the line. */
  #cut = new AbortController()
  #closed = false

  constructor(s: LocalStore, { port: at = port, clock = {} }: { port?(): number; clock?: Partial<typeof CLOCK> } = {}) {
    this.#s = s
    this.#port = at
    this.#clock = { ...CLOCK, ...clock }
    this.#file = join(s.root, 'sessions', 'sending.json')
    try {
      this.#now = JSON.parse(readFileSync(this.#file, 'utf8'))
    } catch {} // none, or one that says nothing: the site ends its delivery by itself
  }

  // ---- What the rows ask (server.ts) ----

  /** How it stands with a project. Nobody is asked. */
  async read(project: string): Promise<Stands> {
    const now = this.#standing(project)
    return now ? this.#newer(now) : this.#look(project, [])
  }
  /** It is online; and what was saved since is not. */
  async #newer(now: Stands): Promise<Stands> {
    const online = now.state === 'done' && now.revision < (await headOf(this.#s, now.project)) ? await this.#online(now.project, false) : undefined
    return online ? { ...now, online } : now
  }
  /** Goes on until the user is needed. */
  async begin(project: string, { ticket, without: named }: { ticket?: string; without?: string[] }): Promise<Stands> {
    // Some programs fill in every field: an empty list says nothing, and what was kept back before stays here.
    const without = named?.length ? named : undefined
    const end = AbortSignal.timeout(this.#clock.begin)
    const told = await this.#turns.take('', () => (ticket === undefined ? this.#again(project, without) : this.#offer(project, ticket, without, end)))
    if (!told) while (this.#live?.project === project && this.#live.state === 'open' && !end.aborted && !this.#closed) await pause(50)
    const now = told ? await this.#newer(told) : await this.read(project), went = now.models.filter((m) => without?.includes(m.id)).map((m) => m.name)
    if (!went.length) return now
    // They had said yes already, to a list with a model that shall stay here now.
    ensure(this.#live?.project !== project || this.#live.state !== 'agreed', 'DELIVERY_AGREED')
    return { ...now, why: `${went.join(', ')} went along: the user had said yes to that before.` }
  }
  /** Where a browser that opened the link goes on to. A program that is no browser gets nothing: only its user's own browser
   *  is signed in to the account, and an agent with the word could carry it to whoever planted the ticket. Every browser says
   *  these two of itself since 2023; one that does not is not told apart from a program. */
  visit(link: string, headers: IncomingHttpHeaders): string | undefined {
    if (headers['sec-fetch-mode'] !== 'navigate' || headers['sec-fetch-dest'] !== 'document') return
    const c = this.#candidate
    if (this.#led?.link === link) return this.#led.to
    if (!c || c.link !== link || c.ended) return
    const word = randomBytes(32).toString('base64url')
    c.words = [...c.words.slice(-9), { sha: hash(word), until: Date.now() + this.#clock.word }]
    this.#wake()
    return `${pageOf(c)}?computer=${word}`
  }
  /** The project that is on its way, waits for the yes, or for a visit. */
  now(): string | undefined {
    const r = this.#live, c = this.#candidate
    return r && r.state !== 'stopped' ? r.project : c && !c.ended ? c.project : undefined
  }
  /** Goes on with what was under way when this program ended the last time. */
  resume() {
    const dir = join(this.#s.root, 'sessions')
    // A write that was cut off left the ticket in a file of its own.
    if (existsSync(dir)) for (const name of readdirSync(dir)) if (/^sending\.json\..*\.tmp$/.test(name)) rmSync(join(dir, name), { force: true })
    if (this.#now) this.#fresh()
  }
  /** Cuts what is under way. The record stays for the next start. */
  async close() {
    this.#closed = true
    this.#cut.abort()
    this.#ring()
    await this.#loop
  }

  // ---- What is there ----

  get #live() {
    return this.#now && 'ticket' in this.#now ? this.#now : undefined
  }
  get #result() {
    return this.#now && 'told' in this.#now && Date.now() - this.#now.at < DAY ? this.#now : undefined
  }
  get #candidate() {
    if (this.#beside && Date.now() > Date.parse(this.#beside.until)) this.#beside = undefined
    return this.#beside
  }
  /** What went to a project there the last time from here, or, with none named, to any: as #done wrote it down. */
  async #last(project: string, site: string, account: string | undefined, into?: string): Promise<{ at: number; there: string; document: string; without: string[] } | undefined> {
    const rows = await this.#s.all("select created,detail from audit_events where project=? and event='sent' order by seq desc limit 200", project)
    for (const { created, detail } of rows) {
      const { site: to, account: whose, there, document, without = [] } = JSON.parse(detail as string)
      if (to === site && whose === account && (!into || there.project === into)) return { at: Number(created), there: there.project, document, without }
    }
  }
  /** Where the project is online already, and whether it is another here since. */
  async #online(project: string, shipped: boolean): Promise<Stands['online']> {
    const site = siteOf(this.#s.root), last = await this.#last(project, site, accountOf(this.#s.root)?.id)
    if (!last) return shipped ? { project, link: `${site}/studio?project=${project}` } : undefined
    const now = await this.#s.look(async (t) => documentOf(t, project, await headOf(t, project), last.without)), changed = hash(now) !== last.document
    // Of a model that was kept back nobody knows here how it stands there.
    return { project: last.there, link: `${site}/studio?project=${last.there}`, sent: new Date(last.at).toISOString(), ...((changed || !last.without.length) && { changed }) }
  }
  #standing(project: string): Stands | undefined {
    const live = this.#live?.project === project ? this.#live : undefined, over = this.#result?.told.project === project ? this.#result : undefined
    const c = this.#candidate?.project === project ? this.#candidate : undefined
    if (live?.state === 'agreed') return this.#tell(live)
    // The newest is meant. That an earlier delivery ended is no news while its follower waits for the user.
    if (c && !(c.ended && live) && !(over && over.at > c.at && over.told.state === 'done')) return this.#tellBeside(c)
    return live ? this.#tell(live) : over?.told
  }
  #tell(r: Live): Stands {
    const [{ list, revision, saved, stays }] = r.lists, { state } = r, why = r.why ?? this.#why
    return {
      project: r.project, state: state === 'open' || state === 'agreed' ? 'sending' : state, name: list.name, revision, saved: new Date(saved).toISOString(), bytes: bytesOf(list),
      models: list.models.map((m) => ({ id: m.id, name: m.label, bytes: m.bytes, onlyHere: m.rights.scope === 'private' })), stays, ...(r.into && { into: r.into }),
      account: { name: r.account.name, email: r.account.email }, link: pageOf(r), until: r.until,
      ...(state === 'agreed' && this.#sent !== undefined && { sent: this.#sent, of: bytesOf(list) }), ...(why && { why }),
    }
  }
  #tellBeside(c: Beside): Stands {
    return {
      ...this.#tellPack(c.project, c.pack), state: c.ended ? 'ended' : 'account', ...(c.into && { into: c.into }),
      ...(c.ended ? { why: c.ended } : { link: `http://127.0.0.1:${this.#port()}/online/${c.link}`, until: c.until }),
    }
  }
  #tellPack(project: string, p: Pack, why = stopsIt(p)): Stands {
    return {
      project, state: 'look', name: p.name, revision: p.revision, saved: new Date(p.saved).toISOString(), bytes: p.bytes,
      models: p.models.map(({ cannot, ...m }) => ({ ...m, ...(cannot && { cannot: cannotWords(cannot) }) })), stays: p.stays, ...(why && { why }),
    }
  }

  // ---- What a call begins ----

  async #look(project: string, without: string[]): Promise<Stands> {
    const { kind } = await projectInfo(project, this.#s)
    ensure(kind === 'package' || kind === 'local', 'NOT_EDITABLE')
    ensure(await headOf(this.#s, project), 'SEND_UNSAVED')
    const online = await this.#online(project, kind === 'package')
    return { ...this.#tellPack(project, await pack(this.#s, project, { without })), ...(online && { online }) }
  }
  /** Without a ticket: on with what had stopped. With other models left out, the user gets a new list. */
  async #again(project: string, without?: string[]): Promise<Stands | undefined> {
    const live = this.#live?.project === project ? this.#live : undefined, c = this.#candidate?.project === project && !this.#candidate.ended ? this.#candidate : undefined
    if (without && live?.state !== 'agreed') {
      if (!live && !c) return this.#look(project, without)
      const p = await this.#pack((c ?? live)!, without)
      if (stopsIt(p)) return this.#tellPack(project, p)
      if (c) Object.assign(c, { pack: p, without })
      else if (live) this.#list(live, goesOf(p, without))
    }
    if (live?.state === 'stopped') this.#keep(live, { state: 'open', why: undefined })
    if (live?.state === 'open') this.#fresh()
  }
  async #pack({ project, into, site, account }: Pick<Live, 'project' | 'into' | 'site' | 'account'>, without: string[]) {
    return pack(this.#s, project, { without, ...(into && { into: { project: into, since: (await this.#last(project, site, account.id, into))?.document } }) })
  }
  async #offer(project: string, given: string, named: string[] | undefined, end: AbortSignal): Promise<Stands | undefined> {
    const [, delivery, ticket] = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(aaat_[\w-]{43})$/.exec(given.trim()) ?? []
    ensure(!/^aaat_[\w-]{43}$/.test(given.trim()), 'SITE_OLDER') // the first tickets did not say of which delivery they are
    ensure(delivery, 'SEND_TICKET')
    const { kind } = await projectInfo(project, this.#s)
    ensure(kind === 'package' || kind === 'local', 'NOT_EDITABLE')
    ensure(await headOf(this.#s, project), 'SEND_UNSAVED')
    const site = siteOf(this.#s.root), same = this.#live, over = this.#result, before = this.#candidate
    const without = named ?? (same?.delivery === delivery ? same.lists[0].without : before?.delivery === delivery ? before.without : [])
    if (same && same.delivery === delivery && same.ticket === ticket) {
      ensure(same.project === project, 'TICKET_USED')
      const p = await this.#pack(same, without)
      if (stopsIt(p)) return this.#tellPack(project, p)
      this.#list(same, goesOf(p, without))
      if (same.state === 'stopped') this.#keep(same, { state: 'open', why: undefined })
      this.#fresh()
      return
    }
    if (over?.delivery === delivery) {
      ensure(over.told.project === project, 'TICKET_USED')
      return over.told
    }
    const at = { site, delivery, ticket }, signal = AbortSignal.any([end, this.#cut.signal])
    const told = await this.#door(at).how(signal).catch((e) => {
      throw new Fault(e instanceof DoorSays && e.status < 500 ? (failureOf(e)?.code ?? 'TICKET_REFUSED') : 'SITE_SILENT')
    })
    ensure(told.computer !== undefined, 'SITE_OLDER')
    ensure(told.state === 'open', 'TICKET_USED')
    const { account, until, into } = told, mine = accountOf(this.#s.root)
    ensure(!mine || mine.id === account.id, 'SEND_ACCOUNT') // a ticket and a visit do not change who is known: the ticket may be planted
    ensure(kind !== 'package' || into, 'SEND_SHIPPED')
    ensure(!into || into === project || (kind !== 'package' && (await projectInfo(into, this.#s)).kind !== 'package'), 'DELIVERY_ELSEWHERE')
    const p = await this.#pack({ project, into, site, account }, without), goes = goesOf(p, without)
    if (stopsIt(p)) return this.#tellPack(project, p)
    await this.#free(signal)
    const was = this.#candidate
    if (mine) {
      this.#take({ ...at, project, into, account, until, lists: [goes], state: 'open' })
      return
    }
    // The same ticket again: the link that the user has stays good, and a visit counts.
    const asked = was && was.delivery === delivery && was.ticket === ticket && !was.ended ? { link: was.link, words: was.words } : { link: randomBytes(16).toString('base64url'), words: [] }
    this.#beside = { ...at, ...asked, project, into, account, until, pack: p, without, tries: 0, at: Date.now() }
    this.#wake()
  }
  /** Another one may take the place of the one that is live, unless the user has said yes to that. */
  async #free(signal: AbortSignal) {
    const r = this.#live
    if (!r) return
    if (r.site !== siteOf(this.#s.root)) return // the user has gone to another one
    const told = await this.#door(r).how(signal).catch((e) => {
      if (!(e instanceof DoorSays) || e.status >= 500 || ['pause', 'wait'].includes(meaning(e))) throw new Fault('SEND_BUSY') // else nothing comes of it
    })
    const ours = told && listedAs(r, told)
    if (ours && told.state === 'done') await this.#done(r, ours, told)
    else ensure(told?.state !== 'agreed', 'SEND_BUSY')
  }
  /** The one place where a sending begins: its account is proven. */
  #take(r: Live) {
    this.#write(r, true)
    this.#cut.abort()
    if (!this.#closed) this.#cut = new AbortController()
    this.#beside = undefined
    this.#fresh()
  }
  #list(r: Live, goes: Goes) {
    if (r.state === 'agreed' || fingerprint(r.lists[0].list) === fingerprint(goes.list)) return
    this.#keep(r, { lists: [goes, ...r.lists].slice(0, 10), state: 'open', why: undefined })
  }

  // ---- The file ----

  /** The one place that writes. The first write of a sending has to be there before anything goes. One that fails later is
   *  no reason to stop: after a new start the door says how it stands. */
  #write(next: Live | Over, must = false) {
    try {
      atomic(this.#file, JSON.stringify(next))
    } catch (e) {
      if (must) throw e
      console.error('How a sending stands could not be written:', (e as { code?: string }).code ?? (e as Error).message)
    }
    this.#now = next
  }
  /** Not of one whose place another has taken meanwhile. */
  #keep(r: Live, change: Partial<Live>) {
    const was = JSON.stringify(r)
    if (this.#now === r && JSON.stringify(Object.assign(r, change)) !== was) this.#write(r)
  }
  #stop(r: Live, why: string) {
    this.#keep(r, { state: 'stopped', why })
    return HOUR
  }
  #end(r: Live, { state, ...more }: Pick<Stands, 'state' | 'link' | 'why'>) {
    const { link, until, sent, of, why, ...told } = this.#tell(r)
    if (this.#now === r) this.#write({ delivery: r.delivery, at: Date.now(), told: { ...told, state, ...more } })
    return HOUR
  }

  // ---- The loop ----

  /** A call came, or a visit: what failed until now counts no more. */
  #fresh() {
    this.#tried = { pause: 0, again: 0, hash: '', cut: 0, slow: 0, checked: false }
    this.#why = this.#sent = undefined
    this.#since = performance.now()
    this.#wake()
  }
  #wake() {
    this.#woken = true
    this.#ring()
    if (!this.#closed) this.#loop ??= this.#run()
  }
  /** Each step says after how many milliseconds it wants to be called again. Neither throws. */
  async #run() {
    let go = 0, prove = 0
    while (!this.#closed) {
      if (this.#woken) go = prove = 0
      this.#woken = false
      if (performance.now() >= go) go = (await this.#go()) + performance.now()
      if (performance.now() >= prove) prove = (await this.#prove()) + performance.now()
      if (this.#woken || this.#closed) continue
      await new Promise<void>((ok) => {
        const timer = setTimeout(ok, Math.max(0, Math.min(go, prove) - performance.now())).unref()
        this.#ring = () => { clearTimeout(timer); ok() }
      })
    }
  }
  #door = (at: Pick<Live, 'site' | 'delivery' | 'ticket'>) => new Door(at.site, at.delivery, at.ticket, this.#clock)
  /** As long as the door asks to be left alone. */
  #after = (e: unknown) => Math.min(Math.max((e as DoorSays).after ?? MINUTE, this.#clock.least), 15 * MINUTE)
  #pause = (tries: number) => Math.min(this.#clock.pause * 2 ** tries, this.#clock.longest)

  /** The ticket beside: whether the browser came there with a word of ours. */
  async #prove(): Promise<number> {
    const c = this.#candidate
    if (!c || c.ended) return HOUR
    c.words = c.words.filter((w) => w.until > Date.now())
    if (!c.words.length) return HOUR // until a visit
    try {
      const told = await this.#door(c).how(this.#cut.signal)
      if (this.#beside !== c || c.ended) return 0
      c.tries = 0
      if (told.state !== 'open') c.ended = told.state === 'ended' ? ENDED : USED
      else if (c.words.some((w) => w.sha === told.computer)) return await this.#proven(c, told)
    } catch (e) {
      if (this.#beside !== c) return 0
      const means = meaning(e)
      if (means === 'wait') return this.#after(e)
      if (means === 'pause' || means === 'again') return this.#pause(c.tries++)
      c.ended = wordsOf(e)
    }
    return this.#clock.prove
  }
  #proven = (c: Beside, told: Told) =>
    this.#turns.take('', async () => {
      try {
        await this.#free(this.#cut.signal)
      } catch {
        return this.#clock.later // the user said yes to the one before: that goes first
      }
      if (this.#beside === c && !c.ended) {
        const { site, delivery, ticket, project, into, account } = c
        this.#take({ site, delivery, ticket, project, into, account, until: told.until, lists: [goesOf(c.pack, c.without)], state: 'open' })
        this.#led = { link: c.link, to: pageOf(c) }
      }
      return 0
    })

  /** The sending that is live: one step after the other, until it has to wait. */
  async #go(): Promise<number> {
    const r = this.#live
    if (!r) {
      if (this.#now && !this.#result) this.#forget()
      return HOUR
    }
    const late = Date.now() > Date.parse(r.until) + HOUR
    if (r.state === 'stopped') return late ? this.#end(r, { state: 'ended', why: r.why }) : HOUR
    const door = this.#door(r)
    try {
      let told = await door.how(this.#cut.signal)
      this.#why = undefined
      for (let steps = STEPS; ; steps--) {
        const next = await this.#step(r, told, door)
        if (this.#now !== r) return 0
        if (typeof next !== 'number') {
          if (!steps || where(next) === where(told)) throw new Circle('The Studio online takes what is sent, but does not go on. Try again in a while.')
          told = next
          this.#tried.pause = 0 // something came there: the next break is a new one
          continue
        }
        this.#tried.pause = 0
        return next
      }
    } catch (e) {
      if (this.#closed || this.#now !== r) return 0
      const means = meaning(e)
      if (means === 'wait') return this.#after(e)
      if (means === 'pause') {
        if (late) return this.#end(r, { state: 'ended', why: OUT_OF_REACH })
        this.#why = e instanceof DoorSays ? NO_ROOM : NO_LINE
        return this.#pause(this.#tried.pause++)
      }
      if (means === 'again' && ++this.#tried.again < 3) return this.#clock.pause
      // The site knows a ticket for a day after the end: this computer may have missed that everything came.
      const missed = r.state === 'agreed' && e instanceof DoorSays && e.message === 'TICKET_REFUSED'
      return means === 'ended' ? this.#end(r, { state: 'ended', why: missed ? LOOK_THERE : wordsOf(e) }) : this.#stop(r, wordsOf(e))
    }
  }
  /** What the door said, and what this computer does then: it answers with what the door says next, or how long to wait. */
  async #step(r: Live, told: Told, door: Door): Promise<Told | number> {
    const ours = listedAs(r, told), { state, until } = told
    if (state === 'ended') return this.#end(r, { state, why: ENDED })
    if (state === 'open' || (state === 'listed' && ours && ours !== r.lists[0])) {
      this.#keep(r, { state: 'open', until })
      return door.list(r.lists[0].list, this.#cut.signal)
    }
    if (!ours) return this.#stop(r, state === 'listed' ? OTHER_LIST : OTHER_YES)
    if (state === 'listed') {
      if (r.state !== 'listed') this.#since = performance.now()
      this.#keep(r, { state, until })
      // The page says what a project that comes again changes, so it has the document before the yes.
      if (told.missing?.length) return this.#send(r, told, door)
      return performance.now() - this.#since < this.#clock.patient ? this.#clock.soon : this.#clock.later
    }
    if (state === 'done') return this.#done(r, ours, told)
    this.#agreed(r, ours, until)
    return this.#send(r, told, door)
  }
  /** They said yes to a list of this computer, signed in: from now on their account is known here. */
  #agreed(r: Live, ours: Goes, until: string) {
    if (this.#now !== r || r.state === 'agreed') return
    if (siteOf(this.#s.root) === r.site) {
      remember(this.#s.root, r.account)
      if (this.#beside && this.#beside.account.id !== r.account.id) this.#beside.ended = wordsOf(new Fault('SEND_ACCOUNT'))
    }
    this.#keep(r, { state: 'agreed', lists: [ours], until })
  }
  async #done(r: Live, ours: Goes, told: Told) {
    this.#agreed(r, ours, told.until)
    const { site, account, delivery, project } = r, { list, revision, without } = ours
    await this.#s.tx(async (t) => {
      if (await t.get("select 1 from audit_events where project=? and event='sent' and subject=?", project, delivery)) return
      await t.audit(project, 'sent', delivery, { site, account: account.id, revision, there: { project: told.project, revision: told.revision }, document: list.document.hash, without, listed: told.listed })
    })
    return this.#end(r, { state: 'done', link: `${site}/studio?project=${told.project}` })
  }
  #forget() {
    rmSync(this.#file, { force: true })
    this.#now = undefined
  }

  // ---- One file ----

  /** The next file that is missing there, the document first, then the smallest; with none, the end. */
  async #send(r: Live, told: Told, door: Door): Promise<Told> {
    const [{ list }] = r.lists, missing = new Set(told.missing), all = [...filesOf(list)].map(([hash, { bytes, model }]) => ({ hash, bytes, model }))
    const left = all.filter((f) => missing.has(f.hash)).sort((a, b) => Number(a.model) - Number(b.model) || a.bytes - b.bytes)
    const here = (this.#sent = bytesOf(list) - left.reduce((sum, f) => sum + f.bytes, 0)), [f] = left
    if (!f) return door.finish(this.#cut.signal)
    if (this.#tried.hash !== f.hash) Object.assign(this.#tried, { hash: f.hash, cut: 0, slow: 0, checked: false })
    const tried = this.#tried, name = f.model ? list.models.find((m) => m.hash === f.hash)!.label : 'the document', over = new AbortController()
    let moved = 0
    const began = performance.now(), watch = this.#watch(door, told.state, over)
    try {
      return await door.file(f.hash, f.bytes, this.#parts(r, f, name), {
        signal: AbortSignal.any([this.#cut.signal, over.signal]),
        sent: (n) => { this.#sent = here + n; moved = performance.now() },
      })
    } catch (e) {
      this.#sent = here
      if (over.signal.aborted && !this.#cut.signal.aborted) return door.how(this.#cut.signal) // nobody wants it any more
      if (e instanceof DoorSays && e.message === 'DELIVERY_FILE') {
        if (tried.checked) throw new Stop(wordsOf(e))
        tried.checked = true
        for await (const _ of this.#parts(r, f, name)); // it is as the list says, or this throws
      }
      if (moved && !this.#cut.signal.aborted && e instanceof LineBroke) {
        if (moved - began >= this.#clock.slow && ++tried.slow === 2) throw new Stop(`The line is too slow for ${name}, ${size(f.bytes)}.`)
        if (++tried.cut === TRIES) throw new Stop(`The line broke ${TRIES} times on the way of ${name}, ${size(f.bytes)}.`)
      }
      throw e
    } finally {
      over.abort()
      await watch
    }
  }
  async *#parts(r: Live, f: { hash: string; bytes: number; model: boolean }, name: string): AsyncGenerator<Buffer> {
    try {
      if (f.model) return yield* kept(this.#s.files, objectOf(r.project, f.hash), f)
      const [{ revision, without }] = r.lists, document = await this.#s.look((t) => documentOf(t, r.project, revision, without))
      if (hash(document) !== f.hash) throw new Stop('The document cannot be made again as it was when the list was sent. Stop this delivery on its page, then begin again.')
      yield document
    } catch (e) {
      throw e instanceof Fault ? new Stop(`The file of ${name} on this computer is missing or damaged, so it cannot go.`) : e
    }
  }
  /** While a file is on the line: the user may have stopped it. */
  async #watch(door: Door, state: Told['state'], over: AbortController) {
    while (await pause(this.#clock.watch, over.signal)) {
      const told: Told | Error = await door.how(over.signal).catch((e) => e)
      if (told instanceof Error ? told instanceof DoorSays && meaning(told) === 'ended' : told.state !== state) over.abort()
    }
  }
}
/** What tells one answer of the door from the next: a step that changed nothing is not done again and again. */
const where = (t: Told) => fingerprint([t.state, t.listed ?? '', t.missing ?? []])
