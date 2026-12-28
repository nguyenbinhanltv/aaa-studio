// Verify canonical project paths without following links into local production data.
//   node tools/test/layout.mjs              the tree, its documents and links, and what Git holds
//   node tools/test/layout.mjs --self-test  models, keys and a large file planted in a repository of their own are found, and
//                                           a motion without a record planted in the folder of an image
//   node tools/test/layout.mjs --data <dir> the production sources too
import { cpSync, mkdirSync, readdirSync, readFileSync, existsSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { execFileSync, spawnSync } from 'node:child_process'
import { temporary } from '../../tests/lib/tmp.mjs'
const root = fileURLToPath(new URL('../../', import.meta.url))
const errors = []
const check = (ok, message) => {
  if (!ok) errors.push(message)
}
const read = (p) => readFileSync(join(root, p), 'utf8')
// A Studio checkout may have no projects/ at all: a missing folder holds nothing to check.
function walk(dir) {
  if (!existsSync(join(root, dir))) return []
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const name = dir + '/' + e.name
    // The docs site's cache, and the pages it copies out of docs/ (apps/docs/sync.mjs), which are checked there.
    if (e.isSymbolicLink() || ['node_modules', 'out', '__pycache__', '.astro'].includes(e.name) || name === 'apps/docs/src/content/docs/reference') return []
    return e.isDirectory() ? walk(name) : [name]
  })
}
for (const f of readdirSync(root)) {
  if (/\.md$/i.test(f)) check(['AGENTS.md', 'README.md'].includes(f), 'Unexpected document at root: ' + f)
  check(!['src', 'huyet-hoa', 'vfx-1215'].includes(f), 'Superseded root directory: ' + f)
}
// A reference into a project or public/ asset folder that a physical copy of the Studio does not have is the
// business of that package's own checks (tests/projects-matrix.mjs). In this repository's git checkout every path counts.
let gitTop = ''
try {
  gitTop = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
} catch {}
const isRepo = !!gitTop && resolve(gitTop) === resolve(root)

// This repository is public: a model or a key that was pushed once can be read by anybody. So everything Git holds or has
// staged is looked at, in every folder, by its name and its size. What is inside a file is not read: a picture, a film or a
// text about a private character passes. .gitignore keeps the same endings out of a plain `git add`.
const LARGE = 5 * 2 ** 20
const KEPT_OUT = [
  [/\.(?:vrma?|vroid|glb|gltf|fbx|obj|psd|usd[acz]?|stl|dae|ply|3mf|3ds|pmx|unitypackage|blend\d?|charakit|zip|7z|rar|tar|tgz)(?:\.(?:gz|br|zst|xz|bak|old|orig)|~)?$|\.tar\.[^/]+$/i, 'a model, or what one is made from'],
  [/(?:^|\/)(?:\.npmrc|\.env(?:\.[^/]*)?|id_(?:rsa|dsa|ecdsa|ed25519))$|\.(?:pem|key|p8|p12|pfx)$/i, 'a key or a setting with keys'],
]
/** The files that are here on purpose. Each with the record of its rights: a file that names it, or what it is. */
const ON_PURPOSE = {
  'packages/avatar/assets/donor/weighted-body.blend': { record: 'LICENSES/charakuru.md' },
  'packages/avatar/assets/elyth-base-walk.vrma': { record: 'LICENSES/charakuru.md' },
  'tests/fixtures/projects/harbour/public/assets/harbour/keeper.glb': { record: 'tests/fixtures/projects/harbour/catalog/sources.json', as: 'public/assets/harbour/keeper.glb' },
  'tests/fixtures/projects/minimal/content/triangle.glb': { made: 'one triangle, written by hand' },
  'tests/fixtures/avatar-fbx/assembled-part.fbx': { made: "a small part out of the workshop's own export (tests/avatar-fbx.mjs)" },
  'tests/fixtures/avatar-fbx/rigged-cube.fbx': { made: 'a cube with bones out of Blender (tests/avatar-sources.mjs)' },
  'tests/fixtures/motion-files/walk.fbx': { made: "a figure of boxes with the library's walk, out of Blender (walk.py beside it; tests/motion-transfer.mjs)" },
}
const holds = (dir) =>
  execFileSync('git', ['ls-files', '-z', '--format=%(objectsize) %(path)'], { cwd: dir, encoding: 'utf8', maxBuffer: 2 ** 26 })
    .split('\0')
    .filter(Boolean)
    .map((line) => ({ size: parseInt(line) || 0, file: line.slice(line.indexOf(' ') + 1) }))
/** What a push would publish besides: every version of a file in the commits that origin/main does not have, also of one that a
 *  later commit deletes or makes small. `-c`: what a merge commit brings in itself too. Nothing without origin/main, as in GitHub's checkout. */
const passed = (dir) => {
  const git = (args, input) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', input, maxBuffer: 2 ** 28, stdio: ['pipe', 'pipe', 'ignore'] })
  try {
    for (const end of ['origin/main', 'HEAD']) git(['rev-parse', '--verify', '--quiet', end + '^{commit}']) // a new branch may have no commit yet
  } catch {
    return []
  }
  const rows = git(['log', '-c', '--raw', '-z', '--no-renames', '--no-abbrev', '--format=', 'origin/main..HEAD']).split('\0'), were = []
  for (let i = 0; i + 1 < rows.length; i++) {
    const id = /:(?:\d{6} )+(?:[0-9a-f]{40,} )*([0-9a-f]{40,}) [A-Z]+$/.exec(rows[i])?.[1]
    if (id && !/^0+$/.test(id)) were.push({ id, file: rows[i + 1] })
    if (id) i++
  }
  const sizes = were.length ? git(['cat-file', '--batch-check=%(objectsize)'], were.map((f) => f.id).join('\n') + '\n').split('\n') : []
  return were.map(({ file }, i) => ({ size: parseInt(sizes[i]) || 0, file }))
}
const mayNot = (files) =>
  files.flatMap(({ size, file }) => {
    if (Object.hasOwn(ON_PURPOSE, file)) return []
    const what = KEPT_OUT.find(([name]) => name.test(file))?.[1] ?? (size >= LARGE ? (size / 2 ** 20).toFixed(1) + ' MB, and 5 is too much' : '')
    return what ? [`Git holds ${file}: ${what}. Take it out (git rm --cached), or list it with its rights in tools/test/layout.mjs`] : []
  })
/** The same for the commits of the branch: one line a file, and only for what is not said about the files of today. */
const wasNot = (dir) => {
  const now = new Set(mayNot(holds(dir)))
  return [...new Set(mayNot(passed(dir)))].filter((s) => !now.has(s)).map((s) => s.replace(/^Git holds (.*)\. Take it out .*$/s, 'A commit of this branch holds $1. A push would publish it: make the branch again without that commit'))
}

if (process.argv.includes('--self-test')) {
  // A hook or `git rebase -x` says which repository it is in, and that goes before the folder: what follows would land there.
  for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]
  const dir = temporary('aaa-layout-').path, git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, stdio: 'pipe', encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } })
  const names = ['ninja.vrm', 'apps/walk.vrma', 'docs/body.glb', 'tools/a/b.gltf', 'part.fbx', 'part.obj', 'face.psd', 'body.blend', 'kit.charakit', 'server.key', 'k8s/tls.pem', 'id_ed25519', '.npmrc', '.env', 'apps/.env.local', 'head.vroid', 'scene.usdz', 'body.3mf', 'pack.tar.bz2']
  const loud = 'apps/WALK2.VRMA'
  const fine = ['keys.ts', 'docs/environment.md', 'apps/monkey.json', 'tests/fixtures/avatar-fbx/rigged-cube.fbx']
  git('init', '-q')
  git('config', 'core.ignorecase', 'false') // as on Linux: there .gitignore does not know an ending in capitals, and the check has to
  cpSync(join(root, '.gitignore'), join(dir, '.gitignore'))
  for (const f of [...names, ...fine, loud]) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    writeFileSync(join(dir, f), 'x')
  }
  writeFileSync(join(dir, 'film.bin'), Buffer.alloc(6 * 2 ** 20))
  const found = () => holds(dir).map((f) => f.file).sort()
  git('add', '.')
  assert.deepEqual(found(), ['.gitignore', 'film.bin', loud, ...fine].sort(), 'a plain "git add ." takes what it should leave, or leaves what it should take')
  git('add', '-f', ...names)
  const said = mayNot(holds(dir))
  for (const f of [...names, loud, 'film.bin']) assert(said.some((s) => s.startsWith(`Git holds ${f}: `)), 'not found: ' + f)
  assert.equal(said.length, names.length + 2, said.join('\n'))
  // Committed, and gone or small again in the next commit: no longer among the files, but a push would publish it. The same for
  // one that only a merge commit brought in. Without origin/main, as on GitHub, nobody can say which commits are new.
  const commit = (...args) => git('commit', '-q', '--allow-empty', ...args)
  assert.deepEqual(wasNot(dir), [], 'commits were looked at with nothing to compare them with')
  git('rm', '-q', '-r', '--cached', '.')
  git('add', '.gitignore')
  commit('-m', 'as on GitHub')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('add', '-f', '.')
  commit('-m', 'by mistake')
  git('rm', '-q', '--cached', ...names, loud)
  writeFileSync(join(dir, 'film.bin'), 'x')
  git('add', 'film.bin')
  commit('-m', 'taken out')
  assert.deepEqual(mayNot(holds(dir)), [])
  const [main, side] = [git('rev-parse', 'HEAD').trim(), git('commit-tree', '-p', 'origin/main', '-m', 'side', 'origin/main^{tree}').trim()]
  git('merge', '-q', '--no-ff', '--no-commit', side)
  writeFileSync(join(dir, 'late.vrm'), 'x')
  git('add', '-f', 'late.vrm')
  commit('-m', 'merge')
  git('rm', '-q', 'late.vrm')
  commit('-m', 'taken out')
  assert.equal(git('rev-parse', 'HEAD~1^1').trim(), main)
  const late = wasNot(dir)
  for (const f of [...names, loud, 'film.bin', 'late.vrm']) assert(late.some((s) => s.startsWith(`A commit of this branch holds ${f}: `)), 'not found in the commits: ' + f)
  assert.equal(late.length, names.length + 3, late.join('\n'))
  console.log(`layout self-test: ${names.length} planted models and keys stay out of "git add .", all are found when forced in, and so are one in capitals and a file of 6 MB; so are those that only a commit of the branch still holds`)

  // The folder of an image (tools/host-image.mjs): the kit's walk may be in it under any name, a motion nobody has a record of not.
  const image = temporary('aaa-image-').path, WALK = 'packages/avatar/assets/elyth-base-walk.vrma'
  const look = () => spawnSync(process.execPath, [join(root, 'tools/host-image.mjs'), '--check', image], { encoding: 'utf8' })
  mkdirSync(join(image, 'dist/assets'), { recursive: true })
  cpSync(join(root, WALK), join(image, 'dist/assets/walk-Bx1.vrma'))
  writeFileSync(join(image, 'dist/assets/clips.bin.gz'), 'x')
  const walk = look()
  assert.equal(walk.status, 0, walk.stderr)
  const strange = ['dist/assets/dance.vrma', 'jump.BVH']
  for (const f of strange) writeFileSync(join(image, f), 'x')
  const no = look()
  assert.equal(no.status, 1)
  assert.deepEqual(no.stderr.trim().split(/\r?\n/).slice(1).map((s) => s.trim()).sort(), strange.map((f) => join(image, f)).sort())
  console.log("layout self-test: the kit's walk may be in an image, and two motions without a record stop it")
  process.exit()
}
if (isRepo) {
  const files = holds(root), there = new Set(files.map((f) => f.file))
  errors.push(...mayNot(files), ...wasNot(root))
  for (const [file, { record, as = file }] of Object.entries(ON_PURPOSE)) {
    check(there.has(file), `tools/test/layout.mjs lists ${file}, which Git does not hold any more`)
    if (record) check(existsSync(join(root, record)) && read(record).includes(as), `${record} has no record of ${as}`)
  }
}
const uninstalled = (p) => {
  const top = /^projects\/[^/]+/.exec(p)?.[0] ?? /^(projects|public)(?=\/|$)/.exec(p)?.[0] ?? null
  return !isRepo && top !== null && !existsSync(join(root, top))
}
const dirs = ['docs', 'apps', 'packages', 'pipelines', 'projects', 'tools', 'tests']
const all = dirs.flatMap(walk)
const names = new Set(all)
const index = read('docs/README.md')
const seen = new Map()
for (const f of all) {
  // An installed package keeps its documents in its own repository, with an index of its own.
  if (f.endsWith('.md') && f !== 'docs/README.md' && !f.startsWith('projects/')) {
    // docs/x/y.md may be listed on docs/x.md, the first page of its folder, instead of in the index.
    const first = dirname(f).split(sep).join('/') + '.md'
    check(index.includes('](' + relative('docs', f).split(sep).join('/') + ')') || (existsSync(join(root, first)) && read(first).includes('](' + relative(dirname(first), f).split(sep).join('/'))), 'Unlisted document: ' + f)
    const digest = createHash('sha256').update(read(f).trim().replaceAll('\r\n', '\n')).digest('hex')
    check(!seen.has(digest), 'Duplicate document: ' + f + ' and ' + seen.get(digest))
    seen.set(digest, f)
  }
  if (/^(docs|apps|packages|projects|pipelines|tests|tools)\//.test(f)) {
    check(
      !/(^|[._/-])(v\d+|old|new|latest|final|copy|backup)(?=[._/-])/i.test(f) || f === 'apps/api/backup.ts',
      'Versioned name: ' + f,
    )
  }
  if (!/\.(ts|mjs|mts|js|css|md)$/.test(f)) continue
  const text = read(f)
  const markdown = f.endsWith('.md') ? text.replace(/^`{3}[^\n]*\n[\s\S]*?^`{3}\s*$/gm, '') : ''
  for (const m of markdown.matchAll(/\[[^\]\n]*\]\(([^#)\s]+)(?:#[^)]*)?\)/g)) {
    if (!f.endsWith('.md') || /^(?:[a-z]+:|\/)/i.test(m[1])) continue
    const target = resolve(root, dirname(f), m[1])
    if (uninstalled(relative(root, target).split(sep).join('/'))) continue
    check(existsSync(target), f + ' references ' + m[1])
  }
  if (!/\.(?:ts|mjs|js)$/.test(f)) continue
  // A temporary folder nobody removes: process.exit() skips `using`, and mkdtempSync removes nothing. The hosted tests left
  // 340 MB a run that way until 2026-12-25. A folder made inside another temporary one goes with it.
  if (/^(tests|apps\/api\/tests)\//.test(f) && f !== 'tests/lib/tmp.mjs') {
    const kept = /\bmkdtempSync\([^\n]*tmpdir\(\)/.test(text) && !/\brmSync\(/.test(text), skipped = /\bmkdtempDisposableSync\(/.test(text) && /^process\.exit\(/m.test(text)
    check(!kept && !skipped, f + ' leaves its temporary folder behind: make it with temporary() of tests/lib/tmp.mjs')
  }
  // Seeded trees for tools/test/project-boundary.mjs --self-test hold wrong imports on purpose.
  if (f.startsWith('tests/fixtures/boundary/')) continue
  // A fixture project is written to be installed as projects/<id>/: its imports must resolve from there.
  const mounted = f.replace(/^tests\/fixtures\/projects\//, 'projects/')
  const ast = ts.createSourceFile(f, text, ts.ScriptTarget.Latest)
  function checkImport(node) {
    const source = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
      ? node.arguments[0]
      : ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier : undefined
    ts.forEachChild(node, checkImport)
    if (!source || !ts.isStringLiteralLike(source)) return
    const spec = source.text.split('?')[0]
    if (!spec.startsWith('.')) return
    const p = relative(root, resolve(root, dirname(mounted), spec))
      .split(sep)
      .join('/')
    if (!/^(apps|packages|pipelines|tools|projects|tests)\//.test(p)) {
      check(!/^(src|vfx-1215|huyet-hoa)\//.test(p), f + ' imports an obsolete path ' + spec)
      return
    }
    if (uninstalled(p) && mounted === f) return
    const own = mounted !== f && p.startsWith(dirname(mounted).split('/').slice(0, 2).join('/') + '/')
    const real = own ? p.replace(/^projects\//, 'tests/fixtures/projects/') : p
    check(
      [real, real + '.ts', real + '.js', real + '.mjs', real + '/index.ts', real + '/index.js'].some((k) => names.has(k)),
      f + ' imports ' + spec,
    )
  }
  checkImport(ast)
}
// GitHub runs nothing at all for a workflow file it cannot read, and says so only in its list of runs. A plain value on
// one line may hold neither ": " nor " #": such a command goes under `run: |`.
for (const f of readdirSync(join(root, '.github/workflows')))
  read('.github/workflows/' + f)
    .split(/\r?\n/)
    .forEach((line, n) => {
      const value = /^\s*(?:- )?[\w-]+: +(?![|>"'\[{])(.*)$/.exec(line)?.[1] ?? ''
      check(!/: | #\S*['"$)]/.test(value), `.github/workflows/${f}:${n + 1}: ": " or " #" in a plain value; write it under a block (|)`)
    })

const arg = process.argv.indexOf('--data')
if (arg !== -1) {
  const data = realpathSync(resolve(process.argv[arg + 1]))
  const records = readFileSync(join(data, 'production.csv'), 'utf8').trim().split(/\r?\n/).slice(1)
  assert.ok(records.length > 0, 'empty inventory')
  const found = new Set()
  for (const line of records) {
    const [, file, size, digest] = line.match(/^"([^"]+)","(\d+)","([A-F0-9]{64})"$/i) ?? []
    assert.ok(file && !found.has(file), 'invalid inventory row')
    found.add(file)
    const prod = realpathSync(join(data, 'production'))
    const target = realpathSync(join(prod, file))
    assert.ok(
      target.startsWith(prod + sep) && realpathSync(join(root, 'assets', file)) === target,
      'wrong physical location: ' + file,
    )
    check(
      statSync(target).size === Number(size) &&
        createHash('sha256').update(readFileSync(target)).digest('hex') === digest.toLowerCase(),
      'Changed source: ' + file,
    )
  }
  console.log(found.size + ' production files verified')
}
console.log(seen.size + ' indexed topics, ' + all.length + ' paths, ' + errors.length + ' errors')
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
