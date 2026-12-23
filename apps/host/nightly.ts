// A copy of the store every night, beside it on the volume (docs/operations/hosted.md). apps/api/backup.ts makes it in a
// program of its own, so pages and files keep being answered; only the store's addresses wait, because the store has one
// writer. A night that was missed is made up for as soon as the server runs again.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, statfsSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { join } from 'node:path'
import { promisify } from 'node:util'

const HOUR = 19 // UTC: two at night in Vietnam
const KEEP = 7
const ROOM = 2 ** 30 // stays free for the store itself
const LIMIT = 4 * 60000 // the login in front gives an answer five minutes
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ$/
const PARTIAL = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ\.partial-/

const nameOf = (time: Date) => time.toISOString().slice(0, 19).replaceAll(':', '-') + 'Z'
/** The last time a copy was due. */
export function due(now = new Date()) {
  const at = new Date(now)
  at.setUTCHours(HOUR, 0, 0, 0)
  if (at > now) at.setUTCDate(at.getUTCDate() - 1)
  return at
}
const copies = (dir: string) => {
  try {
    return readdirSync(dir).filter((n) => NAME.test(n)).sort()
  } catch {
    return [] // no folder yet, or none that can be read: making the copy says why
  }
}
const sizeOf = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).reduce((n, e) => n + (e.isFile() ? statSync(join(e.parentPath, e.name)).size : 0), 0)

/** A piece of work for every night, at the hour of the copies. One that fails is said, and tried again the next night. */
export function eachNight(work: () => Promise<string>, say: (...a: unknown[]) => void) {
  let last = Date.now()
  setInterval(() => {
    if (+due() <= last) return
    last = Date.now()
    work().then(say, (e: Error) => console.error('studio-host: ' + e.message))
  }, 60000).unref()
}

export function nightly(home: string, dir: string, say: (...a: unknown[]) => void) {
  let open = 0 // requests to the store being answered
  let running: Promise<void> | undefined
  let notBefore = 0
  let child: ReturnType<typeof execFile> | undefined
  process.on('exit', () => child?.kill())

  async function copy() {
    const start = Date.now()
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    for (const name of readdirSync(dir)) if (PARTIAL.test(name)) rmSync(join(dir, name), { recursive: true }) // one that was cut off
    const { bavail, bsize } = statfsSync(dir)
    if (bavail * bsize < sizeOf(home) + ROOM) throw Error('no room on the volume')
    const name = nameOf(new Date())
    const made = promisify(execFile)(process.execPath, ['apps/api/backup.ts', join(dir, name)], { env: { ...process.env, AAA_HOME: home }, timeout: LIMIT })
    child = made.child
    await made
    for (const n of copies(dir).slice(0, -KEEP)) rmSync(join(dir, n), { recursive: true })
    say(`backup ${name}: ${(sizeOf(join(dir, name)) / 2 ** 20).toFixed(1)} MB in ${((Date.now() - start) / 1000).toFixed(1)} s`)
  }
  function look() {
    if (running || open || Date.now() < notBefore || !existsSync(join(home, 'studio.sqlite'))) return
    const last = copies(dir).at(-1)
    if (last && last >= nameOf(due())) return
    running = copy()
      .catch((e: Error & { stderr?: string }) => {
        notBefore = Date.now() + 3600000
        console.error('studio-host: BACKUP FAILED, next try in an hour: ' + (/\b[A-Z]+(?:_[A-Z]+)+\b/.exec(e.stderr ?? '')?.[0] ?? e.message))
      })
      .finally(() => (running = undefined))
  }
  look()
  setInterval(look, 60000).unref()

  /** A request to the store: now, or when the copy that is being made is done. */
  return (res: ServerResponse, go: () => void) => {
    const start = () => {
      if (res.destroyed) return // its reader left while it waited
      open++
      res.once('close', () => open--)
      go()
    }
    if (running) void running.then(start)
    else start()
  }
}
