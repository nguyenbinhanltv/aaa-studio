// A project that comes whole from another Studio of the same person (docs/planning/project-online.md): what is said of it
// before it comes, its files on their way in, and how it is put in place: as a new project, or joined with one that is
// there. It knows neither who sends it nor who allowed it: that is deliveries.ts, on the server.
//
// Nothing that is said is believed. The list has a form of its own; each file is counted, hashed and looked at as one that a
// person adds in the browser; the document is read as a save is, and names the same models as the list the person saw.
import { z, ZodError } from 'zod'
import { canonical, join, MAPS, type Joinable, type Question, type Side } from '../../packages/project-api/join.ts'
import { keeping, register } from './catalog.ts'
import { alike, choiceOf, clean, entryKey, open, read as valueOf, tell, touched, type Key, type Told } from './changes.ts'
import { digest, ensure, Fault, fingerprint, hash, id, nameOf, objectOf, type Files, type Store, type Tx } from './db.ts'
import { firstSave, hasRevision, holds, joinedSave, printed, printOf, readDocument, type Doc } from './editor.ts'
import { openJson } from './json.ts'
import { insertProject, projectInput } from './projects.ts'
import { packageContents } from './registry.ts'
import { checkRights, rights, termsOf, type Rights } from './rights.ts'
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
  .refine((c) => {
    let kept = true
    JSON.stringify(c, (_, v) => (typeof v === 'string' && v !== clean(v) && (kept = false), v))
    return kept
  }, { message: 'A name holds a NUL or half a character, which the store does not keep' })
  .refine((c) => !c.models.some((m) => c.into?.without.includes(m.id)), { path: ['into', 'without'], message: 'A model that comes cannot be one that stays there' })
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

/** What is known of the other side from the last time: the document that came, and each model by its name and by what tells
 *  its file from another. One that was kept back stands as it was before that. */
export interface Since {
  document: string
  models: Record<string, { label: string; print: string }>
}
/** `before`: what was known until this one came. */
export function sinceOf(c: Contents, before?: Since): Since {
  const kept = (c.into?.without ?? []).flatMap((id) => (before && Object.hasOwn(before.models, id) ? [[id, before.models[id]] as const] : []))
  return { document: c.document.hash, models: Object.fromEntries([...kept, ...c.models.map((m) => [m.id, { label: m.label, print: printOf(m.hash, m.rights) }] as const)]) }
}
/** A change, and of a model or an entry of a tool what makes it another one: a number of a version says nothing to a person. */
export interface Change extends Told {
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
  stays: Told[]
  more: number
  /** Whether anything came from there before, as this Studio knows it. */
  before: boolean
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
const plain = <D extends Joinable<any>>(d: D): D => ({ ...d, extensions: Object.fromEntries(Object.entries(d.extensions).filter(([id, part]) => MAPS.has(id) || part.version !== 1 || part.data !== '')) })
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
const isMap = (id: string, ...sides: Joinable<string>[]) => MAPS.has(id) && sides.every(({ extensions: { [id]: part } }) => !part || (part.version === 1 && !!open(part)))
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
function about(told: Told, own: Held | undefined, other: Held | undefined): Change {
  if (told.change !== 'model' || told.how === 'removed' || !own) return told
  const out: Change = { ...told, ...(other && { name: other.label }), ...(other && other.label !== own.label && { label: own.label }) }
  if (own.print === other?.print) return out
  return { ...out, file: !other || own.hash !== other.hash, ...(own.rights && !(other?.rights && sameRights(own.rights, other.rights)) && { rights: own.rights }) }
}
/** Taken out there, and here in the project. With nothing known of the last time, nobody can say who changed it. */
const OUT = fingerprint('taken out')
function joined(project: string, c: Contents, { doc, last }: Came, now: Awaited<ReturnType<typeof printed>>, said: Answers) {
  const comes = new Map(c.models.map((m) => [m.id, { label: m.label, print: printOf(m.hash, m.rights), hash: m.hash, rights: m.rights }])), stays = new Set(c.into?.without)
  const theirs = plain(now.prints), base = last ? plain({ ...last.doc, view: '', models: Object.entries(last.models).map(([id, m]) => ({ id, label: m.label, rev: m.print })) }) : EMPTY
  // Of a model that stays there nothing is said: it is as it was the last time.
  const mine = plain({ ...doc, view: '', models: [...doc.models.map((m) => ({ ...m, rev: comes.get(m.id)!.print })), ...base.models.filter((m) => stays.has(m.id))] })
  const answer = (field: string, of: string): Side | undefined => {
    const it = Object.hasOwn(said, field) ? said[field] : undefined
    return it?.of === of ? (it.keep === 'here' ? 'mine' : 'theirs') : undefined
  }
  // A map that is not written there is an empty one: all of it was taken out.
  for (const id of MAPS) if (!mine.extensions[id] && (base.extensions[id] || theirs.extensions[id]) && isMap(id, base, theirs)) mine.extensions[id] = { version: 1, data: id === 'cue-levels' ? {} : '' }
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
      let [mine1] = tell(project, [key], base, mine) as Change[], [theirs1] = tell(project, [key], base, theirs) as Change[]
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
  const compared = (): Compared => {
    const name = (k: Key) => JSON.stringify([k.change, k.id]), asked = new Set([...questions.map(keyOf), ...taken.map((id): Key => ({ change: 'asset', id }))].map(name)), after = known(state.models, (id) => comes.get(id))
    const changes = keys.flatMap((k): Change[] => {
      if (k.change !== 'model') return asked.has(name(k)) ? [] : tell(project, [k], theirs, state)
      const own = after.get(k.id), other = their.get(k.id), called = asked.has(name({ change: 'name', id: k.id })) && own && other ? { ...own, label: other.label } : own
      if (!asked.has(name(k))) return tell(project, [k], theirs, state).map((t) => about(t, called, other))
      // Which file stays is asked; that it is called something else is not.
      return called && other && called.label !== other.label ? tell(project, [{ change: 'name', id: k.id }], theirs, state) : []
    }), note = changes.find((t) => t.change === 'note')
    if (note) [note.from, note.to] = choiceOf(theirs.note, state.note).map((t) => t || undefined)
    const other = touched(mine, state).filter((k) => !asked.has(name(k)) && !stays.has(k.id))
    return { changes, asks: asks(), stays: tell(project, other.slice(0, NAMED), mine, state), more: Math.max(0, other.length - NAMED), before: !!last }
  }
  return { state, open: questions.length + taken.length, compared, writes: () => keys.map((k) => canonical([k, valueOf(state, k)])) }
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
export async function compare(s: Store, project: string, c: Contents, since: Since | undefined, answers: Answers = {}): Promise<{ at: number; it: Compared }> {
  const it = await came(s.files, project, c, since)
  const now = await s.look((t) => printed(t, project))
  return surely(() => {
    const { state, compared } = joined(project, c, it, now, answers)
    ensure(holds(state), 'DELIVERY_LIMIT')
    return { at: now.head, it: compared() }
  })
}
/** A project that came with the Studio is the same everywhere, and nothing else goes into it. */
export function meant(c: Contents, into: string | undefined) {
  ensure(c.into?.project === into, 'DELIVERY_ELSEWHERE')
  if (c.into) ensure(c.into.from === into || !(packageContents(into!) || packageContents(c.into.from)), 'DELIVERY_ELSEWHERE')
}
/** The yes: the answers, the revision that the page was compared with, and whether anything was known of the last time. */
export interface Yes { keep: Answers; at: number; before: boolean }
/** Joined with the project that is there, as one revision, or nothing of it. Refused with DELIVERY_ASKS when the person has to
 *  look again: where both changed the same and `keep` does not say what stays, and when a save since the yes makes this
 *  change something that did not stand on the page. */
export async function putInto(s: Store, { project, contents: c, by, delivery }: Omit<Arrived, 'name'>, since: Since | undefined, yes: Yes, ends: Ends) {
  const it = await came(s.files, project, c, since), files = new Map(c.models.map((m) => [m.id, m]))
  ensure(yes.before === !!it.last, 'DELIVERY_ASKS')
  for (const m of c.models) {
    // One that was here already did not come through the door, where each file is looked at.
    if (!(await s.get("select 1 from version_files where project=? and hash=? and name='model.glb' limit 1", project, m.hash))) await checkGlb(m.bytes, (start, length) => s.files.part(objectOf(project, m.hash), start, length))
    await checkRights(s, project, m.rights, m.hash)
  }
  return keeping(s, project, async (t, keep) => {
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
    const revision = all.length ? await joinedSave(t, keep, project, await register(t, project), now, state, files, (doc) => ({ by, action: 'deliver', delivery, changes: tell(project, touched(plain(now.doc), plain(doc)), now.doc, doc) })) : now.head
    await ends.after(t, revision, revision !== now.head)
    return revision
  })
}

// ---- A new one ----

/** What else belongs to the same moment. `before`: when it says that this was done already, its revision is the answer. */
export interface Ends {
  before(t: Tx): Promise<number | undefined>
  /** `made`: it made this revision; else there was nothing to change. */
  after(t: Tx, revision: number, made: boolean): Promise<void>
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
    await ends.after(t, revision, true)
    return revision
  })
}
