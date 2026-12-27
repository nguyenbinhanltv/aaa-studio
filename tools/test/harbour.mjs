// Runs a command where harbour is the only installed project: the package the Studio's own tests use
// (tests/fixtures/projects/harbour), in a copy of this checkout that goes when the command ends or is stopped.
//   node tools/test/harbour.mjs <command> [args...]            e.g. npx vite build --outDir work/harbour
//   node tools/test/harbour.mjs --back <command> [args...]     then bring back what it changed: files of harbour, new ones
//                                                              too, and files this checkout has
// A copy, not a folder in projects/ for a while: the checkout keeps the projects it has, a run that is killed leaves nothing
// in it, and what reads projects/ itself (the API, the image, the catalogue) finds one package. The copy is a clone where the
// disk can, shares node_modules and work/ with this checkout (so work/<build> is the same folder in both), is a Git
// repository of its own at the same commit, and runs the command in the folder the caller stands in. In such a copy the command runs as it is. A test calls this itself: it
// imports tests/lib/harbour.mjs first. AAA_KEEP_TMP=1 leaves the copy for a look.
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { constants, tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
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

/** What runs in the copy asks Git which commit this is and which files are its own. It reads the checkout's objects and
 *  writes only into the copy. */
function repository(dir) {
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const common = resolve(repo, git(repo, 'rev-parse', '--git-common-dir'))
  git(dir, '-c', 'init.defaultBranch=harbour', 'init', '--quiet')
  writeFileSync(join(dir, '.git/objects/info/alternates'), join(common, 'objects') + '\n')
  if (existsSync(join(common, 'shallow'))) copyFileSync(join(common, 'shallow'), join(dir, '.git/shallow'))
  writeFileSync(join(dir, '.git/info/exclude'), LINKS.map((l) => `/${l}\n`).join(''))
  git(dir, 'update-ref', 'HEAD', git(repo, 'rev-parse', 'HEAD'))
  git(dir, '-c', 'core.safecrlf=false', 'add', '--all')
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
  if (!here) {
    cloneTree(root, [ID], LINKS)
    repository(root)
  }
  const began = Date.now()
  if (!stopped) {
    // On Windows npx is a .cmd file, which only a shell starts; a program given by its path needs none, and a shell would
    // cut that path at its first space (C:\Program Files\nodejs\node.exe).
    const shell = process.platform === 'win32' && !/[\\/]/.test(args[0])
    child = spawn(args[0], args.slice(1), { cwd: join(root, relative(repo, realpathSync(process.cwd()))), stdio: 'inherit', shell })
    process.exitCode = await new Promise((done) => {
      child.once('error', (e) => (console.error(`harbour.mjs: ${e.message}`), done(127)))
      child.once('exit', (code, signal) => done(code ?? 128 + constants.signals[signal]))
    })
  } else process.exitCode = 128 + constants.signals[stopped]
  if (back && !here && !process.exitCode) {
    // The model that is private on purpose stays: Git never holds it.
    const { optional } = JSON.parse(readFileSync(join(root, 'projects', ID, 'catalog/sources.json'), 'utf8'))
    const kept = optional.map((f) => join('projects', ID, f))
    for (const e of readdirSync(root, { recursive: true, withFileTypes: true })) {
      const file = join(e.parentPath, e.name), f = relative(root, file), own = f.startsWith(join('projects', ID) + sep)
      if (!e.isFile() || f.startsWith('.git' + sep) || statSync(file).mtimeMs < began || kept.includes(f)) continue
      const to = own ? join(repo, FIXTURES, relative('projects', f)) : join(repo, f)
      if (!own && !existsSync(to)) continue
      mkdirSync(dirname(to), { recursive: true })
      copyFileSync(file, to)
    }
  }
} finally {
  if (!here)
    if (process.env.AAA_KEEP_TMP) console.error('kept ' + root)
    else removeTree(root, LINKS)
}
