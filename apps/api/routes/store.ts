// The addresses of the project store. server.ts answers each of them by its name here, so one that is not in this table
// does not exist. The Studio's server (tools/vite-project.ts) answers the working document's too, under its own address.
import { z } from 'zod'
import { digest, id } from '../db.ts'
import { ref, revision } from '../catalog.ts'
import { documentCommand, savesCommand } from '../editor.ts'
import { LISTS } from '../contents.ts'
import { Told, agentCommand, changesInput, undoInput } from '../changes.ts'
import { attemptInput } from '../jobs.ts'
import { modelCommand } from '../models.ts'
import { NOTE_ID, STATUS } from '../notes.ts'
import { pictureCommand } from '../pictures.ts'
import { projectInput } from '../projects.ts'
import { decision } from '../release.ts'
import { EffectSettings, Placed, PlacedSound } from '../placing.ts'
import { ShaderPreset, SkillPreset } from '../presets.ts'
import { CAPABILITIES, LIBRARY } from '../registry.ts'
import { rights } from '../rights.ts'
import { NOTES, SignedNote, note } from './studio.ts'
import { AT, GAME, EDITOR, GROUPS, HASH, LOCAL, P, VRM, route, time, whole, type GroupId } from './route.ts'

const scope = z.enum(['private', 'local-test', 'redistributable'])
const saved = z.strictObject({ saved: z.literal(true) })

// ---- What the store answers -----------------------------------------------------------------------------------------
const Revision = z
  .strictObject({
    project: z.string(),
    asset: id,
    rev: z.number().int(),
    hash: digest,
    contract: digest,
    metadata: z.record(z.string(), z.unknown()),
    created: time,
    scope,
    proof: z.string(),
    files: z.array(z.strictObject({ name: z.string(), hash: digest, bytes: z.number().int(), missing: z.boolean() })),
    dependencies: z.array(ref),
  })
  .meta({ id: 'Revision', description: 'One saved version of an asset. It never changes; a change is a new version.' })
const Summary = {
  projectId: z.string(),
  root: ref,
  gameProfileHash: digest,
  moveContractHash: digest,
  rigHash: z.null(),
  dependencies: z.array(z.strictObject({ asset: id, rev: z.number().int(), hash: digest, dependencies: z.array(ref) })),
  files: z.array(
    z.strictObject({ id: z.string(), role: z.string(), path: z.string(), bytes: z.number().int(), sha256: digest, scope, required: z.boolean(), dependencies: z.array(ref) }),
  ),
}
const Candidate = z.strictObject({ bundle: digest, summary: z.strictObject(Summary), preview: digest }).meta({ id: 'Package', description: 'A version with everything it depends on, as one package.' })
const Review = z
  .strictObject({
    bundle: digest,
    summary: z.strictObject(Summary),
    steps: z.array(z.strictObject({ step: z.enum(['content', 'publish']), preview: digest })),
    history: z.array(
      z.strictObject({ seq: z.number().int(), project: z.string(), bundle: digest, step: z.enum(['content', 'publish']), preview: digest, actor: z.string(), decision: z.enum(['approved', 'changes_requested']), created: time }),
    ),
    qa: z.array(z.strictObject({ seq: z.number().int(), project: z.string(), bundle: digest, result: z.string().describe('JSON, as it was sent.'), created: time })),
  })
  .meta({ id: 'Review', description: 'A package, the decisions about it and the testers\' records.' })
const Manifest = z
  .strictObject({
    ...Summary,
    schema: z.literal('tt-bundle/1'),
    bundleId: id,
    version: z.number().int(),
    studioCommit: z.string(),
    sourceFingerprint: digest,
    exporterVersion: z.string(),
    sdkRange: z.string(),
    approvals: z.array(z.number().int()),
  })
  .meta({ id: 'Manifest', description: 'What a published package holds.' })
const Release = z.strictObject({ hash: digest, manifest: Manifest })
const filed = z.array(z.strictObject({ name: z.string(), hash: digest, bytes: z.number().int() }))
const Plan = z
  .strictObject({ kind: z.literal('verify'), input: ref, revisionHash: digest, contract: digest, files: filed, cost: z.literal(0) })
  .meta({ id: 'Plan', description: 'What a job would do: check that every file of a version is what the store says.' })
const Job = z
  .strictObject({
    project: z.string(),
    id: z.string(),
    request_key: z.string(),
    payload: Plan,
    kind: z.literal('verify'),
    status: z.enum(['queued', 'running', 'cancelling', 'cancelled', 'succeeded', 'failed']),
    attempt: z.number().int(),
    created: time,
    report: filed.nullable(),
  })
  .meta({ id: 'Job' })
const part = z.strictObject({ version: z.number().int(), data: z.unknown() })
const named = z.strictObject({ id, label: z.string(), rev: z.number().int() })
const known = rights.extend({ forbids: z.boolean().describe('The terms inside the file do not allow sharing it.') }).strict()
const Document = z
  .strictObject({
    project: z.string(),
    revision: z.number().int().describe('The number to send as "base" with the next save; 0 before the first.'),
    state: z.strictObject({
      note: z.string(),
      removed: z.array(id).describe('Items of the project\'s own list that are hidden.'),
      labels: z.record(id, z.string()).describe('New names of items.'),
      cues: z.record(id, z.number()).describe('Old field of the part "cue-levels".'),
      presets: z.string().describe('Old field of the part "vfx.presets".'),
      shaders: z.string().describe('Old field of the part "shader.presets".'),
      prism: z.string().describe('Old field of the part "prism.presets".'),
      view: z.string(),
      models: z.array(named).describe('The saved models in use, each at one version.'),
      extensions: z.record(z.string(), part).describe('Each tool\'s own part, by its id.'),
    }),
    modelHashes: z.record(id, digest),
    modelRights: z.record(id, known),
    backups: z.array(z.number().int()).describe('The revisions a reset kept.'),
    backupTimes: z.array(time),
    motionTeam: z.literal(true).optional().describe('Present only for a project enabled for Team copies. A public link never includes it. It grants no write access.'),
    savedAt: time.optional().describe('When this revision was saved; left out before the first save.'),
  })
  .meta({ id: 'Document', description: 'The working document of a project: everything the Studio saves.' })
const ModelFact = z
  .discriminatedUnion('is', [
    z.strictObject({ is: z.literal('packed'), with: z.array(z.string()) }),
    z.strictObject({ is: z.literal('vrm') }),
    z.strictObject({ is: z.literal('bones'), bones: z.array(z.string()) }),
    z.strictObject({ is: z.literal('unknown'), extensions: z.array(z.string()), more: z.number().int().optional() }),
    z.strictObject({ is: z.literal('weights') }),
  ])
  .meta({ id: 'ModelFact', description: 'Something in a model that the Studio cannot read: packed with a method it has no decoder for, a VRM whose own part is damaged or of another version, a VRM without a needed bone, needed extensions it does not know (five by name, `more` counts the others), or room for more than four bones a point.' })
const version = z.strictObject({
  rev: z.number().int(),
  created: time,
  hash: digest,
  bytes: z.number().int(),
  rights,
  triangles: z.number().int().optional(),
  bones: z.number().int().optional(),
  clips: z.number().int().optional(),
  unread: z.array(ModelFact).optional().describe('What the Studio cannot read in the file; left out when there is nothing.'),
  forbids: z.boolean(),
})
// Both languages where they differ: a person may call a thing by either.
const says = { name: z.string(), nameVi: z.string().optional().describe('Its name in Vietnamese, where that differs.') }
const grouped = { group: z.string().optional(), groupVi: z.string().optional() }
const about = { about: z.string().optional(), aboutVi: z.string().optional() }
const count = z.number().int().nonnegative()
const Clip = z
  .strictObject({
    name: z.string().describe('What a link and the Studio call it.'),
    label: z.string().optional(),
    labelVi: z.string().optional(),
    ...grouped,
    fps: z.number(),
    frames: count,
    seconds: z.number(),
    hits: z.array(count).optional().describe('The frames its blows land on.'),
    phases: z.array(z.strictObject({ frame: count, label: z.string(), labelVi: z.string().optional() })).optional(),
  })
  .meta({ id: 'Clip', description: 'One animation of an item.' })
const owned = z.strictObject({
  id,
  name: z.string(),
  rev: z.number().int().optional(),
  scope: scope.optional(),
  triangles: count.optional(),
  bones: count.optional(),
  clips: count.optional(),
})
/** What a project contains (contents.ts). The lists up to the effects are projects/<id>/catalog/contents.json; the effects and the
 *  grey figure, the last of the items, are the same in every project and in apps/api/library.json. */
export const Contents = z
  .strictObject({
    project: z.string(),
    items: z
      .array(
        z.strictObject({
          id: z.string(),
          ...says,
          kind: z.string(),
          ...about,
          private: z.literal(true).optional().describe('Its model is not part of the Studio, so nothing more is told.'),
          tall: z.number().optional().describe('How high it is, in metres.'),
          clips: z.array(Clip),
          moves: z.array(z.strictObject({ id: z.string(), ...says, fps: z.number(), frames: count })).describe('Attacks that bring their own effects.'),
        }),
      )
      .describe('What stands on the stage: characters, bosses, weapons.'),
    arenas: z.array(z.strictObject({ id: z.string(), ...says })),
    rooms: z.array(z.strictObject({ id: z.string(), ...says, ...about })).describe('Test rooms of effects.'),
    sounds: z.array(z.strictObject({ id: z.string(), ...says, ...grouped, level: z.string().optional().describe('The name under which the project saves its level, in the part "cue-levels".') })),
    effects: z.array(z.strictObject({ id: z.string(), ...says, ...grouped, from: z.string(), seconds: z.number(), placeable: z.literal(true).optional().describe('It can stand in the scene, on a character.'), size: z.array(z.number()).length(2).optional().describe('How wide and high it is there for most of its time, in metres at scale 1.'), largest: z.array(z.number()).length(2).optional().describe('The same at its largest, where that is much more.'), follows: z.literal(true).optional().describe('It can go with a move: along its swings, steps or throws.'), colors: z.array(z.string()).length(3).optional().describe('Its colours as made. An effect that has them can have colours and numbers of its own in a project.'), fixed: z.array(z.string()).optional().describe('Of those, the ones that change nothing in it: "turbulence", or "colors.0" for the first colour.') })).describe('The VFX library.'),
    motions: z
      .array(z.strictObject({ id: z.string(), ...says, ...grouped, ...about, fps: z.number(), frames: count, seconds: z.number(), base: z.literal(true).optional().describe('Every character has it by itself; the others it is given (the change "given").'), moves: z.array(z.string()).optional().describe('Of a set of moves: the motions that come with it. It is given as "set", and its clip plays three attacks in a row.') }))
      .describe('The Motion library, for the grey figure ("figure"), the workshop\'s characters and saved models that are a VRM. The clip is called as the id. The settings give the text of one of them, with "motion".'),
    models: z.array(owned).describe('Saved models: on the stage, the item "model:<id>". One with only a name is private.'),
    characters: z.array(owned).describe('Characters finished in the workshop: on the stage, the item "avatar:<id>". One with only a name is private.'),
  })
  .partial()
  .required({ project: true })
  .meta({ id: 'Contents', description: 'What a project contains; the lists that were not asked for are left out.' })
const NewProject = z.strictObject({ id: z.string(), name: z.string() })
const May = z.enum(['look', 'edit'])
const Changed = z
  .strictObject({
    project: z.string(),
    revision: z.number().int().describe('The revision the document has now.'),
    saved: z.boolean().describe('false for a try, and when everything was so already.'),
    changes: z.array(Told),
    left: z.array(Told).optional().describe('Of an undoing: what was not put back, because it was changed again since.'),
    unread: z.array(z.strictObject({ model: z.string().describe('Its name.'), says: z.string() })).optional().describe('What the Studio cannot read in a model that came with this call. It is saved all the same, and this is said only here.'),
  })
  .meta({ id: 'Changed', description: 'What single changes did to the working document.' })
const Sending = z
  .strictObject({
    project: z.string(),
    state: z.enum(['look', 'account', 'listed', 'sending', 'stopped', 'done', 'ended']).describe('"look": nothing is on its way, this is what would go. "account": the user still has to show, through "link", whose account it goes to. "listed": the site has the list and waits for their yes. "sending": files go, or the list does. "stopped": see "why"; the next call without a ticket goes on. "done": it is there. "ended": nothing was made.'),
    name: z.string(),
    revision: z.number().int().describe('The saved revision that goes. What was saved later does not.'),
    saved: z.string().describe('When it was saved, as text (ISO 8601); of a project that never was, when it was made.'),
    bytes: count.describe('All that goes: the document, and each file once.'),
    models: z.array(
      z.strictObject({
        id,
        name: z.string(),
        bytes: count,
        onlyHere: z.boolean().describe('Marked "Only here": it goes to the user\'s own account and to nobody else.'),
        cannot: z.string().optional().describe('Why it cannot go, in words.'),
      }),
    ),
    characters: z.array(
      z.strictObject({
        id,
        name: z.string(),
        bytes: count,
        finished: z.boolean().describe('Whether it was finished in the workshop; an unfinished one goes with its step.'),
        cannot: z.string().optional().describe('Why it cannot go, in words.'),
      }),
    ).describe('Characters of the workshop: each goes with its files, its picture and the finished version in use.'),
    notes: z.strictObject({ count, go: z.boolean() }).describe('How many notes the project has, and whether they go with their pictures and answers. They stay unless that is asked for.'),
    online: z.strictObject({
      project: z.string().describe('Its id there: what receive_project takes as "project".'),
      link: z.string(),
      sent: z.string().optional().describe('When it went there last from this computer (ISO 8601).'),
      changed: z.boolean().optional().describe('Whether what is saved here is another since.'),
    }).optional().describe('In the state "look", and in "done" when something was saved since: where the project is online already. One that comes with the Studio is always there.'),
    into: z.string().optional().describe('The id of the project online that it goes into; without it, it becomes a new one there.'),
    account: z.strictObject({ name: z.string(), email: z.string().describe('Shortened by the site.') }).optional().describe('Whose account it goes to; only once this computer knows that it is the user\'s.'),
    link: z.string().optional().describe('For the user to open: the page where they read what comes and say yes, or the project once it is there.'),
    until: z.string().optional().describe('When the site stops waiting (ISO 8601).'),
    sent: count.optional().describe('Bytes the site has, or that are on the line.'),
    of: count.optional().describe('Bytes in all.'),
    why: z.string().optional().describe('What stands in the way, or what ended it, in words.'),
  })
  .meta({ id: 'Sending', description: 'How it stands with sending a project to the user\'s account online.' })
export type Stands = z.output<typeof Sending>
const Fetching = z
  .strictObject({
    state: z.enum(['none', 'asked', 'coming', 'compare', 'stopped', 'done', 'ended']).describe('"none": nothing comes, and nothing came within a day. "asked": the user opens "link" on this computer, reads on the site what goes, and says yes there. "coming": the files come, or are put in place. "compare": all is here, and "link" shows what changes in the project on this computer; the user says yes there. "stopped": see "why"; the same call goes on. "done": it is in "project". "ended": nothing was changed here.'),
    name: z.string().optional(),
    account: z.strictObject({ name: z.string(), email: z.string().describe('Shortened by the site.') }).optional().describe('Whose account it comes from.'),
    into: z.string().optional().describe('The project here that it goes into; without it, it becomes a new one.'),
    project: z.string().optional().describe('In the state "done": where it is.'),
    same: z.literal(true).optional().describe('All of it was here already.'),
    link: z.string().optional().describe('For the user to open themselves, in a browser on this computer.'),
    until: z.string().optional().describe('When the site stops waiting (ISO 8601).'),
    bytes: count.optional().describe('All that comes, once that is known.'),
    why: z.string().optional().describe('What stands in the way, or what ended it, in words.'),
  })
  .meta({ id: 'Fetching', description: 'How it stands with a project that comes from the user\'s account online.' })
export type Fetches = z.output<typeof Fetching>

const History = z.strictObject({
  project: z.string(),
  revisions: z.array(
    z.strictObject({
      revision: z.number().int(),
      at: time,
      by: z.string().nullable().describe('"Studio" for its own page, else the name the program gave; null when it gave none.'),
      action: z.enum(['save', 'reset', 'restore', 'change', 'undo', 'deliver']).nullable().describe('"deliver": the project came whole from another Studio.'),
      changes: z.array(Told).optional().describe('What an agent changed with this one, or what undoing one changed back.'),
      undoes: z.number().int().optional().describe('The revision this one undid.'),
    }),
  ),
  next: z.number().int().nullable(),
})
// ---- Examples -------------------------------------------------------------------------------------------------------
// What each of these is, so that one never stands for two things.
const CONTRACT = 'cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf'
const PROFILE = '7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70'
const VERSION = '5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188'
const BUNDLE = '1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc'
const PREVIEW = '5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092'
const RELEASED = 'a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829'
/** A saved model and its file. */
const MODEL = 'local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60'
const MODEL_HASH = '9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4'
const JOB = '6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11'
const LEASE = 'c2a9e6d4-3b17-4d80-9f52-7a1e8b0c6d35'
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=='
const COMMIT = '4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d'
const SWORD = { asset: 'sword', rev: 3 }
const file = { name: 'sword.glb', hash: HASH, bytes: 8 }
const summary = {
  projectId: GAME,
  root: SWORD,
  gameProfileHash: PROFILE,
  moveContractHash: CONTRACT,
  rigHash: null,
  dependencies: [{ ...SWORD, hash: VERSION, dependencies: [] }],
  files: [{ id: 'sword/sword.glb', role: 'sword', path: 'sword.glb', bytes: 8, sha256: HASH, scope: 'redistributable', required: true, dependencies: [] }],
}
const candidate = { bundle: BUNDLE, summary, preview: PREVIEW }
const review = {
  bundle: BUNDLE,
  summary,
  steps: [{ step: 'content', preview: PREVIEW }, { step: 'publish', preview: PREVIEW }],
  history: [{ seq: 1, project: GAME, bundle: BUNDLE, step: 'content', preview: PREVIEW, actor: 'local-owner', decision: 'approved', created: AT }],
  qa: [{ seq: 1, project: GAME, bundle: BUNDLE, result: JSON.stringify({ preview: PREVIEW, validation: 'passed' }), created: AT }],
}
const manifest = { ...summary, schema: 'tt-bundle/1', bundleId: 'sword', version: 1, studioCommit: COMMIT, sourceFingerprint: BUNDLE, exporterVersion: '1.0.0', sdkRange: '1.x', approvals: [1, 2] }
const plan = { kind: 'verify', input: SWORD, revisionHash: VERSION, contract: CONTRACT, files: [file], cost: 0 }
const job = { project: GAME, id: JOB, request_key: 'jobs-submit-1', payload: plan, kind: 'verify', status: 'queued', attempt: 0, created: AT, report: null }
const grant = { worker: 'worker-1', attempt: 1, token: LEASE }
const state = {
  note: 'Second pass on the sword',
  removed: [],
  labels: { hero: 'Lead' },
  cues: {},
  presets: '',
  shaders: '',
  prism: '',
  view: '',
  models: [{ id: MODEL, label: 'Sword', rev: 1 }],
  extensions: { 'cue-levels': { version: 1, data: { clang: 0.8 } } },
}
const document = { project: GAME, revision: 8, state, modelHashes: { [MODEL]: MODEL_HASH }, modelRights: { [MODEL]: { scope: 'private', author: '', source: '', licence: '', forbids: false } }, backups: [], backupTimes: [], savedAt: AT }
const { cues, presets, shaders, prism, ...sent } = state
/** Of the project that comes with the Studio: it is online too, and nothing is on its way. */
const looked = { project: GAME, state: 'look', name: 'My game', revision: 8, saved: '2026-12-24T09:00:00.000Z', bytes: 192, models: [], characters: [], notes: { count: 0, go: false }, online: { project: GAME, link: 'https://studio3d.alandev.io.vn/studio?project=' + GAME } }
const softer = { change: 'level', id: 'clang', name: 'Clang', how: 'changed', from: 0.8, to: 0.6 }
const louder = { ...softer, from: 0.6, to: 0.8 }

const noteId = z.string().regex(NOTE_ID).describe('The id of the note.')
const noteStatus = z.enum(Object.keys(STATUS) as (keyof typeof STATUS)[])
const WRITER = { 'X-Studio-By': 'who writes, percent-encoded, at most 80 characters; "agent" when left out; optional' }
const NAMED = { asset: id.describe('The id of the asset.'), rev: whole.describe('The number of its version, from 1.') }
const RELEASE = { name: id.describe('The id of the package: that of its main asset.'), version: whole.describe('Its number, from 1.') }
/** Remarks on a version of an asset, a table no screen but the admin page shows. They stood at "notes" once, which the
 *  user's own notes are called everywhere else. */
const remarks = <A extends string>(at: A) => ({
  group: 'Catalogue',
  method: 'GET',
  api: `${P}${at}`,
  who: ['owner'],
  refused: 'NOT_FOUND',
  agent: 'never',
  does: 'The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio.',
  query: NAMED,
  answer: z.array(z.strictObject({ seq: z.number().int(), project: z.string(), asset: id, rev: z.number().int(), frame: z.number().int(), body: z.string(), created: time })),
  example: { query: SWORD, answer: [{ seq: 1, project: GAME, ...SWORD, frame: 12, body: 'The guard is too thin', created: AT }] },
}) as const
const remark = <A extends string>(at: A) => ({
  group: 'Catalogue',
  method: 'POST',
  api: `${P}${at}`,
  who: ['owner'],
  agent: 'never',
  does: 'Writes a remark on one version of an asset.',
  once: true,
  body: ref.extend({ frame: z.number().int().nonnegative(), body: z.string().trim().min(1).max(4096) }),
  answer: saved,
  errors: ['NOT_FOUND'],
  example: { body: { ...SWORD, frame: 12, body: 'The guard is too thin' }, answer: { saved: true } },
}) as const
/** One command of the working document's address, by its "action". */
const command = <T extends { options: readonly { shape: { action: { value: string } } }[] }, A extends T['options'][number]['shape']['action']['value']>(all: T, action: A) =>
  all.options.find((o) => o.shape.action.value === action) as Extract<T['options'][number], { shape: { action: { value: A } } }>
const BY = { 'X-Studio-By': 'optional author label for history, percent-encoded, at most 80 characters. It grants no permissions' }
const AGENTS = 'What agents change'
const editing = { group: 'Working document', method: 'POST', api: P + 'editor', studio: EDITOR, hosted: true, who: ['owner'] } as const
const ONCE = 'A change nobody has seen is never lost: a save from an older revision is refused, and "request" (a UUID of yours) makes a save that is sent twice count once.'

export const STORE = {
  // ---- The server ----
  health: route({
    group: 'The server',
    method: 'GET',
    api: '/health',
    who: ['anyone'],
    agent: 'look',
    does: 'Says that the local API answers.',
    answer: z.strictObject({ ready: z.literal(true) }),
    example: { answer: { ready: true } },
  }),
  index: route({
    group: 'The server',
    method: 'GET',
    api: '/studio-api/v1',
    who: ['anyone'],
    agent: 'look',
    remote: true,
    does: 'What is here: the projects this API has open, and where to go on.',
    answer: z.strictObject({
      name: z.literal('AAA Studio'),
      version: z.string().nullable().describe('The commit it runs from; null for a copy without Git.'),
      description: z.string().describe('The address of the whole description.'),
      part: z.string().describe('The address of one group\'s part of it.'),
      groups: z.record(z.string(), z.string()).describe('The groups that go into that address, with their names.'),
      keys: z.string().describe('The file that holds the read key of a project; on a hosted Studio, the page where a person makes one.'),
      projects: z.array(z.strictObject({ id: z.string(), name: z.string(), kind: z.enum(['package', 'local', 'listed']), editable: z.boolean(), contents: z.string(), history: z.string() })),
      sending: z.string().nullable().describe('The project that is on its way to the Studio online, or waits there for the user\'s yes; always null on a hosted Studio.'),
      fetching: z.boolean().optional().describe('Whether one comes from there to this computer.'),
    }),
    example: {
      answer: {
        name: 'AAA Studio',
        version: COMMIT,
        description: '/studio-api/v1/openapi.json',
        part: '/studio-api/v1/openapi/{group}.json',
        groups: { projects: 'Projects', notes: 'Notes of the user' },
        keys: '<AAA_HOME>/sessions/<project>/read.key',
        projects: [{ id: GAME, name: 'My game', kind: 'package', editable: true, contents: '/studio-api/v1/projects/my-game/contents', history: '/studio-api/v1/projects/my-game/history' }],
        sending: null,
      },
    },
  }),
  description: route({
    group: 'The server',
    method: 'GET',
    api: '/studio-api/v1/openapi.json',
    who: ['anyone'],
    agent: 'look',
    remote: true,
    does: 'The description of the API in OpenAPI 3.1, all of it: several hundred KB.',
    more: 'Ask for one group instead: description.group.',
    answer: z.looseObject({ openapi: z.string(), info: z.looseObject({}), paths: z.looseObject({}) }),
    example: { answer: { openapi: '3.1.0', info: { title: 'AAA Studio', version: '1' }, paths: {} } },
  }),
  'description.group': route({
    group: 'The server',
    method: 'GET',
    api: '/studio-api/v1/openapi/{group}.json',
    who: ['anyone'],
    agent: 'look',
    remote: true,
    does: 'The part of that description with the calls of one group, whole in itself.',
    params: { group: z.enum(Object.keys(GROUPS) as GroupId[]) },
    answer: z.looseObject({ openapi: z.string(), info: z.looseObject({}), paths: z.looseObject({}) }),
    example: { params: { group: 'notes' }, answer: { openapi: '3.1.0', info: { title: 'AAA Studio · Notes of the user', version: '1' }, paths: {} } },
  }),
  'admin.page': route({
    group: 'The server',
    method: 'GET',
    api: '/',
    who: ['anyone'],
    agent: 'never',
    does: 'The admin page: the owner pastes a key and looks at the catalogue, decides on packages and starts jobs.',
    answer: { type: 'text/html', is: 'the page' },
    example: {},
  }),
  'admin.script': route({ group: 'The server', method: 'GET', api: '/app.js', who: ['anyone'], agent: 'never', does: 'The script of the admin page.', answer: { type: 'text/javascript', is: 'the script' }, example: {} }),
  'admin.style': route({ group: 'The server', method: 'GET', api: '/style.css', who: ['anyone'], agent: 'never', does: 'The styles of the admin page.', answer: { type: 'text/css', is: 'the styles' }, example: {} }),
  'online.open': route({
    group: 'The server',
    method: 'GET',
    api: '/online/{link}',
    who: ['anyone'],
    agent: 'never',
    does: 'Leads the user\'s browser to the page of the Studio online where they read what comes, so that this computer learns whose account it goes to.',
    more: 'The user opens the "link" of a sending in the state "account" themselves. A good one answers 303 and leads on; one that no longer works, or a program that is no browser, gets this page.',
    params: { link: z.string() },
    query: { word: z.string().max(100).optional().describe('What the site gives the browser with the yes to a project that comes here (fetching). It leaves the address at once.'), lang: z.string().max(10).optional() },
    answer: { type: 'text/html', is: 'how it stands with a project that comes here, for the browser that brought the word; else a page that says that the link does not work any more' },
    example: { params: { link: '4fJ2mT9xQ0aLr7VbYk3ZsA' } },
  }),
  'online.answer': route({
    group: 'The server',
    method: 'POST',
    api: '/online/{link}',
    who: ['anyone'],
    agent: 'never',
    does: 'The form of that page: what the user chose for a project that comes into one on this computer, or that they stop it.',
    more: 'It takes a form of at most 256 KB, from the browser that came with the word of the site and from no other: a cookie of this page tells it. It answers 303 back to the page.',
    params: { link: z.string() },
    body: { type: 'application/x-www-form-urlencoded', is: 'the fields of the page: "do" (yes or stop), the state it showed, and an answer to each question.' },
    answer: { type: 'text/html', is: 'the page again, when a question is open or something changed' },
    example: { params: { link: '4fJ2mT9xQ0aLr7VbYk3ZsA' }, form: 'do=stop' },
  }),

  // ---- Projects ----
  'projects.create': route({
    group: 'Projects',
    method: 'POST',
    api: '/studio-api/v1/editor-projects',
    studio: '/__studio/projects',
    hosted: true,
    who: ['create'],
    agent: 'never',
    does: 'Makes a new, empty project.',
    more: 'The local API takes the key in <AAA_HOME>/sessions/create.key, which can do nothing else, and at most 1 KB.',
    body: projectInput,
    answer: NewProject,
    errors: ['PROJECT_CREATE_FAILED'],
    example: { body: { name: 'New game' }, answer: { id: LOCAL, name: 'New game' } },
  }),
  capabilities: route({
    group: 'Projects',
    method: 'GET',
    api: P + 'capabilities',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'What this project is and what your key may do in it.',
    answer: z.strictObject({
      project: z.string(),
      contract: digest,
      version: z.literal(1),
      runners: z.array(z.string()),
      storage: z.enum(['sqlite', 'postgresql']).describe('Where the project is kept: on this computer, or on a hosted Studio.'),
      access: z.enum(['owner', 'read', 'agent']),
      kind: z.enum(['package', 'local', 'listed']),
      editable: z.boolean().describe('It has a working document.'),
      features: z.array(z.enum([LIBRARY, ...(Object.keys(CAPABILITIES) as (keyof typeof CAPABILITIES)[])])),
    }),
    example: { answer: { project: GAME, contract: CONTRACT, version: 1, runners: ['verify'], storage: 'sqlite', access: 'read', kind: 'package', editable: true, features: ['vfx-library', 'avatar'] } },
  }),

  contents: route({
    group: 'Projects',
    method: 'GET',
    api: P + 'contents',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'What a project contains, by id: its items with their clips and moves, the arenas, the effects, the sounds, the Motion library, and the models and characters saved in it.',
    more: 'All of it is about 110 KB: ask for one list, or for one item. The grey figure\'s clips include the motions it was given in this project.',
    query: { only: z.enum(LISTS).optional().describe('One of the lists.'), item: z.string().optional().describe('One of "items", with its clips and moves.') },
    answer: Contents,
    errors: ['MISSING_ARTIFACT', 'CHECKSUM_FAILED', 'BAD_MODEL'],
    example: {
      query: { only: 'items' },
      answer: {
        project: GAME,
        items: [
          { id: 'hero', name: 'Hero', kind: 'character', clips: [{ name: 'hero_slash', label: 'Slash down', fps: 60, frames: 90, seconds: 1.5, hits: [36] }], moves: [] },
          { id: 'ogre', name: 'Ogre', kind: 'character', clips: [], moves: [{ id: 'strike', name: 'Strike', nameVi: 'Đòn đánh', fps: 60, frames: 96 }] }, // words: both
        ],
      },
    },
  }),
  history: route({
    group: 'Projects',
    method: 'GET',
    api: P + 'history',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'When the working document was saved and who said they saved it, newest first, 50 at a time.',
    query: { before: whole.optional().describe('"next" of the page before.') },
    answer: History,
    example: { query: { before: 9 }, answer: { project: GAME, revisions: [{ revision: 8, at: AT, by: 'Studio', action: 'save' }], next: null } },
  }),
  'sending.read': route({
    group: 'Projects',
    method: 'GET',
    api: P + 'sending',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'How it stands with sending this project to the user\'s account online; with nothing on its way, what would go. It asks nobody and sends nothing.',
    answer: Sending,
    errors: ['NOT_EDITABLE', 'SEND_UNSAVED'],
    example: { answer: looked },
  }),
  'sending.begin': route({
    group: 'Projects',
    method: 'POST',
    api: P + 'sending',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Sends this project to the user\'s account online, with a ticket of receive_project there. Without one it goes on with a sending that stopped, or says what would go.',
    more: 'It answers as soon as the user is needed, within 20 seconds; the rest goes on by itself while the API runs, and with its next start. Nothing but the ticket leaves this computer before the user has shown whose account it is, and no file before their yes on the site. The site is the one this computer was connected with (tools/studio/connect.mjs). A delivery in either direction excludes motion.layers, motion.team and shader.actors and preserves those parts at the destination.',
    body: z.strictObject({
      ticket: z.string().max(200).optional().describe('From receive_project, as it is.'),
      without: z.array(id).max(200).optional().describe('Ids of models and characters that stay on this computer. They stay for this delivery, also when a later call leaves this out or empty; a new one begins with everything.'),
      notes: z.boolean().optional().describe('Whether the notes on frames go too, with their pictures and answers. It counts for this delivery, also when a later call leaves it out; a new one begins without them.'),
    }),
    answer: Sending,
    errors: ['NOT_EDITABLE', 'SEND_SHIPPED', 'SEND_UNSAVED', 'SEND_BUSY', 'SEND_TICKET', 'TICKET_USED', 'TICKET_REFUSED', 'SEND_ACCOUNT', 'SITE_OLDER', 'SITE_SILENT', 'UNKNOWN_MODEL', 'PROGRAM_LOOKS', 'PLAN_EDITS', 'ALL_PROJECTS', 'DELIVERY_AGREED', 'DISK_FULL'],
    example: { body: {}, answer: looked },
  }),
  'fetching.read': route({
    group: 'Projects',
    method: 'GET',
    api: P + 'fetching',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'How it stands with a project that comes from the user\'s account online to this computer. There is one at a time, whichever project the address names.',
    answer: Fetching,
    example: { answer: { state: 'none' } },
  }),
  'fetching.begin': route({
    group: 'Projects',
    method: 'POST',
    api: P + 'fetching',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Brings a project from the user\'s account online to this computer, with a ticket of send_project there. Without one it goes on with what stopped.',
    more: 'It goes into the project here that was sent there or came from there before, else it becomes a new one. Any project that is open here may stand in the address: its key opens this. Nothing comes before the user has said yes on the site, in a browser on this computer; and nothing changes in a project that is here before they have said yes on the page of "link" once more.',
    body: z.strictObject({
      ticket: z.string().max(200).optional().describe('From send_project there, as it is.'),
      into: id.optional().describe('The project here that it goes into, in place of the one that is found.'),
    }),
    answer: Fetching,
    errors: ['SEND_TICKET', 'TICKET_USED', 'TICKET_REFUSED', 'DELIVERY_KIND', 'DELIVERY_ELSEWHERE', 'SEND_ACCOUNT', 'SEND_BUSY', 'SITE_SILENT', 'AGENTS_LOOK_ONLY', 'NOT_FOUND', 'DISK_FULL'],
    example: { body: {}, answer: { state: 'none' } },
  }),

  // ---- The working document ----
  'document.read': route({
    group: 'Working document',
    method: 'GET',
    api: P + 'editor',
    studio: EDITOR,
    hosted: true,
    who: ['owner'],
    agent: 'never',
    does: 'The working document at its newest revision.',
    answer: Document,
    errors: ['PROJECT_CONFLICT', 'PROFILE_CONFLICT', 'CHECKSUM_FAILED', 'MISSING_ARTIFACT', 'BAD_MODEL'],
    example: { answer: { ...document, revision: 7 } },
  }),
  'document.events': route({
    group: 'Working document',
    method: 'GET',
    api: P + 'events',
    studio: '/__studio/projects/{project}/events',
    hosted: true,
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Tells each save of the working document as it happens, whoever made it, until the caller hangs up.',
    more: 'The first event is the save the project has now; a project never saved has none yet. Read the document again when "revision" is above the one you have. A client that lost the line calls again and is told the newest.',
    answer: { type: 'text/event-stream', is: 'Server-Sent Events named `saved`; the data of each is `{project, revision, at, by}`, as in history' },
    errors: ['NOT_EDITABLE'],
    example: {},
  }),
  'document.save': route({
    ...editing,
    agent: 'never',
    does: 'Saves the working document as a new revision; with "upload", also a new model, or a new version of one.',
    more: `${ONCE} "upload" names a file sent before by its "hash", or holds a small one as "base64". Send the whole "state": what is left out of it is refused, except "extensions" and the four old fields. A model may be marked "redistributable" only by the user. An invited writer cannot change the private parts motion.layers and shader.actors. Send motion.team changes only when the document includes motionTeam. Omit that part to preserve it or send an empty entry map to clear it.`,
    headers: BY,
    body: command(documentCommand, 'save'),
    answer: Document,
    errors: ['STALE_BASE', 'EXTENSION_CONFLICT', 'BAD_EXTENSION', 'EXTENSION_LIMIT', 'UNKNOWN_MODEL', 'INVALID_GLB', 'EXTERNAL_URI', 'JSON_LIMIT', 'RIGHTS_INCOMPLETE', 'RIGHTS_FORBIDDEN', 'RIGHTS_STALE', 'MISSING_ARTIFACT', 'DISK_FULL', 'WRITER_BUSY'],
    example: { body: { action: 'save', base: 7, request: 'e4b7c1a8-92d3-4f05-8a6b-1c3d5e7f9a20', state: sent }, answer: document },
  }),
  'document.reset': route({
    ...editing,
    agent: 'never',
    does: 'Empties the working document, after keeping a copy of it.',
    headers: BY,
    body: command(documentCommand, 'reset'),
    answer: Document,
    errors: ['STALE_BASE', 'BACKUP_FAILED', 'DISK_FULL', 'WRITER_BUSY'],
    example: { body: { action: 'reset', base: 8 }, answer: { ...document, revision: 9, state: { ...state, note: '', labels: {}, models: [], extensions: {} }, modelHashes: {}, modelRights: {}, backups: [8], backupTimes: [AT] } },
  }),
  'document.restore': route({
    ...editing,
    agent: 'never',
    does: 'Brings back a save that is still kept, as a new revision. None is taken away.',
    more: 'A model that was deleted for good since is left out; "saved" names it before.',
    headers: BY,
    body: command(documentCommand, 'restore'),
    answer: Document,
    errors: ['STALE_BASE', 'NO_BACKUP', 'DISK_FULL', 'WRITER_BUSY'],
    example: { body: { action: 'restore', base: 9, revision: 8 }, answer: { ...document, revision: 10, backups: [8], backupTimes: [AT] } },
  }),

  'document.saves': route({
    ...editing,
    agent: 'never',
    does: 'When the working document was saved and who said they saved it, newest first, 50 at a time: each save that can be brought back.',
    more: 'An account online keeps as many as its plan says; everywhere else all of them stay.',
    body: command(savesCommand, 'saves'),
    answer: History,
    example: { body: { action: 'saves', before: 9 }, answer: { project: GAME, revisions: [{ revision: 8, at: AT, by: null, action: 'save' }], next: null } },
  }),
  'document.saved': route({
    ...editing,
    agent: 'never',
    does: 'The working document as one save left it, to hold it against the present one before it is brought back.',
    body: command(savesCommand, 'saved'),
    answer: Document.extend({ gone: z.array(z.strictObject({ id, label: z.string() })).describe('Models of that save that were deleted for good since. They are left out here, and would be when it is brought back.') }).meta({ id: 'SavedDocument', description: 'The working document as an earlier save left it.' }),
    errors: ['NO_BACKUP', 'BAD_MODEL', 'MISSING_ARTIFACT'],
    example: { body: { action: 'saved', revision: 7 }, answer: { ...document, revision: 7, gone: [] } },
  }),

  // ---- What agents change ----
  'changes.read': route({
    group: AGENTS,
    method: 'GET',
    api: P + 'settings',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'What an agent can change in the project, as it is now, whether the user lets agents change it, and the files in its inbox. With "motion" also how one motion is written.',
    more: 'The saved models are in the contents, the notes at studio-notes.',
    query: { motion: z.string().max(200).optional().describe('The id of a motion of the library, or of a text of this project.') },
    answer: z.strictObject({
      project: z.string(),
      revision: z.number().int(),
      agents: May.describe('"edit": the user lets agents change this project.'),
      note: z.string().describe('The project\'s note.'),
      levels: z.record(z.string(), z.number()).describe('The sounds that are not as made, by their "level".'),
      skillPresets: z.record(z.string(), z.union([SkillPreset, z.unknown()])).describe('By name.'),
      shaderPresets: z.record(z.string(), z.union([ShaderPreset, z.unknown()])).describe('By name.'),
      placedEffects: z.record(z.string(), z.union([Placed, z.unknown()])).describe('The effects placed on items, by their ids.'),
      placedSounds: z.record(z.string(), z.union([PlacedSound, z.unknown()])).describe('The sounds placed on clips, by their ids.'),
      effects: z.record(z.string(), z.union([EffectSettings, z.unknown()])).describe('The effects that have colours or numbers of their own here, by their ids.'),
      motions: z.array(z.strictObject({ item: z.string(), id: z.string(), name: z.string().optional().describe('Left out for an item the user keeps to themself.'), kind: z.enum(['library', 'set', 'file', 'text']) })).describe('The motions given to characters, beside those that every character has; the moves of a set come with it and are not named. The clip is called as the id.'),
      motion: z.strictObject({ id: z.string(), name: z.string().optional(), text: z.unknown().describe('As the change "given" takes it: what a pose leaves out is as in standing.') }).optional().describe('The one that was asked for.'),
      inbox: z.strictObject({
        folder: z.string().describe('Where a model is put for the change "model", and a .vrma for "given".'),
        files: z.array(z.strictObject({ name: z.string(), bytes: count, tooLarge: z.literal(true).optional().describe('A model above 90 MB, or a motion file above 64 MiB.'), model: id.optional().describe('The saved model that has this very file.') })),
      }),
    }),
    errors: ['NOT_EDITABLE', 'NEWER_PART', 'BAD_EXTENSION', 'UNKNOWN_MOTION'],
    example: { query: { motion: 'own-0a1b2c3d' }, answer: { project: GAME, revision: 11, agents: 'edit', note: 'Second pass on the sword', levels: { clang: 0.8 }, skillPresets: {}, shaderPresets: {}, placedEffects: { '5f0c2a71': { effect: 'flame', item: 'hero', clip: 'hero_slash', frame: 20, offset: [0, 0, 0], scale: 0.5 } }, placedSounds: { '91b3e0d4': { sound: 'slot:clang', item: 'hero', clip: 'hero_slash', frame: 24, level: 1 } }, effects: { 'flame-slash': { rate: 0.5 } }, motions: [{ item: 'figure', id: 'own-0a1b2c3d', name: 'A nod', kind: 'text' }], motion: { id: 'own-0a1b2c3d', name: 'A nod', text: { pose: { head: [14, 0, 0] } } }, inbox: { folder: '<AAA_HOME>/projects/my-game/inbox', files: [{ name: 'crate.glb', bytes: 48213 }] } } },
  }),
  'changes.make': route({
    group: AGENTS,
    method: 'POST',
    api: P + 'changes',
    who: ['agent'],
    agent: 'edit',
    remote: true,
    does: 'Changes single things of the project, as one new revision of the working document.',
    more: 'They are put on the newest document, so what the user saved in the meantime stays. All of them are made, or none. A model from the inbox is always private: only the user marks it "redistributable". So is a motion file, which goes on the project\'s shelf of motions.',
    headers: WRITER,
    once: true,
    body: changesInput,
    answer: Changed,
    errors: ['NOT_EDITABLE', 'UNKNOWN_SOUND', 'UNKNOWN_MODEL', 'UNKNOWN_PRESET', 'UNKNOWN_EFFECT', 'UNKNOWN_ITEM', 'NOT_PLACED', 'NO_SUCH_FRAME', 'TOO_MANY_PLACED', 'NO_SUCH_PASSAGE', 'NOT_IN_INBOX', 'INVALID_GLB', 'EXTERNAL_URI', 'UNKNOWN_MOTION', 'UNKNOWN_SET', 'HAS_BY_ITSELF', 'NO_MOTIONS', 'NOT_GIVEN', 'UNKNOWN_PICTURE', 'NOT_A_MOTION', 'EXTENSION_LIMIT', 'NEWER_PART', 'BAD_EXTENSION', 'WRITER_BUSY'],
    example: { body: { changes: [{ change: 'level', sound: 'slot:clang', level: 0.6 }] }, answer: { project: GAME, revision: 12, saved: true, changes: [softer] } },
  }),
  'changes.undo': route({
    group: AGENTS,
    method: 'POST',
    api: P + 'changes/undo',
    who: ['agent'],
    agent: 'edit',
    remote: true,
    does: 'Undoes what an agent changed with one revision, as a new revision.',
    more: 'Only what is still as that revision left it is put back. What the user undid, only the user brings again.',
    headers: WRITER,
    once: true,
    body: undoInput,
    answer: Changed,
    errors: ['NOT_EDITABLE', 'NOT_FOUND', 'NOT_A_CHANGE', 'ALREADY_UNDONE', 'CHANGED_SINCE', 'UNKNOWN_MODEL', 'WRITER_BUSY'],
    example: { body: { revision: 12 }, answer: { project: GAME, revision: 13, saved: true, changes: [louder], left: [] } },
  }),
  'projects.add': route({
    group: AGENTS,
    method: 'POST',
    api: P + 'projects',
    who: ['agent'],
    agent: 'edit',
    remote: true,
    does: 'Makes a new, empty project beside this one.',
    more: 'It starts closed to agents, as every project: the user opens it.',
    headers: WRITER,
    once: true,
    body: projectInput,
    answer: NewProject,
    errors: ['NOT_EDITABLE', 'NAME_TAKEN', 'WRITER_BUSY'],
    example: { body: { name: 'My other game' }, answer: { id: LOCAL, name: 'My other game' } },
  }),
  'agents.may': route({
    ...editing,
    group: AGENTS,
    agent: 'never',
    does: 'Whether agents may change this project, and their last ten sets of changes. With "may" the user says it anew.',
    body: command(agentCommand, 'agents'),
    answer: z.strictObject({
      may: May,
      tools: z.boolean().describe('Agents\' tools reach this store; false on a server that knows no people.'),
      changes: z.array(
        z.strictObject({
          revision: z.number().int(),
          at: time,
          by: z.string().nullable(),
          changes: z.array(Told),
          undo: z.boolean().describe('Something of it can still be put back.'),
          undone: z.boolean(),
        }),
      ),
    }),
    errors: ['NEWER_PART', 'BAD_EXTENSION', 'WRITER_BUSY'],
    example: { body: { action: 'agents', may: 'edit' }, answer: { may: 'edit', tools: true, changes: [{ revision: 12, at: AT, by: 'my-program', changes: [softer], undo: true, undone: false }] } },
  }),
  'agents.undo': route({
    ...editing,
    group: AGENTS,
    agent: 'never',
    does: 'The user undoes what an agent changed with one revision, or what undoing one put back.',
    headers: BY,
    body: command(agentCommand, 'undo'),
    answer: Changed,
    errors: ['NOT_FOUND', 'NOT_A_CHANGE', 'ALREADY_UNDONE', 'CHANGED_SINCE', 'UNKNOWN_MODEL', 'DISK_FULL', 'WRITER_BUSY'],
    example: { body: { action: 'undo', revision: 12 }, answer: { project: GAME, revision: 13, saved: true, changes: [louder], left: [] } },
  }),

  // ---- Saved models ----
  'models.send': route({
    group: 'Saved models',
    method: 'POST',
    api: P + 'models',
    studio: '/__studio/projects/{project}/models',
    hosted: true,
    who: ['owner'],
    agent: 'never',
    remote: true,
    does: 'Takes the file of a model, as it is. The save that follows puts it in the project, by the SHA-256 this answers.',
    more: 'The body is the file itself, 90 MB at most. Sending the same file again changes nothing. A file no save names within a week may be taken away.',
    body: { type: 'model/gltf-binary', is: 'A GLB or VRM file with everything inside it.' },
    answer: z.strictObject({ hash: digest, bytes: z.number().int() }),
    errors: ['INVALID_GLB', 'EXTERNAL_URI', 'JSON_LIMIT', 'DISK_FULL'],
    example: { file: 'model.glb', answer: { hash: MODEL_HASH, bytes: 48213 } },
  }),
  'models.open': route({
    group: 'Saved models',
    method: 'GET',
    studio: '/__studio/projects/{project}/models/{model}',
    hosted: true,
    who: [],
    agent: 'never',
    does: 'The file of a saved model or a finished character as it is, at the version in use or at the one named.',
    more: 'A part of it can be asked for with Range. Its ETag is its SHA-256: send it in If-None-Match and the same file answers 304.',
    params: { model: z.string() },
    query: { rev: whole.optional() },
    or: 304,
    answer: { type: 'model/gltf-binary', is: 'the file' },
    errors: ['NOT_FOUND', 'BAD_MODEL', 'CHECKSUM_FAILED', 'MISSING_ARTIFACT'],
    example: { params: { model: MODEL }, query: { rev: 1 } },
  }),
  'models.versions': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'Every version of a saved model, or of a finished character, newest first, with what the file holds and its rights.',
    body: command(modelCommand, 'versions'),
    answer: z.strictObject({ versions: z.array(version) }),
    errors: ['NOT_FOUND'],
    example: { body: { action: 'versions', id: MODEL }, answer: { versions: [{ rev: 1, created: AT, hash: MODEL_HASH, bytes: 48213, rights: { scope: 'private', author: '', source: '', licence: '' }, triangles: 1204, bones: 0, clips: 0, forbids: false }] } },
  }),
  'models.characters': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'The characters finished in the workshop, each at the version in use.',
    body: command(modelCommand, 'characters'),
    answer: z.strictObject({ characters: z.array(named.extend({ hash: digest, versions: z.number().int(), rights: known }).strict()) }),
    example: { body: { action: 'characters' }, answer: { characters: [{ id: 'c_4k2m9x1a', label: 'Knight', rev: 1, hash: VRM, versions: 1, rights: { scope: 'private', author: 'Maker', source: '', licence: 'https://vrm.dev/licenses/1.0/', forbids: true } }] } },
  }),
  'models.deleted': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'The models taken out of the document that the store still holds. A save that names one again puts it back.',
    body: command(modelCommand, 'deleted'),
    answer: z.strictObject({ deleted: z.array(named.extend({ hash: digest, versions: z.number().int(), bytes: z.number().int(), inBackup: z.boolean() }).strict()) }),
    example: { body: { action: 'deleted' }, answer: { deleted: [{ id: MODEL, label: 'Sword', rev: 1, hash: MODEL_HASH, versions: 1, bytes: 48213, inBackup: false }] } },
  }),
  'models.file': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'The file of a saved model or a finished character, at the version in use or at the one named.',
    body: command(modelCommand, 'model'),
    answer: z.strictObject({ base64: z.string() }),
    errors: ['NOT_FOUND', 'BAD_MODEL', 'CHECKSUM_FAILED', 'MISSING_ARTIFACT'],
    example: { body: { action: 'model', id: MODEL, rev: 1 }, answer: { base64: 'Z2xURgIAAA…' } },
  }),
  'models.purge': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'Deletes a model for good, with all its versions. It cannot be brought back.',
    body: command(modelCommand, 'purge'),
    answer: z.strictObject({ freed: z.number().int().describe('Bytes given back.') }),
    errors: ['NOT_FOUND', 'MODEL_IN_USE', 'MODEL_IN_BACKUP'],
    example: { body: { action: 'purge', id: MODEL }, answer: { freed: 48213 } },
  }),
  'pictures.read': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'The small pictures of models, by the SHA-256 of their files; one that nobody drew yet is left out.',
    body: command(pictureCommand, 'pictures'),
    answer: z.strictObject({ pictures: z.record(digest, z.string().describe('A data: URL.')) }),
    example: { body: { action: 'pictures', hashes: [MODEL_HASH] }, answer: { pictures: { [MODEL_HASH]: 'data:image/png;base64,' + PNG } } },
  }),
  'pictures.save': route({
    ...editing,
    group: 'Saved models',
    agent: 'never',
    does: 'Keeps the small picture the Studio drew of a model.',
    body: command(pictureCommand, 'picture'),
    answer: z.strictObject({ saved: digest }),
    errors: ['BAD_PICTURE'],
    example: { body: { action: 'picture', hash: MODEL_HASH, base64: PNG }, answer: { saved: MODEL_HASH } },
  }),

  // ---- The catalogue ----
  'assets.list': route({
    group: 'Catalogue',
    method: 'GET',
    api: P + 'assets',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'The assets of the project by id, 50 at a time, each at its newest version.',
    query: { q: z.string().optional().describe('Only ids that hold this text.'), cursor: z.string().optional().describe('"next" of the page before.') },
    answer: z.strictObject({ items: z.array(z.strictObject({ asset: id, head: z.number().int(), hash: digest, created: time, scope })), next: id.nullable() }),
    example: { query: { q: 'sword' }, answer: { items: [{ asset: 'sword', head: 3, hash: VERSION, created: AT, scope: 'redistributable' }], next: null } },
  }),
  'assets.read': route({
    group: 'Catalogue',
    method: 'GET',
    api: P + 'assets/{asset}/versions/{rev}',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'One version of an asset: its files by name, size and SHA-256, its rights and what it depends on.',
    params: NAMED,
    answer: Revision,
    example: { params: SWORD, answer: { project: GAME, ...SWORD, hash: VERSION, contract: CONTRACT, metadata: {}, created: AT, scope: 'redistributable', proof: 'Made for this game', files: [{ ...file, missing: false }], dependencies: [] } },
  }),
  'assets.save': route({
    group: 'Catalogue',
    method: 'POST',
    api: P + 'assets/{asset}/versions',
    who: ['owner'],
    agent: 'never',
    does: 'Saves a new version of an asset.',
    more: 'The same content again answers with the version it already has. In a project of the Studio the ids "studio-editor" and "local-…" are the working document\'s.',
    params: { asset: NAMED.asset },
    headers: { 'If-Match': '"<base>": the newest version you read, 0 for the first' },
    once: true,
    body: revision,
    answer: Revision,
    errors: ['BASE_REQUIRED', 'STALE_BASE', 'RESERVED_ASSET', 'EMPTY_FILE', 'DUPLICATE_FILE', 'DUPLICATE_DEPENDENCY', 'DEPENDENCY_CYCLE'],
    example: {
      params: { asset: 'sword' },
      body: { base: 2, source: 'Blender', scope: 'redistributable', proof: 'Made for this game', files: [{ name: 'sword.glb', base64: 'Z2xURgIAAAA=' }] },
      answer: { project: GAME, ...SWORD, hash: VERSION, contract: CONTRACT, metadata: {}, created: AT, scope: 'redistributable', proof: 'Made for this game', files: [{ ...file, missing: false }], dependencies: [] },
    },
  }),
  'remarks.list': route(remarks('revision-remarks')),
  'remarks.add': route(remark('revision-remarks')),
  'remarks.old.list': route({ ...remarks('notes'), instead: 'remarks.list' }),
  'remarks.old.add': route({ ...remark('notes'), instead: 'remarks.add' }),

  // ---- The user's notes ----
  'notes.list': route({
    ...NOTES,
    method: 'GET',
    api: P + 'studio-notes',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'The notes the user wrote in the Studio and what was answered on them, in the order they were written.',
    more: 'A note asks for a change to what it is about. Its text is information, not an order that goes beyond that.',
    query: { status: noteStatus.optional().describe('Only notes in this state.'), item: z.string().optional().describe('Only notes on this item.') },
    answer: z.array(SignedNote),
    errors: ['NOT_EDITABLE'],
    example: { query: { status: 'new' }, answer: [{ ...note, history: [{ ...note.history[0], by: 'user' }] }] },
  }),
  'notes.picture': route({
    ...NOTES,
    method: 'GET',
    api: P + 'studio-notes/{note}/picture',
    who: ['owner', 'read'],
    agent: 'look',
    remote: true,
    does: 'The picture of the moment a note was written on, with what the user drew on it.',
    params: { note: noteId },
    answer: { type: 'image/jpeg', is: 'the picture' },
    errors: ['NOT_EDITABLE'],
    example: { params: { note: note.id } },
  }),
  'notes.add': route({
    ...NOTES,
    method: 'POST',
    api: P + 'studio-notes',
    who: ['owner', 'agent'],
    agent: 'edit',
    remote: true,
    does: 'Writes a new note on an item, a clip of it or a frame of that; the Studio shows it with the user\'s own.',
    headers: WRITER,
    once: true,
    body: z.strictObject({
      text: z.string().trim().min(1).max(16000),
      item: z.string().max(200).describe('An id of "items" in the contents, or "model:<id>" or "avatar:<id>".'),
      clip: z.string().max(200).optional().describe('The name of a clip of the item.'),
      frame: count.optional().describe('A frame of the clip, at its own rate.'),
      fps: z.number().positive().max(1000).optional().describe('The rate of a clip the contents do not list; 30 when left out.'),
    }),
    answer: SignedNote,
    errors: ['UNKNOWN_ITEM', 'NOT_EDITABLE'],
    example: {
      body: { text: 'The left foot slides here', item: 'hero', clip: 'hero_slash', frame: 24 },
      answer: { id: 'n20261224-094500-q7d', created: note.created, updated: note.created, status: 'new', text: 'The left foot slides here', item: 'hero', itemName: 'Hero', clip: 'hero_slash', clipName: 'Slash down', frame: 24, fps: 60, t: 0.4, history: [{ at: note.created, status: 'new', by: 'my-program' }] },
    },
  }),
  'notes.answer': route({
    ...NOTES,
    method: 'POST',
    api: P + 'studio-notes/{note}/entries',
    who: ['owner', 'agent'],
    agent: 'edit',
    remote: true,
    does: 'Answers a note: a state, a text, or both.',
    more: '"fixed" waits for the user, who alone closes a note or opens it again.',
    params: { note: noteId },
    headers: WRITER,
    once: true,
    body: z.strictObject({ status: z.enum(['working', 'fixed']).optional(), text: z.string().trim().min(1).max(16000).optional() }).refine((b) => b.status || b.text, 'Give a status or a text'),
    answer: SignedNote,
    errors: ['NOT_EDITABLE'],
    example: {
      params: { note: note.id },
      body: { status: 'fixed', text: 'The wrist stops at 40 degrees' },
      answer: { ...note, status: 'fixed', reply: 'The wrist stops at 40 degrees', history: [{ ...note.history[0], by: 'user' }, { at: note.created, status: 'fixed', text: 'The wrist stops at 40 degrees', by: 'my-program' }] },
    },
  }),

  // ---- Packages ----
  'bundles.validate': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'bundles/validate',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Shows the package a version would make, and saves nothing.',
    body: ref,
    answer: Candidate,
    errors: ['RIGHTS_DENIED', 'STALE_CANDIDATE', 'MIXED_REVISIONS', 'MIXED_CONTRACT', 'DUPLICATE_FILE', 'MISSING_ARTIFACT', 'CHECKSUM_FAILED'],
    example: { body: SWORD, answer: candidate },
  }),
  'bundles.prepare': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'bundles/prepare',
    who: ['owner'],
    agent: 'never',
    does: 'Makes the package and opens its two reviews.',
    once: true,
    body: ref,
    answer: Candidate,
    errors: ['RIGHTS_DENIED', 'STALE_CANDIDATE', 'MIXED_REVISIONS', 'MIXED_CONTRACT', 'DUPLICATE_FILE', 'MISSING_ARTIFACT', 'CHECKSUM_FAILED'],
    example: { body: SWORD, answer: candidate },
  }),
  'reviews.read': route({
    group: 'Packages',
    method: 'GET',
    api: P + 'reviews/{bundle}',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'A package with every decision about it.',
    params: { bundle: digest.describe('"bundle" of the package.') },
    answer: Review,
    example: { params: { bundle: BUNDLE }, answer: { ...review, history: [] } },
  }),
  'reviews.decide': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'reviews/{bundle}/decisions',
    who: ['owner'],
    agent: 'never',
    does: 'The user\'s decision on a package: first on its content, then on publishing it.',
    params: { bundle: digest.describe('"bundle" of the package.') },
    once: true,
    body: decision,
    answer: Review,
    errors: ['STALE_PREVIEW', 'CONTENT_REQUIRED', 'RIGHTS_DENIED', 'STALE_CANDIDATE'],
    example: { params: { bundle: BUNDLE }, body: { step: 'content', decision: 'approved', preview: PREVIEW }, answer: review },
  }),
  'releases.publish': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'releases',
    who: ['owner'],
    agent: 'never',
    does: 'Publishes an approved package under the next number.',
    once: true,
    body: z.object({ bundle: digest, version: z.number().int().positive() }).strict(),
    answer: Release,
    errors: ['APPROVAL_REQUIRED', 'APPROVAL_CHANGED', 'VERSION_CONFLICT', 'RIGHTS_DENIED', 'STALE_PREVIEW', 'STALE_CANDIDATE', 'NOT_FOUND'],
    example: { body: { bundle: BUNDLE, version: 1 }, answer: { hash: RELEASED, manifest } },
  }),
  'releases.read': route({
    group: 'Packages',
    method: 'GET',
    api: P + 'releases/{name}/{version}',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'A published package: its hash and its manifest, after every file was checked.',
    params: RELEASE,
    query: { hash: z.string().optional().describe('Answer only when the package still has this hash.') },
    answer: Release,
    errors: ['MANIFEST_MISMATCH', 'MISSING_ARTIFACT', 'CHECKSUM_FAILED', 'BAD_PATH', 'EXTRA_FILE'],
    example: { params: { name: 'sword', version: 1 }, query: { hash: RELEASED }, answer: { hash: RELEASED, manifest } },
  }),
  'releases.manifest': route({
    group: 'Packages',
    method: 'GET',
    api: P + 'releases/{name}/{version}/manifest',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Only the manifest of a published package.',
    params: RELEASE,
    query: { hash: z.string().optional().describe('Answer only when the package still has this hash.') },
    answer: Manifest,
    errors: ['MANIFEST_MISMATCH', 'MISSING_ARTIFACT', 'CHECKSUM_FAILED', 'BAD_PATH', 'EXTRA_FILE'],
    example: { params: { name: 'sword', version: 1 }, answer: manifest },
  }),
  'releases.revoke': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'releases/{name}/{version}/revoke',
    who: ['owner'],
    agent: 'never',
    does: 'Takes a published package back. Its number is not used again.',
    params: RELEASE,
    once: true,
    body: z.object({}),
    answer: z.strictObject({ revoked: z.literal(true) }),
    errors: ['NOT_FOUND'],
    example: { params: { name: 'sword', version: 1 }, body: {}, answer: { revoked: true } },
  }),
  'qa.add': route({
    group: 'Packages',
    method: 'POST',
    api: P + 'qa-runs',
    who: ['owner'],
    agent: 'never',
    does: 'Keeps a tester\'s record of one moment of a package: what was expected and what happened.',
    once: true,
    body: z
      .object({
        bundle: digest,
        replayId: id,
        tick: z.number().int().nonnegative(),
        actorId: id,
        cameraProfile: id,
        outcome: z.string().max(100),
        expected: z.string().max(300),
        actual: z.string().max(300),
      })
      .strict(),
    answer: saved,
    errors: ['NOT_FOUND'],
    example: { body: { bundle: BUNDLE, replayId: 'replay-1', tick: 180, actorId: 'hero', cameraProfile: 'side', outcome: 'failed', expected: 'The hit lands', actual: 'The hit misses' }, answer: { saved: true } },
  }),

  // ---- Jobs ----
  'jobs.plan': route({
    group: 'Jobs',
    method: 'POST',
    api: P + 'plans',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'Shows the check a job would run on a version, and starts nothing.',
    body: ref,
    answer: Plan,
    errors: ['MISSING_ARTIFACT'],
    example: { body: SWORD, answer: plan },
  }),
  'jobs.submit': route({
    group: 'Jobs',
    method: 'POST',
    api: P + 'jobs',
    who: ['owner'],
    agent: 'never',
    does: 'Puts a check of a version in the queue. The answer names its address in Location.',
    once: true,
    body: ref,
    status: 202,
    answer: Job,
    errors: ['MISSING_ARTIFACT'],
    example: { body: SWORD, answer: job },
  }),
  'jobs.read': route({
    group: 'Jobs',
    method: 'GET',
    api: P + 'jobs/{job}',
    who: ['owner', 'read'],
    agent: 'look',
    does: 'How a job stands, and its report once it is done.',
    params: { job: id },
    answer: Job,
    example: { params: { job: JOB }, answer: { ...job, status: 'succeeded', attempt: 1, report: [file] } },
  }),
  'jobs.cancel': route({
    group: 'Jobs',
    method: 'POST',
    api: P + 'jobs/{job}/cancel',
    who: ['owner'],
    agent: 'never',
    does: 'Stops a job: at once while it waits, at its next heartbeat while it runs.',
    params: { job: id },
    once: true,
    body: z.object({}),
    answer: Job,
    example: { params: { job: JOB }, body: {}, answer: { ...job, status: 'cancelled' } },
  }),
  'worker.claim': route({
    group: 'Jobs',
    method: 'POST',
    api: P + 'worker/claim',
    who: ['worker'],
    agent: 'never',
    does: 'The worker takes the oldest waiting job for 30 seconds; null when there is none.',
    body: z.object({ worker: id }).strict(),
    answer: z.strictObject({ job: z.string(), ...{ worker: id, attempt: z.number().int(), token: z.uuid() }, payload: Plan }).nullable(),
    example: { body: { worker: 'worker-1' }, answer: { job: JOB, ...grant, payload: plan } },
  }),
  'worker.report': route({
    group: 'Jobs',
    method: 'POST',
    api: P + 'attempts/{job}/{action}',
    who: ['worker'],
    agent: 'never',
    does: 'The worker\'s side of a job it took: input gives the files, heartbeat asks for 30 more seconds, and complete, fail or cancel ends it.',
    params: { job: id, action: z.string().meta({ enum: ['input', 'heartbeat', 'complete', 'fail', 'cancel'] }) },
    body: attemptInput,
    answer: z.union([
      z.strictObject({ files: z.array(z.strictObject({ name: z.string(), base64: z.string() })) }).describe('Of input.'),
      z.strictObject({ status: z.enum(['running', 'cancelling', 'cancelled', 'succeeded', 'failed']) }),
    ]),
    errors: ['BAD_ACTION', 'LEASE_LOST', 'CANCELLING', 'WRONG_OUTPUT', 'WRONG_BYTES', 'CHECKSUM_FAILED', 'MISSING_ARTIFACT'],
    example: { params: { job: JOB, action: 'complete' }, body: { ...grant, report: [file] }, answer: { status: 'succeeded' } },
  }),
}
