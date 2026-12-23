// U4.5: field-wise rebase of the working document. Two windows may edit one project; the store refuses a save that
// starts from an older revision (STALE_BASE), and this file joins the two sides instead of asking for a copy by hand:
//   base    the document this window's edits started from
//   mine    this window's document with its edits
//   theirs  the document the store holds now
// A field only one side changed takes that side; one both changed alike is no question. A field both changed differently
// is a conflict: it is named, with what each side has, and nothing is decided here (the caller asks and calls again with
// the choices). The fields are the note, each asset's name, each removed asset, each model's name and presence, the
// saved view, and each tool's part, entry by entry where the tool says its entries stand alone (extensions.ts
// `entries`). It imports only extensions.ts and the words, so tests run it in Node (tests/project-rebase.mjs).
import { t } from '../lang'
import { extension, type Part, type Parts } from './extensions'
import type { Model, Workspace } from './session'

export type Side = 'mine' | 'theirs'
export type Choices = Record<string, Side>
export interface Conflict {
  /** note, view, labels.<asset>, models.<id>, extensions.<part> or extensions.<part>.<entry>. */
  field: string
  label: string
  /** What each side has, in words. */
  mine: string
  theirs: string
}
/** How the caller calls things; an id stands in for a name nobody gives. */
export interface Names {
  asset?(id: string): string | undefined
  entry?(part: string, key: string): string | undefined
  /** A saved view in a few words. */
  view?(view: string): string
}
export interface RebaseOptions {
  names?: Names
  choices?: Choices
  /** The person changed the view in this window. Every save captures it, so a captured view alone is no change. */
  viewTouched?: boolean
  /** Whether two saved views show the same place (place.ts). */
  sameView?(a: string, b: string): boolean
}

/** JSON with every object's keys in order: two equal documents give one text whatever wrote them. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  ) ?? 'undefined'
}
export const same = (a: unknown, b: unknown) => a === b || canonical(a) === canonical(b)

const short = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > 140 ? line.slice(0, 139) + '…' : line
}

/** A part whose entries stand alone, as its entries; undefined when it is one value. The empty text is an empty map. */
function entriesOf(id: string, part: Part | undefined): Record<string, unknown> | undefined {
  if (!extension(id)?.entries) return
  if (!part) return {}
  let data = part.data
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

function resolver(o: RebaseOptions) {
  const conflicts: Conflict[] = []
  /** The value to keep. An unanswered conflict is recorded and gives `mine` for now. */
  const settle = <T>(field: string, base: T, mine: T, theirs: T, say: () => Omit<Conflict, 'field'>, eq: (a: T, b: T) => boolean = same): T => {
    if (eq(mine, theirs) || eq(theirs, base)) return mine
    if (eq(mine, base)) return theirs
    const side = o.choices?.[field]
    if (side) return side === 'mine' ? mine : theirs
    conflicts.push({ field, ...say() })
    return mine
  }
  return { conflicts, settle }
}
type Resolver = ReturnType<typeof resolver>

/** One tool's part. `field` is extensions.<id>; an entry both sides changed is extensions.<id>.<entry>. */
function joinPart(r: Resolver, names: Names | undefined, id: string, base: Part | undefined, mine: Part | undefined, theirs: Part | undefined): Part | undefined {
  if (same(mine, theirs) || same(theirs, base)) return mine
  if (same(mine, base)) return theirs
  const ext = extension(id),
    label = ext?.label ?? id,
    field = 'extensions.' + id
  // Entries can be told apart only when every side is at the same version.
  const versions = new Set([base, mine, theirs].flatMap((p) => (p ? [p.version] : [])))
  const [b, m, th] = [base, mine, theirs].map((p) => (versions.size === 1 ? entriesOf(id, p) : undefined))
  if (!b || !m || !th || !mine)
    return r.settle(field, base, mine, theirs, () => ({ label, mine: mine ? t('The copy in this window') : t('Nothing'), theirs: theirs ? t('The copy just saved') : t('Nothing') }))
  const out: Record<string, unknown> = {}
  const say = (was: unknown, now: unknown) => (now === undefined ? t('Deleted') : ext?.words ? ext.words(now) : was === undefined ? t('Added') : t('Changed'))
  for (const key of new Set([...Object.keys(th), ...Object.keys(m), ...Object.keys(b)])) {
    const v = r.settle(`${field}.${key}`, b[key], m[key], th[key], () => ({
      label: `${label} “${names?.entry?.(id, key) ?? key}”`,
      mine: say(b[key], m[key]),
      theirs: say(b[key], th[key]),
    }))
    if (v !== undefined) out[key] = v
  }
  const empty = !Object.keys(out).length
  return { version: mine.version, data: typeof mine.data === 'string' ? (empty ? '' : JSON.stringify(out)) : out }
}

const version = (m: Model) => t('Version {version}', { version: m.rev })
/** What was done to a model, in words: a new file is a higher version, an older one was gone back to. */
function changed(was: Model, now: Model) {
  const { label, rev } = now
  if (rev === was.rev) return t('Rename it {label}', { label })
  if (rev > was.rev) return label === was.label ? t('Replace the file') : t('Replace the file and rename it {label}', { label })
  return label === was.label ? t('Use version {version}', { version: rev }) : t('Use version {version} and rename it {label}', { version: rev, label })
}

/** One part alone, for a document that arrives while its tool holds unsaved data (session.ts). */
export function rebasePart(id: string, base: Part | undefined, mine: Part | undefined, theirs: Part | undefined) {
  const r = resolver({})
  const part = joinPart(r, undefined, id, base, mine, theirs)
  return { part, conflicts: r.conflicts }
}

/** `mine` on top of `theirs`, field by field. With conflicts left, `state` is not to be saved. */
export function rebase(base: Workspace, mine: Workspace, theirs: Workspace, o: RebaseOptions = {}): { state: Workspace; conflicts: Conflict[] } {
  const r = resolver(o),
    names = o.names
  const text = (s: string) => (s.trim() ? short(s) : t('Empty', 'note'))
  const note = r.settle('note', base.note, mine.note, theirs.note, () => ({ label: t('Project notes'), mine: text(mine.note), theirs: text(theirs.note) }))

  const labels: Record<string, string> = {}
  for (const id of new Set([...Object.keys(theirs.labels), ...Object.keys(mine.labels), ...Object.keys(base.labels)])) {
    const file = names?.asset?.(id) ?? id
    const label = r.settle<string | undefined>('labels.' + id, base.labels[id], mine.labels[id], theirs.labels[id], () => ({
      label: t('Name of {file}', { file }),
      mine: mine.labels[id] ?? file,
      theirs: theirs.labels[id] ?? file,
    }))
    if (label !== undefined) labels[id] = label
  }

  // In or out, one asset at a time: two sides that both changed one agree.
  const out = (s: Workspace, id: string) => s.removed.includes(id)
  const removed = [...new Set([...theirs.removed, ...mine.removed])].filter((id) =>
    out(mine, id) === out(base, id) ? out(theirs, id) : out(mine, id),
  )

  // The store keeps every version of every model (apps/api/models.ts), so each side may name, delete, put back or choose
  // a version: the list is theirs with what was done here.
  const models: Model[] = []
  const was = new Map(base.models.map((m) => [m.id, m])),
    here = new Map(mine.models.map((m) => [m.id, m]))
  for (const their of theirs.models) {
    const b = was.get(their.id),
      m = here.get(their.id),
      field = 'models.' + their.id
    if (m) {
      const label = r.settle(field, b?.label ?? m.label, m.label, their.label, () => ({ label: t('Name of the model {label}', { label: b?.label ?? their.label }), mine: m.label, theirs: their.label }))
      const rev = r.settle(field + '.rev', b?.rev ?? m.rev, m.rev, their.rev, () => ({ label: t('Version of the model {label}', { label: b?.label ?? their.label }), mine: version(m), theirs: version(their) }))
      models.push({ ...their, label, rev })
    } else if (!b) models.push(their)
    else {
      const how = changed(b, their)
      if (r.settle<Model | null>(field, b, null, their, () => ({ label: `Model ${b.label}`, mine: t('Delete'), theirs: how }))) models.push(their)
    }
  }
  const left = new Set(theirs.models.map((m) => m.id))
  for (const m of mine.models) {
    const b = was.get(m.id)
    if (left.has(m.id)) continue
    // Not in the document before: put back here.
    if (!b) models.push(m)
    else if (r.settle<Model | null>('models.' + m.id, b, m, null, () => ({ label: `Model ${b.label}`, mine: changed(b, m), theirs: t('Delete') }))) models.push(m)
  }

  // Every save captures the view: only one the person changed here speaks against theirs.
  const alike = o.sameView ?? ((a: string, b: string) => a === b)
  const view = o.viewTouched
    ? r.settle('view', base.view, mine.view, theirs.view, () => ({ label: t('Saved view'), mine: names?.view?.(mine.view) ?? '', theirs: names?.view?.(theirs.view) ?? '' }), alike)
    : alike(theirs.view, base.view)
      ? mine.view
      : theirs.view

  const extensions: Parts = {}
  for (const id of new Set([...Object.keys(theirs.extensions), ...Object.keys(mine.extensions)])) {
    const part = joinPart(r, names, id, base.extensions[id], mine.extensions[id], theirs.extensions[id])
    if (part) extensions[id] = part
  }
  return { state: { note, labels, removed, view, models, extensions }, conflicts: r.conflicts }
}

/** What differs from `a` to `b`, by the names the panel uses: what another window's save changed. */
export function differences(a: Workspace, b: Workspace, sameView: (a: string, b: string) => boolean = same): string[] {
  const out: string[] = []
  if (a.note !== b.note) out.push(t('Project notes'))
  if (!same(a.labels, b.labels)) out.push(t('Asset names'))
  if (!same([...a.removed].sort(), [...b.removed].sort())) out.push(t('Removed assets'))
  if (!same(a.models, b.models)) out.push('Model')
  for (const id of new Set([...Object.keys(a.extensions), ...Object.keys(b.extensions)]))
    if (!same(a.extensions[id], b.extensions[id])) out.push(extension(id)?.label ?? id)
  if (!sameView(a.view, b.view)) out.push(t('Saved view'))
  return out
}
