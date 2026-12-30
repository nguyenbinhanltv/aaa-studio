// A project that comes whole from another Studio of the same person (docs/planning/project-online.md): what is said of it
// before it comes, its files on their way in, and how it is put in place: as a new project, or joined with one that is
// there. It knows neither who sends it nor who allowed it: that is deliveries.ts, on the server.
//
// Nothing that is said is believed. The list has a form of its own; each file is counted, hashed and looked at as one that a
// person adds in the browser; the document is read as a save is, and names the same models as the list the person saw.
import { z, ZodError } from 'zod'
import { canonical, join, type Joinable, type Question, type Side } from '../../packages/project-api/join.ts'
import { keeping, register } from './catalog.ts'
import { asBefore, CHARACTER, checkParts, FILES, filesOf as filesOfOne, partOf, type Placing, put, readState, standing, STATE_LIMIT, type Taken, type Touched } from './characters.ts'
import { alike, choiceOf, clean, entryKey, open, read as valueOf, tell, touched, type Key, type Names, type Told } from './changes.ts'
import { digest, ensure, Fault, fingerprint, hash, id, nameOf, objectOf, type FileReads, type Files, type Store, type Tx } from './db.ts'
import { firstSave, hasRevision, holds, joinedSave, printed, printOf, readDocument, type Doc } from './editor.ts'
import { openJson } from './json.ts'
import { DELIVERY_MAPS, PROJECT_ONLY_PARTS } from './motions.ts'
import { joinNotes, NOTE_ID, STATUS, type Note, type Status } from './notes.ts'
import { notesOn, rowNotes } from './notes-rows.ts'
import { insertProject, projectInput } from './projects.ts'
import { packageContents } from './registry.ts'
import { checkRights, rights, termsOf, type Rights } from './rights.ts'
import { checkGlb, kept, MODEL_LIMIT, takeFile } from './uploads.ts'

/** All notes of a project together, and one picture (tools/vite-studio-notes.ts takes no more in one call). */
export const NOTES_LIMIT = 8e6, PICTURE_LIMIT = 12e6
/** The most of each in one delivery, and the largest list. */
export const COUNTS = { models: 100, characters: 100, notes: 5000 }, LIST_LIMIT = 2_000_000
/** The project.json of all characters together, counted for each that has it; and all pictures of notes. */
export const STATES_LIMIT = 32e6, PICTURES_LIMIT = 200e6
export const withinLimits = (c: Pick<Contents, 'characters' | 'notes'>) =>
  (c.characters ?? []).reduce((sum, x) => sum + x.state.bytes, 0) <= STATES_LIMIT && (c.notes?.pictures ?? []).reduce((sum, p) => sum + p.bytes, 0) <= PICTURES_LIMIT

/** The largest document: what a save may bring. */
export const DOCUMENT_LIMIT = 32e6
const words = (most: number) => z.string().trim().min(1).max(most)
const model = z.string().regex(/^local-[a-f0-9-]{36}$/)
const file = { hash: digest, bytes: z.number().int().positive() }
const upTo = (most: number) => ({ ...file, bytes: file.bytes.max(most) })
const character = z.strictObject({
  id: z.string().regex(CHARACTER), label: words(200), print: digest, finished: z.boolean(),
  state: z.strictObject(upTo(STATE_LIMIT)), files: z.array(z.strictObject(upTo(MODEL_LIMIT))).max(FILES),
  thumbs: z.array(z.strictObject({ name: z.string().regex(/^(custom|snapshot)\.(png|jpg|webp|gif|mp4|webm)$/), ...upTo(MODEL_LIMIT) })).max(2),
  vrm: z.strictObject(upTo(MODEL_LIMIT)).optional(),
})
/** The list of what comes. The person reads it and says yes to exactly this. */
const form = z.strictObject({
  format: z.union([z.literal(1), z.literal(2)]).describe('2: with characters or notes, which the first Studios online did not take.'),
  studio: words(40).describe('The version of the Studio that sends it.'),
  name: words(80).describe('What the project is called there.'),
  document: z.strictObject({ ...file, bytes: file.bytes.max(DOCUMENT_LIMIT) }),
  models: z.array(z.strictObject({ id: model, label: words(120), ...file, bytes: file.bytes.max(MODEL_LIMIT), rights })).max(COUNTS.models),
  into: z.strictObject({
    project: id,
    from: id.describe('The project it is there.'),
    since: digest.optional().describe('The document that came from there the last time.'),
    without: z.array(z.union([model, z.string().regex(CHARACTER)])).max(200).describe('Models and characters of it that stay there: nothing is said of them.'),
  }).optional().describe('The project here that it is joined with. Left out: a new one.'),
  characters: z.array(character).max(COUNTS.characters).optional().describe('Those of the workshop. Left out: nothing is said of them.'),
  notes: z.strictObject({
    ...upTo(NOTES_LIMIT), count: z.number().int().positive().max(COUNTS.notes),
    pictures: z.array(z.strictObject({ note: z.string().regex(NOTE_ID), ...upTo(PICTURE_LIMIT) })).max(COUNTS.notes),
  }).optional().describe('The notes on frames, all in one file, and their pictures.'),
})
export type Contents = z.infer<typeof form>
export const contents = form
  .refine((c) => new Set(c.models.map((m) => m.id)).size === c.models.length, { path: ['models'], message: 'Two models have the same id' })
  .refine((c) => c.models.every(({ rights: r }) => r.scope !== 'redistributable' || (r.author && r.licence)), { path: ['models'], message: 'A model that may be shared needs its maker and its licence' })
  .refine((c) => {
    let kept = true
    JSON.stringify(c, (_, v) => (typeof v === 'string' && v !== clean(v) && (kept = false), v))
    return kept
  }, { message: 'A name holds a NUL or half a character, which the store does not keep' })
  .refine((c) => ![...c.models, ...(c.characters ?? [])].some((m) => c.into?.without.includes(m.id)), { path: ['into', 'without'], message: 'What comes cannot be one that stays there' })
  .refine((c) => (c.format === 2) === !!(c.characters || c.notes), { path: ['format'], message: 'Characters and notes are of the second form' })
  .refine((c) => new Set(c.characters?.map((x) => x.id)).size === (c.characters?.length ?? 0) && new Set(c.notes?.pictures.map((x) => x.note)).size === (c.notes?.pictures.length ?? 0), { path: ['characters'], message: 'Two characters, or two pictures, are the same one\'s' })
  .refine((c) => (c.characters ?? []).every((x) => new Set(x.thumbs.map((f) => f.name.split('.')[0])).size === x.thumbs.length && new Set(x.files.map((f) => f.hash)).size === x.files.length), { path: ['characters'], message: 'A character has one file twice' })
  .refine(withinLimits, { path: ['characters'], message: 'The characters or the pictures of notes are too large together' })
  .refine((c) => filesOf(c).size === new Set(all(c).map((f) => f.hash + f.bytes)).size, { path: ['models'], message: 'One file has two sizes' })
export function readContents(input: unknown): Contents {
  // A later form is no mistake of the caller's: this Studio is the older one.
  ensure(!(Number((input as { format?: unknown } | null)?.format) > 2), 'DELIVERY_NEWER')
  return contents.parse(input)
}
/** What a file of the list is. "part": of a character of the workshop. */
export type Kind = 'document' | 'model' | 'state' | 'part' | 'notes' | 'picture'
const all = (c: Contents): { hash: string; bytes: number; as: Kind }[] => [
  { ...c.document, as: 'document' }, ...c.models.map(({ hash, bytes }) => ({ hash, bytes, as: 'model' as const })), ...(c.characters ?? []).flatMap(filesOfOne),
  ...(c.notes ? [{ hash: c.notes.hash, bytes: c.notes.bytes, as: 'notes' as const }, ...c.notes.pictures.map(({ hash, bytes }) => ({ hash, bytes, as: 'picture' as const }))] : []),
]
/** Each file once, by its SHA-256, with all that it is: a finished character may be a saved model too. */
export function filesOf(c: Contents) {
  const files = new Map<string, { bytes: number; as: Set<Kind> }>()
  for (const { hash, bytes, as } of all(c)) if (files.has(hash)) files.get(hash)!.as.add(as)
  else files.set(hash, { bytes, as: new Set([as]) })
  return files
}
export const bytesOf = (c: Contents) => [...filesOf(c).values()].reduce((sum, f) => sum + f.bytes, 0)

/** The document as it came stands beside the project's objects, and stays: the next delivery compares with it. */
const documentOf = (project: string, h: string) => nameOf(project, 'delivered', digest.parse(h) + '.json')
/** What is read at the end, and not kept as it came, stands in a folder of its own until then. */
export const arrivingOf = (project: string) => nameOf(project, 'arriving')
const arriving = (project: string, h: string) => `${arrivingOf(project)}/${digest.parse(h)}`
const PLACE: Record<Kind, (project: string, h: string) => string> = { document: documentOf, model: objectOf, part: partOf, state: arriving, notes: arriving, picture: arriving }
const FOLDERS: Record<Kind, string[]> = { document: ['delivered'], model: ['objects'], part: ['avatars', 'files'], state: ['arriving'], notes: ['arriving'], picture: ['arriving'] }
const placesOf = (project: string, h: string, f: { as: Set<Kind> }) => [...new Set([...f.as].map((kind) => PLACE[kind](project, h)))]
/** Notes here that have a picture. Theirs stays, whatever comes. */
const pictured = async (s: Store, project: string) => new Set((await notesOn(s, project).load()).flatMap((n) => (n.shot ? [n.id] : [])))
/** The files of the list that are not here and are needed. It looks at this project alone: whether the account has such a file
 *  elsewhere, or somebody else has, is not said. */
export async function missing(s: Store, project: string, c: Contents) {
  const listed = filesOf(c), had = c.notes?.pictures.length ? await pictured(s, project) : undefined
  if (had) {
    const needed = new Set(c.notes!.pictures.filter((p) => !had.has(p.note)).map((p) => p.hash))
    for (const [h, f] of listed) if (f.as.has('picture') && !needed.has(h) && f.as.delete('picture') && !f.as.size) listed.delete(h)
  }
  const folders = new Set([...listed.values()].flatMap((f) => [...f.as]).map((kind) => nameOf(project, ...FOLDERS[kind])))
  const here = new Map((await Promise.all([...folders].map((f) => s.files.list(f)))).flat().map((f) => [f.name, f.bytes]))
  return [...listed].filter(([h, f]) => placesOf(project, h, f).some((name) => here.get(name) !== f.bytes)).map(([h]) => h)
}

/** What a list of here is made of, put where `placed` finds it, until the delivery is over: a character, a note's picture and
 *  the document are other ones after the next save. */
export async function putAside(files: Files, project: string, { list, document, from }: { list: Contents; document: Buffer; from: Map<string, Buffer | string> }) {
  for (const [h, f] of filesOf(list))
    for (const place of placesOf(project, h, f)) {
      if (await files.has(place)) continue
      const it = f.as.has('document') ? document : from.get(h)
      ensure(it !== undefined, 'MISSING_ARTIFACT')
      const parts = (async function* () { yield* Buffer.isBuffer(it) ? [it] : kept(files, it, { hash: h, bytes: f.bytes }) })()
      await takeFile(files, parts, { most: Math.max(DOCUMENT_LIMIT, MODEL_LIMIT), expected: { hash: h, bytes: f.bytes }, to: () => place, check: async () => {} })
    }
}
/** One file of a list that was put aside. */
export function placed(files: FileReads, project: string, c: Contents, h: string) {
  const f = filesOf(c).get(h)
  ensure(f, 'DELIVERY_UNLISTED')
  return { bytes: f.bytes, parts: kept(files, placesOf(project, h, f)[0], { hash: h, bytes: f.bytes }) }
}

/** Whether the document is one this Studio can read, with the models of the list under the same names. */
function read(json: Buffer, c: Contents): Doc {
  let doc: Doc
  try {
    doc = readDocument(openJson(json))
  } catch (e) {
    if (e instanceof ZodError || e instanceof SyntaxError || e instanceof Fault) throw new Fault('DELIVERY_NEWER')
    throw e
  }
  // A readable document with project-only data is an invalid delivery, not an unknown document format.
  for (const id of PROJECT_ONLY_PARTS) ensure(!Object.hasOwn(doc.extensions, id), 'DELIVERY_MISMATCH')
  const said = new Map(c.models.map((m) => [m.id, m.label]))
  ensure(doc.models.length === said.size && doc.models.every((m) => said.get(m.id) === m.label.trim()) && new Set(doc.models.map((m) => m.id)).size === said.size, 'DELIVERY_MISMATCH')
  return doc
}
/** Opens a large JSON: nobody is served meanwhile, so the server gives turns for it (deliveries.ts there). */
export type Turn = <T>(work: () => Promise<T>) => Promise<T>
const atOnce: Turn = (work) => work()
/** One file of the list, as it comes. Another one than was said is not kept. */
export async function takeListed(files: Files, project: string, c: Contents, h: string, parts: AsyncIterable<Buffer>, length?: string, turn = atOnce) {
  const f = filesOf(c).get(h)
  ensure(f, 'DELIVERY_UNLISTED')
  const shared = c.models.some((m) => m.hash === h && m.rights.scope === 'redistributable'), [place, ...more] = placesOf(project, h, f)
  await takeFile(files, parts, {
    most: Math.max(DOCUMENT_LIMIT, MODEL_LIMIT), length, expected: { hash: h, bytes: f.bytes }, to: () => place,
    async check(size, part) {
      const opened = (work: (json: Buffer) => void) => turn(async () => work(await part(0, size)))
      if (f.as.has('document')) await opened((json) => void read(json, c))
      if (f.as.has('model')) {
        const glb = await checkGlb(size, part)
        ensure(!shared || !termsOf(glb).forbids, 'RIGHTS_FORBIDDEN')
      }
      if (f.as.has('state')) for (const one of c.characters!) if (one.state.hash === h) await opened((json) => void readState(json, one))
      if (f.as.has('notes')) await opened((json) => void notesIn(json, c))
      if (f.as.has('picture')) ensure((await part(0, 3)).equals(JPEG), 'DELIVERY_MISMATCH')
    },
  })
  // The same bytes stand for two things: they are kept for each.
  for (const name of more) await takeFile(files, kept(files, place, { hash: h, bytes: f.bytes }), { most: MODEL_LIMIT, expected: { hash: h, bytes: f.bytes }, to: () => name, check: async () => {} })
}
/** Of what is `left` to come, the files that stand here already in the characters' own folders (characters.ts, going): they are
 *  not sent again. One that cannot be taken from there just now comes like the others. */
export async function takeOwn(files: Files, project: string, c: Contents, left: Set<string>, own: Iterable<[string, Buffer | string]>) {
  const listed = filesOf(c)
  for (const [h, it] of own) {
    if (!left.has(h)) continue
    const { bytes } = listed.get(h)!
    try {
      await takeListed(files, project, c, h, (async function* () { yield* Buffer.isBuffer(it) ? [it] : kept(files, it, { hash: h, bytes }) })(), String(bytes))
      left.delete(h)
    } catch {}
  }
}
const JPEG = Buffer.from([0xff, 0xd8, 0xff])
const at = z.string().min(10).max(40), status = z.enum(Object.keys(STATUS) as [Status, ...Status[]])
const noteForm = z.array(z.looseObject({
  id: z.string().regex(NOTE_ID), created: at, updated: at, status, text: z.string().max(100_000), item: z.string().max(200), itemName: z.string().max(200), reply: z.string().max(100_000).optional(),
  history: z.array(z.strictObject({ at, status: z.string().max(40), text: z.string().max(100_000).optional(), by: z.string().max(200).optional() })).max(10_000).optional(),
}))
/** Notes as they travel. Whether one has a picture says the list: its name there, and a copy inside the note, stay behind. */
export const readNotes = (input: unknown): Note[] => noteForm.parse(input).map(({ shot, thumb, ...n }) => n as Note)
/** The notes as they came: as many as the list says, and a picture for no other. */
function notesIn(json: Buffer, c: Contents): Note[] {
  let notes: Note[]
  try {
    notes = readNotes(openJson(json))
  } catch (e) {
    if (e instanceof ZodError || e instanceof SyntaxError || e instanceof Fault) throw new Fault('DELIVERY_NEWER')
    throw e
  }
  const ids = new Set(notes.map((n) => n.id))
  ensure(notes.length === c.notes!.count && ids.size === notes.length && c.notes!.pictures.every((p) => ids.has(p.note)), 'DELIVERY_MISMATCH')
  return notes
}

// ---- Joined with a project that is there ----

/** What is known of the other side from the last time: the document that came, and each model and each character by its name
 *  and by what tells it from another. One that was kept back stands as it was before that. */
export interface Since {
  document: string
  models: Record<string, { label: string; print: string }>
}
/** `before`: what was known until this one came. */
export function sinceOf(c: Contents, before?: Since): Since {
  // An older Studio, and one that keeps all of them back, says nothing of characters: they stand as they were.
  const silent = c.characters ? [] : Object.keys(before?.models ?? {}).filter((id) => CHARACTER.test(id))
  const kept = [...(c.into?.without ?? []), ...silent].flatMap((id) => (before && Object.hasOwn(before.models, id) ? [[id, before.models[id]] as const] : []))
  return { document: c.document.hash, models: Object.fromEntries([...kept, ...c.models.map((m) => [m.id, { label: m.label, print: printOf(m.hash, m.rights) }] as const), ...(c.characters ?? []).map((x) => [x.id, { label: x.label, print: x.print }] as const)]) }
}
/** A change, and of a model or an entry of a tool what makes it another one: a number of a version says nothing to a person. */
export interface Change extends Omit<Told, 'change'> {
  change: Told['change'] | 'character'
  /** Another file; what it may be used for now; and what it is called now. */
  file?: boolean
  rights?: Rights
  label?: string
  /** The first values that differ from the other side's. */
  detail?: string
}
/** What both sides changed since the last time. `there`: what the project here has; `of`: these two values, so that an answer
 *  counts for nothing else. */
export interface Ask {
  field: string
  here: Change
  there: Change
  of: string
}
/** What the person said: which side to keep, for each `field`. */
export type Answers = Record<string, { keep: 'here' | 'there'; of: string }>
export interface Compared {
  /** What would be another in the project than it is now, whatever is answered. */
  changes: Change[]
  asks: Ask[]
  /** What differs from what comes and stays as it is here, the first of them, and how many more: it was changed here alone,
   *  or the person said so. */
  stays: Change[]
  more: number
  /** Whether anything came from there before, as this Studio knows it. */
  before: boolean
  /** The characters that come as other ones than the last time, and which stood here then: whatever is answered. */
  takes: string
  /** By how many characters the project grows, with the answers there are. */
  grows: number
}
/** So many things may differ. Nobody reads more on one page, and each is written down with the revision. */
const MOST = 2000, NAMED = 60
type Came = { doc: Doc; last?: { doc: Doc; models: Since['models'] } }
/** The document that came, and the one before it. */
async function came(files: Files, project: string, c: Contents, since: Since | undefined): Promise<Came> {
  const get = async (h: string) => {
    const json = await files.get(documentOf(project, h))
    ensure(hash(json) === h, 'CHECKSUM_FAILED')
    return json
  }
  const doc = read(await get(c.document.hash), c)
  if (!since || !(await files.has(documentOf(project, since.document)))) return { doc }
  return { doc, last: { doc: readDocument(openJson(await get(since.document))), models: since.models } }
}
const EMPTY: Joinable<string> = { note: '', labels: {}, removed: [], view: '', models: [], extensions: {} }
/** Every document has the four parts of its first form, written or not (editor.ts): an empty one is none. */
const plain = <D extends Joinable<any>>(d: D): D => ({ ...d, extensions: Object.fromEntries(Object.entries(d.extensions).filter(([id, part]) => DELIVERY_MAPS.has(id) || PROJECT_ONLY_PARTS.has(id) || part.version !== 1 || part.data !== '')) })
const keyOf = (q: Question<string>): Key => {
  switch (q.of) {
    case 'note': return { change: 'note', id: 'note' }
    case 'label': return { change: 'asset-name', id: q.id }
    case 'model-label': return { change: 'name', id: q.id }
    case 'entry': return entryKey(q.id, q.entry)
    case 'part': return { change: 'part', id: q.id }
    case 'view': throw Error('the view does not travel')
    default: return { change: 'model', id: q.id }
  }
}
/** What a question is called, for its answer: no two have one name, whatever stands in the ids. */
const fieldOf = (q: Question<string>) => (q.of === 'entry' ? `entry ${q.id} ${q.entry}` : 'id' in q ? `${q.of} ${q.id}` : q.of)
/** Of a tool whose part is known here entries can be told apart: at the version this Studio reads, and with names that can be
 *  written down. */
const isMap = (id: string, ...sides: Joinable<string>[]) => DELIVERY_MAPS.has(id) && sides.every(({ extensions: { [id]: part } }) => !part || (part.version === 1 && !!open(part)))
/** The first values in which two entries of a tool differ, for a choice between them. */
function apart(a: unknown, b: unknown): (string | undefined)[] {
  const flat = (v: unknown, at = '', out = new Map<string, string>()) => {
    if (out.size > 2000) return out
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) flat(x, at ? at + '.' + k : k, out)
    else if (v !== undefined) out.set(at, typeof v === 'string' ? v : JSON.stringify(v))
    return out
  }
  const sides = [flat(a), flat(b)], keys = [...new Set(sides.flatMap((m) => [...m.keys()]))].filter((k) => sides[0].get(k) !== sides[1].get(k))
  if (!keys.length) return []
  return sides.map((m) => keys.slice(0, 3).map((k) => `${k} ${(m.get(k) ?? '–').slice(0, 40)}`.trim().slice(0, 90)).join(', ') + (keys.length > 3 ? ', …' : ''))
}
/** What is known of a model on one side; of the last time only its name and its print. */
interface Held { label: string; print: string; hash?: string; rights?: Rights }
const sameRights = (a: Rights, b: Rights) => a.scope === b.scope && a.author === b.author && a.source === b.source && a.licence === b.licence
function about(told: Change, own: Held | undefined, other: Held | undefined): Change {
  if (told.change !== 'model' || told.how === 'removed' || !own) return told
  const out: Change = { ...told, ...(other && { name: other.label }), ...(other && other.label !== own.label && { label: own.label }) }
  if (own.print === other?.print) return out
  return { ...out, file: !other || own.hash !== other.hash, ...(own.rights && !(other?.rights && sameRights(own.rights, other.rights)) && { rights: own.rights }) }
}
/** Taken out there, and here in the project. With nothing known of the last time, nobody can say who changed it. */
const OUT = fingerprint('taken out')
function joined(project: string, c: Contents, { doc, last }: Came, now: Awaited<ReturnType<typeof printed>>, said: Answers, named?: Names) {
  const say = (keys: Key[], a: Joinable<string>, b: Joinable<string>): Change[] => tell(project, keys, a, b, named)
  const comes = new Map(c.models.map((m) => [m.id, { label: m.label, print: printOf(m.hash, m.rights), hash: m.hash, rights: m.rights }])), stays = new Set(c.into?.without)
  const theirs = plain(now.prints), base = last ? plain({ ...last.doc, view: '', models: Object.entries(last.models).flatMap(([id, m]) => (CHARACTER.test(id) ? [] : [{ id, label: m.label, rev: m.print }])) }) : EMPTY
  // Of a model that stays there nothing is said: it is as it was the last time.
  const mine = plain({ ...doc, view: '', models: [...doc.models.map((m) => ({ ...m, rev: comes.get(m.id)!.print })), ...base.models.filter((m) => stays.has(m.id))] })
  const answer = (field: string, of: string): Side | undefined => {
    const it = Object.hasOwn(said, field) ? said[field] : undefined
    return it?.of === of ? (it.keep === 'here' ? 'mine' : 'theirs') : undefined
  }
  // A map that is not written there is an empty one: all of it was taken out.
  for (const id of DELIVERY_MAPS) if (!mine.extensions[id] && (base.extensions[id] || theirs.extensions[id]) && isMap(id, base, theirs)) mine.extensions[id] = { version: 1, data: id === 'cue-levels' ? {} : '' }
  // A delivery never conveys edits, even between two accounts of the same person. An absent
  // entry here does not mean the sender requested deletion of an editor's work at the other end.
  for (const id of PROJECT_ONLY_PARTS) {
    if (theirs.extensions[id]) mine.extensions[id] = theirs.extensions[id]
    else delete mine.extensions[id]
  }
  const here = new Set(theirs.removed), out = new Map(last ? [] : mine.removed.filter((id) => !here.has(id)).map((id) => [id, answer('removed ' + id, OUT)]))
  mine.removed = mine.removed.filter((id) => !out.has(id) || out.get(id) === 'mine')

  const seen = (q: Question<string>) => fingerprint([q.mine ?? null, q.theirs ?? null])
  const { state, questions } = join(base, mine, theirs, {
    entries: (id) => isMap(id, base, mine, theirs), same: alike, strangers: true,
    choices: (q) => (Object.hasOwn(said, fieldOf(q)) ? answer(fieldOf(q), seen(q)) : undefined),
  })
  const keys = touched(theirs, state), taken = [...out].filter(([, side]) => !side).map(([id]) => id)
  ensure(keys.length + questions.length + taken.length <= MOST, 'DELIVERY_LIMIT')

  const known = (models: Joinable<string>['models'], held: (id: string) => Held | undefined) =>
    new Map(models.map(({ id, label, rev }): [string, Held] => {
      const it = held(id)
      return [id, { ...(it?.print === rev && it), label, print: rev }]
    }))
  const was = known(base.models, () => undefined), our = known(mine.models, (id) => comes.get(id)), their = known(theirs.models, (id) => now.held.get(id))
  const asks = (): Ask[] => [
    ...questions.map((q): Ask => {
      const key = keyOf(q)
      let [mine1] = say([key], base, mine), [theirs1] = say([key], base, theirs)
      if (q.of === 'note') [mine1.to, theirs1.to] = choiceOf(mine.note, theirs.note).map((t) => t || undefined)
      if (key.change === 'model') {
        const [a, b] = [our.get(key.id), their.get(key.id)]
        // Both have one: it is another file, or may be used for something else. Only one has it: it is not as it was.
        if (a && b) mine1.how = theirs1.how = 'changed'
        ;[mine1, theirs1] = [about(mine1, a && b ? { ...a, label: b.label } : a, b ?? was.get(key.id)), about(theirs1, b, a && b ? { ...a, label: b.label } : (a ?? was.get(key.id)))]
      }
      if (q.of === 'entry' && key.change !== 'level') [mine1.detail, theirs1.detail] = q.mine === undefined || q.theirs === undefined ? [] : apart(q.mine, q.theirs)
      return { field: fieldOf(q), here: mine1, there: theirs1, of: seen(q) }
    }),
    ...taken.map((id): Ask => ({ field: 'removed ' + id, here: { change: 'asset', id, how: 'removed' }, there: { change: 'asset', id, how: 'changed' }, of: OUT })),
  ]
  const compared = (): Omit<Compared, 'takes' | 'grows'> => {
    const name = (k: Key) => JSON.stringify([k.change, k.id]), asked = new Set([...questions.map(keyOf), ...taken.map((id): Key => ({ change: 'asset', id }))].map(name)), after = known(state.models, (id) => comes.get(id))
    const changes = keys.flatMap((k): Change[] => {
      if (k.change !== 'model') return asked.has(name(k)) ? [] : say([k], theirs, state)
      const own = after.get(k.id), other = their.get(k.id), called = asked.has(name({ change: 'name', id: k.id })) && own && other ? { ...own, label: other.label } : own
      if (!asked.has(name(k))) return say([k], theirs, state).map((t) => about(t, called, other))
      // Which file stays is asked; that it is called something else is not.
      return called && other && called.label !== other.label ? say([{ change: 'name', id: k.id }], theirs, state) : []
    }), note = changes.find((t) => t.change === 'note')
    if (note) [note.from, note.to] = choiceOf(theirs.note, state.note).map((t) => t || undefined)
    const other = touched(mine, state).filter((k) => !asked.has(name(k)) && !stays.has(k.id))
    return { changes, asks: asks(), stays: say(other.slice(0, NAMED), mine, state), more: Math.max(0, other.length - NAMED), before: !!last }
  }
  return { state, open: questions.length + taken.length, compared, writes: () => keys.map((k) => canonical([k, valueOf(state, k)])) }
}
/** What the characters are called: as here, and one that comes as it is called there. */
const namesOf = (c: Contents, here: Names): Names => new Map([...(c.characters ?? []).map((x) => [x.id, x] as const), ...here])
/** The characters of both sides, each as a whole: nobody can join two shapes of a face. The person is asked where both sides
 *  changed one. What `mine` does not say anything of, because an older Studio sends it, stays as it is. */
function characters(c: Contents, last: Came['last'], now: Map<string, { label: string; print: string }>, said: Answers) {
  type One = { label: string; print: string }
  const mine = new Map<string, One>((c.characters ?? []).map((x) => [x.id, x])), was = new Map<string, One>(c.characters ? Object.entries(last?.models ?? {}).filter(([id]) => CHARACTER.test(id)) : [])
  const changes: Change[] = [], asks: Ask[] = [], stays: Change[] = [], comes: { id: string; copy: boolean }[] = [], goes: string[] = [], seen: (string | null)[][] = []
  let grows = 0
  const how = (a: One | undefined, b: One | undefined): Change['how'] => (!a ? 'removed' : b ? 'changed' : 'added')
  for (const id of c.characters ? new Set([...mine.keys(), ...was.keys(), ...now.keys()]) : []) {
    const a = mine.get(id), b = was.get(id), there = now.get(id), name = (there ?? a ?? b)!.label
    const told = (x: One | undefined, other: One | undefined): Change => ({ change: 'character', id, name, how: how(x, other), ...(x && x.label !== name && { label: x.label }) })
    if (c.into?.without.includes(id) || a?.print === there?.print) continue
    const field = 'character ' + id, of = fingerprint([a?.print ?? null, there?.print ?? null]), clash = a?.print !== b?.print && there?.print !== b?.print
    const answer = Object.hasOwn(said, field) && said[field].of === of ? said[field].keep : undefined
    if (a?.print !== b?.print) seen.push([id, there?.print ?? null])
    if (clash && !answer) {
      const [x, y] = [told(a, b ?? there), told(there, b ?? a)]
      if (a && there) x.how = y.how = 'changed'
      asks.push({ field, here: x, there: y, of })
    } else if (a?.print === b?.print || answer === 'there') stays.push(told(there, a))
    else {
      changes.push(told(a, there))
      if (a) comes.push({ id, copy: clash && !!there })
      else goes.push(id)
      grows += a ? (clash || !there ? 1 : 0) : -1
    }
  }
  return { changes, asks, stays, comes, goes, grows, takes: seen.length ? fingerprint(seen) : '' }
}
/** Two documents are joined without a look at anything else: what fails once fails each time. */
function surely<T>(work: () => T): T {
  try {
    return work()
  } catch (e) {
    if (e instanceof Fault && e.message.startsWith('DELIVERY_')) throw e
    console.error('delivery: two documents cannot be joined:', (e as Error).message)
    throw new Fault('DELIVERY_NEWER')
  }
}
/** What came is joined with the project as it is now; nothing is written. `at`: the revision it was compared with. */
export async function compare(s: Store, project: string, c: Contents, since: Since | undefined, answers: Answers = {}, touched?: Touched): Promise<{ at: number; it: Compared }> {
  const it = await came(s.files, project, c, since)
  const [now, workshop] = await s.look(async (t) => [await printed(t, project), c.characters ? await asBefore(s, project, await standing(s, t, project), c.characters, touched) : new Map()] as const)
  return surely(() => {
    const { state, compared } = joined(project, c, it, now, answers, namesOf(c, workshop)), of = characters(c, it.last, workshop, answers), out = compared()
    ensure(holds(state), 'DELIVERY_LIMIT')
    return { at: now.head, it: { ...out, changes: [...of.changes, ...out.changes], asks: [...of.asks, ...out.asks], stays: [...of.stays, ...out.stays], takes: of.takes, grows: of.grows } }
  })
}
/** A project that came with the Studio is the same everywhere, and nothing else goes into it. */
export function meant(c: Contents, into: string | undefined) {
  ensure(c.into?.project === into, 'DELIVERY_ELSEWHERE')
  if (c.into) ensure(c.into.from === into || !(packageContents(into!) || packageContents(c.into.from)), 'DELIVERY_ELSEWHERE')
}
/** The yes: the answers, the revision that the page was compared with, whether anything was known of the last time, and what
 *  was to become of the characters. */
export interface Yes { keep: Answers; at: number; before: boolean; takes: string }
/** Joined with the project that is there, as one revision, or nothing of it. Refused with DELIVERY_ASKS when the person has to
 *  look again: where both changed the same and `keep` does not say what stays, and when a save since the yes makes this
 *  change something that did not stand on the page. `workshop`: what workshopOf made ready, which takes long for many files and
 *  needs no turn. */
export async function putInto(s: Store, { project, contents: c, by, delivery }: Omit<Arrived, 'name'>, since: Since | undefined, yes: Yes, ends: Ends, ready?: Workshop) {
  const it = await came(s.files, project, c, since), files = new Map(c.models.map((m) => [m.id, m]))
  ensure(yes.before === !!it.last, 'DELIVERY_ASKS')
  const workshop = ready ?? (await workshopOf(s, { project, contents: c, by, delivery }))
  for (const m of c.models) {
    // One that was here already did not come through the door, where each file is looked at.
    if (!(await s.get("select 1 from version_files where project=? and hash=? and name='model.glb' limit 1", project, m.hash))) await checkGlb(m.bytes, (start, length) => s.files.part(objectOf(project, m.hash), start, length))
    await checkRights(s, project, m.rights, m.hash)
  }
  return keeping(s, project, async (t, keep, counts) => {
    const was = await ends.before(t)
    if (was !== undefined) return was
    const now = await printed(t, project)
    // The page showed the project as it was then. When that cannot be read any more, they look at it as it is.
    const then = yes.at === now.head ? undefined : (await hasRevision(t, project, yes.at)) && (await printed(t, project, yes.at).catch((e) => {
      if (e instanceof Fault) return false as const
      throw e
    }))
    const { state, all } = surely(() => {
      const { state, open, writes } = joined(project, c, it, now, yes.keep), all = writes()
      ensure(!open, 'DELIVERY_ASKS')
      ensure(holds(state), 'DELIVERY_LIMIT')
      if (then !== undefined) {
        ensure(then, 'DELIVERY_ASKS')
        const stood = new Set(joined(project, c, it, then, yes.keep).writes())
        ensure(all.every((w) => stood.has(w)), 'DELIVERY_ASKS')
      }
      return { state, all }
    })
    const there = c.characters ? await asBefore(s, project, await standing(s, t, project), c.characters, ends.touched) : new Map(), of = characters(c, it.last, there, yes.keep)
    ensure(!of.asks.length && of.takes === yes.takes, 'DELIVERY_ASKS')
    const revision = all.length ? await joinedSave(t, keep, project, await register(t, project), now, state, files, (doc) => ({ by, action: 'deliver', delivery, changes: tell(project, touched(plain(now.doc), plain(doc)), now.doc, doc, namesOf(c, there)) })) : now.head
    if (!counts()) return revision // characters and notes are folders on a computer: they are written once
    const noted = await workshop.into(t, of, { seen: there, ...ends })
    await ends.after(t, revision, revision !== now.head || noted)
    return revision
  })
}
/** The characters and the notes that came, read and looked at before the transaction, which would wait for every one of them.
 *  `into` writes them in it, and says whether anything is another afterwards. */
export async function workshopOf(s: Store, { project, contents: c, by, delivery }: Omit<Arrived, 'name'>, turn = atOnce) {
  const get = async (h: string) => {
    const json = await s.files.get(arriving(project, h))
    ensure(hash(json) === h, 'CHECKSUM_FAILED')
    return json
  }
  for (const one of c.characters ?? []) {
    const files = await turn(async () => readState(await get(one.state.hash), one))
    await checkParts(s.files, project, one, files)
    if (one.vrm) await checkGlb(one.vrm.bytes, (start, length) => s.files.part(objectOf(project, one.vrm!.hash), start, length))
  }
  const notes = c.notes ? notesIn(await get(c.notes.hash), c) : [], shots = new Map(c.notes?.pictures.map((p) => [p.note, p.hash])), on = notesOn(s, project)
  // The picture that a note here has stays. One that lies there without a note is of a delivery that came to nothing.
  const had = shots.size ? await pictured(s, project) : new Set()
  for (const [note, h] of shots) if (!had.has(note)) await on.keepPicture(note, await get(h))
  return {
    async into(t: Tx, of: Pick<ReturnType<typeof characters>, 'comes' | 'goes'>, { seen, touched, touching }: Omit<Placing, 'delivery'>) {
      const day = new Date().toISOString().slice(0, 10), named = new Map(c.characters?.map((x) => [x.id, x]))
      const comes = of.comes.map(({ id, copy }): Taken => ({ character: named.get(id)!, state: () => get(named.get(id)!.state.hash), ...(copy && { copy: day }) }))
      if (comes.length || of.goes.length) await put(s, t, project, comes, of.goes, { seen, delivery, touched, touching })
      const other = notes.length > 0 && (await (s.folder('') === undefined ? rowNotes(t, project) : on).change((all) => {
        const was = JSON.stringify(all), at = new Map(all.map((n, i) => [n.id, i]))
        for (const n of notes) {
          const i = at.get(n.id), shot = shots.has(n.id) && { shot: `shots/${n.id}.jpg` }
          if (i === undefined) all.push({ ...n, ...shot })
          else all[i] = { ...joinNotes(all[i], n), ...(all[i].shot ? { shot: all[i].shot } : shot) }
        }
        const other = JSON.stringify(all) !== was
        if (other && s.folder('') !== undefined) touching?.({}) // the notes are a file there
        return other
      }))
      if (other || comes.length + of.goes.length) await t.audit(project, 'delivered', delivery, { by, characters: of.comes.map((x) => x.id), removed: of.goes, notes: other ? notes.length : 0 })
      return other || comes.length + of.goes.length > 0
    },
  }
}

export type Workshop = Awaited<ReturnType<typeof workshopOf>>

// ---- A new one ----

/** What else belongs to the same moment. `before`: when it says that this was done already, its revision is the answer. */
export interface Ends {
  before(t: Tx): Promise<number | undefined>
  /** `made`: it made this revision; else there was nothing to change. */
  after(t: Tx, revision: number, made: boolean): Promise<void>
  /** On a computer characters and notes are files, which no transaction takes back: what they were before an earlier try, and who
   *  is told before the first of them is another (characters.ts, Touched). */
  touched?: Touched
  touching?(was: Touched): void
}
export interface Arrived {
  project: string
  name: string
  contents: Contents
  /** The program that brings it, as the person knows it, and the delivery's id: the project's history says both. */
  by: string
  delivery: string
}
/** A new project out of what came: all of it at once, or nothing. */
export async function putInPlace(s: Store, { project, name, contents: c, by, delivery }: Arrived, ends: Ends) {
  const { doc } = await came(s.files, project, c, undefined), files = new Map(c.models.map((m) => [m.id, m]))
  // Looked at before the transaction, which would wait for every one of them: a file never changes.
  for (const m of c.models) await checkRights(s, project, m.rights, m.hash)
  const workshop = await workshopOf(s, { project, contents: c, by, delivery })
  return keeping(s, project, async (t, keep, counts) => {
    const was = await ends.before(t)
    if (was !== undefined) return was
    ensure(!(await t.get('select 1 from projects where id=?', project)), 'PROJECT_CONFLICT')
    await insertProject(t, projectInput.parse({ name }), project)
    const revision = await firstSave(t, keep, project, await register(t, project), doc, files, { by, action: 'deliver', delivery })
    await t.audit(project, 'created', project, { by, delivery })
    if (!counts()) return revision
    // An earlier try may have left characters of it on the shelf of this computer.
    await workshop.into(t, { comes: (c.characters ?? []).map(({ id }) => ({ id, copy: false })), goes: [] }, { seen: await standing(s, t, project), ...ends })
    await ends.after(t, revision, true)
    return revision
  })
}
