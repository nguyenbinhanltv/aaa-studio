// The addresses of the character workshop. avatar/studio.mjs hands a call to the engine only when it is in this table, on
// the local API and on the Studio's server alike; the handlers are the engine's own (avatar/server-*.mjs).
import { z } from 'zod'
import { digest } from '../db.ts'
import { MOTION_ID, MotionChange, NewMotion, WhichMotions } from '../motions.ts'
import { rights } from '../rights.ts'
import { AT, VRM, route, time, whole, type Route } from './route.ts'

const A = '/studio-api/v1/projects/{project}/avatars'
const at = (rest = '') => ({ api: A + rest, studio: A + rest })
const C = 'c_4k2m9x1a'
const COPY = 'c_9z8y7x6w'
const R = 'r_7d3kq0z8pa'
const M = 'm_0a1b2c3d4e'
const URL = '/studio-api/v1/projects/my-game/avatars/' + C
const DAY = '2026-12-24T09:30:00.000Z'

const character = z.string().regex(/^c_[0-9a-z]{8}$/).describe('The id of the character.')
const request = z.string().regex(/^r_[0-9a-z]{10}$/).describe('The id of the request.')
const WHO = { character }
const VERSION = { character, version: whole.describe('Its number, from 1.') }
/** Read with either key of a person; a change needs the owner's. */
const READ = { hosted: true, who: ['owner', 'read'] } as const
const WRITE = { hosted: true, method: 'POST', who: ['owner'] } as const
/** The steps that make a character run on the user's own computer, so a hosted Studio refuses what needs an agent or opens a
 *  model there (code "hosted"). */
const OWN = { method: 'POST', who: ['owner'] } as const
const ASKED = { method: 'POST', who: ['owner', 'agent'], agent: 'asked' } as const
const LIST = { group: 'Characters' } as const
const STEPS = { group: 'Making a character' } as const
const AGENT = { group: 'Requests to an agent' } as const
const REST = { group: 'Motions and settings of the workshop' } as const

export const STEP = ['source', 'images', 'candidates', 'proportion', 'rig', 'expressions', 'review'] as const
export const KIND = ['images', 'image-fix', 'models', 'regenerate', 'materials', 'rig', 'expressions', 'expressions-redo', 'free'] as const
const step = z.enum(STEP)
const Job = z
  .looseObject({ id: request, kind: z.enum(KIND), stage: z.string(), from: z.string(), to: z.string().nullable(), steps: z.array(z.string()), index: z.number().int(), line: z.string(), progress: z.number(), error: z.unknown() })
  .meta({ id: 'WorkshopJob', description: 'How far an agent is with a request.' })
const same = z.array(z.string()).optional().describe('What the job had to make again and that is as it was before: pictures by their key (head-front, body-back …), head or body, expressions, or model. Left out when there is nothing to name.')
const Ended = z
  .strictObject({
    id: request,
    kind: z.enum(KIND),
    end: z.enum(['finished', 'stopped', 'withdrawn', 'failed', 'expired']).describe('finished; stopped by the user while the agent worked, or withdrawn before it began (the character is as it was); failed, and the user closed it; expired: closed after 30 minutes without a report. The original steps keep partial saves after failure or expiry.'),
    to: step.optional().describe('Destination when it differs from the original steps. A Wizard edit on a finished character returns to Test run.'),
    discarded: z.boolean().optional().describe('A failed or overdue Wizard job was discarded. The character is unchanged.'),
    at: z.string(),
    same,
  })
  .meta({ id: 'EndedJob', description: 'How a request to an agent ended.' })
const side = z.enum(['before', 'after']).describe('before: as the character was when the job began; after: with what the job made.')
const kept = z
  .strictObject({ id: request, kind: z.enum(KIND), end: z.enum(['finished', 'failed', 'expired']), at: z.string(), side })
  .meta({ id: 'KeptJob', description: 'The last job of an agent on a character, while the state from before it is kept, and which of the two states the character has now.' })
const SINCE = ['name', 'features', 'marks', 'source', 'meshSource', 'images', 'meshes', 'proportion', 'info', 'gaze', 'step'] as const
const item = {
  id: character,
  name: z.string(),
  updatedAt: z.string(),
  step: z.string().describe('Where the character is: ' + STEP.join(', ') + ', or finished.'),
  level: z.number().int(),
  finished: z.boolean(),
  job: Job.nullable(),
  ended: z.array(Ended).optional().describe('How its last requests ended, the newest first, on the user\'s own computer. A project keeps 30 in all.'),
  kept: kept.optional().describe('Its last job, when it can still be taken back, on the user\'s own computer.'),
  thumb: z.strictObject({ kind: z.string(), url: z.string().nullable() }),
  error: z.string().optional().describe('Why the character cannot be opened.'),
}
const Item = z.strictObject(item).meta({ id: 'Character', description: 'A character as the workshop\'s list shows it.' })
const info = z.strictObject({
  name: z.string().max(200),
  author: z.string().max(2000),
  version: z.string().max(2000),
  contact: z.string().max(2000),
  avatar: z.enum(['onlyAuthor', 'onlySeparatelyLicensedPerson', 'everyone']),
  commercial: z.enum(['personalNonProfit', 'personalProfit', 'corporation']),
  modify: z.enum(['prohibited', 'allowModification', 'allowModificationRedistribution']),
  credit: z.enum(['required', 'unnecessary']),
})
const Detail = z
  .looseObject({
    ...item,
    info,
    vrmSize: z.number().int(),
    gazeScale: z.number(),
    integrated: z.boolean().describe('The expressions are on the body.'),
    files: z.looseObject({ source: z.string().nullable(), vrm: z.string().nullable() }),
  })
  .meta({ id: 'CharacterDetail', description: 'One character with its model information and the addresses of its files.' })
const xyz = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const proportion = z.strictObject({ bodyScale: z.number(), bodyOff: xyz, headScale: z.number(), headOff: xyz })
const picture = z.looseObject({ url: z.string(), width: z.number().nullable(), height: z.number().nullable() })
const source = z.enum(['tripo', 'agent', 'file'])
const Early = z
  .looseObject({
    id: character,
    updatedAt: z.string().nullable(),
    source: picture.nullable(),
    features: z.string(),
    meshSource: source,
    images: z.record(z.string(), picture.nullable()),
    marks: z.looseObject({ items: z.array(z.unknown()) }),
    threeView: z.looseObject({}),
    production: z.looseObject({ phase: z.string() }).nullable(),
    candidates: z.looseObject({}).nullable(),
    assembled: z.array(z.looseObject({ role: z.string() })),
    placements: z.looseObject({}),
    proportion,
  })
  .meta({ id: 'EarlySteps', description: 'Everything the first four steps of a character show and save.' })
const Request = z
  .looseObject({
    id: request,
    characterId: character,
    kind: z.enum(KIND),
    from: z.string(),
    to: z.string().nullable(),
    stage: z.string().describe('preview, copied, lock, run, failed, done …'),
    steps: z.array(z.string()),
    index: z.number().int(),
    line: z.string(),
    progress: z.number(),
    error: z.unknown(),
    input: z.unknown(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .meta({ id: 'WorkshopRequest', description: 'What the user asked an agent to do for a character.' })
const Versions = z
  .strictObject({
    id: character,
    name: z.string(),
    status: z.string(),
    current: z.number().int(),
    versions: z.array(
      z.strictObject({
        version: z.number().int(),
        hash: digest,
        bytes: z.number().int(),
        created: time,
        url: z.string(),
        levels: z.array(z.strictObject({ url: z.string(), distance: z.number(), triangles: z.number() })).optional(),
      }),
    ),
  })
  .meta({ id: 'FinishedCharacter', description: 'A finished character: each of its versions, newest first, and the one the project uses.' })
const Settings = z.strictObject({
  language: z.enum(['ja', 'en', 'ko', 'zh-CN']),
  theme: z.enum(['light', 'dark']),
  agent: z.enum(['claude', 'codex']).nullable(),
  imageMode: z.enum(['tripo', 'custom']).nullable(),
  onboardedVersion: z.string().nullable(),
})
const settings = Settings.extend({ dataDir: z.string() }).strict()
const Motion = z
  .strictObject({
    id: z.string(),
    name: z.string(),
    url: z.string(),
    createdAt: z.string(),
    sha256: digest.optional().describe('Of the file; missing when the file itself is.'),
    rights,
    takenOut: z.string().optional().describe('When it was taken out; missing for one that is not.'),
  })
  .meta({ id: 'MotionFile', description: 'A motion file of the project, with what it may be used for and who made it.' })
const ok = z.strictObject({ ok: z.literal(true) })
const text = (what: string) => z.string().describe(what)

const row = { id: C, name: 'Knight', updatedAt: DAY, step: 'rig', level: 0, finished: false, job: null, thumb: { kind: 'none', url: null } }
const about = { name: 'Knight', author: 'Maker', version: '1.0', contact: '', avatar: 'everyone', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' }
const HEAD = 'head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528', BODY = 'body_91c4a7e3-5d28-4f06-b3a9-0e7d2c6f8b15'
const zero = { x: 0, y: 0, z: 0 }
const early = {
  id: C,
  updatedAt: DAY,
  source: { url: URL + '/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png', width: 1024, height: 1536 },
  features: 'Long hair',
  meshSource: 'tripo',
  images: { 'head-front': null },
  marks: { seq: 0, items: [] },
  threeViews: {},
  threeView: {},
  production: null,
  candidates: null,
  assembled: [],
  placements: {},
  proportion: { bodyScale: 1, bodyOff: zero, headScale: 1, headOff: zero },
}
const asked = { id: R, characterId: C, kind: 'models', from: 'images', to: 'candidates', stage: 'copied', steps: ['Send the 8 images to Tripo', 'Generate the head mesh', 'Generate the body mesh', 'Receive and register the models'], index: -1, line: '', progress: 0, error: null, input: {}, createdAt: DAY, updatedAt: DAY }
const MOTION = { motion: z.string().regex(MOTION_ID).describe('The id of the motion.') }
const wave = {
  id: M,
  name: 'Wave',
  url: `/studio-api/v1/projects/my-game/avatars/motions/${M}.vrma`,
  createdAt: DAY,
  sha256: '7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d',
  rights: { scope: 'private', author: '', source: '', licence: '' },
}
const made = { scope: 'redistributable', author: 'Maker', source: 'https://example.com/wave', licence: 'CC0' }
const versions = { id: C, name: 'Knight', status: 'active', current: 1, versions: [{ version: 1, hash: VRM, bytes: 904812, created: AT, url: URL + '/versions/1.vrm' }] }
const BROKEN = ['broken', 'broken_file', 'missing_file'] as const
const CHANGES = [...BROKEN, 'busy', 'conflict', 'locked'] as const

export const WORKSHOP = {
  // ---- Characters ----
  'characters.list': route({
    ...LIST, ...READ, ...at(), method: 'GET', agent: 'look', remote: true,
    does: 'The characters in the workshop, the last changed first.',
    answer: z.array(Item),
    example: { answer: [row] },
  }),
  'characters.create': route({
    ...LIST, ...WRITE, ...at(), agent: 'never',
    does: 'Starts a new character.',
    body: z.object({ name: z.string().optional().describe('1 to 200 characters; "New character 1" and so on when left out.') }),
    status: 201,
    answer: Item,
    errors: ['invalid_name'],
    example: { body: { name: 'Knight' }, answer: { ...row, step: 'source' } },
  }),
  'characters.import': route({
    ...LIST, ...WRITE, ...at('/import'), agent: 'never',
    does: 'Adds the character in a .charakit file.',
    body: { type: 'application/octet-stream', is: 'the .charakit file, at most 1 GB, also unpacked' },
    status: 201,
    answer: Item,
    errors: ['invalid_kit'],
    example: { file: 'knight.charakit', answer: { ...row, id: 'c_5n3p7w2t', name: 'Knight' } },
  }),
  'characters.read': route({
    ...LIST, ...READ, ...at('/{character}'), method: 'GET', agent: 'never',
    does: 'One character, with what the model says about its maker and the addresses of its files.',
    params: WHO,
    answer: Detail,
    errors: ['broken'],
    example: { params: { character: C }, answer: { ...row, info: about, vrmSize: 0, gazeScale: 1, integrated: false, files: { source: null, vrm: null, expressions: null } } },
  }),
  'characters.rename': route({
    ...LIST, ...WRITE, ...at('/{character}'), method: 'PATCH', agent: 'never',
    does: 'Gives a character another name.',
    params: WHO,
    body: z.strictObject({ name: z.string() }),
    answer: Item,
    errors: ['invalid_name', ...CHANGES],
    example: { params: { character: C }, body: { name: 'Knight' }, answer: row },
  }),
  'characters.delete': route({
    ...LIST, ...WRITE, ...at('/{character}'), method: 'DELETE', agent: 'never',
    does: 'Puts a character in the bin; restore brings it back.',
    params: WHO,
    answer: ok.extend({ id: character }).strict(),
    errors: ['in_use', 'locked'],
    example: { params: { character: C }, answer: { ok: true, id: C } },
  }),
  'characters.restore': route({
    ...LIST, ...WRITE, ...at('/{character}/restore'), agent: 'never',
    does: 'Takes a character back out of the bin.',
    params: WHO,
    answer: Item,
    errors: ['conflict'],
    example: { params: { character: C }, answer: row },
  }),
  'characters.duplicate': route({
    ...LIST, ...WRITE, ...at('/{character}/duplicate'), agent: 'never',
    does: 'Makes a copy of a character.',
    params: WHO,
    body: z.object({ name: z.string().optional() }),
    status: 201,
    answer: Item,
    errors: ['invalid_name', ...BROKEN],
    example: { params: { character: C }, body: {}, answer: { ...row, id: COPY, name: 'Knight (copy)' } },
  }),
  'characters.picture': route({
    ...LIST, ...WRITE, ...at('/{character}/thumbnail'), method: 'PUT', agent: 'never',
    does: 'Sets the picture of a character in the list.',
    params: WHO,
    query: { kind: z.enum(['custom', 'snapshot']).default('custom') },
    body: { type: 'application/octet-stream', is: 'a picture (PNG, JPEG, WebP, GIF) or a short video (MP4, WebM), at most 100 MB' },
    answer: Item,
    errors: ['invalid_thumbnail', ...CHANGES],
    example: { params: { character: C }, query: { kind: 'custom' }, file: 'picture.png', answer: { ...row, thumb: { kind: 'image', url: URL + '/files/thumb/custom.png?v=1' } } },
  }),
  'characters.file': route({
    ...LIST, ...READ, ...at('/{character}/files/{path}'), method: 'GET', agent: 'never',
    does: 'A file of a character\'s folder; it takes a byte range.',
    params: { character, path: text('The path inside the folder, for example project.json.') },
    answer: { type: 'application/octet-stream', is: 'the file, under its own type' },
    errors: ['missing_file'],
    example: { params: { character: C, path: 'project.json' } },
  }),
  'characters.vrm': route({
    ...LIST, ...READ, ...at('/{character}/export.vrm'), method: 'GET', agent: 'never',
    does: 'Exports a finished character as a VRM.',
    params: WHO,
    answer: { type: 'model/gltf-binary', is: 'the VRM' },
    errors: ['not_finished', 'no_vrm', ...BROKEN],
    example: { params: { character: C } },
  }),
  'characters.kit': route({
    ...LIST, ...READ, ...at('/{character}/export.charakit'), method: 'GET', agent: 'never',
    does: 'Exports a character with everything it was made from, to import elsewhere.',
    params: WHO,
    answer: { type: 'application/octet-stream', is: 'the .charakit file' },
    errors: [...BROKEN],
    example: { params: { character: C } },
  }),
  'finished.list': route({
    ...LIST, ...READ, ...at('/versions'), method: 'GET', agent: 'never',
    does: 'The finished characters with their versions.',
    answer: z.array(Versions),
    errors: ['store_busy'],
    example: { answer: [versions] },
  }),
  'finished.vrm': route({
    ...LIST, ...READ, ...at('/{character}/versions/{version}.vrm'), method: 'GET', agent: 'never',
    does: 'The VRM of one version; send its ETag in If-None-Match and an unchanged one answers 304.',
    params: VERSION,
    or: 304,
    answer: { type: 'model/gltf-binary', is: 'the VRM' },
    errors: ['store_busy'],
    example: { params: { character: C, version: 1 } },
  }),
  'finished.pick': route({
    ...LIST, ...WRITE, ...at('/{character}/versions/{version}/pick'), agent: 'never',
    does: 'From now on the project uses this version.',
    params: VERSION,
    answer: Versions,
    errors: ['store_busy'],
    example: { params: { character: C, version: 1 }, answer: versions },
  }),
  'finished.level': route({
    ...LIST, ...READ, ...at('/{character}/versions/{version}/lod/{level}.glb'), method: 'GET', agent: 'never',
    does: 'A lighter model of one version for seeing it from afar, once pipelines/avatar/lod.mjs has made them.',
    params: { ...VERSION, level: z.enum(['1', '2']) },
    or: 304,
    answer: { type: 'model/gltf-binary', is: 'the model' },
    errors: ['store_busy'],
    example: { params: { character: C, version: 1, level: '1' } },
  }),

  // ---- The optional local review graph ----
  'wizard.read': route({
    ...STEPS, ...OWN, ...at('/{character}/wizard'), method: 'GET', agent: 'never',
    does: 'The local review graph for this character. A character without one keeps the original steps.',
    more: 'Each node says what it needs, what can be done now and which comparison the owner has reviewed. Send the revision back on every change after start. The reviewed version is the number of the saved VRM matching the approved output, even if a different version is in use.',
    params: WHO,
    answer: z.looseObject({ character, active: z.boolean(), exists: z.boolean(), revision: digest.optional(), reviewedVersion: z.number().int().positive().optional(), nodes: z.record(z.string(), z.unknown()).optional() }),
    errors: ['hosted', ...BROKEN],
    example: { params: { character: C }, answer: { character: C, active: false, exists: false } },
  }),
  'wizard.change': route({
    ...STEPS, ...OWN, ...at('/{character}/wizard'), agent: 'never',
    does: 'Start, pause, resume or leave a Wizard, keep references, queue work, submit a comparison or record a human decision.',
    more: 'A picture is the hash returned by wizard.upload. The images action assigns uploaded PNGs to head and body views or fitting guides in a single save. Approve and reject require the comparison id. Confirm the checks for fitting and the final result. Leaving keeps the review history and turns off its gates.',
    params: WHO,
    body: z.strictObject({
      action: z.enum(['start', 'pause', 'resume', 'leave', 'reference', 'remove-reference', 'images', 'queue', 'unqueue', 'feedback', 'submit', 'approve', 'reject']),
      revision: digest.optional(), picture: digest.optional(), comparison: z.uuid().optional(),
      view: z.enum(['front', 'left', 'right', 'back']).optional().describe('The approved picture against which a part was checked.'),
      slots: z.array(z.strictObject({ slot: z.string().regex(/^(?:(?:head|body)-(?:front|left|right|back)|guide-(?:front|side|back))$/), picture: digest })).min(1).max(11).optional(),
      node: z.enum(['ideation', 'preview', 'body', 'head', 'hair', 'clothing', 'fitting', 'result']).optional(),
      note: z.string().max(2000).optional(), checks: z.boolean().optional(),
    }),
    answer: ok,
    errors: ['bad_stage', 'not_ready', 'invalid_image', 'hosted', ...CHANGES],
    example: { params: { character: C }, body: { action: 'start' }, answer: { ok: true } },
  }),
  'wizard.upload': route({
    ...STEPS, ...OWN, ...at('/{character}/wizard/pictures'), method: 'PUT', agent: 'never',
    does: 'Keep a local picture to attach to a reference, comparison or comment.',
    params: WHO,
    body: { type: 'application/octet-stream', is: 'a PNG, JPEG or WebP up to 20 MB' },
    answer: z.strictObject({ picture: digest }),
    errors: ['bad_stage', 'invalid_image', 'hosted', ...BROKEN],
    example: { params: { character: C }, file: 'front.png', answer: { picture: VRM } },
  }),
  'wizard.picture': route({
    ...STEPS, ...OWN, ...at('/{character}/wizard/pictures/{picture}'), method: 'GET', agent: 'never',
    does: 'Read a picture of this Wizard by its hash.',
    params: { ...WHO, picture: digest },
    answer: { type: 'application/octet-stream', is: 'the private picture' },
    errors: ['bad_request', 'bad_stage', 'invalid_image', 'hosted', ...BROKEN],
    example: { params: { character: C, picture: VRM } },
  }),

  // ---- Making a character ----
  'steps.read': route({
    ...STEPS, ...READ, ...at('/{character}/early'), method: 'GET', agent: 'never',
    does: 'What the first four steps hold: the source picture, the drawn images, the marks, the model candidates and the proportions.',
    params: WHO,
    answer: Early,
    errors: ['broken'],
    example: { params: { character: C }, answer: early },
  }),
  'steps.save': route({
    ...STEPS, ...OWN, ...at('/{character}/early'), method: 'PATCH', agent: 'never',
    does: 'Saves what the user set in those steps. Send at least one field.',
    params: WHO,
    body: z.strictObject({
      features: z.string().optional().describe('What of the picture has to stay.'),
      marks: z.unknown().optional().describe('Places on the images to change, with a note each.'),
      proportion: proportion.optional(),
      threeView: z.unknown().optional().describe('How the three-view guide is shown.'),
      meshSource: source.optional().describe('Where the meshes come from; chosen in the images step.'),
      turn: z.enum(['head', 'body']).optional().describe('Turns the user\'s own model a quarter.'),
    }),
    answer: Early,
    errors: ['bad_stage', 'rigged_model', 'bad_model', ...CHANGES],
    example: { params: { character: C }, body: { features: 'Long hair' }, answer: early },
  }),
  'steps.source': route({
    ...STEPS, ...OWN, ...at('/{character}/early/source'), method: 'PUT', agent: 'never',
    does: 'Sets the source picture of a character.',
    params: WHO,
    headers: { 'X-Filename': 'the file\'s name, percent-encoded; optional' },
    body: { type: 'application/octet-stream', is: 'a PNG, JPEG or WebP, at most 20 MB' },
    answer: Early,
    errors: ['invalid_image', ...CHANGES],
    example: { params: { character: C }, file: 'front.png', answer: early },
  }),
  'steps.overlay': route({
    ...STEPS, ...OWN, ...at('/{character}/early/overlay/{image}'), method: 'PUT', agent: 'never',
    does: 'Keeps the picture of one image with the user\'s marks drawn on it, for the agent to look at.',
    params: { character, image: z.enum(['head-front', 'head-left', 'head-right', 'head-back', 'body-front', 'body-left', 'body-right', 'body-back']) },
    body: { type: 'image/png', is: 'the picture; an empty body removes it' },
    answer: ok,
    errors: [...CHANGES],
    example: { params: { character: C, image: 'head-front' }, file: 'marks.png', answer: { ok: true } },
  }),
  'steps.model': route({
    ...STEPS, ...OWN, ...at('/{character}/early/model/{part}'), method: 'PUT', agent: 'never',
    does: 'Gives the user\'s own FBX as the head or the body.',
    params: { character, part: z.enum(['head', 'body']) },
    headers: { 'X-Filename': 'the file\'s name, percent-encoded; optional' },
    body: { type: 'application/octet-stream', is: 'a binary FBX without bones, at most 256 MB' },
    answer: Early,
    errors: ['bad_stage', 'rigged_model', 'bad_model', ...CHANGES],
    example: { params: { character: C, part: 'head' }, file: 'head.fbx', answer: { ...early, meshSource: 'file', production: { phase: 'candidates', selected: { head: HEAD } }, candidates: { head: { id: HEAD, name: 'head.fbx' } } } },
  }),
  'steps.models': route({
    ...STEPS, ...OWN, ...at('/{character}/early/model'), agent: 'never',
    does: 'Goes on to the check of the meshes once the head and the body are there.',
    params: WHO,
    answer: Early,
    errors: ['bad_stage', 'not_ready', ...CHANGES],
    example: { params: { character: C }, answer: { ...early, meshSource: 'file', production: { phase: 'candidates', selected: { head: HEAD, body: BODY } }, candidates: { head: { id: HEAD, name: 'head.fbx' }, body: { id: BODY, name: 'body.fbx' } } } },
  }),
  'steps.info': route({
    ...STEPS, ...OWN, ...at('/{character}/info'), method: 'PATCH', agent: 'never',
    does: 'Changes what the model says about its maker and what others may do with it. Send only what changes.',
    params: WHO,
    body: info.partial(),
    answer: z.strictObject({ info }),
    errors: ['invalid_name', ...CHANGES],
    example: { params: { character: C }, body: { author: 'Maker' }, answer: { info: about } },
  }),
  'steps.gaze': route({
    ...STEPS, ...OWN, ...at('/{character}/gaze'), method: 'PATCH', agent: 'never',
    does: 'Sets how far the eyes turn: 0.5 to 2.5 times.',
    params: WHO,
    body: z.object({ scale: z.number().min(0.5).max(2.5) }),
    answer: z.strictObject({ gazeScale: z.number() }),
    errors: [...CHANGES],
    example: { params: { character: C }, body: { scale: 1.2 }, answer: { gazeScale: 1.2 } },
  }),
  'steps.review': route({
    ...STEPS, ...OWN, ...at('/{character}/review'), agent: 'never',
    does: 'The user goes on from the expressions to trying the character out.',
    params: WHO,
    answer: ok.extend({ id: character, step: z.literal('review') }).strict(),
    errors: ['bad_stage', 'not_ready', ...CHANGES],
    example: { params: { character: C }, answer: { ok: true, id: C, step: 'review' } },
  }),
  'steps.finish': route({
    ...STEPS, ...OWN, ...at('/{character}/finish'), agent: 'never',
    does: 'The user calls the character finished: its VRM is kept as a new version, ready for the project.',
    params: WHO,
    body: z.object({ revision: digest.optional().describe('Current revision of an active Wizard after approval of the final comparison. Omit for the original steps.') }),
    answer: ok.extend({ id: character, finished: z.literal(true) }).strict(),
    errors: ['bad_stage', 'not_ready', 'no_vrm', ...CHANGES],
    example: { params: { character: C }, body: {}, answer: { ok: true, id: C, finished: true } },
  }),
  'steps.remake': route({
    ...STEPS, ...OWN, ...at('/{character}/remake'), agent: 'never',
    does: 'Goes back to an earlier step, here or in a copy.',
    params: WHO,
    body: z.object({ from: step, revision: digest.optional().describe('Current Wizard revision when going back on the original character.'), copy: z.boolean().optional(), name: z.string().optional().describe('Of the copy.') }),
    status: 201,
    or: 200,
    answer: Item,
    errors: ['bad_stage', 'invalid_name', ...CHANGES],
    example: { params: { character: C }, body: { from: 'images', copy: true, name: 'Knight 2' }, answer: { ...row, id: COPY, name: 'Knight 2', step: 'images', level: 1, thumb: { kind: 'image', url: `/studio-api/v1/projects/my-game/avatars/${COPY}/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png` } } },
  }),
  'steps.before': route({
    ...STEPS, method: 'GET', who: ['owner', 'read'], ...at('/{character}/before'), agent: 'never',
    does: 'The state of a character from before the last job of an agent, to look at beside the one it has now. It is kept until the next job begins.',
    params: WHO,
    answer: z.strictObject({
      job: kept.omit({ side: true }).strict(),
      side,
      since: z.array(z.enum(SINCE)).describe('What a person changed since the job ended, or since it was taken back.'),
      step: z.string().describe('Of the other state, as everything below.'),
      finished: z.boolean(),
      changed: z.strictObject({ images: z.array(z.string()), meshes: z.array(z.string()), vrm: z.boolean() }).describe('What is not the same in the two: pictures by their key, the mesh of the head or the body, and the model with its bones and expressions.'),
      early: Early,
      files: z.looseObject({ source: z.string().nullable(), vrm: z.string().nullable(), expressions: z.string().nullable() }),
      gazeScale: z.number(),
    }),
    errors: ['nothing_kept', 'broken'],
    example: { params: { character: C }, answer: { job: { id: R, kind: 'models', end: 'finished', at: DAY }, side: 'after', since: [], step: 'images', finished: false, changed: { images: [], meshes: ['head', 'body'], vrm: false }, early, files: { source: early.source.url, vrm: null, expressions: null }, gazeScale: 1 } },
  }),
  'steps.back': route({
    ...STEPS, ...OWN, ...at('/{character}/take-back'), agent: 'never',
    does: 'Takes the last job of an agent back, or brings its result back: the two states change places, with what the user changed in each. The project uses the finished version again that it had with that state.',
    params: WHO,
    body: z.strictObject({ job: request, to: side }),
    answer: Item,
    errors: ['nothing_kept', 'request_waiting', ...CHANGES],
    example: { params: { character: C }, body: { job: R, to: 'before' }, answer: { ...row, step: 'images', level: 1, thumb: { kind: 'image', url: early.source.url }, ended: [{ id: R, kind: 'models', end: 'finished', at: DAY }], kept: { id: R, kind: 'models', end: 'finished', at: DAY, side: 'before' } } },
  }),

  // ---- Requests to an agent ----
  'requests.create': route({
    ...AGENT, ...OWN, ...at('/requests'), agent: 'never',
    does: 'Prepare the text to hand to an agent. One request can be open per project.',
    more: 'With a Wizard, send the current input.wizard.revision and input.wizard.node in the draft and the copy. For a Tripo step set input.wizard.confirm only after the owner confirms preparing the request. The agent must still ask before each paid operation or external upload.',
    body: z.object({
      characterId: character,
      kind: z.enum(KIND),
      input: z.unknown().optional().describe('What the kind asks for, for example {"note": "…"}.'),
      id: request.optional().describe('Of the draft this comes from.'),
      text: z.string().optional().describe('The text, when the user changed it.'),
      preview: z.boolean().optional().describe('Only a draft to read.'),
    }),
    status: 201,
    or: 200,
    answer: z.strictObject({ request: Request, text: z.string() }),
    errors: ['bad_stage', 'request_busy', 'not_ready', ...CHANGES],
    example: { body: { characterId: C, kind: 'models' }, answer: { request: asked, text: '[AAA Studio] Knight …' } },
  }),
  'requests.current': route({
    ...AGENT, ...READ, ...at('/requests/current'), method: 'GET', agent: 'look', remote: true,
    does: 'The request in progress, or null.',
    answer: Request.nullable(),
    example: { answer: asked },
  }),
  'requests.attach': route({
    ...AGENT, ...OWN, ...at('/requests/{request}/attachment'), method: 'PUT', agent: 'never',
    does: 'Adds a picture of the screen to the request.',
    params: { request },
    body: { type: 'application/octet-stream', is: 'a PNG, JPEG or WebP' },
    answer: ok.extend({ name: z.string() }).strict(),
    example: { params: { request: R }, file: 'screen.png', answer: { ok: true, name: 'screen.png' } },
  }),
  'requests.begin': route({
    ...AGENT, ...ASKED, ...at('/requests/{request}/begin'),
    does: 'Start or resume the request. The character stays locked until it ends.',
    more: 'For a Wizard request, always use the request ID. Pass the full character.folder path to the registration scripts. It is private to this job. A second begin on the same live request returns the same working folder and attachments.',
    params: { request: z.string().describe('The request ID. Only the original steps also accept a character ID.') },
    body: z.object({ kind: z.enum(KIND).optional() }),
    answer: z.looseObject({
      request: Request,
      resumed: z.boolean(),
      character: z.strictObject({ id: character, name: z.string(), folder: z.string(), project: z.string() }),
      title: z.string(),
      skills: z.array(z.string()),
      make: z.string(),
      attachments: z.array(z.string()),
      language: z.string(),
    }),
    errors: ['request_done', 'cancelled', 'request_busy', 'bad_stage', 'not_ready', ...CHANGES],
    example: {
      params: { request: R },
      body: {},
      answer: { request: { ...asked, stage: 'lock' }, resumed: false, character: { id: C, name: 'Knight', folder: `<AAA_HOME>/projects/my-game/avatars/${C}`, project: `<AAA_HOME>/projects/my-game/avatars/${C}/project.json` }, title: 'Mesh check', skills: ['tripo-agent-workflow'], make: 'Generate one head and one body from the 8 images …', attachments: [`<AAA_HOME>/projects/my-game/avatars/${C}/work/requests/${R}/screen.png`], language: 'en' },
    },
  }),
  'requests.progress': route({
    ...AGENT, ...ASKED, ...at('/requests/{request}/progress'),
    does: 'The agent says which step it is at.',
    params: { request },
    body: z.object({ step: z.unknown().optional(), steps: z.unknown().optional(), line: z.string().optional().describe('What it is doing, in a few words.') }),
    answer: ok.extend({ stage: z.string(), index: z.number().int(), progress: z.number() }).strict(),
    errors: ['request_done', 'cancelled', 'bad_stage'],
    example: { params: { request: R }, body: { step: 1, line: 'Generating the head' }, answer: { ok: true, stage: 'run', index: 0, progress: 0 } },
  }),
  'requests.complete': route({
    ...AGENT, ...ASKED, ...at('/requests/{request}/complete'),
    does: 'Check the required output and advance the character. The answer names any unchanged results.',
    more: 'For a Wizard job this is the only operation that publishes the working files. The request must have started, the original character revision must still match and the files must pass the checks. A change to a finished character returns it to Test run for review.',
    params: { request },
    answer: ok.extend({ step: z.string().nullable(), same }).strict(),
    errors: ['request_done', 'cancelled', 'bad_stage', 'not_ready', ...CHANGES],
    example: { params: { request: R }, answer: { ok: true, step: 'candidates' } },
  }),
  'requests.fail': route({
    ...AGENT, ...ASKED, ...at('/requests/{request}/fail'),
    does: 'The agent reports why it cannot finish the job.',
    more: 'A Wizard job discards its working files without changing the live character. The error stays until the owner dismisses it.',
    params: { request },
    body: z.object({ reason: z.string().optional() }),
    answer: ok.extend({ stage: z.string() }).strict(),
    errors: ['request_done', 'cancelled', 'bad_stage'],
    example: { params: { request: R }, body: { reason: 'The picture shows two people' }, answer: { ok: true, stage: 'failed' } },
  }),
  ...ends(),

  // ---- Motions and settings ----
  'motions.list': route({
    ...REST, ...READ, ...at('/motions'), method: 'GET', agent: 'look', remote: true,
    does: 'The motions of the project to try a character with.',
    query: WhichMotions.shape,
    answer: z.array(Motion),
    errors: ['bad_request', 'broken_motions'],
    example: { answer: [wave] },
  }),
  'motions.add': route({
    ...REST, ...WRITE, ...at('/motions'), agent: 'never',
    does: 'Adds a motion.',
    more: 'Say who made it, under which licence, and what it may be used for, as far as it is known. A file of which nothing is said is "private": only for this project. A file saved by the Studio says these things itself: it fills what is left out, and its own word on what it may be used for counts when it is the stricter one.',
    query: NewMotion.shape,
    body: { type: 'application/octet-stream', is: 'the VRMA file' },
    status: 201,
    answer: Motion,
    errors: ['RIGHTS_INCOMPLETE', 'broken_motions'],
    example: { query: { name: 'Wave' }, file: 'wave.vrma', answer: wave },
  }),
  'motions.change': route({
    ...REST, ...WRITE, ...at('/motions/{motion}'), method: 'PATCH', agent: 'never',
    does: 'Changes the name of a motion, or what is known of its maker and what it may be used for. Send only what changes; the rights go together.',
    params: MOTION,
    body: MotionChange,
    answer: Motion,
    errors: ['invalid_name', 'RIGHTS_INCOMPLETE', 'broken_motions'],
    example: { params: { motion: M }, body: { name: 'Wave', rights: made }, answer: { ...wave, rights: made } },
  }),
  'motions.delete': route({
    ...REST, ...WRITE, ...at('/motions/{motion}'), method: 'DELETE', agent: 'never',
    does: 'Takes a motion out of the project; restore puts it back, with the same id and the same file.',
    more: 'A hosted Studio keeps it as long as a deleted character, which the plan of the account says, and then takes it away for good. Until then its file counts to the storage.',
    params: MOTION,
    answer: ok.extend({ id: z.string() }).strict(),
    errors: ['broken_motions'],
    example: { params: { motion: M }, answer: { ok: true, id: M } },
  }),
  'motions.restore': route({
    ...REST, ...WRITE, ...at('/motions/{motion}/restore'), agent: 'never',
    does: 'Puts back a motion that was taken out.',
    params: MOTION,
    answer: Motion,
    errors: ['broken_motions'],
    example: { params: { motion: M }, answer: { ...wave, rights: made } },
  }),
  'motions.file': route({
    ...REST, ...READ, ...at('/motions/{motion}.vrma'), method: 'GET', agent: 'never',
    does: 'The file of a motion.',
    params: MOTION,
    answer: { type: 'model/gltf-binary', is: 'the VRMA' },
    example: { params: { motion: M } },
  }),
  'settings.read': route({
    ...REST, ...READ, ...at('/settings'), method: 'GET', agent: 'never',
    does: 'The workshop\'s settings in this project, and the folder its characters are in.',
    answer: settings,
    example: { answer: { language: 'en', theme: 'light', agent: 'claude', imageMode: null, onboardedVersion: null, dataDir: '<AAA_HOME>/projects/my-game/avatars' } },
  }),
  'settings.save': route({
    ...REST, ...WRITE, ...at('/settings'), method: 'PATCH', agent: 'never',
    does: 'Changes some of the settings.',
    body: Settings.partial(),
    answer: settings,
    errors: ['invalid_setting'],
    example: { body: { agent: 'claude' }, answer: { language: 'en', theme: 'light', agent: 'claude', imageMode: null, onboardedVersion: null, dataDir: '<AAA_HOME>/projects/my-game/avatars' } },
  }),
  'settings.open': route({
    ...REST, ...OWN, ...at('/settings/open-folder'), agent: 'never',
    does: 'Opens the folder of the characters in the file manager of this computer.',
    answer: ok.extend({ dataDir: z.string() }).strict(),
    example: { answer: { ok: true, dataDir: '<AAA_HOME>/projects/my-game/avatars' } },
  }),
  'workshop.app': route({
    ...REST, ...READ, ...at('/app'), method: 'GET', who: ['owner', 'read', 'agent'], agent: 'asked',
    does: 'Which engine answers here; an agent that was given no address looks for it with this.',
    answer: z.strictObject({ name: z.string(), version: z.string(), appRoot: z.string() }),
    example: { answer: { name: 'charakuru', version: '2.0.0', appRoot: '<this repository>' } },
  }),
}
/** The three ways a request leaves the screen: the same call but for its last word. */
function ends() {
  const end = (word: string, does: string, errors: Route['errors'] = []) =>
    route({ ...AGENT, ...OWN, ...at(`/requests/{request}/${word}`), agent: 'never', does, params: { request }, answer: Request.nullable(), errors: ['bad_stage', ...errors], example: { params: { request: R }, answer: null } })
  return {
    'requests.cancel': end('cancel', 'The user stops the agent.', ['request_done']),
    'requests.dismiss': end('dismiss', 'The user puts a request that ended away.'),
    'requests.close': end('close', 'Close an overdue request. Wizard jobs discard unfinished changes. The original steps keep partial saves.', ['request_done']),
  }
}
