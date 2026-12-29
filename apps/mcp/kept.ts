// What a window tells of a model the user keeps to themself. An agent's program sends on whatever it reads, so of such a model
// an agent hears the id and the name, and no picture, clip, bone, material, fault or cost; what is the window's own it hears
// as ever. Every answer of a window goes through here (window.ts), and every refusal in the page's own words. Rights belong to
// a model's file, and the user may take them back or put another file in its place while a call is on its way: they are asked
// once its answer is here.
import { Refused, ask } from './reach.ts'
import { NOBODY, link, privately } from './tools.ts'

export interface Said {
  window?: string
  answer: Record<string, any>
  picture?: string
}
/** The words of the page itself, about whatever it shows. `plain`: it says that they name nothing of who stands there; or the
 *  id of the command whose own reason they are. A Studio from before says neither. */
export class Words extends Refused {
  plain?: unknown
  constructor(words: string, plain?: unknown) {
    super(words)
    this.plain = plain
  }
}

/** Whether the user keeps an item to themself, as it is now. */
export const secret = async (project: string, item: string) => privately(await ask('contents', project))(item)
/** Why nothing more is told; `item` is none for whoever is made in the Character workshop. */
export const because = (item?: string) => (item ? `the user keeps ${item} to themself` : 'what is made in the Character workshop is private')
const kept = (why: string) => `${why}, so of it you are told its id and its name, and nothing of its clips, moves, bones, effects, look or cost. Your commands still work here, but for those that measure or check it. Ask them what they see.`
const KEPT = kept('The user keeps this model to themself')
/** The view of a stage nobody stands on: that of a project without a model yet. */
const EMPTY = 'nothing stands on the stage (open an item there, or bring one with add_model or the user\'s Import)'

/** Commands that have nothing to do with who stands there: what they take and give back is told. ui.show also goes to one
 *  setting of the item, and says whether there is one of that name. */
const OPENLY = /^((ws|panels?|arena|scene|notes)\.|ui\.(?!show$)|camera\.(?!closeTo$)|(item\.choose|fx\.dummy|play\.speed|perf\.hud|lib\.(grid|search|group|filter|filter\.clear|pick|room))$)/
/** Commands that are there for what they find out. */
const FINDS = /^(motion\.(faults?|scanAll|record|review|propose)|measure\.run|perf\.measureAll)$/
const nothing = (of: string) => `${of}, so nothing of its clips or its cost is told. They measure it in the Studio: Animation, bottom panel, Motion, Measures or Performance.`
export const openly = (command: string) => OPENLY.test(command)

/** The part of a state that is the window's own; `why` there is no more. */
const nameOnly = ({ project, workspace, item, ground, room, running, seen, unsaved, commands, more }: Said['answer'], why: string) => ({
  project, workspace, item: { id: item.id, name: item.name }, ground, room, seen, unsaved, commands, more,
  // A job has the name of what it measures.
  running: running.map(({ done, of }: { done: number; of: number }) => ({ name: 'a long job', done: Math.round((100 * done) / (of || 1)), of: 100 })),
  open: link(project, { item: item.id }),
  kept: why,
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
  const state = inside ?? r.answer, id = state.item.id as string
  let why = KEPT
  const item = await secret(state.project, id).then(
    (mine) => (mine ? because(id) : undefined),
    (e) => {
      // A command has run by now: told of a failure, an agent runs it again.
      if (!rest.ran) throw e
      why = kept('Whether the user keeps this model to themself is not known until the local API answers')
      return `whether the user keeps ${id} to themself is not known until the local API answers`
    },
  )
  const of = item ?? (state.workspace === 'charakuru' ? because() : undefined)
  const empty = id === NOBODY && !state.room && !['charakuru', 'arena'].includes(state.workspace)
  const now = { ...(item ? nameOnly(state, why) : state), ...(empty && !item && { view: EMPTY }), ...(of && state.commands && { commands: state.commands.map(bare(of)) }) }
  if (!inside) return { ...r, answer: now, picture: item ? undefined : r.picture, of }
  const whose = of ?? before
  if (!whose || openly(rest.ran)) return { ...r, answer: { ...rest, window: now }, of }
  return { ...r, answer: { ran: rest.ran, still: rest.still, saved: rest.saved, note: `What it gave back is not told: ${whose}. Ask the user what they see.`, window: now }, of: whose }
}

/** Why a command that is there for what it finds out does not run. */
export const findsOut = (command: string, of?: string) => (of && FINDS.test(command) ? new Refused(`"${command}" did not run: ${nothing(of)}`) : undefined)

/** A refusal is an answer too: a wrong name brings the clips near it, and a job in the way has the name of one. The page marks
 *  those that name nothing of who stands there (apps/studio/agent/act.ts No); of the others not a word is told. `now`: the window
 *  as told() gives it, asked after the refusal. */
export async function refused(e: unknown, now: () => Promise<Judged>, item?: string, before?: string) {
  if (!(e instanceof Words) || e.plain === true || (typeof e.plain === 'string' && openly(e.plain))) return e
  const r = await now(), { project, running } = r.answer
  const of = r.of ?? before ?? (item && (await secret(project, item)) ? because(item) : undefined)
  return of ? new Refused(`The window did not do it${running.length ? ', and a long job runs in it: window_state says how far it is' : ''}. What it said is not told, because ${of}. Ask the user what they see.`) : e
}
