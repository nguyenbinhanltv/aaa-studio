// Premium, however an account comes to it: a trial, a code, a friend who came along, a gift of the owner's, a payment
// (orders.ts). All of them end in the same row (people.grants), what costs nothing is had once, and none is given for which
// the server has no room (plans.ts, PLACES).
import { createHash, randomInt } from 'node:crypto'
import type pg from 'pg'
import type { Account } from './account.ts'
import { STATE } from './registry.ts'
import type { People } from './people.ts'
import { graced, isLarge, PLACES, REFERRAL, TRIAL } from './plans.ts'
import { useOf } from './usage.ts'

/** Why not: had before, no room now (nothing is used up), no such code any more, or Premium that has no end already.
 *  'price': the code gives no months, it lowers the price. */
export type No = 'had' | 'full' | 'bad_code' | 'no_end' | 'price'
export interface CodeRow {
  hash: string
  note: string
  months: number | null
  percent: number | null
  uses: number
  used: number
  until: Date
}
interface Give {
  source: 'gift' | 'trial' | 'code' | 'referral' | 'payment'
  /** Without a length it has no end. */
  days?: number
  months?: number
  /** Had once under this name. */
  once?: string
  /** Uses up one use of it. */
  code?: string
  /** The order it is for. */
  order?: number
}
// Without the four that are read as another: I and 1, O and 0.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const codeHash = (code: string) => createHash('sha256').update(code.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex')

export class Premium {
  #pool: pg.Pool
  #people: People
  #home: (id: string) => Account
  constructor(pool: pg.Pool, people: People, home: (id: string) => Account) {
    this.#pool = pool
    this.#people = people
    this.#home = home
  }
  /** The accounts that take a large place on the server. */
  async large() {
    const out: string[] = []
    for (const p of await this.#people.everybody()) if (isLarge(p.plan, p.plan === 'free' ? (await useOf(this.#home(p.id).store)).bytes : 0)) out.push(p.id)
    return out
  }
  /** One at a time on all servers, so that the last place is given once. */
  async alone<T>(work: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await this.#pool.connect()
    try {
      // Before the transaction: its now() is the moment it began, and what was given while it waited would seem to begin later.
      await c.query("select pg_advisory_lock(hashtextextended('premium',0))")
      await c.query('begin')
      const done = await work(c)
      await c.query('commit')
      return done
    } catch (e) {
      await c.query('rollback').catch(() => {})
      throw e
    } finally {
      await c.query("select pg_advisory_unlock(hashtextextended('premium',0))").then(() => c.release(), (e) => c.release(e)) // a line that broke lets go of it
    }
  }
  /** Whether an account can have more of it, in alone()'s transaction. `large`: large() from before it. Who is about to pay
   *  has a place already, for as long as their order can be paid and a little longer. */
  async room(c: pg.PoolClient, large: string[], id: string) {
    const all = await this.#people.everybody(c), me = all.find((p) => p.id === id)
    const paying = (await c.query("select account from people.orders where state='open' and until>now()-interval '15 minutes'")).rows.map((r) => r.account)
    const taken = all.filter((p) => isLarge(p.plan, 0) || large.includes(p.id) || paying.includes(p.id))
    return { no_end: !me || me.role === 'owner' || (me.plan === 'premium' && !me.until), full: !taken.includes(me!) && taken.length >= PLACES.large }
  }
  /** In alone()'s transaction; a no leaves nothing behind. */
  async put(c: pg.PoolClient, large: string[], id: string, { source, days, months, once, code, order }: Give): Promise<No | undefined> {
    await c.query('savepoint before')
    const no = async (why: No) => (await c.query('rollback to before'), why), room = await this.room(c, large, id)
    if (room.no_end) return no('no_end')
    if (once && !(await c.query('insert into people.had(account,what) values($1,$2) on conflict do nothing', [id, once])).rowCount) return no('had')
    if (room.full) return no('full')
    if (code && !(await c.query('update people.codes set used=used+1 where hash=$1 and used<uses and until>now()', [code])).rowCount) return no('bad_code')
    await c.query(
      `insert into people.grants(account,source,paid,starts,ends) select $1,$2,$5,s,case when $3::int is not null or $4::int is not null then s+make_interval(days=>coalesce($3,0),months=>coalesce($4,0)) end
       from (select greatest(now(),max(ends)) s from people.grants where account=$1) x`, [id, source, days ?? null, months ?? null, order ?? null])
  }
  async #give(id: string, give: Give) {
    const large = await this.large()
    return this.alone((c) => this.put(c, large, id, give))
  }

  /** The owner's: for so many months from today on, or from the end of what is running; without a number it has no end. */
  gift = (id: string, months?: number) => this.#give(id, { source: 'gift', months })
  trial = (id: string) => this.#give(id, { source: 'trial', days: TRIAL, once: 'trial' })
  /** What the account had of the things that are had once. */
  had = async (id: string) => (await this.#pool.query('select what from people.had where account=$1', [id])).rows.map((r) => String(r.what))

  // Codes.
  /** The code of a new one. It is told once: the table keeps its hash. */
  async code({ note, months, percent, uses, days }: { note: string; months?: number; percent?: number; uses: number; days: number }) {
    const code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('').replace(/.{4}(?=.)/g, '$&-')
    await this.#pool.query('insert into people.codes(hash,note,months,percent,uses,until) values($1,$2,$3,$4,$5,now()+make_interval(days=>$6))', [codeHash(code), note, months ?? null, percent ?? null, uses, days])
    return code
  }
  codes = async () => (await this.#pool.query('select hash,note,months,percent,uses,used,until from people.codes where used<uses and until>now() order by made_at desc')).rows as CodeRow[]
  /** Nobody else can use it. Who has used it keeps what they got. */
  withdraw = async (hash: string) => void (await this.#pool.query('update people.codes set until=now() where hash=$1 and until>now()', [hash]))
  async use(id: string, code: string): Promise<No | undefined> {
    const hash = codeHash(code), [row] = (await this.#pool.query('select months from people.codes where hash=$1', [hash])).rows
    return !row ? 'bad_code' : !row.months ? 'price' : this.#give(id, { source: 'code', months: row.months, once: 'code:' + hash, code: hash })
  }

  // Friends.
  /** Whether somebody brought this account along, and its month for that is still to come. */
  brought = async (id: string) => !!(await this.#pool.query("select 1 from people.invites where used_by=$1 and friend is not null and not exists(select 1 from people.had where account=$1 and what='referral')", [id])).rowCount
  /** A month for both, once the one who came has saved a project of their own. Asked every night, and when they open their
   *  account page; without room now it is given on a later night. `id`: only for this one. */
  async friends(id?: string) {
    const { rows } = await this.#pool.query<{ came: string; friend: string }>(
      `select i.used_by came, i.friend from people.invites i join people.accounts a on a.id=i.used_by where i.friend is not null and ($1::uuid is null or a.id=$1)
         and not (exists(select 1 from people.had where account=a.id and what='referral') and exists(select 1 from people.had where account=i.friend and what='referral:'||a.id))`, [id ?? null])
    let given = 0
    for (const { came, friend } of rows) {
      if (!(await this.#home(came).store.get('select 1 from editor_projects e join asset_versions v on v.project=e.project and v.asset=? limit 1', STATE))) continue
      for (const [who, once] of [[came, 'referral'], [friend, 'referral:' + came]] as const) {
        const had = (await this.had(who)).filter((w) => w.startsWith('referral'))
        if (!had.includes(once) && had.length < REFERRAL.most && !(await this.#give(who, { source: 'referral', months: REFERRAL.months, once }))) given++
      }
    }
    return given
  }

  grants = async (id: string) => (await this.#pool.query('select source,starts,ends from people.grants where account=$1 order by starts', [id])).rows as { source: Give['source']; starts: Date; ends: Date | null }[]
  /** When the account had Premium, its days of grace too: what was saved or deleted then keeps Premium's time (tidy.ts). */
  async was(id: string) {
    const grants = await this.grants(id)
    return (at: number) => grants.some((g) => at >= +g.starts && (!g.ends || at < +graced(g.ends)))
  }
}
