// Charakuru in the Studio: the local Vite server (dev or preview) finds, starts and stops
// the Charakuru kit's own app. The kit stays outside this repo and is never changed,
// proxied or bundled (its licence does not allow building it into another product): the
// Studio shows the kit's page from the kit's own port. See docs/studio.md, "Charakuru".
//   GET  /__charakuru/status   {state, port, url, ours, kit, data}
//   POST /__charakuru/start    starts `node server.mjs` in the kit folder (as `npm start` does)
//   POST /__charakuru/stop     stops the app only if this server started it
//   POST /__charakuru/folder   opens the data folder in the file manager
// Only requests from this machine are served. The build carries none of this.
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { charakuruConfig } from './studio/charakuru-config.mjs'

type Found = 'kit' | 'other' | 'free'

let child: ChildProcess | null = null
let childPort = 0
let log = ''

function local(req: IncomingMessage) {
  const a = req.socket.remoteAddress ?? ''
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'
}

// Only the Studio's own page (or a tool on this machine): another site open in the browser
// must not start the kit or open folders. The Host is this machine's (no DNS rebinding),
// an Origin or Sec-Fetch-Site must say same origin, and a POST carries X-Studio, which a
// page on another origin cannot send without a preflight this server never answers.
const HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
function mine(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  if (!HOST.test(host)) return false
  const origin = req.headers.origin
  if (origin && origin !== `http://${host}`) return false
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return false
  return req.method !== 'POST' || req.headers['x-studio'] === '1'
}

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

// The kit answers /api/app with its own folder (server-requests.mjs); the same test as its launcher.
async function probe(port: number, kit: string): Promise<Found> {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/app`, { signal: AbortSignal.timeout(1500) })
    const s = (await r.json().catch(() => null)) as { name?: string; appRoot?: string } | null
    const same = s?.name === 'charakuru' && typeof s.appRoot === 'string' && resolve(s.appRoot).toLowerCase() === kit.toLowerCase()
    return same ? 'kit' : 'other'
  } catch (e) {
    return (e as { cause?: { code?: string } })?.cause?.code === 'ECONNREFUSED' ? 'free' : 'other'
  }
}

// Like the kit's launcher: the first of ten ports from the configured one where this kit
// answers; otherwise the first free one.
async function find(first: number, kit: string) {
  let free = 0
  for (let port = first; port < first + 10; port++) {
    const f = await probe(port, kit)
    if (f === 'kit') return { state: 'running' as const, port }
    if (f === 'free' && !free) free = port
  }
  return { state: 'stopped' as const, port: free }
}

async function status() {
  const c = charakuruConfig()
  if (!c.kit) return { state: 'unconfigured' as const, port: 0, url: '', ours: false, kit: '', data: c.data }
  const f = await find(c.port, c.kit)
  return {
    state: f.state,
    port: f.port,
    url: f.state === 'running' ? `http://127.0.0.1:${f.port}/app/` : '',
    ours: !!child && childPort === f.port,
    kit: c.kit,
    data: c.data,
  }
}

async function start() {
  const s = await status()
  if (s.state !== 'stopped') return s
  if (!s.port) throw new Error('Không còn cổng trống từ cổng đã đặt')
  const c = charakuruConfig()
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(s.port) }
  if (c.data) {
    mkdirSync(c.data, { recursive: true })
    env.CHARAKURU_DATA_DIR = c.data
  }
  log = ''
  child = spawn(process.execPath, ['server.mjs'], { cwd: c.kit, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  childPort = s.port
  const keep = (b: Buffer) => (log = (log + b.toString()).slice(-2000))
  child.stdout?.on('data', keep)
  child.stderr?.on('data', keep)
  child.on('exit', () => {
    child = null
    childPort = 0
  })
  for (let i = 0; i < 50; i++) {
    if (!child) break
    if ((await probe(s.port, c.kit)) === 'kit') return status()
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('Charakuru không khởi động được: ' + (log.trim() || 'không có thông báo'))
}

function stop() {
  child?.kill()
  child = null
  childPort = 0
}

function openFolder() {
  const c = charakuruConfig()
  const dir = c.data || (process.env.APPDATA ? resolve(process.env.APPDATA, 'Charakuru') : '')
  if (!dir) throw new Error('Chưa đặt thư mục dữ liệu')
  mkdirSync(dir, { recursive: true })
  const [cmd, args] = process.platform === 'win32' ? ['explorer', [dir]] : process.platform === 'darwin' ? ['open', [dir]] : ['xdg-open', [dir]]
  spawn(cmd, args, { stdio: 'ignore', detached: true }).unref()
  return { opened: dir }
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = (req.url ?? '').split('?')[0]
  if (!path.startsWith('/__charakuru/')) return next()
  if (!local(req) || !mine(req)) return send(res, 403, { error: 'local only' })
  try {
    if (req.method === 'GET' && path === '/__charakuru/status') return send(res, 200, await status())
    if (req.method !== 'POST') return send(res, 405, {})
    if (path === '/__charakuru/start') return send(res, 200, await start())
    if (path === '/__charakuru/stop') {
      stop()
      return send(res, 200, await status())
    }
    if (path === '/__charakuru/folder') return send(res, 200, openFolder())
    send(res, 404, {})
  } catch (e) {
    send(res, 500, { error: e instanceof Error ? e.message : String(e) })
  }
}

export function studioCharakuru(): Plugin {
  const use = (server: { middlewares: { use: (f: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void }; httpServer?: { on: (e: 'close', f: () => void) => void } | null }) => {
    server.middlewares.use((req, res, next) => void handle(req, res, next))
    server.httpServer?.on('close', stop)
  }
  process.once('exit', stop)
  return { name: 'studio-charakuru', configureServer: use, configurePreviewServer: use }
}
