// A project that comes from the person's computer to a hosted Studio (docs/planning/project-online.md, AX13), from the folder
// of its image. Needs Docker.
//   node tests/hosted-deliveries.mjs [folder for pictures of the pages]      on harbour (tests/lib/harbour.mjs)
//   the way   an agent opens a delivery, the list comes with its ticket, the person says yes on the site, the files come, and
//             the project is there with its models and its document; what was sent twice is there once
//   the word  with which the Studio on the computer sends its user's browser to the page: out of the address at once, kept
//             through a sign-in, told to the ticket only when that person's own delivery is under way, and never in a log;
//             then the page waits a little for the list
//   the yes   is the person's: no file before it, none after another list; not for a stranger, another account, another site
//   ticket    opens this one delivery and nothing else, and ends with the program, its right to edit, Premium and the time,
//             also when that happens while the project is being put in place
//   files     another one, a longer one, one that breaks off, one that says no size: not kept; one that is the right one and
//             can never be put in place ends the delivery, and the next can begin
//   again     into the project that is there: only while it is open to agents; the page says what changes and asks where both
//             sides changed the same thing, also when that happens after the yes; one Undo takes all of it back
//   limits    storage, projects: said before anything comes
//   the end   what came to nothing is taken away by the server's night (tests/lib/clock.mjs), and what is done stays; the account takes all of it along, and a
//             file that is on its way when the account is deleted goes with it
//   back      one of her projects to a computer: the ticket alone gets nothing of it; the yes only with the link of a computer, to
//             an address there and to no other; only the newest word opens it; what she said yes to comes, whatever changes later
//   pages     in Chrome (muted), three widths, two languages
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { ask, clean, image, killAll, ports, STOPPED } from './lib/hosted.mjs'
import { agents, browsers, cookiesOf, inChrome, settings } from './lib/hosted-people.mjs'
import { studioServers } from './lib/servers.mjs'
import { fingerprint } from '../apps/api/db.ts'
import { Deliveries } from '../apps/api/deliveries.ts'
import { readContents } from '../apps/api/delivery.ts'
import { PLANS } from '../apps/api/plans.ts'

const SITE = 'https://studio.test'
const tmp = temporary('aaa-hosted-deliveries-')
const at = (...p) => join(tmp.path, ...p)
const PEOPLE = Object.fromEntries(['chu', 'an', 'binh', 'cuc'].map((n, i) => [n, { id: 'g-' + i, email: n + '@example.com', name: { chu: 'Chủ nhà', an: 'An', binh: 'Bình', cuc: 'Cúc' }[n] }]))
const CODE = 'https://claude.example/oauth/client.json', OTHER = 'https://agent.example/oauth/client.json', LONG = 'https://long.example/oauth/client.json', BACK = 'http://localhost:43210/callback'
const program = (client_name, client_uri) => ({ grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', client_name, client_uri, redirect_uris: ['http://localhost/callback'], application_type: 'native' })
const PROGRAMS = { [CODE]: program('Claude Code', 'https://claude.example'), [OTHER]: program('Agent <b>', 'https://agent.example'), [LONG]: program('Long\n\nNote: ' + 'x'.repeat(200), 'https://long.example') }
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')
const sha = (b) => createHash('sha256').update(b).digest('hex')
/** The fingerprint of a list, as the site takes it: in the order of the form, whatever order it was written in. */
const print = (list) => fingerprint(readContents(list))

// ---- What a Studio on a computer would send.
function glbOf(text) {
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}
const glb = (name, more = 0) => glbOf(JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name }], extras: 'x'.repeat(more) }))
const HERE = { scope: 'private', author: '', source: '', licence: '' }
function packed(name, models) {
  models = models.map(([label, bytes, rights = HERE]) => ({ id: 'local-' + randomUUID(), label, bytes, rights }))
  const document = Buffer.from(JSON.stringify({ note: 'Ghi chú của ' + name, removed: [], labels: {}, cues: { parry: 0.4 }, presets: '[]', shaders: '', prism: '', view: '?f=3', models: models.map(({ id, label }) => ({ id, label, rev: 5 })) }))
  const list = { format: 1, studio: '2.0.0', name, document: { hash: sha(document), bytes: document.length }, models: models.map(({ bytes, ...m }) => ({ ...m, hash: sha(bytes), bytes: bytes.length })) }
  return { list, files: new Map([document, ...models.map((m) => m.bytes)].map((b) => [sha(b), b])) }
}

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  const run = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, AAA_DATABASE_URL: db.app, AAA_ORIGIN: SITE, ...more } })).stdout
  const env = settings(SITE, db, PEOPLE, PROGRAMS), flag = at('night')
  await run(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 }), rows = async (q, ...args) => (await sql.query(q, args)).rows
  const it = start('studio', { ...env, NIGHT_FLAG: flag, NODE_OPTIONS: `${env.NODE_OPTIONS} --import ${pathToFileURL(join(import.meta.dirname, 'lib/clock.mjs')).href}` }), [{ port }] = await ports(it, 'Studio for')
  const browser = browsers(port, SITE, it), { begin, allow, connect } = await agents(port, SITE)
  const inviteOf = (link) => new URL(link).searchParams.get('invite')
  const who = { chu: browser(), an: browser(), binh: browser(), cuc: browser() }, { chu, an, binh, cuc } = who
  await chu.through('google', 'chu', { invite: inviteOf((await run(['apps/api/invite.ts', 'Chủ nhà', randomUUID(), '--owner'])).trim()), agree: 'yes' })
  for (const name of ['an', 'binh', 'cuc']) await who[name].through('google', name, { invite: inviteOf(/<code>([^<]+)<\/code>/.exec((await chu.form('/people', { do: 'invite', note: name })).text)[1].replaceAll('&#38;', '&')), agree: 'yes' })
  const id = Object.fromEntries((await rows('select id,email from people.accounts')).map((r) => [r.email.split('@')[0], r.id]))
  const premium = (name) => sql.query("insert into people.grants(account,source,starts,ends) values($1,'gift',now(),now()+interval '30 days')", [id[name]])
  await premium('an'), await premium('binh')
  /** What the tool answered, with the ticket as the Studio that sends uses it: the delivery's id goes into the address, the
   *  part after the dot opens the door. */
  const split = ({ ticket, ...d }) => {
    if (ticket) assert.match(ticket, new RegExp(`^${d.delivery}\\.aaat_[\\w-]{43}$`))
    return ticket ? { ...d, ticket: ticket.split('.')[1] } : d
  }
  /** An agent of a person, connected; `may`: 'edit' or 'look'. */
  async function agent(person, client = CODE, fields = {}, mode = 'auto') {
    const begun = begin(client, BACK), token = (await begun.token(await allow(person, begun, { which: 'all', may: 'edit', ...fields }))).json.access_token
    const { client: c, call } = await connect(token, mode)
    return { token, offered: (await c.listTools()).tools.map((t) => t.name), call, receive: (args) => call('receive_project', args), done: async (args) => { const r = await call('receive_project', args); assert.equal(r.refused, undefined, r.refused); return split(r.data) } }
  }
  /** Calls with a ticket. */
  const door = (d, ticket = d.ticket) => {
    const go = (path, more = {}) => ask(port, `/api/v1/deliveries/${d.delivery}${path}`, { ...more, headers: { ...(ticket && { Authorization: 'Bearer ' + ticket }), ...more.headers } })
    return {
      go, how: () => go(''),
      list: (list, headers = {}) => go('', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof list === 'string' ? list : JSON.stringify(list) }),
      file: (hash, body, headers = {}) => go('/files/' + hash, { method: 'POST', headers: { 'Content-Length': body.length, ...headers }, body }),
      finish: () => go('/finish', { method: 'POST', headers: { 'Content-Length': 0 } }),
    }
  }
  const fault = async (r) => { const { status, json, text } = await r; return [status, json.code ?? text] }
  const good = async (r) => { const { status, json, text } = await r; assert.equal(status, 200, text + it.said); return json }
  const listedOn = (r) => /name="listed" value="([^"]+)"/.exec(r.text)?.[1]
  /** What the Studio on the computer sends its user's browser with. */
  const words = [], word = () => words[words.push(randomBytes(32).toString('base64url')) - 1]
  const WORD = '__Host-studio.computer', computerOf = async (d) => (await rows('select computer from people.deliveries where id=$1', d.delivery))[0].computer
  const yes = async (person, d) => person.form('/arriving/' + d.delivery, { do: 'yes', listed: listedOn(await person.visit('/arriving/' + d.delivery)) ?? '' })
  /** The files whose name has this in it; `all`: also what was taken away and is still kept for a time. */
  const objects = async (project, all = false) => JSON.parse(await run(['--input-type=module', '-e', `
    import { Objects } from './apps/api/bucket.ts'
    console.log(JSON.stringify((await new Objects(${JSON.stringify(db.s3)}).versions()).filter((v) => ${all} || (v.here && !v.mark)).map((v) => v.name).filter((n) => n.includes('${project}'))))`]))
  const projectOf = async (d) => (await rows('select project from people.deliveries where id=$1', d.delivery))[0].project
  const everything = async (d, it) => { for (const [h, b] of it.files) await good(door(d).file(h, b)) }

  // ---- Who is offered it: a program that may edit, in an account with Premium, with every project.
  const claude = await agent(an), few = await agent(binh, OTHER, { which: 'some', project: (await binh.send('/__studio/projects', { name: 'Của Bình' })).id })
  assert(claude.offered.includes('receive_project') && claude.offered.includes('make_project') && claude.offered.includes('add_model'))
  assert(few.offered.includes('receive_project') && !few.offered.includes('make_project')) // into its own project it may bring
  assert.match((await few.receive({ name: 'Mới' })).refused, /ALL_PROJECTS/)
  for (const a of [await agent(cuc), await agent(binh, CODE, { may: 'look' })]) assert(!a.offered.includes('receive_project') && !a.offered.includes('add_model') && !a.offered.includes('undo_changes'))
  assert.match((await claude.receive({})).refused, /Give one of the three/)
  assert.match((await claude.receive({ delivery: randomUUID() })).refused, /no project was made[\s\S]*DELIVERY_GONE/)

  // ---- The way. The name is free, one is under way at a time, and the ticket is kept nowhere.
  const forest = (await an.send('/__studio/projects', { name: 'Rừng' })).id
  assert.match((await claude.receive({ name: ' rừng ' })).refused, /NAME_TAKEN/)
  const old = await claude.done({ name: 'Bến cảng' }), d = await claude.done({ name: 'Bến cảng' }) // it lost the first ticket
  assert.deepEqual([d.state, d.name, d.account, d.page, /send_project/.test(d.next)], ['open', 'Bến cảng', 'An', `${SITE}/arriving/${d.delivery}`, true])
  assert.equal((await good(door(old).how())).state, 'ended')
  assert.deepEqual(await fault(door(old).list(packed('x', []).list)), [409, 'DELIVERY_OVER'])
  assert(!JSON.stringify(await rows('select * from people.deliveries')).includes(d.ticket.slice(5)))
  assert.match((await claude.done({ delivery: d.delivery })).next, /if it is lost, the program that opened this delivery opens a new one/)
  const second = await agent(an, OTHER)
  assert.match((await second.receive({ name: 'Khác' })).refused, /DELIVERY_OPEN/)

  // The ticket opens this delivery and nothing else, and nothing else opens the delivery.
  const { ticket } = d, binhs = await agent(binh), his = await binhs.done({ name: 'Bến cảng' }) // his own may have the name
  const key = /<code>(aaas_[\w-]{43})<\/code>/.exec((await an.form('/programs', { do: 'make', name: 'Thử', days: '30', which: 'all', may: 'edit' })).text)[1]
  for (const other of ['', 'x', key, claude.token, his.ticket, old.ticket, `${d.delivery}.${ticket}`]) assert.deepEqual(await fault(door(d, other).how()), [401, 'TICKET_REFUSED'])
  assert.deepEqual(await fault(an.ask('/api/v1/deliveries/' + d.delivery)), [401, 'TICKET_REFUSED'])
  assert.deepEqual(await fault(door({ delivery: randomUUID(), ticket }).how()), [401, 'TICKET_REFUSED'])
  for (const path of ['/api/v1', '/mcp', '/__studio/projects', '/api/v1/deliveries', `/api/v1/deliveries/${d.delivery}/list`]) assert.equal((await ask(port, path, { method: path === '/mcp' ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + ticket } })).status, 401, path)
  const first = await good(door(d).how())
  assert.deepEqual([first.state, first.account, first.missing, first.computer, first.listed], ['open', { id: id.an, name: 'An', email: 'a…@example.com' }, undefined, null, null])

  // ---- The word. It proves that a browser on the computer that sends is signed in to the account of the ticket.
  const to = '/arriving/' + d.delivery, w1 = word()
  /** A browser with a word, at the address without it. */
  const sent = async (b, w, at = to) => {
    const r = await b.visit(`${at}?computer=${w}`)
    assert.deepEqual([r.status, r.headers.location, r.text], [303, at, ''])
    return r
  }
  // She is not signed in on this computer: the word is in no address and on no page on the way, and still there afterwards.
  const away = browser()
  await sent(away, w1)
  assert.equal(away.jar.get(WORD), `${d.delivery}.${w1}`)
  const asks = await away.visit(to), signIn = await away.visit(asks.headers.location)
  assert.deepEqual([asks.status, asks.headers.location, JSON.stringify([asks.headers, signIn.headers, signIn.text]).includes(w1)], [302, '/sign-in?to=' + encodeURIComponent(to), false])
  assert.equal(await computerOf(d), null)
  assert.equal(new URL(await away.through('google', 'an', { to }), SITE).href, SITE + to)
  assert.equal(await computerOf(d), null) // signed in is not enough: the page has to open
  // The page waits for the list. While it does, a second one is answered at once.
  let over = false
  const slowly = away.visit(to).then((r) => ((over = true), r))
  for (let i = 0; i < 100 && !(await computerOf(d)); i++) await new Promise((r) => setTimeout(r, 50))
  const proven = await good(door(d).how())
  assert.deepEqual([proven.computer, proven.state], [sha(w1), 'open'])
  assert.match((await away.visit(to)).text, /sắp gửi danh sách/)
  assert.equal(over, false)
  const early = packed('Harbour', [['Kiếm sớm', glb('Sớm')]]).list
  assert.equal((await good(door(d).list(early))).listed, print(early))
  const came = await slowly
  assert.deepEqual([came.status, /Kiếm sớm/.test(came.text), listedOn(came), away.jar.has(WORD)], [200, true, print(early), false])
  assert.match(came.text, /Vào tài khoản<\/dt><dd><bdi>An<\/bdi>, an@example\.com[\s\S]*sẽ nhớ đây là tài khoản của bạn[\s\S]*value="yes"/)
  assert(!came.text.includes(sha(w1)) && !came.text.includes(w1))
  await sql.query("update people.deliveries set state='open',list=null,list_hash=null,computer=null where id=$1", [d.delivery])

  // Not hers, or no word at all: nothing is written, and nothing stays in the browser.
  const w2 = word()
  await sent(binh, w2)
  const wrongOne = await binh.visit(to)
  assert.deepEqual([wrongOne.status, binh.jar.has(WORD), await computerOf(d), await computerOf(his)], [404, false, null, null])
  assert.match(wrongOne.text, /Không có gì đang được gửi tới tài khoản này[\s\S]*Bạn đang đăng nhập là Bình, binh@example\.com\.[\s\S]*bảo agent dừng lại/)
  assert.match((await binh.visit(to + '?lang=en')).text, /Nothing is on its way to this account[\s\S]*You are signed in as Bình, binh@example\.com\.[\s\S]*somebody else may want your project/)
  binh.jar.delete('lang')
  for (const [at, w] of [[to, 'x'], [to, ''], [to, w2 + 'x'], [to, w2.slice(1) + '%3B'], ['/arriving/x', w2], [to.toUpperCase().replace('/ARRIVING', '/arriving'), w2]]) assert.equal((await sent(an, w, at)).headers['set-cookie'], undefined, `${at} ${w}`)
  // One for another delivery waits for its own page; one for a delivery that is over is of no use to anybody.
  an.jar.set(WORD, `${old.delivery}.${w2}`)
  assert.equal((await an.visit('/arriving/' + randomUUID())).status, 404)
  assert.equal(an.jar.has(WORD), true)
  assert.match((await an.visit('/arriving/' + old.delivery)).text, /đã kết thúc/)
  assert.deepEqual([an.jar.has(WORD), await computerOf(old), await computerOf(d)], [false, null, null])

  // The list. Whatever is wrong with it is said before a file comes.
  const shared = { scope: 'redistributable', author: 'Lan <i>', source: '', licence: 'CC BY' }
  const sword = glb('Kiếm'), pack = packed('Harbour', [['Kiếm <b>', sword], ['Áo choàng', glb('Áo', 300_000), shared], ['Kiếm đôi', sword]]), { list } = pack
  const since = Date.now()
  assert.match((await an.visit('/arriving/' + d.delivery)).text, /Đưa Bến cảng lên đây\?[\s\S]*sắp gửi danh sách/)
  assert(Date.now() - since > 9000) // it waited for the list, and not for ever
  assert.deepEqual(await fault(door(d).list(list, { 'Content-Type': 'text/plain' })), [415, 'BAD_TYPE'])
  assert.deepEqual(await fault(door(d).list('{')), [422, 'BAD_INPUT'])
  assert.deepEqual(await fault(door(d).list('x'.repeat(2_000_001))), [413, 'BODY_LIMIT'])
  assert.deepEqual(await fault(door(d).list({ ...list, project: 'harbour' })), [422, 'BAD_INPUT'])
  assert.deepEqual(await fault(door(d).list({ ...list, format: 3 })), [422, 'DELIVERY_NEWER'])
  // As far as the rows know, the account is nearly full.
  const inHers = (q) => sql.query(`begin; set local app.tenant='${id.an}'; ${q}; commit`), NONE = '0'.repeat(64)
  const inTenant = async (q) => (await inHers(q)).findLast((r) => r.command === 'SELECT').rows
  const fill = (project, bytes) => inHers(`insert into blobs(project,hash,bytes) values('${project}','${NONE}',${bytes})`), empty = () => inHers(`delete from blobs where hash='${NONE}'`)
  const big = { ...list, models: Array.from({ length: 100 }, (_, i) => ({ ...list.models[0], id: 'local-' + randomUUID(), hash: sha('big ' + i), bytes: 89e6 })) }
  await fill(forest, PLANS.premium.storage - 5e9)
  assert.deepEqual(await fault(door(d).list(big)), [409, 'PLAN_STORAGE'])
  await empty()
  // As many projects as the plan allows: said when it is opened, and again when the last place went in between.
  const projects = (n) => inHers(n ? `insert into projects(id,created) select 'local-000000'||i||'-0000-4000-8000-000000000000',0 from generate_series(10,${9 + n}) i; insert into editor_projects(project,name) select id,id from projects where id like 'local-000000%'` : `delete from editor_projects where project like 'local-000000%'; delete from projects where id like 'local-000000%'`)
  await projects(PLANS.premium.projects - 1)
  assert.deepEqual(await fault(door(d).list(list)), [409, 'PLAN_PROJECTS'])
  assert.match((await claude.receive({ name: 'Nữa' })).refused, /PLAN_PROJECTS/)
  await projects(0)
  assert.deepEqual(await fault(door(d).finish()), [409, 'DELIVERY_WAITS'])
  const [h] = pack.files.keys(), one = pack.files.get(h)
  assert.deepEqual(await fault(door(d).file(h, one)), [409, 'DELIVERY_WAITS'])
  const listed = await good(door(d).list(list))
  assert.deepEqual([listed.state, listed.missing, listed.listed], ['listed', undefined, print(list)])
  assert.deepEqual(await fault(door(d).file(h, one)), [409, 'DELIVERY_WAITS']) // the list alone is no yes
  const waits = await claude.done({ delivery: d.delivery })
  assert.deepEqual([waits.state, waits.ticket, /Nobody can do it for them/.test(waits.next)], ['listed', undefined, true])

  // ---- The yes. The person reads what comes, and what a program wrote is only text.
  const shown = await an.visit('/arriving/' + d.delivery)
  assert.match(shown.text, /Claude Code[\s\S]*claude\.example[\s\S]*Kiếm &#60;b&#62;[\s\S]*Chỉ dùng ở đây[\s\S]*Áo choàng[\s\S]*Được chia sẻ, <bdi>Lan &#60;i&#62;<\/bdi>, <bdi>CC BY<\/bdi>[\s\S]*Harbour[\s\S]*Chỉ đồng ý nếu chính bạn/)
  assert(!shown.text.includes('<b>') && !shown.text.includes(ticket))
  assert(/Vào tài khoản/.test(shown.text) && !/sẽ nhớ đây là tài khoản/.test(shown.text)) // no word came: nothing will be remembered
  assert.equal(listedOn(shown), print(list))
  // Each visit has a word of its own, and the last one counts.
  for (const w of [word(), word()]) {
    await sent(an, w)
    assert.match((await an.visit(to)).text, /sẽ nhớ đây là tài khoản/)
    assert.equal((await good(door(d).how())).computer, sha(w))
  }
  assert.match((await an.visit('/programs')).text, new RegExp(`Đang được chuyển[\\s\\S]*Bến cảng[\\s\\S]*/arriving/${d.delivery}`))
  for (const r of [await binh.visit('/arriving/' + d.delivery), await an.visit('/arriving/' + randomUUID()), await an.visit('/arriving/x')]) assert.deepEqual([r.status, /Bến cảng|Kiếm/.test(r.text)], [404, false])
  assert.equal((await browser().visit('/arriving/' + d.delivery)).headers.location, '/sign-in?to=' + encodeURIComponent('/arriving/' + d.delivery))
  assert.equal((await binh.form('/arriving/' + d.delivery, { do: 'yes', listed: listedOn(shown) })).status, 404)
  assert.equal((await an.form('/arriving/' + d.delivery, { do: 'yes', listed: listedOn(shown) }, { Origin: 'https://evil.example' })).status, 403)
  // Only her browser says yes: not the ticket, not a program's token, not a key, not nobody.
  for (const other of [ticket, claude.token, key, ''])
    assert.equal((await ask(port, '/arriving/' + d.delivery, { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/x-www-form-urlencoded', ...(other && { Authorization: 'Bearer ' + other }) }, body: new URLSearchParams({ do: 'yes', listed: listedOn(shown) }).toString() })).status, 401)
  const hours = async (x = d) => Math.round((await rows('select extract(epoch from until-now())/360 h from people.deliveries where id=$1', x.delivery))[0].h) / 10
  const state = async (x = d) => (await rows('select state from people.deliveries where id=$1', x.delivery))[0].state
  // Another list comes while she reads: her yes was to the first one.
  assert.equal(await state(), 'listed')
  await sql.query("update people.deliveries set until=now()+interval '5 minutes' where id=$1", [d.delivery])
  assert.equal((await good(door(d).list({ ...list, name: 'Another' }))).listed, print({ ...list, name: 'Another' })) // who sent the first one sees that it is not theirs
  assert.equal(await hours(), 1)
  const stale = await an.form('/arriving/' + d.delivery, { do: 'yes', listed: listedOn(shown) })
  assert.deepEqual([stale.status, /Danh sách đã đổi/.test(stale.text), await state()], [400, true, 'listed'])
  await sql.query("update people.deliveries set made_at=now()-interval '23 hours 30 minutes' where id=$1", [d.delivery])
  await good(door(d).list(list))
  assert.equal(await hours(), 0.5) // a day at most, however often another list comes
  assert.deepEqual([(await yes(an, d)).status, await state(), await hours()], [303, 'agreed', 24])
  assert.match((await claude.receive({ name: 'Bến khác' })).refused, /DELIVERY_OPEN/) // nor does the program itself end what she said yes to
  assert.equal(await state(), 'agreed')
  assert.deepEqual(await fault(door(d).list({ ...list, name: 'Another' })), [409, 'DELIVERY_AGREED'])
  const agreed = await good(door(d).list(list)) // the same one again: the answer was lost
  assert.deepEqual([agreed.state, new Set(agreed.missing)], ['agreed', new Set(pack.files.keys())])

  // ---- The files. Only what was said, whole, once.
  const bent = Buffer.from(sword); bent[bent.length - 2] ^= 1
  const s = sha(sword)
  assert.deepEqual(await fault(door(d).finish()), [409, 'DELIVERY_FILES'])
  assert.deepEqual(await fault(door(d).file(s, bent)), [422, 'DELIVERY_FILE'])
  assert.deepEqual(await fault(door(d).file(s, Buffer.concat([sword, sword]))), [422, 'DELIVERY_FILE'])
  assert.deepEqual(await fault(door(d).file(sha('other'), sword)), [404, 'DELIVERY_UNLISTED'])
  assert.deepEqual(await fault(door(d).go('/files/' + s, { method: 'POST', headers: { 'Transfer-Encoding': 'chunked' }, body: sword })), [413, 'BODY_LIMIT'])
  assert.deepEqual(await fault(door(d).file(s, sword, { 'Content-Encoding': 'gzip' })), [413, 'BODY_LIMIT'])
  assert.deepEqual(await fault(door(d).go('/files/' + s)), [405, 'BAD_METHOD'])
  await new Promise((over) => { // the lines are cut half way
    const req = http.request({ host: '127.0.0.1', port, path: `/api/v1/deliveries/${d.delivery}/files/${s}`, method: 'POST', headers: { Host: 'studio.test', Authorization: 'Bearer ' + ticket, 'Content-Length': sword.length } })
    req.on('error', over).on('close', over)
    req.write(sword.subarray(0, 40), () => setTimeout(() => req.destroy(), 100))
  })
  assert.deepEqual(await objects(await projectOf(d)), [])
  const after1 = await good(door(d).file(s, sword)), after2 = await good(door(d).file(s, sword))
  assert.deepEqual([after1.missing.length, after2.missing], [2, after1.missing])
  assert.equal((await claude.done({ delivery: d.delivery })).missing, 2)
  assert.match((await an.visit('/arriving/' + d.delivery)).text, /Còn 2 tệp chưa tới/)
  assert.equal((await an.get('/__studio/projects')).json.some((p) => p.name === 'Bến cảng'), false) // nothing half there
  await everything(d, pack)
  assert.deepEqual((await good(door(d).how())).missing, [])
  assert.match((await an.visit('/arriving/' + d.delivery)).text, /mọi tệp đã tới[\s\S]*một bước hoàn tất/)

  // ---- It is put in place once, also when that is asked twice at the same time and again.
  const ends = await Promise.all(Array.from({ length: 6 }, () => good(door(d).finish()))), again = await good(door(d).finish())
  assert.equal(again.state, 'done')
  for (const e of ends) assert.deepEqual(e, again)
  const p = again.project, stored = (await an.get(`/__studio/projects/${p}/editor`)).json
  assert.equal(again.open, `${SITE}/studio?project=${p}`)
  assert.deepEqual([stored.revision, stored.state.note, stored.state.cues, stored.state.view, stored.state.models.map((m) => [m.id, m.label, m.rev])], [again.revision, 'Ghi chú của Harbour', { parry: 0.4 }, '', list.models.map((m) => [m.id, m.label, 1])])
  const file = await an.get(`/__studio/projects/${p}/models/${list.models[1].id}?rev=1`)
  assert.deepEqual([file.status, sha(file.bytes)], [200, list.models[1].hash])
  assert.deepEqual((await an.get('/__studio/projects')).json.filter((x) => x.name === 'Bến cảng').map((x) => x.id), [p])
  assert.equal((await good(door(d).file(s, sword))).state, 'done') // late, and nothing happens
  const here = await claude.done({ delivery: d.delivery })
  assert.deepEqual([here.state, here.project, here.open], ['done', p, again.open])
  assert.match((await an.visit('/arriving/' + d.delivery)).text, /Bến cảng đã ở đây[\s\S]*Mở dự án/)
  // As every new project it is closed to agents, and its history says who brought it.
  assert.deepEqual(await fault(ask(port, `/api/v1/projects/${p}/changes`, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': 'k-1' }, body: JSON.stringify({ changes: [{ change: 'note', text: 'x' }] }) })), [403, 'AGENTS_LOOK_ONLY'])
  const history = (await ask(port, `/api/v1/projects/${p}/history`, { headers: { Authorization: 'Bearer ' + key } })).json
  assert.deepEqual(history.revisions.map((r) => [r.by, r.action]), [['Claude Code', 'deliver']])
  assert.deepEqual(await inTenant(`select scope from rights where project='${p}' and asset like 'local-%' order by scope`), [{ scope: 'private' }, { scope: 'private' }, { scope: 'redistributable' }])
  assert.match((await claude.receive({ name: 'Bến cảng' })).refused, /NAME_TAKEN/)

  // ---- What ends it: the person, the program's rights, Premium, the time.
  // ---- Again, into the project that is there.
  {
    const editor = `/__studio/projects/${p}/editor`, now = async () => (await an.get(editor)).json
    const save = async (change) => {
      const { revision, state } = await now()
      for (const old of ['cues', 'presets', 'shaders', 'prism']) delete state[old]
      change(state)
      return an.send(editor, { action: 'save', base: revision, state })
    }
    assert.match((await claude.receive({ project: p })).refused, /AGENTS_LOOK_ONLY/)
    await an.send(editor, { action: 'agents', may: 'edit' })
    assert.match((await binhs.receive({ project: p })).refused, /NOT_FOUND/)
    assert.match((await few.receive({ project: 'harbour' })).refused, /NOT_FOUND/)
    assert.match((await claude.receive({ project: p, name: 'x' })).refused, /Give one of the three/)
    await save((d) => { d.extensions['cue-levels'].data = { parry: 0.9, dash: 1.2 }; d.note = 'Chỉ có ở đây' })

    // On the computer: two other levels, one more, the sword is another file, the cloak is gone, the third may be shared now,
    // and an effect whose data is none: it is words on the page, and nothing else.
    const doc = JSON.parse(pack.files.get(list.document.hash)), [one, two, three] = list.models, sharp = glb('Kiếm bén')
    Object.assign(doc, {
      cues: { parry: 0.1, dash: 0.3, clang: 0.5 }, models: doc.models.filter((m) => m.id !== two.id),
      extensions: { ...doc.extensions, 'vfx.placed': { version: 1, data: JSON.stringify({ aa: { effect: 'fire', item: 'crane', clip: { html: '<img src=x>' } }, bb: null, cc: { effect: { html: '<img src=y>' } } }) } },
    })
    const document = Buffer.from(JSON.stringify(doc)), from = 'local-' + randomUUID()
    const next = { ...list, document: { hash: sha(document), bytes: document.length }, models: [{ ...one, hash: sha(sharp), bytes: sharp.length }, { ...three, rights: { ...shared, author: 'Mai & Lan' } }], into: { project: p, from, since: list.document.hash, without: [] } }
    const d = await claude.done({ project: p }), page = '/arriving/' + d.delivery
    assert.deepEqual([d.state, d.name], ['open', 'Bến cảng'])
    assert.equal((await good(door(d).how())).into, p)
    assert.deepEqual(await fault(door(d).list(list)), [409, 'DELIVERY_ELSEWHERE'])
    assert.deepEqual(await fault(door(d).list({ ...next, into: { ...next.into, from: 'harbour' } })), [409, 'DELIVERY_ELSEWHERE'])
    // Another list before it, with its document: that goes when this one takes its place.
    const early = Buffer.from(JSON.stringify({ ...doc, note: 'Sớm hơn' })), first = { ...next, document: { hash: sha(early), bytes: early.length } }
    await good(door(d).list(first))
    await good(door(d).file(first.document.hash, early))
    const documents = async () => (await objects(p)).filter((f) => f.includes('/delivered/')).map((f) => f.split('/').at(-1).replace('.json', '')).sort()
    assert.deepEqual(await documents(), [list.document.hash, first.document.hash].sort())
    assert.deepEqual((await good(door(d).list(next))).missing, [next.document.hash])
    assert.deepEqual(await documents(), [list.document.hash])
    assert.deepEqual(await fault(door(d).file(sha(sharp), sharp)), [409, 'DELIVERY_WAITS']) // a model only after the yes
    assert.deepEqual((await good(door(d).file(next.document.hash, document))).missing, [])

    const seenOn = (r) => /name="seen" value="([^"]+)"/.exec(r.text)?.[1], say = async (more) => an.form(page, { do: 'yes', listed: print(next), seen: seenOn(await an.visit(page)) ?? '', ...more })
    const shown = await an.visit(page), text = shown.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    assert.match(text, /Đưa thay đổi vào Bến cảng\?/)
    assert.match(text, /Những gì sẽ đổi ở đây Model Áo choàng bỏ đi Model Kiếm &#60;b&#62; tệp khác Model Kiếm đôi Được chia sẻ, Mai &#38; Lan , CC BY Mức âm của clang từ như gốc thành 50 %.*Tệp sẽ tới.*Cả hai bên đều đã đổi.*parry.*Từ máy của bạn: 10 %.*Như đang có ở đây: 90 %.*dash.*Từ máy của bạn: 30 %.*Như đang có ở đây: 120 %/, text)
    assert.match(text, /Hiệu ứng fire trên crane mới/)
    assert(!/<img/.test(shown.text))
    assert.match(text, /Những gì giữ nguyên như ở đây.*Ghi chú của dự án “ Chỉ có ở đây ”/)
    assert(!/Đó sẽ là một dự án mới/.test(text))
    const open = await say({})
    assert.deepEqual([open.status, /Còn một câu hỏi/.test(open.text)], [400, true])
    await save((d) => { d.labels = { crane: 'Người gác' } })
    assert.equal((await say({ q0: 'here', q1: 'here' })).status, 303, 'what is only here is no question, and the page was read again')
    // After the yes the same level is changed here once more: she is asked again, and nothing is written before.
    await good(door(d).file(sha(sharp), sharp))
    await save((d) => { d.extensions['cue-levels'].data = { parry: 0.8, dash: 1.2 } })
    const day = (await good(door(d).how())).until, before = (await now()).revision, back = await good(door(d).finish())
    assert.deepEqual([back.state, (await now()).revision], ['listed', before])
    // What she had chosen for the other level still counts. She has a day again, also when the computer sends its list once more.
    const reads = (await an.visit(page)).text
    assert.match(reads, /Bạn đã đồng ý\. Từ lúc đó/)
    assert.equal(reads.match(/<fieldset>/g).length, 1)
    await good(door(d).list(next))
    assert(Date.parse((await good(door(d).how())).until) >= Date.parse(day) && Date.parse(day) > Date.now() + 23 * 3600e3)
    const old = seenOn(shown)
    assert.match((await say({ q0: 'here', seen: old })).text, /Danh sách đã đổi/)
    assert.equal((await say({ q0: 'here' })).status, 303)
    const ends = await Promise.all([1, 2, 3].map(() => good(door(d).finish()))), done = await now()
    assert.deepEqual(ends.map((e) => [e.state, e.revision, e.project]), Array(3).fill(['done', before + 1, p]))
    assert.deepEqual([done.revision, done.state.note, done.state.cues, done.state.labels], [before + 1, 'Chỉ có ở đây', { parry: 0.1, dash: 0.3, clang: 0.5 }, { crane: 'Người gác' }])
    assert.deepEqual(done.state.models.map((m) => [m.id, m.rev]), [[one.id, 2], [three.id, 2]])
    assert.match((await an.visit(page)).text, /đã có các thay đổi/)
    const work = await an.send(editor, { action: 'agents' })
    assert.deepEqual([work.changes[0].by, work.changes[0].undo, work.changes[0].changes.length], ['Claude Code', true, 9])
    await an.send(editor, { action: 'undo', revision: before + 1 })
    const undone = await now()
    assert.deepEqual([undone.state.cues, undone.state.models.map((m) => [m.id, m.rev]).sort()], [{ parry: 0.8, dash: 1.2 }, list.models.map((m) => [m.id, 1]).sort()])
    // The same once more: taken back here, it stays so; the page says that, and no revision is made.
    const same = await claude.done({ project: p }), again = { ...next, into: { ...next.into, since: next.document.hash } }, its = '/arriving/' + same.delivery
    await good(door(same).list(again))
    const still = await an.visit(its), words = still.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    assert.match(words, /Không có gì đổi\. Những gì giữ nguyên như ở đây.*Mức âm của parry 80 %/)
    assert(!/mọi thứ đã có ở đây/.test(words), words)
    assert.equal((await an.form(its, { do: 'yes', listed: print(again), seen: seenOn(still) })).status, 303)
    assert.deepEqual([(await good(door(same).finish())).state, (await now()).revision], ['done', undone.revision])
    assert.match((await an.visit(its)).text, /giữ nguyên/)
    // The night's work with files that are old: a document that nothing came of goes, also of a project that nothing ever came into.
    await an.send('/__studio/projects/harbour/editor', { action: 'agents', may: 'edit' })
    const none = await claude.done({ project: 'harbour' })
    await an.form('/arriving/' + none.delivery, { do: 'stop' })
    await sql.query("update people.deliveries set until=now()-interval '2 hours' where id=$1", [none.delivery])
    // One is under way that is compared with an older one than those: that stays as long as it is needed.
    const live = await claude.done({ project: p }), older = 'f'.repeat(64)
    await good(door(live).list({ ...again, into: { ...again.into, since: older } }, { 'Studio-Last': same.delivery }))
    assert.deepEqual(await rows('select last from people.deliveries where id=$1', live.delivery), [{ last: same.delivery }])
    const gone = [], stray = 'e'.repeat(64), beside = (where) => [list.document.hash, next.document.hash, older, stray].map((h) => ({ name: `${where}/${h}.json`, bytes: 9, at: 0 }))
    await new Deliveries(sql).sweep(id.an, { store: { files: { list: async (where) => (where.endsWith('/delivered') ? beside(where) : []), remove: async (name) => gone.push(name) } } })
    assert.deepEqual(gone.map((n) => n.split('/').slice(-3)).sort(), [...[list.document.hash, next.document.hash, older, stray].map((h) => ['harbour', 'delivered', h + '.json']), [p, 'delivered', stray + '.json']].sort())
    assert.deepEqual(await rows('select 1 from people.deliveries where id=$1', none.delivery), [])
    await an.form('/arriving/' + live.delivery, { do: 'stop' })
    // What both sides had the last time is what the delivery left that the computer names. Two can have the same document and
    // other characters. Who names none, and may be either computer, is believed only what is the same in all of them.
    const twin = 'd'.repeat(64), of = (lan) => ({ c_lan: { label: 'Lan', print: lan }, c_mai: { label: 'Mai', print: 'm' } }), known = new Deliveries(sql), project = 'local-' + randomUUID()
    const row = async (day, back, models) => (await rows("insert into people.deliveries(account,program,project,name,hash,state,revision,joins,back,document,models,until,done_at) values($1,'x',$2,'x',$3,'done',1,true,$4,$5,$6,now()+interval '1 day',$7) returning id", id.an, project, randomUUID(), back, twin, JSON.stringify(models), day))[0].id
    const first1 = await row('2026-12-01', false, of('old')), sent2 = await row('2026-12-02', false, of('new')), prints = async (last) => Object.fromEntries(Object.entries((await known.since(id.an, project, twin, last)).models).map(([c, m]) => [c, m.print]))
    assert.deepEqual([await prints(first1), await prints(sent2), await prints()], [{ c_lan: 'old', c_mai: 'm' }, { c_lan: 'new', c_mai: 'm' }, { c_lan: 'new', c_mai: 'm' }])
    const laptop = await row('2026-12-03', true, of('newest'))
    assert.deepEqual([await prints(first1), await prints(laptop), await prints(), await prints(randomUUID())], [{ c_lan: 'old', c_mai: 'm' }, { c_lan: 'newest', c_mai: 'm' }, { c_mai: 'm' }, { c_mai: 'm' }])
    assert.equal(await known.since(id.binh, project, twin, first1), undefined)
    await sql.query('delete from people.deliveries where project=$1', [project])
    // As the tests below know it.
    await an.send(editor, { action: 'agents', may: 'look' })
  }

  const small = packed('Nhỏ', [['Khiên', glb('Khiên')]])
  const upTo = async (state, a = claude, person = an) => {
    const d = await a.done({ name: 'Thử ' + randomUUID().slice(0, 8) })
    if (state !== 'open') await good(door(d).list(small.list))
    if (state === 'agreed') assert.equal((await yes(person, d)).status, 303)
    return d
  }
  const stopped = await upTo('agreed'), [first1, last] = small.files
  await good(door(stopped).file(...first1))
  await an.form('/arriving/' + stopped.delivery, { do: 'stop' })
  assert.deepEqual([await fault(door(stopped).file(...last)), await fault(door(stopped).finish()), await fault(door(stopped).list(small.list))], Array(3).fill([409, 'DELIVERY_OVER']))
  assert.match((await an.visit('/arriving/' + stopped.delivery)).text, /đã kết thúc/)
  assert.equal((await claude.done({ delivery: stopped.delivery })).state, 'ended')
  assert.deepEqual(await rows('select list from people.deliveries where id=$1', stopped.delivery), [{ list: null }])

  // What can never be put in place ends it, in the words of the refusal, and the same program begins again at once.
  const model = (bytes, rights) => packed('Hỏng', [['Mẫu', bytes, rights]]), of = (more) => glbOf(`{"asset":{"version":"2.0"},"scenes":[],${more}}`)
  const documentWith = (change) => {
    const { list } = small, document = Buffer.from(JSON.stringify(change(JSON.parse([...small.files.values()][0])))), hash = sha(document)
    return { list: { ...list, document: { hash, bytes: document.length } }, files: new Map([[hash, document]]) }
  }
  for (const [it, says, which] of [
    [documentWith((doc) => ({ ...doc, weather: 'rain' })), 'DELIVERY_NEWER', 0],
    [documentWith((doc) => ({ ...doc, models: [] })), 'DELIVERY_MISMATCH', 0],
    [model(Buffer.from('no model at all, only words')), 'INVALID_GLB', 1],
    [model(of('"images":[{"uri":"https://example.com/x.png"}]')), 'EXTERNAL_URI', 1],
    [model(of(`"extras":${'['.repeat(2000)}${']'.repeat(2000)}`)), 'JSON_LIMIT', 1],
    [model(of('"extensions":{"VRMC_vrm":{"meta":{"authors":["Mai"],"licenseUrl":"https://vrm.dev/licenses/1.0/"}}}'), shared), 'RIGHTS_FORBIDDEN', 1],
  ]) {
    const d = await claude.done({ name: 'Hỏng' })
    await good(door(d).list(it.list))
    assert.equal((await yes(an, d)).status, 303)
    assert.equal((await fault(door(d).file(...[...it.files][which])))[1], says)
    assert.deepEqual([(await good(door(d).how())).state, await fault(door(d).finish())], ['ended', [409, 'DELIVERY_OVER']], says)
    assert.deepEqual(await rows('select list from people.deliveries where id=$1', d.delivery), [{ list: null }])
  }

  // The same while the project is being put in place: the account's store is held, the call waits for it, and what allowed it
  // goes in between.
  const late = async (d, change) => {
    const held = await sql.connect()
    try {
      await held.query('begin')
      await held.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [id.an])
      const end = fault(door(d).finish())
      for (let i = 0; i < 100 && !(await rows("select 1 from pg_locks where locktype='advisory' and not granted")).length; i++) await new Promise((r) => setTimeout(r, 50))
      await change()
      await held.query('commit')
      return await end
    } finally {
      held.release()
    }
  }
  const set = (what) => sql.query(`update people.consents set ${what} where user_id=$1 and client_id=$2`, [id.an, CODE])
  for (const [change, back, says] of [
    [(d) => an.form('/arriving/' + d.delivery, { do: 'stop' }), undefined, [409, 'DELIVERY_OVER']],
    [() => set('edits=false'), () => set('edits=true'), [403, 'PROGRAM_LOOKS']],
    [() => set(`projects='{${forest}}'`), () => set('projects=null'), [403, 'ALL_PROJECTS']],
    [() => sql.query("update people.grants set ends=now()-interval '20 days', starts=now()-interval '40 days' where account=$1", [id.an]), () => premium('an'), [403, 'PLAN_EDITS']],
    [(d) => sql.query("update people.deliveries set until=now()-interval '1 second' where id=$1", [d.delivery]), undefined, [409, 'DELIVERY_OVER']],
    [() => sql.query('update people.accounts set blocked_at=now() where id=$1', [id.an]), () => sql.query('update people.accounts set blocked_at=null where id=$1', [id.an]), [409, 'DELIVERY_OVER']],
  ]) {
    const d = await upTo('agreed')
    await everything(d, small)
    assert.deepEqual(await late(d, () => change(d)), says)
    await back?.()
    assert.deepEqual(await inTenant(`select id from projects where id='${await projectOf(d)}'`), [])
    await an.form('/arriving/' + d.delivery, { do: 'stop' })
  }

  const cut = await upTo('agreed')
  await everything(cut, small)
  const let_ = (may) => an.form('/programs', { do: 'let-program', client: CODE, may })
  await let_('look')
  assert.deepEqual(await fault(door(cut).finish()), [403, 'PROGRAM_LOOKS'])
  await let_('edit')
  await sql.query("update people.grants set ends=now()-interval '20 days', starts=now()-interval '40 days' where account=$1", [id.an])
  assert.deepEqual(await fault(door(cut).finish()), [403, 'PLAN_EDITS'])
  await premium('an')
  await sql.query("update people.deliveries set until=now()-interval '1 second' where id=$1", [cut.delivery])
  assert.deepEqual(await fault(door(cut).finish()), [401, 'TICKET_REFUSED'])
  assert.equal((await claude.done({ delivery: cut.delivery })).state, 'ended')
  const gone = await upTo('agreed')
  await everything(gone, small)
  await an.form('/programs', { do: 'disconnect', client: CODE })
  assert.deepEqual(await fault(door(gone).finish()), [401, 'TICKET_REFUSED'])
  await sql.query('update people.accounts set blocked_at=now() where id=$1', [id.binh])
  assert.deepEqual(await fault(door(his).how()), [401, 'TICKET_REFUSED'])
  await sql.query('update people.accounts set blocked_at=null where id=$1', [id.binh])
  // The account is full by the time the files are here: it says so, stays agreed, and goes on when there is room.
  const claude2 = await agent(an), full = await upTo('agreed', claude2)
  await everything(full, small)
  await fill(p, PLANS.premium.storage * 2)
  assert.deepEqual([await fault(door(full).finish()), await state(full)], [[409, 'PLAN_STORAGE'], 'agreed'])
  await empty()
  // And by then she has made a project of that name herself: this one gets a number, and every answer says so.
  const { name } = await claude2.done({ delivery: full.delivery })
  await an.send('/__studio/projects', { name })
  const numbered = await good(door(full).finish())
  assert.deepEqual([numbered.state, numbered.name, (await claude2.done({ delivery: full.delivery })).name], ['done', name + ' 2', name + ' 2'])
  assert.equal((await an.get('/__studio/projects')).json.find((x) => x.id === numbered.project).name, name + ' 2')
  // What a program calls itself is cleaned before anybody else reads it.
  await binh.form('/arriving/' + his.delivery, { do: 'stop' })
  const long = await (await agent(binh, LONG)).done({ name: 'Tên dài' })
  assert.match((await rows('select program from people.deliveries where id=$1', long.delivery))[0].program, /^Long  Note: x{68}$/)

  // ---- The night: every version of what came to nothing goes, after an hour in which something could still be on its way.
  const left = { stopped: await projectOf(stopped), cut: await projectOf(cut), gone: await projectOf(gone) }
  /** One night of the server; the number of deliveries it took away. */
  const night = async () => {
    const said = () => [...it.said.matchAll(/tidied: .*?(\d+) deliveries that came to nothing/g)], before = said().length
    writeFileSync(flag, '')
    for (let i = 0; i < 300 && said().length === before; i++) await new Promise((r) => setTimeout(r, 100))
    assert.equal(said().length, before + 1, it.said)
    assert(!existsSync(flag))
    return Number(said().at(-1)[1])
  }
  assert.equal(await night(), 0)
  for (const project of Object.values(left)) assert((await objects(project)).length)
  const kept = (await objects(p)).sort()
  await sql.query("update people.deliveries set until=now()-interval '61 minutes' where account=$1", [id.an]) // the done ones too
  await sql.query("update people.deliveries set done_at=now()-interval '31 days' where id=$1", [d.delivery])
  const nothing = (await rows("select id from people.deliveries where state<>'done' and account=$1", id.an)).length
  assert.equal(await night(), nothing) // nothing of Bình's
  // They are gone as every deleted file is: the file store keeps them for its 30 days, should the database be brought back.
  for (const project of Object.values(left)) assert.deepEqual([await objects(project), (await objects(project, true)).length > 0], [[], true])
  assert.equal((await rows('select 1 from people.deliveries where account=$1', id.binh)).length > 0, true)
  assert.deepEqual((await objects(p)).sort(), kept)
  assert.deepEqual(await rows('select id from people.deliveries where state<>\'done\' and account=$1', id.an), [])
  assert.deepEqual((await rows('select list is null gone from people.deliveries where account=$1 order by made_at', id.an)).map((r) => r.gone), [true, false, false, false])
  assert.equal((await an.get(`/__studio/projects/${p}/editor`)).json.state.models.length, 3)

  // ---- The pages.
  await inChrome({ site: SITE, at, google: 'an', pictures: process.argv[2], to: () => port }, async ({ page, context, look }) => {
    await context.addCookies(cookiesOf(an, SITE))
    const d = await claude2.done({ name: 'Bến cảng <b> thứ hai, với một cái tên dài hơn' }), to = `${SITE}/arriving/${d.delivery}`
    await page.goto(to), await look('arriving-open')
    // From an address of the computer, as send_project gives it, to the page: the browser keeps the word on the way.
    const w = word(), computer = http.createServer((_, res) => res.writeHead(303, { Location: `${to}?computer=${w}` }).end()).listen(0, '127.0.0.1')
    await new Promise((r) => computer.once('listening', r))
    try {
      const opened = page.goto(`http://127.0.0.1:${computer.address().port}/online/x`)
      for (let i = 0; i < 100 && (await good(door(d).how())).computer !== sha(w); i++) await new Promise((r) => setTimeout(r, 100))
      await good(door(d).list(list))
      await opened
    } finally {
      computer.close()
    }
    assert.deepEqual([page.url(), await page.getByText('sẽ nhớ đây là tài khoản của bạn').count(), (await context.cookies()).some((c) => c.name === WORD)], [to, 1, false])
    await page.goto(`${SITE}/programs`), await look('arriving-programs')
    await page.goto(to), await look('arriving-listed')
    await page.click('button[value="yes"]')
    await page.getByText('4 tệp').or(page.getByText('3 tệp')).first().waitFor()
    await look('arriving-agreed')
    await everything(d, pack)
    await good(door(d).finish())
    await page.goto(to), await look('arriving-done')
    const over = await claude2.done({ name: 'Không' })
    await good(door(over).list(small.list))
    await page.goto(`${SITE}/arriving/${over.delivery}`)
    await page.click('button[value="stop"]')
    await page.getByRole('heading', { name: 'đã kết thúc' }).waitFor()
    await look('arriving-ended')
    // Into the project that is there, with a few of everything to read and two things to choose.
    const again = `/__studio/projects/${p}/editor`, { revision, state } = (await an.get(again)).json
    for (const old of ['cues', 'presets', 'shaders', 'prism']) delete state[old]
    await an.send(again, { action: 'agents', may: 'edit' })
    await an.send(again, { action: 'save', base: revision, state: { ...state, note: 'Ghi chú viết ở bản online' } })
    const doc = { ...JSON.parse(pack.files.get(list.document.hash)), note: 'Ghi chú viết trên máy', cues: { parry: 0.1, clang: 0.5 }, labels: { keeper: 'Kiếm khách' }, removed: ['ogre'] }, document = Buffer.from(JSON.stringify(doc)), more = await claude2.done({ project: p })
    await good(door(more).list({ ...list, document: { hash: sha(document), bytes: document.length }, into: { project: p, from: 'local-x', since: list.document.hash, without: [] } }))
    await good(door(more).file(sha(document), document))
    await page.goto(`${SITE}/arriving/${more.delivery}`)
    await look('arriving-again')
    assert.equal(await page.getByRole('radio').count(), 7) // two questions, and what to do with the rest
    await page.getByRole('radio', { name: 'Từ máy của bạn' }).last().check()
    await page.click('button[value="yes"]')
    await page.getByText('mọi tệp đã tới').waitFor()
    await good(door(more).finish())
    await page.goto(`${SITE}/arriving/${more.delivery}`)
    await look('arriving-again-done')

    // ---- One model alone: the page is there from the beginning, and the command that add_model gave sends the file after the yes.
    const editorOf = async () => (await an.get(again)).json, was = await editorOf(), file = at('một thanh kiếm [v2].glb'), named = { name: 'Kiếm <i> dài', author: 'An', source: 'https://example.com/kiem', licence: 'CC0' }
    writeFileSync(file, Buffer.from('not a model at all, and long enough'))
    /** The command as an agent with a shell runs it, but for the address of the site. */
    const sends = (send) => {
      const shell = process.platform === 'win32' ? 'sh.exe' : '/bin/sh'
      // Git for Windows' bundled curl loses non-ASCII file names on some code pages.
      const curl = process.platform === 'win32' ? `"${process.env.SystemRoot.replaceAll('\\', '/')}/System32/curl.exe"` : 'curl'
      const command = send.replace('FILE', basename(file)).replace(SITE, `http://127.0.0.1:${port}`).replace('curl ', `${curl} -H "Host: studio.test" `)
      return promisify(execFile)(shell, ['-c', command], { cwd: tmp.path }).then((r) => [0, JSON.parse(r.stdout)], (e) => {
        if (!e.stdout) throw new Error(`Model upload via ${shell} failed before an HTTP response (${e.code})`)
        return [e.code, JSON.parse(e.stdout).code]
      })
    }
    const add = (args) => claude2.call('add_model', { project: p, ...named, ...args })
    assert.match((await add({ replace: 'model:local-nobody' })).refused, /UNKNOWN_MODEL/)
    // Words that the database would take and never give back: the account's pages stay open.
    for (const name of ['a\0b', 'a\ud83d']) assert.match((await add({ name })).refused, /half a character/)
    assert.deepEqual([(await an.visit('/programs')).status, await rows("select id from people.deliveries where account=$1 and state='listed'", id.an)], [200, []])
    assert.match((await add({ project: forest })).refused, /AGENTS_LOOK_ONLY/)
    const { data: one } = await add({})
    assert.deepEqual([one.project, one.account, one.page], [p, 'An', `${SITE}/arriving/${one.delivery}`])
    assert.deepEqual([await sends(one.send), (await editorOf()).revision], [[22, 'DELIVERY_WAITS'], was.revision])
    const single = { delivery: one.delivery, ticket: /Bearer (aaat_[\w-]{43})"/.exec(one.send)[1] }
    words.push(single.ticket)
    assert.deepEqual([await fault(door(single).list(list)), await fault(door(single).finish()), await fault(door(single).file(sha(document), document))], [[409, 'DELIVERY_KIND'], [409, 'DELIVERY_KIND'], [409, 'DELIVERY_KIND']])
    const asked = Date.now()
    await page.goto(one.page)
    assert(Date.now() - asked < 5000, 'the page waits for a list that never comes')
    await look('arriving-one')
    const text = await page.locator('main').innerText()
    for (const said of ['Kiếm <i> dài', 'An', 'https://example.com/kiem', 'CC0', 'Chỉ dùng ở đây', '90 MB']) assert(text.includes(said), text)
    await page.click('button[value="yes"]')
    await page.getByText('Agent sẽ gửi tệp').waitFor()
    await look('arriving-one-agreed')
    assert.match((await claude2.done({ delivery: one.delivery })).next, /Run the command "send"/)
    assert.deepEqual([await sends(one.send), (await editorOf()).revision], [[22, 'INVALID_GLB'], was.revision])
    const blade = glb('Kiếm dài')
    writeFileSync(file, blade)
    const [code, sent] = await sends(one.send), after = await editorOf(), added = after.state.models.at(-1)
    assert.deepEqual([code, sent.state, sent.revision, after.revision, added.label], [0, 'done', was.revision + 1, was.revision + 1, named.name])
    assert.equal(sent.open, `${SITE}/studio?project=${p}&item=model%3A${added.id}`)
    assert.deepEqual([after.modelHashes[added.id], after.modelRights[added.id]], [sha(blade), { scope: 'private', author: 'An', source: named.source, licence: 'CC0', forbids: false }])
    assert.deepEqual([(await sends(one.send))[1].revision, (await editorOf()).revision], [sent.revision, sent.revision]) // a line that broke at the very end
    await page.goto(one.page), await look('arriving-one-done')
    // The next version of it, and back.
    const { data: dropped } = await add({}), { data: next } = await add({ replace: 'model:' + added.id })
    words.push(/Bearer (aaat_[\w-]{43})"/.exec(dropped.send)[1])
    assert.equal((await claude2.done({ delivery: dropped.delivery })).state, 'ended') // one at a time
    assert.match((await an.visit('/arriving/' + next.delivery)).text, /phiên bản tiếp theo của <bdi>Kiếm &#60;i&#62; dài<\/bdi>/)
    words.push(/Bearer (aaat_[\w-]{43})"/.exec(next.send)[1])
    await yes(an, next)
    // What the Studio cannot read in it is in the answer to the command that sent it (HU19); the sound one above said nothing.
    assert.equal(sent.unread, undefined)
    writeFileSync(file, glbOf(JSON.stringify({ asset: { version: '2.0' }, scenes: [], extensionsUsed: ['KHR_draco_mesh_compression'] })))
    const [, second] = await sends(next.send)
    assert.deepEqual([second.state, second.unread], ['done', ['it is packed with Draco, which the Studio does not read, so it cannot be shown; export it without that']])
    assert.equal((await claude2.done({ delivery: next.delivery })).unread, undefined)
    assert.deepEqual((await editorOf()).state.models.at(-1), { id: added.id, label: named.name, rev: 2 })
    for (const revision of [sent.revision + 1, sent.revision]) assert.equal((await claude2.call('undo_changes', { project: p, revision })).data.saved, true)
    assert.equal((await editorOf()).state.models.some((m) => m.id === added.id), false)
    // The next version of one that is gone meanwhile: it is over, and another can begin.
    const { data: lost } = await add({ replace: 'model:' + after.state.models[0].id }), now = await editorOf()
    words.push(/Bearer (aaat_[\w-]{43})"/.exec(lost.send)[1])
    await yes(an, lost)
    await an.send(again, { action: 'save', base: now.revision, state: { ...now.state, models: now.state.models.slice(1) } })
    assert.deepEqual([await sends(lost.send), (await claude2.done({ delivery: lost.delivery })).state], [[22, 'UNKNOWN_MODEL'], 'ended'])
    // The ticket of a whole project takes no single file.
    const whole = await claude2.done({ name: 'Cả dự án' })
    assert.deepEqual(await fault(door(whole).go('/model', { method: 'POST', headers: { 'Content-Length': blade.length }, body: blade })), [409, 'DELIVERY_KIND'])
    await an.form('/arriving/' + whole.delivery, { do: 'stop' })

    // ---- Back to a computer of hers. Anybody's program may ask, also on Free and one that only looks, for a project it sees.
    const free = await agent(cuc), eyes = await agent(an, OTHER, { may: 'look' }), her = async (args) => { const r = await claude2.call('send_project', args); assert.equal(r.refused, undefined, r.refused); return split(r.data) }
    assert(free.offered.includes('send_project') && eyes.offered.includes('send_project') && !eyes.offered.includes('receive_project'))
    assert.match((await claude2.call('send_project', { project: (await an.send('/__studio/projects', { name: 'Trống' })).id })).refused, /SEND_UNSAVED/)
    assert((await few.call('send_project', { project: p })).refused)
    assert.deepEqual(await rows("select id from people.deliveries where account in ($1,$2) and back and state<>'ended'", id.an, id.binh), [])
    const eyed = (await eyes.call('send_project', { project: p })).data, port2 = 41234, link = randomBytes(16).toString('base64url')
    words.push(eyed.ticket.split('.')[1])
    assert.deepEqual([eyed.state, eyed.project], ['open', p])
    assert.match((await claude2.call('send_project', { project: p })).refused, /DELIVERY_OPEN/) // one at a time for the account
    await an.form('/arriving/' + eyed.delivery, { do: 'stop' })
    const b = await her({ project: p }), at3 = '/arriving/' + b.delivery, with_ = (w) => (path, more = {}) => door(b).go(path, { ...more, headers: { ...more.headers, ...(w && { 'Studio-Word': w }) } }), nobody = with_(), end = { method: 'POST', headers: { 'Content-Length': 0 } }
    words.push(b.ticket)
    // The ticket alone, whoever has it: how it stands, and nothing of the project.
    const stands = await good(nobody(''))
    assert.deepEqual([stands.state, stands.name, stands.back, stands.account.email], ['open', 'Bến cảng', { project: p, carried: false }, 'a…@example.com'])
    const shut = async (go) => { for (const [path, more] of [['/contents'], ['/files/' + sha(blade)], ['/finish', end]]) assert.deepEqual(await fault(go(path, more)), [409, 'DELIVERY_WAITS'], path) }
    await shut(nobody)
    await shut(with_(word()))
    // It brings nothing in, and a ticket that brings something gives nothing out.
    for (const r of [door(b).list(list), door(b).go('/model', { method: 'POST', headers: { 'Content-Length': blade.length }, body: blade })]) assert.deepEqual(await fault(r), [409, 'DELIVERY_KIND'])
    assert.deepEqual(await fault(door(b).file(sha(document), document)), [405, 'BAD_METHOD'])
    assert.deepEqual([await fault(door(long).go('/contents')), await fault(door(long).go('/files/' + sha(blade)))], [[409, 'DELIVERY_KIND'], [405, 'BAD_METHOD']])
    // The first computer that shows the ticket says which link is its own; another one is not let in.
    const own = (l) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: sha(l) }) }), other = randomBytes(16).toString('base64url')
    assert.equal((await good(nobody('', own(link)))).state, 'open')
    assert.equal((await good(nobody('', own(link)))).state, 'open')
    assert.deepEqual(await fault(nobody('', own(other))), [409, 'TICKET_USED'])
    // Her page. Without the link of that computer it has no yes, and it goes to no other address than one on the computer she sits at.
    for (const bad of [`${port2}.${other}`, '80.' + link, `${port2}.${link}x`, `example.com:${port2}.${link}`, `${port2}.${link.slice(1)}/`, `${port2}@example.com.${link}`]) {
      assert.deepEqual([(await an.visit(`${at3}?back=${encodeURIComponent(bad)}`)).headers.location, /value="yes"/.test((await an.visit(at3)).text)], [at3, false], bad)
      const tried = await an.form(at3, { do: 'yes', listed: listedOn(await an.visit(at3)) ?? '', back: bad })
      assert.deepEqual([tried.status, /word=/.test(tried.text)], [400, false], bad)
    }
    assert.equal((await binh.visit(at3)).status, 404)
    await page.goto(`${SITE}${at3}?back=${port2}.${link}`)
    await look('arriving-back')
    assert.deepEqual([(await an.visit(`${at3}?back=${port2}.${link}`)).headers.location, an.jar.get('__Host-studio.back')], [at3, `${b.delivery}.${port2}.${link}`])
    // The yes is to what stood on the page.
    const back = `${port2}.${link}`, old1 = listedOn(await an.visit(at3)), state1 = await editorOf(), saves = async (note) => { const now = await editorOf(); return an.send(again, { action: 'save', base: now.revision, state: { ...now.state, note } }) }
    await saves('Vừa đổi')
    const stale = await an.form(at3, { do: 'yes', listed: old1, back })
    assert.deepEqual([stale.status, /word=/.test(stale.text), (await good(nobody(''))).state], [400, false, 'open'])
    const carried = async () => {
      const r = await an.form(at3, { do: 'yes', listed: listedOn(await an.visit(at3)) ?? '', back }), [, w] = new RegExp(`http://127\\.0\\.0\\.1:${port2}/online/${link}\\?word=([\\w-]{43})(?:&#38;|&amp;|&)lang=vi`).exec(r.text) ?? []
      assert(r.status === 200 && w, r.text)
      words.push(w)
      return w
    }
    const w1 = await carried()
    assert.doesNotMatch((await an.visit(at3)).text, /word=/)
    await page.goto(b.page), await look('arriving-back-agreed')
    await shut(nobody)
    // What was agreed to is what comes, whatever becomes of it here.
    await saves('Sau khi đồng ý')
    const mine = with_(w1), gives = await good(mine('/contents')), all = [gives.document, ...gives.models]
    assert.deepEqual([(await good(mine(''))).back, gives.models.length, all.every((f) => /^[0-9a-f]{64}$/.test(f.hash))], [{ project: p, carried: true }, state1.state.models.length, true])
    for (const f of all) assert.equal(sha((await mine('/files/' + f.hash)).bytes), f.hash)
    assert.equal(JSON.parse((await mine('/files/' + gives.document.hash)).bytes).note, 'Vừa đổi')
    assert.equal((await fault(mine('/files/' + '0'.repeat(64))))[1], 'DELIVERY_UNLISTED')
    // "Go on" once more: another word, and the one before is good for nothing.
    const w2 = await carried(), last = with_(w2)
    await shut(mine)
    assert.deepEqual([(await good(last('/finish', end))).state, (await good(last('/finish', end))).state, (await fault(last('/contents')))[1]], ['done', 'done', 'DELIVERY_OVER'])
    await page.goto(b.page), await look('arriving-back-done')
    assert.equal((await her({ delivery: b.delivery })).state, 'done')
    // A no, there or here.
    const never = await her({ project: p }), stopped = await her({ project: p }), its3 = '/arriving/' + stopped.delivery
    words.push(never.ticket, stopped.ticket)
    await good(door(stopped).go('', own(link)))
    assert.equal((await good(door(never).how())).state, 'ended')
    assert.deepEqual(await fault(door(stopped).go('/stop', end)), [409, 'DELIVERY_WAITS']) // whoever only has the ticket cannot stop it either
    const w3 = /word=([\w-]{43})/.exec((await an.form(its3, { do: 'yes', listed: listedOn(await an.visit(its3)) ?? '', back })).text)[1]
    words.push(w3)
    assert.equal((await good(door(stopped).go('/stop', { ...end, headers: { ...end.headers, 'Studio-Word': w3 } }))).state, 'ended')
    assert.match((await an.visit('/arriving/' + stopped.delivery)).text, /Không có gì về máy của bạn nữa/)
  })

  // ---- What the account takes along, and what is left of it: nothing.
  const tar = (await an.ask('/account/export')).bytes.toString()
  assert(/"arrived": \[[\s\S]*"Bến cảng"/.test(tar) && !tar.includes(ticket))
  // She deletes it while a file is on its way: it comes to its end when she is gone, and goes with the second look.
  const slow = await upTo('agreed', claude2), [, shield] = small.files, [shieldHash, shieldBytes] = shield
  const sending = http.request({ host: '127.0.0.1', port, path: `/api/v1/deliveries/${slow.delivery}/files/${shieldHash}`, method: 'POST', headers: { Host: 'studio.test', Authorization: 'Bearer ' + slow.ticket, 'Content-Length': shieldBytes.length } })
  const answered = new Promise((done, no) => sending.on('error', no).on('response', (r) => (r.resume(), done(r.statusCode))))
  await new Promise((r) => sending.write(shieldBytes.subarray(0, 40), r))
  await new Promise((r) => setTimeout(r, 300))
  await an.form('/account', { do: 'delete', confirm: PEOPLE.an.email })
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where id=$1', id.an)).length; i++) await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual([await rows('select 1 from people.accounts where id=$1', id.an), await rows('select 1 from people.deliveries where account=$1', id.an)], [[], []])
  sending.end(shieldBytes.subarray(40))
  assert.equal(await answered, 401)
  for (let i = 0; i < 20 && (await objects(id.an, true)).length; i++) await new Promise((r) => setTimeout(r, 500))
  assert.deepEqual(await objects(id.an, true), [])
  assert(!new RegExp([ticket, his.ticket, 'aaat_', ...words].join('|')).test(it.said), 'a ticket or a word in the log')
  assert(!/studio-host: |aaa-studio: /.test(it.said.replace(/studio-host: (?:Studio for|health on|an account was deleted|tidied).*/g, '')), it.said)
  await sql.end()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  console.log('hosted-deliveries ok: a project of three models came with a ticket and the person\'s yes, once and whole; nothing without the yes, and nothing left of what came to nothing; and one went back to the computer that her browser was on')
} finally {
  killAll()
  db.stop()
}
process.exit()
