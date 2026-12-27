// The tools of a hosted Studio for what comes from the user's computer (docs/planning/project-online.md): a whole project
// from the Studio there (AX13), and the file of one model from anywhere (AX16); and for a project that goes back there (AX17). Each opens a delivery and gives its ticket; the files go past the agent, from that computer to this one
// (apps/host/deliveries.ts). The user says yes on this site: no answer of a program counts as theirs.
import { z } from 'zod'
import { clean, SENT, type Sent } from '../api/changes.ts'
import { idOf, model } from './changes.ts'
import { Refused, reached } from './reach.ts'
import { chosen, tool } from './tools.ts'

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
  /** It brings this one model (add_model), and no project. */
  model?: string
  /** It goes from here to the user's computer (send_project). */
  back?: true
}
export interface Receiving {
  open(to: { name?: string; project?: string }): Promise<Stands & { ticket: string }>
  look(delivery: string): Promise<Stands>
  /** For one that goes back. `stays`: the names of what cannot go. */
  back(project: string, notes: boolean): Promise<Stands & { ticket: string; bytes: number; stays?: string[] }>
  /** For the file of one model. `send`: the command that sends it, with FILE where its path goes. */
  one(project: string, model: Sent): Promise<Pick<Stands, 'delivery' | 'name' | 'account' | 'until' | 'page'> & { project: string; send: string; open: string }>
}
const NEXT: Record<Stands['state'], string> = {
  open: 'Call the tool send_project of "aaa-studio", the Studio on the user\'s computer, with the project to send and this ticket. It answers with the link for the user: there they read what comes, or what changes, and say yes. If there is no such tool, that Studio is older than this one: say so and stop. Give the ticket to nothing else, and write it nowhere.',
  listed: 'Ask the user to open "page", read what comes or what changes, choose where both sides changed the same thing, and say yes there. Nobody can do it for them. If they had said yes before, something changed online since, and they have to look at it once more.',
  agreed: 'The user said yes. send_project on their computer sends the files that are missing and finishes.',
  done: 'It is here. Give the user the link "open". Agents only look at a new project until the user allows more: panel Assets, Agents, "May edit". What went into one that was there is one set of changes: undo_changes takes it back when the user asks, except characters and notes.',
  ended: 'Nothing was made or changed: the user said no or stopped it, a new one took its place, its time was over, or what came cannot be read here. Ask them before you begin again.',
}
const LOST = 'It waits for the list of what comes, from the Studio that has its ticket. A ticket is shown once: if it is lost, the program that opened this delivery opens a new one in the same way, which ends this one.'
const SENDS = 'The user said yes. Run the command "send" that add_model answered with, with the path of the file. It was shown once: if it is lost, call add_model again when the user has stopped this one on "page".'
const BACK: Record<Stands['state'], string> = {
  open: 'Call the tool receive_project of "aaa-studio", the Studio on the user\'s computer, with this ticket. It answers with the link for the user: there they read what goes, and say yes. If that tool takes no ticket or is missing, that Studio is older than this one: say so and stop.',
  listed: 'Call receive_project of "aaa-studio" on the user\'s computer: it says what the user has to do.',
  agreed: 'The user said yes. The Studio on their computer fetches the files; receive_project of "aaa-studio" there says how far it is, and whether the user is needed once more.',
  done: 'It is on the user\'s computer. What is saved here from now on is not there.',
  ended: 'Nothing more goes: the user said no or stopped it, a new one took its place, or its time was over. Nothing was changed here. Ask them before you begin again.',
}
export const GIVE = tool({
  name: 'send_project',
  title: 'Bring a project back to the user\'s computer',
  description:
    'Opens the way for one project from the user\'s account online to the Studio on their computer, when the user asks to bring, copy or download it there: as a new project, or into the one there that it came from. It answers with a ticket for receive_project of "aaa-studio", the Studio on their computer. Nothing goes before the user says yes on a page of this site, and here nothing changes. Works with any plan. With "delivery" it says how one stands.',
  input: z.object({
    project: z.string().max(64).optional().describe('Its id; left out, the one studio_start names.'),
    notes: z.boolean().optional().describe('Whether the notes on frames go too: only when the user wants that.'),
    delivery: z.uuid().optional().describe('One that was opened before: only say how it stands.'),
  }),
  example: { project: 'local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11' },
  output: z.strictObject({
    delivery: z.string(),
    project: z.string(),
    state: z.enum(STATE).describe('"open": waits for the Studio on the computer and the user\'s yes. "agreed": that Studio fetches the files. "done": it is there. "ended": nothing more goes.'),
    name: z.string(),
    account: z.string().describe('Whose account it comes from.'),
    until: z.string().describe('When it ends. From the user\'s yes on it has a day.'),
    page: z.string().describe('Where the user can stop it. The yes needs the link that receive_project of "aaa-studio" gives.'),
    ticket: z.string().optional().describe('Shown once. For receive_project of "aaa-studio", as it is. Without the user\'s yes in a browser on that computer it brings nothing.'),
    bytes: z.number().int().optional().describe('All that would go now.'),
    stays: z.array(z.string()).optional().describe('What cannot go, and stays online: tell the user.'),
    next: z.string(),
  }),
  changes: 'adds',
  leaves: true,
  async run({ project, notes, delivery }) {
    const { receiving } = reached()
    if (!receiving) throw Error('send_project was offered where nothing can be sent')
    if (delivery && (project || notes !== undefined)) throw new Refused('send_project did nothing. Give "delivery" alone, to see how one stands, or leave it out.')
    const now = delivery ? await receiving.look(delivery) : await receiving.back(await chosen(project), !!notes)
    if (!now.back) throw new Refused('That delivery brings something online. Ask receive_project about it.')
    const { back, model, missing, open, ...said } = now
    return { ...said, project: now.project!, next: BACK[now.state] }
  },
})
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
    model: z.string().optional().describe('It brings only this model, from add_model.'),
    next: z.string(),
  }),
  changes: 'adds',
  async run({ name, project, delivery }) {
    const { receiving } = reached()
    if (!receiving) throw Error('receive_project was offered where nothing can be received')
    if ([name, project, delivery].filter(Boolean).length !== 1) throw new Refused('receive_project did nothing. Give one of the three: "name" for a new project, "project" for one that is there, or "delivery", to see how one stands.')
    const { back, ...now } = delivery ? await receiving.look(delivery) : await receiving.open({ name, project })
    if (back) throw new Refused('That delivery goes to the user\'s computer. Ask send_project about it.')
    return { ...now, next: delivery && now.state === 'open' ? LOST : now.model && now.state === 'agreed' ? SENDS : NEXT[now.state] }
  },
})
const { name, author, source, licence } = SENT.shape
export const ADD = tool({
  name: 'add_model',
  title: 'Add a model from the user\'s computer',
  description:
    'Adds one .glb or .vrm file (90 MB at most, with its textures inside) from the computer you work on to the saved models of a project online, or as the next version of one. It answers with a page on which the user says yes, and with the command that sends the file after that: no file goes through these tools. One at a time: another call ends the one that still waits for the user\'s yes, and so does receive_project. You need a shell for it; without one give the user the link "open", where they add the file themselves (panel Assets, Add models). The model is only for this account; the user decides about sharing. Name the three rights as you were told, and never guess a licence.',
  input: z.object({ name, author, source, licence, replace: model.optional().describe('A saved model that gets this file as its next version.'), project: z.string().max(64).optional().describe('Its id; left out, the one studio_start names.') }),
  example: { name: 'Triangle', author: 'not stated', source: 'not stated', licence: 'not stated' },
  output: z.strictObject({
    delivery: z.string(),
    project: z.string(),
    name: z.string().describe('Of the project.'),
    account: z.string().describe('Whose account it goes to.'),
    until: z.string().describe('When it ends. From the user\'s yes on it has a day.'),
    page: z.string().describe('Where the user reads what comes, and says yes or no.'),
    send: z.string().describe('The command, for after the yes, with the path of the file in place of FILE. It has the ticket of this one model in it: run it as it is, and show it to nobody.'),
    open: z.string().describe('The link that opens the project.'),
    next: z.string(),
  }),
  changes: 'adds',
  async run({ project, replace, ...said }) {
    const { receiving } = reached()
    if (!receiving) throw Error('add_model was offered where nothing can be received')
    if (Object.values(said).some((v) => v !== clean(v))) throw new Refused('add_model did nothing. One of the words holds a NUL or half a character, which is not kept: write it without.')
    return {
      ...(await receiving.one(await chosen(project), { ...said, replace: replace && idOf(replace) })),
      next: 'Ask the user to open "page" and say yes there. Nobody can do it for them. When they have, run "send": it adds the model at once, and its answer has the link "open", which shows it, and "unread" when the Studio cannot read something in the file: tell the user. Before their yes it is refused (DELIVERY_WAITS); a line that broke can be tried again with the same command. Only then call add_model for the next file. undo_changes takes the model back when the user asks, with "revision" of that answer.',
    }
  },
})
