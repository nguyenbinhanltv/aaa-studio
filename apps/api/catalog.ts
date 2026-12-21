import { existsSync } from 'node:fs'
import { z } from 'zod'
import { Store, ensure, id, hash, fingerprint, atomic } from './db.ts'

export const ref = z.object({ asset: id, rev: z.number().int().positive() }).strict()
export type Ref = z.infer<typeof ref>
const fileName = z
  .string()
  .regex(/^[a-z0-9_-]{1,80}\.(?:json|glb|vrm|vrma|wav|ogg|webp|png)$/)
  .refine((x) => id.safeParse(x.split('.')[0]).success)
export const revision = z
  .object({
    base: z.number().int().nonnegative(),
    source: z.string().trim().min(1).max(160),
    scope: z.enum(['private', 'local-test', 'redistributable']).default('private'),
    proof: z.string().trim().min(1).max(300),
    metadata: z.record(z.string(), z.unknown()).default({}),
    dependencies: z.array(ref).max(32).default([]),
    files: z
      .array(z.object({ name: fileName, base64: z.string().base64().min(4) }).strict())
      .min(1)
      .max(64),
  })
  .strict()
export function register(s: Store, p: string, profile: unknown, contract: unknown) {
  id.parse(p)
  const a = fingerprint(profile),
    b = fingerprint(contract)
  s.tx(() => {
    if (p === 'studio-demo' || s.get('select 1 from editor_projects where project=?', p)) {
      ensure(!s.get('select 1 from project_profiles where project=? and hash<>?',p,a),'PROFILE_CONFLICT',409)
    }
    s.run('insert or ignore into projects values (?,?)', p, Date.now())
    s.run('insert or ignore into project_profiles values(?,?,?)', p, a, JSON.stringify(profile))
    s.run('insert or ignore into move_contracts values(?,?,?,?)', p, b, a, JSON.stringify(contract))
    ensure(
      s.one('select profile from move_contracts where project=? and hash=?', p, b).profile === a,
      'PROFILE_CONFLICT',
      409,
    )
  })
  return b
}
export function list(s: Store, p: string, q = '', cursor = '') {
  s.project(p)
  const data = s.all(
    'select a.asset,a.head,v.hash,v.created,r.scope from assets a join asset_versions v on a.project=v.project and a.asset=v.asset and a.head=v.rev join rights r on r.project=v.project and r.asset=v.asset and r.rev=v.rev where a.project=? and a.asset>? and instr(a.asset,lower(?))>0 order by a.asset limit 51',
    p,
    cursor,
    q,
  )
  return { items: data.slice(0, 50), next: data.length > 50 ? data[49].asset : null }
}
export function inspect(s: Store, p: string, a: string, n: number) {
  const v = s.one(
    'select v.*,r.scope,r.proof from asset_versions v join rights r using(project,asset,rev) where project=? and asset=? and rev=?',
    p,
    a,
    n,
  )
  const files = s.all(
    'select f.name,f.hash,b.bytes from version_files f join blobs b using(project,hash) where f.project=? and asset=? and rev=? order by name',
    p,
    a,
    n,
  )
  const dependencies = s.all(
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
    files: files.map((f) => ({
      ...f,
      name: String(f.name),
      hash: String(f.hash),
      bytes: Number(f.bytes),
      missing: !existsSync(s.object(p, f.hash)),
    })),
    dependencies: dependencies.map((d) => ({ asset: String(d.asset), rev: Number(d.rev) })),
  }
}
export function loadRevision(s: Store, p: string, a: string, contract: string, input: unknown) {
  s.project(p)
  id.parse(a)
  s.one('select 1 from move_contracts where project=? and hash=?', p, contract)
  const v = revision.parse(input)
  const files = v.files
    .map(({ name, base64 }) => {
      const data = Buffer.from(base64, 'base64')
      ensure(data.length > 0, 'EMPTY_FILE')
      if (name.endsWith('.json')) JSON.parse(data.toString())
      return { name, data, hash: hash(data), bytes: data.length }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
  ensure(new Set(files.map((f) => f.name)).size === files.length, 'DUPLICATE_FILE')
  ensure(new Set(v.dependencies.map((r) => r.asset)).size === v.dependencies.length, 'DUPLICATE_DEPENDENCY')
  const seen = new Set<string>()
  function visit(r: Ref) {
    ensure(r.asset !== a, 'DEPENDENCY_CYCLE')
    const key = r.asset + '@' + r.rev
    if (seen.has(key)) return
    seen.add(key)
    const d = inspect(s, p, r.asset, r.rev)
    d.dependencies.forEach(visit)
  }
  v.dependencies.forEach(visit)
  const h = fingerprint({
    contract,
    metadata: v.metadata,
    scope: v.scope,
    proof: v.proof,
    dependencies: v.dependencies,
    files: files.map((f) => [f.name, f.hash]),
  })
  const existing = s.get('select rev from asset_versions where project=? and asset=? and hash=?', p, a, h)
  if (!existing)
    ensure(
      (s.get('select head from assets where project=? and asset=?', p, a)?.head ?? 0) === v.base,
      'STALE_BASE',
      412,
    )
  for (const f of files) {
    const target = s.object(p, f.hash)
    if (existsSync(target)) s.bytes(p, f.hash)
    else atomic(target, f.data)
  }
  const rev = s.tx(() => {
    const prior = s.get('select rev from asset_versions where project=? and asset=? and hash=?', p, a, h)
    if (prior) {
      s.run('insert or ignore into import_map values(?,?,?,?,?)', p, v.source, h, a, prior.rev)
      return Number(prior.rev)
    }
    s.run('insert or ignore into assets values(?,?,0)', p, a)
    ensure(
      s.run('update assets set head=head+1 where project=? and asset=? and head=?', p, a, v.base) === 1,
      'STALE_BASE',
      412,
    )
    const rev = v.base + 1
    s.run(
      'insert into asset_versions values(?,?,?,?,?,?,?)',
      p,
      a,
      rev,
      h,
      contract,
      JSON.stringify(v.metadata),
      Date.now(),
    )
    s.run('insert into rights values(?,?,?,?,?)', p, a, rev, v.scope, v.proof)
    for (const f of files) {
      s.run('insert or ignore into blobs values(?,?,?)', p, f.hash, f.bytes)
      s.run('insert into version_files values(?,?,?,?,?)', p, a, rev, f.name, f.hash)
    }
    for (const d of v.dependencies)
      s.run('insert into dependencies values(?,?,?,?,?)', p, a, rev, d.asset, d.rev)
    s.run('insert into import_map values(?,?,?,?,?)', p, v.source, h, a, rev)
    s.audit(p, 'import', a, { rev, h, source: v.source })
    return rev
  })
  return inspect(s, p, a, rev)
}
export function readClosure(s: Store, p: string, r: Ref) {
  const items = new Map<string, ReturnType<typeof inspect>>()
  function walk({ asset, rev }: Ref) {
    const prior = items.get(asset)
    if (prior) {
      ensure(prior.rev === rev, 'MIXED_REVISIONS')
      return
    }
    const v = inspect(s, p, asset, rev)
    ensure(v.scope !== 'private', 'RIGHTS_DENIED', 403)
    ensure(
      s.one('select head from assets where project=? and asset=?', p, asset).head === rev,
      'STALE_CANDIDATE',
      409,
    )
    items.set(asset, v)
    v.dependencies.forEach(walk)
  }
  walk(r)
  const files = new Map<string, Buffer>()
  for (const v of items.values())
    for (const f of v.files) {
      ensure(!files.has(f.name), 'DUPLICATE_FILE')
      files.set(f.name, s.bytes(p, f.hash))
    }
  return { items: [...items.values()], files }
}
