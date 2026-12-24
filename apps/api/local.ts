// The store on a person's computer: rows in SQLite, files in folders, all of it in AAA_HOME (docs/architecture/local.md).
// One program holds it at a time (writer.lock), and in that program one transaction is open at a time.
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  realpathSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
  writeSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, parse, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { ensure, Fault, hash, Open, safeName, Store, type Files, type Row, type Tx, type Value } from './db.ts'

export const home = () =>
  resolve(process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local'))
/** The full path, when nothing on the way to it is a link. */
export function guardPath(file: string) {
  const p = resolve(file)
  let cur = parse(p).root
  for (const part of p.slice(cur.length).split(/[\\/]/)) {
    cur = join(cur, part)
    if (existsSync(cur))
      ensure(
        !lstatSync(cur).isSymbolicLink() && realpathSync.native(cur).toLowerCase() === cur.toLowerCase(),
        'UNSAFE_PATH',
      )
  }
  return p
}
export function createFile(file: string, data: Buffer | string) {
  guardPath(file)
  mkdirSync(dirname(file), { recursive: true })
  const fd = openSync(file, 'wx', 0o600)
  try {
    const bytes = Buffer.from(data)
    let n = 0
    while (n < bytes.length) {
      const wrote = writeSync(fd, bytes, n, bytes.length - n)
      ensure(wrote > 0, 'SHORT_WRITE')
      n += wrote
    }
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}
export function atomic(file: string, data: Buffer | string) {
  guardPath(file)
  const tmp = file + '.' + randomUUID() + '.tmp'
  createFile(tmp, data)
  renameSync(tmp, file)
}

/** Files as folders below `root`. The calls to the disk are the plain ones: each is over before the next begins. */
class Folders implements Files {
  root: string
  constructor(root: string) {
    this.root = root
  }
  #at(name: string) {
    return guardPath(join(this.root, safeName(name)))
  }
  async has(name: string) {
    return existsSync(this.#at(name))
  }
  async get(name: string) {
    const file = this.#at(name)
    ensure(existsSync(file), 'MISSING_ARTIFACT')
    return readFileSync(file)
  }
  async part(name: string, start: number, length: number) {
    const file = this.#at(name)
    ensure(existsSync(file), 'MISSING_ARTIFACT')
    const fd = openSync(file, 'r')
    try {
      const data = Buffer.alloc(Math.max(0, Math.min(length, statSync(file).size - start)))
      return data.subarray(0, readSync(fd, data, 0, data.length, start))
    } finally {
      closeSync(fd)
    }
  }
  async list(folder: string) {
    const dir = this.#at(folder)
    if (!existsSync(dir)) return []
    return readdirSync(dir, { recursive: true, withFileTypes: true }).flatMap((e) => {
      if (!e.isFile()) return []
      const file = join(e.parentPath, e.name)
      const is = statSync(file, { throwIfNoEntry: false }) // another program may take one away meanwhile
      return is ? [{ name: relative(this.root, file).replaceAll('\\', '/'), bytes: is.size, at: is.mtimeMs }] : []
    })
  }
  async put(name: string, data: Buffer | string) {
    atomic(this.#at(name), data)
  }
  async add(name: string, data: Buffer) {
    const file = this.#at(name)
    if (!existsSync(file)) atomic(file, data)
  }
  async take(name: string, path: string, sha256: string) {
    const file = this.#at(name)
    if (existsSync(file)) return
    const tmp = file + '.' + randomUUID() + '.tmp'
    mkdirSync(dirname(file), { recursive: true })
    try {
      copyFileSync(path, tmp)
      const fd = openSync(tmp, 'r+')
      try {
        fsyncSync(fd)
      } finally {
        closeSync(fd)
      }
      ensure(hash(readFileSync(tmp)) === sha256, 'CHECKSUM_FAILED')
      renameSync(tmp, file)
    } finally {
      rmSync(tmp, { force: true })
    }
  }
  async putAll(folder: string, files: Map<string, Buffer | string>) {
    const dir = this.#at(folder)
    const stage = this.#at([...folder.split('/').slice(0, 2), 'staging', randomUUID()].join('/'))
    for (const [name, data] of files) {
      const file = join(stage, name)
      createFile(file, data)
      ensure(hash(readFileSync(file)) === hash(data), 'CHECKSUM_FAILED')
    }
    mkdirSync(dirname(dir), { recursive: true })
    renameSync(stage, dir)
  }
  async remove(name: string) {
    rmSync(this.#at(name), { force: true })
  }
  async free() {
    const disk = statfsSync(this.root)
    return disk.bavail * disk.bsize
  }
}

/** The statements of SQLite as the rules call them. */
const statements = (db: DatabaseSync) => ({
  get: async (sql: string, ...args: Value[]) => db.prepare(sql).get(...args) as Row | undefined,
  all: async (sql: string, ...args: Value[]) => db.prepare(sql).all(...args) as Row[],
  run: async (sql: string, ...args: Value[]) => Number(db.prepare(sql).run(...args).changes),
})

const MIGRATIONS = ['001-catalog.sql', '002-release.sql', '003-jobs.sql', '004-requests.sql', '005-avatars.sql', '006-avatar-current.sql', '007-editor-projects.sql']
function migrate(db: DatabaseSync, root: string) {
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2500; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL')
  ensure(
    db.prepare('pragma foreign_keys').get()?.foreign_keys === 1 && db.prepare('pragma journal_mode').get()?.journal_mode === 'wal',
    'SQLITE_CONFIG',
  )
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied INTEGER NOT NULL)')
  const versions = db.prepare('select version from schema_migrations order by version').all()
  ensure(versions.length <= MIGRATIONS.length, 'NEWER_SCHEMA')
  ensure(
    versions.every((r, i) => r.version === i + 1),
    'MIGRATION_GAP',
  )
  // Leave the old catalog and its immutable objects available for rollback.
  if (versions.length && versions.length < MIGRATIONS.length)
    db.prepare('VACUUM INTO ?').run(guardPath(join(root, 'before-v' + (versions.length + 1) + '-' + randomUUID() + '.sqlite')))
  for (const [i, file] of MIGRATIONS.entries()) {
    const sql = readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
    db.exec('BEGIN IMMEDIATE')
    try {
      const prior = db.prepare('select * from schema_migrations where version=?').get(i + 1)
      if (prior) ensure(prior.checksum === hash(sql), 'MIGRATION_CHANGED')
      else {
        db.exec(sql)
        db.prepare('insert into schema_migrations values(?,?,?)').run(i + 1, hash(sql), Date.now())
      }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
}

/** The store's folder, made when it is not there. */
function rootAt(given: string) {
  const root = guardPath(given)
  const repo = resolve(fileURLToPath(new URL('../../', import.meta.url)))
  ensure(!root.toLowerCase().startsWith(repo.toLowerCase()) && !root.startsWith('\\\\'), 'USE_LOCAL_DIRECTORY_OUTSIDE_REPO')
  mkdirSync(root, { recursive: true })
  return root
}
/** The files alone, for one that is only added: it needs no turn, and no store that another program holds. */
export const localFiles = (): Files => new Folders(rootAt(home()))

export class LocalStore extends Store {
  root: string
  files: Files
  db: DatabaseSync
  #lock: DatabaseSync
  /** What was asked last: the next one begins when it is done. */
  #last: Promise<unknown> = Promise.resolve()
  #turns = new Map<string, Promise<unknown>>()

  /** WRITER_BUSY while another program holds it. */
  static async open(root = home()) {
    return new LocalStore(root)
  }
  private constructor(given: string) {
    super()
    this.root = rootAt(given)
    this.files = new Folders(this.root)
    this.#lock = new DatabaseSync(guardPath(join(this.root, 'writer.lock')))
    try {
      this.#lock.exec('begin exclusive')
    } catch {
      this.#lock.close()
      throw new Fault('WRITER_BUSY')
    }
    let db: DatabaseSync | undefined
    try {
      this.db = db = new DatabaseSync(guardPath(join(this.root, 'studio.sqlite')))
      migrate(db, this.root)
    } catch (e) {
      db?.close()
      this.#lock.close()
      throw e
    }
  }
  /** One after the other, in the order they came: a transaction may wait for something, and nobody else's rows go into it. */
  #next<T>(work: () => T | Promise<T>): Promise<T> {
    this.outside()
    const mine = this.#last.then(work)
    this.#last = mine.catch(() => {})
    return mine
  }
  async get(sql: string, ...args: Value[]): Promise<Row | undefined> {
    return this.#next(() => this.db.prepare(sql).get(...args))
  }
  async all(sql: string, ...args: Value[]): Promise<Row[]> {
    return this.#next(() => this.db.prepare(sql).all(...args))
  }
  async run(sql: string, ...args: Value[]) {
    return this.#next(() => Number(this.db.prepare(sql).run(...args).changes))
  }
  async tx<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return this.#next(async () => {
      const t = new Open(statements(this.db), this.files)
      this.db.exec('BEGIN IMMEDIATE')
      try {
        const result = await this.within(() => work(t))
        t.end()
        this.db.exec('COMMIT')
        return result
      } catch (e) {
        t.end()
        this.db.exec('ROLLBACK')
        throw e
      }
    })
  }
  /** Nobody else writes to this store, so its turn is enough. */
  async look<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return this.#next(async () => {
      const t = new Open(statements(this.db), this.files)
      try {
        return await this.within(() => work(t))
      } finally {
        t.end()
      }
    })
  }
  folder(name: string, make = false) {
    const at = join(this.root, name)
    if (make) mkdirSync(guardPath(at), { recursive: true })
    return at
  }
  /** One write of a project at a time, its files and its rows: a file is not taken away for good while another write counts
   *  on it. For whoever answers calls (server.ts); a piece of work in here never asks for a turn of its own. */
  async inTurn<T>(p: string, work: () => Promise<T>): Promise<T> {
    const mine = (this.#turns.get(p) ?? Promise.resolve()).then(work)
    const over = mine.catch(() => {})
    this.#turns.set(p, over)
    try {
      return await mine
    } finally {
      if (this.#turns.get(p) === over) this.#turns.delete(p)
    }
  }
  async close() {
    await this.#next(() => {
      this.db.close()
      this.#lock.close()
    })
  }
}

const holding = new AsyncLocalStorage<true>()
let last: Promise<unknown> = Promise.resolve()
/** Open this computer's store for one piece of work and close it again. The pieces of one program take turns; WRITER_BUSY
 *  says that another program, or this one for longer, holds the store. */
export async function withStore<T>(work: (s: LocalStore) => Promise<T>): Promise<T> {
  if (holding.getStore()) throw Error('This piece of work holds the store already: hand it on, a second one would wait for this one')
  const mine = last.then(async () => {
    const s = await LocalStore.open()
    try {
      return await holding.run(true, () => work(s))
    } finally {
      await s.close()
    }
  })
  last = mine.catch(() => {})
  return mine
}
/** Look at the store in `root` without holding it, also while another program does. */
export async function peek<T>(root: string, work: (t: Tx) => Promise<T>): Promise<T> {
  const db = new DatabaseSync(guardPath(join(root, 'studio.sqlite')), { readOnly: true })
  try {
    return await work(new Open(statements(db), new Folders(root)))
  } finally {
    db.close()
  }
}
