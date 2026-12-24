// Copies of the server's store outside its cluster (docs/operations/hosted-data.md): a dump of the whole database and the
// files of the accounts, in a folder (the user's Mac, tools/data-copies.mjs) or in a bucket elsewhere (mirror.ts). All of it is
// encrypted with age before it is written, for a key whoever makes a copy does not have.
//
//   <time>/studio.dump.age   the database, as pg_dump -Fc writes it
//   <time>/files.json.age    what each file is called in the bucket, how large it is, and its name below
//   <time>/names.json        the names below that this copy needs; written last, so a copy without it was cut off
//   files/<name>.age         each file once, for all copies. The name says nothing about it
import { createReadStream, createWriteStream, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
import { Decrypter, Encrypter, generateIdentity, identityToRecipient } from 'age-encryption'
import type { Objects } from './bucket.ts'
import { hash } from './db.ts'

/** A new key: the half that opens copies, and the half that makes them. */
export async function newKey() {
  const identity = await generateIdentity()
  return { identity, recipient: await identityToRecipient(identity) }
}

export interface Place {
  /** Every name there is, and when it was written. */
  list(): Promise<{ name: string; at: number }[]>
  read(name: string): Promise<Readable>
  /** Whole or not at all. */
  write(name: string, from: Readable): Promise<void>
  remove(name: string): Promise<void>
}
export function folderPlace(root: string): Place {
  const at = (name: string) => join(root, name)
  return {
    async list() {
      mkdirSync(root, { recursive: true, mode: 0o700 })
      const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
      return files.map((f) => ({ name: f.slice(root.length + 1).replaceAll('\\', '/'), at: statSync(f).mtimeMs }))
    },
    read: async (name) => createReadStream(at(name)),
    async write(name, from) {
      mkdirSync(dirname(at(name)), { recursive: true, mode: 0o700 })
      await pipeline(from, createWriteStream(at(name) + '.partial', { mode: 0o600 }))
      renameSync(at(name) + '.partial', at(name))
    },
    async remove(name) {
      rmSync(at(name), { force: true })
      const folder = dirname(at(name))
      if (folder !== root && !readdirSync(folder).length) rmSync(folder, { recursive: true })
    },
  }
}
/** S3 wants to know the length and the SHA-256 of what comes, so a file waits on this machine's disk, encrypted. */
export function bucketPlace(bucket: Objects): Place {
  return {
    list: () => bucket.list(''),
    read: (name) => bucket.open(name),
    async write(name, from) {
      const tmp = mkdtempSync(join(realpathSync(tmpdir()), 'aaa-copy-')), path = join(tmp, 'file'), sha = createHash('sha256')
      try {
        await pipeline(from, new Transform({ transform: (b, _, next) => (sha.update(b), next(null, b)) }), createWriteStream(path, { mode: 0o600 }))
        await bucket.send(name, path, sha.digest('hex'))
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    },
    remove: (name) => bucket.remove(name),
  }
}

/** A copy stays for so many days, and the newest one always. */
const KEEP = 30
const NAME = /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ)\//
const timeOf = (copy: string) => Date.parse(copy.replace(/T(\d\d)-(\d\d)-/, 'T$1:$2:'))
/** The copies that are whole, the oldest first. */
export const copiesIn = (all: { name: string }[]) => all.filter((f) => f.name.endsWith('/names.json') && NAME.test(f.name)).map((f) => f.name.slice(0, -11)).sort()
const text = async (from: Readable) => Buffer.concat(await from.toArray()).toString()
/** What is stored under a name never changes, and if it ever did, both would be kept. */
const kept = (f: { name: string; etag: string }) => 'files/' + hash(f.name + '\n' + f.etag) + '.age'

// The same streams under two names, Node's and the browser's.
const web = (from: Readable) => Readable.toWeb(from) as unknown as ReadableStream<Uint8Array>
const node = (from: ReadableStream<Uint8Array>) => Readable.fromWeb(from as unknown as import('node:stream/web').ReadableStream)
async function encrypted(recipient: string, from: AsyncIterable<Buffer> | Buffer[]) {
  const e = new Encrypter()
  e.addRecipient(recipient)
  return node(await e.encrypt(web(Readable.from(from))))
}
async function decrypted(identity: string, from: Readable) {
  const d = new Decrypter()
  d.addIdentity(identity)
  return node(await d.decrypt(web(from)))
}
async function each<T>(all: T[], work: (one: T) => Promise<unknown>, lanes = 4) {
  const left = all.values()
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (const one of left) await work(one)
  }))
}

/** `dump` throws when the database could not be read to its end. `accounts`: whose files come along; everybody's when it is empty. The database comes first: a file is stored before a row
 *  names it and swept a week after the last one did, so what the dump names is there when the files are read. */
export async function copy(place: Place, recipient: string, dump: AsyncIterable<Buffer>, files: Objects, accounts: string[] = [], now = Date.now()) {
  const time = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z').replaceAll(':', '-')
  let bytes = 0
  await place.write(time + '/studio.dump.age', await encrypted(recipient, (async function* () {
    for await (const part of dump) yield ((bytes += part.length), part)
    if (!bytes) throw Error('the dump of the database is empty')
  })()))
  const all = (await Promise.all((accounts.length ? accounts.map((a) => 't/' + a) : ['t']).map((folder) => files.list(folder)))).flat()
  const there = new Set((await place.list()).map((f) => f.name)), wanted = all.filter((f) => !there.has(kept(f)))
  await each(wanted, async (f) => {
    const from = await files.open(f.name)
    await place.write(kept(f), await encrypted(recipient, (async function* () {
      let n = 0
      for await (const part of from) yield ((n += part.length), part)
      if (n !== f.bytes) throw Error(`${f.name}: ${n} of ${f.bytes} bytes arrived`)
    })()))
  })
  await place.write(time + '/files.json.age', await encrypted(recipient, [Buffer.from(JSON.stringify(all.map((f) => ({ name: f.name, bytes: f.bytes, as: kept(f) }))))]))
  await place.write(time + '/names.json', Readable.from([Buffer.from(JSON.stringify(all.map(kept)))]))
  await forget(place, now)
  return { time, bytes, files: all.length, came: wanted.length }
}
/** What is older than KEEP days and in no copy that stays. A bucket may be locked for that long: nothing younger is touched. */
async function forget(place: Place, now: number) {
  const all = await place.list(), copies = copiesIn(all), old = (at: number) => now - at > KEEP * 24 * 3600 * 1000
  const stay = new Set(copies.filter((c, i) => i === copies.length - 1 || !old(timeOf(c)))), named = new Set<string>()
  for (const c of stay) for (const name of JSON.parse(await text(await place.read(c + '/names.json')))) named.add(name)
  const gone = all.filter(({ name, at }) => old(at) && (name.startsWith('files/') ? !named.has(name) : NAME.test(name) && !stay.has(NAME.exec(name)![1])))
  // The list of a copy goes first: without it the rest of the folder is no copy any more.
  gone.sort((a, b) => Number(b.name.endsWith('/names.json')) - Number(a.name.endsWith('/names.json')))
  for (const { name } of gone) await place.remove(name)
}

/** The files first, for the same reason the other way round: no row is there before its file. */
export async function restore(place: Place, identity: string, time: string, put: (name: string, data: Buffer) => Promise<unknown>, database: (dump: Readable) => Promise<unknown>) {
  const copies = copiesIn(await place.list())
  if (!copies.includes(time)) throw Error(`no copy ${time}; there are: ${copies.join(', ') || 'none'}`)
  const files: { name: string; bytes: number; as: string }[] = JSON.parse(await text(await decrypted(identity, await place.read(time + '/files.json.age'))))
  await each(files, async (f) => {
    const data = Buffer.concat(await (await decrypted(identity, await place.read(f.as))).toArray())
    if (data.length !== f.bytes) throw Error(`${f.name}: ${data.length} of ${f.bytes} bytes`)
    await put(f.name, data)
  })
  await database(await decrypted(identity, await place.read(time + '/studio.dump.age')))
  return files.length
}
