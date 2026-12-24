// The hosted Studio's nightly copies, brought to this machine (docs/operations/hosted.md). It needs nothing but Node, tar and
// a kubectl that reaches the cluster; it reads there and changes nothing.
//   node tools/host-copies.mjs                bring what is not here yet, compare every file with its SHA-256, keep the newest 14
//   node tools/host-copies.mjs --install      macOS: do that every day at ten and at sign-in (daily-job.mjs); run it again after a
//                                             change here
//   node tools/host-copies.mjs --uninstall    take the daily job away; the copies stay
//   AAA_SERVER_BACKUPS   where they go; default ~/AAAStudio/server-backups
//   KUBE_CONTEXT         default alandev
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { daily, dailyJob } from './daily-job.mjs'

const KEEP = 14
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ$/
const dir = process.env.AAA_SERVER_BACKUPS || join(homedir(), 'AAAStudio', 'server-backups')
const context = process.env.KUBE_CONTEXT || 'alandev'
const pod = (...command) => ['--context', context, '--request-timeout=10m', '-n', 'aaa-studio', 'exec', 'deploy/studio', '-c', 'studio', '--', ...command]
const copies = () => (existsSync(dir) ? readdirSync(dir).filter((n) => NAME.test(n)).sort() : [])
const say = (text) => console.log(new Date().toISOString().slice(0, 19) + 'Z ' + text)

/** Every file the copy's own list names, with its SHA-256, and no other. */
function verify(folder) {
  const { files } = JSON.parse(readFileSync(join(folder, 'backup.json'), 'utf8'))
  const here = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory())
  const names = Object.keys(files)
  if (!files['studio.sqlite'] || here.length !== names.length + 1) throw Error(`${here.length} files, ${names.length + 1} expected`)
  for (const name of names)
    if (createHash('sha256').update(readFileSync(join(folder, name))).digest('hex') !== files[name]) throw Error('damaged: ' + name)
  return names.length
}
async function bring(name) {
  const stage = join(dir, name + '.partial')
  mkdirSync(stage)
  const from = spawn('kubectl', pod('tar', '-C', '/data/backups/' + name, '-cf', '-', '.'), { stdio: ['ignore', 'pipe', 'pipe'] })
  const to = spawn('tar', ['-C', stage, '-xf', '-'], { stdio: ['pipe', 'ignore', 'pipe'] })
  let said = ''
  for (const p of [from, to]) p.stderr.on('data', (b) => (said += b))
  from.stdout.pipe(to.stdin).on('error', () => {})
  const ends = await Promise.all([from, to].map((p) => new Promise((r) => p.on('close', r).on('error', (e) => ((said += e.message), r(1))))))
  if (ends.some(Boolean)) throw Error('did not arrive: ' + said.trim().split('\n').at(-1))
  const n = verify(stage)
  renameSync(stage, join(dir, name))
  say(`${name}: ${n} files, all with the right SHA-256`)
}
async function run() {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  for (const n of readdirSync(dir)) if (n.endsWith('.partial')) rmSync(join(dir, n), { recursive: true }) // cut off or damaged
  const { stdout } = await promisify(execFile)('kubectl', pod('ls', '/data/backups'))
  const there = stdout.split('\n').filter((n) => NAME.test(n)).sort()
  if (!there.length) throw Error('the server has no copy')
  const here = new Set(copies())
  const wanted = there.slice(-KEEP).filter((n) => !here.has(n))
  for (const name of wanted) await bring(name)
  // Only after new ones came: a server that stopped making copies never costs an old one here.
  if (wanted.length) for (const name of copies().slice(0, -KEEP)) rmSync(join(dir, name), { recursive: true })
  if (!wanted.length) say('nothing new; the newest is ' + there.at(-1))
}

const job = dailyJob({ label: 'aaa-studio.server-backup', file: import.meta.filename, dir, env: { AAA_SERVER_BACKUPS: dir, KUBE_CONTEXT: context } })

const mode = process.argv[2]
try {
  if (!mode) await run()
  else if (mode === '--daily') await daily(run, () => copies().at(-1), dir, say)
  else if (mode === '--install') {
    await job.install()
    say(`every day at ten and at sign-in, into ${dir}`)
  } else if (mode === '--uninstall') job.uninstall()
  else throw Error('usage: node tools/host-copies.mjs [--install|--uninstall]')
} catch (e) {
  console.error('host-copies: ' + e.message)
  process.exitCode = 1
}
