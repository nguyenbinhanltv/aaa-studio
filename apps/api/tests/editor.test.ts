import '../../../tests/lib/tmp.mjs'
import { DatabaseSync } from 'node:sqlite'
import { writeFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { hash, nameOf, objectOf } from '../db.ts'
import { LocalStore } from '../local.ts'
import { localOnly, open, whole } from './kept.ts'
import { init, start, configuredProjects } from '../server.ts'
import { client, keyPath, project } from '../client.ts'
import { agentWork, editor, demoId, history, localEditor, savedAt } from '../editor.ts'
import { inboxOf, mayEdit, settings, type Work } from '../changes.ts'
import { register } from '../catalog.ts'
import { addAvatarVersion, indexAvatars, pickAvatarVersion } from '../avatars.ts'
import { createProject, listProjects } from '../projects.ts'
import { snapshot, restore, verifyStore } from '../backup.ts'
import { shorten } from '../tidy.ts'

const TRIANGLE = new URL('../../../tests/fixtures/projects/minimal/content/triangle.glb', import.meta.url)

test('model pictures: by the file, replaceable, only pictures, out of a backup', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-pictures-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input: unknown) => editor(s, contract, input) as any
    const [one, two] = ['a', 'b'].map((c) => c.repeat(64))
    const png = Buffer.from('89504e470d0a1a0a00', 'hex').toString('base64')
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]).toString('base64')
    assert.deepEqual(await ask({ action: 'pictures', hashes: [one] }), { pictures: {} })
    assert.deepEqual(await ask({ action: 'picture', hash: one, base64: png }), { saved: one })
    await ask({ action: 'picture', hash: one, base64: webp })
    await ask({ action: 'picture', hash: two, base64: png })
    assert.deepEqual(await ask({ action: 'pictures', hashes: [one, two, 'c'.repeat(64)] }), {
      pictures: { [one]: 'data:image/webp;base64,' + webp, [two]: 'data:image/png;base64,' + png },
    })
    await assert.rejects(async () => ask({ action: 'picture', hash: one, base64: Buffer.from('<svg/>').toString('base64') }), /BAD_PICTURE/)
    await assert.rejects(async () => ask({ action: 'picture', hash: one, base64: Buffer.alloc(128 * 1024 + 1, 1).toString('base64') }), /BODY_LIMIT/)
    await assert.rejects(async () => ask({ action: 'picture', hash: '../' + one.slice(3), base64: png }))
    assert.equal((await ask(undefined)).revision, 0)
    if (!(s instanceof LocalStore)) return
    await snapshot(s, join(tmp.path, 'save'))
    await restore(join(tmp.path, 'save'), join(tmp.path, 'restored'))
  } finally {
    await s.close()
  }
  const other = await LocalStore.open(join(tmp.path, 'restored'))
  try {
    assert.deepEqual(await editor(other, await init(other, demoId), { action: 'pictures', hashes: ['a'.repeat(64)] }), { pictures: {} })
  } finally {
    await other.close()
  }
})

/** A GLB of its JSON alone, as the store reads one. */
const glbOf = (doc: object) => {
  const json = Buffer.from(JSON.stringify(doc))
  const file = Buffer.concat([Buffer.alloc(20), json, Buffer.alloc((4 - (json.length % 4)) % 4, ' ')])
  file.write('glTF', 0)
  file.writeUInt32LE(2, 4)
  file.writeUInt32LE(file.length, 8)
  file.writeUInt32LE(file.length - 20, 12)
  file.write('JSON', 16)
  return file.toString('base64')
}
/** One with a mesh of `n` triangles, one bone and `clips` clips; `name` makes its bytes its own. */
const glb = (name: string, n: number, clips = 0) =>
  glbOf({
    asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }, {}],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], accessors: [{ count: 4 }, { count: n * 3 }],
    skins: [{ joints: [1] }], animations: Array.from({ length: clips }, () => ({})),
  })
test('model versions say what the Studio cannot read in the file, and the file is taken all the same', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-unread-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId), ask = async (input?: unknown) => editor(s, contract, input) as any
    const packed = glbOf({ asset: { version: '2.0' }, scenes: [], extensionsUsed: ['KHR_draco_mesh_compression'], extensionsRequired: ['KHR_draco_mesh_compression'] })
    let doc = await ask({ action: 'save', base: 0, state: (await ask()).state, upload: { label: 'Hộp', base64: glb('một', 2) } })
    const { id } = doc.state.models[0]
    doc = await ask({ action: 'save', base: doc.revision, state: doc.state, upload: { label: 'Hộp', replace: id, base64: packed } })
    assert.deepEqual((await ask({ action: 'versions', id })).versions.map((v: any) => v.unread), [[{ is: 'packed', with: ['Draco'] }], undefined])
    // The document tells no more of it than before.
    assert.deepEqual(doc.state.models, [{ id, label: 'Hộp', rev: 2 }])
  } finally {
    await s.close()
  }
})
test('model versions: listed with their numbers, gone back to, put back after a delete, deleted for good', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-versions-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => editor(s, contract, input) as any
    const save = async (state: any, upload?: unknown) => ask({ action: 'save', base: (await ask()).revision, state, ...(upload ? { upload } : {}) })
    const [one, two, three] = [glb('một', 2), glb('hai', 5, 1), glb('ba', 7)]
    let doc = await save((await ask()).state, { label: 'Hộp', base64: one })
    const { id } = doc.state.models[0]
    doc = await save(doc.state, { label: 'Hộp', replace: id, base64: two })
    assert.equal(doc.state.models[0].rev, 2)
    const listed = (await ask({ action: 'versions', id })).versions
    assert.deepEqual(
      listed.map((v: any) => [v.rev, v.hash, v.triangles, v.bones, v.clips]),
      [[2, hash(Buffer.from(two, 'base64')), 5, 1, 1], [1, hash(Buffer.from(one, 'base64')), 2, 1, 0]],
    )
    assert.deepEqual(await ask({ action: 'model', id, rev: 1 }), { base64: one })
    await assert.rejects(async () => ask({ action: 'model', id, rev: 3 }), /NOT_FOUND/)
    // Back to the first: no new version, and the next file is still the third.
    doc = await save({ ...doc.state, models: [{ id, label: 'Hộp', rev: 1 }] })
    assert.deepEqual([doc.state.models[0].rev, doc.modelHashes[id], (await ask({ action: 'versions', id })).versions.length], [1, hash(Buffer.from(one, 'base64')), 2])
    doc = await save(doc.state, { label: 'Hộp', replace: id, base64: three })
    assert.equal(doc.state.models[0].rev, 3)
    await assert.rejects(async () => save({ ...doc.state, models: [{ id, label: 'Hộp', rev: 9 }] }), /UNKNOWN_MODEL/)
    await assert.rejects(async () => save({ ...doc.state, models: [{ id: 'studio-editor', label: 'Hộp', rev: 1 }] }), /UNKNOWN_MODEL/)
    // Deleted: kept by its last name and version, and put back.
    doc = await save({ ...doc.state, models: [{ ...doc.state.models[0], label: 'Hộp lớn' }] })
    await assert.rejects(async () => ask({ action: 'purge', id }), /MODEL_IN_USE/)
    doc = await save({ ...doc.state, models: [] })
    const bytes = [one, two, three].reduce((n, f) => n + Buffer.from(f, 'base64').length, 0)
    assert.deepEqual((await ask({ action: 'deleted' })).deleted, [{ id, label: 'Hộp lớn', rev: 3, hash: hash(Buffer.from(three, 'base64')), versions: 3, bytes, inBackup: false }])
    doc = await save({ ...doc.state, models: [{ id, label: 'Hộp lớn', rev: 3 }] })
    assert.deepEqual((await ask({ action: 'deleted' })).deleted, [])
    // Another model holds the second file too: deleting this one for good leaves it that file.
    doc = await save(doc.state, { label: 'Bản sao', base64: two })
    const copy = doc.state.models.find((m: any) => m.id !== id)
    await ask({ action: 'picture', hash: hash(Buffer.from(one, 'base64')), base64: Buffer.from('89504e470d0a1a0a00', 'hex').toString('base64') })
    doc = await save({ ...doc.state, models: [copy] })
    const here = () => Promise.all([one, two, three].map((glb) => s.files.has(objectOf(demoId, hash(Buffer.from(glb, 'base64'))))))
    assert.deepEqual(await here(), [true, true, true])
    assert.deepEqual(await ask({ action: 'purge', id }), { freed: bytes - Buffer.from(two, 'base64').length })
    assert.deepEqual(await here(), [false, true, false])
    assert.deepEqual(await ask({ action: 'pictures', hashes: [hash(Buffer.from(one, 'base64'))] }), { pictures: {} })
    await assert.rejects(async () => ask({ action: 'purge', id }), /NOT_FOUND/)
    await assert.rejects(async () => save({ ...doc.state, models: [copy, { id, label: 'Hộp lớn', rev: 3 }] }), /UNKNOWN_MODEL/)
    // A backup that needs the model keeps it.
    await ask({ action: 'reset', base: (await ask()).revision })
    assert.equal((await ask({ action: 'deleted' })).deleted[0].inBackup, true)
    await assert.rejects(async () => ask({ action: 'purge', id: copy.id }), /MODEL_IN_BACKUP/)
    await whole(s)
  } finally {
    await s.close()
  }
})

test('what an agent changes: on the newest document, a model from the inbox, told, and undone', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-agents-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const work = (cmd: Work, who: 'user' | 'agent' = 'agent') => agentWork(s, contract, demoId, cmd, 'codex', who) as any
    const doc = async () => (await editor(s, contract)) as any
    assert.equal(await mayEdit(s, demoId), 'look')
    assert.deepEqual([(await work({ action: 'agents', may: 'edit' }, 'user')).may, await mayEdit(s, demoId)], ['edit', 'edit'])
    await s.files.put(inboxOf(demoId) + '/Thùng gỗ.glb', Buffer.from(glb('thùng', 3), 'base64'))
    const said = { author: 'An', source: 'a test', licence: 'CC0' }
    const crate = { change: 'model' as const, file: 'Thùng gỗ.glb'.normalize('NFD'), name: 'Thùng', ...said }
    const level = { change: 'level' as const, sound: 'swing', level: 0.5 }
    assert.deepEqual([(await work({ action: 'change', changes: [level, crate], try: true })).saved, (await doc()).revision], [false, 0])
    // Two models of one file are two models.
    const made = await work({ action: 'change', changes: [level, crate, { ...crate, name: 'Thùng nữa' }] })
    const { revision, state, modelRights } = await doc()
    assert.deepEqual([made.revision, revision, state.models.map((m: any) => m.label), state.cues], [1, 1, ['Thùng', 'Thùng nữa'], { swing: 0.5 }])
    assert.partialDeepStrictEqual(modelRights[state.models[0].id], { scope: 'private', ...said })
    const { inbox } = await settings(s, demoId, await savedAt(s, demoId, 1), 1, 'here')
    assert.ok(state.models.some((m: any) => m.id === inbox.files[0].model))
    await editor(s, contract, { action: 'save', base: 1, state: { note: 'Của tôi', removed: [], labels: {}, view: '', models: state.models } })
    assert.partialDeepStrictEqual((await work({ action: 'agents' }, 'user')).changes, [{ revision: 1, by: 'codex', undo: true, undone: false }])
    const back = await work({ action: 'undo', revision: 1 })
    assert.deepEqual([back.revision, back.left, (await doc()).state.note, (await doc()).state.models, (await doc()).state.cues], [3, [], 'Của tôi', [], {}])
    assert.partialDeepStrictEqual((await history(s, demoId)).revisions, [{ action: 'undo', undoes: 1, by: 'codex' }, {}, { action: 'change', changes: made.changes }])
    await assert.rejects(work({ action: 'undo', revision: 1 }), /ALREADY_UNDONE/)
    await whole(s)
  } finally {
    await s.close()
  }
})

test('rights: a file says who made it, a person says what it may be used for, and each change is a version', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-rights-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => editor(s, contract, input) as any
    const save = async (state: any, more: object = {}) => ask({ action: 'save', base: (await ask()).revision, state, ...more })
    const vrm = (name: string, extensions: object) => glbOf({ asset: { version: '2.0', generator: name }, scenes: [{}], extensions })
    const meta = { name: 'A', authors: ['An', '__CHARAKIT_REVIEW__', 'Bình'], references: ['https://example.test/a'], licenseUrl: 'https://vrm.dev/licenses/1.0/' }
    const add = async (label: string, base64: string) => (await save((await ask()).state, { upload: { label, base64 } })).state.models.at(-1).id as string
    const plain = await add('Hộp', glb('hộp', 2)),
      open = await add('Mở', vrm('mở', { VRMC_vrm: { meta: { ...meta, allowRedistribution: true } } })),
      shut = await add('Kín', vrm('kín', { VRMC_vrm: { meta } })),
      old = await add('Cũ', vrm('cũ', { VRM: { meta: { author: 'Chi', licenseName: 'CC_BY' } } })),
      never = await add('Cấm', vrm('cấm', { VRM: { meta: { author: 'Chi', licenseName: 'Redistribution_Prohibited' } } }))
    // Every new model is only for here, also one whose own terms let it go further.
    assert.deepEqual((await ask()).modelRights, {
      [plain]: { scope: 'private', author: '', source: '', licence: '', forbids: false },
      [open]: { scope: 'private', author: 'An, Bình', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: false },
      [shut]: { scope: 'private', author: 'An, Bình', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: true },
      [old]: { scope: 'private', author: 'Chi', source: '', licence: 'CC BY', forbids: false },
      [never]: { scope: 'private', author: 'Chi', source: '', licence: 'Redistribution prohibited', forbids: true },
    })
    const say = async (id: string, change: object) => {
      const { state, modelRights, modelHashes } = await ask()
      const { forbids: _, ...now } = modelRights[id]
      return save(state, { rights: [{ id, hash: modelHashes[id], ...now, ...change }] })
    }
    const rev = async (id: string) => (await ask()).state.models.find((m: any) => m.id === id).rev
    // May be shared: a maker, a licence, and a file that allows it. A refusal leaves nothing behind.
    const before = (await ask()).revision
    await assert.rejects(async () => say(plain, { scope: 'redistributable' }), /RIGHTS_INCOMPLETE/)
    await assert.rejects(async () => say(plain, { scope: 'redistributable', author: 'Tôi' }), /RIGHTS_INCOMPLETE/)
    for (const id of [shut, never]) await assert.rejects(async () => say(id, { scope: 'redistributable' }), /RIGHTS_FORBIDDEN/)
    await assert.rejects(async () => save((await ask()).state, { rights: [{ id: 'local-none', hash: (await ask()).modelHashes[plain], scope: 'private', author: '', source: '', licence: '' }] }), /UNKNOWN_MODEL/)
    await assert.rejects(async () => save((await ask()).state, { rights: [{ id: plain, hash: (await ask()).modelHashes[plain], scope: 'public', author: '', source: '', licence: '' }] }))
    await assert.rejects(async () => say(plain, { hash: (await ask()).modelHashes[open], author: 'Tôi' }), /RIGHTS_STALE/)
    assert.deepEqual([(await ask()).revision, await rev(plain), await rev(shut)], [before, 1, 1])
    // A change is a new version with the same file, and the list says what it was.
    await say(plain, { scope: 'redistributable', author: '  Tôi  ', licence: 'CC0' })
    assert.deepEqual([await rev(plain), (await ask()).modelRights[plain]], [2, { scope: 'redistributable', author: 'Tôi', source: '', licence: 'CC0', forbids: false }])
    const list = (await ask({ action: 'versions', id: plain })).versions
    assert.deepEqual(list.map((v: any) => [v.rev, v.rights.scope, v.hash === list[0].hash, v.forbids]), [[2, 'redistributable', true, false], [1, 'private', true, false]])
    assert.equal((await ask({ action: 'versions', id: shut })).versions[0].forbids, true)
    // Said again, it is no change; for testing asks for nothing.
    await say(plain, {})
    assert.equal(await rev(plain), 2)
    await say(shut, { scope: 'local-test' })
    assert.equal((await ask()).modelRights[shut].scope, 'local-test')
    await say(old, { scope: 'redistributable' })
    // A new file is only for here again. One that names nobody keeps the maker that was written.
    await save((await ask()).state, { upload: { label: 'Hộp', replace: plain, base64: glb('hộp hai', 3) } })
    assert.deepEqual((await ask()).modelRights[plain], { scope: 'private', author: 'Tôi', source: '', licence: 'CC0', forbids: false })
    await save((await ask()).state, { upload: { label: 'Cũ', replace: old, base64: vrm('mới', { VRMC_vrm: { meta: { ...meta, authors: ['Dũng'] } } }) } })
    assert.deepEqual((await ask()).modelRights[old], { scope: 'private', author: 'Dũng', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: true })
    // Back to an older version: its own record with it.
    await save({ ...(await ask()).state, models: (await ask()).state.models.map((m: any) => (m.id === plain ? { ...m, rev: 2 } : m)) })
    assert.equal((await ask()).modelRights[plain].scope, 'redistributable')
    // A changed record on an older version is the newest version, not the one after it.
    await say(plain, { licence: 'CC BY' })
    assert.deepEqual([await rev(plain), (await ask()).modelRights[plain].licence], [4, 'CC BY'])
    await whole(s)
  } finally {
    await s.close()
  }
})

test('characters: a finished one stands with the models, its versions are the workshop\'s, its rights are kept beside them', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-characters-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => editor(s, contract, input) as any
    const vrm = (name: string, more: object = {}) =>
      Buffer.from(glbOf({ asset: { version: '2.0', generator: name }, scenes: [{}], extensions: { VRMC_vrm: { meta: { name, authors: ['An'], licenseUrl: 'https://vrm.dev/licenses/1.0/', ...more } } } }), 'base64')
    const [done, early] = ['c_aaaaaaa1', 'c_aaaaaaa2']
    const index = async (...ids: string[]) =>
      indexAvatars(s, demoId, ids.map((id) => ({ id, name: 'Mẫu ' + id.at(-1), step: 'review', level: 1, finished: id === done, updatedAt: '2026-12-23T00:00:00Z' })) as any, null)
    await index(done, early)
    await addAvatarVersion(s, demoId, done, vrm('một', { allowRedistribution: true }))
    await addAvatarVersion(s, demoId, done, vrm('hai'))
    // One without a finished version is not listed; the version in use is the one that stands there.
    const list = async () => (await ask({ action: 'characters' })).characters
    const own = { scope: 'private', author: 'An', source: '', licence: 'https://vrm.dev/licenses/1.0/' }
    const [two, one] = (await ask({ action: 'versions', id: done })).versions
    assert.deepEqual([two.rev, two.forbids, one.rev, one.forbids, one.rights], [2, true, 1, false, own])
    assert.deepEqual(await list(), [{ id: done, label: 'Mẫu 1', rev: 2, hash: two.hash, versions: 2, rights: { ...own, forbids: true } }])
    assert.equal(hash(Buffer.from((await ask({ action: 'model', id: done })).base64, 'base64')), two.hash)
    assert.equal(hash(Buffer.from((await ask({ action: 'model', id: done, rev: 1 })).base64, 'base64')), one.hash)
    await assert.rejects(async () => ask({ action: 'model', id: done, rev: 3 }), /NOT_FOUND/)
    for (const id of [early, 'c_aaaaaaa9']) await assert.rejects(async () => ask({ action: 'versions', id }), /NOT_FOUND/)
    // Its rights are written for a file; the workshop's versions stay as they are.
    const say = async (file: string, change: object) => ask({ action: 'save', base: (await ask()).revision, state: (await ask()).state, rights: [{ id: done, hash: file, ...own, ...change }] })
    await assert.rejects(async () => say(two.hash, { scope: 'redistributable' }), /RIGHTS_FORBIDDEN/)
    await assert.rejects(async () => say('f'.repeat(64), { scope: 'local-test' }), /UNKNOWN_MODEL/)
    await say(two.hash, { scope: 'local-test' })
    await say(one.hash, { scope: 'redistributable', source: 'https://example.test/a' })
    assert.deepEqual((await ask()).state.models, [])
    assert.deepEqual((await ask({ action: 'versions', id: done })).versions.map((v: any) => [v.rev, v.rights.scope]), [[2, 'local-test'], [1, 'redistributable']])
    await pickAvatarVersion(s, demoId, done, 1)
    assert.deepEqual([(await list())[0].rev, (await list())[0].rights.scope, (await list())[0].rights.source], [1, 'redistributable', 'https://example.test/a'])
    // Said again, it is no change; said otherwise, the newest record counts.
    const kept = async () => (await s.one('select count(*) n from asset_versions where project=? and asset=?', demoId, done)).n
    await say(one.hash, { scope: 'redistributable', source: 'https://example.test/a' })
    assert.equal(await kept(), 2)
    await say(one.hash, {})
    assert.deepEqual([await kept(), (await list())[0].rights.scope], [3, 'private'])
    // Another version finished in the workshop starts at "only here"; a character deleted there is gone from the list.
    await addAvatarVersion(s, demoId, done, vrm('ba'))
    assert.deepEqual([(await list())[0].rev, (await list())[0].rights.scope], [3, 'private'])
    assert.deepEqual((await ask({ action: 'deleted' })).deleted, [])
    await whole(s)
    await index(early)
    assert.deepEqual(await list(), [])
  } finally {
    await s.close()
  }
})

test('local defaults, durable in-place edits, conflicting tabs, reversible reset and portable backup', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-project-'))
  const root = join(tmp.path, 'home')
  delete process.env.AAA_PROJECT
  delete process.env.AAA_PROJECTS
  // On a store of its own: the one in the home folder may hold projects.
  const home = process.env.AAA_HOME
  process.env.AAA_HOME = join(tmp.path, 'empty')
  try {
    assert.deepEqual(await configuredProjects(), [demoId])
  } finally {
    if (home === undefined) delete process.env.AAA_HOME
    else process.env.AAA_HOME = home
  }
  assert.throws(() => project())
  const s = await LocalStore.open(root)
  try {
    const contract = await init(s, demoId)
    assert.equal(contract, await init(s, demoId))
    assert.deepEqual(
      (await s.all('select id from projects')).map((p) => p.id),
      [demoId],
    )
    const initial = await editor(s, contract) as any
    assert.equal(initial.revision, 0)
    assert(!('savedAt' in JSON.parse(JSON.stringify(initial))), 'a project that was never saved has no time')
    const state = {
      ...initial.state,
      note: 'đã sửa',
      cues: { hit: 0.35 },
      presets: '{}',
      removed: ['test'],
    }
    const glb = readFileSync(TRIANGLE).toString(
      'base64',
    )
    const save = { action: 'save', base: 0, state, upload: { label: 'Bia', base64: glb } }
    const first = await editor(s, contract, save) as any
    assert.equal(first.revision, 1)
    assert.equal(first.state.models.length, 1)
    assert(Math.abs(Date.now() - first.savedAt) < 60000)
    assert.equal((await editor(s, contract) as any).savedAt, first.savedAt, 'reading does not change the time')
    await assert.rejects(async () => editor(s, contract, save), /STALE_BASE/)
    const id = first.state.models[0].id
    assert.deepEqual(first.modelHashes, { [id]: hash(Buffer.from(glb, 'base64')) })
    assert.deepEqual(await editor(s, contract, { action: 'model', id }), { base64: glb })
    await assert.rejects(
      async () => editor(s, contract, { ...save, base: 1, upload: { label: 'bad', base64: 'AQID' } }),
      /INVALID_GLB/,
    )
    await assert.rejects(async () => editor(s, contract, { action: 'restore', base: 1, revision: 2 }), /NO_BACKUP/)
    const reset = await editor(s, contract, { action: 'reset', base: 1 }) as any
    assert.deepEqual(reset.state, initial.state)
    assert.deepEqual(reset.modelHashes, {})
    assert.deepEqual(reset.backups, [1])
    assert.equal(reset.backupTimes.length, 1)
    assert(Math.abs(Date.now() - reset.backupTimes[0]) < 60000)
    await assert.rejects(async () => editor(s, contract, { action: 'model', id }), /NOT_FOUND/)
    await s.files.put(nameOf(demoId, 'annotations', 'notes.json'), '[]')
    await s.files.put(nameOf(demoId, 'annotations', 'shots', 'n20261221-000123-abc.jpg'), 'fixture')
    await snapshot(s, join(tmp.path, 'save'))
    await restore(join(tmp.path, 'save'), join(tmp.path, 'restored'))
  } finally {
    await s.close()
  }
  const other = await LocalStore.open(join(tmp.path, 'restored'))
  try {
    const c = await init(other, demoId)
    assert.equal(
      String(await other.files.get(nameOf(demoId, 'annotations', 'shots', 'n20261221-000123-abc.jpg'))),
      'fixture',
    )
    const saved = await editor(other, c, { action: 'restore', revision: 1, base: 2 }) as any
    assert.equal(saved.state.note, 'đã sửa')
    assert.equal(saved.state.models.length, 1)
    assert.equal(
      saved.modelHashes[saved.state.models[0].id],
      hash(readFileSync(TRIANGLE)),
    )
    assert.equal(saved.state.cues.hit, 0.35)
    assert.deepEqual(saved.state.removed, ['test'])
    assert.equal((await editor(other, c) as any).revision, 3)
    assert.equal((await other.all('select * from projects')).length, 1)
  } finally {
    await other.close()
  }
})
test('HU14: every save that is still kept can be read and brought back, and none is lost by it', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-saves-'))
  const s = await open(tmp.path)
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => (await editor(s, contract, input, demoId, 'Studio')) as any
    const saves = async (before?: number) => ask({ action: 'saves', before })
    const glb = readFileSync(TRIANGLE).toString('base64')
    let doc = await ask()
    const save = async (more: object, rest: object = {}) => (doc = await ask({ action: 'save', base: doc.revision, state: { ...doc.state, ...more }, ...rest }))
    assert.deepEqual(await saves(), { project: demoId, revisions: [], next: null })
    await save({ note: 'one' })
    await save({ note: 'two' }, { upload: { label: 'Crate', base64: glb } })
    const crate = doc.state.models[0].id
    await save({ note: 'three', labels: { [demoId]: 'Three' }, view: JSON.stringify({ item: 'model:' + crate }) }, { upload: { label: 'Barrel', base64: glb } })
    const third = doc.state
    await save({ note: 'four', models: third.models.slice(1), view: '' })
    for (let i = 5; i <= 10; i++) await save({ note: 'save ' + i })
    const before = await saves()
    assert.deepEqual(before.revisions.map((r: any) => [r.revision, r.by, r.action]), Array.from({ length: 10 }, (_, i) => [10 - i, 'Studio', 'save']))

    const read = await ask({ action: 'saved', revision: 3 })
    assert.deepEqual([read.state, read.gone, read.revision, read.savedAt], [third, [], 3, before.revisions[7].at])
    assert.equal(Object.keys(read.modelHashes).length, 2)
    assert.equal((await ask()).revision, 10, 'reading one saves nothing')
    doc = await ask({ action: 'restore', base: 10, revision: 3 })
    assert.deepEqual([doc.revision, doc.state], [11, third])
    const after = await saves()
    assert.deepEqual(after.revisions.slice(1), before.revisions)
    assert.equal(after.revisions[0].action, 'restore')
    // The one after the last, one that never was.
    for (const revision of [12, 99]) await assert.rejects(ask({ action: 'saved', revision }), /NO_BACKUP/)
    await assert.rejects(ask({ action: 'restore', base: 10, revision: 3 }), /STALE_BASE/)

    // A model that is gone for good is left out, and the view that stood on it.
    await save({ models: third.models.slice(1), view: '' })
    await ask({ action: 'purge', id: crate })
    const left = await ask({ action: 'saved', revision: 3 })
    assert.deepEqual([left.gone, left.state], [[{ id: crate, label: 'Crate' }], { ...third, models: third.models.slice(1), view: '' }])
    doc = await ask({ action: 'restore', base: 12, revision: 3 })
    assert.deepEqual(doc.state, left.state)
    assert.equal((await saves()).revisions.length, 13)
    // Deleted for good and come back from another Studio under its id, its versions count anew: the first is not the one an
    // older save named.
    const boat = third.models[1].id
    await s.tx((t) => t.run('update asset_versions set created=created+120000 where project=? and asset=?', demoId, boat))
    assert.deepEqual((await ask({ action: 'saved', revision: 3 })).gone.map((m: any) => m.id), [crate, boat])

    // One that was cleared away is in no list, and asking for it says so.
    await shorten(s, demoId, { last: 4 }, Date.now() + 1000 * 86400_000)
    const kept = (await saves()).revisions.map((r: any) => r.revision)
    assert.deepEqual(kept.slice(0, 4), [13, 12, 11, 10])
    assert(!kept.includes(5))
    await assert.rejects(ask({ action: 'saved', revision: 5 }), /NO_BACKUP/)
    await assert.rejects(ask({ action: 'restore', base: 13, revision: 5 }), /NO_BACKUP/)
    assert.equal((await ask()).revision, 13)

    // Fifty at a time.
    for (let i = 0; i < 110; i++) await save({ note: 'more ' + i })
    const first = await saves(), next = await saves(first.next), last = await saves(next.next)
    assert.deepEqual([first.revisions.length, next.revisions.length, last.next], [50, 50, null])
    assert.deepEqual([first.next, next.revisions[0].revision], [74, 73])
  } finally {
    await s.close()
  }
})
test('HTTP editor isolated to demo owner', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-api-'))
  const s = await LocalStore.open(tmp.path)
  const http = await start(s, [demoId, 'example'], 0)
  try {
    const port = (http.address() as { port: number }).port
    const oldHome = process.env.AAA_HOME,
      oldPort = process.env.AAA_PORT
    try {
      process.env.AAA_HOME = tmp.path
      process.env.AAA_PORT = String(port)
      const a = await createProject({ name: 'One' })
      const b = await createProject({ name: 'Two' })
      assert.deepEqual(
        (await listProjects()).map((row) => row.id),
        [a.id, b.id],
      )
      assert.deepEqual(
        (await listProjects()).map((row) => row.models),
        [0, 0],
      )
      const empty = await localEditor(undefined, a.id)
      await localEditor({ action: 'save', base: 0, state: { ...empty.state, note: 'private A' } }, a.id)
      assert.equal((await localEditor(undefined, b.id)).state.note, '')
      assert.equal((await localEditor(undefined, a.id)).state.note, 'private A')
      const glb = readFileSync(TRIANGLE).toString('base64')
      const { state } = await localEditor(undefined, a.id)
      await localEditor({ action: 'save', base: 1, state, upload: { label: 'dummy.glb', base64: glb } }, a.id)
      assert.deepEqual(
        (await listProjects()).map((row) => row.models),
        [1, 0],
      )
      const readKey = readFileSync(keyPath('read', a.id, tmp.path), 'utf8')
      const blocked = await fetch('http://127.0.0.1:' + port + '/studio-api/v1/editor-projects', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + readKey, 'content-type': 'application/json' },
        body: '{"name":"three"}',
      })
      assert.equal(blocked.status, 401)
      await assert.rejects(client('read', a.id, readKey, port)('editor'), /FORBIDDEN/)
      assert.deepEqual(await configuredProjects(s), [demoId, a.id, b.id])
      const initial = await localEditor()
      assert.equal(initial.revision, 0)
      assert.equal((await localEditor({ action: 'save', base: 0, state: initial.state })).revision, 1)
    } finally {
      if (oldHome === undefined) delete process.env.AAA_HOME
      else process.env.AAA_HOME = oldHome
      if (oldPort === undefined) delete process.env.AAA_PORT
      else process.env.AAA_PORT = oldPort
    }
    for (const [role, p] of [
      ['owner', demoId],
      ['read', demoId],
      ['owner', 'example'],
      ['worker', demoId],
    ] as const) {
      const run = client(role, p, readFileSync(keyPath(role, p, tmp.path), 'utf8'), port)
      if (role === 'owner' && p === demoId) assert.equal((await run('editor')).revision, 1)
      else await assert.rejects(run('editor'), /FORBIDDEN/)
    }
  } finally {
    http.close()
    await s.close()
  }
})

// The document gives four parts twice: as format 1's field and under `extensions`. A client that changes one of the two and
// sends the whole document back must not be told "saved" while the other, unchanged, one puts the old value back.
test('a part sent twice: the side that was changed is kept, and two different changes are refused', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-twice-'))
  const s = await open(tmp.path)
  try {
    const c = await init(s, demoId)
    const ask = async (input?: unknown) => editor(s, c, input) as any
    const save = async (change: (state: any) => void) => {
      const { revision, state } = await ask()
      change(state)
      return ask({ action: 'save', base: revision, state })
    }
    const sides = async () => {
      const { state } = await ask()
      assert.deepEqual(state.cues, state.extensions['cue-levels'].data, 'the two forms say the same')
      return state.cues
    }
    await save((d) => void (d.cues = { hit: 0.5 }))
    assert.deepEqual(await sides(), { hit: 0.5 }, 'only the field changed')
    await save((d) => void (d.extensions['cue-levels'].data = { hit: 0.9 }))
    assert.deepEqual(await sides(), { hit: 0.9 }, 'only the part changed')
    await save((d) => void (d.extensions['vfx.presets'].data = '{"a":1}'))
    assert.deepEqual([(await ask()).state.presets, await sides()], ['{"a":1}', { hit: 0.9 }])
    // Both, and the same: one change.
    await save((d) => void (d.cues = d.extensions['cue-levels'].data = { hit: 0.2 }))
    assert.deepEqual(await sides(), { hit: 0.2 })
    // Both, and different: nobody can tell which was meant, so nothing is saved.
    const before = await ask()
    await assert.rejects(async () => save((d) => void ((d.cues = { hit: 0.3 }), (d.extensions['cue-levels'].data = { hit: 0.4 }))), /EXTENSION_CONFLICT/)
    assert.deepEqual(await ask(), before)
    // A part at another version, or left out: the unchanged field says nothing about it.
    await save((d) => void (d.extensions['cue-levels'] = { version: 2, data: { hit: [0.1, 0.2] } }))
    assert.deepEqual([(await ask()).state.cues, (await ask()).state.extensions['cue-levels']], [{}, { version: 2, data: { hit: [0.1, 0.2] } }])
    await save((d) => void (d.note = 'chỉ ghi chú'))
    assert.equal((await ask()).state.extensions['cue-levels'].version, 2)
    await save((d) => void ((d.cues = { hit: 0.7 }), delete d.extensions['cue-levels']))
    assert.deepEqual(await sides(), { hit: 0.7 })
  } finally {
    await s.close()
  }
})

test('motions given to the characters: as they were sent, and no entry over its limit', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-given-'))
  const s = await open(tmp.path)
  try {
    const c = await init(s, demoId), ask = async (input?: unknown) => editor(s, c, input) as any
    const save = async (part: unknown) => {
      const { revision, state } = await ask()
      return ask({ action: 'save', base: revision, state: { ...state, extensions: { ...state.extensions, 'motion.given': part } } })
    }
    const row = (length: number) => ({ item: 'crane', text: { keys: 'x'.repeat(length) }, order: 1 }), most = 64_000 - JSON.stringify(row(0)).length
    const many = { version: 1, data: JSON.stringify(Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['crane own-' + i, row(most)]))) }
    assert.deepEqual((await save(many)).state.extensions['motion.given'], many)
    // What the server cannot read is kept as it is: only its size is looked at.
    const odd = { version: 2, data: '{"half' }
    assert.deepEqual((await save(odd)).state.extensions['motion.given'], odd)
    const before = await ask()
    for (const data of [JSON.stringify({ a: row(most + 1) }), { a: row(most + 1) }, 'x'.repeat(500_001)]) await assert.rejects(save({ version: 1, data }), /EXTENSION_LIMIT/)
    assert.deepEqual(await ask(), before)
  } finally {
    await s.close()
  }
})

test('backup failure never resets the project and a conflicting profile cannot take its ID', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-backup-'))
  const s = await LocalStore.open(tmp.path)
  try {
    const c = await init(s, demoId)
    const state = (await editor(s, c) as any).state
    const first = await editor(s, c, { action: 'save', base: 0, state: { ...state, note: 'keep' } })
    await s.files.put(nameOf(demoId, 'backups'), 'blocked') // a file where their folder goes
    await assert.rejects(async () => editor(s, c, { action: 'reset', base: 1 }), /BACKUP_FAILED/)
    assert.deepEqual(await editor(s, c), first)
    await assert.rejects(async () => register(s, demoId, { profile: 'foreign' }, { schema: 9 }), /PROFILE_CONFLICT/)
    assert.deepEqual(await editor(s, c), first)
  } finally {
    await s.close()
  }
})

test('a retried write whose answer was lost is applied once', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-retry-'))
  const s = await open(tmp.path)
  try {
    const c = await init(s, demoId)
    const state = (await editor(s, c) as any).state
    const request = '6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11'
    const save = { action: 'save', base: 0, request, state: { ...state, note: 'mot' } }
    const once = await editor(s, c, save) as any
    assert.equal(once.revision, 1)
    assert.deepEqual(await editor(s, c, save), once)
    // The window heard of its own save before it asked again, so it starts from there.
    assert.deepEqual(await editor(s, c, { ...save, base: 1 }), once)
    await assert.rejects(
      async () => editor(s, c, { ...save, request: '0d7c3a39-1a43-4c2e-8f55-2f4d4c3b0a77' }),
      /STALE_BASE/,
    )
    await assert.rejects(async () => editor(s, c, { ...save, request: undefined }), /STALE_BASE/)
    const reset = { action: 'reset', base: 1, request: '9b0e6a51-3c1d-4f7e-b2a8-5d4c3e2f1a00' }
    assert.equal((await editor(s, c, reset) as any).revision, 2)
    assert.equal((await editor(s, c, reset) as any).revision, 2)
    assert.equal((await editor(s, c, { ...reset, base: 2 }) as any).revision, 2)
    await assert.rejects(async () => editor(s, c, { ...reset, action: 'restore', revision: 1 }), /STALE_BASE/)
    assert.equal((await editor(s, c) as any).backups.length, 1)
  } finally {
    await s.close()
  }
})

test('restore a snapshot taken before migration 007, preserving workspace and annotations', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-directory-migration-'))
  const s = await LocalStore.open(join(tmp.path, 'store'))
  const copy = join(tmp.path, 'snapshot')
  try {
    const c = await init(s, demoId)
    const state = (await editor(s, c) as any).state
    await editor(s, c, { action: 'save', base: 0, state: { ...state, note: 'saved at 006' } })
    await s.files.put(nameOf(demoId, 'annotations', 'notes.json'), '[]')
    await snapshot(s, copy)
  } finally {
    await s.close()
  }
  const db = join(copy, 'studio.sqlite')
  const old = new DatabaseSync(db)
  try {
    old.exec('drop table editor_projects; delete from schema_migrations where version=7')
  } finally {
    old.close()
  }
  const manifest = join(copy, 'backup.json')
  const index = JSON.parse(readFileSync(manifest, 'utf8'))
  delete index.state.counts.editor_projects
  index.state.counts.schema_migrations = 6
  index.files['studio.sqlite'] = hash(readFileSync(db))
  writeFileSync(manifest, JSON.stringify(index))
  const target = join(tmp.path, 'recovered')
  await restore(copy, target)
  const other = await LocalStore.open(target)
  try {
    assert.equal((await editor(other, await init(other, demoId)) as any).state.note, 'saved at 006')
    assert.equal(String(await other.files.get(nameOf(demoId, 'annotations', 'notes.json'))), '[]')
  } finally {
    await other.close()
  }
})
