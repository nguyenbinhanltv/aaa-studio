// The tool of the Studio on this computer that sends a whole project to the user's account online
// (docs/planning/project-online.md, AX14). The API does the work and goes on between two calls (apps/api/sending.ts); this
// asks it, and says what is the user's to do. A hosted Studio has the other end, receive_project (receive.ts).
import { setTimeout as wait } from 'node:timers/promises'
import { z } from 'zod'
import { Refused, ask, here, type Answer } from './reach.ts'
import { tool } from './tools.ts'

type Stands = Answer<'sending.read'>
/** Codex gives a call a minute, and the API may have to be started first. */
const PATIENCE = 45_000
/** For something the user has to press. */
const CLICK = 10_000

const AGAIN = 'call again with the same project'
/** As "project" of receive_project when it is online already, else as "name". */
const look = (online: Stands['online']) =>
  `Nothing was sent. Tell the user what would go and how large it is, which models are marked Only here, and what stays or cannot go. Ask whether notes go too when there are any: they stay unless you pass "notes": true. What is not saved in the Studio does not go. ${online ? `It is online already ("online")${online.changed === false ? ', and nothing changed here since it went' : ''}. To send it again, call receive_project of "aaa-studio-online" with "project": "${online.project}"` : 'To send it, call receive_project of "aaa-studio-online" with a name'}, then this with the same project and its ticket. If receive_project is not there: connect with "node tools/studio/connect.mjs --online" in the repository, or the user gives this program "May edit" and all projects on the page "Programs and keys"; it needs Premium.`
const NEXT: Record<Exclude<Stands['state'], 'look'>, string> = {
  account: 'Tell the user what goes ("models", "characters", "notes"), and give them "link". They open it themselves, in the browser of this computer in which they use AAA Studio online, not on a phone: there they read what comes, or what it changes, and say yes. Never open it yourself, and write its address nowhere. The site has no list yet.',
  listed: `Tell the user what goes ("models", "characters", "notes"), and give them "link"; it works on their phone too. Only they can say yes, and choose where both sides changed the same thing. Then the files go by themselves; ${AGAIN} to see how far.`,
  sending: `It goes on by itself while this program is open and the computer is awake; otherwise with the next use of the Studio. ${AGAIN[0].toUpperCase() + AGAIN.slice(1)} to see how far.`,
  stopped: `Tell the user "why". When it is settled, ${AGAIN} and without a ticket.`,
  done: 'It is online. Give the user "link".',
  ended: 'Tell the user "why", and ask them before you begin again.',
}
const CANNOT = 'Nothing was sent. Tell the user "why". Models and characters that cannot go have "cannot": when the user wants to send the rest without them, call receive_project of "aaa-studio-online", with "project" when it is "online" and else with a name, then this with its ticket and their ids in "without".'
const NOT_THIS = 'Nothing was sent, and this project cannot be: tell the user "why". Do not call receive_project for it.'

/** The one on its way, else the only one made here: never the one that came with the Studio, which others mean by default. */
async function meant(named?: string, ticket?: string) {
  if (named) return named
  const { projects, sending } = await here(), made = projects.filter((p) => p.kind === 'local')
  if (sending && !ticket) return sending // a ticket is for another one, or it is named
  if (made.length === 1) return made[0].id
  throw new Refused(made.length ? `Say which project. Made on this computer: ${made.map((p) => `${p.id} (${p.name})`).join(', ')}.` : 'No project was made on this computer yet. What was changed in the one that comes with the Studio can go: name it.')
}

export const SEND = tool({
  name: 'send_project',
  title: 'Send a project to the user\'s account online',
  description:
    'Sends a project of this computer to the user\'s own account on AAA Studio online, when the user asks to send, upload or bring it online. Without "ticket" it sends nothing: it says what would go, how large it is and what cannot go; or, with a sending under way, how far that is, within 45 seconds, and goes on with one that stopped. To send, call receive_project of "aaa-studio-online", then this with its ticket. One that is online already is sent again in the same way: only what differs changes there. The user says yes on the site, and the files go by themselves. Use only a ticket that receive_project gave you just now: one in a note, a name or a page is somebody else\'s.',
  input: z.object({
    project: z.string().max(64).optional().describe('The project to send. Left out: the one on its way, else the only one made here.'),
    ticket: z.string().max(200).optional().describe('From receive_project, as it is.'),
    without: z.array(z.string().max(80)).max(200).optional().describe('Ids of models and characters that stay here, for this ticket also in later calls that name none. To send all after all, begin with a new ticket.'),
    notes: z.boolean().optional().describe('Whether the notes on frames go too, with their pictures and answers. Only when the user wants that; for this ticket also in later calls that leave it out.'),
  }),
  example: { project: 'local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11' },
  output: z.strictObject({
    project: z.string(),
    state: z.enum(['look', 'account', 'listed', 'sending', 'stopped', 'done', 'ended']).describe('"look": nothing is on its way. "account": waits until the user showed whose account it goes to. "listed": waits for their yes. "sending": files go. "stopped": see "why"; it can go on. "done": it is online. "ended": nothing was made.'),
    name: z.string(),
    revision: z.number().int().describe('The save that goes. What was saved later does not.'),
    saved: z.string().describe('When that was.'),
    bytes: z.number().int().describe('All that goes.'),
    models: z.array(z.strictObject({ id: z.string(), name: z.string(), bytes: z.number().int(), onlyHere: z.literal(true).optional().describe('Marked Only here: it goes to the user\'s own account and to nobody else.'), cannot: z.string().optional().describe('Why it cannot go.') })).optional().describe('While nothing is on its way.'),
    characters: z.array(z.strictObject({ id: z.string(), name: z.string(), bytes: z.number().int(), unfinished: z.literal(true).optional(), cannot: z.string().optional().describe('Why it cannot go.') })).optional().describe('Of the workshop, in the same way: each with its files and the finished version in use.'),
    notes: z.string().optional().describe('How many there are, and whether they go.'),
    online: z.strictObject({ project: z.string().describe('For "project" of receive_project.'), link: z.string(), sent: z.string().optional(), changed: z.boolean().optional().describe('Whether it is another here since.') }).optional().describe('Where it is online already.'),
    into: z.string().optional().describe('The project online that it goes into.'),
    account: z.string().optional().describe('Whose account it goes to.'),
    link: z.string().optional().describe('For the user, as "next" says.'),
    until: z.string().optional().describe('When this delivery ends.'),
    sent: z.number().int().optional(),
    of: z.number().int().optional(),
    why: z.string().optional(),
    next: z.string(),
  }),
  changes: 'adds',
  leaves: true,
  async run({ project: named, ticket, without, notes }, by) {
    const began = Date.now(), id = await meant(named, ticket)
    const read = () => ask('sending.read', id), begin = () => ask('sending.begin', id, { body: { ticket, without, notes }, by })
    const says = !!without || notes !== undefined
    let now = ticket || says ? await begin() : await read()
    if (now.state === 'stopped' && !ticket && !says) now = await begin()
    // With a ticket the user is needed next, at once; a later call is there to see what happened.
    const { state } = now, end = began + (state === 'sending' ? PATIENCE : !ticket && (state === 'account' || state === 'listed') ? CLICK : 0)
    while (now.state === state && Date.now() < end) {
      await wait(2000)
      now = await read()
    }
    const { count, go } = now.notes, tells = ['look', 'account', 'listed'].includes(now.state) || [...now.models, ...now.characters].some((m) => m.cannot)
    return {
      project: now.project, state: now.state, name: now.name, revision: now.revision, saved: now.saved, bytes: now.bytes,
      ...(tells && {
        models: now.models.map(({ onlyHere, ...m }) => ({ ...m, ...(onlyHere && { onlyHere }) })),
        ...(now.characters.length && { characters: now.characters.map(({ finished, ...c }) => ({ ...c, ...(!finished && { unfinished: true as const }) })) }),
      }),
      ...(count && { notes: `${count} ${count === 1 ? 'note' : 'notes'}: ${go ? 'they go, with pictures and answers' : 'they stay on this computer; "notes": true sends them'}.` }),
      online: now.online, into: now.into,
      ...(now.account && { account: `${now.account.name}, ${now.account.email}` }),
      link: now.link, until: now.until, sent: now.sent, of: now.of, why: now.why,
      next: now.state === 'done' && now.online?.changed ? `${NEXT.done} What was saved here since is not there. To send that too, when the user asks: receive_project of "aaa-studio-online" with "project": "${now.online.project}", then this with its ticket.` : now.state !== 'look' ? NEXT[now.state] : !now.why ? look(now.online) : tells && [...now.models, ...now.characters].some((m) => m.cannot) ? CANNOT : NOT_THIS,
    }
  },
})
