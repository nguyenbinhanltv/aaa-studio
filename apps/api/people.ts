// The people of a hosted Studio: who may come in, what they may hold, who is signed in (postgres/004-people.sql). How a
// person proves who they are is signin.ts. What they make is in the store, under their account's id (account.ts).
import { createHash, randomBytes } from 'node:crypto'
import pg from 'pg'
import type { Tx } from './db.ts'
import { GRACE, PLACES, type PlanName } from './plans.ts'

export interface Person {
  id: string
  name: string
  email: string
  role: 'owner' | 'member'
  created: Date
  blocked: Date | null
  /** Asked to be deleted, and not gone yet. */
  leaving: Date | null
  plan: PlanName
  /** The end of Premium, which may be some days ago (GRACE); null without one. */
  until: Date | null
  /** That end is past, by the clock that set it. */
  ended: boolean
}
export const inviteHash = (code: string) => createHash('sha256').update(code).digest('hex')
/** An account's rows, with its plan: Premium while a grant is running, and for the days of grace after it. One given meanwhile
 *  goes on from its end (premium.ts), so the last to end counts. */
const PERSON = `select a.id, a.name, a.email, a.role, a.created_at created, a.blocked_at blocked, a.leaving_at leaving, g.until, coalesce(g.until<=now(),false) ended,
    case when a.role='owner' then 'owner' when g.running then 'premium' else 'free' end plan
  from people.accounts a left join lateral (
    select bool_or(starts<=now()) running, case when bool_or(ends is null) then null else max(ends) end until from people.grants
    where account=a.id and (ends is null or ends>now()-interval '${GRACE} days')) g on true`

/** In a transaction of the account's store; undefined for an id that is no person's. */
export const planFor = async (t: Tx, id: string) => (await t.get(PERSON + ' where a.id=?', id))?.plan as PlanName | undefined

export class People {
  #pool: pg.Pool
  constructor(pool: pg.Pool) {
    this.#pool = pool
  }
  async #rows<T>(sql: string, ...args: unknown[]) {
    return (await this.#pool.query(sql, args)).rows as T[]
  }
  person = async (id: string) => (await this.#rows<Person>(PERSON + ' where a.id=$1', id))[0] as Person | undefined
  /** `by`: in that one's transaction. */
  everybody = async (by: Pick<pg.Pool, 'query'> = this.#pool) => (await by.query(PERSON + ' order by a.created_at')).rows as Person[]

  // Invitations.
  /** The code of a new one. It is told once: the table keeps its hash. One for an account that is there already, the owner's,
   *  takes the place of the one before it, until somebody has come in with it. `friend`: the account that brings this person
   *  along (premium.ts). Undefined when the server has no room for one more. */
  async invite({ note, days = 14, role = 'member', account = null, friend = null }: { note: string; days?: number; role?: Person['role']; account?: string | null; friend?: string | null }) {
    if (role !== 'owner' && (await this.everybody()).length + (await this.invites()).length >= PLACES.all) return
    const code = randomBytes(16).toString('base64url')
    const [made] = await this.#rows(
      `insert into people.invites(hash,note,role,account,friend,until) values($1,$2,$3,$4,$6,now()+make_interval(days=>$5))
       on conflict(account) do update set hash=excluded.hash, note=excluded.note, made_at=now(), until=excluded.until, used_by=null, used_at=null
         where not exists(select 1 from people.accounts where id=excluded.account) returning hash`, inviteHash(code), note, role, account, days, friend)
    if (!made) throw Error('The account has its person already: nobody else is invited to it')
    return code
  }
  invites = () => this.#rows<{ hash: string; note: string; friend: string | null; made: Date; until: Date }>('select hash,note,friend,made_at made,until from people.invites where used_by is null and until>now() order by made_at desc')
  withdraw = (hash: string) => this.#rows('delete from people.invites where hash=$1 and used_by is null', hash)
  /** Whether it can still be used. It is only taken when the person comes back from Google or GitHub (take). */
  good = async (code: string) => !!(await this.#rows('select 1 from people.invites where hash=$1 and until>now() and ' + FREE, inviteHash(code)))[0]
  /** Take it for the account `id`, in one step: of two people with one code one gets in. The answer is what the invitation
   *  says of the account. A sign-in that ended half way gives it back after a minute. */
  async take(code: string, id: string) {
    const [row] = await this.#rows<{ account: string | null; role: Person['role'] }>(
      `update people.invites set used_by=coalesce(account,$2::uuid), used_at=now() where hash=$1 and until>now() and ${FREE} returning account, role`, inviteHash(code), id)
    return row && { id: row.account ?? id, role: row.role }
  }

  // What the owner of the server does.
  async block(id: string, yes: boolean) {
    const [row] = await this.#rows("update people.accounts set blocked_at=case when $2 then now() end where id=$1 and role<>'owner' returning id", id, yes)
    if (row && yes) await this.signOut(id)
  }
  endPremium = (id: string) =>
    this.#rows("with later as (delete from people.grants where account=$1 and starts>now()) update people.grants set ends=greatest(now(),starts+interval '1 millisecond') where account=$1 and starts<=now() and (ends is null or ends>now())", id)

  // Sessions and the identities a person signs in with.
  sessions = (id: string) => this.#rows<{ id: string; agent: string | null; created: Date; seen: Date }>('select id,agent,created_at created,updated_at seen from people.sessions where account=$1 and expires_at>now() order by updated_at desc', id)
  signOut = (id: string, session?: string) => this.#rows('delete from people.sessions where account=$1 and ($2::uuid is null or id=$2)', id, session ?? null)
  identities = async (id: string) => (await this.#rows<{ provider: string }>('select provider from people.identities where account=$1 order by provider', id)).map((r) => r.provider)
  /** The last one stays: without it nobody gets in any more. */
  unlink = (id: string, provider: string) => this.#rows('delete from people.identities i where account=$1 and provider=$2 and exists(select 1 from people.identities o where o.account=$1 and o.provider<>$2)', id, provider)
  /** The person is out at once; what they made is erased after this (tidy.ts), and their own row last. */
  async leave(id: string) {
    await this.#rows('update people.accounts set leaving_at=coalesce(leaving_at,now()) where id=$1', id)
    await this.signOut(id)
  }
  forget = (id: string) => this.#rows('delete from people.accounts where id=$1', id)

  /** Of several servers one does it; the answer is undefined on the others. */
  async alone<T>(name: string, work: () => Promise<T>): Promise<T | undefined> {
    const c = await this.#pool.connect()
    try {
      if (!(await c.query('select pg_try_advisory_lock(hashtextextended($1,0)) mine', [name])).rows[0].mine) return
      try {
        return await work()
      } finally {
        await c.query('select pg_advisory_unlock(hashtextextended($1,0))', [name])
      }
    } finally {
      c.release()
    }
  }
}
/** Work of one account that counts first and writes then: one after the other on all servers, or two at once would both see
 *  room for one. */
export async function inTurn<T>(pool: pg.Pool, account: string, work: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await c.query('select 1 from people.accounts where id=$1 for update', [account])
    const out = await work(c)
    await c.query('commit')
    return out
  } catch (e) {
    await c.query('rollback').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}
/** Not used; or used by a sign-in that made no account. */
const FREE = "(used_by is null or used_at<now()-interval '1 minute' and not exists(select 1 from people.accounts where id=used_by))"
