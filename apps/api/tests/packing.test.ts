// A project made ready to go to another Studio (packing.ts): what goes, what stays, and what cannot go and why. The same on
// this computer's store and, in tests/server-store.mjs, on the server's.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { register } from '../catalog.ts'
import { fingerprint, hash, objectOf, type Store } from '../db.ts'
import { bytesOf, putInPlace, readContents, takeListed } from '../delivery.ts'
import { editor } from '../editor.ts'
import { newNote } from '../notes.ts'
import { notesOn } from '../notes-rows.ts'
import { besideIn, besideOf, documentOf, pack } from '../packing.ts'
import { insertProject, newProjectId } from '../projects.ts'
import { kept, MODEL_LIMIT } from '../uploads.ts'
import { localOnly, open } from './kept.ts'

const glb = (name: string, more = {}, fill = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name }], ...more })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length + (fill && fill + 8), json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  const bin = Buffer.alloc(fill && fill + 8, 7)
  if (fill) [fill, 0x004e4942].forEach((v, i) => bin.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, bin])
}
async function on(work: (s: Store, p: string, save: (state: object, more?: object) => Promise<any>, root: string) => Promise<void>) {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-packing-'))
  const s = await open(dir.path)
  try {
    const { id: p } = await insertProject(s, { name: 'Rừng' }), contract = await register(s, p)
    let at = 0, models: object[] = []
    await work(s, p, async (state, more = {}) => {
      const now: any = await editor(s, contract, { action: 'save', base: at, state: { note: '', removed: [], labels: {}, view: '', models, extensions: {}, ...state }, ...more }, p)
      at = now.revision
      models = now.state.models
      return now
    }, dir.path)
  } finally {
    await s.close()
  }
}
const all = async (parts: AsyncIterable<Buffer>) => {
  const got: Buffer[] = []
  for await (const part of parts) got.push(part)
  return got
}

test('one save goes: the same bytes each time, without where the camera stood, and as the list is read where it arrives', () =>
  on(async (s, p, save) => {
    await save({ note: 'Cây cao' }, { upload: { label: 'Thùng', base64: glb('crate').toString('base64') } })
    const now = await save({ note: 'Cây cao', view: '?ch=crane&f=12', extensions: { 'some.tool': { version: 3, data: { kept: 'as it is' } } } })
    const one = await pack(s, p), two = await pack(s, p), doc = JSON.parse(one.document.toString())
    assert.ok(one.document.equals(two.document))
    assert.deepEqual([doc.view, doc.note, doc.extensions['some.tool'].data], ['', 'Cây cao', { kept: 'as it is' }])
    assert.deepEqual([one.name, one.revision, one.models.map((m) => [m.name, m.onlyHere, m.cannot]), one.characters, one.notes, one.cannot], ['Rừng', now.revision, [['Thùng', true, undefined]], [], { count: 0, go: false }, undefined])
    assert.ok(Math.abs(one.saved - Date.now()) < 60_000)
    assert.deepEqual([one.bytes, one.list.document], [bytesOf(one.list), { hash: hash(one.document), bytes: one.document.length }])
    // The site takes the fingerprint of the list as its form reads it, so the order of the names has to be that one.
    const turned = Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(one.list))).reverse())
    assert.notEqual(fingerprint(turned), fingerprint(one.list))
    assert.equal(fingerprint(readContents(turned)), fingerprint(one.list))
    // The save before is still there to be sent.
    await save({ note: 'Sau' })
    assert.ok((await pack(s, p, { revision: one.revision })).document.equals(one.document))
    assert.ok((await documentOf(s, p, one.revision, [])).equals(one.document))
  }))

test('what goes is taken and put in place on the other side', () =>
  on(async (s, p, save) => {
    await save({ note: 'Cây cao', labels: { crane: 'Người gác' } }, { upload: { label: 'Thùng', base64: glb('crate').toString('base64') } })
    const { list, document, name } = await pack(s, p), project = newProjectId()
    await takeListed(s.files, project, list, list.document.hash, (async function* () { yield document })(), String(document.length))
    for (const m of list.models) await takeListed(s.files, project, list, m.hash, kept(s.files, objectOf(p, m.hash), m), String(m.bytes))
    await putInPlace(s, { project, name: name + ' 2', contents: list, by: 'Claude Code', delivery: 'd-1' }, { before: async () => undefined, after: async () => {} })
    const there: any = await editor(s, await register(s, project), undefined, project)
    assert.deepEqual([there.state.note, there.state.labels, there.state.models.map((m: any) => m.label)], ['Cây cao', { crane: 'Người gác' }, ['Thùng']])
  }))

test('a motion that plays a file of the shelf stays here, with what lies on its clip', () =>
  on(async (s, p, save) => {
    const part = (data: object) => ({ version: 1, data: JSON.stringify(data) }), wave = { item: 'crane', motion: 'wave-1', order: 1 }, own = { item: 'crane', text: { v: 1 }, from: { author: 'Mai', source: '', licence: '', seen: 'my-film.mp4' }, order: 2 }
    const plain = { 'motion.given': part({ 'crane wave-1': wave, 'crane own-0a1b2c3d': own, 'crane one-handed-sword-1': { item: 'crane', set: 'one-handed-sword-1', order: 5 }, crane: { item: 'crane', arms: 2 } }), 'vfx.placed': part({ a: { effect: 'fire', item: 'crane', clip: 'wave-1' } }), 'sfx.placed': { version: 1, data: '' } }
    await save({ extensions: plain })
    const before = await pack(s, p), doc = JSON.parse(before.document.toString())
    assert.deepEqual(doc.extensions, plain, 'of the same person: also the picture a text was written after')
    // With a file, and an effect, a sound and a mark on its clip: what goes is byte for byte what went before.
    const more = (id: 'motion.given' | 'vfx.placed', data: object) => part({ ...JSON.parse(plain[id].data), ...data }), on = { item: 'crane', clip: 'm_0123456789' }
    const all = { ...plain, 'shader.actors': { version: 1, data: 'local-only actor material' }, 'motion.layers': { version: 99, data: 'private hash and landmarks' }, 'motion.given': more('motion.given', { 'crane m_0123456789': { item: 'crane', file: 'm_0123456789', name: 'Dance', order: 3 } }), 'vfx.placed': more('vfx.placed', { b: { effect: 'fire', ...on }, edit: { item: 'crane', clip: 'edit-0123abcd', effect: 'fire' } }), 'sfx.placed': part({ c: { sound: 'slot:clang', ...on }, copy: { item: 'crane', clip: 'edit-0123abcd' } }) }
    const now = await save({ extensions: all })
    assert.ok((await pack(s, p)).document.equals(before.document))
    assert.ok((await documentOf(s, p, now.revision, [])).equals(before.document))
    assert.deepEqual(now.state.extensions['motion.given'], all['motion.given'], 'and here it is as it was')
  }))

test('a note and picture of a local motion edit stay local even when the other notes travel', () =>
  on(async (s, p, save) => {
    await save({ note: 'test' })
    const notes = notesOn(s, p), place = { item: 'crane', itemName: 'Crane' }
    const id = await notes.change((all) => {
      const note = newNote({ ...place, clip: 'edit-0123abcd' }, 'private pose', 'me', all)
      all.push(note, { ...newNote(place, 'private view', 'me', [...all, note]), state: { clip: 'edit-0123abcd' } })
      return note.id
    })
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
    const shot = await notes.keepPicture(id, jpeg)
    await notes.change((all) => { all.find((n) => n.id === id)!.shot = shot })
    const here = await pack(s, p, { notes: true })
    assert.equal(here.notes.count, 0)
    assert.equal(here.list?.notes, undefined)
    assert.equal(here.from.has(hash(jpeg)), false)
    assert.equal(await besideOf(s, p, [], true), besideIn(here.list!))

    await notes.change((all) => { all.push(newNote({ ...place, clip: 'wave-1' }, 'hello', 'me', all)) })
    const mixed = await pack(s, p, { notes: true })
    assert.equal(mixed.notes.count, 1)
    assert.deepEqual(mixed.list?.notes?.pictures, [])
    const json = mixed.from.get(mixed.list!.notes!.hash)
    assert.ok(Buffer.isBuffer(json))
    assert.deepEqual(JSON.parse(json.toString()).map((n: { text: string }) => n.text), ['hello'])
    assert.equal(mixed.from.has(hash(jpeg)), false)
    assert.equal(await besideOf(s, p, [], true), besideIn(mixed.list!))
    assert.equal((await notes.load()).length, 3)
    assert.deepEqual(await notes.picture(id), jpeg)
  }))

test('a model that is left out is in neither the list nor the document, and one that is not there is no mistake to pass over', () =>
  on(async (s, p, save) => {
    await save({}, { upload: { label: 'Thùng', base64: glb('crate').toString('base64') } })
    const now = await save({}, { upload: { label: 'Bia', base64: glb('target').toString('base64') } })
    const [crate, target] = now.state.models.map((m: any) => m.id), { list, document, models } = await pack(s, p, { without: [crate] })
    assert.deepEqual([list.models.map((m) => m.id), models.map((m) => m.id), JSON.parse(document.toString()).models.map((m: any) => m.id)], [[target], [target], [target]])
    assert.ok(!document.includes(crate))
    await assert.rejects(pack(s, p, { without: ['local-nothing'] }), /UNKNOWN_MODEL/)
  }))

test('what cannot go is named with its reason, and does not go', localOnly, () =>
  on(async (s, p, save, root) => {
    for (const name of ['good', 'gone', 'short', 'large', 'n\0ul', 'outside']) await save({}, { upload: { label: name, base64: glb(name).toString('base64') } })
    const fileOf = (name: string) => join(root, objectOf(p, hash(glb(name)))), change = async (name: string, bytes: number) => {
      truncateSync(fileOf(name), bytes)
      await s.run('update blobs set bytes=? where project=? and hash=?', bytes, p, hash(glb(name)))
    }
    rmSync(fileOf('gone'))
    truncateSync(fileOf('short'), glb('short').length - 1)
    await change('large', MODEL_LIMIT + 1)
    const bad = glb('outside', { buffers: [{ uri: 'https://example.com/a.bin', byteLength: 4 }] })
    writeFileSync(fileOf('outside'), bad)
    await change('outside', bad.length)
    const { models, list, document } = await pack(s, p), said = Object.fromEntries(models.map((m) => [m.name, m.cannot]))
    assert.deepEqual(said, { good: undefined, gone: 'MISSING_ARTIFACT', short: 'CHECKSUM_FAILED', large: 'BODY_LIMIT', 'n\0ul': 'BAD_INPUT', outside: 'EXTERNAL_URI' })
    assert.deepEqual(list.models.map((m) => m.label).sort(), ['good'])
    assert.deepEqual(JSON.parse(document.toString()).models.map((m: any) => m.label).sort(), ['good'])
  }))

test('a damaged file breaks off before its last part, and others run in between', localOnly, () =>
  on(async (s, p, save, root) => {
    const bytes = glb('big', {}, 9 * 1024 ** 2), h = hash(bytes), name = objectOf(p, h)
    await save({}, { upload: { label: 'big', base64: bytes.toString('base64') } })
    let turns = 0, over = false
    const beside = (async () => { while (!over) { turns++; await new Promise(setImmediate) } })()
    const parts = await all(kept(s.files, name, { hash: h, bytes: bytes.length }))
    over = true
    await beside
    assert.ok(Buffer.concat(parts).equals(bytes) && parts.length === 3 && turns >= 3)
    const damaged = Buffer.from(bytes)
    damaged[100] ^= 1
    writeFileSync(join(root, name), damaged)
    let got = 0
    await assert.rejects(async () => { for await (const part of kept(s.files, name, { hash: h, bytes: bytes.length })) got += part.length }, /CHECKSUM_FAILED/)
    assert.ok(got < bytes.length)
  }))
