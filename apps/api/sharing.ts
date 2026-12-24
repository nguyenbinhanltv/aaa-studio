// Whom a person of a hosted Studio lets into a project of theirs (postgres/008-sharing.sql): whoever has a link looks at it,
// and people with an account here edit it too. What each of them then finds is shared.ts.
import { createHash, randomBytes } from 'node:crypto'
import type pg from 'pg'
import { Fault } from './db.ts'
import { inTurn, type Person } from './people.ts'
import { planOf } from './plans.ts'

export interface Link {
  id: string
  project: string
  note: string
  /** The models marked "Only here" too. */
  everyModel: boolean
  until: Date
  used: Date | null
}
/** Somebody who edits with the owner, or who is invited to and has not come yet. */
export interface Member {
  id: string
  project: string
  note: string
  /** The name of their account; null for an invitation. */
  name: string | null
  until: Date
}
/** One project of somebody else that is open to the one who asks. */
export interface Open {
  /** Of the link or of the membership. */
  id: string
  account: string
  project: string
  everyModel: boolean
}
const sha = (code: string) => createHash('sha256').update(code).digest('hex')
const code = () => randomBytes(16).toString('base64url')
const TODAY = "(now() at time zone 'Asia/Ho_Chi_Minh')::date"
/** The one who shares is here, and may come in. */
const THERE = 'join people.accounts a on a.id=s.account and a.blocked_at is null and a.leaving_at is null'
const OPEN = 'select s.id,s.account,s.project,s.every_model "everyModel" from people.links s ' + THERE

export class Sharing {
  #pool: pg.Pool
  constructor(pool: pg.Pool) {
    this.#pool = pool
  }
  async #rows<T>(sql: string, ...args: unknown[]) {
    return (await this.#pool.query(sql, args)).rows as T[]
  }

  // Links to look.
  links = (account: string) => this.#rows<Link>('select id,project,note,every_model "everyModel",until,used_on used from people.links where account=$1 and until>now() order by made_at', account)
  /** The code of a new one, told once. */
  async link({ id, plan }: Person, { project, note, everyModel, days }: Pick<Link, 'project' | 'note' | 'everyModel'> & { days: number }) {
    const word = code(), most = planOf(plan)?.links
    const made = await inTurn(this.#pool, id, (c) =>
      c.query(
        `insert into people.links(account,project,note,every_model,hash,until) select $1,$2,$3,$4,$5,now()+make_interval(days=>$6)
         where $7::int is null or (select count(*) from people.links where account=$1 and until>now())<$7`, [id, project, note, everyModel, sha(word), days, most ?? null]))
    if (!made.rowCount) throw new Fault('PLAN_LINKS')
    return word
  }
  unlink = (account: string, id: string) => this.#rows('delete from people.links where account=$1 and id=$2', account, id)
  /** What these codes open. */
  opened = (codes: string[]) => this.#rows<Open>(OPEN + ' where s.hash=any($1) and s.until>now()', codes.map(sha))
  /** Somebody came with it today. */
  used = (id: string) => this.#rows(`update people.links set used_on=${TODAY} where id=$1 and used_on is distinct from ${TODAY}`, id)

  // People who edit too.
  members = (account: string) =>
    this.#rows<Member>('select m.id,m.project,m.note,p.name,m.until from people.members m left join people.accounts p on p.id=m.person where m.account=$1 and (m.person is not null or m.until>now()) order by m.made_at', account)
  /** The code of an invitation to one project, for one person, for 14 days. */
  async invite({ id, plan }: Person, { project, note }: Pick<Member, 'project' | 'note'>) {
    const word = code(), most = planOf(plan)?.members
    const made = await inTurn(this.#pool, id, (c) =>
      c.query(
        `insert into people.members(account,project,note,hash,until) select $1,$2,$3,$4,now()+interval '14 days'
         where $5::int is null or (select count(*) from people.members where account=$1 and project=$2 and (person is not null or until>now()))<$5`, [id, project, note, sha(word), most ?? null]))
    if (!made.rowCount) throw new Fault('PLAN_MEMBERS')
    return word
  }
  remove = (account: string, id: string) => this.#rows('delete from people.members where account=$1 and id=$2', account, id)
  invited = async (word: string) =>
    (await this.#rows<{ account: string; project: string; owner: string }>(`select s.account,s.project,a.name owner from people.members s ${THERE} where s.hash=$1 and s.until>now()`, sha(word)))[0]
  /** Come in with an invitation; the project, or undefined when it is over, their own, or one they are in already. Of two
   *  people with one code one gets in. */
  async join(word: string, person: string) {
    const [row] = await this.#rows<{ project: string }>(
      `update people.members m set person=$2, hash=null, joined_at=now() where hash=$1 and until>now() and account<>$2
         and not exists(select 1 from people.members o where o.account=m.account and o.project=m.project and o.person=$2) returning project`, sha(word), person)
    return row?.project
  }
  leave = (person: string, id: string) => this.#rows('delete from people.members where person=$1 and id=$2', person, id)
  /** The projects of others that this person edits; or one of them. */
  joined = (person: string, project?: string) =>
    this.#rows<Open>(`select s.id,s.account,s.project,true "everyModel" from people.members s ${THERE} where s.person=$1 and ($2::text is null or s.project=$2) order by s.joined_at`, person, project ?? null)
  /** Whether anybody edits this project with its owner. */
  together = async (account: string, project: string) => (await this.#rows('select 1 from people.members where account=$1 and project=$2 and person is not null limit 1', account, project)).length > 0

  /** A night's work. */
  async tidy() {
    await this.#rows('delete from people.links where until<now()')
    await this.#rows('delete from people.members where person is null and until<now()')
  }
}
