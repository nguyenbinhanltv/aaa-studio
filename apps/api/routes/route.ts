// What a row of the table of addresses is (index.ts), and how a call finds its row.
import { z } from 'zod'
import { workshopRefusal, refusalOf, type Code, type WorkshopCode } from '../faults.ts'

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
/** Whose call the local API takes: one of a project's session keys, the key that only makes projects, or no key. */
export type Who = 'owner' | 'read' | 'agent' | 'worker' | 'create' | 'anyone'
/** What an agent may do with it (docs/planning/agent-access.md). To look it needs the project's read key and no other. The
 *  agent key opens the same and, where the row names it: `edit` once the user lets agents edit the project (changes.ts),
 *  `asked` for the agent's side of a request of the workshop, which only the user makes. `never` is the user's own:
 *  sharing, publishing, deleting for good, paid services, what has no way back, and whatever only the page or the worker
 *  has a use for. */
export type Agent = 'look' | 'edit' | 'asked' | 'never'
export const AGENT: Record<Agent, string> = {
  look: 'may call it',
  edit: 'only in a project the user lets agents edit, with the agent key; each change can be undone',
  asked: 'only the agent the user handed this request to, through pipelines/avatar/agent-session.mjs',
  never: 'may not: this is for the user, the page or the worker',
}
/** Whether a session key makes this call. The agent key opens whatever an agent that looks may call. */
export const opens = (r: Pick<Route, 'who' | 'agent'>, key: Who) => r.who.includes(key) || (key === 'agent' && r.agent === 'look' && r.who.includes('read'))
/** A body or an answer that is not JSON. */
export interface Bytes {
  type: string
  is: string
}
export const isBytes = (v: z.ZodType | Bytes | undefined): v is Bytes => !!v && !(v instanceof z.ZodType)

/** The groups of the table. The id names a group's page, docs/reference/http-api/<id>.md, and its part of the description,
 *  /studio-api/v1/openapi/<id>.json; `holds` says on the first page what is in it. */
export const GROUPS = {
  server: { name: 'The server', holds: 'whether it answers, what is here, the description of the API, the admin page' },
  projects: { name: 'Projects', holds: 'which there are, what one contains by id, when it was saved, a new one, sending one online' },
  document: { name: 'Working document', holds: 'everything the Studio saves of a project, whole; a stream that tells each save' },
  changes: { name: 'What agents change', holds: 'single changes: sound levels, names, presets, effects on an item, a model from the inbox; undoing one' },
  models: { name: 'Saved models', holds: 'their files, versions and small pictures' },
  catalogue: { name: 'Catalogue', holds: 'versions of assets with their files and rights, remarks on them' },
  notes: { name: 'Notes of the user', holds: 'reading them, answering one, writing one' },
  packages: { name: 'Packages', holds: 'making, reviewing, publishing and taking back a package' },
  jobs: { name: 'Jobs', holds: 'checks of a version, and the worker that does them' },
  characters: { name: 'Characters', holds: 'the workshop\'s characters, their files, the finished versions' },
  making: { name: 'Making a character', holds: 'what the user saves in each step of the workshop' },
  requests: { name: 'Requests to an agent', holds: 'a step the user asks an agent for, from the asking to the end' },
  workshop: { name: 'Motions and settings of the workshop', holds: 'motions to try a character with, the settings' },
  effects: { name: 'Effect dossiers', holds: 'the files and scripts of an effect that is being made' },
  checks: { name: 'Budgets and test pictures', holds: 'what each model costs beside its budget, pictures of tests' },
  windows: { name: 'Windows open to agents', holds: 'the window of the Studio the user opened to an agent' },
} as const
export type GroupId = keyof typeof GROUPS
export type Group = (typeof GROUPS)[GroupId]['name']

export interface Route {
  /** The heading it stands under. */
  group: Group
  method: Method
  /** Its address on the local API (npm run local). `{name}` is one part of the path; `{path}` may hold several. */
  api?: string
  /** Its address on the Studio's own server (npm run dev, npm run preview). */
  studio?: string
  /** The address it had before a call named its project; it means the package marked "legacy" in its project.json. */
  old?: string
  /** The hosted Studio answers at `studio` too. */
  hosted?: true
  /** A hosted Studio answers it to the programs of an account (remote.ts): at /api/v1, and through the tools at /mcp. One that
   *  only looks may be called by each of them; any other by those the user lets edit. */
  remote?: true
  /** The keys the local API takes for it; none for an address only the Studio's server has. That one takes no key: it
   *  serves its own page and programs of this computer. */
  who: readonly Who[]
  agent: Agent
  /** What it is for, in a sentence. */
  does: string
  /** What else a caller has to know. */
  more?: string
  /** The parts of the path besides {project}, and the query. */
  params?: Record<string, z.ZodType>
  query?: Record<string, z.ZodType>
  headers?: Record<string, string>
  /** A write that is done once: it needs Idempotency-Key, and the same call again gets the first answer again. */
  once?: true
  body?: z.ZodType | Bytes
  /** The status of a call that went well; 200 when left out. */
  status?: 201 | 202
  /** Another one it may have: 200 for a draft. */
  or?: 200 | 201 | 304
  answer: z.ZodType | Bytes
  /** The refusals of its own; `errorsOf` adds those every such address has. */
  errors?: readonly (Code | WorkshopCode)[]
  /** The Studio's tools say what went wrong as {"error": "<sentence>"}: a status, and when it comes. */
  says?: Record<number, string>
  /** What a key that may not call it is told, when that is not FORBIDDEN. */
  refused?: Code
  /** An old address that still answers; the name of the row to use now. */
  instead?: string
  /** A call that runs, and what it answers, in the project GAME. The ids of what was made there are those of whoever made
   *  it; within the table one thing has one id. `file`: the file that is sent, when the body is one; `form`: the
   *  fields of a form, as a browser sends them. tests/api-calls.mjs runs
   *  each as its page prints it. */
  example: { params?: Record<string, string | number>; query?: Record<string, string | number>; body?: unknown; file?: string; form?: string; answer?: unknown }
}
/** One row, with the types of its own path, query and body. */
export const route = <const R extends Route>(r: R): R => r

// What the tables share: the two beginnings of an address, a number in one, a time, and the values the examples show.
export const P = '/studio-api/v1/projects/{project}/'
export const EDITOR = '/__studio/projects/{project}/editor'
export const whole = z.coerce.number().int().positive()
export const time = z.number().int().describe('Milliseconds since 1970.')
/** The project of the examples. This and the names of what is in it stand for those of an installed project, which its
 *  catalog/examples.json gives: tools/studio/api-doc.mjs prints them. */
export const GAME = 'my-game'
/** The file sword.glb of the catalogue: 8 bytes, Z2xURgIAAAA= in base64. */
export const HASH = 'dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f'
/** The VRM of a character finished in the workshop. */
export const VRM = 'e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468'
/** A project made in the Studio. */
export const LOCAL = 'local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11'
export const AT = 1798000000000

const WORKSHOP = P + 'avatars'
export const isWorkshop = (r: Route) => !!r.api?.startsWith(WORKSHOP)

/** Why the registry does not open a project; the workshop says it in small letters. */
const UNOPENED: Code[] = ['BAD_PROJECT_ID', 'PROJECT_NOT_FOUND', 'PROJECT_UNSUPPORTED', 'PROJECT_INVALID', 'PROJECT_NOT_AUTHORIZED']
/** Every code a row may answer with, and its status; `remote`: on the personal API of a hosted Studio. */
export function errorsOf(r: Route, remote = false): { code: string; status: number }[] {
  const codes = new Set<string>(remote && isWorkshop(r) ? ['CAPABILITY_MISSING'] : r.errors)
  const project = [r.api, r.studio].some((a) => a?.includes('{project}'))
  const add = (...more: string[]) => more.forEach((c) => codes.add(c))
  if (remote) {
    add('KEY_REFUSED', 'BAD_METHOD', 'CALLS_USED_UP', 'TOO_FAST', 'INTERNAL')
    if (project) add('NOT_FOUND')
    if (r.params || r.query || r.body) add('BAD_INPUT')
    if (r.agent !== 'look') add('PROGRAM_LOOKS', 'PLAN_EDITS', 'AGENTS_LOOK_ONLY', 'PLAN_STORAGE', 'BODY_LIMIT', 'BUSY')
    if (r.once) add('BAD_TYPE', 'KEY_CONFLICT')
    if (isBytes(r.body)) add('PLAN_FILE', 'PLAN_TODAY')
    return stated([...codes])
  }
  if (r.api) {
    add('BAD_ORIGIN', 'INTERNAL')
    if (!r.who.includes('anyone')) add('UNAUTHORIZED')
    if (project) add('NOT_FOUND', r.refused ?? 'FORBIDDEN')
  }
  if (r.params || r.query || r.body) add(isWorkshop(r) ? 'not_found' : 'BAD_INPUT')
  if (r.body && !isWorkshop(r)) add(...(isBytes(r.body) ? [] : ['BAD_TYPE']), 'BODY_LIMIT')
  if (r.once) add('BAD_INPUT', 'DISK_FULL', 'KEY_CONFLICT', 'BUSY')
  if (r.agent === 'edit') add('AGENTS_LOOK_ONLY')
  if (isWorkshop(r)) {
    add('forbidden', 'internal', 'project_not_open_in_api', ...UNOPENED.map((c) => c.toLowerCase()))
    if (r.body) add('bad_request', 'too_large')
  } else if (r.studio) {
    if (!r.says) add('FORBIDDEN', 'STORE_UNAVAILABLE', 'BUSY')
    if (project && r.studio !== '/__studio/projects/{project}') add(...UNOPENED, 'PROJECT_NOT_OPEN_IN_API', 'NOT_EDITABLE', 'CAPABILITY_MISSING')
  }
  return stated([...codes])
}
const stated = (codes: string[]) =>
  codes
    .map((code) => ({ code, status: (workshopRefusal(code) ?? refusalOf(code as Code)).status }))
    .sort((a, b) => a.status - b.status || a.code.localeCompare(b.code))

const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** The parts of an address, or undefined when it is not this row's: `assets/{asset}/versions/{rev}` against a path. */
export function matcher(template: string) {
  const names: string[] = []
  const re = new RegExp(
    '^' +
      template
        .split(/\{(\w+)\}/)
        .map((part, i) => (i % 2 ? (names.push(part), part === 'path' ? '(.+)' : '([^/]+)') : quote(part)))
        .join('') +
      '$',
  )
  return (path: string) => {
    const m = re.exec(path)
    return m ? Object.fromEntries(names.map((n, i) => [n, m[i + 1]])) : undefined
  }
}
/** The address of a call: the row's template with its parts and its query filled in. */
export function addressOf(template: string, params: Record<string, string | number> = {}, query: Record<string, string | number | undefined> = {}) {
  const path = template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (params[name] === undefined) throw Error(`${template}: no ${name}`)
    return String(params[name]).split(name === 'path' ? '/' : /(?!)/).map(encodeURIComponent).join('/')
  })
  const search = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])))
  return search.size ? path + '?' + search : path
}
