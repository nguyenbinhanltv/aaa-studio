// The Studio's server as the cluster runs it, for a test: the folder tools/host-image.mjs makes for the image, programs
// started from there, and requests sent to them exactly as written. tests/hosted.mjs and tests/hosted-store.mjs use it.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { constants, cpSync, existsSync, lstatSync, realpathSync, unlinkSync } from 'node:fs'
import http from 'node:http'

export const SITE = 'http://studio.test' // the test's own name: Chrome is told where it is, nothing asks a name server
/** How a program ends that is asked to stop. Windows has no way to ask: the signal ends it at once. */
export const STOPPED = process.platform === 'win32' ? 'SIGTERM' : 0
/** This computer's own settings stay out of what is started. */
export const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^AAA_|^PORT$|^HEALTH_PORT$|^STUDIO_NOTES_DIR$/.test(k)))
const running = new Set()
export const killAll = () => running.forEach((child) => child.kill('SIGKILL'))

/** Make the folder at `app`, and start programs from it. It stops by itself when a private model would be in there. */
export function image(app, site = SITE) {
  // The copy harbour is installed in shares the docs' packages through a link, and Astro builds only with packages that are
  // in its own folder: there the link becomes a clone.
  const packages = 'apps/docs/node_modules'
  if (existsSync('projects/harbour') && lstatSync(packages, { throwIfNoEntry: false })?.isSymbolicLink()) {
    const from = realpathSync(packages)
    unlinkSync(packages)
    cpSync(from, packages, { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
  }
  console.log(execFileSync(process.execPath, ['tools/host-image.mjs', app], { encoding: 'utf8', env: { ...process.env, AAA_SITE: site } }).trim())
  return function start(mode, env) {
    const child = spawn(process.execPath, ['server.mjs', mode], { cwd: app, env: { ...clean, PORT: '0', HEALTH_PORT: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
    const it = { child, said: '', ended: new Promise((r) => child.once('exit', (code, signal) => r(code ?? signal))) }
    for (const s of [child.stdout, child.stderr]) s.on('data', (b) => (it.said += b))
    running.add(child)
    child.once('exit', () => running.delete(child))
    return it
  }
}
/** The ports a program says it listens on, by what it calls them. */
export async function ports(it, ...names) {
  // The native Windows test stack cold-starts an unpacked server in a fresh path each time.
  // Only allow for that startup here. Probes, events and request deadlines keep their own limits.
  const native = process.platform === 'win32' && process.env.AAA_TEST_WINDOWS_SERVERS
  const started = performance.now()
  for (let i = 0; i < (native ? 1200 : 200); i++) {
    const found = names.map((n) => new RegExp(n + '.* on ([\\d.]+):(\\d+)').exec(it.said))
    if (found.every(Boolean)) {
      const ms = Math.round(performance.now() - started)
      if (native && ms >= 10000) console.log('[hosted] native startup', ms, 'ms')
      return found.map((m) => ({ host: m[1], port: Number(m[2]) }))
    }
    if (it.child.exitCode !== null) break
    await new Promise((r) => setTimeout(r, 50))
  }
  throw Error('did not start: ' + it.said)
}
/** One request, its path and Host sent exactly as written. */
export const ask = (port, path, { method = 'GET', headers = {}, body } = {}) =>
  new Promise((done, fail) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { Host: 'studio.test', ...headers } }, (res) => {
      const parts = []
      res.on('data', (b) => parts.push(b)).on('error', fail).on('end', () => {
        const bytes = Buffer.concat(parts)
        done({ status: res.statusCode, headers: res.headers, bytes, text: bytes.toString(), get json() { return JSON.parse(bytes) } })
      })
    })
    req.on('error', fail)
    req.end(body)
  })
/** An answer that stays open: what it said so far, and when it ends. */
export const listen = (port, path) =>
  new Promise((done, fail) => {
    http.get({ host: '127.0.0.1', port, path, headers: { Host: 'studio.test' } }, (res) => {
      let text = ''
      res.on('data', (b) => (text += b))
      done({
        type: res.headers['content-type'], cache: res.headers['cache-control'], ended: new Promise((r) => res.once('close', r)),
        async has(what) {
          for (let i = 0; i < 100 && !text.includes(what); i++) await new Promise((r) => setTimeout(r, 50))
          assert(text.includes(what), what + ' in ' + text)
        },
      })
    }).on('error', fail)
  })
/** What the Studio's page sends with every call to the store. */
export const own = { 'X-Studio': '1' }
export const write = (body, headers = {}) => ({ method: 'POST', headers: { ...own, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
