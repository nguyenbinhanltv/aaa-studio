// Premium that is paid for (docs/planning/hosted-accounts.md, H10): an order, the transfers that came for it, and what they
// give. Money is moved by the bank and told by payOS (payos.ts); this server never moves any.
//
//   When Premium begins   when the transfers of an order reach its price, by a message payOS signed or by its signed answer
//                         to a question. Never by what a browser says when it comes back from paying.
//   Twice                 a transfer counts once, by the bank's number for it, however often it is told; an order gives once.
//   Too little, too much, no place, no account any more    is kept and shown to the owner, who gives it back or lets
//                         Premium begin. payOS cannot give money back: the owner does it in the app of their bank, and says so here.
//   Too late              what comes after an order's end counts as if it had come before.
//
// payOS does not say whether it repeats a message nobody heard. So it is asked as well: when the person looks, and at night.
import type pg from 'pg'
import type { Payos, Transfer } from './payos.ts'
import { ORDER, PRICE } from './plans.ts'
import { codeHash, type No, type Premium } from './premium.ts'

export interface Order {
  number: number
  account: string | null
  months: number
  price: number
  /** What came for it, and what of that was given back. */
  got: number
  returned: number
  /** Of what came, what gave nothing: all of it, or what is above the price. */
  extra: number
  state: 'open' | 'paid' | 'closed'
  made: Date
  until: Date
  paid: Date | null
  link: string | null
  code: string | null
  /** The bank's numbers. */
  references: string[]
}
const ORDERS = `select o.number::float8 number, o.account, o.months, o.price, o.returned, o.state, o.made_at made, o.until, o.paid_at paid, o.link, o.code,
    coalesce(t.got,0)::int got, greatest(0,coalesce(t.got,0)-o.returned-case when o.state='paid' then o.price else 0 end)::int extra, coalesce(t.refs,'{}') "references"
  from people.orders o left join lateral (select sum(amount) got, array_agg(reference order by at) refs from people.transfers where number=o.number) t on true`
/** No code takes this off for that account: used up, over, or used by it before. Who is paying with it right now has a use of it. */
const PERCENT = `select percent from people.codes c where hash=$1 and percent is not null and until>now()
  and used+(select count(*) from people.orders o where o.code=c.hash and o.state='open' and o.until>now() and o.account<>$2)<uses
  and not exists(select 1 from people.had where account=$2 and what='code:'||c.hash)`

export class Orders {
  #pool: pg.Pool
  #premium: Premium
  #payos: Payos
  #origin: string
  #asked = new Map<number, number>()
  constructor(pool: pg.Pool, premium: Premium, payos: Payos, origin: string) {
    this.#pool = pool
    this.#premium = premium
    this.#payos = payos
    this.#origin = origin
  }
  async #rows(where: string, ...args: unknown[]) {
    return (await this.#pool.query(`${ORDERS} ${where}`, args)).rows as Order[]
  }
  /** `by`: in that one's transaction. */
  one = async (number: number, by: Pick<pg.Pool, 'query'> = this.#pool) => (await by.query(`${ORDERS} where o.number=$1`, [number])).rows[0] as Order | undefined
  /** Of one account: what is open, what gave Premium, and what brought money. */
  of = (account: string) => this.#rows("where account=$1 and (state<>'closed' or t.got>0) order by o.made_at desc limit 30", account)
  /** For the owner: what waits for them, then the last that were paid. */
  async all() {
    const rows = await this.#rows("where o.returned<coalesce(t.got,0) order by o.made_at desc limit 200")
    return { waiting: rows.filter((o) => o.extra), paid: rows.filter((o) => o.state === 'paid' && !o.extra).slice(0, 20) }
  }

  /** What a code takes off the price for this account, in percent. */
  percent = async (account: string, code: string): Promise<number | undefined> => (await this.#pool.query(PERCENT, [codeHash(code), account])).rows[0]?.percent
  /** Where to pay for so many months. An account has one order at a time: the same once more leads to the same page, another
   *  takes its place. 'again': payOS did not answer, or this was asked too often. */
  async buy(account: string, months: number, code?: string): Promise<{ to: string } | { no: No | 'again' }> {
    const hash = code ? codeHash(code) : null, [open] = await this.#rows("where account=$1 and state='open'", account)
    if (open?.link && open.months === months && open.code === hash && +open.until > Date.now() + 5 * 60000 && !open.got) return { to: open.link }
    if (open) {
      const now = await this.cancel(open.number)
      if (now?.state === 'open') return { no: 'again' }
      if (now?.state === 'paid') return { to: '/account?order=' + open.number }
    }
    const large = await this.#premium.large()
    const made = await this.#premium.alone(async (c): Promise<No | 'again' | { number: number; price: number; until: Date }> => {
      const room = await this.#premium.room(c, large, account)
      if (room.no_end || room.full) return room.no_end ? 'no_end' : 'full'
      const percent = hash ? (await c.query(PERCENT, [hash, account])).rows[0]?.percent : 0
      if (percent === undefined) return 'bad_code'
      if ((await c.query("select 1 from people.orders where account=$1 and made_at>now()-interval '1 day'", [account])).rowCount! >= ORDER.day) return 'again'
      // Its number is the time, so that a database brought back from a copy never uses one again that payOS knows.
      const { rows } = await c.query(
        `insert into people.orders(number,account,months,price,code,until) select greatest($1,max(number)+1),$2,$3,$4,$5,now()+make_interval(mins=>$6) from people.orders
         on conflict do nothing returning number::float8 number, price, until`, [Date.now(), account, months, Math.round((PRICE[months] * (100 - percent)) / 100), hash, ORDER.minutes])
      return rows[0] ?? 'again' // made by another click just now
    })
    if (typeof made === 'string') return { no: made }
    try {
      const link = await this.#payos.make(made.number, made.price, `${this.#origin}/account?order=${made.number}`, made.until)
      await this.#pool.query('update people.orders set link=$2 where number=$1', [made.number, link])
      return { to: link }
    } catch (e) {
      console.error('studio-host: no page for a payment:', e)
      await this.#told(made.number, [], true) // nobody was told where to pay it
      return { no: 'again' }
    }
  }

  /** What came for an order. `over`: its page takes nothing any more. */
  async #told(number: number, transfers: Transfer[], over = false) {
    const large = await this.#premium.large()
    await this.#premium.alone(async (c) => {
      if (!(await this.one(number, c))) return transfers.length && number > 1e12 ? console.error(`studio-host: payOS tells of a payment for order ${number}, which is not in the store. Look at it in payOS.`) : undefined
      for (const { reference, amount } of transfers) await c.query('insert into people.transfers(number,reference,amount) values($1,$2,$3) on conflict do nothing', [number, reference, amount])
      const o = (await this.one(number, c))!
      if (o.state !== 'paid' && !o.returned && o.got >= o.price) {
        const why = o.account ? await this.#begin(c, large, o) : 'no account any more'
        if (!why) return
        console.error(`studio-host: order ${number} is paid and Premium did not begin: ${why}. The owner's page shows it.`)
        over = true
      }
      if (over) await c.query("update people.orders set state='closed' where number=$1 and state='open'", [number])
    })
  }
  async #begin(c: pg.PoolClient, large: string[], o: Order) {
    const why = await this.#premium.put(c, large, o.account!, { source: 'payment', months: o.months, order: o.number })
    if (why) return why
    await c.query("update people.orders set state='paid', paid_at=now() where number=$1", [o.number])
    if (!o.code) return
    await c.query('update people.codes set used=least(used+1,uses) where hash=$1', [o.code])
    await c.query("insert into people.had(account,what) values($1,'code:'||$2) on conflict do nothing", [o.account, o.code])
  }

  /** A message somebody sent to this server. False: it is not from payOS, and nothing happened. */
  async message(text: string) {
    const it = this.#payos.message(text)
    if (it?.transfer) await this.#told(it.number, [it.transfer])
    return !!it
  }
  /** Ask payOS. `over`: its time here is past as well. */
  async #ask(number: number, over = false) {
    const it = await this.#payos.look(number)
    await this.#told(number, it.transfers, it.over || over)
    const now = await this.one(number)
    if (now && now.got !== it.paid) console.error(`studio-host: order ${number}: payOS says ${it.paid} VND came, its messages say ${now.got}. Look at it in payOS.`)
    return now
  }
  /** The account's open order, after asking payOS; not more often than every few seconds. */
  async look(account: string) {
    const [open] = await this.#rows("where account=$1 and state='open' and link is not null", account)
    if (!open || (this.#asked.get(open.number) ?? 0) > Date.now() - 10000) return
    if (this.#asked.size > 1000) this.#asked.clear()
    this.#asked.set(open.number, Date.now())
    await this.#ask(open.number).catch((e) => console.error('studio-host: payOS was asked for an order:', e))
  }
  /** Nobody pays it any more. The answer is the order as it is then: it may have been paid meanwhile, and it stays open when
   *  payOS does not answer. */
  async cancel(number: number) {
    const o = await this.one(number)
    if (o?.state !== 'open') return o
    if (!o.link) await this.#told(number, [], true)
    else
      try {
        const it = await this.#payos.cancel(number)
        await this.#told(number, it.transfers, it.over)
      } catch {
        await this.#ask(number).catch((e) => console.error('studio-host: an order could not be cancelled:', e)) // payOS cancels none that is paid
      }
    return this.one(number)
  }

  /** The owner lets Premium begin for what came, whatever it was. */
  async begin(number: number): Promise<No | undefined> {
    const large = await this.#premium.large()
    return this.#premium.alone(async (c) => {
      const o = await this.one(number, c)
      return o && o.state !== 'paid' && o.account && o.extra ? this.#begin(c, large, o) : undefined
    })
  }
  /** The owner has given back what gave nothing, or, `all`, everything: then the Premium of this order ends, and what was
   *  to begin after it moves up. */
  async back(number: number, all = false) {
    await this.#premium.alone(async (c) => {
      const o = await this.one(number, c)
      if (!o) return
      if (!all) return void (await c.query('update people.orders set returned=returned+$2 where number=$1', [number, o.extra]))
      await c.query("update people.orders set returned=$2, state='closed' where number=$1", [number, o.got])
      await c.query(
        `with it as (select id, account, starts, ends, greatest(now(),starts) cut from people.grants where paid=$1 and ends>now()),
           later as (update people.grants g set starts=g.starts-(it.ends-it.cut), ends=g.ends-(it.ends-it.cut) from it where g.account=it.account and g.starts>=it.ends and g.id<>it.id),
           gone as (delete from people.grants g using it where g.id=it.id and it.starts>=now())
         update people.grants g set ends=now() from it where g.id=it.id and it.starts<now()`, [number])
    })
  }

  /** At night: what payOS knows of the orders of the last days that gave nothing. One that brought nothing is forgotten
   *  after a month. The answer: how many began now. */
  async night() {
    const open = await this.#rows("where o.state<>'paid' and o.returned=0 and o.made_at>now()-interval '4 days'")
    let began = 0
    for (const o of open)
      try {
        const over = +o.until < Date.now() - 15 * 60000
        if (o.link) began += +((await this.#ask(o.number, over))?.state === 'paid')
        else if (over) await this.#told(o.number, [], true)
      } catch (e) {
        console.error('studio-host: payOS was asked for an order:', e)
      }
    await this.#pool.query("update people.orders set state='closed' where state='open' and made_at<now()-interval '4 days'")
    await this.#pool.query("delete from people.orders o where state='closed' and made_at<now()-interval '30 days' and not exists(select 1 from people.transfers where number=o.number)")
    return began
  }
}
