// The projects on their way to an account of a hosted Studio (postgres/010-deliveries.sql, 012-again.sql, 013-back.sql, docs/planning/project-online.md):
// who opened a delivery, how it stands, and what the person said. What comes, and how it is put in place, is delivery.ts.
//
//   open      a program the person connected asked for it, and has the ticket
//   listed    the list of what comes is here, for the person to read
//   agreed    they said yes to that list, on this site, signed in. Only now files are taken, for a day
//   done      the project is made, or joined with what came
//   ended     they said no or stopped it, a new one took its place, its time ran out, or what came can never be put in place
//
// One can also bring a single model into a project that is there (add_model of a hosted Studio). It has its list from the
// beginning, for that is what the program said of the model, and its file ends it.
//
// One that goes back, to the Studio on the person's computer, is open until they say yes, and has its list from then on. That
// computer puts it in place and says so, which is the end of it here.
//
// One that goes into a project that is there falls back from agreed to listed when, at the end, both sides have changed the
// same thing and the person was not asked about it.
//
// The yes is the person's only here. A question an agent's program asks can be answered by a hook of that program, without
// anybody seeing it (tried in Claude Code 2.1.332), so the ticket has no way to say that they agreed.
import { createHash, randomBytes } from 'node:crypto'
import type pg from 'pg'
import type { Account } from './account.ts'
import { arrivingOf, sinceOf, type Answers, type Contents, type Ends, type Since } from './delivery.ts'
import { clean, mayEdit, type Sent } from './changes.ts'
import { ensure, Fault, fingerprint, nameOf, type Files, type Tx } from './db.ts'
import { inTurn, planFor, type Person } from './people.ts'
import type { Program } from './programs.ts'
import { rowNotes } from './notes-rows.ts'
import { newProjectId } from './projects.ts'
import { STATE } from './registry.ts'

export type State = 'open' | 'listed' | 'agreed' | 'done' | 'ended'
export interface Delivery {
  id: string
  account: string
  /** The program, by the name it has for the person, and the address it comes from. */
  program: string
  client: string | null
  /** The id the project has here, or will have. */
  project: string
  /** It goes into this project, which is there. */
  joins: boolean
  name: string
  state: State
  list: Contents | null
  /** It brings this model, and no list of a project; `was`: the name of the one whose next version it is. */
  one: (Sent & { was?: string }) | null
  /** It goes from here to the person's computer: `project` is the one that goes. */
  back: boolean
  /** The SHA-256 of the link at the computer that gets it (meet). */
  link: string | null
  /** The delivery that the computer names as its last one with this project. */
  last: string | null
  /** What the program asked for, of one that goes back and waits for the yes. */
  picks: { notes: boolean } | null
  /** The fingerprint of the list, which the person's yes names. */
  listed: string | null
  /** The SHA-256 of the word with which a browser came from the computer that sends, signed in to this account (seen); of one
   *  that goes back, of the word that it took along to the computer that gets it (hand). */
  computer: string | null
  answers: Said | null
  revision: number | null
  made: Date
  until: Date
}
/** What the person chose on the page. */
export interface Said {
  /** Agents may change the new project. */
  agents?: boolean
  keep?: Answers
  /** The revision of the project that the page was compared with, or that goes back. */
  at?: number
  /** Whether anything was known of the last time. */
  before?: boolean
  /** What was to become of the characters (Compared). */
  takes?: string
  /** They had said yes, and there is something new to look at. */
  again?: true
  /** It is done, and nothing in the project had to be another. */
  same?: true
  /** The model it brought. */
  model?: string
}
const TICKET = 'aaat_'
const sha = (secret: string) => createHash('sha256').update(secret).digest('hex')
const LIVE = "('open','listed','agreed')"
/** So many documents that came into a project are kept, and no more than so many bytes for an account. */
const LAST = 4, KEPT = 200e6, HOUR = 3600 * 1000
/** Until the person has said yes it ends an hour after the last list, and a day after it began. */
const LONGER = "least(now()+interval '1 hour',made_at+interval '1 day')"
/** One that was stopped still tells its ticket so for an hour; then the night may take it away. */
const STOPPED = "least(until,now()+interval '1 hour')"
const ROWS = `select d.id,d.account,d.program,c.client_id client,d.project,d.joins,d.name,case when d.state in ${LIVE} and (d.until<=now() or d.consent is null) then 'ended' else d.state end state,
    d.back,d.link,d.last,d.list->'picks' picks,
    case when d.list->'one' is null and d.list->'picks' is null then d.list end list,d.list->'one' one,d.list_hash listed,d.computer,d.answers,d.revision::float8 revision,d.made_at made,d.until
  from people.deliveries d left join people.consents k on k.id=d.consent left join people.clients c on c.client_id=k.client_id`

/** Why a program may not bring a project: it only looks, the account has no Premium, or it was given some projects, and
 *  this one, or a new one, is not among them. */
export function mayBring(program: Pick<Program, 'edits' | 'projects'>, plan: Person['plan'], into?: string) {
  if (!program.edits) throw new Fault('PROGRAM_LOOKS')
  if (plan === 'free') throw new Fault('PLAN_EDITS')
  if (program.projects && !(into && program.projects.includes(into))) throw new Fault(into ? 'NOT_FOUND' : 'ALL_PROJECTS')
}
/** Why a program may not send a project to the person's computer: only when it was not given that one. It is a copy of their
 *  own work, as the file of everything their account has. */
export const mayGive = (program: Pick<Program, 'projects'>, project: string) => ensure(!program.projects || program.projects.includes(project), 'NOT_FOUND')
/** Into a project that is there an agent brings nothing while the person lets agents only look at it. */
export const ensureOpen = async (t: Tx, project: string) => ensure((await mayEdit(t, project)) === 'edit', 'AGENTS_LOOK_ONLY')

export class Deliveries {
  #pool: pg.Pool
  constructor(pool: pg.Pool) {
    this.#pool = pool
  }
  async #rows<T = Delivery>(sql: string, ...args: unknown[]) {
    return (await this.#pool.query(sql, args)).rows as T[]
  }
  /** A new one, for a new project or `into` one that is there, or with `picks` one that goes back, and its ticket, told once. The program's own one before it ends, unless the person has said yes to it: that
   *  one, and another program's, are not disturbed. */
  async open(account: string, { name: program, consent }: Pick<Program, 'name' | 'consent'>, name: string, into?: string, { one, picks }: Partial<Pick<Delivery, 'one' | 'picks'>> = {}) {
    ensure(consent, 'FORBIDDEN')
    // The column takes what no question to it can read again: then nobody could look at the delivery, or stop it.
    ensure(Object.values(one ?? {}).every((v) => v === undefined || v === clean(v)), 'BAD_INPUT')
    const ticket = TICKET + randomBytes(32).toString('base64url')
    const id = await inTurn(this.#pool, account, async (c) => {
      await c.query(`update people.deliveries set state='ended',list=null,until=${STOPPED} where account=$1 and state in ${LIVE} and (until<=now() or consent is null or (consent=$2 and state<>'agreed'))`, [account, consent])
      ensure(!(await c.query(`select 1 from people.deliveries where account=$1 and state in ${LIVE}`, [account])).rowCount, 'DELIVERY_OPEN')
      const { rows } = await c.query("insert into people.deliveries(account,consent,program,project,joins,name,hash,state,list,list_hash,back,until) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()+interval '1 hour') returning id", [account, consent, program, into ?? newProjectId(), !!into, name, sha(ticket), one ? 'listed' : 'open', one || picks ? JSON.stringify({ one: one ?? undefined, picks }) : null, one && fingerprint(one), !!picks])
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
  async list(id: string, list: Contents, last?: string) {
    const listed = fingerprint(list)
    // One the person has to look at again keeps the day they were given for that; their answers were to what the other list had.
    const [row] = await this.#rows(
      `update people.deliveries set list=$2,list_hash=$3,last=$4,state='listed',until=case when answers is null then ${LONGER} else until end,
         answers=case when answers is null or list_hash=$3 then answers else '{"again":true}' end where id=$1 and state in ('open','listed') and until>now() returning id`, id, JSON.stringify(list), listed, last ?? null)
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
  seen = (account: string, id: string, word: string) => this.#rows(`update people.deliveries set computer=$3 where account=$1 and id=$2 and not back and state in ${LIVE} and until>now() and consent is not null`, account, id, sha(word))
  /** Yes to the list they saw, by its fingerprint; false when there is another by now, or it is over. The computer that sends
   *  has a day from then on, and may sleep in between. */
  async agree(account: string, id: string, listed: string, answers: Said) {
    return (await this.#rows(`update people.deliveries set state='agreed',answers=$4,until=now()+interval '1 day' where account=$1 and id=$2 and state='listed' and list_hash=$3 and until>now() and consent is not null returning id`, account, id, listed, JSON.stringify(answers))).length > 0
  }
  /** One that goes back goes to the computer that came first with its ticket. Its own link is random, and told to nobody but
   *  its user: so nobody else can say yes ahead of them, or lead their browser to another program with the word. */
  async meet(id: string, link: string) {
    const [row] = await this.#rows(`update people.deliveries set link=$2 where id=$1 and back and (link=$2 or (link is null and state='open')) and state in ${LIVE} and until>now() returning id`, id, link)
    ensure(row, 'TICKET_USED')
  }
  /** Whether the browser comes from that link. */
  led = (d: Pick<Delivery, 'link'>, link: string | undefined) => !!link && d.link === sha(link)
  /** Yes to one that goes back, with the list they saw. `word`: what their browser takes along to the computer it is on. */
  async hand(account: string, id: string, list: Contents, revision: number, word: string) {
    return (await this.#rows(`update people.deliveries set state='agreed',list=$3,list_hash=$4,answers=$5,computer=$6,until=now()+interval '1 day' where account=$1 and id=$2 and back and state='open' and until>now() and consent is not null returning id`,
      account, id, JSON.stringify(list), fingerprint(list), JSON.stringify({ at: revision } satisfies Said), sha(word))).length > 0
  }
  /** They go on, from the same computer or another one: the word before opens nothing any more. */
  carry = (account: string, id: string, word: string) => this.#rows(`update people.deliveries set computer=$3 where account=$1 and id=$2 and back and state='agreed' and until>now() and consent is not null`, account, id, sha(word))
  /** Whether this is the word that the browser took along. */
  carried = (d: Pick<Delivery, 'computer'>, word: string | undefined) => !!word && d.computer === sha(word)
  /** It is on the person's computer. What went is what the next one, in either direction, is compared with. */
  async gone({ id, list, answers }: Pick<Delivery, 'id' | 'list' | 'answers'>) {
    const { document, models } = sinceOf(list!)
    await this.#rows("update people.deliveries set state='done',revision=$2,document=$3,models=$4,done_at=now(),until=now()+interval '1 day' where id=$1 and back and state='agreed' and until>now()", id, answers!.at, document, JSON.stringify(models))
  }
  /** There is something new to look at: once more they have a day. What they answered still counts, for the values it was given to. */
  ask = (id: string) => this.#rows(`update people.deliveries set state='listed',answers=(coalesce(answers::jsonb,'{}')||'{"again":true}')::json,until=now()+interval '1 day' where id=$1 and state='agreed' and until>now()`, id)
  /** What this project and the one on the computer had in common after the delivery that it names as its `last` one, with this
   *  document. An older Studio does not name it. Then the newest one with the document counts; but once one of them went to
   *  some computer, nobody knows which of them this one had: what differs between them is not known, and is asked about. */
  async since(account: string, project: string, document: string | undefined, last?: string | null): Promise<Since | undefined> {
    if (!document) return
    const rows = await this.#rows<{ id: string; back: boolean; models: Since['models'] | null; list: Contents | null }>("select id,back,models,list from people.deliveries where account=$1 and project=$2 and document=$3 and state='done' order by (id::text=$4) desc nulls last,done_at desc limit 20", account, project, document, last ?? '')
    // The first ones wrote down only their list, which is kept for a month.
    const [first, ...others] = rows.map((r) => (r.models ? { document, models: r.models } : r.list ? sinceOf(r.list) : undefined))
    if (!first || rows[0].id === last || !rows.some((r) => r.back)) return first
    return { document, models: Object.fromEntries(Object.entries(first.models).filter(([id, m]) => others.every((o) => !o || o.models[id]?.print === m.print))) }
  }
  stop = (account: string, id: string) => this.#rows(`update people.deliveries set state='ended',list=null,until=${STOPPED} where account=$1 and id=$2 and state in ${LIVE}`, account, id)
  /** For the file of everything an account has. */
  all = (account: string) => this.#rows<{ program: string; name: string; state: State; made: Date }>(ROWS + ' where d.account=$1 order by d.made_at', account).then((rows) => rows.map(({ program, name, state, made }) => ({ program, name, state, made })))

  // The night's work.
  /** Those that came to nothing, once nothing of them can be on its way any more. No project has the files of a new one, so
   *  nothing else would find them. They are taken away as any other file is, so that a database that was brought back to a
   *  moment before the end of one loses nothing for good; then the row goes, which is all that knows of them. The models of
   *  one that went into a project are found with that project's other files (catalog.ts, sweep). */
  async sweep(account: string, { store }: Pick<Account, 'store'>) {
    const over = await this.#rows<{ id: string; project: string; joins: boolean }>("select id,project,joins from people.deliveries where account=$1 and state<>'done' and until<now()-interval '1 hour'", account)
    for (const { id, project, joins } of over) {
      if (joins) {
        await this.#rows("delete from people.deliveries where id=$1 and state<>'done'", id)
        continue
      }
      if (await store.get('select 1 from projects where id=?', project)) {
        console.error(`delivery ${id} was not done, and its project is there: left as it is`)
        continue
      }
      for (const f of await store.files.list(nameOf(project))) await store.files.remove(f.name)
      await this.#rows("delete from people.deliveries where id=$1 and state<>'done'", id)
    }
    await this.#documents(account, store, over.filter((d) => d.joins).map((d) => d.project))
    return over.length
  }
  /** Beside a project stand the documents that came last, one for each of a few computers, and the one that is on its way
   *  with the one it is compared with.
   *  Others came to nothing, or are too old to compare with. `also`: projects that something was on its way to. */
  async #documents(account: string, store: Account['store'], also: string[]) {
    const came = await this.#rows<{ project: string; document: string; live: boolean }>(
      `select project,document,false live from (select project,document,done_at,row_number() over(partition by project order by done_at desc) nth from people.deliveries where account=$1 and state='done' and document is not null) d where nth<=$2
       union all select project,unnest(array[list->'document'->>'hash',list->'into'->>'since']),true from people.deliveries where account=$1 and state in ${LIVE} and list is not null order by live`, account, LAST)
    const name = (d: { project: string; document: string }) => nameOf(d.project, 'delivered', d.document + '.json'), kept = new Map(came.map((d) => [name(d), d.live]))
    let bytes = 0
    for (const project of new Set([...came.map((d) => d.project), ...also]))
      for (const f of (await store.files.list(nameOf(project, 'delivered'))).sort((a, b) => b.at - a.at)) {
        const stays = kept.get(f.name)
        if (stays || (stays === false && (bytes += f.bytes) <= KEPT) || f.at > Date.now() - HOUR) continue
        await store.files.remove(f.name)
      }
    // What was read at the end of one, or would have been: nothing needs it when none is on its way there.
    const live = new Set(came.filter((d) => d.live).map((d) => d.project))
    for (const project of new Set([...came.map((d) => d.project), ...also]))
      if (!live.has(project)) {
        const old = (await store.files.list(arrivingOf(project))).concat(await store.files.list(nameOf(project, 'annotations', 'shots'))).filter((f) => f.at < Date.now() - HOUR)
        // The picture of a note comes before the note does.
        const shots = new Set(old.length ? (await rowNotes(store, project).load()).map((n) => nameOf(project, 'annotations', 'shots', n.id + '.jpg')) : [])
        for (const f of old) if (!shots.has(f.name)) await store.files.remove(f.name)
      }
  }
  /** Another list took the place of the one with this document: nothing needs it, unless it came before. */
  async drop(account: string, project: string, document: string, files: Files) {
    const [row] = await this.#rows("select 1 from people.deliveries where account=$1 and project=$2 and (document=$3 or list->'document'->>'hash'=$3) limit 1", account, project, document)
    if (!row) await files.remove(nameOf(project, 'delivered', document + '.json'))
  }
  /** What was on the list of one that is done is of no use after a month. */
  tidy = () => this.#rows("update people.deliveries set list=null where state='done' and done_at<now()-interval '30 days' and list is not null")
}

/** At the end of a delivery everything that allowed it is asked once more, in the transaction that writes the project, and
 *  nothing can change before the project is there. The revision, when it is done already. */
const asked = async (t: Tx, { id, account, project, joins }: Pick<Delivery, 'id' | 'account' | 'project' | 'joins'>) => {
  const d = await t.get(
    `select d.state,d.revision,k.edits,k.projects from people.deliveries d join people.accounts a on a.id=d.account join people.consents k on k.id=d.consent
     where d.id=? and d.account=? and d.until>now() and a.blocked_at is null and a.leaving_at is null for update of d`, id, account)
  ensure(d && d.state !== 'ended', 'DELIVERY_OVER')
  if (d.state === 'done') return Number(d.revision)
  ensure(d.state === 'agreed', 'DELIVERY_WAITS')
  mayBring(d as Pick<Program, 'edits' | 'projects'>, (await planFor(t, account)) ?? 'free', joins ? project : undefined)
  if (joins) await ensureOpen(t, project)
}
/** The same for one model (editor.ts, addSent). */
export const endOfOne = (d: Pick<Delivery, 'id' | 'account' | 'project' | 'joins'>) => ({
  before: (t: Tx) => asked(t, d),
  async after(t: Tx, revision: number, model: string) {
    ensure((await t.run("update people.deliveries set state='done',revision=?,answers=?::json,done_at=now(),until=now()+interval '1 day' where id=? and state='agreed'", revision, JSON.stringify({ model }), d.id)) === 1, 'DELIVERY_OVER')
  },
})
/** The end of one with a list (delivery.ts, putInPlace and putInto). `name`: the one the project gets; `last`: what was known
 *  from the time before. */
export const endOf = ({ id, account, name, project, joins, list, answers }: Pick<Delivery, 'id' | 'account' | 'name' | 'project' | 'joins' | 'list' | 'answers'>, last?: Since): Ends => ({
  before: (t: Tx) => asked(t, { id, account, project, joins }),
  async after(t: Tx, revision: number, made: boolean) {
    const { document, models } = sinceOf(list!, last)
    ensure((await t.run("update people.deliveries set state='done',revision=?,name=?,document=?,models=?::json,answers=?::json,done_at=now(),until=now()+interval '1 day' where id=? and state='agreed'", revision, name, document, JSON.stringify(models), JSON.stringify({ agents: answers?.agents, ...(!made && { same: true }) }), id)) === 1, 'DELIVERY_OVER')
    if (!joins && answers?.agents) await t.audit(project, 'agents', STATE, { may: 'edit' })
  },
})
