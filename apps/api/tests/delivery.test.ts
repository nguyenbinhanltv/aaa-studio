// A project that comes whole from another Studio (delivery.ts): the same on this computer's store and, in
// tests/server-store.mjs, on the server's. Who may bring one, and the yes, are in tests/hosted-deliveries.mjs.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { bytesOf, compare, DOCUMENT_LIMIT, filesOf, meant, missing, putInPlace, putInto, readContents, sinceOf, takeListed, type Answers, type Contents, type Since } from '../delivery.ts'
import { hash, objectOf, type Store } from '../db.ts'
import { DEPTH, openJson, PIECES } from '../json.ts'
import { agentWork, editor } from '../editor.ts'
import { register } from '../catalog.ts'
import { ensureNew, freeName } from '../changing.ts'
import { legacyProject } from '../packages.ts'
import { newProjectId } from '../projects.ts'
import { takeModel } from '../uploads.ts'
import { open, whole } from './kept.ts'

const glb = (doc: object) => {
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{}], ...doc })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}
const of = (name: string, more = {}) => ({ bytes: glb({ nodes: [{ name }] }), rights: { scope: 'private', author: '', source: '', licence: '' } as Contents['models'][number]['rights'], label: name, id: 'local-' + randomUUID(), ...more })
type Model = ReturnType<typeof of>
const whole_ = async function* (b: Buffer) { yield b }
const parts = async function* (b: Buffer) { for (let i = 0; i < b.length; i += 7) yield b.subarray(i, i + 7) }

/** What a Studio on another computer would send. */
function packed(models: Model[], change: (doc: any) => unknown = (d) => d, into?: Contents['into']) {
  const doc = change({
    note: 'Bến cảng', removed: ['ogre'], labels: { tacet: 'Người gác' }, cues: { parry: 0.4 }, presets: '[]', view: '?ch=tacet&f=12',
    extensions: { 'some.tool': { version: 3, data: { kept: 'as it is' } } }, // of a tool this Studio does not know
    models: models.map(({ id, label }) => ({ id, label, rev: 7 })), // its versions there: here each begins at 1
  })
  const document = Buffer.from(JSON.stringify(doc))
  const list = readContents({
    format: 1, studio: '2.0.0', name: 'Bến cảng', document: { hash: hash(document), bytes: document.length },
    models: models.map((m) => ({ id: m.id, label: m.label, hash: hash(m.bytes), bytes: m.bytes.length, rights: m.rights })), ...(into && { into }),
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
  await takeModel(s.files, newProjectId(), whole_(glb({ buffers: [null] }))) // odd, and no crash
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

// ---- Again, into a project that is there ----
const THERE = 'local-' + randomUUID()
/** A project that came once, with what changes it here, and what comes the next time. */
async function came(s: Store, models: Model[], doc?: (doc: any) => unknown) {
  const project = newProjectId(), first = packed(models, doc)
  await sendAll(s, project, first)
  await place(s, project, first.list)
  const contract = await register(s, project), now = async () => (await editor(s, contract, undefined, project)) as any
  const add = (since: Since | undefined, answers: Answers, list: Contents, ends: Parameters<typeof putInto>[4] = never) => putInto(s, { project, contents: list, by: 'Claude Code', delivery: 'd-2' }, since, answers, ends)
  return {
    project, since: sinceOf(first.list), now, add,
    async save(change: (state: any) => void) {
      const { revision, state } = await now()
      for (const old of ['cues', 'presets', 'shaders', 'prism']) delete state[old]
      change(state)
      return (await editor(s, contract, { action: 'save', base: revision, state }, project)) as any
    },
    async again(next: Model[], change?: (doc: any) => unknown, more: Partial<NonNullable<Contents['into']>> = {}) {
      const it = packed(next, change, { project, from: THERE, since: sinceOf(first.list).document, without: [], ...more })
      await sendAll(s, project, it)
      return it.list
    },
    undo: (revision: number, who: 'user' | 'agent' = 'user') => agentWork(s, contract, project, { action: 'undo', revision }, undefined, who) as Promise<any>,
    revisions: async () => Number((await s.one("select count(*) n from asset_versions where project=? and asset like '%studio%'", project)).n),
  }
}
const kinds = (told: { change: string; id: string; how: string }[]) => told.map((c) => `${c.change} ${c.id} ${c.how}`).sort()

test('again: what one side changed is taken, and nothing of the other is lost', () => on(async (s) => {
  const sword = of('Kiếm'), shield = of('Khiên'), bow = of('Cung'), staff = of('Trượng')
  const p = await came(s, [sword, shield, bow])
  // Online: a name, a level, a preset, a word of the note, and a model of its own.
  await p.save((d) => {
    d.labels.tacet = 'Người gác cổng'
    d.extensions['cue-levels'].data = { parry: 0.4, dash: 1.5 }
    d.extensions['vfx.placed'] = { version: 1, data: JSON.stringify({ aa: { effect: 'fire', item: 'tacet' } }) }
    d.models = d.models.map((m: any) => (m.id === bow.id ? { ...m, label: 'Cung dài' } : m))
  })
  // On the computer: the note, another level, a new file for the sword, the shield is gone, a staff is new, a tool's data.
  const sharper = { ...sword, bytes: glb({ nodes: [{ name: 'Kiếm bén' }] }) }
  const list = await p.again([sharper, bow, staff], (d) => ({ ...d, note: 'Bến cảng đêm', cues: { parry: 0.4, clang: 0.2 }, extensions: { ...d.extensions, 'some.tool': { version: 3, data: { kept: 'another' } } } }))
  const it = await compare(s, p.project, list, p.since)
  assert.deepEqual([it.asks, it.before], [[], true])
  assert.deepEqual(kinds(it.changes), [`level clang added`, `model ${shield.id} removed`, `model ${staff.id} added`, `model ${sword.id} changed`, 'note note changed', 'part some.tool changed'].sort())
  assert.equal(await p.revisions(), 2, 'to compare writes nothing')

  const revision = await p.add(p.since, {}, list), { state, ...now } = await p.now()
  assert.deepEqual([now.revision, revision, await p.revisions()], [3, 3, 3], 'one revision')
  assert.deepEqual([state.note, state.labels, state.cues], ['Bến cảng đêm', { tacet: 'Người gác cổng' }, { parry: 0.4, dash: 1.5, clang: 0.2 }])
  assert.deepEqual(state.models.map((m: any) => [m.id, m.label, m.rev]), [[sword.id, 'Kiếm', 2], [bow.id, 'Cung dài', 1], [staff.id, 'Trượng', 1]])
  assert.equal(now.modelHashes[sword.id], hash(sharper.bytes))
  assert.deepEqual([JSON.parse(state.extensions['vfx.placed'].data), state.extensions['some.tool'].data], [{ aa: { effect: 'fire', item: 'tacet' } }, { kept: 'another' }])
  // The same once more: there is nothing to write.
  const next = sinceOf(list), same = await p.again([sharper, bow, staff], (d) => ({ ...d, note: 'Bến cảng đêm', cues: { parry: 0.4, clang: 0.2 }, extensions: { ...d.extensions, 'some.tool': { version: 3, data: { kept: 'another' } } } }), { since: next.document })
  assert.deepEqual((await compare(s, p.project, same, next)).changes, [])
  assert.deepEqual([await p.add(next, {}, same), await p.revisions()], [3, 3])

  // One Undo takes it back, but what somebody changed since stays.
  await p.save((d) => { d.note = 'Bến cảng đêm mưa' })
  const back = await p.undo(revision)
  assert.deepEqual(back.left.map((c: any) => c.change), ['note'])
  const was = await p.now()
  assert.deepEqual([was.state.note, was.state.cues, was.state.extensions['some.tool'].data], ['Bến cảng đêm mưa', { parry: 0.4, dash: 1.5 }, { kept: 'as it is' }])
  assert.deepEqual(was.state.models.map((m: any) => [m.id, m.label, m.rev]).sort(), [[sword.id, 'Kiếm', 1], [shield.id, 'Khiên', 1], [bow.id, 'Cung dài', 1]].sort())
}))

test('again: what both changed waits for an answer, and an answer counts only for what it was given to', () => on(async (s) => {
  const sword = of('Kiếm'), p = await came(s, [sword])
  await p.save((d) => { d.note = 'online'; d.extensions['cue-levels'].data = { parry: 0.9 }; d.models[0].label = 'Kiếm online'; d.labels = {} })
  const list = await p.again([{ ...sword, label: 'Kiếm ở nhà', bytes: glb({ nodes: [{ name: 'mới' }] }) }], (d) => ({ ...d, note: 'ở nhà', cues: { parry: 0.1 }, labels: { tacet: 'Khác' }, removed: [] }))
  const it = await compare(s, p.project, list, p.since)
  assert.deepEqual(it.asks.map((a) => a.field).sort(), ['extensions.cue-levels.parry', 'labels.tacet', 'models.' + sword.id, 'note'])
  const level = it.asks.find((a) => a.here.change === 'level')!
  assert.deepEqual([level.here.from, level.here.to, level.there.to], [0.4, 0.1, 0.9])
  assert.equal(it.asks.find((a) => a.here.change === 'asset-name')!.there.how, 'removed')
  // Its file is another only on the computer, so that is settled; the name of it, the note, the level and the label are not.
  assert.deepEqual(kinds(it.changes), ['asset ogre added', `model ${sword.id} changed`], 'what is asked is not told as if it were settled')
  // To choose between two notes the person reads them, not what differs from a third; of long ones, the place.
  const notes = async (here: string, there: string) => {
    await p.save((d) => { d.note = there })
    const { asks } = await compare(s, p.project, await p.again([sword], (d) => ({ ...d, note: here })), p.since), ask = asks.find((a) => a.field === 'note')!
    return [ask.here.to, ask.there.to]
  }
  assert.deepEqual(await notes('ở nhà', 'online'), ['ở nhà', 'online'])
  assert.deepEqual(await notes('', 'online'), [undefined, 'online'])
  const [before, after] = ['trước', 'sau'].map((w) => Array.from({ length: 60 }, (_, i) => w + i).join(' '))
  assert.deepEqual(await notes(`${before} Đêm mưa. ${after}`, `${before} ${after}`), ['… Đêm mưa. sau0 …', '… sau0 …'])
  const all = (keep: 'here' | 'there'): Answers => Object.fromEntries(it.asks.map((a) => [a.field, { keep, of: a.of }]))
  await assert.rejects(p.add(p.since, {}, list), code('DELIVERY_ASKS'))
  const { note, ...most } = all('here')
  await assert.rejects(p.add(p.since, most, list), code('DELIVERY_ASKS'))
  await assert.rejects(p.add(p.since, { ...most, note: { keep: 'here', of: hash('other') } }, list), code('DELIVERY_ASKS'))
  // Something is changed online after the yes: what is new and only there stays, a clash is asked anew.
  await p.save((d) => { d.note = 'online, and later'; d.removed = ['ogre', 'wolf'] })
  await assert.rejects(p.add(p.since, all('here'), list), code('DELIVERY_ASKS'))
  const now = await compare(s, p.project, list, p.since, all('here'))
  assert.deepEqual(now.asks.map((a) => [a.field, a.there.to]), [['note', 'online, and later']])
  assert.equal(await p.revisions(), 6, 'nothing was written')
  await p.add(p.since, { ...all('here'), note: { keep: 'there', of: now.asks[0].of } }, list)
  const { state } = await p.now()
  assert.deepEqual([state.note, state.cues, state.labels, state.removed], ['online, and later', { parry: 0.1 }, { tacet: 'Khác' }, ['wolf']])
  assert.deepEqual(state.models.map((m: any) => [m.label, m.rev]), [['Kiếm ở nhà', 2]])
}))

test('again: a model that stays there, one with other rights, one gone back to, and one deleted on both sides', () => on(async (s) => {
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((n) => of(n)), p = await came(s, [a, b, c, d])
  const free = { scope: 'redistributable' as const, author: 'Lan', source: '', licence: 'CC0' }
  await p.save((x) => { x.models = x.models.filter((m: any) => m.id !== d.id) })
  // A is not said to be deleted: the person left it out. B may be shared now. C and D are deleted there.
  const list = await p.again([{ ...b, rights: free }], undefined, { without: [a.id] })
  const it = await compare(s, p.project, list, p.since)
  assert.deepEqual([kinds(it.changes), it.asks], [[`model ${b.id} changed`, `model ${c.id} removed`].sort(), []])
  await p.add(p.since, {}, list)
  let now = await p.now()
  assert.deepEqual(now.state.models.map((m: any) => [m.id, m.rev]), [[a.id, 1], [b.id, 2]])
  assert.deepEqual([now.modelRights[b.id].scope, now.modelHashes[b.id]], ['redistributable', hash(b.bytes)])
  // Back to what B was: the version is here, and is not kept twice. C comes back too.
  const next = sinceOf(list), back = await p.again([a, b, c], undefined, { since: next.document })
  await p.add(next, {}, back)
  now = await p.now()
  assert.deepEqual(now.state.models.map((m: any) => [m.id, m.rev]).sort(), [[a.id, 1], [b.id, 1], [c.id, 1]].sort())
}))

test('again: the first time into a project with things of its own, and together no more than a project holds', () => on(async (s) => {
  const a = of('A'), p = await came(s, [a], (d) => ({ ...d, cues: { parry: 0.4, dash: 1 } }))
  const b = of('B'), list = await p.again([b], (d) => ({ ...d, note: 'Khác', cues: { parry: 0.7, clang: 1 }, labels: {}, removed: [] }), { since: undefined })
  const it = await compare(s, p.project, list, undefined)
  assert.equal(it.before, false)
  assert.deepEqual(it.asks.map((x) => x.field).sort(), ['extensions.cue-levels.parry', 'note'])
  assert.deepEqual(kinds(it.changes).filter((k) => !/^(note|level parry)/.test(k)), ['level clang added', `model ${b.id} added`].sort(), 'what is there and not here is not lost')
  const many = await p.again(Array.from({ length: 100 }, (_, i) => ({ ...b, id: 'local-' + randomUUID(), label: 'M' + i })), undefined, { since: undefined })
  await assert.rejects(compare(s, p.project, many, undefined), code('DELIVERY_LIMIT'))
  await assert.rejects(p.add(undefined, {}, many), code('DELIVERY_LIMIT'))

  // Which project goes where: one that came with the Studio only into itself.
  const demo = legacyProject()!, into = (project: string, from: string) => ({ ...list, into: { project, from, without: [] } })
  meant(into(p.project, THERE), p.project)
  meant(into(demo, demo), demo)
  meant(packed([]).list, undefined)
  for (const [project, from, to] of [[demo, THERE, demo], [p.project, demo, p.project], [p.project, THERE, newProjectId()], [p.project, THERE, undefined]] as const) assert.throws(() => meant(into(project, from), to), code('DELIVERY_ELSEWHERE'))
  assert.throws(() => meant(packed([]).list, p.project), code('DELIVERY_ELSEWHERE'))
}))
