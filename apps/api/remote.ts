// A hosted Studio as the programs of an account see it (programs.ts): the rows of the table that are marked `remote`, all of
// them for looking, in the projects the person gave the program. The personal API at /api/v1 and the tools at /mcp both ask
// here (apps/host/programs.ts), so neither can open more than the other.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Account } from './account.ts'
import { register } from './catalog.ts'
import { index } from './contents.ts'
import { ensure, Fault } from './db.ts'
import { LOOKING, capabilities, givenTo, type Look } from './looking.ts'
import { authorizedProjects, projectInfo } from './packages.ts'
import { NAMES, ROUTES, STORE, WORKSHOP, find, isWorkshop } from './routes/index.ts'
import { openapi } from './routes/openapi.ts'

const ROWS = { ...STORE, ...WORKSHOP }
type Rows = typeof ROWS
export type RemoteName = { [N in keyof Rows]: Rows[N] extends { remote: true } ? N : never }[keyof Rows]
export const REMOTE = NAMES.filter((n): n is RemoteName => !!ROUTES[n].remote)
/** Where the personal API begins; the table's own beginning is the local API's. */
export const BASE = '/api/v1'
const TABLE = '/studio-api/v1'

/** `projects`: the ones the person gave the program; null for all of them, also those made later. */
export function remote({ home, projects, origin }: { home: Account; projects: string[] | null; origin: string }) {
  const s = home.store
  const open = async () => (await authorizedProjects(s)).filter((id) => !projects || projects.includes(id))

  /** The workshop answers a browser. Its lists are read as one would, without a line in between. */
  async function workshop(p: string, rest: string): Promise<unknown> {
    let status = 200, said = ''
    const res = { setHeader() {}, writeHead: (code: number) => ((status = code), res), end: (text = '') => void (said += text) }
    await home.workshop({ method: 'GET', url: rest, headers: {} } as IncomingMessage, res as unknown as ServerResponse, { project: p, rest, search: '' })
    if (status !== 200) throw Error(`the workshop answered ${status}: ${said}`)
    return JSON.parse(said)
  }
  /** What a package brings that this account has no file for is not on its stage either (apps/studio/project/session.ts, lacks). */
  async function contents(look: Look, a: Parameters<typeof LOOKING.contents>[1]) {
    const all = await LOOKING.contents(look, a)
    if (!all.items || (await s.get('select 1 from private_files limit 1'))) return all
    return { ...all, items: all.items.filter((i) => !(i as { private?: true }).private) }
  }

  async function ask(name: RemoteName, params: Record<string, string> = {}, query = new URLSearchParams()): Promise<unknown> {
    if (name === 'index') return index(s, await open(), BASE, origin + '/programs')
    if (name === 'description') return openapi(origin)
    const { project: p } = params
    // One that is not there and one the program was not given are the same to it.
    ensure((await open()).includes(p), 'NOT_FOUND')
    const row = ROUTES[name], a = givenTo(row, params, query)
    if (isWorkshop(row)) {
      ensure((await projectInfo(p, s)).capabilities.includes('avatar'), 'CAPABILITY_MISSING')
      return workshop(p, row.api!.split('/avatars')[1])
    }
    await register(s, p)
    if (name === 'capabilities') return capabilities(s, p, 'read', 'postgresql')
    const look: Look = { s, p, notes: async () => home.notes(p, false), inbox: '' }
    if (name === 'contents') return contents(look, a as Parameters<typeof LOOKING.contents>[1])
    // What an agent may change on a person's computer it only looks at here (docs/planning/hosted-accounts.md, H9).
    if (name === 'changes.read') return { ...(await LOOKING['changes.read'](look)), agents: 'look' }
    return (LOOKING[name as keyof typeof LOOKING] as (c: Look, a: unknown) => unknown)(look, a)
  }
  return {
    ask,
    open,
    /** A call of the personal API, by its address. */
    async call(path: string, query: URLSearchParams) {
      ensure(!/[\\%]|\.\./.test(path), 'NOT_FOUND')
      const [hit] = find('api', 'GET', TABLE + path.slice(BASE.length).replace(/\/+$/, ''))
      if (!hit || !ROUTES[hit.name].remote) throw new Fault('NOT_FOUND')
      return ask(hit.name as RemoteName, hit.params, query)
    },
  }
}
export type Remote = ReturnType<typeof remote>
