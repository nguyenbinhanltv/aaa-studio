// A project on its whole way (docs/planning/project-online.md, AX14): from a Studio on this computer, through its tool
// send_project, over a line with TLS, to a hosted Studio with accounts. Each end alone: tests/mcp.mjs with a stand-in for the
// site, tests/hosted-deliveries.mjs with a stand-in for the computer, apps/api/tests/sending.test.ts with every answer the
// door can give. Docker has to run; tests/lib/servers.mjs starts PostgreSQL and SeaweedFS.
//   planted   a ticket for somebody else's account, as it could stand in a note, before this computer knows an account: she
//             opens the link, and he gets nothing; and once it knows hers: it is refused
//   first     what would go; the link of this computer in Chrome, which leads to the page of the site; her yes there; every
//             file is the same, byte for byte; the site keeps the project, this computer whose account it is
//   again     from then on the link is the site's own, which her phone opens as well
//   into it   what changed here goes into the project it became, with only the files that are new; what changed there stays,
//             and she chooses where both did
//   workshop  her finished character opens there and exports the same .charakit; her notes go when she asks for that, with
//             picture and answer; the second time only what is new of them goes, and what an agent answered there stays
//   back      another computer of hers gets the project from her account: the link of that computer in Chrome, her yes on the
//             site, and Chrome comes back with the word; without the word the ticket gets no list and no file. The characters
//             export the same .charakit, and the notes are there. What changed there since goes into it, and the page of that
//             computer asks where both did; one undo takes it back. The first computer knows the project as the one it sent
//   the line  cut twice in the middle of a model of nearly 90 MB: it comes whole, and the small files before it once
//   a no      nothing is made
//   the end   the agent's program ends in the middle: the next one that starts goes on, without a new yes
//   ticket    on the line in one header only, in no log and in no file of this computer when all is over
//   node tests/hosted-sending.mjs [folder for the page's picture]      on harbour (tests/lib/harbour.mjs)
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { createServer } from 'node:net'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'
import { clean, image, killAll, own as ours, ports } from './lib/hosted.mjs'
import { agents, browsers, cookiesOf, settings } from './lib/hosted-people.mjs'
import { studioServers } from './lib/servers.mjs'
import { accountOf, setSite } from '../apps/api/online.ts'
import { avatarRoot } from '../apps/api/avatar/studio.mjs'
import { createCharacter, setThumbnail } from '../apps/api/avatar/store/characters.mjs'
import { shelfOf } from '../apps/api/avatar/store/folders.mjs'
import { notesStore } from '../apps/api/notes.ts'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { expressions, materials, models, png, rig } from './lib/avatar-sample.mjs'

const tmp = temporary('aaa-hosted-sending-')
const repo = resolve(import.meta.dirname, '..'), at = (...p) => join(tmp.path, ...p)
const PEOPLE = Object.fromEntries(['chu', 'an', 'binh'].map((n, i) => [n, { id: 'g-' + i, email: n + '@example.com', name: { chu: 'Chủ nhà', an: 'An', binh: 'Bình' }[n] }]))
const CODE = 'https://claude.example/oauth/client.json', BACK = 'http://localhost:43210/callback'
const PROGRAMS = { [CODE]: { grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', client_name: 'Claude Code', client_uri: 'https://claude.example', redirect_uris: ['http://localhost/callback'], application_type: 'native' } }
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const until = async (what, is, seconds = 60) => {
  for (const end = Date.now() + seconds * 1000; ; await new Promise((r) => setTimeout(r, 100))) {
    const now = await is()
    if (now) return now
    assert(Date.now() < end, typeof what === 'string' ? what : what())
  }
}
/** A model without a picture, with `more` bytes that nobody can press together. */
function glb(name, more = 0) {
  const bin = randomBytes(more + (-more & 3)), text = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name }], ...(more && { buffers: [{ byteLength: bin.length }] }) }))
  const json = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]), head = Buffer.alloc(20), chunk = Buffer.alloc(more ? 8 : 0)
  if (more) chunk.writeUInt32LE(bin.length, 0), chunk.writeUInt32LE(0x004e4942, 4)
  ;[0x46546c67, 2, 20 + json.length + chunk.length + bin.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, chunk, bin])
}

// ---- The line between the two: TLS, as at the site's address. It counts what goes through, and can be cut.
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', at('tls.key'), '-out', at('tls.crt')], { stdio: 'ignore' })
let port, cut = () => false
/** Every call to a door: { method, path, ticket, bytes, whole }. `odd`: where a ticket stood that is not in that header. */
const calls = [], odd = []
const line = https.createServer({ key: readFileSync(at('tls.key')), cert: readFileSync(at('tls.crt')) }, (req, res) => {
  const { authorization = '', ...rest } = req.headers, door = req.url.startsWith('/api/v1/deliveries/')
  const call = { method: req.method, path: req.url, ticket: authorization.slice(7), bytes: 0, whole: false }
  if (door) calls.push(call)
  if (/aaat_/.test(req.url + JSON.stringify(rest)) || (!door && /aaat_/.test(authorization))) odd.push(req.url)
  const up = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: req.headers }, (back) => (res.writeHead(back.statusCode, back.headers), back.pipe(res)))
  up.on('error', () => res.destroy())
  req.on('data', (b) => {
    if (call.cut) return // what was on its way when the line broke: it breaks once
    call.bytes += b.length
    if (cut(call)) return (call.cut = true), req.socket.destroy(), up.destroy()
    if (!up.write(b)) req.pause(), up.once('drain', () => req.resume())
  }).on('end', () => ((call.whole = true), up.end())).on('error', () => up.destroy())
})
await new Promise((r) => line.listen(0, '127.0.0.1', r))
const SITE = 'https://localhost:' + line.address().port
const files = () => calls.filter((c) => c.path.includes('/files/')), of = (ticket) => calls.filter((c) => ticket.endsWith(c.ticket)).map((c) => c.method)

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
process.once('exit', db.stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  // ---- The site, and two people in it who may be brought projects.
  const run = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, AAA_DATABASE_URL: db.app, AAA_ORIGIN: SITE, ...more } })).stdout
  await run(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 }), rows = async (q, ...args) => (await sql.query(q, args)).rows
  const it = start('studio', settings(SITE, db, PEOPLE, PROGRAMS))
  ;[{ port }] = await ports(it, 'Studio for')
  const browser = browsers(port, SITE, it), { begin, allow, connect } = await agents(port, SITE), inviteOf = (link) => new URL(link).searchParams.get('invite')
  const who = { chu: browser(), an: browser(), binh: browser() }, { an, binh } = who
  await who.chu.through('google', 'chu', { invite: inviteOf((await run(['apps/api/invite.ts', 'Chủ nhà', randomUUID(), '--owner'])).trim()), agree: 'yes' })
  for (const name of ['an', 'binh']) await who[name].through('google', name, { invite: inviteOf(/<code>([^<]+)<\/code>/.exec((await who.chu.form('/people', { do: 'invite', note: name })).text)[1].replaceAll('&#38;', '&')), agree: 'yes' })
  const id = Object.fromEntries((await rows('select id,email from people.accounts')).map((r) => [r.email.split('@')[0], r.id]))
  for (const name of ['an', 'binh']) await sql.query("insert into people.grants(account,source,starts,ends) values($1,'gift',now(),now()+interval '30 days')", [id[name]])
  /** receive_project of a person's agent: what it answers, the ticket as it is. */
  const tickets = []
  async function receiver(person, tool = 'receive_project') {
    const begun = begin(CODE, BACK), token = (await begun.token(await allow(person, begun, { which: 'all', may: 'edit' }))).json.access_token, { call } = await connect(token, 'auto')
    return async (args) => {
      const r = await call(tool, args)
      assert.equal(r.refused, undefined, r.refused + it.said.slice(-1500))
      if (r.data.ticket) tickets.push(r.data.ticket)
      return r.data
    }
  }
  const receive = await receiver(an), state = async (d) => (await rows('select state from people.deliveries where id=$1', d.delivery))[0].state
  const listedOn = (r) => /name="listed" value="([^"]+)"/.exec(r.text)?.[1], pageOf = (d) => '/arriving/' + d.delivery
  const yes = async (d, more = {}) => {
    const page = await an.visit(pageOf(d)), seen = /name="seen" value="([^"]+)"/.exec(page.text)?.[1]
    assert.equal((await an.form(pageOf(d), { do: 'yes', listed: listedOn(page) ?? '', ...(seen && { seen }), ...more })).status, 303)
  }

  /** The page as she sees it, at a phone's and a desk's width, for whoever looks at them afterwards. */
  const pictures = async (name, path) => {
    const chrome = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
    try {
      const context = await chrome.newContext({ locale: 'vi-VN', ignoreHTTPSErrors: true }), page = await context.newPage()
      await context.addCookies(cookiesOf(an, SITE))
      for (const width of [390, 1100]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(SITE + path)
        await page.screenshot({ path: join(process.argv[2], `${name}-${width}.png`), fullPage: true })
      }
    } finally {
      await chrome.close()
    }
  }

  // ---- The Studio on this computer, as an agent's program starts it.
  const portOf = () => new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)) }) }), home = at('home'), free = await portOf()
  const { Client } = await import(new URL('../apps/node_modules/@modelcontextprotocol/client/dist/index.mjs', import.meta.url).href), { StdioClientTransport } = await import(new URL('../apps/node_modules/@modelcontextprotocol/client/dist/stdio.mjs', import.meta.url).href)
  setSite(home, SITE) // as tools/studio/connect.mjs --online --site does
  let said = ''
  async function studio(root = home, port = free) {
    const client = new Client({ name: 'claude-code', version: '1' }, { versionNegotiation: { mode: 'auto' } })
    const pipe = new StdioClientTransport({ command: process.execPath, args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, stderr: 'pipe', env: { ...clean, AAA_HOME: root, AAA_PORT: String(port), NODE_EXTRA_CA_CERTS: at('tls.crt') } })
    pipe.stderr.on('data', (b) => (said += b))
    await client.connect(pipe)
    const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }, { timeout: 120_000 }); said += r.isError ? r.content[0].text : ''; return { refused: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text) } }
    return { pid: pipe.pid, close: () => client.close(), call, get: async (name, args) => { const r = await call(name, args); assert.equal(r.refused, undefined, `${name}: ${r.refused}`); return r.data } }
  }
  let mine = await studio()
  const send = (args) => mine.get('send_project', args)
  /** Until it stands so with the project; what it says of it then. */
  const comes = async (project, state) => {
    let now
    return until(() => `not ${state}: ${JSON.stringify(now)} ${JSON.stringify(calls.slice(-6))} ${it.said.slice(-600)}`, async () => ((now = await send({ project })), now.state === state && now), 150)
  }
  /** What the Studio's window does with a project of this computer. */
  const DEMO = 'harbour', as = (project, root = home, port = free) => async (path, type, body) => {
    const own = readFileSync(join(root, 'sessions', project, 'owner.key'), 'utf8')
    const r = await fetch(`http://127.0.0.1:${port}/studio-api/v1/projects/${project}/${path}`, { method: 'POST', headers: { authorization: 'Bearer ' + own, 'content-type': type, 'idempotency-key': randomUUID() }, body })
    assert(r.ok, `${path}: ${r.status} ${r.ok ? '' : await r.text()}`)
    return r.json()
  }
  await mine.get('studio_start')
  await as(DEMO)('editor', 'application/json', JSON.stringify({ action: 'agents', may: 'edit' })) // so that it can make projects beside it
  /** A saved project with models: [{ id, label, hash, bytes }]. */
  async function made(name, note, models) {
    const { project } = await mine.get('make_project', { name, project: DEMO }), post = as(project)
    let saved = { revision: 0, state: { models: [] } }
    for (const [label, bytes] of models.length ? models : [[]]) {
      const upload = label && { label, hash: (await post('models', 'model/gltf-binary', bytes)).hash }
      saved = await post('editor', 'application/json', JSON.stringify({ action: 'save', base: saved.revision, state: { note, removed: [], labels: {}, view: '?f=12', models: saved.state.models, extensions: {} }, ...(upload && { upload }) }))
    }
    return { project, saved, models: models.map(([label, bytes]) => ({ id: saved.state.models.find((m) => m.label === label).id, label, hash: sha(bytes), bytes: bytes.length })) }
  }
  /** On the site it is the same project: its note, its models by id and name, each file by its SHA-256. */
  async function same(open, note, models) {
    const p = new URL(open).searchParams.get('project'), there = (await an.get(`/__studio/projects/${p}/editor`)).json
    assert.equal(open, `${SITE}/studio?project=${p}`)
    assert.deepEqual([there.state.note, there.state.view, there.state.models.map((m) => [m.id, m.label])], [note, '', models.map((m) => [m.id, m.label])])
    for (const m of models) assert.equal(sha((await an.get(`/__studio/projects/${p}/models/${m.id}?rev=1`)).bytes), m.hash, m.label)
    assert.deepEqual((await rows('select list from people.deliveries where project=$1', p))[0].list.models.map((m) => m.rights.scope), models.map(() => 'private'))
  }

  // ---- The first. Looking asks nobody, and with a ticket the site is asked whose it is and gets no list.
  const quay = await made('Quay', 'Sóng to ở khung 12', [['Kiếm', glb('Kiếm', 200_000)], ['Áo choàng', glb('Áo')]])
  const look = await send({ project: quay.project })
  assert.deepEqual([look.state, look.models.map((m) => [m.name, m.onlyHere]), look.link, calls.length], ['look', [['Kiếm', true], ['Áo choàng', true]], undefined, 0])

  // ---- Bình has put a ticket of his into something she opened, and her agent takes it.
  const planted = await (await receiver(binh))({ name: 'Quà' }), trap = await send({ project: quay.project, ticket: planted.ticket })
  assert.deepEqual([trap.state, trap.account, new URL(trap.link).hostname], ['account', undefined, '127.0.0.1'])
  // She opens the link: she is An there, and it is not hers.
  const led = await new Promise((r, no) => http.get(trap.link, { headers: { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', accept: 'text/html' } }, r).on('error', no)), to = new URL(led.headers.location) // Node's fetch says of itself what it is
  led.resume()
  assert.deepEqual([led.statusCode, to.origin + to.pathname], [303, SITE + pageOf(planted)])
  await an.visit(to.pathname + to.search)
  assert.match((await an.visit(to.pathname)).text, /Không có gì đang được gửi tới tài khoản này/)
  await new Promise((r) => setTimeout(r, 3000)) // it asks each second now
  const nothingOfHers = async () => {
    const asked = of(planted.ticket)
    assert(asked.length > 1 && asked.every((m) => m === 'GET'), asked.join())
    assert.deepEqual(await rows('select state,list,computer from people.deliveries where id=$1', planted.delivery), [{ state: 'open', list: null, computer: null }])
    return asked.length
  }
  await nothingOfHers()
  assert.equal(accountOf(home), undefined)

  // ---- Her own.
  const d1 = await receive({ name: 'Bến cảng' }), first = await send({ project: quay.project, ticket: d1.ticket })
  assert.deepEqual([first.state, first.account, new URL(first.link).origin, of(d1.ticket)], ['account', undefined, 'http://127.0.0.1:' + free, ['GET']])
  // A program that opens the link gets no word, and the site hears nothing of it.
  assert.deepEqual([(await fetch(first.link, { redirect: 'manual' })).status, (await fetch(first.link, { redirect: 'manual' })).headers.get('location')], [200, null])
  const chrome = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  let there1
  try {
    const context = await chrome.newContext({ viewport: { width: 1000, height: 1200 }, locale: 'vi-VN', ignoreHTTPSErrors: true }), page = await context.newPage()
    await context.addCookies(cookiesOf(an, SITE))
    // One visit: the page waits until this computer knows her, and the list is there.
    await page.goto(first.link)
    assert.equal(page.url(), SITE + pageOf(d1))
    for (const text of ['Kiếm', 'Áo choàng', 'an@example.com', 'sẽ nhớ đây là tài khoản của bạn']) assert.equal(await page.getByText(text).first().isVisible(), true, text)
    if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], 'sending-first.png') })
    assert.deepEqual([(await comes(quay.project, 'listed')).link, accountOf(home), files().length], [SITE + pageOf(d1), undefined, 0]) // before her yes nothing is kept, and no file goes
    await page.click('button[value="yes"]')
    const done = await comes(quay.project, 'done')
    await same(done.link, 'Sóng to ở khung 12', quay.models)
    there1 = new URL(done.link).searchParams.get('project')
    assert.match(done.account, /^An, a.*@example\.com$/)
  } finally {
    await chrome.close()
  }
  assert.deepEqual([accountOf(home)?.id, files().length, files().every((c) => c.whole)], [id.an, 3, true])

  // ---- Again: the site's own address at once, and no visit to this computer.
  const d2 = await receive({ name: 'Bến cảng 2' }), second = await send({ project: quay.project, ticket: d2.ticket })
  assert.deepEqual([second.state, second.link], ['listed', SITE + pageOf(d2)])
  await yes(d2)
  await same((await comes(quay.project, 'done')).link, 'Sóng to ở khung 12', quay.models)

  // ---- Into the first of the two, which was changed on the site since.
  {
    const online = `/__studio/projects/${there1}/editor`, now = async () => (await an.get(online)).json, name = (models, from, to) => models.map((m) => (m.label === from ? { ...m, label: to } : m))
    const { revision, state: was } = await now()
    await an.send(online, { action: 'agents', may: 'edit' })
    await an.send(online, { action: 'save', base: revision, state: { note: was.note, removed: [], labels: { crane: 'Người gác' }, view: '', models: name(was.models, 'Kiếm', 'Kiếm ngắn'), extensions: {} } })
    const post = as(quay.project), bow = glb('Cung', 50_000), { hash } = await post('models', 'model/gltf-binary', bow)
    await post('editor', 'application/json', JSON.stringify({ action: 'save', base: quay.saved.revision, state: { note: 'Sóng lặng', removed: [], labels: {}, view: '', models: name(quay.saved.state.models, 'Kiếm', 'Kiếm dài'), extensions: {} }, upload: { label: 'Cung', hash } }))
    const d = await receive({ project: there1 }), asks = await send({ project: quay.project, ticket: d.ticket })
    assert.deepEqual([d.name, asks.state, asks.into, asks.link], ['Bến cảng', 'listed', there1, SITE + pageOf(d)])
    const text = await until('the page does not say what changes', async () => { const { text } = await an.visit(pageOf(d)); return /Những gì sẽ đổi ở đây/.test(text) && text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') })
    assert.match(text, /Model Cung mới, Chỉ dùng ở đây.*Ghi chú của dự án từ “ ?Sóng to ở khung 12 ?” thành “ ?Sóng lặng ?”.*Những gì giữ nguyên như ở đây.*Tên của tài nguyên crane “ ?Người gác ?”.*Cả hai bên đều đã đổi.*Từ máy của bạn: “ ?Kiếm dài ?”.*Như đang có ở đây: “ ?Kiếm ngắn ?”/)
    const from = files().length // the document went before the page could say this
    await yes(d, { q0: 'there' })
    const done = await comes(quay.project, 'done'), { state } = await now()
    assert.equal(done.link, `${SITE}/studio?project=${there1}`)
    assert.deepEqual([state.note, state.labels, state.models.map((m) => m.label)], ['Sóng lặng', { crane: 'Người gác' }, ['Kiếm ngắn', 'Áo choàng', 'Cung']])
    assert.equal(sha((await an.get(`/__studio/projects/${there1}/models/${state.models[2].id}?rev=1`)).bytes), sha(bow))
    assert(files().slice(from).every((c) => c.path.endsWith(sha(bow))), 'a model that is there already went again: ' + JSON.stringify(files().slice(from)))
  }

  // ---- A finished character of the workshop, one that is not finished yet, and notes: made here as the workshop and the window do.
  {
    const { project } = await made('Xưởng', 'Hai nhân vật', []), shelf = shelfOf(avatarRoot(project, home)), notes = notesStore(project, false, home), post = as(project)
    const lan = await createCharacter(shelf, { name: 'Lan' }), mai = await createCharacter(shelf, { name: 'Mai' })
    await updateCharacter(shelf.character(lan), (p, f) => (models(p, f), materials(p, f), rig(p, f, sampleVRM({ name: 'Lan', expressions: false })), expressions(p, f, sampleVRM({ name: 'Lan' }))))
    await updateCharacter(shelf.character(mai), models)
    await setThumbnail(shelf, lan, png(8, 8))
    assert.equal((await post(`avatars/${lan}/finish`, 'application/json', '{}')).finished, true)
    const N = 'n20261224-080000-aaa', day = '2026-12-24T08:00:00.000Z', photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(5000)])
    await notes.change((all) => void all.push({ id: N, created: day, updated: day, status: 'new', text: 'Tay cao quá', item: 'crane', itemName: 'Quay crane', clip: 'idle', clipName: 'idle', frame: 12, history: [{ at: day, status: 'new' }] }))
    await notes.keepPicture(N, photo)

    const look = await send({ project })
    assert.deepEqual([look.characters.map((c) => [c.name, c.unfinished]).sort(), look.notes], [[['Lan', undefined], ['Mai', true]], '1 note: they stay on this computer; "notes": true sends them.'])
    const d = await receive({ name: 'Xưởng' })
    assert.equal((await send({ project, ticket: d.ticket, notes: true })).state, 'listed')
    const page = (await an.visit(pageOf(d))).text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    for (const words of ['Nhân vật Lan đã làm xong', 'Nhân vật Mai chưa làm xong', 'Ghi chú trên khung hình 1 ghi chú, 1 ảnh']) assert(page.includes(words), page)
    await yes(d)
    const there = new URL((await comes(project, 'done')).link).searchParams.get('project'), site = `/studio-api/v1/projects/${there}/avatars`
    const named = async () => (await an.get(site)).json.map((c) => [c.id, c.name]).sort()
    assert.deepEqual(await named(), [[lan, 'Lan'], [mai, 'Mai']].sort())
    const own = { headers: { authorization: 'Bearer ' + readFileSync(join(home, 'sessions', project, 'owner.key'), 'utf8') } }, here = async (path) => Buffer.from(await (await fetch(`http://127.0.0.1:${free}/studio-api/v1/projects/${project}/avatars${path}`, own)).arrayBuffer())
    for (const path of [`/${lan}/export.charakit`, `/${lan}/versions/1.vrm`, `/${mai}/export.charakit`]) assert.equal(sha((await an.get(site + path)).bytes), sha(await here(path)), path)
    const notesUrl = `/__studio/projects/${there}/notes`, online = async () => (await an.get(notesUrl)).json
    assert.match(JSON.stringify(await online()), /Tay cao quá/)

    // Changed on both sides. Only what is new goes, and the character is asked for as a whole.
    await an.send(`/__studio/projects/${there}/editor`, { action: 'agents', may: 'edit' })
    await updateCharacter(shelf.character(mai), (p) => void (p.name = 'Mai ở nhà'))
    await notes.change((all) => void Object.assign(all[0], { status: 'done', updated: '2026-12-24T09:00:00.000Z', reply: 'Đã hạ tay', history: [...all[0].history, { at: '2026-12-24T09:00:00.000Z', status: 'done', text: 'Đã hạ tay', by: 'Claude Code' }] }))
    const looked = await send({ project })
    assert.deepEqual([looked.state, looked.online?.changed], ['done', true], 'a changed character is not seen')
    assert.match(looked.next, /^This call sent nothing\..* is not online/, 'an agent could say that the change is there')
    const d6 = await receive({ project: there }), from = files().length
    assert.equal((await send({ project, ticket: d6.ticket, notes: true })).state, 'listed')
    const text = await until('the page does not say what changes', async () => { const { text } = await an.visit(pageOf(d6)); return /Những gì sẽ đổi ở đây/.test(text) && text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') })
    assert.match(text, /Nhân vật Mai đã đổi, nay tên là “ ?Mai ở nhà ?”.*Không ghi chú nào bị xóa/)
    assert.doesNotMatch(text, /Nhân vật Lan/)
    await yes(d6)
    await comes(project, 'done')
    assert.deepEqual(await named(), [[lan, 'Lan'], [mai, 'Mai ở nhà']].sort())
    assert.match(JSON.stringify(await online()), /Đã hạ tay/)
    assert.equal(files().slice(from).length, 2, 'more went than the state of one character and the notes')
    assert.deepEqual(readdirSync(join(home, 'sessions/sending')), [])

    // Lan is changed on both sides: the page asks, and the one that was there stays as a copy, finished as it was.
    await updateCharacter(shelf.character(lan), (p) => void (p.name = 'Lan ở nhà'))
    await updateCharacter(shelf.character(mai), (p) => void (p.name = 'Mai lần nữa'))
    await an.send(`${site}/${lan}`, { name: 'Lan trên mạng' }, 'PATCH')
    const d7 = await receive({ project: there })
    assert.equal((await send({ project, ticket: d7.ticket, notes: true })).state, 'listed')
    const asks = await until('the page asks nothing', async () => { const { text } = await an.visit(pageOf(d7)); return /name="q0"/.test(text) && text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') })
    assert.match(asks, /Nhân vật Lan trên mạng/)
    if (process.argv[2]) await pictures('sending-characters', pageOf(d7))
    await yes(d7, { q0: 'here' })
    await comes(project, 'done')
    const all = (await an.get(site)).json, copy = all.find((c) => ![lan, mai].includes(c.id)), versions = async (id) => (await an.get(`${site}/${id}/export.charakit`)).status
    assert.deepEqual(all.map((c) => c.name).sort(), ['Lan ở nhà', `Lan trên mạng (${new Date().toISOString().slice(0, 10)})`, 'Mai lần nữa'].sort())
    assert.deepEqual([sha((await an.get(`${site}/${copy.id}/versions/1.vrm`)).bytes), await versions(copy.id)], [sha(await here(`/${lan}/versions/1.vrm`)), 200])
    assert.equal(sha((await an.get(`${site}/${lan}/export.charakit`)).bytes), sha(await here(`/${lan}/export.charakit`)))
    assert.equal((await send({ project })).online?.changed ?? false, false, 'what went is still said to be another')

    // ---- Back: to another computer of hers, which does not know the account.
    const root2 = at('home2'), port2 = await portOf()
    setSite(root2, SITE)
    const other = await studio(root2, port2), fetch2 = (args) => other.get('receive_project', args), give = await receiver(an, 'send_project')
    const till = async (get, state) => { let now; return until(() => `not ${state}: ${JSON.stringify(now)} ${JSON.stringify(calls.slice(-6))} ${it.said.slice(-600)} ${said.slice(-600)}`, async () => ((now = await get({})), now.state === state && now), 60) }
    const door = (d, path = '', word) => new Promise((ok, no) => https.get(`${SITE}/api/v1/deliveries/${d.delivery}${path}`, { rejectUnauthorized: false, headers: { authorization: 'Bearer ' + d.ticket.split('.')[1], ...(word && { 'studio-word': word }) } }, async (r) => { let text = ''; for await (const part of r) text += part; ok([r.statusCode, JSON.parse(text).code]) }).on('error', no))
    const chrome = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }), seen = []
    try {
      const context = await chrome.newContext({ viewport: { width: 1000, height: 1200 }, locale: 'vi-VN', ignoreHTTPSErrors: true }), page = await context.newPage(), shot = async (name) => {
        if (process.argv[2]) for (const width of [390, 1000]) await page.setViewportSize({ width, height: 1200 }), await page.screenshot({ path: join(process.argv[2], `${name}-${width}.png`), fullPage: true })
      }
      await context.addCookies(cookiesOf(an, SITE))
      page.on('framenavigated', (f) => seen.push(f.url()))
      const b1 = await give({ project: there, notes: true }), asked = await fetch2({ ticket: b1.ticket })
      assert.deepEqual([b1.state, b1.project, asked.state, asked.name, asked.into, new URL(asked.link).origin], ['open', there, 'asked', 'Xưởng', undefined, 'http://127.0.0.1:' + port2])
      assert.deepEqual([await door(b1), await door(b1, '/contents'), await door(b1, '/files/' + '0'.repeat(64))], [[200, undefined], [409, 'DELIVERY_WAITS'], [409, 'DELIVERY_WAITS']])
      // The site's own page without the link of a computer has no yes.
      assert.doesNotMatch((await an.visit(pageOf(b1))).text, /value="yes"/)
      await page.goto(asked.link)
      assert.equal(page.url(), SITE + pageOf(b1), 'where it goes back to stays in the address')
      for (const text of ['Chép Xưởng về máy này?', 'Lan ở nhà', 'Mai lần nữa']) assert.equal(await page.getByText(text).first().isVisible(), true, text)
      await shot('back-asks')
      await page.click('button[value="yes"]')
      await page.waitForURL(asked.link)
      await page.getByText('Xưởng đã ở trên máy này').waitFor()
      await shot('back-done')
      // With her yes, the ticket alone still gets nothing: whoever has it does not have the word.
      assert.deepEqual([await door(b1), await door(b1, '/contents'), await door(b1, '/contents', 'x'.repeat(43))], [[200, undefined], [409, 'DELIVERY_OVER'], [409, 'DELIVERY_OVER']])
      const got = await till(fetch2, 'done'), local = async (path) => Buffer.from(await (await fetch(`http://127.0.0.1:${port2}/studio-api/v1/projects/${got.project}/avatars${path}`, { headers: { authorization: 'Bearer ' + readFileSync(join(root2, 'sessions', got.project, 'owner.key'), 'utf8') } })).arrayBuffer())
      for (const path of [`/${lan}/export.charakit`, `/${lan}/versions/1.vrm`, `/${mai}/export.charakit`, `/${copy.id}/export.charakit`]) assert.equal(sha(await local(path)), sha((await an.get(site + path)).bytes), path)
      const notes2 = notesStore(got.project, false, root2)
      assert.deepEqual([(await notes2.load()).map((n) => [n.text, n.reply]), sha(await notes2.picture(N))], [[['Tay cao quá', 'Đã hạ tay']], sha(photo)])
      assert.deepEqual([(await give({ delivery: b1.delivery })).state, accountOf(root2)], ['done', undefined], 'the computer took the account over')

      // Changed on both sides. This computer asks, on its own page, and only in the browser that brought the word.
      const post2 = as(got.project, root2, port2), online = `/__studio/projects/${there}/editor`
      await post2('editor', 'application/json', JSON.stringify({ action: 'agents', may: 'edit' }))
      const key = { authorization: 'Bearer ' + readFileSync(join(root2, 'sessions', got.project, 'owner.key'), 'utf8') }, doc = async () => (await fetch(`http://127.0.0.1:${port2}/studio-api/v1/projects/${got.project}/editor`, { headers: key })).json()
      const here1 = await doc(), site1 = (await an.get(online)).json, axe = glb('Rìu', 40_000)
      await post2('editor', 'application/json', JSON.stringify({ action: 'save', base: here1.revision, state: { ...here1.state, note: 'Ở máy hai' } }))
      const up = (await an.ask(`/__studio/projects/${there}/models`, { method: 'POST', headers: { ...ours, 'Content-Type': 'model/gltf-binary' }, body: axe })).json
      await an.send(online, { action: 'save', base: site1.revision, state: { ...site1.state, note: 'Trên mạng', labels: { crane: 'Gác cổng' } }, upload: { label: 'Rìu', hash: up.hash } })
      const b2 = await give({ project: there }), from = files().length, next = await fetch2({ ticket: b2.ticket })
      assert.deepEqual([next.state, next.into], ['asked', got.project])
      await page.goto(next.link)
      await page.click('button[value="yes"]')
      await page.waitForURL(next.link)
      await page.getByText('Cả hai bên đều đã đổi').waitFor()
      const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
      assert.match(text, /Đưa thay đổi vào Xưởng\?.*Model Rìu mới.*Gác cổng.*Trên mạng.*Ở máy hai/)
      await shot('back-compare')
      assert.equal((await doc()).state.note, 'Ở máy hai')
      assert.equal((await fetch(next.link, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'do=yes' })).status >= 400 || (await fetch2({})).state === 'compare', true)
      await page.locator('input[name="q0"][value="there"]').check()
      await page.click('button[value="yes"]')
      await page.getByText('Các thay đổi đã vào dự án của bạn').waitFor()
      const merged = await doc(), went = files().slice(from).map((c) => c.path.split('/').at(-1))
      assert.deepEqual([merged.state.note, merged.state.labels, merged.state.models.map((m) => m.label)], ['Ở máy hai', { crane: 'Gác cổng' }, ['Rìu']])
      assert(went.length === 2 && went.includes(sha(axe)), 'more came than the document and the new model: ' + went)
      const undone = await other.get('undo_changes', { project: got.project, revision: merged.revision })
      const { state: before } = await doc()
      assert.deepEqual([undone.saved, before.labels, before.models], [true, {}, []])

      // The first computer sent it there, so there it goes into the project it is: nothing is made twice.
      const b3 = await give({ project: there })
      assert.match((await mine.call('receive_project', { ticket: b3.ticket })).refused, /AGENTS_LOOK_ONLY/)
      await post('editor', 'application/json', JSON.stringify({ action: 'agents', may: 'edit' }))
      const back = await mine.get('receive_project', { ticket: b3.ticket })
      assert.deepEqual([back.state, back.into], ['asked', project])
      await page.goto(back.link)
      await page.click('button[value="yes"]')
      await page.getByText('Đưa thay đổi vào Xưởng?').waitFor()
      assert.doesNotMatch(await page.locator('main').innerText(), /Nhân vật (Lan ở nhà|Mai)/)
      await page.click('button[value="yes"]')
      await page.getByText('Các thay đổi đã vào dự án của bạn').waitFor()
      const files1 = JSON.parse((await (await fetch(`http://127.0.0.1:${free}/studio-api/v1/projects/${project}/editor`, own)).text()))
      assert.deepEqual([files1.state.note, files1.state.models.map((m) => m.label)], ['Trên mạng', ['Rìu']])

      // She says no on the site: that computer hears of it, and nothing came.
      const b4 = await give({ project: there })
      await fetch2({ ticket: b4.ticket })
      assert.equal((await an.form(pageOf(b4), { do: 'stop' })).status, 303)
      assert.equal((await till(fetch2, 'ended')).project, undefined)
      // A word is never in an address that stays, and Chrome went nowhere else.
      assert(seen.every((u) => u.startsWith(SITE) || u.startsWith('http://127.0.0.1:' + port2 + '/online/') || u.startsWith('http://127.0.0.1:' + free + '/online/')), seen.join('\n'))
      assert(!/word=/.test(page.url()))
    } finally {
      await chrome.close()
      await other.close()
    }
  }

  // ---- Bình's ticket once more. Now this computer knows whose account it sends to.
  const asked = await nothingOfHers(), again = await mine.call('send_project', { project: quay.project, ticket: planted.ticket })
  assert.match(again.refused, /SEND_ACCOUNT/)
  assert.deepEqual([await nothingOfHers(), accountOf(home).id], [asked + 1, id.an])

  // ---- A large one, and the line breaks twice in the middle of it.
  const castle = await made('Castle', 'Nặng', [['Khiên', glb('Khiên')], ['Lâu đài', glb('Lâu đài', 88_000_000)]]), big = castle.models[1]
  const d3 = await receive({ name: 'Lâu đài' }), asks = await send({ project: castle.project, ticket: d3.ticket }), from = calls.length
  assert.equal(asks.state, 'listed')
  let cuts = 0
  cut = (c) => cuts < 2 && c.path.endsWith(big.hash) && c.bytes > 30_000_000 && ++cuts > 0
  await yes(d3)
  await same((await comes(castle.project, 'done')).link, 'Nặng', castle.models)
  const went = calls.slice(from).filter((c) => c.path.includes('/files/'))
  assert.deepEqual([cuts, went.filter((c) => c.path.endsWith(big.hash)).map((c) => c.whole), went.length], [2, [false, false, true], 5]) // the document and the shield once
  cut = () => false

  // ---- She says no.
  const d4 = await receive({ name: 'Không' }), before = files().length
  assert.match((await mine.call('send_project', { ticket: d4.ticket })).refused, /Say which project\. Made on this computer: .*Quay.*Castle|Castle.*Quay/) // it guesses none
  assert.equal((await send({ project: quay.project, ticket: d4.ticket })).state, 'listed')
  assert.equal((await an.form(pageOf(d4), { do: 'stop' })).status, 303)
  const no = await comes(quay.project, 'ended')
  assert.deepEqual([/Nothing was made/.test(no.why), files().length, await state(d4)], [true, before, 'ended'])

  // ---- The agent's program ends while the large file is on the line. The next one goes on by itself.
  const d5 = await receive({ name: 'Lâu đài 2' })
  assert.equal((await send({ project: castle.project, ticket: d5.ticket })).state, 'listed')
  let there
  const half = new Promise((r) => (there = r))
  cut = (c) => (c.path.includes(d5.delivery) && c.path.endsWith(big.hash) && c.bytes > 30_000_000 && there(), false)
  await yes(d5)
  await half
  await mine.close()
  await until('its API did not end with it', () => fetch(`http://127.0.0.1:${free}/health`).then(() => false, () => true))
  assert.equal(await state(d5), 'agreed')
  cut = () => false
  mine = await studio()
  await mine.get('studio_start') // any use of the Studio starts it
  await until(() => 'it did not go on: ' + JSON.stringify(calls.slice(-6)), async () => (await state(d5)) === 'done', 150)
  await same((await comes(castle.project, 'done')).link, 'Nặng', castle.models)

  // ---- The tickets: in their header, and nowhere else.
  await mine.close()
  await until('its API did not end with it', () => fetch(`http://127.0.0.1:${free}/health`).then(() => false, () => true))
  const secrets = tickets.map((t) => t.split('.')[1])
  assert(secrets.length === 14 && secrets.every((t) => /^aaat_[\w-]{43}$/.test(t)))
  assert.deepEqual([odd, secrets.filter((t) => (it.said + said).includes(t)), /aaat_/.test(it.said + said)], [[], [], false])
  for (const root of [home, at('home2')]) for (const f of readdirSync(root, { recursive: true, withFileTypes: true })) if (f.isFile()) assert(!readFileSync(join(f.parentPath, f.name)).includes('aaat_'), 'a ticket is still in ' + f.name)
  assert(existsSync(join(home, 'online.json')))
  await sql.end()
  it.child.kill('SIGTERM')
  await it.ended
  console.log('hosted-sending ok: six projects from this computer, two of them sent again, one with characters and notes three times, one of 88 MB over a line that broke twice, one on after its program ended, one refused; one back to another computer and again into it, and into the one it came from; and nothing for a stranger')
} finally {
  killAll()
  db.stop()
  line.closeAllConnections()
}
process.exit()
