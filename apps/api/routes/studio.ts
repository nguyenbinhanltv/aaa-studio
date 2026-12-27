// The addresses only the Studio's own server has (npm run dev, npm run preview): the projects on this computer, and the
// Studio's tools. Their handlers are in tools/vite-project.ts and tools/vite-studio-*.ts, and a clone answers them without
// the store's packages, so they do not read this table; tests/api-calls.mjs asks both and compares.
import { z } from 'zod'
import { digest } from '../db.ts'
import { CAPABILITIES, LIBRARY } from '../registry.ts'
import { GAME, LOCAL, route } from './route.ts'

const T = '/__studio/projects/{project}/'
const tool = (rest: string) => ({ studio: T + rest, old: '/__studio/' + rest })
const HERE = { who: [], hosted: true } as const
const MINE = { who: [] } as const
const day = z.string().describe('ISO 8601.')
const DAY = '2026-12-24T09:30:00.000Z'
export const NOTE = 'n20261224-093000-k3f'
const LOCALLY = { 403: 'The call did not come from the Studio\'s page or a program of this computer.', 500: 'The server could not do it.' }

const Decision = z
  .strictObject({
    id: z.string(),
    status: z.string().describe('"available", or why the project does not open.'),
    editable: z.boolean().describe('It has a working document.'),
    capabilities: z.array(z.enum([LIBRARY, ...(Object.keys(CAPABILITIES) as (keyof typeof CAPABILITIES)[])])),
    http: z.number().int(),
    code: z.string().describe('"OK", or the code of the refusal.'),
    message: z.string(),
    kind: z.enum(['package', 'local', 'listed']).optional(),
    name: z.string().optional(),
  })
  .meta({ id: 'ProjectDecision', description: 'What the one registry says of a project (apps/api/registry.ts).' })
const mine = { id: GAME, status: 'available', editable: true, capabilities: ['vfx-library', 'avatar'], http: 200, code: 'OK', message: '', kind: 'package', name: 'My game' }

const Entry = z.looseObject({ at: day, status: z.string(), text: z.string().optional() })
export const Note = z
  .looseObject({
    id: z.string().regex(/^n\d{8}-\d{6}-[a-z0-9]{3}$/).describe('"n", the day, the time and three signs.'),
    created: day,
    updated: day.optional().describe('Set by the server.'),
    status: z.enum(['new', 'working', 'fixed', 'done', 'reopened']),
    text: z.string(),
    item: z.string().describe('The id of the item it is about.'),
    itemName: z.string(),
    clip: z.string().optional(),
    frame: z.number().optional().describe('Of the clip, at "fps" frames a second.'),
    fps: z.number().optional(),
    history: z.array(Entry.extend({ by: z.string().optional().describe('Left out for the user, in the Studio.') })).optional(),
    shot: z.string().optional().describe('The picture of the moment, shots/<id>.jpg.'),
    reply: z.string().optional(),
    rings: z.array(z.array(z.looseObject({ material: z.string(), mesh: z.string(), bone: z.string().optional() }))).optional().describe('What lies under each ring the user drew, from front to back, by the names in the model\'s file.'),
    tried: z
      .array(z.looseObject({ material: z.string(), setting: z.string(), value: z.union([z.number(), z.string()]), linear: z.array(z.number()).optional(), reached: z.boolean() }))
      .optional()
      .describe('Values the user tried on the item\'s materials, as its file would hold them: the name in glTF or VRM 1, a colour as "#rrggbb" and linear. Not reached: brighter than the file can hold.'),
  })
  .meta({ id: 'Note', description: 'A note the user wrote in the Studio on an item, often on a clip and a frame of it.' })
export const SignedNote = Note.extend({ history: z.array(Entry.extend({ by: z.string().describe('"user" for the user, in the Studio.') })) }).meta({ id: 'SignedNote', description: 'A note with who wrote each entry.' })
export const note = { id: NOTE, created: DAY, updated: DAY, status: 'new', text: 'The wrist bends too far', item: 'hero', itemName: 'Hero', history: [{ at: DAY, status: 'new' }], shot: `shots/${NOTE}.jpg` }

const { updated, shot, ...sent } = note

export const NOTES = { group: 'Notes of the user' } as const
const VFX = { group: 'Effect dossiers' } as const
const CHECK = { group: 'Budgets and test pictures' } as const
const dossier = z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/).describe('<character>/<effect>')
const Kept = z.strictObject({ path: z.string(), kept: z.string().nullable().describe('What the file before was kept as.'), same: z.literal(true).optional(), bytes: z.number().int().optional() })
const RunningJob = z
  .looseObject({ state: z.enum(['idle', 'running', 'done', 'failed']), tool: z.string().optional(), args: z.array(z.string()).optional(), code: z.number().int().nullable().optional(), log: z.array(z.string()).optional() })
  .meta({ id: 'EffectJob', description: 'The one script that runs, or ran last.' })
const NONE = 'No such dossier or file.'
const WINDOWS = { group: 'Windows open to agents' } as const
const window = z.string().regex(/^w\d+$/).describe('"w" and a number; a window has a new one each time it is opened to agents.')

export const STUDIO = {
  registry: route({
    group: 'Projects', ...HERE, method: 'GET', studio: '/__studio/registry', agent: 'look',
    does: 'Every project this computer knows, also one that does not open, and why.',
    answer: z.array(Decision),
    example: { answer: [mine] },
  }),
  'projects.list': route({
    group: 'Projects', ...HERE, method: 'GET', studio: '/__studio/projects', agent: 'look',
    does: 'The projects made in the Studio, and no installed one; registry lists every project.',
    answer: z.array(z.strictObject({ id: z.string(), name: z.string(), models: z.number().int().describe('How many models it has.') })),
    example: { answer: [{ id: LOCAL, name: 'New game', models: 0 }] },
  }),
  'projects.read': route({
    group: 'Projects', ...HERE, method: 'GET', studio: '/__studio/projects/{project}', agent: 'look',
    does: 'Whether one project opens here, and why not. The status of the answer is that of its "code".',
    answer: Decision,
    errors: ['BAD_PROJECT_ID', 'PROJECT_NOT_FOUND', 'PROJECT_UNSUPPORTED', 'PROJECT_INVALID', 'PROJECT_NOT_AUTHORIZED'],
    example: { answer: mine },
  }),

  'notes.studio.list': route({
    ...NOTES, ...HERE, ...tool('notes'), method: 'GET', agent: 'look',
    does: 'Every note of the project, in the order they were written.',
    answer: z.array(Note),
    says: LOCALLY,
    example: { answer: [note] },
  }),
  'notes.studio.save': route({
    ...NOTES, ...HERE, ...tool('notes'), method: 'POST', agent: 'never',
    does: 'The Studio saves a note, new or changed, whole.',
    body: z.object({ note: Note, image: z.string().optional().describe('The picture of the moment: a data: URL of a JPEG.') }),
    answer: Note,
    says: { ...LOCALLY, 400: 'The note has no text or a wrong id, or the picture is not a JPEG.' },
    example: { body: { note: sent, image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }, answer: note },
  }),
  'notes.studio.picture': route({
    ...NOTES, ...HERE, ...tool('notes/shots/{note}.jpg'), method: 'GET', agent: 'look',
    does: 'The picture of the moment a note was written on.',
    params: { note: z.string() },
    answer: { type: 'image/jpeg', is: 'the picture' },
    says: { ...LOCALLY, 404: 'The note has no picture.' },
    example: { params: { note: NOTE } },
  }),

  'effects.list': route({
    ...VFX, ...MINE, ...tool('vfx/effects'), method: 'GET', agent: 'look',
    does: 'The dossiers of the effects being made, with the files each has.',
    answer: z.strictObject({
      root: z.string(),
      effects: z.array(z.strictObject({ id: dossier, character: z.string(), effect: z.string(), brief: z.boolean(), spec: z.boolean(), log: z.boolean(), approved: z.array(z.string()), changed: day })),
    }),
    says: LOCALLY,
    example: { answer: { root: 'work/vfx-ref', effects: [{ id: 'knight/slash', character: 'knight', effect: 'slash', brief: true, spec: false, log: false, approved: [], changed: DAY }] } },
  }),
  'effects.read': route({
    ...VFX, ...MINE, ...tool('vfx/effect'), method: 'GET', agent: 'look',
    does: 'One dossier: its brief, its spec, its log, and how far each step of the workflow is.',
    query: { id: dossier },
    answer: z.looseObject({ id: dossier, dir: z.string(), brief: z.string().nullable(), spec: z.unknown(), log: z.string().nullable(), steps: z.array(z.looseObject({ step: z.string(), title: z.string(), state: z.string() })), stills: z.array(z.string()), files: z.array(z.string()) }),
    says: { ...LOCALLY, 400: 'The id is not <character>/<effect>.', 404: NONE },
    example: { query: { id: 'knight/slash' }, answer: { id: 'knight/slash', dir: '<this repository>/work/vfx-ref/knight/slash', brief: '# VFX brief …', spec: null, log: null, steps: [{ step: '00', title: 'Brief', state: 'none' }], stills: [], files: ['brief.md'] } },
  }),
  'effects.create': route({
    ...VFX, ...MINE, ...tool('vfx/effect'), method: 'POST', agent: 'edit',
    does: 'Starts a dossier with a brief filled in from an effect of the game or of a spec.',
    body: z.object({ character: z.string().describe('Small letters, digits and hyphens.'), effect: z.string(), from: z.looseObject({ origin: z.enum(['game', 'spec']) }) }),
    status: 201,
    answer: z.strictObject({ id: dossier, written: z.array(z.string()) }),
    says: { ...LOCALLY, 400: 'A name is not one, or the source is of another kind.', 409: 'The dossier has a brief already.' },
    example: { body: { character: 'knight', effect: 'slash', from: { origin: 'game', id: 'game:slash', name: 'Slash' } }, answer: { id: 'knight/slash', written: ['brief.md'] } },
  }),
  'effects.file': route({
    ...VFX, ...MINE, ...tool('vfx/file'), method: 'GET', agent: 'look',
    does: 'A still, a video or a report of a dossier; it takes a byte range.',
    query: { path: z.string().describe('<character>/<effect>/<file>') },
    answer: { type: 'application/octet-stream', is: 'the file, under its own type' },
    says: { ...LOCALLY, 403: 'The path leaves the dossier, or the tab does not show this file.', 404: NONE },
    example: { query: { path: 'knight/slash/pose-12.png' } },
  }),
  'effects.text': route({
    ...VFX, ...MINE, ...tool('vfx/file'), method: 'PUT', agent: 'edit',
    does: 'Writes brief.md, spec.json or perf.md of a dossier; the file before is kept.',
    query: { path: z.string().describe('<character>/<effect>/<file>') },
    body: { type: 'text/plain', is: 'the text' },
    answer: Kept,
    says: { ...LOCALLY, 400: 'spec.json is not JSON.', 403: 'The path leaves the dossier, or the tab does not write this file.', 404: NONE },
    example: { query: { path: 'knight/slash/spec.json' }, file: 'spec.json', answer: { path: 'knight/slash/spec.json', kept: null } },
  }),
  'effects.still': route({
    ...VFX, ...MINE, ...tool('vfx/file'), method: 'POST', agent: 'edit',
    does: 'Keeps a still of a dossier: pose-<frame>, take-<frame> or orbit-<number>.',
    query: { path: z.string().describe('<character>/<effect>/<file>.png') },
    body: { type: 'image/png', is: 'the picture' },
    answer: Kept,
    says: { ...LOCALLY, 400: 'The file is not a PNG.', 403: 'The path leaves the dossier, or is no still.', 404: NONE },
    example: { query: { path: 'knight/slash/pose-12.png' }, file: 'pose.png', answer: { path: 'knight/slash/pose-12.png', kept: null, bytes: 48213 } },
  }),
  'effects.job.read': route({
    ...VFX, ...MINE, ...tool('vfx/job'), method: 'GET', agent: 'look',
    does: 'The script that runs for the dossiers, with the last 200 lines it wrote.',
    answer: RunningJob,
    says: LOCALLY,
    example: { answer: { state: 'idle' } },
  }),
  'effects.job.start': route({
    ...VFX, ...MINE, ...tool('vfx/job'), method: 'POST', agent: 'edit',
    does: 'Runs one of the scripts of the effects skill: capture, measure, compare or audit. One at a time.',
    body: z.object({ tool: z.enum(['capture', 'measure', 'compare', 'audit']), args: z.array(z.string()).max(40) }),
    answer: RunningJob,
    says: { ...LOCALLY, 400: 'A flag or a path is not one the script takes.', 409: 'Another script runs, or another program measures frames.' },
    example: { body: { tool: 'audit', args: ['work/vfx-ref/knight/slash/trace.json'] }, answer: { state: 'running', tool: 'audit', args: ['work/vfx-ref/knight/slash/trace.json'], code: null, log: [] } },
  }),

  budgets: route({
    ...CHECK, ...MINE, ...tool('assets'), method: 'GET', agent: 'look',
    does: 'What each model of the project costs (triangles, textures, bones) beside its budget. On the development server only.',
    query: { fresh: z.literal('1').optional().describe('Measure again first.') },
    answer: z.strictObject({ manifest: z.unknown(), budgets: z.unknown() }),
    says: LOCALLY,
    example: { answer: { manifest: { schema: 'studio-manifest/1' }, budgets: { default: { kind: 'model', maxTexture: 2048 } } } },
  }),
  'windows.list': route({
    ...WINDOWS, ...MINE, method: 'GET', studio: '/__studio/windows', agent: 'look',
    does: 'The windows of the Studio the user opened to agents. Only the user opens one, in the window itself.',
    answer: z.array(z.strictObject({ window, project: z.string(), busy: z.boolean().describe('An agent works in it now.') })),
    says: LOCALLY,
    example: { answer: [{ window: 'w1', project: GAME, busy: false }] },
  }),
  'windows.call': route({
    ...WINDOWS, ...MINE, method: 'POST', studio: '/__studio/windows/call', agent: 'look',
    does: 'Has an open window tell where it is, open a place, run a command, take a picture or measure a frame, and waits for its answer.',
    more: 'What each takes is under the tools window_state, window_open, window_run, take_picture and window_cost. A window does one call at a time. The user ends it with Esc; a call that waits then answers 409, and is not to be tried again.',
    body: z.object({
      does: z.enum(['state', 'open', 'run', 'picture', 'cost']),
      args: z.record(z.string(), z.unknown()).optional(),
      by: z.string().max(80).optional().describe('The name of your program, for the user to read in the window.'),
      window: window.optional().describe('Which one, where several are open.'),
      project: z.string().optional().describe('Only a window with this project.'),
    }),
    answer: z.strictObject({ window, answer: z.unknown(), picture: z.string().optional().describe('A JPEG, base64.') }),
    says: {
      ...LOCALLY,
      400: 'It names nothing a window does.',
      404: 'No window is open to agents, or none with this project.',
      409: 'The window did not do it, and why; the user stopped you; or several windows are open and the call names none.',
      413: 'The call is longer than 256 KB.',
      504: 'The window has not finished: it loads, or sleeps in the background.',
    },
    example: {
      body: { does: 'open', args: { item: 'hero', clip: 'hero_slash', frame: 40 }, by: 'Codex' },
      answer: { window: 'w1', answer: { project: GAME, workspace: 'animation', item: { id: 'hero', name: 'Hero' }, clip: { name: 'hero_slash', frame: 40, frames: 90, fps: 60, playing: false } } },
    },
  }),
  'windows.line': route({
    ...WINDOWS, ...MINE, method: 'GET', studio: '/__studio/windows/line', agent: 'never',
    does: 'The line of a window the user opened to agents: the calls come down it.',
    query: { project: z.string() },
    answer: { type: 'text/event-stream', is: 'Server-Sent Events: `window` with its id, `call` with what to do, `drop` for a call nobody waits for any more' },
    says: { ...LOCALLY, 400: 'It names no project.', 409: 'Three windows are open to agents already.' },
    example: { query: { project: GAME } },
  }),
  'windows.answer': route({
    ...WINDOWS, ...MINE, method: 'POST', studio: '/__studio/windows/answer', agent: 'never',
    does: 'A window answers a call.',
    body: z.object({ call: z.string(), answer: z.unknown().optional(), picture: z.string().optional().describe('A JPEG, base64.'), error: z.string().optional() }),
    answer: z.strictObject({ ok: z.literal(true) }),
    says: { ...LOCALLY, 404: 'Nobody waits for this call.', 413: 'The answer is longer than 16 MB.' },
    example: { body: { call: '6f1c2b7e-3a7d-4a51-9a55-0f3d6a3f8c11', answer: { project: GAME } }, answer: { ok: true } },
  }),
  'pictures.ready': route({
    ...CHECK, ...HERE, ...tool('qa'), method: 'GET', agent: 'never',
    does: 'Tells the Studio that this server keeps its test pictures.',
    answer: z.strictObject({ ok: z.literal(true) }),
    says: LOCALLY,
    example: { answer: { ok: true } },
  }),
  'pictures.keep': route({
    ...CHECK, ...HERE, ...tool('qa/file'), method: 'POST', agent: 'never',
    does: 'Keeps a test picture or a test bundle of the Studio under work/<project>/qa/.',
    query: { name: z.string().describe('<date>/<name>.png or .json') },
    headers: { 'X-Studio': '1' },
    body: { type: 'application/octet-stream', is: 'the PNG or the JSON, at most 64 MB' },
    answer: z.strictObject({ file: z.string(), bytes: z.number().int(), sha256: digest }),
    says: { ...LOCALLY, 400: 'The name is not of that form, or the file is not a PNG.' },
    example: { query: { name: '2026-12-24/pose-12.png' }, file: 'picture.png', answer: { file: 'work/my-game/qa/2026-12-24/pose-12.png', bytes: 48213, sha256: '3b0c1d7e5f9a2b4c6d8e0f1a3b5c7d9e1f2a4b6c8d0e2f3a5b7c9d1e3f4a6b8c' } },
  }),
}
