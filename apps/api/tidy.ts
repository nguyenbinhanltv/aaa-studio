// The night's work on an account of the server: what its plan does not keep any longer (plans.ts), and what nothing names.
// An account without a plan, such as the server's owner, only gets the second.
import type { Account } from './account.ts'
import type { Bucket } from './bucket.ts'
import { forget, sweep } from './catalog.ts'
import { ensure, Fault, type Store, type Tx } from './db.ts'
import { documentsOf } from './editor.ts'
import { purge, purgeCharacter } from './models.ts'
import { days, PLANS, REMOVED, type Plan } from './plans.ts'
import { STATE } from './registry.ts'

// JavaScript, so loaded by URL.
const { RowShelf } = await import(new URL('./avatar/store/rows.mjs', import.meta.url).href)
/** Something still uses it: it stays until that is gone. */
const unlessUsed = (work: Promise<unknown>) =>
  work.then(() => 1, (e) => {
    if (e instanceof Fault && ['MODEL_IN_USE', 'MODEL_IN_BACKUP'].includes(e.message)) return 0
    throw e
  })

/** Whether the account had Premium at that time (premium.ts). */
export type Was = (at: number) => boolean
const never: Was = () => false

/** Deleted models and characters, and motions that were taken out, whose time is over: `over` says it of the time they were
 *  deleted at. */
export async function emptyBin(s: Store, project: string, over: (at: number) => boolean) {
  let gone = 0
  const shelf = new RowShelf(s, project)
  for (const { id, at } of await shelf.bin())
    if (over(at)) {
      await shelf.erase(id)
      gone++
    }
  for (const { id, takenOut } of await shelf.motions())
    if (takenOut && over(Date.parse(takenOut))) {
      await shelf.eraseMotion(id)
      gone++
    }
  // Its finished versions stay in the index; one that a package or a job uses stays with them.
  for (const { avatar, synced } of await s.all("select avatar,synced from avatars a where project=? and status='trashed' and not exists(select 1 from characters c where c.project=a.project and c.id=a.avatar)", project))
    if (over(Number(synced))) await unlessUsed(purgeCharacter(s, project, avatar))
  const old = await s.look(async (t) => {
    const docs = await documentsOf(t, project), named = new Set((await docs.models(docs.head)).map((m) => m.id)), out = []
    const left = new Set((await t.all("select asset from assets where project=? and asset like 'local-%' and head>0", project)).map((r) => String(r.asset)).filter((a) => !named.has(a)))
    // It was deleted by the save after the newest document that names it.
    let next: number | undefined
    for (const r of docs.revisions) {
      if (!left.size) break
      for (const m of await docs.models(r))
        if (left.delete(m.id) && next !== undefined && over(Number((await t.one('select created from asset_versions where project=? and asset=? and rev=?', project, STATE, next)).created))) out.push(m.id)
      next = r
    }
    return out
  })
  for (const id of old) gone += await unlessUsed(purge(s, project, id, (t: Tx) => documentsOf(t, project)))
  return gone
}

/** Older revisions of the working document. The one that says the name of a deleted model stays as long as the model, and
 *  one that a restore can bring back stays. One of a time with Premium has Premium's time, whatever the plan is now. */
export async function shorten(s: Store, project: string, history: Plan['history'], now = Date.now(), was = never) {
  const free = await s.tx(async (t) => {
    const docs = await documentsOf(t, project), backed = new Set(docs.backups)
    const at = new Map((await t.all('select rev,created from asset_versions where project=? and asset=?', project, STATE)).map((r) => [Number(r.rev), Number(r.created)]))
    const young = (rev: number, nth: number) => ('last' in history ? nth < history.last || (now - at.get(rev)! < days(PLANS.premium.history.days) && was(at.get(rev)!)) : now - at.get(rev)! < days(history.days))
    const old = docs.revisions.filter((rev, nth) => rev !== docs.head && !backed.has(rev) && !young(rev, nth))
    if (!old.length) return []
    const held = new Set((await t.all("select asset from assets where project=? and asset like 'local-%'", project)).map((r) => String(r.asset)))
    const go = new Set(old)
    for (const rev of docs.revisions) {
      const here = (await docs.models(rev)).filter((m) => held.delete(m.id))
      if (here.length) go.delete(rev)
      if (!held.size) break
    }
    const files: string[] = []
    for (const rev of go) {
      for (const { hash } of await t.all('select hash from version_files where project=? and asset=? and rev=?', project, STATE, rev)) files.push(hash)
      for (const table of ['version_files', 'rights', 'dependencies', 'import_map', 'asset_versions']) await t.run(`delete from ${table} where project=? and asset=? and rev=?`, project, STATE, rev)
    }
    const unused = []
    for (const hash of new Set(files))
      if (!(await t.get('select 1 from version_files where project=? and hash=?', project, hash)) && !(await t.get('select 1 from avatar_versions where project=? and hash=?', project, hash))) {
        await t.run('delete from blobs where project=? and hash=?', project, hash)
        unused.push(hash)
      }
    return unused
  })
  await forget(s, project, free)
  return free.length
}

/** Files taken away or replaced stay in the file store for 30 days, but no more of them than a part of the storage. */
export async function trim(files: Bucket, storage: number) {
  const old = (await files.versions()).filter((v) => !v.here && !v.mark).sort((a, b) => a.at - b.at)
  let bytes = old.reduce((sum, v) => sum + v.bytes, 0), gone = 0
  for (const v of old) {
    if (bytes <= storage * REMOVED) break
    await files.erase(v)
    bytes -= v.bytes
    gone++
  }
  return gone
}

/** `now`: for a test. The answer is told in the log. */
export async function tidy(home: Account, plan: Plan | undefined, now = Date.now(), was = never) {
  const s = home.store, did = { deleted: 0, revisions: 0, unnamed: 0, versions: 0 }
  for (const { id } of await s.all('select id from projects')) {
    if (plan) {
      did.deleted += await emptyBin(s, id, (at) => at < now - days(plan.bin) && !(at >= now - days(PLANS.premium.bin) && was(at)))
      did.revisions += await shorten(s, id, plan.history, now, was)
    }
    did.unnamed += (await sweep(s, id)) + (await new RowShelf(s, id).sweep())
  }
  if (plan) did.versions = await trim(home.bucket, plan.storage)
  return did
}

/** Everything of an account, at once and for good: its rows, and every version of its files. The cluster's backups let go of
 *  it within 30 days. */
export async function eraseAccount({ store, bucket }: Account) {
  await store.tx(emptyAccount)
  for (const v of await bucket.versions()) await bucket.erase(v)
}
export async function emptyAccount(t: Tx) {
  for (const name of await tablesOf(t)) await t.run(`delete from "${name}"`)
}
/** The tables of the accounts' work, each after every table that points at it. */
export async function tablesOf(t: Tx) {
  const tables = (await t.all("select c.oid::text id, c.relname::text name from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attname='tenant' where c.relnamespace='public'::regnamespace and c.relkind='r' order by 2")) as { id: string; name: string }[]
  const points = await t.all("select conrelid::text a, confrelid::text b from pg_constraint where contype='f' and connamespace='public'::regnamespace")
  const out: string[] = []
  for (let left = tables; left.length; ) {
    const free = left.filter((x) => !points.some((p) => p.b === x.id && p.a !== x.id && left.some((l) => l.id === p.a)))
    ensure(free.length, 'INTERNAL')
    out.push(...free.map((x) => x.name))
    left = left.filter((x) => !free.includes(x))
  }
  return out
}
