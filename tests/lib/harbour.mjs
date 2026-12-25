// First import of a test that runs on harbour, the package made for the Studio's own tests. Where another project is
// installed the test starts itself again in a copy of the checkout that has only harbour (tools/test/harbour.mjs), with
// the same arguments and environment, and this process becomes that run.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { repo } from './tree-clone.mjs'

if (!existsSync(join(repo, 'projects/harbour/project.json'))) {
  const test = relative(repo, process.argv[1]).split(sep).join('/')
  if (relative(repo, process.cwd())) throw Error(`start ${test} in ${repo}`)
  const args = ['tools/test/harbour.mjs', process.execPath, ...process.execArgv, test, ...process.argv.slice(2)]
  // Windows has no execve(): there this process waits for the run.
  if (process.platform !== 'win32') process.execve(process.execPath, [process.execPath, ...args], process.env)
  process.exit(spawnSync(process.execPath, args, { stdio: 'inherit' }).status ?? 1)
}
