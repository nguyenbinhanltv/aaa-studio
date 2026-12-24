// The hosted Studio's data outside its cluster, on this machine (docs/operations/hosted-data.md): a dump of the whole database
// and the files of the accounts asked for, encrypted before they touch the disk, for a key that is not kept here
// (apps/api/copies.ts). The copy of everything on Cloudflare R2 is made in the cluster, and brought back with this too.
//   node tools/data-copies.mjs key <new file>                a new key: the secret half goes to that file and must then leave this
//                                                            machine; the public half stays with the copies
//   node tools/data-copies.mjs [<account>...]                a new copy; one stays for 30 days. Accounts are UUIDs; without one, all
//   node tools/data-copies.mjs --install <account>...        macOS: do that every day at ten and at sign-in; again after a change here
//   node tools/data-copies.mjs --uninstall                   take the daily job away; the copies stay
//   node tools/data-copies.mjs list                          which copies there are
//   node tools/data-copies.mjs restore <copy> <key file>     put a copy into a cluster whose database is empty
//   AAA_DATA_COPIES   where they go; default ~/AAAStudio/data-copies
//   KUBE_CONTEXT      default alandev
//   AAA_COPIES_ENDPOINT, _BUCKET, _KEY, _SECRET   list and restore: from this bucket instead of the folder
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { Objects } from '../apps/api/bucket.ts'
import { bucketPlace, copiesIn, copy, folderPlace, newKey, restore } from '../apps/api/copies.ts'
import { daily, dailyJob } from './daily-job.mjs'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, HOUR = 3600 * 1000
const dir = process.env.AAA_DATA_COPIES || join(homedir(), 'AAAStudio', 'data-copies')
const context = process.env.KUBE_CONTEXT || 'alandev'
const kubectl = (...args) => ['--context', context, ...args]
const ask = async (...args) => (await promisify(execFile)('kubectl', kubectl(...args), { maxBuffer: 2 ** 26 })).stdout
const say = (text) => console.log(new Date().toISOString().slice(0, 19) + 'Z ' + text)
const { AAA_COPIES_ENDPOINT: endpoint, AAA_COPIES_BUCKET: bucket, AAA_COPIES_KEY: accessKey, AAA_COPIES_SECRET: secretKey } = process.env
const elsewhere = endpoint && bucketPlace(new Objects({ endpoint, bucket, accessKey, secretKey, region: 'auto' }, '', HOUR))
const here = folderPlace(dir)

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

/** The accounts' bucket, over kubectl's own connection, with the key of that Secret. */
async function withFiles(secret, use) {
  const { data } = JSON.parse(await ask('-n', 'aaa-studio', 'get', 'secret', secret, '-o', 'json'))
  const [accessKey, secretKey] = ['access-key', 'secret-key'].map((k) => Buffer.from(data[k], 'base64').toString())
  const { child, ended } = run(['-n', 'seaweedfs', 'port-forward', 'svc/seaweedfs', ':8333'], ['ignore', 'pipe', 'pipe'])
  try {
    const port = await Promise.race([new Promise((r) => child.stdout.on('data', (b) => { const m = /127\.0\.0\.1:(\d+)/.exec(b); if (m) r(m[1]) })), ended.then(() => { throw Error('kubectl port-forward ended') })])
    return await use(new Objects({ endpoint: 'http://127.0.0.1:' + port, bucket: 'studio-files', accessKey, secretKey }))
  } finally {
    child.kill()
  }
}

async function keepKey(file) {
  if (existsSync(file) || existsSync(join(dir, 'recipient.txt'))) throw Error('there is a key already')
  const { identity, recipient } = await newKey()
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  writeFileSync(file, identity + '\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(join(dir, 'recipient.txt'), recipient + '\n')
  say(`the key is in ${file}. Put it in your password manager and delete the file: without the key no copy can be read, and with it anybody can`)
}
async function make(accounts) {
  const recipient = existsSync(join(dir, 'recipient.txt')) ? readFileSync(join(dir, 'recipient.txt'), 'utf8').trim() : ''
  if (!recipient) throw Error('there is no key yet: node tools/data-copies.mjs key <new file>')
  const dump = run(await inDatabase('pg_dump', '-Fc', '-d', 'studio'), ['ignore', 'pipe', 'pipe'])
  const all = (async function* () {
    yield* dump.child.stdout
    await dump.ended
  })()
  const { time, bytes, files, came } = await withFiles('studio-copies-s3', (from) => copy(here, recipient, all, from, accounts))
  say(`${time}: the database, ${bytes} bytes, and ${files} files, ${came} of them new`)
}
async function bringBack(time, keyFile) {
  const identity = readFileSync(resolve(keyFile), 'utf8').trim()
  const { stdout } = await promisify(execFile)('kubectl', kubectl(...(await inDatabase('psql', '-d', 'studio', '-Atc', "select count(*) from pg_class where relnamespace = 'public'::regnamespace"))))
  if (stdout.trim() !== '0') throw Error('the database is not empty: nothing was changed')
  const files = await withFiles('studio-files-s3', (to) =>
    restore(elsewhere || here, identity, time, (name, data) => to.put(name, data), async (dump) => {
      const load = run(await inDatabase('pg_restore', '-d', 'studio', '--single-transaction', '--exit-on-error'), ['pipe', 'ignore', 'pipe'])
      await Promise.all([pipeline(dump, load.child.stdin), load.ended])
    }))
  say(`${time}: the database and ${files} files are back`)
}
const copies = async (place) => copiesIn(await place.list())
const job = dailyJob({ label: 'aaa-studio.data-copies', file: import.meta.filename, dir, env: { AAA_DATA_COPIES: dir, KUBE_CONTEXT: context }, args: process.argv.slice(3) })

const [mode, ...rest] = process.argv.slice(2), accounts = rest.length > 0 && rest.every((a) => UUID.test(a))
try {
  if (mode === 'key' && rest.length === 1) await keepKey(resolve(rest[0]))
  else if (mode === 'restore' && rest.length === 2) await bringBack(...rest)
  else if (mode === 'list' && !rest.length) console.log((await copies(elsewhere || here)).join('\n') || 'none')
  else if (mode === '--install' && accounts) {
    await job.install()
    say(`every day at ten and at sign-in, into ${dir}`)
  } else if (mode === '--uninstall') job.uninstall()
  else if (mode === '--daily' && accounts) await daily(() => make(rest), async () => (await copies(here)).at(-1), dir, say)
  else if (process.argv.slice(2).every((a) => UUID.test(a))) await make(process.argv.slice(2))
  else throw Error('usage: node tools/data-copies.mjs [<account>...] | key <new file> | list | restore <copy> <key file> | --install <account>... | --uninstall')
} catch (e) {
  console.error('data-copies: ' + e.message)
  process.exitCode = 1
}
