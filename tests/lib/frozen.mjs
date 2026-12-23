// The skill's VFX library as tag vfx-library-frozen sealed it (Studio v2 V9 emptied the folder from HEAD). Tests that
// compare with it look the folder up inside the tag, by its lab prism-lab.mjs, instead of naming a path that is gone.
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const TAG = 'vfx-library-frozen'
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim()
const lab = git('ls-tree', '-r', '--name-only', TAG).split('\n').filter((f) => f.endsWith('/prism-lab.mjs'))
if (lab.length !== 1) throw Error(`${TAG}: expected one prism-lab.mjs, found ${lab.length}`)
/** The library folder in the tag, without a trailing slash. */
export const LIBRARY = dirname(lab[0])
/** What 00GameDevs changed or added after the tag (docs/planning/vfx-library.md, V1): the only files of vendor/00gamedevs
 *  that are not the sealed ones. Everything else there stays R100. */
export const SINCE = { changed: ['ice-shard.js', 'manifest.json'], added: ['rainbow-flame.js', 'precision-sword-rain.js'] }
/** Whether a line of `git diff -M100% --name-status` against the tag is one of them: gone from the library, new in vendor/. */
export const since = (line) => {
  const [status, path] = line.split('\t')
  const file = path.split('/').pop()
  return (status === 'D' && path === `${LIBRARY}/00gamedevs/${file}` && SINCE.changed.includes(file)) ||
    (status === 'A' && path === `vendor/00gamedevs/${file}` && [...SINCE.changed, ...SINCE.added].includes(file))
}
/** A file of the sealed library, byte for byte. */
export const sealed = (file) => execFileSync('git', ['show', `${TAG}:${LIBRARY}/${file}`], { cwd: root, maxBuffer: 1 << 28 })
