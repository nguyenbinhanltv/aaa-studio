// A store of folders with something of everything moves to an account on the server (move.ts): nothing is lost, everything
// answers as before, and work goes on there. Runs in tests/server-store.mjs, which starts the servers.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { accountOn } from '../account.ts'
import { sweep } from '../catalog.ts'
import { tidy } from '../tidy.ts'
import { snapshot } from '../backup.ts'
import { Bucket } from '../bucket.ts'
import { loadRevision } from '../catalog.ts'
import { hash, nameOf } from '../db.ts'
import { demoId, studioEditor } from '../editor.ts'
import { takeAway } from '../export.ts'
import { submit } from '../jobs.ts'
import { LocalStore } from '../local.ts'
import { compare, heldInFolder, privateIn, put } from '../move.ts'
import { notesStore, type Note } from '../notes.ts'
import { connect, ServerStore } from '../postgres.ts'
import { insertProject, listed } from '../projects.ts'
import { decide, prepare, publish } from '../release.ts'
import { init } from '../server.ts'
import { servers } from './kept.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, { shelfOf }, characters, projects, early, sample, { requestStore }] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/characters.mjs', 'apps/api/avatar/store/project-folder.mjs', 'pipelines/avatar/early-store.mjs', 'tests/lib/avatar-sample.mjs', 'apps/api/avatar/requests/store.mjs'].map(load),
)

function glb(name: string) {
  const text = JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{}] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}

/** The files of a .tar by their names, as export.ts writes it: the name stands in an entry of its own before each file. */
function untar(tar: Buffer) {
  const files = new Map<string, Buffer>()
  let name = ''
  for (let at = 0; tar[at]; ) {
    const bytes = parseInt(tar.toString('latin1', at + 124, at + 135), 8), data = tar.subarray(at + 512, at + 512 + bytes)
    if (tar.toString('latin1', at + 156, at + 157) === 'x') name = data.toString().split('path=')[1].trimEnd()
    else files.set(name, data)
    at += 512 + Math.ceil(bytes / 512) * 512
  }
  return files
}

if (!servers) test('the move to the server', { skip: 'node tests/server-store.mjs starts the servers it needs' }, () => {})
else {
  const { owner, app, bucket } = servers
  const pools = [connect(owner, 2), connect(app, 2)]
  after(() => Promise.all(pools.map((p) => p.end())))
  /** The account as the import signs in to it, and as the Studio does. */
  const account = (tenant: string) => pools.map((pool) => new ServerStore(pool, tenant, new Bucket(bucket, tenant)))
  const picture = Buffer.from('a picture of a note')
  const NOTE = 'n20261224-093000-abc'

  /** Two projects made here and the demo: models with versions, one deleted, a reset, a release, jobs, notes, characters. */
  async function filled(root: string) {
    const s = await LocalStore.open(root)
    const own = [await insertProject(s, { name: 'Một' }), await insertProject(s, { name: 'Hai' })]
    const contract = await init(s, demoId)
    for (const project of [demoId, own[0].id]) {
      const ask = async (input?: unknown) => (await studioEditor(s, input, project, 'Studio')) as any
      let doc = await ask()
      const save = async (state: object, more = {}) => (doc = await ask({ action: 'save', base: doc.revision, state: { ...doc.state, ...state }, ...more }))
      for (const label of ['Bia', 'Hộp']) await save({ note: 'ghi chú ' + label }, { upload: { label, base64: glb(project + label).toString('base64') } })
      const [bia, box] = doc.state.models
      await save({}, { upload: { label: 'Bia', replace: bia.id, base64: glb(project + 'mới').toString('base64') } })
      await save({ models: doc.state.models.filter((m: { id: string }) => m.id !== box.id) })
      doc = await ask({ action: 'reset', base: doc.revision })
      doc = await ask({ action: 'restore', base: doc.revision, revision: doc.revision - 1 })
      const notes = notesStore(project, false, root)
      await notes.change((all) => void all.push({ id: NOTE, status: 'new', text: 'Chưa đúng "tay"' } as Note, { id: 'n20261224-080000-zzz', status: 'done', text: 'cũ hơn, viết sau' } as Note))
      await notes.keepPicture(NOTE, picture)
    }
    await loadRevision(s, demoId, 'thing', contract, { source: 'test', base: 0, scope: 'redistributable', proof: 'test', files: [{ name: 'a.json', base64: 'e30=' }] })
    const made = await prepare(s, demoId, { asset: 'thing', rev: 1 })
    for (const step of ['content', 'publish']) await decide(s, demoId, made.bundle, { step, decision: 'approved', preview: made.preview })
    await publish(s, demoId, made.bundle, 1)
    for (const key of ['z', 'a']) await submit(s, demoId, 'job-' + key, { asset: 'thing', rev: 1 })

    // The workshop: a character with files and a finished version, a second one deleted, settings, motions: one written down
    // before there were rights, one with its maker, one that was taken out.
    const shelf = shelfOf(studio.avatarRoot(demoId, root))
    const [id, gone] = [await characters.createCharacter(shelf, { name: 'Mẫu' }), await characters.createCharacter(shelf, { name: 'Bỏ' })]
    for (const c of [id, gone]) {
      await early.updateCharacter(shelf.character(c), sample.models)
      await characters.setThumbnail(shelf, c, sample.png(4, 4))
      await shelf.character(c).write('work/ghi chú.txt', Buffer.alloc(0))
    }
    await shelf.keepPaper('settings.json', '{"language":"vi"}')
    const rights = { scope: 'redistributable', author: 'Người làm', source: 'https://example.com', licence: 'CC0' }, createdAt = '2026-12-24T00:00:00.000Z'
    for (const [id, more] of [['m_0123456789', {}], ['m_00000000aa', { rights }], ['m_00000000bb', {}]] as const) await shelf.addMotion({ id, name: 'Đi bộ', createdAt, ...more }, glb(id))
    await shelf.changeMotion('m_00000000bb', (m: object) => ({ ...m, takenOut: '2026-12-25T10:00:00.123Z' }))
    const [{ id: first, name }, ...others] = JSON.parse(await shelf.paper('motions/motions.json'))
    await shelf.keepPaper('motions/motions.json', JSON.stringify([{ id: first, name, createdAt }, ...others]))
    await studio.syncIndex((work: (s: LocalStore) => unknown) => work(s), demoId, shelf)
    const { addAvatarVersion } = await import('../avatars.ts')
    for (const n of [1, 2]) await addAvatarVersion(s, demoId, id, glb('vrm ' + n))
    // A job of an agent that ended: the state from before it stays behind, one that goes on takes it along (HU10).
    const requests = requestStore(shelf), { project } = await projects.readProject(shelf.character(id))
    const begun = async (c: string) => (await requests.begin((await requests.create({ characterId: c, kind: 'free', input: { text: 'x' }, project })).id)).request.id
    await requests.fail(await begun(id), 'x')
    await requests.dismiss((await requests.current()).id)
    await begun(gone)
    await characters.trashCharacter(shelf, gone)
    return { s, id, gone, own, motions: await shelf.motions() }
  }

  test('a whole store: every row, file and answer is the same there, the counters go on, and a second import writes nothing', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-move-'))
    const { s, id, gone, own, motions } = await filled(join(tmp.path, 'home'))
    const copy = join(tmp.path, 'copy')
    // One that nobody opened yet: the first comparison opens it on the server, and the second is as clean.
    await s.run('insert into projects(id,created) values(?,?)', 'not-opened', 1)
    await snapshot(s, copy)
    const before = { list: await listed(s), doc: (await studioEditor(s, undefined, demoId, undefined)) as any }
    await s.close()

    const tenant: string = randomUUID(), [admin, store] = account(tenant)
    const env = { ...process.env, AAA_DATABASE_URL: owner, AAA_ACCOUNT: tenant, AAA_S3_ENDPOINT: bucket.endpoint, AAA_S3_BUCKET: bucket.bucket, AAA_S3_KEY: bucket.accessKey, AAA_S3_SECRET: bucket.secretKey }
    const move = (cmd: string) => promisify(execFile)(process.execPath, ['apps/api/move.ts', cmd, copy], { cwd: join(import.meta.dirname, '../../..'), env })
    await assert.rejects(move('compare'), /DIFFERENT projects: 4 rows, 0 on the server/)
    assert.match((await move('import')).stdout, /more: 0[\s\S]*the same\s*$/)
    assert.match((await move('import')).stdout, /nothing is written[\s\S]*the same\s*$/)

    // The Studio reads it as it was, in the same order.
    const home = accountOn(store)
    assert.deepEqual([await home.projects(), await home.editor(undefined, demoId, undefined)], [before.list, before.doc])
    assert.deepEqual(before.list.map((p) => [p.name, p.models]), [['Một', 1], ['Hai', 0]])
    assert.deepEqual((await home.notes(demoId, false).load()).map((n) => n.id), [NOTE, 'n20261224-080000-zzz'])
    assert.deepEqual(await home.notes(demoId, false).picture(NOTE), picture)
    const model = await home.model(demoId, before.doc.state.models[0].id, 1)
    assert.equal(hash(await model.files.get(model.name)), hash(glb(demoId + 'Bia')))

    // Work goes on: a save, the next number of the log, a release's second version, the character out of the bin.
    const last = Number((await store.one('select max(seq) n from audit_events')).n)
    const saved = (await home.editor({ action: 'save', base: before.doc.revision, state: { ...before.doc.state, note: 'ở nơi mới' } }, demoId, 'Studio')) as any
    assert.equal(saved.revision, before.doc.revision + 1)
    await home.editor({ action: 'reset', base: saved.revision }, demoId, 'Studio')
    assert.equal(Number((await store.one('select min(seq) n from audit_events where seq>?', last)).n) > last, true)
    const { RowShelf } = await load('apps/api/avatar/store/rows.mjs')
    const shelf = new RowShelf(store, demoId)
    assert.deepEqual((await characters.listCharacters(shelf)).map((c: { id: string; name: string }) => [c.id, c.name]), [[id, 'Mẫu']])
    await characters.restoreCharacter(shelf, gone)
    for (const c of [id, gone]) {
      const { project } = await projects.readProject(shelf.character(c))
      for (const a of project.assets) assert.equal(hash(await shelf.character(c).read(a.path)), a.sha256)
      assert.deepEqual(await shelf.character(c).read('work/ghi chú.txt'), Buffer.alloc(0))
    }
    assert.deepEqual(await shelf.motions(), motions)
    assert.deepEqual(motions.map((m: { rights: { scope: string } }) => m.rights.scope), ['private', 'redistributable', 'private'])
    // The nightly sweep, also one for which a week is over, takes nothing that is named.
    for (const { id } of await store.all('select id from projects')) assert.equal((await sweep(store, id, Date.now() + 1000)) + (await new RowShelf(store, id).sweep(Date.now() + 1000)), 0)
    assert.deepEqual(await tidy(home, undefined), { deleted: 0, revisions: 0, unnamed: 0, versions: 0 })
    // What was done there since is found, and in words.
    await assert.rejects(move('compare'), (e: { stderr: string }) => /DIFFERENT asset_versions: \d+ rows/.test(e.stderr) && /DIFFERENT characters: a row is not the same/.test(e.stderr))
    // The account beside it has nothing of all this.
    assert.deepEqual(await accountOn(account(randomUUID())[1]).projects(), [])
    assert.equal(own.length, 2)
    await assert.rejects(put({ rows: new Map(), files: new Map() }, admin), /not empty/)
  })

  test('the download of an account has a list beside the motion files: who made each, and what it may be used for', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-move-'))
    const { s, motions } = await filled(join(tmp.path, 'home')), [admin, store] = account(randomUUID()), parts: Buffer[] = []
    try {
      await put(await heldInFolder(s), admin)
      for await (const part of takeAway(accountOn(store), {} as never)) parts.push(part)
      const files = untar(Buffer.concat(parts)), at = `aaa-studio/projects/${demoId}/motions/`
      const list = JSON.parse(files.get(at + 'motions.json')!.toString()) as { file: string; sha256: string }[]
      // Three with one name: the list says which file each is.
      const told = motions.map(({ name, sha256, rights, takenOut }: any, i: number) => ({ file: ['Đi bộ.vrma', 'Đi bộ (2).vrma', 'Đi bộ (3).vrma'][i], name, ...rights, sha256, ...(takenOut && { takenOut }) }))
      assert.deepEqual(list, told)
      for (const { file, sha256 } of list) assert.equal(hash(files.get(at + file)!), sha256)
    } finally {
      await s.close()
    }
  })

  test('a file that changed on the server is found, one the program does not know stops the move, and private files need the right SHA-256', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-move-'))
    const { s } = await filled(join(tmp.path, 'home')), [admin, store] = account(randomUUID())
    try {
      // The private folder, for the one file a catalogue calls optional.
      const catalogue = join(tmp.path, 'projects/p/catalog'), file = join(tmp.path, 'private/assets/her.glb'), her = glb('her')
      for (const dir of [catalogue, dirname(file)]) mkdirSync(dir, { recursive: true })
      writeFileSync(join(catalogue, 'sources.json'), JSON.stringify({ optional: ['public/assets/her.glb'] }))
      writeFileSync(join(catalogue, 'assets.json'), JSON.stringify({ assets: [{ source: 'public/assets/her.glb', sha256: hash(her) }] }))
      const found = () => privateIn(join(tmp.path, 'private'), join(tmp.path, 'projects'))
      assert.throws(found, /does not have assets\/her.glb/)
      writeFileSync(file, 'another')
      assert.throws(found, /not the catalogue's/)
      writeFileSync(file, her)

      await put(await heldInFolder(s, found()), admin)
      assert.deepEqual((await compare(s, admin, found())).wrong, [])
      const mine = await accountOn(store).own('assets/her.glb')
      assert.deepEqual([mine?.hash, await mine?.files.get(mine.name)], [hash(her), her])
      assert.equal(await accountOn(account(randomUUID())[1]).own('assets/her.glb'), undefined)

      const [blob] = await store.all('select project,hash from blobs limit 1')
      await store.files.put(nameOf(blob.project, 'objects', blob.hash), Buffer.from('damaged'))
      await store.files.remove(nameOf(demoId, 'annotations', 'shots', NOTE + '.jpg'))
      assert.deepEqual((await compare(s, admin, found())).wrong.map((w) => w.split(':')[0]).sort(), ['not on the server', 'other bytes on the server'])

      const odd = join(s.root, 'projects', demoId, 'avatars', 'odd.txt')
      writeFileSync(odd, 'x')
      await assert.rejects(heldInFolder(s), /does not know: projects\/.+\/avatars\/odd\.txt/)
      rmSync(odd)
      // A motion that is not the file written down for it, and a list of motions that says nothing.
      const list = join(s.root, 'projects', demoId, 'avatars/motions/motions.json'), said = readFileSync(list, 'utf8')
      writeFileSync(list, said.replace(/"sha256":"./, (c) => c.slice(0, -1) + (c.endsWith('0') ? '1' : '0')))
      await assert.rejects(heldInFolder(s), /CHECKSUM_FAILED: projects\/.+\/avatars\/motions\/m_00000000aa\.vrma/)
      writeFileSync(list, said.slice(1))
      await assert.rejects(heldInFolder(s), /list of motions cannot be read/)
      writeFileSync(list, said)
      // One character twice, in the bin and out of it: the server keeps one, so somebody has to say which.
      const [trash] = (await s.files.list(`projects/${demoId}/avatars/.trash`)).map((f) => f.name.split('/')[4])
      renameSync(join(s.root, 'projects', demoId, 'avatars/.trash', trash), join(s.root, 'projects', demoId, 'avatars', trash.slice(0, 10)))
      mkdirSync(join(s.root, 'projects', demoId, 'avatars/.trash', trash), { recursive: true })
      writeFileSync(join(s.root, 'projects', demoId, 'avatars/.trash', trash, 'project.json'), readFileSync(join(s.root, 'projects', demoId, 'avatars', trash.slice(0, 10), 'project.json')))
      await assert.rejects(heldInFolder(s), /is there twice/)
    } finally {
      await s.close()
    }
  })
}
