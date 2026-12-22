// Studio Demo's own layers: studio/ composes runtime/ and content/; runtime/ and content/ never reach back into studio/.
//   node projects/studio-demo/tests/boundary.mjs
// 1. Every reference in runtime/ and content/ (import, export from, import type, import(), require, new Worker/URL,
//    CSS @import and url()) is resolved; none may land in studio/, not even a type.
// 2. Neither layer names the Studio's services or DOM: no __studio, no #studio selector, no commands.run, no studio.button.
// 3. The HIYUKI combat take table and the fight state run in Node, where there is no DOM at all.
// Reads only, writes nothing. Exits 1 with one line per problem.
import ts from 'typescript'
import { build } from 'esbuild'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = resolve(base, '../..')
const rel = (p) => relative(root, p).replaceAll('\\', '/')
const studio = join(base, 'studio')
const problems = []
const files = []
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(?:[cm]?[jt]sx?|css|html)$/.test(n)) files.push(p)
  }
}
for (const layer of ['runtime', 'content']) walk(join(base, layer))
if (!files.some((f) => f.startsWith(join(base, 'runtime')))) problems.push('runtime/ has no source files')

// ---- 1. references
let references = 0
for (const f of files) {
  const text = readFileSync(f, 'utf8')
  const line = (index) => text.slice(0, index).split('\n').length
  const check = (spec, index) => {
    if (!spec || /^(?:data:|https?:|#)/.test(spec)) return
    references++
    const target = spec.startsWith('.') ? resolve(dirname(f), spec.split('?')[0])
      : spec.startsWith('/projects/') ? resolve(root, '.' + spec.split('?')[0]) : null
    if (target && (target === studio || target.startsWith(studio + '\\') || target.startsWith(studio + '/')))
      problems.push(`${rel(f)}:${line(index)} reaches the integration layer: ${spec}`)
  }
  if (/\.(?:css|html)$/.test(f)) {
    for (const m of text.matchAll(/(?:src=|href=|@import\s+|url\()\s*["']?([^'")\s]+)/g)) check(m[1], m.index)
  } else {
    const source = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true)
    const visit = (n) => {
      const spec = ts.isImportDeclaration(n) || ts.isExportDeclaration(n) ? n.moduleSpecifier
        : ts.isImportTypeNode(n) ? n.argument.literal
        : (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || n.expression.getText(source) === 'require')) ||
          (ts.isNewExpression(n) && ['Worker', 'SharedWorker', 'URL'].includes(n.expression.getText(source)))
          ? n.arguments?.[0] : null
      if (spec && ts.isStringLiteralLike(spec)) check(spec.text, n.getStart(source))
      ts.forEachChild(n, visit)
    }
    visit(source)
  }
  // ---- 2. the Studio's services and DOM, by name (comments are left out)
  const code = /\.(?:css|html)$/.test(f) ? text : text.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`\\])\/\/.*$/gm, '$1')
  for (const [pattern, what] of [
    [/__studio\b/, 'the Studio test hook'],
    [/#studio\b/, "the Studio's DOM"],
    [/\bcommands\.run\s*\(/, 'a Studio command'],
    [/\bstudio\s*\.\s*button\s*\(/, "a Studio control"],
  ]) {
    const m = pattern.exec(code)
    if (m) problems.push(`${rel(f)}:${code.slice(0, m.index).split('\n').length} uses ${what}`)
  }
}

// ---- 3. no DOM: bundle two modules for Node and run them
if (typeof document !== 'undefined' || typeof window !== 'undefined') problems.push('this test must run without a DOM')
let built = 0
try {
  const out = await build({
    absWorkingDir: root,
    stdin: {
      resolveDir: base,
      contents: [
        "export { catalog, MANUAL } from './content/characters/hiyuki-combat/score'",
        "export { BUFFER, STOP_LIGHT, STOP_HEAVY, cooldowns } from './runtime/combat/fightstate'",
      ].join('\n'),
    },
    bundle: true, write: false, format: 'esm', platform: 'node', external: ['three'], metafile: true, logLevel: 'silent',
  })
  for (const input of Object.keys(out.metafile.inputs))
    if (resolve(root, input).startsWith(studio)) problems.push('the Node bundle pulls in ' + input)
  const code = out.outputFiles[0].text.replaceAll('from "three"', `from "${import.meta.resolve('three')}"`)
  const mod = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  const takes = mod.catalog({ panel: null, revision: 0 })
  built = takes.size
  const manual = takes.get(mod.MANUAL)
  if (!manual || manual.ids !== 'G' || !(manual.dur > 0)) problems.push('the combat take table did not build its open drill without a DOM')
  if (takes.size < 3) problems.push('the combat take table built ' + takes.size + ' takes')
  if (mod.BUFFER !== 0.18) problems.push('fight state BUFFER is ' + mod.BUFFER)
} catch (error) {
  problems.push('the combat take table and fight state do not run in Node: ' + String(error.message ?? error).split('\n').slice(0, 4).join(' | '))
}

console.log(`studio-demo layers: ${files.length} files, ${references} references, ${built} combat takes built without a DOM`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else console.log('runtime/ and content/ never reach studio/')
