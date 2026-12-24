// The copies that leave the server (copies.ts), in a folder and in a bucket, against a real bucket: everything comes back as it
// was, nothing of it can be read on the way, and a copy that was cut off does not count.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { Objects } from '../bucket.ts'
import { bucketPlace, copiesIn, copy, folderPlace, newKey, restore } from '../copies.ts'
import { servers } from './kept.ts'

if (servers) {
  const at = servers.bucket, DAY = 24 * 3600 * 1000, dir = mkdtempSync(join(tmpdir(), 'aaa-copies-')), run = randomUUID()
  const [a, b] = [randomUUID(), randomUUID()], source = new Objects(at), outside = new Objects(at, `outside/${run}/`)
  const { identity, recipient } = await newKey()
  after(async () => {
    rmSync(dir, { recursive: true, force: true })
    for (const f of await outside.list('')) await outside.remove(f.name)
    for (const who of [a, b]) for (const f of await source.list('t/' + who)) await source.remove(f.name)
  })
  const dump = (text: string) => (async function* () { yield Buffer.from('PGDMP'); yield Buffer.from(text) })()
  const back = async (place: ReturnType<typeof folderPlace>, time: string, key = identity) => {
    const files = new Map<string, Buffer>()
    let database = ''
    await restore(place, key, time, async (name, data) => void files.set(name, data), async (from) => {
      assert(files.size) // no row before its file
      database = Buffer.concat(await from.toArray()).toString()
    })
    return { files, database }
  }

  for (const [kind, place] of [['a folder', folderPlace(dir)], ['a bucket', bucketPlace(outside)]] as const)
    test(kind + ': a copy, a second with only what is new, and both come back', async () => {
      const files = new Map([[`t/${a}/projects/p/objects/x`, randomBytes(200000)], [`t/${a}/projects/p/annotations/shots/n.jpg`, Buffer.from('a picture')], [`t/${b}/projects/q/objects/y`, Buffer.from('glTF of B')]])
      for (const [name, data] of files) await source.put(name, data)
      const start = Date.now(), first = await copy(place, recipient, dump('one'), source, [a, b], start)
      assert.deepEqual([first.files, first.came], [3, 3])
      const it = await back(place, first.time)
      assert.equal(it.database, 'PGDMPone')
      const sorted = (all: Map<string, Buffer>) => [...all].sort(([x], [y]) => (x < y ? -1 : 1))
      assert.deepEqual(sorted(it.files), sorted(files))

      // One changes, one goes; the third is not sent again.
      const [x, picture] = [...files.keys()]
      await source.put(picture, 'another')
      await source.remove(x)
      const second = await copy(place, recipient, dump('two'), source, [a, b], start + DAY)
      assert.deepEqual([second.files, second.came], [2, 1])
      assert.equal((await back(place, second.time)).files.get(picture)!.toString(), 'another')
      assert.equal((await back(place, first.time)).files.get(picture)!.toString(), 'a picture')

      // Cut off: the error comes through, the copy does not count and can be made again.
      const broken = (async function* () { yield Buffer.from('PGDMP'); throw Error('the line went') })()
      await assert.rejects(copy(place, recipient, broken, source, [a, b], start + 2 * DAY), /the line went/)
      await assert.rejects(copy(place, recipient, (async function* () {})(), source, [a, b], start + 2 * DAY), /empty/)
      assert.deepEqual(copiesIn(await place.list()), [first.time, second.time])
      await assert.rejects(back(place, 'no'), /no copy no/)
      await assert.rejects(back(place, first.time, (await newKey()).identity))

      // One account alone.
      const alone = await copy(place, recipient, dump('three'), source, [b], start + 3 * DAY)
      assert.deepEqual([...(await back(place, alone.time)).files.keys()], [`t/${b}/projects/q/objects/y`])

      // After 30 days a copy goes, with the files only it had; the newest stays however old it is.
      const later = await copy(place, recipient, dump('four'), source, [b], start + 32 * DAY + 1000)
      assert.deepEqual(copiesIn(await place.list()), [alone.time, later.time])
      assert.equal((await place.list()).filter((f) => f.name.startsWith('files/')).length, 1)
      assert.equal((await back(place, later.time)).database, 'PGDMPfour')
      for (const [name] of files) await source.remove(name)
    })

  test('nothing in it can be read: neither what it holds nor whose it is', () => {
    const all = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
    assert(all.length > 5)
    for (const f of all) {
      const bytes = readFileSync(f)
      for (const word of ['PGDMP', 'glTF', a, b, 'projects/']) assert(!bytes.includes(word) && !f.includes(word), `${f}: ${word}`)
      if (f.endsWith('.age')) assert.equal(bytes.subarray(0, 21).toString(), 'age-encryption.org/v1')
    }
  })
}
