import '../../../tests/lib/tmp.mjs'
import { DatabaseSync } from 'node:sqlite'
import { writeFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, mkdtempDisposableSync, readFileSync } from 'node:fs'
import { Store, createFile, hash } from '../db.ts'
import { init, start, configuredProjects } from '../server.ts'
import { client, keyPath, project } from '../client.ts'
import { editor, demoId, localEditor } from '../editor.ts'
import { register } from '../catalog.ts'
import { addAvatarVersion, indexAvatars, pickAvatarVersion } from '../avatars.ts'
import { createProject, listProjects } from '../projects.ts'
import { snapshot, restore, verifyStore } from '../backup.ts'

test('model pictures: by the file, replaceable, only pictures, out of a backup', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-pictures-'))
  const s = new Store(join(tmp.path, 'home'))
  try {
    const contract = init(s, demoId)
    const ask = (input: unknown) => editor(s, contract, input) as any
    const [one, two] = ['a', 'b'].map((c) => c.repeat(64))
    const png = Buffer.from('89504e470d0a1a0a00', 'hex').toString('base64')
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]).toString('base64')
    assert.deepEqual(ask({ action: 'pictures', hashes: [one] }), { pictures: {} })
    assert.deepEqual(ask({ action: 'picture', hash: one, base64: png }), { saved: one })
    ask({ action: 'picture', hash: one, base64: webp })
    ask({ action: 'picture', hash: two, base64: png })
    assert.deepEqual(ask({ action: 'pictures', hashes: [one, two, 'c'.repeat(64)] }), {
      pictures: { [one]: 'data:image/webp;base64,' + webp, [two]: 'data:image/png;base64,' + png },
    })
    assert.throws(() => ask({ action: 'picture', hash: one, base64: Buffer.from('<svg/>').toString('base64') }), /BAD_PICTURE/)
    assert.throws(() => ask({ action: 'picture', hash: one, base64: Buffer.alloc(128 * 1024 + 1, 1).toString('base64') }), /BODY_LIMIT/)
    assert.throws(() => ask({ action: 'picture', hash: '../' + one.slice(3), base64: png }))
    assert.equal(ask(undefined).revision, 0)
    await snapshot(s, join(tmp.path, 'save'))
    restore(join(tmp.path, 'save'), join(tmp.path, 'restored'))
  } finally {
    s.close()
  }
  const other = new Store(join(tmp.path, 'restored'))
  try {
    assert.deepEqual(editor(other, init(other, demoId), { action: 'pictures', hashes: ['a'.repeat(64)] }), { pictures: {} })
  } finally {
    other.close()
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
test('model versions: listed with their numbers, gone back to, put back after a delete, deleted for good', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-versions-'))
  const s = new Store(join(tmp.path, 'home'))
  try {
    const contract = init(s, demoId)
    const ask = (input?: unknown) => editor(s, contract, input) as any
    const save = (state: any, upload?: unknown) => ask({ action: 'save', base: ask().revision, state, ...(upload ? { upload } : {}) })
    const [one, two, three] = [glb('một', 2), glb('hai', 5, 1), glb('ba', 7)]
    let doc = save(ask().state, { label: 'Hộp', base64: one })
    const { id } = doc.state.models[0]
    doc = save(doc.state, { label: 'Hộp', replace: id, base64: two })
    assert.equal(doc.state.models[0].rev, 2)
    const listed = ask({ action: 'versions', id }).versions
    assert.deepEqual(
      listed.map((v: any) => [v.rev, v.hash, v.triangles, v.bones, v.clips]),
      [[2, hash(Buffer.from(two, 'base64')), 5, 1, 1], [1, hash(Buffer.from(one, 'base64')), 2, 1, 0]],
    )
    assert.deepEqual(ask({ action: 'model', id, rev: 1 }), { base64: one })
    assert.throws(() => ask({ action: 'model', id, rev: 3 }), /NOT_FOUND/)
    // Back to the first: no new version, and the next file is still the third.
    doc = save({ ...doc.state, models: [{ id, label: 'Hộp', rev: 1 }] })
    assert.deepEqual([doc.state.models[0].rev, doc.modelHashes[id], ask({ action: 'versions', id }).versions.length], [1, hash(Buffer.from(one, 'base64')), 2])
    doc = save(doc.state, { label: 'Hộp', replace: id, base64: three })
    assert.equal(doc.state.models[0].rev, 3)
    assert.throws(() => save({ ...doc.state, models: [{ id, label: 'Hộp', rev: 9 }] }), /UNKNOWN_MODEL/)
    assert.throws(() => save({ ...doc.state, models: [{ id: 'studio-editor', label: 'Hộp', rev: 1 }] }), /UNKNOWN_MODEL/)
    // Deleted: kept by its last name and version, and put back.
    doc = save({ ...doc.state, models: [{ ...doc.state.models[0], label: 'Hộp lớn' }] })
    assert.throws(() => ask({ action: 'purge', id }), /MODEL_IN_USE/)
    doc = save({ ...doc.state, models: [] })
    const bytes = [one, two, three].reduce((n, f) => n + Buffer.from(f, 'base64').length, 0)
    assert.deepEqual(ask({ action: 'deleted' }).deleted, [{ id, label: 'Hộp lớn', rev: 3, hash: hash(Buffer.from(three, 'base64')), versions: 3, bytes, inBackup: false }])
    doc = save({ ...doc.state, models: [{ id, label: 'Hộp lớn', rev: 3 }] })
    assert.deepEqual(ask({ action: 'deleted' }).deleted, [])
    // Another model holds the second file too: deleting this one for good leaves it that file.
    doc = save(doc.state, { label: 'Bản sao', base64: two })
    const copy = doc.state.models.find((m: any) => m.id !== id)
    ask({ action: 'picture', hash: hash(Buffer.from(one, 'base64')), base64: Buffer.from('89504e470d0a1a0a00', 'hex').toString('base64') })
    doc = save({ ...doc.state, models: [copy] })
    const file = (glb: string) => existsSync(s.object(demoId, hash(Buffer.from(glb, 'base64'))))
    assert.deepEqual([file(one), file(two), file(three)], [true, true, true])
    assert.deepEqual(ask({ action: 'purge', id }), { freed: bytes - Buffer.from(two, 'base64').length })
    assert.deepEqual([file(one), file(two), file(three)], [false, true, false])
    assert.deepEqual(ask({ action: 'pictures', hashes: [hash(Buffer.from(one, 'base64'))] }), { pictures: {} })
    assert.throws(() => ask({ action: 'purge', id }), /NOT_FOUND/)
    assert.throws(() => save({ ...doc.state, models: [copy, { id, label: 'Hộp lớn', rev: 3 }] }), /UNKNOWN_MODEL/)
    // A backup that needs the model keeps it.
    ask({ action: 'reset', base: ask().revision })
    assert.equal(ask({ action: 'deleted' }).deleted[0].inBackup, true)
    assert.throws(() => ask({ action: 'purge', id: copy.id }), /MODEL_IN_BACKUP/)
    verifyStore(s)
  } finally {
    s.close()
  }
})

test('rights: a file says who made it, a person says what it may be used for, and each change is a version', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-rights-'))
  const s = new Store(join(tmp.path, 'home'))
  try {
    const contract = init(s, demoId)
    const ask = (input?: unknown) => editor(s, contract, input) as any
    const save = (state: any, more: object = {}) => ask({ action: 'save', base: ask().revision, state, ...more })
    const vrm = (name: string, extensions: object) => glbOf({ asset: { version: '2.0', generator: name }, scenes: [{}], extensions })
    const meta = { name: 'A', authors: ['An', '__CHARAKIT_REVIEW__', 'Bình'], references: ['https://example.test/a'], licenseUrl: 'https://vrm.dev/licenses/1.0/' }
    const add = (label: string, base64: string) => save(ask().state, { upload: { label, base64 } }).state.models.at(-1).id as string
    const plain = add('Hộp', glb('hộp', 2)),
      open = add('Mở', vrm('mở', { VRMC_vrm: { meta: { ...meta, allowRedistribution: true } } })),
      shut = add('Kín', vrm('kín', { VRMC_vrm: { meta } })),
      old = add('Cũ', vrm('cũ', { VRM: { meta: { author: 'Chi', licenseName: 'CC_BY' } } })),
      never = add('Cấm', vrm('cấm', { VRM: { meta: { author: 'Chi', licenseName: 'Redistribution_Prohibited' } } }))
    // Every new model is only for here, also one whose own terms let it go further.
    assert.deepEqual(ask().modelRights, {
      [plain]: { scope: 'private', author: '', source: '', licence: '', forbids: false },
      [open]: { scope: 'private', author: 'An, Bình', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: false },
      [shut]: { scope: 'private', author: 'An, Bình', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: true },
      [old]: { scope: 'private', author: 'Chi', source: '', licence: 'CC BY', forbids: false },
      [never]: { scope: 'private', author: 'Chi', source: '', licence: 'Redistribution prohibited', forbids: true },
    })
    const say = (id: string, change: object) => {
      const { state, modelRights, modelHashes } = ask()
      const { forbids: _, ...now } = modelRights[id]
      return save(state, { rights: [{ id, hash: modelHashes[id], ...now, ...change }] })
    }
    const rev = (id: string) => ask().state.models.find((m: any) => m.id === id).rev
    // May be shared: a maker, a licence, and a file that allows it. A refusal leaves nothing behind.
    const before = ask().revision
    assert.throws(() => say(plain, { scope: 'redistributable' }), /RIGHTS_INCOMPLETE/)
    assert.throws(() => say(plain, { scope: 'redistributable', author: 'Tôi' }), /RIGHTS_INCOMPLETE/)
    for (const id of [shut, never]) assert.throws(() => say(id, { scope: 'redistributable' }), /RIGHTS_FORBIDDEN/)
    assert.throws(() => save(ask().state, { rights: [{ id: 'local-none', hash: ask().modelHashes[plain], scope: 'private', author: '', source: '', licence: '' }] }), /UNKNOWN_MODEL/)
    assert.throws(() => save(ask().state, { rights: [{ id: plain, hash: ask().modelHashes[plain], scope: 'public', author: '', source: '', licence: '' }] }))
    assert.throws(() => say(plain, { hash: ask().modelHashes[open], author: 'Tôi' }), /RIGHTS_STALE/)
    assert.deepEqual([ask().revision, rev(plain), rev(shut)], [before, 1, 1])
    // A change is a new version with the same file, and the list says what it was.
    say(plain, { scope: 'redistributable', author: '  Tôi  ', licence: 'CC0' })
    assert.deepEqual([rev(plain), ask().modelRights[plain]], [2, { scope: 'redistributable', author: 'Tôi', source: '', licence: 'CC0', forbids: false }])
    const list = ask({ action: 'versions', id: plain }).versions
    assert.deepEqual(list.map((v: any) => [v.rev, v.rights.scope, v.hash === list[0].hash, v.forbids]), [[2, 'redistributable', true, false], [1, 'private', true, false]])
    assert.equal(ask({ action: 'versions', id: shut }).versions[0].forbids, true)
    // Said again, it is no change; for testing asks for nothing.
    say(plain, {})
    assert.equal(rev(plain), 2)
    say(shut, { scope: 'local-test' })
    assert.equal(ask().modelRights[shut].scope, 'local-test')
    say(old, { scope: 'redistributable' })
    // A new file is only for here again. One that names nobody keeps the maker that was written.
    save(ask().state, { upload: { label: 'Hộp', replace: plain, base64: glb('hộp hai', 3) } })
    assert.deepEqual(ask().modelRights[plain], { scope: 'private', author: 'Tôi', source: '', licence: 'CC0', forbids: false })
    save(ask().state, { upload: { label: 'Cũ', replace: old, base64: vrm('mới', { VRMC_vrm: { meta: { ...meta, authors: ['Dũng'] } } }) } })
    assert.deepEqual(ask().modelRights[old], { scope: 'private', author: 'Dũng', source: 'https://example.test/a', licence: 'https://vrm.dev/licenses/1.0/', forbids: true })
    // Back to an older version: its own record with it.
    save({ ...ask().state, models: ask().state.models.map((m: any) => (m.id === plain ? { ...m, rev: 2 } : m)) })
    assert.equal(ask().modelRights[plain].scope, 'redistributable')
    // A changed record on an older version is the newest version, not the one after it.
    say(plain, { licence: 'CC BY' })
    assert.deepEqual([rev(plain), ask().modelRights[plain].licence], [4, 'CC BY'])
    verifyStore(s)
  } finally {
    s.close()
  }
})

test('characters: a finished one stands with the models, its versions are the workshop\'s, its rights are kept beside them', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-characters-'))
  const s = new Store(join(tmp.path, 'home'))
  try {
    const contract = init(s, demoId)
    const ask = (input?: unknown) => editor(s, contract, input) as any
    const vrm = (name: string, more: object = {}) =>
      Buffer.from(glbOf({ asset: { version: '2.0', generator: name }, scenes: [{}], extensions: { VRMC_vrm: { meta: { name, authors: ['An'], licenseUrl: 'https://vrm.dev/licenses/1.0/', ...more } } } }), 'base64')
    const [done, early] = ['c_aaaaaaa1', 'c_aaaaaaa2']
    const index = (...ids: string[]) =>
      indexAvatars(s, demoId, ids.map((id) => ({ id, name: 'Mẫu ' + id.at(-1), step: 'review', level: 1, finished: id === done, updatedAt: '2026-12-23T00:00:00Z' })) as any, null)
    index(done, early)
    addAvatarVersion(s, demoId, done, vrm('một', { allowRedistribution: true }))
    addAvatarVersion(s, demoId, done, vrm('hai'))
    // One without a finished version is not listed; the version in use is the one that stands there.
    const list = () => ask({ action: 'characters' }).characters
    const own = { scope: 'private', author: 'An', source: '', licence: 'https://vrm.dev/licenses/1.0/' }
    const [two, one] = ask({ action: 'versions', id: done }).versions
    assert.deepEqual([two.rev, two.forbids, one.rev, one.forbids, one.rights], [2, true, 1, false, own])
    assert.deepEqual(list(), [{ id: done, label: 'Mẫu 1', rev: 2, hash: two.hash, versions: 2, rights: { ...own, forbids: true } }])
    assert.equal(hash(Buffer.from(ask({ action: 'model', id: done }).base64, 'base64')), two.hash)
    assert.equal(hash(Buffer.from(ask({ action: 'model', id: done, rev: 1 }).base64, 'base64')), one.hash)
    assert.throws(() => ask({ action: 'model', id: done, rev: 3 }), /NOT_FOUND/)
    for (const id of [early, 'c_aaaaaaa9']) assert.throws(() => ask({ action: 'versions', id }), /NOT_FOUND/)
    // Its rights are written for a file; the workshop's versions stay as they are.
    const say = (file: string, change: object) => ask({ action: 'save', base: ask().revision, state: ask().state, rights: [{ id: done, hash: file, ...own, ...change }] })
    assert.throws(() => say(two.hash, { scope: 'redistributable' }), /RIGHTS_FORBIDDEN/)
    assert.throws(() => say('f'.repeat(64), { scope: 'local-test' }), /UNKNOWN_MODEL/)
    say(two.hash, { scope: 'local-test' })
    say(one.hash, { scope: 'redistributable', source: 'https://example.test/a' })
    assert.deepEqual(ask().state.models, [])
    assert.deepEqual(ask({ action: 'versions', id: done }).versions.map((v: any) => [v.rev, v.rights.scope]), [[2, 'local-test'], [1, 'redistributable']])
    pickAvatarVersion(s, demoId, done, 1)
    assert.deepEqual([list()[0].rev, list()[0].rights.scope, list()[0].rights.source], [1, 'redistributable', 'https://example.test/a'])
    // Said again, it is no change; said otherwise, the newest record counts.
    const kept = () => s.one('select count(*) n from asset_versions where project=? and asset=?', demoId, done).n
    say(one.hash, { scope: 'redistributable', source: 'https://example.test/a' })
    assert.equal(kept(), 2)
    say(one.hash, {})
    assert.deepEqual([kept(), list()[0].rights.scope], [3, 'private'])
    // Another version finished in the workshop starts at "only here"; a character deleted there is gone from the list.
    addAvatarVersion(s, demoId, done, vrm('ba'))
    assert.deepEqual([list()[0].rev, list()[0].rights.scope], [3, 'private'])
    assert.deepEqual(ask({ action: 'deleted' }).deleted, [])
    verifyStore(s)
    index(early)
    assert.deepEqual(list(), [])
  } finally {
    s.close()
  }
})

test('local defaults, durable in-place edits, conflicting tabs, reversible reset and portable backup', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-project-'))
  const root = join(tmp.path, 'home')
  delete process.env.AAA_PROJECT
  delete process.env.AAA_PROJECTS
  assert.deepEqual(configuredProjects(), [demoId])
  assert.throws(() => project())
  const s = new Store(root)
  try {
    const contract = init(s, demoId)
    assert.equal(contract, init(s, demoId))
    assert.deepEqual(
      s.all('select id from projects').map((p) => p.id),
      [demoId],
    )
    const initial = editor(s, contract) as any
    assert.equal(initial.revision, 0)
    const state = {
      ...initial.state,
      note: 'đã sửa',
      cues: { hit: 0.35 },
      presets: '{}',
      removed: ['test'],
    }
    const glb = readFileSync(new URL('../../../public/assets/dummy.glb', import.meta.url)).toString(
      'base64',
    )
    const save = { action: 'save', base: 0, state, upload: { label: 'Bia', base64: glb } }
    const first = editor(s, contract, save) as any
    assert.equal(first.revision, 1)
    assert.equal(first.state.models.length, 1)
    assert.throws(() => editor(s, contract, save), /STALE_BASE/)
    const id = first.state.models[0].id
    assert.deepEqual(first.modelHashes, { [id]: hash(Buffer.from(glb, 'base64')) })
    assert.deepEqual(editor(s, contract, { action: 'model', id }), { base64: glb })
    assert.throws(
      () => editor(s, contract, { ...save, base: 1, upload: { label: 'bad', base64: 'AQID' } }),
      /INVALID_GLB/,
    )
    assert.throws(() => editor(s, contract, { action: 'restore', base: 1, revision: 1 }), /NO_BACKUP/)
    const reset = editor(s, contract, { action: 'reset', base: 1 }) as any
    assert.deepEqual(reset.state, initial.state)
    assert.deepEqual(reset.modelHashes, {})
    assert.deepEqual(reset.backups, [1])
    assert.equal(reset.backupTimes.length, 1)
    assert(Math.abs(Date.now() - reset.backupTimes[0]) < 60000)
    assert.throws(() => editor(s, contract, { action: 'model', id }), /NOT_FOUND/)
    createFile(s.file(demoId, 'annotations', 'notes.json'), '[]')
    createFile(s.file(demoId, 'annotations', 'shots', 'n20261221-000123-abc.jpg'), 'fixture')
    await snapshot(s, join(tmp.path, 'save'))
    restore(join(tmp.path, 'save'), join(tmp.path, 'restored'))
  } finally {
    s.close()
  }
  const other = new Store(join(tmp.path, 'restored'))
  try {
    const c = init(other, demoId)
    assert.equal(
      readFileSync(other.file(demoId, 'annotations', 'shots', 'n20261221-000123-abc.jpg'), 'utf8'),
      'fixture',
    )
    const saved = editor(other, c, { action: 'restore', revision: 1, base: 2 }) as any
    assert.equal(saved.state.note, 'đã sửa')
    assert.equal(saved.state.models.length, 1)
    assert.equal(
      saved.modelHashes[saved.state.models[0].id],
      hash(readFileSync(new URL('../../../public/assets/dummy.glb', import.meta.url))),
    )
    assert.equal(saved.state.cues.hit, 0.35)
    assert.deepEqual(saved.state.removed, ['test'])
    assert.equal((editor(other, c) as any).revision, 3)
    assert.equal(other.all('select * from projects').length, 1)
  } finally {
    other.close()
  }
})
test('HTTP editor isolated to demo owner', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-api-'))
  const s = new Store(tmp.path)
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
        listProjects().map((row) => row.id),
        [a.id, b.id],
      )
      assert.deepEqual(
        listProjects().map((row) => row.models),
        [0, 0],
      )
      const empty = await localEditor(undefined, a.id)
      await localEditor({ action: 'save', base: 0, state: { ...empty.state, note: 'private A' } }, a.id)
      assert.equal((await localEditor(undefined, b.id)).state.note, '')
      assert.equal((await localEditor(undefined, a.id)).state.note, 'private A')
      const glb = readFileSync(join(import.meta.dirname, '../../../public/assets/dummy.glb')).toString('base64')
      const { state } = await localEditor(undefined, a.id)
      await localEditor({ action: 'save', base: 1, state, upload: { label: 'dummy.glb', base64: glb } }, a.id)
      assert.deepEqual(
        listProjects().map((row) => row.models),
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
      assert.deepEqual(configuredProjects(s), [demoId, a.id, b.id])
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
    s.close()
  }
})

// The document gives four parts twice: as format 1's field and under `extensions`. A client that changes one of the two and
// sends the whole document back must not be told "saved" while the other, unchanged, one puts the old value back.
test('a part sent twice: the side that was changed is kept, and two different changes are refused', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-twice-'))
  const s = new Store(tmp.path)
  try {
    const c = init(s, demoId)
    const ask = (input?: unknown) => editor(s, c, input) as any
    const save = (change: (state: any) => void) => {
      const { revision, state } = ask()
      change(state)
      return ask({ action: 'save', base: revision, state })
    }
    const sides = () => {
      const { state } = ask()
      assert.deepEqual(state.cues, state.extensions['cue-levels'].data, 'the two forms say the same')
      return state.cues
    }
    save((d) => void (d.cues = { hit: 0.5 }))
    assert.deepEqual(sides(), { hit: 0.5 }, 'only the field changed')
    save((d) => void (d.extensions['cue-levels'].data = { hit: 0.9 }))
    assert.deepEqual(sides(), { hit: 0.9 }, 'only the part changed')
    save((d) => void (d.extensions['vfx.presets'].data = '{"a":1}'))
    assert.deepEqual([ask().state.presets, sides()], ['{"a":1}', { hit: 0.9 }])
    // Both, and the same: one change.
    save((d) => void (d.cues = d.extensions['cue-levels'].data = { hit: 0.2 }))
    assert.deepEqual(sides(), { hit: 0.2 })
    // Both, and different: nobody can tell which was meant, so nothing is saved.
    const before = ask()
    assert.throws(() => save((d) => void ((d.cues = { hit: 0.3 }), (d.extensions['cue-levels'].data = { hit: 0.4 }))), /EXTENSION_CONFLICT/)
    assert.deepEqual(ask(), before)
    // A part at another version, or left out: the unchanged field says nothing about it.
    save((d) => void (d.extensions['cue-levels'] = { version: 2, data: { hit: [0.1, 0.2] } }))
    assert.deepEqual([ask().state.cues, ask().state.extensions['cue-levels']], [{}, { version: 2, data: { hit: [0.1, 0.2] } }])
    save((d) => void (d.note = 'chỉ ghi chú'))
    assert.equal(ask().state.extensions['cue-levels'].version, 2)
    save((d) => void ((d.cues = { hit: 0.7 }), delete d.extensions['cue-levels']))
    assert.deepEqual(sides(), { hit: 0.7 })
  } finally {
    s.close()
  }
})

test('backup failure never resets the project and a conflicting profile cannot take its ID', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-backup-'))
  const s = new Store(tmp.path)
  try {
    const c = init(s, demoId)
    const state = (editor(s, c) as any).state
    const first = editor(s, c, { action: 'save', base: 0, state: { ...state, note: 'keep' } })
    createFile(s.file(demoId, 'backups'), 'blocked')
    assert.throws(() => editor(s, c, { action: 'reset', base: 1 }), /BACKUP_FAILED/)
    assert.deepEqual(editor(s, c), first)
    assert.throws(() => register(s, demoId, { profile: 'foreign' }, { schema: 9 }), /PROFILE_CONFLICT/)
    assert.deepEqual(editor(s, c), first)
  } finally {
    s.close()
  }
})

test('a retried write whose answer was lost is applied once', () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-editor-retry-'))
  const s = new Store(tmp.path)
  try {
    const c = init(s, demoId)
    const state = (editor(s, c) as any).state
    const request = '6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11'
    const save = { action: 'save', base: 0, request, state: { ...state, note: 'mot' } }
    const once = editor(s, c, save) as any
    assert.equal(once.revision, 1)
    assert.deepEqual(editor(s, c, save), once)
    assert.throws(
      () => editor(s, c, { ...save, request: '0d7c3a39-1a43-4c2e-8f55-2f4d4c3b0a77' }),
      /STALE_BASE/,
    )
    assert.throws(() => editor(s, c, { ...save, request: undefined }), /STALE_BASE/)
    const reset = { action: 'reset', base: 1, request: '9b0e6a51-3c1d-4f7e-b2a8-5d4c3e2f1a00' }
    assert.equal((editor(s, c, reset) as any).revision, 2)
    assert.equal((editor(s, c, reset) as any).revision, 2)
    assert.throws(() => editor(s, c, { ...reset, action: 'restore', revision: 1 }), /STALE_BASE/)
    assert.equal((editor(s, c) as any).backups.length, 1)
  } finally {
    s.close()
  }
})

test('restore a snapshot taken before migration 007, preserving workspace and annotations', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-directory-migration-'))
  const s = new Store(join(tmp.path, 'store'))
  const copy = join(tmp.path, 'snapshot')
  try {
    const c = init(s, demoId)
    const state = (editor(s, c) as any).state
    editor(s, c, { action: 'save', base: 0, state: { ...state, note: 'saved at 006' } })
    createFile(s.file(demoId, 'annotations', 'notes.json'), '[]')
    await snapshot(s, copy)
  } finally {
    s.close()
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
  restore(copy, target)
  const other = new Store(target)
  try {
    assert.equal((editor(other, init(other, demoId)) as any).state.note, 'saved at 006')
    assert.equal(readFileSync(other.file(demoId, 'annotations', 'notes.json'), 'utf8'), '[]')
  } finally {
    other.close()
  }
})
