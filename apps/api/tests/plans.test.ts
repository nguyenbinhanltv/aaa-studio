// What a plan allows and what the night takes away (usage.ts, tidy.ts), on the server's store. Runs in
// tests/server-store.mjs, which starts the servers; how the Studio tells people is in tests/hosted-accounts.mjs.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { accountOn } from '../account.ts'
import { bringBack } from '../bring-back.ts'
import { Bucket } from '../bucket.ts'
import type { Note } from '../notes.ts'
import { People } from '../people.ts'
import { days, PLANS } from '../plans.ts'
import { connect, ServerStore } from '../postgres.ts'
import { STATE } from '../registry.ts'
import { eraseAccount, shorten, tidy, trim } from '../tidy.ts'
import { guardOf, useOf, within } from '../usage.ts'
import { servers } from './kept.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [{ RowShelf }, characters, sample, { copyOf }] = await Promise.all(['apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/characters.mjs', 'tests/lib/avatar-sample.mjs', 'tests/lib/servers.mjs'].map(load))
const MB = 1e6, DAY = days(1), NOBODY = '0'.repeat(64)

test('the limits: up to them and no further, a small step a tenth over, and never against somebody who takes away', () => {
  const free = PLANS.free, at = (mb: number, projects = 1, characters = 0) => ({ bytes: mb * MB, projects, characters })
  const says = (was: ReturnType<typeof at>, now: ReturnType<typeof at>) => {
    try {
      within(free, was, now)
      return 'yes'
    } catch (e) {
      return (e as Error).message
    }
  }
  assert.equal(says(at(480), at(500)), 'yes')
  assert.equal(says(at(480), at(505)), 'PLAN_STORAGE')
  assert.equal(says(at(499), at(501)), 'yes') // the document itself, so that a full account can be emptied
  assert.equal(says(at(549), at(551)), 'PLAN_STORAGE')
  assert.equal(says(at(9000), at(8999)), 'yes') // Premium is over: reading and taking away go on
  assert.equal(says(at(9000), at(9000)), 'yes')
  assert.equal(says(at(9000), at(9001)), 'PLAN_STORAGE')
  assert.equal(says(at(1, 1), at(1, 2)), 'yes')
  assert.equal(says(at(1, 2), at(1, 3)), 'PLAN_PROJECTS')
  assert.equal(says(at(1, 9), at(1, 9)), 'yes')
  assert.equal(says(at(1, 1, 1), at(1, 1, 2)), 'PLAN_CHARACTERS')
  assert.equal(says(at(1, 1, 5), at(1, 1, 4)), 'yes')
})

if (!servers) test('plans on the server', { skip: 'node tests/server-store.mjs starts the servers it needs' }, () => {})
else {
  const { app, owner, bucket } = servers
  const pools = [connect(app, 4), connect(app, 4)], people = new People(pools[0])
  after(() => Promise.all(pools.map((p) => p.end())))
  /** A person's account, as two servers have it. */
  async function person(role = 'member') {
    const id: string = randomUUID()
    await pools[0].query('insert into people.accounts(id,name,email,email_verified,role,agreed_at) values($1,$2,$3,true,$4,now())', [id, 'Người', id + '@example.com', role])
    const homes = pools.map((pool) => {
      const store = new ServerStore(pool, id, new Bucket(bucket, id))
      store.guard = guardOf(id)
      return accountOn(store)
    })
    return { id, homes, home: homes[0], store: homes[0].store }
  }
  const glb = (name: string) => {
    const text = JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{}] })
    const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
    ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
    return Buffer.concat([head, json])
  }
  const told = (all: PromiseSettledResult<unknown>[]) => all.map((r) => (r.status === 'fulfilled' ? 'done' : r.reason.message)).sort()

  const over = (id: string) => pools[0].query("update people.grants set starts=starts-interval '15 days', ends=ends-interval '15 days' where account=$1", [id])

  test('two servers at once: of two last projects one is made, and Premium opens the door', async () => {
    const { id, homes, home } = await person()
    await home.create({ name: 'Một' })
    assert.deepEqual(told(await Promise.allSettled(homes.map((h, i) => h.create({ name: 'Hai ' + i })))), ['PLAN_PROJECTS', 'done'])
    assert.equal((await home.projects()).length, 2)
    await people.give(id, 6)
    assert.deepEqual(told(await Promise.allSettled(homes.map((h, i) => h.create({ name: 'Ba ' + i })))), ['done', 'done'])
    // Given again it goes on from its end; ended, it is over at once and nothing is lost.
    await people.give(id, 6)
    const { until } = (await people.person(id))!
    assert(Math.abs(until!.getTime() - Date.now() - 365 * DAY) < 5 * DAY, String(until))
    // For two weeks its limits stay.
    await people.endPremium(id)
    const ended = (await people.person(id))!
    assert.deepEqual([ended.plan, ended.until! <= new Date()], ['premium', true])
    await over(id)
    assert.deepEqual([(await people.person(id))!.plan, (await people.person(id))!.until], ['free', null])
    await assert.rejects(home.create({ name: 'Năm' }), /PLAN_PROJECTS/)
    assert.equal((await home.projects()).length, 4)
  })

  test('a full account: nothing half saved, the model that was refused is nowhere, and deleting makes room', async () => {
    const { id, home, store } = await person(), rows = new ServerStore(pools[0], id, store.files) // without the limits
    const { id: p } = await home.create({ name: 'Đầy' })
    const ask = async (input?: unknown) => (await home.editor(input, p, undefined)) as any
    // A file of 499 MB as far as the rows know.
    const fill = (bytes: number) => rows.tx((t) => t.run('insert into blobs(project,hash,bytes) values(?,?,?) on conflict(tenant,project,hash) do update set bytes=excluded.bytes', p, NOBODY, bytes))
    const send = async (big: number) => {
      const { revision: base, state } = await ask()
      return ask({ action: 'save', base, state, upload: { label: 'Mẫu', base64: glb('x'.repeat(big)).toString('base64') } })
    }
    await fill(499 * MB)
    const before = await ask()
    await assert.rejects(send(3 * MB), /PLAN_STORAGE/)
    assert.deepEqual([(await ask()).revision, (await store.all("select 1 from assets where asset like 'local-%'")).length], [before.revision, 0])
    await ask({ action: 'save', base: before.revision, state: { ...before.state, note: 'vẫn ghi được' } })
    await fill(549 * MB)
    await assert.rejects(ask({ action: 'save', base: before.revision + 1, state: { ...before.state, note: 'x'.repeat(4000) + 'và '.repeat(1e5) } }), /PLAN_STORAGE|BAD_INPUT|too/i)
    await fill(1)
    assert.equal((await send(3 * MB)).state.models.length, 1)
  })

  test('a night: a deleted model and character go when their time is over, the history to its length, and what is in use stays', async () => {
    const { home, store } = await person()
    const { id: p } = await home.create({ name: 'Cũ dần' })
    const ask = async (input?: unknown) => (await home.editor(input, p, undefined)) as any
    let doc = await ask()
    const save = async (state: object, more = {}) => (doc = await ask({ action: 'save', base: doc.revision, state: { ...doc.state, ...state }, ...more }))
    const upload = (label: string) => save({}, { upload: { label, base64: glb(label).toString('base64') } })
    await upload('Giữ')
    await upload('Bỏ')
    const [kept, gone] = doc.state.models
    await save({ models: [kept], note: 'trước khi làm lại' })
    const reset = doc.revision
    doc = await ask({ action: 'reset', base: reset })
    doc = await ask({ action: 'restore', base: doc.revision, revision: reset })
    for (let i = 0; i < 15; i++) await save({ note: 'lần ' + i })
    const last = doc.revision, newest = Array.from({ length: 10 }, (_, i) => last - 9 + i)
    const shelf = new RowShelf(store, p)
    const c = await characters.createCharacter(shelf, { name: 'Bỏ' })
    await characters.trashCharacter(shelf, c)
    await characters.createCharacter(shelf, { name: 'Giữ' })
    const revisions = async () => (await store.all("select rev from asset_versions where project=? and asset=? order by rev", p, STATE)).map((r) => Number(r.rev))
    const deleted = async () => (await ask({ action: 'deleted' })).deleted.map((m: { id: string }) => m.id)

    // Within the seven days everything comes back, also with its name, which stands in an old revision; so does what was
    // there before a reset.
    await tidy(home, PLANS.free, Date.now() + 6 * DAY)
    assert.deepEqual(await deleted(), [gone.id])
    assert.equal((await ask({ action: 'deleted' })).deleted[0].label, 'Bỏ')
    assert.deepEqual(await revisions(), [2, reset, ...newest])
    assert.equal((await store.all('select 1 from characters')).length, 2)

    const did = await tidy(home, PLANS.free, Date.now() + 8 * DAY)
    assert.equal(did.deleted, 2)
    assert.deepEqual(await deleted(), [])
    await assert.rejects(home.model(p, gone.id, undefined), /NOT_FOUND/)
    assert.deepEqual((await store.all('select id from characters')).length, 1)
    await tidy(home, PLANS.free, Date.now() + 8 * DAY)
    assert.deepEqual(await revisions(), [reset, ...newest])
    // The Studio goes on: the document, its model, and the way back from the reset.
    assert.equal((await ask()).state.note, 'lần 14')
    assert(await home.model(p, kept.id, undefined))
    assert.equal((await ask({ action: 'restore', base: last, revision: reset })).state.note, 'trước khi làm lại')
    await tidy(home, PLANS.free, Date.now() + 9 * DAY)
    // Every file that is named is there, and no other.
    const named = new Set((await store.all('select hash from blobs where project=?', p)).map((r) => String(r.hash)))
    const objects = (await store.files.list(`projects/${p}/objects`)).map((f) => f.name.split('/').at(-1)!)
    assert.deepEqual(objects.sort(), [...named].sort())
  })

  test('ninety days of history for Premium; and nothing is taken from the owner', async () => {
    const { home, store } = await person('owner')
    const { id: p } = await home.create({ name: 'Của chủ' })
    const ask = async (input?: unknown) => (await home.editor(input, p, undefined)) as any
    for (let i = 0; i < 12; i++) await ask({ action: 'save', base: i, state: { ...(await ask()).state, note: 'lần ' + i } })
    for (let i = 0; i < 3; i++) await home.create({ name: 'Nữa ' + i })
    assert.deepEqual(await tidy(home, undefined, Date.now() + 1000 * DAY), { deleted: 0, revisions: 0, unnamed: 0, versions: 0 })
    assert.equal(await shorten(store, p, PLANS.premium.history, Date.now() + 80 * DAY), 0)
    const now = Date.now() + 100 * DAY
    assert.ok((await shorten(store, p, PLANS.premium.history, now)) >= 10)
    assert.equal((await ask()).state.note, 'lần 11')
  })

  test('files taken away: up to half the storage, the oldest go first, and what is there is never touched', async () => {
    const { id } = await person(), files = new Bucket(bucket, id)
    const old = async () => (await files.versions()).filter((v) => !v.here && !v.mark)
    for (let i = 0; i < 6; i++) await files.put('projects/x/pictures/a', Buffer.alloc(1000, i))
    await files.put('projects/x/pictures/b', Buffer.alloc(1000, 9))
    await files.remove('projects/x/pictures/b')
    const all = (await old()).sort((a, b) => a.at - b.at)
    assert.equal(all.length, 6)
    assert.equal(await trim(files, 100_000), 0)
    assert.equal(await trim(files, 4000), 4) // 6 000 bytes are gone from view, 2 000 may stay
    assert.equal((await old()).length, 2)
    assert.equal((await files.get('projects/x/pictures/a'))[0], 5)
  })

  test('an account that leaves takes its own with it and nothing else', async () => {
    const [a, b] = [await person(), await person()]
    for (const { home, store } of [a, b]) {
      const { id: p } = await home.create({ name: 'Của tôi' })
      const doc = (await home.editor(undefined, p, undefined)) as any
      await home.editor({ action: 'save', base: 0, state: doc.state, upload: { label: 'M', base64: glb('m').toString('base64') } }, p, undefined)
      await characters.createCharacter(new RowShelf(store, p), { name: 'N' })
    }
    const before = await useOf(b.store)
    await eraseAccount(a.home)
    assert.deepEqual(await useOf(a.store), { bytes: 0, projects: 0, characters: 0 })
    assert.deepEqual(await a.store.files.versions(), [])
    assert.deepEqual(await useOf(b.store), before)
    assert.ok((await b.store.files.versions()).length > 0)
  })

  test('one account comes back as it was yesterday, with its files; the other goes on and nothing of it changes', async () => {
    const [a, b] = [await person(), await person()], admins = [connect(owner, 2)]
    const PICTURE = Buffer.from('a picture'), NOTE = 'n20261224-093000-abc'
    const work = async ({ home, store }: typeof a, name: string) => {
      const { id: p } = await home.create({ name })
      const { state } = (await home.editor(undefined, p, undefined)) as any
      const doc = (await home.editor({ action: 'save', base: 0, state, upload: { label: 'M', base64: glb(name).toString('base64') } }, p, undefined)) as any
      const c = await characters.createCharacter(new RowShelf(store, p), { name: 'N' })
      await characters.setThumbnail(new RowShelf(store, p), c, sample.png(4, 4))
      const notes = home.notes(p, false)
      await notes.change((all) => void all.push({ id: NOTE, status: 'new', text: 'của ' + name } as Note))
      await notes.keepPicture(NOTE, PICTURE)
      return { p, c, model: doc.state.models[0].id as string }
    }
    await people.give(a.id, 1)
    const [mine, others] = [await work(a, 'A'), await work(b, 'B')]
    const all = async ({ home }: typeof a, { p }: typeof mine) => [await home.projects(), await home.editor(undefined, p, undefined), await home.notes(p, false).load()]
    const yesterday = await all(a, mine)
    admins.push(connect(copyOf(servers!.container, owner), 2))
    try {
      // Since then: hers is damaged, with files gone; his goes on.
      await eraseAccount({ ...a.home, bucket: { versions: async () => [] } as unknown as Bucket })
      for (const f of await a.store.files.list('projects/' + mine.p)) await a.store.files.remove(f.name)
      await work(a, 'Sau đó')
      await b.home.editor({ action: 'save', base: 1, state: { ...((await b.home.editor(undefined, others.p, undefined)) as any).state, note: 'hôm nay' } }, others.p, undefined)
      const today = await all(b, others)

      const [to, from] = admins.map((pool) => new ServerStore(pool, a.id, new Bucket(bucket, a.id)))
      const said = await bringBack(from, to)
      assert.deepEqual([said.lost, said.rows.editor_projects, said.deleted > 2], [[], '1 → 1', true])
      assert.equal((await a.home.projects() as any)[0].name, 'Sau đó') // only told so far
      await bringBack(from, to, true)
      assert.deepEqual(await all(a, mine), yesterday)
      const kept = await a.home.model(mine.p, mine.model, undefined)
      assert((await a.store.files.get((kept as any).name)).equals(glb('A')))
      assert.deepEqual(await a.home.notes(mine.p, false).picture(NOTE), PICTURE)
      assert.deepEqual(await all(b, others), today)
      // The next numbers are free, and the night finds nothing to complain of.
      await work(a, 'Tiếp')
      await tidy(a.home, PLANS.premium)
      // A file gone for good stops it before anything is written.
      const [{ hash }] = await a.store.all('select hash from character_files')
      for (const v of await a.store.files.versions()) if (v.name.endsWith(hash)) await a.store.files.erase(v)
      const before = await all(a, mine)
      await assert.rejects(bringBack(from, to, true), /gone for good/)
      assert.deepEqual(await all(a, mine), before)
      // Whoever left is not brought back.
      await people.forget(a.id)
      await assert.rejects(bringBack(from, to, true), /Nobody has this account/)
    } finally {
      await Promise.all(admins.map((p) => p.end()))
    }
  })
}
