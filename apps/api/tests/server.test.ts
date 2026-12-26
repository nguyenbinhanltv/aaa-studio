// What only the server's store has: accounts that cannot see each other, two servers that write to one account, and files
// nobody names any more. Runs in tests/server-store.mjs, which starts the PostgreSQL and the SeaweedFS.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import pg from 'pg'
import { hash, nameOf, objectOf, type Store } from '../db.ts'
import { Bucket } from '../bucket.ts'
import { connect, migrate, ServerStore } from '../postgres.ts'
import { addAvatarVersion, indexAvatars, avatarIndex } from '../avatars.ts'
import { loadRevision, sweep } from '../catalog.ts'
import { demoId, editor } from '../editor.ts'
import { claim, submit } from '../jobs.ts'
import { decide, prepare, publish } from '../release.ts'
import { hearSaves } from '../saves.ts'
import { init } from '../server.ts'
import { servers } from './kept.ts'

const [{ RowShelf }, characters, projects, requests, early] = await Promise.all(
  ['apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/characters.mjs', 'apps/api/avatar/store/project-folder.mjs', 'apps/api/avatar/requests/store.mjs', 'pipelines/avatar/early-store.mjs'].map((f) => import(new URL('../../../' + f, import.meta.url).href)),
)

if (!servers) test('the server\'s store', { skip: 'node tests/server-store.mjs starts the servers it needs' }, () => {})
else {
  const { app, owner, bucket } = servers
  // Two of everything, as two servers have it.
  const pools = [connect(app, 4), connect(app, 4)]
  after(() => Promise.all(pools.map((p) => p.end())))
  const storeOf = (tenant: string, n = 0) => new ServerStore(pools[n], tenant, new Bucket(bucket, tenant))
  const both = (tenant = randomUUID() as string) => [storeOf(tenant, 0), storeOf(tenant, 1)] as const
  const told = (all: PromiseSettledResult<unknown>[]) => all.map((r) => (r.status === 'fulfilled' ? 'done' : r.reason.message)).sort()
  const input = (value: number, base = 0) => ({ source: 'test', base, scope: 'redistributable', proof: 'test', files: [{ name: 'a.json', base64: Buffer.from(JSON.stringify({ value })).toString('base64') }] })
  const glb = (name: string) => {
    const text = JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{}] })
    const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
    ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
    return Buffer.concat([head, json])
  }
  /** As a program that got hold of the Studio's own password would. */
  async function raw(tenant: string | null, sql: string, ...args: unknown[]) {
    const c = await pools[0].connect()
    try {
      await c.query('begin')
      if (tenant !== null) await c.query("select set_config('app.tenant',$1,true)", [tenant])
      return await c.query(sql, args)
    } finally {
      await c.query('rollback')
      c.release()
    }
  }

  test('two accounts with the same project: neither finds, changes or names a row of the other', async () => {
    const [mine, other] = [randomUUID(), randomUUID()]
    for (const [tenant, note] of [[mine, 'của tôi'], [other, 'của người khác']]) {
      const s = storeOf(tenant), c = await init(s, demoId)
      const { state } = (await editor(s, c)) as any
      await editor(s, c, { action: 'save', base: 0, state: { ...state, note } })
    }
    const note = async (tenant: string) => ((await editor(storeOf(tenant), await init(storeOf(tenant), demoId))) as any).state.note
    assert.deepEqual([await note(mine), await note(other)], ['của tôi', 'của người khác'])
    const { rows: tables } = await raw(null, "select tablename t from pg_tables where schemaname='public' and tablename<>'schema_migrations' order by 1")
    assert.ok(tables.length >= 28)
    for (const { t } of tables) {
      // Seen by an account: its own rows, whatever it asks. With no account named: none.
      const { rows } = await raw(mine, `select count(*) filter (where tenant=$1) own, count(*) filter (where tenant<>$1) others from ${t}`, mine)
      assert.equal(rows[0].others, 0, t)
      assert.equal((await raw(null, `select 1 from ${t}`)).rowCount, 0, t)
      assert.equal((await raw(mine, `delete from ${t} where tenant=$1`, other).catch(() => ({ rowCount: 0 }))).rowCount, 0, t)
    }
    await assert.rejects(raw(mine, "insert into projects(id,created,tenant) values('stolen',0,$1)", other), /row-level security/)
    await assert.rejects(raw(mine, 'update projects set tenant=$1', other), /row-level security/)
    await assert.rejects(raw(null, "insert into projects(id,created) values('nobody',0)"), /null value|row-level security/)
    // Nor may the Studio's own role change the rule.
    for (const sql of ['alter table projects disable row level security', 'drop policy own on projects', 'drop table notes', 'update schema_migrations set version=9', 'set role studio_migrate', 'create table mine(x int)'])
      await assert.rejects(raw(mine, sql), /must be owner|permission denied/, sql)
    // Files: a name cannot leave the account's own part of the bucket.
    const files = new Bucket(bucket, mine)
    for (const name of ['../' + other + '/projects/x', 'projects/../../x', 'projects//x', '']) await assert.rejects(files.get(name), /BAD_PATH/, name)
    assert.throws(() => new Bucket(bucket, '../' + other), /BAD_PATH/)
  })

  test('the tables: those of SQLite, column for column, with the account first in every key and the rule on every one', async () => {
    const db = new DatabaseSync(':memory:')
    const dir = new URL('../', import.meta.url)
    for (const f of readdirSync(dir).filter((f) => /^\d{3}-.+\.sql$/.test(f)).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'))
    // What is a folder on a person's computer has tables here only.
    const folders = ['002-workshop.sql', '003-move.sql'].flatMap((f) => readFileSync(new URL('postgres/' + f, dir), 'utf8').match(/(?<=^create table )\w+/gm)!)
    assert.equal(folders.length, 6)
    const local = db.prepare("select t.name || '.' || c.name || ' ' || lower(c.type) col from sqlite_master t join pragma_table_info(t.name) c where t.type='table' and t.name not like 'sqlite%'").all().map((r) => String(r.col))
    const c = new pg.Client({ connectionString: owner })
    await c.connect()
    try {
      const { rows } = await c.query("select table_name || '.' || column_name || ' ' || case when data_type='bigint' then 'integer' when data_type='json' then 'text' else data_type end col from information_schema.columns where table_schema='public' and table_name<>'schema_migrations' and column_name not in ('tenant','rowid')")
      assert.deepEqual(rows.map((r) => r.col).filter((col) => !folders.includes(col.split('.')[0])).sort(), local.sort())
      const { rows: open } = await c.query("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname<>'schema_migrations' and not (relrowsecurity and relforcerowsecurity)")
      assert.deepEqual(open, [])
      const { rows: keys } = await c.query("select conrelid::regclass::text t, conname, contype from pg_constraint k where contype in ('p','u','f') and connamespace='public'::regnamespace and conrelid<>'schema_migrations'::regclass and conkey[1] <> (select attnum from pg_attribute where attrelid=k.conrelid and attname='tenant')")
      assert.deepEqual(keys, [], 'a key that does not begin with the account')
      const { rows: words } = await c.query("select c.conrelid::regclass::text t, a.attname from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey) where c.contype='p' and c.connamespace='public'::regnamespace and a.atttypid='text'::regtype and a.attcollation<>(select oid from pg_collation where collname='C')")
      assert.deepEqual(words, [], 'a key ordered as words, not as bytes')
      // Again changes nothing; two at once wait for each other.
      assert.deepEqual(await Promise.all([migrate(owner), migrate(owner)]), Array(2).fill(readdirSync(new URL('../postgres/', import.meta.url)).length))
    } finally {
      await c.end()
    }
  })

  test('two servers write to one account: one document, one number for each, and each job once', async () => {
    const [a, b] = both(), c = await init(a, demoId)
    // Saves.
    const { state } = (await editor(a, c)) as any
    for (const base of [0, 1, 2, 3]) {
      const save = (s: Store, note: string) => editor(s, c, { action: 'save', base, state: { ...state, note }, upload: { label: note, base64: glb(note + base).toString('base64') } })
      assert.deepEqual(told(await Promise.allSettled([save(a, 'một'), save(b, 'hai'), save(a, 'ba'), save(b, 'bốn')])), ['STALE_BASE', 'STALE_BASE', 'STALE_BASE', 'done'])
      const now = (await editor(b, c)) as any
      assert.deepEqual([now.revision, now.state.models.at(-1).label], [base + 1, now.state.note])
    }
    // The same content from both: one version.
    const load = (s: Store) => loadRevision(s, demoId, 'thing', c, input(1))
    const [x, y, z] = await Promise.all([load(a), load(b), load(a)])
    assert.deepEqual([x.rev, y.rev, z.rev, y.hash, z.hash], [1, 1, 1, x.hash, x.hash])
    // A release number.
    const made = await prepare(a, demoId, { asset: 'thing', rev: 1 })
    for (const step of ['content', 'publish']) await decide(b, demoId, made.bundle, { step, decision: 'approved', preview: made.preview })
    const published = await Promise.allSettled([publish(a, demoId, made.bundle, 1), publish(b, demoId, made.bundle, 1)])
    assert.ok(told(published).includes('done'), JSON.stringify(told(published)))
    assert.deepEqual(await b.all('select version,status from releases'), [{ version: 1, status: 'published' }])
    // Finished versions of a character.
    await indexAvatars(a, demoId, [{ id: 'c_aaaaaaaa', name: 'Mẫu', step: 'finish', level: 4, finished: true, updatedAt: '2026-12-24T00:00:00Z' } as any], null)
    await Promise.all(Array.from({ length: 8 }, (_, i) => addAvatarVersion(i % 2 ? a : b, demoId, 'c_aaaaaaaa', glb('bản ' + i))))
    assert.deepEqual((await avatarIndex(a, demoId))[0].versions.map((v) => v.version), [8, 7, 6, 5, 4, 3, 2, 1])
    // Jobs: six workers, four jobs.
    for (const key of ['1', '2', '3', '4']) await submit(a, demoId, 'job-' + key, { asset: 'thing', rev: 1 })
    const taken = await Promise.all(Array.from({ length: 6 }, (_, i) => claim(i % 2 ? a : b, demoId, 'worker-' + i)))
    const got = taken.filter((j) => j !== null).map((j) => j.job)
    assert.deepEqual([got.length, new Set(got).size], [4, 4])
  })

  test('a model deleted for good on one server while the other puts it back: the document never names a file that is gone', async () => {
    const [a, b] = both(), c = await init(a, demoId)
    const ask = async (s: Store, input?: unknown) => (await editor(s, c, input)) as any
    const seen = new Set<string>()
    for (let n = 0; n < 12; n++) {
      let doc = await ask(a)
      doc = await ask(a, { action: 'save', base: doc.revision, state: doc.state, upload: { label: 'Hộp', base64: glb('hộp ' + n).toString('base64') } })
      const model = doc.state.models.at(-1), without = { ...doc.state, models: doc.state.models.filter((m: any) => m.id !== model.id) }
      doc = await ask(a, { action: 'save', base: doc.revision, state: without })
      const [purged, back] = await Promise.allSettled([ask(a, { action: 'purge', id: model.id }), wait(n % 4).then(() => ask(b, { action: 'save', base: doc.revision, state: { ...without, models: [...without.models, model] } }))])
      seen.add(told([purged]) + ' ' + told([back]))
      // One of the two came first, and the other was told.
      assert.ok([['done', 'UNKNOWN_MODEL'], ['MODEL_IN_USE', 'done']].some(([p, s]) => told([purged])[0] === p && told([back])[0] === s), [...seen].join())
      for (const m of (await ask(b)).state.models) await ask(b, { action: 'model', id: m.id })
    }
    // The same bytes uploaded while the model that held them is deleted.
    for (let n = 0; n < 8; n++) {
      const file = glb('cùng tệp ' + n).toString('base64')
      let doc = await ask(a)
      const kept = doc.state.models
      doc = await ask(a, { action: 'save', base: doc.revision, state: doc.state, upload: { label: 'Cũ', base64: file } })
      const id = doc.state.models.at(-1).id
      doc = await ask(a, { action: 'save', base: doc.revision, state: { ...doc.state, models: kept } })
      const [, again] = await Promise.all([ask(a, { action: 'purge', id }), wait(n % 3).then(() => ask(b, { action: 'save', base: doc.revision, state: doc.state, upload: { label: 'Mới', base64: file } }))])
      assert.equal((await ask(a, { action: 'model', id: again.state.models.at(-1).id })).base64, file)
    }
  })

  test('two accounts never wait for each other, and one that waits too long is told that the store is busy', async () => {
    const [a, b] = both(), other = storeOf(randomUUID())
    let release = () => {}
    const held = a.tx(async (t) => {
      await t.run("insert into projects values('one',0)")
      await new Promise<void>((ok) => (release = ok))
    })
    while ((await a.get("select 1 from pg_locks where locktype='advisory' and granted")) === undefined) await wait(5)
    await other.run("insert into projects values('one',0)")
    // Reading waits for nobody, and does not see what is not done yet.
    assert.deepEqual(await b.all('select id from projects'), [])
    await assert.rejects(b.look((t) => t.run("insert into projects values('three',0)")), /read-only transaction/)
    let done = false
    const second = b.run("insert into projects values('two',0)").then(() => (done = true))
    await wait(100)
    assert.equal(done, false)
    // Who looks sees one moment, whatever ends meanwhile.
    await b.look(async (t) => {
      assert.equal((await t.all('select id from projects')).length, 0)
      release()
      await Promise.all([held, second])
      assert.equal((await t.all('select id from projects')).length, 0)
    })
    assert.deepEqual((await b.all('select id from projects order by id')).map((r) => r.id), ['one', 'two'])
  })

  test('a save on one server is heard on the other, by its own account alone, also after the line was cut', async () => {
    const [a, b] = both(), other = storeOf(randomUUID())
    const line = hearSaves(app), heard: string[] = []
    const contracts = [await init(a, demoId), await init(other, demoId)]
    const save = async (s: Store, contract: string, by: string) => {
      const { state, revision } = (await editor(s, contract)) as any
      await editor(s, contract, { action: 'save', base: revision, state: { ...state, note: by + revision } }, demoId, by)
    }
    const until = async (n: number) => {
      for (let i = 0; heard.length < n && i < 500; i++) await wait(10)
      await wait(50)
      return heard
    }
    try {
      await save(a, contracts[0], 'trước')
      const stop = line.of(b).add(demoId, (x) => heard.push(x.revision + ' ' + x.by))
      assert.deepEqual(await until(1), ['1 trước'])
      await save(other, contracts[1], 'người khác')
      await save(a, contracts[0], 'một')
      assert.deepEqual(await until(2), ['1 trước', '2 một'])
      const cut = await raw(null, "select pg_terminate_backend(pid) gone from pg_stat_activity where application_name='aaa-studio-saves'")
      assert.deepEqual(cut.rows, [{ gone: true }])
      await save(a, contracts[0], 'khi mất đường')
      assert.deepEqual((await until(3)).slice(2), ['3 khi mất đường'])
      await save(b, contracts[0], 'sau')
      assert.deepEqual((await until(4)).slice(3), ['4 sau'])
      stop()
      await save(a, contracts[0], 'không ai nghe')
      assert.equal((await until(4)).length, 4)
    } finally {
      await line.close()
    }
  })

  test('the workshop on two servers: every small save is kept, one request runs, and no file goes that a character names', async () => {
    const [a, b] = both(), shelf = [new RowShelf(a, demoId), new RowShelf(b, demoId)]
    const id: string = await characters.createCharacter(shelf[0], { name: 'Mẫu' })
    const count = (path: string, by: { character(id: string): any }) => early.updateCharacter(by.character(id), (p: any) => void (p.app = { ...p.app, [path]: (p.app?.[path] ?? 0) + 1 }), { retries: 50 })
    await Promise.all(Array.from({ length: 12 }, (_, i) => count(i % 3 ? 'x' : 'y', shelf[i % 2])))
    const at = async (n = 0) => (await projects.readProject(shelf[n].character(id))).project
    assert.deepEqual([(await at()).app.x, (await at(1)).app.y], [8, 4])

    // One request for the project, whichever server is asked; its reports come in by both.
    const stores = shelf.map((s) => requests.requestStore(s)), project = await at()
    const make = (n: number) => stores[n].create({ characterId: id, kind: 'image-fix', project })
    const made = await Promise.all([make(0), make(1), make(0), make(1)])
    const begun = await Promise.allSettled(made.map((r: { id: string }, i: number) => stores[(i + 1) % 2].begin(r.id)))
    assert.equal(begun.filter((r) => r.status === 'fulfilled').length, 1)
    const { id: running } = await stores[0].current()
    assert.equal((await stores[1].current()).stage, 'lock')
    await stores[1].progress(running, { step: 1, steps: 2, line: 'nửa chừng' })
    assert.equal((await stores[0].current()).line, 'nửa chừng')
    const ended = await Promise.allSettled([stores[0].complete(running, async () => {}), stores[1].cancel(running)])
    assert.deepEqual([ended.filter((r) => r.status === 'fulfilled').length, await stores[0].current()], [1, null])
    // The state from before stays when it was completed, and is gone when it was stopped; the papers say the same.
    assert.deepEqual([!!(await shelf[1].character(id).state('project.request.json')), (await stores[1].keptJobs()).has(id)], Array(2).fill(ended[0].status === 'fulfilled'))

    // The same bytes let go by one character while another, on the other server, takes them.
    const bytes = (n: number) => Buffer.from('cùng tệp ' + n), folder = nameOf(demoId, 'avatars', 'files')
    const other: string = await characters.createCharacter(shelf[1], { name: 'Hai' })
    for (let n = 0; n < 12; n++) {
      const one = shelf[0].character(id), two = shelf[1].character(other)
      await one.write('work/a.bin', bytes(n))
      await Promise.all([one.remove('work/a.bin'), wait(n % 4).then(() => two.write('work/b.bin', bytes(n)))])
      assert.deepEqual(await two.read('work/b.bin'), bytes(n))
    }
    // Only what a character names is left, and what a stopped save left goes after a week.
    const names = async () => (await a.files.list(folder)).map((f) => f.name)
    assert.deepEqual(await names(), [`${folder}/${hash(bytes(11))}`])
    await a.files.add(`${folder}/${hash('lost')}`, Buffer.from('lost'))
    assert.deepEqual([await shelf[0].sweep(), await shelf[1].sweep(Date.now() + 60000), (await names()).length], [0, 1, 1])
    // Another account sees none of it.
    const stranger = new RowShelf(storeOf(randomUUID()), demoId)
    assert.deepEqual([await stranger.ids(), await stranger.character(id).state(), await stranger.character(other).read('work/b.bin')], [[], null, null])
  })

  test('files left by a save that ended half way are swept after a week, and never one a row names', async () => {
    const s = storeOf(randomUUID()), c = await init(s, demoId)
    const { files: [{ hash: named }] } = await loadRevision(s, demoId, 'thing', c, input(1))
    const lost = Buffer.from('nobody names me'), at = objectOf(demoId, hash(lost))
    await s.files.add(at, lost)
    assert.equal(await sweep(s, demoId), 0)
    assert.equal(await s.files.has(at), true)
    assert.equal(await sweep(s, demoId, Date.now() + 60000), 1)
    assert.deepEqual([await s.files.has(at), (await s.files.list(nameOf(demoId, 'objects'))).map((f) => f.name)], [false, [objectOf(demoId, named)]])
  })
}
