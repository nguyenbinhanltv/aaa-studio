import '../../../tests/lib/tmp.mjs'
import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { Store, hash } from '../db.ts'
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
function setup(t: TestContext, scope?: string) {
  const s = new Store(root()),
    contract = init(s, p)
  t.after(() => s.close())
  const v = loadRevision(s, p, r.asset, contract, input(1, 0, scope))
  return { s, v, contract }
}
test('isolation, idempotence, lock, concurrent edits, rights and stale reviews', (t) => {
  const { s, v, contract } = setup(t)
  assert.throws(() => new Store(s.root), /WRITER_BUSY/)
  assert.equal(loadRevision(s, p, r.asset, contract, input()).hash, v.hash)
  assert.equal(list(s, p).items.length, 1)
  const b = prepare(s, p, r)
  assert.throws(() => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  assert.throws(
    () => decide(s, p, b.bundle, { step: 'publish', preview: b.preview, decision: 'approved' }),
    /CONTENT/,
  )
  assert.throws(() => loadRevision(s, p, r.asset, contract, input(2)), /STALE_BASE/)
  loadRevision(s, p, r.asset, contract, input(2, 1, 'private'))
  assert.throws(() => prepare(s, p, r), /STALE/)
  assert.throws(() => prepare(s, p, { ...r, rev: 2 }), /RIGHTS/)
  const c = init(s, 'bravo')
  assert.throws(() => inspect(s, 'bravo', r.asset, 1), /NOT_FOUND/)
  loadRevision(s, 'bravo', r.asset, c, input(4))
  assert.throws(() => s.bytes('bravo', v.files[0].hash), /MISSING/)
  assert.throws(() => loadRevision(s, p, '../', contract, input()))
  assert.throws(() => loadRevision(s, p, r.asset, contract, { ...input(3, 2), dependencies: [r] }), /CYCLE/)
})
test('lease expiry and cancellation fence old workers', (t) => {
  const { s } = setup(t)
  const j = submit(s, p, 'one', r)
  assert.equal(submit(s, p, 'one', r).id, j.id)
  const a = claim(s, p, 'first')!
  assert.equal(claim(s, p, 'second'), null)
  expire(s, Date.now() + 40000)
  const b = claim(s, p, 'second')!
  const grant = (x: typeof a) => ({ attempt: x.attempt, worker: x.worker, token: x.token })
  assert.throws(() => attempt(s, p, j.id, 'complete', grant(a)), /LEASE_LOST/)
  assert.throws(() => attempt(s, p, j.id, 'complete', grant(b)), /WRONG_OUTPUT/)
  const result = { ...grant(b), report: j.payload.files }
  attempt(s, p, j.id, 'complete', result)
  attempt(s, p, j.id, 'complete', result)
  assert.equal(s.all('select * from job_outputs').length, 1)
  const next = submit(s, p, 'two', r)
  const task = claim(s, p, 'third')!
  assert.equal(cancel(s, p, next.id).status, 'cancelling')
  attempt(s, p, next.id, 'complete', { ...grant(task), report: j.payload.files })
  assert.equal(status(s, p, next.id).status, 'cancelled')
  assert.equal(s.all('select * from job_outputs').length, 1)
})
test('interrupted publication, verified restore, corruption & revocation', async (t) => {
  const { s } = setup(t, 'redistributable')
  const b = prepare(s, p, r)
  for (const step of ['content', 'publish'])
    decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview })
  const original = s.bytes.bind(s)
  let n = 0
  s.bytes = (...args) => {
    if (++n === 2) throw Error('ENOSPC')
    return original(...args)
  }
  assert.throws(() => publish(s, p, b.bundle, 1), /ENOSPC/)
  assert.throws(() => resolveRelease(s, p, r.asset, 1), /NOT_FOUND/)
  s.bytes = original
  reconcile(s)
  const out = resolveRelease(s, p, r.asset, 1)
  const path = join(root(), 'backup'),
    dest = join(root(), 'restored')
  const baseline = await snapshot(s, path)
  assert.deepEqual(restore(path, dest), baseline)
  assert.throws(() => restore(path, dest), /NEW_LOCAL/)
  const copy = new Store(dest)
  try {
    assert.deepEqual(verifyStore(copy), baseline)
    assert.equal(resolveRelease(copy, p, r.asset, 1).hash, out.hash)
    revoke(copy, p, r.asset, 1)
    assert.throws(() => resolveRelease(copy, p, r.asset, 1), /NOT_FOUND/)
  } finally {
    copy.close()
  }
  writeFileSync(join(path, 'studio.sqlite'), 'bad')
  assert.throws(() => restore(path, join(root(), 'invalid')), /BACKUP_CHECKSUM/)
})
test('a snapshot holds the characters, and a restore writes nowhere else', async (t) => {
  const { s } = setup(t)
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
  assert.deepEqual(restore(path, dest), state)
  for (const [name, text] of Object.entries(files)) assert.equal(readFileSync(join(dest, own, name), 'utf8'), text)
  for (const bad of [own + '../../../../out.txt', own + 'a//b', own + './a', own + 'a\\b', 'projects/alpha/other/a', '../a']) {
    writeFileSync(join(path, 'backup.json'), JSON.stringify({ ...index, files: { ...index.files, [bad]: hash('x') } }))
    assert.throws(() => restore(path, join(root(), 'bad')), /BAD_BACKUP_PATH/, bad)
  }
})
test('migrate schema 1 to current, reject busy writer', () => {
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
  const s = new Store(target),
    busy = new DatabaseSync(path)
  try {
    assert.equal(s.project('legacy').id, 'legacy')
    assert.equal(readdirSync(target).filter((name) => name.startsWith('before-v2-')).length, 1)
    assert.equal(verifyStore(s).counts.schema_migrations, 7)
    busy.exec('begin immediate')
    s.db.exec('pragma busy_timeout=20')
    assert.throws(() => init(s, p), /locked/)
  } finally {
    busy.close()
    s.close()
  }
})
test('restart and restore a crashed worker, preserve same-named assets in different projects', async (t) => {
  const { s } = setup(t)
  const other = init(s, 'bravo')
  loadRevision(s, 'bravo', r.asset, other, input(44))
  const j = submit(s, p, 'crash', r)
  const a = claim(s, p, 'offline')!
  const path = join(root(), 'safe'),
    dest = join(root(), 'copy')
  await snapshot(s, path)
  restore(path, dest)
  const restored = new Store(dest)
  try {
    assert.notEqual(inspect(restored, p, r.asset, 1).hash, inspect(restored, 'bravo', r.asset, 1).hash)
    assert.equal(status(restored, p, j.id).status, 'queued')
    assert.throws(() => status(restored, 'bravo', j.id), /NOT_FOUND/)
    const b = claim(restored, p, 'resumed')!
    assert.equal(b.attempt, 2)
    assert.throws(
      () =>
        attempt(restored, p, j.id, 'heartbeat', { worker: a.worker, attempt: a.attempt, token: a.token }),
      /LEASE_LOST/,
    )
  } finally {
    restored.close()
  }
})
test('only what may be shared is published; the test package only what is for testing', (t) => {
  const { s, contract } = setup(t)
  const say = (b: { bundle: string; preview: string }, step: string, actor?: string) =>
    decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview }, actor)
  // A file for testing, alone and as a part of something that may be shared: read and reviewed, never published.
  const alone = prepare(s, p, r)
  loadRevision(s, p, 'hero', contract, { ...input(5, 0, 'redistributable'), files: [{ name: 'hero.json', base64: 'e30=' }], dependencies: [r] })
  const mixed = prepare(s, p, { asset: 'hero', rev: 1 })
  for (const b of [alone, mixed]) {
    say(b, 'content')
    assert.throws(() => say(b, 'publish'), /RIGHTS_DENIED/)
    assert.throws(() => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  }
  // Refusing one needs no right to it.
  decide(s, p, alone.bundle, { step: 'publish', decision: 'changes_requested', preview: alone.preview })
  // The connector's test package keeps its way, and cannot take anything else with it.
  for (const step of ['content', 'publish']) say(alone, step, 'fixture-test')
  assert.equal(publish(s, p, alone.bundle, 1).manifest.files[0].scope, 'local-test')
  assert.throws(() => say(mixed, 'content', 'fixture-test'), /TEST_ONLY/)
  // An approval from before the rule does not carry it through.
  s.run('insert into approvals(project,bundle,step,preview,actor,decision,created) values(?,?,?,?,?,?,?)', p, mixed.bundle, 'publish', mixed.preview, 'local-owner', 'approved', Date.now())
  assert.throws(() => publish(s, p, mixed.bundle, 1), /RIGHTS_DENIED/)
})
test('dependency revisions and latest approval govern publication', (t) => {
  const { s, contract } = setup(t, 'redistributable')
  const rootAsset = { asset: 'hero', rev: 1 }
  loadRevision(s, p, rootAsset.asset, contract, {
    ...input(1, 0, 'redistributable'),
    files: [{ name: 'hero.json', base64: 'e30=' }],
    dependencies: [r],
  })
  const b = prepare(s, p, rootAsset)
  assert.equal(b.summary.dependencies.length, 2)
  for (const step of ['content', 'publish'])
    decide(s, p, b.bundle, { step, decision: 'approved', preview: b.preview })
  decide(s, p, b.bundle, { step: 'content', decision: 'changes_requested', preview: b.preview })
  assert.throws(() => publish(s, p, b.bundle, 1), /APPROVAL_REQUIRED/)
  loadRevision(s, p, r.asset, contract, input(9, 1, 'redistributable'))
  assert.throws(() => publish(s, p, b.bundle, 1), /STALE_CANDIDATE/)
})
