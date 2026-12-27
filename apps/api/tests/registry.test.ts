// The one project registry (registry.ts): manifests, statuses and the policy every endpoint applies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chmodSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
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
  assert.match(problem({ ...base, capabilities: ['asset-budgets'] }, (rel) => !rel.startsWith('catalog/')).reason, /asset-budgets/)
  assert.deepEqual(problem({ id: 'a', name: 'A' }).status, 'unsupported')
  assert.equal(problem({ id: 'a', name: 'A', capabilities: ['oops'] }).status, 'invalid')
  const legacy = { ...base, legacy: true }
  const r = parseManifest('a', { ...legacy, capabilities: ['vfx-jobs'], qa: { golden: ['crane'] } }, has)
  assert.ok('package' in r)
  assert.deepEqual(r.package.capabilities, ['vfx-jobs'])
  assert.match(problem({ ...base, capabilities: ['vfx-library'] }).reason, /capabilities/, 'the library is the Studio\'s own')
  assert.deepEqual(r.package.qa.golden, ['crane'])
})

test('statuses: installed, local, listed, unsupported, invalid, missing, bad id, not authorized', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-registry-'))
  fixture(tmp.path)
  const scan = scanPackages(tmp.path)
  assert.deepEqual(scan.packages.map((p) => p.id).sort(), ['alpha', 'beta'])
  assert.deepEqual(scan.problems, [{ id: 'plain', name: 'PLAIN', status: 'unsupported', reason: 'project.json declares no integration (studio/index.ts)', file: 'projects/plain/project.json' }])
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

test('a broken package is left out and named: its reason in one line, the file to repair, no path of this computer', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-registry-'))
  fixture(tmp.path)
  const good = { name: 'Good', integration: 'studio/index.ts' }
  const put = (id: string, data: unknown, file = 'project.json') => {
    mkdirSync(join(tmp.path, id, 'studio'), { recursive: true })
    mkdirSync(join(tmp.path, id, 'catalog'), { recursive: true })
    writeFileSync(join(tmp.path, id, 'studio', 'index.ts'), '')
    writeFileSync(join(tmp.path, id, file), typeof data === 'string' ? data : JSON.stringify(data))
  }
  put('torn', 'no JSON\r\nat all')
  put('nameless', { id: 'nameless', integration: 'studio/index.ts' })
  put('twin', { ...good, id: 'alpha', name: 'ALPHA' }) // a copied folder: two packages with one id
  put('typo', { ...good, id: 'typo', capabilities: ['practice', 'vfx\u001b[2J\n<b>'] })
  put('many', { ...good, id: 'many', ['x'.repeat(5000)]: 1 })
  put('list', { ...good, id: 'list' })
  put('list', '{ "assets": [', 'catalog/assets.json')
  put('bare', { id: 'bare', name: 'Bare', integration: 'studio/index.ts', entry: '/projects/bare/index.html' })
  mkdirSync(join(tmp.path, 'folder', 'project.json'), { recursive: true })
  put('Harbour copy', { ...good, id: 'harbour' })
  put('locked', { ...good, id: 'locked' })
  chmodSync(join(tmp.path, 'locked', 'project.json'), 0)
  const guarded = process.platform !== 'win32' && process.getuid?.() !== 0 // who may read everything finds nothing wrong with it
  const { packages, problems } = scanPackages(tmp.path)
  assert.deepEqual(packages.map((p) => p.id).sort(), ['alpha', 'beta', ...(guarded ? [] : ['locked'])], 'the right ones stay')
  const said = Object.fromEntries(problems.map((p) => [p.id, p]))
  const is = (id: string, name: string, file: string, reason: RegExp) => {
    assert.deepEqual([said[id]?.status, said[id]?.name, said[id]?.file], ['invalid', name, 'projects/' + file], id)
    assert.match(said[id].reason, reason)
  }
  is('torn', 'torn', 'torn/project.json', /^project\.json cannot be read as JSON: /)
  is('nameless', 'nameless', 'nameless/project.json', /^"name" must be/)
  is('twin', 'ALPHA', 'twin/project.json', /^"id" must be "twin", the folder's name$/)
  is('typo', 'Good', 'typo/project.json', /^"capabilities" must list only vfx-jobs, .*, not "vfx.*<b>"$/)
  is('many', 'Good', 'many/project.json', /^unknown field "x+…$/)
  is('list', 'Good', 'list/catalog/assets.json', /^catalog\/assets\.json cannot be read as JSON: /)
  is('bare', 'Bare', 'bare/index.html', /^index\.html is missing$/)
  is('folder', 'folder', 'folder/project.json', /^project\.json cannot be read \(EISDIR\)$/)
  is('Harbour copy', 'Harbour copy', 'Harbour copy', /not a project id/)
  if (guarded) is('locked', 'locked', 'locked/project.json', /^project\.json cannot be read \(EACCES\)$/)
  for (const p of problems) {
    assert.match(p.reason, /^\P{Cc}{1,300}$/u, p.id + ': one line, and no sign that moves a terminal')
    assert.ok(!JSON.stringify(p).includes(tmp.path), p.id + ': no path of this computer')
  }
  // The answer of every route and of the API holds the same reason and name; a build stops and names each.
  const c = ctx(tmp.path)
  const twin = resolveProject('twin', c)
  assert.deepEqual([twin.http, twin.code, twin.name, twin.message.endsWith(said.twin.reason)], [422, 'PROJECT_INVALID', 'ALPHA', true])
  assert.deepEqual(backendProjects(c).filter((id) => id !== 'locked').sort(), ['alpha', 'beta', LOCAL].sort(), 'the API opens the others')
  assert.throws(() => assertValid(c.scan), /projects\/torn: .*projects\/twin: /)
  // The tool that writes a catalogue has to open the package whose catalogue is broken.
  assert.ok(scanPackages(tmp.path, false).packages.some((p) => p.id === 'list'))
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
