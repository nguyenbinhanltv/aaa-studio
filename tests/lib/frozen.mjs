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
/** A file of the sealed library, byte for byte. */
export const sealed = (file) => execFileSync('git', ['show', `${TAG}:${LIBRARY}/${file}`], { cwd: root, maxBuffer: 1 << 28 })
