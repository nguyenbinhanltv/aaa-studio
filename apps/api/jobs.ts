import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { Store, id, ensure, hash, fingerprint, digest, atomic } from './db.ts'
import { ref, inspect } from './catalog.ts'

export function plan(s: Store, p: string, input: unknown) {
  const r = ref.parse(input)
  const v = inspect(s, p, r.asset, r.rev)
  ensure(!v.files.some((f) => f.missing), 'MISSING_ARTIFACT', 409)
  return {
    kind: 'verify',
    input: r,
    revisionHash: v.hash,
    contract: v.contract,
    files: v.files.map(({ name, hash, bytes }) => ({ name, hash, bytes })),
    cost: 0,
  }
}
export function status(s: Store, p: string, j: string) {
  const row = s.one('select * from jobs where project=? and id=?', p, j)
  const report = s.get('select report from job_outputs where project=? and job=?', p, j)
  return {
    ...row,
    id: j,
    status: String(row.status),
    attempt: Number(row.attempt),
    payload: JSON.parse(row.payload),
    report: report ? JSON.parse(report.report) : null,
  }
}
export function submit(s: Store, p: string, key: string, input: unknown) {
  id.parse(key)
  const payload = plan(s, p, input)
  return s.tx(() => {
    const prior = s.get('select * from jobs where project=? and request_key=?', p, key)
    if (prior) {
      ensure(prior.payload === JSON.stringify(payload), 'KEY_CONFLICT', 409)
      return status(s, p, prior.id)
    }
    const j = randomUUID()
    s.run(
      'insert into jobs values(?,?,?,?,?,?,0,?)',
      p,
      j,
      key,
      JSON.stringify(payload),
      payload.kind,
      'queued',
      Date.now(),
    )
    s.run('insert into job_inputs values(?,?,?,?)', p, j, payload.input.asset, payload.input.rev)
    s.audit(p, 'queued', j, payload.input)
    return status(s, p, j)
  })
}
export function expire(s: Store, now = Date.now()) {
  s.tx(() => {
    for (const a of s.all("select * from job_attempts where status='running' and expires<=?", now)) {
      const j = status(s, a.project, a.job)
      const next = j.status === 'cancelling' ? 'cancelled' : j.attempt >= 3 ? 'failed' : 'queued'
      s.run(
        "update job_attempts set status='expired' where project=? and job=? and n=?",
        a.project,
        a.job,
        a.n,
      )
      s.run('update jobs set status=? where project=? and id=? and attempt=?', next, a.project, a.job, a.n)
      s.audit(a.project, 'expired', a.job, { attempt: a.n, next })
    }
  })
}
const ttl = 30000
export function claim(s: Store, p: string, worker: string) {
  id.parse(worker)
  expire(s)
  return s.tx(() => {
    const row = s.get(
      "select id from jobs where project=? and status='queued' order by created,rowid limit 1",
      p,
    )
    if (!row) return null
    const j = row.id,
      token = randomUUID()
    ensure(
      s.run(
        "update jobs set status='running',attempt=attempt+1 where project=? and id=? and status='queued'",
        p,
        j,
      ),
      'BUSY',
      409,
    )
    const { attempt, payload } = status(s, p, j)
    s.run(
      'insert into job_attempts values(?,?,?,?,?,?,?)',
      p,
      j,
      attempt,
      worker,
      hash(token),
      Date.now() + ttl,
      'running',
    )
    s.audit(p, 'claim', j, { worker, attempt })
    return { job: j, worker, attempt, token, payload }
  })
}
export const grant = z
  .object({ worker: id, attempt: z.number().int().positive(), token: z.uuid() })
  .strict()
const report = z
  .array(z.object({ name: z.string(), hash: digest, bytes: z.number().int().positive() }).strict())
  .max(64)
export function attempt(s: Store, p: string, j: string, action: string, input: unknown) {
  const g = grant.extend({ report: report.optional() }).parse(input)
  const lease = () =>
    s.one(
      'select * from job_attempts where project=? and job=? and worker=? and n=? and token_hash=?',
      p,
      j,
      g.worker,
      g.attempt,
      hash(g.token),
    )
  const a = lease(),
    job = status(s, p, j)
  if (
    action === 'complete' &&
    a.status === 'succeeded' &&
    fingerprint(job.report) === fingerprint(g.report)
  )
    return { status: 'succeeded' }
  ensure(a.status === 'running' && a.expires > Date.now() && job.attempt === a.n, 'LEASE_LOST', 409)
  if (action === 'input') {
    ensure(job.status === 'running', 'CANCELLING', 409)
    return {
      files: job.payload.files.map((f: { hash: string; name: string }) => ({
        name: f.name,
        base64: s.bytes(p, f.hash).toString('base64'),
      })),
    }
  }
  if (action === 'heartbeat') {
    s.run(
      'update job_attempts set expires=? where project=? and job=? and n=?',
      Date.now() + ttl,
      p,
      j,
      a.n,
    )
    return { status: job.status }
  }
  ensure(['complete', 'fail', 'cancel'].includes(action), 'BAD_ACTION')
  const next = job.status === 'cancelling' ? 'cancelled' : action === 'complete' ? 'succeeded' : 'failed'
  if (next === 'succeeded') {
    ensure(g.report && fingerprint(job.payload.files) === fingerprint(g.report), 'WRONG_OUTPUT')
    for (const f of g.report) ensure(s.bytes(p, f.hash).length === f.bytes, 'WRONG_BYTES')
    atomic(s.file(p, 'staging', id.parse(j), String(a.n), 'report.json'), JSON.stringify(g.report))
  }
  return s.tx(() => {
    const fresh = lease()
    ensure(fresh.expires > Date.now() && fresh.status === 'running', 'LEASE_LOST', 409)
    if (next === 'succeeded')
      s.run('insert into job_outputs values(?,?,?,?)', p, j, a.n, JSON.stringify(g.report))
    s.run('update job_attempts set status=? where project=? and job=? and n=?', next, p, j, a.n)
    s.run('update jobs set status=? where project=? and id=? and attempt=?', next, p, j, a.n)
    s.audit(p, next, j, { attempt: a.n })
    return { status: next }
  })
}
export function cancel(s: Store, p: string, j: string) {
  return s.tx(() => {
    s.run(
      "update jobs set status=case when status='queued' then 'cancelled' else 'cancelling' end where project=? and id=? and status in ('running','queued')",
      p,
      j,
    )
    const result = status(s, p, j)
    s.audit(p, 'cancel', j, { status: result.status })
    return result
  })
}
