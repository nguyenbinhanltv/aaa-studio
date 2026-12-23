// The Studio's routes on the server's store: the home (home.ts) of one account, in PostgreSQL and a bucket.
import { Bucket, type BucketAt } from './bucket.ts'
import { sweep } from './catalog.ts'
import type { Store } from './db.ts'
import { modelFileAt, studioEditor } from './editor.ts'
import type { Source } from './events.ts'
import type { Home, KeptFile } from './home.ts'
import type { Notes } from './notes.ts'
import { rowNotes } from './notes-rows.ts'
import { connect, ServerStore } from './postgres.ts'
import { insertProject, listed } from './projects.ts'
import { hearSaves } from './saves.ts'

// JavaScript, so loaded by URL.
const [{ serveAvatars }, { RowShelf }] = await Promise.all(['studio.mjs', 'store/rows.mjs'].map((name) => import(new URL('./avatar/' + name, import.meta.url).href)))

/** A home on a store that stays open. `shelf`: where a project's characters stand; `notes`: its notes. */
export function homeOn(store: Store, notes: (project: string) => Notes, shelf: (project: string) => unknown, saves?: Source): Home {
  // One shelf for a project: the workshop puts the writes to it in a line, and answers a list when they have come through.
  const shelves = new Map<string, unknown>()
  const shelfOf = (project: string) => {
    if (!shelves.has(project)) shelves.set(project, shelf(project))
    return shelves.get(project)
  }
  return {
    projects: () => store.look(listed),
    create: (input) => insertProject(store, input),
    editor: (input, project, by) => studioEditor(store, input, project, by),
    model: (project, id, rev) => store.look((t) => modelFileAt(t, project, id, rev)),
    files: () => store.files,
    saves,
    notes,
    workshop: (req, res, { project, rest, search }) =>
      serveAvatars(req, res, { project, rest, search, callback: '', root: shelfOf(project), index: <T>(work: (s: Store) => Promise<T>) => work(store) }),
  }
}

export interface Account extends Home {
  store: ServerStore
  /** A file that is this account's alone, by the address it is asked for under; undefined when it has none. */
  own(name: string): Promise<KeptFile | undefined>
}
export function accountOn(store: ServerStore, saves?: Source): Account {
  return {
    ...homeOn(store, (p) => rowNotes(store, p), (p) => new RowShelf(store, p), saves),
    store,
    async own(name) {
      const f = await store.get('select hash,bytes from private_files where name=?', name)
      return f && { files: store.files, name: privateOf(f.hash), hash: f.hash, bytes: f.bytes }
    },
  }
}
export const privateOf = (hash: string) => 'private/' + hash

/** Where the server's store is, from the environment. */
export interface Servers {
  database: string
  bucket: BucketAt
}
export function serversOf(env = process.env): Servers {
  const [database, endpoint, bucket, accessKey, secretKey] = ['AAA_DATABASE_URL', 'AAA_S3_ENDPOINT', 'AAA_S3_BUCKET', 'AAA_S3_KEY', 'AAA_S3_SECRET'].map((name) => {
    if (!env[name]) throw Error(name + ' is not set')
    return env[name]
  })
  return { database, bucket: { endpoint, bucket, accessKey, secretKey } }
}

/** Every account's home on these servers. */
export function openAccounts(at: Servers) {
  const pool = connect(at.database)
  const heard = hearSaves(at.database)
  const homes = new Map<string, Account>()
  return {
    of(tenant: string) {
      let home = homes.get(tenant)
      if (!home) {
        const store = new ServerStore(pool, tenant, new Bucket(at.bucket, tenant))
        homes.set(tenant, (home = accountOn(store, heard.of(store))))
      }
      return home
    },
    /** Both answer; a refusal says which does not. */
    async ready() {
      await pool.query('select 1').catch((e) => {
        throw Error('PostgreSQL: ' + (e.message || e.code))
      })
      const probe = new Bucket(at.bucket, '00000000-0000-0000-0000-000000000000')
      await probe.has('ready').catch((e) => {
        throw Error('the file store: ' + e.message)
      })
    },
    async close() {
      await heard.close()
      await pool.end()
    },
  }
}

/** Once a night: files that a stopped save left and no row names, a week later. Two servers at once do no harm. */
export async function sweepAccount({ store }: Account, before?: number) {
  let files = 0
  for (const { id } of await store.all('select id from projects')) files += (await sweep(store, id, before)) + (await new RowShelf(store, id).sweep(before))
  return files
}
