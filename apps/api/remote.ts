// A hosted Studio as the programs of an account see it (programs.ts): the rows of the table that are marked `remote`, in the
// projects the person gave the program. The personal API at /api/v1 and the tools at /mcp both ask here
// (apps/host/programs.ts), so neither can open more than the other.
//
// A row that changes something opens when three things are so: the person let this program edit, the account has Premium, and
// the project is open to agents (changes.ts, mayEdit). What is not the program's in any case has no row here: sharing,
// publishing, deleting for good, resetting, and opening a project to agents.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Account } from './account.ts'
import { register } from './catalog.ts'
import { mayEdit } from './changes.ts'
import { CHANGING, once } from './changing.ts'
import { index } from './contents.ts'
import { ensure, ensureRoom, Fault, fingerprint, id, Turns } from './db.ts'
import { LOOKING, capabilities, givenTo, withBody, type Given, type Look } from './looking.ts'
import { authorizedProjects, editableProject, projectInfo } from './packages.ts'
import { NAMES, ROUTES, STORE, WORKSHOP, find, isWorkshop } from './routes/index.ts'
import { openapi, parts } from './routes/openapi.ts'
import { takeModel } from './uploads.ts'

const ROWS = { ...STORE, ...WORKSHOP }
type Rows = typeof ROWS
export type RemoteName = { [N in keyof Rows]: Rows[N] extends { remote: true } ? N : never }[keyof Rows]
export const REMOTE = NAMES.filter((n): n is RemoteName => !!ROUTES[n].remote)
/** Where the personal API begins; the table's own beginning is the local API's. */
export const BASE = '/api/v1'
const TABLE = '/studio-api/v1'

/** Why a program may not change anything. */
export type Closed = 'PROGRAM_LOOKS' | 'PLAN_EDITS'
export interface Reached {
  home: Account
  /** The ones the person gave the program; null for all of them, also those made later. */
  projects: string[] | null
  origin: string
  /** Its name, as the person knows it: it stands beside what it changes. */
  by: string
  closed?: Closed
}
/** What comes with a call that changes something. */
export interface Sent {
  body?: unknown
  /** The caller's name for the call: once done, the same call again gets the first answer. */
  key?: string
  file?: { parts: AsyncIterable<Buffer>; length?: string }
}
/** Two calls with the same name at once are one after the other. One server answers for an account (k8s/studio.yaml). */
const turns = new Turns()

export function remote({ home, projects, origin, by, closed }: Reached) {
  const s = home.store
  const open = async () => (await authorizedProjects(s)).filter((id) => !projects || projects.includes(id))

  /** The workshop answers a browser. Its lists are read as one would, without a line in between. */
  async function workshop(p: string, rest: string, query: URLSearchParams): Promise<unknown> {
    const search = query.size ? '?' + query : ''
    let status = 200, said = ''
    const res = { setHeader() {}, writeHead: (code: number) => ((status = code), res), end: (text = '') => void (said += text) }
    await home.workshop({ method: 'GET', url: rest + search, headers: {} } as IncomingMessage, res as unknown as ServerResponse, { project: p, rest, search })
    if (status !== 200) throw Error(`the workshop answered ${status}: ${said}`)
    return JSON.parse(said)
  }
  /** What a package brings that this account has no file for is not on its stage either (apps/studio/project/session.ts, lacks). */
  async function contents(look: Look, a: Parameters<typeof LOOKING.contents>[1]) {
    const all = await LOOKING.contents(look, a)
    if (!all.items || (await s.get('select 1 from private_files limit 1'))) return all
    return { ...all, items: all.items.filter((i) => !(i as { private?: true }).private) }
  }

  async function change(name: RemoteName, p: string, look: Look, contract: string, a: unknown, { body, key, file }: Sent) {
    if (closed) throw new Fault(closed)
    if (name === 'projects.add') ensure(!projects, 'ALL_PROJECTS')
    ensure((await mayEdit(s, p)) === 'edit', 'AGENTS_LOOK_ONLY')
    if (name === 'models.send') {
      ensure(file && (await editableProject(s, p)), 'NOT_EDITABLE')
      return takeModel(s.files, p, file.parts, file.length)
    }
    const work = CHANGING[name as keyof typeof CHANGING] as (c: unknown, a: unknown) => Promise<unknown>
    const go = () => withBody(ROUTES[name], body, () => work({ ...look, contract, body, by }, a))
    if (key === undefined) return go()
    const called = id.parse(key)
    await ensureRoom(s)
    return turns.take(s.tenant + '/' + p + '/' + called, () => once(s, p, called, fingerprint([name, a, body]), go))
  }

  async function ask(name: RemoteName, params: Record<string, string> = {}, query = new URLSearchParams(), sent: Sent = {}): Promise<unknown> {
    if (name === 'index') return index(s, await open(), BASE, origin + '/programs', parts(true))
    if (name === 'description') return openapi(origin)
    if (name === 'description.group') return openapi(origin, (givenTo(ROUTES[name], params, query) as Given<'description.group'>).group)
    const { project: p } = params
    // One that is not there and one the program was not given are the same to it.
    ensure((await open()).includes(p), 'NOT_FOUND')
    const row = ROUTES[name], a = givenTo(row, params, query)
    if (isWorkshop(row)) {
      ensure((await projectInfo(p, s)).capabilities.includes('avatar'), 'CAPABILITY_MISSING')
      return workshop(p, row.api!.split('/avatars')[1], query)
    }
    const contract = await register(s, p)
    if (name === 'capabilities') return capabilities(s, p, 'read', 'postgresql')
    const look: Look = { s, p, notes: async () => home.notes(p, false), inbox: '' }
    if (row.agent !== 'look') return change(name, p, look, contract, a, sent)
    if (name === 'contents') return contents(look, a as Parameters<typeof LOOKING.contents>[1])
    if (name === 'changes.read') {
      const now = await LOOKING['changes.read'](look, a as Parameters<(typeof LOOKING)['changes.read']>[1])
      return closed ? { ...now, agents: 'look' } : now
    }
    return (LOOKING[name as keyof typeof LOOKING] as (c: Look, a: unknown) => unknown)(look, a)
  }
  return {
    ask,
    open,
    closed,
    /** Every project of the account, also those made later. */
    all: !projects,
    /** The row a call of the personal API means, and the parts of its address. */
    row(method: string, path: string) {
      ensure(!/[\\%]|\.\./.test(path), 'NOT_FOUND')
      const [hit] = find('api', method, TABLE + path.slice(BASE.length).replace(/\/+$/, ''))
      if (!hit || !ROUTES[hit.name].remote) throw new Fault('NOT_FOUND')
      return { name: hit.name as RemoteName, params: hit.params }
    },
  }
}
export type Remote = ReturnType<typeof remote>
