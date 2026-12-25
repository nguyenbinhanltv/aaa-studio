// The tool of a hosted Studio for a project that comes from the user's computer (docs/planning/project-online.md, AX13). It
// opens a delivery and gives the ticket; the files go past the agent, from that computer to this one
// (apps/host/deliveries.ts). The user says yes on this site: no answer of a program counts as theirs.
import { z } from 'zod'
import { Refused, reached } from './reach.ts'
import { tool } from './tools.ts'

const STATE = ['open', 'listed', 'agreed', 'done', 'ended'] as const
export interface Stands {
  delivery: string
  state: (typeof STATE)[number]
  name: string
  account: string
  until: string
  page: string
  missing?: number
  project?: string
  open?: string
}
export interface Receiving {
  open(to: { name?: string; project?: string }): Promise<Stands & { ticket: string }>
  look(delivery: string): Promise<Stands>
}
const NEXT: Record<Stands['state'], string> = {
  open: 'Call the tool send_project of "aaa-studio", the Studio on the user\'s computer, with the project to send and this ticket. It answers with the link for the user: there they read what comes, or what changes, and say yes. If there is no such tool, that Studio is older than this one: say so and stop. Give the ticket to nothing else, and write it nowhere.',
  listed: 'Ask the user to open "page", read what comes or what changes, choose where both sides changed the same thing, and say yes there. Nobody can do it for them. If they had said yes before, something changed online since, and they have to look at it once more.',
  agreed: 'The user said yes. send_project on their computer sends the files that are missing and finishes.',
  done: 'It is here. Give the user the link "open". Agents only look at a new project until the user allows more: panel Assets, Agents, "May edit". What went into one that was there is one set of changes: undo_changes takes it back when the user asks, except characters and notes.',
  ended: 'Nothing was made or changed: the user said no or stopped it, a new one took its place, its time was over, or what came cannot be read here. Ask them before you begin again.',
}
const LOST = 'It waits for the list of what comes, from the Studio that has its ticket. A ticket is shown once: if it is lost, the program that opened this delivery opens a new one in the same way, which ends this one.'
export const RECEIVE = tool({
  name: 'receive_project',
  title: 'Bring a project from the user\'s computer',
  description:
    'Opens a place in the user\'s account online for one project from the Studio on their computer, when the user asks to send, upload or bring a project online, or to send one again: a new project with "name", or into one that is there with "project". It answers with a ticket for that Studio, and with a page on which the user reads what comes and says yes. With "delivery" it only says how that one stands. A new one ends the one you opened before, unless the user has said yes to it: then finish that one first.',
  input: z.object({
    name: z.string().trim().min(1).max(80).optional().describe('What the project will be called online. No project there may have the name yet; one that takes it meanwhile gives this one a number.'),
    project: z.string().max(64).optional().describe('In place of "name": the project online that it goes into, for one that was sent before ("online" of send_project), or the id of the one that comes with both Studios. Only what differs changes, and where both sides changed the same thing the user chooses on the page.'),
    delivery: z.uuid().optional().describe('One that was opened before: only say how it stands.'),
  }),
  example: { name: 'Night duel' },
  output: z.strictObject({
    delivery: z.string(),
    state: z.enum(STATE).describe('"open": waits for the list of what comes. "listed": waits for the user\'s yes on "page". "agreed": files come. "done": the project is there, with what came. "ended": nothing was made or changed.'),
    name: z.string(),
    account: z.string().describe('Whose account it goes to.'),
    until: z.string().describe('When it ends. Until the user has said yes, another list gives it more time; from the yes on it has a day, and nothing changes that.'),
    page: z.string().describe('Where the user reads what comes, and says yes or no.'),
    ticket: z.string().optional().describe('Shown once. For send_project of "aaa-studio", the Studio on the user\'s computer, as it is. With it that Studio brings this one delivery, and sees whose account it goes to. It opens nothing else.'),
    missing: z.number().int().optional().describe('Files that are still to come.'),
    project: z.string().optional().describe('The id of the project.'),
    open: z.string().optional().describe('The link that opens it.'),
    next: z.string(),
  }),
  changes: 'adds',
  async run({ name, project, delivery }) {
    const { receiving } = reached()
    if (!receiving) throw Error('receive_project was offered where nothing can be received')
    if ([name, project, delivery].filter(Boolean).length !== 1) throw new Refused('receive_project did nothing. Give one of the three: "name" for a new project, "project" for one that is there, or "delivery", to see how one stands.')
    const now = delivery ? await receiving.look(delivery) : await receiving.open({ name, project })
    return { ...now, next: delivery && now.state === 'open' ? LOST : NEXT[now.state] }
  },
})
