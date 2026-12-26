// Verify canonical project paths without following links into local production data, and that Git holds nothing it may not.
//   node tools/test/layout.mjs [--data <folder>]
//   node tools/test/layout.mjs --self-test   the guard over what Git holds, on files planted in a repository of its own
import { readdirSync, readFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { selfTest, trackedFaults } from './tracked.mjs'
const root = fileURLToPath(new URL('../../', import.meta.url))
if (process.argv.includes('--self-test')) {
  console.log(selfTest(root))
  process.exit()
}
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
const uninstalled = (p) => {
  const top = /^projects\/[^/]+/.exec(p)?.[0] ?? /^(projects|public)(?=\/|$)/.exec(p)?.[0] ?? null
  return !isRepo && top !== null && !existsSync(join(root, top))
}
if (isRepo) errors.push(...trackedFaults(root, (what) => console.log('What Git may hold: ' + what)))
const dirs = ['docs', 'apps', 'packages', 'pipelines', 'projects', 'tools', 'tests']
const all = dirs.flatMap(walk)
const names = new Set(all)
const index = read('docs/README.md')
// The block of the index that lists a package's own documents, <!-- <id> --> to <!-- /<id> -->: its links lead nowhere in a
// checkout without projects/<id>, and are not followed there.
const elsewhere = (f, text) => f !== 'docs/README.md' ? text : text.replace(/^<!-- ([a-z][a-z0-9-]*) -->\r?\n[\s\S]*?^<!-- \/\1 -->\r?$/gm, (block, id) => existsSync(join(root, 'projects', id)) ? block : '')
const seen = new Map()
for (const f of all) {
  if (f.endsWith('.md') && f !== 'docs/README.md') {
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
  const markdown = f.endsWith('.md') ? elsewhere(f, text).replace(/^`{3}[^\n]*\n[\s\S]*?^`{3}\s*$/gm, '') : ''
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
