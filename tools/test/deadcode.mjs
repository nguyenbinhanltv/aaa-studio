// Is everything in the Studio still used? Fails when a file under apps/studio, packages or an installed project's
// studio/, runtime/ or content/ is reached by nothing, or when an exported name is imported by no other file and not
// used in its own. Reads only, writes nothing (except tools/test/public-api.json with --write-api).
//   node tools/test/deadcode.mjs              the check
//   node tools/test/deadcode.mjs --write-api  rewrite tools/test/public-api.json from the installed projects
// Entry points are the real ones: the home page and the host of every project (apps/studio/home.ts, boot.ts),
// each installed project's studio/index.ts (the official loader registers it), the avatar engine's Node users
// (apps/api/avatar, pipelines/avatar), and the gates of the Motion library (tests/motion-gate.mjs, tests/motion-transfer.mjs and tests/motion-set.mjs run them). A file counts as reached when the bundle from an entry includes it (static and
// dynamic imports), when a reachable Vite module imports a local asset glob, when code loads it with
// `new URL("./file", import.meta.url)` or imports it as `./file?worker&url`, or when it is a .d.ts or .d.mts declaration. packages/avatar's assets/ and
// PROVENANCE.json, apps/studio/lang/vi.json (vite.config.ts), and the gate's numbers beside each shelf of motions (packages/animation/shelf/*.json,
// tests/motion-gate.mjs), are read by path at run time (Blender, Python, the Vite routes, tools/studio/charakuru-check.mjs).
//
// The public API. Shared packages serve projects too: a package file or export that only projects use is not dead,
// it is public API. The check runs twice. With the installed projects, nothing may be dead. Without them (as a Studio
// checkout with no projects/ is), what is dead must be exactly what tools/test/public-api.json declares: the package
// files and exports that only projects keep alive. In this repository's git checkout the list is proven both ways (an
// undeclared or a stale entry fails), so a copy without projects reports 0 without hiding real dead code. A physical copy
// with other projects or none (tests/projects-matrix.mjs) cannot prove the entries its projects do not use and trusts
// them; the output says how many.
import { build } from 'esbuild'
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const rel = (p) => relative(root, p).replaceAll('\\', '/')
const API = join(root, 'tools/test/public-api.json')
// Installed packages: a projects/<id>/ with a project.json and its integration (the registry's rule, apps/api/registry.ts).
const packs = existsSync(join(root, 'projects'))
  ? readdirSync(join(root, 'projects'))
      .map((p) => 'projects/' + p)
      .filter((p) => existsSync(join(root, p, 'project.json')) && existsSync(join(root, p, 'studio/index.ts')))
  : []
const GATES = ['packages/animation/gate/index.ts', 'packages/animation/gate/given.ts', 'packages/animation/gate/set.ts']
const ASSET = /\.(glb|gltf|png|jpg|jpeg|webp|ogg|mp3|wav|bin|wasm|svg|mp4|webm)$/i

async function analyse(projects) {
  const all = []
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      statSync(p).isDirectory() ? walk(p) : all.push(p)
    }
  }
  for (const dir of ['apps/studio', 'packages', ...projects.flatMap((p) => [p + '/studio', p + '/runtime', p + '/content'])])
    if (existsSync(join(root, dir))) walk(join(root, dir))

  // ---- files
  const reached = new Set()
  const bundle = (entryPoints) => build({
    absWorkingDir: root,
    entryPoints,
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
  const result = await bundle(['apps/studio/boot.ts', 'apps/studio/home.ts', ...projects.map((p) => p + '/studio/index.ts')])
  for (const p of Object.keys(result.metafile.inputs)) if (!p.startsWith('asset:')) reached.add(resolve(root, p))
  // Vite's code globs (`import.meta.glob("../dir/*/file.ts")`, a registry of folders): esbuild does not expand them. A
  // reached file's glob reaches every source it matches and what those import; each match counts as imported whole.
  const globbed = new Set(), workers = new Set(), scanned = new Set()
  const slash = (p) => p.replaceAll('\\', '/')
  const globOf = (dir, pattern) => {
    const abs = slash(resolve(dir, pattern)).replace(/[.+^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp('^' + abs.replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*') + '$')
    return (p) => re.test(slash(p))
  }
  for (let fresh = [true]; fresh.length; ) {
    fresh = []
    for (const p of [...reached]) {
      if (!/\.ts$/.test(p) || scanned.has(p) || !existsSync(p)) continue
      scanned.add(p)
      const source = readFileSync(p, 'utf8')
      // A module worker starts a separate Vite bundle. Follow its imports from the
      // reachable creator, including modules used only by the worker.
      for (const m of source.matchAll(/\bnew\s+(?:Shared)?Worker\s*\(\s*new\s+URL\s*\(\s*["'](\.{1,2}\/[^"'?]+\.[cm]?[jt]s)["']\s*,\s*import\.meta\.url\s*\)/g)) {
        const worker = resolve(dirname(p), m[1])
        if (!workers.has(worker)) workers.add(worker), fresh.push(worker)
      }
      for (const m of source.matchAll(/import\.meta\.glob(?:<[^>]*>)?\(\s*["'](\.{1,2}\/[^"']*\*[^"']*\.[cm]?[jt]s)["']/g)) {
        const hit = globOf(dirname(p), m[1])
        for (const f of all) if (hit(f) && !globbed.has(f)) globbed.add(f), fresh.push(f)
      }
    }
    if (fresh.length) for (const p of Object.keys((await bundle(fresh)).metafile.inputs)) if (!p.startsWith('asset:')) reached.add(resolve(root, p))
  }
  // The project list's page is not bundled above: the files it links itself (the icons).
  for (const [, to] of readFileSync(join(root, 'index.html'), 'utf8').matchAll(/<link [^>]*href="\/(apps\/[^"]+)"/g)) reached.add(resolve(root, to))
  // Stylesheets are loaded empty above, so follow their own relative @import lines and pictures here.
  for (const p of reached) {
    if (!p.endsWith('.css') || !existsSync(p)) continue
    for (const [, to] of readFileSync(p, 'utf8').matchAll(/(?:^\s*@import\s+|url\()["'](\.[^"']+)["']/gm)) reached.add(resolve(p, '..', to))
  }
  const engineEntries = []
  const walkEngine = (d) => {
    if (!existsSync(join(root, d))) return
    for (const n of readdirSync(join(root, d))) {
      const p = d + '/' + n
      statSync(join(root, p)).isDirectory() ? walkEngine(p) : n.endsWith('.mjs') && engineEntries.push(p)
    }
  }
  walkEngine('apps/api/avatar')
  walkEngine('pipelines/avatar')
  const engine = await build({ absWorkingDir: root, entryPoints: [...engineEntries, ...GATES], bundle: true, write: false, metafile: true, format: 'esm', platform: 'node', packages: 'external', outdir: 'out', logLevel: 'silent' })
  for (const p of Object.keys(engine.metafile.inputs)) reached.add(resolve(root, p))
  for (const p of all) if (/^packages\/avatar\/(assets\/|PROVENANCE\.json$)|^packages\/animation\/shelf\/\w+\.json$|^apps\/studio\/lang\/vi\.json$/.test(rel(p))) reached.add(p)
  for (const p of all) if (p.endsWith('.d.mts')) reached.add(p) // declarations of packages/vfx/library/*.mjs, as .d.ts
  reached.add(resolve(root, 'packages/animation/PROVENANCE.json')) // tools/host-image.mjs reads it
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
    // A worklet, by the address Vite gives its bundle.
    if (reached.has(p)) for (const m of source.matchAll(/from ["'](\.[^"'?]+)\?worker&url["']/g)) reached.add(resolve(dirname(p), m[1] + '.ts'))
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
  for (const p of projects) need(resolve(root, p, 'studio/index.ts')).add('integration')
  for (const f of [...globbed, ...GATES.map((f) => resolve(root, f))]) need(f).add('*')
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
      const t = target(file, node.moduleSpecifier.text)
      if (t) reached.add(t)
    }
  }
  // A project's catalog names its own content assets by repository path ("projects/<id>/content/x.glb"); the Studio
  // loads them through the project's asset route. Such an asset is alive when reached code of that project names it.
  for (const file of [...reached]) {
    const own = /^(projects\/[^/]+)\//.exec(rel(file))?.[1]
    if (!own || !/\.(ts|mjs|js)$/.test(file)) continue
    for (const m of readFileSync(file, 'utf8').matchAll(/["'`](projects\/[^"'`\s]+)["'`]/g))
      if (m[1].startsWith(own + '/') && ASSET.test(m[1])) reached.add(join(root, m[1]))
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
      if (own <= 1) deadExports.push({ key: `${rel(file)}:${name}`, line: `${rel(file)}:${line} ${name}` })
    }
  }
  return { files: all.length, exports: [...exported.values()].reduce((n, m) => n + m.size, 0), deadFiles, deadExports }
}

const full = await analyse(packs)
const bare = packs.length ? await analyse([]) : full
const declared = existsSync(API) ? JSON.parse(readFileSync(API, 'utf8')) : { files: [], exports: [] }
const problems = []
// What only projects keep alive: dead without them, alive with them. Only package code can be public API.
const fullFiles = new Set(full.deadFiles)
const fullExports = new Set(full.deadExports.map((e) => e.key))
const onlyProjects = {
  files: bare.deadFiles.filter((f) => !fullFiles.has(f) && f.startsWith('packages/')).sort(),
  exports: bare.deadExports.filter((e) => !fullExports.has(e.key) && e.key.startsWith('packages/')).map((e) => e.key).sort(),
}
if (process.argv.includes('--write-api')) {
  if (!packs.length) throw Error('--write-api needs the installed projects that use the public API')
  writeFileSync(API, JSON.stringify({ about: 'Package files and exports that only installed projects use: the shared packages\' public API for projects. Written by node tools/test/deadcode.mjs --write-api; checked both ways whenever a project is installed (docs/development/testing.md).', ...onlyProjects }, null, 2) + '\n')
  Object.assign(declared, onlyProjects)
}
const files = new Set(declared.files)
const exports = new Set(declared.exports)
// In this repository's git checkout every project that uses the public API is installed, so each declared entry must be
// in use (stale otherwise). A physical copy with other projects or none (tests/projects-matrix.mjs) trusts what its
// projects do not use; an entry the Studio uses itself is wrong everywhere.
let gitTop = ''
try {
  gitTop = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
} catch {}
const isRepo = !!gitTop && resolve(gitTop) === resolve(root)
const trusted = new Set()
for (const f of onlyProjects.files) if (!files.has(f)) problems.push(`  api    ${f}: only projects use this file; declare it in tools/test/public-api.json (--write-api)`)
for (const e of onlyProjects.exports) if (!exports.has(e)) problems.push(`  api    ${e}: only projects use this export; declare it in tools/test/public-api.json (--write-api)`)
for (const [list, used, dead] of [[files, onlyProjects.files, fullFiles], [exports, onlyProjects.exports, fullExports]])
  for (const x of list) {
    if (used.includes(x)) continue
    if (!dead.has(x)) problems.push(`  api    ${x}: declared public API, but the Studio uses it itself, or it is gone; remove it (--write-api)`)
    else if (isRepo && packs.length) problems.push(`  api    ${x}: declared public API, but no installed project uses it; remove it (--write-api)`)
    else trusted.add(x)
  }
const deadFiles = full.deadFiles.filter((f) => !trusted.has(f))
const deadExports = full.deadExports.filter((e) => !trusted.has(e.key))

console.log(`${full.files} files in Studio and ${packs.length} installed projects (${packs.map((p) => p.slice(9)).join(', ') || 'none'}), ${deadFiles.length} reached by nothing; ${full.exports} exports, ${deadExports.length} unused`)
console.log(
  `Public API for projects: ${onlyProjects.files.length} files and ${onlyProjects.exports.length} exports used only by the installed projects` +
    (trusted.size ? `; ${trusted.size} more declared entries trusted from tools/test/public-api.json (no installed project here uses them)` : '') +
    (problems.length ? `; ${problems.length} differ from the declaration` : ''),
)
for (const f of deadFiles) console.log('  file   ' + f)
for (const e of deadExports) console.log('  export ' + e.line)
for (const p of problems) console.log(p)
process.exitCode = deadFiles.length || deadExports.length || problems.length ? 1 : 0
