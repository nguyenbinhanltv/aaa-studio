// The windows of the Studio the user opened to agents (docs/planning/agent-access.md, AX6), on the local Vite server, dev
// and preview. A window opens its line here itself, when the user presses its switch, and closes it when they switch it off,
// press Esc, reload or close it (apps/studio/agent/line.ts). A call can only go down a line that is open: there is no other
// way from here into a window, and nothing here can open one. Nothing is kept: a server that starts knows no window.
//   GET  /__studio/windows          the windows that are open to agents
//   GET  /__studio/windows/line     the window's own line: Server-Sent Events, one for each call
//   POST /__studio/windows/call     an agent's program asks a window to do something and waits for its answer
//   POST /__studio/windows/answer   the window answers
// Only this computer's programs and the Studio's own page are served (tools/vite-local-guard.ts); a hosted Studio
// (apps/host) has no such address. A window works on one call at a time; the others wait their turn.
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { fromStudio } from './vite-local-guard'

const AT = '/__studio/windows'
/** A browser holds six connections to one server, and each window here keeps one. */
const MOST = 3
/** Codex waits a minute for a tool. */
const LIMIT = 50_000
const ALIVE = 25_000
const WAITING = 8
const CALL = 256 * 1024
const ANSWER = 16 * 1024 * 1024
const DOES = ['state', 'open', 'run', 'picture', 'cost']

const CLOSED = 'The user stopped you, or closed this window to agents. Stop here and look for no other way in: tell the user how far you came and ask what they want.'
const NONE = 'No window of the Studio is open to agents. Only the user opens one: in the Studio, panel Assets, Agents, "Let an agent use this window". Ask them; do not try to do it yourself.'

interface Answer {
  status: number
  body: unknown
}
interface Window {
  id: string
  project: string
  res: ServerResponse
  /** The call it works on. */
  now?: { id: string; end(a: Answer): void }
  waiting: number
  turn: Promise<unknown>
}
const windows = new Map<string, Window>()
let last = 0

const told = (w: Window) => ({ window: w.id, project: w.project, busy: !!w.now })
const event = (w: Window, name: string, data: unknown) => w.res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)
const send = (res: ServerResponse, { status, body }: Answer) => {
  if (res.writableEnded || res.destroyed) return
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}
/** `plain`: the words name nothing of who stands on the stage, so an agent is told them whoever that is (apps/mcp/kept.ts); of a
 *  refusal of the page only the page can say so. */
const no = (status: number, error: string, plain: unknown = true): Answer => ({ status, body: { error, plain } })

function json(req: IncomingMessage, limit: number): Promise<Record<string, unknown> | undefined> {
  return new Promise((done, fail) => {
    const parts: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size <= limit) parts.push(c)
    })
    req.on('end', () => {
      if (size > limit) return done(undefined)
      try {
        const v: unknown = JSON.parse(Buffer.concat(parts).toString())
        done(v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
      } catch {
        done({})
      }
    })
    req.on('error', fail)
  })
}

/** A window of the Studio, open to agents for as long as this line is. */
function line(res: ServerResponse, project: string) {
  const w: Window = { id: `w${++last}`, project, res, waiting: 0, turn: Promise.resolve() }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'private, no-store, no-transform' })
  res.write('retry: 2000\n\n')
  windows.set(w.id, w)
  event(w, 'window', { window: w.id })
  const alive = setInterval(() => res.write(':\n\n'), ALIVE).unref()
  res.once('close', () => {
    clearInterval(alive)
    windows.delete(w.id)
    w.now?.end(no(409, CLOSED))
  })
}

/** Hand one call to the window and wait for its answer. */
function ask(w: Window, caller: ServerResponse, call: { by: string; does: string; args: unknown }): Promise<Answer> {
  if (windows.get(w.id) !== w) return Promise.resolve(no(409, CLOSED))
  // Whoever asked has gone meanwhile: it is not done for nobody.
  if (caller.destroyed) return Promise.resolve(no(409, ''))
  return new Promise((done) => {
    const id = randomUUID()
    const end = (a: Answer) => {
      clearTimeout(limit)
      caller.off('close', gone)
      w.now = undefined
      done(a)
    }
    const drop = (a: Answer) => {
      if (w.now?.id !== id) return
      event(w, 'drop', { call: id })
      end(a)
    }
    const gone = () => drop(no(409, ''))
    const limit = setTimeout(
      () => drop(no(504, 'The window has not finished. It is still loading, or it sleeps in the background: ask the user to bring it to the front, then look at its state before you try again.')),
      LIMIT,
    )
    caller.once('close', gone)
    w.now = { id, end }
    event(w, 'call', { call: id, ...call })
  })
}

async function take(req: IncomingMessage, res: ServerResponse) {
  const b = await json(req, CALL)
  if (!b) return send(res, no(413, 'The call is too long.'))
  const { window, project, by, does, args } = b
  if (!DOES.includes(does as string)) return send(res, no(400, `"does" is one of ${DOES.join(', ')}.`))
  const fits = [...windows.values()].filter((w) => (window === undefined || w.id === window) && (project === undefined || w.project === project))
  if (!fits.length) {
    const others = [...windows.values()].map((w) => `${w.id} (${w.project})`).join(', ')
    return send(res, no(404, others ? `No window with this ${window === undefined ? 'project' : 'id'} is open to agents. Open to you: ${others}.` : NONE))
  }
  if (fits.length > 1) return send(res, no(409, `Several windows are open to agents. Say which as "window": ${fits.map((w) => w.id).join(', ')}.`))
  const [w] = fits
  if (w.waiting >= WAITING) return send(res, no(409, 'Too many calls wait for this window. Send one after another.'))
  w.waiting++
  const answer = w.turn.then(() => ask(w, res, { by: String(by || 'agent').slice(0, 80), does: does as string, args: args ?? {} }))
  w.turn = answer
  const { status, body } = await answer
  w.waiting--
  send(res, { status, body: status === 200 ? { window: w.id, ...(body as object) } : body })
}

async function answer(req: IncomingMessage, res: ServerResponse) {
  const b = await json(req, ANSWER)
  if (!b) return send(res, no(413, 'The answer is too long.'))
  const w = [...windows.values()].find((x) => x.now && x.now.id === b.call)
  // The call is over: stopped, or its time was up.
  if (!w) return send(res, no(404, 'Nobody waits for this call.'))
  w.now!.end(typeof b.error === 'string' ? no(409, b.error, b.plain ?? false) : { status: 200, body: { answer: b.answer ?? null, picture: typeof b.picture === 'string' ? b.picture : undefined } })
  send(res, { status: 200, body: { ok: true } })
}

const ROUTES: Record<string, [method: string, run: (req: IncomingMessage, res: ServerResponse, url: URL) => unknown]> = {
  '': ['GET', (_, res) => send(res, { status: 200, body: [...windows.values()].map(told) })],
  '/line': [
    'GET',
    (_, res, url) => {
      const project = url.searchParams.get('project') ?? ''
      if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(project)) return send(res, no(400, 'The line names no project.'))
      if (windows.size >= MOST) return send(res, no(409, `${MOST} windows are open to agents already.`))
      line(res, project)
    },
  ],
  '/call': ['POST', take],
  '/answer': ['POST', answer],
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? '', 'http://local')
  if (url.pathname !== AT && !url.pathname.startsWith(AT + '/')) return next()
  if (!fromStudio(req)) return send(res, no(403, 'Only this computer\'s programs and the Studio\'s own page are served here.'))
  const route = ROUTES[url.pathname.slice(AT.length)]
  if (!route) return send(res, no(404, 'There is nothing at this address.'))
  if (req.method !== route[0]) return send(res, no(405, `This address takes ${route[0]} only.`))
  try {
    await route[1](req, res, url)
  } catch (e) {
    send(res, no(500, String(e), false))
  }
}

export function studioWindow(): Plugin {
  return {
    name: 'studio-window',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}
