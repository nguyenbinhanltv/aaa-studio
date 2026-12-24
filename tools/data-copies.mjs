// The hosted Studio's data outside its cluster (docs/operations/hosted-data.md): a dump of the whole database and the files
// of the accounts asked for, encrypted before they touch this machine's disk, for a key that is not kept here.
//   node tools/data-copies.mjs key <new file>                a new key: the secret half goes to that file and must then leave this
//                                                            machine; the public half stays with the copies
//   node tools/data-copies.mjs [<account>...]                a new copy; the newest 14 stay. Accounts are UUIDs; without one, all
//   node tools/data-copies.mjs restore <copy> <key file>     put a copy into a cluster whose database is empty
//   AAA_DATA_COPIES   where they go; default ~/AAAStudio/data-copies
//   KUBE_CONTEXT      default alandev
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const apps = createRequire(new URL('../apps/package.json', import.meta.url))
const age = await import(pathToFileURL(apps.resolve('age-encryption')).href)
const { AwsClient } = apps('aws4fetch')

const KEEP = 14
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ$/, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const dir = process.env.AAA_DATA_COPIES || join(homedir(), 'AAAStudio', 'data-copies')
const kubectl = (...args) => ['--context', process.env.KUBE_CONTEXT || 'alandev', ...args]
const ask = async (...args) => (await promisify(execFile)('kubectl', kubectl(...args), { maxBuffer: 2 ** 26 })).stdout
const copies = () => (existsSync(dir) ? readdirSync(dir).filter((n) => NAME.test(n)).sort() : [])
const say = (text) => console.log(new Date().toISOString().slice(0, 19) + 'Z ' + text)

/** A program that must end well, and what it said if it did not. */
function run(args, stdio) {
  const child = spawn('kubectl', kubectl(...args), { stdio })
  let said = ''
  child.stderr.on('data', (b) => (said = (said + b).slice(-2000)))
  const ended = new Promise((done, fail) => child.once('error', fail).once('close', (code) => (code ? fail(Error(said.trim() || 'kubectl ended with ' + code)) : done())))
  ended.catch(() => {}) // waited for below, after the stream
  return { child, ended }
}
const primary = async () => {
  const pod = (await ask('-n', 'aaa-studio', 'get', 'pod', '-l', 'cnpg.io/cluster=studio-db,cnpg.io/instanceRole=primary', '-o', 'name')).trim()
  if (!pod || pod.includes('\n')) throw Error('the database has no pod that takes writes')
  return pod
}
const inDatabase = async (...command) => ['-n', 'aaa-studio', 'exec', '-i', await primary(), '-c', 'postgres', '--', ...command]

/** The bucket, over kubectl's own connection, with the key of that Secret. */
async function withBucket(secret, use) {
  const { data } = JSON.parse(await ask('-n', 'aaa-studio', 'get', 'secret', secret, '-o', 'json'))
  const [accessKeyId, secretAccessKey] = ['access-key', 'secret-key'].map((k) => Buffer.from(data[k], 'base64').toString())
  const s3 = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'us-east-1', retries: 3 })
  const { child, ended } = run(['-n', 'seaweedfs', 'port-forward', 'svc/seaweedfs', ':8333'], ['ignore', 'pipe', 'pipe'])
  try {
    const port = await Promise.race([new Promise((r) => child.stdout.on('data', (b) => { const m = /127\.0\.0\.1:(\d+)/.exec(b); if (m) r(m[1]) })), ended.then(() => { throw Error('kubectl port-forward ended') })])
    return await use(async (path, init) => {
      const r = await s3.fetch(`http://127.0.0.1:${port}/studio-files${path}`, init)
      if (!r.ok) throw Error(`the file store answers ${r.status}: ${(await r.text()).slice(0, 300)}`)
      return r
    })
  } finally {
    child.kill()
  }
}
const address = (key) => '/' + key.split('/').map(encodeURIComponent).join('/')
const text = (xml) => xml.replace(/&(?:#(\d+)|(\w+));/g, (all, n, word) => (n ? String.fromCodePoint(Number(n)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[word] ?? all)))
async function list(get, prefix) {
  const found = []
  for (let next = ''; ; ) {
    const xml = await (await get('?' + new URLSearchParams({ 'list-type': '2', prefix, ...(next && { 'continuation-token': next }) }))).text()
    const field = (from, name) => text(new RegExp(`<${name}>([^<]*)</${name}>`).exec(from)?.[1] ?? '')
    for (const [, one] of xml.matchAll(/<Contents>(.*?)<\/Contents>/gs)) found.push({ key: field(one, 'Key'), bytes: Number(field(one, 'Size')), etag: field(one, 'ETag').replaceAll('"', '') })
    next = field(xml, 'IsTruncated') === 'true' ? field(xml, 'NextContinuationToken') : ''
    if (!next) return found
  }
}
/** Where a file lies here: what is stored under a name never changes, and if it ever did, both would be kept. */
const kept = (o) => join(dir, 'files', createHash('sha256').update(o.key + '\n' + o.etag).digest('hex') + '.age')

/** Through age to the disk, and only then under its name. */
async function encrypt(recipient, from, path, bytes) {
  const e = new age.Encrypter()
  e.addRecipient(recipient)
  let n = 0
  const counted = Readable.from(from).pipe(new Transform({ transform(b, _, next) { n += b.length; next(null, b) } }))
  await pipeline(Readable.fromWeb(await e.encrypt(Readable.toWeb(counted))), createWriteStream(path + '.partial', { mode: 0o600 }))
  if (bytes !== undefined && n !== bytes) throw Error(`${n} of ${bytes} bytes arrived`)
  renameSync(path + '.partial', path)
  return n
}
async function decrypt(identity, path) {
  const d = new age.Decrypter()
  d.addIdentity(identity)
  return Readable.fromWeb(await d.decrypt(Readable.toWeb(createReadStream(path))))
}

async function newKey(file) {
  if (existsSync(file) || existsSync(join(dir, 'recipient.txt'))) throw Error('there is a key already')
  const identity = await age.generateIdentity()
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  writeFileSync(file, identity + '\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(join(dir, 'recipient.txt'), (await age.identityToRecipient(identity)) + '\n')
  say(`the key is in ${file}. Put it in your password manager and delete the file: without the key no copy can be read, and with it anybody can`)
}
async function copy(accounts) {
  const recipient = existsSync(join(dir, 'recipient.txt')) ? readFileSync(join(dir, 'recipient.txt'), 'utf8').trim() : ''
  if (!recipient) throw Error('there is no key yet: node tools/data-copies.mjs key <new file>')
  const name = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replaceAll(':', '-'), stage = join(dir, name + '.partial')
  mkdirSync(join(dir, 'files'), { recursive: true, mode: 0o700 })
  for (const n of readdirSync(dir)) if (n.endsWith('.partial')) rmSync(join(dir, n), { recursive: true }) // cut off
  mkdirSync(stage)
  // The database first. A file is stored before a row names it and swept a week after the last one did, so what this dump
  // names is there when the files are read.
  const dump = run(await inDatabase('pg_dump', '-Fc', '-d', 'studio'), ['ignore', 'pipe', 'pipe'])
  const bytes = await encrypt(recipient, dump.child.stdout, join(stage, 'studio.dump.age'))
  await dump.ended
  const files = await withBucket('studio-copies-s3', async (get) => {
    const all = (await Promise.all((accounts.length ? accounts.map((a) => `t/${a}/`) : ['t/']).map((p) => list(get, p)))).flat()
    const wanted = all.filter((o) => !existsSync(kept(o)))
    const next = wanted.values()
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (const o of next) await encrypt(recipient, (await get(address(o.key))).body, kept(o), o.bytes)
    }))
    return { all, came: wanted.length }
  })
  writeFileSync(join(stage, 'files.json'), JSON.stringify(files.all))
  renameSync(stage, join(dir, name))
  for (const old of copies().slice(0, -KEEP)) rmSync(join(dir, old), { recursive: true })
  const named = new Set(copies().flatMap((n) => JSON.parse(readFileSync(join(dir, n, 'files.json'), 'utf8')).map(kept)))
  for (const f of readdirSync(join(dir, 'files'))) if (!named.has(join(dir, 'files', f))) rmSync(join(dir, 'files', f))
  say(`${name}: the database, ${bytes} bytes, and ${files.all.length} files, ${files.came} of them new`)
}
async function restore(name, keyFile) {
  const from = join(dir, name), identity = readFileSync(resolve(keyFile), 'utf8').trim()
  if (!NAME.test(name) || !existsSync(from)) throw Error(`no copy ${name}; there are: ${copies().join(', ') || 'none'}`)
  const { stdout } = await promisify(execFile)('kubectl', kubectl(...(await inDatabase('psql', '-d', 'studio', '-Atc', "select count(*) from pg_class where relnamespace = 'public'::regnamespace"))))
  if (stdout.trim() !== '0') throw Error('the database is not empty: nothing was changed')
  const files = JSON.parse(readFileSync(join(from, 'files.json'), 'utf8'))
  // The files first, for the same reason the other way round: no row is there before its file.
  await withBucket('studio-files-s3', async (put) => {
    const next = files.values()
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (const o of next) {
        const body = Buffer.concat(await (await decrypt(identity, kept(o))).toArray())
        if (body.length !== o.bytes) throw Error(`${o.key}: ${body.length} of ${o.bytes} bytes`)
        await (await put(address(o.key), { method: 'PUT', body, headers: { 'X-Amz-Content-Sha256': createHash('sha256').update(body).digest('hex') } })).arrayBuffer()
      }
    }))
  })
  const load = run(await inDatabase('pg_restore', '-d', 'studio', '--single-transaction', '--exit-on-error'), ['pipe', 'ignore', 'pipe'])
  await Promise.all([pipeline(await decrypt(identity, join(from, 'studio.dump.age')), load.child.stdin), load.ended])
  say(`${name}: the database and ${files.length} files are back`)
}

const [mode, ...rest] = process.argv.slice(2)
try {
  if (mode === 'key' && rest.length === 1) await newKey(resolve(rest[0]))
  else if (mode === 'restore' && rest.length === 2) await restore(...rest)
  else if (process.argv.slice(2).every((a) => UUID.test(a))) await copy(process.argv.slice(2))
  else throw Error('usage: node tools/data-copies.mjs [<account>...] | key <new file> | restore <copy> <key file>')
} catch (e) {
  console.error('data-copies: ' + e.message)
  process.exitCode = 1
}
