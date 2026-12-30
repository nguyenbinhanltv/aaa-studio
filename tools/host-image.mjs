// The folder a server runs the Studio from (docs/planning/deploy.md): the two builds, apps/host/server.ts in one file, and
// only the files it reads or imports while it runs. The Dockerfile copies it into the image; tests/hosted.mjs runs it too.
//   node tools/host-image.mjs <new folder>
//   node tools/host-image.mjs --check <folder>   only the last look, at a folder that is there
// Private models never go in, also when this machine has them: a file the catalogues call optional is taken out of the
// build, and the script stops if a VRM or one of those files is left anywhere. So it does for a motion file that
// packages/animation/PROVENANCE.json has no record of: whoever adds one says first where it comes from.
import { build } from 'esbuild'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

const root = resolve(import.meta.dirname, '..')
const only = process.argv[2] === '--check', given = process.argv[only ? 3 : 2], out = given && resolve(given)
process.chdir(root)
if (!out || existsSync(out) !== only) {
  console.error(!out ? 'usage: node tools/host-image.mjs [--check] <folder>' : out + (only ? ' is not there' : ' is already there'))
  process.exit(2)
}
const copy = (from, to = from) => {
  mkdirSync(dirname(join(out, to)), { recursive: true })
  cpSync(from, join(out, to), { recursive: true, dereference: true })
}
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
if (only) {
  look()
  process.exit()
}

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
copy('apps/api/library.json') // the effects of the library and the grey figure, which registry.ts reads
copy('packages/animation/motion-origins.json')
copy('apps/api/motion-library.json') // the motions of the library as text (motion-text.ts)

// The installed projects as the registry reads them: the manifest, the files it asks for, the catalogue. No content.
for (const at of projects()) {
  const manifest = json(at + 'project.json')
  for (const f of ['project.json', 'index.html', 'studio/index.ts', manifest.catalog, 'catalog/assets.json', 'catalog/contents.json', 'catalog/sources.json', 'catalog/budgets.json'])
    if (f && existsSync(at + f)) copy(at + f)
}
for (const f of optional()) rmSync(join(out, 'dist/studio', f.replace(/^public\//, '')), { force: true })

// The documents, which an agent reads at /mcp (apps/mcp/pages.ts).
for (const f of readdirSync('docs', { recursive: true, encoding: 'utf8' })) if (f.endsWith('.md')) copy(join('docs', f))

// The reference effects and their cards; the material samples stay out (vendor/README.md).
for (const f of ['vendor/00gamedevs', 'vendor/eteru', 'vendor/thumbs', 'vendor/README.md', 'LICENSES']) copy(f)

const files = look()
const mb = files.reduce((n, f) => n + statSync(f).size, 0) / 2 ** 20
console.log(`host-image: ${files.length} files, ${mb.toFixed(1)} MB, from npm: ${[...npm].join(', ')}`)

/** The folders of the installed projects. */
function projects() {
  return existsSync('projects') ? readdirSync('projects').map((id) => 'projects/' + id + '/').filter((at) => existsSync(at + 'project.json')) : []
}
/** The files that a project calls optional: a private model. */
function optional() {
  return projects().map((at) => at + 'catalog/sources.json').filter((f) => existsSync(f)).flatMap((f) => json(f).optional ?? [])
}
/** The files of the folder. Stops at one that may not be in an image. */
function look() {
  const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
  const names = new Set(optional().map((f) => basename(f)))
  // A motion is known by its bytes: a build gives it another name. A record says who made it, where it is from and under what
  // licence. The kit's walk is the only one that may leave open where it is from.
  const known = new Set(json('packages/animation/PROVENANCE.json').files.filter((r) => r.author && r.licence && (r.source || r.file === 'packages/avatar/assets/elyth-base-walk.vrma')).map((r) => r.sha256))
  const wrong = files.filter((f) => /\.(vrm|blend|fbx|env|pem|key)$/i.test(f) || names.has(basename(f)))
  const unknown = files.filter((f) => /\.(vrma|bvh)$/i.test(f) && !known.has(createHash('sha256').update(readFileSync(f)).digest('hex')))
  if (wrong.length) console.error('host-image: these may not be in an image:\n  ' + wrong.join('\n  '))
  if (unknown.length) console.error('host-image: packages/animation/PROVENANCE.json has no full record of these motions:\n  ' + unknown.join('\n  '))
  if (wrong.length + unknown.length) process.exit(1)
  return files
}
