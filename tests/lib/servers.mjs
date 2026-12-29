// PostgreSQL and SeaweedFS for a test: two containers on this machine's loopback, thrown away at the end. The versions are
// those the hosted Studio runs on (docs/planning/hosted-accounts.md).
import { execFileSync, spawnSync } from 'node:child_process'
import { copyDatabase, windowsServers } from './windows-servers.mjs'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as wait } from 'node:timers/promises'

const apps = createRequire(new URL('../../apps/package.json', import.meta.url))
const { AwsClient } = apps('aws4fetch')
export const BUCKET = 'studio-files'
export const POSTGRES = 'postgres:18-alpine'
export const SEAWEEDFS = 'chrislusf/seaweedfs:4.59'
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
/** The last lines a container wrote, wherever it wrote them. */
const said = (name) => spawnSync('docker', ['logs', '--tail', '20', name], { encoding: 'utf8' }).output.join('')

/** A database restored from the backups, as it is now, beside the real one: its address for whoever signs in as in `from`. */
export function copyOf(container, from) {
  const at = new URL(from), name = 'copy_' + randomBytes(3).toString('hex')
  if (!copyDatabase(container, at, name)) docker('exec', container, 'sh', '-c', `createdb -U postgres -T template0 --locale-provider=icu --icu-locale=en --locale=C ${name} && pg_dump -U postgres ${at.pathname.slice(1)} | psql -qX -v ON_ERROR_STOP=1 -U postgres ${name}`)
  return Object.assign(at, { pathname: '/' + name }).href
}

/** Start both; `stop` takes them and all they hold away, and so does the end of the program. */
export async function servers() {
  const run = randomBytes(4).toString('hex'), word = () => randomBytes(18).toString('hex')
  const dir = mkdtempSync(join(tmpdir(), 'aaa-servers-'))
  const names = { pg: 'aaa-test-pg-' + run, s3: 'aaa-test-s3-' + run }
  const password = word(), key = { accessKey: 'test' + run, secretKey: word() }, admin = { accessKey: 'admin' + run, secretKey: word() }
  const native = windowsServers(dir, password)
  let gone = false
  const stop = () => {
    if (gone) return
    gone = true
    process.off('exit', stop)
    if (native) native.stop()
    else for (const name of Object.values(names)) try { docker('rm', '-f', '-v', name) } catch {} // it never started
    rmSync(dir, { recursive: true, force: true, maxRetries: 6 })
  }
  try {
    if (!native) docker('version', '--format', '{{.Server.Version}}')
  } catch {
    stop()
    throw Error('Docker does not answer: start it, then run this test again')
  }
  try {
    writeFileSync(join(dir, 's3.json'), JSON.stringify({ identities: [{ name: 'admin', credentials: [admin], actions: ['Admin'] }, { name: 'studio', credentials: [key], actions: ['Read', 'Write', 'List'].map((may) => `${may}:${BUCKET}`) }] }))
    // From before the first one runs: a test whose image fails beside this ends before it is ever handed `stop`.
    process.once('exit', stop)
    if (native) await native.start()
    else {
      docker('run', '-d', '--name', names.pg, '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD=' + password, '--tmpfs', '/var/lib/postgresql', POSTGRES, '-c', 'fsync=off')
      docker('run', '-d', '--name', names.s3, '-p', '127.0.0.1::8333', '-v', join(dir, 's3.json') + ':/etc/s3.json:ro', '--tmpfs', '/data', SEAWEEDFS, 'server', '-dir=/data', '-s3', '-s3.config=/etc/s3.json', '-volume.max=20', '-master.volumeSizeLimitMB=64')
    }
    const at = (name, port) => docker('port', name, String(port)).split('\n')[0]
    const out = {
      postgres: `postgres://postgres:${password}@${native?.pg() ?? at(names.pg, 5432)}/postgres`,
      s3: { endpoint: 'http://' + (native?.s3() ?? at(names.s3, 8333)), bucket: BUCKET, ...key },
      container: native?.container ?? names.pg,
      stop,
    }
    let db, files
    for (let n = 0; ; n++) {
      if (n > 240) throw Error('the test servers did not start (' + [!db && 'PostgreSQL', !files && 'SeaweedFS'].filter(Boolean).join(', ') + '):\n' + (native?.logs() ?? said(names.pg) + said(names.s3)))
      await wait(250)
      ;[db, files] = await Promise.all([
        native ? native.ready() : Promise.resolve().then(() => docker('exec', names.pg, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres')).then(() => true, () => false),
        fetch(out.s3.endpoint, { signal: AbortSignal.timeout(2000) }).then((r) => r.status < 500, () => false),
      ])
      if (!db || !files) continue
      const client = new AwsClient({ accessKeyId: admin.accessKey, secretAccessKey: admin.secretKey, service: 's3', region: 'us-east-1' })
      // The first file waits some seconds, until SeaweedFS' parts have found each other; no test shall pay for that.
      for (const [name, more] of [['', {}], ['?versioning', { body: '<VersioningConfiguration><Status>Enabled</Status></VersioningConfiguration>' }], ['/first', { body: 'x', headers: { 'If-None-Match': '*' } }]]) {
        const { ok, status } = await client.fetch(out.s3.endpoint + '/' + BUCKET + name, { method: 'PUT', ...more })
        if (!ok) throw Error('the file store does not take a file: ' + status)
      }
      return out
    }
  } catch (e) {
    stop()
    throw e
  }
}

/** Both, and in PostgreSQL the roles and the empty database as in the cluster: the tables' owner is not the one the Studio
 *  signs in as, and neither is above the rules. */
export async function studioServers() {
  const running = await servers()
  try {
    const admin = new (apps('pg').Client)({ connectionString: running.postgres }), url = {}
    await admin.connect()
    for (const role of ['studio_migrate', 'studio_app']) {
      const password = randomBytes(18).toString('hex')
      await admin.query(`create role ${role} login password '${password}'`)
      url[role] = Object.assign(new URL(running.postgres), { username: role, password, pathname: '/studio' }).href
    }
    // Words in the order of a language: what must be in the order of its bytes has to say so itself.
    await admin.query("create database studio owner studio_migrate template template0 locale_provider icu icu_locale 'en' locale 'C'")
    await admin.end()
    return { ...running, app: url.studio_app, owner: url.studio_migrate }
  } catch (e) {
    running.stop()
    throw e
  }
}
