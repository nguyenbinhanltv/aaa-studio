// The Studio's tools on a hosted Studio, at /mcp (docs/planning/hosted-accounts.md, H7 and H9): those of tools.ts, which look,
// and for a program that may edit those of changes.ts. Who calls, and what they may, was decided before
// (apps/host/programs.ts, apps/api/remote.ts). It keeps no session: every request is answered by a server of its own.
import { createMcpHandler } from '@modelcontextprotocol/server'
import { ZodError } from 'zod'
import { Fault } from '../api/db.ts'
import { failureOf } from '../api/faults.ts'
import { REMOTE, type Closed, type Remote, type RemoteName } from '../api/remote.ts'
import { isBytes } from '../api/routes/index.ts'
import { DATA, build } from './build.ts'
import { CHANGING } from './changes.ts'
import { ROWS, Refused, type Reach, type RowName } from './reach.ts'
import { TOOLS, type Tool } from './tools.ts'

const BEGIN = `Begin with studio_start. Then find (by a word of a name) or list_contents, describe_item for clips and frames, list_notes with "waiting" for what the user wrote and nobody answered. Use the ids they give; do not guess one.`
const PAGE = `How to do things in the Studio is on one page: read_page "docs/studio/agents.md". What it says about the inbox, the local API and commands is about a Studio on the user's own computer.`
const WHAT = "AAA Studio is an editor for game characters, motion, effects and sound. These tools look at the user's projects on a hosted Studio"
const CHOSE = 'The user chose which projects you see and how often you may call.'
export const LOOKS = `${WHAT}. They change nothing there.

${BEGIN}

${PAGE}

${DATA}

When something should be changed, say what, with the link that opens the place, and let the user do it. ${CHOSE}`
export const EDITS = `${WHAT}, and make small changes in the ones the user has opened for agents.

${BEGIN}

To change something: set_sound_levels, rename_model, edit_project_note, save_skill_preset, save_shader_preset, place_effect, adjust_effect, add_note, answer_note. Change only what the user asked for. With "try" you see what a change would do; undo_changes takes one back. If a tool says the user lets agents only look, tell the user how to allow it and stop; do not look for another way.

${PAGE}

${DATA}

Sharing, publishing, deleting for good, resetting a project, payments, the account and allowing agents to change a project are the user's own. Say what you would do and let the user do it. ${CHOSE}`

/** And what there is for this program. */
export interface Served extends Reach {
  tools: Tool[]
  instructions: string
}
/** A file does not come through here: a key sends one to the personal API. The workshop's requests need the user's computer. */
const NOT_HERE = ['add_model', 'workshop_request']

/** Where the user opens what is still closed. */
const CLOSED: Record<Closed | 'project', (origin: string) => string> = {
  PROGRAM_LOOKS: (origin) => `on ${origin}/programs, for this program`,
  PLAN_EDITS: (origin) => `with Premium, which ${origin}/account shows`,
  project: () => 'in the Studio, in the panel Assets: Agents, "May edit"',
}

/** The account's calls, as a tool makes them. `count` refuses one too many. */
export function hosted(remote: Remote, origin: string, count: () => Promise<void>): Served {
  /** A refusal in words; what is no refusal is a mistake of ours, and stays one. */
  const said = async <T>(work: () => Promise<T>) => {
    try {
      return await work()
    } catch (e) {
      const no = (e instanceof Fault || e instanceof ZodError) && failureOf(e)
      throw no ? new Refused(`${no.message} ${no.hint} (${no.code})`) : e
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
    lookOnly: `These tools only look at this project for now: when something should be changed, tell the user what, and that they allow it ${CLOSED[remote.closed ?? 'project'](origin)}.`,
    tools: remote.closed ? TOOLS : [...TOOLS, ...CHANGING.filter((t) => !NOT_HERE.includes(t.name) && (remote.all || t.name !== 'make_project'))],
    instructions: remote.closed ? LOOKS : EDITS,
    count: () => said(count),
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
