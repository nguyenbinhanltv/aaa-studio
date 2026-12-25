// The folder a server runs the Studio from (docs/planning/deploy.md): the two builds, apps/host/server.ts in one file, and
// only the files it reads or imports while it runs. The Dockerfile copies it into the image; tests/hosted.mjs runs it too.
//   node tools/host-image.mjs <new folder>
// Private models never go in, also when this machine has them: a file the catalogues call optional is taken out of the
// build, and the script stops if a VRM or one of those files is left anywhere.
import { build } from 'esbuild'
import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

const root = resolve(import.meta.dirname, '..')
process.chdir(root)
const out = process.argv[2] && resolve(process.argv[2])
if (!out || existsSync(out)) {
  console.error(out ? out + ' is already there' : 'usage: node tools/host-image.mjs <new folder>')
  process.exit(2)
}
const copy = (from, to = from) => {
  mkdirSync(dirname(join(out, to)), { recursive: true })
  cpSync(from, join(out, to), { recursive: true, dereference: true })
}
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

// The three builds: the Studio, the front page, and the docs beside it (apps/docs, a package with packages of its own).
if (!existsSync('apps/docs/node_modules')) {
  console.error('host-image: the docs have no packages yet: npm --prefix apps/docs ci --ignore-scripts')
  process.exit(1)
}
const run = promisify(execFile)
const vite = (name, env) =>
  run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', join(out, 'dist', name), '--logLevel', 'error'], { env: { ...process.env, VITE_EDITOR_ONLY: '', VITE_FRONT_ONLY: '', ...env } })
await Promise.all([vite('studio', {}), vite('landing', { VITE_FRONT_ONLY: '1' }), run(process.execPath, ['--run', 'build'], { cwd: 'apps/docs', env: { ...process.env, DOCS_OUT: join(out, 'docs') }, maxBuffer: 2 ** 26 })])
renameSync(join(out, 'docs'), join(out, 'dist/landing/docs')) // Vite empties the front page's folder when it begins

// The server, the modules it imports by path while it runs (tools/vite-home.ts, apps/api/account.ts, apps/host/programs.ts),
// and the programs an operator runs in the image (docs/operations/hosted.md), with everything they import. A package from npm goes in whole; its licence with it.
await build({ entryPoints: ['apps/host/server.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node24', loader: { '.css': 'text' }, outfile: join(out, 'server.mjs'), logLevel: 'warning' })
const { metafile } = await build({
  entryPoints: ['account.ts', 'avatar/store/rows.mjs', 'avatar/studio.mjs', 'backup.ts', 'bring-back.ts', 'changing.ts', 'deliveries.ts', 'delivery.ts', 'editor.ts', 'export.ts', 'invite.ts', 'local.ts', 'mirror.ts', 'move.ts', 'packing.ts', 'postgres.ts', 'projects.ts', 'remote.ts', 'shared.ts', 'signin.ts', 'tidy.ts', 'uploads.ts', 'usage.ts', '../mcp/hosted.ts'].map((f) => join('apps/api', f)),
  bundle: true, write: false, metafile: true, platform: 'node', format: 'esm', outdir: join(out, 'unused'), logLevel: 'warning', preserveSymlinks: true,
})
const npm = new Set()
for (const file of Object.keys(metafile.inputs)) {
  const inPackage = /^(?:apps\/)?node_modules\/(?:@[^/]+\/)?[^/]+/.exec(file)?.[0]
  if (inPackage) npm.add(inPackage)
  else copy(file)
}
for (const name of npm) copy(name)
// One that is asked for and is not here would be noticed only when somebody uses it.
const asked = readdirSync('apps/host').filter((f) => f.endsWith('.ts')).flatMap((f) => [...readFileSync('apps/host/' + f, 'utf8').matchAll(/\bapi\('([^']+)'\)/g)].map((m) => m[1])), absent = [...new Set(asked)].filter((f) => !existsSync(join(out, 'apps/api', f)))
if (absent.length) {
  console.error('host-image: the server asks for these while it runs, and they are not in entryPoints:\n  ' + absent.join('\n  '))
  process.exit(1)
}
for (const f of [...readdirSync('apps/api'), ...readdirSync('apps/api/postgres').map((f) => 'postgres/' + f)]) if (f.endsWith('.sql')) copy('apps/api/' + f)
writeFileSync(join(out, 'package.json'), JSON.stringify({ name: 'aaa-studio-host', private: true, type: 'module' }) + '\n')
copy('apps/package.json')
copy('apps/api/library.json') // the effects of the library, which registry.ts reads

// The installed projects as the registry reads them: the manifest, the files it asks for, the catalogue. No content.
const optional = new Set()
for (const id of existsSync('projects') ? readdirSync('projects') : []) {
  const at = 'projects/' + id + '/'
  if (!existsSync(at + 'project.json')) continue
  const manifest = json(at + 'project.json')
  for (const f of ['project.json', 'index.html', 'studio/index.ts', manifest.catalog, 'catalog/assets.json', 'catalog/contents.json', 'catalog/sources.json', 'catalog/budgets.json'])
    if (f && existsSync(at + f)) copy(at + f)
  if (existsSync(at + 'catalog/sources.json')) for (const f of json(at + 'catalog/sources.json').optional ?? []) optional.add(f)
}
for (const f of optional) rmSync(join(out, 'dist/studio', f.replace(/^public\//, '')), { force: true })

// The documents, which an agent reads at /mcp (apps/mcp/pages.ts).
for (const f of readdirSync('docs', { recursive: true, encoding: 'utf8' })) if (f.endsWith('.md')) copy(join('docs', f))

// The reference effects and their cards; the material samples stay out (vendor/README.md).
for (const f of ['vendor/00gamedevs', 'vendor/eteru', 'vendor/thumbs', 'vendor/README.md', 'LICENSES']) copy(f)

const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
const names = new Set([...optional].map((f) => basename(f)))
const wrong = files.filter((f) => /\.(vrm|blend|fbx|env|pem|key)$/i.test(f) || names.has(basename(f)))
if (wrong.length) {
  console.error('host-image: these may not be in an image:\n  ' + wrong.join('\n  '))
  process.exit(1)
}
const mb = files.reduce((n, f) => n + statSync(f).size, 0) / 2 ** 20
console.log(`host-image: ${files.length} files, ${mb.toFixed(1)} MB, from npm: ${[...npm].join(', ')}`)
