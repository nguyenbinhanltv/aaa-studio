// The store of the server: PostgreSQL for the rows, a bucket for the files (bucket.ts). A ServerStore is one account's; the
// database itself keeps the others' rows out of it (row security, postgres/001-tables.sql).
//
// Who writes to an account does so one after the other: every transaction begins with a lock on the account. So the rules
// above need nothing of their own for two writers, on one server or on several, and what a transaction read is still so when
// it ends. Two accounts never wait for each other. Reading waits for nobody.
import { readdirSync, readFileSync } from 'node:fs'
import pg from 'pg'
import type { Bucket } from './bucket.ts'
import { ensure, hash, Open, Store, type Row, type Tx, type Value } from './db.ts'

const BIGINT = 20, JSON_TEXT = 114
const types = {
  // Whole numbers here are times, sizes and counts, all exact as a number. JSON stays the text the rules read themselves.
  getTypeParser: ((oid: number, format?: 'text' | 'binary') =>
    oid === BIGINT ? Number : oid === JSON_TEXT ? (v: string) => v : pg.types.getTypeParser(oid, format as 'text')) as typeof pg.types.getTypeParser,
}
export function connect(url: string, max = 10) {
  const pool = new pg.Pool({
    connectionString: url,
    max,
    types,
    application_name: 'aaa-studio',
    connectionTimeoutMillis: 10000,
    statement_timeout: 30000,
    lock_timeout: 20000,
    idle_in_transaction_session_timeout: 120000,
  })
  pool.on('error', (e) => console.error('postgres: an idle connection ended: ' + e.message)) // the pool makes another
  return pool
}

const numbered = new Map<string, string>()
/** The rules write "?"; PostgreSQL counts: $1, $2. */
function counted(sql: string) {
  let out = numbered.get(sql)
  if (!out) {
    let n = 0
    numbered.set(sql, (out = sql.replace(/\?/g, () => '$' + ++n)))
  }
  return out
}
/** What only the server's tables have is no part of an answer. */
function plain(row: Row) {
  delete row.tenant
  delete row.rowid
  return row
}
function statements(c: pg.PoolClient) {
  // One at a time: the rules may ask several things at once, a connection answers one.
  let last: Promise<unknown> = Promise.resolve()
  const ask = (sql: string, args: Value[]): Promise<pg.QueryResult> => {
    const mine = last.then(() => c.query(counted(sql), args))
    last = mine.catch(() => {})
    return mine
  }
  return {
    get: async (sql: string, ...args: Value[]) => (await ask(sql, args)).rows.slice(0, 1).map(plain)[0] as Row | undefined,
    all: async (sql: string, ...args: Value[]) => (await ask(sql, args)).rows.map(plain) as Row[],
    run: async (sql: string, ...args: Value[]) => (await ask(sql, args)).rowCount ?? 0,
  }
}

export class ServerStore extends Store {
  files: Bucket
  readonly tenant: string
  /** Looks at what a transaction that writes begins with; the answer looks at what it leaves, and may refuse it (usage.ts). */
  guard?: (t: Tx) => Promise<((t: Tx) => Promise<void>) | undefined>
  #pool: pg.Pool
  constructor(pool: pg.Pool, tenant: string, files: Bucket) {
    super()
    ensure(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(tenant), 'BAD_PATH')
    this.#pool = pool
    this.tenant = tenant
    this.files = files
  }
  /** `begin` goes in one message with what names the account, for this transaction alone: the connection goes back to the
   *  pool and serves another account next. */
  async #open<T>(begin: string, writes: boolean, work: (t: Open) => Promise<T>): Promise<T> {
    this.outside()
    const c = await this.#pool.connect()
    const t = new Open(statements(c), this.files)
    const back = (end: Promise<unknown>) => void end.then(() => c.release(), (e: Error) => c.release(e))
    try {
      await c.query(begin)
      const leaves = writes ? await this.guard?.(t) : undefined
      const result = await this.within(() => work(t))
      await leaves?.(t)
      t.end()
      const end = c.query('commit')
      // After a statement that failed PostgreSQL undoes everything and calls that an answer too.
      if (writes && (await end).command !== 'COMMIT') throw Error('The transaction was undone: an error in it was caught and not told')
      back(end) // who only read has the answer already
      return result
    } catch (e) {
      t.end()
      back(c.query('rollback'))
      throw e
    }
  }
  async look<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return this.#open(`begin isolation level repeatable read read only; set local app.tenant='${this.tenant}'`, false, work)
  }
  async get(sql: string, ...args: Value[]) {
    return this.look((t) => t.get(sql, ...args))
  }
  async all(sql: string, ...args: Value[]) {
    return this.look((t) => t.all(sql, ...args))
  }
  async run(sql: string, ...args: Value[]) {
    return this.tx((t) => t.run(sql, ...args))
  }
  async tx<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return this.#open(`begin; set local app.tenant='${this.tenant}'; select pg_advisory_xact_lock(hashtextextended('${this.tenant}',0))`, true, work)
  }
  /** The pool is the server's, not this account's. */
  async close() {}
}

const folder = new URL('postgres/', import.meta.url)
/** Bring the tables to this version, as their owner. Two at once wait for each other. */
export async function migrate(url: string) {
  const files = readdirSync(folder).filter((f) => /^\d{3}-.+\.sql$/.test(f)).sort()
  const c = new pg.Client({ connectionString: url, application_name: 'aaa-studio-migrate' })
  await c.connect()
  try {
    await c.query("select pg_advisory_lock(hashtextextended('aaa-studio migrations',0))")
    await c.query('create table if not exists schema_migrations(version integer primary key, checksum text not null, applied bigint not null)')
    const { rows } = await c.query('select version,checksum from schema_migrations order by version')
    ensure(rows.length <= files.length, 'NEWER_SCHEMA')
    for (const [i, file] of files.entries()) {
      const sql = readFileSync(new URL(file, folder), 'utf8').replaceAll('\r\n', '\n')
      ensure(Number(file.slice(0, 3)) === i + 1 && (!rows[i] || rows[i].version === i + 1), 'MIGRATION_GAP')
      if (rows[i]) ensure(rows[i].checksum === hash(sql), 'MIGRATION_CHANGED')
      else {
        await c.query('begin')
        await c.query(sql)
        await c.query('insert into schema_migrations values($1,$2,$3)', [i + 1, hash(sql), Date.now()])
        await c.query('commit')
      }
    }
    return files.length
  } finally {
    await c.end()
  }
}
if (import.meta.main) {
  const url = process.env.AAA_DATABASE_URL
  if (process.argv[2] !== 'migrate' || !url) throw Error('AAA_DATABASE_URL=<as studio_migrate> node apps/api/postgres.ts migrate')
  console.log(`the tables are at version ${await migrate(url)}`)
}
