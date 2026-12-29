import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync } from 'node:fs'
import { LocalStore } from '../local.ts'
import { localOnly, open } from './kept.ts'
import { contents } from '../contents.ts'
import { demoId, editor, history } from '../editor.ts'
import { createProject } from '../projects.ts'
import { shippedContents } from '../registry.ts'
import { init } from '../server.ts'

const glb = (name: string) => {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], accessors: [{ count: 4 }, { count: 6 }] }))
  const file = Buffer.concat([Buffer.alloc(20), json, Buffer.alloc((4 - (json.length % 4)) % 4, ' ')])
  file.write('glTF', 0)
  file.writeUInt32LE(2, 4)
  file.writeUInt32LE(file.length, 8)
  file.writeUInt32LE(file.length - 20, 12)
  file.write('JSON', 16)
  return file.toString('base64')
}

test('contents: what the Studio ships and what the store holds; of a private model its id and its name, nothing more', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-contents-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const ask = async (input?: unknown) => editor(s, contract, input) as any
    const add = async (label: string) => ask({ action: 'save', base: (await ask()).revision, state: (await ask()).state, upload: { label, base64: glb(label) } })
    await add('Secret sword')
    const { state, modelHashes } = await add('Open shield')
    const [secret, shield] = state.models
    await ask({ action: 'save', base: 2, state, rights: [{ id: shield.id, hash: modelHashes[shield.id], scope: 'local-test', author: 'Maker', source: 'here', licence: 'CC0' }] })
    const all = await contents(s, demoId) as any
    assert.deepEqual(all.models, [{ id: secret.id, name: 'Secret sword' }, { id: shield.id, name: 'Open shield', rev: 2, scope: 'local-test', triangles: 2, bones: 0, clips: 0 }])
    assert.ok(!JSON.stringify(all).includes(modelHashes[secret.id]))
    // The one shipped character whose model is private has its name here, in both languages, and no clips.
    for (const i of all.items.filter((i: any) => i.private)) assert.deepEqual(Object.keys(i).sort(), ['clips', 'id', 'kind', 'moves', 'name', 'nameVi', 'private'])
    assert.ok(all.items.some((i: any) => i.private && !i.clips.length))
    assert.deepEqual(Object.keys(await contents(s, demoId, 'effects')), ['project', 'effects'])
    // The Motion library: what each is and how long, not how it is written.
    const { motions } = (await contents(s, demoId, 'motions')) as any
    assert.partialDeepStrictEqual(motions.find((m: any) => m.id === 'folded-1'), { name: 'Arms folded', nameVi: 'Khoanh tay', fps: 60 })
    assert.ok(motions.every((m: any) => m.about && m.frames && m.seconds && !('text' in m)))
    const [item] = (await contents(s, demoId, undefined, all.items[0].id) as any).items
    assert.ok(item.clips.length && item.clips.every((c: any) => c.fps && c.frames === Math.round(c.frames)))
    await assert.rejects(async () => contents(s, demoId, undefined, 'nobody'), /NOT_FOUND/)
  } finally {
    await s.close()
  }
})

test('history: every save with the name it gave, newest first, 50 at a time; a name is checked', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-history-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const contract = await init(s, demoId)
    const { state } = await editor(s, contract) as any
    const save = async (base: number, by?: string) => editor(s, contract, { action: 'save', base, state: { ...state, note: String(base) } }, demoId, by)
    await save(0)
    await save(1, 'Studio')
    await save(2, encodeURIComponent('Trợ lý'))
    assert.deepEqual(((await history(s, demoId)).revisions as any[]).map((r) => [r.revision, r.by, r.action]), [[3, 'Trợ lý', 'save'], [2, 'Studio', 'save'], [1, null, null]])
    for (const bad of ['', '%', 'x'.repeat(81), 'a%0Ab']) await assert.rejects(async () => save(3, bad))
    for (let i = 3; i < 60; i++) await save(i, 'Studio')
    const first = await history(s, demoId), second = await history(s, demoId, first.next!)
    assert.deepEqual([first.revisions.length, first.next, second.revisions.length, second.next], [50, 11, 10, null])
  } finally {
    await s.close()
  }
})

test('a new project has the shared effects, test room and grey figure until something is saved in it', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-new-'))
  const was = process.env.AAA_HOME
  process.env.AAA_HOME = join(tmp.path, 'home')
  try {
    const { id } = (await createProject({ name: 'New' })) as { id: string }
    const s = await LocalStore.open()
    try {
      await init(s, id)
      const { effects, items, motions, rooms, ...rest } = await contents(s, id) as any
      assert.deepEqual(items.map((i: any) => [i.id, i.kind, i.private, i.clips.length > 10]), [['figure', 'character', undefined, true]])
      assert.deepEqual(rest, { project: id, arenas: [], sounds: [], models: [], characters: [] })
      assert.deepEqual(rooms.map((r: any) => r.id), ['room:studio-spells'])
      assert.ok(shippedContents(demoId).rooms.length > rooms.length)
      assert.deepEqual(effects, shippedContents(demoId).effects)
      // What every character has is also what the grey figure has.
      assert.deepEqual(motions.filter((m: any) => m.base).map((m: any) => [m.id, m.frames]), items[0].clips.map((c: any) => [c.name, c.frames]))
      assert.deepEqual(await history(s, id), { project: id, revisions: [], next: null })
    } finally {
      await s.close()
    }
  } finally {
    if (was === undefined) delete process.env.AAA_HOME
    else process.env.AAA_HOME = was
  }
})
