// The local API as an agent's tools reach it: the addresses the table (apps/api/routes) marks for looking, with the
// project's read key, and those it marks for changing, with the agent key. When no API answers, one is started for this
// program. It ends with the program, or after some minutes without a call and with no project on its way: while it runs it
// holds the store, and a backup would have to wait.
import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { keyPath, port, type Role } from '../api/client.ts'
import { failureOf } from '../api/faults.ts'
import { scanPackages } from '../api/registry.ts'
import { STORE, addressOf, isBytes, type Route } from '../api/routes/index.ts'
import { openWindows } from './window.ts'
import { ROWS, Refused, refuse, type Answer, type Reach, type RowName, type Sent } from './reach.ts'

const IDLE = 5 * 60_000
/** On a crowded computer a start takes long; a program waits a minute for the whole call. */
const START = 35_000
const origin = () => 'http://127.0.0.1:' + port()
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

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
  // What the newest one that failed wrote; the next one may still be on its way when the time is up. Not in the loop's head:
  // each turn would have its own, and what a program writes at its end would reach only the turn that started it.
  let last = ''
  for (;;) {
    if (await answers()) return
    const late = Date.now() > end, code = failureOf(Error(/Fault \[Error\]: (\w+)/.exec(last)?.[1]))?.code
    if (code && (late || code !== 'WRITER_BUSY')) throw refuse(code) // who holds the store may let it go; nothing else changes by itself
    if (late && child && !last) throw new Refused('The local API is still starting: the computer is busy. Try once more.')
    if (late) throw new Refused('The local API does not start. Run "npm run local" in the repository to see why.' + (last && ' It said: ' + last.slice(-600)))
    if (!child) {
      // The channel is the string between the two: the API ends when this program does, however it ends (apps/api/server.ts).
      const started = (child = spawn(process.execPath, [fileURLToPath(new URL('../api/server.ts', import.meta.url))], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true }))
      let wrote = ''
      started.stderr!.on('data', (d) => (wrote = (wrote + d).slice(-4000)))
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
/** Nobody called for a while. A project that is on its way still needs the API (apps/api/sending.ts). */
async function rest() {
  const asked = idle
  const said = await fetch(origin() + STORE.index.api, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).catch(() => undefined)
  if (idle !== asked) return // a call came meanwhile
  if (said?.sending || said?.fetching) idle = setTimeout(rest, IDLE).unref()
  else stop()
}
async function call(path: string, init: RequestInit) {
  clearTimeout(idle)
  idle = setTimeout(rest, IDLE).unref()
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
async function here() {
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
  if (!projects.some((p) => p.id === project)) {
    // One that is there and broken is left out by the API; whoever asks can often repair it.
    const broken = scanPackages(fileURLToPath(new URL('../../projects', import.meta.url))).problems.find((p) => p.id === project)
    const why = broken ? ` It is left out: ${broken.reason}. Repair ${broken.file}, then start the Studio again.` : ''
    return new Refused(`No project "${project}" is open here.${why} Open: ${projects.map((p) => `${p.id} (${p.name})`).join(', ') || 'none'}.`)
  }
  return keys.replace('<project>', project) === keyPath('read', project)
    ? refuse('UNAUTHORIZED')
    : new Refused(`The local API that runs keeps another store (${keys}). Set AAA_HOME to the same folder for this server, or stop that API.`)
}

async function ask<N extends RowName>(name: N, project: string, o: Sent = {}): Promise<Answer<N>> {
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

/** The Studio of this computer. The page's address is the usual one of npm run dev. */
export const local = (project?: string): Reach => ({
  ask,
  here,
  where: 'on this computer',
  shown: openWindows,
  studio: (process.env.STUDIO ?? 'http://127.0.0.1:5173').replace(/\/$/, '') + '/',
  project,
  lookOnly: 'These tools only look at this project for now: when something should be changed, tell the user what, and that they allow it in the Studio, in the panel Assets: Agents, "May edit".',
})
