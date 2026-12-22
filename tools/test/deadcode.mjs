// Is everything in the Studio still used? Fails when a file under apps/studio, packages or projects/studio-demo/content is reached by nothing, or when an
// exported name is imported by no other file and not used in its own. Reads only, writes nothing.
//   node tools/test/deadcode.mjs
// A file counts as reached when the bundle from apps/studio/boot.ts includes it (static and dynamic imports),
// when a reachable Vite module imports a local asset glob,
// when code loads it with `new URL("./file", import.meta.url)`, or when it is a .d.ts or .d.mts declaration.
// The avatar engine in packages/avatar also counts as reached from its Node users (apps/api/avatar, pipelines/avatar);
// its assets/ and PROVENANCE.json are read by path at run time (Blender, Python, the Vite routes, tools/studio/charakuru-check.mjs).
import { build } from 'esbuild'
import ts from 'typescript'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const rel = (p) => relative(root, p).replaceAll('\\', '/')
const all = []
function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    statSync(p).isDirectory() ? walk(p) : all.push(p)
  }
}
const packs = existsSync(join(root, 'projects')) ? readdirSync(join(root, 'projects')).map(p => 'projects/' + p).filter(p => existsSync(join(root,p,'studio/index.ts'))) : []
for (const dir of ['apps/studio','packages', ...packs.flatMap(p => [p + '/studio',p + '/content'])]) if (existsSync(join(root,dir))) walk(join(root,dir))

// ---- files
const ASSET = /\.(glb|gltf|png|jpg|jpeg|webp|ogg|mp3|wav|bin|wasm|svg|mp4|webm)$/i
const reached = new Set()
const result = await build({
  absWorkingDir: root,
  entryPoints: ['apps/studio/boot.ts','apps/studio/home.ts','apps/studio/editor.ts',...packs.map(p => p + '/studio/index.ts')],
  bundle: true,
  write: false,
  metafile: true,
  format: 'esm',
  outdir: 'out',
  logLevel: 'silent',
  loader: { '.css': 'empty' },
  plugins: [
    {
      name: 'scan',
      setup(b) {
        b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, external: true }))
        b.onResolve({ filter: /\?/ }, (a) => {
          const abs = resolve(a.resolveDir, a.path.split('?')[0])
          reached.add(abs)
          return { path: abs, namespace: 'asset' }
        })
        b.onResolve({ filter: ASSET }, (a) => {
          if (a.path.startsWith('/')) return { path: a.path, external: true }
          const abs = resolve(a.resolveDir, a.path)
          reached.add(abs)
          return { path: abs, namespace: 'asset' }
        })
        b.onLoad({ filter: /.*/, namespace: 'asset' }, () => ({ contents: "export default ''", loader: 'js' }))
      },
    },
  ],
})
for (const p of Object.keys(result.metafile.inputs)) if (!p.startsWith('asset:')) reached.add(resolve(root, p))
// Stylesheets are loaded empty above, so follow their own relative @import lines here.
for (const p of reached) {
  if (!p.endsWith('.css') || !existsSync(p)) continue
  for (const [, to] of readFileSync(p, 'utf8').matchAll(/^\s*@import\s+["'](\.[^"']+)["']/gm)) reached.add(resolve(p, '..', to))
}
const engineEntries = []
const walkEngine = (d) => {
  for (const n of readdirSync(join(root, d))) {
    const p = d + '/' + n
    statSync(join(root, p)).isDirectory() ? walkEngine(p) : n.endsWith('.mjs') && engineEntries.push(p)
  }
}
walkEngine('apps/api/avatar')
walkEngine('pipelines/avatar')
const engine = await build({ absWorkingDir: root, entryPoints: engineEntries, bundle: true, write: false, metafile: true, format: 'esm', platform: 'node', packages: 'external', outdir: 'out', logLevel: 'silent' })
for (const p of Object.keys(engine.metafile.inputs)) reached.add(resolve(root, p))
for (const p of all) if (/^packages\/avatar\/(assets\/|PROVENANCE\.json$)/.test(rel(p))) reached.add(p)
for (const p of all) if (p.endsWith('.d.mts')) reached.add(p) // declarations of packages/vfx/library/*.mjs, as .d.ts
const sources = all.filter((p) => /\.ts$/.test(p))
for (const p of sources) {
  if (p.endsWith('.d.ts')) reached.add(p)
  const source = readFileSync(p, 'utf8')
  // esbuild does not expand Vite's single-directory asset imports.
  if (reached.has(p)) {
    for (const m of source.matchAll(/import\.meta\.glob\(\s*["']\.\/\*\.(\w+)["']/g)) {
      const suffix = '.' + m[1]
      if (!ASSET.test(suffix)) continue
      for (const file of all) if (dirname(file) === dirname(p) && file.endsWith(suffix)) reached.add(file)
    }
  }
  for (const m of source.matchAll(/new URL\(\s*["'](\.[^"']+)["']\s*,\s*import\.meta\.url\s*\)/g)) reached.add(resolve(dirname(p), m[1]))
}


// ---- exports
const code = sources.filter((p) => !p.endsWith('.d.ts'))
const parsed = new Map(code.map((f) => [f, ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true)]))
const target = (from, spec) => {
  if (!spec.startsWith('.')) return null
  const base = resolve(dirname(from), spec)
  return [base, base + '.ts', join(base, 'index.ts')].find((p) => parsed.has(p)) ?? null
}
const imported = new Map()
const need = (f) => imported.get(f) ?? imported.set(f, new Set()).get(f)
// Vite generates the lazy registry from trusted manifests.
for (const p of packs) need(resolve(root,p,'studio/index.ts')).add('integration')
const exported = new Map()
for (const [file, sf] of parsed) {
  const names = new Map()
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) {
      const t = target(file, node.moduleSpecifier.text)
      if (t) {
        const set = need(t)
        if (ts.isExportDeclaration(node)) {
          if (node.exportClause && ts.isNamedExports(node.exportClause)) node.exportClause.elements.forEach((e) => set.add((e.propertyName ?? e.name).text))
          else set.add('*')
        } else if (node.importClause) {
          const c = node.importClause
          if (c.name) set.add('default')
          const b = c.namedBindings
          if (b && ts.isNamespaceImport(b)) set.add('*')
          else if (b) b.elements.forEach((e) => set.add((e.propertyName ?? e.name).text))
        }
      }
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const t = target(file, node.arguments[0].text)
      if (t) need(t).add('*')
    }
    const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined
    if (mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) && node.parent === sf) {
      if (ts.isVariableStatement(node)) node.declarationList.declarations.forEach((d) => ts.isIdentifier(d.name) && names.set(d.name.text, line(d)))
      else if (node.name) names.set(mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword) ? 'default' : node.name.text, line(node))
    }
    if (ts.isExportDeclaration(node) && !node.moduleSpecifier && node.exportClause && ts.isNamedExports(node.exportClause)) node.exportClause.elements.forEach((e) => names.set(e.name.text, line(e)))
    ts.forEachChild(node, visit)
  }
  visit(sf)
  exported.set(file, names)
}
// esbuild strips type-only modules. Follow type edges from reached sources as well.
for (const file of reached) {
  const sf = parsed.get(file)
  if (!sf) continue
  for (const node of sf.statements) {
    if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) || !node.moduleSpecifier) continue
    const t = target(file,node.moduleSpecifier.text)
    if (t) reached.add(t)
  }
}
const deadFiles = all.filter((p) => !reached.has(p)).map(rel)
const deadExports = []
for (const [file, names] of exported) {
  const used = imported.get(file) ?? new Set()
  if (used.has('*')) continue
  const text = readFileSync(file, 'utf8')
  for (const [name, line] of names) {
    if (used.has(name) || name === 'default') continue
    const own = (text.match(new RegExp('(?<![\\w$])' + name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) ?? []).length
    if (own <= 1) deadExports.push(`${rel(file)}:${line} ${name}`)
  }
}

console.log(`${all.length} files in Studio, ${deadFiles.length} reached by nothing; ${[...exported.values()].reduce((n, m) => n + m.size, 0)} exports, ${deadExports.length} unused`)
for (const f of deadFiles) console.log('  file   ' + f)
for (const e of deadExports) console.log('  export ' + e)
process.exitCode = deadFiles.length || deadExports.length ? 1 : 0
