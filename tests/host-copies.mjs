// The hosted Studio's copies brought to this machine (tools/host-copies.mjs), against a kubectl that is a small script over a
// folder: what comes, what is refused, what stays, and what the daily job says. No cluster, nothing outside a temporary folder.
//   node tests/host-copies.mjs
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-host-copies-'))
const at = (...p) => join(tmp.path, ...p)
if (process.platform === 'win32') {
  console.log('skipped: its kubectl is a shell script')
  process.exit()
}
for (const d of ['bin', 'server']) mkdirSync(at(d))
// kubectl … -- ls /data/backups, and kubectl … -- tar -C /data/backups/<name> -cf - .
writeFileSync(at('bin/kubectl'), `#!/bin/sh
echo "$*" >> '${at('asked')}'
[ -e '${at('down')}' ] && { echo 'no route to the cluster' >&2; exit 1; }
while [ "$1" != -- ]; do shift; done; shift
case $1 in
  ls) ls '${at('server')}' ;;
  tar) name=\${3##*/}; [ -e '${at('cut')}' ] && { tar -C '${at('server')}'/$name -cf - . | head -c 700; exit 0; }; exec tar -C '${at('server')}'/$name -cf - . ;;
  *) exit 9 ;;
esac
`, { mode: 0o755 })
writeFileSync(at('bin/osascript'), `#!/bin/sh\necho "$*" >> '${at('told')}'\n`, { mode: 0o755 })
const night = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 19).replaceAll(':', '-') + 'Z'
function put(name, change = {}) {
  const files = { 'studio.sqlite': 'db ' + name, 'projects/a/avatars/c_00000001/Áo dài.txt': 'x' }
  for (const [f, text] of Object.entries({ ...files, ...change })) {
    mkdirSync(join(at('server', name), f, '..'), { recursive: true })
    writeFileSync(at('server', name, f), text)
  }
  writeFileSync(at('server', name, 'backup.json'), JSON.stringify({ schema: 1, files: Object.fromEntries(Object.entries(files).map(([f, t]) => [f, createHash('sha256').update(t).digest('hex')])) }))
  return name
}
const run = (...args) => {
  writeFileSync(at('asked'), '')
  const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/host-copies.mjs', ...args], {
    encoding: 'utf8', env: { ...process.env, PATH: at('bin') + delimiter + process.env.PATH, AAA_SERVER_BACKUPS: at('here'), AAA_RETRY_MS: '1' },
  })
  return { status, said: stdout + stderr, asked: readFileSync(at('asked'), 'utf8').trim().split('\n').length }
}
const here = () => readdirSync(at('here')).sort()

// Two copies come, once.
const first = [put(night(2)), put(night(1))].sort()
mkdirSync(at('server/not-a-copy'))
let it = run()
assert.equal(it.status, 0, it.said)
assert.deepEqual(here(), first)
assert.equal(readFileSync(at('here', first[0], 'projects/a/avatars/c_00000001/Áo dài.txt'), 'utf8'), 'x')
it = run()
assert.deepEqual([it.status, it.asked, /nothing new/.test(it.said)], [0, 1, true], it.said)

// Damaged, with a file more than it lists, or cut off on the way: it does not count as here, and the others stay.
for (const [change, why] of [[{ 'studio.sqlite': 'other' }, /damaged: studio.sqlite/], [{ more: 'x' }, /4 files, 3 expected/]]) {
  const name = put(night(0), change)
  it = run()
  assert.equal(it.status, 1)
  assert.match(it.said, why)
  assert(!here().includes(name))
  rmSync(at('server', name), { recursive: true })
}
const name = put(night(0))
writeFileSync(at('cut'), '')
assert.equal(run().status, 1)
assert(!here().includes(name))
rmSync(at('cut'))
assert.equal(run().status, 0)
assert.deepEqual(here(), [...first, name].sort())

// The newest fourteen stay; the server's own seven are always among them.
for (let d = 3; d < 20; d++) mkdirSync(at('here', night(d)))
for (const n of readdirSync(at('server'))) rmSync(at('server', n), { recursive: true })
assert.equal(run().status, 1, 'a server with no copy at all is a failure')
assert.equal(here().length, 20, 'and costs nothing here')
const newest = put(night(-0.01))
assert.equal(run().status, 0)
assert.deepEqual([here().length, here().at(-1)], [14, newest])

// The daily job tries again, and speaks up only when copies have stayed away.
writeFileSync(at('down'), '')
it = run('--daily')
assert.deepEqual([it.status, it.asked, it.said.match(/FAILED: no route/g).length, existsSync(at('told'))], [0, 5, 5, false], it.said)
for (const n of here()) if (n > night(4)) rmSync(at('here', n), { recursive: true })
it = run('--daily')
assert.match(readFileSync(at('told'), 'utf8'), /No new copy of the hosted Studio for [45] days/)
assert.equal(run('--what').status, 1)

// The daily job as macOS gets it, for both kinds of copies: one file that needs nothing beside it, and a description macOS reads.
if (process.platform === 'darwin') {
  rmSync(at('down'))
  writeFileSync(at('bin/launchctl'), `#!/bin/sh
echo "$*" >> '${at('launched')}'
case $1 in print) [ -e '${at('loaded')}' ] ;; bootstrap) touch '${at('loaded')}' ;; bootout) rm '${at('loaded')}' ;; esac
`, { mode: 0o755 })
  const account = '0f4d1a52-7a0c-4c1b-9d55-2f1f6a2f9f10'
  for (const [tool, folder, args] of [['host-copies.mjs', 'AAA_SERVER_BACKUPS', []], ['data-copies.mjs', 'AAA_DATA_COPIES', [account]]]) {
    const dir = at('job', tool), env = { ...process.env, HOME: at('user'), PATH: at('bin') + delimiter + process.env.PATH, [folder]: dir }
    const go = (file, ...more) => {
      const r = spawnSync(process.execPath, [file, ...more], { encoding: 'utf8', env, cwd: file.startsWith('/') ? tmp.path : undefined })
      assert.equal(r.status, 0, r.stdout + r.stderr)
      return r.stdout
    }
    for (const time of ['first', 'again']) go('tools/' + tool, '--install', ...args), assert(existsSync(at('loaded')), time)
    const [name, ...others] = readdirSync(at('user/Library/LaunchAgents'))
    assert.deepEqual(others, [])
    const plist = JSON.parse(spawnSync('plutil', ['-convert', 'json', '-o', '-', at('user/Library/LaunchAgents', name)], { encoding: 'utf8' }).stdout)
    assert.deepEqual([plist.Label + '.plist', plist.ProgramArguments.slice(1), plist.EnvironmentVariables[folder]], [name, [join(dir, tool), '--daily', ...args], dir])
    assert.deepEqual(readdirSync(dir), [tool])
    if (tool === 'data-copies.mjs') assert.equal(go(join(dir, tool), 'list').trim(), 'none')
    else assert.match(go(join(dir, tool)), /all with the right SHA-256/)
    go('tools/' + tool, '--uninstall')
    assert.deepEqual([readdirSync(at('user/Library/LaunchAgents')), existsSync(join(dir, tool)), existsSync(at('loaded'))], [[], false, false])
  }
}
console.log('host backup ok: brought once, refused when damaged or cut off, fourteen kept, five tries and a word after three days, and the daily job is one file')
