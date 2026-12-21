// Studio v2 V5 and V6: the local Vite server's side of the Studio's "Hồ sơ" tab (dev and preview only; the build carries
// none of this). Every route answers only this machine and the Studio's own page (tools/vite-local-guard.ts), else 403.
//
// V5, the dossiers under work/vfx-ref/<character>/<effect>/ ($STUDIO_VFX_REF moves that root, read per request: the tests
// point it at a temp folder). Nothing here writes log.md: approvals stay in the conversation.
//   GET  /__studio/vfx/effects                      every dossier: id "<character>/<effect>", which files it has, approvals
//   GET  /__studio/vfx/effect?id=<c>/<e>            brief, spec, log, the 22 steps of the skill's references/workflow.md
//                                                   with the files each expects and its state read from log.md, the stills
//   POST /__studio/vfx/effect { character, effect, from }
//                                                   a new dossier: the folder and brief.md from the skill's brief template,
//                                                   filled in from the source `from` (origin game or spec; others 400);
//                                                   names in lower case, digits and hyphens (400); 409 if brief.md exists
//   GET  /__studio/vfx/file?path=<c>/<e>/<file>     a file for the tab to show: the stills, and what the V6 jobs write
//                                                   (clean.mp4, take.mp4, compare.mp4 with byte ranges; accents.png,
//                                                   strip.png, compare.md, perf.md, take-measure.json, target-measure.json)
//   PUT  /__studio/vfx/file?path=<c>/<e>/brief.md | spec.json | perf.md   the text as it is (spec.json must parse)
//   POST /__studio/vfx/file?path=<c>/<e>/pose-<f>.png | take-<f>.png | orbit-<n>.png   a PNG still (X-Studio: 1)
// A path outside the root, deeper or shallower than <c>/<e>/<file>, or naming log.md or any other file gets 403. A file
// that is replaced is kept first as <name>.r<n>.<ext>, n one more than the last kept (identical content is not written).
//
// V6, the skill's Node scripts as jobs. One job at a time.
//   POST /__studio/vfx/job { tool, args }   tool: capture | measure | compare | audit (.agents/skills/aaa-combat-vfx/scripts/)
//                                            args: the script's command line as an array of strings
//   GET  /__studio/vfx/job                  { state: idle | running | done | failed, tool, args, code, log: last 200 lines }
// Arguments are checked before anything starts (400): only the flags each script documents, no flag twice, numbers read
// again as numbers, capture's character and move must be keys of the skill's assets/capture.json, every written path
// (--out, compare's --dir) must sit under work/vfx-ref/ (relative paths are taken from there), every read path must be an
// existing file inside the project or under work/vfx-ref/. $STUDIO_VFX_REF moves work/vfx-ref/ for the jobs too, so a
// test's dossiers in a temp folder can be measured; a job's paths there are passed to the script absolute. A second job
// while one runs gets 409. GET /__studio/vfx/effect gives each dossier its folder as a job path (`dir`) and the
// characters and moves of capture.json (`capture`), from which the tab builds its command lines.
// capture and measure measure frames, so they take work/.perf-lock exactly as tools/test/locked.sh does (noclobber,
// "<name> <pid> <date>"), but never wait for it: when the file is there they answer 409 at once with its content, and start
// nothing. The lock is removed when the job ends, only if it is still ours. compare and audit run without the lock.
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { fromStudio } from './vite-local-guard'

const SKILL = '.agents/skills/aaa-combat-vfx'
const LIMIT = 64 * 1024
const KEEP = 200

/** The dossiers' root, work/vfx-ref/ unless $STUDIO_VFX_REF says otherwise (read per request). */
import { toolProject } from './project-scope'
const refRoot = (root: string) => {
  const {id,legacy}=toolProject()
  return legacy ? resolve(process.env.STUDIO_VFX_REF || resolve(root,'work/vfx-ref')) : resolve(root,'work',id,'vfx-ref')
}
/** A path as a job's command line gives it: relative to the project inside it, absolute outside (a test's temp root). */
const jobPath = (root: string, abs: string) => {
  const r = relative(root, abs)
  return (r !== '' && !r.startsWith('..') && !isAbsolute(r) ? r : abs).replaceAll('\\', '/')
}
/** capture.json's characters and their moves. */
const captureConfig = (root: string) => JSON.parse(readFileSync(resolve(root, SKILL, 'assets/capture.json'), 'utf8')) as Record<string, { moves: Record<string, unknown> }>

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
  const refDir = refRoot(root)
  const rel = (abs: string) => jobPath(root, abs)
  const inside = (base: string, abs: string) => {
    const r = relative(base, abs)
    return r !== '' && !r.startsWith('..') && !isAbsolute(r)
  }
  const capture = captureConfig(root)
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
      if (!(inside(root, abs) || inside(refDir, abs)) || !existsSync(abs) || !statSync(abs).isFile()) throw new Bad(`${flag}: no file "${v}" in the project`)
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

function raw(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((done, fail) => {
    let size = 0
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > limit) {
        fail(new Bad('too large'))
        req.destroy()
      } else parts.push(c)
    })
    req.on('end', () => done(Buffer.concat(parts)))
    req.on('error', fail)
  })
}
const body = async (req: IncomingMessage, limit = LIMIT) => (await raw(req, limit)).toString('utf-8')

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

// ---- V5: dossiers ------------------------------------------------------------------------------------------------

/** A name of a dossier folder: lower case, digits, hyphens. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** The stills the tab takes in the browser. */
const STILL = /^(?:pose|take|orbit)-\d{1,4}\.png$/
const TEXTS = new Set(['brief.md', 'spec.json', 'perf.md'])
/** What the tab may read back: the stills (capture.mjs's too, design- and old- included) and the V6 jobs' results. */
const SHOWN = /^(?:(?:design-)?(?:pose|take|old)-\d{1,4}\.png|orbit-\d{1,4}\.png|(?:design-)?(?:clean|take|old|compare)\.mp4|accents\.png|strip\.png|compare\.md|perf\.md|(?:take|target)-measure\.json)$/
const TYPES: Record<string, string> = { png: 'image/png', mp4: 'video/mp4', md: 'text/markdown; charset=utf-8', json: 'text/plain; charset=utf-8' }
const STILL_LIMIT = 16 * 1024 * 1024
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

class Refused extends Error {}

/** One row of the skill's step matrix (references/workflow.md). */
interface Step {
  step: string
  title: string
  /** The files the step leaves, as the matrix names them; `<frame>`, `<n>`, `<a..d>` stand for any. */
  files: { name: string; optional: boolean }[]
}

/** The 22 rows of the step matrix, read from the skill each time (it is edited by hand). */
function steps(root: string): Step[] {
  const text = readFileSync(resolve(root, SKILL, 'references/workflow.md'), 'utf8')
  const out: Step[] = []
  for (const m of text.matchAll(/^\| (\d\d) · ([^|]+)\|[^|]*\|([^|]*)\|/gm)) {
    const files: Step['files'] = []
    const seen = new Set<string>()
    for (const f of m[3].matchAll(/(optional\s+)?`?([\w<>.\-/]+\.(?:md|json|png|mp4))`?/g)) {
      const name = f[2]
      if (seen.has(name)) continue
      seen.add(name)
      files.push({ name, optional: !!f[1] })
    }
    out.push({ step: m[1], title: m[2].trim(), files })
  }
  return out
}

/** Whether a file the matrix names is in the folder; a placeholder matches any value (pose-<frame>.png: pose-46.png). */
function present(dir: string, name: string, list: string[]) {
  if (!/[<>]/.test(name)) return existsSync(resolve(dir, name))
  const at = name.lastIndexOf('/')
  const sub = at < 0 ? '' : name.slice(0, at)
  const base = name.slice(at + 1)
  const re = new RegExp('^' + base.split(/<[^>]+>/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+') + '$')
  const names = sub ? (existsSync(resolve(dir, sub)) ? readdirSync(resolve(dir, sub)) : []) : list
  return names.some((n) => re.test(n))
}

type Approval = 'approved' | 'self' | 'pending' | 'stopped' | 'none'
/** The state of each step from log.md: its last line that names the step (or a range "00–21" holding it). The log is
 *  free text, one line per decision: "date · step · revision · decision · words". No log: nothing is approved. */
function approvals(log: string | null) {
  const out = new Map<string, { state: Approval; line: string }>()
  if (!log) return out
  for (const raw of log.split(/\r?\n/)) {
    const line = raw.replace(/^\s*[-*]\s+/, '').trim()
    const parts = line.split(/\s+·\s+/)
    if (parts.length < 3 || !/^\d{4}-\d\d-\d\d$/.test(parts[0])) continue
    const r = /^(\d\d)(?:\s*[–-]\s*(\d\d))?$/.exec(parts[1])
    if (!r) continue
    const rest = parts.slice(2).join(' · ')
    const state: Approval = /chờ duyệt|chưa duyệt|pending|waiting/i.test(rest)
      ? 'pending'
      : /tự duyệt|self-approv/i.test(rest)
        ? 'self'
        : /duyệt|approved/i.test(rest)
          ? 'approved'
          : /dừng|stop/i.test(rest)
            ? 'stopped'
            : 'none'
    if (state === 'none') continue
    const a = Number(r[1]),
      b = r[2] === undefined ? a : Number(r[2])
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.set(String(i).padStart(2, '0'), { state, line })
  }
  return out
}

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : null)

/** Keep `file` as <name>.r<n>.<ext> before it is replaced; n one more than the last kept. */
function keep(file: string) {
  if (!existsSync(file)) return null
  const dir = dirname(file),
    name = file.slice(dir.length + 1)
  const dot = name.lastIndexOf('.')
  const stem = name.slice(0, dot),
    ext = name.slice(dot + 1)
  const re = new RegExp('^' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.r(\\d+)\\.' + ext + '$')
  const n = Math.max(0, ...readdirSync(dir).map((x) => Number(re.exec(x)?.[1] ?? 0))) + 1
  const to = `${stem}.r${n}.${ext}`
  renameSync(file, resolve(dir, to))
  return to
}

/** The brief of a new dossier: the skill's template, its title and a block of what the Studio knows of the source. */
function brief(root: string, character: string, effect: string, from: Record<string, unknown>) {
  const one = (x: unknown, n = 200) => String(x ?? '').replace(/[\r\n|`]+/g, ' ').trim().slice(0, n)
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? String(Math.round(x * 1000) / 1000) : '')
  const markers = Array.isArray(from.markers) ? from.markers.slice(0, 64) : []
  const rows = markers
    .map((m) => (m && typeof m === 'object' ? (m as Record<string, unknown>) : {}))
    .filter((m) => num(m.frame) !== '')
    .map((m) => `| ${num(m.frame)} | ${from.fps ? (Number(m.frame) / Number(from.fps)).toFixed(3) + ' s' : ''} | ${one(m.kind, 40)} | Studio |`)
  const cost = from.cost && typeof from.cost === 'object' ? (from.cost as Record<string, unknown>) : {}
  const block = [
    '## From the Studio',
    '',
    `Filled in by the Studio's Hồ sơ tab from the source it had open, ${stamp().slice(0, 10)}. Check each value against the kit before step 00 is approved.`,
    '',
    `- **Source:** \`${one(from.id, 120)}\` · ${one(from.name)} · origin ${one(from.origin, 12)}`,
    `- **Clip:** ${one(from.clip) || 'not named by the source'} · ${num(from.frames) || '?'} frames at ${num(from.fps) || '?'} fps`,
    `- **Anchor:** ${one(from.anchor) || 'not named by the source'}`,
    `- **Measured cost:** ${num(cost.drawCalls) ? num(cost.drawCalls) + ' draw calls with the layers on, against off' : 'not measured'}${num(cost.programs) ? ` · ${num(cost.programs)} programs on the main renderer` : ''}`,
    '',
    '| Frame | Time | Mark | Source |',
    '| ---: | ---: | --- | --- |',
    ...(rows.length ? rows : ['| | | the source has no marks | Studio |']),
    '',
  ].join('\n')
  const template = readFileSync(resolve(root, SKILL, 'assets/brief.template.md'), 'utf8')
  const lines = template.split('\n')
  lines[0] = `# VFX brief · ${character} · ${effect}`
  // After the opening paragraph ("Step 00 of the workflow…").
  const at = lines.findIndex((l, i) => i > 1 && l.startsWith('- **'))
  lines.splice(at < 0 ? 3 : at, 0, block)
  return lines.join('\n')
}

function dossiers(root: string) {
  const base = () => refRoot(root)
  /** The folder of dossier `id` ("<character>/<effect>"), or a Refused. */
  function folder(id: string) {
    const [c, e, ...more] = id.split('/')
    if (more.length || !c || !e || c.startsWith('_') || c.startsWith('.') || e.startsWith('_') || e.startsWith('.')) throw new Refused('not a dossier: ' + id)
    const dir = resolve(base(), c, e)
    inside(dir)
    return dir
  }
  /** `abs` must lie under the root once links are followed (work/ is a junction in a worktree). */
  function inside(abs: string) {
    const top = existsSync(base()) ? realpathSync(base()) : base()
    let probe = abs
    while (!existsSync(probe) && dirname(probe) !== probe) probe = dirname(probe)
    const real = resolve(realpathSync(probe), relative(probe, abs))
    const r = relative(top, real)
    if (r === '' || r.startsWith('..') || isAbsolute(r)) throw new Refused('outside work/vfx-ref')
  }
  /** A file the tab may write or read: <c>/<e>/<name> under the root, never log.md. */
  function file(path: string, may: (name: string) => boolean) {
    const p = path.replaceAll('\\', '/')
    if (!p || isAbsolute(p) || /^[A-Za-z]:/.test(p) || p.split('/').some((x) => x === '..' || x === '.' || x === '')) throw new Refused('outside work/vfx-ref: ' + path)
    const parts = p.split('/')
    if (parts.length !== 3) throw new Refused('not <character>/<effect>/<file>: ' + path)
    const name = parts[2]
    if (name.toLowerCase() === 'log.md') throw new Refused('log.md is written in the conversation, never here')
    if (!may(name)) throw new Refused('not a file the tab writes: ' + name)
    const dir = folder(parts[0] + '/' + parts[1])
    const abs = resolve(dir, name)
    inside(abs)
    return { dir, abs, name }
  }

  function list() {
    const top = base()
    const out: unknown[] = []
    if (!existsSync(top)) return { root: 'work/vfx-ref', effects: out }
    for (const c of readdirSync(top).sort()) {
      if (c.startsWith('_') || c.startsWith('.') || !statSync(resolve(top, c)).isDirectory()) continue
      for (const e of readdirSync(resolve(top, c)).sort()) {
        const dir = resolve(top, c, e)
        if (e.startsWith('_') || e.startsWith('.') || !statSync(dir).isDirectory()) continue
        const ok = approvals(read(resolve(dir, 'log.md')))
        out.push({
          id: `${c}/${e}`,
          character: c,
          effect: e,
          brief: existsSync(resolve(dir, 'brief.md')),
          spec: existsSync(resolve(dir, 'spec.json')),
          log: existsSync(resolve(dir, 'log.md')),
          approved: [...ok].filter(([, v]) => v.state === 'approved' || v.state === 'self').map(([k]) => k),
          changed: statSync(dir).mtime.toISOString(),
        })
      }
    }
    return { root: 'work/vfx-ref', effects: out }
  }

  function one(id: string) {
    const dir = folder(id)
    if (!existsSync(dir)) return null
    const names = readdirSync(dir).sort()
    const log = read(resolve(dir, 'log.md'))
    const ok = approvals(log)
    const specText = read(resolve(dir, 'spec.json'))
    let spec: unknown = null,
      specError: string | null = null
    if (specText !== null)
      try {
        spec = JSON.parse(specText)
      } catch (e) {
        specError = (e as Error).message
      }
    const capture = captureConfig(root)
    return {
      id,
      /** The folder as a job's command line names it (V6). */
      dir: jobPath(root, dir),
      capture: Object.fromEntries(Object.entries(capture).map(([k, v]) => [k, Object.keys(v.moves)])),
      brief: read(resolve(dir, 'brief.md')),
      specText,
      spec,
      specError,
      log,
      steps: steps(root).map((s) => ({
        ...s,
        files: s.files.map((f) => ({ ...f, have: present(dir, f.name, names) })),
        state: ok.get(s.step)?.state ?? 'none',
        line: ok.get(s.step)?.line ?? null,
      })),
      stills: names.filter((n) => STILL.test(n)),
      files: names,
    }
  }

  function create(data: { character?: unknown; effect?: unknown; from?: unknown }) {
    const { character, effect } = data
    const from = data.from && typeof data.from === 'object' ? (data.from as Record<string, unknown>) : null
    if (typeof character !== 'string' || !SLUG.test(character) || character.length > 48) throw new Bad('character: lower case letters, digits and hyphens')
    if (typeof effect !== 'string' || !SLUG.test(effect) || effect.length > 48) throw new Bad('effect: lower case letters, digits and hyphens')
    if (!from || (from.origin !== 'game' && from.origin !== 'spec')) throw new Bad('a dossier is made from a source of origin game or spec only')
    const dir = folder(`${character}/${effect}`)
    const at = resolve(dir, 'brief.md')
    if (existsSync(at)) return { code: 409, data: { error: 'exists', id: `${character}/${effect}` } }
    mkdirSync(dir, { recursive: true })
    writeFileSync(at, brief(root, character, effect, from), { flag: 'wx' })
    return { code: 201, data: { id: `${character}/${effect}`, written: ['brief.md'] } }
  }

  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = new URL(req.url ?? '', 'http://x')
    const route = url.pathname
    if (route !== '/__studio/vfx/effects' && route !== '/__studio/vfx/effect' && route !== '/__studio/vfx/file') return next()
    if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
    try {
      if (route === '/__studio/vfx/effects') return req.method === 'GET' ? send(res, 200, list()) : send(res, 405, {})
      if (route === '/__studio/vfx/effect') {
        if (req.method === 'GET') {
          const d = one(url.searchParams.get('id') ?? '')
          return d ? send(res, 200, d) : send(res, 404, { error: 'no dossier' })
        }
        if (req.method !== 'POST') return send(res, 405, {})
        const r = create(JSON.parse(await body(req)))
        return send(res, r.code, r.data)
      }
      const path = url.searchParams.get('path') ?? ''
      if (req.method === 'GET') {
        const f = file(path, (n) => SHOWN.test(n))
        if (!existsSync(f.abs)) return send(res, 404, { error: 'no file' })
        const data = readFileSync(f.abs)
        res.setHeader('Content-Type', TYPES[f.name.slice(f.name.lastIndexOf('.') + 1)])
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Accept-Ranges', 'bytes')
        // A <video> asks for byte ranges.
        const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''))
        if (range && (range[1] || range[2])) {
          const size = data.length
          const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
          const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1
          if (start >= size || start > end) {
            res.statusCode = 416
            res.setHeader('Content-Range', `bytes */${size}`)
            return res.end()
          }
          res.statusCode = 206
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
          return res.end(data.subarray(start, end + 1))
        }
        res.statusCode = 200
        return res.end(data)
      }
      if (req.method === 'PUT') {
        const f = file(path, (n) => TEXTS.has(n))
        if (!existsSync(f.dir)) return send(res, 404, { error: 'no dossier' })
        const text = await body(req, 1024 * 1024)
        if (f.name === 'spec.json') JSON.parse(text)
        if (read(f.abs) === text) return send(res, 200, { path, kept: null, same: true })
        const kept = keep(f.abs)
        writeFileSync(f.abs, text)
        return send(res, 200, { path, kept })
      }
      if (req.method === 'POST') {
        const f = file(path, (n) => STILL.test(n))
        if (!existsSync(f.dir)) return send(res, 404, { error: 'no dossier' })
        const png = await raw(req, STILL_LIMIT)
        if (!png.subarray(0, 8).equals(PNG)) throw new Bad('not a PNG')
        if (existsSync(f.abs) && readFileSync(f.abs).equals(png)) return send(res, 200, { path, kept: null, same: true })
        const kept = keep(f.abs)
        writeFileSync(f.abs, png)
        return send(res, 200, { path, kept, bytes: png.length })
      }
      send(res, 405, {})
    } catch (e) {
      if (e instanceof Refused) return send(res, 403, { error: e.message })
      if (e instanceof Bad || e instanceof SyntaxError) return send(res, 400, { error: e.message })
      send(res, 500, { error: String(e) })
    }
  }
  return { handle }
}

export function studioVfx(): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    const runners = new Map<string, ReturnType<typeof runner>>()
    const d = dossiers(server.config.root)
    server.middlewares.use((req, res, next) => void d.handle(req, res, next))
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/__studio/vfx/job') return next()
      const {id}=toolProject()
      let r=runners.get(id)
      if (!r) runners.set(id,r=runner(server.config.root))
      void r.handle(req,res,next)
    })
    server.httpServer?.once('close',()=>{ for (const r of runners.values()) r.stop() })
  }
  return {
    name: 'studio-vfx',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}
