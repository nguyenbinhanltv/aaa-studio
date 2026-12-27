// Who asks, on a hosted Studio that knows its people: the pages for signing in and for an account (pages.ts), and the
// question every other address begins with. Programs without a browser have doors of their own (programs.ts), and so has a
// project that is shared (sharing.ts). At /payos payOS tells of a payment (apps/api/orders.ts), and only its signature counts. Nothing here takes an account's id from an address or a body but the owner's page, and that only from the owner.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { Account } from '../api/account.ts'
import type { Home } from '../api/home.ts'
import type { Person } from '../api/people.ts'
import type { SignIn } from '../api/signin.ts'
import type { Code } from '../api/faults.ts'
import { CODES, days, graced, planOf, PLANS, PRICE, REFERRAL } from '../api/plans.ts'
import { api } from '../../tools/vite-home'
import { accountPage, gonePage, peoplePage, privacyPage, signInPage, styles, type Around, type Lang } from './pages'
import { made, send } from './files'
import { programDoors } from './programs'
import { projectIn, sharingDoors, signature, type Visit } from './sharing'

type Step = (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void
export interface Doors {
  sign: SignIn
  home(id: string): Account
  origin: string
  /** Where a person writes to when something is wrong. */
  contact: string
  refuse(res: ServerResponse, code: Code): void
  say(...what: unknown[]): void
}
const FORM = 10000
/** The most that somebody sends who only looks: the names of the pictures they want to see. */
const QUESTION = 100000
/** The files of the Studio's own program, named by their content (vite.config.ts), the licences that go with them, and of its library of effects, which the
 *  effects placed in a project are drawn with. */
const PROGRAM = /^\/(?:assets\/(?:licenses\.md|[^/]+-[\w-]{8}\.[a-z0-9]+)|vfx-vendor\/[a-z0-9]+\/[a-z0-9-]+\.[a-z0-9]+)$/
const YEAR = 365 * 24 * 3600
/** So many bytes at one time; a third of them for one account. */
const ARRIVING = 900e6
/** Google and GitHub are where a form here ends up, and payOS from the page that sells. */
const rules = (sells = false) => `default-src 'none'; style-src 'self'; form-action 'self' https://accounts.google.com https://github.com${sells ? ' https://pay.payos.vn' : ''}; frame-ancestors 'none'; base-uri 'none'`

export function doors({ sign, home, origin, contact, refuse, say }: Doors) {
  const { auth, people, providers } = sign, premium = sign.premium(home), orders = sign.orders?.(premium)
  // Loaded while it runs, as everything of the store is (tools/vite-home.ts).
  const load = async <T>(name: string) => (await api(name)) as T
  /** What each call opens; `person`: whoever is signed in. */
  const asked = new WeakMap<IncomingMessage, Visit & { person?: Person }>()
  const css = made(styles, 'text/css; charset=utf-8')

  const headersOf = (req: IncomingMessage) => {
    const h = new Headers()
    for (const name of ['cookie', 'origin', 'user-agent'] as const) if (req.headers[name]) h.set(name, req.headers[name]!)
    return h
  }
  const cookies = (res: ServerResponse, from: Headers) => {
    for (const c of from.getSetCookie()) res.appendHeader('Set-Cookie', c)
  }
  /** Who is signed in, by the cookie. The library makes a session longer that is used, and then sends a new cookie. */
  async function session(req: IncomingMessage, res: ServerResponse) {
    if (!req.headers.cookie?.includes('__Host-studio')) return
    const { response, headers } = await auth.api.getSession({ headers: headersOf(req), returnHeaders: true })
    if (!response) return
    const person = await people.person(response.user.id)
    if (!person || person.blocked || person.leaving) return
    cookies(res, headers)
    return { person, id: response.session.id }
  }
  const page = (res: ServerResponse, html: string, status = 200, sells = false) => {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': rules(sells), 'Referrer-Policy': 'same-origin' })
    res.end(html)
  }
  const go = (res: ServerResponse, to: string, status = 303) => void res.writeHead(status, { Location: to, 'Cache-Control': 'no-store' }).end()
  async function words(req: IncomingMessage) {
    const parts: Buffer[] = []
    let bytes = 0
    for await (const part of req as AsyncIterable<Buffer>) if ((bytes += parts[parts.push(part) - 1].length) > FORM) return
    return Buffer.concat(parts).toString()
  }
  const form = async (req: IncomingMessage) => {
    const body = await words(req)
    return body === undefined ? undefined : new URLSearchParams(body)
  }
  /** Where to go after signing in: the Studio or a page of this file, whatever a link says. */
  const inside = (to?: string | null) => {
    const at = to && URL.canParse(to, origin) ? new URL(to, origin) : undefined
    return at?.origin === origin && /^\/(?:studio(?:\/.*)?|account|people|programs|sharing|join\/[\w-]{22}|arriving\/[\w-]{36}|auth\/oauth2\/authorize)$/.test(at.pathname) ? at.pathname + (at.search && '?' + at.searchParams) : '/studio'
  }

  function around(req: IncomingMessage, res: ServerResponse, url: URL, person?: Person): Around {
    const chosen = url.searchParams.get('lang') ?? /(?:^|; )lang=(en|vi)/.exec(req.headers.cookie ?? '')?.[1]
    const lang: Lang = chosen === 'vi' || chosen === 'en' ? chosen : /^\s*vi\b/i.test(req.headers['accept-language'] ?? '') ? 'vi' : 'en'
    if (url.searchParams.has('lang')) {
      res.appendHeader('Set-Cookie', `lang=${lang}; Path=/; Max-Age=${YEAR}; Secure; SameSite=Lax`)
      url.searchParams.delete('lang')
    }
    // A link may carry an invitation or an error to the other language, and nothing else it was given.
    const kept = url.pathname === '/connect' ? url.searchParams : new URLSearchParams([...url.searchParams].filter(([k]) => ['invite', 'error', 'to', 'code', 'project', 'order'].includes(k)).map(([k, v]) => [k, k === 'to' ? inside(v) : v]))
    return { lang, here: url.pathname + (kept.size ? '?' + kept : ''), person }
  }

  // What an account sent today. It holds back who fills the disk by uploading and deleting; a restart forgets it.
  const sent = new Map<string, number>()
  let day = ''
  // What is on its way in right now, for everybody ("") and for each account: it waits in memory or in /tmp, and /tmp has 1 GiB
  // (k8s/accounts). One account with many large files at once keeps nobody else out.
  const arriving = new Map<string, number>()
  let forged = 0 // when a message was last refused
  const add = (who: string, bytes: number) => ((bytes += arriving.get(who) ?? 0) ? arriving.set(who, bytes) : arriving.delete(who))
  /** Whether the plan allows a body as large as this call has, and there is room for it now. */
  function arrive(person: Person, req: IncomingMessage, res: ServerResponse): Code | undefined {
    const plan = planOf(person.plan)
    if (!plan) return
    if (req.headers['transfer-encoding']) return 'BODY_LIMIT' // it does not say how large it is
    if (res.destroyed) return 'BUSY' // its sender is gone already: nothing would ever take it off the count
    const bytes = Number(req.headers['content-length'] ?? 0), now = new Date().toISOString().slice(0, 10)
    if (bytes > plan.file) return 'PLAN_FILE'
    if (now !== day) sent.clear(), (day = now)
    const all = (sent.get(person.id) ?? 0) + bytes
    if (all > 2 * plan.storage) return 'PLAN_TODAY'
    if ((arriving.get('') ?? 0) + bytes > ARRIVING || (arriving.get(person.id) ?? 0) + bytes > ARRIVING / 3) return 'BUSY'
    sent.set(person.id, all)
    for (const who of ['', person.id]) add(who, bytes)
    res.once('close', () => ['', person.id].forEach((who) => add(who, -bytes)))
  }

  /** Whether so many bytes more may come today: asked before the first of several files. */
  function today(person: Person, bytes: number) {
    const plan = planOf(person.plan)
    return !plan || (day === new Date().toISOString().slice(0, 10) ? (sent.get(person.id) ?? 0) : 0) + bytes <= 2 * plan.storage
  }
  const programs = programDoors({ sign, home, origin, headersOf, page, go, form, arrive, today })
  const shares = sharingDoors({ sign, home, origin, page, go, form, refuse })

  /** The way to Google or GitHub: the answer of the library names the address, and its cookie remembers this browser. */
  async function leave(res: ServerResponse, answer: Response, more: string[] = []) {
    const { url } = (await answer.json().catch(() => ({}))) as { url?: string }
    if (!answer.ok || !url) return go(res, '/sign-in?error=other')
    cookies(res, answer.headers)
    for (const c of more) res.appendHeader('Set-Cookie', c)
    go(res, url)
  }

  async function account(req: IncomingMessage, res: ServerResponse, at: Around & { person: Person }, session: string) {
    let { person } = at
    const asked = new URL(req.url!, origin).searchParams
    const show = async (error?: string, code?: string) => {
      if (orders) await orders.look(person.id), (person = (await people.person(person.id)) ?? person)
      const { useOf } = await load<typeof import('../api/usage.ts')>('usage.ts')
      const brought = person.role !== 'owner' && (await premium.brought(person.id))
      if (brought && (await premium.friends(person.id))) person = (await people.person(person.id)) ?? person
      const [use, identities, sessions, had, grants, still] = await Promise.all([useOf(home(person.id).store), people.identities(person.id), people.sessions(person.id), premium.had(person.id), premium.grants(person.id), brought && premium.brought(person.id)])
      const ways = {
        trial: !had.includes('trial') && (person.plan === 'free' || person.ended),
        brought: still,
        bring: had.filter((h) => h.startsWith('referral')).length < REFERRAL.most,
        kept: person.plan === 'free' && grants.some((g) => g.ends && +graced(g.ends) > Date.now() - days(PLANS.premium.history.days)),
      }
      const own = orders ? await orders.of(person.id) : [], number = Number(asked.get('order')), one = orders && Number.isSafeInteger(number) && number > 0 ? await orders.one(number) : undefined
      const sale = orders && { orders: own, now: own.find((o) => o.state === 'open') ?? (one?.account === person.id ? one : undefined), percent: code ? await orders.percent(person.id, code) : undefined, contact }
      page(res, accountPage({ ...at, person }, { use, identities, providers, sessions, session, ways, sale, code, error }), error ? 400 : 200, !!sale)
    }
    // On the way back from paying payOS adds words of its own, one of them "code". None of them is believed.
    if (req.method !== 'POST') return show(asked.get('error') ?? undefined, asked.has('order') ? undefined : asked.get('code')?.slice(0, 40))
    const f = await form(req)
    const provider = f?.get('provider') as 'google' | 'github'
    switch (f?.get('do')) {
      case 'link':
        if (!providers.includes(provider)) return refuse(res, 'BAD_INPUT')
        if ((await people.identities(person.id)).includes(provider)) return go(res, '/account') // one of each
        return leave(res, await auth.api.linkSocialAccount({ body: { provider, callbackURL: '/account', errorCallbackURL: '/account' }, headers: headersOf(req), asResponse: true }))
      case 'unlink':
        await people.unlink(person.id, provider)
        return go(res, '/account')
      case 'end': {
        const id = f.get('session') ?? ''
        if (!/^[0-9a-f-]{36}$/.test(id)) return refuse(res, 'BAD_INPUT')
        await people.signOut(person.id, id)
        return go(res, '/account')
      }
      case 'end-all':
        await people.signOut(person.id)
        return go(res, '/sign-in')
      case 'trial':
      case 'code': {
        const code = f.get('code')?.slice(0, 40)
        const why = f.get('do') === 'trial' ? await premium.trial(person.id) : await premium.use(person.id, code ?? '')
        if (why === 'price') return (await orders?.percent(person.id, code!)) ? go(res, '/account?code=' + encodeURIComponent(code!)) : show('bad_code', code)
        return why ? show(why, code) : go(res, '/account')
      }
      case 'buy': {
        const months = Number(f.get('months')), code = f.get('code')?.slice(0, 40) || undefined
        if (!orders || !Object.hasOwn(PRICE, months)) return refuse(res, 'BAD_INPUT')
        const it = await orders.buy(person.id, months, code)
        return 'no' in it ? show(it.no, code) : go(res, it.to)
      }
      case 'cancel-order': {
        const o = (await orders?.of(person.id))?.find((o) => o.state === 'open')
        return o && (await orders!.cancel(o.number))?.state === 'open' ? show('again') : go(res, '/account' + (o ? '?order=' + o.number : ''))
      }
      case 'delete':
        if (person.role === 'owner') return refuse(res, 'FORBIDDEN')
        if (f.get('confirm')?.trim().toLowerCase() !== person.email.toLowerCase()) return show('confirm')
        await people.leave(person.id)
        void erase(person.id)
        return page(res, gonePage({ ...at, person: undefined }))
    }
    refuse(res, 'BAD_INPUT')
  }

  /** What a person asked for who left. A night does it again, should the server stop in the middle. */
  async function erase(id: string) {
    try {
      const { eraseAccount } = await load<typeof import('../api/tidy.ts')>('tidy.ts')
      await eraseAccount(home(id))
      await people.forget(id)
      say('an account was deleted')
      // A file or a save that was let in before may come to its end only now, and no night finds it: the account is not there
      // any more. So once more, when nothing of that time can be on its way (a request may take a quarter of an hour).
      setTimeout(() => void eraseAccount(home(id)).catch((e) => console.error('studio-host: what came late to a deleted account is still here:', e)), 30 * 60000).unref()
    } catch (e) {
      console.error('studio-host: an account could not be deleted yet:', e)
    }
  }

  async function owner(req: IncomingMessage, res: ServerResponse, at: Around) {
    const { useOf } = await load<typeof import('../api/usage.ts')>('usage.ts')
    const show = async (more: { link?: string; code?: { word: string; link: string }; error?: string } = {}) => {
      const [everybody, invites, codes, payments] = await Promise.all([people.everybody(), people.invites(), premium.codes(), orders?.all()])
      const all = []
      for (const person of everybody) all.push({ person, use: await useOf(home(person.id).store) })
      page(res, peoplePage(at, { people: all, invites, codes, payments, ...more }), more.error ? 400 : 200)
    }
    if (req.method !== 'POST') return show()
    const f = (await form(req)) ?? new URLSearchParams(), what = f.get('do'), id = f.get('account') ?? '', note = f.get('note')?.trim().slice(0, 80), months = Number(f.get('months'))
    const somebody = async (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) && (await people.person(id))
    if (what === 'invite' && note) {
      const friend = f.get('friend') || null
      if (friend && !(await somebody(friend))) return refuse(res, 'BAD_INPUT')
      const invite = await people.invite({ note, friend })
      return show(invite ? { link: `${origin}/sign-in?invite=${invite}` } : { error: 'no_room' })
    }
    if (what === 'code' && note) {
      const uses = Number(f.get('uses')), days = Number(f.get('days')), percent = orders && months < 0 ? -months : undefined // off the price
      if (!(percent ? CODES.percent.includes(percent) : CODES.months.includes(months)) || !CODES.days.includes(days) || !Number.isInteger(uses) || uses < 1 || uses > CODES.uses) return refuse(res, 'BAD_INPUT')
      const word = await premium.code({ note, ...(percent ? { percent } : { months }), uses, days })
      return show({ code: { word, link: `${origin}/account?code=${word}` } })
    }
    if (what === 'withdraw') await people.withdraw(f.get('invite') ?? '')
    else if (what === 'withdraw-code') await premium.withdraw(f.get('code') ?? '')
    else if (orders && ['begin', 'back', 'refund'].includes(what ?? '')) {
      const number = Number(f.get('order'))
      if (!Number.isSafeInteger(number)) return refuse(res, 'BAD_INPUT')
      const why = what === 'begin' ? await orders.begin(number) : await orders.back(number, what === 'refund')
      if (why) return show({ error: why })
    }
    else if (!(await somebody(id))) return refuse(res, 'BAD_INPUT')
    else if (what === 'block' || what === 'unblock') await people.block(id, what === 'block')
    else if (what === 'premium' && [1, 6, 12].includes(months)) {
      const why = await premium.gift(id, months)
      if (why) return show({ error: why })
    } else if (what === 'end-premium') await people.endPremium(id)
    else return refuse(res, 'BAD_INPUT')
    go(res, '/people')
  }

  async function open(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = new URL(req.url ?? '/', origin), path = url.pathname, read = req.method === 'GET' || req.method === 'HEAD'
    if (path === '/people.css' && read) return send(req, res, css, 'public')
    if (await programs.program(req, res, url)) return
    if (path === '/payos' && orders) {
      if (req.method !== 'POST') return refuse(res, 'BAD_METHOD')
      // Of the message only what payOS signed is believed. Whatever else is wrong with it, it has nothing to do with this server.
      const ours = await orders.message((await words(req)) ?? '')
      if (!ours && Date.now() - forged > 60000) (forged = Date.now()), say('somebody sent /payos a message that payOS did not sign')
      return ours ? void res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"success":true}') : refuse(res, 'FORBIDDEN')
    }
    const OURS = /^\/(?:sign-in|sign-out|privacy|account(?:\/export)?|people|programs|connect|sharing|(?:look|join|arriving)\/[^/]*)$/
    if (OURS.test(path) && !read) {
      // A form of these pages, never one of another site: a browser says where it comes from, and here it must.
      if (req.method !== 'POST') return refuse(res, 'BAD_METHOD')
      if (req.headers.origin !== origin) return refuse(res, 'FORBIDDEN')
    }
    if (/^\/auth\/callback\/(?:google|github)$/.test(path) && read) {
      const answer = await auth.handler(new Request(url, { headers: headersOf(req) }))
      cookies(res, answer.headers)
      res.appendHeader('Set-Cookie', '__Host-studio.invite=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax')
      const to = answer.headers.get('location')
      if (!to) console.error('studio-host: a sign-in ended with', answer.status, await answer.text())
      return go(res, to ?? '/sign-in?error=other', 302)
    }
    if (path.startsWith('/arriving/') && read && (url.searchParams.has('computer') || url.searchParams.has('back'))) return programs.came(res, url) // before anybody is asked to sign in
    const who = await session(req, res)
    if (path === '/privacy') return read ? page(res, privacyPage(around(req, res, url, who?.person), contact, !!orders)) : refuse(res, 'BAD_METHOD')
    if (path === '/sign-out') {
      if (read) return refuse(res, 'BAD_METHOD')
      if (who) await people.signOut(who.person.id, who.id)
      res.appendHeader('Set-Cookie', '__Host-studio.session_token=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax')
      return go(res, '/sign-in')
    }
    if (path === '/sign-in') {
      const at = around(req, res, url)
      if (read) {
        if (who) return go(res, inside(url.searchParams.get('to')), 302)
        const invite = url.searchParams.get('invite') ?? undefined
        const bad = invite && !(await people.good(invite))
        const error = bad ? 'bad_invite' : (url.searchParams.get('error') ?? undefined)
        return page(res, signInPage(at, providers, { invite: bad ? undefined : invite, error, to: inside(url.searchParams.get('to')) }))
      }
      const f = await form(req), provider = f?.get('provider') as 'google' | 'github', invite = f?.get('invite') ?? undefined, to = inside(f?.get('to'))
      if (!f || !providers.includes(provider)) return refuse(res, 'BAD_INPUT')
      const back = { ...at, here: '/sign-in' }
      if (invite && !(await people.good(invite))) return page(res, signInPage(back, providers, { error: 'bad_invite', to }), 400)
      if (invite && f.get('agree') !== 'yes') return page(res, signInPage(back, providers, { invite, error: 'agree', to }), 400)
      const answer = await auth.api.signInSocial({ body: { provider, callbackURL: to, errorCallbackURL: '/sign-in' }, headers: headersOf(req), asResponse: true })
      return leave(res, answer, invite && /^[\w-]{1,64}$/.test(invite) ? [`__Host-studio.invite=${invite}; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax`] : [])
    }
    if (path.startsWith('/look/')) return read ? shares.look(res, url, around(req, res, url, who?.person)) : refuse(res, 'BAD_METHOD')
    const project = projectIn(url), list = read && /^\/__studio\/(?:projects|registry)$/.test(path)
    if (!who) {
      // Somebody with a link to look: that project, and the files of the Studio's own program.
      const open = project ? await shares.guest(req, res, project) : list ? await shares.lists(req) : undefined
      if (open) return void asked.set(req, open), next()
      if (PROGRAM.test(path) && read && (await shares.came(req))) return next()
      // A person who follows a link is asked to sign in; a call of the Studio's page is told so.
      const visit = read && (req.headers['sec-fetch-mode'] ? req.headers['sec-fetch-mode'] === 'navigate' : /text\/html/.test(req.headers.accept ?? ''))
      const to = inside(url.pathname + url.search)
      return visit ? go(res, '/sign-in' + (to === '/studio' ? '' : '?to=' + encodeURIComponent(to)), 302) : refuse(res, 'SIGN_IN')
    }
    const { person } = who
    if (path === '/account') return account(req, res, { ...around(req, res, url, person), person }, who.id)
    if (path === '/programs') return programs.mine(req, res, { ...around(req, res, url, person), person })
    if (path === '/connect') return programs.connect(req, res, url, { ...around(req, res, url, person), person })
    if (path === '/auth/oauth2/authorize' && read) return programs.authorize(req, res, url, { ...around(req, res, url, person), person })
    if (path === '/account/export') {
      if (!read) return refuse(res, 'BAD_METHOD')
      const { takeAway } = await load<typeof import('../api/export.ts')>('export.ts')
      res.writeHead(200, { 'Content-Type': 'application/x-tar', 'Content-Disposition': `attachment; filename="aaa-studio-${new Date().toISOString().slice(0, 10)}.tar"`, 'Cache-Control': 'private, no-store' })
      if (req.method === 'HEAD') return void res.end()
      const [arrived, grants, links, members, payments] = await Promise.all([sign.deliveries.all(person.id), premium.grants(person.id), sign.sharing.links(person.id), sign.sharing.members(person.id), orders?.of(person.id)])
      return pipeline(Readable.from(takeAway(home(person.id), { ...person, premium: grants, sharing: { links, members }, payments, arrived }), { objectMode: false }), res).catch(() => void res.destroy())
    }
    if (path.startsWith('/arriving/')) return programs.arriving(req, res, url, { ...around(req, res, url, person), person })
    if (path === '/sharing') return shares.mine(req, res, url, { ...around(req, res, url, person), person })
    if (path.startsWith('/join/')) return shares.join(req, res, url, { ...around(req, res, url, person), person })
    if (path === '/people') return person.role === 'owner' ? owner(req, res, around(req, res, url, person)) : refuse(res, 'NOT_FOUND')
    let visit: Visit = { home: home(person.id), payer: person, looks: false }
    if (project && !(await shares.has(person.id, project))) visit = (await shares.guest(req, res, project, person)) ?? visit
    else if (project && !read && (await shares.together(person.id, project))) req.headers['x-studio-by'] = encodeURIComponent(signature(person.name, 'The owner')) // or a save says only "Studio"
    else if (list) {
      const rows = await shares.listed(req, person), { projects } = visit.home
      if (rows.length) visit.home = { ...visit.home, projects: async () => [...(await projects()), ...rows] }
    }
    asked.set(req, { ...visit, person })
    next()
  }

  return {
    enter: ((req, res, next) => void open(req, res, next).catch(next)) as Step,
    homeOf(req: IncomingMessage): Home {
      const visit = asked.get(req)
      if (!visit) throw Error('nobody was asked who this is')
      return visit.home
    },
    /** The account of whoever is signed in. */
    accountOf(req: IncomingMessage): Account | undefined {
      const person = asked.get(req)?.person
      return person && home(person.id)
    },
    body(req: IncomingMessage, res: ServerResponse): Code | undefined {
      const visit = asked.get(req)
      if (!visit || req.method === 'GET' || req.method === 'HEAD') return
      if (visit.looks) return req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) > QUESTION ? 'LOOK_ONLY' : undefined
      return arrive(visit.payer!, req, res)
    },
    /** For every account: what its plan does not keep, and what is left of one that was deleted. */
    async night() {
      return people.alone('night', async () => {
        const { tidy } = await load<typeof import('../api/tidy.ts')>('tidy.ts')
        await sign.programs.tidy()
        await sign.sharing.tidy()
        await sign.deliveries.tidy()
        const sum: Record<string, number> = { 'months for friends': await premium.friends(), ...(orders && { 'payments that nobody told of': await orders.night() }) }
        for (const person of await people.everybody()) try {
          if (person.leaving) await erase(person.id)
          else {
            // First these: what they leave behind counts among the deleted files, which the next line holds to their part of the storage.
            sum['deliveries that came to nothing'] = (sum['deliveries that came to nothing'] ?? 0) + (await sign.deliveries.sweep(person.id, home(person.id)))
            for (const [what, n] of Object.entries(await tidy(home(person.id), planOf(person.plan), Date.now(), await premium.was(person.id)))) sum[what] = (sum[what] ?? 0) + n
          }
        } catch (e) {
          console.error('studio-host: the night of one account failed, and is tried again the next one: ' + (e as Error).message) // the others have theirs
        }
        return Object.entries(sum).map(([what, n]) => `${n} ${what}`).join(', ')
      })
    },
  }
}
