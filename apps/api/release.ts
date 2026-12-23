import { execFileSync } from 'node:child_process'
import { z } from 'zod'
import { digest, ensure, fingerprint, hash, id, nameOf, type Store, type Tx } from './db.ts'
import { readClosure, ref, type Ref } from './catalog.ts'

export async function candidate(s: Tx, p: string, input: Ref) {
  const root = ref.parse(input)
  const { items } = await readClosure(s, p, root)
  const contract = items[0].contract
  ensure(
    items.every((i) => i.contract === contract),
    'MIXED_CONTRACT',
  )
  const { profile } = await s.one('select profile from move_contracts where project=? and hash=?', p, contract)
  const summary = {
    projectId: p,
    root,
    gameProfileHash: profile,
    moveContractHash: contract,
    rigHash: null, // always null; it stays because the bundle's hash is taken over it, and stored bundles are checked again
    dependencies: items.map(({ asset, rev, hash, dependencies }) => ({ asset, rev, hash, dependencies })),
    files: items.flatMap((i) =>
      i.files.map((f) => ({
        id: i.asset + '/' + f.name,
        role: f.name.split('.')[0],
        path: f.name,
        bytes: f.bytes,
        sha256: f.hash,
        scope: i.scope,
        required: true,
        dependencies: i.dependencies,
      })),
    ),
  }
  const bundle = fingerprint(summary)
  return { bundle, summary, preview: fingerprint(['qa/1', bundle, summary.files]) }
}
export async function prepare(s: Tx, p: string, input: Ref) {
  const result = await candidate(s, p, input)
  const { bundle, summary, preview } = result
  await s.tx(async (t) => {
    if (
      !(await t.run(
        'insert into bundles values(?,?,?,?) on conflict do nothing',
        p,
        bundle,
        JSON.stringify(summary),
        Date.now(),
      ))
    )
      return
    for (const d of summary.dependencies)
      await t.run('insert into bundle_items values(?,?,?,?)', p, bundle, d.asset, d.rev)
    for (const step of ['content', 'publish'])
      await t.run('insert into reviews values(?,?,?,?)', p, bundle, step, preview)
    await t.run(
      'insert into qa_runs(project,bundle,result,created) values(?,?,?,?)',
      p,
      bundle,
      JSON.stringify({ preview, validation: 'passed' }),
      Date.now(),
    )
    await t.audit(p, 'prepare', bundle, { preview })
  })
  return result
}
export async function review(s: Tx, p: string, b: string) {
  const summary = JSON.parse((await s.one('select summary from bundles where project=? and hash=?', p, b)).summary)
  return {
    bundle: b,
    summary,
    steps: await s.all('select step,preview from reviews where project=? and bundle=?', p, b),
    history: await s.all('select * from approvals where project=? and bundle=? order by seq', p, b),
    qa: await s.all('select * from qa_runs where project=? and bundle=?', p, b),
  }
}
async function current(s: Tx, p: string, b: string) {
  const r = await review(s, p, b)
  const result = await candidate(s, p, r.summary.root)
  ensure(result.bundle === b && r.steps.every((x) => x.preview === result.preview), 'STALE_PREVIEW')
  const content = r.history.findLast((a) => a.step === 'content')
  const release = r.history.findLast((a) => a.step === 'publish')
  return { ...result, content, release }
}
export const decision = z
  .object({
    step: z.enum(['content', 'publish']),
    decision: z.enum(['approved', 'changes_requested']),
    preview: digest,
  })
  .strict()
/** Nothing leaves the store unless it is marked "may be shared". */
function mayLeave(files: { scope: string }[]) {
  ensure(files.every((f) => f.scope === 'redistributable'), 'RIGHTS_DENIED')
}
export async function decide(s: Tx, p: string, b: string, input: unknown) {
  const actor = 'local-owner'
  const d = decision.parse(input)
  const c = await current(s, p, b)
  ensure(c.preview === d.preview, 'STALE_PREVIEW')
  if (d.step === 'publish') ensure(c.content?.decision === 'approved', 'CONTENT_REQUIRED')
  if (d.step === 'publish' && d.decision === 'approved') mayLeave(c.summary.files)
  await s.tx(async (t) => {
    await t.run(
      'insert into approvals(project,bundle,step,preview,actor,decision,created) values(?,?,?,?,?,?,?)',
      p,
      b,
      d.step,
      d.preview,
      actor,
      d.decision,
      Date.now(),
    )
    await t.audit(p, 'decision', b, { actor, ...d })
  })
  return review(s, p, b)
}
/** The folder of a release. */
export const releaseOf = (p: string, name: string, v: number) =>
  nameOf(p, 'releases', id.parse(name), String(z.number().int().positive().parse(v)))
export async function checkRelease(s: Tx, folder: string, expected: string) {
  const raw = await s.files.get(folder + '/manifest.json')
  ensure(hash(raw) === expected, 'MANIFEST_MISMATCH')
  const m = JSON.parse(raw.toString())
  for (const f of m.files) {
    ensure(/^[a-z0-9_-]+\.[a-z0-9]+$/.test(f.path), 'BAD_PATH')
    const data = await s.files.get(folder + '/' + f.path)
    ensure(data.length === f.bytes && hash(data) === f.sha256, 'CHECKSUM_FAILED')
  }
  ensure((await s.files.list(folder)).length === m.files.length + 1, 'EXTRA_FILE')
  return m
}
export async function resolveRelease(s: Tx, p: string, name: string, v: number, expected?: string) {
  const row = await s.one(
    "select hash from releases where project=? and name=? and version=? and status='published'",
    p,
    name,
    v,
  )
  ensure(!expected || row.hash === expected, 'MANIFEST_MISMATCH')
  return { hash: row.hash, manifest: await checkRelease(s, releaseOf(p, name, v), row.hash) }
}
/** What a consumer of the releases reads. `without`: one that is about to be taken back. */
async function updateIndex(s: Store, p: string, without?: { name: string; v: number }) {
  const releases = await s.all(
    "select name,version,hash from releases where project=? and status='published' order by name,version",
    p,
  )
  await s.files.put(
    nameOf(p, 'published.json'),
    JSON.stringify({ projectId: p, releases: releases.filter((r) => !(r.name === without?.name && r.version === without?.v)) }),
  )
}
export async function publish(s: Store, p: string, b: string, v: number) {
  const { summary, content, release } = await current(s, p, b)
  ensure(
    content?.decision === 'approved' && release?.decision === 'approved' && release.seq > content.seq,
    'APPROVAL_REQUIRED',
  )
  const name = summary.root.asset
  const folder = releaseOf(p, name, v)
  const prior = await s.get('select * from releases where project=? and name=? and version=?', p, name, v)
  ensure(!prior || (prior.bundle === b && prior.status !== 'revoked'), 'VERSION_CONFLICT')
  if (prior?.status === 'published') {
    const r = await resolveRelease(s, p, name, v)
    await updateIndex(s, p)
    return r
  }
  mayLeave(summary.files)
  if (!prior)
    ensure(
      v ===
        (await s.one('select coalesce(max(version),0)+1 n from releases where project=? and name=?', p, name)).n,
      'VERSION_CONFLICT',
    )
  const approvals = [content.seq, release.seq]
  const studioCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: new URL('.', import.meta.url),
    encoding: 'utf8',
    windowsHide: true,
  }).trim()
  const manifest =
    prior?.manifest ??
    JSON.stringify({
      ...summary,
      schema: 'tt-bundle/1',
      bundleId: name,
      version: v,
      studioCommit,
      sourceFingerprint: b,
      exporterVersion: '1.0.0',
      sdkRange: '1.x',
      approvals,
    })
  ensure(fingerprint(JSON.parse(manifest).approvals) === fingerprint(approvals), 'APPROVAL_CHANGED')
  const h = hash(manifest)
  // Somebody else may have taken this number since it was asked for.
  if (!prior) ensure(await s.run('insert into releases values(?,?,?,?,?,?,?) on conflict do nothing', p, name, v, b, h, manifest, 'publishing'), 'VERSION_CONFLICT')
  if (!(await s.files.has(folder + '/manifest.json'))) {
    const files = new Map<string, Buffer | string>()
    for (const f of summary.files) files.set(f.path, await s.bytes(p, f.sha256))
    files.set('manifest.json', manifest)
    await s.files.putAll(folder, files)
  }
  await checkRelease(s, folder, h)
  await s.tx(async (t) => {
    await t.run("update releases set status='published' where project=? and name=? and version=?", p, name, v)
    await t.run('insert into release_pins values(?,?,?,?)', p, name, v, 'local-rollback')
    await t.audit(p, 'publish', name, { v, h, b })
  })
  await updateIndex(s, p)
  return resolveRelease(s, p, name, v)
}
export async function revoke(s: Store, p: string, name: string, v: number) {
  await s.one('select 1 from releases where project=? and name=? and version=?', p, name, v)
  // The consumers' index first: when it cannot be written, nothing is revoked, and no consumer is told otherwise.
  await updateIndex(s, p, { name, v })
  await s.tx(async (t) => {
    ensure(
      await t.run("update releases set status='revoked' where project=? and name=? and version=?", p, name, v),
      'NOT_FOUND',
    )
    await t.audit(p, 'revoke', name, { v })
  })
  return { revoked: true }
}
export async function reconcile(s: Store) {
  for (const { project, bundle, version } of await s.all("select * from releases where status='publishing'")) {
    try {
      await publish(s, project, bundle, version)
    } catch {
      await s.audit(project, 'pending-review', bundle, { version })
    }
  }
  for (const { id } of await s.all('select id from projects')) await updateIndex(s, id)
}
