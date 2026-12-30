// What somebody with a link reads of a project (shared.ts), on whichever store. The whole of it, with people, links and every
// address, is tests/hosted-sharing.mjs.
import '../../../tests/lib/tmp.mjs'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { homeOn, type Account } from '../account.ts'
import type { Home } from '../home.ts'
import { rowNotes } from '../notes-rows.ts'
import { insertProject } from '../projects.ts'
import { sharedHome } from '../shared.ts'
import { STORE } from '../routes/store.ts'
import { open } from './kept.ts'

test('the document schema accepts Team copies only as an optional capability of the project', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-team-document-'))
  const s = await open(join(tmp.path, 'home'))
  const before = process.env.AAA_MOTION_PROJECTS
  try {
    const { id } = await insertProject(s, { name: 'Hill' })
    const owner = { ...homeOn(s, (project) => rowNotes(s, project), () => undefined), store: s } as unknown as Account
    const read = async (home: Home) => STORE['document.read'].answer.parse(await home.editor(undefined, id, undefined))
    process.env.AAA_MOTION_PROJECTS = ''
    const ordinary = await read(owner)
    assert.ok(!Object.hasOwn(ordinary, 'motionTeam'))
    process.env.AAA_MOTION_PROJECTS = id
    const enabled = await read(owner)
    assert.equal(enabled.motionTeam, true)
    assert.equal((await read(sharedHome(owner, { project: id, everyModel: true, by: 'Writer' }))).motionTeam, true)
    const link = await read(sharedHome(owner, { project: id, everyModel: true }))
    assert.ok(!Object.hasOwn(link, 'motionTeam'))
    assert.ok(!STORE['document.read'].answer.safeParse({ ...ordinary, motionTeam: false }).success)
  } finally {
    if (before === undefined) delete process.env.AAA_MOTION_PROJECTS
    else process.env.AAA_MOTION_PROJECTS = before
    await s.close()
  }
})

/** A triangle, another file for every name: what a link shows goes by the bytes. */
const glb = (name: string) => {
  const triangle = readFileSync(new URL('../../../tests/fixtures/projects/minimal/content/triangle.glb', import.meta.url)), said = Buffer.from(name.padEnd(8))
  const out = Buffer.concat([triangle, Buffer.alloc(8), said])
  out.writeUInt32LE(said.length, triangle.length)
  out.write('NOTE', triangle.length + 4)
  out.writeUInt32LE(out.length, 8)
  return out.toString('base64')
}

test('the same author label on an owner and an invited editor does not change who can keep private parts', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-member-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const { id: p } = await insertProject(s, { name: 'Forest' })
    const owner = { ...homeOn(s, (project) => rowNotes(s, project), () => undefined), store: s } as unknown as Account
    const member = sharedHome(owner, { project: p, everyModel: true, by: 'Studio' })
    const ask = (home: Home, input?: unknown) => home.editor(input, p, 'Studio') as Promise<any>
    const initial = await ask(owner)
    const local = {
      'motion.layers': { version: 1, data: '{"draft":{"name":"Private take"}}' },
      'shader.actors': { version: 1, data: '{"actor":{"name":"Private surface"}}' },
    }
    const saved = await ask(owner, { action: 'save', base: initial.revision,
      state: { ...initial.state, extensions: { ...initial.state.extensions, ...local } } })
    const guest = await ask(member)
    assert.equal(guest.revision, saved.revision)
    for (const id of Object.keys(local)) assert.ok(!Object.hasOwn(guest.state.extensions, id))
    const state = { ...guest.state, note: 'Member note' }
    await assert.rejects(ask(member, { action: 'save', base: guest.revision, state: {
      ...state, extensions: { ...state.extensions, 'motion.layers': { version: 1, data: '' } },
    } }), /BAD_EXTENSION/)
    const reply = await ask(member, { action: 'save', base: guest.revision, state })
    const reopened = await ask(owner)
    assert.equal(reopened.state.note, state.note)
    for (const [id, data] of Object.entries(local)) {
      assert.ok(!Object.hasOwn(reply.state.extensions, id))
      assert.deepEqual(saved.state.extensions[id], data)
      assert.deepEqual(reopened.state.extensions[id], data)
    }
  } finally {
    await s.close()
  }
})

test('a link shows the effects and the sounds placed on what it shows, and names nothing it leaves out', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-shared-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const { id: p } = await insertProject(s, { name: 'Forest' })
    const own = { ...homeOn(s, (project) => rowNotes(s, project), () => undefined), store: s } as unknown as Account
    const doc = (home: Home = own) => home.editor(undefined, p, undefined) as Promise<any>
    const save = async (state: object, more: object = {}) => {
      const now = await doc()
      return own.editor({ action: 'save', base: now.revision, state: { ...now.state, ...state }, ...more }, p, undefined) as Promise<any>
    }
    for (const label of ['Shown', 'Kept']) await save({}, { upload: { label, base64: glb(label) } })
    const { state, modelHashes } = await doc()
    const [shown, kept] = state.models.map((m: { id: string }) => m.id)
    await save({}, { rights: [{ id: shown, hash: modelHashes[shown], scope: 'local-test', author: 'A', source: 'here', licence: 'CC0' }] })
    const on = (id: string, clip: string) => ({ effect: 'fireball', item: 'model:' + id, clip, frame: 3, offset: [0, 0, 0], scale: 1 })
    const all = { a: on(shown, 'Open'), b: on(kept, 'Hidden') }, placed = (d: any) => d.state.extensions['vfx.placed'].data
    const sound = (id: string, clip: string) => ({ sound: 'slot:clang', item: 'model:' + id, clip, frame: 3, level: 1 })
    const heard = { c: sound(shown, 'Open'), d: sound(kept, 'Hidden') }, sounds = (d: any) => d.state.extensions['sfx.placed'].data
    const mark = (id: string, clip: string) => ({ item: 'model:' + id, clip, what: 'wrist', side: 0, frame: 3, from: 2, to: 5, much: 150 })
    const marked = { e: mark(shown, 'Open'), f: mark(kept, 'Hidden') }, marks = (d: any) => d.state.extensions['motion.meant'].data
    await save({ extensions: { ...state.extensions, 'vfx.placed': { version: 1, data: JSON.stringify(all) }, 'sfx.placed': { version: 1, data: JSON.stringify(heard) }, 'motion.meant': { version: 1, data: JSON.stringify(marked) } } })
    const look = sharedHome(own, { project: p, everyModel: false })
    const seen = await doc(look)
    assert.deepEqual(seen.state.models.map((m: { label: string }) => m.label), ['Shown'])
    assert.deepEqual([placed, sounds, marks].map((of) => JSON.parse(of(seen))), [{ a: all.a }, { c: heard.c }, { e: marked.e }])
    assert.ok(![kept, 'Hidden', 'Kept'].some((secret) => JSON.stringify(seen).includes(secret)))
    // With every model it is there too; nobody who looks saves one.
    const every = await doc(sharedHome(own, { project: p, everyModel: true }))
    assert.deepEqual([placed, sounds, marks].map((of) => JSON.parse(of(every))), [all, heard, marked])
    await assert.rejects(async () => look.editor({ action: 'save', base: seen.revision, state: seen.state }, p, undefined), /LOOK_ONLY/)
    // The saves before this one are the owner's alone (HU14).
    const edit = sharedHome(own, { project: p, everyModel: true, by: 'Bình' })
    for (const ask of [{ action: 'saves' }, { action: 'saved', revision: 1 }, { action: 'restore', base: seen.revision, revision: 1 }]) {
      await assert.rejects(async () => look.editor(ask, p, undefined), /LOOK_ONLY/, ask.action)
      await assert.rejects(async () => edit.editor(ask, p, undefined), /OWNER_ONLY/, ask.action)
    }
    assert.equal(((await own.editor({ action: 'saves' }, p, undefined)) as { revisions: unknown[] }).revisions.length, seen.revision)
    // The view is as saved where it stands on what is shown, and empty on a model or a character that is left out.
    const view = (item: string) => JSON.stringify({ v: 2, ws: 'animation', item, clip: 'Hidden' })
    for (const [item, there] of [['model:' + shown, true], ['model:' + kept, false], ['avatar:mai', false], ['keeper', true]] as const) {
      await save({ view: view(item) })
      assert.equal((await doc(look)).state.view, there ? view(item) : '', item)
    }
    await save({ view: '' })
    // A part that is no map says nothing.
    await save({ extensions: { ...state.extensions, 'vfx.placed': { version: 1, data: '["Hidden"]' } } })
    assert.equal(placed(await doc(look)), '')
  } finally {
    await s.close()
  }
})

test('a link shows the motions of what it shows, and nothing that plays a file of the shelf', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-shared-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const { id: p } = await insertProject(s, { name: 'Forest' })
    const own = { ...homeOn(s, (project) => rowNotes(s, project), () => undefined), store: s } as unknown as Account
    const doc = (home: Home = own) => home.editor(undefined, p, undefined) as Promise<any>
    const save = async (state: object, more: object = {}) => {
      const now = await doc()
      return own.editor({ action: 'save', base: now.revision, state: { ...now.state, ...state }, ...more }, p, undefined) as Promise<any>
    }
    for (const label of ['Shown', 'Kept']) await save({}, { upload: { label, base64: glb(label) } })
    const { state, modelHashes } = await doc(), [shown, kept] = state.models.map((m: { id: string }) => 'model:' + m.id), id = shown.slice(6)
    await save({}, { rights: [{ id, hash: modelHashes[id], scope: 'local-test', author: 'A', source: 'here', licence: 'CC0' }] })

    const from = { author: 'A', source: 'here', licence: 'CC0' }, wave = { item: shown, motion: 'wave-1', order: 1000 }, own1 = { item: shown, text: { v: 1, keys: [[0, { head: 3 }]] }, name: 'Vẫy', from, as: 'stand', order: 2000 }, sword = { item: shown, set: 'one-handed-sword-1', order: 5000 }
    const given = {
      [shown + ' wave-1']: { ...wave, later: 'Hidden' },
      [shown + ' own-0a1b2c3d']: { ...own1, from: { ...from, seen: 'Hidden.png' } },
      [shown + ' one-handed-sword-1']: { ...sword, later: 'Hidden' },
      [shown]: { item: shown, arms: 2.5 },
      [shown + ' m_0123456789']: { item: shown, file: 'm_0123456789', name: 'Hidden', order: 3000 },
      [shown + ' dance']: { item: shown, file: 'm_00000000aa', name: 'Hidden', order: 4000 },
      [shown + ' odd']: { item: shown, order: 'Hidden' },
      [shown + ' wave-2']: { item: kept, motion: 'Hidden', order: 1 },
      [kept + ' wave-1']: { item: kept, motion: 'wave-1', name: 'Hidden', order: 1 },
      [kept]: { item: kept, arms: 1 },
    }
    // On a clip of the library, on two files, and on a file that the character has no more.
    const on = (more: object) => Object.fromEntries(['wave-1', 'm_0123456789', 'dance', 'm_ffffffffff', undefined, 'edit-0123abcd'].map((clip, i) => ['p' + i, { item: shown, clip, ...(clip && clip !== 'wave-1' && { by: 'Hidden' }), ...more }]))
    const part = (data: unknown, version = 1) => ({ version, data: typeof data === 'string' ? data : JSON.stringify(data) }), laid = ['vfx.placed', 'sfx.placed', 'motion.meant']
    const all = { ...state.extensions, 'shader.actors': part({ test: 'Hidden' }), 'motion.layers': part({ draft: { name: 'Hidden', path: 'Hidden' } }, 3), 'motion.given': part(given), 'vfx.placed': part(on({ effect: 'fire' })), 'sfx.placed': part(on({ sound: 'slot:clang' })), 'motion.meant': part(on({ what: 'wrist' })), 'prism.presets': part('{"a":1}'), 'some.tool': { version: 1, data: { said: 'Hidden' } } }
    const view = (clip: string) => JSON.stringify({ v: 2, ws: 'animation', item: shown, clip })
    await save({ extensions: all, view: view('wave-1') })

    const look = sharedHome(own, { project: p, everyModel: false }), every = sharedHome(own, { project: p, everyModel: true }), seen = await doc(look)
    const read = (d: any, id: string) => JSON.parse(d.state.extensions[id].data)
    assert.deepEqual(read(seen, 'motion.given'), { [shown + ' wave-1']: wave, [shown + ' own-0a1b2c3d']: own1, [shown + ' one-handed-sword-1']: sword, [shown]: { item: shown, arms: 2.5 } })
    for (const id of laid) assert.deepEqual(Object.keys(read(seen, id)), ['p0', 'p4'], id)
    assert.deepEqual([seen.state.view, seen.state.extensions['prism.presets'], 'some.tool' in seen.state.extensions], [view('wave-1'), all['prism.presets'], false])
    assert.ok(!['Hidden', 'm_', kept].some((secret) => JSON.stringify(seen.state).includes(secret)))
    // With every model the other character is there too; the files are not.
    assert.deepEqual(Object.keys(read(await doc(every), 'motion.given')), [shown + ' wave-1', shown + ' own-0a1b2c3d', shown + ' one-handed-sword-1', shown, kept + ' wave-1', kept])
    assert.ok(!JSON.stringify((await doc(every)).state).includes('m_'))
    // The owner and a member have all of it, as it was saved.
    for (const home of [own, sharedHome(own, { project: p, everyModel: true, by: 'Bình' })]) assert.deepEqual((await doc(home)).state.extensions['motion.given'], all['motion.given'])

    // A view on the clip of a file is none, also after the motion was taken off.
    for (const clip of ['m_0123456789', 'dance', 'm_ffffffffff', 'edit-0123abcd']) {
      await save({ view: view(clip) })
      assert.equal((await doc(look)).state.view, '', clip)
    }
    // What a newer Studio wrote, or what is no map, says nothing.
    for (const odd of [part(given, 2), part('["Hidden"]'), part('Hidden')]) {
      await save({ view: '', extensions: { ...all, 'motion.given': odd } })
      assert.equal((await doc(look)).state.extensions['motion.given'].data, '')
    }
  } finally {
    await s.close()
  }
})
