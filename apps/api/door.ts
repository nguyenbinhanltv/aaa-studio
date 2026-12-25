// The line to the door of one delivery at the Studio online (apps/host/deliveries.ts), for the computer that sends
// (sending.ts) or fetches (fetching.ts). Each call has its own connection, and an end: nothing here waits longer than its limits. The ticket is in one
// header of these calls. It is in no error, so that no log can have it.
import { request as http, type IncomingMessage } from 'node:http'
import { request as https } from 'node:https'
import { z } from 'zod'
import { hash } from './db.ts'
import type { Contents } from './delivery.ts'
import { STUDIO } from './version.ts'

/** A name as somebody else wrote it, in one line and of a length one can read. */
const oneLine = z.string().transform((v) => v.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 120))
/** What the door says of a delivery. A newer site may tell more, which is not looked at. Nothing here is more than a fact:
 *  what is told to the user and the agent in sentences is said by this computer. */
const Told = z.object({
  delivery: z.string(),
  state: z.enum(['open', 'listed', 'agreed', 'done', 'ended']),
  until: z.iso.datetime(),
  account: z.object({ id: z.string().max(200), name: oneLine, email: oneLine }),
  /** The SHA-256 of the word that came with a browser of the account's person. An older site does not tell it. */
  computer: z.string().nullish(),
  /** The fingerprint of the list that stands there. */
  listed: z.string().nullish(),
  missing: z.array(z.string()).optional(),
  /** The project there that it goes into. Without it, it becomes a new one. */
  into: z.string().regex(/^[\w-]{1,80}$/).optional(),
  project: z.string().regex(/^[\w-]{1,80}$/).optional(),
  name: oneLine.optional(),
  /** It goes from there to this computer: which project, and whether the word of this call is the one the browser took along. */
  back: z.object({ project: z.string().regex(/^[\w-]{1,80}$/), carried: z.boolean() }).optional(),
  revision: z.number().optional(),
})
export type Told = z.output<typeof Told>
const Refusal = z.object({ code: z.string().regex(/^[A-Z][A-Z_]{1,39}$/) })

/** The door refused. Its code, the message as in a Fault, is all that is taken from it: the words for it are this computer's
 *  (faults.ts). */
export class DoorSays extends Error {
  status: number
  /** How long it asks to wait, in milliseconds. */
  after?: number
  constructor(status: number, code: string, after?: number) {
    super(code)
    this.status = status
    this.after = after
  }
}
/** No answer, half of one, or one that is not the door's: of something on the way, or of a site that is just starting. */
export class LineBroke extends Error {}

export interface Limits {
  /** Without a byte moving, in milliseconds. */
  quiet: number
  /** For the answer, once all is sent: the site checks a file then, or puts the project in place. */
  answer: number
}
interface Sent {
  type: string
  bytes: number
  parts: AsyncIterable<Buffer> | Iterable<Buffer>
  headers?: Record<string, string>
  sent?(bytes: number): void
}
/** Small, so that on a slow line too something moves within the limit. */
const SLICE = 64 * 1024
/** It names each file that is missing there. */
const ANSWER = 4 * 1024 ** 2

export class Door {
  #at: string
  #ticket: string
  #limits: Limits
  #word?: string
  /** `word`: what the user's browser brought from the site, for a project that comes from there (fetching.ts). */
  constructor(site: string, delivery: string, ticket: string, limits: Partial<Limits> = {}, word?: string) {
    this.#at = `${site}/api/v1/deliveries/${delivery}`
    this.#ticket = ticket
    this.#word = word
    this.#limits = { quiet: 60_000, answer: 5 * 60_000, ...limits }
  }
  how = (signal?: AbortSignal) => this.#ask('', undefined, signal)
  /** `last`: the delivery after which both sides had the same. A site that is older does not look at it. */
  list(list: Contents, last?: string, signal?: AbortSignal) {
    const body = Buffer.from(JSON.stringify(list))
    return this.#ask('', { type: 'application/json', bytes: body.length, parts: [body], ...(last && { headers: { 'Studio-Last': last } }) }, signal)
  }
  file = (hash: string, bytes: number, parts: AsyncIterable<Buffer>, { sent, signal }: { sent(bytes: number): void; signal: AbortSignal }) =>
    this.#ask('/files/' + hash, { type: 'application/octet-stream', bytes, parts, sent }, signal)
  finish = (signal?: AbortSignal) => this.#ask('/finish', { type: 'application/json', bytes: 0, parts: [] }, signal)
  /** For one that comes from there: only a browser that this computer's own link sent there may bring its word back. */
  meet(link: string, signal?: AbortSignal) {
    const body = Buffer.from(JSON.stringify({ link: hash(link) }))
    return this.#ask('', { type: 'application/json', bytes: body.length, parts: [body] }, signal)
  }
  /** The user stopped, here, one that comes from there. */
  stop = (signal?: AbortSignal) => this.#ask('/stop', { type: 'application/json', bytes: 0, parts: [] }, signal)
  /** The list of what comes from there. */
  async contents(signal?: AbortSignal): Promise<unknown> {
    const parts: Buffer[] = []
    for await (const part of this.#get('/contents', ANSWER, signal)) parts.push(part)
    try {
      return JSON.parse(Buffer.concat(parts).toString())
    } catch {
      throw new LineBroke('The answer is not the door\'s.')
    }
  }
  /** One file of it. What comes is checked by who keeps it. */
  bring = (hash: string, bytes: number, signal?: AbortSignal) => this.#get('/files/' + hash, bytes, signal)
  async *#get(path: string, most: number, signal?: AbortSignal): AsyncGenerator<Buffer> {
    const to = this.#at + path, req = (to.startsWith('https:') ? https : http)(to, { agent: false, signal, headers: this.#headers() })
    let timer: NodeJS.Timeout | undefined
    const quiet = () => {
      clearTimeout(timer)
      timer = setTimeout(() => req.destroy(Object.assign(Error(), { code: 'nothing moved' })), this.#limits.quiet).unref()
    }
    try {
      quiet()
      const res = await line(new Promise<IncomingMessage>((ok, fail) => req.on('error', fail).on('close', () => fail(Error('closed'))).on('response', ok).end()))
      if (res.statusCode !== 200) said(res, await line(read(res))) // it throws what the door says
      const parts = res[Symbol.asyncIterator]()
      for (let size = 0; ; quiet()) {
        const { done, value } = await line(parts.next())
        if (done) return
        if ((size += value.length) > most) throw new LineBroke('More came than was said.')
        yield value
      }
    } finally {
      clearTimeout(timer)
      req.destroy()
    }
  }
  #headers = () => ({ Authorization: 'Bearer ' + this.#ticket, Accept: 'application/json', 'User-Agent': 'AAA-Studio/' + STUDIO, ...(this.#word && { 'Studio-Word': this.#word }) })

  /** What `parts` throws comes out as it is; what the line does, as LineBroke. */
  async #ask(path: string, body?: Sent, signal?: AbortSignal): Promise<Told> {
    const to = this.#at + path
    const req = (to.startsWith('https:') ? https : http)(to, {
      method: body ? 'POST' : 'GET', agent: false, signal,
      headers: { ...this.#headers(), ...(body && { 'Content-Type': body.type, 'Content-Length': body.bytes, ...body.headers }) },
    })
    let timer: NodeJS.Timeout | undefined
    const within = (limit: number) => {
      clearTimeout(timer)
      timer = setTimeout(() => req.destroy(Object.assign(Error(), { code: 'nothing moved' })), limit).unref()
    }
    let early = false
    // It may also close without a word, as after an answer that wants to go on in another protocol.
    const answer = new Promise<IncomingMessage>((ok, fail) => req.on('error', fail).on('close', () => fail(Error('closed'))).on('response', (res) => { early = true; ok(res) }))
    void answer.catch(() => {}) // it is heard below, unless `parts` ends this first
    try {
      within(this.#limits.quiet)
      let at = 0
      for await (const part of body?.parts ?? []) {
        for (let i = 0; i < part.length && !early; i += SLICE) {
          const slice = part.subarray(i, i + SLICE)
          // The door may refuse in the middle, and then takes no more of it.
          await line(Promise.race([answer, new Promise<void>((ok, fail) => void req.write(slice, (e) => (e ? fail(e) : ok())))]))
          within(this.#limits.quiet)
          body?.sent?.((at += slice.length))
        }
        if (early) break
      }
      if (!early) {
        req.end()
        within(body ? this.#limits.answer : this.#limits.quiet)
      }
      const res = await line(answer)
      return said(res, await line(read(res)))
    } finally {
      clearTimeout(timer)
      req.destroy()
    }
  }
}
const line = <T>(work: Promise<T>) =>
  work.catch((e) => {
    throw e instanceof LineBroke ? e : new LineBroke(`The line broke: ${e.code ?? e.name}`)
  })
async function read(res: IncomingMessage) {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of res) {
    if ((size += part.length) > ANSWER) throw new LineBroke('The answer is too long.')
    parts.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString())
  } catch {
    throw new LineBroke('The answer is not the door\'s.')
  }
}
function said({ statusCode = 0, headers }: IncomingMessage, doc: unknown): Told {
  const good = Told.safeParse(doc)
  if (statusCode === 200 && good.success) {
    // Told by this computer's clock, should that be wrong: what is over is found out here too (sending.ts).
    const off = Math.round((Date.now() - Date.parse(headers.date ?? '')) / 60_000)
    return Math.abs(off) < 5 || Number.isNaN(off) ? good.data : { ...good.data, until: new Date(Date.parse(good.data.until) + off * 60_000).toISOString() }
  }
  const no = Refusal.safeParse(doc), after = Number(headers['retry-after'])
  if (statusCode >= 400 && no.success) throw new DoorSays(statusCode, no.data.code, after > 0 ? after * 1000 : undefined)
  throw new LineBroke('The answer is not the door\'s.')
}
