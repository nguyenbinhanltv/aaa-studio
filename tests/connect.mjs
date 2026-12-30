// Connecting an agent once (docs/studio/ask-an-agent.md): the command tools/studio/connect.mjs and the package in plugins/, with
// the Claude Code and the Codex of this computer. Every run has settings, a home and a store of its own; nobody signs in.
//   node tests/connect.mjs
//   here      this computer's Studio: written with the path of the Node.js that ran the command, so that it starts without a
//             "node" in the PATH; found again, and the settings byte for byte as before when it is taken back
//   older     a connection with the word "node", as this command wrote it before, or with another Node.js, is known as ours:
//             taken back, and renewed without --replace
//   inside    an agent opened in the repository starts the first "node" in PATH: the end says which one that is, and where the
//             Studio does not take it, what to put first instead
//   fails     where the new entry does not go in after the old one is out, the old one is back; where that fails too, the
//             command that is told brings it back; another's value is not shown
//   others    another entry of the name, and comments that Codex would drop, stay until --replace; --remove leaves them too
//   online    a site that asks for a sign-in is connected and taken back; one that does not answer is not; the store knows
//             the site then, and forgets the account when it is another one or taken back
//   lacks     without the packages of apps/, a Node.js it takes or a program, it says so and writes nothing
//   package   one name and one address in every file; what /agents says installs it from only the folders named there
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { lasting } from '../apps/mcp/node.mjs'
import { agentPages } from '../tools/front-page.ts'

process.chdir(resolve(import.meta.dirname, '..'))
using tmp = mkdtempDisposableSync(join(realpathSync.native(tmpdir()), 'aaa-connect-test-')) // the store refuses a short name of Windows (RUNNER~1)
const windows = process.platform === 'win32'
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
const json = (file) => JSON.parse(read(file))
const at = (name) => process.env.PATH.split(delimiter).some((dir) => (windows ? ['.exe', '.cmd'] : ['']).some((end) => existsSync(join(dir, name + end))))
const has = { claude: at('claude'), codex: at('codex') }
if (!has.claude || !has.codex) {
  console.log(`connect: not tried, this computer has ${has.claude ? 'no Codex' : has.codex ? 'no Claude Code' : 'neither Claude Code nor Codex'}`)
  process.exit(0)
}
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(AAA_|CLAUDE|CODEX|ANTHROPIC|STUDIO)/.test(k)))
const SERVER = resolve('apps/mcp/index.mjs').replaceAll('\\', '/')
const NODE = lasting(process.execPath)
const OTHER = '[mcp_servers.other]\ncommand = "node"\nargs = ["other.mjs"]\n\n[projects."/somewhere"]\ntrust_level = "trusted"\n'

/** For Node.js: pretend to be a version the Studio does not take. */
const OLD = `--import=data:text/javascript,Object.defineProperty(process,'versions',{value:{...process.versions,node:'22.22.3'}})`

const ASK = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } }) + '\n'

/** A computer of its own: settings with something in them, and what a program or the command does there. */
let port = 14401
async function computer(name, toml = '# mine\nmodel = "x" # small\n\n' + OTHER) {
  const dir = join(tmp.path, name)
  for (const d of ['claude', 'codex', 'empty', 'home']) mkdirSync(join(dir, d), { recursive: true })
  const files = { claude: join(dir, 'claude', '.claude.json'), codex: join(dir, 'codex', 'config.toml') }
  const PATH = dirname(process.execPath) + delimiter + process.env.PATH // the first "node" is the one under test
  const env = { ...clean, PATH, HOME: join(dir, 'home'), USERPROFILE: join(dir, 'home'), CLAUDE_CONFIG_DIR: join(dir, 'claude'), CODEX_HOME: join(dir, 'codex'), DISABLE_AUTOUPDATER: '1', AAA_HOME: join(dir, 'store'), AAA_PORT: String(port++) }
  const run = (file, args, more = {}) => {
    // npm installs .cmd on Windows. Keep "C:\Program Files\…" a single argument, like tools/studio/connect.mjs.
    const [program, given, how] = windows && file !== process.execPath
      ? ['cmd.exe', ['/d', '/s', '/c', `"${[file, ...args].map((a) => `"${a}"`).join(' ')}"`], { windowsVerbatimArguments: true }]
      : [file, args, {}]
    return new Promise((done) => execFile(program, given, { cwd: join(dir, 'empty'), env: { ...env, ...more }, windowsHide: true, timeout: 120_000, ...how }, (e, out, err) => done({ code: e ? (e.code ?? 1) : 0, out, said: out + err })))
  }
  const it = {
    dir, env, run,
    connect: (...args) => run(process.execPath, [resolve('tools/studio/connect.mjs'), ...args]),
    /** A PATH in which this script (sh) comes before the program of that name. */
    before(name, script) {
      const bin = join(dir, 'before-' + name)
      mkdirSync(bin, { recursive: true })
      writeFileSync(join(bin, name), '#!/bin/sh\n' + script, { mode: 0o755 })
      return bin + delimiter
    },
    settings: () => [read(files.claude), read(files.codex)],
    entries: async (name) => {
      const codex = await run('codex', ['mcp', 'get', name, '--json'])
      return [json(files.claude).mcpServers?.[name], codex.code ? undefined : JSON.parse(codex.out).transport]
    },
  }
  writeFileSync(files.codex, toml)
  // Claude Code writes its own first lines on its first run.
  assert.equal((await run('claude', ['mcp', 'add', '--scope', 'user', 'other', '--', 'node', 'other.mjs'])).code, 0)
  return it
}
const ok = (r, ...words) => {
  assert.equal(r.code, 0, r.said)
  for (const w of words) assert.match(r.said, w)
}
/** It left something to the user, and nothing else happened. */
const refused = async (it, before, r, ...words) => {
  assert.equal(r.code, 1, r.said)
  for (const w of words) assert.match(r.said, w)
  assert.deepEqual(it.settings(), before)
}

async function here() {
  const it = await computer('here'), before = it.settings()
  it.env.AAA_MOTION_PROJECTS = 'harbour,crane'
  ok(await it.connect('--try'), existsSync('projects') ? /it answers, with \d+ project/ : /it answers, and no project is here yet/, /Would run: claude mcp add --scope user aaa-studio /, /Would run: codex mcp add aaa-studio /, new RegExp(`With Node\\.js ${process.versions.node}: `))
  assert.deepEqual(it.settings(), before, '--try wrote something')
  const said = await it.connect()
  ok(said, /Use AAA Studio: /, /two scopes/)
  assert(said.out.includes(`With Node.js ${process.versions.node}: ${NODE}\n`), said.out)
  const store = { AAA_HOME: it.env.AAA_HOME, AAA_PORT: it.env.AAA_PORT, AAA_MOTION_PROJECTS: it.env.AAA_MOTION_PROJECTS }
  const [claude, codex] = await it.entries('aaa-studio')
  assert.deepEqual(claude, { type: 'stdio', command: NODE, args: [SERVER], env: store })
  assert.deepEqual([codex.command, codex.args, codex.env], [NODE, [SERVER], store])
  const started = spawnSync(claude.command, claude.args, { cwd: join(it.dir, 'empty'), env: { ...it.env, ...claude.env, PATH: join(it.dir, 'empty') }, input: ASK, encoding: 'utf8', timeout: 60_000 })
  assert.match(started.stdout, /"title":"AAA Studio"/, started.stderr)
  ok(await it.run('claude', ['mcp', 'get', 'aaa-studio']), /Connected|Not checked/) // it starts no server in a folder nobody trusted yet
  const after = it.settings()
  ok(await it.connect(), /Connected already[\s\S]*Connected already/)
  assert.deepEqual(it.settings(), after)
  ok(await it.connect('--remove'), /Taken back[\s\S]*Taken back/)
  assert.deepEqual(it.settings(), before, 'the settings are not as they were')
  ok(await it.connect('--remove'), /Nothing to take back[\s\S]*Nothing to take back/)
}

async function older() {
  const it = await computer('older'), before = it.settings()
  const write = async (node) => {
    const env = (flag) => ['AAA_HOME', 'AAA_PORT'].flatMap((k) => [flag, `${k}=${it.env[k]}`])
    ok(await it.run('claude', ['mcp', 'add', '--scope', 'user', 'aaa-studio', ...env('-e'), '--', node, SERVER]))
    ok(await it.run('codex', ['mcp', 'add', 'aaa-studio', ...env('--env'), '--', node, SERVER]))
  }
  for (const node of ['node', '/opt/homebrew/Cellar/node/24.1.0/bin/node', 'C:\\Program Files\\Previous Node\\node.exe']) {
    await write(node)
    const old = it.settings()
    ok(await it.connect('--try'), /Connected already, with another Node\.js[\s\S]*Connected already, with another Node\.js/, /Would run/)
    assert.deepEqual(it.settings(), old, '--try wrote something')
    ok(await it.connect('--remove'), /Taken back[\s\S]*Taken back/)
    assert.deepEqual(it.settings(), before, node)
    await write(node)
    ok(await it.connect(), /Connected already, with another Node\.js/, /Use AAA Studio: /)
    assert.deepEqual((await it.entries('aaa-studio')).map((e) => [e.command, e.args]), [[NODE, [SERVER]], [NODE, [SERVER]]])
    ok(await it.connect('--remove'))
    assert.deepEqual(it.settings(), before, node)
  }
}

async function inside() {
  const it = await computer('inside')
  ok(await it.connect(), new RegExp(`two scopes[\\s\\S]*first "node" in PATH[^.]*${process.versions.node.replaceAll('.', '\\.')}`))
  if (windows) return
  const PATH = it.before('node', `exec "${process.execPath}" "${OLD}" "$@"\n`) + it.env.PATH
  const start = (PATH) => spawnSync('node', ['apps/mcp/index.mjs'], { env: { ...it.env, PATH }, input: ASK, encoding: 'utf8', timeout: 60_000 }).stdout
  assert.match(start(PATH), /AAA Studio needs/)
  const r = await it.run(process.execPath, [resolve('tools/studio/connect.mjs')], { PATH })
  ok(r, /Connected already/, /first "node" in PATH[\s\S]*22\.22\.3 \(/)
  assert.doesNotMatch(r.said, /nothing to do/)
  assert.match(start(/Put (\S+) first/.exec(r.said)[1] + delimiter + PATH), /"title":"AAA Studio"/, 'what it says to do does not help')
}

async function fails() {
  if (windows) return
  const it = await computer('fails')
  // Both programs refuse to add what has $NOT in it: the new entry, or with nothing in it every one.
  let PATH = it.env.PATH
  for (const name of ['claude', 'codex']) PATH = it.before(name, `case "$*" in "mcp add "*"$NOT"*) echo "disk full" >&2; exit 1;; esac\nexec "${(await it.run('which', [name])).said.trim()}" "$@"\n`) + PATH
  const env = { AAA_HOME: it.env.AAA_HOME, AAA_PORT: it.env.AAA_PORT }
  for (const [args, vars, flags] of [[[SERVER], env, []], [['theirs.mjs'], { KEY: 'hidden' }, ['--replace']]]) {
    const add = (program, flag) => it.run(program, ['mcp', 'add', ...(program === 'claude' ? ['--scope', 'user'] : []), 'aaa-studio', ...Object.entries(vars).flatMap(([k, v]) => [flag, `${k}=${v}`]), '--', 'node', ...args])
    ok(await add('claude', '-e'))
    ok(await add('codex', '--env'))
    const old = await it.entries('aaa-studio'), connect = (NOT) => it.run(process.execPath, [resolve('tools/studio/connect.mjs'), ...flags], { PATH, NOT })
    const back = await connect(NODE)
    assert.equal(back.code, 1, back.said)
    assert.deepEqual(await it.entries('aaa-studio'), old, 'the old one is not back: ' + back.said)
    assert.match(back.said, /is back[\s\S]*is back/)
    const gone = await connect('')
    assert.equal(gone.code, 1, gone.said)
    assert.deepEqual(await it.entries('aaa-studio'), [undefined, undefined])
    const told = [...gone.said.matchAll(/is gone[^\n]*?: ((?:claude|codex) mcp add .*)/g)].map((m) => m[1])
    assert.equal(told.length, 2, gone.said)
    assert.doesNotMatch(back.said + gone.said, /hidden/)
    for (const command of told) ok(await it.run('/bin/sh', ['-c', command.replace('KEY=...', 'KEY=hidden')]))
    assert.deepEqual(await it.entries('aaa-studio'), old, 'the command does not bring it back')
    for (const [program, ...scope] of [['claude', '--scope', 'user'], ['codex']]) ok(await it.run(program, ['mcp', 'remove', ...scope, 'aaa-studio']))
  }
}

async function others() {
  const it = await computer('others')
  for (const p of [['claude', ['mcp', 'add', '--scope', 'user', 'aaa-studio', '-e', 'KEY=hidden', '--', 'node', 'theirs.mjs']], ['codex', ['mcp', 'add', 'aaa-studio', '--env', 'KEY=hidden', '--', 'node', 'theirs.mjs']]]) ok(await it.run(...p))
  const before = it.settings()
  const no = await it.connect()
  await refused(it, before, no, /another "aaa-studio" already: node theirs\.mjs \(KEY\)[\s\S]*another "aaa-studio"/)
  assert.doesNotMatch(no.said, /hidden|Now start/)
  await refused(it, before, await it.connect('--remove'), /Left as it is[\s\S]*Left as it is/)
  ok(await it.connect('--replace'))
  assert.deepEqual((await it.entries('aaa-studio')).map((e) => e.args), [[SERVER], [SERVER]])
}
async function comments() {
  const it = await computer('comments', '# mine\nmodel = "a # b"\n\n# servers\n' + OTHER.replace('"node"', '"node" # why'))
  const [, codex] = it.settings()
  const r = await it.connect()
  assert.equal(r.code, 1)
  assert.match(r.said, /config\.toml has some in line 4, 6\./)
  assert.equal(it.settings()[1], codex)
  // Also where the connection is ours, from before: it stays and is told.
  const ours = codex + `\n[mcp_servers.aaa-studio]\ncommand = "node"\nargs = ["${SERVER}"]\n[mcp_servers.aaa-studio.env]\nAAA_HOME = ${JSON.stringify(it.env.AAA_HOME)}\nAAA_PORT = "${it.env.AAA_PORT}"\n`
  writeFileSync(join(it.dir, 'codex/config.toml'), ours)
  await refused(it, [it.settings()[0], ours], await it.connect(), /Connected already, with another Node\.js: node\.[\s\S]*Nothing written[\s\S]*line 4, 6\./)
  ok(await it.connect('--replace'), /Connected already[\s\S]*Connected, in every folder/)
}

async function online() {
  const site = createServer((req, res) => res.writeHead(req.url === '/mcp' ? 401 : 404).end()), next = createServer(site.listeners('request')[0])
  for (const s of [site, next]) await new Promise((r) => s.listen(0, '127.0.0.1', r))
  try {
    const it = await computer('online'), before = it.settings(), address = 'http://127.0.0.1:' + site.address().port
    ok(await it.connect('--site', address), /asks who you are/, /claude mcp login aaa-studio-online/, /codex mcp login aaa-studio-online/, /Use AAA Studio online: /)
    assert.deepEqual((await it.entries('aaa-studio-online')).map((e) => e.url), [address + '/mcp', address + '/mcp'])
    const kept = join(it.env.AAA_HOME, 'online.json'), mine = { id: 'a', name: 'An', email: 'a…@example.com' }
    assert.equal(json(kept).site, address)
    writeFileSync(kept, JSON.stringify({ ...json(kept), account: mine }))
    ok(await it.connect('--site', address), /Connected already/)
    assert.deepEqual(json(kept).account, mine, 'the same site again forgot the account')
    // Another site: the entry stays, and with it where this computer sends and to whom.
    const before2 = it.settings(), store = json(kept), other = 'http://127.0.0.1:' + next.address().port
    await refused(it, before2, await it.connect('--site', other), /another "aaa-studio-online" already/)
    await refused(it, before2, await it.connect('--site', other, '--remove'), /Left as it is/)
    assert.deepEqual(json(kept), store)
    ok(await it.connect('--site', address, '--remove', '--try'))
    assert.deepEqual(json(kept).account, mine, '--try wrote something')
    ok(await it.connect('--site', address, '--remove'), /Programs and keys/)
    assert.deepEqual(it.settings(), before)
    assert.equal(json(kept).account, undefined, 'the account is still known')
    writeFileSync(kept, JSON.stringify({ ...json(kept), account: mine }))
    ok(await it.connect('--site', address, '--remove'), /Nothing to take back/)
    assert.equal(json(kept).account, undefined, 'without an entry the account stayed')
    await refused(it, before, await it.connect('--site', 'http://127.0.0.1:9'), /Nothing was written, because it does not answer/)
    await refused(it, before, await it.connect('--site', 'studio.example'), /--site takes an address/)
    await refused(it, before, await it.connect('--nothing'), /Unknown option[\s\S]*--online/)
  } finally {
    site.close()
    next.close()
  }
}

async function lacks() {
  const it = await computer('lacks'), before = it.settings()
  // A clone whose packages nobody installed.
  for (const f of ['tools/studio/connect.mjs', 'plugins/aaa-studio-online/.mcp.json', 'apps/mcp/index.mjs', 'apps/mcp/node.mjs']) cpSync(f, join(it.dir, 'clone', f))
  const clone = join(it.dir, 'clone/tools/studio/connect.mjs')
  await refused(it, before, await it.run(process.execPath, [clone]), /Nothing was written[\s\S]*npm --prefix apps ci --ignore-scripts/)
  // A Node.js the Studio does not take: the connection would name it.
  await refused(it, before, await it.run(process.execPath, [resolve('tools/studio/connect.mjs')], { NODE_OPTIONS: OLD }), /Nothing was written[\s\S]*22\.22\.3[\s\S]*install Node\.js 26 from /)
  // Nobody there but Node; then Codex alone.
  if (windows) return
  const bin = join(it.dir, 'bin')
  mkdirSync(bin)
  symlinkSync(process.execPath, join(bin, 'node'))
  const alone = (...args) => it.run(process.execPath, [resolve('tools/studio/connect.mjs'), ...args], { PATH: bin })
  await refused(it, before, await alone(), /Neither Claude Code nor Codex/)
  symlinkSync((await it.run('which', ['codex'])).said.trim(), join(bin, 'codex'))
  ok(await alone(), /no "claude" on the PATH[\s\S]*Connected, in every folder/)
  assert.equal(it.settings()[0], before[0])
}

async function packaged() {
  const PLUGIN = 'plugins/aaa-studio-online'
  const [[name, server]] = Object.entries(json(PLUGIN + '/.mcp.json').mcpServers)
  const site = 'https://' + /- host: (\S+)/.exec(read('k8s/ingress.yaml'))[1]
  assert.deepEqual([name, server.url, json(PLUGIN + '/.claude-plugin/plugin.json').homepage], ['aaa-studio-online', site + '/mcp', site + '/agents'])
  assert(read('.agents/skills/use-aaa-studio/SKILL.md').includes(site + '/agents'))
  const [claude, codex] = ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json'].map(json)
  assert.deepEqual([claude.name, claude.plugins.map((p) => [p.name, p.source])], [codex.name, codex.plugins.map((p) => [p.name, p.source.path])])
  assert.deepEqual(claude.plugins.map((p) => [p.name, p.source]), [[json(PLUGIN + '/.claude-plugin/plugin.json').name, './' + PLUGIN]])

  // The page of that site: its commands, run on a copy that has only the folders they name.
  const said = agentPages(read('apps/host/agents.html'), '', site, server.url).map(({ html }) => [...html.matchAll(/<pre[^>]*><code>([^<]+)/g)].flatMap((m) => m[1].split(/\r?\n/)))
  assert.deepEqual(said[0], said[1], 'the two languages give other commands')
  assert(said[0].includes(server.url) && !said[0].some((c) => c.includes('mcp add')))
  const it = await computer('package')
  const words = (c) => c.split(' ')
  await Promise.all(['claude', 'codex'].map(async (program) => {
    const [add, install] = said[0].filter((c) => c.startsWith(program + ' plugin')).map(words)
    const copy = join(it.dir, program + '-copy')
    for (const folder of add.slice(add.indexOf('--sparse')).filter((w) => w !== '--sparse')) cpSync(folder, join(copy, folder), { recursive: true })
    ok(await it.run(program, [...add.slice(1, add.indexOf('--sparse') - 1), copy]))
    ok(await it.run(program, install.slice(1)))
    if (program === 'claude') {
      ok(await it.run('claude', ['plugin', 'validate', copy]))
      ok(await it.run('claude', ['plugin', 'validate', join(copy, PLUGIN)]))
      ok(await it.run('claude', ['plugin', 'details', name]), /Skills \(1\)\s+use-aaa-studio/, /MCP servers \(1\)\s+aaa-studio-online/)
    } else {
      const root = /Installed plugin root: (.+)/.exec((await it.run('codex', install.slice(1))).said)[1].trim()
      assert.equal(read(join(root, 'skills/use-aaa-studio/SKILL.md')), read('.agents/skills/use-aaa-studio/SKILL.md'))
      ok(await it.run('codex', ['mcp', 'get', name, '--json']), new RegExp(server.url))
    }
  }))
}

const parts = { here, older, inside, fails, others, comments, online, lacks, packaged }
const wrong = (await Promise.allSettled(Object.values(parts).map((part) => part()))).flatMap((r, i) => (r.status === 'rejected' ? [[Object.keys(parts)[i], r.reason]] : []))
for (const [part, why] of wrong) console.error(`connect: ${part}:`, why)
console.log(`connect: ${Object.keys(parts).length} parts with Claude Code and Codex, ${wrong.length} wrong`)
process.exitCode = wrong.length ? 1 : 0
