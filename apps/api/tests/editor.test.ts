import '../../../tests/lib/tmp.mjs'
import { DatabaseSync } from 'node:sqlite'
import { writeFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { Store, createFile, hash } from '../db.ts'
import { init, start, configuredProjects } from '../server.ts'
import { client, keyPath, project } from '../client.ts'
import { editor, demoId, localEditor } from '../editor.ts'
import { register } from '../catalog.ts'
import { createProject, listProjects } from '../projects.ts'
import { snapshot, restore } from '../backup.ts'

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
