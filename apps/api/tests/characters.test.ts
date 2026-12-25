// Characters of the workshop and notes on their way (characters.ts, packing.ts, delivery.ts): from the folders of this computer
// to the shelf of the server, which needs both stores and so runs in tests/server-store.mjs. What is packed is looked at on
// either store.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addAvatarVersion, avatarIndex } from '../avatars.ts'
import { register } from '../catalog.ts'
import { readState } from '../characters.ts'
import { hash, type Store } from '../db.ts'
import { arrivingOf, bytesOf, compare, filesOf, missing, putInPlace, putInto, readContents, sinceOf, takeListed, type Answers, type Contents, type Since } from '../delivery.ts'
import { editor } from '../editor.ts'
import { LocalStore } from '../local.ts'
import { notesStore, type Note } from '../notes.ts'
import { rowNotes } from '../notes-rows.ts'
import { besideIn, besideOf, pack } from '../packing.ts'
import { insertProject, newProjectId } from '../projects.ts'
import { open, servers, whole } from './kept.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, { shelfOf }, { RowShelf }, characters, projects, early, sample, vrm] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/characters.mjs', 'apps/api/avatar/store/project-folder.mjs', 'pipelines/avatar/early-store.mjs', 'tests/lib/avatar-sample.mjs', 'packages/avatar/sample-vrm.mjs'].map(load),
)
const JPEG = (text: string) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(text)])
const note = (id: string, text: string, more: Partial<Note> = {}): Note =>
  ({ id, created: '2026-12-24T08:00:00.000Z', updated: '2026-12-24T08:00:00.000Z', status: 'new', text, item: 'tacet', itemName: 'Tacet', history: [{ at: '2026-12-24T08:00:00.000Z', status: 'new' }], ...more }) as Note
const N1 = 'n20261224-080000-aaa', N2 = 'n20261224-090000-bbb', N3 = 'n20261224-100000-ccc'
const never = { before: async () => undefined, after: async () => {} }

/** A project with its workshop and its notes, on whichever store. */
async function studioOn(s: Store) {
  const { id: p } = await insertProject(s, { name: 'Bến cảng' }), contract = await register(s, p)
  const shelf = s instanceof LocalStore ? shelfOf(studio.avatarRoot(p, s.root)) : new RowShelf(s, p)
  const sync = () => studio.syncIndex((work: (s: Store) => unknown) => (s instanceof LocalStore ? s.inTurn(p, () => work(s) as Promise<unknown>) : work(s)), p, shelf)
  return {
    s, p, shelf, sync, notes: s instanceof LocalStore ? notesStore(p, false, s.root) : rowNotes(s, p),
    save: async (state: object) => {
      const doc = (await editor(s, contract, undefined, p)) as any
      return (await editor(s, contract, { action: 'save', base: doc.revision, state: { ...doc.state, ...state } }, p)) as any
    },
    /** One with models, materials and a rig; `finished`: with a version of its VRM. */
    async make(name: string, finished = false) {
      const id: string = await characters.createCharacter(shelf, { name })
      await early.updateCharacter(shelf.character(id), (it: unknown, f: unknown) => {
        sample.models(it, f)
        sample.materials(it, f)
        sample.rig(it, f, vrm.sampleVRM({ name }))
      })
      await characters.setThumbnail(shelf, id, sample.png(4, 4))
      await shelf.character(id).write('work/của riêng máy này.txt', Buffer.from('stays'))
      await sync()
      if (finished) for (const n of [1, 2]) await addAvatarVersion(s, p, id, vrm.sampleVRM({ name: name + n }))
      return id
    },
    change: async (id: string, edit: (it: any) => void) => (await early.updateCharacter(shelf.character(id), edit), await sync()),
  }
}
type On = Awaited<ReturnType<typeof studioOn>>
const bytesFrom = async (s: Store, from: Buffer | string) => (Buffer.isBuffer(from) ? from : s.files.get(from))
/** What a character is: its name, and every file it names, each with its content. */
async function told(shelf: any, id: string) {
  const { project } = await projects.readProject(shelf.character(id)), files: [string, string][] = []
  for (const d of (await load('apps/api/avatar/store/prune.mjs')).fileDescriptors(project)) files.push([d.path, hash(await shelf.character(id).read(d.path))])
  return { name: project.name, app: project.app, files: files.sort() }
}
async function within(work: (here: On, open: (name: string) => Promise<Store>) => Promise<void>, first = (dir: string) => open(dir)) {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-characters-'))
  const all: Store[] = [], opened = async (s: Promise<Store>) => (all.push(await s), all.at(-1)!)
  try {
    await work(await studioOn(await opened(first(join(dir.path, 'here')))), (name) => opened(open(join(dir.path, name))))
    for (const s of all) await whole(s)
  } finally {
    for (const s of all) await s.close()
  }
}

test('what goes of a character is what it names, its pictures and the version in use; notes only when that is asked', () =>
  within(async (here) => {
    const { s, p } = here
    const done = await here.make('Lan', true), begun = await here.make('Mai')
    await here.notes.change((all) => void all.push(note(N1, 'Tay cao quá', { shot: 'elsewhere.jpg', thumb: 'data:x' } as Partial<Note>), note(N2, 'Chậm lại')))
    await here.notes.keepPicture(N1, JPEG('one'))
    await here.save({ note: 'Cây cao' })

    const it = await pack(s, p), lan = it.list.characters!.find((c) => c.id === done)!, mai = it.list.characters!.find((c) => c.id === begun)!
    assert.deepEqual([it.list.format, it.list.notes, it.notes], [2, undefined, { count: 2, go: false }])
    assert.deepEqual(it.characters.map((c) => [c.name, c.finished, c.cannot]).sort(), [['Lan', false, undefined], ['Mai', false, undefined]])
    const second = (await avatarIndex(s, p)).find((c) => c.id === done)!.versions.find((v) => v.version === 2)!
    assert.deepEqual([lan.vrm, mai.vrm], [{ hash: second.hash, bytes: second.bytes }, undefined])
    assert.deepEqual(lan.thumbs.map((t) => t.name), ['custom.png'])
    const named = new Set((await told(here.shelf, done)).files.map(([, h]) => h))
    assert.deepEqual(new Set(lan.files.map((f) => f.hash)), named)
    // Each file is there, with the content and the size the list says; nothing of work/ goes.
    for (const [h, f] of filesOf(it.list)) {
      if (h === it.list.document.hash) continue
      const got = await bytesFrom(s, it.from.get(h)!)
      assert.deepEqual([hash(got), got.length], [h, f.bytes])
      assert.notEqual(got.toString(), 'stays')
    }
    assert.equal(it.bytes, bytesOf(it.list))
    assert.deepEqual((await pack(s, p)).list, it.list, 'the same each time')

    const all = await pack(s, p, { notes: true })
    assert.deepEqual([all.list.notes!.count, all.list.notes!.pictures.map((x) => x.note), all.notes.go], [2, [N1], true])
    const words = JSON.parse((await bytesFrom(s, all.from.get(all.list.notes!.hash)!)).toString()) as Note[]
    assert.deepEqual(words.map((n) => [n.id, n.text, 'shot' in n, 'thumb' in n]), [[N1, 'Tay cao quá', false, false], [N2, 'Chậm lại', false, false]])

    // One stays: said in the list when it goes into a project that is there. One the project does not have is refused.
    assert.deepEqual((await pack(s, p, { without: [begun] })).list.characters!.map((c) => c.id), [done])
    assert.deepEqual((await pack(s, p, { without: [done, begun], into: { project: 'studio-demo', characters: true } })).list.into!.without, [done, begun])
    await assert.rejects(pack(s, p, { without: ['c_aaaaaaaa'] }), /UNKNOWN_MODEL/)
    // What tells one time from another: a change of a character or of a note, and nothing else.
    const was = besideIn(all.list), now = () => besideOf(s, p, [], true)
    assert.deepEqual([await now(), await besideOf(s, p, [], false)], [was, besideIn(it.list)])
    await here.change(done, (c) => void (c.name = 'Lan Anh'))
    assert.notEqual(await now(), was)
  }))

test('an old one names what nothing uses any more: that stays here, and it is read where it arrives', () =>
  within(async (here) => {
    const id = await here.make('Lan'), path = 'assets/an-old-one/assembled.fbx'
    await early.updateCharacter(here.shelf.character(id), (it: any, files: Map<string, Buffer>) => {
      // An assembled model of long ago, and the picture that it was made from. The model goes, and the picture only after it.
      const put = (path: string, b: Buffer) => (files.set(path, b), { path, sha256: hash(b) })
      const image = (id: string, value: number) => ({ id, ...put(`images/${id}.png`, sample.png(4, 4, value)), mime: 'image/png', slot: 'head/front/neutral', width: 4, height: 4, references: [], note: '', prompt: null })
      it.imageLibrary ??= { slots: {}, versions: [], modelSources: {} }
      it.imageLibrary.versions.push(image('old', 1), image('new', 2))
      it.imageLibrary.slots['head/front/neutral'] = { adopted: 'new', note: '' }
      const fbx = Buffer.alloc(27)
      fbx.write('Kaydara FBX Binary  \0\x1a\0', 0, 'latin1')
      fbx.writeUInt32LE(7400, 23)
      it.assets.push({ ...put(path, Buffer.concat([fbx, Buffer.from('old model')])), role: 'assembled', filename: 'assembled.fbx', resources: [] })
      it.imageLibrary.modelSources[path] = ['old']
    })
    await here.save({ note: 'x' })
    const it = await pack(here.s, here.p), [c] = it.list.characters!, state = await bytesFrom(here.s, it.from.get(c.state.hash)!)
    assert.deepEqual([it.cannot, it.characters[0].cannot], [undefined, undefined])
    assert.deepEqual([state.includes(path), state.includes('images/old.png'), state.includes('images/new.png')], [false, false, true])
    assert.equal(readState(state, c).name, 'Lan')
  }))

test('one an agent works on, and one with a file missing, stay and say why', () =>
  within(async (here) => {
    const { s, p } = here, id = await here.make('Lan'), broken = await here.make('Mai'), busy = await here.make('Én')
    const c = here.shelf.character(broken), [file] = (await c.list('assets', { deep: true }).catch(() => c.list('assets'))) as { name: string }[]
    await c.remove(file.name)
    await here.save({ note: 'x' })
    const { requestStore } = await load('apps/api/avatar/requests/store.mjs'), requests = requestStore(here.shelf)
    const { project } = await projects.readProject(here.shelf.character(busy))
    await requests.begin((await requests.create({ characterId: busy, kind: 'free', input: { text: 'tóc dài hơn' }, project })).id)
    const it = await pack(s, p)
    assert.deepEqual(it.characters.map((x) => [x.id, x.cannot]).sort(), [[broken, 'CHARACTER_BROKEN'], [busy, 'CHARACTER_BUSY'], [id, undefined]].sort())
    assert.deepEqual(it.list.characters!.map((x) => x.id), [id])
    assert.match((await pack(s, p, { without: [broken, busy] })).characters.map((x) => x.id).join(), new RegExp(`^${id}$`))
  }))

test('across two stores', { skip: servers ? false : 'node tests/server-store.mjs starts the servers it needs' }, async (t) => {
  /** What a Studio on a computer sends, taken by the server. */
  async function arrive(here: On, there: Store, project: string, list: Contents, from: Map<string, Buffer | string>, document: Buffer) {
    const listed = readContents(JSON.parse(JSON.stringify(list)))
    for (const h of await missing(there.files, project, listed)) {
      const b = h === listed.document.hash ? document : await bytesFrom(here.s, from.get(h) ?? `projects/${here.p}/objects/${h}`)
      await takeListed(there.files, project, listed, h, (async function* () { yield b })(), String(b.length))
    }
    assert.deepEqual(await missing(there.files, project, listed), [])
    return listed
  }
  const local = (dir: string): Promise<Store> => LocalStore.open(dir)

  await t.test('a new project has the characters with every file, the finished version, and the notes with their pictures', () =>
    within(async (here, other) => {
      const id = await here.make('Lan', true), there = await other('there'), project = newProjectId()
      await here.notes.change((all) => void all.push(note(N1, 'Tay cao quá'), note(N2, 'Chậm lại')))
      await here.notes.keepPicture(N1, JPEG('one'))
      await here.save({ note: 'Cây cao' })
      const it = await pack(here.s, here.p, { notes: true }), list = await arrive(here, there, project, it.list, it.from, it.document)
      await putInPlace(there, { project, name: 'Bến cảng', contents: list, by: 'Claude Code', delivery: 'd-1' }, never)

      const shelf = new RowShelf(there, project)
      assert.deepEqual(await told(shelf, id), await told(here.shelf, id))
      const [one] = await avatarIndex(there, project)
      assert.deepEqual([one.id, one.name, one.versions.map((v) => [v.version, v.hash])], [id, 'Lan', [[1, list.characters![0].vrm!.hash]]])
      assert.deepEqual(await shelf.character(id).read('thumb/custom.png'), Buffer.from(sample.png(4, 4)))
      const notes = rowNotes(there, project)
      assert.deepEqual((await notes.load()).map((n) => [n.id, n.text, n.shot]), [[N1, 'Tay cao quá', `shots/${N1}.jpg`], [N2, 'Chậm lại', undefined]])
      assert.deepEqual(await notes.picture(N1), JPEG('one'))
      // The night takes nothing of it that is named.
      assert.equal(await shelf.sweep(Date.now() + 1000), 0)
      assert.ok((await there.files.list(arrivingOf(project))).length > 0)
      // It works there: a save of the workshop.
      await early.updateCharacter(shelf.character(id), (c: any) => void (c.name = 'Lan ở trên'))
      assert.equal((await told(shelf, id)).name, 'Lan ở trên')
    }, local))

  await t.test('again: what one side changed is taken, both is asked, the one from here stays as a copy, and a deleted one goes', () =>
    within(async (here, other) => {
      const [a, b, c, d] = [await here.make('An'), await here.make('Bình', true), await here.make('Chi'), await here.make('Dung')], there = await other('there'), project = newProjectId()
      await here.notes.change((all) => void all.push(note(N1, 'Tay cao quá')))
      await here.save({ note: 'Cây cao' })
      const first = await pack(here.s, here.p, { notes: true }), list = await arrive(here, there, project, first.list, first.from, first.document)
      await putInPlace(there, { project, name: 'Bến cảng', contents: list, by: 'Claude Code', delivery: 'd-1' }, never)
      const shelf = new RowShelf(there, project), online = (id: string, edit: (it: any) => void) => early.updateCharacter(shelf.character(id), edit)
      const contract = await register(there, project), head = async () => ((await editor(there, contract, undefined, project)) as any).revision
      let since: Since = sinceOf(list)
      const again = async (picks: { without?: string[]; notes?: boolean } = {}) => {
        const it = await pack(here.s, here.p, { ...picks, into: { project, since: since.document, characters: true } })
        return arrive(here, there, project, it.list, it.from, it.document)
      }
      const say = async (l: Contents, keep: Answers = {}) => (await compare(there, project, l, since, keep)).it
      const join = async (l: Contents, keep: Answers = {}, takes?: string) => putInto(there, { project, contents: l, by: 'Claude Code', delivery: 'd-2' }, since, { keep, at: await head(), before: true, takes: takes ?? (await say(l, keep)).takes }, never)

      // Nothing changed: nothing is said, and no revision is made.
      let next = await again({ notes: true }), it = await say(next)
      assert.deepEqual([it.changes, it.asks, it.stays, it.takes], [[], [], [], ''])
      const before = await head()
      await join(next)
      assert.equal(await head(), before)

      // A is changed here, B there, C on both sides, D is deleted here; E is new, F is new there.
      await here.change(a, (x) => void (x.name = 'An mới'))
      await online(b, (x) => void (x.name = 'Bình trên mạng'))
      await here.change(c, (x) => void (x.name = 'Chi ở nhà'))
      await online(c, (x) => void (x.name = 'Chi trên mạng'))
      await characters.trashCharacter(here.shelf, d)
      await here.sync()
      const e = await here.make('Én'), f: string = await characters.createCharacter(shelf, { name: 'Phong' })
      next = await again()
      it = await say(next)
      const line = (x: { id: string; how: string; label?: string }) => [x.id, x.how, x.label]
      assert.deepEqual(it.changes.map(line).sort(), [[a, 'changed', 'An mới'], [d, 'removed', undefined], [e, 'added', undefined]].sort())
      assert.deepEqual(it.stays.map(line).sort(), [[b, 'changed', undefined], [f, 'added', undefined]].sort())
      assert.deepEqual(it.asks.map((q) => [q.field, line(q.here), line(q.there)]), [['character ' + c, [c, 'changed', 'Chi ở nhà'], [c, 'changed', undefined]]])
      await assert.rejects(join(next), /DELIVERY_ASKS/)
      // The yes is to what stood there: another change of a character meanwhile is asked anew, a change of one that stays is not.
      const keep: Answers = { ['character ' + c]: { keep: 'here', of: it.asks[0].of } }, { takes } = await say(next, keep)
      assert.equal(takes, it.takes, 'whatever is answered')
      await online(b, (x) => void (x.name = 'Bình lần nữa'))
      await online(a, (x) => void (x.name = 'An trên mạng'))
      await assert.rejects(join(next, keep, takes), /DELIVERY_ASKS/)
      it = await say(next, keep)
      assert.deepEqual(it.asks.map((q) => q.field), ['character ' + a])
      keep['character ' + a] = { keep: 'there', of: it.asks[0].of }
      await join(next, keep)

      const names = async () => ((await characters.listCharacters(shelf)) as { id: string; name: string }[]).map((x) => x.name).sort()
      const day = new Date().toISOString().slice(0, 10)
      assert.deepEqual(await names(), ['An trên mạng', 'Bình lần nữa', 'Chi ở nhà', `Chi trên mạng (${day})`, 'Phong', 'Én'].sort())
      assert.deepEqual(await told(shelf, c), await told(here.shelf, c))
      assert.equal((await avatarIndex(there, project)).find((x) => x.id === d)!.status, 'trashed')
      // The next time nothing is asked again, and what stayed there stays.
      since = sinceOf(next, since.models && { document: since.document, models: since.models })
      it = await say(await again())
      assert.deepEqual([it.changes, it.asks], [[], []])
      assert.deepEqual(it.stays.map((x) => x.id).filter((x) => [a, b, f].includes(x)).sort(), [a, b, f].sort())
      // One that is kept back is not one that was deleted here.
      it = await say(await again({ without: [c, e] }))
      assert.deepEqual([it.changes, it.asks], [[], []])
    }, local))

  await t.test('notes of both sides: none is lost, every answer stays, and the picture that is there', () =>
    within(async (here, other) => {
      const there = await other('there'), project = newProjectId(), { at } = { at: (h: number) => `2026-12-24T${h}:00:00.000Z` }
      await here.notes.change((all) => void all.push(note(N1, 'Tay cao quá'), note(N2, 'Chậm lại')))
      await here.notes.keepPicture(N1, JPEG('one'))
      await here.save({ note: 'x' })
      const first = await pack(here.s, here.p, { notes: true }), list = await arrive(here, there, project, first.list, first.from, first.document)
      await putInPlace(there, { project, name: 'Bến cảng', contents: list, by: 'Claude Code', delivery: 'd-1' }, never)
      const online = rowNotes(there, project)
      const answer = (n: Note, h: number, status: Note['status'], text: string) => void (n.history!.push({ at: at(h), status, text, by: 'Codex' }), Object.assign(n, { updated: at(h), status, reply: text }))
      await here.notes.change((all) => answer(all.find((n) => n.id === N1)!, 12, 'done', 'Đã hạ tay'))
      await here.notes.change((all) => void Object.assign(all.find((n) => n.id === N2)!, { text: 'Chậm lại hẳn', updated: at(13) }))
      await online.change((all) => (answer(all.find((n) => n.id === N1)!, 11, 'working', 'Đang xem'), void all.push(note(N3, 'Trên mạng'))))
      const it = await pack(here.s, here.p, { notes: true, into: { project, since: list.document.hash } }), next = await arrive(here, there, project, it.list, it.from, it.document)
      const contract = await register(there, project), { revision } = (await editor(there, contract, undefined, project)) as any
      let made: boolean | undefined
      const join = () => putInto(there, { project, contents: next, by: 'Claude Code', delivery: 'd-2' }, sinceOf(list), { keep: {}, at: revision, before: true, takes: '' }, { ...never, after: async (_t, _r, m) => void (made = m) })
      await join()
      const now = new Map((await online.load()).map((n) => [n.id, n]))
      assert.deepEqual([...now.keys()].sort(), [N1, N2, N3])
      assert.deepEqual([now.get(N1)!.history!.map((h) => h.text), now.get(N1)!.status, now.get(N1)!.reply, now.get(N1)!.shot], [[undefined, 'Đang xem', 'Đã hạ tay'], 'done', 'Đã hạ tay', `shots/${N1}.jpg`])
      assert.deepEqual([now.get(N2)!.text, made], ['Chậm lại hẳn', true])
      await join()
      assert.equal(made, false, 'the same notes once more change nothing')
    }, local))
})
