// The tool of the Studio on this computer that gets a project from the user's account online (docs/planning/project-online.md,
// AX17). The API does the work and goes on between two calls (apps/api/fetching.ts); this asks it, and says what is the user's
// to do. A hosted Studio has the other end, send_project (receive.ts, GIVE).
import { setTimeout as wait } from 'node:timers/promises'
import { z } from 'zod'
import { Refused, ask, here, type Answer } from './reach.ts'
import { tool } from './tools.ts'

type Fetches = Answer<'fetching.read'>
/** Codex gives a call a minute, and the API may have to be started first. */
const PATIENCE = 45_000
/** For something the user has to press. */
const CLICK = 10_000

const NEXT: Record<Fetches['state'], string> = {
  none: 'Nothing comes, and nothing came of late. To bring a project from the user\'s account online, when they ask for it: send_project of "aaa-studio-online" there, then this with its ticket.',
  asked: 'Give the user "link". They open it themselves, in a browser on this computer in which they use AAA Studio online, not on a phone: there they read what comes and say yes, and the browser comes back here. Never open it yourself, and write it nowhere else. Then call again without a ticket.',
  coming: 'The user said yes. It goes on by itself while this program is open and the computer is awake; otherwise with the next use of the Studio. Call again without a ticket to see how far.',
  compare: 'All files are here, and nothing is changed yet. The page that opened in the user\'s browser says what would change in their project, and asks where both sides changed the same thing. Only they can say yes there; "link" leads to it, in that browser. Then call again without a ticket.',
  stopped: 'Tell the user "why". When it is settled, call again without a ticket.',
  done: 'It is here. Name the project, and open it for the user with studio_start or window_open when they want to see it. What went into one that was here is one set of changes: undo_changes takes it back when the user asks, except characters and notes.',
  ended: 'Tell the user "why", and ask them before you begin again.',
}

export const FETCH = tool({
  name: 'receive_project',
  title: 'Bring a project from the user\'s account online',
  description:
    'Brings a project from the user\'s own account on AAA Studio online to this computer, when the user asks to bring, copy or download it here, or to get what was changed there. Call send_project of "aaa-studio-online" first and give its ticket here. It goes into the project here that it came from, where the user is asked about what both sides changed; else it becomes a new one. The user says yes in their browser. Without "ticket" it says how far that is, and goes on with one that stopped.',
  input: z.object({
    ticket: z.string().max(200).optional().describe('From send_project of "aaa-studio-online", as it is.'),
    project: z.string().max(64).optional().describe('With a ticket: the project here that it goes into, when the user names another than the one it came from.'),
  }),
  example: {},
  output: z.strictObject({
    state: z.enum(['none', 'asked', 'coming', 'compare', 'stopped', 'done', 'ended']).describe('"asked": waits for the user\'s yes on the site. "coming": files come. "compare": waits for their yes to what changes here. "stopped": see "why"; it can go on. "done": it is in "project". "ended": nothing was changed here.'),
    name: z.string().optional(),
    account: z.string().optional().describe('Whose account it comes from.'),
    into: z.string().optional().describe('The project here that it goes into. Without it, it becomes a new one.'),
    project: z.string().optional().describe('Where it is, once it is done.'),
    same: z.literal(true).optional().describe('All of it was here already.'),
    link: z.string().optional().describe('For the user, as "next" says.'),
    until: z.string().optional().describe('When this ends.'),
    bytes: z.number().int().optional().describe('All that comes.'),
    why: z.string().optional(),
    next: z.string(),
  }),
  changes: 'adds',
  async run({ ticket, project: into }, by) {
    if (into && !ticket) throw new Refused('receive_project did nothing. "project" counts only together with a ticket.')
    // Any project that is open here lets it in: which one it goes into, the API finds.
    const [door] = (await here()).projects
    if (!door) throw new Refused('No project is open in the Studio on this computer, so nothing can come in.')
    const began = Date.now(), read = () => ask('fetching.read', door.id), begin = () => ask('fetching.begin', door.id, { body: { ticket, into }, by })
    let now = ticket ? await begin() : await read()
    if (now.state === 'stopped' && !ticket) now = await begin()
    const { state } = now, end = began + (state === 'coming' ? PATIENCE : !ticket && (state === 'asked' || state === 'compare') ? CLICK : 0)
    while (now.state === state && Date.now() < end) {
      await wait(1000)
      now = await read()
    }
    return { ...now, account: now.account && `${now.account.name}, ${now.account.email}`, next: NEXT[now.state] }
  },
})
