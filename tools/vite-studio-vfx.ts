// Studio v2 V6: runs the VFX skill's Node scripts for the Studio's "Hồ sơ" tab, on the local Vite server
// (dev and preview only; the build carries none of this). One job at a time.
//   POST /__studio/vfx/job { tool, args }   tool: capture | measure | compare | audit (.agents/skills/aaa-combat-vfx/scripts/)
//                                            args: the script's command line as an array of strings
//   GET  /__studio/vfx/job                  { state: idle | running | done | failed, tool, args, code, log: last 200 lines }
// Arguments are checked before anything starts (400): only the flags each script documents, no flag twice, numbers read
// again as numbers, capture's character and move must be keys of the skill's assets/capture.json, every written path
// (--out, compare's --dir) must sit under work/vfx-ref/ (relative paths are taken from there), every read path must be an
// existing file inside the project. A second job while one runs gets 409.
// capture and measure measure frames, so they take work/.perf-lock exactly as tools/test/locked.sh does (noclobber,
// "<name> <pid> <date>"), but never wait for it: when the file is there they answer 409 at once with its content, and start
// nothing. The lock is removed when the job ends, only if it is still ours. compare and audit run without the lock.
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { fromStudio } from './vite-local-guard'

const SKILL = '.agents/skills/aaa-combat-vfx'
const LIMIT = 64 * 1024
const KEEP = 200

type Kind = 'num' | 'nums' | 'flag' | 'in' | 'out' | 'character' | 'move' | readonly string[] | RegExp
interface Tool {
  script: string
  lock: boolean
  flags: Record<string, Kind>
  need: string[]
  /** One positional argument of this kind (audit's trace file). */
  positional?: Kind
}

const NAME = /^[A-Za-z0-9_-]{1,32}$/
const TOOLS: Record<string, Tool> = {
  capture: {
    script: 'capture.mjs',
    lock: true,
    need: ['--character', '--move', '--out'],
    flags: {
      '--character': 'character', '--move': 'move', '--out': 'out', '--frames': 'nums', '--pass': ['both', 'clean', 'take'],
      '--take-name': NAME, '--distance': 'num', '--design': 'nums', '--no-video': 'flag', '--width': 'num', '--height': 'num',
    },
  },
  measure: {
    script: 'measure.mjs',
    lock: true,
    need: ['--spec', '--clean', '--take', '--out'],
    flags: {
      '--spec': 'in', '--clean': 'in', '--take': 'in', '--out': 'out', '--target': 'flag', '--mode': ['add', 'diff'],
      '--threshold': 'num', '--take-lead': 'num', '--clean-lead': 'num', '--width': 'num',
    },
  },
  compare: {
    script: 'compare.mjs',
    lock: false,
    need: [],
    flags: {
      '--spec': 'in', '--ref': 'in', '--take': 'in', '--measure': 'in', '--out': 'out', '--take-lead': 'num', '--height': 'num',
      '--dry-run': 'flag', '--strip': /^[A-Za-z0-9_-]{1,32}(,[A-Za-z0-9_-]{1,32}){0,7}$/, '--dir': 'out', '--frames': 'nums',
    },
  },
  audit: { script: 'audit.mjs', lock: false, need: [], flags: {}, positional: 'in' },
}

class Bad extends Error {}

interface Job {
  tool: string
  args: string[]
  state: 'running' | 'done' | 'failed'
  code: number | null
  started: string
  ended?: string
  locked: boolean
  log: string[]
}

const stamp = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** Checks one job's arguments and gives back the command line to run, with every path written relative to the project. */
function checkArgs(root: string, tool: string, args: unknown): string[] {
  const spec = Object.hasOwn(TOOLS, tool) ? TOOLS[tool] : undefined
  if (!spec) throw new Bad(`unknown tool "${tool}": use ${Object.keys(TOOLS).join(', ')}`)
  if (!Array.isArray(args) || args.length > 40 || !args.every((a) => typeof a === 'string' && a.length <= 400))
    throw new Bad('args must be an array of at most 40 strings')
  const refDir = resolve(root, 'work/vfx-ref')
  const rel = (abs: string) => relative(root, abs).replaceAll('\\', '/')
  const inside = (base: string, abs: string) => {
    const r = relative(base, abs)
    return r !== '' && !r.startsWith('..') && !isAbsolute(r)
  }
  const capture = JSON.parse(readFileSync(resolve(root, SKILL, 'assets/capture.json'), 'utf8')) as Record<string, { moves: Record<string, unknown> }>
  const seen = new Map<string, string | true>()
  const out: string[] = []
  let positional: string | undefined
  const value = (flag: string, kind: Kind, v: string): string => {
    if (v.startsWith('-') && kind !== 'num' && kind !== 'nums') throw new Bad(`${flag}: "${v}" is not a value`)
    if (kind === 'num') {
      const n = Number(v)
      if (v.trim() === '' || !Number.isFinite(n)) throw new Bad(`${flag} needs a number, not "${v}"`)
      return String(n)
    }
    if (kind === 'nums') {
      const ns = v.split(',').map((x) => (x.trim() === '' ? NaN : Number(x)))
      if (!ns.length || ns.length > 64 || !ns.every(Number.isFinite)) throw new Bad(`${flag} needs numbers separated by commas, not "${v}"`)
      return ns.map(String).join(',')
    }
    if (kind === 'out') {
      const p = v.replaceAll('\\', '/')
      const abs = isAbsolute(p) ? resolve(p) : /^work\/vfx-ref(\/|$)/.test(p) ? resolve(root, p) : resolve(refDir, p)
      if (!inside(refDir, abs)) throw new Bad(`${flag} must be under work/vfx-ref/, not "${v}"`)
      return rel(abs)
    }
    if (kind === 'in') {
      const abs = resolve(root, v)
      if (!inside(root, abs) || !existsSync(abs) || !statSync(abs).isFile()) throw new Bad(`${flag}: no file "${v}" in the project`)
      return rel(abs)
    }
    if (kind === 'character') {
      if (!Object.hasOwn(capture, v)) throw new Bad(`no character "${v}" in ${SKILL}/assets/capture.json: it has ${Object.keys(capture).join(', ')}`)
      return v
    }
    if (kind === 'move') return v // checked against the character below
    if (kind instanceof RegExp) {
      if (!kind.test(v)) throw new Bad(`${flag}: bad value "${v}"`)
      return v
    }
    if (Array.isArray(kind) && !kind.includes(v)) throw new Bad(`${flag} must be one of ${kind.join(', ')}`)
    return v
  }
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (!a.startsWith('--')) {
      if (!spec.positional || positional !== undefined) throw new Bad(`unexpected argument "${a}"`)
      positional = value('argument', spec.positional, a)
      continue
    }
    const kind = Object.hasOwn(spec.flags, a) ? spec.flags[a] : undefined
    if (!kind) throw new Bad(`${tool} does not take ${a}`)
    if (seen.has(a)) throw new Bad(`${a} given twice`)
    if (kind === 'flag') {
      seen.set(a, true)
      out.push(a)
      continue
    }
    if (i + 1 >= args.length) throw new Bad(`${a} needs a value`)
    const v = value(a, kind, args[++i] as string)
    seen.set(a, v)
    out.push(a, v)
  }
  for (const n of spec.need) if (!seen.has(n)) throw new Bad(`${tool} needs ${n}`)
  if (spec.positional && positional === undefined) throw new Bad(`${tool} needs a file argument`)
  if (positional !== undefined) out.push(positional)
  if (tool === 'capture') {
    const who = capture[seen.get('--character') as string]
    const move = seen.get('--move') as string
    if (!Object.hasOwn(who.moves, move)) throw new Bad(`no move "${move}" for this character: it has ${Object.keys(who.moves).join(', ')}`)
  }
  return out
}

function body(req: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let size = 0
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > LIMIT) {
        fail(new Bad('too large'))
        req.destroy()
      } else parts.push(c)
    })
    req.on('end', () => done(Buffer.concat(parts).toString('utf-8')))
    req.on('error', fail)
  })
}

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

function runner(root: string) {
  let job: Job | undefined
  let child: ChildProcess | undefined
  let release = () => {}
  const view = () => (job ? { ...job, log: job.log.slice(-KEEP) } : { state: 'idle' })
  const push = (line: string) => {
    job!.log.push(line)
    if (job!.log.length > KEEP) job!.log.splice(0, job!.log.length - KEEP)
  }

  function start(tool: string, args: string[]) {
    const spec = TOOLS[tool]
    let mine: string | undefined
    // STUDIO_VFX_LOCK: tests/vfx-job.mjs points this at a file of its own, read per job, to watch the lock being taken and given back.
    const lockFile = process.env.STUDIO_VFX_LOCK || resolve(root, 'work/.perf-lock')
    if (spec.lock) {
      mine = `studio-vfx ${process.pid} ${stamp()}`
      try {
        mkdirSync(dirname(lockFile), { recursive: true })
        writeFileSync(lockFile, mine + '\n', { flag: 'wx' })
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
        let held = ''
        try {
          held = readFileSync(lockFile, 'utf8').trim()
        } catch {
          // released between the two calls
        }
        return { code: 409, data: { error: 'locked', lock: held } }
      }
    }
    release = () => {
      if (!mine) return
      try {
        if (readFileSync(lockFile, 'utf8').trim() === mine) rmSync(lockFile)
      } catch {
        // already gone
      }
      mine = undefined
    }
    const now: Job = { tool, args, state: 'running', code: null, started: new Date().toISOString(), locked: !!mine, log: [] }
    job = now
    const script = resolve(root, SKILL, 'scripts', spec.script)
    const proc = spawn(process.execPath, [script, ...args], { cwd: root, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    child = proc
    for (const stream of [proc.stdout, proc.stderr]) {
      let rest = ''
      stream.setEncoding('utf8')
      stream.on('data', (s: string) => {
        const lines = (rest + s).split(/\r?\n/)
        rest = lines.pop() ?? ''
        if (job === now) lines.forEach(push)
      })
      stream.on('end', () => {
        if (rest && job === now) push(rest)
        rest = ''
      })
    }
    const end = (code: number | null, why?: string) => {
      if (now.state !== 'running') return
      if (why) now.log.push(why)
      now.code = code
      now.state = code === 0 ? 'done' : 'failed'
      now.ended = new Date().toISOString()
      if (child === proc) child = undefined
      release()
    }
    proc.on('error', (e) => end(null, 'could not start: ' + e.message))
    proc.on('close', (code) => end(code))
    return { code: 200, data: view() }
  }

  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = (req.url ?? '').split('?')[0]
    if (url !== '/__studio/vfx/job') return next()
    if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
    try {
      if (req.method === 'GET') return send(res, 200, view())
      if (req.method !== 'POST') return send(res, 405, {})
      const data = JSON.parse(await body(req)) as { tool?: unknown; args?: unknown }
      const tool = typeof data?.tool === 'string' ? data.tool : ''
      const args = checkArgs(root, tool, data?.args ?? [])
      // From here on nothing awaits, so two requests cannot both pass this check.
      if (job?.state === 'running') return send(res, 409, { error: 'busy', job: view() })
      const r = start(tool, args)
      send(res, r.code, r.data)
    } catch (e) {
      if (e instanceof Bad || e instanceof SyntaxError) return send(res, 400, { error: e.message })
      send(res, 500, { error: String(e) })
    }
  }

  // The server closes: end the job and give the lock back now, since the process may exit before the child does.
  const stop = () => {
    child?.kill()
    release()
  }
  return { handle, stop }
}

export function studioVfx(): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    const r = runner(server.config.root)
    server.middlewares.use((req, res, next) => void r.handle(req, res, next))
    server.httpServer?.once('close', r.stop)
  }
  return {
    name: 'studio-vfx',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}
