// What a plan allows and what the night takes away (usage.ts, tidy.ts), on the server's store. Runs in
// tests/server-store.mjs, which starts the servers; how the Studio tells people is in tests/hosted-accounts.mjs.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempDisposableSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { accountOn } from '../account.ts'
import { bringBack } from '../bring-back.ts'
import { Bucket } from '../bucket.ts'
import type { Note } from '../notes.ts'
import { People } from '../people.ts'
import { days, PLACES, PLANS, REFERRAL, TRIAL } from '../plans.ts'
import { connect, ServerStore } from '../postgres.ts'
import { Premium } from '../premium.ts'
import { STATE } from '../registry.ts'
import { eraseAccount, shorten, tidy, trim } from '../tidy.ts'
import { MODEL_LIMIT } from '../uploads.ts'
import { guardOf, useOf, within } from '../usage.ts'
import { servers } from './kept.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [{ RowShelf }, characters, sample, { copyOf }, { kitOf }] = await Promise.all(['apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/characters.mjs', 'tests/lib/avatar-sample.mjs', 'tests/lib/servers.mjs', 'tests/lib/kit-zip.mjs'].map(load))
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
  const homeOf = (pool: (typeof pools)[0]) => (id: string) => {
    const store = new ServerStore(pool, id, new Bucket(bucket, id))
    store.guard = guardOf(id)
    return accountOn(store)
  }
  const [premium, second] = pools.map((pool) => new Premium(pool, new People(pool), homeOf(pool)))
  after(() => Promise.all(pools.map((p) => p.end())))
  /** A person's account, as two servers have it. */
  async function person(role = 'member') {
    const id: string = randomUUID()
    await pools[0].query('insert into people.accounts(id,name,email,email_verified,role,agreed_at) values($1,$2,$3,true,$4,now())', [id, 'Người', id + '@example.com', role])
    const homes = pools.map((pool) => homeOf(pool)(id))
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
    assert.equal(await premium.gift(id, 6), undefined)
    assert.deepEqual(told(await Promise.allSettled(homes.map((h, i) => h.create({ name: 'Ba ' + i })))), ['done', 'done'])
    // Given again it goes on from its end; ended, it is over at once and nothing is lost.
    await premium.gift(id, 6)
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

  test('a night: a deleted model, character and motion go when their time is over, the history to its length, and what is in use stays', async () => {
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
    // Of three motions the first two are one file.
    const createdAt = new Date().toISOString(), motions = async () => (await shelf.motions()).map((m: { id: string; takenOut?: string }) => [m.id, !!m.takenOut])
    for (const [id, file] of [['m_0000000001', 'bước'], ['m_0000000002', 'bước'], ['m_0000000003', 'chạy']]) await shelf.addMotion({ id, name: 'Đi', createdAt }, glb(file))
    for (const id of ['m_0000000002', 'm_0000000003']) await shelf.changeMotion(id, (m: object) => ({ ...m, takenOut: createdAt }))
    const stored = (await store.files.list(`projects/${p}/avatars/files`)).length
    const revisions = async () => (await store.all("select rev from asset_versions where project=? and asset=? order by rev", p, STATE)).map((r) => Number(r.rev))
    const deleted = async () => (await ask({ action: 'deleted' })).deleted.map((m: { id: string }) => m.id)

    // Within the seven days everything comes back, also with its name, which stands in an old revision; so does what was
    // there before a reset.
    await tidy(home, PLANS.free, Date.now() + 6 * DAY)
    assert.deepEqual(await deleted(), [gone.id])
    assert.equal((await ask({ action: 'deleted' })).deleted[0].label, 'Bỏ')
    assert.deepEqual(await revisions(), [2, reset, ...newest])
    assert.equal((await store.all('select 1 from characters')).length, 2)
    assert.deepEqual(await motions(), [['m_0000000001', false], ['m_0000000002', true], ['m_0000000003', true]])

    const full = (await useOf(store)).bytes
    const did = await tidy(home, PLANS.free, Date.now() + 8 * DAY)
    assert.equal(did.deleted, 4)
    // One file is gone and its bytes with it; the other is still the first motion's.
    assert.deepEqual(await motions(), [['m_0000000001', false]])
    assert.equal((await store.files.list(`projects/${p}/avatars/files`)).length, stored - 1)
    assert.deepEqual(await shelf.motion('m_0000000001'), glb('bước'))
    assert.ok(full - (await useOf(store)).bytes >= glb('chạy').length)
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

  const code = async (uses = 1, months = 6) => premium.code({ note: 'bạn bè', months, uses, days: 30 })
  const nobodyLarge = () => pools[0].query('delete from people.grants')

  test('every way to Premium: once for each account, a code for as many as it says, and longer than what is running', async () => {
    const [a, b, c] = [await person(), await person(), await person()]
    // Two clicks on two servers.
    assert.deepEqual((await Promise.all([premium.trial(a.id), second.trial(a.id)])).sort(), ['had', undefined])
    const trial = (await people.person(a.id))!
    assert.deepEqual([trial.plan, Math.round((+trial.until! - Date.now()) / DAY)], ['premium', TRIAL])
    const word = await code(2)
    assert.match(word, /^([A-HJ-NP-Z2-9]{4}-){2}[A-HJ-NP-Z2-9]{4}$/)
    assert.deepEqual((await Promise.all([a, b, c].map(({ id }, i) => [premium, second][i % 2].use(id, i ? ' ' + word.toLowerCase().replaceAll('-', '') : word)))).sort(), ['bad_code', undefined, undefined])
    assert.deepEqual(await premium.codes(), []) // used up
    const used = (await Promise.all([a, b, c].map(({ id }) => premium.grants(id)))).map((g) => g.filter((x) => x.source === 'code').length)
    assert.deepEqual(used.toSorted(), [0, 1, 1])
    const more = await code(9, 1), [who] = [b, c].filter((_, i) => used[i + 1])
    assert.deepEqual([await premium.use(who.id, more), await premium.use(who.id, more), await premium.use(who.id, 'ABCD-EFGH-JKMN'), await premium.use(who.id, '')], [undefined, 'had', 'bad_code', 'bad_code'])
    const until = (await people.person(who.id))!.until!
    assert(Math.abs(+until - Date.now() - 213 * DAY) < 4 * DAY, String(until)) // six months and one, one after the other
    const [{ hash, used: uses }] = await premium.codes()
    assert.equal(uses, 1)
    await premium.withdraw(hash)
    assert.equal(await premium.use((await person()).id, more), 'bad_code')
    assert.equal((await people.person(who.id))!.until!.getTime(), until.getTime())
    // The owner ends it: it is over, and what was had cannot be had again.
    await people.endPremium(a.id)
    await over(a.id)
    assert.deepEqual([(await people.person(a.id))!.plan, await premium.trial(a.id)], ['free', 'had'])
    await premium.gift(a.id)
    assert.equal(await premium.use(a.id, await code()), 'no_end')
    assert.equal(await premium.trial((await person('owner')).id), 'no_end')
  })

  test('no more large accounts than the disk has room for, and who is turned away has used nothing up', async () => {
    await pools[0].query('delete from people.accounts')
    await nobodyLarge()
    const [chu, ...rest] = [await person('owner'), ...(await Promise.all(Array.from({ length: PLACES.large + 2 }, () => person())))]
    // One was Premium and still holds what it made then.
    const [heavy, ...others] = rest
    const { id: p } = await heavy.home.create({ name: 'Nặng' })
    await new ServerStore(pools[0], heavy.id, heavy.store.files).tx((t) => t.run('insert into blobs(project,hash,bytes) values(?,?,?)', p, NOBODY, 3e9))
    const before = others.slice(0, PLACES.large - 3), [x, y, z] = others.slice(PLACES.large - 3)
    for (const { id } of before) assert.equal(await premium.trial(id), undefined)
    // The owner, the heavy one and those make one less than there is room for: of two at once one gets the last place.
    assert.deepEqual((await Promise.all([premium.trial(x.id), second.trial(y.id)])).sort(), ['full', undefined])
    const word = await code()
    assert.deepEqual([await premium.use(z.id, word), await premium.gift(z.id, 1)], ['full', 'full'])
    assert.deepEqual([(await premium.codes())[0].used, await premium.had(z.id)], [0, []])
    // The heavy one has its place already, and so has one whose Premium is running.
    assert.deepEqual([await premium.trial(heavy.id), await premium.gift(before[0].id, 1)], [undefined, undefined])
    await people.endPremium(before[0].id)
    assert.equal(await premium.use(z.id, word), 'full') // its days of grace
    await over(before[0].id)
    assert.equal(await premium.use(z.id, word), undefined)

    // Accounts and open invitations together.
    await pools[0].query("insert into people.accounts(id,name,email,email_verified,agreed_at) select gen_random_uuid(),'x',g||'@many.example',true,now() from generate_series(1,$1::int) g", [PLACES.all - 1 - rest.length - 1])
    assert(await people.invite({ note: 'vừa đủ' }))
    assert.equal(await people.invite({ note: 'quá' }), undefined)
    assert(await people.invite({ note: 'chủ', role: 'owner' }))
    await pools[0].query("delete from people.accounts where email like '%@many.example' or id<>all($1)", [[chu.id]])
  })

  test('a friend who came along: a month for both once a project is saved, once for each friend, six at most', async () => {
    await nobodyLarge()
    const host = await person(), came = await person()
    const come = async (id: string, friend: string) => assert(await people.take((await people.invite({ note: 'bạn', friend }))!, id))
    await come(came.id, host.id)
    const months = async (id: string) => (await premium.grants(id)).filter((g) => g.source === 'referral').length
    assert.deepEqual([await premium.brought(came.id), await premium.brought(host.id)], [true, false])
    const { id: p } = await came.home.create({ name: 'Đầu tiên' })
    assert.equal(await premium.friends(), 0) // made, and nothing saved in it
    const doc = (await came.home.editor(undefined, p, undefined)) as any
    await came.home.editor({ action: 'save', base: doc.revision, state: { ...doc.state, note: 'xong' } }, p, undefined)
    const given = await Promise.all([premium.friends(came.id), second.friends()])
    assert.equal(given[0] + given[1], 2)
    assert.deepEqual([await premium.friends(), await months(came.id), await months(host.id), await premium.brought(came.id)], [0, 1, 1, false])
    // Five more friends count, the sixth only for itself.
    for (let i = 0; i < REFERRAL.most; i++) {
      const next = await person()
      await come(next.id, host.id)
      const { id: p } = await next.home.create({ name: 'Của bạn' })
      const doc = (await next.home.editor(undefined, p, undefined)) as any
      await next.home.editor({ action: 'save', base: doc.revision, state: { ...doc.state, note: 'xong' } }, p, undefined)
      assert.equal(await premium.friends(), i < REFERRAL.most - 1 ? 2 : 1)
      await pools[0].query('delete from people.grants where account=$1', [next.id])
    }
    assert.equal(await months(host.id), REFERRAL.most)
    assert.equal(await premium.friends(), 0)
  })

  test('up and down between the plans loses nothing', async () => {
    await nobodyLarge()
    const { id, home, store } = await person()
    const ask = async (p: string, input?: unknown) => (await home.editor(input, p, undefined)) as any
    await premium.trial(id)
    const made: string[] = []
    for (let i = 0; i < 4; i++) made.push((await home.create({ name: 'Dự án ' + i })).id)
    const [p] = made
    let doc = await ask(p)
    const save = async (state: object, more = {}) => (doc = await ask(p, { action: 'save', base: doc.revision, state: { ...doc.state, ...state }, ...more }))
    for (const label of ['Giữ', 'Bỏ']) await save({}, { upload: { label, base64: glb(label).toString('base64') } })
    const [kept, gone] = doc.state.models
    for (let i = 0; i < 14; i++) await save({ note: 'lần ' + i })
    await save({ models: [kept] })
    const shelf = new RowShelf(store, p)
    for (const name of ['A', 'B', 'C']) await characters.createCharacter(shelf, { name })
    const everything = async () => {
      const revisions = (await store.all('select project,rev from asset_versions where asset=? order by project,rev', STATE)).map((r) => [r.project, Number(r.rev)])
      const deleted = (await ask(p, { action: 'deleted' })).deleted.map((m: { id: string }) => m.id)
      return { projects: await home.projects(), docs: await Promise.all(made.map((m) => ask(m))), revisions, deleted, use: await useOf(store) }
    }
    const top = await everything()
    assert.deepEqual([top.projects.length, top.revisions.length > 16, top.deleted, top.use.characters], [4, true, [gone.id], 3])

    // Premium ends, and its days of grace. The nights of the weeks after, on Free:
    const was = await premium.was(id)
    for (const day of [1, 20, 29]) await tidy(home, PLANS.free, Date.now() + day * DAY, was)
    assert.deepEqual(await everything(), top)
    await over(id) // the trial
    await over(id) // the days of grace
    assert.equal((await people.person(id))!.plan, 'free')
    // Everything is read and taken along; the document can be changed, a model taken out; nothing is added.
    assert(await home.model(p, kept.id, undefined))
    await save({ note: 'vẫn sửa được' })
    await assert.rejects(home.create({ name: 'Thứ năm' }), /PLAN_PROJECTS/)
    await assert.rejects(characters.createCharacter(shelf, { name: 'D' }), /PLAN_CHARACTERS/)
    // Up again, by a code: as it was, with room.
    assert.equal(await premium.use(id, await code()), undefined)
    await home.create({ name: 'Thứ năm' })
    await characters.createCharacter(shelf, { name: 'D' })
    // Only Premium's own time ends it: thirty days for what was deleted, ninety for the versions.
    await tidy(home, PLANS.free, Date.now() + 31 * DAY, was)
    assert.deepEqual((await ask(p, { action: 'deleted' })).deleted, [])
    await tidy(home, PLANS.free, Date.now() + 91 * DAY, was)
    assert.equal((await store.all('select 1 from asset_versions where project=? and asset=?', p, STATE)).length, 10)
    assert.equal((await ask(p)).state.note, 'vẫn sửa được')
  })

  test('a .charakit that the plan has no room for is refused before a file of it is stored', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-plans-'))
    const { home, store } = await person(), { id: p } = await home.create({ name: 'Của tôi' }), shelf = new RowShelf(store, p)
    const kit = (name: string, sizes: number[]) => {
      const file = join(tmp.path, name)
      writeFileSync(file, kitOf(sizes.map((size, i) => ({ data: Buffer.alloc(size * MB, name + i) }))))
      return file
    }
    const before = (await store.files.versions()).length
    const full = kit('full', [85, 85, 85, 85, 85, 85])
    assert.ok(statSync(full).size < 2 * MB) // what the plan says of one call does not hold it back
    await assert.rejects(characters.importCharacter(shelf, full), /PLAN_STORAGE/)
    assert.deepEqual([(await store.files.versions()).length, (await useOf(store)).bytes], [before, 0])

    // Two at once, each with room for itself alone: one stays, and nothing of the other.
    const both = await Promise.allSettled(['a', 'b'].map((name) => characters.importCharacter(shelf, kit(name, [10, 5]))))
    assert.deepEqual(both.map((r) => r.status).sort(), ['fulfilled', 'rejected'])
    assert.match(String((both.find((r) => r.status === 'rejected') as PromiseRejectedResult).reason), /PLAN_CHARACTERS/)
    assert.equal((await store.files.list(`projects/${p}/avatars/files`)).length, 2)
    assert.deepEqual(await useOf(store), { bytes: 15 * MB, projects: 1, characters: 1 })
    // Another one is refused without a file, too.
    const now = (await store.files.versions()).length
    await assert.rejects(characters.importCharacter(shelf, kit('c', [1])), /PLAN_CHARACTERS/)
    assert.equal((await store.files.versions()).length, now)
  })

  test('a model may be as large as the largest call', () => assert.equal(MODEL_LIMIT, PLANS.premium.file))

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
    await premium.gift(a.id, 1)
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
