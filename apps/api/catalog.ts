import { editableProject } from './packages.ts'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { digest, ensure, Fault, id, hash, fingerprint, nameOf, objectOf, type Store, type Tx } from './db.ts'

export const ref = z.object({ asset: id, rev: z.number().int().positive() }).strict()
export type Ref = z.infer<typeof ref>
const fileName = z
  .string()
  .regex(/^[a-z0-9_-]{1,80}\.(?:json|glb|vrm|vrma|wav|ogg|webp|png)$/)
  .refine((x) => id.safeParse(x.split('.')[0]).success)
/** What a revision says of itself, without its files. */
const about = z
  .object({
    base: z.number().int().nonnegative(),
    source: z.string().trim().min(1).max(160),
    scope: z.enum(['private', 'local-test', 'redistributable']).default('private'),
    proof: z.string().trim().min(1).max(300),
    metadata: z.record(z.string(), z.unknown()).default({}),
    dependencies: z.array(ref).max(32).default([]),
  })
  .strict()
export const revision = about.extend({
  files: z
    .array(z.object({ name: fileName, base64: z.string().base64().min(4) }).strict())
    .min(1)
    .max(64),
})
/** What a project of the Studio is registered with: the same for all of them. */
export const contractOf = (p: string): unknown => ({ projectId: p, schema: 1 })
export async function register(s: Tx, p: string, profile: unknown = { projectId: p, sdk: 1, profile: 'generic' }, contract = contractOf(p)) {
  id.parse(p)
  const a = fingerprint(profile),
    b = fingerprint(contract)
  // Every opening of a project comes here: what is there already is only read, and waits for nobody who saves.
  const there = 'select 1 from move_contracts c where project=? and hash=? and profile=? and not exists(select 1 from project_profiles f where f.project=c.project and f.hash<>c.profile)'
  if (await s.get(there, p, b, a)) return b
  await s.tx(async (t) => {
    if (await editableProject(t, p)) {
      ensure(!(await t.get('select 1 from project_profiles where project=? and hash<>?', p, a)), 'PROFILE_CONFLICT')
    }
    await t.run('insert into projects values(?,?) on conflict do nothing', p, Date.now())
    await t.run('insert into project_profiles values(?,?,?) on conflict do nothing', p, a, JSON.stringify(profile))
    await t.run('insert into move_contracts values(?,?,?,?) on conflict do nothing', p, b, a, JSON.stringify(contract))
    ensure(
      (await t.one('select profile from move_contracts where project=? and hash=?', p, b)).profile === a,
      'PROFILE_CONFLICT',
    )
  })
  return b
}
export async function list(s: Tx, p: string, q = '', cursor = '') {
  await s.project(p)
  const data = await s.all(
    'select a.asset,a.head,v.hash,v.created,r.scope from assets a join asset_versions v on a.project=v.project and a.asset=v.asset and a.head=v.rev join rights r on r.project=v.project and r.asset=v.asset and r.rev=v.rev where a.project=? and a.asset>? and instr(a.asset,lower(?))>0 order by a.asset limit 51',
    p,
    cursor,
    q,
  )
  return { items: data.slice(0, 50), next: data.length > 50 ? data[49].asset : null }
}
export async function inspect(s: Tx, p: string, a: string, n: number) {
  const v = await s.one(
    'select v.*,r.scope,r.proof from asset_versions v join rights r using(project,asset,rev) where project=? and asset=? and rev=?',
    p,
    a,
    n,
  )
  const files = await s.all(
    'select f.name,f.hash,b.bytes from version_files f join blobs b using(project,hash) where f.project=? and asset=? and rev=? order by name',
    p,
    a,
    n,
  )
  const dependencies = await s.all(
    'select input as asset,input_rev as rev from dependencies where project=? and asset=? and rev=? order by input',
    p,
    a,
    n,
  )
  return {
    ...v,
    asset: a,
    rev: n,
    hash: String(v.hash),
    scope: String(v.scope),
    contract: String(v.contract),
    metadata: JSON.parse(v.metadata),
    files: await Promise.all(
      files.map(async (f) => ({
        ...f,
        name: String(f.name),
        hash: String(f.hash),
        bytes: Number(f.bytes),
        missing: !(await s.files.has(objectOf(p, f.hash))),
      })),
    ),
    dependencies: dependencies.map((d) => ({ asset: String(d.asset), rev: Number(d.rev) })),
  }
}

/** A file that is not in memory: its SHA-256 and size, as they were given. */
export interface Unread {
  hash: string
  bytes: number
  /** Refuses one that is not what it is said to be. */
  check(): Promise<void>
  /** The same, with the file on this computer's disk while `work` needs it. */
  onDisk<T>(work: (path: string) => Promise<T>): Promise<T>
}
/** Keep a file by its content; the answer is its name, the SHA-256. */
export type Keep = (data: Buffer | Unread) => Promise<string>
const PART = 4 * 1024 ** 2
/** The SHA-256 of a file in the store, read a part at a time. */
async function hashOf(files: Tx['files'], name: string) {
  const sum = createHash('sha256')
  for (let at = 0, part; (part = await files.part(name, at, PART)).length; at += part.length) {
    sum.update(part)
    if (part.length < PART) break
  }
  return sum.digest('hex')
}
const NOT_YET = Symbol('its files are not written yet')
/** Rows that name new files. No file is written while a transaction is open, and no row names a file that is not there: the
 *  work runs, and when it asked for files the store does not have, it is undone, they are written, and it runs again. So it
 *  checks everything in the transaction that counts, and it asks for the same files each time. Rows that the account's plan
 *  does not allow are refused before a file is written. `read`: a file that was read just now and has the content its name
 *  says; `at`: where files of a content stand; `wrote`: is told of each file written. The work may ask with `counts` whether
 *  this can be the time that counts, before it writes what no undoing takes back. */
export async function keeping<T>(
  s: Store,
  p: string,
  work: (t: Tx, keep: Keep, counts: () => boolean) => Promise<T>,
  read?: string,
  at = (h: string) => objectOf(p, h),
  wrote?: (h: string) => void,
): Promise<T> {
  const sound = new Set(read && [read])
  for (let tries = 0; tries < 5; tries++) {
    const wanted = new Map<string, Buffer | Unread>()
    try {
      return await s.tx(async (t) => {
        const result = await work(t, async (data) => {
          const h = Buffer.isBuffer(data) ? hash(data) : data.hash
          if (!(await t.files.has(at(h)))) wanted.set(h, data)
          else if (!sound.has(h)) {
            if (!Buffer.isBuffer(data)) await data.check()
            ensure((await hashOf(t.files, at(h))) === h, 'CHECKSUM_FAILED')
            sound.add(h)
          }
          return h
        }, () => !wanted.size)
        if (wanted.size) {
          await t.allowed()
          throw NOT_YET
        }
        return result
      })
    } catch (e) {
      if (e !== NOT_YET) throw e
    }
    for (const [h, data] of wanted) {
      if (Buffer.isBuffer(data)) await s.files.add(at(h), data)
      else await data.onDisk((path) => s.files.take(at(h), path, h))
      sound.add(h)
      wrote?.(h)
    }
  }
  throw new Fault('BUSY')
}

/** Take files away that no row names any more. Asked and done in one transaction: a save that counts on such a file at the
 *  same moment comes before, and keeps it, or after, and writes it again. */
export async function forget(s: Store, p: string, hashes: string[]) {
  let gone = 0
  for (const h of hashes)
    await s.tx(async (t) => {
      if (await t.get('select 1 from blobs where project=? and hash=?', p, h)) return
      await s.files.remove(objectOf(p, h))
      await s.files.remove(nameOf(p, 'pictures', h))
      gone++
    })
  return gone
}
const WEEK = 7 * 24 * 3600 * 1000
/** What saves left behind that ended between their files and their rows. For a nightly run; a file stays for a week, so
 *  that no save still under way loses one. */
export async function sweep(s: Store, p: string, before = Date.now() - WEEK) {
  const known = new Set((await s.all('select hash from blobs where project=?', p)).map((r) => String(r.hash)))
  const old = (await s.files.list(nameOf(p, 'objects'))).filter((f) => f.at < before).map((f) => f.name.split('/').at(-1)!)
  return forget(s, p, old.filter((h) => digest.safeParse(h).success && !known.has(h)))
}

/** A file of a revision: its content or, of a large one that was checked and stands in the store already (uploads.ts), its
 *  SHA-256 and its size. */
export type GivenFile = { name: string; data: Buffer } | { name: string; hash: string; bytes: number }
/** A revision that was read and found whole: what addRevision takes. */
export function sealed(input: unknown, given: GivenFile[]) {
  const v = about.parse(input)
  const files = given
    .map((f) => {
      if (!('data' in f)) return { ...f, data: undefined }
      const { name, data } = f
      ensure(data.length > 0, 'EMPTY_FILE')
      if (name.endsWith('.json')) JSON.parse(data.toString())
      return { name, data, hash: hash(data), bytes: data.length }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
  ensure(new Set(files.map((f) => f.name)).size === files.length, 'DUPLICATE_FILE')
  ensure(new Set(v.dependencies.map((r) => r.asset)).size === v.dependencies.length, 'DUPLICATE_DEPENDENCY')
  return { ...v, files }
}
/** Add a revision inside a transaction of keeping(); one with the same content is not added again. The answer is its number. */
export async function addRevision(t: Tx, keep: Keep, p: string, a: string, contract: string, v: ReturnType<typeof sealed>) {
  const seen = new Set<string>()
  async function visit(r: Ref) {
    ensure(r.asset !== a, 'DEPENDENCY_CYCLE')
    const key = r.asset + '@' + r.rev
    if (seen.has(key)) return
    seen.add(key)
    for (const d of (await inspect(t, p, r.asset, r.rev)).dependencies) await visit(d)
  }
  for (const d of v.dependencies) await visit(d)
  const h = fingerprint({
    contract,
    metadata: v.metadata,
    scope: v.scope,
    proof: v.proof,
    dependencies: v.dependencies,
    files: v.files.map((f) => [f.name, f.hash]),
  })
  const prior = await t.get('select rev from asset_versions where project=? and asset=? and hash=?', p, a, h)
  if (!prior)
    ensure(((await t.get('select head from assets where project=? and asset=?', p, a))?.head ?? 0) === v.base, 'STALE_BASE')
  for (const f of v.files)
    if (f.data) await keep(f.data)
    else ensure(await t.files.has(objectOf(p, f.hash)), 'MISSING_ARTIFACT')
  if (prior) {
    await t.run('insert into import_map values(?,?,?,?,?) on conflict do nothing', p, v.source, h, a, prior.rev)
    return Number(prior.rev)
  }
  await t.run('insert into assets values(?,?,0) on conflict do nothing', p, a)
  ensure(
    (await t.run('update assets set head=head+1 where project=? and asset=? and head=?', p, a, v.base)) === 1,
    'STALE_BASE',
  )
  const rev = v.base + 1
  await t.run(
    'insert into asset_versions values(?,?,?,?,?,?,?)',
    p,
    a,
    rev,
    h,
    contract,
    JSON.stringify(v.metadata),
    Date.now(),
  )
  await t.run('insert into rights values(?,?,?,?,?)', p, a, rev, v.scope, v.proof)
  for (const f of v.files) {
    await t.run('insert into blobs values(?,?,?) on conflict do nothing', p, f.hash, f.bytes)
    await t.run('insert into version_files values(?,?,?,?,?)', p, a, rev, f.name, f.hash)
  }
  for (const d of v.dependencies)
    await t.run('insert into dependencies values(?,?,?,?,?)', p, a, rev, d.asset, d.rev)
  await t.run('insert into import_map values(?,?,?,?,?)', p, v.source, h, a, rev)
  await t.audit(p, 'import', a, { rev, h, source: v.source })
  return rev
}
export async function loadRevision(s: Store, p: string, a: string, contract: string, input: unknown) {
  await s.project(p)
  id.parse(a)
  await s.one('select 1 from move_contracts where project=? and hash=?', p, contract)
  const { files, ...said } = revision.parse(input)
  const v = sealed(said, files.map(({ name, base64 }) => ({ name, data: Buffer.from(base64, 'base64') })))
  return inspect(s, p, a, await keeping(s, p, (t, keep) => addRevision(t, keep, p, a, contract, v)))
}
export async function readClosure(s: Tx, p: string, r: Ref) {
  const items = new Map<string, Awaited<ReturnType<typeof inspect>>>()
  async function walk({ asset, rev }: Ref) {
    const prior = items.get(asset)
    if (prior) {
      ensure(prior.rev === rev, 'MIXED_REVISIONS')
      return
    }
    const v = await inspect(s, p, asset, rev)
    ensure(v.scope !== 'private', 'RIGHTS_DENIED')
    ensure(
      (await s.one('select head from assets where project=? and asset=?', p, asset)).head === rev,
      'STALE_CANDIDATE',
    )
    items.set(asset, v)
    for (const d of v.dependencies) await walk(d)
  }
  await walk(r)
  const files = new Map<string, Buffer>()
  for (const v of items.values())
    for (const f of v.files) {
      ensure(!files.has(f.name), 'DUPLICATE_FILE')
      files.set(f.name, await s.bytes(p, f.hash))
    }
  return { items: [...items.values()], files }
}
