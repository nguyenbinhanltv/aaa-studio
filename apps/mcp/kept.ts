// What a window tells of a model the user keeps to themself. An agent's program sends on whatever it reads, so of such a model
// an agent hears the id and the name, and no picture, clip, bone, material, fault or cost; what is the window's own it hears
// as ever. Every answer and every refusal of a window goes through here (window.ts). Rights belong to a model's file, and the
// user may take them back or put another file in its place while a call is on its way: they are asked once its answer is here.
import { Refused, ask } from './reach.ts'
import { link, privately } from './tools.ts'

export interface Said {
  window?: string
  answer: Record<string, any>
  picture?: string
}
/** The words of the page itself, about whatever it shows. */
export class Words extends Refused {}

/** Whether the user keeps an item to themself, as it is now. */
export const secret = async (project: string, item: string) => privately(await ask('contents', project))(item)
/** Why nothing more is told; `item` is none for whoever is made in the Character workshop. */
export const because = (item?: string) => (item ? `the user keeps ${item} to themself` : 'what is made in the Character workshop is private')
const KEPT = 'The user keeps this model to themself, so of it you are told its id and its name, and nothing of its clips, moves, bones, effects, look or cost. Your commands still work here. Ask them what they see.'

/** Commands that have nothing to do with who stands there: what they take and give back is told. */
const OPENLY = /^((ws|ui|panels?|arena|scene|notes)\.|camera\.(?!closeTo$)|(item\.choose|fx\.dummy|play\.speed|perf\.hud|lib\.(grid|search|group|filter|filter\.clear|pick|room))$)/
/** Commands that are there for what they find out. */
const FINDS = /^(motion\.(faults?|scanAll|record)|measure\.run|perf\.measureAll)$/
const nothing = (of: string) => `${of}, so nothing of its clips or its cost is told. They measure it in the Studio: Animation, bottom panel, Motion, Measures or Performance.`
export const openly = (command: string) => OPENLY.test(command)

/** The part of a state that is the window's own. */
const nameOnly = ({ project, workspace, item, ground, room, running, seen, unsaved, commands, more }: Said['answer']) => ({
  project, workspace, item: { id: item.id, name: item.name }, ground, room, seen, unsaved, commands, more,
  // A job has the name of what it measures.
  running: running.map(({ done, of }: { done: number; of: number }) => ({ name: 'a long job', done: Math.round((100 * done) / (of || 1)), of: 100 })),
  open: link(project, { item: item.id }),
  kept: KEPT,
})
const bare = (of: string) => (c: { command: string; does: string; takes?: string; changes?: boolean }) =>
  openly(c.command) ? c : { command: c.command, does: c.does, takes: c.takes, changes: c.changes, off: FINDS.test(c.command) ? nothing(of) : undefined }

/** As it is told to an agent. `of`: why not all of it is, in words. */
export interface Judged extends Said {
  of?: string
}
/** An answer of a window as an agent is told it. `before`: the `of` of what stood there when the call was sent, for a command
 *  gives back what it found then. */
export async function told(r: Said, before?: string): Promise<Judged> {
  const { window: inside, ...rest } = r.answer
  const state = inside ?? r.answer, item = (await secret(state.project, state.item.id)) ? (state.item.id as string) : undefined
  const of = item || state.workspace === 'charakuru' ? because(item) : undefined
  const now = { ...(item ? nameOnly(state) : state), ...(of && state.commands && { commands: state.commands.map(bare(of)) }) }
  if (!inside) return { ...r, answer: now, picture: item ? undefined : r.picture, of }
  const whose = of ?? before
  if (!whose || openly(rest.ran)) return { ...r, answer: { ...rest, window: now }, of }
  return { ...r, answer: { ran: rest.ran, still: rest.still, saved: rest.saved, note: `What it gave back is not told: ${whose}. Ask the user what they see.`, window: now }, of: whose }
}

/** Why a command that is there for what it finds out does not run. */
export const findsOut = (command: string, of?: string) => (of && FINDS.test(command) ? new Refused(`"${command}" did not run: ${nothing(of)}`) : undefined)

/** What the page refuses for a reason of the window's, the user's or the command's own. */
const PLAIN = new RegExp(
  '^(The (user|window|view|project\'s store) |The Studio (stopped|has no command) |Several windows |Too many calls |No window |An effect room |In the Training room |There is no (item|ground|workspace|camera angle|picture) |' +
    '"[^"]+" could not be put on the stage|"[\\w.-]+"( \\(([^()]|\\([^()]*\\))*\\))? (is not for an agent|is not here yet|is not marked for agents|changes the user\'s work|needs "args"))',
)
/** A refusal is an answer too: a wrong name brings the clips near it, and a job in the way has the name of one. `now`: the
 *  window as told() gives it, asked after the refusal. */
export async function refused(e: unknown, now: () => Promise<Judged>, item?: string, before?: string) {
  if (!(e instanceof Words) || PLAIN.test(e.message)) return e
  const r = await now(), { project, running } = r.answer
  const of = r.of ?? before ?? (item && (await secret(project, item)) ? because(item) : undefined)
  return of ? new Refused(`The window did not do it${running.length ? ', and a long job runs in it: window_state says how far it is' : ''}. What it said is not told, because ${of}. Ask the user what they see.`) : e
}
