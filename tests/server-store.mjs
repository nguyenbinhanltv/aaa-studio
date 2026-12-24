// The rules of the store on the server's kind: the unit tests of apps/api that ask nothing of this computer, and those of
// PostgreSQL's own side (apps/api/tests/server.test.ts), on a PostgreSQL and a SeaweedFS that are thrown away afterwards.
// Needs Docker.
//   node tests/server-store.mjs [<text a test's file name contains> ...]
import './lib/tmp.mjs'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { servers } from './lib/servers.mjs'

const APPS = path.resolve(import.meta.dirname, '../apps')
const pg = createRequire(path.join(APPS, 'package.json'))('pg')
const { migrate } = await import('../apps/api/postgres.ts')
const FILES = ['core', 'contents', 'editor', 'store', 'server', 'workshop', 'notes']
const asked = process.argv.slice(2)
const wanted = readdirSync(path.join(APPS, 'api/tests')).filter((f) => FILES.includes(f.split('.')[0]) && f.endsWith('.test.ts') && (!asked.length || asked.some((a) => f.includes(a))))

const running = await servers()
const quit = () => (running.stop(), process.exit(1))
process.once('SIGINT', quit).once('SIGTERM', quit)
let code = 1
try {
  // As in the cluster: the tables' owner is not the one the Studio signs in as, and neither is above the rules.
  const admin = new pg.Client({ connectionString: running.postgres })
  await admin.connect()
  const urlOf = (user, password) => Object.assign(new URL(running.postgres), { username: user, password, pathname: '/studio' }).href
  const url = {}
  for (const role of ['studio_migrate', 'studio_app']) {
    const password = randomBytes(18).toString('hex')
    await admin.query(`create role ${role} login password '${password}'`)
    url[role] = urlOf(role, password)
  }
  // Words in the order of a language: what must be in the order of its bytes has to say so itself.
  await admin.query("create database studio owner studio_migrate template template0 locale_provider icu icu_locale 'en' locale 'C'")
  await admin.end()
  await migrate(url.studio_migrate)
  const env = { ...process.env, AAA_TEST_SERVERS: JSON.stringify({ app: url.studio_app, owner: url.studio_migrate, bucket: running.s3 }) }
  code = await new Promise((ok) =>
    spawn(process.execPath, ['--test', '--test-timeout=240000', ...wanted.map((f) => 'api/tests/' + f)], { cwd: APPS, env, stdio: 'inherit' }).once('exit', (c) => ok(c ?? 1)),
  )
} finally {
  running.stop()
}
process.exit(code)
