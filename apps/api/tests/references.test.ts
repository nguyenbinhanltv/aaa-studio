// The videos kept with clips (references.ts): taken in as they are, kept once, back within a day, gone after it, in a
// backup, and in nothing that goes to an account.
import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { restore, snapshot } from '../backup.ts'
import { hash, type Files } from '../db.ts'
import { init } from '../server.ts'
import { demoId } from '../editor.ts'
import { LocalStore } from '../local.ts'
import { heldInFolder } from '../move.ts'
import { changeReference, references, takeVideo, VIDEO_LIMIT, videoFile } from '../references.ts'
import { localOnly, open } from './kept.ts'

const P = demoId || 'thu', DAY = 24 * 3600 * 1000
const video = (of: string) => Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.from(of.repeat(400))])
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(900, 7)])
const sent = (b: Buffer) => (async function* () { yield b.subarray(0, 5); yield b.subarray(5) })()
const names = async (files: Files) => (await files.list(`projects/${P}/references`)).map((f) => f.name.split('/').at(-1)!.replace(/^.*\./, '')).sort()

test('a video stays with its clip, and leaves a day after it was taken away', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  try {
    await init(s, P)
    const { files } = s
    assert.deepEqual(await references(files, P), [])
    const one = await takeVideo(files, P, sent(video('a'))), two = await takeVideo(files, P, sent(mp4))
    assert.deepEqual([one, two], [{ hash: hash(video('a')), type: 'webm', bytes: 404 }, { hash: hash(mp4), type: 'mp4', bytes: 912 }])
    const it = { item: 'keeper', clip: 'Đi', hash: one.hash, type: 'webm' as const, name: 'bản gốc.webm', offset: 0.2, fps: 30 }, shut = { agents: false }
    assert.deepEqual(await changeReference(files, P, { action: 'keep', reference: it }), { ...it, ...shut })
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy' } })
    // It lies over the figure by two marks (HU16): where the performer stands, in the video's own pixels, and how tall the figure is.
    const laid = { x: 641.5, y: 677.4, m: 1.7 }
    await changeReference(files, P, { action: 'keep', reference: { ...it, offset: 1, tall: 300.4, laid } })
    assert.deepEqual(await references(files, P), [{ ...it, ...shut, clip: 'Chạy' }, { ...it, ...shut, offset: 1, tall: 300.4, laid }], 'one entry a clip, the last word')
    for (const wrong of [{ x: 1, y: 2 }, { ...laid, m: 0 }, { ...laid, x: -1 }, { ...laid, y: 1e9 }, { ...laid, z: 1 }, 'x'])
      await assert.rejects(changeReference(files, P, { action: 'keep', reference: { ...it, laid: wrong } }), /laid/, JSON.stringify(wrong))
    assert.deepEqual(await names(files), ['json', 'json', 'mp4', 'webm'], 'the file is there once')

    const kept = await videoFile(files, P, one.hash + '.webm')
    assert.deepEqual([kept.hash, kept.bytes], [one.hash, 404])
    for (const [what, why] of [[{ action: 'keep', reference: { ...it, hash: hash('x') } }, /NOT_FOUND/], [{ action: 'keep', reference: { ...it, path: 'C:/x' } }, /path/], [{ action: 'keep', reference: { ...it, type: 'exe' } }, /type/], [{ action: 'keep', reference: { ...it, agents: true } }, /agents/], [{ action: 'agents', item: 'keeper', clip: 'không có', hash: it.hash, agents: true }, /NOT_FOUND/]] as const)
      await assert.rejects(changeReference(files, P, what), why)
    for (const wrong of ['../x.mp4', one.hash + '.mp4', one.hash]) await assert.rejects(videoFile(files, P, wrong))
    await assert.rejects(takeVideo(files, P, sent(Buffer.from('<!doctype html>'))), /BAD_VIDEO/)
    await assert.rejects(takeVideo(files, P, sent(Buffer.from('x'))), /BAD_VIDEO/)
    await assert.rejects(takeVideo(files, P, sent(mp4), String(VIDEO_LIMIT + 1)), /BODY_LIMIT/)

    // What agents may see is said by its own command alone, for this video and until it is taken away.
    const open = async () => (await references(files, P)).map((x) => x.agents)
    await changeReference(files, P, { action: 'agents', item: 'keeper', clip: 'Chạy', hash: it.hash, agents: true })
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy', offset: 3 } })
    assert.deepEqual(await open(), [true, false], 'matching it anew leaves it open')
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy', hash: two.hash, type: 'mp4' } })
    assert.deepEqual(await open(), [false, false], 'another video is not open')
    await assert.rejects(changeReference(files, P, { action: 'agents', item: 'keeper', clip: 'Chạy', hash: it.hash, agents: true }), /NOT_FOUND/, 'a yes to the video before is none to this one')
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy' } })
    await changeReference(files, P, { action: 'agents', item: 'keeper', clip: 'Chạy', hash: it.hash, agents: true })
    await changeReference(files, P, { action: 'agents', item: 'keeper', clip: 'Chạy', hash: it.hash, agents: false })
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy', offset: 4 } })
    assert.deepEqual(await open(), [false, false], 'taken back, no window that matches it gives it again')
    await changeReference(files, P, { action: 'agents', item: 'keeper', clip: 'Chạy', hash: it.hash, agents: true })

    // Taken away it can come back; a day later it is gone, and its file with the last clip that had it.
    const now = Date.now()
    await changeReference(files, P, { action: 'remove', item: 'keeper', clip: 'Chạy' })
    await changeReference(files, P, { action: 'remove', item: 'keeper', clip: 'không có' })
    assert.equal((await references(files, P)).length, 1)
    await changeReference(files, P, { action: 'keep', reference: { ...it, clip: 'Chạy' } })
    assert.deepEqual(await open(), [false, false], 'back, and open to nobody')
    await changeReference(files, P, { action: 'remove', item: 'keeper', clip: 'Chạy' })
    for (const v of [one.hash + '.webm', two.hash + '.mp4']) utimesSync(join(s.root, 'projects', P, 'references', v), new Date(now - 9 * DAY), new Date(now - 9 * DAY))
    assert.equal((await references(files, P, now + DAY / 2)).length, 1)
    assert.deepEqual(await names(files), ['json', 'json', 'webm'], 'the one no clip has went; the one that was taken away can still come back')
    await references(files, P, now + 2 * DAY)
    assert.deepEqual(await names(files), ['json', 'webm'], 'the other clip still has it')
    await changeReference(files, P, { action: 'remove', item: 'keeper', clip: 'Đi' })
    assert.deepEqual([await references(files, P, now + 3 * DAY), await references(files, P, now + 3 * DAY), await names(files)], [[], [], []])
  } finally {
    await s.close()
  }
})

test('a backup holds the videos, and nothing that goes to an account does', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  const it = { item: 'keeper', clip: 'Đi', type: 'webm' as const, name: 'a.webm', offset: 0, fps: 30, tall: 300, laid: { x: 640, y: 677, m: 1.7 } }
  const whole = video('một đoạn phim')
  try {
    await init(s, P)
    const { hash: of } = await takeVideo(s.files, P, sent(whole))
    await changeReference(s.files, P, { action: 'keep', reference: { ...it, hash: of } })
    await changeReference(s.files, P, { action: 'agents', item: it.item, clip: it.clip, hash: of, agents: true })
    await snapshot(s, join(tmp.path, 'backup'))
    const held = await heldInFolder(s)
    assert.ok(![...held.files.values()].some((f) => f.hash === of) && !JSON.stringify([...held.rows]).includes(of), 'moving to an account takes it along')
  } finally {
    await s.close()
  }
  await restore(join(tmp.path, 'backup'), join(tmp.path, 'again'))
  const again = await LocalStore.open(join(tmp.path, 'again'))
  try {
    const [there] = await references(again.files, P)
    assert.deepEqual({ ...there, hash: '' }, { ...it, agents: true, hash: '' })
    assert.deepEqual(readFileSync(join(again.root, 'projects', P, 'references', there.hash + '.webm')), whole)
  } finally {
    await again.close()
  }
})
