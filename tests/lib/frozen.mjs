// The skill's VFX library as it was sealed on 2026-12-18, before its files moved to packages/vfx/library and vendor/
// (Studio v2 V2 to V9). tests/fixtures/vfx-sealed.json holds the SHA-256 of every file kept from it, made once from the
// sealed library and compared with from then on, so no test needs the commit or the tag it was sealed in. The list is never
// made anew from the files it guards. A new version of a third-party file goes under "later", in the commit that brings it.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { repo as root } from './tree-clone.mjs'

export { root }
/** The nine old labs' own files: their pages, what draws them and the builder, as texts, since the modules they import are
 *  the library's and lie there. */
export const LABS = 'tests/fixtures/vfx-labs'
/** Where the library stood until Studio v2 V9 emptied it: it stays empty. */
export const EMPTIED = '.agents/skills/aaa-combat-vfx/assets/library'
const { sealed, later } = JSON.parse(readFileSync(join(root, 'tests/fixtures/vfx-sealed.json'), 'utf8'))

/** Every file under `folder` against the list, byte for byte: how many are as sealed, how many are of 00GameDevs' later
 *  versions, and in words what is not right, a file that is missing or that the list does not know too. `beside`: what may
 *  lie there without being of the library. */
export function against(folder, beside = /^$/) {
  const at = (f) => f.startsWith(folder + '/'), wrong = [], count = { sealed: 0, later: 0 }
  const here = readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name !== '.DS_Store')
    .map((e) => relative(root, join(e.parentPath, e.name)).split(sep).join('/'))
  for (const [kind, list] of Object.entries({ sealed, later }))
    for (const [f, sum] of Object.entries(list).filter(([f]) => at(f))) {
      if (!existsSync(join(root, f))) wrong.push(f + ' is missing')
      else if (createHash('sha256').update(readFileSync(join(root, f))).digest('hex') !== sum) wrong.push(f + ' is not the file that was sealed')
      else count[kind]++
    }
  for (const f of here) if (!(f in sealed) && !(f in later) && !beside.test(f)) wrong.push(f + ' is not in tests/fixtures/vfx-sealed.json')
  return { ...count, wrong }
}
