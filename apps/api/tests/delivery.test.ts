// A project that comes whole from another Studio (delivery.ts): the same on this computer's store and, in
// tests/server-store.mjs, on the server's. Who may bring one, and the yes, are in tests/hosted-deliveries.mjs.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { bytesOf, DOCUMENT_LIMIT, filesOf, missing, putInPlace, readContents, takeListed, type Contents } from '../delivery.ts'
import { hash, objectOf, type Store } from '../db.ts'
import { DEPTH, openJson, PIECES } from '../json.ts'
import { editor } from '../editor.ts'
import { register } from '../catalog.ts'
import { ensureNew, freeName } from '../changing.ts'
import { newProjectId } from '../projects.ts'
import { takeModel } from '../uploads.ts'
import { open, whole } from './kept.ts'

const glb = (doc: object) => {
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{}], ...doc })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}
const of = (name: string, more = {}) => ({ bytes: glb({ nodes: [{ name }] }), rights: { scope: 'private' as const, author: '', source: '', licence: '' }, label: name, id: 'local-' + randomUUID(), ...more })
type Model = ReturnType<typeof of>
const whole_ = async function* (b: Buffer) { yield b }
const parts = async function* (b: Buffer) { for (let i = 0; i < b.length; i += 7) yield b.subarray(i, i + 7) }

/** What a Studio on another computer would send. */
function packed(models: Model[], change: (doc: any) => unknown = (d) => d) {
  const doc = change({
    note: 'Bến cảng', removed: ['ogre'], labels: { tacet: 'Người gác' }, cues: { parry: 0.4 }, presets: '[]', view: '?ch=tacet&f=12',
    extensions: { 'some.tool': { version: 3, data: { kept: 'as it is' } } }, // of a tool this Studio does not know
    models: models.map(({ id, label }) => ({ id, label, rev: 7 })), // its versions there: here each begins at 1
  })
  const document = Buffer.from(JSON.stringify(doc))
  const list = readContents({
    format: 1, studio: '2.0.0', name: 'Bến cảng', document: { hash: hash(document), bytes: document.length },
    models: models.map((m) => ({ id: m.id, label: m.label, hash: hash(m.bytes), bytes: m.bytes.length, rights: m.rights })),
  })
  return { list, document, files: new Map([[hash(document), document], ...models.map((m) => [hash(m.bytes), m.bytes] as const)]) }
}
const never = { before: async () => undefined, after: async () => {} }
const place = (s: Store, project: string, contents: Contents, ends: Parameters<typeof putInPlace>[2] = never, name = 'Bến cảng') => putInPlace(s, { project, name, contents, by: 'Claude Code', delivery: 'd-1' }, ends)
async function sendAll(s: Store, project: string, { list, files }: ReturnType<typeof packed>) {
  for (const [h, b] of files) await takeListed(s.files, project, list, h, parts(b), String(b.length))
}
async function on(work: (s: Store) => Promise<void>) {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-delivery-'))
  const s = await open(dir.path)
  try {
    await work(s)
    await whole(s)
  } finally {
    await s.close()
  }
}
const why = (e: Error) => (e.name === 'ZodError' ? e.name : e.message)
const code = (c: string) => (e: Error) => (assert.equal(why(e), c), true)

test('three models and the document arrive, and are what was sent', () => on(async (s) => {
  const shared = { scope: 'redistributable' as const, author: 'Lan', source: 'https://example.com', licence: 'CC BY' }
  const twin = of('Kiếm'), it = packed([twin, of('Áo choàng', { rights: shared }), { ...of('Kiếm đôi'), bytes: twin.bytes }]), project = newProjectId()
  assert.equal(it.files.size, 3) // two models are one file
  assert.equal(bytesOf(it.list), [...it.files.values()].reduce((n, b) => n + b.length, 0))
  assert.deepEqual(new Set(await missing(s.files, project, it.list)), new Set(it.files.keys()))
  await sendAll(s, project, it)
  assert.deepEqual(await missing(s.files, project, it.list), [])
  assert.equal(await s.get('select 1 from projects where id=?', project), undefined, 'nothing is there before all of it is')
  const revision = await place(s, project, it.list)

  const now = await editor(s, await register(s, project), undefined, project) as any
  assert.equal(now.revision, revision)
  assert.deepEqual(now.state.models.map((m: any) => [m.id, m.label, m.rev]), it.list.models.map((m) => [m.id, m.label, 1]))
  assert.deepEqual([now.state.note, now.state.labels, now.state.removed, now.state.cues, now.state.view], ['Bến cảng', { tacet: 'Người gác' }, ['ogre'], { parry: 0.4 }, ''])
  assert.deepEqual(now.state.extensions['some.tool'], { version: 3, data: { kept: 'as it is' } })
  for (const [i, m] of it.list.models.entries()) {
    const file = await s.one('select f.hash,v.metadata from version_files f join asset_versions v using(project,asset,rev) where project=? and asset=? and rev=1', project, m.id)
    assert.equal(file.hash, m.hash)
    assert.deepEqual(await s.files.get(objectOf(project, m.hash)), it.files.get(it.list.models[i].hash))
  }
  const said = await s.one("select metadata from asset_versions where project=? and asset like '%studio%' order by rev desc limit 1", project)
  assert.partialDeepStrictEqual(typeof said.metadata === 'string' ? JSON.parse(said.metadata as string) : said.metadata, { action: 'deliver', by: 'Claude Code', delivery: 'd-1' })
  await assert.rejects(ensureNew(s, ' bến cảng '), code('NAME_TAKEN'))
  await ensureNew(s, 'Bến khác')
  // Who made each, and what it may be used for, came along with it.
  const kept = await s.all("select asset,scope,proof from rights where project=? and asset like 'local-%'", project)
  assert.deepEqual(kept.map((r) => [r.asset, r.scope, r.proof]).sort(), it.list.models.map((m) => [m.id, m.rights.scope, m.rights.scope === 'private' ? 'Local workspace only' : 'CC BY; Lan; https://example.com']).sort())
  assert.deepEqual(it.list.models.map((m) => now.modelRights[m.id]), it.list.models.map((m) => ({ ...m.rights, forbids: false })))
  // Another one by that name gets a number, however long the name is.
  assert.deepEqual([await freeName(s, 'Bến khác'), await freeName(s, 'BẾN cảng ')], ['Bến khác', 'BẾN cảng  2'])
  for (const name of ['Bến cảng 2', 'x'.repeat(80), 'x'.repeat(74) + '😀xxxx']) {
    const more = packed([]), id = newProjectId()
    await sendAll(s, id, more)
    await place(s, id, more.list, never, name)
  }
  assert.equal(await freeName(s, 'Bến cảng'), 'Bến cảng 3')
  assert.equal(await freeName(s, 'x'.repeat(80)), 'x'.repeat(75) + ' 2')
  assert.equal(await freeName(s, 'x'.repeat(74) + '😀xxxx'), 'x'.repeat(74) + ' 2') // no half of a character
}))

test('all of it or nothing: a failure at the end leaves no project, and the same again makes it once', () => on(async (s) => {
  const it = packed([of('Khiên')]), project = newProjectId()
  await sendAll(s, project, it)
  await assert.rejects(place(s, project, it.list, { ...never, after: async () => { throw Error('the lines are cut') } }), /the lines are cut/)
  for (const t of ['projects', 'asset_versions', 'version_files', 'blobs']) assert.equal(await s.get(`select 1 from ${t} where ${t === 'projects' ? 'id' : 'project'}=?`, project), undefined, t)
  assert.equal(await place(s, project, it.list, { ...never, before: async () => 41 }), 41) // it was done before: its answer
  assert.equal(await s.get('select 1 from projects where id=?', project), undefined)
  await place(s, project, it.list)
  await assert.rejects(place(s, project, it.list), code('PROJECT_CONFLICT'))
  // A file that is not there: no row says that it is.
  const there = newProjectId(), half = packed([of('Khiên hai')])
  await takeListed(s.files, there, half.list, half.list.document.hash, parts(half.document))
  await assert.rejects(place(s, there, half.list), code('MISSING_ARTIFACT'))
  for (const t of ['projects', 'asset_versions', 'version_files', 'blobs']) assert.equal(await s.get(`select 1 from ${t} where ${t === 'projects' ? 'id' : 'project'}=?`, there), undefined, t)
}))

test('a file is what the list says of it, or it is not kept', () => on(async (s) => {
  const good = of('Giáo'), it = packed([good]), project = newProjectId(), h = hash(good.bytes)
  const other = Buffer.from(good.bytes); other[other.length - 3] ^= 1
  const send = (b: Buffer, length: string | undefined = String(b.length), as = h) => takeListed(s.files, project, it.list, as, parts(b), length)
  await assert.rejects(send(other), code('DELIVERY_FILE'))
  await assert.rejects(send(good.bytes.subarray(0, -1)), code('DELIVERY_FILE'))
  await assert.rejects(send(good.bytes.subarray(0, -1), String(good.bytes.length)), code('DELIVERY_FILE')) // it broke off
  await assert.rejects(send(Buffer.concat([good.bytes, Buffer.alloc(1)]), String(good.bytes.length)), code('DELIVERY_FILE'))
  await assert.rejects(send(good.bytes, undefined, hash('another')), code('DELIVERY_UNLISTED'))
  assert.deepEqual(await s.files.list('projects/' + project), [])

  // What is no model, or may not be passed on, whatever the list says of it.
  const text = Buffer.from('no model at all'), closed = glb({ extensions: { VRMC_vrm: { meta: { authors: ['Mai'], licenseUrl: 'https://vrm.dev/licenses/1.0/' } } } })
  const free = { scope: 'redistributable' as const, author: 'Mai', source: '', licence: 'CC0' }
  for (const [bytes, rights, says] of [[text, good.rights, 'INVALID_GLB'], [closed, free, 'RIGHTS_FORBIDDEN']] as const) {
    const bad = packed([of('Mẫu', { bytes, rights })])
    await assert.rejects(takeListed(s.files, project, bad.list, hash(bytes), parts(bytes), String(bytes.length)), code(says))
  }
}))

test('the document names the models of the list, and is one this Studio can read', () => on(async (s) => {
  const send = (it: ReturnType<typeof packed>, project = newProjectId()) => takeListed(s.files, project, it.list, it.list.document.hash, parts(it.document), String(it.document.length))
  const m = of('Cung')
  await assert.rejects(send(packed([m], (d) => ({ ...d, models: [] }))), code('DELIVERY_MISMATCH'))
  await assert.rejects(send(packed([m], (d) => ({ ...d, models: [{ ...d.models[0], label: 'Tên khác' }] }))), code('DELIVERY_MISMATCH'))
  await assert.rejects(send(packed([m], (d) => ({ ...d, models: [...d.models, { ...d.models[0], id: 'local-' + randomUUID() }] }))), code('DELIVERY_MISMATCH'))
  await assert.rejects(send(packed([m], (d) => ({ ...d, weather: 'rain' }))), code('DELIVERY_NEWER'))
  await assert.rejects(send(packed([m], () => 'words')), code('DELIVERY_NEWER'))
  await send(packed([m]))
}))

test('what would fill the memory is refused before it is opened', () => on(async (s) => {
  const project = newProjectId(), many = (n: number) => Array(n).fill({})
  const text = (v: unknown) => Buffer.from(JSON.stringify(v))
  assert.deepEqual(openJson(text({ a: ['{[,"\\', 1, { b: null }] })), { a: ['{[,"\\', 1, { b: null }] })
  assert.equal((openJson(text(many(PIECES - 1))) as unknown[]).length, PIECES - 1)
  assert.throws(() => openJson(text(many(PIECES))), /^Error: JSON_LIMIT$/)
  assert.throws(() => openJson(Buffer.from('[' + '1,'.repeat(4_000_001) + '1]')), /^Error: JSON_LIMIT$/)
  const nested = (n: number) => Buffer.from('['.repeat(n) + ']'.repeat(n))
  openJson(nested(DEPTH))
  assert.throws(() => openJson(nested(DEPTH + 1)), /^Error: JSON_LIMIT$/)
  for (const broken of ['', '{', '"', '"\\', ']]]', '{"a":}']) assert.throws(() => openJson(Buffer.from(broken)), SyntaxError)
  // On every way in: a model somebody adds, a model and the document of a delivery.
  for (const bomb of [glb({ extras: many(PIECES) }), glb({ extras: JSON.parse(nested(DEPTH).toString()) })]) {
    await assert.rejects(takeModel(s.files, project, whole_(bomb)), code('JSON_LIMIT'))
    const it = packed([of('Mẫu', { bytes: bomb })])
    await assert.rejects(takeListed(s.files, project, it.list, hash(bomb), whole_(bomb)), code('JSON_LIMIT'))
  }
  await assert.rejects(takeModel(s.files, project, whole_(glb({ extras: 'x'.repeat(16e6) }))), code('JSON_LIMIT'))
  await assert.rejects(takeModel(s.files, project, whole_(glb({ buffers: [null], scenes: 1 }))), code('INVALID_GLB'))
  const wide = packed([], (d) => ({ ...d, extensions: Object.fromEntries(Array.from({ length: 4 }, (_, i) => ['t' + i, { version: 1, data: many(160_000) }])) }))
  await assert.rejects(takeListed(s.files, project, wide.list, hash(wide.document), whole_(wide.document)), code('JSON_LIMIT'))
  assert.deepEqual(await s.files.list('projects/' + project), [])
}))

test('the list has a form of its own', () => {
  const m = of('Rìu'), { list } = packed([m]), one = list.models[0]
  const no = (input: unknown, says = 'ZodError') => assert.throws(() => readContents(input), (e: Error) => why(e) === says, JSON.stringify(input)?.slice(0, 90))
  no({ ...list, format: 2 }, 'DELIVERY_NEWER')
  for (const bad of [null, [], 'x', {}, { ...list, path: '../x' }, { ...list, name: '' }, { ...list, name: 'x'.repeat(81) }]) no(bad)
  for (const bad of [{ id: 'hiyuki' }, { id: '../x' }, { hash: 'x' }, { bytes: 0 }, { bytes: 1.5 }, { bytes: 1e12 }, { label: '' }, { file: 'x' }, { rights: { ...one.rights, scope: 'public' } }]) no({ ...list, models: [{ ...one, ...bad }] })
  no({ ...list, document: { ...list.document, bytes: DOCUMENT_LIMIT + 1 } })
  // What the store would refuse in the end is refused before anybody is asked.
  const free = { scope: 'redistributable', author: 'Mai', source: '', licence: 'CC0' }
  readContents({ ...list, models: [{ ...one, rights: free }] })
  for (const less of [{ author: '' }, { licence: ' ' }, { author: 'Ma\0i' }]) no({ ...list, models: [{ ...one, rights: { ...free, ...less } }] })
  no({ ...list, models: [{ ...one, label: 'R\0u' }] })
  no({ ...list, models: [one, one] })
  no({ ...list, models: [one, { ...one, id: 'local-' + randomUUID(), bytes: one.bytes + 1 }] }) // one file of two sizes
  no({ ...list, models: Array.from({ length: 101 }, () => ({ ...one, id: 'local-' + randomUUID() })) })
  assert.equal(filesOf(readContents({ ...list, models: Array.from({ length: 100 }, () => ({ ...one, id: 'local-' + randomUUID() })) })).size, 2)
})
