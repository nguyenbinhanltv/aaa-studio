// The tools that work in a window of the Studio the user opened to agents (docs/planning/agent-access.md, AX6). They ask the
// Studio's own server on this computer (tools/vite-studio-window.ts), which knows only the windows whose switch is on. A
// picture is the one thing they can have without such a window: a hidden, silent browser of their own takes it then
// (tools/studio/look.mjs). A hosted Studio has none of this.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { Refused, ask, reached } from './reach.ts'
import { CLIP, chosen, clipIn, onStage, project, privately, tool, type Tool } from './tools.ts'

/** Codex waits a minute for a tool; the server in between gives up after 50 s. */
const PATIENCE = 55_000
const LOOK = fileURLToPath(new URL('../../tools/studio/look.mjs', import.meta.url))
const OFF = () =>
  `The Studio does not run at ${reached().studio}. Start it from the repository with "npm run dev", in the background, or ask the user to; for another address set STUDIO for this server.`

interface Said {
  window?: string
  answer: Record<string, any>
  picture?: string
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
    throw new Refused(e instanceof DOMException ? 'The window did not answer in time. Ask for window_state before you try again.' : OFF())
  }
  const said = await res.json().catch(() => undefined)
  if (!said) throw new Refused(res.status === 404 ? 'The Studio that runs is an older one. Ask the user to start it again (npm run dev).' : OFF())
  if (!res.ok) throw new Refused(said.error ?? `The Studio answered ${res.status}.`)
  return said
}
async function inWindow(does: string, said: Record<string, unknown>, a: Asked, by: string) {
  let args = said
  // A clip by the name people use, in both languages: the window has the words of one.
  if (typeof said.item === 'string' && typeof said.clip === 'string') {
    const of = a.project ? [a.project] : [...new Set(((await studio('')) as { window: string; project: string }[]).filter((w) => !a.window || w.window === a.window).map((w) => w.project))]
    if (of.length === 1) args = { ...said, clip: await clipIn(of[0], said.item, said.clip) }
  }
  return heeded(args, await studio('/call', { does, args, by, window: a.window, project: a.project }))
}
/** A Studio started before it knew the grounds leaves the word out, and the picture would not be the one asked for. */
function heeded(args: Record<string, unknown>, r: Said) {
  if (args.ground && (r.answer.window ?? r.answer).ground !== args.ground) throw new Refused(`The Studio that runs is an older one and did not take "ground". Ask the user to start it again (npm run dev), or leave "ground" out.`)
  return r
}

/** The same call in a browser nobody sees, with the project as it was saved last. */
function hidden(does: string, args: Record<string, unknown>, id: string): Promise<Said> {
  const at = '?' + new URLSearchParams({ project: id, ...(typeof args.item === 'string' && { item: args.item }) })
  const run = `return studio.agent(${JSON.stringify({ does, args })}).catch((e) => ({ refused: e.message }))`
  return new Promise((done, fail) => {
    const look = spawn(process.execPath, [LOOK, at, '--at', reached().studio, '--size', '1600x1000', '--limit', '52', '--run', run], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const out: Buffer[] = []
    let err = ''
    look.stdout.on('data', (d) => out.push(d))
    look.stderr.on('data', (d) => (err = (err + d).slice(-1500)))
    look.once('error', fail)
    look.once('close', (code) => {
      if (code !== 0) return fail(new Refused(/nothing answers at/.test(err) ? OFF() : `The hidden browser did not take the picture. ${err.trim()}`))
      const said = JSON.parse(Buffer.concat(out).toString())
      if (said.refused) return fail(new Refused(said.refused))
      done(said)
    })
  })
}

// ---- What they take and answer --------------------------------------------------------------------------------------
const window = z.string().max(12).optional().describe('Such as "w1", where the user opened several.')
const which = z.string().max(64).optional().describe('Only a window with this project; left out, any that is open to you.')
const place = {
  item: z.string().max(120).optional().describe('The id of an item; left out, the one on the stage.'),
  clip: z.string().max(120).optional().describe(CLIP + ' It stands still at "frame".'),
  frame: z.number().int().nonnegative().optional().describe('Of the clip, at its own frames a second; 0 when left out.'),
  move: z.string().max(120).optional().describe('A move with its effects, by its id, in place of a clip.'),
  step: z.number().int().nonnegative().optional().describe('Into the move, in steps of 1/60 s.'),
  camera: z.enum(['full', 'portrait', 'back']).optional().describe('"full": all of it from the front; "portrait": close to the head; "back": from behind. Left out, as the window has it.'),
  ground: z.enum(['light', 'dark']).optional().describe('The stage and its light; there is no other colour.'),
}
const workspace = z.enum(['character', 'animation', 'vfx', 'sfx', 'library', 'arena', 'charakuru']).optional().describe('The workspace to show; left out, one that fits the place.')
const Where = {
  window: z.string().optional().describe('The window that answered; none for the hidden browser.'),
  project: z.string(),
  workspace: z.string(),
  item: z.object({ id: z.string(), name: z.string() }).describe('What stands on the stage.'),
  clip: z.object({ name: z.string(), frame: z.number().int(), frames: z.number().int().optional(), fps: z.number(), playing: z.boolean() }).optional().describe('The clip on the timeline.'),
  move: z.object({ id: z.string(), step: z.number().optional() }).optional().describe('The move that plays or is held.'),
  source: z.string().optional().describe('The effect source on the stage.'),
  room: z.string().optional().describe('The effect room that is open.'),
  camera: z.string().optional().describe('The angle chosen last; the user may have turned it since.'),
  view: z.string().optional().describe('From where it is really seen, such as "from behind, all of it".'),
  ground: z.string().optional().describe('light or dark; in the Training room also the id of another one.'),
  effects: z.array(z.object({ placed: z.string(), effect: z.string(), name: z.string(), shows: z.boolean(), meshes: z.number().int() })).describe('The effects placed on this item and clip; "shows" at this frame.'),
  running: z.array(z.object({ name: z.string(), done: z.number(), of: z.number() })).describe('Long jobs, and how far they are.'),
  seen: z.boolean().describe('false: the window is covered or in the background. It still works for you; only its speed cannot be measured.'),
  open: z.string().describe('The link to this very place, for the user.'),
}
const Now = z.object(Where).meta({ sameAs: 'As window_state answers.' })
const Frame = z.object({ calls: z.number(), triangles: z.number(), programs: z.number(), geometries: z.number(), textures: z.number() })
const Speed = z.object({ fps: z.number(), slowest5percentMs: z.number(), slowestMs: z.number() }).nullable()
/** What a picture shows, for one that cannot be told by looking at it. */
const shows = ({ item, clip, move, view, ground }: Said['answer'], name = item.name) => `${name}${clip ? ` at frame ${clip.frame} of ${clip.name}` : move ? ` in ${move.id}${move.step === undefined ? '' : ` at step ${move.step}`}` : ''}${view ? `, ${view}, on the ${ground} ground` : ''}`
const at = (r: Said) => ({ window: r.window, ...r.answer }) as any

/** What the open windows show, in a sentence for each, for studio_start (tools.ts). It never fails: a Studio that does not run
 *  or a window at work is something to know, not a refusal. */
export async function openWindows(by: string) {
  let open: { window: string; project: string; busy: boolean }[]
  try {
    open = await studio('', undefined, 1500)
  } catch {
    return `The Studio's page does not run at ${reached().studio}: the tools for the window and take_picture need it. ${OFF().split('. ').slice(1).join('. ')}`
  }
  if (!open.length) return 'No window of the Studio is open to you. When the user says "here", ask which item, clip and frame they mean, or for the link of the place; only they open a window to you (panel Assets, Agents).'
  const all = open.map(async ({ window, project }) => {
    const r: Said | undefined = await studio('/call', { does: 'state', args: {}, by, window }, 3000).catch(() => undefined)
    return `Window ${window}, project ${project}: ${r ? `${shows(r.answer, `${r.answer.item.name} (${r.answer.item.id})`)}, in the workspace ${r.answer.workspace}` : 'busy, ask window_state in a moment'}.`
  })
  return (await Promise.all(all)).join(' ')
}

export const WINDOW: Tool[] = [
  tool({
    name: 'window_state',
    title: 'What the user\'s window shows',
    description:
      'Where the Studio\'s window that the user opened to agents is: item, clip and frame, effects, camera, long jobs. With "commands" it also lists the commands you may run there whose name holds those words. Only the user opens a window, with the switch "Let an agent use this window" (panel Assets, Agents).',
    input: z.object({
      commands: z.string().max(80).optional().describe('Words to look for among the commands, such as "camera" or "ground". Few and exact: with five or fewer found, each comes with its choices.'),
      window,
      project: which,
    }),
    example: { commands: 'camera' },
    output: z.object({
      ...Where,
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
    description: 'Shows an item in the user\'s window, at a frame of a clip or a step of a move, so that the user sees what you talk about. Answers where the window is then. It saves nothing.',
    input: z.object({ ...place, workspace, window, project: which }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, camera: 'back', ground: 'dark' },
    output: z.object(Where),
    run: async ({ window, project, ...args }, by) => at(await inWindow('open', args, { window, project }, by)),
  }),
  tool({
    name: 'window_run',
    title: 'Run a command in the user\'s window',
    description:
      'Runs one command of the Studio in the user\'s window, as window_state lists them. Those with "changes" work only in a project the user lets agents edit, and what they change is not saved: the user sees it, can undo it and saves it. To change the project itself use the tools for it, such as place_effect. Sound, files, saving and the fight are the user\'s.',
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
      const r = await inWindow('run', args, { window, project }, by)
      const { window: now, ...said } = r.answer
      return { window: r.window, ...said, now } as any
    },
  }),
  tool({
    name: 'take_picture',
    pictures: true,
    title: 'Take a picture of the stage',
    description:
      'A picture of an item on the stage, at a frame of a clip or a step of a move, without panels or buttons, from the front, close or from behind, on light or dark ground. "shown" says what you got: tell the user that, not what you asked for. It is taken in the user\'s window when one is open to you, which then shows that place, and else in a hidden browser with the project as it was last saved. Look at it before you say how something looks.',
    input: z.object({ ...place, hidden: z.boolean().default(false).describe('true: leave the user\'s window alone and use the hidden browser.'), window, project }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, camera: 'back', ground: 'dark' },
    output: z.object({ ...Where, shown: z.string().describe('What it shows, from where and on which ground, and where it was taken; or why it is not here.') }),
    async run({ window, project, hidden: apart, ...args }, by) {
      const id = await chosen(project)
      const open = !apart && ((await studio('')) as { window: string; project: string }[]).filter((w) => w.project === id && (!window || w.window === window))
      const own = !(open && open.length)
      const contents = await ask('contents', id)
      if (own && !args.item) {
        const there = onStage(contents)
        throw new Refused(there.length ? `Name the "item": without a window of the user's there is none on the stage. There: ${there.slice(0, 12).join(', ')}${there.length > 12 ? ' and more, in list_contents' : ''}.` : 'This project has nothing yet that stands on a stage, so there is no picture of it. studio_start has the link that opens it.')
      }
      // A picture goes to whoever runs the agent's model, so a model the user keeps to themself is in none.
      const mine = privately(contents)
      const KEPT = 'the user keeps this model to themself, so no picture of it leaves this computer. Give the user the link and ask what they see.'
      if (args.item && mine(args.item)) throw new Refused(`No picture: ${KEPT}`)
      if (own && args.clip) args.clip = await clipIn(id, args.item, args.clip)
      const r = await (own ? hidden('picture', args, id).then((said) => heeded(args, said)) : inWindow('picture', args, { window, project: id }, by))
      const kept = mine(r.answer.item.id)
      return {
        data: { ...at(r), shown: kept ? `Not here: ${KEPT}` : `Below: ${shows(r.answer)}. Taken in ${own ? 'a hidden browser, with the project as it was last saved' : 'the user\'s window'}.` },
        picture: kept || !r.picture ? undefined : Buffer.from(r.picture, 'base64'),
      }
    },
  }),
  tool({
    name: 'window_cost',
    title: 'What a frame costs',
    description: 'Measures the stage of the user\'s window: draw calls, triangles, programs, textures and graphics memory of a frame, and the frames a second while the window is seen. With "placed" it measures the same frame twice, with that effect and without it, and says what the effect adds; the effect stays in the project.',
    input: z.object({ ...place, placed: z.string().max(80).optional().describe('The id of an effect placed there, as window_state and read_settings give it. Name a frame at which it shows.'), window, project: which }),
    example: { item: 'knight', clip: 'slash_01', frame: 40, placed: 'a1b2c3d4' },
    output: z.object({
      window: z.string().optional(),
      frame: Frame.describe('One frame; programs, geometries and textures are all the renderer holds, with "without" too.'),
      gpuMegabytes: z.number().describe('An estimate: compare before and after, not between computers.'),
      speed: Speed,
      without: z.object({ frame: Frame, speed: Speed }).optional().describe('The same frame without the effect "placed".'),
      adds: z.object({ calls: z.number(), triangles: z.number() }).optional().describe('What the effect adds to the frame.'),
      why: z.string().optional().describe('Why there is no speed.'),
      now: Now.describe('Where the window is.'),
    }),
    async run({ window, project, ...args }, by) {
      const r = await inWindow('cost', args, { window, project }, by)
      const { window: now, ...said } = r.answer
      return { window: r.window, ...said, now } as any
    },
  }),
]
