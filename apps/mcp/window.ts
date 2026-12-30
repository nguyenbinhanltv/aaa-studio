// The tools that work in a window of the Studio the user opened to agents (docs/planning/agent-access.md, AX6). They ask the
// Studio's own server on this computer (tools/vite-studio-window.ts), which knows only the windows whose switch is on. A
// picture and a frame's cost they can have without such a window: a hidden, silent browser of their own gives them then
// (tools/studio/look.mjs); the motion check and a film always work there. A hosted Studio has none of this.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { SHOW, clash } from '../api/picture.ts'
import { Words, because, findsOut, openly, refused, secret, told, type Judged, type Said } from './kept.ts'
import { Refused, ask, reached } from './reach.ts'
import { ownStudio } from './studio.ts'
import { CLIP, CLIPS, chosen, clipIn, keptIn, link, noteOf, onStage, project, privately, seconds, tool, type Tool } from './tools.ts'

/** Codex waits a minute for a tool; the server in between gives up after 50 s. */
const PATIENCE = 55_000
const LOOK = fileURLToPath(new URL('../../tools/studio/look.mjs', import.meta.url))
const START = 'Start it from the repository with "npm run dev", in the background, or ask the user to; for another address set STUDIO for this server.'
/** No window can be open to an agent there: no Studio, or one from before there were such windows. */
class NoWindows extends Refused {}
const off = () => new NoWindows(`The Studio does not run at ${reached().studio}. ${INSTEAD} ${START}`)
/** What an agent that was asked to show something can do without a window. */
const INSTEAD = 'To show the user something now, use take_picture: it takes the same item, clip, frame, camera and ground, and needs no window and no running Studio.'
const OLDER = 'The Studio that runs is an older one. Ask the user to start it again (npm run dev).'
const older = (what: string) => new Refused(`The Studio that runs is an older one and does not know ${what}. Ask the user to start it again (npm run dev), or leave it out.`)
/** A refusal of the page; one from before HU6 takes a part it does not know for an angle. */
const refusal = (words: string, plain?: unknown) => {
  const [, part] = /^There is no camera angle "(\w+_hand|feet)"/.exec(words) ?? []
  return part ? older(`the camera "${part}"`) : new Words(words, plain)
}

interface Asked {
  window?: string
  project?: string
}
async function studio(path: string, body?: unknown, patience = PATIENCE) {
  let res: Response
  try {
    res = await fetch(reached().studio + '__studio/windows' + path, {
      ...(body !== undefined && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(patience),
    })
  } catch (e) {
    throw e instanceof DOMException ? new Refused('The window did not answer in time. Ask for window_state before you try again.') : off()
  }
  const said = await res.json().catch(() => undefined)
  if (!said) throw res.status === 404 ? new NoWindows(OLDER) : off()
  // No window is open to agents: only the user opens one (tools/vite-studio-window.ts).
  if (res.status === 404 && said.error) throw new Refused(`${said.error} ${INSTEAD}`)
  if (!res.ok) throw said.error ? refusal(said.error, said.plain) : new Refused(`The Studio answered ${res.status}.`)
  return said
}
/** The project a call is about; none where windows of several are open and none is named. */
async function projectOf(a: Asked) {
  if (a.project) return a.project
  const of = new Set(((await studio('')) as { window: string; project: string }[]).filter((w) => !a.window || w.window === a.window).map((w) => w.project))
  return of.size === 1 ? [...of][0] : undefined
}
/** Asks a window, and gives its answer as an agent may read it (kept.ts). `before`: the `of` of what stood there before. */
async function inWindow(does: string, said: Record<string, unknown>, a: Asked, by: string, before?: string): Promise<Judged> {
  let args = said
  const { item, clip } = said as { item?: string; clip?: string }
  // A clip by the name people use, in both languages: the window has the words of one.
  if (item !== undefined && clip !== undefined) {
    const of = await projectOf(a)
    if (of) args = { ...said, clip: await clipIn(of, item, clip) }
  }
  let r: Said
  try {
    r = await studio('/call', { does, args, by, window: a.window, project: a.project })
  } catch (e) {
    throw does === 'state' ? e : await refused(e, () => stands(a, by), item, before)
  }
  return told(heeded(args, r), before)
}
const stands = (a: Asked, by: string) => inWindow('state', {}, a, by)
/** Why nothing is told of what a call is about: the item it names, or the one that stands there. */
async function keptThere(item: string | undefined, a: Asked, by: string) {
  if (item === undefined) {
    const { answer } = await stands(a, by)
    return answer.kept && because(answer.item.id)
  }
  const of = await projectOf(a)
  return of && (await secret(of, item)) ? because(item) : undefined
}
/** A Studio started before it knew the grounds leaves the word out, and the picture would not be the one asked for. */
function heeded(args: Record<string, unknown>, r: Said) {
  if (args.ground && (r.answer.window ?? r.answer).ground !== args.ground) throw new Refused(`The Studio that runs is an older one and did not take "ground". Ask the user to start it again (npm run dev), or leave "ground" out.`)
  for (const [asked, told] of [['round', 'sides'], ['spot', 'spot'], ['note', 'note']]) if (args[asked] !== undefined && r.answer[told] === undefined) throw older(`"${asked}"`)
  if (args.flat && !r.answer.flat) throw older('"flat"')
  if (args.show && (args.show === 'original') !== (r.answer.drawn === undefined)) throw older('"show"')
  // One from before ML9 has only "true", for a video, and drops an id without a word.
  if (args.reference && (args.round || typeof args.reference === 'string') && !r.answer.beside) throw older('a reference picture')
  if ((args.frames || (args.reference && !args.round)) && !r.answer.moments) throw new Refused('The Studio that runs is an older one and does not know "frames" and "reference". Ask the user to start it again (npm run dev), or leave them out.')
  return r
}

/** The hidden browser came back without a picture. */
class Unseen extends Refused {}
const own = () =>
  ownStudio().catch((e) => {
    throw new Unseen(e.message)
  })
/** The user's Studio when it runs, and else one of our own. */
async function anyStudio(id: string) {
  const user = reached().studio
  const known = await fetch(`${user}__studio/projects/${encodeURIComponent(id)}`, { headers: { 'X-Studio': '1' }, signal: AbortSignal.timeout(5000) }).then((r) => r.json(), () => undefined)
  return known?.status ? { studio: user, own: false } : { studio: (await own()) + '/', own: true }
}
/** So long the hidden browser needs at most to save a film or to tell of a check, and to end (seconds). */
const AROUND = 9
/** The hidden browser opens as large as leaves most of it to the stage: the side bar folds under 1600 px across, the panel at
 *  the foot under 1000 px. */
const SIZE = '1590x990'
/** The same call in a browser nobody sees, with the project as it was saved last. `film`: the file its film goes to; `item`:
 *  what it begins with. `no` is said, and the film deleted, when the user keeps that to themself once it is done: the browser
 *  loads the file as it is by then. */
async function hidden(does: string, args: Record<string, unknown>, id: string, no: string, film?: string, item = args.item as string): Promise<Said & { own: boolean }> {
  const r = await unseen(does, args, id, item, film).catch((e: unknown) => ({ failed: e }))
  try {
    if (await secret(id, item)) throw new Refused(no)
  } catch (e) {
    if (film) for (const f of [film, still(film)]) await rm(f, { force: true })
    throw e
  }
  if ('failed' in r) throw r.failed
  return r
}
/** The picture of a film's moments, beside it (tools/studio/look.mjs). */
const still = (film: string) => film.replace(/mp4$/, 'jpg')
async function unseen(does: string, args: Record<string, unknown>, id: string, item: string, film?: string): Promise<Said & { own: boolean }> {
  const begun = performance.now()
  const { studio, own } = await anyStudio(id)
  // The whole of it within the minute Codex waits.
  const limit = Math.max(15, Math.floor(52 - (performance.now() - begun) / 1000))
  const at = '?' + new URLSearchParams({ project: id, item })
  // How long the page may take, counted from when it was opened: Chrome may have needed long to start.
  const within = film || does === 'faults' ? `, within: performance.now() / 1000 + left - ${AROUND}` : ''
  const run = `return !studio.agent ? { refused: ${JSON.stringify(OLDER)} } : studio.agent({ does: ${JSON.stringify(does)}, args: { ...${JSON.stringify(args)}${within} } }).catch((e) => ({ refused: e.message }))`
  return new Promise((done, fail) => {
    const look = spawn(process.execPath, [LOOK, at, '--at', studio, '--size', SIZE, '--limit', String(limit), '--run', run, ...(film ? ['--out', film] : [])], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const out: Buffer[] = []
    let err = ''
    look.stdout.on('data', (d) => out.push(d))
    look.stderr.on('data', (d) => (err = (err + d).slice(-1500)))
    look.once('error', fail)
    look.once('close', (code) => {
      // On a busy computer the page may need longer than an agent's program waits; it is prepared then, and comes sooner.
      if (code !== 0) return fail(new Unseen(/no end after/.test(err) ? `${does === 'picture' ? 'The picture' : 'The answer'} was not ready in time: the computer is busy. Try once more, it comes sooner now.` : `The hidden browser did not ${does === 'picture' ? 'take the picture' : 'answer'}. ${err.trim()}.`))
      // A link to our own Studio leads nowhere once it has ended.
      const said = JSON.parse(Buffer.concat(out).toString().replaceAll(studio, reached().studio))
      if (said.refused) return fail(refusal(said.refused))
      done({ ...said, own })
    })
  })
}

/** A file for the user to open: most programs show an agent's picture to the agent alone. The folder is this user's own, one
 *  for each run of this program, and the system clears it away in time. */
let folder: Promise<string> | undefined
async function fileFor(name: unknown[], type: 'jpg' | 'mp4') {
  const at = await (folder ??= mkdtemp(join(tmpdir(), 'aaa-studio-pictures-')))
  return join(at, [...name, new Date().toISOString().slice(11, 23)].filter((x) => x !== undefined).join('-').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 150) + '.' + type)
}
function kept(picture: Buffer, r: Record<string, any>, from = r.camera) {
  return filed(picture, [r.item.id, ...(r.clip ? [r.clip.name, r.clip.frame] : r.move ? [r.move.id, r.move.step ?? 0] : []), from])
}
async function filed(picture: Buffer, name: unknown[]) {
  const file = await fileFor(name, 'jpg')
  return writeFile(file, picture).then(() => file, () => undefined)
}

/** The windows open to agents; none where no Studio runs. */
const windows = (): Promise<{ window: string; project: string }[]> =>
  studio('').catch((e) => {
    if (!(e instanceof NoWindows)) throw e
    return []
  })
/** An item is needed there: without a window of the user's none stands on the stage. */
function unnamed(contents: Parameters<typeof onStage>[0]) {
  const there = onStage(contents)
  return new Refused(there.length ? `Name the "item": without a window of the user's there is none on the stage. There: ${there.slice(0, 12).join(', ')}${there.length > 12 ? ' and more, in list_contents' : ''}.` : 'This project has nothing yet that stands on a stage, so there is no picture of it. studio_start has the link that opens it.')
}

// ---- What they take and answer --------------------------------------------------------------------------------------
/** Said in full by window_state. */
const named = z.string().max(12).optional().describe('Such as "w1", where the user opened several.')
const window = named.meta({ sameAs: 'See window_state.' })
const which = z.string().max(64).optional().describe('Only a window with this project.')
const place = {
  item: z.string().max(120).optional().describe('Its id. Left out: the one on the stage.'),
  clip: z.string().max(120).optional().describe(CLIP + ' It stands still at "frame".'),
  frame: z.number().int().nonnegative().optional().describe('Of the clip, at its own rate. Left out: 0.'),
  move: z.string().max(120).optional().describe('The id of a move, in place of a clip.'),
  step: z.number().int().nonnegative().optional().describe('Into the move, in steps of 1/60 s.'),
  camera: z.enum(['full', 'portrait', 'back', 'left_arm', 'right_arm', 'left_hand', 'right_hand', 'feet']).optional().describe('"full": all of it, 20° round from the front; "portrait": the head; "back": from behind; else close to that part. Left out: as the window has it.'),
  ground: z.enum(['light', 'dark']).optional().describe('The stage and its light.'),
}
/** The same for the tools beside take_picture: the list says the whole of it once, there. */
const there = {
  item: place.item.meta({ sameAs: 'Its id.' }),
  clip: place.clip.meta({ sameAs: 'By its name.' }),
  frame: place.frame.meta({ sameAs: 'Of the clip.' }),
  move: place.move.meta({ sameAs: 'In place of a clip.' }),
  step: place.step.meta({ sameAs: 'Of the move.' }),
  camera: place.camera.meta({ sameAs: 'From where.' }),
  ground: place.ground.meta({ sameAs: 'Its light.' }),
}
const THERE = ' The place is named as in take_picture.'
/** The angles every item has, whatever its bones. */
const WHOLE = ['full', 'portrait', 'back']
const workspace = z.enum(['character', 'animation', 'motions', 'vfx', 'sfx', 'library', 'arena', 'charakuru']).optional().describe('The workspace to show; left out, one that fits the place.')
const Where = {
  window: z.string().optional().describe('The window that answered; none for the hidden browser.'),
  project: z.string(),
  workspace: z.string(),
  item: z.object({ id: z.string(), name: z.string() }).describe('What stands on the stage.'),
  kept: z.string().optional().describe('Why no more is told: the user keeps this model to themself.'),
  clip: z.object({ name: z.string(), frame: z.number().int(), frames: z.number().int().optional(), fps: z.number(), playing: z.boolean() }).optional().describe('The clip on the timeline.'),
  reference: z.object({ open: z.boolean(), name: z.string().optional(), picture: z.boolean().optional(), id: z.string().optional() }).optional().describe('The user keeps a reference video with this clip, or a "picture". "open": they let you see it, with take_picture and "reference"; the "id" of a picture shows it beside any clip.'),
  move: z.object({ id: z.string(), step: z.number().optional() }).optional().describe('The move that plays or is held.'),
  source: z.string().optional().describe('The effect source on the stage.'),
  room: z.string().optional().describe('The effect room that is open.'),
  camera: z.string().optional().describe('The angle chosen last; the user may have turned it since.'),
  view: z.string().optional().describe('From where it is really seen, such as "from behind, all of it".'),
  ground: z.string().optional().describe('light or dark; in the Training room also the id of another one.'),
  drawn: z.string().optional().describe('What the item is shown in instead of its own look, such as "in clay".'),
  away: z.string().optional().describe('How many parts of the model are hidden. The command parts.all brings them back.'),
  surroundings: z.string().optional().describe('What a move has round it in place of the ground.'),
  effects: z.array(z.object({ placed: z.string(), effect: z.string(), name: z.string(), shows: z.boolean(), meshes: z.number().int() })).optional().describe('The effects placed on this item and clip; "shows" at this frame.'),
  running: z.array(z.object({ name: z.string(), done: z.number(), of: z.number() })).describe('Long jobs, and how far they are.'),
  seen: z.boolean().describe('false: the window is covered or in the background. It still works for you; only its speed cannot be measured.'),
  open: z.string().describe('The link to this very place, for the user.'),
}
const Now = z.object(Where).meta({ sameAs: 'As window_state answers.' })
const SAME = { sameAs: 'See window_state.' }
const Shown = { ...Where, item: Where.item.meta(SAME), reference: Where.reference.meta(SAME), kept: Where.kept.meta(SAME), clip: Where.clip.meta(SAME), move: Where.move.meta(SAME), drawn: Where.drawn.meta(SAME), away: Where.away.meta(SAME), effects: Where.effects.meta(SAME), running: Where.running.meta(SAME) }
const Frame = z.object({ calls: z.number(), triangles: z.number(), programs: z.number(), geometries: z.number(), textures: z.number() })
const Speed = z.object({ fps: z.number(), slowest5percentMs: z.number(), slowestMs: z.number() }).nullable()
/** The moments of a clip in one picture, and the frame of the reference video beside each. */
function momentsTold(all: { frame: number; video?: number | null }[], name?: string) {
  const list = (of: (string | number)[]) => (of.length > 1 ? `${of.slice(0, -1).join(', ')} and ${of.at(-1)}` : `${of[0]}`)
  const frames = `frame${all.length > 1 ? 's' : ''} ${list(all.map((m) => m.frame))}`
  return { frames, beside: all[0].video === undefined ? '' : `, and beside ${all.length > 1 ? 'each' : 'it'} the frame of the reference video${name ? ` "${name}"` : ''} that goes with it (${list(all.map((m) => m.video ?? 'none'))})` }
}
/** What a picture shows, for one that cannot be told by looking at it. */
const shows = ({ item, clip, move, view: seen, ground, drawn, away, surroundings, moments, reference, beside, sides, note, gone }: Said['answer'], name = item.name) => {
  const view = sides ? `from ${sides.length} side${sides.length > 1 ? 's' : ''} in one picture (${sides.map((s: { degrees: number; from: string }) => `${s.degrees}°: ${s.from}`).join('; ')})` : seen
  return `${name}${note ? `, as the note ${note} has it` : ''}${clip ? ` at ${moments ? momentsTold(moments).frames : `frame ${clip.frame}`} of ${clip.name}` : move ? ` in ${move.id}${move.step === undefined ? '' : ` at step ${move.step}`}` : ''}${drawn ? `, ${drawn}` : ''}${away ? `, with ${away}` : ''}${view ? `, ${view}, ${surroundings ? `in dark surroundings the move brings with it (no "ground" changes them)` : `on the ${ground} ground`}` : ''}${beside ? `, and beside ${(sides ?? moments).length > 1 ? 'them' : 'it'} the user's picture "${beside.name}"` : moments ? momentsTold(moments, reference?.name).beside : ''}${gone ? `. Not there any more, so not as the user saw it: ${gone.join(', ')}` : ''}`
}
/** Places told in one answer: more than anybody looks at in one go; and broken rules, whose rows are longer. */
const MOST_PLACES = 100, MOST_RULES = 40
/** What was looked at beside the arms: of motions written as text what the rules of the Motion library read, of others nothing. */
function rulesTold({ checked, rules = [], ruled = [], unruled = [] }: Said['answer']) {
  const REST = 'not the cloth, the hair, the blade or the feet.'
  if (!ruled.length && !unruled.length) return `Only the arms were checked: ${REST}`
  const broken = rules.filter((r: { unread?: true }) => !r.unread).length, unread = rules.length - broken
  return [
    ruled.length && `${ruled.length === 1 ? 'The motion written as text was' : `The ${ruled.length} motions written as text were`} also read for the feet, the floor, the seat, the loop, the legs, the wrists, the clothes and the sword: ${broken ? `${broken} ${broken === 1 ? 'rule is' : 'rules are'} broken, under "rules". Look at each: take_picture with its clip and its "frame", and for a foot the camera "feet". It is not done while one stands there` : 'no rule is broken'}.`,
    unread && `${unread === 1 ? 'One could' : `${unread} could`} not be looked at: "unread" under "rules".`,
    rules.length > MOST_RULES && `The first ${MOST_RULES} are listed.`,
    unruled.length && `There was no time to read ${unruled.slice(0, 10).join(', ')}${unruled.length > 10 ? ` and ${unruled.length - 10} more` : ''}: name them as "clips".`,
    checked > ruled.length + unruled.length && `Of the other clips only the arms were checked: ${REST}`,
    'No check sees a hand that stops short of its place, or a pose that is not the one meant: look at it.',
  ].filter(Boolean).join(' ')
}
/** The rows of the motion check with what they come to, and which of them the picture shows. */
export function faultsTold(answer: Said['answer'], file?: string) {
  const { checked, places, meant, pictured, drawn, unpictured, rules, ruled, unruled } = answer
  const n = places.length, clips = new Set(places.map((p: { clip: string }) => p.clip)).size
  const REST = `${meant ? `${meant} more ${meant === 1 ? 'place is' : 'places are'} as the user meant ${meant === 1 ? 'it' : 'them'}: leave ${meant === 1 ? 'it' : 'them'} so. ` : ''}${rulesTold(answer)}`
  const TAKE = 'take_picture with this clip, "worst" as the frame, and left_arm or right_arm as the camera'
  const why = pictured === undefined ? 'the Studio that runs is an older one' : unpictured?.replace(/\.$/, '')
  const seen = pictured
    ? `Below: ${pictured < n ? `the first ${pictured === 1 ? 'one' : pictured}` : n === 1 ? 'it' : 'all of them'}, the arm close at its worst frame, row by row with the number in this list over it${drawn ? `, ${drawn}` : ''}.${why ? ` No more of them: ${why}.` : ''} Look at each before you judge it${pictured < n ? `; for the others ${TAKE}` : ''}.`
    : `No picture of ${n === 1 ? 'it' : 'them'}${why ? `: ${why}` : ''}. Look at each before you judge it: ${TAKE}.`
  return {
    checked,
    meant,
    places: places.slice(0, MOST_PLACES),
    ...(answer.editing && { editing: answer.editing }),
    more: n > MOST_PLACES ? n - MOST_PLACES : undefined,
    pictured: n ? (pictured ?? 0) : undefined,
    rules: rules?.slice(0, MOST_RULES),
    ruled: ruled?.length ? ruled : undefined,
    unruled,
    said: n
      ? `${n} ${n === 1 ? 'place' : 'places'} in ${clips} of ${checked} ${checked === 1 ? 'clip' : 'clips'}. ${seen} A clip is not done while a place that is wrong stands here. ${places.some((p: { also?: string[] }) => p.also) ? 'The clips under "also" have the same frames: repair the one they come from. ' : ''}${REST}`
      : `${checked ? `No fault of the arms in ${checked} ${checked === 1 ? 'clip' : 'clips'}` : 'Nothing could be played, so no arm was looked at'}. ${REST}`,
    file,
  } as any
}
const at = (r: Said) => ({ window: r.window, ...r.answer }) as any

/** What the open windows show, in a sentence for each, for studio_start (tools.ts). It never fails: a Studio that does not run
 *  or a window at work is something to know, not a refusal. */
export async function openWindows(by: string) {
  let open: { window: string; project: string; busy: boolean }[]
  try {
    open = await studio('', undefined, 1500)
  } catch {
    return `The Studio's page does not run at ${reached().studio}. take_picture works all the same; the tools for the window need it. ${START}`
  }
  if (!open.length) return 'No window of the Studio is open to you. When the user says "here", ask which item, clip and frame they mean, or for the link of the place; only they open a window to you (panel Assets, Agents).'
  const all = open.map(async ({ window, project }) => {
    const now = await studio('/call', { does: 'state', args: {}, by, window }, 3000).then((r: Said) => told(r), () => undefined).then((r) => r?.answer, () => undefined)
    return `Window ${window}, project ${project}: ${now ? `${shows(now, `${now.item.name} (${now.item.id})`)}, in the workspace ${now.workspace}` : 'busy, ask window_state in a moment'}.${now?.kept ? ' The user keeps this model to themself, so of it you are told no more: ask them which clip and frame they mean.' : ''}`
  })
  return (await Promise.all(all)).join(' ')
}

export const WINDOW: Tool[] = [
  tool({
    name: 'window_state',
    title: 'What the user\'s window shows',
    description:
      'Where the Studio\'s window that the user opened to agents is: item, clip and frame, effects, camera, long jobs, and what is not saved yet. With "commands" it also lists the commands you may run there whose name holds those words. Only the user opens a window, with the switch "Let an agent use this window" (panel Assets, Agents).',
    input: z.object({
      commands: z.string().max(80).optional().describe('Words to look for among the commands, such as "camera" or "ground". Few and exact: with five or fewer found, each comes with its choices.'),
      window: named,
      project: which,
    }),
    example: { commands: 'camera' },
    output: z.object({
      ...Where,
      unsaved: z.array(z.string()).optional().describe('What is not saved in it yet, in the user\'s words. Only they save it.'),
      commands: z
        .array(
          z.object({
            command: z.string(),
            does: z.string(),
            takes: z.string().optional().describe('What "args" of window_run is; none for a command that takes nothing.'),
            changes: z.boolean().optional().describe('It changes the user\'s work in the window: only where the user lets agents edit the project.'),
            off: z.string().optional().describe('Why it cannot run now.'),
            choices: z.array(z.object({ takes: z.unknown(), is: z.string() })).optional(),
            more: z.number().int().optional(),
          }),
        )
        .optional(),
      more: z.number().int().optional().describe('So many more commands have those words.'),
    }),
    run: async (a, by) => at(await inWindow('state', { commands: a.commands }, a, by)),
  }),
  tool({
    name: 'window_open',
    title: 'Open a place in the user\'s window',
    description: 'Shows an item in a window the user has opened to you, at a frame of a clip or a step of a move, so that the user sees what you talk about; without such a window, take_picture. It saves nothing.' + THERE,
    input: z.object({ ...there, workspace, window, project: which }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, camera: 'back', ground: 'dark' },
    output: z.object(Shown),
    async run({ window, project, ...args }, by) {
      const { clip, frame, move, step, camera } = args, a = { window, project }
      // Whether it has such a clip or such a bone would be told by what comes back.
      if ([clip, frame, move, step].some((x) => x !== undefined) || (camera && !WHOLE.includes(camera))) {
        const of = await keptThere(args.item, a, by)
        if (of) throw new Refused(`Not opened: ${of}, so nothing of its clips, moves or bones is told, not even whether it has this one. Open the item alone, then run what the user names with window_run: clip.play, time.goto, fx.play, camera.closeTo. Ask them what they see.`)
      }
      return at(await inWindow('open', args, a, by))
    },
  }),
  tool({
    name: 'window_run',
    title: 'Run a command in the user\'s window',
    description:
      'Runs one command of the Studio in the user\'s window, as window_state lists them. Those with "changes" work only in a project the user lets agents edit, and what they change is not saved: the user sees it, can undo it and saves it. For an eligible motion in Animation, motion.review gives the revision for motion.propose. A proposal only previews changes. The user accepts and keeps the copy. To change the project itself use the tools for it, such as place_effect. Sound, files, saving and the fight are the user\'s.',
    input: z.object({
      command: z.string().max(80).describe('The id of a command, such as "camera.shot".'),
      args: z.unknown().optional().describe('What it takes, as window_state says: a word, a number, true or false, or an object.'),
      window,
      project: which,
    }),
    example: { command: 'camera.shot', args: 'back' },
    output: z.object({
      window: z.string().optional(),
      ran: z.string(),
      gave: z.unknown().optional().describe('What the command gave back.'),
      note: z.string().optional(),
      still: z.string().optional().describe('It has not finished.'),
      saved: z.string().optional(),
      now: Now.describe('Where the window is after it.'),
    }),
    changes: 'sets',
    async run({ window, project, ...args }, by) {
      const a = { window, project }, before = openly(args.command) ? undefined : (await stands(a, by)).of
      const no = findsOut(args.command, before)
      if (no) throw no
      const r = await inWindow('run', args, a, by, before)
      const { window: now, ...said } = r.answer
      return { window: r.window, ...said, now } as any
    },
  }),
  tool({
    name: 'take_picture',
    pictures: true,
    title: 'Take a picture of the stage',
    description:
      'A picture of an item on the stage, at a frame of a clip or a step of a move, without panels or buttons, from the front, close, from behind or from up to four sides at once, on light or dark ground. "shown" says what you got: tell the user that, not what you asked for. It is taken in the user\'s window when one is open to you, which then shows that place, and else in a hidden browser with the project as it was last saved. Look at it before you say how something looks. "frames" gives several moments in one picture. Compare it with the user\'s own video or picture: "reference".',
    input: z.object({
      ...place,
      frames: z.array(z.number().int().nonnegative()).min(1).max(8).optional().describe('In place of "frame": up to 8 frames of the clip in one picture, each with its number over it.'),
      reference: z.union([z.boolean(), z.string().max(20)]).optional().describe('true: beside it the video or picture the user keeps with the clip and lets agents see. The "id" of such a picture: that one, beside any clip.'),
      round: z.array(z.number().min(0).max(360)).min(1).max(4).optional().describe('Up to 4 sides in one picture, in degrees round it: 0 the front, 90 its own left, 180 behind, 270 its own right. With "camera", round that part.'),
      spot: z.array(z.number()).length(6).optional().describe('The "spot" of an earlier picture: from exactly there again, to compare. Not with camera, round, frames, reference.'),
      show: z.enum(SHOW).optional().describe('For this picture: "clay" is one matt colour, to judge the form; "wireframe" the triangles; "original" its own look. Left out: as the window has it.'),
      flat: z.boolean().optional().describe('true: without perspective, as approved pictures are drawn, to compare or measure. With "spot": as the answer had it.'),
      note: z.string().max(40).optional().describe('The id of a note, alone: its place as the user saw it.'),
      hidden: z.boolean().default(false).describe('true: leave the user\'s window alone and use the hidden browser.'),
      window,
      project,
    }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, camera: 'back', ground: 'dark' },
    output: z.object({
      ...Where,
      moments: z.array(z.object({ frame: z.number().int(), video: z.number().int().nullable().optional(), spot: z.array(z.number()).optional() })).optional().describe('With "frames" or "reference": the frames in the picture, row by row; "video": the frame of the reference video, null where it has none.'),
      beside: z.object({ id: z.string(), name: z.string() }).optional().describe('With "reference": the user\'s picture that stands beside the stage, or after several frames or sides, as the last cell. A video is told under "moments".'),
      sides: z.array(z.object({ degrees: z.number(), from: z.string(), spot: z.array(z.number()) })).optional().describe('With "round": the sides in the picture, row by row, each with its "spot".'),
      spot: z.array(z.number()).optional().describe('Where the camera stood and what it looked at, in metres from the item: give it back as "spot" for a picture to compare with this one. With "round" each side has its own, and with "frames" each moment where the camera went with an arm, a hand or the clip.'),
      flat: z.boolean().optional().describe('true: without perspective. Give it back with "spot".'),
      note: z.string().optional().describe('The note whose place this is.'),
      gone: z.array(z.string()).optional().describe('What the user saw when they wrote the note and is not there any more.'),
      shown: z.string().describe('What it shows, from where and on which ground, and where it was taken; or why it is not here.'),
      file: z.string().optional().describe('The picture as a file on this computer. The user may not see the picture itself: give them this path.'),
    }),
    async run({ window, project, hidden: apart, ...args }, by) {
      const no = clash(args)
      if (no) throw new Refused(no)
      const id = await chosen(project)
      const open = (apart ? [] : await windows()).filter((w) => w.project === id && (!window || w.window === window))
      const own = !open.length
      const contents = await ask('contents', id)
      if (own && !args.item && !args.note) throw unnamed(contents)
      // A picture goes to whoever runs the agent's model, so a model the user keeps to themself is in none.
      const mine = privately(contents)
      const KEPT = 'the user keeps this model to themself, so no picture of it leaves this computer. Give the user the link and ask what they see.'
      if (args.item && mine(args.item)) throw new Refused(`No picture: ${KEPT}`)
      const note = args.note ? await noteOf(id, args.note) : undefined
      if (note && keptIn(contents, note)) throw new Refused(`No picture: ${KEPT}`)
      if (note && !onStage(contents).includes(note.item)) throw new Refused(`No picture: the note is about ${note.itemName}, which is not in the project any more. read_note has the picture they drew on, if there is one.`)
      // Nor where its hands are: what stands in the window now is known first.
      if (!own && !args.item && !note) {
        const now = await stands({ window, project: id }, by)
        if (now.answer.kept) return { data: { ...at(now), shown: `Not here: ${KEPT}` } }
      }
      if (own && args.clip) args.clip = await clipIn(id, args.item, args.clip)
      // Without a picture the user can still look: a sandbox may keep the browser from starting.
      const place = async () => {
        if (note) return link(id, { item: note.item, clip: note.clip, t: note.t?.toString() })
        const fps = (await ask('contents', id, { query: { only: 'items' } })).items?.find((i) => i.id === args.item)?.clips.find((k) => k.name === args.clip)?.fps
        return link(id, { item: args.item, clip: args.clip, t: fps && args.frame !== undefined ? seconds(args.frame, fps) : undefined, fx: args.move, step: args.step?.toString() })
      }
      const alone = () =>
        hidden('picture', args, id, `No picture: ${KEPT}`, undefined, note?.item).then(
          (said) => heeded(args, said),
          async (e) => {
            throw e instanceof Unseen ? new Refused(`${e.message} The link to that place, for the user: ${await place()}`) : e
          },
        )
      const r = await (own ? alone() : inWindow('picture', args, { window, project: id }, by))
      // Asked once more now that it is here (kept.ts): of a note, what else is in it than the item.
      if (note && keptIn(await ask('contents', id), note)) throw new Refused(`No picture: ${KEPT}`)
      if (r.answer.kept) return { data: { ...at(r), shown: `Not here: ${KEPT}` } }
      const ours = 'own' in r && r.own, picture = r.picture ? Buffer.from(r.picture, 'base64') : undefined
      return {
        data: { ...at(r), shown: `Below: ${shows(r.answer)}. Taken in ${own ? 'a hidden browser, with the project as it was last saved' : 'the user\'s window'}.${ours ? ' The user\'s Studio does not run: for the link they start it first (npm run dev).' : ''}`, file: picture && (await kept(picture, r.answer, args.round ? 'round' : args.spot ? 'spot' : args.note)) },
        picture,
      }
    },
  }),
  tool({
    name: 'take_video',
    pictures: true,
    title: 'Make a film of a clip',
    description:
      'An MP4 of a clip of an item at its real speed, with its effects: a file on this computer, so give the user its path, or the file where your program can. You see 8 moments of it in one picture: look at them before you say what the film shows. It is made in a hidden browser with the project as it was last saved. 10 seconds take about 20; a film too long for the minute a program waits is refused with the command that makes it. For one frame, take_picture.',
    input: z.object({
      item: z.string().max(120).describe('Its id, as list_contents gives it.'),
      clip: z.string().max(120).describe(CLIP).meta(CLIPS),
      from: z.number().int().nonnegative().optional().describe('The first frame, at the clip\'s own rate. Left out: 0.'),
      to: z.number().int().positive().optional().describe('Left out: the clip\'s last.'),
      camera: place.camera.describe('As take_picture takes it. Left out: all of it from the front.'),
      turn: z.number().int().min(3).max(20).optional().describe('Once round the character in so many seconds: the film is that long, the clip repeats.'),
      ground: z.enum(['light', 'dark', 'black', 'green']).optional().describe('The stage, or one plain colour to cut the character out.'),
      size: z.enum(['1280x720', '1920x1080', '1080x1920']).optional().describe('Left out: 1280x720. 1080x1920 is upright.'),
      quality: z.enum(['full', 'phone']).optional().describe('"phone": 28 MB at most.'),
      sound: z.boolean().optional().describe('true: with the clip\'s sound, which takes as long as the clip first. Left out: silent.'),
      project,
    }),
    example: { item: 'knight', clip: 'slash_01', size: '1920x1080' },
    output: z.object({
      project: z.string(),
      item: Where.item,
      clip: z.string(),
      file: z.string().describe('The MP4 on this computer. The system clears the folder in time: copy it to where the user wants to keep it.'),
      film: z.object({
        from: z.number().int(),
        to: z.number().int(),
        seconds: z.number(),
        frames: z.number().int().describe('Of the film, 60 a second.'),
        width: z.number().int(),
        height: z.number().int(),
        megabytes: z.number(),
        turn: z.number().int().optional(),
        ground: z.string().optional(),
        sounds: z.boolean().optional().describe('With "sound": whether anything sounds in it.'),
      }),
      moments: z.array(z.object({ second: z.number(), frame: z.number().int() })).describe('What the picture shows, row by row: the second of the film and the frame of the clip.'),
      shown: z.string().describe('What the film shows, in words.'),
      open: Where.open,
    }),
    async run({ project, ...args }) {
      const id = await chosen(project)
      const contents = await ask('contents', id)
      if (!onStage(contents).includes(args.item)) throw new Refused(`There is no item "${args.item}" in ${id} that agents may see. list_contents gives the ids.`)
      const KEPT = `No film: ${because(args.item)}, so no picture of it leaves this computer. They make one in the Studio: Animation, "Record video" on the camera's bar.`
      if (privately(contents)(args.item)) throw new Refused(KEPT)
      const clip = await clipIn(id, args.item, args.clip)
      const file = await fileFor([args.item, clip, args.size], 'mp4')
      const { answer } = await hidden('film', { ...args, clip }, id, KEPT, file).catch((e) => {
        throw /nothing an agent does here/.test(e.message) ? new Refused(OLDER) : e
      })
      const { film, moments, item, open } = answer
      return {
        data: {
          project: id, item, clip, file, film, moments, open,
          shown: `${item.name}, ${clip}, frames ${film.from} to ${film.to}, ${film.turn ? `once round in ${film.turn} s` : answer.view}: ${film.seconds} s, ${film.width}x${film.height}, ${film.megabytes} MB${film.sounds === undefined ? ', silent' : film.sounds ? ', with sound' : '; nothing sounds in this clip'}. Below: ${moments.length} moments of it.`,
        } as any,
        picture: await readFile(still(file)).catch(() => undefined),
      }
    },
  }),
  tool({
    name: 'check_motion',
    pictures: true,
    title: 'Find faults in a character\'s clips',
    description:
      'Looks through a character\'s clips, frame by frame, for hands folded back at the wrist and arms inside the body, the worst first. Of a motion written as text also for feet, floor, seat, loop and clothes. With the list comes one picture of the first 8 places. Call it when you made or changed a clip, before you say that it is done. The user\'s window stays as it is.',
    input: z.object({
      item: z.string().max(120).describe('The id of a character, or "figure".'),
      clips: z.array(z.string().max(120)).min(1).max(200).optional().describe('Only these clips, by their names; left out, all of them.'),
      project,
    }),
    example: { item: 'knight', clips: ['slash_01'] },
    output: z.object({
      editing: z.object({
        project: z.string(), item: z.string(), clip: z.string(), revision: z.string(), rig: z.literal('humanoid'), fps: z.number(), frames: z.number(), loop: z.boolean(),
        contacts: z.array(z.object({ side: z.string(), first: z.number(), last: z.number() })),
        maxError: z.object({ bone: z.string(), frame: z.number(), mm: z.number(), degrees: z.number().nullable() }).nullable(),
        cues: z.array(z.object({ kind: z.string(), frame: z.number(), socket: z.string(), reason: z.string(), confidence: z.string() })),
        hits: z.array(z.number()), export: z.string(),
      }).optional().describe('One permitted library or written clip on a humanoid. Revision for window_run motion.propose, first contacts, pin error, suggested cue times and export formats.'),
      checked: z.number().int().describe('How many clips were looked through.'),
      places: z
        .array(
          z.object({
            clip: z.string(),
            what: z.enum(['wrist', 'inside']).describe('wrist: the hand is folded back along its forearm, by more than 130 degrees; inside: the hand or the forearm is more than 1 cm in the body.'),
            side: z.enum(['left', 'right']).describe('The character\'s own.'),
            from: z.number().int(),
            to: z.number().int(),
            worst: z.number().int().describe('The frame where it is worst: a picture is taken there.'),
            degrees: z.number().optional().describe('Between the forearm and the hand; 180 lies flat on it.'),
            cm: z.number().optional().describe('How deep under the skin.'),
            also: z.array(z.string()).optional().describe('Clips with the same frames, a chain or a piece cut from this one: repairing this clip where it is made repairs them.'),
          }),
        )
        .describe('The worst first.'),
      more: z.number().int().optional().describe('So many more places, less bad: name the clips to see them.'),
      meant: z.number().int().optional().describe('So many places are not in the list: the user marked them as meant.'),
      pictured: z.number().int().optional().describe('So many of the places, from the first, are in the picture: each arm close at its worst frame, with its number, clip, frame, side and degrees or cm over it.'),
      rules: z
        .array(
          z.object({
            clip: z.string(),
            move: z.string().optional().describe('The move that breaks it, of a set.'),
            rule: z.string().describe('planted, floor, loop, clothes, legs, wrist, behind, even, touch, seat, drape; of a sword front, self, under, leads; all: no rule could look.'),
            says: z.string().describe('What is wrong, in a few words.'),
            frame: z.number().int().optional().describe('Where it is worst.'),
            side: z.enum(['left', 'right']).optional(),
            much: z.number().nullable(),
            limit: z.number().describe('So much is still right.'),
            unit: z.string(),
            unread: z.boolean().optional().describe('It could not be looked at, so nothing is known of it.'),
          }),
        )
        .optional()
        .describe('What the rules of the Motion library find wrong in the motions under "ruled", clip by clip, the worst first. Their arms are under "places".'),
      ruled: z.array(z.string()).optional().describe('The motions written as text that were read by those rules: all of this project\'s that the item has, or those of "clips", the library\'s too.'),
      unruled: z.array(z.string()).optional().describe('Those there was no time for.'),
      said: z.string().describe('The result in words, what the picture shows or why there is none, and what to do next.'),
      file: z.string().optional().describe('The picture as a file on this computer. The user may not see the picture itself: give them this path.'),
    }),
    async run({ project, ...args }) {
      const id = await chosen(project)
      const contents = await ask('contents', id)
      // One the project does not know may be a file the user opened, so its clips are not told either.
      if (!onStage(contents).includes(args.item)) throw new Refused(`There is no item "${args.item}" in ${id} that agents may see. list_contents gives the ids.`)
      const KEPT = `Not checked: ${because(args.item)}, so nothing of its clips is told. They check it in the Studio: Animation, bottom panel, Motion, "Check for faults".`
      if (privately(contents)(args.item)) throw new Refused(KEPT)
      const clips = args.clips && (await Promise.all(args.clips.map((c) => clipIn(id, args.item, c))))
      const r = await hidden('faults', { item: args.item, clips }, id, KEPT).catch((e) => {
        throw /nothing an agent does here/.test(e.message) ? new Refused(OLDER) : e
      })
      const picture = r.picture ? Buffer.from(r.picture, 'base64') : undefined
      return { data: faultsTold(r.answer, picture && (await filed(picture, [args.item, 'faults']))), picture }
    },
  }),
  tool({
    name: 'window_cost',
    title: 'What a frame costs',
    description: 'Draw calls, triangles, programs, textures and graphics memory of a frame. In a window the user opened to you also its frames a second; without one it measures in a hidden browser, where a speed would mean nothing: name the item then. With "placed" it measures the frame with that effect and without it, and says what the effect adds; the effect stays in the project.' + THERE,
    input: z.object({ ...there, placed: z.string().max(80).optional().describe('The id of an effect placed there, as window_state and read_settings give it. Name a frame at which it shows.'), window, project: which }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, placed: 'a1b2c3d4' },
    output: z.object({
      window: z.string().optional(),
      frame: Frame.describe('One frame; programs, geometries and textures are all the renderer holds, with "without" too.'),
      gpuMegabytes: z.number().describe('An estimate: compare before and after, not between computers.'),
      speed: Speed,
      without: z.object({ frame: Frame, speed: Speed }).meta({ sameAs: '"frame" and "speed" once more.' }).optional().describe('The same frame without the effect "placed".'),
      adds: z.object({ calls: z.number(), triangles: z.number() }).optional().describe('What the effect adds to the frame.'),
      why: z.string().optional().describe('Why there is no speed.'),
      now: Now.describe('Where the window is.'),
    }),
    async run({ window, project, ...args }, by) {
      const id = project ?? (await chosen())
      const open = (await windows()).filter((w) => (!project || w.project === id) && (!window || w.window === window))
      const no = (of: string) => `Not measured: ${of}, so nothing it costs is told. They see it in the Studio: bottom panel, Performance.`
      if (open.length) {
        const of = await keptThere(args.item, { window, project }, by)
        if (of) throw new Refused(no(of))
        const r = await inWindow('cost', args, { window, project }, by)
        const { window: now, ...said } = r.answer
        if (now.kept) throw new Refused(no(because(now.item.id)))
        return { window: r.window, ...said, now } as any
      }
      if (!args.item) throw unnamed(await ask('contents', id))
      const KEPT = no(because(args.item))
      if (await secret(id, args.item)) throw new Refused(KEPT)
      if (args.clip) args.clip = await clipIn(id, args.item, args.clip)
      const { window: now, without, ...said } = heeded(args, await hidden('cost', args, id, KEPT)).answer
      return { ...said, speed: null, ...(without && { without: { ...without, speed: null } }), why: 'Measured in a hidden browser, with the project as it was last saved: the numbers of a frame are right, a speed would say nothing. For the speed the user opens a window to you.', now } as any
    },
  }),
]
