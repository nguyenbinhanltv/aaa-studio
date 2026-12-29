// Optional test infrastructure on Windows without the Virtual Machine Platform. Use fresh, password-protected
// loopback servers from the supplied tools only. Never contact a system service, an existing database or bucket.
import { execFileSync, spawn } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { isAbsolute, join } from 'node:path'

const home = process.platform === 'win32' && process.env.AAA_TEST_WINDOWS_SERVERS
const host = '127.0.0.1'
const pg = (name, args, options) => execFileSync(join(home, 'pgsql', 'bin', name + '.exe'), args,
  { windowsHide: true, timeout: 240000, stdio: 'pipe', maxBuffer: 64 << 20, ...options })

export function copyDatabase(container, from, name) {
  if (!home || !container.startsWith('native:')) return false
  if (from.hostname !== host || !/^\/\w+$/.test(from.pathname) || !/^native:[a-f0-9]{36}$/.test(container)) throw Error('Unexpected test database')
  const env = { ...process.env, PGHOST: host, PGPORT: from.port, PGUSER: 'postgres', PGPASSWORD: container.slice(7) }
  pg('createdb', ['-T', 'template0', '--locale-provider=icu', '--icu-locale=en', '--locale=C', name], { env })
  const input = pg('pg_dump', [from.pathname.slice(1)], { env })
  pg('psql', ['-qX', '-v', 'ON_ERROR_STOP=1', name], { env, input })
  return true
}

// SeaweedFS uses a second set of gRPC ports by adding 10000 to the HTTP ones.
async function basePort() {
  for (let n = 0; n < 25; n++) {
    const base = randomInt(12200, 32000), servers = []
    try {
      for (const d of [0, 1, 2, 3, 4, 10001, 10002, 10003, 10004]) {
        const s = createServer()
        await new Promise((ok, fail) => s.on('error', fail).listen(base + d, host, ok))
        servers.push(s)
      }
      return base
    } catch (e) {
      if (!['EADDRINUSE', 'EACCES'].includes(e.code)) throw e
    } finally {
      for (const s of servers) s.close()
    }
  }
  throw Error('No free test ports')
}

export function windowsServers(dir, password) {
  if (!home) return null
  if (!isAbsolute(home)) throw Error('AAA_TEST_WINDOWS_SERVERS needs an absolute path')
  const weed = join(home, 'weed.exe'), data = join(dir, 'postgres'), store = join(dir, 'files')
  const dbLog = join(dir, 'postgres.log'), fileLog = join(dir, 'files.log')
  // A server inherits the parent's pipe handles on Windows, so a synchronous pg_ctl must not wait for their EOF.
  const ctrl = (args) => pg('pg_ctl', ['-D', data, '-w', ...args], { cwd: dir, stdio: 'ignore' })
  const tail = path => existsSync(path) ? readFileSync(path, 'utf8').split('\n').slice(-20).join('\n') : ''
  let port, child, error
  return {
    async start() {
      if (!/^postgres .* 18\./m.test(pg('postgres', ['--version']).toString()) ||
          !/\b4\.59\b/.test(execFileSync(weed, ['version'], { windowsHide: true, stdio: 'pipe' }).toString()))
        throw Error('Supply PostgreSQL 18 and SeaweedFS 4.59 for the store tests')
      port = await basePort()
      const secret = join(dir, 'init')
      writeFileSync(secret, password + '\n', { flag: 'wx', mode: 0o600 })
      pg('initdb', ['--no-sync', '-D', data, '--locale=C', '--encoding=UTF8', '-U', 'postgres', '-A', 'scram-sha-256', '--pwfile=' + secret], { cwd: dir })
      unlinkSync(secret)
      ctrl(['-l', dbLog, '-o', '-h ' + host + ' -p ' + port + ' -F', 'start'])
      mkdirSync(store)
      const fd = openSync(fileLog, 'wx')
      try {
        child = spawn(weed, ['server', '-dir=' + store, '-ip=' + host, '-ip.bind=' + host,
          '-master.port=' + (port + 1), '-volume.port=' + (port + 2), '-filer.port=' + (port + 3),
          '-s3', '-s3.port=' + (port + 4), '-s3.ip.bind=' + host, '-s3.config=' + join(dir, 's3.json'),
          '-s3.port.iceberg=0', '-s3.port.lance=0', '-volume.max=20', '-master.volumeSizeLimitMB=64'],
        { cwd: dir, stdio: ['ignore', fd, fd], windowsHide: true })
        child.on('error', e => { error = e })
        child.unref()
      } finally { closeSync(fd) }
    },
    pg: () => host + ':' + port,
    s3: () => host + ':' + (port + 4),
    container: 'native:' + password,
    logs: () => tail(dbLog) + '\n' + tail(fileLog),
    ready() {
      if (error) throw error
      if (child.exitCode !== null) throw Error('The test file server stopped: ' + tail(fileLog))
      return true // pg_ctl waited until the new database accepted connections.
    },
    stop() {
      child?.kill()
      if (existsSync(join(data, 'postmaster.pid'))) ctrl(['-m', 'fast', 'stop'])
    },
  }
}
