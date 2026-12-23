// The local API as an agent's tools reach it: the addresses the table (apps/api/routes) marks for looking, with the
// project's read key, and those it marks for changing, with the agent key. When no API answers, one is started for this program. It ends with the program, or after some
// minutes without a call: while it runs it holds the store, and a backup would have to wait.
import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { keyPath, port, type Role } from '../api/client.ts'
import { refusalOf, type Code } from '../api/faults.ts'
import { STORE, WORKSHOP, addressOf, isBytes, type Route } from '../api/routes/index.ts'

/** What an agent reads when a call did not go well: what happened, and what to do. */
export class Refused extends Error {}
const refuse = (code: Code) => {
  const { message, hint } = refusalOf(code)
  return new Refused(`${message} ${hint} (${code})`)
}

const IDLE = 5 * 60_000
const START = 15_000
const origin = () => 'http://127.0.0.1:' + port()
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

const ROWS = { ...STORE, ...WORKSHOP }
type Rows = typeof ROWS
export type RowName = keyof Rows
type Answer<N extends RowName> = Rows[N]['answer'] extends z.ZodType ? z.output<Rows[N]['answer']> : Buffer

let child: ChildProcess | undefined
let idle: NodeJS.Timeout | undefined
let starting: Promise<void> | undefined

/** Whether the Studio's API answers there; another program on the port is said to be one. */
async function answers() {
  const res = await fetch(origin() + '/health', { signal: AbortSignal.timeout(3000) }).catch(() => undefined)
  if (!res) return false
  if ((await res.json().catch(() => undefined))?.ready === true) return true
  throw new Refused(`Port ${port()} belongs to another program. Set AAA_PORT to a free port, for this server and for the Studio.`)
}
async function launch() {
  const end = Date.now() + START
  // What the newest one that failed wrote; the next one may still be on its way when the time is up.
  for (let last = ''; ; ) {
    if (await answers()) return
    if (Date.now() > end)
      throw /WRITER_BUSY/.test(last) ? refuse('WRITER_BUSY') : new Refused('The local API does not start. Run "npm run local" in the repository to see why.' + (last && ' It said: ' + last))
    if (!child) {
      // The channel is the string between the two: the API ends when this program does, however it ends (apps/api/server.ts).
      const started = (child = spawn(process.execPath, [fileURLToPath(new URL('../api/server.ts', import.meta.url))], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true }))
      let wrote = ''
      started.stderr!.on('data', (d) => (wrote = (wrote + d).slice(-600)))
      started.once('close', () => {
        last = wrote || last
        if (child === started) child = undefined
      })
      started.unref()
      started.channel?.unref()
      ;(started.stderr as unknown as { unref(): void }).unref()
    }
    await wait(150)
  }
}
/** One start for all calls that wait for it. */
const reach = () => (starting ??= launch().finally(() => (starting = undefined)))
export function stop() {
  clearTimeout(idle)
  if (child?.connected) child.disconnect()
}
async function call(path: string, init: RequestInit) {
  clearTimeout(idle)
  idle = setTimeout(stop, IDLE).unref()
  const go = () => fetch(origin() + path, { ...init, redirect: 'error', signal: AbortSignal.timeout(30_000) })
  try {
    return await go()
  } catch (e) {
    if (e instanceof DOMException) throw new Refused('The local API does not answer. Try again; if it stays so, start it again (npm run local).')
    await reach()
    return go()
  }
}

/** What is open here; no key is needed. */
export async function here() {
  const res = await call(STORE.index.api, {})
  const said = STORE.index.answer.safeParse(await res.json().catch(() => undefined))
  if (said.success) return said.data
  // Another program is named by its own words here; what is left is an API that ran before this version was fetched.
  await answers()
  throw new Refused('The local API that runs is an older one. Stop it and start it again (npm run local).')
}

function key(role: Role, project: string) {
  try {
    return readFileSync(keyPath(role, project), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw e
  }
}
/** Why a project has no key, or a wrong one. */
async function unopened(project: string): Promise<Refused> {
  const { projects, keys } = await here()
  if (!projects.some((p) => p.id === project))
    return new Refused(`No project "${project}" is open here. Open: ${projects.map((p) => `${p.id} (${p.name})`).join(', ') || 'none'}.`)
  return keys.replace('<project>', project) === keyPath('read', project)
    ? refuse('UNAUTHORIZED')
    : new Refused(`The local API that runs keeps another store (${keys}). Set AAA_HOME to the same folder for this server, or stop that API.`)
}

/** Ask one address of the table by its name; `by` is the program that changes something. */
export async function ask<N extends RowName>(name: N, project: string, o: { params?: Record<string, string | number>; query?: Record<string, string | number | undefined>; body?: unknown; by?: string } = {}): Promise<Answer<N>> {
  const row: Route = ROWS[name]
  const role: Role = row.agent === 'look' ? 'read' : 'agent'
  // Not a wall, the key is one: a tool that asks for more is a mistake of ours, found by its first test.
  if (row.agent === 'never' || !row.who.includes(role)) throw Error(`${name} is not for an agent`)
  const path = addressOf(row.api!, { ...o.params, project }, o.query)
  // One key for the call, however often it is sent: what must be done once is done once.
  const headers = { 'content-type': 'application/json', ...(row.once && { 'idempotency-key': randomUUID() }), ...(o.by && { 'x-studio-by': encodeURIComponent(o.by) }) }
  const go = async () => {
    const secret = key(role, project)
    return secret === undefined ? undefined : call(path, { method: row.method, headers: { ...headers, authorization: 'Bearer ' + secret }, body: o.body === undefined ? undefined : JSON.stringify(o.body) })
  }
  let res = await go()
  // No key, or one of an API that ran before: a new one is written when it starts.
  if (!res || res.status === 401) {
    await reach()
    res = await go()
  }
  if (!res || res.status === 401) throw await unopened(project)
  if (!res.ok) {
    const said = await res.json().catch(() => ({}))
    const { code, message, hint } = said.error ?? said
    throw new Refused(message ? `${message} ${hint ?? ''} (${code})` : `The local API answered ${res.status}.`)
  }
  return (isBytes(row.answer) ? Buffer.from(await res.arrayBuffer()) : row.answer.parse(await res.json())) as Answer<N>
}
