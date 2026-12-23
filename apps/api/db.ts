import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  openSync,
  closeSync,
  fsyncSync,
  writeSync,
} from 'node:fs'
import { dirname, join, resolve, parse } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { refusalOf, type Code } from './faults.ts'

export const home = () =>
  resolve(process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local'))
export const id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/)
  .refine((s) => !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s))
export const digest = z.string().regex(/^[a-f0-9]{64}$/)
export const hash = (data: Buffer | string) => createHash('sha256').update(data).digest('hex')
export const fingerprint = (data: unknown) => hash(JSON.stringify(data))
/** A refusal; its status and its words are those of its code (faults.ts). */
export class Fault extends Error {
  status: number
  constructor(code: Code) {
    super(code)
    this.status = refusalOf(code).status
  }
}
export function ensure(ok: unknown, code: Code): asserts ok {
  if (!ok) throw new Fault(code)
}
export type Row = Record<string, any>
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
export class Store {
  lock: DatabaseSync
  db: DatabaseSync
  root: string
  constructor(root = home()) {
    this.root = guardPath(root)
    const repo = resolve(fileURLToPath(new URL('../../', import.meta.url)))
    ensure(
      !this.root.toLowerCase().startsWith(repo.toLowerCase()) && !this.root.startsWith('\\\\'),
      'USE_LOCAL_DIRECTORY_OUTSIDE_REPO',
    )
    mkdirSync(this.root, { recursive: true })
    this.lock = new DatabaseSync(guardPath(join(this.root, 'writer.lock')))
    try {
      this.lock.exec('begin exclusive')
    } catch {
      this.lock.close()
      throw new Fault('WRITER_BUSY')
    }
    try {
      this.db = new DatabaseSync(guardPath(join(this.root, 'studio.sqlite')))
    } catch (e) {
      this.lock.close()
      throw e
    }
    try {
      this.db.exec(
        'PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2500; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL',
      )
      ensure(
        this.one('pragma foreign_keys').foreign_keys === 1 &&
          this.one('pragma journal_mode').journal_mode === 'wal',
        'SQLITE_CONFIG',
      )
      this.db.exec(
        'CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied INTEGER NOT NULL)',
      )
      const files = ['001-catalog.sql', '002-release.sql', '003-jobs.sql', '004-requests.sql', '005-avatars.sql', '006-avatar-current.sql', '007-editor-projects.sql']
      const versions = this.all('select version from schema_migrations order by version')
      ensure(versions.length <= files.length, 'NEWER_SCHEMA')
      ensure(
        versions.every((r, i) => r.version === i + 1),
        'MIGRATION_GAP',
      )
      if (versions.length && versions.length < files.length) {
        // Leave the old catalog and its immutable objects available for rollback.
        const copy = guardPath(
          join(this.root, 'before-v' + (versions.length + 1) + '-' + randomUUID() + '.sqlite'),
        )
        this.db.prepare('VACUUM INTO ?').run(copy)
      }
      for (const [i, file] of files.entries()) {
        const sql = readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
        this.tx(() => {
          const prior = this.get('select * from schema_migrations where version=?', i + 1)
          if (prior) {
            ensure(prior.checksum === hash(sql), 'MIGRATION_CHANGED')
            return
          }
          this.db.exec(sql)
          this.run('insert into schema_migrations values(?,?,?)', i + 1, hash(sql), Date.now())
        })
      }
    } catch (e) {
      this.close()
      throw e
    }
  }
  get(sql: string, ...args: SQLInputValue[]): Row | undefined {
    return this.db.prepare(sql).get(...args)
  }
  one(sql: string, ...args: SQLInputValue[]): Row {
    const row = this.get(sql, ...args)
    ensure(row, 'NOT_FOUND')
    return row
  }
  all(sql: string, ...args: SQLInputValue[]): Row[] {
    return this.db.prepare(sql).all(...args)
  }
  run(sql: string, ...args: SQLInputValue[]) {
    return this.db.prepare(sql).run(...args).changes
  }
  tx<T>(work: () => T): T {
    if (this.db.isTransaction) return work()
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      this.db.exec('COMMIT')
      return result
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  close() {
    this.db.close()
    this.lock.close()
  }
  project(p: string) {
    return this.one('select * from projects where id=?', id.parse(p))
  }
  file(p: string, ...parts: string[]) {
    return guardPath(join(this.root, 'projects', id.parse(p), ...parts))
  }
  object(p: string, h: string) {
    return this.file(p, 'objects', digest.parse(h))
  }
  bytes(p: string, h: string) {
    const file = this.object(p, h)
    ensure(existsSync(file), 'MISSING_ARTIFACT')
    const data = readFileSync(file)
    ensure(hash(data) === h, 'CHECKSUM_FAILED')
    return data
  }
  audit(p: string, event: string, subject: string, detail: unknown) {
    this.run(
      'insert into audit_events(project,event,subject,detail,created) values(?,?,?,?,?)',
      p,
      event,
      subject,
      JSON.stringify(detail),
      Date.now(),
    )
  }
}
