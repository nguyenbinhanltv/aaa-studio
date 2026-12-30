// Only the document's writer can make this change. A public link is always read-only.
// The server's per-project switch is independent of the URL the artist uses to enter the tool.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { validEdit } from '../../packages/animation/edit.ts'
import { entriesOf, type Parts } from '../../packages/project-api/join.ts'
import { ensure, type Tx } from './db.ts'
import { finished } from './models.ts'

const PART = 'motion.team'
export const hasTeamEdits = (project: string) =>
  !!project && (process.env.AAA_MOTION_PROJECTS ?? '').split(',').some((id) => id.trim() === project)

let catalog: Record<string, string> | undefined
function known(clip: string, hash: string) {
  const all = catalog ??= JSON.parse(readFileSync(new URL('../../packages/animation/motion-origins.json', import.meta.url), 'utf8')) as Record<string, string>
  return Object.hasOwn(all, clip) && all[clip] === hash
}

/** Validate in the save transaction, after replacements and removals. Never upgrade, rebind or
 *  copy a private edit into a team. Unchanged opaque data survives opening a newer document. */
export async function checkTeamEdits(t: Tx, project: string, before: Parts, next: Parts, models: readonly { id: string }[]) {
  const old = before[PART], part = next[PART]
  if (isDeepStrictEqual(old, part)) return
  if (!part && old) {
    // A client without this extension may only leave it alone. Deletions use an explicit empty map.
    next[PART] = old
    return
  }
  ensure(hasTeamEdits(project) && part?.version === 1 && typeof part.data === 'string', 'BAD_EXTENSION')
  const rows = entriesOf(part), previous = old ? entriesOf(old) : {}
  ensure(rows && previous && (!old || old.version === 1), 'BAD_EXTENSION')
  let avatars: Set<string> | undefined
  const items = new Set(['figure', ...models.map((m) => 'model:' + m.id)])
  for (const [id, edit] of Object.entries(rows)) {
    if (Object.hasOwn(previous, id) && isDeepStrictEqual(previous[id], edit)) continue
    ensure(validEdit(edit) && edit.id === id && edit.scope === 'redistributable', 'BAD_EXTENSION')
    if (edit.item.startsWith('avatar:')) {
      avatars ??= new Set((await finished(t, project)).map((c) => 'avatar:' + c.id))
      ensure(avatars.has(edit.item), 'UNKNOWN_MODEL')
    } else ensure(items.has(edit.item), 'UNKNOWN_MODEL')
    for (const input of [edit.source, ...edit.poseSources ?? [], ...edit.layers.flatMap((l) => l.from ?? [])])
      ensure(known(input.clip, input.hash), 'BAD_EXTENSION')
  }
}
