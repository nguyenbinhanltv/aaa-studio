// The JSON Schemas that the docs publish (apps/docs/src/schemas, /docs/contracts) and the code that reads the same files
// agree: what the code writes, and the files of the installed and the fixture projects, pass both; what the code refuses,
// as far as a schema can say it, both refuse; the examples on the pages are valid. No browser, no server, about 2 s.
//   node tests/docs-contracts.mjs      on harbour (tests/lib/harbour.mjs)
// The code of each contract:
//   project         parseManifest and scanPackages (apps/api/registry.ts)
//   sources, assets tools/studio/project-catalog.mjs, run on a small copy of the repository
//   budgets         tools/studio/manifest.mjs. It believes the file: what is no limit is not refused, it limits nothing
//   asset-manifest  the same tool writes it, and nothing refuses one, so its broken examples go to the schema alone
//   contents        the form of the API's answer (apps/api/routes/store.ts)
//   workspace       readDocument (apps/api/editor.ts), and a save in a store of its own
//   release-bundle  the form of the API's answer and checkRelease (apps/api/release.ts), on a release made here
//   qa-bundle       bundle() and load() (apps/studio/qa.ts), on a page that is only pretended. load() looks at four
//                   fields; the schema gives the types of the others too
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { inspect, loadRevision, register } from '../apps/api/catalog.ts'
import { hash } from '../apps/api/db.ts'
import { readDocument, studioEditor } from '../apps/api/editor.ts'
import { LocalStore } from '../apps/api/local.ts'
import { CAPABILITIES, STATE, parseManifest, scanPackages } from '../apps/api/registry.ts'
import { checkRelease, decide, prepare, publish, releaseOf } from '../apps/api/release.ts'
import { ROUTES } from '../apps/api/routes/index.ts'
import { Contents } from '../apps/api/routes/store.ts'
import { check as overBudget } from '../tools/studio/manifest.mjs'
import { LICENSES } from '../tools/studio/sources-check.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url)), DOCS = join(ROOT, 'apps/docs/src')
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n')
}

// ajv is no dependency of the repository: it comes with the tools of the docs package, so it is asked for from there.
if (!existsSync(join(ROOT, 'apps/docs/node_modules/ajv'))) throw Error('ajv is missing: run npm --prefix apps/docs ci --ignore-scripts')
const Ajv = createRequire(join(ROOT, 'apps/docs/package.json'))('ajv/dist/2020.js').default
const ajv = new Ajv({ strict: true, strictTypes: false, strictRequired: false, allErrors: true })
const names = readdirSync(join(DOCS, 'schemas')).map((f) => f.replace('.schema.json', ''))
const schemas = Object.fromEntries(names.map((name) => [name, json(join(DOCS, `schemas/${name}.schema.json`))]))
const valid = Object.fromEntries(names.map((name) => [name, ajv.compile(schemas[name])]))
const why = (name) => ajv.errorsText(valid[name].errors)

const count = { passed: 0, refused: 0, both: 0 }
const passes = (name, data, what) => (count.passed++, assert(valid[name](data), `${name}: the schema refuses ${what}: ${why(name)}`))
const refuses = (name, data, what) => (count.refused++, assert(!valid[name](data), `${name}: the schema lets through: ${what}`))
/** `code` throws at what it refuses. `good` and `broken`: [what is changed, the change] on a copy of `whole`, or what takes
 *  its place. */
async function agree(name, code, whole, good, broken) {
  const edited = (edit) => {
    if (typeof edit !== 'function') return edit
    const copy = structuredClone(whole)
    edit(copy)
    return copy
  }
  for (const [what, edit] of [['the whole example', () => {}], ...good]) {
    const data = edited(edit)
    passes(name, data, what)
    await assert.doesNotReject(async () => code(data), `${name}: the code refuses ${what}`)
  }
  for (const [what, edit] of broken) {
    const data = edited(edit)
    refuses(name, data, what)
    await assert.rejects(async () => code(data), `${name}: the code lets through: ${what}`)
    count.both++
  }
}
/** The first example of a contract's page, or the one after `nth` others; both languages show the same one. */
function example(name, nth = 0) {
  const [en, vi] = ['', 'vi/'].map((lang) => [...readFileSync(join(DOCS, `content/docs/${lang}contracts/${name}.mdx`), 'utf8').matchAll(/```json\n([\s\S]*?)```/g)][nth]?.[1])
  assert(en, `the page contracts/${name} has no example`)
  assert.equal(en, vi, `the example of contracts/${name} is another in Vietnamese`)
  return JSON.parse(en)
}

// ---- Every field has its words in both languages, and none is left from before ----
for (const name of names) {
  // `listed`: the fields the page has a row for; an object that several share is listed after the first (apps/docs/src/schemas.ts).
  const schema = schemas[name], fields = new Map(), listed = new Set(), shared = new Set()
  const walk = (s, path, again = false) => {
    again ||= shared.has(s.$ref)
    if (s.$ref) shared.add(s.$ref), (s = schema.$defs[s.$ref.replace('#/$defs/', '')])
    if (s.items) walk(s.items, path + '[]', again)
    for (const [key, field] of Object.entries(s.properties ?? {})) {
      const at = path ? `${path}.${key}` : key
      fields.set(at, field.description ?? '')
      if (!again) listed.add(at)
      walk(field, at, again)
    }
    if (typeof s.additionalProperties === 'object') walk(s.additionalProperties, path ? path + '.*' : '*', again)
  }
  walk(schema, '')
  const words = json(join(DOCS, 'schemas-vi.json'))[name] ?? {}
  assert.deepEqual([...fields].filter(([, about]) => !about).map(([at]) => at), [], name + ': fields without a description')
  assert.deepEqual([...listed].filter((at) => !words[at]), [], name + ': fields without Vietnamese words (apps/docs/src/schemas-vi.json)')
  assert.deepEqual(Object.keys(words).filter((at) => !fields.has(at)), [], name + ': Vietnamese words of a field that is gone')
  passes(name, example(name), 'the example on its page')
}

// ---- project.json ----
// The code takes null for "capabilities", "qa" and "golden" as left out; the schema wants them left out.
const manifest = (folder) => (data) => {
  const r = parseManifest(folder, data, () => true)
  if ('problem' in r && r.problem.status === 'invalid') throw Error(r.problem.reason)
}
const harbour = join(ROOT, 'projects/harbour')
for (const root of ['projects', 'tests/fixtures/projects']) {
  const { packages, problems } = scanPackages(join(ROOT, root))
  assert(packages.length && !problems.length, `${root}: ${JSON.stringify(problems)}`)
  for (const { id } of packages) passes('project', json(join(ROOT, root, id, 'project.json')), `${root}/${id}`)
}
assert.deepEqual(schemas.project.properties.capabilities.items.enum, Object.keys(CAPABILITIES), 'the capabilities')
manifest('harbour')(example('project'))
assert.deepEqual(example('project', 1), json(join(harbour, 'project.json')), 'the full example on contracts/project is not the package it names')
await agree('project', manifest('harbour'), json(join(harbour, 'project.json')), [
  ['a manifest that opens nothing', { id: 'harbour', name: 'Harbour' }],
  ['a name of 80 characters', (m) => (m.name = 'x'.repeat(80))],
  ['no capabilities', (m) => (m.capabilities = [])],
  ['qa without golden', (m) => (m.qa = {})],
  ['a catalog in a deeper folder', (m) => (m.catalog = 'Data/2026.1/list.json')],
], [
  ['a list', []],
  ['no id', (m) => delete m.id],
  ['an id with a capital', (m) => (m.id = 'Harbour')],
  ['no name', (m) => delete m.name],
  ['a blank name', (m) => (m.name = '  ')],
  ['a name of 81 characters', (m) => (m.name = 'x'.repeat(81))],
  ['an unknown field', (m) => (m.capabilites = [])],
  ['$schema that is no text', (m) => (m.$schema = { path: 'project.schema.json' })],
  ['another module', (m) => (m.integration = 'studio/main.ts')],
  ['an entry elsewhere', (m) => (m.entry = '/harbour/index.html')],
  ['an unknown capability', (m) => (m.capabilities = ['vfx'])],
  ['a capability twice', (m) => (m.capabilities = ['audio', 'audio'])],
  ['capabilities as text', (m) => (m.capabilities = 'audio')],
  ['a catalog outside the package', (m) => (m.catalog = 'catalog/../../x.json')],
  ['a catalog that is not JSON', (m) => (m.catalog = 'catalog/assets.csv')],
  ['another storage', (m) => (m.storage = 'cloud')],
  ['an item id with a capital', (m) => (m.lightItem = 'Keeper')],
  ['legacy as text', (m) => (m.legacy = 'true')],
  ['an unknown field in qa', (m) => (m.qa.silver = [])],
  ['golden as text', (m) => (m.qa.golden = 'crane')],
  ['a golden id with a space', (m) => (m.qa.golden = ['crane 2'])],
])
for (const id of ['local-harbour', 'home', 'editor', 'con', 'com1']) {
  const taken = { id, name: 'Taken', integration: 'studio/index.ts' }
  refuses('project', taken, id)
  assert.throws(() => manifest(id)(taken), undefined, id)
  count.both++
}

// ---- catalog/sources.json and catalog/assets.json ----
for (const k of ['AAA_PROJECT', 'AAA_PROJECTS']) delete process.env[k] // the tools are told which project
const run = (cwd, ...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' })
for (const { id } of scanPackages(join(ROOT, 'projects')).packages) {
  const at = join(ROOT, 'projects', id, 'catalog')
  for (const name of ['sources', 'assets', 'budgets', 'contents']) if (existsSync(join(at, name + '.json'))) passes(name, json(join(at, name + '.json')), 'that of ' + id)
  const checked = run(ROOT, 'tools/studio/project-catalog.mjs', '--project', id)
  assert.equal(checked.status, 0, checked.stderr)
}
assert.deepEqual(schemas.sources.properties.rights.additionalProperties.properties.license.enum, LICENSES, 'the licences')

const small = temporary('docs-contracts-').path, BASE = 'projects/small', SHIPPED = 'public/assets/props/triangle.glb'
for (const f of ['project-catalog.mjs', 'selected-package.mjs', 'sources-check.mjs', 'manifest.mjs']) cpSync(join(ROOT, 'tools/studio', f), join(small, 'tools/studio', f))
for (const f of ['tools/project-cli.mjs', 'apps/api/registry.ts', 'apps/api/faults.ts']) cpSync(join(ROOT, f), join(small, f))
for (const to of [`${BASE}/${SHIPPED}`, BASE + '/content/models/triangle.glb']) cpSync(join(ROOT, 'tests/fixtures/projects/minimal/content/triangle.glb'), join(small, to))
write(join(small, 'package.json'), { type: 'module' })
write(join(small, 'LICENSES/terms.md'), 'The terms.\n')
write(join(small, BASE, 'project.json'), { id: 'small', name: 'Small', integration: 'studio/index.ts' })
write(join(small, BASE, 'studio/index.ts'), 'export {}\n')
const SOURCES = join(small, BASE, 'catalog/sources.json'), ASSETS = join(small, BASE, 'catalog/assets.json')
const sources = { public: [SHIPPED], urls: ['/assets/props/triangle.glb'], rights: { [SHIPPED]: { origin: 'Made for this test', license: 'project-made' } } }
let runs = 0
/** The tool itself, in this process: it throws at what is wrong, and reads the files anew each time. */
async function catalog(...args) {
  const [argv, log] = [process.argv, console.log]
  process.argv = [argv[0], 'project-catalog.mjs', '--project', 'small', ...args]
  console.log = () => {}
  try {
    await import(pathToFileURL(join(small, 'tools/studio/project-catalog.mjs')).href + '?' + ++runs)
  } finally {
    process.argv = argv
    console.log = log
  }
}
write(SOURCES, sources)
await catalog('--write')
const assets = json(ASSETS)
assert.deepEqual(assets.assets.map((a) => a.source), [BASE + '/content/models/triangle.glb', SHIPPED])
const right = (c) => c.rights[SHIPPED]
await agree('sources', (data) => (write(SOURCES, data), write(ASSETS, assets), catalog()), sources, [
  ['the terms of a stranger', (c) => (c.rights[SHIPPED] = { origin: 'x', license: 'third-party', record: 'LICENSES/terms.md' })],
  ['rights not known yet', (c) => (right(c).license = 'unrecorded')],
  ['a script that makes it', (c) => (right(c).pipeline = 'tools/project-cli.mjs')],
  ['a file that may be missing', (c) => (c.optional = [SHIPPED])],
  ['a local folder', (c) => (c.local = ['/assets/studio-skills/'])],
  ['pages', (c) => (c.pages = ['/', '/?item=x'])],
  ['a field nobody reads', (c) => (c._about = 'A note')],
], [
  ['no list of files', (c) => delete c.public],
  ['a file outside public/assets', (c) => (c.public = ['public/triangle.glb'])],
  ['a path that goes up', (c) => (c.public = ['public/assets/../secret.glb'])],
  ['a path with a space', (c) => (c.public = ['public/assets/a b.glb'])],
  ['a file twice', (c) => c.public.push(SHIPPED)],
  ['no addresses', (c) => delete c.urls],
  ['an address twice', (c) => c.urls.push(c.urls[0])],
  ['an address elsewhere', (c) => c.urls.push('/triangle.glb')],
  ['no rights', (c) => delete c.rights],
  ['no origin', (c) => delete right(c).origin],
  ['a blank origin', (c) => (right(c).origin = ' ')],
  ['no licence', (c) => delete right(c).license],
  ['an unknown licence', (c) => (right(c).license = 'free')],
  ['third-party without a record', (c) => (right(c).license = 'third-party')],
  ['user-private with an empty record', (c) => Object.assign(right(c), { license: 'user-private', record: '' })],
  ['a record that is a number', (c) => (right(c).record = 5)],
  ['an unknown field in rights', (c) => (right(c).owner = 'x')],
  ['rights of a file that is not shipped', (c) => (c.rights['tools/project-cli.mjs'] = right(c))],
  ['a local folder elsewhere', (c) => (c.local = ['/elsewhere/'])],
])
write(SOURCES, sources)
await agree('assets', (data) => (write(ASSETS, data), catalog()), assets, [], [
  ['no project', (c) => delete c.project],
  ['a project that is no id', (c) => (c.project = 'Small')],
  ['another scope', (c) => (c.scope = 'public')],
  ['no list', (c) => delete c.assets],
  ['an id with a capital', (c) => (c.assets[0].id = 'Triangle')],
  ['an id of 65 characters', (c) => (c.assets[0].id = 'x'.repeat(65))],
  ['another category', (c) => (c.assets[0].category = 'sounds')],
  ['a source elsewhere', (c) => (c.assets[0].source = 'apps/api/faults.ts')],
  ['a size as text', (c) => (c.assets[0].bytes = String(c.assets[0].bytes))],
  ['a SHA-256 in capitals', (c) => (c.assets[0].sha256 = c.assets[0].sha256.toUpperCase())],
  ['no SHA-256', (c) => delete c.assets[0].sha256],
])
write(ASSETS, assets)
// A package that ships nothing under public/.
write(SOURCES, { public: [] })
await catalog('--write')
passes('sources', { public: [] }, 'an empty list')
passes('assets', json(ASSETS), 'the catalog of a package with files of its own only')
write(SOURCES, sources)

// ---- catalog/budgets.json and asset-manifest.json ----
write(join(small, BASE, 'content/models/broken.glb'), 'no model')
const measured = join(small, 'work/manifest.json')
const measure = (budgets) => {
  write(join(small, 'work/budgets.json'), budgets)
  write(measured, 'none')
  const r = run(small, 'tools/studio/manifest.mjs', '--project', 'small', '--quiet', '--budgets', 'work/budgets.json', '--out', measured)
  if (readFileSync(measured, 'utf8') === 'none') throw Error(r.stderr)
}
await agree('budgets', measure, { default: { maxBytes: 9000000 }, assets: { 'public/assets/far.glb': { kind: 'boss', required: true }, [SHIPPED]: { minClips: 9, clips: ['idle'], extensions: [] } } }, [
  ['no default', (b) => delete b.default],
  ['default null', (b) => (b.default = null)],
  ['no model of its own', (b) => (b.assets = {})],
  ['a field nobody reads', (b) => (b._about = b.assets[SHIPPED]._about = 'A note')],
], [
  ['no assets', (b) => delete b.assets],
  ['clips that are no list', (b) => (b.assets[SHIPPED].clips = 5)],
])
const heavy = { bytes: 2, triangles: 2, joints: 2, clips: [], extensions: [], images: [{ name: 'skin', size: [2, 2] }] }
for (const limit of ['maxBytes', 'maxTriangles', 'maxJoints', 'maxTexture']) {
  assert.equal(overBudget(heavy, { [limit]: 1 }).length, 1, limit)
  assert.deepEqual(overBudget(heavy, { [limit]: 'one' }), [], limit + ' refuses text now: say so on contracts/budgets')
  refuses('budgets', { assets: { x: { [limit]: 'one' } } }, limit + ' as text')
}
refuses('budgets', { assets: {}, load: { pages: { '/': { files: [] } } } }, 'a page without its limit')

const ofHarbour = join(small, 'work/harbour.json')
run(ROOT, 'tools/studio/manifest.mjs', '--project', 'harbour', '--quiet', '--out', ofHarbour)
passes('asset-manifest', json(ofHarbour), 'that of harbour')
measure({ assets: { 'public/assets/far.glb': { required: true } } })
const report = json(measured), of = (name) => report.assets.find((a) => a.path.endsWith(name))
passes('asset-manifest', report, 'that of the small package')
assert(of('far.glb').missing && of('broken.glb').error && of('props/triangle.glb').triangles === 1, JSON.stringify(report))
for (const [what, edit] of [
  ['another form', (m) => (m.schema = 'studio-manifest/2')],
  ['no list', (m) => delete m.assets],
  ['an entry that says nothing of its budget', (m) => delete m.assets[0].broken],
  ['a measured model without triangles', (m) => delete m.assets.find((a) => a.sha256).triangles],
  ['an unreadable one without its size', (m) => delete m.assets.find((a) => a.error).bytes],
]) {
  const copy = structuredClone(report)
  edit(copy)
  refuses('asset-manifest', copy, what)
}

// ---- catalog/contents.json ----
const listed = (data) => Contents.parse({ project: 'harbour', ...data })
const item = { id: 'gull', name: 'Gull', kind: 'character', tall: 0.4, clips: [{ name: 'fly', fps: 30, frames: 45, seconds: 1.5, hits: [12], phases: [{ frame: 0, label: 'Up' }] }], moves: [{ id: 'dive', name: 'Dive', fps: 60, frames: 90 }] }
listed(json(join(harbour, 'catalog/contents.json')))
listed(example('contents'))
await agree('contents', listed, { items: [item], arenas: [{ id: 'pier', name: 'Pier' }], rooms: [{ id: 'room:rain', name: 'Rain' }], sounds: [{ id: 'cue:cry', name: 'Cry', level: 'cry' }] }, [
  ['nothing at all', {}],
  ['a private item', (c) => (c.items = [{ id: 'x', name: 'X', kind: 'character', private: true, clips: [], moves: [] }])],
], [
  ['an unknown list', (c) => (c.weapons = [])],
  ['items that are no list', (c) => (c.items = {})],
  ['an item without an id', (c) => delete c.items[0].id],
  ['an item without clips', (c) => delete c.items[0].clips],
  ['private: false', (c) => (c.items[0].private = false)],
  ['an unknown field of an item', (c) => (c.items[0].files = [])],
  ['a clip without a length', (c) => delete c.items[0].clips[0].frames],
  ['half a frame', (c) => (c.items[0].clips[0].frames = 44.5)],
  ['a hit before the first frame', (c) => (c.items[0].clips[0].hits = [-1])],
  ['a phase without a name', (c) => delete c.items[0].clips[0].phases[0].label],
  ['a move without an id', (c) => delete c.items[0].moves[0].id],
  ['an arena without a name', (c) => delete c.arenas[0].name],
  ['an unknown field of a room', (c) => (c.rooms[0].tall = 1)],
  ['a level that is a number', (c) => (c.sounds[0].level = 1)],
])

// ---- The working document, and a release, in a store of their own ----
const store = await LocalStore.open(join(small, 'home')), P = 'harbour'
try {
  const kept = async (state, base) => {
    const { revision } = await studioEditor(store, { action: 'save', base, state }, P)
    return JSON.parse((await store.bytes(P, (await inspect(store, P, STATE, revision)).files[0].hash)).toString())
  }
  const shared = { note: 'Second pass', removed: ['crane'], labels: { keeper: 'Lead' }, view: '', models: [] }
  passes('workspace', await kept({ ...shared, extensions: { 'cue-levels': { version: 1, data: { parry: 0.8 } }, 'vfx.placed': { version: 1, data: '{}' } } }, 0), 'what a save wrote')
  passes('workspace', await kept({ ...shared, extensions: {} }, 1), 'what a save without parts wrote')
  readDocument(example('workspace'))
  const part = { version: 1, data: null }, parts = (n) => Object.fromEntries([...Array(n)].map((_, i) => ['p' + i, part]))
  const model = { id: 'local-7b3d9a52', label: 'Sword', rev: 1 }
  await agree('workspace', readDocument, { note: '', removed: ['crane'], labels: { keeper: 'Lead' }, cues: { parry: 2 }, presets: '', shaders: '', prism: '', view: '', models: [model], extensions: { 'vfx.placed': { version: 3, data: { a: 1 } } } }, [
    ['a document from before two of its fields', (d) => (delete d.shaders, delete d.prism)],
    ['no parts', (d) => delete d.extensions],
    ['64 parts', (d) => (d.extensions = parts(64))],
    ['a label of 120 characters', (d) => (d.labels.keeper = 'x'.repeat(120))],
  ], [
    ...['note', 'removed', 'labels', 'cues', 'presets', 'view', 'models'].map((k) => ['no ' + k, (d) => delete d[k]]),
    ['an unknown field', (d) => (d.placed = [])],
    ['a note of 16,001 characters', (d) => (d.note = 'x'.repeat(16001))],
    ['a removed id with a capital', (d) => (d.removed = ['Crane'])],
    ['a removed id that Windows keeps for itself', (d) => (d.removed = ['com1'])],
    ['1,025 removed items', (d) => (d.removed = Array(1025).fill('x'))],
    ['a blank label', (d) => (d.labels.keeper = ' ')],
    ['a label of 121 characters', (d) => (d.labels.keeper = 'x'.repeat(121))],
    ['a label of no id', (d) => (d.labels['The Keeper'] = 'x')],
    ['a level over 2', (d) => (d.cues.parry = 2.1)],
    ['a level under 0', (d) => (d.cues.parry = -1)],
    ['presets of 500,001 characters', (d) => (d.presets = 'x'.repeat(500001))],
    ['presets that are no text', (d) => (d.presets = {})],
    ['a view that is no text', (d) => (d.view = {})],
    ['version 0 of a model', (d) => (d.models[0].rev = 0)],
    ['a model without a name', (d) => delete d.models[0].label],
    ['an unknown field of a model', (d) => (d.models[0].hash = 'x')],
    ['101 models', (d) => (d.models = Array(101).fill(model))],
    ['parts in a list', (d) => (d.extensions = [])],
    ['a part with a capital', (d) => (d.extensions = { 'Vfx.placed': part })],
    ['a part of five words', (d) => (d.extensions = { 'a.b.c.d.e': part })],
    ['a part without a version', (d) => delete d.extensions['vfx.placed'].version],
    ['version 0 of a part', (d) => (d.extensions['vfx.placed'].version = 0)],
    ['a part without data', (d) => delete d.extensions['vfx.placed'].data],
    ['an unknown field of a part', (d) => (d.extensions['vfx.placed'].by = 'x')],
    ['a part of 500,001 characters', (d) => (d.extensions['vfx.placed'].data = 'x'.repeat(500001))],
    ['65 parts', (d) => (d.extensions = parts(65))],
  ])

  const contract = await register(store, P)
  for (const [asset, dependencies] of [['grip', []], ['sword', [{ asset: 'grip', rev: 1 }]]])
    await loadRevision(store, P, asset, contract, { base: 0, source: 'test', scope: 'redistributable', proof: 'made here', dependencies, files: [{ name: asset + '.json', base64: Buffer.from(`{"is":"${asset}"}`).toString('base64') }] })
  const { bundle, preview } = await prepare(store, P, { asset: 'sword', rev: 1 })
  for (const step of ['content', 'publish']) await decide(store, P, bundle, { step, decision: 'approved', preview })
  const { manifest: released } = await publish(store, P, bundle, 1)
  assert.deepEqual([released.files.length, released.dependencies[0].dependencies], [2, [{ asset: 'grip', rev: 1 }]])
  /** As a reader of a release does: the form, the address, and every file beside it. */
  const release = async (m) => {
    ROUTES['releases.manifest'].answer.parse(m)
    const folder = releaseOf(m.projectId, m.bundleId, m.version), raw = Buffer.from(JSON.stringify(m))
    await checkRelease({ files: { get: async (name) => (name === folder + '/manifest.json' ? raw : store.files.get(name)), list: (name) => store.files.list(name) } }, folder, hash(raw))
  }
  ROUTES['releases.manifest'].answer.parse(example('release-bundle'))
  await agree('release-bundle', release, released, [], [
    ...Object.keys(released).map((k) => ['no ' + k, (m) => delete m[k]]),
    ['another form', (m) => (m.schema = 'tt-bundle/2')],
    ['an unknown field', (m) => (m.author = 'x')],
    ['a project that is no id', (m) => (m.projectId = 'The Harbour')],
    ['a name that is no id', (m) => (m.bundleId = 'Sword')],
    ['release 0', (m) => (m.version = 0)],
    ['a rig', (m) => (m.rigHash = m.sourceFingerprint)],
    ['a short hash', (m) => (m.gameProfileHash = m.gameProfileHash.slice(1))],
    ['version 0 of the main asset', (m) => (m.root.rev = 0)],
    ['an unknown field of what it needs', (m) => (m.dependencies[0].scope = 'x')],
    ['a file without its SHA-256', (m) => delete m.files[0].sha256],
    ['a file in a folder', (m) => (m.files[0].path = 'a/sword.json')],
    ['a negative size', (m) => (m.files[0].bytes = -1)],
    ['another scope', (m) => (m.files[0].scope = 'public')],
    ['an approval by name', (m) => (m.approvals = ['owner'])],
  ])
} finally {
  await store.close()
}

// ---- The QA bundle ----
/** A page that takes everything and shows nothing: the testing tools draw their buttons on it. */
const nothing = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'querySelector' ? () => null : nothing()), set: () => true, apply: nothing, construct: nothing })
Object.assign(globalThis, { document: nothing(), window: nothing(), Node: Object, location: { search: '', pathname: '/', href: '' }, localStorage: { getItem: () => null, setItem() {} } })
const page = join(small, 'qa.mjs')
await build({ stdin: { contents: "export { studioQa } from './apps/studio/qa.ts'; export { studioState } from './apps/studio/state.ts'", resolveDir: ROOT }, bundle: true, outfile: page, format: 'esm', define: { 'import.meta.env': '{"STUDIO_PACKAGES":[]}' }, logLevel: 'error' })
const { studioQa, studioState } = await import(pathToFileURL(page).href)
// A link that names every part of a state.
const state = { v: 2, fps: 30, run: false, ...studioState({}).parse('?ws=vfx&item=crane&arena=neutral-grid:dark&clip=Idle&t=1.5&fx=parry&step=30&seed=7&src=lib:eclipse&outcome=miss&cancelAt=12&layers=a,b&room=eclipse&rs={"a":1}&speed=0.5&loop=1&still=0&shot=back&cam=0.1,0.2,1&near=0.1,1.2,0,0.6&pal=Havoc&bloom=1&q=auto&dummy=0&tab=checks&dock=performance&held={"m|u":[1,2]}&mode=weight&bone=Head&hide=["/Body/Coat"]&flat=1&row=rig:/Body|smile') }
assert.deepEqual(Object.keys(state).sort(), Object.keys(schemas['qa-bundle'].properties.state.properties).sort(), 'the parts of a state')
let back
const qa = studioQa({
  host: { scene: {}, tuning: { stop: true, shake: 1 } },
  perf: { live: () => ({ fps: 60, calls: 120, triangles: 90000 }), memory: () => ({ programs: 14, gpuBytes: 2e8 }) },
  replay: {}, pane: nothing(), beside: nothing(),
  snapshot: () => state,
  restore: async (s) => void (back = s),
  presets: () => [{ schema: 'vesper-skill-preset', version: 1 }],
  loadPresets() {},
})
const load = async (data) => {
  const { ok, reason } = await qa.load(data)
  if (!ok) throw Error(reason)
}
await load(example('qa-bundle'))
const shot = { file: 'work/harbour/qa/2026-12-25/keeper-idle-f12.png', frame: 12, fps: 30, w: 1280, h: 720, sha256: hash('x') }
const exported = JSON.parse(JSON.stringify(qa.bundle()))
await agree('qa-bundle', load, { ...exported, shots: [shot] }, [
  ['only what an import needs', { schema: 'vesper-studio-qa', version: 1, state: {}, shots: [] }],
  ['a shake out of range', (b) => (b.tuning.shake = 5)],
  ['a picture without a SHA-256', (b) => (b.shots[0].sha256 = '')],
], [
  ['null', null],
  ['text', 'vesper-studio-qa'],
  ['another schema', (b) => (b.schema = 'studio-qa')],
  ['version 2', (b) => (b.version = 2)],
  ['the version as text', (b) => (b.version = '1')],
  ['no state', (b) => delete b.state],
  ['a state as text', (b) => (b.state = '?item=crane')],
  ['no pictures', (b) => delete b.shots],
  ['pictures that are no list', (b) => (b.shots = {})],
])
await load(exported)
assert.deepEqual(back, state, 'an import gives back the state')

console.log(`docs-contracts: ${names.length} schemas; ${count.passed} files and examples pass; ${count.refused} broken ones are refused, ${count.both} of them by the code as well`)
process.exit(0)
