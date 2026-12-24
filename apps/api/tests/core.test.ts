import '../../../tests/lib/tmp.mjs'
import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { hash } from '../db.ts'
import { LocalStore } from '../local.ts'
import { localOnly, open } from './kept.ts'
import { init } from '../server.ts'
import { inspect, loadRevision, list } from '../catalog.ts'
import { prepare, decide, publish, resolveRelease, reconcile, revoke } from '../release.ts'
import { submit, status, claim, attempt, expire, cancel } from '../jobs.ts'
import { verifyStore, snapshot, restore } from '../backup.ts'

const p = 'alpha',
  r = { asset: 'sample', rev: 1 }
const root = () => mkdtempSync(join(tmpdir(), 'aaa-unit-'))
export function input(value = 1, base = 0, scope = 'local-test') {
  return {
    source: 'test',
    base,
    scope,
    proof: 'technical test',
    files: [{ name: 'sample.json', base64: Buffer.from(JSON.stringify({ value })).toString('base64') }],
  }
}
async function setup(t: TestContext, scope?: string) {
  const s = await open(root()),
    contract = await init(s, p)
  t.after(() => s.close())
  const v = await loadRevision(s, p, r.asset, contract, input(1, 0, scope))
  return { s, v, contract }
}
test('isolation, idempotence, lock, concurrent edits, rights and stale reviews', async (t) => {
  const { s, v, contract } = await setup(t)
  if (s instanceof LocalStore) await assert.rejects(LocalStore.open(s.root), /WRITER_BUSY/)
  assert.equal((await loadRevision(s, p, r.asset, contract, input())).hash, v.hash)
  assert.equal((await list(s, p)).items.length, 1)
  const b = await prepare(s, p, r)
  await assert.rejects(async () => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  await assert.rejects(
    async () => decide(s, p, b.bundle, { step: 'publish', preview: b.preview, decision: 'approved' }),
    /CONTENT/,
  )
  await assert.rejects(async () => loadRevision(s, p, r.asset, contract, input(2)), /STALE_BASE/)
  await loadRevision(s, p, r.asset, contract, input(2, 1, 'private'))
  await assert.rejects(async () => prepare(s, p, r), /STALE/)
  await assert.rejects(async () => prepare(s, p, { ...r, rev: 2 }), /RIGHTS/)
  const c = await init(s, 'bravo')
  await assert.rejects(async () => inspect(s, 'bravo', r.asset, 1), /NOT_FOUND/)
  await loadRevision(s, 'bravo', r.asset, c, input(4))
  await assert.rejects(async () => s.bytes('bravo', v.files[0].hash), /MISSING/)
  await assert.rejects(async () => loadRevision(s, p, '../', contract, input()))
  await assert.rejects(async () => loadRevision(s, p, r.asset, contract, { ...input(3, 2), dependencies: [r] }), /CYCLE/)
})
test('lease expiry and cancellation fence old workers', async (t) => {
  const { s } = await setup(t)
  const j = await submit(s, p, 'one', r)
  assert.equal((await submit(s, p, 'one', r)).id, j.id)
  const a = (await claim(s, p, 'first'))!
  assert.equal(await claim(s, p, 'second'), null)
  await expire(s, Date.now() + 40000)
  const b = (await claim(s, p, 'second'))!
  const grant = (x: typeof a) => ({ attempt: x.attempt, worker: x.worker, token: x.token })
  await assert.rejects(async () => attempt(s, p, j.id, 'complete', grant(a)), /LEASE_LOST/)
  await assert.rejects(async () => attempt(s, p, j.id, 'complete', grant(b)), /WRONG_OUTPUT/)
  const result = { ...grant(b), report: j.payload.files }
  await attempt(s, p, j.id, 'complete', result)
  await attempt(s, p, j.id, 'complete', result)
  assert.equal((await s.all('select * from job_outputs')).length, 1)
  const next = await submit(s, p, 'two', r)
  const task = (await claim(s, p, 'third'))!
  assert.equal((await cancel(s, p, next.id)).status, 'cancelling')
  await attempt(s, p, next.id, 'complete', { ...grant(task), report: j.payload.files })
  assert.equal((await status(s, p, next.id)).status, 'cancelled')
  assert.equal((await s.all('select * from job_outputs')).length, 1)
})
test('interrupted publication, verified restore, corruption & revocation', async (t) => {
  const { s } = await setup(t, 'redistributable')
  const b = await prepare(s, p, r)
  for (const step of ['content', 'publish'])
    await decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview })
  const original = s.bytes.bind(s)
  let n = 0
  s.bytes = (...args) => {
    if (++n === 2) throw Error('ENOSPC')
    return original(...args)
  }
  await assert.rejects(async () => publish(s, p, b.bundle, 1), /ENOSPC/)
  await assert.rejects(async () => resolveRelease(s, p, r.asset, 1), /NOT_FOUND/)
  s.bytes = original
  await reconcile(s)
  const out = await resolveRelease(s, p, r.asset, 1)
  if (!(s instanceof LocalStore)) {
    await revoke(s, p, r.asset, 1)
    return assert.rejects(resolveRelease(s, p, r.asset, 1), /NOT_FOUND/)
  }
  const path = join(root(), 'backup'),
    dest = join(root(), 'restored')
  const baseline = await snapshot(s, path)
  assert.deepEqual(await restore(path, dest), baseline)
  await assert.rejects(async () => restore(path, dest), /NEW_LOCAL/)
  const copy = await LocalStore.open(dest)
  try {
    assert.deepEqual(await verifyStore(copy), baseline)
    assert.equal((await resolveRelease(copy, p, r.asset, 1)).hash, out.hash)
    await revoke(copy, p, r.asset, 1)
    await assert.rejects(async () => resolveRelease(copy, p, r.asset, 1), /NOT_FOUND/)
  } finally {
    await copy.close()
  }
  writeFileSync(join(path, 'studio.sqlite'), 'bad')
  await assert.rejects(async () => restore(path, join(root(), 'invalid')), /BACKUP_CHECKSUM/)
})
test('a snapshot holds the characters, and a restore writes nowhere else', localOnly, async (t) => {
  const { s } = await setup(t)
  assert(s instanceof LocalStore)
  const own = 'projects/alpha/avatars/'
  const files = { 'c_00000001/project.json': '{}', 'c_00000001/documents/Áo dài.txt': 'x', '.trash/c_00000002/project.json': '{}', 'settings.json': '{}' }
  for (const [name, text] of Object.entries({ ...files, 'c_00000001/new.glb.0a1b2c3d.tmp': 'half' })) {
    mkdirSync(dirname(join(s.root, own, name)), { recursive: true })
    writeFileSync(join(s.root, own, name), text)
  }
  const path = join(root(), 'backup')
  const state = await snapshot(s, path)
  const index = JSON.parse(readFileSync(join(path, 'backup.json'), 'utf8'))
  assert.deepEqual(Object.keys(index.files).filter((f) => f.startsWith(own)).map((f) => f.slice(own.length)).sort(), Object.keys(files).sort())
  const dest = join(root(), 'restored')
  assert.deepEqual(await restore(path, dest), state)
  for (const [name, text] of Object.entries(files)) assert.equal(readFileSync(join(dest, own, name), 'utf8'), text)
  for (const bad of [own + '../../../../out.txt', own + 'a//b', own + './a', own + 'a\\b', 'projects/alpha/other/a', '../a']) {
    writeFileSync(join(path, 'backup.json'), JSON.stringify({ ...index, files: { ...index.files, [bad]: hash('x') } }))
    await assert.rejects(async () => restore(path, join(root(), 'bad')), /BAD_BACKUP_PATH/, bad)
  }
})
test('migrate schema 1 to current, reject busy writer', localOnly, async () => {
  const target = root(),
    path = join(target, 'studio.sqlite')
  const db = new DatabaseSync(path)
  const sql = readFileSync(new URL('../001-catalog.sql', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  db.exec(
    'create table schema_migrations(version integer primary key, checksum text, applied integer);' + sql,
  )
  db.prepare('insert into schema_migrations values(1,?,0)').run(hash(sql))
  db.exec("insert into projects values('legacy',0)")
  db.close()
  const s = await LocalStore.open(target),
    busy = new DatabaseSync(path)
  try {
    assert.equal((await s.project('legacy')).id, 'legacy')
    assert.equal(readdirSync(target).filter((name) => name.startsWith('before-v2-')).length, 1)
    assert.equal((await verifyStore(s)).counts.schema_migrations, 7)
    busy.exec('begin immediate')
    s.db.exec('pragma busy_timeout=20')
    await assert.rejects(async () => init(s, p), /locked/)
  } finally {
    busy.close()
    await s.close()
  }
})
test('restart and restore a crashed worker, preserve same-named assets in different projects', localOnly, async (t) => {
  const { s } = await setup(t)
  assert(s instanceof LocalStore)
  const other = await init(s, 'bravo')
  await loadRevision(s, 'bravo', r.asset, other, input(44))
  const j = await submit(s, p, 'crash', r)
  const a = (await claim(s, p, 'offline'))!
  const path = join(root(), 'safe'),
    dest = join(root(), 'copy')
  await snapshot(s, path)
  await restore(path, dest)
  const restored = await LocalStore.open(dest)
  try {
    assert.notEqual((await inspect(restored, p, r.asset, 1)).hash, (await inspect(restored, 'bravo', r.asset, 1)).hash)
    assert.equal((await status(restored, p, j.id)).status, 'queued')
    await assert.rejects(async () => status(restored, 'bravo', j.id), /NOT_FOUND/)
    const b = (await claim(restored, p, 'resumed'))!
    assert.equal(b.attempt, 2)
    await assert.rejects(
      async () =>
        attempt(restored, p, j.id, 'heartbeat', { worker: a.worker, attempt: a.attempt, token: a.token }),
      /LEASE_LOST/,
    )
  } finally {
    await restored.close()
  }
})
test('only what may be shared is published', async (t) => {
  const { s, contract } = await setup(t)
  const say = async (b: { bundle: string; preview: string }, step: string) =>
    decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview })
  // A file for testing, alone and as a part of something that may be shared: read and reviewed, never published.
  const alone = await prepare(s, p, r)
  await loadRevision(s, p, 'hero', contract, { ...input(5, 0, 'redistributable'), files: [{ name: 'hero.json', base64: 'e30=' }], dependencies: [r] })
  const mixed = await prepare(s, p, { asset: 'hero', rev: 1 })
  for (const b of [alone, mixed]) {
    await say(b, 'content')
    await assert.rejects(async () => say(b, 'publish'), /RIGHTS_DENIED/)
    await assert.rejects(async () => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  }
  // Refusing one needs no right to it.
  await decide(s, p, alone.bundle, { step: 'publish', decision: 'changes_requested', preview: alone.preview })
  // An approval from before the rule does not carry it through.
  await s.run('insert into approvals(project,bundle,step,preview,actor,decision,created) values(?,?,?,?,?,?,?)', p, mixed.bundle, 'publish', mixed.preview, 'local-owner', 'approved', Date.now())
  await assert.rejects(async () => publish(s, p, mixed.bundle, 1), /RIGHTS_DENIED/)
})
test('dependency revisions and latest approval govern publication', async (t) => {
  const { s, contract } = await setup(t, 'redistributable')
  const rootAsset = { asset: 'hero', rev: 1 }
  await loadRevision(s, p, rootAsset.asset, contract, {
    ...input(1, 0, 'redistributable'),
    files: [{ name: 'hero.json', base64: 'e30=' }],
    dependencies: [r],
  })
  const b = await prepare(s, p, rootAsset)
  assert.equal(b.summary.dependencies.length, 2)
  for (const step of ['content', 'publish'])
    await decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview })
  await decide(s, p, b.bundle, { step: 'content', decision: 'changes_requested', preview: b.preview })
  await assert.rejects(async () => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  await loadRevision(s, p, r.asset, contract, input(9, 1, 'redistributable'))
  await assert.rejects(async () => publish(s, p, b.bundle, 1), /STALE_CANDIDATE/)
})
