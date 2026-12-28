// The Studio's tools on a hosted Studio, at /mcp (docs/planning/hosted-accounts.md, H7 and H9): those of tools.ts, which look,
// and for a program that may edit those of changes.ts. Who calls, and what they may, was decided before
// (apps/host/programs.ts, apps/api/remote.ts). It keeps no session: every request is answered by a server of its own.
import { createMcpHandler } from '@modelcontextprotocol/server'
import { failureOf } from '../api/faults.ts'
import { REMOTE, type Closed, type Remote, type RemoteName } from '../api/remote.ts'
import { isBytes } from '../api/routes/index.ts'
import { CHANGE, DATA, FIND, HOW, build } from './build.ts'
import { CHANGING } from './changes.ts'
import { ROWS, Refused, type Reach, type RowName } from './reach.ts'
import { ADD, GIVE, RECEIVE, type Receiving } from './receive.ts'
import { TOOLS, type Tool } from './tools.ts'

/** The first 512 characters stand alone here too (server.ts). */
const FIRST = (what: string) => `AAA Studio is the user's editor for game characters, motion, visual effects and sound; this is the one online, with their account. ${what} Use it when the user says "AAA Studio online"; if tools of the same name for their own computer are here too, plain "AAA Studio" means those. Begin with studio_start: it says which projects are open to you and what waits.`
const PAGE = `${HOW} What is different here is on "docs/studio/agents/server.md": the inbox, the local API and the commands are for a Studio on the user's own computer.`
const CHOSE = 'The user chose which projects you see and how often you may call.'
export const LOOKS = `${FIRST('These tools look: at characters, clips, effects, sounds, notes and saves.')}

${FIND}

${PAGE}

${DATA}

These tools change nothing. When something should be changed, say what, with the link that opens the place, and let the user do it. ${CHOSE}`
export const EDITS = `${FIRST('These tools look, and place effects, give motions, set sounds, answer notes, undo.')}

${FIND}

${CHANGE}

${PAGE}

${DATA}

Sharing, publishing, deleting for good, resetting a project, payments, the account and allowing agents to change a project are the user's own. Say what you would do and let the user do it. ${CHOSE}`

/** And what there is for this program. */
export interface Served extends Reach {
  tools: Tool[]
  instructions: string
}
/** There is no inbox here, so add_model is another one (receive.ts). The workshop's requests need the user's computer. */
const NOT_HERE = ['add_model', 'workshop_request']

/** Where the user opens what is still closed. */
const CLOSED: Record<Closed | 'project', (origin: string) => string> = {
  PROGRAM_LOOKS: (origin) => `on ${origin}/programs, for this program`,
  PLAN_EDITS: (origin) => `with Premium, which ${origin}/account shows`,
  project: () => 'in the Studio, in the panel Assets: Agents, "May edit"',
}

/** The account's calls, as a tool makes them. `count` refuses one too many; `receiving` opens a place for what comes from the user's computer: a new project
 *  only for a program that has every project (deliveries.ts, mayBring). */
export function hosted(remote: Remote, origin: string, count: () => Promise<void>, receiving: Receiving): Served {
  /** A refusal in words; what is no refusal is a mistake of ours, and stays one. */
  const said = async <T>(work: () => Promise<T>) => {
    try {
      return await work()
    } catch (e) {
      // What the store has a word for, a busy one too. Broken JSON is ours: nothing a tool gets is sent on as text.
      const no = e instanceof SyntaxError ? undefined : failureOf(e)
      // The store's own refusals are messages; a code comes from the database or the system, and the log has to know.
      if (no && (e as { code?: string }).code) console.error('aaa-studio:', e)
      throw no && no.code !== 'INTERNAL' ? new Refused(`${no.message} ${no.hint} (${no.code})`) : e
    }
  }
  const ask = async (name: RowName, params: Record<string, string>, query = {}, body?: unknown) => {
    // Not a wall, `remote` is one: a tool that asks for more is a mistake of ours, found by its first test.
    if (!REMOTE.includes(name as RemoteName)) throw Error(`${name} is not for a program from outside`)
    const out = await said(() => remote.ask(name as RemoteName, params, new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]]))), { body }))
    const { answer } = ROWS[name]
    return isBytes(answer) ? out : answer.parse(JSON.parse(JSON.stringify(out)))
  }
  const here = () => ask('index', {}) as ReturnType<Reach['here']>
  return {
    here,
    async ask(name, project, o = {}) {
      const open = await remote.open()
      if (!open.includes(project)) throw new Refused(`No project "${project}" is open to you. Open: ${(await here()).projects.map((p) => `${p.id} (${p.name})`).join(', ') || 'none'}. The user chooses them on ${origin}/programs.`)
      return ask(name, { ...Object.fromEntries(Object.entries(o.params ?? {}).map(([k, v]) => [k, String(v)])), project }, o.query, o.body) as never
    },
    studio: origin + '/studio',
    where: `online, at ${origin}, in the user's account; not the one on their computer`,
    shown: async () => 'A hosted Studio shows you no window. When the user says "here", ask which item, clip and frame they mean, or for the link of the place.',
    account: true,
    lookOnly: `These tools only look at this project for now: when something should be changed, tell the user what, and that they allow it ${CLOSED[remote.closed ?? 'project'](origin)}.${remote.closed ? '' : ' A new project can come from their computer without that: receive_project with a name.'}`,
    tools: remote.closed ? [...TOOLS, GIVE] : [...TOOLS, ...CHANGING.filter((t) => !NOT_HERE.includes(t.name) && (remote.all || t.name !== 'make_project')), ADD, RECEIVE, GIVE],
    instructions: remote.closed ? LOOKS : EDITS,
    count: () => said(count),
    receiving: { open: (to) => said(() => receiving.open(to)), look: (id) => said(() => receiving.look(id)), back: (project, notes) => said(() => receiving.back(project, notes)), one: (project, model) => said(() => receiving.one(project, model)) },
  }
}

const handler = createMcpHandler(({ authInfo }) => {
  const reach = authInfo!.extra!.reach as Served
  return build(reach, reach.tools, { instructions: reach.instructions })
}, {
  // The tools and the documents do not change while it runs, so there is nothing to wait for. Each program that connects asks
  // to be told of changes all the same, and goes on without.
  maxSubscriptions: 0,
  onerror: (e) => /^subscriptions\/listen refused/.test(e.message) || console.error('aaa-studio: /mcp:', e.message),
})
export const answer = (request: Request, reach: Served) => handler.fetch(request, { authInfo: { token: '', clientId: '', scopes: ['projects'], extra: { reach } } })
