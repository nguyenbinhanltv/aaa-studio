// The checks that belong to each installed project, run once for every package the registry finds
// (apps/api/registry.ts). A checkout with no project fails: there was nothing to check, and a gate must not read that as
// a pass. The Studio's own checks are elsewhere (npm run test:studio). Headless; needs no build.
//   node tools/test/projects.mjs                 every installed project: manifest, catalog, its tests
//   node tools/test/projects.mjs --no-tests      manifest, catalog and the project's own boundary checks
//                                                (projects/<id>/tests/boundary*.mjs: Node only, no browser; npm run check:layout)
//   node tools/test/projects.mjs --only <id>     one project
//   node tools/test/projects.mjs --allow-none    no project is fine: tests/projects-matrix.mjs has a copy without one
// Per project:
//   - the registry accepts its project.json (an invalid package stops a build, so it fails here first);
//   - its catalog matches the files on disk, when project.json names one (tools/studio/project-catalog.mjs --project);
//   - its own tests, projects/<id>/tests/*.mjs, each with node;
//   - the repository-wide integration tests written for it before projects had a tests/ folder of their own (INTEGRATION).
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
// Root tests that need one project's content. They run only where that project is installed. Move a test into
// projects/<id>/tests/ and drop it here when its project takes it over.
const INTEGRATION = {
  'studio-demo': [
    'tests/project-server.mjs', 'tests/combat-assets.mjs', 'tests/huyet-hoa.mjs',
    'tests/audio-clock.mjs', 'tests/audio-foley.mjs', 'tests/hiyuki-contacts.mjs',
  ],
}
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const tests = !args.includes('--no-tests')
const { scanPackages } = await import(pathToFileURL(join(root, 'apps/api/registry.ts')).href)
const scan = scanPackages(join(root, 'projects'))
const failed = []
for (const p of scan.problems) {
  if (only && p.id !== only) continue
  if (p.status === 'invalid') failed.push(`projects/${p.id}: the registry refuses it: ${p.reason}`)
  else console.log(`projects/${p.id}: not a Studio package (${p.reason}); skipped`)
}
const packages = scan.packages.filter((p) => !only || p.id === only)
if (only && !packages.length && !scan.problems.some((p) => p.id === only)) failed.push(`projects/${only}: not installed`)
else if (!packages.length && !args.includes('--allow-none')) failed.push('no project is installed in projects/: nothing was checked')
const run = (id, cmd) => {
  console.log(`=== ${id}: ${cmd.join(' ')}`)
  const r = spawnSync(process.execPath, cmd, { cwd: root, stdio: 'inherit', env: { ...process.env, AAA_PROJECT: id } })
  if (r.status !== 0) failed.push(`${id}: ${cmd.join(' ')} exited ${r.status ?? r.signal}`)
}
for (const p of packages) {
  const base = 'projects/' + p.id
  const meta = JSON.parse(readFileSync(join(root, base, 'project.json'), 'utf8'))
  if (meta.catalog) run(p.id, ['tools/studio/project-catalog.mjs', '--project', p.id])
  const own = existsSync(join(root, base, 'tests'))
    ? readdirSync(join(root, base, 'tests')).filter((f) => f.endsWith('.mjs')).sort().map((f) => base + '/tests/' + f)
    : []
  const boundary = own.filter((f) => /\/boundary[^/]*\.mjs$/.test(f))
  for (const t of tests ? [...own, ...(INTEGRATION[p.id] ?? [])] : boundary) run(p.id, [t])
}
console.log(
  packages.length
    ? `${packages.length} installed project${packages.length > 1 ? 's' : ''} (${packages.map((p) => p.id).join(', ')}), ${failed.length} failed`
    : 'No installed project',
)
for (const f of failed) console.error('  ' + f)
process.exitCode = failed.length ? 1 : 0
