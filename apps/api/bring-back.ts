// One account as it was at an earlier moment, and nobody else's touched (docs/operations/hosted-data.md).
//
//   node apps/api/bring-back.ts            says what would change
//   node apps/api/bring-back.ts --write    does it
//
// The environment is the Studio's (serversOf in account.ts), signed in as the tables' owner; AAA_ACCOUNT is the account, and
// AAA_FROM_URL a database restored from the backups to the moment, beside the real one. The files are in the bucket still,
// for 30 days also those that were deleted since; one that is gone for good stops this before anything is written.
import { privateOf, serversOf } from './account.ts'
import { Bucket } from './bucket.ts'
import { ensure, nameOf, objectOf, type Row, type Tx } from './db.ts'
import { writeRows } from './move.ts'
import { connect, ServerStore } from './postgres.ts'
import { emptyAccount, tablesOf } from './tidy.ts'

/** The files the rows name. */
const named = (rows: Map<string, Row[]>) => {
  const all = (table: string, name: (r: Row) => string) => rows.get(table)!.map(name), content = (r: Row) => nameOf(String(r.project), 'avatars', 'files', String(r.hash))
  return new Set([...all('blobs', (r) => objectOf(String(r.project), String(r.hash))), ...all('character_files', content), ...all('motions', content), ...all('private_files', (r) => privateOf(String(r.hash)))])
}
const schema = async (t: Tx) => (await t.one('select max(version) n from schema_migrations')).n

export async function bringBack(from: ServerStore, to: ServerStore, write = false) {
  ensure(from.tenant === to.tenant, 'BAD_INPUT')
  const { rows, version } = await from.look(async (t) => {
    const rows = new Map<string, Row[]>()
    for (const table of (await tablesOf(t)).reverse()) rows.set(table, await t.all(`select * from "${table}"`))
    return { rows, version: await schema(t) }
  })
  if ((await to.look(schema)) !== version) throw Error('The two databases do not have the same tables')
  // Somebody who had their account deleted is not brought back.
  if (!(await to.get('select 1 from people.accounts where id=?', to.tenant))) throw Error('Nobody has this account any more')
  const files = await to.files.versions(), here = new Set(files.filter((f) => f.here && !f.mark).map((f) => f.name))
  const kept = new Set(files.filter((f) => !f.mark).map((f) => f.name))
  // The pictures of notes and the copies from before a reset are named inside a row: what was deleted of them comes too.
  const wanted = [...named(rows)], also = [...kept].filter((name) => /\/(?:annotations|backups)\//.test(name))
  const lost = wanted.filter((name) => !kept.has(name)), deleted = [...new Set([...wanted, ...also])].filter((name) => kept.has(name) && !here.has(name))
  const now = await to.look(async (t) => Object.fromEntries(await Promise.all([...rows.keys()].map(async (table) => [table, Number((await t.one(`select count(*) n from "${table}"`)).n)] as const))))
  const told = {
    /** Rows now, and as they were. */
    rows: Object.fromEntries([...rows].filter(([table, r]) => r.length || now[table]).map(([table, r]) => [table, `${now[table]} → ${r.length}`])),
    files: wanted.length, deleted: deleted.length, lost,
  }
  if (!write) return told
  if (lost.length) throw Error(`${lost.length} files are gone for good, such as ${lost[0]}`)
  for (const f of files) if (f.mark && f.here && deleted.includes(f.name)) await to.files.erase(f)
  for (const name of wanted) ensure(await to.files.has(name), 'NOT_FOUND')
  await to.tx(async (t) => {
    await emptyAccount(t)
    await writeRows(t, rows)
  })
  return told
}

if (import.meta.main) {
  const { AAA_FROM_URL: old, AAA_ACCOUNT: tenant } = process.env
  if (!old || !tenant) throw Error('AAA_FROM_URL and AAA_ACCOUNT say from where and whose')
  const at = serversOf(), pools = [old, at.database].map((url) => connect(url, 2))
  try {
    const [from, to] = pools.map((pool) => new ServerStore(pool, tenant, new Bucket(at.bucket, tenant)))
    console.log(await bringBack(from, to, process.argv.includes('--write')))
  } finally {
    await Promise.all(pools.map((p) => p.end()))
  }
}
