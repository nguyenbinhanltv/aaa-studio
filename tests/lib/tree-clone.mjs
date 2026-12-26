// A copy of this checkout that holds the packages of tests/fixtures/projects a test names, and no other: what Git tracks
// and what is new, without projects/, public/, builds and work/. The checkout itself is only read. tests/projects-matrix.mjs
// and tools/test/harbour.mjs work in one.
import { execFileSync } from 'node:child_process'
import { constants, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, rmSync, statSync, symlinkSync, unlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const FIXTURES = 'tests/fixtures/projects'

function sources() {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 })
    .split('\0')
    .filter((f) => f && !/^(projects|public|work|dist|exports|node_modules)\//.test(f) && !f.includes('/node_modules/') && existsSync(join(repo, f)) && statSync(join(repo, f)).isFile())
}
/** Fill the empty folder `dir`. `links` are folders of this checkout the copy shares; the ones that do not exist are left out. */
export function cloneTree(dir, packages, links) {
  for (const f of sources()) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    copyFileSync(join(repo, f), join(dir, f), constants.COPYFILE_FICLONE)
  }
  for (const l of links)
    if (existsSync(join(repo, l))) {
      mkdirSync(dirname(join(dir, l)), { recursive: true })
      symlinkSync(resolve(repo, l), join(dir, l), 'junction')
    }
  for (const id of packages) cpSync(join(repo, FIXTURES, id), join(dir, 'projects', id), { recursive: true })
}
/** Delete the copy: its links first, so that nothing reaches through them into the checkout. */
export function removeTree(dir, links) {
  for (const l of links) if (lstatSync(join(dir, l), { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(join(dir, l))
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
}
