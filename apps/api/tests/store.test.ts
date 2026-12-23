// The store under calls that come at the same time. Nothing here waited before it was asked for (H1 of
// docs/planning/hosted-accounts.md), so nothing could come between two steps of a save; now something can.
import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setImmediate as breath } from 'node:timers/promises'
import { ensure, hash } from '../db.ts'
import { LocalStore, withStore } from '../local.ts'
import { localOnly, open } from './kept.ts'
import { keyPath } from '../client.ts'
import { demoId, editor, localEditor } from '../editor.ts'
import { init, start } from '../server.ts'
import { MODEL_LIMIT, takeModel } from '../uploads.ts'

/** A GLB with nothing in it but its name. */
function glb(name: string) {
  const text = JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{}] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4)))
  const head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json]).toString('base64')
}
const told = (all: PromiseSettledResult<any>[]) => all.map((r) => (r.status === 'fulfilled' ? 'saved' : r.reason.message)).sort()

test('two saves of the same document at once: one is kept whole, the other is told', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => (await editor(s, contract, input)) as any
    for (const base of [0, 1, 2]) {
      const { state } = await ask()
      const save = async (note: string) => ask({ action: 'save', base, state: { ...state, note }, upload: { label: note, base64: glb(note + base) } })
      assert.deepEqual(told(await Promise.allSettled([save('một'), save('hai'), save('ba')])), ['STALE_BASE', 'STALE_BASE', 'saved'])
      const now = await ask()
      assert.deepEqual([now.revision, now.state.models.length, now.state.models.at(-1).label], [base + 1, base + 1, now.state.note])
    }
    // Those that lost left no model behind either.
    assert.equal((await s.all("select asset from assets where asset like 'local-%'")).length, 3)
    // The same save sent twice at once is one save.
    const { state } = await ask()
    const again = { action: 'save', base: 3, request: randomUUID(), state: { ...state, note: 'lại' } }
    const [a, b] = await Promise.all([ask(again), ask(again)])
    assert.deepEqual([a.revision, b], [4, a])
  } finally {
    await s.close()
  }
})

test('files first, then the rows: none is written while a transaction is open, and a disk that fails leaves no row', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => (await editor(s, contract, input)) as any
    let begun = 0, inside = 0, full = false, files = 0
    const tx = s.tx.bind(s)
    s.tx = (work) => tx(async (t) => {
      begun++
      try {
        return await work(t)
      } finally {
        begun--
      }
    })
    for (const way of ['put', 'add'] as const) {
      const write = s.files[way].bind(s.files) as (name: string, data: Buffer | string) => Promise<void>
      s.files[way] = async (name: string, data: Buffer | string) => {
        inside += begun
        if (full) throw Error('ENOSPC')
        files++
        return write(name, data)
      }
    }
    const first = await ask()
    const save = (note: string, base: number) => ask({ action: 'save', base, state: { ...first.state, note }, upload: { label: note, base64: glb(note) } })
    await save('một', 0)
    assert.deepEqual([files, inside], [2, 0])
    full = true
    await assert.rejects(save('hai', 1), /ENOSPC/)
    await assert.rejects(ask({ action: 'reset', base: 1 }), /BACKUP_FAILED/)
    assert.deepEqual([(await ask()).revision, (await s.all('select 1 from asset_versions')).length, (await s.all('select 1 from blobs')).length], [1, 2, 2])
    full = false
    await ask({ action: 'reset', base: 1 })
    assert.equal(inside, 0)
  } finally {
    await s.close()
  }
})

test('a transaction is one piece: nobody comes between, it is undone whole, and it is over when it ends', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await open(join(tmp.path, 'home'))
  const add = 'insert into projects values(?,0)', ids = async () => (await s.all('select id from projects order by id')).map((r) => r.id)
  try {
    let late, inside!: () => void
    const began = new Promise<void>((ok) => (inside = ok))
    const slow = s.tx(async (t) => {
      late = t
      inside()
      await t.run(add, 'one')
      await breath()
      return (await t.all('select id from projects')).length
    })
    await began
    const other = s.run(add, 'two')
    assert.deepEqual([await slow, await other, await ids()], [1, 1, ['one', 'two']])
    await assert.rejects(late!.run(add, 'three'), /is over/)
    await assert.rejects(s.tx(async (t) => (await t.run(add, 'three'), await breath(), ensure(false, 'BUSY'))), /BUSY/)
    // The store inside its own transaction would wait for itself.
    await assert.rejects(s.tx(async (t) => (await t.run(add, 'three'), s.run(add, 'four'))), /use the Tx it gave/)
    assert.deepEqual(await ids(), ['one', 'two'])
    // One moment: what is saved while somebody looks is not in what they see.
    const seen = await s.look(async (t) => [(await t.all('select id from projects')).length, await breath(), (await t.all('select id from projects')).length])
    assert.deepEqual([seen[0], seen[2]], [2, 2])
    await assert.rejects(s.look(async () => s.get('select 1')), /use the Tx it gave/)
    assert.throws(() => ensure(Promise.resolve(false) as never, 'BUSY'), /was given a promise/)
  } finally {
    await s.close()
  }
})

test('files: whole or not at all, read in parts, listed, kept when they are there, and never outside', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await open(join(tmp.path, 'home')), f = s.files
  try {
    const one = 'projects/alpha/notes/một & hai.txt'
    assert.deepEqual([await f.has(one), await f.list('projects/alpha')], [false, []])
    await assert.rejects(f.get(one), /MISSING_ARTIFACT/)
    await assert.rejects(f.part(one, 0, 4), /MISSING_ARTIFACT/)
    await f.put(one, 'đầu')
    await f.put(one, 'chữ mới')
    assert.deepEqual([await f.has(one), String(await f.get(one))], [true, 'chữ mới'])
    const two = 'projects/alpha/objects/two'
    await f.add(two, Buffer.from('0123456789'))
    await f.add(two, Buffer.from('another one'))
    assert.deepEqual(await Promise.all([[0, 4], [8, 100], [10, 5], [50, 5], [3, 0]].map(async ([at, n]) => String(await f.part(two, at, n)))), ['0123', '89', '', '', ''])
    // A file of this computer, and one that is not what it is said to be.
    const file = join(tmp.path, 'tệp'), three = 'projects/alpha/objects/three'
    writeFileSync(file, 'từ đĩa')
    await assert.rejects(f.take(three, file, hash(Buffer.from('khác'))))
    assert.equal(await f.has(three), false)
    await f.take(three, file, hash(Buffer.from('từ đĩa')))
    await f.take(three, file, hash(Buffer.from('từ đĩa')))
    assert.equal(String(await f.get(three)), 'từ đĩa')
    await f.remove(three)
    await f.putAll('projects/alpha/releases/x/1', new Map<string, Buffer | string>([['a.json', '{}'], ['manifest.json', '[]']]))
    const list = await f.list('projects/alpha')
    assert.deepEqual(list.map((x) => [x.name, x.bytes]).sort(), [[one, 11], [two, 10], ['projects/alpha/releases/x/1/a.json', 2], ['projects/alpha/releases/x/1/manifest.json', 2]].sort())
    assert.ok(list.every((x) => Math.abs(x.at - Date.now()) < 60000))
    assert.deepEqual((await f.list('projects/al')).length, 0) // a folder, not the beginning of a name
    await f.remove(one)
    await f.remove(one)
    assert.equal(await f.has(one), false)
    for (const name of ['projects/../x', '../x', '/x', 'projects/./x', 'projects\\x', '']) await assert.rejects(f.put(name, 'x'), /BAD_PATH/, name)
    assert.ok((await f.free()) > 0)
  } finally {
    await s.close()
  }
})

test('a model sent as a file: whole, a model, no larger than allowed, and in the project once a save names it', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await open(join(tmp.path, 'home'))
  const inParts = async function* (data: Buffer, size = 7) {
    for (let i = 0; i < data.length; i += size) yield data.subarray(i, i + size)
  }
  // A temporary folder of its own: other programs of this computer take in models too.
  const names = ['TMPDIR', 'TEMP', 'TMP'], outside = names.map((n) => process.env[n])
  for (const n of names) process.env[n] = tmp.path
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => (await editor(s, contract, input)) as any
    const file = Buffer.from(glb('tệp'), 'base64'), sent = await takeModel(s.files, demoId, inParts(file))
    assert.deepEqual(sent, { hash: hash(file), bytes: file.length })
    assert.deepEqual(await takeModel(s.files, demoId, inParts(file, 1000)), sent)
    // Nothing names it yet, and what is no model is not kept.
    assert.equal((await s.all('select 1 from blobs')).length, 0)
    await assert.rejects(takeModel(s.files, demoId, inParts(file.subarray(0, -4))), /INVALID_GLB/)
    await assert.rejects(takeModel(s.files, demoId, inParts(Buffer.from('không phải model'))), /INVALID_GLB/)
    await assert.rejects(takeModel(s.files, demoId, inParts(Buffer.alloc(MODEL_LIMIT + 1), 1024 ** 2)), /BODY_LIMIT/)
    await assert.rejects(takeModel(s.files, demoId, (async function* () { yield file.subarray(0, 9); throw Error('the line broke') })()), /the line broke/)
    assert.deepEqual(readdirSync(tmpdir()).filter((f) => f.startsWith('aaa-upload-')), [])
    assert.equal((await s.files.list('projects/' + demoId + '/objects')).length, 1)
    const { state } = await ask()
    const save = (upload: object) => ask({ action: 'save', base: 0, state, upload: { label: 'Mẫu', ...upload } })
    await assert.rejects(save({ hash: 'a'.repeat(64) }), /MISSING_ARTIFACT/)
    await assert.rejects(save({}), /base64/)
    await assert.rejects(save({ hash: sent.hash, base64: file.toString('base64') }), /base64/)
    const doc = await save({ hash: sent.hash })
    assert.equal((await ask({ action: 'model', id: doc.state.models[0].id })).base64, file.toString('base64'))
  } finally {
    names.forEach((n, i) => (outside[i] === undefined ? delete process.env[n] : (process.env[n] = outside[i])))
    await s.close()
  }
})

test('one program, several at once: each opens the store in its turn', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const was = process.env.AAA_HOME
  process.env.AAA_HOME = join(tmp.path, 'home')
  try {
    const { state } = (await localEditor()) as any
    const save = (note: string) => localEditor({ action: 'save', base: 0, state: { ...state, note } })
    assert.deepEqual(told(await Promise.allSettled([save('một'), localEditor(), save('hai'), localEditor()])), ['STALE_BASE', 'saved', 'saved', 'saved'])
    assert.equal(((await localEditor()) as any).revision, 1)
    await assert.rejects(withStore(() => withStore(async () => 1)), /holds the store already/)
  } finally {
    if (was === undefined) delete process.env.AAA_HOME
    else process.env.AAA_HOME = was
  }
})

test('the API: one write sent twice at once is done once, and answered twice', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await LocalStore.open(join(tmp.path, 'home'))
  const http = await start(s, ['alpha'], 0)
  try {
    const at = `http://127.0.0.1:${(http.address() as AddressInfo).port}/studio-api/v1/projects/alpha/`
    const headers = { Authorization: 'Bearer ' + readFileSync(keyPath('owner', 'alpha', s.root), 'utf8'), 'Content-Type': 'application/json' }
    const post = async (path: string, key: string, body: unknown, more = {}) => {
      const r = await fetch(at + path, { method: 'POST', headers: { ...headers, 'Idempotency-Key': key, ...more }, body: JSON.stringify(body) })
      return [r.status, await r.json()] as const
    }
    const asset = { base: 0, source: 'test', proof: 'test', files: [{ name: 'a.json', base64: 'e30=' }] }
    const twice = await Promise.all([1, 2].map(() => post('assets/thing/versions', 'one', asset, { 'If-Match': '"0"' })))
    assert.deepEqual([twice[0][0] < 300, twice[1]], [true, twice[0]], JSON.stringify(twice))
    const plan = { asset: 'thing', rev: 1 }
    const jobs = await Promise.all([1, 2, 3].map(() => post('jobs', 'two', plan)))
    assert.deepEqual([jobs[0][0] < 300, jobs[1], jobs[2]], [true, jobs[0], jobs[0]], JSON.stringify(jobs))
    assert.deepEqual([(await s.all('select 1 from asset_versions')).length, (await s.all('select 1 from jobs')).length, (await s.all('select 1 from requests')).length], [1, 1, 2])
  } finally {
    http.closeAllConnections()
    await new Promise((ok) => http.close(ok))
    await s.close()
  }
})
