// The saves of the server's store, told as they happen: the other source of events.ts. Which of the servers saved does not
// matter: the database tells it to all of them when the save's transaction ends (tell_saved in postgres/001-tables.sql).
import pg from 'pg'
import { HEAD, savedOf, type Source, type Told } from './events.ts'
import { STATE } from './registry.ts'
import type { ServerStore } from './postgres.ts'

/** One line to the database for all who listen on this server. It has to be the database's own: one that a pooler hands from
 *  hand to hand hears nothing. */
export function hearSaves(url: string) {
  const all = new Map<Told, { store: ServerStore; project: string; revision: number }>()
  let line: pg.Client | undefined, closed = false, pause = 250
  /** What was told says only that there is something to read. */
  const look = async (tell: Told) => {
    const one = all.get(tell)
    if (!one) return
    try {
      const row = await one.store.get(HEAD, one.project, STATE)
      const saved = row && savedOf(one.project, row)
      if (!saved || saved.revision <= one.revision || !all.has(tell)) return
      one.revision = saved.revision
      tell(saved)
    } catch {
      setTimeout(look, 1000, tell).unref()
    }
  }
  const begin = async () => {
    const mine = new pg.Client({ connectionString: url, application_name: 'aaa-studio-saves', keepAlive: true, connectionTimeoutMillis: 10000 })
    let over = false
    const again = () => {
      if (over || closed) return
      over = true
      setTimeout(begin, pause).unref()
      pause = Math.min(pause * 2, 30000)
      void mine.end().catch(() => {})
    }
    mine.on('error', again).on('end', again)
    mine.on('notification', ({ payload }) => {
      for (const [tell, { store, project }] of all) if (payload === store.tenant + '/' + project) void look(tell)
    })
    try {
      await mine.connect()
      await mine.query('listen saved')
      line = mine
      pause = 250
      for (const tell of all.keys()) void look(tell) // what was saved while nobody listened
    } catch {
      again()
    }
  }
  void begin()
  return {
    of: (store: ServerStore): Source => ({
      add(project, tell) {
        all.set(tell, { store, project, revision: 0 })
        void look(tell)
        return () => void all.delete(tell)
      },
    }),
    async close() {
      closed = true
      await line?.end()
    },
  }
}
