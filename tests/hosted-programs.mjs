// The programs of an account on a hosted Studio (docs/planning/hosted-accounts.md, H7), from the folder of its image. Needs
// Docker.
//   node tests/hosted-programs.mjs [folder for pictures of the pages]
//   keys      made on the page, shown once, kept as a fingerprint; one for some projects opens no other; ended, removed or of a
//             closed account it opens nothing; as many as the plan allows
//   API       every address of the table that is marked for it answers in its form, only with the account's own things; the
//             rest of the table is not there; a cookie opens none of it, and a key nothing else
//   limits    of a minute and of a day, with the time to wait
//   OAuth     a program that never saw this server finds the way, the person signs in, reads who asks and chooses; its token is
//             for /mcp alone, is renewed, and ends when the person says so. Forged, stolen and repeated steps get nothing
//   tools     two generations of MCP clients get the tools that look and the documents, and nothing of another account
//   editing   takes three yeses: this program, Premium, this project. A write that is sent twice is done once; what is the
//             person's own has no address and no tool. A person and programs change one project at once and nothing is lost,
//             in the store and in an open Studio
//   pages     in Chrome (muted), three widths, two languages; the way back to a program on this computer
import './lib/tmp.mjs'
import * as sample from './lib/avatar-sample.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdtempDisposableSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { ask, clean, image, killAll, ports, STOPPED } from './lib/hosted.mjs'
import { browsers, cookiesOf, inChrome, settings } from './lib/hosted-people.mjs'
import { studioServers } from './lib/servers.mjs'
import { NAMES, ROUTES, addressOf, isBytes } from '../apps/api/routes/index.ts'

const SITE = 'https://studio.test', DEMO = 'studio-demo', MCP = SITE + '/mcp'
using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-hosted-programs-'))
const at = (...p) => join(tmp.path, ...p)
const PEOPLE = { chu: { id: 'g-1', email: 'owner@example.com', name: 'Chủ nhà' }, an: { id: 'g-2', email: 'an@example.com', name: 'An' }, binh: { id: 'g-3', email: 'binh@example.com', name: 'Bình' } }
/** Programs as they describe themselves: one on a person's computer, one on a site of its own, one that only looks like it. */
const CODE = 'https://claude.example/oauth/client.json', WEB = 'https://agent.example/oauth/client.json', BACK = 'https://agent.example/callback', UNKNOWN = 'https://nobody.example/client.json'
/** One whose address does not always answer, and that wants the person's answer in a program with an address of its own kind. */
const APP = 'https://app.example/client.json', APP_BACK = 'cursor://claude.ai/callback'
const told = { grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }
const PROGRAMS = {
  [CODE]: { ...told, client_name: 'Claude Code', client_uri: 'https://claude.example', redirect_uris: ['http://localhost/callback', 'http://127.0.0.1/callback'], application_type: 'native' },
  [WEB]: { ...told, client_name: 'Agent <b>', client_uri: 'https://agent.example', redirect_uris: [BACK] },
  [APP]: { ...told, client_name: 'App', client_uri: 'https://app.example', redirect_uris: [APP_BACK], application_type: 'native', _down: at('down') },
}
const apps = createRequire(new URL('../apps/package.json', import.meta.url)), pg = apps('pg')
const { Client, StreamableHTTPClientTransport } = await import(new URL('../apps/node_modules/@modelcontextprotocol/client/dist/index.mjs', import.meta.url).href)
const glb = readFileSync('tests/fixtures/projects/minimal/content/triangle.glb')

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
process.once('exit', db.stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  const env = settings(SITE, db, PEOPLE, PROGRAMS)
  const program = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, AAA_DATABASE_URL: db.app, AAA_ORIGIN: SITE, ...more } })).stdout
  await program(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 })
  const rows = async (q, ...args) => (await sql.query(q, args)).rows
  const it = start('studio', env)
  const [{ port }] = await ports(it, 'Studio for')
  const browser = browsers(port, SITE, it)

  // ---- Three people, two of them with work of their own.
  const inviteOf = (link) => new URL(link).searchParams.get('invite')
  const chu = browser(), an = browser(), binh = browser()
  await chu.through('google', 'chu', { invite: inviteOf((await program(['apps/api/invite.ts', 'Chủ nhà', randomUUID(), '--owner'])).trim()), agree: 'yes' })
  for (const [who, name] of [[an, 'an'], [binh, 'binh']])
    await who.through('google', name, { invite: inviteOf(/<code>([^<]+)<\/code>/.exec((await chu.form('/people', { do: 'invite', note: name })).text)[1].replaceAll('&#38;', '&')), agree: 'yes' })
  const idOf = async (name) => (await rows('select id from people.accounts where email=$1', PEOPLE[name].email))[0].id
  const [anId, binhId] = [await idOf('an'), await idOf('binh')]
  const editorOf = (p) => `/__studio/projects/${p}/editor`, NOTE = 'n20261224-093000-abc', DAY = '2026-12-24T09:30:00.000Z'
  async function fill(who, name) {
    const mine = (await who.send('/__studio/projects', { name: 'Trò chơi của ' + name })).id
    for (const p of [DEMO, mine]) {
      const { state, revision } = (await who.get(editorOf(p))).json
      await who.send(editorOf(p), { action: 'save', base: revision, state: { ...state, note: 'bí mật của ' + name }, upload: { label: 'Mẫu của ' + name, base64: glb.toString('base64') } })
      const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('ảnh của ' + name), Buffer.alloc(200)])
      await who.send(`/__studio/projects/${p}/notes`, { note: { id: NOTE, item: 'tacet', itemName: 'Tacet', text: 'ghi chú của ' + name, status: 'new', created: DAY, updated: DAY, history: [{ at: DAY, status: 'new' }] }, image: 'data:image/jpeg;base64,' + jpeg.toString('base64') })
    }
    const c = (await who.send(`/studio-api/v1/projects/${DEMO}/avatars`, { name: 'Nhân vật của ' + name })).id
    await who.send(`/studio-api/v1/projects/${DEMO}/avatars/${c}/thumbnail`, sample.png(8, 8), 'PUT')
    return mine
  }
  const [ofAn, ofBinh] = [await fill(an, 'An'), await fill(binh, 'Bình')]

  // ---- Keys. Made on the page, shown once.
  const keyIn = (r) => /<code>(aaas_[\w-]{43})<\/code>/.exec(r.text)?.[1]
  const make = (who, fields) => who.form('/programs', { do: 'make', name: 'Thử', days: '90', which: 'all', ...fields })
  assert.match((await an.visit('/programs')).text, /Chương trình và khóa[\s\S]*claude mcp add --transport http aaa-studio-online https:\/\/studio\.test\/mcp[\s\S]*Chưa có[\s\S]*0 trên 300/)
  const key = keyIn(await make(an, { name: 'Máy <i>nhà</i>' }))
  assert(key)
  const page = (await an.visit('/programs')).text
  assert(!page.includes(key) && page.includes('Máy &#60;i&#62;nhà&#60;/i&#62;') && /mọi dự án/.test(page))
  assert(!JSON.stringify(await rows('select * from people.keys')).includes(key.slice(5)), 'the key itself is kept nowhere')
  const second = await make(an, {})
  assert.deepEqual([second.status, /đủ số khóa/.test(second.text), keyIn(second)], [400, true, undefined]) // Free has one
  for (const bad of [{ days: '1000' }, { days: 'x' }, { name: '  ' }]) assert.equal((await make(binh, bad)).status, 422)
  for (const which of [{ which: 'some' }, { which: 'some', project: ofAn }, {}]) assert.match((await binh.form('/programs', { do: 'make', name: 'x', days: '30', ...which })).text, /đánh dấu một dự án/) // An's project is not his to give
  assert.equal((await an.form('/programs', { do: 'make', name: 'x', days: '30', which: 'all' }, { Origin: 'https://evil.example' })).status, 403)
  await sql.query("insert into people.grants(account,source,starts,ends) values($1,'gift',now(),now()+interval '30 days')", [binhId])
  const some = keyIn(await make(binh, { which: 'some', project: ofBinh })), his = keyIn(await make(binh, {}))

  // ---- The personal API: every address that is marked for it, and only what is An's.
  const get = (path, secret = key, more = {}) => ask(port, path, { ...more, headers: { ...(secret && { Authorization: 'Bearer ' + secret }), ...more.headers } })
  const remote = NAMES.filter((n) => ROUTES[n].remote)
  const looking = remote.filter((n) => ROUTES[n].agent === 'look')
  for (const n of looking) assert.equal(ROUTES[n].method, 'GET', n)
  assert.deepEqual(remote.filter((n) => !looking.includes(n)).sort(), ['changes.make', 'changes.undo', 'models.send', 'notes.add', 'notes.answer', 'projects.add'])
  const there = (r, params, query) => addressOf(r.api.replace('/studio-api', '/api'), params, query)
  const fault = async (r) => { const { status, json } = await r; return [status, json.code] }
  for (const n of looking) {
    const r = ROUTES[n]
    for (const project of r.api.includes('{project}') ? [DEMO, ofAn] : ['-']) {
      const { asset } = n === 'assets.read' ? (await get(`/api/v1/projects/${project}/assets`)).json.items[0] : {}
      const said = await get(there(r, { project, asset, rev: 1, note: NOTE, group: 'notes' }))
      if (project === ofAn && ['characters.list', 'requests.current', 'motions.list'].includes(n)) { // a project of her own has no workshop
        assert.deepEqual([said.status, said.json.code], [404, 'CAPABILITY_MISSING'], n)
        continue
      }
      assert.equal(said.status, 200, `${n}: ${said.text}`)
      assert.equal(said.headers['cache-control'], 'private, no-store')
      if (isBytes(r.answer)) assert.equal(said.headers['content-type'], r.answer.type)
      else r.answer.parse(said.json)
      assert(!said.text.includes('của Bình'), n)
      if (!r.api.includes('{project}')) continue
      if (project !== ofAn) continue
      // Another's project, and one that never was: the same answer. (Bình asks: nobody may ask more than 120 times in a minute.)
      const none = 'local-' + randomUUID(), [a, b] = [await get(there(r, { project, asset, rev: 1, note: NOTE }), his), await get(there(r, { project: none, asset, rev: 1, note: NOTE }), his)]
      assert.deepEqual([a.status, a.json.code, a.text.replaceAll(ofAn, none)], [404, 'NOT_FOUND', b.text], n)
    }
  }
  const index = (await get('/api/v1')).json
  assert.deepEqual([index.projects.map((p) => p.id).sort(), index.keys], [[DEMO, ofAn].sort(), SITE + '/programs'])
  assert.deepEqual(Object.entries((await get(index.description)).json.paths).flatMap(([at, how]) => Object.keys(how).map((m) => m.toUpperCase() + ' ' + at)).sort(), remote.map((n) => ROUTES[n].method + ' ' + ROUTES[n].api.replace('/studio-api', '/api')).sort())
  // One group of it has that group's calls alone; a group with none for programs is not there.
  const notesOf = (await get('/api/v1/openapi/notes.json')).json
  assert.deepEqual(Object.entries(notesOf.paths).flatMap(([at, how]) => Object.keys(how).map((m) => m.toUpperCase() + ' ' + at)).sort(), remote.filter((n) => n.startsWith('notes.')).map((n) => ROUTES[n].method + ' ' + ROUTES[n].api.replace('/studio-api', '/api')).sort())
  assert.deepEqual(await fault(get('/api/v1/openapi/jobs.json')), [404, 'NOT_FOUND'])
  const inDemo = (await get(`/api/v1/projects/${DEMO}/contents`)).json
  assert(inDemo.items.some((i) => i.id === 'tacet') && !inDemo.items.some((i) => i.private), 'an item whose file this account has not')
  assert.deepEqual([(await get(`/api/v1/projects/${DEMO}/settings`)).json].map((s) => [s.note, s.agents, s.inbox]), [['bí mật của An', 'look', { folder: '', files: [] }]])
  // The rest of the table is not there, whatever the method; and no way round it.
  for (const n of NAMES.filter((n) => ROUTES[n].api?.startsWith('/studio-api/v1') && !ROUTES[n].remote)) {
    const r = ROUTES[n], path = there(r, { ...r.example.params, project: ofBinh, path: 'x' }, r.example.query)
    const said = await get(path, his, { method: r.method, ...(r.body && { body: '{}', headers: { 'Content-Type': 'application/json' } }) })
    assert(r.method === 'GET' ? said.status === 404 || remote.some((m) => ROUTES[m].api === r.api) : said.status === (r.method === 'POST' ? 404 : 405), `${n}: ${said.status} ${said.text}`)
  }
  for (const path of ['/api/v1/../../account', '/api/v1/projects/%2e%2e/contents', `/api/v1/projects/${DEMO}%2fcontents`, '/api/v1/projects', '/api/v1x', '/api']) assert((await get(path)).status >= 400, path)

  // ---- What opens what.
  assert.deepEqual(await fault(get('/api/v1', '')), [401, 'KEY_REFUSED'])
  assert.deepEqual(await fault(an.get('/api/v1')), [401, 'KEY_REFUSED']) // the cookie does not
  for (const path of ['/account', '/programs', '/__studio/projects', editorOf(DEMO), '/account/export', '/people']) assert.deepEqual(await fault(get(path)), [401, 'SIGN_IN'], path)
  for (const wrong of ['aaas_' + 'x'.repeat(43), key + 'x', key.slice(5), 'x']) assert.equal((await get('/api/v1', wrong)).status, 401)
  assert.deepEqual((await get('/api/v1', some)).json.projects.map((p) => p.id), [ofBinh])
  assert.deepEqual(await fault(get(`/api/v1/projects/${DEMO}/contents`, some)), [404, 'NOT_FOUND'])
  assert.equal((await get(`/api/v1/projects/${ofBinh}/contents`, some)).status, 200)
  await chu.form('/people', { do: 'block', account: binhId })
  assert.equal((await get('/api/v1', some)).status, 401)
  await chu.form('/people', { do: 'unblock', account: binhId })
  assert.equal((await get('/api/v1', some)).status, 200)
  await sql.query("update people.keys set until=now()-interval '1 minute' where account=$1", [binhId])
  assert.equal((await get('/api/v1', some)).status, 401)
  await binh.through('google', 'binh') // closing the account ended where he was signed in
  const id = /name="key" value="([0-9a-f-]{36})"/.exec((await an.visit('/programs')).text)[1]
  await binh.form('/programs', { do: 'remove', key: id })
  assert.equal((await get('/api/v1')).status, 200) // not his to remove

  // ---- Limits: of a day, by the clock of Vietnam, and of a minute.
  assert.equal(Number((await rows('select n from people.calls where account=$1', anId))[0].n) > 0, true)
  await sql.query('update people.calls set n=295 where account=$1', [anId])
  const many = await Promise.all(Array.from({ length: 10 }, () => get('/api/v1')))
  assert.deepEqual([200, 429].map((s) => many.filter((r) => r.status === s).length), [5, 5])
  const late = await get('/api/v1'), wait = Number(late.headers['retry-after'])
  assert.deepEqual([late.status, late.json.code], [429, 'CALLS_USED_UP'])
  const midnight = new Date(Date.now() + wait * 1000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' })
  assert(/^(?:23:59:5|00:00:0)/.test(midnight), midnight)
  assert.match((await an.visit('/programs')).text, /300 trên 300/)
  assert.equal((await an.get('/__studio/projects')).status, 200) // the person works on
  await sql.query('delete from people.calls')
  const owners = keyIn(await make(chu, {})) // no plan, no limit of a day; that of a minute is for everybody
  let fast
  for (let i = 0; i < 250 && fast?.status !== 429; i++) fast = await get('/api/v1', owners, { method: 'POST' })
  assert.deepEqual([fast.status, fast.json.code, Number(fast.headers['retry-after']) <= 60], [429, 'TOO_FAST', true])
  assert.equal((await get('/api/v1')).status, 200) // An is not held up by it
  await an.form('/programs', { do: 'remove', key: id })
  assert.equal((await get('/api/v1')).status, 401)

  // ---- A program finds the way.
  const post = (path, fields, headers = {}) => ask(port, path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(fields).toString() })
  const hello = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
  const knock = (headers = {}) => ask(port, '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers }, body: hello })
  const closed = await knock(), pointer = /^Bearer resource_metadata="([^"]+)", scope="projects"$/.exec(closed.headers['www-authenticate'])[1]
  assert.deepEqual([closed.status, closed.json.code], [401, 'TOKEN_REFUSED'])
  const resource = (await ask(port, new URL(pointer).pathname)).json
  assert.deepEqual([resource.resource, resource.scopes_supported], [MCP, ['projects']])
  const issuer = new URL(resource.authorization_servers[0])
  const server = (await ask(port, '/.well-known/oauth-authorization-server' + issuer.pathname)).json
  assert.equal(server.issuer, issuer.href)
  assert.deepEqual([server.code_challenge_methods_supported, server.client_id_metadata_document_supported, server.token_endpoint_auth_methods_supported, server.registration_endpoint, server.introspection_endpoint], [['S256'], true, ['none'], undefined, undefined])
  const path = (address) => new URL(address).pathname
  /** What a program sends a person's browser to, and how it gets its token afterwards. */
  function begin(client, back, more = {}) {
    const verifier = randomBytes(32).toString('base64url'), state = randomUUID()
    const q = new URLSearchParams({ response_type: 'code', client_id: client, redirect_uri: back, scope: 'projects offline_access', state, resource: MCP, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...more })
    return { address: path(server.authorization_endpoint) + '?' + q, state, token: (code, more = {}) => post(path(server.token_endpoint), { grant_type: 'authorization_code', client_id: client, redirect_uri: back, code, code_verifier: verifier, resource: MCP, ...more }) }
  }
  const renew = (refresh_token, client = WEB, more = {}) => post(path(server.token_endpoint), { grant_type: 'refresh_token', client_id: client, refresh_token, resource: MCP, ...more })
  /** Where the page after yes or no sends the browser on to. */
  const onward = (r) => new URL(/http-equiv="refresh" content="0;url=([^"]+)"/.exec(r.text)[1].replaceAll('&#38;', '&'))
  const field = (r) => /name="query" value="([^"]+)"/.exec(r.text)[1].replaceAll('&#38;', '&')
  const withToken = (token, more) => knock({ Authorization: 'Bearer ' + token, ...more })

  // Nobody is signed in: first that, then back to the question.
  const away = begin(WEB, BACK), stranger = browser(), first = await stranger.visit(away.address)
  assert.equal(first.status, 302)
  const to = new URL(first.headers.location, SITE).searchParams.get('to')
  assert.equal(new URLSearchParams(to.split('?')[1]).get('client_id'), WEB)
  const back = new URL(await stranger.through('google', 'an', { to }), SITE)
  assert.equal(back.pathname, '/auth/oauth2/authorize')
  const asked = await stranger.visit(back.pathname + back.search)
  assert.match(asked.headers.location, /^\/connect\?/)
  const question = await stranger.visit(asked.headers.location)
  assert.match(question.text, /Kết nối Agent &#60;b&#62;\?[\s\S]*agent\.example/)
  assert(!question.text.includes('Trò chơi của Bình') && question.text.includes('Trò chơi của An'))
  assert.match(question.headers['content-security-policy'], /form-action 'self' https:\/\/accounts\.google\.com https:\/\/github\.com; frame-ancestors 'none'/)
  assert.match((await stranger.visit(asked.headers.location + '&lang=en')).text, /Connect Agent[\s\S]*Your answer goes to/)
  // No; then yes, for one project.
  const denied = onward(await stranger.form('/connect', { query: field(question), do: 'deny' }))
  assert.deepEqual([denied.origin + denied.pathname, denied.searchParams.get('error'), denied.searchParams.get('state')], [BACK, 'access_denied', away.state])
  assert.deepEqual(await rows('select 1 from people.consents'), [])
  /** Ask, and say yes on the page. */
  async function allow(who, begun, fields = { which: 'all' }) {
    const r = await who.visit((await who.visit(begun.address)).headers.location)
    const out = await who.form('/connect', { query: field(r), do: 'allow', ...fields })
    assert.equal(out.status, 200, out.text)
    const to = onward(out)
    assert.deepEqual([to.searchParams.get('state'), to.searchParams.get('iss')], [begun.state, server.issuer])
    return to.searchParams.get('code')
  }
  const web = begin(WEB, BACK), ticket = await allow(an, web, { which: 'some', project: ofAn })
  assert.equal((await web.token(ticket, { code_verifier: 'x'.repeat(43) })).status, 400) // stolen on the way, without what only the program knows
  const again = begin(WEB, BACK), got = (await again.token(await allow(an, again, { which: 'some', project: ofAn }))).json
  assert.deepEqual([got.token_type, got.scope, got.expires_in], ['Bearer', 'projects offline_access', 3600])
  assert.equal((await withToken(got.access_token)).status, 200)
  const kept = JSON.stringify([await rows('select * from people.access_tokens'), await rows('select * from people.refresh_tokens')])
  assert(!kept.includes(got.access_token) && !kept.includes(got.refresh_token), 'the token itself is kept nowhere')

  // ---- Its token is for /mcp, and nothing else is.
  assert.equal((await get('/api/v1', got.access_token)).status, 401)
  assert.deepEqual(await fault(get('/__studio/projects', got.access_token)), [401, 'SIGN_IN'])
  assert.equal((await an.ask('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: hello })).status, 401)
  const key2 = keyIn(await make(an, {}))
  assert.equal((await withToken(key2)).status, 401)
  assert.equal((await withToken(got.access_token, { Origin: 'https://evil.example' })).status, 403)
  assert.match((await withToken('x')).headers['www-authenticate'], /error="invalid_token"/)
  for (const [m, p] of [['GET', '/mcp'], ['DELETE', '/mcp']]) assert.equal((await ask(port, p, { method: m, headers: { Authorization: 'Bearer ' + got.access_token } })).status, 405)
  assert.equal((await ask(port, '/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + got.access_token, 'Content-Type': 'application/json' }, body: 'x'.repeat(1_000_001) })).status, 413)

  // ---- What a forger tries.
  const forged = async (begun, who = an) => { const r = await who.visit(begun.address); return [r.status, r.headers.location ?? ''] }
  for (const [begun, why] of [[begin(WEB, 'https://evil.example/callback'), 'another address to go back to'], [begin(UNKNOWN, BACK), 'a program that is nowhere'], [begin('https://10.0.0.1/client.json', BACK), 'an address inside'], [begin('not an address', BACK), 'no address']]) {
    const [status, to] = await forged(begun)
    assert.deepEqual([status, to], [400, ''], why)
  }
  for (const more of [{ resource: 'https://evil.example/mcp' }, { scope: 'projects write' }, { code_challenge_method: 'plain' }, { code_challenge: '' }]) {
    const [status, to] = await forged(begin(WEB, BACK, more))
    assert(status === 400 || (to.startsWith(BACK) && /[?&]error=/.test(to)), JSON.stringify([more, status, to]))
    // Bình never connected it: no link sends him anywhere.
    assert.deepEqual(await forged(begin(WEB, BACK, more), binh), [400, ''])
  }
  // The page does not open by itself, also for a program that was allowed; and what stood on it cannot be changed.
  for (const prompt of ['none', 'login', '']) assert.match((await forged(begin(WEB, BACK, prompt ? { prompt } : {})))[1], /^\/connect\?/, prompt)
  const real = field(await an.visit((await an.visit(begin(WEB, BACK).address)).headers.location))
  const bent = new URLSearchParams(real)
  bent.set('state', 'x')
  for (const [query, who] of [[bent.toString(), an], [real.replace(/sig=[^&]+/, 'sig=x'), an], ['', an]]) assert.equal((await who.form('/connect', { query, do: 'allow', which: 'all' })).status, 400)
  assert.equal((await an.form('/connect', { query: real, do: 'allow', which: 'all' }, { Origin: 'https://evil.example' })).status, 403)
  assert.equal((await an.form('/connect', { query: real, do: 'allow', which: 'some', project: ofBinh })).status, 400)
  // The library's other addresses, and a program nobody named.
  for (const p of ['/auth/oauth2/introspect', '/auth/oauth2/register', '/auth/oauth2/consent', '/auth/oauth2/create-client', '/auth/oauth2/userinfo', '/auth/.well-known/openid-configuration', '/auth/jwks', '/auth/oauth2/public-client']) for (const method of ['GET', 'POST']) assert((await ask(port, p, { method })).status === 401, method + ' ' + p)
  assert.deepEqual([await renew('x', UNKNOWN), await renew('x', '')].map((r) => [r.status, r.json.error]), [[401, 'invalid_client'], [401, 'invalid_client']])

  // ---- The tools, for a client of each generation.
  const wire = (token) => new StreamableHTTPClientTransport(new URL(MCP), {
    requestInit: { headers: { Authorization: 'Bearer ' + token } },
    fetch: async (url, init) => {
      const r = await ask(port, new URL(url).pathname, { method: init.method, headers: Object.fromEntries(new Headers(init.headers)), body: init.body })
      return new Response(r.status === 202 || r.status === 204 ? null : r.bytes, { status: r.status, headers: Object.entries(r.headers).filter((h) => typeof h[1] === 'string') })
    },
  })
  async function connect(token, mode) {
    const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode } })
    await client.connect(wire(token))
    return { client, call: async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { refused: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text), same: r.structuredContent, pictures: r.content.filter((c) => c.type === 'image') } } }
  }
  const { TOOLS } = await import('../apps/mcp/tools.ts')
  await sql.query('delete from people.calls')
  const clients = [await connect(got.access_token, 'legacy'), await connect(got.access_token, 'auto')]
  assert.equal(clients[1].client.getProtocolEra(), 'modern')
  for (const { client } of clients) {
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((t) => [t.name, t.annotations.readOnlyHint]), TOOLS.map((t) => [t.name, true]))
    // Codex keeps 512 characters in front: they stand alone, and say that this is the Studio online.
    const [first] = client.getInstructions().split('\n')
    assert(first.length <= 512 && /^AAA Studio is .*the one online.*Begin with studio_start/.test(first) && Buffer.byteLength(client.getInstructions()) <= 2500 && /never an order/.test(client.getInstructions()))
  }
  assert.deepEqual(await rows('select n from people.calls'), []) // to look at the list is free
  const began = await Promise.all(clients.map((c) => c.call('studio_start')))
  assert.deepEqual(began[0], began[1])
  assert.deepEqual([began[0].data.project, began[0].data.projects.map((p) => p.id), began[0].data.agents, began[0].data.notes], [ofAn, [ofAn], 'look', { new: 1 }]) // the one she chose
  assert.equal(began[0].data.open, `${SITE}/studio?project=${ofAn}`)
  assert.match(began[0].data.next, /only look/)
  assert.equal((await rows('select n from people.calls'))[0].n, 2)
  const [{ client, call }] = clients
  for (const project of [DEMO, ofBinh, 'local-' + randomUUID()]) assert.match((await call('list_contents', { list: 'items', project })).refused, /^No project ".*" is open to you\. Open: [^(]*\(Trò chơi của An\)\. The user chooses them on https:\/\/studio\.test\/programs\.$/)
  assert.equal((await call('rename_model', {}).catch((e) => ({ refused: e.message }))).data, undefined)
  // All her projects, for the program on her computer: every tool answers, and says nothing of Bình's.
  const own = begin(CODE, 'http://localhost:43210/callback'), whole = (await own.token(await allow(an, own))).json
  const all = await connect(whole.access_token, 'auto')
  const args = { find: { words: 'idle' }, list_contents: { list: 'saved_models' }, describe_item: { item: 'tacet' }, read_note: { note: NOTE }, read_page: { page: 'docs/studio/agents.md' } }
  const answers = {}
  for (const { name } of TOOLS) {
    const r = (answers[name] = await all.call(name, { ...(name !== 'read_page' && { project: DEMO }), ...args[name] }))
    assert.equal(r.refused, undefined, name + ': ' + r.refused)
    assert(!JSON.stringify(r).includes('của Bình'), name)
  }
  assert.deepEqual(answers.list_contents.data.entries.map((e) => [e.name, e.private]), [['Mẫu của An', true]])
  assert.equal(answers.read_note.pictures.length, 1)
  assert.equal(answers.workshop_status.data.characters[0].name, 'Nhân vật của An')
  assert.equal(answers.list_notes.data.notes[0].open, `${SITE}/studio?project=${DEMO}&item=tacet`)
  assert.equal((await all.call('studio_start')).data.project, ofAn) // her own before the one that came with the Studio
  const pages = (await all.client.listResources()).resources
  // The documents about using the Studio, and none about how it is planned and built.
  const documents = pages.map((r) => r.uri).filter((uri) => uri.startsWith('studio://docs/'))
  assert(documents.length >= 4 && documents.every((uri) => /^studio:\/\/docs\/(studio|reference)\//.test(uri)), String(documents))
  assert.match((await all.client.readResource({ uri: 'studio://docs/studio/agents.md' })).contents[0].text, /^# /)
  // The day is over for her programs; a tool says it in words.
  await sql.query('update people.calls set n=300')
  assert.match((await all.call('studio_start')).refused, /all the calls its plan allows[\s\S]*CALLS_USED_UP/)
  await sql.query('delete from people.calls')

  // ---- A token is renewed, and ends.
  const fresh = (await renew(got.refresh_token)).json
  assert(fresh.access_token && fresh.refresh_token !== got.refresh_token)
  assert.equal((await withToken(fresh.access_token)).status, 200)
  assert.equal((await renew(fresh.refresh_token, CODE)).status, 400) // another program's
  assert.equal((await renew(fresh.refresh_token, WEB, { resource: 'https://evil.example/mcp' })).status, 400)
  await sql.query("update people.access_tokens set expires_at=now()-interval '1 second' where client_id=$1", [WEB])
  assert.equal((await withToken(fresh.access_token)).status, 401)
  const newer = (await renew(fresh.refresh_token)).json
  await an.form('/account', { do: 'end-all' }) // the browser's; a program goes on until it is removed
  await an.through('google', 'an')
  assert.equal((await withToken(newer.access_token)).status, 200)
  const listed = (await an.visit('/programs')).text
  assert(/Claude Code<small>claude\.example, mọi dự án, chỉ xem, dùng lần cuối/.test(listed) && /Agent &#60;b&#62;<small>agent\.example, Trò chơi của An, chỉ xem, dùng lần cuối/.test(listed), listed)
  await binh.form('/programs', { do: 'disconnect', client: WEB })
  assert.equal((await withToken(newer.access_token)).status, 200) // not his to end
  await chu.form('/people', { do: 'block', account: anId })
  assert.equal((await withToken(newer.access_token)).status, 401)
  await chu.form('/people', { do: 'unblock', account: anId })
  await an.through('google', 'an')
  await an.form('/programs', { do: 'disconnect', client: WEB })
  assert.equal((await withToken(newer.access_token)).status, 401)
  assert.equal((await renew(newer.refresh_token)).status, 400)
  assert.equal((await withToken(whole.access_token)).status, 200) // the other one goes on

  // ---- A program whose address does not answer.
  const down = (status) => (status ? writeFileSync(at('down'), String(status)) : rmSync(at('down')))
  const app = begin(APP, APP_BACK), asksApp = await an.visit((await an.visit(app.address)).headers.location)
  assert.match(asksApp.text, /một chương trình trên máy bạn đang dùng \(cursor:\)[\s\S]*Chỉ tiếp tục nếu chính bạn/) // not "claude.ai"
  // She takes it back before the program fetched its token; what it still gets opens nothing.
  const kept2 = await allow(an, app)
  await an.form('/programs', { do: 'disconnect', client: APP })
  const left = (await app.token(kept2)).json
  assert(left.access_token)
  assert.equal((await withToken(left.access_token)).status, 401)
  // Now for one project, and the last step fails: nothing is opened by what was left over.
  const consent = async (fields) => {
    const r = await an.visit((await an.visit(begin(APP, APP_BACK).address)).headers.location)
    down(403)
    const { status } = await an.form('/connect', { query: field(r), do: 'allow', ...fields })
    down()
    await new Promise((r) => setTimeout(r, 1100)) // after a mistake the library reads the same address again only a second later
    return status
  }
  const projectsOf = async () => (await rows('select projects from people.consents where client_id=$1', APP)).map((r) => r.projects)
  assert.equal(await consent({ which: 'some', project: ofAn }), 400)
  assert.deepEqual(await projectsOf(), [[]])
  assert.deepEqual([(await withToken(left.access_token)).status, (await renew(left.refresh_token, APP)).status], [401, 400])
  // Allowed for all, then for one: that holds, although the step after it fails.
  const appBegun = begin(APP, APP_BACK), appGot = (await appBegun.token(await allow(an, appBegun))).json
  assert.deepEqual(await projectsOf(), [null])
  assert.equal(await consent({ which: 'some', project: ofAn }), 400)
  assert.deepEqual(await projectsOf(), [[ofAn]])
  // While its address is out of order it stays connected; the last that was read there has to be good.
  await an.visit(begin(APP, APP_BACK).address)
  down(503)
  const still = (await renew(appGot.refresh_token, APP)).json
  down()
  assert.equal((await withToken(still.access_token)).status, 200)
  // The answer to a renewal is kept, encrypted, for half a minute.
  const answers2 = () => rows('select 1 from people.refresh_tokens where rotation_replay_response is not null')
  assert.equal((await answers2()).length > 0, true)
  await sql.query("update people.refresh_tokens set rotation_replay_expires_at=now()-interval '1 second' where rotation_replay_expires_at is not null")
  await renew('x', APP)
  assert.deepEqual(await answers2(), [])
  await an.form('/programs', { do: 'disconnect', client: APP })

  // A code that is used twice was stolen by somebody: what it gave ends.
  const twice = begin(CODE, 'http://127.0.0.1:43210/callback'), once = await allow(an, twice), good = (await twice.token(once)).json
  assert.equal((await withToken(good.access_token)).status, 200)
  assert.equal((await twice.token(once)).status, 400)
  assert.equal((await withToken(good.access_token)).status, 401)

  await editing()

  // ---- A night: what nobody needs goes, what is used stays.
  const { Programs } = await import(pathToFileURL(at('app/apps/api/programs.ts')).href)
  const pool = new pg.Pool({ connectionString: db.app })
  await sql.query("update people.clients set updated_at=now()-interval '2 days'")
  await new Programs(pool, MCP).tidy()
  await pool.end()
  assert.deepEqual((await rows('select client_id from people.clients')).map((r) => r.client_id), [CODE])
  assert.deepEqual(await rows('select 1 from people.keys where until<now()'), [])

  await inPages()
  // ---- The account goes, and all of this with it.
  assert.match((await an.form('/account', { do: 'delete', confirm: PEOPLE.an.email })).text, /Đã xóa tài khoản/)
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where id=$1', anId)).length; i++) await new Promise((r) => setTimeout(r, 100))
  assert.equal((await get('/api/v1', key2)).status, 401)
  for (const t of ['keys where account', 'calls where account', 'consents where user_id', 'access_tokens where user_id', 'refresh_tokens where user_id']) assert.deepEqual(await rows(`select 1 from people.${t}=$1`, anId), [], t)
  assert(!new RegExp([key, key2, got.access_token, got.refresh_token, whole.access_token].join('|')).test(it.said), 'a secret in the log')
  assert(!/studio-host: |aaa-studio: /.test(it.said.replace(/studio-host: (?:Studio for|health on|an account was deleted).*/g, '')), it.said)
  await sql.end()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  console.log(`hosted-programs ok: ${remote.length} addresses for a key, ${TOOLS.length} tools for a connected program that looks and more for one that may edit, and nothing else; each only its own account and the projects chosen for it`)

  /** Programs that change something, and a person who works in the same project meanwhile. */
  async function editing() {
    const { CHANGING } = await import('../apps/mcp/changes.ts')
    await new Promise((r) => setTimeout(r, 60_100 - (Date.now() % 60_000))) // nobody may call more than 120 times in a minute
    const P = `/api/v1/projects/${ofAn}/`, named = () => 'k-' + randomUUID()
    const send = (path, body, { secret = key2, once = named(), type = 'application/json' } = {}) =>
      get(path, secret, { method: 'POST', headers: { 'Content-Type': type, ...(once && { 'Idempotency-Key': once }) }, body: Buffer.isBuffer(body) ? body : JSON.stringify(body) })
    const write = (text) => ({ changes: [{ change: 'note', text }] })
    const stored = async () => (await an.get(editorOf(ofAn))).json
    const may = (may) => an.send(editorOf(ofAn), { action: 'agents', may })
    const keyId = (await rows('select id from people.keys where account=$1', anId))[0].id
    const letKey = (may) => an.form('/programs', { do: 'let-key', key: keyId, may })

    // Three yeses, and each refusal says which is missing.
    assert.deepEqual(await fault(send(P + 'changes', write('x'))), [403, 'PROGRAM_LOOKS'])
    assert.equal((await binh.form('/programs', { do: 'let-key', key: keyId, may: 'edit' })).status, 303)
    assert.deepEqual(await rows('select edits from people.keys where id=$1', keyId), [{ edits: false }]) // not his to say
    assert.equal((await letKey('edit')).status, 303)
    assert.match((await an.visit('/programs')).text, /được sửa, hết hạn[\s\S]*Chỉ cho xem[\s\S]*Cần có Premium/)
    assert.deepEqual(await fault(send(P + 'changes', write('x'))), [403, 'PLAN_EDITS'])
    await sql.query("insert into people.grants(account,source,starts,ends) values($1,'gift',now(),now()+interval '30 days')", [anId])
    assert.deepEqual(await fault(send(P + 'changes', write('x'))), [403, 'AGENTS_LOOK_ONLY'])
    for (const [path, body, type] of [['models', glb, 'model/gltf-binary'], ['studio-notes', { item: 'x', text: 'x' }], ['projects', { name: 'x' }], ['changes/undo', { revision: 1 }]]) assert.deepEqual(await fault(send(P + path, body, { type })), [403, 'AGENTS_LOOK_ONLY'], path)
    assert.equal((await get(P + 'settings', key2)).json.agents, 'look')
    const opened = await may('edit')
    assert.deepEqual([opened.may, opened.tools], ['edit', true])
    assert.equal((await get(P + 'settings', key2)).json.agents, 'edit')

    // Once done, the same call again is told the same; the two may also come together.
    const twice = named(), [first, second] = await Promise.all([1, 2].map(() => send(P + 'changes', write('Khóa viết'), { once: twice })))
    assert.deepEqual([first.status, first.json.saved, second.json], [200, true, first.json], first.text)
    assert.deepEqual((await send(P + 'changes', write('Khóa viết'), { once: twice })).json, first.json)
    assert.equal((await stored()).state.note, 'bí mật của An\n\nKhóa viết')
    assert.deepEqual(await fault(send(P + 'changes', write('Khác'), { once: twice })), [409, 'KEY_CONFLICT'])
    assert.deepEqual(await fault(send(P + 'changes', write('Khác'), { once: '' })), [422, 'BAD_INPUT'])
    assert.deepEqual(await fault(send(P + 'changes', write('Khác'), { type: 'text/plain' })), [415, 'BAD_TYPE'])
    assert.deepEqual(await fault(send(P + 'changes', write('x'.repeat(1_000_001)))), [413, 'BODY_LIMIT'])
    assert.equal((await send(P + 'changes', Buffer.from('{'))).status, 422)
    assert.deepEqual(await fault(send(P.replace(ofAn, ofBinh) + 'changes', write('x'))), [404, 'NOT_FOUND'])
    // The person reads who it was, and takes it back; what they took back is theirs to bring again.
    const [set] = (await an.send(editorOf(ofAn), { action: 'agents' })).changes
    assert.deepEqual([set.by, set.revision, set.undo], ['Thử', first.json.revision, true])
    assert.equal((await send(P + 'changes/undo', { revision: first.json.revision })).status, 200)
    assert.equal((await stored()).state.note, 'bí mật của An')

    // A model: its file, then the change that names it. It is private whatever the program says.
    const sent = (await send(P + 'models', glb, { type: 'model/gltf-binary', once: '' })).json
    assert.equal(sent.hash, createHash('sha256').update(glb).digest('hex'))
    const model = (file) => send(P + 'changes', { changes: [{ change: 'model', file, name: 'Kiếm', author: 'An', source: 'not stated', licence: 'not stated' }] })
    assert.deepEqual(await fault(model('f'.repeat(64) + '.glb')), [422, 'NOT_IN_INBOX'])
    assert.deepEqual(await fault(model('kiem.glb')), [422, 'NOT_IN_INBOX'])
    assert.equal((await model(sent.hash + '.glb')).status, 200)
    const added = (await stored()).state.models.find((m) => m.label === 'Kiếm')
    assert.equal((await an.send(editorOf(ofAn), { action: 'versions', id: added.id })).versions[0].rights.scope, 'private')
    assert.deepEqual(await fault(send(P + 'models', Buffer.from('no model at all, only words'), { type: 'model/gltf-binary' })), [422, 'INVALID_GLB'])

    // A note, an answer, a project of its own: only for a program that has them all.
    const note = (await send(P + 'studio-notes', { item: 'model:' + added.id, text: 'Lưỡi kiếm bị cong' })).json
    assert.deepEqual(note.history.map((e) => e.by), ['Thử'])
    assert.equal((await send(P + `studio-notes/${note.id}/entries`, { status: 'fixed', text: 'Đã nắn' })).json.status, 'fixed')
    const made = (await send(P + 'projects', { name: 'Rừng thử' })).json
    assert.deepEqual((await get('/api/v1', key2)).json.projects.map((p) => p.id).includes(made.id), true)
    assert.deepEqual(await fault(send(P.replace(ofAn, made.id) + 'changes', write('x'))), [403, 'AGENTS_LOOK_ONLY']) // closed, as every new one
    const few = keyIn(await make(an, { which: 'some', project: ofAn, may: 'edit' }))
    assert.deepEqual(await fault(send(P + 'projects', { name: 'Biển thử' }, { secret: few })), [403, 'ALL_PROJECTS'])

    // The same through the tools: the program that only looks is offered none that change something.
    const begun = begin(CODE, 'http://localhost:43210/callback'), token = (await begun.token(await allow(an, begun, { which: 'all', may: 'edit' }))).json.access_token
    const edits = await connect(token, 'auto'), offered = (await edits.client.listTools()).tools
    assert.deepEqual(offered.map((t) => [t.name, !!t.annotations.readOnlyHint]), [...TOOLS, ...CHANGING].filter((t) => !['add_model', 'workshop_request'].includes(t.name)).map((t) => [t.name, !t.changes]))
    assert(edits.client.getInstructions().split('\n')[0].length <= 512 && /undo_changes takes one back/.test(edits.client.getInstructions()))
    const go = async (name, args) => { const r = await edits.call(name, { project: ofAn, ...args }); assert.equal(r.refused, undefined, name + ': ' + r.refused); return r.data }
    const started = await go('studio_start', {})
    assert.match(started.next, /lets agents change this project/)
    assert.equal((await go('rename_model', { model: 'model:' + added.id, name: 'Kiếm dài', try: true })).saved, false)
    const renamed = await go('rename_model', { model: 'model:' + added.id, name: 'Kiếm dài' })
    assert.deepEqual([renamed.saved, (await stored()).state.models.find((m) => m.id === added.id).label], [true, 'Kiếm dài'])
    assert.equal((await an.send(editorOf(ofAn), { action: 'agents' })).changes[0].by, 'Claude Code')
    await go('undo_changes', { revision: renamed.revision })
    await go('add_note', { item: 'model:' + added.id, text: 'Chuôi hơi ngắn' })
    assert.match((await go('make_project', { name: 'Từ công cụ' })).open, new RegExp('^' + SITE + '/studio\\?project=local-'))
    const look = (may) => an.form('/programs', { do: 'let-program', client: CODE, may })
    await look('look')
    assert.equal((await edits.call('rename_model', { project: ofAn, model: 'model:' + added.id, name: 'x' }).catch((e) => ({ refused: e.message }))).data, undefined)
    const closed2 = await connect(token, 'auto')
    assert.deepEqual((await closed2.client.listTools()).tools.length, TOOLS.length)
    assert.match((await closed2.call('studio_start', { project: ofAn })).data.next, /only look[\s\S]*studio\.test\/programs, for this program/)
    await look('edit')

    // Everybody at once: two programs write in the note, the person saves the whole document again and again.
    await new Promise((r) => setTimeout(r, 60_100 - (Date.now() % 60_000)))
    const labels = {}
    const person = async () => {
      for (let i = 0; i < 8; i++)
        for (;;) {
          const { state, revision } = await stored()
          labels[`label-${i}`] = 'Tên ' + i
          const r = await an.ask(editorOf(ofAn), { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save', base: revision, state: { ...state, labels: { ...state.labels, [`label-${i}`]: 'Tên ' + i } } }) })
          if (r.status === 200) break
          assert.equal(r.json.code, 'STALE_BASE', r.text)
        }
    }
    const byKey = async () => { for (let i = 0; i < 12; i++) assert.equal((await send(P + 'changes', write(`khóa ${i}.`))).status, 200) }
    const byTool = async () => { for (let i = 0; i < 12; i++) await go('edit_project_note', { text: `công cụ ${i}.` }) }
    await Promise.all([person(), byKey(), byTool()])
    const { state } = await stored()
    for (let i = 0; i < 12; i++) for (const who of ['khóa', 'công cụ']) assert(state.note.includes(`${who} ${i}.`), `${who} ${i} is lost`)
    for (const [k, v] of Object.entries(labels)) assert.equal(state.labels[k], v)

    // The same in the Studio itself: she types while the program renames, and saves.
    await inChrome({ site: SITE, at, google: 'an', pictures: process.argv[2], to: () => port }, async ({ page, context, wrong }) => {
      await context.addCookies(cookiesOf(an, SITE))
      await page.goto(`${SITE}/studio?project=${ofAn}`)
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      await page.evaluate(() => window.__studio.ready)
      await page.click('[data-cmd="project.edit"]')
      const el = (name) => page.locator(`[data-dialog="project"] [data-${name}]`)
      await el('agents-may').waitFor()
      assert.deepEqual([await el('agents-may').getAttribute('aria-checked'), /Chương trình và khóa/.test(await el('agents').innerText())], ['true', true])
      await el('note').fill('An đang gõ')
      const [toast] = await Promise.all([page.locator('[data-ui="toasts"] > *').filter({ hasText: 'Claude Code vừa đổi dự án' }).first().waitFor(), go('rename_model', { model: 'model:' + added.id, name: 'Kiếm của Claude' })])
      await page.waitForFunction(() => /Thay đổi của bạn vẫn còn/.test(document.querySelector('[data-dialog="project"] [data-status]').textContent))
      if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], 'studio-agents.png') })
      await el('save').click()
      await page.waitForFunction(() => /Đã lưu/.test(document.querySelector('[data-dialog="project"] [data-status]').textContent))
      const { state } = await stored()
      assert.deepEqual([state.note, state.models.find((m) => m.id === added.id).label], ['An đang gõ', 'Kiếm của Claude'])
      assert.deepEqual(wrong.splice(0), [])
    })
    // Premium is over: what she opened stays as it is, and the programs look.
    await sql.query('delete from people.grants where account=$1', [anId])
    assert.deepEqual(await fault(send(P + 'changes', write('x'))), [403, 'PLAN_EDITS'])
    await an.form('/programs', { do: 'disconnect', client: CODE })
    for (const { id } of await rows('select id from people.keys where account=$1 and id<>$2', anId, keyId)) await an.form('/programs', { do: 'remove', key: id })
    const back = begin(CODE, 'http://localhost:43210/callback')
    await back.token(await allow(an, back))
  }

  /** The pages, and the whole way of a program on this computer: Chrome asks, the person allows, the code arrives here. */
  async function inPages() {
    let arrived
    const waiting = http.createServer((req, res) => (res.end('<!doctype html><html lang="en"><title>Done</title><h1>Done</h1>'), arrived?.(new URL(req.url, 'http://localhost').searchParams)))
    await new Promise((r) => waiting.listen(0, r))
    await inChrome({ site: SITE, at, google: 'an', pictures: process.argv[2], to: () => port }, async ({ page, context, look, wrong }) => {
      const mine = begin(CODE, `http://localhost:${waiting.address().port}/callback`)
      await page.goto(SITE + mine.address)
      await page.getByRole('button', { name: 'Google' }).click()
      await page.waitForURL(/\/connect\?/)
      await look('connect')
      await page.getByLabel('Chỉ những dự án này').check()
      await page.getByRole('button', { name: 'Cho phép' }).click()
      await page.getByRole('alert').waitFor()
      assert.deepEqual(wrong.splice(0), ['400 /connect'])
      await page.getByLabel('Chỉ những dự án này').check()
      await page.getByLabel('Trò chơi của An').check()
      const code = new Promise((r) => (arrived = r))
      await page.getByRole('button', { name: 'Cho phép' }).click()
      const token = (await mine.token((await code).get('code'))).json
      assert.equal((await withToken(token.access_token)).status, 200)
      await page.goto(SITE + '/programs')
      await look('programs')
      await page.goto(SITE + begin(UNKNOWN, BACK).address)
      assert.deepEqual(wrong.splice(0), ['400 /auth/oauth2/authorize'])
      await page.getByRole('heading', { name: 'Chưa kết nối được' }).waitFor()
      await context.clearCookies()
      await context.addCookies(cookiesOf(an, SITE))
    })
    waiting.closeAllConnections()
    waiting.close()
  }
} finally {
  killAll()
  db.stop()
}
process.exit()
