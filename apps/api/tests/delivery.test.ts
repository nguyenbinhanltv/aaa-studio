// A project that comes whole from another Studio (delivery.ts): the same on this computer's store and, in
// tests/server-store.mjs, on the server's. Who may bring one, and the yes, are in tests/hosted-deliveries.mjs.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { bytesOf, compare as compareAt, DOCUMENT_LIMIT, filesOf, meant, missing, putInPlace, putInto, readContents, sinceOf, takeListed, type Answers, type Contents, type Since } from '../delivery.ts'
import { MAPS } from '../../../packages/project-api/join.ts'
import { DELIVERY_MAPS, withoutFiles } from '../motions.ts'
import { hash, objectOf, type Store } from '../db.ts'
import { asksOf, changesOf } from '../joining.ts'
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
const parts = async function* (b: Buffer, n = Math.max(7, b.length >> 10)) { for (let i = 0; i < b.length; i += n) yield b.subarray(i, i + n) }

/** What a Studio on another computer would send. */
function packed(models: Model[], change: (doc: any) => unknown = (d) => d, into?: Contents['into']) {
  const doc = change({
    note: 'Bến cảng', removed: ['ogre'], labels: { crane: 'Người gác' }, cues: { parry: 0.4 }, presets: '[]', view: '?ch=crane&f=12',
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
  assert.deepEqual(new Set(await missing(s, project, it.list)), new Set(it.files.keys()))
  await sendAll(s, project, it)
  assert.deepEqual(await missing(s, project, it.list), [])
  assert.equal(await s.get('select 1 from projects where id=?', project), undefined, 'nothing is there before all of it is')
  const revision = await place(s, project, it.list)

  const now = await editor(s, await register(s, project), undefined, project) as any
  assert.equal(now.revision, revision)
  assert.deepEqual(now.state.models.map((m: any) => [m.id, m.label, m.rev]), it.list.models.map((m) => [m.id, m.label, 1]))
  assert.deepEqual([now.state.note, now.state.labels, now.state.removed, now.state.cues, now.state.view], ['Bến cảng', { crane: 'Người gác' }, ['ogre'], { parry: 0.4 }, ''])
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

test('project-only parts stay out of transfers, including empty or hand-written maps', () => on(async (s) => {
  assert.ok(MAPS.has('motion.team'), 'team members still join entries in their working document')
  assert.deepEqual([...DELIVERY_MAPS], [...MAPS].filter((id) => id !== 'motion.team'))
  for (const id of ['motion.team', 'motion.layers', 'shader.actors']) {
    for (const data of ['', '{"x":{"n":1}}']) {
      const extensions = { [id]: { version: 1, data } }
      assert.deepEqual(withoutFiles(extensions), {})
      const incoming = packed([], (d) => ({ ...d, extensions }))
      await assert.rejects(sendAll(s, newProjectId(), incoming), code('DELIVERY_MISMATCH'))
    }
  }
}))

test('the list has a form of its own', () => {
  const m = of('Rìu'), { list } = packed([m]), one = list.models[0]
  const no = (input: unknown, says = 'ZodError') => assert.throws(() => readContents(input), (e: Error) => why(e) === says, JSON.stringify(input)?.slice(0, 90))
  no({ ...list, format: 3 }, 'DELIVERY_NEWER')
  no({ ...list, format: 2 }) // the second form is for characters and notes
  for (const bad of [null, [], 'x', {}, { ...list, path: '../x' }, { ...list, name: '' }, { ...list, name: 'x'.repeat(81) }]) no(bad)
  for (const bad of [{ id: 'keeper' }, { id: '../x' }, { hash: 'x' }, { bytes: 0 }, { bytes: 1.5 }, { bytes: 1e12 }, { label: '' }, { file: 'x' }, { rights: { ...one.rights, scope: 'public' } }]) no({ ...list, models: [{ ...one, ...bad }] })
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
/** What the page would say. */
const compare = async (...a: Parameters<typeof compareAt>) => (await compareAt(...a)).it
/** A project that came once, with what changes it here, and what comes the next time. */
async function came(s: Store, models: Model[], doc?: (doc: any) => unknown) {
  const project = newProjectId(), first = packed(models, doc)
  await sendAll(s, project, first)
  await place(s, project, first.list)
  const contract = await register(s, project), now = async () => (await editor(s, contract, undefined, project)) as any
  /** `at`: the revision the page was compared with, when that is not the newest. */
  const add = async (since: Since | undefined, keep: Answers, list: Contents, { at, before, ends = never }: { at?: number; before?: boolean; ends?: Parameters<typeof putInto>[4] } = {}) =>
    putInto(s, { project, contents: list, by: 'Claude Code', delivery: 'd-2' }, since, { keep, at: at ?? (await now()).revision, before: before ?? !!since, takes: list.characters ? (await compareAt(s, project, list, since)).it.takes : '' }, ends)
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
    d.labels.crane = 'Người gác cổng'
    d.extensions['cue-levels'].data = { parry: 0.4, dash: 1.5 }
    d.extensions['vfx.placed'] = { version: 1, data: JSON.stringify({ aa: { effect: 'fire', item: 'crane' } }) }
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
  assert.deepEqual([state.note, state.labels, state.cues], ['Bến cảng đêm', { crane: 'Người gác cổng' }, { parry: 0.4, dash: 1.5, clang: 0.2 }])
  assert.deepEqual(state.models.map((m: any) => [m.id, m.label, m.rev]), [[sword.id, 'Kiếm', 2], [bow.id, 'Cung dài', 1], [staff.id, 'Trượng', 1]])
  assert.equal(now.modelHashes[sword.id], hash(sharper.bytes))
  assert.deepEqual([JSON.parse(state.extensions['vfx.placed'].data), state.extensions['some.tool'].data], [{ aa: { effect: 'fire', item: 'crane' } }, { kept: 'another' }])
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
  const list = await p.again([{ ...sword, label: 'Kiếm ở nhà', bytes: glb({ nodes: [{ name: 'mới' }] }) }], (d) => ({ ...d, note: 'ở nhà', cues: { parry: 0.1 }, labels: { crane: 'Khác' }, removed: [] }))
  const it = await compare(s, p.project, list, p.since)
  assert.deepEqual(it.asks.map((a) => a.field).sort(), ['entry cue-levels parry', 'label crane', 'model-label ' + sword.id, 'note'])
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
  assert.deepEqual([state.note, state.cues, state.labels, state.removed], ['online, and later', { parry: 0.1 }, { crane: 'Khác' }, ['wolf']])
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
  assert.deepEqual(it.asks.map((x) => x.field).sort(), ['entry cue-levels parry', 'note'])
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

const placed = (all: object) => ({ 'vfx.placed': { version: 1, data: JSON.stringify(all) } })
test('again: the motions given to the characters come one by one, and one that plays a file here stays here', () => on(async (s) => {
  const given = (all: object) => ({ 'motion.given': { version: 1, data: JSON.stringify(all) } }), row = (more: object) => ({ item: 'crane', order: 1000, ...more })
  const wave = row({ motion: 'wave-1' }), file = row({ file: 'm_0123456789', name: 'Dance' }), nod = row({ text: { v: 1 }, name: 'A nod' }), sword = row({ set: 'one-handed-sword-1' })
  const p = await came(s, [], (d) => ({ ...d, extensions: given({ 'crane wave-1': wave }) })), now = async () => JSON.parse((await p.now()).state.extensions['motion.given'].data)
  // What was sent never held the row with the file (packing.ts), so it is nothing that was deleted there.
  await p.save((d) => { Object.assign(d.extensions, given({ 'crane wave-1': wave, 'crane m_0123456789': file })) })
  const list = await p.again([], (d) => ({ ...d, extensions: given({ 'crane own-0a1b2c3d': nod, 'crane one-handed-sword-1': sword, crane: { item: 'crane', arms: 2 } }) })), it = await compare(s, p.project, list, p.since)
  assert.deepEqual([kinds(it.changes), it.asks, kinds(it.stays)], [['given crane added', 'given crane one-handed-sword-1 added', 'given crane own-0a1b2c3d added', 'given crane wave-1 removed'], [], ['given crane m_0123456789 added']])
  const [name] = it.changes.filter((c) => c.id === 'crane own-0a1b2c3d').map((c) => c.name)
  assert.equal(name, 'A nod')
  const said = (lang: 'en' | 'vi', words: string) => assert.ok(changesOf(lang, it, true, 'online').html.replace(/<[^>]*>/g, '').includes(words), words)
  for (const words of ['Motion A nod of', 'Motion Wave of', 'Motion One-handed sword of', 'How far the arms of']) said('en', words)
  for (const words of ['Động tác A nod của', 'Động tác Wave của', 'Động tác One-handed sword của', 'Khoảng cách từ tay tới thân của']) said('vi', words)
  const revision = await p.add(p.since, {}, list)
  assert.deepEqual(await now(), { 'crane own-0a1b2c3d': nod, 'crane one-handed-sword-1': sword, crane: { item: 'crane', arms: 2 }, 'crane m_0123456789': file })
  assert.deepEqual((await p.undo(revision)).left, [])
  assert.deepEqual(await now(), { 'crane wave-1': wave, 'crane m_0123456789': file })

  // The same motion changed on both sides is a question, in words of both languages.
  const next = sinceOf(list, p.since), other = (name: string) => given({ 'crane own-0a1b2c3d': { ...nod, name } })
  await p.save((d) => { Object.assign(d.extensions, other('Yes')) })
  const again = await p.again([], (d) => ({ ...d, extensions: other('No') }), { since: next.document }), { asks, ...rest } = await compare(s, p.project, again, next)
  assert.deepEqual(asks.map((a) => a.field), ['entry motion.given crane own-0a1b2c3d'])
  for (const [lang, word] of [['en', 'Motion'], ['vi', 'Động tác']] as const) assert.match(asksOf(lang, { ...rest, asks }, 'online').html, new RegExp(word + ' '))
  await p.add(next, { [asks[0].field]: { keep: 'here', of: asks[0].of } }, again)
  assert.deepEqual((await now())['crane own-0a1b2c3d'].name, 'No')
}))

test('again: whatever stands in a document can be told, and taken back', () => on(async (s) => {
  const p = await came(s, []), odd = { html: '<b>x</b>' }
  await p.save((d) => { d.extensions['vfx.placed'] = { version: 1, data: JSON.stringify({ gone: null, was: { effect: 'fire', item: 'crane', clip: odd, frame: 1.5 } }) } })
  const list = await p.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...placed({ aa: null, bb: 7, cc: { effect: odd, item: 'crane' }, dd: { effect: 'fire', item: 'crane', clip: 'H1', frame: 'soon' }, ['__proto__x']: [] }) } }))
  const it = await compare(s, p.project, list, p.since), effect = it.changes.filter((c) => c.change === 'placed-effect')
  assert.deepEqual(kinds(effect), ['placed-effect __proto__x added', 'placed-effect aa added', 'placed-effect bb added', 'placed-effect cc added', 'placed-effect dd added'])
  assert.deepEqual(effect.flatMap((c) => (c.where ? [[c.id, c.where.effect, c.where.item, c.where.clip, c.where.frame]] : [])), [['dd', 'fire', 'crane', 'H1', undefined]])
  assert.ok(!JSON.stringify(it).includes('<b>'), 'only words are told')
  const revision = await p.add(p.since, {}, list), before = (await p.now()).state.extensions['vfx.placed'].data
  assert.equal(Object.keys(JSON.parse(before)).length, 7)
  assert.deepEqual((await p.undo(revision)).left, [])
  assert.deepEqual(Object.keys(JSON.parse((await p.now()).state.extensions['vfx.placed'].data)).sort(), ['gone', 'was'])
}))

test('again: the sounds placed on clips come one by one, as the effects do', () => on(async (s) => {
  const heard = (all: object) => ({ 'sfx.placed': { version: 1, data: JSON.stringify(all) } }), sound = (frame: number, more: object = {}) => ({ sound: 'slot:swing', item: 'keeper', clip: 'HBR_H1', frame, level: 1, ...more })
  const p = await came(s, []), now = async () => JSON.parse((await p.now()).state.extensions['sfx.placed'].data)
  await p.save((d) => { Object.assign(d.extensions, heard({ here: sound(3), odd: null })) })
  const list = await p.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...heard({ there: sound(12), odd2: { sound: 7 } }) } }))
  const it = await compare(s, p.project, list, p.since), [added] = it.changes.filter((c) => c.id === 'there')
  assert.deepEqual([kinds(it.changes), it.asks], [['placed-sound odd2 added', 'placed-sound there added'], []])
  assert.deepEqual([added.name, added.where], ['slot:swing', { sound: 'slot:swing', item: 'keeper', clip: 'HBR_H1', frame: 12 }])
  await p.add(p.since, {}, list)
  assert.deepEqual(Object.keys(await now()).sort(), ['here', 'odd', 'odd2', 'there'])
  // Moved on both sides: one question, and the answer that stands.
  const next = sinceOf(list, p.since)
  await p.save((d) => { Object.assign(d.extensions, heard({ here: sound(3), there: sound(20) })) })
  const again = await p.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...heard({ there: sound(30, { level: 0.5 }) }) } }), { since: next.document }), { asks } = await compare(s, p.project, again, next)
  assert.deepEqual(asks.map((a) => a.field), ['entry sfx.placed there'])
  await p.add(next, { 'entry sfx.placed there': { keep: 'here', of: asks[0].of } }, again)
  assert.deepEqual(await now(), { here: sound(3), there: sound(30, { level: 0.5 }) }, 'as it is on the computer it came from')
}))

test('again: each delivered map can be asked about entry by entry, in words', () => on(async (s) => {
  const at = (n: number) => Object.fromEntries([...DELIVERY_MAPS].map((id) => [id, { version: 1, data: id === 'cue-levels' ? { x: n / 10 } : JSON.stringify({ x: { n } }) }])), p = await came(s, [], (d) => ({ ...d, presets: '', extensions: at(0) }))
  await p.save((d) => { Object.assign(d.extensions, at(1)) })
  const list = await p.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...at(2) } })), it = await compare(s, p.project, list, p.since)
  assert.deepEqual(it.asks.map((a) => a.field).sort(), [...DELIVERY_MAPS].map((id) => `entry ${id} x`).sort())
  for (const { here, there } of it.asks) assert.ok(here.change && there.change, 'a kind of its own')
  for (const lang of ['en', 'vi'] as const) for (const side of ['online', 'computer'] as const) assert.ok(!/undefined/.test(asksOf(lang, it, side).html + changesOf(lang, it, true, side).html))
}))

test('again: a model with other rights, another name or another file says so, before the yes', () => on(async (s) => {
  const free = { scope: 'redistributable' as const, author: 'Lan', source: '', licence: 'CC0' }
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((n) => of(n)), p = await came(s, [a, b, c]), other = (m: Model, name: string) => ({ ...m, bytes: glb({ nodes: [{ name }] }) })
  await p.save((x) => { x.models[2].label = 'C online' })
  const list = await p.again([{ ...a, rights: free }, other(b, 'b2'), other({ ...c }, 'c2'), { ...d, rights: free }])
  const { changes, asks } = await compare(s, p.project, list, p.since), said = (id: string) => (({ file, rights, label, how }) => ({ file, rights, label, how }))(changes.find((x) => x.id === id)!)
  assert.deepEqual(asks, [])
  assert.deepEqual(said(a.id), { file: false, rights: free, label: undefined, how: 'changed' })
  assert.deepEqual(said(b.id), { file: true, rights: undefined, label: undefined, how: 'changed' })
  assert.deepEqual([said(c.id).file, changes.find((x) => x.id === c.id)!.name], [true, 'C online'], 'by the name it has there')
  assert.deepEqual(said(d.id), { file: true, rights: free, label: undefined, how: 'added' })
  // Both have another file now, and it is called something else here.
  await p.add(p.since, {}, list)
  const next = sinceOf(list, p.since)
  await p.save((x) => { x.models = x.models.filter((m: any) => m.id !== d.id).map((m: any) => (m.id === b.id ? { ...m, rev: 1 } : m)) })
  const again = await p.again([{ ...a, rights: free }, { ...other(b, 'b3'), label: 'B mới' }, other(c, 'c2'), { ...other(d, 'd2'), rights: free }], undefined, { since: next.document })
  const now = await compare(s, p.project, again, next), of_ = (field: string) => now.asks.find((x) => x.field === field)!
  assert.deepEqual(now.asks.map((x) => x.field).sort(), ['model-version ' + b.id, 'model ' + d.id].sort())
  assert.deepEqual([of_('model-version ' + b.id).here.how, of_('model-version ' + b.id).there.how, of_('model-version ' + b.id).here.file], ['changed', 'changed', true])
  assert.deepEqual([of_('model ' + d.id).here.how, of_('model ' + d.id).there.how], ['changed', 'removed'])
  assert.deepEqual(kinds(now.changes), [`name ${b.id} changed`], 'which file stays is asked, that it has another name is not')
}))

test('again: "as it is here" is what stood on the page, not what came after the yes', () => on(async (s) => {
  const p = await came(s, [])
  await p.save((d) => { d.note = 'online'; d.extensions['cue-levels'].data = { parry: 0.4, dash: 1 } })
  const list = await p.again([], (d) => ({ ...d, note: 'ở nhà', cues: { parry: 0.4, clang: 0.2 } }))
  const { at, it } = await compareAt(s, p.project, list, p.since), keep = (side: 'here' | 'there') => ({ note: { keep: side, of: it.asks[0].of } })
  assert.deepEqual([at, it.asks.map((a) => a.field)], [2, ['note']])
  // What this would change is as it was: another save meanwhile is no reason to ask.
  await p.save((d) => { d.labels.crane = 'Khác' })
  assert.equal(await p.add(p.since, keep('here'), list, { at }), 4)
  // Taken back online, the level is as it was before; nothing that the last page showed would write it again.
  await p.undo(4)
  assert.deepEqual((await p.now()).state.cues, { parry: 0.4, dash: 1 })
  // The clang stands here now as it comes, so the page says nothing of it. Then somebody takes it out: it would come back unseen.
  await p.save((d) => { d.extensions['cue-levels'].data = { ...d.extensions['cue-levels'].data, clang: 0.2 }; d.note = 'online' })
  const seen = await compareAt(s, p.project, list, p.since, keep('here'))
  assert.deepEqual([kinds(seen.it.changes), seen.it.asks], [['note note changed'], []])
  await p.save((d) => { delete d.extensions['cue-levels'].data.clang })
  const { revision } = await p.now()
  await assert.rejects(p.add(p.since, keep('here'), list, { at: seen.at }), code('DELIVERY_ASKS'))
  await assert.rejects(p.add(p.since, keep('here'), list, { at: 99 }), code('DELIVERY_ASKS'), 'a revision that is there no more')
  assert.equal((await p.now()).revision, revision)
  assert.equal(await p.add(p.since, keep('here'), list), revision + 1, 'they looked again')
}))

test('again: a model that was kept back is known from the time before, and one that nobody knows is asked for', () => on(async (s) => {
  const [a, b] = ['A', 'B'].map((n) => of(n)), p = await came(s, [a, b]), sharper = { ...a, bytes: glb({ nodes: [{ name: 'a2' }] }) }
  const less = await p.again([b], (d) => ({ ...d, note: 'Khác' }), { without: [a.id] })
  assert.deepEqual(kinds((await compare(s, p.project, less, p.since)).changes), ['note note changed'])
  await p.add(p.since, {}, less)
  const next = sinceOf(less, p.since)
  assert.deepEqual(Object.keys(next.models).sort(), [a.id, b.id].sort())
  // The document of the last time does not name A. It comes now with another file, which is no question.
  const list = await p.again([sharper, b], (d) => ({ ...d, note: 'Khác' }), { since: next.document }), it = await compare(s, p.project, list, next)
  assert.deepEqual([kinds(it.changes), it.asks], [[`model ${a.id} changed`], []])
  // Without the memory of it, nobody knows which is newer.
  const asked = await compare(s, p.project, list, sinceOf(less))
  assert.deepEqual([asked.changes, asked.asks.map((x) => [x.field, x.here.how, x.there.how])], [[], [['model-version ' + a.id, 'changed', 'changed']]])
  await assert.rejects(p.add(sinceOf(less), {}, list), code('DELIVERY_ASKS'))
  await p.add(next, {}, list)
  assert.equal((await p.now()).modelHashes[a.id], hash(sharper.bytes))
}))

test('again: a file that is here already is looked at too', () => on(async (s) => {
  const p = await came(s, [of('A')]), page = { ...of('B'), bytes: Buffer.from('<!doctype html><script>alert(1)</script>') }
  // Not through the door of a delivery, which would refuse it.
  await s.files.put(objectOf(p.project, hash(page.bytes)), page.bytes)
  const { list, document } = packed([page], undefined, { project: p.project, from: THERE, since: p.since.document, without: [] })
  await takeListed(s.files, p.project, list, list.document.hash, parts(document), String(document.length))
  assert.deepEqual(await missing(s, p.project, list), [], 'the door does not ask for it')
  await assert.rejects(p.add(p.since, {}, list), code('INVALID_GLB'))
  assert.equal(await p.revisions(), 1)
}))

test('again: what was taken back online stays so, and the page says what stays', () => on(async (s) => {
  const p = await came(s, []), next = (d: any) => ({ ...d, note: 'Đêm', cues: { parry: 0.4, clang: 0.2 } }), list = await p.again([], next), revision = await p.add(p.since, {}, list)
  await p.undo(revision)
  const last = sinceOf(list, p.since), same = await p.again([], next, { since: last.document }), it = await compare(s, p.project, same, last)
  assert.deepEqual([it.changes, it.asks, kinds(it.stays), it.more], [[], [], ['level clang removed', 'note note changed'], 0])
  const ended: unknown[] = []
  assert.equal(await p.add(last, {}, same, { ends: { ...never, after: async (_, r, made) => { ended.push(r, made) } } }), 3)
  assert.deepEqual(ended, [3, false], 'it made no revision, and says so')
}))

test('again: the first time, what the other side took out is a question', () => on(async (s) => {
  const p = await came(s, [], (d) => ({ ...d, removed: ['ogre'] })), list = await p.again([], (d) => ({ ...d, removed: ['ogre', 'wolf', 'bear'] }), { since: undefined })
  const it = await compare(s, p.project, list, undefined)
  assert.deepEqual(it.asks.map((a) => [a.field, a.here.how]), [['removed wolf', 'removed'], ['removed bear', 'removed']])
  const said = (wolf: 'here' | 'there', bear: 'here' | 'there') => ({ 'removed wolf': { keep: wolf, of: it.asks[0].of }, 'removed bear': { keep: bear, of: it.asks[1].of } })
  await assert.rejects(p.add(undefined, { 'removed wolf': { keep: 'here', of: it.asks[0].of } }, list), code('DELIVERY_ASKS'))
  await p.add(undefined, said('here', 'there'), list)
  assert.deepEqual((await p.now()).state.removed.sort(), ['ogre', 'wolf'])
}))

test('again: an empty part is none, and a choice between two entries shows where they differ', () => on(async (s) => {
  const p = await came(s, [], (d) => ({ ...d, extensions: placed({ aa: { effect: 'fire', item: 'crane', scale: 1 } }) }))
  await p.save((d) => { d.extensions['vfx.placed'].data = JSON.stringify({ aa: { effect: 'fire', item: 'crane', scale: 1.5 } }); d.extensions['some.tool'] = { version: 1, data: '' } })
  const list = await p.again([], (d) => ({ ...d, extensions: { ...placed({ aa: { effect: 'fire', item: 'crane', scale: 2 } }), 'other.tool': { version: 1, data: '' } } })), it = await compare(s, p.project, list, p.since)
  assert.deepEqual([it.changes, it.stays, it.asks.map((a) => [a.field, a.here.detail, a.there.detail])], [[], [], [['entry vfx.placed aa', 'scale 2', 'scale 1.5']]])
}))

test('again: no two questions have one name, and no part has a name that means something else', () => on(async (s) => {
  const ext = (entry: string, part: string) => ({ ...placed({ a: { effect: 'fire', item: 'crane', by: entry } }), 'vfx.placed.a': { version: 1, data: { v: part } } }), tool = { constructor: { version: 1, data: { x: 1 } } }
  const p = await came(s, [], (d) => ({ ...d, extensions: { ...ext('base', 'base'), ...tool } }))
  await p.save((d) => { Object.assign(d.extensions, ext('online', 'online')); delete d.extensions.constructor })
  const list = await p.again([], (d) => ({ ...d, extensions: { ...ext('home', 'home'), ...tool } })), it = await compare(s, p.project, list, p.since)
  assert.deepEqual([it.asks.map((a) => a.field), kinds(it.stays)], [['entry vfx.placed a', 'part vfx.placed.a'], ['part constructor removed']])
  await p.add(p.since, { 'entry vfx.placed a': { keep: 'there', of: it.asks[0].of }, 'part vfx.placed.a': { keep: 'here', of: it.asks[1].of } }, list)
  const { extensions } = (await p.now()).state
  assert.deepEqual([JSON.parse(extensions['vfx.placed'].data).a.by, extensions['vfx.placed.a'].data], ['online', { v: 'home' }])
  // The same name for a part that is new, and back.
  const q = await came(s, []), added = await q.add(q.since, {}, await q.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...tool } })))
  assert.deepEqual((await q.undo(added)).left, [])
  assert.deepEqual(Object.keys((await q.now()).state.extensions).filter((k) => k === 'constructor'), [])
}))

test('again: a part of another version is one value, and what cannot be joined ends the delivery', () => on(async (s) => {
  const v2 = (n: number) => ({ 'vfx.placed': { version: 2, data: JSON.stringify({ a: n }) } }), p = await came(s, [], (d) => ({ ...d, extensions: v2(1) }))
  await p.save((d) => { Object.assign(d.extensions, v2(2)) })
  assert.deepEqual((await compare(s, p.project, await p.again([], (d) => ({ ...d, extensions: v2(3) })), p.since)).asks.map((a) => a.field), ['part vfx.placed'])
  const deep = await p.again([], (d) => ({ ...d, extensions: { 'vfx.effects': { version: 1, data: `{"a":${'['.repeat(20_000)}${']'.repeat(20_000)}}` } } })), says = console.error
  console.error = () => {}
  try {
    await assert.rejects(compare(s, p.project, deep, p.since), code('DELIVERY_NEWER'))
  } finally {
    console.error = says
  }
  // The list of what was done goes on when a part cannot be read entry by entry any more.
  const q = await came(s, []), one = await q.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...placed({ a: { effect: 'fire', item: 'crane' } }) } })), first = await q.add(q.since, {}, one), last = sinceOf(one, q.since)
  await q.add(last, {}, await q.again([], (d) => ({ ...d, extensions: { ...d.extensions, ...v2(1) } }), { since: last.document }))
  const did = (await agentWork(s, await register(s, q.project), q.project, { action: 'agents' }, undefined, 'user')) as any
  assert.deepEqual(did.changes.map((c: any) => [c.revision, c.undo]), [[first + 1, true], [first, false]])
  await assert.rejects(q.undo(first), code('CHANGED_SINCE'))
}))

test('again: the page has to be looked at once more when what it was made from is gone', () => on(async (s) => {
  const a = of('A'), p = await came(s, [a], (d) => ({ ...d, cues: { parry: 0.4, dash: 1 } }))
  await p.save((d) => { d.extensions['cue-levels'].data = { parry: 0.4 } })
  const list = await p.again([], (d) => ({ ...d, note: 'x', cues: { parry: 0.4, dash: 1 } }), { without: [a.id] }), { at, it } = await compareAt(s, p.project, list, p.since)
  assert.deepEqual([kinds(it.changes), kinds(it.stays)], [['note note changed'], ['level dash removed']])
  // A model is deleted for good after the yes: the project cannot be read as it was.
  await p.save((d) => { d.models = [] })
  await editor(s, await register(s, p.project), { action: 'purge', id: a.id }, p.project)
  await assert.rejects(p.add(p.since, {}, list, { at }), code('DELIVERY_ASKS'))
  // Nothing is known of the last time any more: what was taken out there would come back.
  await s.files.remove(`projects/${p.project}/delivered/${p.since.document}.json`)
  await assert.rejects(p.add(p.since, {}, list), code('DELIVERY_ASKS'))
  assert.equal((await compare(s, p.project, list, p.since)).before, false)
}))

test('again: a part that is not written on the computer is an empty one', () => on(async (s) => {
  const fire = { effect: 'fire', item: 'crane' }, p = await came(s, [], (d) => ({ ...d, extensions: placed({ a: fire }) }))
  await p.save((d) => { Object.assign(d.extensions, placed({ a: fire, online: fire })) })
  const list = await p.again([], (d) => ({ ...d, extensions: {} })), it = await compare(s, p.project, list, p.since)
  assert.deepEqual([it.asks, kinds(it.changes), kinds(it.stays)], [[], ['placed-effect a removed'], ['placed-effect online added']])
  await p.add(p.since, {}, list)
  assert.deepEqual(JSON.parse((await p.now()).state.extensions['vfx.placed'].data), { online: fire })
}))

test('again: what is written down is text that a database gives back', () => on(async (s) => {
  const p = await came(s, []), list = await p.again([], (d) => ({ ...d, note: 'x'.repeat(198) + '😀 and more, a\0b', labels: { crane: 'c\0d' }, extensions: { ...placed({ 'e\0f': 1 }), 'vfx.effects': { version: 1, data: { fire: { colors: ['\ud83d'] } } } } }))
  assert.deepEqual(kinds((await compare(s, p.project, list, p.since)).changes).filter((k) => /placed/.test(k)), ['part vfx.placed added'])
  const revision = await p.add(p.since, {}, list), did = (await agentWork(s, await register(s, p.project), p.project, { action: 'agents' }, undefined, 'user')) as any, { metadata } = await s.one("select metadata from asset_versions where project=? and rev=? and asset like '%studio%'", p.project, revision)
  assert.ok(!/\\u0000|\\ud83d/i.test(metadata as string), metadata as string)
  assert.deepEqual(did.changes[0].changes.map((c: any) => c.change).sort(), ['asset-name', 'effect', 'note', 'part', 'part'])
  assert.deepEqual((await p.undo(revision)).left, [])
  const no = (more: object) => assert.throws(() => readContents({ ...list, ...more }), (e: Error) => e.name === 'ZodError')
  no({ name: 'x\ud83d' })
  const a = of('A')
  no({ ...packed([a]).list, into: { ...list.into!, without: [a.id] } })
}))

test('again: more than anybody reads is refused, and the most that may differ is quick', () => on(async (s) => {
  const many = <T>(key: string, n: number, some: number, v: T, other: T) => Object.fromEntries(Array.from({ length: n }, (_, i) => [key + i, i < some ? other : v]))
  const doc = (some: number) => (d: any) => ({ ...d, labels: many('l', 20_000, some, 'x', 'y'), extensions: { 'vfx.placed': { version: 1, data: JSON.stringify(many('k', 20_000, some, 1, 2)) } } })
  const p = await came(s, [], doc(0)), list = await p.again([], doc(990)), begun = performance.now()
  assert.equal((await compare(s, p.project, list, p.since)).changes.length, 1980)
  await p.undo(await p.add(p.since, {}, list))
  assert.ok(performance.now() - begun < 10_000, `it took ${Math.round(performance.now() - begun)} ms`)
  const all = await p.again([], doc(20_000))
  await assert.rejects(compare(s, p.project, all, p.since), code('DELIVERY_LIMIT'))
  await assert.rejects(compare(s, p.project, all, undefined), code('DELIVERY_LIMIT'))
}))
