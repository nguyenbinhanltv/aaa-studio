// Runs a command where harbour is the only installed project: the package the Studio's own tests use
// (tests/fixtures/projects/harbour), in a copy of this checkout that goes when the command ends or is stopped.
//   node tools/test/harbour.mjs <command> [args...]            e.g. npx vite build --outDir work/harbour
//   node tools/test/harbour.mjs --back <command> [args...]     then bring what it changed in projects/harbour back here
// A copy, not a folder in projects/ for a while: the checkout keeps the projects it has, a run that is killed leaves nothing
// in it, and what reads projects/ itself (the API, the image, the catalogue) finds one package. The copy is a clone where the
// disk can, shares node_modules and work/ with this checkout (so work/<build> is the same folder in both), and runs the
// command in the folder the caller stands in. In such a copy the command runs as it is. A test calls this itself: it
// imports tests/lib/harbour.mjs first. AAA_KEEP_TMP=1 leaves the copy for a look.
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { constants, tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { cloneTree, FIXTURES, removeTree, repo } from '../../tests/lib/tree-clone.mjs'

const ID = 'harbour', LINKS = ['node_modules', 'apps/node_modules', 'apps/docs/node_modules', 'work']
const args = process.argv.slice(2), back = args[0] === '--back' && !!args.shift()
if (!args.length) {
  console.error('usage: node tools/test/harbour.mjs [--back] <command> [args...]')
  process.exit(2)
}
const temp = realpathSync(tmpdir()), prefix = `aaa-${ID}-`
const alive = (pid) => {
  try {
    return process.kill(pid, 0)
  } catch (e) {
    return e.code === 'EPERM'
  }
}
// What a run that was killed outright left behind. The name holds the run's process id.
for (const name of readdirSync(temp)) {
  const pid = name.startsWith(prefix) && Number(name.slice(prefix.length).split('-')[0])
  if (pid && !alive(pid)) removeTree(join(temp, name), LINKS)
}

const here = existsSync(join(repo, 'projects', ID, 'project.json'))
const root = here ? repo : mkdtempSync(join(temp, `${prefix}${process.pid}-`))
let child, stopped
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(signal, () => {
    stopped = signal
    child?.kill(signal)
  })
try {
  if (!here) cloneTree(root, [ID], LINKS)
  if (!stopped) {
    child = spawn(args[0], args.slice(1), { cwd: join(root, relative(repo, realpathSync(process.cwd()))), stdio: 'inherit', shell: process.platform === 'win32' })
    process.exitCode = await new Promise((done) => {
      child.once('error', (e) => (console.error(`harbour.mjs: ${e.message}`), done(127)))
      child.once('exit', (code, signal) => done(code ?? 128 + constants.signals[signal]))
    })
  } else process.exitCode = 128 + constants.signals[stopped]
  if (back && !here && !process.exitCode) {
    // Not the model that is private on purpose: Git never holds it.
    const { optional } = JSON.parse(readFileSync(join(root, 'projects', ID, 'catalog/sources.json'), 'utf8'))
    cpSync(join(root, 'projects', ID), join(repo, FIXTURES, ID), { recursive: true, filter: (from) => !optional.includes(relative(join(root, 'projects', ID), from)) })
  }
} finally {
  if (!here)
    if (process.env.AAA_KEEP_TMP) console.error('kept ' + root)
    else removeTree(root, LINKS)
}
