// The doors for a project that is shared, on a hosted Studio that knows its people (docs/planning/hosted-accounts.md, H9):
//
//   /sharing        what a person shares and what is shared with them, to see, make and end
//   /look/<code>    a link to look at one project. The browser keeps the code in a cookie of its own and is sent on to the
//                   Studio, so the code stands in no address there. No account is needed.
//   /join/<code>    an invitation to edit one project with its owner, for somebody with an account
//
// Whose project an address means is settled once, at the door (people.ts): a person's own, or one that is open to them here.
// Everything behind the door gets that one home and nothing else (apps/api/shared.ts).
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Account } from '../api/account.ts'
import { failureOf, type Code } from '../api/faults.ts'
import type { Home, Row } from '../api/home.ts'
import type { Person } from '../api/people.ts'
import { LINKS } from '../api/plans.ts'
import type { Open } from '../api/sharing.ts'
import type { SignIn } from '../api/signin.ts'
import { api } from '../../tools/vite-home'
import { joinPage, overPage, sharingPage, type Around } from './pages'

export interface Kit {
  sign: SignIn
  home(id: string): Account
  origin: string
  page(res: ServerResponse, html: string, status?: number): void
  go(res: ServerResponse, to: string, status?: number): void
  form(req: IncomingMessage): Promise<URLSearchParams | undefined>
  refuse(res: ServerResponse, code: Code): void
}
type Asked = Around & { person: Person }
/** What one call opens, and whose account it counts for. */
export interface Visit {
  home: Home
  payer?: Person
  /** Nobody who may send more than a question. */
  looks: boolean
}
const COOKIE = '__Host-look-'
const YEAR = 365 * 24 * 3600
const CODE = /^[\w-]{22}$/, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, PROJECT = /^local-[a-f0-9-]{36}$/
/** A stream of saves ends after so long, and the browser asks for it anew: then it is seen whether it is still open to them. */
const STREAM = 5 * 60000
/** A name as it stands beside a save. */
export const signature = (name: string, otherwise: string) => name.replace(/\p{Cc}/gu, ' ').trim().slice(0, 80).toWellFormed() || otherwise
export const studioOf = (project: string) => '/studio?project=' + encodeURIComponent(project)

/** The project a call is about, of those that people make: only they can be shared. */
export function projectIn({ pathname: path, searchParams }: URL) {
  const id = /^\/(?:__studio|studio-api\/v1)\/projects\/([^/]+)/.exec(path)?.[1] ?? (/^\/(?:studio\/?|editor\.html)$/.test(path) ? searchParams.get('project') : undefined)
  return id && PROJECT.test(id) ? id : undefined
}

export function sharingDoors({ sign, home, origin, page, go, form, refuse }: Kit) {
  const { people, sharing } = sign
  const shared = async () => (await api('shared.ts')) as typeof import('../api/shared.ts')
  const codesOf = (req: IncomingMessage) =>
    (req.headers.cookie ?? '').split('; ').filter((c) => c.startsWith(COOKIE)).map((c) => c.slice(c.indexOf('=') + 1)).filter((c) => CODE.test(c)).slice(0, 40)
  /** The links this browser came with that still open something. */
  const linksOf = async (req: IncomingMessage) => {
    const codes = codesOf(req)
    return codes.length ? sharing.opened(codes) : []
  }

  // What was read through each link today. It holds back a link that ends up on a busy page; a restart forgets it.
  const read = new Map<string, number>()
  let today = ''
  function meter(link: string, res: ServerResponse) {
    const day = new Date().toISOString().slice(0, 10)
    if (day !== today) read.clear(), (today = day)
    if ((read.get(link) ?? 0) > LINKS.bytes) throw Error('LINK_BUSY')
    res.once('close', () => read.set(link, (read.get(link) ?? 0) + (Number(res.getHeader('content-length')) || 0)))
  }

  const has = async (id: string, project: string) => !!(await home(id).store.get('select 1 from editor_projects where project=?', project))
  /** The project of somebody else, when it is open to this browser. */
  async function guest(req: IncomingMessage, res: ServerResponse, project: string, person?: Person): Promise<Visit | undefined> {
    const [member] = person ? await sharing.joined(person.id, project) : [], link = member ? undefined : (await linksOf(req)).find((o) => o.project === project)
    const open = member ?? link, payer = open && (await people.person(open.account))
    if (!payer) return
    if (link) {
      meter(link.id, res)
      if (!req.url!.startsWith('/__studio') && !req.url!.startsWith('/studio-api')) await sharing.used(link.id)
    }
    if (/\/events(?:\?|$)/.test(req.url!)) {
      const end = setTimeout(() => res.end(), STREAM)
      res.once('close', () => clearTimeout(end))
    }
    const by = member && payer.plan !== 'free' ? signature(person!.name, 'Somebody') : undefined
    return { home: (await shared()).sharedHome(home(payer.id), { project, everyModel: open.everyModel, by }), payer, looks: by === undefined }
  }
  /** What stands in the list beside a person's own projects. */
  async function listed(req: IncomingMessage, person?: Person) {
    const rows: Row[] = [], joined: Open[] = person ? await sharing.joined(person.id) : []
    for (const o of [...joined, ...(await linksOf(req))]) {
      if (o.account === person?.id || rows.some((r) => r.id === o.project)) continue
      const payer = await people.person(o.account), row = payer && (await home(o.account).projects()).find((p) => p.id === o.project)
      if (row) rows.push({ ...row, of: payer.name, may: joined.includes(o) && payer.plan !== 'free' ? 'edit' : 'look' })
    }
    return rows
  }
  /** The list alone, for a browser that came with links and no account. */
  async function lists(req: IncomingMessage): Promise<Visit | undefined> {
    const rows = await listed(req)
    return rows.length ? { home: (await shared()).listOf(rows), looks: true } : undefined
  }

  // Whether a browser without an account came with a link that is still good: asked once a minute, for the many files of the
  // Studio's own program.
  const good = new Map<string, number>()
  async function came(req: IncomingMessage) {
    const key = codesOf(req).join()
    if (!key) return false
    if ((good.get(key) ?? 0) > Date.now()) return true
    if (!(await linksOf(req)).length) return false
    if (good.size > 1000) good.clear()
    good.set(key, Date.now() + 60000)
    return true
  }

  async function mine(req: IncomingMessage, res: ServerResponse, url: URL, at: Asked) {
    const { person } = at, own = await home(person.id).projects()
    const show = async (more: { link?: string; invitation?: string; error?: string } = {}) => {
      const [links, members, joined] = await Promise.all([sharing.links(person.id), sharing.members(person.id), sharing.joined(person.id)])
      const theirs = []
      for (const o of joined) {
        const payer = await people.person(o.account), row = (await home(o.account).projects()).find((p) => p.id === o.project)
        if (payer && row) theirs.push({ id: o.id, project: row.id, name: row.name, of: payer.name, edits: payer.plan !== 'free' })
      }
      const project = url.searchParams.get('project')
      page(res, sharingPage(at, { own, links, members, theirs, project: own.find((p) => p.id === project)?.id, ...more }), more.error ? 400 : 200)
    }
    if (req.method !== 'POST') return show()
    const f = (await form(req)) ?? new URLSearchParams(), what = f.get('do'), id = f.get('id') ?? '', project = f.get('project') ?? '', note = f.get('note')?.trim().slice(0, 80)
    if (what === 'link' || what === 'invite') {
      const days = Number(f.get('days'))
      if (!note || !own.some((p) => p.id === project) || (what === 'link' && !LINKS.days.includes(days))) return refuse(res, 'BAD_INPUT')
      url.searchParams.set('project', project)
      try {
        if (what === 'link') return await show({ link: `${origin}/look/${await sharing.link(person, { project, note, days, everyModel: f.get('every') === 'yes' })}` })
        return await show({ invitation: `${origin}/join/${await sharing.invite(person, { project, note })}` })
      } catch (e) {
        const why = failureOf(e)?.code
        if (why === 'PLAN_LINKS' || why === 'PLAN_MEMBERS') return show({ error: why === 'PLAN_LINKS' ? 'links' : 'members' })
        throw e
      }
    }
    if (!UUID.test(id)) return refuse(res, 'BAD_INPUT')
    if (what === 'unlink') await sharing.unlink(person.id, id)
    else if (what === 'remove') await sharing.remove(person.id, id)
    else if (what === 'leave') await sharing.leave(person.id, id)
    else return refuse(res, 'BAD_INPUT')
    go(res, '/sharing')
  }

  async function look(res: ServerResponse, url: URL, at: Around) {
    const code = url.pathname.slice('/look/'.length), [open] = CODE.test(code) ? await sharing.opened([code]) : []
    if (!open) return page(res, overPage(at, 'look'), 404)
    res.appendHeader('Set-Cookie', `${COOKIE}${open.project}=${code}; Path=/; Max-Age=${YEAR}; Secure; HttpOnly; SameSite=Lax`)
    go(res, studioOf(open.project))
  }
  async function join(req: IncomingMessage, res: ServerResponse, url: URL, at: Asked) {
    const { person } = at, code = url.pathname.slice('/join/'.length), asks = CODE.test(code) ? await sharing.invited(code) : undefined
    if (!asks) return page(res, overPage(at, 'join'), 404)
    if (asks.account === person.id || (await sharing.joined(person.id, asks.project)).length) return go(res, studioOf(asks.project))
    if (req.method === 'POST') {
      const project = await sharing.join(code, person.id)
      return project ? go(res, studioOf(project)) : page(res, overPage(at, 'join'), 404)
    }
    page(res, joinPage(at, { of: asks.owner, name: (await home(asks.account).projects()).find((p) => p.id === asks.project)?.name ?? '' }))
  }

  return { guest, listed, lists, came, has, mine, look, join, together: sharing.together }
}
