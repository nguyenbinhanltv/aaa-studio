// The projects on their way to an account of a hosted Studio (postgres/010-deliveries.sql, docs/planning/project-online.md):
// who opened a delivery, how it stands, and what the person said. What comes, and how it is put in place, is delivery.ts.
//
//   open      a program the person connected asked for it, and has the ticket
//   listed    the list of what comes is here, for the person to read
//   agreed    they said yes to that list, on this site, signed in. Only now files are taken, for a day
//   done      the project is made
//   ended     they said no or stopped it, a new one took its place, its time ran out, or what came can never be put in place
//
// The yes is the person's only here. A question an agent's program asks can be answered by a hook of that program, without
// anybody seeing it (tried in Claude Code 2.1.332), so the ticket has no way to say that they agreed.
import { createHash, randomBytes } from 'node:crypto'
import type pg from 'pg'
import type { Account } from './account.ts'
import type { Contents } from './delivery.ts'
import { ensure, Fault, fingerprint, nameOf, type Tx } from './db.ts'
import { inTurn, planFor, type Person } from './people.ts'
import type { Program } from './programs.ts'
import { newProjectId } from './projects.ts'

export type State = 'open' | 'listed' | 'agreed' | 'done' | 'ended'
export interface Delivery {
  id: string
  account: string
  /** The program, by the name it has for the person, and the address it comes from. */
  program: string
  client: string | null
  /** The id the project has here, or will have. */
  project: string
  name: string
  state: State
  list: Contents | null
  /** The fingerprint of the list, which the person's yes names. */
  listed: string | null
  /** The SHA-256 of the word with which a browser came from the computer that sends, signed in to this account (seen). */
  computer: string | null
  revision: number | null
  made: Date
  until: Date
}
const TICKET = 'aaat_'
const sha = (secret: string) => createHash('sha256').update(secret).digest('hex')
const LIVE = "('open','listed','agreed')"
/** Until the person has said yes it ends an hour after the last list, and a day after it began. */
const LONGER = "least(now()+interval '1 hour',made_at+interval '1 day')"
/** One that was stopped still tells its ticket so for an hour; then the night may take it away. */
const STOPPED = "least(until,now()+interval '1 hour')"
const ROWS = `select d.id,d.account,d.program,c.client_id client,d.project,d.name,case when d.state in ${LIVE} and (d.until<=now() or d.consent is null) then 'ended' else d.state end state,
    d.list,d.list_hash listed,d.computer,d.revision::float8 revision,d.made_at made,d.until
  from people.deliveries d left join people.consents k on k.id=d.consent left join people.clients c on c.client_id=k.client_id`

/** Why a program may not bring a project: it only looks, was given some projects, or the account has no Premium. */
export function mayBring(program: Pick<Program, 'edits' | 'projects'>, plan: Person['plan']) {
  if (!program.edits) throw new Fault('PROGRAM_LOOKS')
  if (plan === 'free') throw new Fault('PLAN_EDITS')
  if (program.projects) throw new Fault('ALL_PROJECTS')
}

export class Deliveries {
  #pool: pg.Pool
  constructor(pool: pg.Pool) {
    this.#pool = pool
  }
  async #rows<T = Delivery>(sql: string, ...args: unknown[]) {
    return (await this.#pool.query(sql, args)).rows as T[]
  }
  /** A new one, and its ticket, told once. The program's own one before it ends, unless the person has said yes to it: that
   *  one, and another program's, are not disturbed. */
  async open(account: string, { name: program, consent }: Pick<Program, 'name' | 'consent'>, name: string) {
    ensure(consent, 'FORBIDDEN')
    const ticket = TICKET + randomBytes(32).toString('base64url')
    const id = await inTurn(this.#pool, account, async (c) => {
      await c.query(`update people.deliveries set state='ended',list=null,until=${STOPPED} where account=$1 and state in ${LIVE} and (until<=now() or consent is null or (consent=$2 and state<>'agreed'))`, [account, consent])
      ensure(!(await c.query(`select 1 from people.deliveries where account=$1 and state in ${LIVE}`, [account])).rowCount, 'DELIVERY_OPEN')
      const { rows } = await c.query("insert into people.deliveries(account,consent,program,project,name,hash,until) values($1,$2,$3,$4,$5,$6,now()+interval '1 hour') returning id", [account, consent, program, newProjectId(), name, sha(ticket)])
      return rows[0].id as string
    })
    return { ticket, delivery: (await this.of(account, id))! }
  }
  /** What a ticket opens, while the program that has it is connected and may still bring a project. */
  async byTicket(id: string, ticket: string): Promise<(Delivery & Pick<Program, 'edits' | 'projects'>) | undefined> {
    if (!ticket.startsWith(TICKET)) return
    return (await this.#rows<Delivery & Pick<Program, 'edits' | 'projects'>>(ROWS.replace('select ', 'select k.edits,k.projects,') + ' where d.id=$1 and d.hash=$2 and k.id is not null and d.until>now()', id, sha(ticket)))[0]
  }
  /** The list of what comes; another one takes its place until the person has said yes. */
  async list(id: string, list: Contents) {
    const listed = fingerprint(list)
    const [row] = await this.#rows(`update people.deliveries set list=$2,list_hash=$3,state='listed',until=${LONGER} where id=$1 and state in ('open','listed') and until>now() returning id`, id, JSON.stringify(list), listed)
    if (row) return
    const [now] = await this.#rows(ROWS + ' where d.id=$1', id)
    ensure(now && now.state !== 'ended', 'DELIVERY_OVER')
    ensure(now.listed === listed, 'DELIVERY_AGREED')
  }
  /** What came can never be put in place. Another try with the same list would end the same way, and while this one lives the
   *  account can begin no other. */
  fail = (id: string) => this.#rows(`update people.deliveries set state='ended',list=null,until=${STOPPED} where id=$1 and state in ${LIVE}`, id)

  // The person's side.
  of = async (account: string, id: string) => (await this.#rows(ROWS + ' where d.account=$1 and d.id=$2', account, id))[0] as Delivery | undefined
  /** The one that is under way. */
  now = async (account: string) => (await this.#rows(ROWS + ` where d.account=$1 and d.state in ${LIVE} and d.until>now() and d.consent is not null`, account))[0] as Delivery | undefined
  /** They opened its page with a word from the computer that sends. Written only on their own, while it is under way: so that
   *  computer finds its word at the door when its user is signed in to the account the ticket is for, and never otherwise. */
  seen = (account: string, id: string, word: string) => this.#rows(`update people.deliveries set computer=$3 where account=$1 and id=$2 and state in ${LIVE} and until>now() and consent is not null`, account, id, sha(word))
  /** Yes to the list they saw, by its fingerprint; false when there is another by now, or it is over. The computer that sends
   *  has a day from then on, and may sleep in between. */
  async agree(account: string, id: string, listed: string) {
    return (await this.#rows(`update people.deliveries set state='agreed',until=now()+interval '1 day' where account=$1 and id=$2 and state='listed' and list_hash=$3 and until>now() and consent is not null returning id`, account, id, listed)).length > 0
  }
  stop = (account: string, id: string) => this.#rows(`update people.deliveries set state='ended',list=null,until=${STOPPED} where account=$1 and id=$2 and state in ${LIVE}`, account, id)
  /** For the file of everything an account has. */
  all = (account: string) => this.#rows<{ program: string; name: string; state: State; made: Date }>(ROWS + ' where d.account=$1 order by d.made_at', account).then((rows) => rows.map(({ program, name, state, made }) => ({ program, name, state, made })))

  // The night's work.
  /** Those that came to nothing, once nothing of them can be on its way any more. No project has their files, so nothing else
   *  would find them. They are taken away as any other file is, so that a database that was brought back to a moment before
   *  the end of one loses nothing for good; then the row goes, which is all that knows of them. */
  async sweep(account: string, { store }: Pick<Account, 'store'>) {
    const over = await this.#rows<{ id: string; project: string }>("select id,project from people.deliveries where account=$1 and state<>'done' and until<now()-interval '1 hour'", account)
    for (const { id, project } of over) {
      if (await store.get('select 1 from projects where id=?', project)) {
        console.error(`delivery ${id} was not done, and its project is there: left as it is`)
        continue
      }
      for (const f of await store.files.list(nameOf(project))) await store.files.remove(f.name)
      await this.#rows("delete from people.deliveries where id=$1 and state<>'done'", id)
    }
    return over.length
  }
  /** What was on the list of one that is done is of no use after a month. */
  tidy = () => this.#rows("update people.deliveries set list=null where state='done' and done_at<now()-interval '30 days' and list is not null")
}

/** The end of a delivery, in the transaction that makes the project (delivery.ts, putInPlace): everything that allowed it is
 *  asked once more, and nothing can change before the project is there. `name`: the one the project gets. */
export const endOf = ({ id, account, name }: Pick<Delivery, 'id' | 'account' | 'name'>) => ({
  async before(t: Tx) {
    const d = await t.get(
      `select d.state,d.revision,k.edits,k.projects from people.deliveries d join people.accounts a on a.id=d.account join people.consents k on k.id=d.consent
       where d.id=? and d.account=? and d.until>now() and a.blocked_at is null and a.leaving_at is null for update of d`, id, account)
    ensure(d && d.state !== 'ended', 'DELIVERY_OVER')
    if (d.state === 'done') return Number(d.revision)
    ensure(d.state === 'agreed', 'DELIVERY_WAITS')
    mayBring(d as Pick<Program, 'edits' | 'projects'>, (await planFor(t, account)) ?? 'free')
  },
  async after(t: Tx, revision: number) {
    ensure((await t.run("update people.deliveries set state='done',revision=?,name=?,done_at=now(),until=now()+interval '1 day' where id=? and state='agreed'", revision, name, id)) === 1, 'DELIVERY_OVER')
  },
})
