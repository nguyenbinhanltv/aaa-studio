// The programs of an account on a hosted Studio (postgres/005-programs.sql): the keys of its personal API, the programs
// it connected at /mcp, and how often they may call. A person's browser is people.ts; neither opens what the other does.
import { createHash, randomBytes } from 'node:crypto'
import type pg from 'pg'
import { Fault } from './db.ts'
import type { Person } from './people.ts'
import { A_MINUTE, planOf } from './plans.ts'

/** Who calls without a browser, and what the person gave it: which projects, null for all of them, and whether it may edit. */
export interface Program {
  account: string
  name: string
  projects: string[] | null
  edits: boolean
}
type Gift = Pick<Program, 'projects' | 'edits'>
export interface Key {
  id: string
  name: string
  projects: string[] | null
  edits: boolean
  made: Date
  until: Date
  used: Date | null
}
export interface Connected {
  client: string
  name: string | null
  projects: string[] | null
  edits: boolean
  since: Date
  used: Date | null
}
const KEY = 'aaas_'
const sha = (secret: string, as: 'hex' | 'base64url') => createHash('sha256').update(secret).digest(as)
/** The day a call counts for, and how long until the next one begins: by the clock of Vietnam, which knows no summer time. */
const TODAY = "(now() at time zone 'Asia/Ho_Chi_Minh')::date"
const DAY = 24 * 3600, VIETNAM = 7 * 3600
const untilTomorrow = () => DAY - ((Math.floor(Date.now() / 1000) + VIETNAM) % DAY)

/** A refusal that says when it is worth calling again, in seconds. */
export class Later extends Fault {
  readonly after: number
  constructor(code: 'CALLS_USED_UP' | 'TOO_FAST', after: number) {
    super(code)
    this.after = after
  }
}

export class Programs {
  #pool: pg.Pool
  /** The address a token has to be made for (RFC 8707). */
  #resource: string
  constructor(pool: pg.Pool, resource: string) {
    this.#pool = pool
    this.#resource = resource
  }
  async #rows<T>(sql: string, ...args: unknown[]) {
    return (await this.#pool.query(sql, args)).rows as T[]
  }

  // Keys.
  keys = (account: string) => this.#rows<Key>('select id,name,projects,edits,made_at made,until,used_on used from people.keys where account=$1 and until>now() order by made_at', account)
  /** The key itself, told once. */
  async make({ id, plan }: Person, { name, projects, edits, days }: Gift & { name: string; days: number }) {
    const secret = KEY + randomBytes(32).toString('base64url'), most = planOf(plan)?.keys
    const c = await this.#pool.connect()
    try {
      // One after the other: two at once would both see room for one.
      await c.query('begin')
      await c.query('select 1 from people.accounts where id=$1 for update', [id])
      const { rowCount } = await c.query(
        `insert into people.keys(account,name,hash,projects,edits,until) select $1,$2,$3,$4,$5,now()+make_interval(days=>$6)
         where $7::int is null or (select count(*) from people.keys where account=$1 and until>now())<$7`, [id, name, sha(secret, 'hex'), projects, edits, days, most ?? null])
      await c.query('commit')
      if (!rowCount) throw new Fault('PLAN_KEYS')
      return secret
    } catch (e) {
      await c.query('rollback').catch(() => {})
      throw e
    } finally {
      c.release()
    }
  }
  letKey = (account: string, id: string, edits: boolean) => this.#rows('update people.keys set edits=$3 where account=$1 and id=$2', account, id, edits)
  remove = (account: string, id: string) => this.#rows('delete from people.keys where account=$1 and id=$2', account, id)
  async byKey(secret: string): Promise<Program | undefined> {
    if (!secret.startsWith(KEY)) return
    return (await this.#rows<Program>(
      `with k as (select id,account,name,projects,edits,used_on from people.keys where hash=$1 and until>now()),
         seen as (update people.keys set used_on=${TODAY} from k where keys.id=k.id and k.used_on is distinct from ${TODAY})
       select account,name,projects,edits from k`, sha(secret, 'hex')))[0]
  }

  // Programs connected by OAuth. The library writes these rows (signin.ts) and hands the tokens out; here they are looked up.
  connected = (account: string) =>
    this.#rows<Connected>('select k.client_id client,c.name,k.projects,k.edits,k.created_at since,k.used_on used from people.consents k join people.clients c using(client_id) where k.user_id=$1 order by k.created_at', account)
  /** Whether somebody who was signed in ever began to connect it. */
  known = async (client: string) => (await this.#rows('select 1 from people.clients where client_id=$1 and disabled is not true', client)).length > 0
  /** What a program that asks says of itself, and what it was allowed before. */
  asks = async (account: string, client: string) =>
    (await this.#rows<{ name: string | null; projects: string[] | null; edits: boolean | null; known: boolean }>(
      'select c.name,k.projects,k.edits,k.id is not null known from people.clients c left join people.consents k on k.client_id=c.client_id and k.user_id=$2 where c.client_id=$1 and c.disabled is not true', client, account))[0]
  /** What a person chose on the page where they allowed it; the consent itself is the library's, and for no project until this. */
  give = (account: string, client: string, { projects, edits }: Gift) => this.#rows('update people.consents set projects=$3,edits=$4 where user_id=$1 and client_id=$2', account, client, projects, edits)
  letProgram = (account: string, client: string, edits: boolean) => this.#rows('update people.consents set edits=$3 where user_id=$1 and client_id=$2', account, client, edits)
  /** Its tokens end at once. A code that is on its way opens nothing either: a token counts only with the consent. One that it
   *  still brought goes when the program is allowed again (programDoors), or in the night. */
  disconnect = (account: string, client: string) =>
    this.#rows(
      `with a as (delete from people.access_tokens where user_id=$1 and client_id=$2), r as (delete from people.refresh_tokens where user_id=$1 and client_id=$2)
       delete from people.consents where user_id=$1 and client_id=$2`, account, client)
  async byToken(token: string): Promise<Program | undefined> {
    return (await this.#rows<Program>(
      `with t as (
         select k.id,k.user_id account,coalesce(c.name,c.client_id) as name,k.projects,k.edits,k.used_on from people.access_tokens a
         join people.consents k on k.user_id=a.user_id and k.client_id=a.client_id join people.clients c on c.client_id=a.client_id
         where a.token=$1 and a.expires_at>now() and a.revoked is null and a.resources @> to_jsonb($2::text) and a.scopes @> '"projects"' and c.disabled is not true),
         seen as (update people.consents set used_on=${TODAY} from t where consents.id=t.id and t.used_on is distinct from ${TODAY})
       select account,name,projects,edits from t`, sha(token, 'base64url'), this.#resource))[0]
  }

  // How often they call.
  #minute = { at: 0, calls: new Map<string, number>() }
  /** Refuse whoever calls too often, for a minute; `n`: how many calls came in one request. Counted by each server for itself. */
  hurry(id: string, n = 1) {
    const seconds = Date.now() / 1000, minute = Math.floor(seconds / 60)
    if (this.#minute.at !== minute) this.#minute = { at: minute, calls: new Map() }
    const all = (this.#minute.calls.get(id) ?? 0) + n
    this.#minute.calls.set(id, all)
    if (all > A_MINUTE) throw new Later('TOO_FAST', Math.ceil((minute + 1) * 60 - seconds))
  }
  /** Count one call of the account for this day, or refuse it. The database counts, for every server. */
  async count({ id, plan }: Pick<Person, 'id' | 'plan'>) {
    const [row] = await this.#rows(
      `insert into people.calls as c values($1,${TODAY},1) on conflict(account,day) do update set n=c.n+1 where $2::int is null or c.n<$2 returning n`, id, planOf(plan)?.calls ?? null)
    if (!row) throw new Later('CALLS_USED_UP', untilTomorrow())
  }
  calls = async (account: string) => (await this.#rows<{ n: number }>(`select n from people.calls where account=$1 and day=${TODAY}`, account))[0]?.n ?? 0

  /** The encrypted answers of renewals, once nobody may ask for them again. */
  forget = () => this.#rows('update people.refresh_tokens set rotation_replay_response=null where rotation_replay_response is not null and rotation_replay_expires_at<now()')
  /** What nobody needs any more: a night's work. A program that asked and was never allowed is forgotten after a day. */
  async tidy() {
    await this.forget()
    for (const sql of [
      `delete from people.calls where day<${TODAY}-31`,
      'delete from people.keys where until<now()',
      'delete from people.access_tokens where expires_at<now()',
      'delete from people.refresh_tokens where expires_at<now()',
      ...['access_tokens', 'refresh_tokens'].map((t) => `delete from people.${t} t where not exists(select 1 from people.consents k where k.user_id=t.user_id and k.client_id=t.client_id) and t.created_at<now()-interval '1 day'`),
      'delete from people.assertions where expires_at<now()',
      'delete from people.verifications where expires_at<now()',
      "delete from people.clients c where updated_at<now()-interval '1 day' and not exists(select 1 from people.consents k where k.client_id=c.client_id)",
    ]) await this.#rows(sql)
  }
}
