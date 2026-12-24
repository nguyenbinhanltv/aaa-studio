// The store as the rules see it: rows and files, behind two ports. The rules (catalog.ts, editor.ts, release.ts, jobs.ts,
// models.ts, rights.ts, avatars.ts) are written once above them and know neither a database nor a disk. What stands below on
// a person's computer is local.ts: SQLite, and folders in AAA_HOME. On the server it is postgres.ts and bucket.ts. Their SQL
// is the one both databases read the same: "on conflict do nothing", and ->> for a field of JSON text.
//
//   Tx      rows to read and write, files to read. A function that takes one works inside a transaction and outside
//   Store   the same, and files to write
//
// No file is written while a transaction is open: a transaction hands its work a Tx, which cannot. Rows that name new files
// are written with keeping() (catalog.ts): the files first, then the rows.
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { refusalOf, type Code } from './faults.ts'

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
  // A promise is always true: a check that forgot to wait would let everything through.
  if (ok instanceof Promise) throw Error(`ensure(…, '${code}') was given a promise: await it first`)
  if (!ok) throw new Fault(code)
}

/** The name of a project's file in the store: its parts joined by "/", the same on a disk and on a server. */
export const nameOf = (p: string, ...parts: string[]) => ['projects', id.parse(p), ...parts].join('/')
/** A file kept by its content: models, documents, finished characters. It is never changed. */
export const objectOf = (p: string, h: string) => nameOf(p, 'objects', digest.parse(h))

export interface Kept {
  name: string
  bytes: number
  /** When it was written, in milliseconds since 1970. */
  at: number
}
export interface FileReads {
  has(name: string): Promise<boolean>
  /** The whole file; MISSING_ARTIFACT when there is none. */
  get(name: string): Promise<Buffer>
  /** `length` bytes of it from `start` on, fewer where it ends. */
  part(name: string, start: number, length: number): Promise<Buffer>
  /** Every file below a folder, at any depth; none when there is no such folder. */
  list(folder: string): Promise<Kept[]>
}
export interface Files extends FileReads {
  /** Whole or not at all; it takes the place of the one there was. */
  put(name: string, data: Buffer | string): Promise<void>
  /** A file that is never changed, such as one kept by its content: when there is one already, that one stays. */
  add(name: string, data: Buffer): Promise<void>
  /** The same for a file of this computer, whose SHA-256 is known. */
  take(name: string, path: string, sha256: string): Promise<void>
  /** A new folder with these files. Where it cannot appear at once, the last of them is written last and says it is whole. */
  putAll(folder: string, files: Map<string, Buffer | string>): Promise<void>
  /** No complaint when it is gone already. */
  remove(name: string): Promise<void>
  /** The room that is left, in bytes. */
  free(): Promise<number>
}

export type Row = Record<string, any>
export type Value = string | number | null
export abstract class Tx {
  abstract files: FileReads
  abstract get(sql: string, ...args: Value[]): Promise<Row | undefined>
  abstract all(sql: string, ...args: Value[]): Promise<Row[]>
  /** How many rows it changed. */
  abstract run(sql: string, ...args: Value[]): Promise<number>
  /** All of the work or none of it, and nobody else's between. Its work uses the Tx it is given; inside a transaction it is
   *  a part of that one. */
  abstract tx<T>(work: (t: Tx) => Promise<T>): Promise<T>
  /** Several questions about one moment: what is saved meanwhile is not seen. It only reads. */
  abstract look<T>(work: (t: Tx) => Promise<T>): Promise<T>

  /** Refuses now what the end of the transaction would refuse of the rows written so far (ServerStore.guard). */
  async allowed(): Promise<void> {}
  async one(sql: string, ...args: Value[]): Promise<Row> {
    const row = await this.get(sql, ...args)
    ensure(row, 'NOT_FOUND')
    return row
  }
  async project(p: string) {
    return this.one('select * from projects where id=?', id.parse(p))
  }
  /** A file kept by its content, checked against its name. */
  async bytes(p: string, h: string) {
    const data = await this.files.get(objectOf(p, h))
    ensure(hash(data) === h, 'CHECKSUM_FAILED')
    return data
  }
  async audit(p: string, event: string, subject: string, detail: unknown) {
    await this.run(
      'insert into audit_events(project,event,subject,detail,created) values(?,?,?,?,?)',
      p,
      event,
      subject,
      JSON.stringify(detail),
      Date.now(),
    )
  }
}
/** Whose transaction the code that is running belongs to. */
const inside = new AsyncLocalStorage<Store>()
export abstract class Store extends Tx {
  abstract files: Files
  /** Where files of these names stand on this computer, for a person to put some there; none on a server. `make`: when the
   *  folder is not there, now. */
  folder(_name: string, _make = false): string | undefined {
    return undefined
  }
  abstract close(): Promise<void>
  /** In here the store itself would wait for the end of the transaction it is called from. */
  protected outside() {
    if (inside.getStore() === this) throw Error('A transaction is open here: use the Tx it gave, the store waits for its end')
  }
  protected within<T>(work: () => Promise<T>) {
    return inside.run(this, work)
  }
}
/** The statements of an open transaction, until it is over. */
export class Open extends Tx {
  files: FileReads
  #does: Pick<Tx, 'get' | 'all' | 'run'>
  #over = false
  /** What looks at the rows before they stay. */
  leaves?: (t: Tx) => Promise<void>
  constructor(does: Pick<Tx, 'get' | 'all' | 'run'>, files: FileReads) {
    super()
    this.#does = does
    this.files = files
  }
  #still() {
    if (this.#over) throw Error('This transaction is over: something in it was not waited for')
    return this.#does
  }
  async get(sql: string, ...args: Value[]) {
    return this.#still().get(sql, ...args)
  }
  async all(sql: string, ...args: Value[]) {
    return this.#still().all(sql, ...args)
  }
  async run(sql: string, ...args: Value[]) {
    return this.#still().run(sql, ...args)
  }
  async tx<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return work(this)
  }
  async look<T>(work: (t: Tx) => Promise<T>): Promise<T> {
    return work(this)
  }
  async allowed() {
    await this.leaves?.(this)
  }
  end() {
    this.#over = true
  }
}
/** The name of a file, when it is one: its parts cannot lead out of the store. */
export function safeName(name: string) {
  ensure(name.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\\\0]/.test(part)), 'BAD_PATH')
  return name
}
/** A write needs this much to be left. */
export const ensureRoom = async (s: Pick<Store, 'files'>) => ensure((await s.files.free()) > 128 * 1024 ** 2, 'DISK_FULL')

/** One piece of work at a time for each name; the next begins when the one before it ended, well or not. */
export class Turns {
  #last = new Map<string, Promise<unknown>>()
  async take<T>(name: string, work: () => Promise<T>): Promise<T> {
    const mine = (this.#last.get(name) ?? Promise.resolve()).then(work)
    const over = mine.catch(() => {})
    this.#last.set(name, over)
    try {
      return await mine
    } finally {
      if (this.#last.get(name) === over) this.#last.delete(name)
    }
  }
}
