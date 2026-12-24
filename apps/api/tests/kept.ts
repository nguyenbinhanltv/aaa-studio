// The store a test of the rules runs on. By itself: this computer's. With AAA_TEST_SERVERS, which tests/server-store.mjs
// sets: the server's, PostgreSQL and a bucket, a new account for every folder a test names. The answers are the same.
import { createHash } from 'node:crypto'
import { after } from 'node:test'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { ensure, objectOf, type Store } from '../db.ts'
import { LocalStore } from '../local.ts'
import { verifyStore } from '../backup.ts'
import { connect, ServerStore } from '../postgres.ts'
import { Bucket, type BucketAt } from '../bucket.ts'

export const servers = process.env.AAA_TEST_SERVERS ? (JSON.parse(process.env.AAA_TEST_SERVERS) as { app: string; owner: string; bucket: BucketAt; container: string }) : undefined
/** For a test of what only this computer's store has: folders, a lock, a backup by hand, its own HTTP server. */
export const localOnly = { skip: servers ? "this computer's store" : false }

const pool = servers && connect(servers.app)
after(() => pool?.end())
export const accountOf = (root: string) => createHash('sha256').update(root).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, '$1-$2-$3-$4-$5')
export async function open(root: string): Promise<Store> {
  if (!servers || !pool) return LocalStore.open(root)
  return new ServerStore(pool, accountOf(root), new Bucket(servers.bucket, accountOf(root)))
}
/** Nothing is missing and nothing is damaged. */
export async function whole(s: Store) {
  if (s instanceof LocalStore) return void (await verifyStore(s))
  for (const b of await s.all('select * from blobs')) ensure((await s.bytes(b.project, b.hash)).length === b.bytes, 'BAD_BYTES')
  for (const { id } of await s.all('select id from projects'))
    for (const f of await s.files.list(`projects/${id}/objects`)) ensure(f.name === objectOf(id, f.name.split('/').at(-1)!), 'BAD_PATH')
}
/** How much more the buffers of this program hold while the work runs, at most, in MB. What nobody holds any more is cleared
 *  away before each look: how much of that lies about for a while is the computer's affair. */
export async function growth(work: () => Promise<unknown>) {
  setFlagsFromString('--expose-gc')
  // Twice: the buffers that the first one finds are given back by the time the second one ends.
  const gc = runInNewContext('gc'), held = () => (gc(), gc(), process.memoryUsage().arrayBuffers), before = held()
  let most = before
  const look = setInterval(() => (most = Math.max(most, held())), 50)
  await work().finally(() => clearInterval(look))
  return (most - before) / 1e6
}
