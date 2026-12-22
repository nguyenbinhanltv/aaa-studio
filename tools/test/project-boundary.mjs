// Validate both directions, even for imports which disappear in a production bundle.
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { posix as path } from 'node:path'

const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', 'apps/studio', 'packages', 'projects'],
  { encoding: 'utf8' },
).split(/\r?\n/)
const violations = []
for (const f of files) {
  if (!existsSync(f) || !/\.(?:[cm]?[jt]sx?|html|css)$/.test(f)) continue
  const text = readFileSync(f, 'utf8')
  const project = /^projects\/([^/]+)\//.exec(f)?.[1]
  function check(spec, index) {
    if (!spec || /^(data:|https?:)/.test(spec)) return
    const target = spec.startsWith('.') ? path.join(path.dirname(f), spec) : spec.replace(/^\//, '')
    const dest = /^projects\/([^/]+)\//.exec(target)?.[1]
    if ((dest && dest !== project) || ((project || f.startsWith('packages/')) && /^apps\//.test(target))) {
      violations.push(f + ':' + text.slice(0, index).split('\n').length + ' -> ' + target)
    }
  }
  if (/\.(?:html|css)$/.test(f)) {
    for (const m of text.matchAll(/(?:src=|href=|@import\s+|url\()\s*["']?([^'")\s]+)/g))
      check(m[1], m.index)
    continue
  }
  const source = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true)
  function visit(n) {
    // Resource paths and worker names can also be plain data, outside any import.
    if (
      !project &&
      (ts.isStringLiteralLike(n) || ts.isTemplateHead(n)) &&
      /(?:^|\/)projects\/studio-demo\/|\/assets\/(?:hiyuki\/|dummy\.glb|env\/sanctuary\.glb)|^clip:hiyuki:/.test(
        n.text,
      )
    )
      violations.push(
        f +
          ':' +
          (source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1) +
          ' contains a demo path',
      )
    const spec =
      ts.isImportDeclaration(n) || ts.isExportDeclaration(n)
        ? n.moduleSpecifier
        : ts.isImportTypeNode(n)
          ? n.argument.literal
          : (ts.isCallExpression(n) &&
                (n.expression.kind === ts.SyntaxKind.ImportKeyword ||
                  ['require', 'import.meta.glob'].includes(n.expression.getText(source)))) ||
              (ts.isNewExpression(n) &&
                ['Worker', 'URL', 'SharedWorker'].includes(n.expression.getText(source)))
            ? n.arguments?.[0]
            : null
    if (spec) {
      for (const value of ts.isArrayLiteralExpression(spec) ? spec.elements : [spec])
        check(ts.isTemplateExpression(value) ? value.head.text : value.text, n.getStart(source))
    }
    ts.forEachChild(n, visit)
  }
  visit(source)
}
console.log('Cross-boundary references:', violations.length)
if (violations.length) {
  console.error(violations.join('\n'))
  process.exitCode = 1
}
