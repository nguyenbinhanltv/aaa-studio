// The videos and pictures kept with clips (references.ts): taken in as they are, kept once, back within a day, gone after
// it, in a backup, and in nothing that goes to an account; and a picture an agent names, which then stands beside its motion.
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
import { idOf, KINDS, PICTURE_LIMIT, VIDEO_LIMIT, type Kind } from '../reference-kinds.ts'
import { changeReference, pictureNamed, referenceFile, references, standsBeside, takeReference } from '../references.ts'
import { localOnly, open } from './kept.ts'

const { png } = (await import(new URL('../../../tests/lib/avatar-sample.mjs', import.meta.url).href)) as { png(w: number, h: number, value?: number): Buffer }

const P = demoId || 'thu', DAY = 24 * 3600 * 1000
const video = (of: string) => Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.from(of.repeat(400))])
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(900, 7)])
/** A picture as far as its head goes, with what a camera writes before it. */
const jpeg = (w: number, h: number) => Buffer.concat([Buffer.from('ffd8ffe1012c', 'hex'), Buffer.alloc(298, 1), Buffer.from([0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3]), Buffer.alloc(9), Buffer.from('ffda', 'hex')])
function webp(w: number, h: number) {
  const b = Buffer.alloc(30)
  b.write('RIFF')
  b.writeUInt32LE(22, 4)
  b.write('WEBPVP8X', 8)
  b.writeUInt32LE(10, 16)
  b.writeUIntLE(w - 1, 24, 3)
  b.writeUIntLE(h - 1, 27, 3)
  return b
}
const sent = (b: Buffer) => (async function* () { yield b.subarray(0, 5); yield b.subarray(5) })()
const names = async (files: Files) => (await files.list(`projects/${P}/references`)).map((f) => f.name.split('/').at(-1)!.replace(/^.*\./, '')).sort()

test('a video stays with its clip, and leaves a day after it was taken away', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  try {
    await init(s, P)
    const { files } = s
    assert.deepEqual(await references(files, P), [])
    const one = await takeReference(files, P, sent(video('a'))), two = await takeReference(files, P, sent(mp4))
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

    const kept = await referenceFile(files, P, one.hash + '.webm')
    assert.deepEqual([kept.hash, kept.bytes], [one.hash, 404])
    for (const [what, why] of [[{ action: 'keep', reference: { ...it, hash: hash('x') } }, /NOT_FOUND/], [{ action: 'keep', reference: { ...it, path: 'C:/x' } }, /path/], [{ action: 'keep', reference: { ...it, type: 'exe' } }, /type/], [{ action: 'keep', reference: { ...it, agents: true } }, /agents/], [{ action: 'agents', item: 'keeper', clip: 'không có', hash: it.hash, agents: true }, /NOT_FOUND/]] as const)
      await assert.rejects(changeReference(files, P, what), why)
    for (const wrong of ['../x.mp4', one.hash + '.mp4', one.hash]) await assert.rejects(referenceFile(files, P, wrong))
    await assert.rejects(takeReference(files, P, sent(Buffer.from('<!doctype html>'))), /BAD_VIDEO/)
    await assert.rejects(takeReference(files, P, sent(Buffer.from('x'))), /BAD_VIDEO/)
    await assert.rejects(takeReference(files, P, sent(mp4), String(VIDEO_LIMIT + 1)), /BODY_LIMIT/)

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

test('a backup holds the videos and pictures, and nothing that goes to an account does', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  const it = { item: 'keeper', clip: 'Đi', type: 'webm' as const, name: 'a.webm', offset: 0, fps: 30, tall: 300, laid: { x: 640, y: 677, m: 1.7 } }
  const whole = video('một đoạn phim')
  try {
    await init(s, P)
    const { hash: of } = await takeReference(s.files, P, sent(whole))
    await changeReference(s.files, P, { action: 'keep', reference: { ...it, hash: of } })
    await changeReference(s.files, P, { action: 'agents', item: it.item, clip: it.clip, hash: of, agents: true })
    const drawn = await takeReference(s.files, P, sent(png(6, 9)))
    await changeReference(s.files, P, { action: 'keep', reference: { ...it, clip: 'Đứng', hash: drawn.hash, type: drawn.type } })
    await snapshot(s, join(tmp.path, 'backup'))
    const held = await heldInFolder(s)
    assert.ok(![...held.files.values()].some((f) => f.hash === of) && !JSON.stringify([...held.rows]).includes(of), 'moving to an account takes it along')
  } finally {
    await s.close()
  }
  await restore(join(tmp.path, 'backup'), join(tmp.path, 'again'))
  const again = await LocalStore.open(join(tmp.path, 'again'))
  try {
    const [there, picture] = await references(again.files, P)
    assert.deepEqual({ ...there, hash: '' }, { ...it, agents: true, hash: '' })
    assert.deepEqual([picture.clip, picture.agents, readFileSync(join(again.root, 'projects', P, 'references', picture.hash + '.png')).equals(png(6, 9))], ['Đứng', false, true])
    assert.deepEqual(readFileSync(join(again.root, 'projects', P, 'references', there.hash + '.webm')), whole)
  } finally {
    await again.close()
  }
})

test('a picture is taken in as a video is, and one that is broken, too large or of another kind is not', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  try {
    await init(s, P)
    const { files } = s, it = { item: 'keeper', offset: 0, fps: 30, agents: false }
    const pictures = { png: png(6, 9), jpeg: jpeg(3024, 4032), webp: webp(8192, 1) } satisfies Partial<Record<Kind, Buffer>>
    for (const [type, bytes] of Object.entries(pictures) as [keyof typeof pictures, Buffer][]) {
      assert.deepEqual(await takeReference(files, P, sent(bytes), String(bytes.length)), { hash: hash(bytes), type, bytes: bytes.length })
      const { agents, ...reference } = { ...it, clip: type, hash: hash(bytes), type, name: 'dáng.' + type }
      assert.deepEqual(await changeReference(files, P, { action: 'keep', reference }), { ...reference, agents })
      assert.deepEqual((await referenceFile(files, P, hash(bytes) + '.' + type)).bytes, bytes.length)
    }
    assert.deepEqual((await references(files, P)).map((r) => r.type), ['jpeg', 'png', 'webp'])
    const cut = png(6, 9).subarray(0, 20), sides = [png(8193, 1), jpeg(1, 9000), webp(8193, 1)], svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')
    for (const wrong of [cut, ...sides, svg, Buffer.from('GIF89a' + 'x'.repeat(60)), Buffer.from('RIFF1234WAVEfmt '), Buffer.from('ffd8ff', 'hex')])
      await assert.rejects(takeReference(files, P, sent(wrong)), /BAD_VIDEO/, wrong.toString('latin1', 0, 12))
    await assert.rejects(takeReference(files, P, sent(Buffer.concat([png(6, 9), Buffer.alloc(PICTURE_LIMIT)]))), /BODY_LIMIT/, 'a picture as large as a video may be')
    assert.deepEqual(await names(files), ['jpeg', 'json', 'json', 'json', 'png', 'webp'], 'nothing of the refused ones stays')

    // Each kind that can be kept is swept, and only what lies there under such a name is given out.
    const now = Date.now()
    for (const type of Object.keys(pictures)) await changeReference(files, P, { action: 'remove', item: 'keeper', clip: type })
    for (const [type, bytes] of Object.entries(pictures)) utimesSync(join(s.root, 'projects', P, 'references', hash(bytes) + '.' + type), new Date(now - 9 * DAY), new Date(now - 9 * DAY))
    await references(files, P, now + 2 * DAY)
    await references(files, P, now + 2 * DAY)
    assert.deepEqual(await names(files), [], 'a picture no clip has stays for ever')
    for (const wrong of [hash('x') + '.png', hash(pictures.png) + '.gif']) await assert.rejects(referenceFile(files, P, wrong))
    assert.deepEqual(Object.keys(KINDS), ['mp4', 'webm', 'png', 'jpeg', 'webp'])
  } finally {
    await s.close()
  }
})

test('an agent names a picture only once the user lets it, and it then stands beside the motion', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-references-'))
  const s = await open(join(tmp.path, 'home')) as LocalStore
  try {
    await init(s, P)
    const { files } = s, of = png(6, 9), film = video('a'), id = idOf({ hash: hash(of) }), place = { item: 'keeper', clip: 'dáng' }
    const keep = async (bytes: Buffer, clip: string, name: string) => {
      const { hash, type } = await takeReference(files, P, sent(bytes))
      await changeReference(files, P, { action: 'keep', reference: { item: 'keeper', clip, hash, type, name, offset: 0, fps: 30 } })
      return hash
    }
    const allow = (clip: string, hash: string, agents = true) => changeReference(files, P, { action: 'agents', item: 'keeper', clip, hash, agents })
    const beside = async (item: string, clip: string) => (await references(files, P)).find((r) => r.item === item && r.clip === clip)
    await keep(of, place.clip, 'ngồi ghế.png')
    assert.match(id, /^ref-[0-9a-f]{10}$/)
    await assert.rejects(pictureNamed(files, P, id), /UNKNOWN_PICTURE/, 'one the user keeps to themself')
    await allow(place.clip, hash(of))
    const picture = { hash: hash(of), type: 'png' as const, name: 'ngồi ghế.png' }
    assert.deepEqual(await pictureNamed(files, P, id), picture)
    await keep(film, 'phim', 'a.webm')
    await allow('phim', hash(film))
    for (const wrong of [idOf({ hash: hash(film) }), id.slice(0, -1), hash(of), 'ref-' + '0'.repeat(10), '']) await assert.rejects(pictureNamed(files, P, wrong), /UNKNOWN_PICTURE/, wrong)

    // It lies beside the motion on its first frame, shut to agents there, and once more says nothing new.
    await standsBeside(files, P, { item: 'figure', clip: 'own-1a2b3c4d' }, picture)
    assert.deepEqual(await beside('figure', 'own-1a2b3c4d'), { item: 'figure', clip: 'own-1a2b3c4d', ...picture, offset: 0, fps: 30, agents: false })
    await changeReference(files, P, { action: 'keep', reference: { item: 'figure', clip: 'own-1a2b3c4d', ...picture, offset: 0, fps: 30, tall: 700 } })
    await standsBeside(files, P, { item: 'figure', clip: 'own-1a2b3c4d' }, picture)
    assert.equal((await beside('figure', 'own-1a2b3c4d'))?.tall, 700, 'what the user measured on it is gone')
    // What the user put there stays; what lies beside another clip as well makes room; what was taken away stays away.
    await standsBeside(files, P, { item: 'keeper', clip: 'phim' }, picture)
    assert.equal((await beside('keeper', 'phim'))?.hash, hash(film), 'a film the user keeps nowhere else is gone')
    const other = png(9, 6)
    await keep(other, 'dáng khác', 'khác.png')
    await standsBeside(files, P, { item: 'figure', clip: 'own-1a2b3c4d' }, { hash: hash(other), type: 'png', name: 'khác.png' })
    assert.deepEqual([(await beside('figure', 'own-1a2b3c4d'))?.name, (await beside('figure', 'own-1a2b3c4d'))?.tall], ['khác.png', undefined])
    await changeReference(files, P, { action: 'remove', item: 'figure', clip: 'own-1a2b3c4d' })
    await standsBeside(files, P, { item: 'figure', clip: 'own-1a2b3c4d' }, { hash: hash(other), type: 'png', name: 'khác.png' })
    assert.equal(await beside('figure', 'own-1a2b3c4d'), undefined, 'taken away by the user, and back by itself')
    // Its file is gone or the project is full: the motion was saved, so nothing is refused.
    await standsBeside(files, P, { item: 'figure', clip: 'own-00000000' }, { ...picture, hash: hash('gone') })
    assert.equal(await beside('figure', 'own-00000000'), undefined)

    await allow(place.clip, hash(of), false)
    await assert.rejects(pictureNamed(files, P, id), /UNKNOWN_PICTURE/, 'taken back')
  } finally {
    await s.close()
  }
})
