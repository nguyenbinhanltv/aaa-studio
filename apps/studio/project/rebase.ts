// U4.5: field-wise rebase of the working document. Two windows may edit one project; the store refuses a save that
// starts from an older revision (STALE_BASE), and the two sides are joined instead of asking for a copy by hand. How, says
// packages/project-api/join.ts; this file gives what both changed differently a name and words, for the question
// (conflicts.ts). It imports only that, extensions.ts and the words, so tests run it in Node (tests/project-rebase.mjs).
import { canonical, join, joinPart, same, type Choices, type Question, type Side } from '../../../packages/project-api/join'
import { t } from '../lang'
import { extension, type Part } from './extensions'
import type { Model, Workspace } from './session'

export { canonical, same, type Choices, type Side }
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

const short = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > 140 ? line.slice(0, 139) + '…' : line
}

const version = (rev: number) => t('Version {version}', { version: rev })
/** What was done to a model, in words: a new file is a higher version, an older one was gone back to. */
function changed(was: Model, now: Model) {
  const { label, rev } = now
  if (rev === was.rev) return t('Rename it {label}', { label })
  if (rev > was.rev) return label === was.label ? t('Replace the file') : t('Replace the file and rename it {label}', { label })
  return label === was.label ? t('Use version {version}', { version: rev }) : t('Use version {version} and rename it {label}', { version: rev, label })
}

/** A question in words. */
function conflict(q: Question, names: Names | undefined): Conflict {
  const { field } = q,
    say = (label: string, mine: string, theirs: string) => ({ field, label, mine, theirs })
  switch (q.of) {
    case 'note': {
      const text = (s: string) => (s.trim() ? short(s) : t('Empty', 'note'))
      return say(t('Project notes'), text(q.mine), text(q.theirs))
    }
    case 'label': {
      const file = names?.asset?.(q.id) ?? q.id
      return say(t('Name of {file}', { file }), q.mine ?? file, q.theirs ?? file)
    }
    case 'model-label':
      return say(t('Name of the model {label}', { label: q.was.label }), q.mine, q.theirs)
    case 'model-version':
      return say(t('Version of the model {label}', { label: q.was.label }), version(q.mine), version(q.theirs))
    case 'model': {
      const how = (m: Model | undefined) => (m ? changed(q.was, m) : t('Delete'))
      return say(`Model ${q.was.label}`, how(q.mine), how(q.theirs))
    }
    case 'view':
      return say(t('Saved view'), names?.view?.(q.mine) ?? '', names?.view?.(q.theirs) ?? '')
    case 'part':
      return say(extension(q.id)?.label ?? q.id, q.mine ? t('The copy in this window') : t('Nothing'), q.theirs ? t('The copy just saved') : t('Nothing'))
    case 'entry': {
      const ext = extension(q.id),
        how = (now: unknown) => (now === undefined ? t('Deleted') : ext?.words ? ext.words(now) : q.base === undefined ? t('Added') : t('Changed'))
      return say(`${ext?.label ?? q.id} “${names?.entry?.(q.id, q.entry) ?? q.entry}”`, how(q.mine), how(q.theirs))
    }
  }
}
const entries = (part: string) => !!extension(part)?.entries

/** One part alone, for a document that arrives while its tool holds unsaved data (session.ts). */
export function rebasePart(id: string, base: Part | undefined, mine: Part | undefined, theirs: Part | undefined) {
  const { part, questions } = joinPart(id, base, mine, theirs, entries)
  return { part, conflicts: questions.map((q) => conflict(q, undefined)) }
}

/** `mine` on top of `theirs`, field by field. With conflicts left, `state` is not to be saved. */
export function rebase(base: Workspace, mine: Workspace, theirs: Workspace, { names, ...rules }: RebaseOptions = {}): { state: Workspace; conflicts: Conflict[] } {
  const { state, questions } = join(base, mine, theirs, { ...rules, entries })
  return { state, conflicts: questions.map((q) => conflict(q, names)) }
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
