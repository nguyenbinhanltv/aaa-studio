// A project made ready to go to another Studio of the same person (docs/planning/project-online.md): what would go of one of
// its saves, what cannot and why, and its files a part at a time. It asks nobody and sends nothing. The form of what goes,
// and the checks where it arrives, are delivery.ts's; they run here first, so that a refusal comes before the person is asked.
import { createHash } from 'node:crypto'
import { setImmediate as others } from 'node:timers/promises'
import { avatarIndex } from './avatars.ts'
import { inspect } from './catalog.ts'
import { bytesOf, DOCUMENT_LIMIT, readContents, type Contents } from './delivery.ts'
import { ensure, hash, objectOf, type FileReads, type Store, type Tx } from './db.ts'
import { headOf, readDocument, savedAt, toStored, type Doc } from './editor.ts'
import { failureOf, type Code } from './faults.ts'
import { openJson } from './json.ts'
import { modelHash } from './models.ts'
import { rowNotes } from './notes-rows.ts'
import { notesStore } from './notes.ts'
import { legacyProject, projectInfo } from './packages.ts'
import { STATE } from './registry.ts'
import { checkRights, rightsOf } from './rights.ts'
import { checkGlb, MODEL_LIMIT } from './uploads.ts'
import { STUDIO } from './version.ts'

export interface Packed {
  id: string
  name: string
  bytes: number
  /** Marked "Only here". It goes along to the person's own account. */
  onlyHere: boolean
  cannot?: Code
}
export interface Pack {
  name: string
  revision: number
  /** When that revision was saved, in milliseconds; of a project never saved, when it was made. */
  saved: number
  document: Buffer
  list: Contents
  bytes: number
  /** All but those the person leaves out. One that cannot go is named here, and is neither in the list nor in the document. */
  models: Packed[]
  /** What does not travel yet. */
  stays: { characters: number; notes: number }
  /** Why nothing of it can go. */
  cannot?: Code
}

/** The code of a refusal; anything else that goes wrong is a mistake of ours, and stays one. */
function codeOf(e: unknown): Code {
  if (e instanceof SyntaxError) return 'INVALID_GLB'
  const code = failureOf(e)?.code
  if (!code) throw e
  return code
}
/** The document as it travels: without where the camera stood, and without the models that stay. The same save gives the same
 *  bytes each time. */
const travels = (doc: Doc, stay: ReadonlySet<string>) => Buffer.from(JSON.stringify(toStored({ ...doc, view: '', models: doc.models.filter((m) => !stay.has(m.id)) })))
export const documentOf = async (s: Tx, project: string, revision: number, without: string[]) => travels(await savedAt(s, project, revision), new Set(without))

/** What the list says of a model, once it passed what is asked of it where it arrives. Its SHA-256 is its name in the store,
 *  and is checked on the way (kept), so no large file is read here. */
async function modelOf(t: Tx, project: string, { id, label, rev }: Doc['models'][number]): Promise<{ model: Packed; goes?: Contents['models'][number] }> {
  const model: Packed = { id, name: label, bytes: 0, onlyHere: true }
  try {
    const at = await inspect(t, project, id, rev), h = await modelHash(t, project, { id, rev })
    const [{ bytes, missing }] = at.files, part = (start: number, length: number) => t.files.part(objectOf(project, h), start, length)
    Object.assign(model, { bytes, onlyHere: at.scope === 'private' })
    ensure(!missing, 'MISSING_ARTIFACT')
    ensure((await part(bytes - 1, 2)).length === 1, 'CHECKSUM_FAILED') // it ends where the store says
    ensure(bytes <= MODEL_LIMIT, 'BODY_LIMIT')
    await checkGlb(bytes, part)
    const rights = await rightsOf(t, project, at)
    await checkRights(t, project, rights, h)
    ensure(!JSON.stringify([label, rights]).includes('\\u0000'), 'BAD_INPUT')
    return { model, goes: { id, label, hash: h, bytes, rights } }
  } catch (e) {
    return { model: { ...model, cannot: codeOf(e) } }
  }
}
/** `revision`: the newest when left out. `without`: the ids of models that stay; one the project does not have is refused.
 *  `into`: the project there that it is joined with, and the document that went there the last time. */
export async function pack(s: Store, project: string, { revision, without = [], into }: { revision?: number; without?: string[]; into?: { project: string; since?: string } } = {}): Promise<Pack> {
  const { name, at, doc, saved, characters, all } = await s.look(async (t) => {
    const at = revision ?? (await headOf(t, project)), doc = await savedAt(t, project, at)
    ensure(without.every((id) => doc.models.some((m) => m.id === id)), 'UNKNOWN_MODEL')
    const all = []
    for (const m of doc.models) if (!without.includes(m.id)) all.push(await modelOf(t, project, m))
    const { created } = at ? await inspect(t, project, STATE, at) as unknown as { created: number } : await t.project(project)
    return {
      at, doc, all, saved: Number(created), name: (await projectInfo(project, t)).name ?? project,
      characters: (await avatarIndex(t, project)).filter((c) => c.status !== 'trashed').length,
    }
  })
  const root = s.folder(''), notes = root === undefined ? rowNotes(s, project) : notesStore(project, project === legacyProject(), root)
  const goes = all.flatMap((m) => m.goes ?? []), ids = new Set(goes.map((m) => m.id))
  const document = travels(doc, new Set(doc.models.map((m) => m.id).filter((id) => !ids.has(id))))
  const list: Contents = { format: 1, studio: STUDIO, name, document: { hash: hash(document), bytes: document.length }, models: goes, ...(into && { into: { ...into, from: project, without } }) }
  const out = { name, revision: at, saved, document, models: all.map((m) => m.model), stays: { characters, notes: (await notes.load()).length } }
  try {
    ensure(document.length <= DOCUMENT_LIMIT, 'BODY_LIMIT')
    readDocument(openJson(document))
    const read = readContents(list) // as it is read where it arrives, so that its fingerprint is the same
    return { ...out, list: read, bytes: bytesOf(read) }
  } catch (e) {
    return { ...out, list, bytes: bytesOf(list), cannot: codeOf(e) }
  }
}

const PART = 4 * 1024 ** 2
/** A file of the store, a part at a time; other work goes on between two parts. A damaged one breaks off before its last. */
export async function* kept(files: FileReads, name: string, f: { hash: string; bytes: number }): AsyncGenerator<Buffer> {
  const sum = createHash('sha256')
  for (let at = 0; at < f.bytes; await others()) {
    const part = await files.part(name, at, Math.min(PART, f.bytes - at))
    sum.update(part)
    at += part.length
    ensure(part.length && (at < f.bytes || sum.digest('hex') === f.hash), 'CHECKSUM_FAILED')
    yield part
  }
}
