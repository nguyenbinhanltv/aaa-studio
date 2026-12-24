// The Studio's tools on a hosted Studio, at /mcp (docs/planning/hosted-accounts.md, H7): those of tools.ts, which only look.
// Who calls was decided before (apps/host/programs.ts). It keeps no session: every request is answered by a server of its own.
import { createMcpHandler } from '@modelcontextprotocol/server'
import { Fault } from '../api/db.ts'
import { failureOf } from '../api/faults.ts'
import { REMOTE, type Remote, type RemoteName } from '../api/remote.ts'
import { isBytes } from '../api/routes/index.ts'
import { DATA, build } from './build.ts'
import { ROWS, Refused, type Reach, type RowName } from './reach.ts'
import { TOOLS } from './tools.ts'

export const INSTRUCTIONS = `AAA Studio is an editor for game characters, motion, effects and sound. These tools look at the user's projects on a hosted Studio. They change nothing there.

Begin with studio_start. Then find (by a word of a name) or list_contents, describe_item for clips and frames, list_notes with "waiting" for what the user wrote and nobody answered. Use the ids they give; do not guess one.

How to do things in the Studio is on one page: read_page "docs/studio/agents.md". What it says about changing something, the local API and commands is about a Studio on the user's own computer.

${DATA}

When something should be changed, say what, with the link that opens the place, and let the user do it. The user chose which projects you see and how often you may call.`

/** The account's calls, as a tool makes them. `count` refuses one too many. */
export function hosted(remote: Remote, origin: string, count: () => Promise<void>): Reach {
  /** A refusal in words; what is no refusal is a mistake of ours, and stays one. */
  const said = async <T>(work: () => Promise<T>) => {
    try {
      return await work()
    } catch (e) {
      const no = e instanceof Fault && failureOf(e)
      throw no ? new Refused(`${no.message} ${no.hint} (${no.code})`) : e
    }
  }
  const ask = async (name: RowName, params: Record<string, string>, query = {}) => {
    // Not a wall, `remote` is one: a tool that asks for more is a mistake of ours, found by its first test.
    if (!REMOTE.includes(name as RemoteName)) throw Error(`${name} is not for a program from outside`)
    const out = await said(() => remote.ask(name as RemoteName, params, new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])))))
    const { answer } = ROWS[name]
    return isBytes(answer) ? out : answer.parse(JSON.parse(JSON.stringify(out)))
  }
  const here = () => ask('index', {}) as ReturnType<Reach['here']>
  return {
    here,
    async ask(name, project, o = {}) {
      const open = await remote.open()
      if (!open.includes(project)) throw new Refused(`No project "${project}" is open to you. Open: ${(await here()).projects.map((p) => `${p.id} (${p.name})`).join(', ') || 'none'}. The user chooses them on ${origin}/programs.`)
      return ask(name, { ...Object.fromEntries(Object.entries(o.params ?? {}).map(([k, v]) => [k, String(v)])), project }, o.query) as never
    },
    studio: origin + '/studio',
    account: true,
    lookOnly: 'On a hosted Studio these tools only look: when something should be changed, tell the user what, and where.',
    count: () => said(count),
  }
}

const handler = createMcpHandler(({ authInfo }) => build(authInfo!.extra!.reach as Reach, TOOLS, { instructions: INSTRUCTIONS }), {
  // The tools and the documents do not change while it runs, so there is nothing to wait for. Each program that connects asks
  // to be told of changes all the same, and goes on without.
  maxSubscriptions: 0,
  onerror: (e) => /^subscriptions\/listen refused/.test(e.message) || console.error('aaa-studio: /mcp:', e.message),
})
export const answer = (request: Request, reach: Reach) => handler.fetch(request, { authInfo: { token: '', clientId: '', scopes: ['read'], extra: { reach } } })
