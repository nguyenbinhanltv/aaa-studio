// Two sides changed one working document of a project (docs/architecture/local.md#working-document), and both started from
// the same one. This joins them, field by field:
//   base    what both started from
//   mine    one side with its changes: a window of the Studio, or a project that comes from another Studio
//   theirs  the other: what the store holds now
// A field only one side changed takes that side; one both changed alike is no question. One that both changed differently
// is a question: it is named, with what each side has, and nothing is decided here. The caller asks, and joins again with
// the choices. The fields are the note, each asset's name, each removed asset, each model's name, version and presence,
// the saved view, and each tool's part, entry by entry where its entries stand alone.
//
// Pure, and without words: the Studio's window has its own (apps/studio/project/rebase.ts), and so has the server
// (apps/api/delivery.ts).
export type Part = { version: number; data: unknown }
export type Parts = Record<string, Part>
/** `Version`: what tells one file of a model from another. In one store that is its number. */
export interface Named<Version = number> {
  id: string
  label: string
  rev: Version
}
export interface Joinable<Version = number> {
  note: string
  labels: Record<string, string>
  removed: string[]
  view: string
  models: Named<Version>[]
  extensions: Parts
}
export type Side = 'mine' | 'theirs'
export type Choices = Record<string, Side>
/** What both sides changed, each to something else. What a side does not have is undefined there. */
export type Question<Version = number> = {
  /** note, view, labels.<asset>, models.<id>, models.<id>.rev, extensions.<part> or extensions.<part>.<entry>. */
  field: string
} & (
  | ({ of: 'note' | 'view' } & Sides<string>)
  | ({ of: 'label'; id: string } & Sides<string | undefined>)
  | ({ of: 'model-label'; id: string; was: Named<Version> } & Sides<string>)
  | ({ of: 'model-version'; id: string; was: Named<Version> } & Sides<Version>)
  | ({ of: 'model'; id: string; was: Named<Version> } & Sides<Named<Version> | undefined>)
  | ({ of: 'part'; id: string } & Sides<Part | undefined>)
  | ({ of: 'entry'; id: string; entry: string } & Sides<unknown>)
)
interface Sides<T> {
  base: T
  mine: T
  theirs: T
}
export interface Rules {
  /** Which side a question keeps: by its field, or by the question itself. */
  choices?: Choices | ((q: Question<any>) => Side | undefined)
  /** Whether two parts, or two entries, are the same: for who compares many large ones and can remember what they are. */
  same?(a: unknown, b: unknown): boolean
  /** Whether a part is a map whose entries stand alone; else it is one value. */
  entries(part: string): boolean
  /** The view was changed on purpose. Every save captures it, so a captured view alone is no change. */
  viewTouched?: boolean
  /** Whether two saved views show the same place. */
  sameView?(a: string, b: string): boolean
  /** The two sides come from two stores. A model that both have and the base does not is asked for where they differ; in one
   *  store it was put back on both sides, and is as the other side has it. */
  strangers?: boolean
}

/** The Studio's own parts that are maps by name or id. */
export const MAPS: ReadonlySet<string> = new Set(['cue-levels', 'vfx.presets', 'shader.presets', 'vfx.effects', 'vfx.placed', 'sfx.placed', 'motion.meant', 'motion.given', 'motion.team'])
/** The most characters one entry may take, of a part whose entries can be long: a motion that was written as text. */
export const ENTRY_LIMITS: Readonly<Record<string, number>> = { 'motion.given': 64000 }

/** JSON with every object's keys in order: two equal documents give one text whatever wrote them. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  ) ?? 'undefined'
}
export const same = (a: unknown, b: unknown) => a === b || canonical(a) === canonical(b)

/** A part as its entries, whichever way it is written down; undefined when it is no map. The empty text is an empty one. */
export function entriesOf(part: Part | undefined): Record<string, unknown> | undefined {
  if (!part) return {}
  let { data } = part
  if (typeof data === 'string') {
    if (!data) return {}
    try {
      data = JSON.parse(data)
    } catch {
      return
    }
  }
  return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : undefined
}
/** Whether no entry of a part is over the limit it may have. One so deep that it could be read and never be written again is. */
export function entriesFit(id: string, part: Part): boolean {
  const most = own(ENTRY_LIMITS, id)
  if (!most) return true
  try {
    return Object.values(entriesOf(part) ?? {}).every((entry) => (JSON.stringify(entry)?.length ?? 0) <= most)
  } catch {
    return false
  }
}

function resolver<V>({ choices, same: alike = same }: Pick<Rules, 'choices' | 'same'>) {
  const questions: Question<V>[] = []
  /** The value to keep. An open question is written down and gives `mine` for now. */
  const settle = <T>(field: string, base: T, mine: T, theirs: T, what: object, eq: (a: T, b: T) => boolean = alike): T => {
    if (eq(mine, theirs) || eq(theirs, base)) return mine
    if (eq(mine, base)) return theirs
    const q = { field, ...what, base, mine, theirs } as Question<V>
    const side = typeof choices === 'function' ? choices(q) : choices && own(choices, field)
    if (side) return side === 'mine' ? mine : theirs
    questions.push(q)
    return mine
  }
  return { questions, settle, alike }
}
type Resolver = Pick<ReturnType<typeof resolver<unknown>>, 'settle' | 'alike'>

const own = <T>(o: Record<string, T>, key: string): T | undefined => (Object.hasOwn(o, key) ? o[key] : undefined)
function part(r: Resolver, entries: Rules['entries'], id: string, base: Part | undefined, mine: Part | undefined, theirs: Part | undefined): Part | undefined {
  if (r.alike(mine, theirs) || r.alike(theirs, base)) return mine
  if (r.alike(mine, base)) return theirs
  const field = 'extensions.' + id
  // Entries can be told apart only when every side is at the same version.
  const versions = new Set([base, mine, theirs].flatMap((p) => (p ? [p.version] : [])))
  const [b, m, th] = [base, mine, theirs].map((p) => (versions.size === 1 && entries(id) ? entriesOf(p) : undefined))
  if (!b || !m || !th || !mine) return r.settle(field, base, mine, theirs, { of: 'part', id })
  const out = new Map<string, unknown>()
  for (const key of new Set([...Object.keys(th), ...Object.keys(m), ...Object.keys(b)])) {
    const v = r.settle(`${field}.${key}`, own(b, key), own(m, key), own(th, key), { of: 'entry', id, entry: key })
    if (v !== undefined) out.set(key, v)
  }
  const all = Object.fromEntries(out)
  return { version: mine.version, data: typeof mine.data === 'string' ? (out.size ? JSON.stringify(all) : '') : all }
}
/** One part alone. */
export function joinPart(id: string, base: Part | undefined, mine: Part | undefined, theirs: Part | undefined, entries: Rules['entries']) {
  const r = resolver<never>({})
  return { part: part(r, entries, id, base, mine, theirs), questions: r.questions }
}

/** `mine` on top of `theirs`. With questions left, `state` is not to be saved. */
export function join<V>(base: Joinable<V>, mine: Joinable<V>, theirs: Joinable<V>, o: Rules): { state: Joinable<V>; questions: Question<V>[] } {
  const r = resolver<V>(o)
  const note = r.settle('note', base.note, mine.note, theirs.note, { of: 'note' })

  const names = new Map<string, string>()
  for (const id of new Set([...Object.keys(theirs.labels), ...Object.keys(mine.labels), ...Object.keys(base.labels)])) {
    const label = r.settle<string | undefined>('labels.' + id, own(base.labels, id), own(mine.labels, id), own(theirs.labels, id), { of: 'label', id })
    if (label !== undefined) names.set(id, label)
  }
  const labels = Object.fromEntries(names)

  // In or out, one asset at a time: two sides that both changed one agree.
  const [b0, m0, t0] = [base, mine, theirs].map((s) => new Set(s.removed))
  const removed = [...new Set([...theirs.removed, ...mine.removed])].filter((id) => (m0.has(id) === b0.has(id) ? t0.has(id) : m0.has(id)))

  // A store keeps every version of every model, so each side may name, delete, put back or choose a version: the list is
  // theirs with what was done on this side.
  const models: Named<V>[] = []
  const was = new Map(base.models.map((m) => [m.id, m])),
    here = new Map(mine.models.map((m) => [m.id, m]))
  for (const their of theirs.models) {
    const { id } = their, b = was.get(id), m = here.get(id), field = 'models.' + id
    if (m) {
      const known = b ?? (o.strangers ? undefined : m)
      const label = r.settle<string>(field, known?.label as string, m.label, their.label, { of: 'model-label', id, was: b ?? their })
      const rev = r.settle<V>(field + '.rev', known?.rev as V, m.rev, their.rev, { of: 'model-version', id, was: b ?? their })
      models.push({ ...their, label, rev })
    } else if (!b || r.settle<Named<V> | undefined>(field, b, undefined, their, { of: 'model', id, was: b })) models.push(their)
  }
  const left = new Set(theirs.models.map((m) => m.id))
  for (const m of mine.models) {
    const b = was.get(m.id)
    // Not in the document before: put back, or new, on this side.
    if (!left.has(m.id) && (!b || r.settle<Named<V> | undefined>('models.' + m.id, b, m, undefined, { of: 'model', id: m.id, was: b }))) models.push(m)
  }

  // Every save captures the view: only one that was changed on purpose here speaks against theirs.
  const alike = o.sameView ?? ((a: string, b: string) => a === b)
  const view = o.viewTouched ? r.settle('view', base.view, mine.view, theirs.view, { of: 'view' }, alike) : alike(theirs.view, base.view) ? mine.view : theirs.view

  const extensions: Parts = {}
  for (const id of new Set([...Object.keys(theirs.extensions), ...Object.keys(mine.extensions)])) {
    const joined = part(r, o.entries, id, own(base.extensions, id), own(mine.extensions, id), own(theirs.extensions, id))
    if (joined) extensions[id] = joined
  }
  return { state: { note, labels, removed, view, models, extensions }, questions: r.questions }
}
