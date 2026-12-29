// A project made ready to go to another Studio of the same person (docs/planning/project-online.md): what would go of one of
// its saves, what cannot and why, and its files a part at a time. It asks nobody and sends nothing. The form of what goes,
// and the checks where it arrives, are delivery.ts's; they run here first, so that a refusal comes before the person is asked.
import { inspect } from './catalog.ts'
import { CHARACTER, going, standsHere } from './characters.ts'
import { bytesOf, COUNTS, DOCUMENT_LIMIT, LIST_LIMIT, NOTES_LIMIT, PICTURE_LIMIT, readContents, readNotes, withinLimits, type Contents, type Since } from './delivery.ts'
import { ensure, fingerprint, hash, nameOf, objectOf, type Store, type Tx } from './db.ts'
import { headOf, readDocument, savedAt, toStored, type Doc } from './editor.ts'
import { failureOf, type Code } from './faults.ts'
import { openJson } from './json.ts'
import { modelHash } from './models.ts'
import { editedClip, withoutFiles } from './motions.ts'
import { notesOn } from './notes-rows.ts'
import { type Note, type Notes } from './notes.ts'
import { projectInfo } from './packages.ts'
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
  /** The same of the workshop's characters. */
  characters: (Omit<Packed, 'onlyHere'> & { finished: boolean })[]
  /** How many there are. They go along when that is asked for. */
  notes: { count: number; go: boolean; cannot?: Code }
  /** What the files of characters and notes are, by their SHA-256: their bytes, or the names they have in the store. The
   *  project can be another one before they are sent, so whoever sends them holds them (sending.ts). */
  from: Map<string, Buffer | string>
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
/** The document as it travels: without where the camera stood, without the models that stay, and without the motions that play
 *  a file of the shelf, as no such file goes along. The last document that both sides had never held those, so no side takes
 *  them for deleted (delivery.ts). The same save gives the same bytes each time. */
const travels = (doc: Doc, stay: ReadonlySet<string>) => Buffer.from(JSON.stringify(toStored({ ...doc, view: '', models: doc.models.filter((m) => !stay.has(m.id)), extensions: withoutFiles(doc.extensions) })))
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
// A saved shot can show a local edit even after the clip has been removed. Ignore the free text
// of the note. The clip and the saved stage state are what identify the private view.
const travelling = (all: Note[]) => all.filter((n) => !editedClip(n.clip) && !editedClip(JSON.stringify(n.state)))

/** The notes with their pictures, and where each stands on this computer. One whose picture is lost goes without it. */
async function notesOf(s: Store, project: string, notes: Notes, selected: Note[]) {
  const all = readNotes(selected)
  ensure(all.length <= COUNTS.notes, 'SEND_MANY')
  const json = Buffer.from(JSON.stringify(all)), from = new Map<string, Buffer | string>([[hash(json), json]]), pictures = []
  for (const { id } of all) {
    const jpeg = await notes.picture(id)
    if (!jpeg) continue
    ensure(jpeg.length <= PICTURE_LIMIT, 'BODY_LIMIT')
    pictures.push({ note: id, hash: hash(jpeg), bytes: jpeg.length })
    const name = nameOf(project, 'annotations', 'shots', id + '.jpg')
    from.set(hash(jpeg), (await s.files.has(name)) ? name : jpeg)
  }
  ensure(json.length <= NOTES_LIMIT, 'BODY_LIMIT')
  return { list: { hash: hash(json), bytes: json.length, count: all.length, pictures }, from }
}
/** What tells the characters and the notes of a list from those of another time. */
export const besideIn = (c: Pick<Contents, 'characters' | 'notes'>) => fingerprint([(c.characters ?? []).map((x) => [x.id, x.print]), c.notes?.hash ?? null])
/** The same as they are now. */
export async function besideOf(s: Store, project: string, without: string[], withNotes: boolean) {
  return fingerprint([(await going(s, project, without)).flatMap((c) => (c.goes ? [[c.id, c.goes.print]] : [])), withNotes ? notesPrint(travelling(await notesOn(s, project).load())) : null])
}
function notesPrint(all: Note[]) {
  try {
    return all.length ? hash(JSON.stringify(readNotes(all))) : null
  } catch {
    return 'they cannot go as they are' // so they are others than those that went
  }
}
/** Of these ids of models and characters those that the project still has. */
export async function stillHere(s: Store, project: string, ids: string[]): Promise<string[]> {
  if (!ids.length) return []
  const { models } = await s.look(async (t) => savedAt(t, project, await headOf(t, project))), out: string[] = []
  for (const id of ids) if (CHARACTER.test(id) ? await standsHere(s, project, id) : models.some((m) => m.id === id)) out.push(id)
  return out
}
/** `revision`: the newest when left out. `without`: the ids of models and characters that stay; one the project does not have
 *  is refused. `notes`: they go along. `into`: the project there that it is joined with, the document that went there the last
 *  time, and whether characters did. */
export async function pack(s: Store, project: string, { revision, without = [], notes: withNotes = false, into }: { revision?: number; without?: string[]; notes?: boolean; into?: { project: string; since?: string; characters?: boolean } } = {}): Promise<Pack> {
  const characters = await going(s, project, without), left = without.filter((id) => CHARACTER.test(id))
  for (const id of left) ensure(await standsHere(s, project, id), 'UNKNOWN_MODEL')
  const { name, at, doc, saved, all } = await s.look(async (t) => {
    const at = revision ?? (await headOf(t, project)), doc = await savedAt(t, project, at)
    ensure(without.every((id) => left.includes(id) || doc.models.some((m) => m.id === id)), 'UNKNOWN_MODEL')
    const all = []
    for (const m of doc.models) if (!without.includes(m.id)) all.push(await modelOf(t, project, m))
    const { created } = at ? await inspect(t, project, STATE, at) as unknown as { created: number } : await t.project(project)
    return { at, doc, all, saved: Number(created), name: (await projectInfo(project, t)).name ?? project }
  })
  const notes = notesOn(s, project), selected = travelling(await notes.load())
  const goes = all.flatMap((m) => m.goes ?? []), ids = new Set(goes.map((m) => m.id))
  const document = travels(doc, new Set(doc.models.map((m) => m.id).filter((id) => !ids.has(id))))
  // Said also when there is none left and there were some the last time: they were deleted here. Else nothing is said of them,
  // which a Studio online that is older reads too.
  const told = characters.length > 0 || !!into?.characters
  const list: Contents = { format: 1, studio: STUDIO, name, document: { hash: hash(document), bytes: document.length }, models: goes, ...(into && { into: { project: into.project, ...(into.since && { since: into.since }), from: project, without: told ? without : without.filter((id) => !left.includes(id)) } }) }
  const from = new Map(characters.flatMap((c) => (c.goes ? [...c.from] : [])))
  const out: Omit<Pack, 'list' | 'bytes'> = {
    name, revision: at, saved, document, models: all.map((m) => m.model), from, notes: { count: selected.length, go: withNotes },
    characters: characters.map(({ id, label, bytes, finished, cannot }) => ({ id, name: label, bytes, finished, ...(cannot && { cannot }) })),
  }
  if (told) Object.assign(list, { format: 2, characters: characters.flatMap((c) => c.goes ?? []) })
  try {
    if (withNotes && out.notes.count) {
      const all = await notesOf(s, project, notes, selected).catch((e) => void Object.assign(out.notes, { cannot: codeOf(e) }))
      if (all) Object.assign(list, { format: 2, notes: all.list })
      for (const [h, f] of all?.from ?? []) from.set(h, f)
    }
    ensure(goes.length <= COUNTS.models && (list.characters?.length ?? 0) <= COUNTS.characters && withinLimits(list) && Buffer.byteLength(JSON.stringify(list)) <= LIST_LIMIT, 'SEND_MANY')
    ensure(document.length <= DOCUMENT_LIMIT, 'BODY_LIMIT')
    readDocument(openJson(document))
    const read = readContents(list) // as it is read where it arrives, so that its fingerprint is the same
    return { ...out, list: read, bytes: bytesOf(read) }
  } catch (e) {
    return { ...out, list, bytes: bytesOf(list), cannot: codeOf(e) }
  }
}

// ---- The last time ----

/** What a project had in common with one online after the last delivery, whichever way that went (sending.ts and fetching.ts write it into the project's log). */
export interface Common {
  at: number
  delivery: string
  event: 'sent' | 'brought'
  site: string
  account: string
  revision: number
  there: { project: string }
  document: string
  models?: Since['models']
  without?: string[]
  characters?: boolean
  notes?: boolean
  beside?: string
}
export async function lastOf(s: Store, project: string, site: string, account: string | undefined, there?: string): Promise<Common | undefined> {
  for (const { created, event, subject, detail } of await s.all("select created,event,subject,detail from audit_events where project=? and event in ('sent','brought') order by seq desc limit 200", project)) {
    const it = JSON.parse(detail as string)
    if (it.site === site && it.account === account && (!there || it.there.project === there)) return { ...it, at: Number(created), event, delivery: subject }
  }
}
