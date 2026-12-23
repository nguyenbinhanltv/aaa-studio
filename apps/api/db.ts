// The store as the rules see it: rows and files, behind two ports. The rules (catalog.ts, editor.ts, release.ts, jobs.ts,
// models.ts, rights.ts, avatars.ts) are written once above them and know neither a database nor a disk. What stands below on
// a person's computer is local.ts: SQLite, and folders in AAA_HOME.
//
//   Tx      rows to read and write, files to read. A function that takes one works inside a transaction and outside
//   Store   the same, and files to write
//
// No file is written while a transaction is open: a transaction hands its work a Tx, which cannot. Rows that name new files
// are written with keeping() (catalog.ts): the files first, then the rows.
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
  /** A new folder with these files, all of them or none. */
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
export abstract class Store extends Tx {
  abstract files: Files
  /** Where files of these names stand on this computer, for a person to put some there; none on a server. `make`: when the
   *  folder is not there, now. */
  folder(_name: string, _make = false): string | undefined {
    return undefined
  }
  abstract close(): Promise<void>
}
/** A write needs this much to be left. */
export const ensureRoom = async (s: Store) => ensure((await s.files.free()) > 128 * 1024 ** 2, 'DISK_FULL')
