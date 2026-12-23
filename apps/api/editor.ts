// The caller selects an authorized project. Keep edits in private, immutable catalog revisions, never in Git or the demo seed.
import { randomUUID } from 'node:crypto'
import { statfsSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { Store, ensure, id, createFile, digest, hash, Fault } from './db.ts'
import { register, loadRevision, inspect } from './catalog.ts'
import { agentCommand, agents, type Work } from './changes.ts'
import { client } from './client.ts'
import { pictureCommand, pictures } from './pictures.ts'
import { heldCharacter, heldModel, modelCommand, modelHash, models } from './models.ts'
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
// version and size, never its data, and keeps every part it is sent or already holds, so a new tool needs no change here.
const PART_LIMIT = 500000 // a string's length, other data's JSON length
const PARTS = 64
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
    ensure(measure(data) <= PART_LIMIT, 'EXTENSION_LIMIT')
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
  models: z.array(model).max(100),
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
function toStored(doc: Doc) {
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
        .object({ label: short, base64: z.string().base64(), replace: id.optional() })
        .strict()
        .optional(),
      // What the document's models, and the workshop's finished characters, may be used for: a record that differs from its version's makes a new version. `hash`
      // is the file it was written for, so that it never lands on one another window has put in since.
      rights: z.array(rights.extend({ id, hash: digest })).max(100).optional(),
    })
    .strict(),
  z.object({ action: z.literal('reset'), base: positive, request }).strict(),
  z.object({ action: z.literal('restore'), base: positive, revision: positive, request }).strict(),
])
const empty = () => fromStored({ note: '', removed: [], labels: {}, ...defaults, view: '', models: [] })
/** The working document at one of its revisions. */
export const savedAt = (s: Store, project: string, rev: number): Doc => {
  if (!rev) return empty()
  const entry = inspect(s, project, STATE, rev)
  ensure(
    entry.scope === 'private' &&
      entry.metadata.editor === true &&
      entry.files[0]?.name === 'workspace.json',
    'PROJECT_CONFLICT',
  )
  return fromStored(JSON.parse(s.bytes(project, entry.files[0].hash).toString()))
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
function modelFile(s: Store, project: string, item: z.infer<typeof model>) {
  return s.bytes(project, modelHash(s, project, item))
}
function checkGlb(bytes: Buffer) {
  ensure(bytes.length <= 22 * 1024 ** 2, 'BODY_LIMIT')
  ensure(
    bytes.length > 20 &&
      bytes.toString('ascii', 0, 4) === 'glTF' &&
      bytes.readUInt32LE(4) === 2 &&
      bytes.readUInt32LE(8) === bytes.length &&
      bytes.toString('ascii', 16, 20) === 'JSON' &&
      bytes.readUInt32LE(12) <= bytes.length - 20,
    'INVALID_GLB',
  )
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  ensure(doc?.asset?.version === '2.0' && Array.isArray(doc.scenes), 'INVALID_GLB')
  for (const group of [doc.buffers, doc.images]) {
    ensure(group === undefined || (Array.isArray(group) && group.every((e) => !e.uri)), 'EXTERNAL_URI')
  }
}
/** Another file of the project's: the document's next revision, or a version of a model. */
const keep = (s: Store, project: string, contract: string, asset: string, base: number, name: string, base64: string, metadata: Record<string, unknown> = {}, r?: Rights) =>
  loadRevision(s, project, asset, contract, {
    base,
    source: 'local-editor',
    scope: r?.scope ?? 'private',
    proof: r ? proofOf(r) : 'Local workspace only',
    metadata: { editor: true, base, ...(r && { rights: { author: r.author, source: r.source, licence: r.licence } }), ...metadata },
    files: [{ name, base64 }],
  })
function keepDocument(s: Store, project: string, contract: string, base: number, state: Doc, metadata: Record<string, unknown>) {
  const doc = toStored({ ...state, extensions: parts(state.extensions) })
  stored.parse(doc)
  return keep(s, project, contract, STATE, base, 'workspace.json', Buffer.from(JSON.stringify(doc)).toString('base64'), metadata).rev
}
/** Its newest revision; 0 before the first save. */
export const headOf = (s: Store, project: string) => Number(s.get('select head from assets where project=? and asset=?', project, STATE)?.head ?? 0)
/** Who saves, as the header X-Studio-By says it: a name a person reads in the project's history, no proof of anything. */
export const author = z.string().max(400).transform((v, c) => {
  try {
    return decodeURIComponent(v).trim()
  } catch {
    c.addIssue({ code: 'custom', message: 'Not percent-encoded' })
    return z.NEVER
  }
}).pipe(z.string().min(1).max(80).regex(/^[^\p{Cc}]+$/u)).optional()
function room(s: Store) {
  const disk = statfsSync(s.root)
  ensure(disk.bavail * disk.bsize > 128 * 1024 ** 2, 'DISK_FULL')
}
const latest = (s: Store, project: string, asset: string) => Number(s.one('select head from assets where project=? and asset=?', project, asset).head)
/** What agents change here, and the user's word on it (changes.ts). `by` has been read by `author`. */
export const agentWork = (s: Store, contract: string, project: string, cmd: Work, by: string | undefined, who: 'user' | 'agent') =>
  agents(s, project, cmd, by, {
    who,
    at: (revision) => savedAt(s, project, revision),
    head: () => headOf(s, project),
    write: (doc, metadata) => (room(s), keepDocument(s, project, contract, headOf(s, project), doc, metadata)),
    model(bytes, label, { author, source, licence }, replace, test) {
      checkGlb(bytes)
      const asset = replace ?? (test ? 'new' : 'local-' + randomUUID())
      const base = replace ? latest(s, project, asset) : 0
      if (test) return { id: asset, label, rev: base + 1 }
      room(s)
      return { id: asset, label, rev: keep(s, project, contract, asset, base, 'model.glb', bytes.toString('base64'), {}, { scope: 'private', author, source, licence }).rev }
    },
  })
export function editor(s: Store, contract: string, input?: unknown, project: string = demoId, by?: unknown) {
  id.parse(project)
  const saver = author.parse(by)
  const head = () => headOf(s, project)
  const result = (revision: number) => {
    const state = savedAt(s, project, revision)
    const kept = s
      .all(
        "select detail, created from audit_events where project=? and event='editor-reset' order by seq desc limit 20",
        project,
      )
      .map((row) => ({ revision: JSON.parse(row.detail).revision as number, at: Number(row.created) }))
    return {
      project,
      revision,
      state: view(state),
      // Derived from the selected versions, never accepted as editable state.
      modelHashes: Object.fromEntries(state.models.map((m) => [m.id, modelHash(s, project, m)])),
      modelRights: Object.fromEntries(
        state.models.map((m) => [m.id, { ...rightsOf(s, project, inspect(s, project, m.id, m.rev)), forbids: fileTerms(s, project, modelHash(s, project, m)).forbids }]),
      ),
      backups: kept.map((b) => b.revision),
      // When each of them was made (ms), in the same order.
      backupTimes: kept.map((b) => b.at),
    }
  }
  if (input === undefined) return result(head())
  const library = modelCommand.safeParse(input)
  if (library.success)
    return models(s, project, library.data, {
      models: (revision) => savedAt(s, project, revision).models,
      head: head(),
      backups: s
        .all("select detail from audit_events where project=? and event='editor-reset'", project)
        .map((row) => JSON.parse(row.detail).revision as number),
    })
  const picture = pictureCommand.safeParse(input)
  if (picture.success) return pictures(s, project, picture.data)
  const agent = agentCommand.safeParse(input)
  if (agent.success) return agentWork(s, contract, project, agent.data, saver, 'user')
  const cmd = documentCommand.parse(input)
  room(s)
  return s.tx(() => {
    if (cmd.request && head() === cmd.base + 1) {
      const last = inspect(s, project, STATE, head()).metadata
      if (last.request === cmd.request && last.action === cmd.action && last.base === cmd.base) return result(head())
    }
    ensure(head() === cmd.base, 'STALE_BASE')
    const current = savedAt(s, project, cmd.base)
    const put = (asset: string, base: number, name: string, base64: string, r?: Rights) => keep(s, project, contract, asset, base, name, base64, {}, r)
    let state = empty()
    if (cmd.action === 'save') {
      const { note, removed, labels, view, models } = cmd.state
      state = { note, removed, labels, view, models, extensions: merge(current.extensions, cmd.state) }
      ensure(
        // A version of the store's: the one in use, an older one gone back to, or a deleted model put back.
        state.models.every((m) => heldModel(s, project, m)) &&
          new Set(state.models.map((m) => m.id)).size === state.models.length,
        'UNKNOWN_MODEL',
      )
      for (const { id: asset, hash: file, ...asked } of cmd.rights ?? []) {
        const m = state.models.find((x) => x.id === asset)
        if (!m) {
          // A finished character: the document does not name it, and the record stands beside the workshop's own versions.
          ensure(heldCharacter(s, project, asset, file), 'UNKNOWN_MODEL')
          if (sameRights(asked, characterRights(s, project, asset, file))) continue
          checkRights(s, project, asked, file)
          put(asset, latest(s, project, asset), 'model.vrm', s.bytes(project, file).toString('base64'), asked)
          continue
        }
        ensure(modelHash(s, project, m) === file, 'RIGHTS_STALE')
        if (sameRights(asked, rightsOf(s, project, inspect(s, project, asset, m.rev)))) continue
        checkRights(s, project, asked, file)
        const row = put(asset, latest(s, project, asset), 'model.glb', modelFile(s, project, m).toString('base64'), asked)
        state.models = state.models.map((x) => (x === m ? { ...m, rev: row.rev } : x))
      }
      if (cmd.upload) {
        const upload = cmd.upload
        const bytes = Buffer.from(upload.base64, 'base64')
        checkGlb(bytes)
        const old = state.models.find((m) => m.id === upload.replace)
        ensure(!upload.replace || old, 'UNKNOWN_MODEL')
        const a = old?.id ?? 'local-' + randomUUID()
        // A new file is only for here until someone says otherwise. Its own terms name the maker; a file that names none
        // keeps what was written of the one it replaces.
        const terms = termsOf(JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))))
        const kept = old && !terms.author && !terms.licence && rightsOf(s, project, inspect(s, project, a, old.rev))
        const row = put(a, old ? latest(s, project, a) : 0, 'model.glb', upload.base64, kept ? { ...kept, scope: 'private' } : undefined)
        state.models = state.models
          .filter((m) => m.id !== a)
          .concat({ id: a, label: upload.label, rev: row.rev })
      }
    } else if (cmd.action === 'reset') {
      // Preserve the last committed document plus references to verified immutable objects.
      for (const m of current.models) modelFile(s, project, m)
      const file = s.file(project, 'backups', randomUUID() + '.json')
      const copy = JSON.stringify({ project, revision: cmd.base, state: toStored(current) })
      try {
        createFile(file, copy)
        ensure(hash(readFileSync(file)) === hash(Buffer.from(copy)), 'BACKUP_FAILED')
      } catch {
        throw new Fault('BACKUP_FAILED')
      }
      s.audit(project, 'editor-reset', STATE, { revision: cmd.base })
    } else {
      ensure(
        cmd.revision <= cmd.base &&
          s.get(
            "select 1 from audit_events where project=? and event='editor-reset' and json_extract(detail,'$.revision')=?",
            project,
            cmd.revision,
          ),
        'NO_BACKUP',
      )
      state = savedAt(s, project, cmd.revision)
      for (const m of state.models) modelFile(s, project, m)
    }
    return result(keepDocument(s, project, contract, cmd.base, state, { ...(cmd.request && { request: cmd.request, action: cmd.action }), ...(saver && { by: saver, action: cmd.action }) }))
  })
}

// Dev/preview use the same owner-only operations. Never send a session key to the browser.
export async function localEditor(input?: unknown, project: string = demoId, by?: string) {
  id.parse(project)
  let store: Store
  try {
    store = new Store()
  } catch (e) {
    if (!(e instanceof Fault) || e.message !== 'WRITER_BUSY') throw e
    return client('owner', project)('editor', input, by === undefined ? {} : { 'x-studio-by': by })
  }
  try {
    const contract = register(
      store,
      project,
      { projectId: project, sdk: 1, profile: 'generic' },
      { projectId: project, schema: 1 },
    )
    return editor(store, contract, input, project, by)
  } finally {
    store.close()
  }
}
