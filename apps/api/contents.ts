// What a program that only looks is told: which projects are open here, what one contains, and when it was saved.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { ensure, type Store } from './db.ts'
import { inspect } from './catalog.ts'
import { headOf, savedAt } from './editor.ts'
import { facts, finished, modelHash } from './models.ts'
import { placeOf, type Listed } from './notes.ts'
import { projectInfo } from './packages.ts'
import { STATE, packageContents } from './registry.ts'
import { characterRights, gltfHead, rightsOf, type Rights } from './rights.ts'

/** The commit this server was started from; null for a copy without its Git history. */
let commit: string | null | undefined
function version() {
  if (commit === undefined)
    try {
      commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
      commit = null
    }
  return commit
}
/** The first thing to ask: no key, so names and addresses only. */
export const index = (s: Store, open: string[]) => ({
  name: 'AAA Studio',
  version: version(),
  description: '/studio-api/v1/openapi.json',
  keys: join(s.root, 'sessions', '<project>', 'read.key'),
  projects: open.map((id) => {
    const at = `/studio-api/v1/projects/${id}/`
    const { name = id, kind = 'listed', editable } = projectInfo(id, s)
    return { id, name, kind, editable, contents: at + 'contents', history: at + 'history' }
  }),
})

export const LISTS = ['items', 'arenas', 'rooms', 'sounds', 'effects', 'models', 'characters'] as const
type Lists = Record<(typeof LISTS)[number], { id: string }[]>
/** A saved model or a finished character. Of one that is only for here, its id and its name: nothing about the file. */
const told = (s: Store, p: string, id: string, name: string, rev: number, hash: string, { scope }: Rights) =>
  scope === 'private' ? { id, name } : { id, name, rev, scope, ...facts(gltfHead(s.object(p, hash))) }

export function contents(s: Store, p: string, only?: keyof Lists, item?: string) {
  const { models } = savedAt(s, p, headOf(s, p))
  const all: Lists = {
    items: [], arenas: [], rooms: [], sounds: [], effects: [],
    ...packageContents(p),
    models: models.map((m) => told(s, p, m.id, m.label, m.rev, modelHash(s, p, m), rightsOf(s, p, inspect(s, p, m.id, m.rev)))),
    characters: finished(s, p).map((c) => told(s, p, c.id, c.name, c.used.version, c.used.hash, characterRights(s, p, c.id, c.used.hash))),
  }
  if (item) {
    const items = all.items.filter((i) => i.id === item)
    ensure(items.length, 'NOT_FOUND')
    return { project: p, items }
  }
  return { project: p, ...(only ? { [only]: all[only] } : all) }
}
/** Where a new note stands: an item of the project, a saved model or a finished character, and maybe a clip of it. */
export function noteOn(s: Store, p: string, at: Parameters<typeof placeOf>[1]) {
  const { items = [], models = [], characters = [] } = contents(s, p) as Partial<Record<keyof Lists, Listed[]>>
  const place = placeOf([...items, ...[...models.map((m) => ['model:', m] as const), ...characters.map((c) => ['avatar:', c] as const)].map(([kind, { id, name }]) => ({ id: kind + id, name }))], at)
  ensure(place, 'UNKNOWN_ITEM')
  return place
}

const PAGE = 50
/** When the working document was saved and by whom, newest first; what it held then stays the store's. */
export function history(s: Store, p: string, before?: number) {
  const rows = s.all(
    "select rev, created, json_extract(metadata,'$.by') by_whom, json_extract(metadata,'$.action') action, json_extract(metadata,'$.changes') changes, json_extract(metadata,'$.undoes') undoes from asset_versions where project=? and asset=? and rev<? order by rev desc limit ?",
    p, STATE, before ?? Number.MAX_SAFE_INTEGER, PAGE + 1,
  )
  const revisions = rows.slice(0, PAGE).map((r) => ({ revision: Number(r.rev), at: Number(r.created), by: (r.by_whom as string) ?? null, action: (r.action as string) ?? null, ...(r.changes && { changes: JSON.parse(String(r.changes)) }), ...(r.undoes && { undoes: Number(r.undoes) }) }))
  return { project: p, revisions, next: rows.length > PAGE ? revisions[PAGE - 1].revision : null }
}
