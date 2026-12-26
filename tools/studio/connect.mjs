// Connects the agents of this computer to AAA Studio, once and for every folder: Claude Code and Codex, whichever are
// here, through their own `mcp add` (docs/studio/ask-an-agent.md). It writes no settings file itself.
//   node tools/studio/connect.mjs            the Studio of this computer, as "aaa-studio"
//   node tools/studio/connect.mjs --online   the Studio on the server, as "aaa-studio-online"; you sign in there afterwards.
//                                            Projects of this computer are sent to that one then (apps/api/online.ts)
//     --remove    take back what this command added, and nothing else; with --online also which account there is yours
//     --try       say what would be written, and write nothing
//     --replace   also where something of yours would be lost: another entry of the same name, or comments Codex drops
//     --site <address>   another hosted Studio, instead of the one of the package in plugins/
// It asks the Studio first and connects only to one that answers. The entry names the Node that ran this command by its path,
// so another `node` that comes before it in PATH one day does no harm. AAA_HOME, AAA_PORT, AAA_PROJECT, AAA_PROJECTS and STUDIO,
// when set, go into the entry: the agents' programs do not have them otherwise. Exit 1: something is left for you to do.
// Plain JavaScript without packages, because a missing package is one of the things it has to say.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'

const windows = process.platform === 'win32'
const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/')
const [[ONLINE, server]] = Object.entries(JSON.parse(readFileSync(new URL('../../plugins/aaa-studio-online/.mcp.json', import.meta.url), 'utf8')).mcpServers)
const stop = (why) => {
  console.error(why)
  process.exit(1)
}

const opt = (() => {
  try {
    const flag = { type: 'boolean', default: false }
    return parseArgs({ options: { online: flag, remove: flag, try: flag, replace: flag, site: { type: 'string' } } }).values
  } catch (e) {
    return stop(e.message + '\n\n' + readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 9).map((l) => l.slice(3)).join('\n'))
  }
})()
if (opt.site && !(URL.canParse(opt.site) && /^https?:$/.test(new URL(opt.site).protocol))) stop('--site takes an address such as https://studio.example')

const online = opt.online || !!opt.site
const NAME = online ? ONLINE : 'aaa-studio'
const OURS = ['AAA_HOME', 'AAA_PORT', 'AAA_PROJECT', 'AAA_PROJECTS', 'STUDIO']
const env = Object.fromEntries(OURS.flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])))
const folders = (process.env.PATH ?? '').split(delimiter).filter(Boolean).map((dir) => dir.replace(/^"|"$/g, ''))
/** The Node that runs this. Homebrew keeps each version in a folder of its own, which goes with the next update, and PATH has
 *  the address that stays. The one fnm puts there is the other way round: it ends with this terminal. */
const node =
  folders.map((dir) => join(dir, windows ? 'node.exe' : 'node')).find((file) => !file.includes('fnm_multishells') && existsSync(file) && realpathSync(file) === realpathSync(process.execPath)) ?? process.execPath
/** What an entry holds, in one form for both programs. */
const want = online ? { url: opt.site ? new URL(opt.site).origin + '/mcp' : server.url } : { command: node, args: [root + 'apps/mcp/index.mjs'], env }
/** Any Node with this repository's server: until 2026-12-26 the entry said only "node". */
const mine = (entry) => (online ? entry.url === want.url : /(?:^|[\\/])node(?:\.exe)?$/i.test(entry.command) && isDeepStrictEqual(entry.args, want.args))
/** Another's value may be a key: only its name is told. */
const shown = (entry) => entry.url ?? [entry.command, ...entry.args].join(' ') + Object.entries(entry.env).map(([k, v]) => ` (${k}${OURS.includes(k) ? '=' + v : ''})`).join('')

// ---- The two programs ---------------------------------------------------------------------------------------------------
// Asked from an empty folder, so that a folder's own connections (.mcp.json, .codex) are not taken for the computer's.
const nowhere = mkdtempSync(join(tmpdir(), 'aaa-connect-'))
process.on('exit', () => {
  try {
    rmSync(nowhere, { recursive: true, force: true })
  } catch {} // Windows keeps a folder that a program still stands in; it is empty, and in the temporary folder
})

/** Where a program is. npm installs a .cmd on Windows, which only cmd.exe starts. */
function find(name) {
  for (const dir of folders)
    for (const end of windows ? ['.exe', '.cmd'] : ['']) {
      const file = join(dir, name + end)
      if (existsSync(file) && statSync(file).isFile()) return file
    }
}
function run(file, args, stdio = ['ignore', 'pipe', 'pipe']) {
  const [program, given, how] = file.endsWith('.cmd') ? ['cmd.exe', ['/d', '/s', '/c', `"${[file, ...args].map((a) => `"${a}"`).join(' ')}"`], { windowsVerbatimArguments: true }] : [file, args, {}]
  const { status, stdout, stderr, error } = spawnSync(program, given, { cwd: nowhere, stdio, encoding: 'utf8', windowsHide: true, ...how })
  return { ok: status === 0, out: stdout ?? '', said: [stdout, stderr, error?.message].filter(Boolean).join('\n').trim() }
}
const plain = (entry) => (entry.url ? { url: entry.url } : { command: entry.command, args: entry.args ?? [], env: entry.env ?? {} })
const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '')

const PROGRAMS = [
  {
    title: 'Claude Code',
    bin: 'claude',
    // `claude mcp get` would start the server, and sign in to a site, only to say what is written here.
    settings: join(process.env.CLAUDE_CONFIG_DIR || homedir(), '.claude.json'),
    entry() {
      const found = JSON.parse(text(this.settings) || '{}').mcpServers?.[NAME]
      return found && plain(found)
    },
    add: online
      ? ['mcp', 'add', '--scope', 'user', '--transport', 'http', NAME, want.url]
      : ['mcp', 'add', '--scope', 'user', NAME, ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]), '--', want.command, ...want.args],
    remove: ['mcp', 'remove', '--scope', 'user', NAME],
    loses: () => [],
    then: `Sign in: claude mcp login ${NAME}`,
  },
  {
    title: 'Codex',
    bin: 'codex',
    settings: join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'config.toml'),
    entry(bin) {
      const { ok, out } = run(bin, ['mcp', 'get', NAME, '--json'])
      return ok ? plain(JSON.parse(out).transport) : undefined
    },
    add: online
      ? ['mcp', 'add', NAME, '--url', want.url]
      : ['mcp', 'add', NAME, ...Object.entries(env).flatMap(([k, v]) => ['--env', `${k}=${v}`]), '--', want.command, ...want.args],
    remove: ['mcp', 'remove', NAME],
    /** The lines whose comments go: `codex mcp` writes its whole list of servers anew, without them. */
    loses() {
      const lost = []
      let inside = false
      let above = []
      for (const [i, line] of text(this.settings).split(/\r?\n/).entries()) {
        const code = line.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, '').trim()
        if (code.startsWith('#')) above.push(i + 1)
        if (!code || code.startsWith('#')) continue
        if (code.startsWith('[') && !code.includes('=')) inside = /^\[+\s*mcp_servers\b/.test(code)
        if (inside) lost.push(...above, ...(code.includes('#') ? [i + 1] : []))
        above = []
      }
      return lost
    },
    then: `If no browser opened to sign in: codex mcp login ${NAME}`,
  },
]

// ---- One harmless question ----------------------------------------------------------------------------------------------
/** The first call every agent makes. It looks, and changes nothing. */
async function askHere() {
  const child = spawn(want.command, want.args, { cwd: root, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
  let log = ''
  child.stderr.on('data', (d) => (log += d))
  const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n')
  const answer = new Promise((done, fail) => {
    child.once('error', fail)
    child.once('exit', () => fail(Error(log.trim() || 'it ended without a word')))
    child.stdin.on('error', () => {})
    setTimeout(() => fail(Error('no answer within a minute. ' + log.trim())), 60_000).unref()
    createInterface({ input: child.stdout }).on('line', (line) => {
      const { id, result, error } = JSON.parse(line)
      if (error) fail(Error(error.message))
      else if (id === 1) {
        send({ method: 'notifications/initialized' })
        send({ id: 2, method: 'tools/call', params: { name: 'studio_start', arguments: {} } })
      } else if (id === 2) (result.isError ? fail : done)(result.isError ? Error(result.content[0].text) : result.structuredContent)
    })
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'connect', version: '1' } } })
  })
  try {
    const { projects } = await answer
    return projects.length ? `it answers, with ${projects.length} project${projects.length === 1 ? '' : 's'}: ${projects.map((p) => p.name).join(', ')}` : 'it answers, and no project is here yet'
  } finally {
    child.stdin.end() // it ends by itself, and with it the API it may have started
  }
}
/** Without a sign-in the site only says that it wants one. */
async function askSite() {
  const res = await fetch(want.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    signal: AbortSignal.timeout(20_000),
  })
  if (res.status !== 401 && !res.ok) throw Error(`the answer is ${res.status}`)
  return res.ok ? 'it answers' : 'it answers, and asks who you are'
}

// ---- Connect, or take back ----------------------------------------------------------------------------------------------
const line = (bin, args) => [bin, ...args].map((a) => (/[\s&()]/.test(a) ? `"${a}"` : a)).join(' ')
let left = 0
/** Something only the user can decide or do. */
const yours = (what) => {
  left++
  console.log('  ' + what)
}
/** False when their comments would go with it. */
function mayWrite(p) {
  const lost = p.loses()
  if (!lost.length || opt.replace) return true
  yours(`Nothing written: Codex writes its list of servers anew and drops the comments in it. ${p.settings} has some in line ${lost.join(', ')}.\n  Run this again with --replace to let it.`)
  return false
}
function write(p, bin, args) {
  console.log(`  ${opt.try ? 'Would run' : 'Runs'}: ${line(p.bin, args)}\n  It writes to ${p.settings}`)
  // Codex goes on to the sign-in of a site by itself, and says there what to do.
  if (opt.try || run(bin, args, ['ignore', 'inherit', 'inherit']).ok) return true
  yours('That did not work; nothing else was tried.')
  return false
}
/** `connected`: a program goes to the wanted one now. `another`: one goes to another of that name, which stays. */
let connected = false, another = false
function connect(p, bin) {
  const entry = p.entry(bin)
  if (isDeepStrictEqual(entry, want)) return (connected = true), console.log('  Connected already. Nothing to write.')
  // Its own entry, with another Node: nothing of the user's is lost.
  const older = entry && !online && mine(entry) && isDeepStrictEqual(entry.env, want.env)
  if (entry && !older && !opt.replace) return yours(`Nothing written: there is another "${NAME}" already: ${shown(entry)}\n  Run this again with --replace to put this one in its place: ${shown(want)}`)
  if (!mayWrite(p)) return
  if (entry) console.log(`  In the place of: ${shown(entry)}`)
  if (entry && !write(p, bin, p.remove)) return
  if (!write(p, bin, p.add) || opt.try) return
  if (!isDeepStrictEqual(p.entry(bin), want)) return yours(`It is not there afterwards. Look with: ${p.bin} mcp list`)
  connected = true
  console.log('  Connected, in every folder.' + (online ? ' ' + p.then : ''))
}
function takeBack(p, bin) {
  const entry = p.entry(bin)
  if (!entry) return console.log(`  There is no "${NAME}". Nothing to take back.`)
  if (!mine(entry)) return (another = true), yours(`Left as it is: "${NAME}" is not what this command adds: ${shown(entry)}\n  To remove it all the same: ${line(p.bin, p.remove)}`)
  if (!mayWrite(p)) return
  if (online && !opt.try) run(bin, ['mcp', 'logout', NAME])
  if (write(p, bin, p.remove) && !opt.try) console.log('  Taken back.')
}

const here = PROGRAMS.map((p) => ({ ...p, at: find(p.bin) }))
if (!here.some((p) => p.at)) stop(`Neither Claude Code nor Codex is on this computer: there is no "claude" and no "codex" on the PATH.\nInstall one, open a new terminal and run this again.`)

console.log(`AAA Studio ${online ? 'online' : 'on this computer'}: ${online ? want.url : root}`)
if (!opt.remove) {
  try {
    console.log('  Asked: ' + (online ? await askSite() : await askHere()) + '.')
  } catch (e) {
    stop(`  Nothing was written, because it does not answer: ${e.cause?.message ?? e.message}`)
  }
  if (!online && statSync(root + '.git', { throwIfNoEntry: false })?.isFile()) console.log('  Careful: this folder is a git worktree. When it is deleted the connection ends; better run this in the main folder.')
}
for (const p of here) {
  console.log(`\n${p.title}`)
  if (!p.at) console.log(`  Not on this computer: there is no "${p.bin}" on the PATH. Skipped.`)
  else (opt.remove ? takeBack : connect)(p, p.at)
}

// Where the projects of this computer go, and to whose account, is the store's to know.
if (online && !opt.try && (opt.remove ? !another : connected)) {
  try {
    const { forget, setSite } = await import('../../apps/api/online.ts')
    const store = process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local')
    if (opt.remove) forget(store)
    else setSite(store, new URL(want.url).origin)
  } catch (e) {
    const why = e.code === 'ERR_UNKNOWN_FILE_EXTENSION' ? `that needs Node.js 24.14 or newer, below 27, as the Studio does, and this is ${process.versions.node}. Run this again with it` : e.message
    console.log(`\n${opt.remove ? 'Which account is yours was not forgotten' : 'No project can be sent there from this computer yet'}: ${why}`)
    if (!(opt.remove && e.code)) left++
  }
}
if (opt.remove) {
  if (online) console.log(`\nThe site still lists the program under "Programs and keys" until you disconnect it there: ${new URL('/programs', want.url)}`)
} else if (!opt.try && !left) {
  const say = online ? ' online' : ''
  console.log(`
Now start a new conversation, in any folder, and say:
  Use AAA Studio${say}: which characters are there?`)
  if (!online && here[0].at)
    console.log(`
In this repository "claude mcp list" now warns that aaa-studio is defined in two scopes: here from .mcp.json, and for
every folder from this command. Both start the same server, so there is nothing to do.`)
}
process.exit(left ? 1 : 0)
