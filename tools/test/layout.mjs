// Verify canonical project paths without following links into local production data.
import { readdirSync, readFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import ts from 'typescript'
const root = fileURLToPath(new URL('../../', import.meta.url))
const errors = []
const check = (ok, message) => {
  if (!ok) errors.push(message)
}
const read = (p) => readFileSync(join(root, p), 'utf8')
function walk(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const name = dir + '/' + e.name
    if (e.isSymbolicLink() || ['node_modules', 'out', '__pycache__'].includes(e.name)) return []
    return e.isDirectory() ? walk(name) : [name]
  })
}
for (const f of readdirSync(root)) {
  if (/\.md$/i.test(f)) check(['AGENTS.md', 'README.md'].includes(f), 'Unexpected document at root: ' + f)
  check(!['src', 'huyet-hoa', 'vfx-1215'].includes(f), 'Superseded root directory: ' + f)
}
const dirs = ['docs', 'apps', 'packages', 'pipelines', 'projects', 'integrations', 'tools', 'tests']
const all = dirs.flatMap(walk)
const names = new Set(all)
const index = read('docs/README.md')
const seen = new Map()
for (const f of all) {
  if (f.endsWith('.md') && f !== 'docs/README.md') {
    check(index.includes('](' + relative('docs', f).split(sep).join('/') + ')'), 'Unlisted document: ' + f)
    const digest = createHash('sha256').update(read(f).trim().replaceAll('\r\n', '\n')).digest('hex')
    check(!seen.has(digest), 'Duplicate document: ' + f + ' and ' + seen.get(digest))
    seen.set(digest, f)
  }
  if (/^(docs|apps|packages|projects|integrations|pipelines|tests|tools)\//.test(f)) {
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
    check(existsSync(target), f + ' references ' + m[1])
  }
  if (!/\.(?:ts|mjs|js)$/.test(f)) continue
  const ast = ts.createSourceFile(f, text, ts.ScriptTarget.Latest)
  function checkImport(node) {
    const source = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
      ? node.arguments[0]
      : ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier : undefined
    ts.forEachChild(node, checkImport)
    if (!source || !ts.isStringLiteralLike(source)) return
    const spec = source.text.split('?')[0]
    if (!spec.startsWith('.')) return
    const p = relative(root, resolve(root, dirname(f), spec))
      .split(sep)
      .join('/')
    if (!/^(apps|packages|pipelines|tools|projects|integrations|tests)\//.test(p)) {
      check(!/^(src|vfx-1215|huyet-hoa)\//.test(p), f + ' imports an obsolete path ' + spec)
      return
    }
    check(
      [p, p + '.ts', p + '.js', p + '.mjs', p + '/index.ts', p + '/index.js'].some((k) => names.has(k)),
      f + ' imports ' + spec,
    )
  }
  checkImport(ast)
}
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
