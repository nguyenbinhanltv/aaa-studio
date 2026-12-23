// The hosted Studio's nightly copies, brought to this machine (docs/operations/hosted.md). It needs nothing but Node, tar and
// a kubectl that reaches the cluster; it reads there and changes nothing.
//   node tools/host-copies.mjs                bring what is not here yet, compare every file with its SHA-256, keep the newest 14
//   node tools/host-copies.mjs --install      macOS: do that every day at ten and at sign-in, with a copy of this file, so the
//                                             job does not depend on this folder or its branch; run it again after a change here
//   node tools/host-copies.mjs --uninstall    take the daily job away; the copies stay
//   AAA_SERVER_BACKUPS   where they go; default ~/AAAStudio/server-backups
//   KUBE_CONTEXT         default alandev
import { execFile, execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { promisify } from 'node:util'

const KEEP = 14
const OLD = 3 // days without a new copy before this machine says so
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

// The daily job.
const LABEL = 'aaa-studio.server-backup'
const plist = join(homedir(), 'Library', 'LaunchAgents', LABEL + '.plist')
const agent = join(dir, 'host-copies.mjs')
const launchctl = (...args) => execFileSync('launchctl', args, { stdio: 'pipe' })
const loaded = () => {
  try {
    return Boolean(launchctl('print', `gui/${process.getuid()}/${LABEL}`))
  } catch {
    return false
  }
}
function uninstall() {
  if (loaded()) launchctl('bootout', `gui/${process.getuid()}/${LABEL}`)
  rmSync(plist, { force: true })
  rmSync(agent, { force: true })
}
/** Where PATH has a program; for Node the address that survives an update, not the version's own folder. */
const inPath = (name, same) =>
  process.env.PATH.split(delimiter).map((d) => join(d, name)).find((f) => existsSync(f) && (!same || realpathSync(f) === realpathSync(same)))
function install() {
  if (process.platform !== 'darwin') throw Error('the daily job is for macOS; elsewhere let the system run this file once a day')
  const kubectl = inPath('kubectl') ?? (() => { throw Error('no kubectl in PATH') })()
  const node = inPath('node', process.execPath) ?? process.execPath
  const self = readFileSync(import.meta.filename)
  uninstall()
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  writeFileSync(agent, self)
  const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const env = { PATH: [dirname(node), dirname(kubectl), '/usr/bin', '/bin'].join(':'), AAA_SERVER_BACKUPS: dir, KUBE_CONTEXT: context, ...(process.env.KUBECONFIG && { KUBECONFIG: process.env.KUBECONFIG }) }
  mkdirSync(dirname(plist), { recursive: true })
  writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array>${[node, agent, '--daily'].map((s) => `<string>${xml(s)}</string>`).join('')}</array>
  <key>EnvironmentVariables</key><dict>${Object.entries(env).map(([k, v]) => `<key>${k}</key><string>${xml(v)}</string>`).join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${xml(join(dir, 'log.txt'))}</string>
  <key>StandardErrorPath</key><string>${xml(join(dir, 'log.txt'))}</string>
</dict></plist>
`)
  launchctl('bootstrap', `gui/${process.getuid()}`, plist)
  say(`every day at ten and at sign-in, into ${dir}`)
}
/** As the job runs it: a machine that just woke has no network yet, so it tries again; it speaks up when copies stay away. */
async function daily() {
  for (let left = 5; ; left--) {
    try {
      await run()
      break
    } catch (e) {
      say('FAILED: ' + e.message.trim().split('\n').at(-1))
      if (left === 1) break
      await new Promise((r) => setTimeout(r, Number(process.env.AAA_RETRY_MS ?? 120000)))
    }
  }
  const last = copies().at(-1)
  const days = last ? Math.floor((Date.now() - Date.parse(last.replace(/T(\d\d)-(\d\d)-/, 'T$1:$2:'))) / 86400000) : Infinity
  if (days < OLD) return
  const text = last ? `No new copy of the hosted Studio for ${days} days.` : 'No copy of the hosted Studio has arrived yet.'
  say(text)
  if (process.platform === 'darwin') execFileSync('osascript', ['-e', `display notification "${text} See log.txt in server-backups." with title "AAA Studio backup"`])
}

const mode = process.argv[2]
try {
  if (!mode) await run()
  else if (mode === '--daily') await daily()
  else if (mode === '--install') install()
  else if (mode === '--uninstall') uninstall()
  else throw Error('usage: node tools/host-copies.mjs [--install|--uninstall]')
} catch (e) {
  console.error('host-copies: ' + e.message)
  process.exitCode = 1
}
