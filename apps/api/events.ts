// The saves of a project, told as they happen: Server-Sent Events at .../events, on the local API (server.ts), the
// Studio's own server (tools/vite-project.ts) and the hosted one. A window of the Studio hears here that a program,
// another browser or another computer saved (apps/studio/project/windows.ts).
//
// On a person's computer the store's file is what is watched, not the code that writes it: a save changes the file whichever
// program made it. While somebody listens the file's time and size are looked at twice a second, and it is read only when
// they changed. The server's store has a source of its own (saves.ts).
//
// Nothing but Node: the Vite configuration bundles this file.
import { DatabaseSync } from 'node:sqlite'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { ServerResponse } from 'node:http'
import { STATE, homeDir } from './registry.ts'

const LOOK = 500
const ALIVE = 25000 // a login proxy hangs up on a line that stays silent

export interface Saved {
  project: string
  revision: number
  /** When, in milliseconds since 1970. */
  at: number
  /** Who said they saved it: "Studio" for its own page. */
  by: string | null
}
export type Told = (saved: Saved) => void
/** Where the saves are heard of: "tell" gets the one the project has now, then each that follows, until the answer is called. */
export interface Source {
  add(project: string, tell: Told): () => void
}
/** The save a project has now; both databases read it the same. */
export const HEAD =
  "select v.rev revision, v.created at, v.metadata->>'by' by_whom from assets a join asset_versions v on v.project=a.project and v.asset=a.asset and v.rev=a.head where a.project=? and a.asset=?"
export const savedOf = (project: string, row: Record<string, unknown>): Saved => ({ project, revision: Number(row.revision), at: Number(row.at), by: (row.by_whom as string) ?? null })

/** The save each project has now; none for a project never saved. */
function headsAt(file: string, projects: Iterable<string>): Saved[] {
  if (!existsSync(file)) return []
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const head = db.prepare(HEAD)
    return [...projects].flatMap((project) => {
      const row = head.get(project, STATE)
      return row ? [savedOf(project, row)] : []
    })
  } finally {
    db.close()
  }
}
/** The file and what is written beside it before it goes in. An empty one is only a reader's. */
const stampOf = (file: string) =>
  [file, file + '-wal'].map((f) => statSync(f, { throwIfNoEntry: false })).map((s) => (s?.size ? `${s.mtimeMs} ${s.size}` : '')).join()

/** One look at a store for all who listen to it. */
class Watch implements Source {
  listeners = new Map<Told, string>()
  told = new Map<Told, number>()
  stamp = ''
  timer: NodeJS.Timeout | undefined
  file: string
  constructor(file: string) {
    this.file = file
  }
  look = () => {
    try {
      const stamp = stampOf(this.file)
      if (stamp === this.stamp) return
      const heads = new Map(headsAt(this.file, new Set(this.listeners.values())).map((s) => [s.project, s]))
      this.stamp = stamp
      for (const [tell, project] of this.listeners) {
        const saved = heads.get(project)
        if (!saved || saved.revision === this.told.get(tell)) continue
        this.told.set(tell, saved.revision)
        tell(saved)
      }
    } catch {
      // The store is being written or made: the next look reads it.
    }
  }
  add(project: string, tell: Told) {
    this.listeners.set(tell, project)
    this.timer ??= setInterval(this.look, LOOK).unref()
    this.stamp = ''
    this.look()
    return () => {
      this.listeners.delete(tell)
      this.told.delete(tell)
      if (this.listeners.size) return
      clearInterval(this.timer)
      this.timer = undefined
    }
  }
}
const watches = new Map<string, Watch>()
function watchOf(file: string) {
  if (!watches.has(file)) watches.set(file, new Watch(file))
  return watches.get(file)!
}
const open = new Map<ServerResponse, () => void>()

/** Answer with the save `project` has now, then with each one that follows, until the caller hangs up. */
export function tellSaves(res: ServerResponse, project: string, from: string | Source = homeDir()) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'private, no-store, no-transform', 'X-Accel-Buffering': 'no' })
  res.write('retry: 3000\n\n')
  const stop = (typeof from === 'string' ? watchOf(join(from, 'studio.sqlite')) : from).add(project, (saved) => res.write(`event: saved\nid: ${saved.revision}\ndata: ${JSON.stringify(saved)}\n\n`))
  const alive = setInterval(() => res.write(':\n\n'), ALIVE).unref()
  const done = () => {
    stop()
    clearInterval(alive)
    open.delete(res)
  }
  open.set(res, done)
  res.once('close', done)
}
/** End every stream, for a server that stops: they would keep it waiting. */
export function hangUp() {
  for (const [res, done] of open) {
    done()
    res.end()
  }
}
