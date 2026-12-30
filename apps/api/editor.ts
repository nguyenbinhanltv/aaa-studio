// The caller selects an authorized project. Keep edits in private, immutable catalog revisions, never in Git or the demo seed.
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { checkTeamEdits, hasTeamEdits } from './team-edits.ts'
import { entriesFit, type Joinable } from '../../packages/project-api/join.ts'
import { digest, ensure, ensureRoom, Fault, fingerprint, hash, id, nameOf, objectOf, type Store, type Tx } from './db.ts'
import { home, peek, withStore } from './local.ts'
import { addRevision, inspect, keeping, register, sealed, type Keep } from './catalog.ts'
import { agentCommand, agents, change, inboxFiles, type Sent, type Work } from './changes.ts'
import { client } from './client.ts'
import { pictureCommand, pictures } from './pictures.ts'
import { pictureOf, standsBeside } from './references.ts'
import { bring, shelve } from './shelving.ts'
import { checkGlb } from './uploads.ts'
import { unreadIn } from './unread.ts'
import { heldCharacter, heldModel, modelAt, modelCommand, modelHash, models, purge, type Documents } from './models.ts'
import { characterRights, checkRights, fileTerms, proofOf, rights, rightsOf, sameRights, termsOf, type Rights } from './rights.ts'

// Default only for callers of the original single-project API: the package whose project.json says "legacy": true
// (registry.ts). Every newer caller names its project.
import { legacyProject } from './packages.ts'
import { STATE } from './registry.ts'
export const demoId = legacyProject() ?? ''
/** The asset whose versions are the working document's. */
const positive = z.number().int().positive()
const short = z.string().trim().min(1).max(120)
const model = z.object({ id, label: short, rev: positive }).strict()
// The working document (docs/architecture/local.md#working-document). The shared part is the note, labels, removed
// catalog items, the view and uploaded models; the revision, backups and permissions are the store's. Each tool's data
// is a part, extensions[id] = { version, data } (apps/studio/project/extensions.ts). The server checks a part's id,
// version and size, of a long one also the size of each entry, never its data, and keeps every part it is sent or already
// holds, so a new tool needs no change here.
const PART_LIMIT = 500000 // a string's length, other data's JSON length
const PARTS = 64
/** The most saved models of a project. */
export const MODELS = 100
const partId = /^[a-z][a-z0-9-]{0,31}(\.[a-z][a-z0-9-]{0,31}){0,3}$/
type Part = { version: number; data: unknown }
type Parts = Record<string, Part>
const measure = (data: unknown) => (typeof data === 'string' ? data.length : JSON.stringify(data).length)
function parts(input: unknown): Parts {
  ensure(input && typeof input === 'object' && !Array.isArray(input), 'BAD_EXTENSION')
  const entries = Object.entries(input)
  ensure(entries.length <= PARTS, 'EXTENSION_LIMIT')
  const out: Parts = {}
  for (const [key, part] of entries) {
    ensure(partId.test(key) && part && typeof part === 'object' && !Array.isArray(part), 'BAD_EXTENSION')
    const { version, data, ...rest } = part as Record<string, unknown>
    ensure(
      Number.isInteger(version) && (version as number) >= 1 && (version as number) <= 1e6 && data !== undefined && !Object.keys(rest).length,
      'BAD_EXTENSION',
    )
    ensure(measure(data) <= PART_LIMIT && entriesFit(key, { version: version as number, data }), 'EXTENSION_LIMIT')
    out[key] = { version: version as number, data }
  }
  return out
}
// Format 1: four tools' data were fields of their own, and they stay the stored form of those parts at version 1. A
// document with no other part is stored byte for byte as before, and older builds still open it. Migrating from format 1
// is reading it: each field becomes its part. Frozen: new tools never add a row.
const LEGACY = { cues: 'cue-levels', presets: 'vfx.presets', shaders: 'shader.presets', prism: 'prism.presets' } as const
type Field = keyof typeof LEGACY
const legacy = {
  cues: z.record(id, z.number().min(0).max(2)),
  presets: z.string().max(500000),
  shaders: z.string().max(500000),
  prism: z.string().max(500000),
}
const defaults = { cues: {}, presets: '', shaders: '', prism: '' }
const shared = {
  note: z.string().max(16000),
  removed: z.array(id).max(1024),
  labels: z.record(id, short),
  view: z.string().max(16000),
  models: z.array(model).max(MODELS),
}
/** workspace.json as stored: format 1's fields in their order, then the other parts (absent when there are none). */
const stored = z
  .object({
    note: shared.note,
    removed: shared.removed,
    labels: shared.labels,
    cues: legacy.cues,
    presets: legacy.presets,
    shaders: legacy.shaders.default(''),
    prism: legacy.prism.default(''),
    view: shared.view,
    models: shared.models,
    extensions: z.unknown().optional(),
  })
  .strict()
/** A save: the shared fields, the parts, and format 1's fields for older clients (each optional). */
const changes = z
  .object({
    ...shared,
    cues: legacy.cues.optional(),
    presets: legacy.presets.optional(),
    shaders: legacy.shaders.optional(),
    prism: legacy.prism.optional(),
    extensions: z.unknown().optional().describe('Every tool\'s part: { "<id>": { "version": 1, "data": … } }. Left out, the parts stay as they are.'),
  })
  .strict()
export type Doc = z.infer<z.ZodObject<typeof shared>> & { extensions: Parts }
function fromStored(json: unknown): Doc {
  const { note, removed, labels, view, models, extensions, ...fields } = stored.parse(json)
  const all: Parts = {}
  for (const [field, part] of Object.entries(LEGACY)) all[part] = { version: 1, data: fields[field as Field] }
  return { note, removed, labels, view, models, extensions: { ...all, ...(extensions === undefined ? {} : parts(extensions)) } }
}
export function toStored(doc: Doc) {
  const rest = { ...doc.extensions }
  const fields: Record<Field, unknown> = { ...defaults }
  for (const [field, id] of Object.entries(LEGACY) as [Field, string][]) {
    const part = rest[id]
    if (part?.version === 1 && legacy[field].safeParse(part.data).success) {
      fields[field] = part.data
      delete rest[id]
    }
  }
  const { note, removed, labels, view, models } = doc
  return {
    note,
    removed,
    labels,
    ...fields,
    view,
    models,
    ...(Object.keys(rest).length ? { extensions: rest } : {}),
  }
}
/** What the API sends: the stored fields (format 1's for older readers) and every part under `extensions`. */
const view = (doc: Doc) => ({ ...toStored(doc), extensions: doc.extensions })
// The same request id on a retry returns the revision it already wrote (the answer was lost, not the save).
const request = z.string().uuid().optional()
export const documentCommand = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('save'),
      base: positive.or(z.literal(0)),
      request,
      state: changes,
      upload: z
        .object({
          label: short,
          hash: digest.optional().describe('Of a file sent before (POST .../models).'),
          base64: z.string().base64().optional().describe('Or the file itself, for a small one.'),
          replace: id.optional(),
        })
        .strict()
        .refine((u) => (u.hash === undefined) !== (u.base64 === undefined), { path: ['base64'], message: 'Give "hash" or "base64"' })
        .optional(),
      // What the document's models, and the workshop's finished characters, may be used for: a record that differs from its version's makes a new version. `hash`
      // is the file it was written for, so that it never lands on one another window has put in since.
      rights: z.array(rights.extend({ id, hash: digest })).max(100).optional(),
    })
    .strict(),
  z.object({ action: z.literal('reset'), base: positive, request }).strict(),
  z.object({ action: z.literal('restore'), base: positive, revision: positive, request }).strict(),
])
const PAGE = 50
/** When the working document was saved and by whom, newest first. */
export async function history(s: Tx, p: string, before?: number) {
  const rows = await s.all(
    "select rev, created, metadata->>'by' by_whom, metadata->>'action' action, metadata->>'changes' changes, metadata->>'undoes' undoes from asset_versions where project=? and asset=? and rev<? order by rev desc limit ?",
    p, STATE, before ?? Number.MAX_SAFE_INTEGER, PAGE + 1,
  )
  const revisions = rows.slice(0, PAGE).map((r) => ({ revision: Number(r.rev), at: Number(r.created), by: (r.by_whom as string) ?? null, action: (r.action as string) ?? null, ...(r.changes && { changes: JSON.parse(String(r.changes)) }), ...(r.undoes && { undoes: Number(r.undoes) }) }))
  return { project: p, revisions, next: rows.length > PAGE ? revisions[PAGE - 1].revision : null }
}
/** What the owner asks of the saves before this one: when they were, 50 at a time, and what one of them held. */
export const savesCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('saves'), before: positive.optional() }).strict(),
  z.object({ action: z.literal('saved'), revision: positive }).strict(),
])
const empty = () => fromStored({ note: '', removed: [], labels: {}, ...defaults, view: '', models: [] })
/** The working document at one of its revisions. */
export const savedAt = async (s: Tx, project: string, rev: number): Promise<Doc> => {
  if (!rev) return empty()
  const entry = await inspect(s, project, STATE, rev)
  ensure(
    entry.scope === 'private' &&
      entry.metadata.editor === true &&
      entry.files[0]?.name === 'workspace.json',
    'PROJECT_CONFLICT',
  )
  return fromStored(JSON.parse((await s.bytes(project, entry.files[0].hash)).toString()))
}
/** The parts a save leaves: the ones it sends or, from a client that sends none, the ones held. Four of them may also come
 *  as format 1's field, because an answer gives them twice, and a client that sends a whole answer back has usually changed
 *  one of the two. So each side is compared with what is held, and the side that was changed is kept: an old client that
 *  knows only the fields, the Studio, which sends only parts, and a program that edits either form all save what they
 *  meant. Refusing whenever the two differ would have broken the first of these. Only when both were changed, to different
 *  values, can nobody tell which was meant: the save is refused. */
function merge(held: Parts, input: z.infer<typeof changes>): Parts {
  const out = input.extensions === undefined ? { ...held } : parts(input.extensions)
  const before = toStored({ ...input, extensions: held }) as Record<Field, unknown>
  for (const [field, id] of Object.entries(LEGACY) as [Field, string][]) {
    const value = input[field]
    if (value === undefined) continue
    const sent = out[id]
    if (sent) {
      if (isDeepStrictEqual(value, before[field])) continue // the field is as it was read: the part says it all
      if (sent.version === 1 && isDeepStrictEqual(value, sent.data)) continue
      ensure(isDeepStrictEqual(sent, held[id]), 'EXTENSION_CONFLICT')
    } else if (isDeepStrictEqual(value, defaults[field])) continue
    out[id] = { version: 1, data: value }
  }
  ensure(Object.keys(out).length <= PARTS, 'EXTENSION_LIMIT')
  return out
}
async function modelFile(s: Tx, project: string, item: z.infer<typeof model>) {
  return s.bytes(project, await modelHash(s, project, item))
}
/** What writes a project's documents and models in a transaction of keeping(); each answers with the new revision's number. */
function writes(t: Tx, keep: Keep, project: string, contract: string) {
  /** The document's next revision, or a version of a model. */
  const put = (asset: string, base: number, name: string, file: Buffer | { hash: string; bytes: number }, r?: Rights, metadata: Record<string, unknown> = {}) =>
    addRevision(t, keep, project, asset, contract, sealed(
      {
        base,
        source: 'local-editor',
        scope: r?.scope ?? 'private',
        proof: r ? proofOf(r) : 'Local workspace only',
        metadata: { editor: true, base, ...(r && { rights: { author: r.author, source: r.source, licence: r.licence } }), ...metadata },
      },
      [Buffer.isBuffer(file) ? { name, data: file } : { name, ...file }],
    ))
  const putDocument = (base: number, state: Doc, metadata: Record<string, unknown>) => {
    const doc = toStored({ ...state, extensions: parts(state.extensions) })
    stored.parse(doc)
    return put(STATE, base, 'workspace.json', Buffer.from(JSON.stringify(doc)), undefined, metadata)
  }
  return { put, putDocument }
}
/** A document as another Studio keeps it. One this Studio does not know the form of is refused. */
export const readDocument = (json: unknown) => fromStored(json)
/** The first save of a project that came whole (delivery.ts): each model under the id it had, for the document's parts name
 *  it, at its first version here, and the document. The models' files were checked and stand in the store. */
export async function firstSave(t: Tx, keep: Keep, project: string, contract: string, doc: Doc, files: Map<string, { hash: string; bytes: number; rights: Rights }>, metadata: Record<string, unknown>) {
  const { put, putDocument } = writes(t, keep, project, contract), models = []
  for (const { id, label } of doc.models) {
    const { hash, bytes, rights } = files.get(id)!
    models.push({ id, label, rev: await put(id, 0, 'model.glb', { hash, bytes }, rights) })
  }
  return putDocument(0, { ...doc, view: '', models }, metadata)
}
/** What tells one version of a model from another in every store: its file, and what it may be used for. */
export const printOf = (file: string, { scope, author, source, licence }: Rights) => fingerprint([file, scope, author, source, licence])
const heldAt = async (t: Tx, project: string, m: { id: string; rev: number }) => {
  const hash = await modelHash(t, project, m), rights = await rightsOf(t, project, await inspect(t, project, m.id, m.rev))
  return { hash, rights, print: printOf(hash, rights) }
}
/** The newest document, with its models told apart in that way. */
export async function printed(t: Tx, project: string, revision?: number) {
  const head = revision ?? (await headOf(t, project)), doc = await savedAt(t, project, head), models = [], held = new Map<string, Awaited<ReturnType<typeof heldAt>> & { label: string }>()
  for (const m of doc.models) {
    const it = await heldAt(t, project, m)
    held.set(m.id, { ...it, label: m.label })
    models.push({ ...m, rev: it.print })
  }
  return { head, doc, prints: { ...doc, models } as Joinable<string>, held }
}
/** Whether the document still has this revision: old ones are tidied away (tidy.ts). */
export const hasRevision = async (t: Tx, project: string, revision: number) => !revision || !!(await t.get('select 1 from asset_versions where project=? and asset=? and rev=?', project, STATE, revision))
/** The revision that joins what came into a project with what is there (delivery.ts). A version of a model that this store
 *  has, it uses; another is added from `files`. `about`: what is written down with it, once the document is known. */
export async function joinedSave(t: Tx, keep: Keep, project: string, contract: string, was: Awaited<ReturnType<typeof printed>>, state: Joinable<string>, files: Map<string, { hash: string; bytes: number; rights: Rights }>, about: (doc: Doc) => Record<string, unknown>) {
  const { put, putDocument } = writes(t, keep, project, contract), models = []
  for (const { id, label, rev: print } of state.models) {
    let rev = was.prints.models.find((m) => m.id === id)?.rev === print ? was.doc.models.find((m) => m.id === id)!.rev : undefined
    const versions = rev ? [] : await t.all('select rev from asset_versions where project=? and asset=? order by rev desc', project, id)
    for (const v of versions) if (!rev && (await heldAt(t, project, { id, rev: Number(v.rev) })).print === print) rev = Number(v.rev)
    if (!rev) {
      const file = files.get(id)
      ensure(file && printOf(file.hash, file.rights) === print, 'UNKNOWN_MODEL')
      rev = await put(id, Number((await t.get('select head from assets where project=? and asset=?', project, id))?.head ?? 0), 'model.glb', { hash: file.hash, bytes: file.bytes }, file.rights)
    }
    models.push({ id, label, rev })
  }
  const doc: Doc = { ...state, models }
  return putDocument(was.head, doc, about(doc))
}
/** Whether a document is one that a project can hold, by its limits. */
export function holds(doc: Joinable<unknown>) {
  return stored.safeParse(toStored({ ...doc, extensions: {}, models: doc.models.map((m) => ({ ...m, rev: 1 })) })).success && Object.keys(doc.extensions).length <= PARTS && Object.values(doc.extensions).every((p) => measure(p.data) <= PART_LIMIT)
}
/** The saved models of its newest document. */
export const modelsNow = async (t: Tx, project: string) => (await savedAt(t, project, await headOf(t, project))).models
/** Its newest revision; 0 before the first save. */
export const headOf = async (s: Tx, project: string) => Number((await s.get('select head from assets where project=? and asset=?', project, STATE))?.head ?? 0)
/** Who saves, as the header X-Studio-By says it: a name a person reads in the project's history, no proof of anything. */
export const author = z.string().max(400).transform((v, c) => {
  try {
    return decodeURIComponent(v).trim()
  } catch {
    c.addIssue({ code: 'custom', message: 'Not percent-encoded' })
    return z.NEVER
  }
}).pipe(z.string().min(1).max(80).regex(/^[^\p{Cc}]+$/u)).optional()
/** What a save held that is still kept, as it can be brought back: a model that was deleted for good since is left out, by
 *  name, and with it a view that stands on it. One that came from another Studio afterwards under the same id counts its
 *  versions anew: a version made after the save is not the one it named (a minute is left for two servers' clocks). */
async function bringable(t: Tx, project: string, revision: number) {
  ensure(revision <= (await headOf(t, project)) && (await hasRevision(t, project, revision)), 'NO_BACKUP')
  const doc = await savedAt(t, project, revision), models: Doc['models'] = [], gone: Doc['models'] = []
  const made = async (asset: string, rev: number) => Number((await t.get('select created from asset_versions where project=? and asset=? and rev=?', project, asset, rev))?.created ?? Infinity)
  const then = await made(STATE, revision)
  for (const m of doc.models) ((await heldModel(t, project, m)) && (await made(m.id, m.rev)) <= then + 60_000 ? models : gone).push(m)
  return { state: { ...doc, models, view: gone.some((m) => doc.view.includes(m.id)) ? '' : doc.view }, gone }
}
/** The document at one of its revisions, as the API sends it. */
const LOCAL_PARTS = ['motion.layers', 'shader.actors'] as const
async function answer(s: Tx, project: string, revision: number, held?: Doc, member = false) {
  const state = held ?? (await savedAt(s, project, revision))
  const visible = view(state)
  const enabled = hasTeamEdits(project)
  visible.extensions = { ...visible.extensions }
  if (!enabled) delete visible.extensions['motion.team']
  if (member) for (const key of LOCAL_PARTS) delete visible.extensions[key]
  const kept = (
    await s.all(
      "select detail, created from audit_events where project=? and event='editor-reset' order by seq desc limit 20",
      project,
    )
  ).map((row) => ({ revision: JSON.parse(row.detail).revision as number, at: Number(row.created) }))
  // Derived from the selected versions, never accepted as editable state.
  const modelHashes: Record<string, string> = {}
  const modelRights: Record<string, Rights & { forbids: boolean }> = {}
  for (const m of state.models) {
    modelHashes[m.id] = await modelHash(s, project, m)
    modelRights[m.id] = { ...(await rightsOf(s, project, await inspect(s, project, m.id, m.rev))), forbids: (await fileTerms(s, project, modelHashes[m.id])).forbids }
  }
  return {
    project,
    revision,
    state: visible,
    ...(enabled && { motionTeam: true }),
    modelHashes,
    modelRights,
    backups: kept.map((b) => b.revision),
    // When each of them was made (ms), in the same order.
    backupTimes: kept.map((b) => b.at),
    // When this revision was saved; there is none before the first save.
    savedAt: revision ? Number((await s.one('select created from asset_versions where project=? and asset=? and rev=?', project, STATE, revision)).created) : undefined,
  }
}
const latest = async (s: Tx, project: string, asset: string) => Number((await s.one('select head from assets where project=? and asset=?', project, asset)).head)
/** One saved model more, or the next version of one, from a file that was checked when it came (uploads.ts, takeModel). An
 *  agent's change like the others: `undo_changes` takes it back. `ends`: what else belongs to the same moment. */
export async function addSent(s: Store, project: string, { name, author, source, licence, replace }: Sent, file: { hash: string; bytes: number }, by: string, ends: { before(t: Tx): Promise<number | undefined>; after(t: Tx, revision: number, model: string): Promise<void> }) {
  const asset = replace ?? 'local-' + randomUUID()
  await ensureRoom(s)
  return keeping(s, project, async (t, keep) => {
    const was = await ends.before(t)
    if (was !== undefined) return was
    ensure(replace || (await modelsNow(t, project)).length < MODELS, 'MODELS_FULL')
    const { put, putDocument } = writes(t, keep, project, await register(t, project))
    const it = { change: 'model' as const, file: file.hash + '.glb', name, author, source, licence, replace }
    const { revision } = await change(t, project, { action: 'change', changes: [it] }, by, new Map(), {
      at: (at) => savedAt(t, project, at),
      head: () => headOf(t, project),
      who: 'agent',
      write: async (doc, metadata) => putDocument(await headOf(t, project), doc, metadata),
      async model(_nth, _bytes, label, r) {
        return { id: asset, label, rev: await put(asset, replace ? await latest(t, project, asset) : 0, 'model.glb', file, { scope: 'private', author: r.author, source: r.source, licence: r.licence }) }
      },
    })
    await ends.after(t, revision, asset)
    return revision
  })
}
/** What agents change here, and the user's word on it (changes.ts). `by` has been read by `author`. */
export async function agentWork(s: Store, contract: string, project: string, cmd: Work, by: string | undefined, who: 'user' | 'agent') {
  const reads = (t: Tx) => ({ at: (revision: number) => savedAt(t, project, revision), head: () => headOf(t, project) })
  if (cmd.action === 'agents') return agents(s, project, cmd.may, reads)
  // Read before the transaction, so that it is short; and a new model keeps its id when keeping() runs the work again.
  const files = cmd.action === 'change' ? await inboxFiles(s, project, cmd.changes) : new Map<string, Buffer>()
  const names = [...Array(cmd.action === 'change' ? cmd.changes.length : 0)].map(() => 'local-' + randomUUID())
  const brought = cmd.action === 'change' ? await bring(s, project, cmd.changes, files) : [], gave = new Map<number, { clip: string; seen?: string }>()
  if (!cmd.try) await ensureRoom(s)
  if (!cmd.try && brought.some((b) => b?.fresh)) {
    // A file goes on the shelf for good, so first it is seen that the rest of the call holds.
    await agentWork(s, contract, project, { ...cmd, try: true }, by, who)
    await shelve(s, project, brought)
  }
  const done = await keeping(s, project, async (t, keep) => {
    const { put, putDocument } = writes(t, keep, project, contract)
    // Said here once, to whoever has the file; it is not written down with the change.
    const unread: { model: string; says: string }[] = []
    const answer = await change(t, project, cmd, by, files, {
      ...reads(t),
      who,
      write: async (doc, metadata) => putDocument(await headOf(t, project), doc, metadata),
      found: (nth) => brought[nth],
      gave: (nth, clip, seen) => gave.set(nth, { clip, seen }),
      async model(nth, bytes, label, { author, source, licence }, replace, test) {
        const doc = await checkGlb(bytes.length, (start, length) => bytes.subarray(start, start + length))
        unread.push(...unreadIn(doc).map((says) => ({ model: label, says })))
        const asset = replace ?? (test ? 'new' : names[nth])
        const base = replace ? await latest(t, project, asset) : 0
        return { id: asset, label, rev: test ? base + 1 : await put(asset, base, 'model.glb', bytes, { scope: 'private', author, source, licence }) }
      },
    })
    return { ...answer, ...(unread.length && { unread }) }
  })
  if (done.saved && cmd.action === 'change')
    for (const [nth, { clip, seen }] of gave) {
      const c = cmd.changes[nth], picture = seen && (await pictureOf(s.files, project, seen))
      if (picture && c.change === 'given') await standsBeside(s.files, project, { item: c.item, clip }, picture)
    }
  return done
}
export const documentsOf = async (t: Tx, project: string): Promise<Documents> => ({
  models: async (revision) => (await savedAt(t, project, revision)).models,
  head: await headOf(t, project),
  revisions: (await t.all('select rev from asset_versions where project=? and asset=? order by rev desc', project, STATE)).map((r) => Number(r.rev)),
  backups: (await t.all("select detail from audit_events where project=? and event='editor-reset'", project)).map((row) => JSON.parse(row.detail).revision as number),
})
export async function editor(s: Store, contract: string, input?: unknown, project: string = demoId, by?: unknown, via?: 'invitation') {
  id.parse(project)
  const saver = author.parse(by)
  // The owner's browser also sends X-Studio-By on every read and write.
  const member = via === 'invitation'
  if (input === undefined) return s.look(async (t) => answer(t, project, await headOf(t, project), undefined, member))
  const library = modelCommand.safeParse(input)
  if (library.success) {
    const documents = (t: Tx) => documentsOf(t, project)
    const { data } = library
    return data.action === 'purge' ? purge(s, project, data.id, documents) : s.look(async (t) => models(t, project, data, await documents(t)))
  }
  const picture = pictureCommand.safeParse(input)
  if (picture.success) return pictures(s, project, picture.data)
  const earlier = savesCommand.safeParse(input)
  if (earlier.success) {
    const { data } = earlier
    return s.look(async (t) => {
      if (data.action === 'saves') return history(t, project, data.before)
      const { state, gone } = await bringable(t, project, data.revision)
      return { ...(await answer(t, project, data.revision, state, member)), gone: gone.map(({ id, label }) => ({ id, label })) }
    })
  }
  const agent = agentCommand.safeParse(input)
  if (agent.success) return agentWork(s, contract, project, agent.data, saver, 'user')
  const cmd = documentCommand.parse(input)
  await ensureRoom(s)
  /** The revision, when this very request was saved before and only its answer was lost; STALE_BASE when another save
   *  came first. The window may have heard of its own save meanwhile and start from it: it is still the same request. */
  const saved = async (t: Tx) => {
    const head = await headOf(t, project)
    if (cmd.request && head && (head === cmd.base + 1 || head === cmd.base)) {
      const last = (await inspect(t, project, STATE, head)).metadata
      if (last.request === cmd.request && last.action === cmd.action) return head
    }
    ensure(head === cmd.base, 'STALE_BASE')
  }
  const now = await s.look(async (t) => {
    const before = await saved(t)
    return before ? { done: await answer(t, project, before, undefined, member) } : { current: await savedAt(t, project, cmd.base) }
  })
  if (now.done) return now.done
  const { current } = now
  // Preserve the last committed document plus references to verified immutable objects.
  if (cmd.action === 'reset') {
    for (const m of current.models) await modelFile(s, project, m)
    const file = nameOf(project, 'backups', randomUUID() + '.json')
    const copy = JSON.stringify({ project, revision: cmd.base, state: toStored(current) })
    try {
      await s.files.put(file, copy)
      ensure(hash(await s.files.get(file)) === hash(copy), 'BACKUP_FAILED')
    } catch {
      throw new Fault('BACKUP_FAILED')
    }
  }
  const given = cmd.action === 'save' ? cmd.upload : undefined
  const upload = given && { ...given, bytes: given.hash ? await s.bytes(project, given.hash) : Buffer.from(given.base64!, 'base64'), asset: 'local-' + randomUUID() }
  // Everything a save rests on is looked at in the transaction that writes it.
  const revision = await keeping(s, project, async (t, keep) => {
    const before = await saved(t)
    if (before) return before
    const { put, putDocument } = writes(t, keep, project, contract)
    let state = empty()
    if (cmd.action === 'save') {
      const { note, removed, labels, view, models } = cmd.state
      state = { note, removed, labels, view, models, extensions: merge(current.extensions, cmd.state) }
      // A version of the store's: the one in use, an older one gone back to, or a deleted model put back.
      for (const m of state.models) ensure(await heldModel(t, project, m), 'UNKNOWN_MODEL')
      ensure(new Set(state.models.map((m) => m.id)).size === state.models.length, 'UNKNOWN_MODEL')
      for (const { id: asset, hash: file, ...asked } of cmd.rights ?? []) {
        const m = state.models.find((x) => x.id === asset)
        if (!m) {
          // A finished character: the document does not name it, and the record stands beside the workshop's own versions.
          ensure(await heldCharacter(t, project, asset, file), 'UNKNOWN_MODEL')
          if (sameRights(asked, await characterRights(t, project, asset, file))) continue
          await checkRights(t, project, asked, file)
          await put(asset, await latest(t, project, asset), 'model.vrm', await t.bytes(project, file), asked)
          continue
        }
        ensure((await modelHash(t, project, m)) === file, 'RIGHTS_STALE')
        if (sameRights(asked, await rightsOf(t, project, await inspect(t, project, asset, m.rev)))) continue
        await checkRights(t, project, asked, file)
        const rev = await put(asset, await latest(t, project, asset), 'model.glb', await modelFile(t, project, m), asked)
        state.models = state.models.map((x) => (x === m ? { ...m, rev } : x))
      }
      if (upload) {
        const { bytes, label, replace } = upload
        const glb = await checkGlb(bytes.length, (start, length) => bytes.subarray(start, start + length))
        const old = state.models.find((m) => m.id === replace)
        ensure(!replace || old, 'UNKNOWN_MODEL')
        const a = old?.id ?? upload.asset
        // A new file is only for here until someone says otherwise. Its own terms name the maker; a file that names none
        // keeps what was written of the one it replaces.
        const terms = termsOf(glb)
        const kept = old && !terms.author && !terms.licence && (await rightsOf(t, project, await inspect(t, project, a, old.rev)))
        const rev = await put(a, old ? await latest(t, project, a) : 0, 'model.glb', bytes, kept ? { ...kept, scope: 'private' } : undefined)
        state.models = state.models
          .filter((m) => m.id !== a)
          .concat({ id: a, label, rev })
      }
    } else if (cmd.action === 'reset') await t.audit(project, 'editor-reset', STATE, { revision: cmd.base })
    else {
      ;({ state } = await bringable(t, project, cmd.revision))
      for (const m of state.models) await modelFile(t, project, m)
    }
    if (cmd.action === 'save') {
      // A member sees neither the owner's private drafts nor the local material profiles.
      // Omission on save must not erase them. The switch for the team is handled separately.
      if (member) for (const id of LOCAL_PARTS) {
        const part = current.extensions[id]
        ensure(!state.extensions[id] || isDeepStrictEqual(state.extensions[id], part), 'BAD_EXTENSION')
        if (part) state.extensions[id] = part
      }
      await checkTeamEdits(t, project, current.extensions, state.extensions, state.models)
      ensure(Object.keys(state.extensions).length <= PARTS, 'EXTENSION_LIMIT')
    }
    return putDocument(cmd.base, state, { ...(cmd.request && { request: cmd.request, action: cmd.action }), ...(saver && { by: saver, action: cmd.action }) })
  }, upload?.hash)
  return s.look((t) => answer(t, project, revision, undefined, member))
}

// Dev/preview use the same owner-only operations. Never send a session key to the browser.
/** Where a model's file stands, for an answer that is the file itself. */
export async function modelFileAt(s: Tx, project: string, asset: string, rev?: number) {
  id.parse(project)
  const at = await modelAt(s, project, id.parse(asset), rev, (await savedAt(s, project, await headOf(s, project))).models)
  return { files: s.files, name: objectOf(project, at.hash), ...at }
}
/** The Studio's own page asks: its projects need no contract of a game's. */
export async function studioEditor(store: Store, input: unknown, project: string, by: unknown, via?: 'invitation') {
  id.parse(project)
  const contract = await register(store, project)
  return editor(store, contract, input, project, by, via)
}
/** Whoever holds the store: a file kept by its content is only read. */
export const localModel = (project: string, asset: string, rev?: number) => peek(home(), (t) => modelFileAt(t, project, asset, rev))
export async function localEditor(input?: unknown, project: string = demoId, by?: string) {
  id.parse(project)
  try {
    return await withStore((store) => studioEditor(store, input, project, by))
  } catch (e) {
    if (!(e instanceof Fault) || e.message !== 'WRITER_BUSY') throw e
  }
  return client('owner', project)('editor', input, by === undefined ? {} : { 'x-studio-by': by })
}
