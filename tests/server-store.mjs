// The rules of the store on the server's kind: the unit tests of apps/api that ask nothing of this computer, and those of
// PostgreSQL's own side (apps/api/tests/server.test.ts), on a PostgreSQL and a SeaweedFS that are thrown away afterwards.
// Needs Docker. They run on harbour (tests/lib/harbour.mjs).
//   node tests/server-store.mjs [<text a test's file name contains> ...]
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { studioServers } from './lib/servers.mjs'

const APPS = path.resolve(import.meta.dirname, '../apps')
const { migrate } = await import('../apps/api/postgres.ts')
const FILES = ['core', 'contents', 'editor', 'store', 'server', 'workshop', 'notes', 'move', 'plans', 'copies', 'delivery', 'packing', 'characters']
const asked = process.argv.slice(2)
const wanted = readdirSync(path.join(APPS, 'api/tests')).filter((f) => FILES.includes(f.split('.')[0]) && f.endsWith('.test.ts') && (!asked.length || asked.some((a) => f.includes(a))))
if (!wanted.length) throw Error('no such test: ' + asked) // without a name Node would run all of them

const running = await studioServers()
const quit = () => (running.stop(), process.exit(1))
process.once('SIGINT', quit).once('SIGTERM', quit)
let code = 1
try {
  await migrate(running.owner)
  const env = { ...process.env, AAA_TEST_SERVERS: JSON.stringify({ app: running.app, owner: running.owner, bucket: running.s3, container: running.container }) }
  code = await new Promise((ok) =>
    spawn(process.execPath, ['--test', '--test-timeout=240000', ...wanted.map((f) => 'api/tests/' + f)], { cwd: APPS, env, stdio: 'inherit' }).once('exit', (c) => ok(c ?? 1)),
  )
} finally {
  running.stop()
}
process.exit(code)
