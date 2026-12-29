// The API as programs call it: a fixed list of calls to the store's server (apps/api/server.ts) and to the Studio's
// (tools/vite-*.ts, with the store's server off and then on), each answer compared with the one written down in
// tests/fixtures/api-calls.json, and each address, answer and error compared with the one table of routes
// (apps/api/routes). Then every example of the API's reference is sent as its page prints it (tests/lib/api-examples.mjs).
// No browser, nothing outside a temporary folder.
//   node tests/api-calls.mjs
//   node tests/api-calls.mjs --examples                    only the examples
//   node tools/test/harbour.mjs --back node tests/api-calls.mjs --root <checkout> --write
//                                                          write the answers of another checkout's code, one with harbour in
//                                                          projects/: what the API answered before a change that must not be felt
// The list was written down with the code before the table existed (commit 82c1d9ee), so it says what "answers as before"
// means: the same status and the same body. Then it was asked of Studio Demo; the names in it are harbour's since the test
// runs on that package, and nothing else was written anew. An error may say more than it did (a sentence, a hint); what else is different
// on purpose stands below, with the reason.
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import * as sample from './lib/avatar-sample.mjs'
import { examples } from './lib/api-examples.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const HERE = path.resolve(import.meta.dirname, '..')
const flag = (name) => process.argv.includes(name) && process.argv[process.argv.indexOf(name) + 1]
const ROOT = path.resolve(flag('--root') || HERE)
const WRITE = process.argv.includes('--write')
const ONLY_EXAMPLES = process.argv.includes('--examples')
const FIXTURE = path.join(HERE, 'tests/fixtures/api-calls.json')
process.chdir(ROOT)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'api-calls-'))
for (const k of ['AAA_PROJECT', 'AAA_PROJECTS', 'AAA_PORT', 'STUDIO_NOTES_DIR', 'STUDIO_QA_DIR', 'AAA_ORIGIN']) delete process.env[k]
process.env.AAA_HOME = path.join(tmp, 'home')
process.env.STUDIO_VFX_REF = path.join(tmp, 'vfx-ref')
process.env.STUDIO_QA_DIR = path.join(tmp, 'qa')
const from = (file) => import(pathToFileURL(path.join(ROOT, file)).href)
const P = 'harbour'

// ---- Calling, and what an answer is reduced to: what changes from run to run (ids, times, hashes) has a name instead.
const NEW = [
  [/\blocal-[0-9a-f]{8}-[0-9a-f-]{27}\b/g, '<local>'],
  [/(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, '<uuid>'],
  [/\b[0-9a-f]{64}\b/g, '<sha256>'],
  [/\b[0-9a-f]{40}\b/g, '<commit>'],
  [/\bc_[0-9a-z]{8}\b/g, '<character>'],
  [/\br_[0-9a-z]{10}\b/g, '<request>'],
  [/\bm_[0-9a-f]{10}\b/g, '<motion>'],
  [/\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z\b/g, '<time>'],
  [/127\.0\.0\.1:\d+/g, '<host>'],
  [/\?v=\d+/g, '?v=<version>'],
]
const plain = (v) => {
  if (typeof v === 'string') {
    let s = v.replace(/(?:\.\.\/)+(?:\S*\/)?api-calls-\w+\//, '<tmp>/').replaceAll(tmp, '<tmp>').replaceAll(ROOT, '<root>')
    if (path.sep === '\\') {
      // The API returns native folder names and also embeds slash paths in printable instructions.
      s = s.replaceAll(tmp.replaceAll('\\', '/'), '<tmp>').replaceAll(ROOT.replaceAll('\\', '/'), '<root>')
      if (/^<(tmp|root)>\\/.test(s)) s = s.replaceAll('\\', '/')
    }
    for (const [re, name] of NEW) s = s.replace(re, name)
    return s.length > 400 ? `${s.slice(0, 80)}… (${s.length > 2000 ? 'long' : s.length})` : s
  }
  if (typeof v === 'number') return v > 1.6e12 && v < 4e12 ? '<ms>' : v
  if (Array.isArray(v)) return v.map(plain)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [plain(k), plain(x)]))
  return v
}
const calls = []
/** One call. `server` holds the address, the key and a name; `as` says what is special about this call. */
async function call(server, method, at, { as = '', body, raw, type, headers = {}, fresh = false, until } = {}) {
  const given = body !== undefined ? JSON.stringify(body) : raw
  const r = await fetch(server.origin + at, {
    method,
    headers: { ...server.headers, ...(given !== undefined && { 'Content-Type': type ?? 'application/json' }), ...headers },
    body: given,
    redirect: 'manual',
  })
  // A stream has no end of its own: read up to what is waited for.
  const parts = []
  if (until && r.ok) for await (const part of r.body) if (parts.push(part) && Buffer.concat(parts).includes(until)) break
  const bytes = until && r.ok ? Buffer.concat(parts) : Buffer.from(await r.arrayBuffer())
  const sort = (r.headers.get('content-type') ?? '').split(';')[0]
  let doc
  if (sort === 'application/json' && bytes.length) doc = JSON.parse(bytes.toString())
  const named = `${server.name} ${method} ${plain(at)}${as ? ' · ' + as : ''}`
  const n = calls.filter((c) => c.named === named).length + 1
  const name = n > 1 ? `${named} (${n})` : named
  calls.push({ name, named, fresh, server: server.kind, method, at: new URL(server.origin + at), body, says: r.headers, status: r.status, type: sort, doc, answer: doc === undefined ? (bytes.length ? '<bytes>' : '') : plain(doc) })
  return { status: r.status, doc, bytes, headers: r.headers }
}

/** A call to an address the code before did not have: it is compared with the table only. */
const newCall = (server, method, at, o) => !WRITE && call(server, method, at, { ...o, fresh: true })

// ---- The store's server -----------------------------------------------------------------------------------------------
// Code from before H1 has the store of a person's computer in db.ts, opened by "new" (commit 1a270ff0 and older).
const openStore = fs.existsSync(path.join(ROOT, 'apps/api/local.ts')) ? async () => (await from('apps/api/local.ts')).LocalStore.open() : async () => new (await from('apps/api/db.ts')).Store()
const { start } = await from('apps/api/server.ts')
const { keyPath } = await from('apps/api/client.ts')
const { chooseParts, glb, png } = files()
const close = (s) => new Promise((ok) => (s.closeAllConnections?.(), s.close(ok)))

async function storeServer() {
  const store = await openStore()
  const http = await start(store, [P, 'alpha'], 0)
  const origin = 'http://127.0.0.1:' + http.address().port
  const key = (role, p) => fs.readFileSync(keyPath(role, p, process.env.AAA_HOME), 'utf8')
  /** An owner's write names itself, so a repeat is the same write. */
  const as = (role, p = 'alpha') => ({ kind: 'store', name: `store ${role}${p === 'alpha' ? '' : '@' + p}`, origin: origin + '/studio-api/v1/projects/' + p + '/', headers: { Authorization: 'Bearer ' + key(role, p) } })
  const nobody = { kind: 'store', name: 'store nobody', origin, headers: {} }
  return { store, http, origin, as, nobody, key, stop: async () => (await close(http), await store.close()) }
}

async function theStore() {
  const api = await storeServer()
  const owner = api.as('owner'), read = api.as('read'), worker = api.as('worker')
  let n = 0, n2 = 0
  const write = (more = {}) => ({ ...more, headers: { 'Idempotency-Key': 'call-' + ++n, ...more.headers } })
  const writeNew = (more = {}) => ({ ...more, headers: { 'Idempotency-Key': 'new-call-' + ++n2, ...more.headers } })
  try {
    // Outside a project, and who may come in at all.
    await call(api.nobody, 'GET', '/health')
    await call(api.nobody, 'GET', '/')
    await call(api.nobody, 'GET', '/app.js')
    await call(api.nobody, 'GET', '/style.css')
    await call(api.nobody, 'GET', '/nothing')
    for (const at of ['', '/openapi.json', '/openapi/notes.json', '/openapi/nothing.json']) await newCall(api.nobody, 'GET', '/studio-api/v1' + at)
    await call(api.nobody, 'PUT', '/health')
    await call(api.nobody, 'GET', '/studio-api/v1/projects/alpha/assets')
    await call(api.nobody, 'GET', '/health', { as: 'another site', headers: { Origin: 'http://evil.invalid' } })
    const other = { ...read, name: "store alpha's key", origin: api.as('read', P).origin }
    await call(other, 'GET', 'assets')
    for (const who of [owner, read, worker]) for (const at of ['capabilities', 'nothing', 'assets/a/b/c/d', 'as%73ets']) await call(who, 'GET', at)
    for (const who of [owner, read, worker]) await call(who, 'POST', 'nothing', write({ body: {} }))
    await call(owner, 'POST', 'nothing', { as: 'no key', body: {} })
    await call(owner, 'POST', 'notes', { as: 'text', raw: 'x', type: 'text/plain' })
    await call(owner, 'POST', 'notes', write({ as: 'not JSON', raw: '{' }))

    // The catalogue.
    const files = [{ name: 'sample.json', base64: 'e30=' }]
    const revision = { base: 0, scope: 'redistributable', proof: 'test', source: 'qa', files }
    const at0 = { 'If-Match': '"0"' }
    await call(owner, 'GET', 'assets', { as: 'empty' })
    await call(read, 'POST', 'assets/sample/versions', write({ body: revision, headers: at0 }))
    await call(owner, 'POST', 'assets/sample/versions', write({ as: 'no If-Match', body: revision }))
    await call(owner, 'POST', 'assets/sample/versions', { as: 'no key', body: revision, headers: at0 })
    await call(owner, 'POST', 'assets/sample/versions', write({ as: 'bad', body: { ...revision, files: [] }, headers: at0 }))
    const once = write({ as: 'first', body: revision, headers: at0 })
    await call(owner, 'POST', 'assets/sample/versions', once)
    await call(owner, 'POST', 'assets/sample/versions', { ...once, as: 'again' })
    await call(owner, 'POST', 'assets/sample/versions', { ...once, as: 'its key, other content', body: { ...revision, proof: 'other' } })
    await call(owner, 'POST', 'assets/sample/versions', write({ as: 'stale', body: { ...revision, proof: 'other' }, headers: at0 }))
    await call(owner, 'POST', 'assets/only-here/versions', write({ body: { ...revision, scope: 'private', files: [{ name: 'only.json', base64: 'e30=' }] }, headers: at0 }))
    await call(owner, 'POST', 'assets/sample/versions', write({ as: 'twice the file', body: { ...revision, base: 1, files: [...files, ...files] }, headers: { 'If-Match': '"1"' } }))
    await call(api.as('owner', P), 'POST', 'assets/studio-editor/versions', write({ body: revision, headers: at0 }))
    for (const at of ['assets', 'assets?q=only', 'assets?cursor=only-here', 'assets/', 'assets/sample', 'assets/sample/versions/1', 'assets/sample/versions/9', 'assets/sample/versions/x', 'assets/Sample/versions/1', 'assets/none/versions/1']) await call(read, 'GET', at)

    // Notes on a version, and a tester's record.
    const one = { asset: 'sample', rev: 1 }
    await call(owner, 'POST', 'notes', write({ body: { ...one, frame: 12, body: 'first' } }))
    await call(owner, 'POST', 'notes', write({ as: 'no such version', body: { asset: 'sample', rev: 5, frame: 12, body: 'first' } }))
    await call(read, 'POST', 'notes', write({ body: { ...one, frame: 12, body: 'first' } }))
    for (const who of [owner, read]) for (const at of ['notes?asset=sample&rev=1', 'notes?asset=sample&rev=5', 'notes']) await call(who, 'GET', at)

    await newCall(owner, 'POST', 'revision-remarks', writeNew({ body: { ...one, frame: 13, body: 'second' } }))
    await newCall(owner, 'GET', 'revision-remarks?asset=sample&rev=1')
    await newCall(read, 'GET', 'revision-remarks?asset=sample&rev=1')

    // Packages.
    for (const who of [read, owner, worker]) await call(who, 'POST', 'bundles/validate', { body: one })
    await call(read, 'POST', 'bundles/validate', { as: 'only here', body: { asset: 'only-here', rev: 1 } })
    await call(read, 'POST', 'bundles/validate', { as: 'bad', body: { asset: 'sample' } })
    await call(read, 'POST', 'bundles/prepare', write({ body: one }))
    const { bundle, preview } = (await call(owner, 'POST', 'bundles/prepare', write({ body: one }))).doc
    await call(read, 'GET', 'reviews/' + bundle)
    await call(read, 'GET', 'reviews/' + 'a'.repeat(64), { as: 'none' })
    await call(read, 'GET', 'reviews/short')
    await call(owner, 'POST', 'releases', write({ as: 'not approved', body: { bundle, version: 1 } }))
    await call(owner, 'POST', `reviews/${bundle}/decisions`, write({ as: 'publish first', body: { step: 'publish', preview, decision: 'approved' } }))
    await call(owner, 'POST', `reviews/${bundle}/decisions`, write({ as: 'another preview', body: { step: 'content', preview: 'b'.repeat(64), decision: 'approved' } }))
    for (const step of ['content', 'publish']) await call(owner, 'POST', `reviews/${bundle}/decisions`, write({ as: step, body: { step, preview, decision: 'approved' } }))
    await call(owner, 'POST', 'releases', write({ as: 'version 5', body: { bundle, version: 5 } }))
    const publish = write({ as: 'version 1', body: { bundle, version: 1 } })
    const { hash } = (await call(owner, 'POST', 'releases', publish)).doc
    await call(owner, 'POST', 'releases', { ...publish, as: 'version 1 again' })
    for (const at of ['releases/sample/1', 'releases/sample/1/manifest', `releases/sample/1?hash=${hash}`, 'releases/sample/1?hash=' + 'c'.repeat(64), 'releases/sample/2', 'releases/sample', 'releases/sample/x']) await call(read, 'GET', at, { as: at.endsWith('c'.repeat(64)) ? 'another hash' : '' })
    await call(read, 'POST', 'releases/sample/1/revoke', write({ body: {} }))
    await call(owner, 'POST', 'releases/sample/1/revoke', write({ body: {} }))
    await call(owner, 'POST', 'releases/sample/7/revoke', write({ body: {} }))
    await call(read, 'GET', 'releases/sample/1', { as: 'taken back' })
    const seen = { bundle, replayId: 'r1', tick: 3, actorId: 'a1', cameraProfile: 'side', outcome: 'ok', expected: 'x', actual: 'x' }
    await call(owner, 'POST', 'qa-runs', write({ body: seen }))
    await call(owner, 'POST', 'qa-runs', write({ as: 'bad', body: { ...seen, tick: -1 } }))

    // Jobs, and the worker's side.
    await call(read, 'POST', 'plans', { body: one })
    await call(owner, 'POST', 'plans', { body: one })
    await call(read, 'POST', 'jobs', write({ body: one }))
    const submit = write({ body: one })
    const job = (await call(owner, 'POST', 'jobs', submit)).doc.id
    await call(owner, 'POST', 'jobs', { ...submit, as: 'again' })
    await call(read, 'GET', 'jobs/' + job)
    await call(read, 'GET', 'jobs/none')
    await call(worker, 'POST', 'worker/claim', { as: 'bad', body: {} })
    const task = (await call(worker, 'POST', 'worker/claim', { body: { worker: 'w1' } })).doc
    await call(worker, 'POST', 'worker/claim', { as: 'nothing to do', body: { worker: 'w1' } })
    await call(read, 'POST', 'worker/claim', write({ body: { worker: 'w1' } }))
    const lease = { worker: 'w1', attempt: task.attempt, token: task.token }
    const attempt = (what, body, as = '') => call(worker, 'POST', `attempts/${job}/${what}`, { as, body })
    await attempt('input', lease)
    await attempt('heartbeat', lease)
    await attempt('heartbeat', { ...lease, token: '00000000-0000-4000-8000-000000000000' }, 'another token')
    await attempt('dance', lease)
    await attempt('complete', { ...lease, report: [] }, 'wrong report')
    await attempt('complete', { ...lease, report: task.payload.files })
    await attempt('fail', lease, 'over')
    await call(read, 'GET', 'jobs/' + job, { as: 'done' })
    const second = (await call(owner, 'POST', 'jobs', write({ as: 'second', body: one }))).doc.id
    await call(owner, 'POST', `jobs/${second}/cancel`, write({ body: {} }))
    await call(read, 'POST', `jobs/${second}/cancel`, write({ body: {} }))

    // A new project of the Studio's.
    await call(api.nobody, 'POST', '/studio-api/v1/editor-projects', { body: { name: 'One' } })
    const create = { kind: 'store', name: 'store create', origin: api.origin, headers: { Authorization: 'Bearer ' + fs.readFileSync(path.join(process.env.AAA_HOME, 'sessions/create.key'), 'utf8') } }
    const mine = (await call(create, 'POST', '/studio-api/v1/editor-projects', { body: { name: 'One' } })).doc.id
    await call(create, 'POST', '/studio-api/v1/editor-projects', { as: 'no name', body: {} })
    await call(create, 'POST', '/studio-api/v1/editor-projects', { as: 'long', body: { name: 'x'.repeat(2000) } })

    // The working document, straight from the store. The dev server's calls below go through all of it.
    const doc = api.as('owner', P)
    await call(owner, 'GET', 'editor')
    await call(api.as('read', P), 'GET', 'editor')
    await call(api.as('worker', P), 'POST', 'editor', { body: { action: 'characters' } })
    await call(doc, 'GET', 'capabilities')
    await editorCalls(doc, 'editor')
    if (!WRITE) await sentModels(doc, '')
    const look = api.as('read', P)
    for (const at of ['contents', 'contents?only=effects', 'contents?item=keeper', 'contents?item=nobody', 'contents?only=nothing', 'history', 'history?before=3', 'history?before=x']) await newCall(look, 'GET', at)
    // The user's notes: one from the Studio, with a picture, and what a program writes beside it.
    const annotations = path.join(process.env.AAA_HOME, 'projects', P, 'annotations'), hers = 'n20261224-093000-k3f'
    if (!WRITE) {
      fs.mkdirSync(path.join(annotations, 'shots'), { recursive: true })
      fs.writeFileSync(path.join(annotations, 'shots', hers + '.jpg'), 'a picture')
      fs.writeFileSync(path.join(annotations, 'notes.json'), JSON.stringify([{ id: hers, created: '2026-12-24T09:30:00.000Z', status: 'new', text: 'The wrist bends', item: 'keeper', itemName: 'Harbour keeper', shot: `shots/${hers}.jpg` }]))
    }
    const foot = { text: 'The foot slides', item: 'keeper', clip: 'idle', frame: 30 }
    await newCall(doc, 'POST', 'studio-notes', writeNew({ body: foot, headers: { 'X-Studio-By': 'Helper' } }))
    for (const body of [{ ...foot, item: 'nobody' }, { ...foot, clip: 'none' }, { ...foot, text: '' }, { ...foot, status: 'done' }]) await newCall(doc, 'POST', 'studio-notes', writeNew({ body }))
    for (const body of [{ status: 'fixed', text: 'It stops at 40 degrees' }, { status: 'done' }, {}]) await newCall(doc, 'POST', `studio-notes/${hers}/entries`, writeNew({ body }))
    await newCall(doc, 'POST', 'studio-notes/n20261224-093000-zzz/entries', writeNew({ body: { text: 'x' } }))
    for (const at of ['studio-notes', 'studio-notes?status=fixed&item=keeper', 'studio-notes?status=closed', `studio-notes/${hers}/picture`, 'studio-notes/n20261224-093000-zzz/picture', 'studio-notes/nothing/picture']) await newCall(look, 'GET', at)
    await newCall(look, 'POST', 'studio-notes', writeNew({ body: foot }))
    await newCall(read, 'GET', 'studio-notes')
    await newCall(look, 'GET', 'events', { until: 'event: saved' })
    await newCall(read, 'GET', 'events')
    for (const at of ['contents', 'history']) for (const who of [read, api.as('worker', P)]) await newCall(who, 'GET', at)
    // The workshop, on the same server.
    await workshopCalls({ ...doc, name: 'store owner@harbour' }, 'avatars', path.join(process.env.AAA_HOME, 'projects', P, 'avatars'))
    await call(api.as('read', P), 'GET', 'avatars')
    await call(api.as('read', P), 'POST', 'avatars', { body: {} })
    await call(api.as('worker', P), 'GET', 'avatars')
    if (!WRITE) await agentCalls(api, mine, writeNew)
  } finally {
    await api.stop()
  }
}

/** What an agent changes, in a project of its own: the numbers of the other calls' revisions stay as they were written. */
async function agentCalls(api, project, writeNew) {
  const as = (role) => ({ ...api.as(role, project), name: `store ${role}@one` })
  const agent = as('agent'), user = as('owner')
  const note = { changes: [{ change: 'note', text: 'Looked at by an agent' }] }
  const by = (body, more) => writeNew({ body, headers: { 'X-Studio-By': 'Helper' }, ...more })
  await newCall(as('read'), 'GET', 'settings')
  await newCall(as('read'), 'GET', 'settings?motion=wave-1')
  await newCall(as('read'), 'GET', 'settings?motion=nothing')
  await newCall(agent, 'POST', 'changes', by(note, { as: 'not allowed' }))
  await newCall(agent, 'POST', 'editor', { body: { action: 'agents', may: 'edit' } })
  await newCall(user, 'POST', 'editor', { body: { action: 'agents', may: 'edit' } })
  await newCall(agent, 'POST', 'changes', by({ ...note, try: true }, { as: 'try' }))
  const made = (await newCall(agent, 'POST', 'changes', by(note))).doc.revision
  await newCall(agent, 'POST', 'changes', { body: note, as: 'no key' })
  for (const [as, given] of [['a text', { text: { pose: { head: [14, 0, 0] } }, name: 'A nod' }], ['had by all', { motion: 'walk-1' }], ['not given', { motion: 'wave-2', remove: true }], ['no such file', { motion: 'none.vrma', rights: { author: 'x', source: 'x', licence: 'x' } }], ['no such picture', { text: { pose: {} }, name: 'X', reference: 'ref-0123456789' }], ['no text', { text: { pose: 'up' }, name: 'X' }], ['one that takes none', { item: 'keeper', motion: 'folded-1' }]])
    await newCall(agent, 'POST', 'changes', by({ changes: [{ change: 'given', item: 'figure', ...given }] }, { as }))
  for (const change of [{ change: 'level', sound: 'nothing', level: 1 }, { change: 'placed-effect', effect: 'nothing', item: 'keeper' }, { change: 'placed-sound', sound: 'nothing', item: 'keeper', clip: 'idle' }, { change: 'effect', effect: 'nothing', settings: null }, { change: 'name', model: 'local-nothing', name: 'X' }, { change: 'note', text: 'x', passage: 'nowhere' }, { change: 'model', file: 'none.glb', name: 'X', author: 'x', source: 'x', licence: 'x' }, { change: 'skill-preset', name: 'X', value: null }, { change: 'given', item: 'figure', motion: 'nothing' }, { change: 'dance' }])
    await newCall(agent, 'POST', 'changes', by({ changes: [change] }, { as: change.change }))
  await newCall(user, 'POST', 'editor', { as: 'the last changes', body: { action: 'agents' } })
  await newCall(agent, 'POST', 'changes/undo', by({ revision: made, try: true }, { as: 'try' }))
  const undone = (await newCall(agent, 'POST', 'changes/undo', by({ revision: made }))).doc.revision
  await newCall(agent, 'POST', 'changes/undo', by({ revision: made }, { as: 'again' }))
  await newCall(agent, 'POST', 'changes/undo', by({ revision: undone }, { as: 'an undoing' }))
  await newCall(user, 'POST', 'editor', { as: 'undo', body: { action: 'undo', revision: undone } })
  await newCall(agent, 'POST', 'projects', by({ name: 'Two' }))
  await newCall(agent, 'POST', 'projects', by({ name: 'two' }, { as: 'same name' }))
  await newCall(as('read'), 'POST', 'changes', by(note))
  await newCall(user, 'POST', 'changes', by(note))
}

/** The working document's calls, at `at` of a server. */
async function editorCalls(who, at) {
  const send = (as, body, more) => call(who, 'POST', at, { as, body, ...more })
  const first = (await call(who, 'GET', at, { as: 'opened' })).doc
  const base = () => last.revision
  let last = first
  const save = async (as, change = {}, more = {}) => {
    const r = await send(as, { action: 'save', base: base(), state: { ...last.state, ...change }, ...more })
    if (r.status === 200) last = r.doc
    return r
  }
  await save('save', { note: 'một', cues: { hit: 0.5 }, presets: '{}' }, { request: '6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11' })
  await send('save repeated', { action: 'save', base: base() - 1, request: '6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11', state: { ...last.state, note: 'một' } })
  await send('save stale', { action: 'save', base: base() - 1, state: last.state })
  await save('save old form', { note: 'hai', extensions: undefined, shaders: '{"s":1}' })
  await save('save new form', { cues: undefined, presets: undefined, shaders: undefined, prism: undefined, extensions: { ...last.state.extensions, 'test.tool': { version: 1, data: { n: 1 } } } })
  await save('save a bad part', { extensions: { 'Bad Id': { version: 1, data: 1 } } })
  await save('save a large part', { extensions: { 'test.tool': { version: 1, data: 'x'.repeat(500001) } } })
  await save('save an unknown field', { more: 1 })
  await save('save an unknown model', { models: [{ id: 'local-none', label: 'x', rev: 1 }] })
  await save('upload', {}, { upload: { label: 'Bia', base64: glb } })
  await save('upload no GLB', {}, { upload: { label: 'Bia', base64: 'AQID' } })
  await save('upload with a file outside', {}, { upload: { label: 'Bia', base64: chooseParts.external } })
  const { id } = last.state.models[0], hash = last.modelHashes[id]
  await save('rights without a maker', {}, { rights: [{ id, hash, scope: 'redistributable', author: '', source: '', licence: '' }] })
  await save('rights of another file', {}, { rights: [{ id, hash: 'a'.repeat(64), scope: 'local-test', author: '', source: '', licence: '' }] })
  await save('rights', {}, { rights: [{ id, hash, scope: 'redistributable', author: 'Maker', source: '', licence: 'CC0' }] })
  await send('model', { action: 'model', id })
  await send('model of a version', { action: 'model', id, rev: 1 })
  await send('no such model', { action: 'model', id: 'local-none' })
  await send('versions', { action: 'versions', id })
  await send('versions of nothing', { action: 'versions', id: 'none' })
  await send('characters', { action: 'characters' })
  await send('deleted', { action: 'deleted' })
  await send('purge one in use', { action: 'purge', id })
  await send('pictures', { action: 'pictures', hashes: [hash] })
  await send('picture', { action: 'picture', hash, base64: png })
  await send('picture that is none', { action: 'picture', hash, base64: 'AQID' })
  await send('nonsense', { action: 'dance' })
  // Before HU14 any save without a reset had no copy; now only one that is not kept.
  await send('restore without a copy', { action: 'restore', base: base(), revision: base() + 1 })
  await newCall(who, 'POST', at, { as: 'saves', body: { action: 'saves' } })
  await newCall(who, 'POST', at, { as: 'saves before one', body: { action: 'saves', before: 2 } })
  await newCall(who, 'POST', at, { as: 'a save', body: { action: 'saved', revision: base() } })
  await newCall(who, 'POST', at, { as: 'a save that is not kept', body: { action: 'saved', revision: base() + 1 } })
  last = (await send('reset', { action: 'reset', base: base() })).doc
  await send('purge one in a backup', { action: 'purge', id })
  last = (await send('restore', { action: 'restore', base: base(), revision: last.backups[0] })).doc
  await save('model taken out', { models: [] })
  await send('deleted, one', { action: 'deleted' })
  await save('upload to delete for good', {}, { upload: { label: 'Tạm', base64: glb } })
  const short = last.state.models[0].id
  await save('taken out', { models: [] })
  await send('purge', { action: 'purge', id: short })
  await newCall(who, 'POST', at, { as: 'a save of a model deleted for good', body: { action: 'saved', revision: base() - 1 } })
  await call(who, 'GET', at, { as: 'at the end' })
}
/** A model sent as the file it is, and the save that names it (H2). */
async function sentModels(who, at) {
  const send = (as, raw) => newCall(who, 'POST', at + 'models', { as, raw, type: 'model/gltf-binary' })
  const sent = await send('', Buffer.from(glb, 'base64'))
  await send('no GLB', Buffer.from('AQID', 'base64'))
  await send('with a file outside', Buffer.from(chooseParts.external, 'base64'))
  await send('too large', Buffer.alloc(91e6))
  const { state, revision } = (await newCall(who, 'GET', at + 'editor', { as: 'before a file is named' })).doc
  const save = (as, upload) => newCall(who, 'POST', at + 'editor', { as, body: { action: 'save', base: revision, state, upload: { label: 'Tệp', ...upload } } })
  await save('names a file that was not sent', { hash: 'a'.repeat(64) })
  await save('names a file and holds one', { hash: sent.doc.hash, base64: glb })
  const { id } = (await save('names the file', { hash: sent.doc.hash })).doc.state.models.at(-1)
  // The Studio's own server also sends a model's file as it is (H5).
  if (!at.startsWith('/__studio')) return
  const get = (as, rest, o) => newCall(who, 'GET', at + 'models/' + rest, { as, ...o })
  const etag = `"${sent.doc.hash}"`
  await get('a file', id)
  await get('a file, its first version', id + '?rev=1')
  await get('a file the page has', id, { headers: { 'If-None-Match': etag } })
  await get('a version that is none', id + '?rev=0')
  await get('a version that is not there', id + '?rev=9')
  await get('no such model', 'local-none')
}

/** A window that opens itself to agents, as the page does at a press of its switch, and is asked. */
async function windowCalls(who, stranger) {
  const W = '/__studio/windows'
  const ask = (as, body) => newCall(who, 'POST', W + '/call', { as, body })
  await newCall(who, 'GET', W, { as: 'none' })
  await ask('no window', { does: 'state' })
  await ask('nothing a window does', { does: 'dance' })
  await newCall(who, 'POST', W, { body: {} })
  await newCall(who, 'GET', W + '/line', { as: 'no project' })
  await newCall(stranger, 'GET', W)
  await newCall(stranger, 'POST', W + '/call', { body: { does: 'state' } })
  await newCall(stranger, 'GET', W + '/line?project=' + P)
  await newCall(who, 'POST', W + '/answer', { as: 'nobody waits', body: { call: 'x', answer: {} } })
  const line = new AbortController()
  const page = await fetch(who.origin + W + '/line?project=' + P, { signal: line.signal })
  const heard = page.body.pipeThrough(new TextDecoderStream())[Symbol.asyncIterator]()
  let text = ''
  const until = async (event) => {
    for (let m; ; text += (await heard.next()).value) if ((m = text.match(new RegExp(`event: ${event}\\ndata: (.*)\\n\\n`)))) return (text = text.replace(m[0], '')), JSON.parse(m[1])
  }
  const { window } = await until('window')
  await newCall(who, 'GET', W, { as: 'one' })
  await ask('another project', { does: 'state', project: 'nope' })
  const first = ask('', { does: 'state', by: 'Codex', window })
  const { call: id } = await until('call')
  await newCall(who, 'POST', W + '/answer', { body: { call: id, answer: { project: P } } })
  await first
  const second = ask('refused in the window', { does: 'run', args: { command: 'x' } })
  await newCall(who, 'POST', W + '/answer', { as: 'a refusal', body: { call: (await until('call')).call, error: 'The Studio has no command "x" here.' } })
  await second
  // The user ends it while one call runs and one waits: both hear so.
  const both = [ask('stopped', { does: 'state' }), ask('stopped while it waited', { does: 'state' })]
  await until('call')
  line.abort()
  for (const { status, doc } of await Promise.all(both)) if (status !== 409 || !/The user stopped you/.test(doc.error)) throw Error('a stopped call is told so: ' + JSON.stringify(doc))
  await newCall(who, 'GET', W, { as: 'closed' })
  await newCall(who, 'GET', W + '/line?project=' + P, { until: 'event: window' })
}

/** The workshop's calls under `at`; `folder` is where its characters lie, to finish one without the agent. */
async function workshopCalls(who, at, folder) {
  const go = (method, rest, o) => call(who, method, at + rest, o)
  const put = (rest, raw, type = 'application/octet-stream', as = '') => go('PUT', rest, { as, raw, type })
  await go('GET', '', { as: 'empty' })
  await go('GET', '/versions', { as: 'empty' })
  await go('PATCH', '', { body: {} })
  const A = (await go('POST', '', { body: { name: 'Mẫu' } })).doc.id
  await go('POST', '', { as: 'bad name', body: { name: 5 } })
  await go('GET', '')
  await go('GET', '/' + A)
  await go('GET', '/c_none0000')
  await go('GET', '/nonsense')
  await go('POST', '/' + A, { body: {} })
  await go('PATCH', '/' + A, { body: { name: 'Mẫu hai' } })
  await go('PATCH', '/' + A, { as: 'no name', body: { size: 3 } })
  const B = (await go('POST', `/${A}/duplicate`, { body: {} })).doc.id
  await go('GET', `/${A}/duplicate`)
  await go('DELETE', '/' + B, { as: 'the copy' })
  await go('POST', `/${B}/restore`, { as: 'the copy', body: {} })
  await go('POST', `/${B}/restore`, { as: 'the copy, there', body: {} })
  await go('DELETE', '/' + B, { as: 'the copy again' })
  await go('POST', '/c_none0000/restore', { body: {} })
  await put(`/${A}/thumbnail?kind=custom`, Buffer.from(png, 'base64'))
  await put(`/${A}/thumbnail?kind=other`, Buffer.from(png, 'base64'))
  await put(`/${A}/thumbnail`, Buffer.from('nothing'), undefined, 'no picture')
  const { thumb } = (await go('GET', '/' + A, { as: 'with a picture' })).doc
  await call({ ...who, origin: new URL(who.origin).origin }, 'GET', thumb.url)
  await go('GET', `/${A}/files/project.json`)
  await go('GET', `/${A}/export.vrm`)
  const kit = (await go('GET', `/${A}/export.charakit`)).bytes
  await go('POST', '/import', { as: 'a character', raw: kit, type: 'application/octet-stream' })
  await go('POST', '/import', { raw: Buffer.from('nothing'), type: 'application/octet-stream' })
  await go('GET', '/import')
  await go('POST', `/${A}/remake`, { body: { from: 'source' } })
  // Steps 1 to 4, and the last ones.
  await go('GET', `/${A}/early`)
  await go('PATCH', `/${A}/early`, { body: { features: 'tóc dài' } })
  await go('PATCH', `/${A}/early`, { as: 'nothing', body: {} })
  await put(`/${A}/early/source`, Buffer.from(chooseParts.png, 'base64'), 'image/png')
  await put(`/${A}/early/source`, Buffer.from('nothing'), 'image/png', 'no picture')
  await put(`/${A}/early/overlay/none`, Buffer.from(png, 'base64'), 'image/png')
  await put(`/${A}/early/overlay/head-front`, Buffer.from(chooseParts.png, 'base64'), 'image/png')
  await put(`/${A}/early/model/head`, Buffer.from('nothing'))
  await go('POST', `/${A}/early/model`, { body: {} })
  await go('PATCH', `/${A}/info`, { body: { author: 'Maker' } })
  await go('PATCH', `/${A}/info`, { as: 'unknown', body: { size: 1 } })
  await go('PATCH', `/${A}/gaze`, { body: { scale: 1.2 } })
  await go('PATCH', `/${A}/gaze`, { as: 'too far', body: { scale: 9 } })
  await go('POST', `/${A}/review`, { body: {} })
  await go('POST', `/${A}/finish`, { body: {} })
  // A request to the agent, and its side.
  await go('GET', '/requests/current', { as: 'none' })
  await go('POST', '/requests', { as: 'unknown kind', body: { characterId: A, kind: 'dance' } })
  await go('POST', '/requests', { as: 'draft', body: { characterId: A, kind: 'images', preview: true } })
  const made = await go('POST', '/requests', { body: { characterId: A, kind: 'images' } })
  const R = made.doc?.request?.id ?? 'r_none000000'
  await go('GET', '/requests/current')
  await go('GET', `/requests/${R}/begin`)
  await put(`/requests/${R}/attachment`, Buffer.from(png, 'base64'), 'image/png')
  await put(`/requests/${R}/attachment`, Buffer.from('x'), 'image/png', 'no picture')
  await go('POST', `/requests/${R}/begin`, { body: {} })
  await go('PATCH', '/' + A, { as: 'locked', body: { name: 'x' } })
  await go('POST', `/requests/${R}/progress`, { body: { step: 1, steps: 2, line: 'đang làm' } })
  await go('POST', `/requests/${R}/complete`, { body: {} })
  await go('POST', `/requests/${R}/close`, { body: {} })
  await go('POST', `/requests/${R}/fail`, { body: { reason: 'hỏng' } })
  await go('POST', `/requests/${R}/dismiss`, { body: {} })
  await go('POST', `/requests/${R}/cancel`, { body: {} })
  await go('POST', `/requests/${R}/dance`, { body: {} })
  // Motions, settings, which engine.
  await go('GET', '/motions', { as: 'empty' })
  await go('POST', '/motions?name=v%E1%BA%ABy', { raw: Buffer.from(chooseParts.vrma, 'base64'), type: 'application/octet-stream' })
  await go('POST', '/motions', { as: 'no motion', raw: Buffer.from('x'), type: 'application/octet-stream' })
  const [motion] = (await go('GET', '/motions')).doc
  await go('GET', `/motions/${motion.id}.vrma`)
  await go('GET', '/motions/m_0000000000.vrma', { as: 'none' })
  const more = (method, rest, o) => newCall(who, method, `${at}/motions${rest}`, o), rights = { scope: 'redistributable', author: 'Maker', source: '', licence: 'CC0' }
  await more('PATCH', '/' + motion.id, { body: { name: 'vẫy tay', rights } })
  await more('PATCH', '/' + motion.id, { as: 'no maker', body: { rights: { ...rights, author: '' } } })
  await more('PATCH', '/' + motion.id, { as: 'too long', body: { name: 'x'.repeat(201) } })
  await more('PATCH', '/' + motion.id, { as: 'unknown', body: { rights: { ...rights, scope: 'mine' } } })
  await more('POST', '?scope=redistributable', { as: 'no maker', raw: Buffer.from(chooseParts.vrma, 'base64'), type: 'application/octet-stream' })
  await more('DELETE', '/' + motion.id)
  await more('DELETE', '/' + motion.id, { as: 'again' })
  await more('GET', '?takenOut=1')
  await more('POST', `/${motion.id}/restore`)
  await more('POST', `/${motion.id}/restore`, { as: 'again' })
  await go('GET', '/settings')
  await go('PATCH', '/settings', { body: { agent: 'claude' } })
  await go('PATCH', '/settings', { as: 'unknown', body: { color: 'red' } })
  await go('GET', '/settings/open-folder')
  await go('GET', '/app')
  await go('POST', '/app', { body: {} })
  // Finished, as the agent would leave it: versions, going back.
  const C = (await go('POST', '', { as: 'to finish', body: { name: 'Xong' } })).doc.id
  await finish(folder, C)
  await go('GET', '/' + C, { as: 'at expressions' })
  await go('PATCH', `/${C}/info`, { as: 'all of it', body: { name: 'Xong', author: 'Maker', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' } })
  await go('POST', `/${C}/review`, { as: 'ready', body: {} })
  await go('POST', `/${C}/finish`, { as: 'ready', body: {} })
  await go('GET', `/${C}/export.vrm`, { as: 'finished' })
  await go('GET', '/versions')
  const { headers } = await go('GET', `/${C}/versions/1.vrm`)
  await go('GET', `/${C}/versions/1.vrm`, { as: 'unchanged', headers: { 'If-None-Match': headers.get('etag') ?? '' } })
  await go('GET', `/${C}/versions/9.vrm`)
  await go('GET', `/${C}/versions/1/lod/1.glb`)
  await go('POST', `/${C}/versions/1/pick`, { body: {} })
  await go('POST', `/${C}/versions/9/pick`, { body: {} })
  await go('GET', `/${C}/versions/1/pick`)
  await go('POST', `/${C}/remake`, { as: 'a copy', body: { from: 'expressions', copy: true, name: 'Làm lại' } })
  // The user's own meshes; then an agent's whole turn, and one the user stops.
  const fbx = fs.readFileSync(path.join(HERE, 'tests/fixtures/avatar-fbx/assembled-part.fbx'))
  const atImages = (p) => void (p.app = { ...p.app, step: 'images' })
  const D = (await go('POST', '', { as: 'own meshes', body: { name: 'Lưới' } })).doc.id
  await change(folder, D, atImages)
  await go('POST', `/${D}/early/model`, { as: 'too early', body: {} })
  await go('PATCH', `/${D}/early`, { as: 'own meshes', body: { meshSource: 'file' } })
  for (const part of ['head', 'body', 'leg']) await put(`/${D}/early/model/${part}`, fbx, undefined, 'own meshes')
  await go('PATCH', `/${D}/early`, { as: 'turned', body: { turn: 'head' } })
  await go('POST', `/${D}/early/model`, { as: 'both there', body: {} })
  const E = (await go('POST', '', { as: 'by an agent', body: { name: 'Nhờ' } })).doc.id
  await change(folder, E, atImages)
  const ask = async (kind) => (await go('POST', '/requests', { as: kind, body: { characterId: E, kind } })).doc.request.id
  const S = await ask('models')
  await go('POST', `/requests/${S}/begin`, { as: 'models', body: {} })
  await go('POST', `/requests/${S}/complete`, { as: 'nothing made', body: {} })
  await change(folder, E, sample.models)
  await go('POST', `/requests/${S}/complete`, { as: 'made', body: {} })
  await go('POST', `/requests/${await ask('materials')}/cancel`, { as: 'waiting', body: {} })
}
/** Change a character's folder as the agent's scripts do. */
async function change(root, id, how) {
  const { characterFolder } = await from('apps/api/avatar/store/characters.mjs')
  const { updateCharacter } = await from('pipelines/avatar/early-store.mjs')
  await updateCharacter(characterFolder(id, root), how, { root })
}
async function finish(root, id) {
  const { sampleVRM } = await from('packages/avatar/sample-vrm.mjs')
  await change(root, id, (p, f) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, sampleVRM({ name: 'Xong', expressions: false }))
    sample.expressions(p, f, sampleVRM({ name: 'Xong' }))
    p.app = { ...p.app, step: 'expressions' }
  })
}

// ---- The Studio's server ----------------------------------------------------------------------------------------------
async function studioServer() {
  const { preview } = await import('vite')
  const tool = (f) => JSON.stringify(path.join(ROOT, 'tools', f).replaceAll('\\', '/'))
  const scratch = fs.mkdtempSync(path.join(tmp, 'config-'))
  fs.mkdirSync(path.join(scratch, 'dist'))
  fs.writeFileSync(path.join(scratch, 'dist/index.html'), '<!doctype html><title>home</title>')
  // The models of the project were measured before: measuring them here would take a minute, and write into work/.
  fs.cpSync(path.join(ROOT, 'projects', P, 'catalog/budgets.json'), path.join(scratch, 'projects', P, 'catalog/budgets.json'))
  fs.mkdirSync(path.join(scratch, 'work', P), { recursive: true })
  fs.writeFileSync(path.join(scratch, 'work', P, 'asset-manifest.json'), JSON.stringify({ schema: 'studio-manifest/1', assets: [] }))
  fs.writeFileSync(
    path.join(scratch, 'vite.config.mjs'),
    `import { studioRegistry } from ${tool('project-packages.ts')}
import { projectEditor } from ${tool('vite-project.ts')}
import { projectScope } from ${tool('project-scope.ts')}
import { studioAvatars } from ${tool('vite-avatars.ts')}
import { studioNotes } from ${tool('vite-studio-notes.ts')}
import { studioVfx } from ${tool('vite-studio-vfx.ts')}
import { studioAssets } from ${tool('vite-studio-assets.ts')}
import { studioQa } from ${tool('vite-studio-qa.ts')}
import { studioWindow } from ${tool('vite-studio-window.ts')}
const registry = studioRegistry(false)
// The budgets answer on the development server only; here it is asked like the others.
const assets = studioAssets()
export default { logLevel: 'error', root: ${JSON.stringify(ROOT)}, plugins: [projectEditor(registry), projectScope(registry), studioNotes(), studioAvatars(registry), studioVfx(), studioQa(), studioWindow(), { ...assets, apply: undefined, configResolved: () => assets.configResolved({ root: ${JSON.stringify(scratch)} }), configurePreviewServer: assets.configureServer }] }
`,
  )
  const server = await preview({ configFile: path.join(scratch, 'vite.config.mjs'), cacheDir: path.join(tmp, 'vite'), build: { outDir: path.join(scratch, 'dist') }, preview: { host: '127.0.0.1', port: 0 } })
  return { server, origin: server.resolvedUrls.local[0].replace(/\/$/, ''), stop: () => server.close() }
}

async function theStudio() {
  const { origin, stop } = await studioServer()
  const at = `/__studio/projects/${P}/`
  const studio = (name) => ({ kind: 'studio', name, origin, headers: { 'X-Studio': '1' } })
  const off = studio('studio')
  const bare = { ...off, name: 'studio bare', headers: {} }
  try {
    await call(bare, 'GET', '/__studio/registry')
    await call(off, 'GET', '/__studio/registry')
    await call(off, 'POST', '/__studio/registry', { body: {} })
    await call(off, 'GET', '/__studio/projects', { as: 'empty' })
    await call(off, 'PUT', '/__studio/projects', { body: {} })
    for (const id of [P, 'nope', 'Bad']) await call(off, 'GET', '/__studio/projects/' + id)
    await call(off, 'POST', '/__studio/projects/' + P, { body: {} })
    for (const id of ['nope', 'Bad']) for (const what of ['editor', 'notes']) await call(off, 'GET', `/__studio/projects/${id}/${what}`)
    await call(bare, 'GET', at + 'editor')
    await call(off, 'GET', at + 'editor', { as: 'another site', headers: { Origin: 'http://evil.invalid' } })
    await call(off, 'POST', at + 'editor', { as: 'not JSON', raw: '{' })
    await call(off, 'POST', at + 'editor', { as: 'text', raw: '{}', type: 'text/plain' })
    await editorCalls(off, at + 'editor')
    const made = await call(off, 'POST', '/__studio/projects', { body: { name: 'Hai' } })
    await call(off, 'POST', '/__studio/projects', { as: 'no name', body: {} })
    await call(off, 'GET', '/__studio/projects')
    await call(off, 'GET', '/__studio/projects/' + made.doc.id)
    await call(off, 'GET', `/__studio/projects/${made.doc.id}/editor`)
    await call(off, 'GET', `/__studio/projects/${made.doc.id}/vfx/effects`)

    // The tools: notes, the effects' dossiers and jobs, budgets, QA files.
    const note = { id: 'n20261223-120000-abc', created: '2026-12-23T12:00:00.000Z', status: 'new', text: 'cổ tay gập quá', item: 'keeper', itemName: 'Harbour keeper', history: [{ at: '2026-12-23T12:00:00.000Z', status: 'new' }] }
    await call(bare, 'GET', at + 'notes')
    await call(off, 'GET', at + 'notes', { as: 'empty' })
    await call(bare, 'POST', at + 'notes', { body: { note, image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' } })
    await call(off, 'POST', at + 'notes', { as: 'fixed', body: { note: { ...note, status: 'fixed', reply: 'xong' } } })
    await call(off, 'POST', at + 'notes', { as: 'bad id', body: { note: { ...note, id: 'x' } } })
    await call(off, 'POST', at + 'notes', { as: 'bad picture', body: { note, image: 'x' } })
    await call(off, 'PUT', at + 'notes', { body: {} })
    await call(off, 'GET', at + 'notes')
    await call(off, 'GET', '/__studio/notes')
    await call(off, 'GET', at + `notes/shots/${note.id}.jpg`)
    await call(off, 'GET', at + 'notes/shots/none.jpg')
    await call(off, 'GET', at + 'vfx/effects', { as: 'empty' })
    await call(off, 'POST', at + 'vfx/effect', { as: 'bad', body: { character: 'A' } })
    await call(off, 'POST', at + 'vfx/effect', { body: { character: 'sample', effect: 'slash', from: { origin: 'game', id: 'game:x', name: 'X' } } })
    await call(off, 'POST', at + 'vfx/effect', { as: 'again', body: { character: 'sample', effect: 'slash', from: { origin: 'game', id: 'game:x', name: 'X' } } })
    await call(off, 'GET', at + 'vfx/effects')
    await call(off, 'GET', at + 'vfx/effect?id=sample/slash')
    await call(off, 'GET', at + 'vfx/effect?id=sample/none')
    await call(off, 'PUT', at + 'vfx/file?path=sample/slash/spec.json', { raw: '{"a":1}' })
    await call(off, 'PUT', at + 'vfx/file?path=sample/slash/log.md', { raw: 'x' })
    await call(off, 'POST', at + 'vfx/file?path=sample/slash/pose-1.png', { raw: Buffer.from(png, 'base64'), type: 'image/png' })
    await call(off, 'GET', at + 'vfx/file?path=sample/slash/pose-1.png')
    await call(off, 'GET', at + 'vfx/file?path=sample/slash/clean.mp4')
    await call(off, 'GET', at + 'vfx/job')
    await call(off, 'POST', at + 'vfx/job', { as: 'unknown tool', body: { tool: 'dance', args: [] } })
    await call(off, 'GET', at + 'assets', { as: 'not read, only asked', headers: { Origin: 'http://evil.invalid' } })
    await call(off, 'GET', at + 'qa')
    await newCall(bare, 'GET', at + 'events', { until: 'event: saved' })
    await newCall(bare, 'GET', at + 'events', { as: 'another site', headers: { Origin: 'http://evil.invalid' } })
    await newCall(off, 'POST', at + 'events', { body: {} })
    await call(off, 'POST', at + 'qa/file?name=2026-12-23/one.json', { raw: '{}' })
    await call(off, 'POST', at + 'qa/file?name=one.json', { raw: '{}' })
    await call(off, 'GET', at + 'qa/file?name=one.json')
    await call(off, 'GET', at + 'qa/none')
    await call(off, 'GET', at + 'nothing')
    if (!WRITE) await windowCalls(bare, { ...off, name: 'studio another site', headers: { Origin: 'http://evil.invalid', 'X-Studio': '1' } })

    const avatars = `/studio-api/v1/projects/${P}/avatars`
    await workshopCalls(off, avatars, path.join(process.env.AAA_HOME, 'projects', P, 'avatars'))
    await call(off, 'GET', '/studio-api/v1/projects/nope/avatars')
    await call(bare, 'POST', avatars, { body: {} })

    // The same with the store's server running: everything that writes goes through it.
    const api = await storeServer()
    process.env.AAA_PORT = String(api.http.address().port)
    try {
      const on = studio('studio over the store')
      await editorCalls(on, at + 'editor')
      if (!WRITE) for (const who of [off, on]) await sentModels({ ...who, name: who.name + ', the store held' }, at)
      await call(on, 'POST', '/__studio/projects', { body: { name: 'Ba' } })
      await call(on, 'GET', avatars)
      await call(on, 'GET', avatars + '/c_none0000')
      await call(on, 'GET', `/__studio/projects/nope/editor`)
    } finally {
      delete process.env.AAA_PORT
      await api.stop()
    }
  } finally {
    await stop()
  }
}

/** Every example of the reference, against stores of their own. */
async function theExamples() {
  const { GROUPS, NAMES, ROUTES, isBytes } = await from('apps/api/routes/index.ts')
  const given = {
    'model.glb': Buffer.from(glb, 'base64'),
    'head.fbx': fs.readFileSync(path.join(HERE, 'tests/fixtures/avatar-fbx/assembled-part.fbx')),
    'wave.vrma': Buffer.from(chooseParts.vrma, 'base64'),
    'spec.json': Buffer.from('{"frames":60}'),
    ...Object.fromEntries(['picture', 'front', 'marks', 'screen', 'pose'].map((name) => [name + '.png', Buffer.from(png, 'base64')])),
  }
  // "Opens the folder" is asked for, and no window opens: the system's own command is not the one that is found.
  const bin = path.join(tmp, 'bin'), PATH = process.env.PATH
  fs.mkdirSync(bin)
  for (const name of ['open', 'xdg-open']) fs.writeFileSync(path.join(bin, name), '#!/bin/sh\n', { mode: 0o755 })
  process.env.PATH = bin + path.delimiter + PATH
  try {
    return await examples({ root: ROOT, tmp, project: P, from, storeServer, studioServer, change, finish, sample, files: given, GROUPS, NAMES, ROUTES, isBytes })
  } finally {
    process.env.PATH = PATH
  }
}

function files() {
  const glbOf = (doc) => {
    const json = Buffer.from(JSON.stringify(doc))
    const file = Buffer.concat([Buffer.alloc(20), json, Buffer.alloc((4 - (json.length % 4)) % 4, ' ')])
    file.write('glTF', 0)
    file.writeUInt32LE(2, 4)
    file.writeUInt32LE(file.length, 8)
    file.writeUInt32LE(file.length - 20, 12)
    file.write('JSON', 16)
    return file.toString('base64')
  }
  // One white pixel; and one of 64 by 64, for the workshop's source picture.
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=='
  return {
    png,
    glb: glbOf({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], accessors: [{ count: 4 }, { count: 6 }] }),
    chooseParts: {
      png,
      external: glbOf({ asset: { version: '2.0' }, scenes: [{}], buffers: [{ uri: 'other.bin', byteLength: 1 }] }),
      vrma: glbOf({ asset: { version: '2.0' }, scenes: [{}], extensions: { VRMC_vrm_animation: { specVersion: '1.0' } } }),
    },
  }
}

// ---- Run, then write down or compare ------------------------------------------------------------------------------------
const warn = console.warn
console.warn = () => {}
let shown
try {
  if (!ONLY_EXAMPLES) {
    await theStore()
    fs.rmSync(process.env.AAA_HOME, { recursive: true, force: true })
    await theStudio()
  }
  if (!WRITE) shown = await theExamples()
} finally {
  console.warn = warn
  process.chdir(HERE)
  fs.rmSync(tmp, { recursive: true, force: true })
}
if (WRITE) {
  fs.writeFileSync(FIXTURE, '[\n' + calls.map(({ name, status, type, answer }) => JSON.stringify({ name, status, type, answer })).join(',\n') + '\n]\n')
  console.log(`api-calls: ${calls.length} answers of ${ROOT} written to tests/fixtures/api-calls.json`)
  process.exit(0)
}

// What is different on purpose.
/** The Studio's server answered 409 to nearly every refusal of the store; now a code has one status everywhere, the store's. */
const STATUS = { NOT_FOUND: 404, BODY_LIMIT: 413, EXTENSION_LIMIT: 413, BAD_INPUT: 422, BAD_EXTENSION: 422, BAD_PICTURE: 422, EXTERNAL_URI: 422, INVALID_GLB: 422, NO_BACKUP: 422, RIGHTS_INCOMPLETE: 422, UNKNOWN_MODEL: 422 }
/** Messages that were a code or a developer's word are a sentence now. */
const NO_SENTENCE = ['NOT_FOUND', 'Method not allowed', 'local only']
/** What an answer says that it did not before. */
const MORE = {
  // The Studio lends its library of effects to every project made in it.
  'studio GET /__studio/projects/<local>': { capabilities: ['vfx-library'] },
}
/** The working document also says when its revision was saved, once it has one (HU7). */
const timed = (was) => (was?.modelHashes && was.revision ? { ...was, savedAt: '<ms>' } : was)
/** A row of the workshop also says how its character's last job ended (HU8), and which one can be taken back (HU10); the table holds what is in them. */
const row = (c, answer) => (/ GET \S*avatars$/.test(c.name) && Array.isArray(answer) ? answer.map(({ ended, kept, ...rest }) => rest) : answer)
/** A motion of the workshop also says its SHA-256 and its rights, and a new one when it was made (ML2). */
const motion = (c, answer) => {
  if (c.status >= 300 || !/ (GET|POST) \S*avatars\/motions(?:\?\S*)?$/.test(c.named)) return answer
  const before = ({ sha256, rights, createdAt, ...rest }) => (c.method === 'GET' ? { ...rest, createdAt } : rest)
  return Array.isArray(answer) ? answer.map(before) : before(answer)
}
/** An error without what it may say on top of before: a hint, the name of what is wrong, and what to send instead. */
function less(now, was) {
  if (!now || !was || typeof now !== 'object' || typeof was !== 'object') return now
  if (now.error && typeof now.error === 'object') return { ...now, error: less(now.error, was.error) }
  const { hint, message, ...rest } = now
  if (rest.fieldErrors) rest.fieldErrors = rest.fieldErrors.slice(0, was.fieldErrors?.length).map((path, i) => (was.fieldErrors?.[i]?.length === 0 ? [] : path))
  return message === undefined || !('message' in was) ? rest : { ...rest, message: NO_SENTENCE.includes(was.message) || message?.startsWith(was.message) ? was.message : message }
}
const before = new Map(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')).map((c) => [c.name, c]))
const wrong = [...shown.wrong]
fail('things in the examples of docs/reference/http-api are not so (node tests/api-calls.mjs --examples)')
console.log(`api-calls: ${shown.ran.size} examples run as their pages print them, and the script of the first page`)
if (ONLY_EXAMPLES) process.exit(0)
for (const c of calls.filter((c) => !c.fresh)) {
  const old = before.get(c.name)
  if (!old) {
    wrong.push(`${c.name}: not in the fixture`)
    continue
  }
  before.delete(c.name)
  const status = c.server === 'studio' && old.status === 409 ? (STATUS[old.answer.code] ?? 409) : old.status
  if (c.status !== status) wrong.push(`${c.name}: ${c.status}, was ${old.status}`)
  if (c.type !== old.type) wrong.push(`${c.name}: ${c.type}, was ${old.type}`)
  const answer = c.status >= 400 ? less(c.answer, old.answer) : motion(c, row(c, c.answer)),
    was = MORE[c.name] ? { ...old.answer, ...MORE[c.name] } : timed(old.answer)
  if (!isDeepStrictEqual(sorted(answer), sorted(was))) wrong.push(`${c.name}: ${differs(answer, was)}`)
}
for (const name of before.keys()) wrong.push(`${name}: not called any more`)
fail('answers are not as before')

// ---- The table ----------------------------------------------------------------------------------------------------------
const { NAMES, ROUTES, errorsOf, find, isBytes } = await from('apps/api/routes/index.ts')
/** What the table says of one call, or what is wrong with it. */
function against(c) {
  const at = c.at.pathname.replace(/\/+$/, '') || '/'
  const server = c.server === 'store' ? 'api' : 'studio'
  let names = find(server, c.method, at).map((h) => h.name)
  if (names.length > 1) names = names.filter((n) => ROUTES[n].body.shape.action.value === c.body?.action)
  const rows = names.map((n) => ROUTES[n])
  const code = c.doc?.code ?? c.doc?.error?.code
  if (c.status < 400) {
    if (server === 'studio' && c.type === 'text/html') return // the page of the Studio, for an address that is nobody's
    if (rows.length !== 1) return `answers, and the table has ${rows.length} rows for it`
    const [row] = rows
    if (![row.status ?? 200, row.or].includes(c.status)) return `the table does not say it may answer ${c.status}`
    if (c.status === 304) return
    if (isBytes(row.answer)) return row.answer.type === c.type || row.answer.type === 'application/octet-stream' ? undefined : `the table says ${row.answer.type}, not ${c.type}`
    const read = row.answer.safeParse(c.doc)
    return read.success ? undefined : `the answer is not what the table says: ${JSON.stringify(read.error.issues).slice(0, 600)}`
  }
  // An address or a method the table does not have is refused, as it should be.
  if (!names.length || c.status === 405) return
  if (rows.some((r) => code ? errorsOf(r).some((e) => e.code === code && e.status === c.status) : r.says?.[c.status])) return
  return `the table does not say it may be refused with ${c.status} ${code ?? JSON.stringify(c.doc)}`
}
for (const c of calls) {
  const what = against(c)
  if (what) wrong.push(`${c.name}: ${what}`)
}
// Every row got an answer: its example ran.
for (const name of NAMES) {
  const { example, params = {}, query = {}, body, answer } = ROUTES[name]
  const fits = (what, form, value) => {
    const r = form.safeParse(value)
    if (!r.success) wrong.push(`${name}: its example's ${what} is not what the row says: ${JSON.stringify(r.error.issues).slice(0, 400)}`)
  }
  for (const [k, form] of Object.entries(params)) fits(k, form, example.params?.[k])
  for (const [k, form] of Object.entries(query)) fits(k, form, example.query?.[k])
  if (body && !isBytes(body)) fits('body', body, example.body)
  if (!isBytes(answer)) fits('answer', answer, example.answer)
}
fail('things differ from the table (apps/api/routes)')
console.log(`api-calls: ${calls.filter((c) => !c.fresh).length} calls answer as before, and with ${calls.filter((c) => c.fresh).length} new ones as the table of ${NAMES.length} addresses says`)

function fail(what) {
  if (!wrong.length) return
  console.error(`api-calls: ${wrong.length} ${what}\n  ${wrong.join('\n  ')}`)
  process.exit(1)
}
/** Where two answers part. */
function differs(now, was, at = '') {
  if (now && was && typeof now === 'object' && typeof was === 'object')
    for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) if (!isDeepStrictEqual(sorted(now[k]), sorted(was[k]))) return differs(now[k], was[k], `${at}.${k}`)
  return `${at || 'the answer'} is ${JSON.stringify(now)?.slice(0, 200)}, was ${JSON.stringify(was)?.slice(0, 200)}`
}
function sorted(v) {
  if (Array.isArray(v)) return v.map(sorted)
  return v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v
}
