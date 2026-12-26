// The one project registry (docs/architecture/local.md#projects). Vite (tools/project-packages.ts), the local API
// (server.ts, editor.ts, packages.ts), the avatar routes (avatar/studio.mjs), MCP, the worker and the command line
// (tools/project-cli.mjs) all ask it which projects exist, which may be opened and what each declares.
//
// No dependency beyond node: builtins and faults.ts, so the Vite config can bundle it and a fresh clone builds without apps/.
//
// Words used throughout:
//   installed      a trusted source package: projects/<id>/project.json with integration "studio/index.ts". Only
//                  checked-in code under the repository; AAA_HOME supplies data, never modules.
//   local          a data-only project made in this editor (local-<uuid>, a row of editor_projects in AAA_HOME).
//   listed         an id the machine's owner names in AAA_PROJECTS that is neither of the above: data only (catalog,
//                  connector profile, characters), never a Studio workspace.
//   available      one of the three above, or an id the policy refuses (see authorized).
//   authorized     the policy lets this process open it. Default: every installed package and every local project.
//                  AAA_PROJECTS (or AAA_PROJECT), when set, is the owner's allow list: only the packages it names, plus
//                  the data-only ids it names, plus local projects (the owner made them through the create capability).
//                  Nothing is ever authorized because a folder appeared somewhere.
//   unsupported    projects/<id>/project.json without integration: a manifest alone opens nothing (unless listed).
//   invalid        a manifest that claims an integration but breaks a rule, or a catalogue that is no JSON. The others open
//                  all the same; a build and the hosted server stop on it (assertValid).
//   missing        no such project.
//   capability     what a package declares in project.json "capabilities" (default none). Optional Studio services
//                  (the VFX jobs, the asset budgets) start only for a project that declares them; nothing is assumed
//                  from how many packages are installed. One is the Studio's own and no project declares it: the
//                  library of effects, which every project has that opens in the Studio.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { refusalOf, type Code } from './faults.ts'

export const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/i
const RESERVED = new Set(['home', 'editor', '__proto__', 'prototype', 'constructor'])
/** The id of a project made in the Studio. */
export const LOCAL = /^local-[a-f0-9-]{36}$/

/** What a package may declare. Unknown names are refused, so a typo is an error, not a silently missing service. */
export const CAPABILITIES = {
  'vfx-jobs': 'the VFX skill scripts as jobs and dossiers (/__studio/vfx)',
  'asset-budgets': 'the asset manifest and budgets (/__studio/assets; catalog/sources.json and catalog/budgets.json)',
  practice: 'a Phòng tập (?practice): capture, probe and trace drive it',
  avatar: 'uses characters from Xưởng nhân vật in its game',
  audio: 'its own audio banks and mixer',
} as const
/** The Studio's own library, which stands in every answer about a project that opens in the Studio: the reference effects of 00GameDevs and Eteru and the material samples (vendor/, SHA-256 and
 *  licence checked) and their thumbnails. */
export const LIBRARY = 'vfx-library'
export type Capability = keyof typeof CAPABILITIES | typeof LIBRARY

// $schema is the editor's: it names the JSON Schema that completes and checks the file as it is written.
const KEYS = new Set(['$schema', 'id', 'name', 'entry', 'integration', 'legacy', 'lightItem', 'storage', 'catalog', 'capabilities', 'qa'])

export interface Package {
  id: string
  name: string
  /** The page's URL, always /projects/<id>/index.html. */
  entry: string
  /** The package ships that page itself; otherwise the Studio supplies it (tools/project-packages.ts). */
  ownPage: boolean
  /** The URL of the page this package brings for `/`, before the Studio (docs/planning/landing.md). */
  legacy: boolean
  lightItem?: string
  capabilities: Capability[]
  /** QA defaults the shared tools read instead of naming the project's content (tools/studio/golden.mjs). */
  qa: { golden: string[] }
}
export interface Problem {
  /** The folder's name. */
  id: string
  /** The project's own name; the folder's where project.json gives none that counts. */
  name: string
  status: 'unsupported' | 'invalid'
  /** One line. It can hold text of the file, so a page escapes it. */
  reason: string
  /** What to repair, as a path of the repository. */
  file: string
}
export interface Scan {
  root: string
  packages: Package[]
  problems: Problem[]
}
export type Kind = 'package' | 'local' | 'listed'
export type Status = 'available' | 'not-authorized' | 'unsupported' | 'invalid' | 'missing' | 'bad-id'
export interface Resolution {
  id: string
  status: Status
  kind?: Kind
  name?: string
  /** Has a Studio working document (installed or local). A listed data-only project has none. */
  editable: boolean
  capabilities: Capability[]
  /** For an answer: HTTP status, a stable code and a sentence for the person. */
  http: number
  code: string
  message: string
}
type Env = Record<string, string | undefined>
export interface Context {
  scan: Scan
  /** The local editor projects; called only for a local-<uuid> id. */
  locals?: () => { id: string; name: string }[]
  env?: Env
  /** false: ids named only in AAA_PROJECTS are not opened here (the editor-only Vite server). */
  listed?: boolean
}

export const validId = (id: unknown): id is string =>
  typeof id === 'string' && ID.test(id) && !DEVICE.test(id) && !RESERVED.has(id)

/** One line without control signs, for a terminal: a folder's name and what a file says can hold anything. */
export const oneLine = (text: string) => text.replace(/[\p{C}\p{Z}]+/gu, ' ').trim()
/** What is wrong with the package in `folder`. `file`: what to repair, inside the package; the folder itself is ''. */
function wrongWith(folder: string, reason: string, file = 'project.json', name = folder): Problem {
  // One line of a length that is read.
  const line = oneLine(reason)
  return { id: folder, name, status: 'invalid', reason: line.length > 300 ? line.slice(0, 299) + '…' : line, file: oneLine(`projects/${folder}${file && '/' + file}`) }
}

/** Check one project.json against the rules; `has(rel)` says whether a file of the package exists. */
export function parseManifest(
  folder: string,
  data: unknown,
  has: (rel: string) => boolean,
): { package: Package } | { problem: Problem } {
  const m = (data && typeof data === 'object' && !Array.isArray(data) ? data : {}) as Record<string, unknown>
  const name = typeof m.name === 'string' && m.name.trim() && m.name.length <= 80 ? m.name : undefined
  const bad = (reason: string, file?: string) => ({ problem: wrongWith(folder, reason, file, name) })
  if (m !== data) return bad('project.json is not an object')
  if (m.id !== folder) return bad(`"id" must be "${folder}", the folder's name`)
  if (!name) return bad('"name" must be a text of 1 to 80 characters')
  const extra = Object.keys(m).filter((k) => !KEYS.has(k))
  if (extra.length) return bad('unknown field ' + extra.map((k) => `"${k}"`).join(', '))
  if (m.$schema !== undefined && typeof m.$schema !== 'string') return bad('"$schema" must be the address of a JSON Schema')
  const caps = m.capabilities ?? []
  const odd = Array.isArray(caps) ? caps.filter((c) => typeof c !== 'string' || !Object.hasOwn(CAPABILITIES, c)) : [caps]
  if (!Array.isArray(caps) || odd.length)
    return bad(`"capabilities" must list only ${Object.keys(CAPABILITIES).join(', ')}, not ${odd.map((c) => JSON.stringify(c)).join(', ')}`)
  if (new Set(caps).size !== caps.length) return bad('"capabilities" repeats a name')
  const qa = m.qa ?? {}
  if (typeof qa !== 'object' || Array.isArray(qa) || Object.keys(qa as object).some((k) => k !== 'golden'))
    return bad('"qa" may hold only "golden"')
  const golden = (qa as { golden?: unknown }).golden ?? []
  if (!Array.isArray(golden) || golden.some((g) => typeof g !== 'string' || !ID.test(g))) return bad('"qa.golden" must list item ids')
  if (m.legacy !== undefined && typeof m.legacy !== 'boolean') return bad('"legacy" must be true or false')
  if (m.lightItem !== undefined && (typeof m.lightItem !== 'string' || !ID.test(m.lightItem))) return bad('"lightItem" must be an item id')
  if (m.storage !== undefined && m.storage !== 'local') return bad('"storage" may only be "local"')
  if (m.catalog !== undefined && (typeof m.catalog !== 'string' || !/^[a-z0-9_-]+(\/[a-z0-9_.-]+)*\.json$/i.test(m.catalog) || m.catalog.includes('..') || !has(m.catalog)))
    return bad('"catalog" must name a JSON file inside the package')
  if (m.integration === undefined)
    return { problem: { ...bad('project.json declares no integration (studio/index.ts)').problem, status: 'unsupported' } }
  if (!validId(folder) || folder.startsWith('local-')) return bad(`"${folder}" is a reserved name`)
  if (m.integration !== 'studio/index.ts') return bad('"integration" must be "studio/index.ts"')
  if (!has('studio/index.ts')) return bad('studio/index.ts is missing', 'studio/index.ts')
  // A page of its own is optional: without "entry" the Studio supplies the page at the same URL.
  const entry = `/projects/${folder}/index.html`
  if (m.entry !== undefined && m.entry !== entry) return bad(`"entry" must be "${entry}", or left out for the Studio's page`)
  if (m.entry !== undefined && !has('index.html')) return bad('index.html is missing', 'index.html')
  if (caps.includes('asset-budgets') && !(has('catalog/sources.json') && has('catalog/budgets.json')))
    return bad('"asset-budgets" needs catalog/sources.json and catalog/budgets.json')
  return {
    package: {
      id: folder,
      name,
      entry,
      ownPage: m.entry !== undefined,
      legacy: m.legacy === true,
      ...(typeof m.lightItem === 'string' && { lightItem: m.lightItem }),
      capabilities: caps as Capability[],
      qa: { golden: golden as string[] },
    },
  }
}

/** Every folder of `root` with a project.json: the packages that pass, and what is wrong with the others. `catalogues`: a
 *  package whose catalog/assets.json is no JSON does not pass, since its page cannot open; the tools that write that file ask
 *  without it. */
export function scanPackages(root: string, catalogues = true): Scan {
  const packages: Package[] = []
  const problems: Problem[] = []
  if (existsSync(root))
    for (const dir of readdirSync(root, { withFileTypes: true })) {
      const base = join(root, dir.name)
      if (!dir.isDirectory() || !existsSync(join(base, 'project.json'))) continue
      if (!ID.test(dir.name)) {
        problems.push(wrongWith(dir.name, 'the folder name is not a project id', ''))
        continue
      }
      let file = 'project.json', name: string | undefined
      const read = () => JSON.parse(readFileSync(join(base, file), 'utf8'))
      try {
        const r = parseManifest(dir.name, read(), (rel) => existsSync(join(base, rel)))
        if ('problem' in r) {
          problems.push(r.problem)
          continue
        }
        name = r.package.name
        file = 'catalog/assets.json'
        if (catalogues && existsSync(join(base, file))) read()
        packages.push(r.package)
      } catch (e) {
        // The system's own sentence names the whole path on this computer, and a page shows the reason: its code is enough.
        const why = e instanceof SyntaxError ? 'as JSON: ' + e.message : `(${(e as NodeJS.ErrnoException).code})`
        problems.push(wrongWith(dir.name, `${file} cannot be read ${why}`, file, name))
      }
    }
  const legacy = packages.filter((p) => p.legacy)
  if (legacy.length > 1)
    for (const p of legacy) {
      packages.splice(packages.indexOf(p), 1)
      problems.push(wrongWith(p.id, 'more than one package says "legacy": true', undefined, p.name))
    }
  return { root, packages, problems }
}

/** For a build and the hosted server: stop on any invalid package rather than ship a half-registered one. */
export function assertValid<T extends Pick<Scan, 'problems'>>(scan: T) {
  const invalid = scan.problems.filter((p) => p.status === 'invalid')
  if (invalid.length) throw Error('Invalid project package: ' + invalid.map((p) => `projects/${oneLine(p.id)}: ${p.reason}`).join('; '))
  return scan
}

/** The owner's allow list (AAA_PROJECTS, or AAA_PROJECT for one), or null when none is set. */
export function allowList(env: Env = process.env): string[] | null {
  const raw = env.AAA_PROJECTS || env.AAA_PROJECT
  if (!raw) return null
  const ids = [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))]
  for (const id of ids) if (!validId(id)) throw Error(`AAA_PROJECTS: "${id}" is not a project id (a-z, 0-9, - and _, up to 64)`)
  return ids
}

/** The refusal of each decision; its status and sentence are in faults.ts. */
const REFUSED: Record<Exclude<Status, 'available'>, Code> = {
  'bad-id': 'BAD_PROJECT_ID',
  missing: 'PROJECT_NOT_FOUND',
  unsupported: 'PROJECT_UNSUPPORTED',
  invalid: 'PROJECT_INVALID',
  'not-authorized': 'PROJECT_NOT_AUTHORIZED',
}

/** Decide one id. Every endpoint that takes a project asks this, so they agree. */
export function resolveProject(id: unknown, ctx: Context): Resolution {
  const answer = (status: Status, extra: Partial<Resolution> = {}): Resolution => {
    const code = status === 'available' ? 'OK' : REFUSED[status]
    const { status: http, message } = code === 'OK' ? { status: 200, message: '' } : refusalOf(code)
    return { id: String(id), status, editable: false, capabilities: [], http, code, message, ...extra }
  }
  if (!validId(id)) return answer('bad-id')
  const allow = allowList(ctx.env)
  const pack = ctx.scan.packages.find((p) => p.id === id)
  if (pack) {
    const meta = { kind: 'package' as const, name: pack.name, capabilities: [LIBRARY, ...pack.capabilities] as Capability[] }
    return allow && !allow.includes(id) ? answer('not-authorized', meta) : answer('available', { ...meta, editable: true })
  }
  const problem = ctx.scan.problems.find((p) => p.id === id)
  if (problem?.status === 'invalid') return answer('invalid', { name: problem.name, message: refusalOf('PROJECT_INVALID').message + ' ' + problem.reason })
  if (LOCAL.test(id)) {
    const row = (ctx.locals?.() ?? []).find((r) => r.id === id)
    return row ? answer('available', { kind: 'local', name: row.name, editable: true, capabilities: [LIBRARY] }) : answer('missing')
  }
  if (id.startsWith('local-')) return answer('missing')
  if (ctx.listed !== false && allow?.includes(id)) return answer('available', { kind: 'listed', name: id })
  if (problem) return answer('unsupported', { message: refusalOf('PROJECT_UNSUPPORTED').message + ' ' + problem.reason })
  return answer('missing')
}

/** The projects the local API opens sessions for at start: the same policy as resolveProject. */
export function backendProjects(ctx: Context): string[] {
  const allow = allowList(ctx.env)
  const locals = (ctx.locals?.() ?? []).map((r) => r.id)
  const wanted = allow ?? ctx.scan.packages.map((p) => p.id)
  return [...new Set([...wanted, ...locals])].filter((id) => resolveProject(id, ctx).status === 'available')
}

/** Every project this context knows of, with its decision: for a launcher or a diagnosis. */
export function describeProjects(ctx: Context) {
  const ids = new Set([
    ...ctx.scan.packages.map((p) => p.id),
    ...ctx.scan.problems.map((p) => p.id),
    ...(ctx.locals?.() ?? []).map((r) => r.id),
    ...(ctx.listed === false ? [] : (allowList(ctx.env) ?? [])),
  ])
  return [...ids].map((id) => resolveProject(id, ctx))
}

/** This machine's data folder (AAA_HOME), as db.ts home() reads it. */
export const homeDir = (env: Env = process.env) =>
  resolve(env.AAA_HOME || join(env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local'))

/** The asset that holds a project's working document (editor.ts). */
export const STATE = 'studio-editor'

/** The projects made in this editor, from a store's studio.sqlite (read only; none when there is no store yet). */
export function localProjectsAt(file: string): { id: string; name: string }[] {
  if (!existsSync(file)) return []
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    if (!db.prepare("select 1 from sqlite_master where type='table' and name='editor_projects'").get()) return []
    return db.prepare('select project as id, name from editor_projects order by rowid').all() as { id: string; name: string }[]
  } finally {
    db.close()
  }
}

// The repository's own packages, read once per process. Tests point it at a fixture folder in-process only: no
// environment variable or data folder can move the trusted root.
let repoRoot = fileURLToPath(new URL('../../projects/', import.meta.url))
let repoScan: Scan | undefined
export function repoPackages(catalogues = true): Scan {
  return catalogues ? (repoScan ??= scanPackages(repoRoot)) : scanPackages(repoRoot, false)
}
/** What a package contains (projects/<id>/catalog/contents.json, which tools/studio/contents.mjs writes from an open page):
 *  its items with their clips, its rooms, sounds and arenas. Undefined for a project made in the Studio. */
export function packageContents(id: string) {
  const { root, packages } = repoPackages()
  const file = join(root, id, 'catalog', 'contents.json')
  return packages.some((p) => p.id === id) && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined
}
/** What stands in a project before anything is saved there: what its package contains, and the library of effects, which is
 *  the same in all of them (library.json, which tools/studio/contents.mjs writes too). */
export function shippedContents(id: string) {
  const contents = packageContents(id)
  return contents || LOCAL.test(id) ? { ...contents, ...JSON.parse(readFileSync(new URL('library.json', import.meta.url), 'utf8')) } : undefined
}
/** Where a file of a package's catalogue is on the disk. One the package serves, "public/assets/…", is in its own folder
 *  `public`; Studio Demo's still stand in the repository's own (docs/planning/demo-online.md, SD5). Any other is a path of
 *  the repository. `root`: the packages' folder. */
export function sourceFile(id: string, source: string, root = repoRoot) {
  const own = join(root, id, source), shared = join(root, '..', source)
  return source.startsWith('public/') && (existsSync(own) || !existsSync(shared)) ? own : shared
}
export function useProjectsRootForTests(root: string) {
  repoRoot = root
  repoScan = undefined
}
