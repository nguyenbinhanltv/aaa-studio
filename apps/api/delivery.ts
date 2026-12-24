// A project that comes whole from another Studio of the same person (docs/planning/project-online.md): what is said of it
// before it comes, its files on their way in, and how it is put in place: as a new project, or joined with one that is
// there. It knows neither who sends it nor who allowed it: that is deliveries.ts, on the server.
//
// Nothing that is said is believed. The list has a form of its own; each file is counted, hashed and looked at as one that a
// person adds in the browser; the document is read as a save is, and names the same models as the list the person saw.
import { z, ZodError } from 'zod'
import { join, MAPS, type Joinable, type Question, type Side } from '../../packages/project-api/join.ts'
import { keeping, register } from './catalog.ts'
import { choiceOf, entryKey, tell, touched, type Key, type Told } from './changes.ts'
import { digest, ensure, Fault, fingerprint, hash, id, nameOf, objectOf, type Files, type Store, type Tx } from './db.ts'
import { firstSave, holds, joinedSave, printed, printOf, readDocument, type Doc } from './editor.ts'
import { openJson } from './json.ts'
import { insertProject, projectInput } from './projects.ts'
import { packageContents } from './registry.ts'
import { checkRights, rights, termsOf } from './rights.ts'
import { checkGlb, MODEL_LIMIT, takeFile } from './uploads.ts'

/** The largest document: what a save may bring. */
export const DOCUMENT_LIMIT = 32e6
const words = (most: number) => z.string().trim().min(1).max(most)
const model = z.string().regex(/^local-[a-f0-9-]{36}$/)
const file = { hash: digest, bytes: z.number().int().positive() }
/** The list of what comes. The person reads it and says yes to exactly this. */
const form = z.strictObject({
  format: z.literal(1),
  studio: words(40).describe('The version of the Studio that sends it.'),
  name: words(80).describe('What the project is called there.'),
  document: z.strictObject({ ...file, bytes: file.bytes.max(DOCUMENT_LIMIT) }),
  models: z.array(z.strictObject({ id: model, label: words(120), ...file, bytes: file.bytes.max(MODEL_LIMIT), rights })).max(100),
  into: z.strictObject({
    project: id,
    from: id.describe('The project it is there.'),
    since: digest.optional().describe('The document that came from there the last time.'),
    without: z.array(model).max(100).describe('Models of it that stay there: nothing is said of them.'),
  }).optional().describe('The project here that it is joined with. Left out: a new one.'),
})
export type Contents = z.infer<typeof form>
export const contents = form
  .refine((c) => new Set(c.models.map((m) => m.id)).size === c.models.length, { path: ['models'], message: 'Two models have the same id' })
  .refine((c) => c.models.every(({ rights: r }) => r.scope !== 'redistributable' || (r.author && r.licence)), { path: ['models'], message: 'A model that may be shared needs its maker and its licence' })
  .refine((c) => !JSON.stringify(c).includes('\\u0000'), { message: 'A name holds a NUL, which the store does not keep' })
  .refine((c) => filesOf(c).size === new Set([c.document, ...c.models].map((f) => f.hash + f.bytes)).size, { path: ['models'], message: 'One file has two sizes' })
export function readContents(input: unknown): Contents {
  // A later form is no mistake of the caller's: this Studio is the older one.
  ensure(!(Number((input as { format?: unknown } | null)?.format) > 1), 'DELIVERY_NEWER')
  return contents.parse(input)
}
/** Each file once, by its SHA-256. */
export function filesOf(c: Pick<Contents, 'document' | 'models'>) {
  const all = new Map<string, { bytes: number; model: boolean }>([[c.document.hash, { bytes: c.document.bytes, model: false }]])
  for (const m of c.models) if (!all.has(m.hash)) all.set(m.hash, { bytes: m.bytes, model: true })
  return all
}
export const bytesOf = (c: Contents) => [...filesOf(c).values()].reduce((sum, f) => sum + f.bytes, 0)

/** The document as it came stands beside the project's objects, and stays: the next delivery compares with it. */
const documentOf = (project: string, h: string) => nameOf(project, 'delivered', digest.parse(h) + '.json')
const placeOf = (project: string, h: string, model: boolean) => (model ? objectOf(project, h) : documentOf(project, h))
/** The files of the list that are not here. It looks at this project alone: whether the account has such a file elsewhere, or
 *  somebody else has, is not said. */
export async function missing(files: Files, project: string, c: Contents) {
  const here = new Map((await Promise.all(['objects', 'delivered'].map((f) => files.list(nameOf(project, f))))).flat().map((f) => [f.name, f.bytes]))
  return [...filesOf(c)].filter(([h, f]) => here.get(placeOf(project, h, f.model)) !== f.bytes).map(([h]) => h)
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
  const said = new Map(c.models.map((m) => [m.id, m.label]))
  ensure(doc.models.length === said.size && doc.models.every((m) => said.get(m.id) === m.label.trim()) && new Set(doc.models.map((m) => m.id)).size === said.size, 'DELIVERY_MISMATCH')
  return doc
}
/** One file of the list, as it comes. Another one than was said is not kept. */
export async function takeListed(files: Files, project: string, c: Contents, h: string, parts: AsyncIterable<Buffer>, length?: string) {
  const f = filesOf(c).get(h)
  ensure(f, 'DELIVERY_UNLISTED')
  const shared = f.model && c.models.some((m) => m.hash === h && m.rights.scope === 'redistributable')
  await takeFile(files, parts, {
    most: f.model ? MODEL_LIMIT : DOCUMENT_LIMIT, length, expected: { hash: h, bytes: f.bytes }, to: (hash) => placeOf(project, hash, f.model),
    async check(size, part) {
      if (!f.model) return read(await part(0, size), c)
      const glb = await checkGlb(size, part)
      ensure(!shared || !termsOf(glb).forbids, 'RIGHTS_FORBIDDEN')
    },
  })
}

// ---- Joined with a project that is there ----

/** How what came is told from what comes the next time: the document, and what tells each model's file from another. */
export interface Since {
  document: string
  models: Record<string, string>
}
export const sinceOf = (c: Contents): Since => ({ document: c.document.hash, models: Object.fromEntries(c.models.map((m) => [m.id, printOf(m.hash, m.rights)])) })
/** What both sides changed since the last time. `there`: what the project here has; `of`: these two values, so that an answer
 *  counts for nothing else. */
export interface Ask {
  field: string
  here: Told
  there: Told
  of: string
}
/** What the person said: which side to keep, for each `field`. */
export type Answers = Record<string, { keep: 'here' | 'there'; of: string }>
export interface Compared {
  /** What would be another in the project than it is now, whatever is answered. */
  changes: Told[]
  asks: Ask[]
  /** Whether anything came from there before, as this Studio knows it. */
  before: boolean
}
type Came = { doc: Doc; last?: { doc: Doc; models: Record<string, string> } }
/** The document that came, and the one before it. */
export async function came(files: Files, project: string, c: Contents, since: Since | undefined): Promise<Came> {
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
function joined(project: string, c: Contents, { doc, last }: Came, now: Awaited<ReturnType<typeof printed>>, answers: Answers) {
  const of = new Map(c.models.map((m) => [m.id, printOf(m.hash, m.rights)])), stays = new Set(c.into?.without)
  const base: Joinable<string> = last ? { ...last.doc, view: '', models: last.doc.models.flatMap((m) => (last.models[m.id] ? [{ ...m, rev: last.models[m.id] }] : [])) } : EMPTY
  // Of a model that stays there nothing is said: it is as it was the last time.
  const mine: Joinable<string> = { ...doc, view: '', models: [...doc.models.map((m) => ({ ...m, rev: of.get(m.id)! })), ...base.models.filter((m) => stays.has(m.id))] }
  const theirs = now.prints, seen = (q: Question<string>) => fingerprint([q.mine ?? null, q.theirs ?? null])
  const rules = { entries: (part: string) => MAPS.has(part) }, asked = join(base, mine, theirs, rules).questions
  const choices = Object.fromEntries(asked.flatMap((q): [string, Side][] => {
    const said = Object.hasOwn(answers, q.field) ? answers[q.field] : undefined
    return said?.of === seen(q) ? [[q.field, said.keep === 'here' ? 'mine' : 'theirs']] : []
  }))
  const { state, questions } = join(base, mine, theirs, { ...rules, choices })
  const asks = questions.map((q): Ask => {
    const key = keyOf(q), [here] = tell(project, [key], base, mine), [there] = tell(project, [key], base, theirs)
    if (q.of === 'note') [here.to, there.to] = choiceOf(mine.note, theirs.note).map((t) => t || undefined)
    return { field: q.field, here, there, of: seen(q) }
  })
  const open = new Set(questions.map((q) => JSON.stringify(keyOf(q))))
  const compared = (): Compared => {
    const changes = tell(project, touched(theirs, state).filter((k) => !open.has(JSON.stringify(k))), theirs, state), note = changes.find((c) => c.change === 'note')
    if (note) [note.from, note.to] = choiceOf(theirs.note, state.note).map((t) => t || undefined)
    return { changes, asks, before: !!last }
  }
  return { state, asks, compared }
}
/** What came is joined with the project as it is now; nothing is written. */
export async function compare(s: Store, project: string, c: Contents, since: Since | undefined, answers: Answers = {}): Promise<Compared> {
  const it = await came(s.files, project, c, since)
  const { state, compared } = await s.look(async (t) => joined(project, c, it, await printed(t, project), answers))
  ensure(holds(state), 'DELIVERY_LIMIT')
  return compared()
}
/** A project that came with the Studio is the same everywhere, and nothing else goes into it. */
export function meant(c: Contents, into: string | undefined) {
  ensure(c.into?.project === into, 'DELIVERY_ELSEWHERE')
  if (c.into) ensure(c.into.from === into || !(packageContents(into!) || packageContents(c.into.from)), 'DELIVERY_ELSEWHERE')
}
/** Joined with the project that is there, as one revision, or nothing of it. Where both changed the same, `answers` say what
 *  is kept; a question they do not answer is refused with DELIVERY_ASKS. */
export async function putInto(s: Store, { project, contents: c, by, delivery }: Omit<Arrived, 'name'>, since: Since | undefined, answers: Answers, ends: Ends) {
  const it = await came(s.files, project, c, since), files = new Map(c.models.map((m) => [m.id, m]))
  for (const m of c.models) await checkRights(s, project, m.rights, m.hash)
  return keeping(s, project, async (t, keep) => {
    const was = await ends.before(t)
    if (was !== undefined) return was
    const now = await printed(t, project), { state, asks } = joined(project, c, it, now, answers)
    ensure(!asks.length, 'DELIVERY_ASKS')
    ensure(holds(state), 'DELIVERY_LIMIT')
    const revision = !touched(now.prints, state).length ? now.head : await joinedSave(t, keep, project, await register(t, project), now, state, files, (doc) => ({ by, action: 'deliver', delivery, changes: tell(project, touched(now.doc, doc), now.doc, doc) }))
    await ends.after(t, revision)
    return revision
  })
}

// ---- A new one ----

/** What else belongs to the same moment. `before`: when it says that this was done already, its revision is the answer. */
export interface Ends {
  before(t: Tx): Promise<number | undefined>
  after(t: Tx, revision: number): Promise<void>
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
  return keeping(s, project, async (t, keep) => {
    const was = await ends.before(t)
    if (was !== undefined) return was
    ensure(!(await t.get('select 1 from projects where id=?', project)), 'PROJECT_CONFLICT')
    await insertProject(t, projectInput.parse({ name }), project)
    const revision = await firstSave(t, keep, project, await register(t, project), doc, files, { by, action: 'deliver', delivery })
    await t.audit(project, 'created', project, { by, delivery })
    await ends.after(t, revision)
    return revision
  })
}
