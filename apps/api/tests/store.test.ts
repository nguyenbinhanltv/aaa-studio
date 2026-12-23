// The store under calls that come at the same time. Nothing here waited before it was asked for (H1 of
// docs/planning/hosted-accounts.md), so nothing could come between two steps of a save; now something can.
import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { setImmediate as breath } from 'node:timers/promises'
import { ensure } from '../db.ts'
import { LocalStore, withStore } from '../local.ts'
import { keyPath } from '../client.ts'
import { demoId, editor, localEditor } from '../editor.ts'
import { init, start } from '../server.ts'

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
  const s = await LocalStore.open(join(tmp.path, 'home'))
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
  const s = await LocalStore.open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => (await editor(s, contract, input)) as any
    const put = s.files.put.bind(s.files)
    let open = 0, full = false, files = 0
    s.files.put = async (name, data) => {
      open += Number(s.db.isTransaction)
      if (full) throw Error('ENOSPC')
      files++
      return put(name, data)
    }
    const first = await ask()
    const save = (note: string, base: number) => ask({ action: 'save', base, state: { ...first.state, note }, upload: { label: note, base64: glb(note) } })
    await save('một', 0)
    assert.deepEqual([files, open], [2, 0])
    full = true
    await assert.rejects(save('hai', 1), /ENOSPC/)
    await assert.rejects(ask({ action: 'reset', base: 1 }), /BACKUP_FAILED/)
    assert.deepEqual([(await ask()).revision, (await s.all('select 1 from asset_versions')).length, (await s.all('select 1 from blobs')).length], [1, 2, 2])
    full = false
    await ask({ action: 'reset', base: 1 })
    assert.equal(open, 0)
  } finally {
    await s.close()
  }
})

test('a transaction is one piece: nobody comes between, it is undone whole, and it is over when it ends', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-store-'))
  const s = await LocalStore.open(join(tmp.path, 'home'))
  const add = 'insert into projects values(?,0)', ids = async () => (await s.all('select id from projects order by id')).map((r) => r.id)
  try {
    let late
    const slow = s.tx(async (t) => {
      late = t
      await t.run(add, 'one')
      await breath()
      return (await t.all('select id from projects')).length
    })
    const other = s.run(add, 'two')
    assert.deepEqual([await slow, await other, await ids()], [1, 1, ['one', 'two']])
    await assert.rejects(late!.run(add, 'three'), /is over/)
    await assert.rejects(s.tx(async (t) => (await t.run(add, 'three'), await breath(), ensure(false, 'BUSY'))), /BUSY/)
    // The store inside its own transaction would wait for itself.
    await assert.rejects(s.tx(async (t) => (await t.run(add, 'three'), s.run(add, 'four'))), /use the Tx it gave/)
    assert.deepEqual(await ids(), ['one', 'two'])
    assert.throws(() => ensure(Promise.resolve(false) as never, 'BUSY'), /was given a promise/)
  } finally {
    await s.close()
  }
})

test('one program, several at once: each opens the store in its turn', async () => {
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

test('the API: one write sent twice at once is done once, and answered twice', async () => {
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
