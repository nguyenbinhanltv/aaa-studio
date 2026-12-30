// Whose store the Studio's own routes open (tools/vite-*.ts). On a person's computer it is the one in AAA_HOME, whichever
// program holds it at the moment (tools/vite-home.ts). On the server it is an account's (account.ts), and the server says
// for each request which.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { FileReads, Files } from './db.ts'
import type { Source } from './events.ts'
import type { Notes } from './notes.ts'

/** A file kept by its content, and where it stands. */
export interface KeptFile {
  files: FileReads
  name: string
  hash: string
  bytes: number
}
/** A project in the list. `of`: whose it is, when it is not the reader's own, and what they may do there (sharing.ts). */
export interface Row {
  id: string
  name: string
  models: number
  of?: string
  may?: 'look' | 'edit'
}
export interface Home {
  /** The projects made in the Studio, in the order they were made. */
  projects(): Promise<Row[]>
  create(input: unknown): Promise<{ id: string; name: string }>
  /** Without a command this reads the document. Only sharedHome marks an invitation.
   *  The supplied author name is for history, independent of how the user reached this project. */
  editor(input: unknown, project: string, by: unknown, via?: 'invitation'): Promise<unknown>
  /** The file of a saved model or of a finished character: the version in use, or the one asked for. */
  model(project: string, id: string, rev?: number): Promise<KeptFile>
  files(): Files | Promise<Files>
  /** Where the saves are heard of; the store's folder on a person's computer. */
  saves?: Source
  notes(project: string, legacy: boolean): Notes
  /** `only`: nothing but the finished characters with these files, to look at. `member`: for one who edits with the owner (shared.ts). */
  workshop(req: IncomingMessage, res: ServerResponse, at: { project: string; rest: string; search: string; only?: ReadonlySet<string>; member?: true }): Promise<void>
}
export type HomeOf = (req: IncomingMessage) => Home
