// The one project registry (registry.ts): manifests, statuses and the policy every endpoint applies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import {
  allowList,
  assertValid,
  backendProjects,
  describeProjects,
  parseManifest,
  resolveProject,
  scanPackages,
  type Context,
} from '../registry.ts'

const LOCAL = 'local-00000000-0000-4000-8000-000000000001'
function fixture(root: string) {
  const pack = (id: string, extra: Record<string, unknown> = {}, code = true) => {
    mkdirSync(join(root, id, 'studio'), { recursive: true })
    const meta = code
      ? { id, name: id.toUpperCase(), entry: `/projects/${id}/index.html`, integration: 'studio/index.ts', ...extra }
      : { id, name: id.toUpperCase(), ...extra }
    writeFileSync(join(root, id, 'project.json'), JSON.stringify(meta))
    if (code) {
      writeFileSync(join(root, id, 'index.html'), '<!-- studio entry -->')
      writeFileSync(join(root, id, 'studio', 'index.ts'), 'export const integration = {}')
    }
  }
  pack('alpha')
  pack('beta', { capabilities: ['practice'] })
  pack('plain', {}, false)
  mkdirSync(join(root, 'notes-only'))
}
const ctx = (root: string, env: Record<string, string> = {}, more: Partial<Context> = {}): Context => ({
  scan: scanPackages(root),
  locals: () => [{ id: LOCAL, name: 'Mine' }],
  env,
  ...more,
})

test('manifest rules: required fields, unknown fields and capabilities, data-only manifests', () => {
  const has = (_rel: string) => true
  assert.ok('package' in parseManifest('a', { id: 'a', name: 'A', entry: '/projects/a/index.html', integration: 'studio/index.ts' }, has))
  const problem = (data: unknown, h: (rel: string) => boolean = has) => {
    const r = parseManifest('a', data, h)
    assert.ok('problem' in r, JSON.stringify(data))
    return r.problem
  }
  const base = { id: 'a', name: 'A', entry: '/projects/a/index.html', integration: 'studio/index.ts' }
  assert.equal(problem({ ...base, id: 'b' }).status, 'invalid')
  assert.match(problem({ ...base, capabilities: ['vfx'] }).reason, /capabilities/)
  assert.match(problem({ ...base, capabilites: ['practice'] }).reason, /unknown field "capabilites"/)
  assert.ok('package' in parseManifest('a', { $schema: 'https://studio.example/docs/schemas/project.schema.json', ...base }, has), 'an editor finds its schema by $schema')
  assert.match(problem({ $schema: 1, ...base }).reason, /schema/)
  assert.match(problem({ ...base, entry: '/x.html' }).reason, /entry/)
  const pageless = parseManifest('a', { id: 'a', name: 'A', integration: 'studio/index.ts' }, (rel) => rel !== 'index.html')
  assert.ok('package' in pageless && pageless.package.entry === '/projects/a/index.html' && !pageless.package.ownPage, 'no page of its own')
  assert.match(problem(base, (rel) => rel !== 'index.html').reason, /index.html is missing/)
  assert.match(problem(base, (rel) => rel !== 'studio/index.ts').reason, /studio\/index.ts is missing/)
  const fronted = parseManifest('a', { ...base, front: 'landing/page.html' }, has)
  assert.ok('package' in fronted && fronted.package.front === '/projects/a/landing/page.html', 'a page of its own for `/`')
  for (const front of ['index.html', '../b/page.html', 'landing/page.ts', '/landing/page.html', 1]) assert.match(problem({ ...base, front }).reason, /front/)
  assert.match(problem({ ...base, front: 'landing/page.html' }, (rel) => rel !== 'landing/page.html').reason, /front/)
  assert.match(problem({ ...base, capabilities: ['asset-budgets'] }, (rel) => !rel.startsWith('catalog/')).reason, /asset-budgets/)
  assert.deepEqual(problem({ id: 'a', name: 'A' }).status, 'unsupported')
  assert.equal(problem({ id: 'a', name: 'A', capabilities: ['oops'] }).status, 'invalid')
  const legacy = { ...base, legacy: true }
  const r = parseManifest('a', { ...legacy, capabilities: ['vfx-jobs'], qa: { golden: ['tacet'] } }, has)
  assert.ok('package' in r)
  assert.deepEqual(r.package.capabilities, ['vfx-jobs'])
  assert.match(problem({ ...base, capabilities: ['vfx-library'] }).reason, /capabilities/, 'the library is the Studio\'s own')
  assert.deepEqual(r.package.qa.golden, ['tacet'])
})

test('only one package may bring the front page', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-registry-'))
  fixture(tmp.path)
  for (const id of ['alpha', 'beta']) {
    const file = join(tmp.path, id, 'project.json')
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), front: 'front.html' }))
    writeFileSync(join(tmp.path, id, 'front.html'), '')
    if (id === 'alpha') assert.equal(scanPackages(tmp.path).packages.find((p) => p.id === id)?.front, '/projects/alpha/front.html')
  }
  const scan = scanPackages(tmp.path)
  assert.deepEqual([scan.packages, scan.problems.filter((p) => /front/.test(p.reason)).map((p) => p.id).sort()], [[], ['alpha', 'beta']])
})

test('statuses: installed, local, listed, unsupported, invalid, missing, bad id, not authorized', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-registry-'))
  fixture(tmp.path)
  const scan = scanPackages(tmp.path)
  assert.deepEqual(scan.packages.map((p) => p.id).sort(), ['alpha', 'beta'])
  assert.deepEqual(scan.problems, [{ id: 'plain', status: 'unsupported', reason: 'project.json declares no integration (studio/index.ts)' }])
  assert.deepEqual(scan.packages.find((p) => p.id === 'beta')?.capabilities, ['practice'])
  assert.deepEqual(scan.packages.find((p) => p.id === 'alpha')?.capabilities, [], 'no capability unless declared')
  const open = ctx(tmp.path)
  const status = (id: string, c = open) => {
    const r = resolveProject(id, c)
    return [r.status, r.http, r.code, r.kind ?? null, r.editable]
  }
  assert.deepEqual(status('alpha'), ['available', 200, 'OK', 'package', true])
  assert.deepEqual(status(LOCAL), ['available', 200, 'OK', 'local', true])
  // The library of effects is the Studio's own: every project that opens has it, first in the list.
  assert.deepEqual([LOCAL, 'alpha', 'beta'].map((id) => resolveProject(id, open).capabilities), [['vfx-library'], ['vfx-library'], ['vfx-library', 'practice']])
  assert.deepEqual(status('local-00000000-0000-4000-8000-000000000009'), ['missing', 404, 'PROJECT_NOT_FOUND', null, false])
  assert.deepEqual(status('plain'), ['unsupported', 404, 'PROJECT_UNSUPPORTED', null, false])
  assert.deepEqual(status('nope'), ['missing', 404, 'PROJECT_NOT_FOUND', null, false])
  assert.deepEqual(status('notes-only'), ['missing', 404, 'PROJECT_NOT_FOUND', null, false], 'a folder without project.json is nothing')
  for (const bad of ['Bad', '../alpha', 'con', '', 'a'.repeat(65)]) assert.equal(resolveProject(bad, open).status, 'bad-id', bad)
  // The owner's allow list: a package left out is refused everywhere; a data-only id it names opens without a workspace.
  const only = ctx(tmp.path, { AAA_PROJECTS: 'alpha, plain,ghost' })
  assert.deepEqual(status('beta', only), ['not-authorized', 403, 'PROJECT_NOT_AUTHORIZED', 'package', false])
  assert.deepEqual(status('alpha', only), ['available', 200, 'OK', 'package', true])
  assert.deepEqual(status('plain', only), ['available', 200, 'OK', 'listed', false])
  assert.deepEqual(status('ghost', only), ['available', 200, 'OK', 'listed', false])
  assert.deepEqual(status(LOCAL, only), ['available', 200, 'OK', 'local', true], 'local projects stay the owner\'s')
  assert.deepEqual(status('plain', ctx(tmp.path, { AAA_PROJECTS: 'plain' }, { listed: false })), ['unsupported', 404, 'PROJECT_UNSUPPORTED', null, false])
  assert.throws(() => allowList({ AAA_PROJECTS: 'alpha,Bad!' }), /not a project id/)
  assert.deepEqual(allowList({ AAA_PROJECT: 'alpha' }), ['alpha'])
  assert.equal(allowList({}), null)
  // An invalid package is never served, and stops a build.
  writeFileSync(join(tmp.path, 'beta', 'project.json'), JSON.stringify({ id: 'beta', name: 'B', integration: 'studio/index.ts', entry: '/wrong' }))
  const broken = ctx(tmp.path)
  assert.deepEqual(status('beta', broken), ['invalid', 422, 'PROJECT_INVALID', null, false])
  assert.throws(() => assertValid(broken.scan), /projects\/beta: "entry"/)
})

test('the API opens the same projects the editor routes accept', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-registry-'))
  fixture(tmp.path)
  assert.deepEqual(backendProjects(ctx(tmp.path)).sort(), ['alpha', 'beta', LOCAL].sort(), 'default: every installed package and local project')
  assert.deepEqual(backendProjects(ctx(tmp.path, { AAA_PROJECTS: 'alpha' })), ['alpha', LOCAL])
  assert.deepEqual(backendProjects(ctx(tmp.path, { AAA_PROJECTS: 'alpha,plain,nope' })), ['alpha', 'plain', 'nope', LOCAL])
  for (const env of [{}, { AAA_PROJECTS: "alpha" }, { AAA_PROJECTS: "beta,plain" }] as Record<string, string>[]) {
    const c = ctx(tmp.path, env)
    const opened = new Set(backendProjects(c))
    for (const r of describeProjects(c)) assert.equal(r.status === 'available', opened.has(r.id), JSON.stringify({ env, id: r.id }))
  }
  // Two legacy packages: neither is trusted.
  writeFileSync(join(tmp.path, 'alpha', 'project.json'), JSON.stringify({ id: 'alpha', name: 'A', entry: '/projects/alpha/index.html', integration: 'studio/index.ts', legacy: true }))
  writeFileSync(join(tmp.path, 'beta', 'project.json'), JSON.stringify({ id: 'beta', name: 'B', entry: '/projects/beta/index.html', integration: 'studio/index.ts', legacy: true }))
  assert.deepEqual(scanPackages(tmp.path).packages, [])
})
