import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { digest, ensure, fingerprint, hash, id, nameOf, type Store, type Tx } from './db.ts'
import { ref, inspect } from './catalog.ts'

export async function plan(s: Tx, p: string, input: unknown) {
  const r = ref.parse(input)
  const v = await inspect(s, p, r.asset, r.rev)
  ensure(!v.files.some((f) => f.missing), 'MISSING_ARTIFACT')
  return {
    kind: 'verify',
    input: r,
    revisionHash: v.hash,
    contract: v.contract,
    files: v.files.map(({ name, hash, bytes }) => ({ name, hash, bytes })),
    cost: 0,
  }
}
export async function status(s: Tx, p: string, j: string) {
  const row = await s.one('select * from jobs where project=? and id=?', p, j)
  const report = await s.get('select report from job_outputs where project=? and job=?', p, j)
  return {
    ...row,
    id: j,
    status: String(row.status),
    attempt: Number(row.attempt),
    payload: JSON.parse(row.payload),
    report: report ? JSON.parse(report.report) : null,
  }
}
export async function submit(s: Tx, p: string, key: string, input: unknown) {
  id.parse(key)
  const payload = await plan(s, p, input)
  return s.tx(async (t) => {
    const prior = await t.get('select * from jobs where project=? and request_key=?', p, key)
    if (prior) {
      ensure(prior.payload === JSON.stringify(payload), 'KEY_CONFLICT')
      return status(t, p, prior.id)
    }
    const j = randomUUID()
    await t.run(
      'insert into jobs values(?,?,?,?,?,?,0,?)',
      p,
      j,
      key,
      JSON.stringify(payload),
      payload.kind,
      'queued',
      Date.now(),
    )
    await t.run('insert into job_inputs values(?,?,?,?)', p, j, payload.input.asset, payload.input.rev)
    await t.audit(p, 'queued', j, payload.input)
    return status(t, p, j)
  })
}
export async function expire(s: Tx, now = Date.now()) {
  await s.tx(async (t) => {
    for (const a of await t.all("select * from job_attempts where status='running' and expires<=?", now)) {
      const j = await status(t, a.project, a.job)
      const next = j.status === 'cancelling' ? 'cancelled' : j.attempt >= 3 ? 'failed' : 'queued'
      await t.run(
        "update job_attempts set status='expired' where project=? and job=? and n=?",
        a.project,
        a.job,
        a.n,
      )
      await t.run('update jobs set status=? where project=? and id=? and attempt=?', next, a.project, a.job, a.n)
      await t.audit(a.project, 'expired', a.job, { attempt: a.n, next })
    }
  })
}
const ttl = 30000
export async function claim(s: Tx, p: string, worker: string) {
  id.parse(worker)
  await expire(s)
  return s.tx(async (t) => {
    const row = await t.get(
      "select id from jobs where project=? and status='queued' order by created,rowid limit 1",
      p,
    )
    if (!row) return null
    const j = String(row.id),
      token = randomUUID()
    ensure(
      await t.run(
        "update jobs set status='running',attempt=attempt+1 where project=? and id=? and status='queued'",
        p,
        j,
      ),
      'BUSY',
    )
    const { attempt, payload } = await status(t, p, j)
    await t.run(
      'insert into job_attempts values(?,?,?,?,?,?,?)',
      p,
      j,
      attempt,
      worker,
      hash(token),
      Date.now() + ttl,
      'running',
    )
    await t.audit(p, 'claim', j, { worker, attempt })
    return { job: j, worker, attempt, token, payload }
  })
}
const grant = z
  .object({ worker: id, attempt: z.number().int().positive(), token: z.uuid() })
  .strict()
const report = z
  .array(z.object({ name: z.string(), hash: digest, bytes: z.number().int().positive() }).strict())
  .max(64)
export const attemptInput = grant.extend({ report: report.optional() })
export async function attempt(s: Store, p: string, j: string, action: string, input: unknown) {
  const g = attemptInput.parse(input)
  const lease = (t: Tx) =>
    t.one(
      'select * from job_attempts where project=? and job=? and worker=? and n=? and token_hash=?',
      p,
      j,
      g.worker,
      g.attempt,
      hash(g.token),
    )
  const a = await lease(s),
    job = await status(s, p, j)
  if (
    action === 'complete' &&
    a.status === 'succeeded' &&
    fingerprint(job.report) === fingerprint(g.report)
  )
    return { status: 'succeeded' }
  ensure(a.status === 'running' && a.expires > Date.now() && job.attempt === a.n, 'LEASE_LOST')
  if (action === 'input') {
    ensure(job.status === 'running', 'CANCELLING')
    const files = []
    for (const f of job.payload.files as { hash: string; name: string }[])
      files.push({ name: f.name, base64: (await s.bytes(p, f.hash)).toString('base64') })
    return { files }
  }
  if (action === 'heartbeat') {
    await s.run(
      'update job_attempts set expires=? where project=? and job=? and n=?',
      Date.now() + ttl,
      p,
      j,
      a.n,
    )
    return { status: job.status }
  }
  ensure(['complete', 'fail', 'cancel'].includes(action), 'BAD_ACTION')
  const nextOf = (job: { status: string }) => (job.status === 'cancelling' ? 'cancelled' : action === 'complete' ? 'succeeded' : 'failed')
  if (nextOf(job) === 'succeeded') {
    ensure(g.report && fingerprint(job.payload.files) === fingerprint(g.report), 'WRONG_OUTPUT')
    for (const f of g.report) ensure((await s.bytes(p, f.hash)).length === f.bytes, 'WRONG_BYTES')
    await s.files.put(nameOf(p, 'staging', id.parse(j), String(a.n), 'report.json'), JSON.stringify(g.report))
  }
  return s.tx(async (t) => {
    const fresh = await lease(t)
    ensure(fresh.expires > Date.now() && fresh.status === 'running', 'LEASE_LOST')
    const next = nextOf(await status(t, p, j)) // it may have been cancelled since
    if (next === 'succeeded')
      await t.run('insert into job_outputs values(?,?,?,?)', p, j, a.n, JSON.stringify(g.report))
    await t.run('update job_attempts set status=? where project=? and job=? and n=?', next, p, j, a.n)
    await t.run('update jobs set status=? where project=? and id=? and attempt=?', next, p, j, a.n)
    await t.audit(p, next, j, { attempt: a.n })
    return { status: next }
  })
}
export async function cancel(s: Tx, p: string, j: string) {
  return s.tx(async (t) => {
    await t.run(
      "update jobs set status=case when status='queued' then 'cancelled' else 'cancelling' end where project=? and id=? and status in ('running','queued')",
      p,
      j,
    )
    const result = await status(t, p, j)
    await t.audit(p, 'cancel', j, { status: result.status })
    return result
  })
}
