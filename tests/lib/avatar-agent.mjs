// What several tests of Xưởng nhân vật need beside the server under test: an agent's session, and a port for a server.
import { execFile } from 'node:child_process'
import net from 'node:net'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
/** pipelines/avatar/agent-session.mjs, run as an agent runs it: its exit code and what it said. */
export const agent = (...args) =>
  new Promise((done) =>
    execFile(process.execPath, [resolve(ROOT, 'pipelines/avatar/agent-session.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: process.env }, (e, out, err) =>
      done({ code: e ? (e.code ?? 1) : 0, out, err }),
    ),
  )
/** A port that nothing listens on. */
export const freePort = () =>
  new Promise((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => done(p))
    })
  })
