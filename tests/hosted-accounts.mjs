// The hosted Studio with people in it (docs/planning/hosted-accounts.md, H6), from the folder of its image: signing in with
// Google and GitHub by invitation, what an account may hold, the pages, and two accounts that try every address of the one
// table of routes on each other's work and get nothing. Then the same in Chrome (muted): from the invitation into the Studio,
// and the pages at three widths in both languages. Google and GitHub are stand-ins (lib/sign-in.mjs). Needs Docker.
//   node tests/hosted-accounts.mjs [folder for pictures of the pages]
import './lib/tmp.mjs'
import * as sample from './lib/avatar-sample.mjs'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'
import { ask, clean, image, killAll, own, ports, STOPPED, write } from './lib/hosted.mjs'
import { studioServers } from './lib/servers.mjs'
import { NAMES, ROUTES } from '../apps/api/routes/index.ts'

const SITE = 'https://studio.test', DEMO = 'studio-demo'
const PEOPLE = {
  chu: { id: 'g-1', email: 'owner@example.com', name: 'Chủ nhà' }, an: { id: '1001', email: 'an@example.com', name: 'An <b>' }, binh: { id: 'g-2', email: 'binh@example.com', name: 'Bình' },
  mai: { id: 'g-6', email: 'mai@example.com', name: 'Mai' }, la: { id: 'g-3', email: 'stranger@example.com', name: 'Lạ' }, anGoogle: { id: 'g-4', email: 'an@example.com', name: 'An' }, anOther: { id: 'g-5', email: 'an.other@example.com', name: 'An' },
}
using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-hosted-accounts-'))
const at = (...p) => join(tmp.path, ...p)
const glb = (name, size = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0', generator: name, extras: 'x'.repeat(size) }, scenes: [{ nodes: [0] }], nodes: [{}] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
process.once('exit', db.stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  // The model that is in no image: this test's own, which the owner has and nobody else.
  const catalog = (f) => at('app/projects', DEMO, 'catalog', f)
  const source = JSON.parse(readFileSync(catalog('sources.json'), 'utf8')).optional[0], hers = source.replace(/^public/, ''), her = glb('her', 1000)
  const assets = JSON.parse(readFileSync(catalog('assets.json'), 'utf8'))
  assets.assets.find((a) => a.source === source).sha256 = createHash('sha256').update(her).digest('hex')
  writeFileSync(catalog('assets.json'), JSON.stringify(assets))
  mkdirSync(join(at('private') + hers, '..'), { recursive: true })
  writeFileSync(at('private') + hers, her)

  const base = { AAA_ORIGIN: SITE, AAA_DATABASE_URL: db.app, AAA_S3_ENDPOINT: db.s3.endpoint, AAA_S3_BUCKET: db.s3.bucket, AAA_S3_KEY: db.s3.accessKey, AAA_S3_SECRET: db.s3.secretKey }
  const env = { ...base, AAA_AUTH_SECRET: 'k'.repeat(16) + randomUUID(), AAA_GOOGLE_ID: 'google-id', AAA_GOOGLE_SECRET: 's', AAA_GITHUB_ID: 'github-id', AAA_GITHUB_SECRET: 's', AAA_CONTACT: 'owner@example.com',
    PEOPLE: JSON.stringify(PEOPLE), NODE_OPTIONS: '--import ' + pathToFileURL(join(import.meta.dirname, 'lib/sign-in.mjs')).href }
  const program = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, ...base, ...more } })).stdout
  await program(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 })
  const rows = async (q, ...args) => (await sql.query(q, args)).rows

  for (const [more, why] of [[{ AAA_ACCOUNT: randomUUID() }, /both set/], [{ AAA_CONTACT: '' }, /AAA_CONTACT/], [{ AAA_AUTH_SECRET: 'short' }, /shorter than 32/], [{ AAA_GOOGLE_ID: '', AAA_GITHUB_ID: '', AAA_GOOGLE_SECRET: '', AAA_GITHUB_SECRET: '' }, /neither/], [{ AAA_GITHUB_ID: '' }, /belong together/]]) {
    const no = start('studio', { ...env, ...more })
    assert.equal(await no.ended, 1, no.said)
    assert.match(no.said, why)
  }

  // ---- The owner's work is there before the owner: moved to an account, for which an invitation is made at the command line.
  const account = randomUUID()
  {
    const old = start('studio', { AAA_ORIGIN: SITE, AAA_HOME: at('home'), AAA_BACKUPS: at('backups') })
    const [{ port }] = await ports(old, 'Studio for')
    const made = await ask(port, '/__studio/projects', write({ name: 'Có từ trước' }))
    assert.equal(made.status, 200, made.text + old.said)
    old.child.kill('SIGTERM')
    await old.ended
    const again = start('studio', { AAA_ORIGIN: SITE, AAA_HOME: at('home'), AAA_BACKUPS: at('copy') })
    await ports(again, 'Studio for')
    for (let i = 0; i < 200 && !/backup \S+: /.test(again.said); i++) await new Promise((r) => setTimeout(r, 50))
    const copy = /backup (\S+): /.exec(again.said)[1]
    again.child.kill('SIGTERM')
    await again.ended
    assert.match(await program(['apps/api/move.ts', 'import', at('copy', copy), at('private')], { AAA_DATABASE_URL: db.owner, AAA_ACCOUNT: account }), /the same\s*$/)
  }
  const lost = (await program(['apps/api/invite.ts', 'Chủ nhà', account, '--owner'])).trim()
  const first = (await program(['apps/api/invite.ts', 'Chủ nhà', account, '--owner'])).trim()

  const it = start('studio', env)
  const [{ port, host }] = await ports(it, 'Studio for')
  assert.equal(host, '0.0.0.0') // no proxy stands before it
  const FORM = { Origin: SITE, 'Accept-Language': 'vi', 'Content-Type': 'application/x-www-form-urlencoded' }

  /** A person's browser: it keeps cookies as one does, and follows nothing by itself. */
  function browser(agent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0.0.0 Safari/537.36') {
    const jar = new Map()
    const b = {
      jar,
      async ask(path, { headers, ...rest } = {}) {
        const r = await ask(port, path, { ...rest, headers: { 'User-Agent': agent, ...(jar.size && { Cookie: [...jar].map(([k, v]) => k + '=' + v).join('; ') }), ...headers } })
        for (const c of r.headers['set-cookie'] ?? []) {
          const [pair, ...said] = c.split(/;\s*/), [name, value] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]
          if (name.startsWith('__Host-')) assert.deepEqual([said.includes('Secure'), said.includes('Path=/'), said.includes('HttpOnly'), said.includes('SameSite=Lax'), said.some((s) => /^Domain/i.test(s))], [true, true, true, true, false], c)
          else assert.equal(name, 'lang', 'a cookie nobody knows: ' + c)
          if (value && !said.includes('Max-Age=0')) jar.set(name, value)
          else jar.delete(name)
        }
        return r
      },
      visit: (path) => b.ask(path, { headers: { 'Sec-Fetch-Mode': 'navigate', 'Accept-Language': 'vi,en;q=0.8' } }),
      form: (path, fields, headers = {}) => b.ask(path, { method: 'POST', headers: { ...FORM, ...headers }, body: new URLSearchParams(fields).toString() }),
      get: (path) => b.ask(path, { headers: own }),
      async send(path, body, method = 'POST') {
        const r = await b.ask(path, Buffer.isBuffer(body) ? { method, headers: { ...own, 'Content-Type': 'application/octet-stream' }, body } : { ...write(body), method })
        assert(r.status < 300, `${method} ${path}: ${r.status} ${r.text}`)
        return r.json
      },
      /** To Google or GitHub and back, as the person `code`. The answer is where it ends. */
      async through(provider, code, fields, path = '/sign-in') {
        const out = await b.form(path, { provider, ...fields })
        assert.equal(out.status, 303, out.text)
        const to = new URL(out.headers.location)
        assert.equal(to.host, { google: 'accounts.google.com', github: 'github.com' }[provider])
        assert.equal(to.searchParams.get('redirect_uri'), `${SITE}/auth/callback/${provider}`)
        const back = await b.ask(`/auth/callback/${provider}?code=${code}&state=${encodeURIComponent(to.searchParams.get('state'))}`, { headers: { 'Sec-Fetch-Mode': 'navigate' } })
        assert.equal(back.status, 302, back.text)
        assert(!/error=other/.test(back.headers.location), it.said)
        return back.headers.location
      },
    }
    return b
  }

  // ---- A stranger: the pages that are for everyone, and nothing else.
  const nobody = browser()
  for (const path of ['/studio', `/studio?project=${DEMO}`, '/account', '/people', '/account/export']) {
    const r = await nobody.visit(path)
    assert.deepEqual([r.status, r.headers.location], [302, '/sign-in' + (/studio$|export/.test(path) ? '' : '?to=' + encodeURIComponent(path))], path)
  }
  const built = JSON.parse(readFileSync(at('app/projects', DEMO, 'catalog/assets.json'), 'utf8')).assets.find((a) => a.source.startsWith('public/') && a.source !== source).source.replace(/^public/, '')
  for (const path of [hers, built, '/studio/index.html', '/nothing']) assert.deepEqual([(await nobody.get(path)).status, (await nobody.get(path)).json.code], [401, 'SIGN_IN'], path)
  // The library's own addresses are closed, for everyone.
  for (const path of ['/auth/sign-in/social', '/auth/get-session', '/auth/callback/other', '/auth/ok', '/auth/list-accounts']) assert.equal((await nobody.ask(path, { method: path.endsWith('social') ? 'POST' : 'GET', headers: FORM, body: undefined })).status, 401, path)
  const vi = await nobody.visit('/sign-in'), en = await nobody.visit('/sign-in?lang=en')
  assert.match(vi.text, /<html lang="vi">[\s\S]*Tiếp tục với Google[\s\S]*Tiếp tục với GitHub/)
  assert.match(en.text, /<html lang="en">[\s\S]*Continue with Google/)
  assert.match((await nobody.visit('/privacy')).text, /<html lang="en">[\s\S]*owner@example\.com/) // the language stays
  for (const r of [vi, en]) assert.match(r.headers['content-security-policy'], /default-src 'none'.*frame-ancestors 'none'/)
  assert.equal((await nobody.ask('/people.css')).status, 200)
  // Forms of another site, or of none.
  for (const headers of [{ Origin: 'https://evil.example' }, { Origin: 'null' }]) assert.equal((await nobody.form('/sign-in', { provider: 'google' }, headers)).status, 403)
  assert.equal((await nobody.ask('/sign-in', { method: 'POST', headers: { 'Content-Type': FORM['Content-Type'] }, body: 'provider=google' })).status, 403)
  // Without an invitation nobody comes in, and nothing is written.
  assert.match(await browser().through('google', 'la'), /^(?:https:\/\/studio\.test)?\/sign-in\?error=invite_needed/)
  assert.match((await nobody.visit('/sign-in?error=invite_needed&lang=vi')).text, /không có thư mời đi kèm/)
  assert.deepEqual(await rows('select id from people.accounts'), [])
  assert.match((await nobody.visit('/sign-in?invite=' + 'x'.repeat(22))).text, /đã được dùng hoặc đã hết hạn/)
  // A sign-in begun in one browser does not end in another.
  {
    const a = browser(), out = await a.form('/sign-in', { provider: 'google' }), state = new URL(out.headers.location).searchParams.get('state')
    assert.match((await browser().ask(`/auth/callback/google?code=chu&state=${state}`)).headers.location, /\/sign-in\?error=/)
  }

  // ---- The owner signs in and finds the work that was there.
  const inviteOf = (link) => new URL(link).searchParams.get('invite')
  const chu = browser()
  assert(first.startsWith(SITE + '/sign-in?invite='))
  assert.match((await browser().visit(new URL(lost).pathname + new URL(lost).search)).text, /đã được dùng hoặc đã hết hạn/) // the newer one took its place
  assert.match((await chu.visit(new URL(first).pathname + new URL(first).search)).text, /Bạn được mời[\s\S]*type="checkbox"/)
  const unread = await chu.form('/sign-in', { provider: 'google', invite: inviteOf(first) })
  assert.deepEqual([unread.status, /đánh dấu|Tick the box/.test(unread.text)], [400, true]) // agreed to nothing yet
  assert.equal(new URL(await chu.through('google', 'chu', { invite: inviteOf(first), agree: 'yes', to: `/studio?project=${DEMO}` }), SITE).pathname, '/studio')
  assert.deepEqual([...chu.jar.keys()].sort(), ['__Host-studio.session_token'])
  assert.deepEqual((await chu.get('/__studio/projects')).json.map((p) => p.name), ['Có từ trước'])
  assert((await chu.get(hers)).bytes.equals(her))
  assert.equal((await rows('select id from people.accounts'))[0].id, account)
  await assert.rejects(program(['apps/api/invite.ts', 'Người khác', account, '--owner']), /has its person already/)
  for (const to of ['https://evil.example/studio', '//evil.example/studio', '/studio/../account/export', '/sign-out', 'javascript:alert(1)'])
    assert.equal(new URL((await chu.visit('/sign-in?to=' + encodeURIComponent(to))).headers.location, SITE).href, SITE + '/studio', to)

  // ---- The owner invites An and Bình.
  const invite = async (note) => {
    const r = await chu.form('/people', { do: 'invite', note })
    assert.equal(r.status, 200, r.text)
    return inviteOf(/<code>([^<]+)<\/code>/.exec(r.text)[1].replaceAll('&#38;', '&'))
  }
  const [forAn, forBinh, spare] = [await invite('An'), await invite('Bình'), await invite('Thừa')]
  assert(!(await rows('select * from people.invites')).some((r) => JSON.stringify(r).includes(forAn)), 'the code itself is kept nowhere')
  const an = browser(), binh = browser('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/604.1')
  assert.equal(await an.through('github', 'an', { invite: forAn, agree: 'yes' }).then((to) => new URL(to, SITE).pathname), '/studio')
  // Used once: also of two who come at the same moment.
  assert.match((await browser().form('/sign-in', { provider: 'google', invite: forAn, agree: 'yes' })).text, /error|đã được dùng|was used/)
  const race = await Promise.all([binh.through('google', 'binh', { invite: forBinh, agree: 'yes' }), browser().through('google', 'la', { invite: forBinh, agree: 'yes' })])
  const got = await rows('select email from people.accounts order by created_at')
  assert.equal(got.length, 3, race.join(' '))
  if (!got.some((r) => r.email === PEOPLE.binh.email)) { // the stranger was first: they go, and Bình gets another invitation
    await sql.query('delete from people.accounts where email=$1', [PEOPLE.la.email])
    await binh.through('google', 'binh', { invite: await invite('Bình'), agree: 'yes' })
  }
  // The same address with the other button is not the same person, until the person says so.
  assert.match(await browser().through('google', 'anGoogle', { invite: spare, agree: 'yes' }), /error=account_not_linked/)
  assert.match(await an.through('google', 'anOther', { do: 'link' }, '/account'), /\/account$/)
  const anAgain = browser('Mozilla/5.0 (Windows NT 10.0) Firefox/140.0')
  assert.match(await anAgain.through('google', 'anOther'), /\/studio$/)
  assert.equal((await anAgain.form('/account', { do: 'link', provider: 'github' })).headers.location, '/account') // has one
  // What is kept of them: no key of Google or GitHub, no address of the person's computer.
  for (const r of await rows('select * from people.identities')) assert.deepEqual([r.access_token, r.refresh_token, r.id_token, r.password], [null, null, null, null])
  for (const r of await rows('select ip from people.sessions')) assert.equal(r.ip, null)

  // ---- Both work.
  const editorOf = (p) => `/__studio/projects/${p}/editor`, avatars = (p) => `/studio-api/v1/projects/${p}/avatars`, NOTE = 'n20261224-093000-abc'
  async function fill(who, name) {
    const mine = (await who.send('/__studio/projects', { name: 'Trò chơi của ' + name })).id, ids = { mine }
    for (const p of [DEMO, mine]) {
      const { state, revision } = (await who.get(editorOf(p))).json
      const saved = await who.send(editorOf(p), { action: 'save', base: revision, state: { ...state, note: 'bí mật của ' + name }, upload: { label: 'Mẫu của ' + name, base64: glb('của ' + name + p).toString('base64') } })
      const [m] = saved.state.models
      const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)])
      await who.send(`/__studio/projects/${p}/notes`, { note: { id: NOTE, item: 'x', text: 'ghi chú của ' + name }, image: 'data:image/jpeg;base64,' + jpeg.toString('base64') })
      ids[p] = { model: m.id, note: NOTE, hash: (await who.send(editorOf(p), { action: 'versions', id: m.id })).versions[0].hash }
    }
    const c = (await who.send(avatars(DEMO), { name: 'Nhân vật của ' + name })).id
    await who.send(`${avatars(DEMO)}/${c}/thumbnail`, sample.png(8, 8), 'PUT')
    ids[DEMO].character = ids[mine].character = c
    return ids
  }
  const [ofAn, ofBinh] = [await fill(an, 'An'), await fill(binh, 'Bình')]
  const all = async (who, ids) => {
    const out = {}
    for (const p of [DEMO, ids.mine]) for (const path of [editorOf(p), `/__studio/projects/${p}/notes`, avatars(p), avatars(p) + '/settings']) out[path] = (await who.get(path)).json
    return JSON.stringify(out)
  }

  // ---- Every address of the table, on the other's things: by its project, and by its ids in the project both have. The
  // answer is what somebody gets who asks for what was never there.
  const before = await all(an, ofAn)
  const GONE = { mine: 'local-' + randomUUID(), model: 'local-' + randomUUID(), character: 'c_00000000', hash: 'f'.repeat(64) }
  const hosted = NAMES.filter((n) => ROUTES[n].hosted)
  let asked = 0
  for (const name of hosted) {
    const r = ROUTES[name]
    assert.equal((await nobody.ask(r.studio.replaceAll(/\{\w+\}/g, 'x'), { method: r.method, headers: own })).status, 401, name)
    if (!r.studio.includes('{project}')) continue
    for (const project of [ofAn.mine, DEMO]) {
      const call = async (ids, project) => {
        const params = { ...r.example.params, project, model: ids.model, character: ids.character, note: ids.note ?? NOTE }
        const query = new URLSearchParams(r.example.query ?? {})
        const path = r.studio.replaceAll(/\{(\w+)\}/g, (_, k) => params[k] ?? 'x') + (query.size ? '?' + query : '')
        const swap = (v) => (typeof v === 'string' ? (/^local-/.test(v) ? ids.model : /^c_/.test(v) ? ids.character : /^[0-9a-f]{64}$/.test(v) ? ids.hash : v) : Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v)
        const raw = r.body && 'type' in r.body && !r.body.safeParse
        const body = raw ? glb('gửi') : r.body && JSON.stringify(swap(r.example.body))
        if (name === 'document.events') return { text: '', status: await new Promise((done, fail) => http.get({ host: '127.0.0.1', port, path, headers: { Host: 'studio.test', Cookie: [...binh.jar].map(([k, v]) => k + '=' + v).join('; ') } }, (res) => (done(res.statusCode), res.destroy())).on('error', fail)) }
        return Object.assign(await binh.ask(path, { method: r.method, headers: { ...own, ...(body && { 'Content-Type': raw ? r.body.type : 'application/json' }) }, body }), { sent: path + body })
      }
      const theirs = await call(ofAn[project], project), none = await call({ ...GONE, note: 'n20200101-000000-zzz' }, project === DEMO ? DEMO : GONE.mine)
      const same = (t) => t.text.replaceAll(project, '<p>').replaceAll(GONE.mine, '<p>').replaceAll(/local-[0-9a-f-]{36}|c_[0-9a-z]{8}|n\d{8}-\d{6}-\w{3}|[0-9a-f]{64}/g, '<id>').replaceAll(/\d{4}-\d\d-\d\dT[\d:.]+Z|\?v=\d+|"revision":\d+|"at":\d+/g, '')
      if (project !== DEMO) assert(theirs.status >= 400, `${name}: ${theirs.status} ${theirs.text.slice(0, 200)}`)
      if (/\{(?:model|character)\}/.test(r.studio)) assert(theirs.status >= 400, `${name} in ${DEMO}: ${theirs.status} ${theirs.text.slice(0, 200)}`)
      if (project !== DEMO || /\{(?:model|character)\}/.test(r.studio)) assert.deepEqual([theirs.status, same(theirs)], [none.status, same(none)], name + ': the answer tells that it is there')
      for (const secret of ['của An', ofAn[DEMO].model, ofAn[DEMO].character, ofAn[DEMO].hash])
        if (theirs.status < 400 && !theirs.sent?.includes(secret)) assert(!theirs.text.includes(secret), `${name}: ${secret} in ${theirs.text.slice(0, 200)}`)
      asked++
    }
  }
  assert.equal(await all(an, ofAn), before, 'somebody else changed it')
  assert.equal((await binh.get(hers)).status, 404) // the owner's alone
  assert.deepEqual((await binh.send(editorOf(DEMO), { action: 'pictures', hashes: [ofAn[ofAn.mine].hash] })).pictures, {})

  // ---- What a plan allows.
  const code = async (r) => ((await r).json.code ?? (await r).json.error?.code)
  assert.equal((await an.ask('/__studio/projects', write({ name: 'Hai' }))).status, 200)
  assert.equal(await code(an.ask('/__studio/projects', write({ name: 'Ba' }))), 'PLAN_PROJECTS')
  assert.match((await an.ask(avatars(DEMO), write({ name: 'Hai' }))).text, /as many characters in the workshop/)
  assert.equal(await code(an.ask(`/__studio/projects/${DEMO}/models`, { method: 'POST', headers: { ...own, 'Content-Type': 'model/gltf-binary' }, body: Buffer.alloc(25e6 + 1) })), 'PLAN_FILE')
  const anId = (await rows('select id from people.accounts where email=$1', PEOPLE.an.email))[0].id, binhId = (await rows('select id from people.accounts where email=$1', PEOPLE.binh.email))[0].id
  assert.equal((await chu.form('/people', { do: 'premium', account: anId, months: '6' })).status, 303)
  assert.equal((await an.ask('/__studio/projects', write({ name: 'Ba' }))).status, 200)
  assert.match((await an.visit('/account')).text, /Premium[\s\S]*3 trên 30/)
  assert.equal((await chu.form('/people', { do: 'end-premium', account: anId })).status, 303)
  // Its limits stay for two weeks, and the page says so.
  assert.match((await an.visit('/account')).text, /đã hết ngày [^;]+; hạn mức của gói còn giữ đến [\s\S]*3 trên 30/)
  await sql.query("update people.grants set starts=starts-interval '15 days', ends=ends-interval '15 days'")
  assert.equal(await code(an.ask('/__studio/projects', write({ name: 'Bốn' }))), 'PLAN_PROJECTS')
  assert.equal((await an.get('/__studio/projects')).json.length, 3) // nothing is lost
  { const { state, revision } = (await an.get(editorOf(DEMO))).json; await an.send(editorOf(DEMO), { action: 'save', base: revision, state: { ...state, note: 'vẫn ghi được' } }) }

  // ---- The pages: only the owner sees the people; what a person typed stays text; a form says whose it is by the cookie.
  assert.equal((await an.visit('/people')).status, 404)
  assert.equal((await an.form('/people', { do: 'premium', account: anId, months: '12' })).status, 404)
  const people = (await chu.visit('/people')).text
  assert(people.includes('An &#60;b&#62;') && !people.includes('An <b>'))
  assert(!/bí mật|Trò chơi|Nhân vật của|Mẫu của/.test(people), 'the owner\'s page shows what people make')
  const page = (await an.visit('/account')).text
  assert.match(page, /Chrome, macOS<small>trình duyệt này[\s\S]*Firefox, Windows/)
  const other = /name="session" value="([0-9a-f-]{36})"/.exec(page)[1]
  await binh.form('/account', { do: 'end', session: other })
  assert.equal((await anAgain.get('/__studio/projects')).status, 200) // not Bình's to end
  await an.form('/account', { do: 'end', session: other })
  assert.equal((await anAgain.get('/__studio/projects')).status, 401)
  assert.equal((await an.form('/account', { do: 'end-all' }, { Origin: 'https://evil.example' })).status, 403)

  // ---- Everything in one file.
  const tar = await an.ask('/account/export')
  assert.deepEqual([tar.status, tar.headers['content-type']], [200, 'application/x-tar'])
  writeFileSync(at('all.tar'), tar.bytes)
  mkdirSync(at('all'))
  execFileSync('tar', ['-xf', at('all.tar'), '-C', at('all')])
  const open = (...p) => readFileSync(at('all/aaa-studio', ...p))
  assert.equal(JSON.parse(open('projects', DEMO, 'document.json')).note, 'vẫn ghi được')
  assert(open('projects/Trò chơi của An/models/Mẫu của An v1.glb').equals(glb('của An' + ofAn.mine)))
  assert.match(open('projects/Trò chơi của An/notes.json').toString(), /ghi chú của An/)
  assert.equal(open('projects/Trò chơi của An/notes', NOTE + '.jpg').length, 204)
  assert.equal(JSON.parse(open('projects', DEMO, 'characters', `Nhân vật của An ${ofAn[DEMO].character}`, 'project.json')).name, 'Nhân vật của An')
  assert(!tar.bytes.includes('của Bình'))

  // ---- Closed, opened again, and gone.
  await chu.form('/people', { do: 'block', account: binhId })
  assert.equal((await binh.get('/__studio/projects')).status, 401)
  assert.match(await binh.through('google', 'binh'), /error=blocked/)
  await chu.form('/people', { do: 'unblock', account: binhId })
  assert.match(await binh.through('google', 'binh'), /\/studio$/)
  await chu.form('/people', { do: 'block', account })
  assert.equal((await chu.get('/__studio/projects')).status, 200) // the owner cannot lock the door from outside
  assert.equal((await chu.form('/account', { do: 'delete', confirm: PEOPLE.chu.email })).status, 403)

  assert.equal((await an.form('/account', { do: 'delete', confirm: 'an' })).status, 400)
  assert.equal((await an.get('/__studio/projects')).status, 200)
  const undeleted = await all(binh, ofBinh)
  assert.match((await an.form('/account', { do: 'delete', confirm: PEOPLE.an.email })).text, /Đã xóa tài khoản/)
  assert.equal((await an.get('/__studio/projects')).status, 401)
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where id=$1', anId)).length; i++) await new Promise((r) => setTimeout(r, 100))
  const c = new pg.Client({ connectionString: db.app })
  await c.connect()
  const tables = (await c.query("select c.relname n from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attname='tenant' where c.relnamespace='public'::regnamespace and c.relkind='r'")).rows
  await c.query(`set app.tenant='${anId}'`)
  for (const { n } of tables) assert.equal((await c.query(`select 1 from "${n}"`)).rowCount, 0, n)
  await c.end()
  for (const t of ['accounts where id', 'identities where account', 'sessions where account', 'grants where account']) assert.deepEqual(await rows(`select 1 from people.${t}=$1`, anId), [], t)
  const { AwsClient } = createRequire(new URL('../apps/package.json', import.meta.url))('aws4fetch')
  const files = await (await new AwsClient({ accessKeyId: db.s3.accessKey, secretAccessKey: db.s3.secretKey, service: 's3', region: 'us-east-1' }).fetch(`${db.s3.endpoint}/${db.s3.bucket}?versions&prefix=t/${anId}/`)).text()
  assert(!/<Key>/.test(files), files)
  assert.equal(await all(binh, ofBinh), undeleted)
  assert.match(await browser().through('github', 'an'), /error=invite_needed/)

  // Signing out ends it, also for a cookie somebody kept.
  const kept = new Map(binh.jar)
  assert.equal((await binh.form('/sign-out', {})).headers.location, '/sign-in')
  for (const [k, v] of kept) binh.jar.set(k, v)
  assert.equal((await binh.get('/__studio/projects')).status, 401)
  assert(!/never-kept|k{16}|invite=[\w-]{22}/.test(it.said), 'a secret in the log')

  await inChrome(port, await invite('Mai'), chu, hers)
  await sql.end()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  console.log(`hosted-accounts ok: ${asked} calls on somebody else's work, by all ${hosted.length} addresses, got nothing; by invitation only; limits, export and deletion do what the pages say`)
} finally {
  killAll()
  db.stop()
}
process.exit()

/** Mai's first visit, then what the owner sees. Chrome is at the real addresses, over TLS: every name leads to a server
 *  here that hands the request on, as the ingress does, and is Google for the one address of Google. */
async function inChrome(port, invite, chu, hers) {
  const pictures = process.argv[2], wrong = []
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=studio.test', '-keyout', at('tls.key'), '-out', at('tls.crt')], { stdio: 'ignore' })
  const front = start('landing', {}), [{ port: landing }] = await ports(front, 'front page')
  const open = [...readFileSync('k8s/ingress.yaml', 'utf8').matchAll(/path: (\S+), pathType: (Exact|Prefix), backend: \{ service: \{ name: landing/g)].map(([, path, type]) => (at) => at === path || (type === 'Prefix' && at.startsWith(path + '/')))
  const ingress = https.createServer({ key: readFileSync(at('tls.key')), cert: readFileSync(at('tls.crt')) }, (req, res) => {
    if (req.headers.host === 'accounts.google.com')
      return res.writeHead(302, { Location: `${SITE}/auth/callback/google?code=mai&state=${encodeURIComponent(new URL(req.url, SITE).searchParams.get('state'))}` }).end()
    if (req.headers.host !== 'studio.test') return void (wrong.push('asks ' + req.headers.host), res.writeHead(404).end())
    req.pipe(http.request({ host: '127.0.0.1', port: open.some((is) => is(req.url.split('?')[0])) ? landing : port, path: req.url, method: req.method, headers: req.headers }, (up) => (res.writeHead(up.statusCode, up.headers), up.pipe(res))).on('error', () => res.destroy()))
  })
  await new Promise((r) => ingress.listen(0, '127.0.0.1', r))
  // What the operator asks as a stranger after a deploy (tools/host-check.mjs), by way of a proxy that leads every name here.
  const plain = http.createServer((_, res) => res.writeHead(308, { Location: SITE }).end())
  const proxy = http.createServer().on('connect', ({ url }, socket) => {
    const to = net.connect((url.endsWith(':443') ? ingress : plain).address().port, '127.0.0.1', () => (socket.write('HTTP/1.1 200 OK\r\n\r\n'), to.pipe(socket).pipe(to)))
    for (const s of [to, socket]) s.on('error', () => (to.destroy(), socket.destroy()))
  })
  await Promise.all([plain, proxy].map((s) => new Promise((r) => s.listen(0, '127.0.0.1', r))))
  const by = `http://127.0.0.1:${proxy.address().port}`
  const { stdout } = await promisify(execFile)(process.execPath, ['tools/host-check.mjs', SITE], { env: { ...process.env, NODE_USE_ENV_PROXY: '1', HTTP_PROXY: by, HTTPS_PROXY: by, NO_PROXY: '', NODE_TLS_REJECT_UNAUTHORIZED: '0' } }).catch((e) => { throw Error(e.stdout + e.stderr) })
  assert.match(stdout, / 0 wrong/)
  for (const s of [plain, proxy]) (s.closeAllConnections(), s.close())
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', `--host-resolver-rules=MAP * 127.0.0.1:${ingress.address().port}`] })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'vi-VN', ignoreHTTPSErrors: true })
    const page = await context.newPage()
    page.on('pageerror', (e) => wrong.push(e.message))
    page.on('response', (r) => r.status() >= 400 && wrong.push(r.status() + ' ' + new URL(r.url()).pathname))
    page.on('console', (m) => m.type() === 'error' && /Content Security|Refused/.test(m.text()) && wrong.push(m.text()))
    /** Nothing cut off, nothing axe objects to, at a phone's, a tablet's and a desk's width, in both languages. */
    const look = async (name) => {
      for (const lang of ['en', 'vi']) {
        const at = new URL(page.url())
        at.searchParams.set('lang', lang)
        await page.goto(at.href)
        for (const width of [360, 768, 1440]) {
          await page.setViewportSize({ width, height: 900 })
          assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main *, header *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 120))), [], `${name} ${lang} ${width}: cut off`)
          if (pictures) await page.screenshot({ path: join(pictures, `${name}-${lang}-${width}.png`), fullPage: true })
        }
        await page.evaluate(AXE) // the pages allow no script; this one comes from outside
        assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.html).join(' '))), [], `${name} ${lang}`)
      }
    }
    await page.goto(`${SITE}/sign-in?invite=${invite}`)
    await look('sign-in')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Google' }).click()
    await page.waitForURL(/\/studio$/)

    // The Studio is hers: her own projects, and Studio Demo without the two characters whose files she has not.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('link', { name: 'Tài khoản' }).waitFor()
    for (const name of ['Một', 'Hai', 'Ba']) {
      await page.fill('#project-name', name)
      await page.locator('#create-project button').click()
      if (name === 'Ba') break
      await page.waitForURL(/\/editor\.html\?project=local-/)
      await page.goto(SITE + '/studio')
      await page.locator('[data-project] h2', { hasText: name }).waitFor()
    }
    await page.locator('#create-problem', { hasText: 'Bạn đã có đủ số dự án' }).waitFor()
    assert.deepEqual(wrong.splice(0), ['409 /__studio/projects'])
    // Nothing is drawn: this is about what she gets, and without a graphics card, as on GitHub, the first picture takes minutes.
    await page.addInitScript(() => ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'].forEach((draw) => (WebGL2RenderingContext.prototype[draw] = () => {})))
    await page.goto(`${SITE}/studio?project=${DEMO}`)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    const items = await page.evaluate(() => [...document.querySelectorAll('[data-hook="tree-item"]')].map((e) => e.textContent))
    assert(items.length && items.some((t) => /Tacet/.test(t)), items.join())
    assert(!items.some((t) => /HIYUKI/.test(t) || /^Tạ Hồi Yến/.test(t)), items.join())
    assert.deepEqual(wrong.splice(0).filter((w) => w !== '404 ' + hers), [], 'opening the Studio')

    for (const path of ['/account', '/privacy']) {
      await page.goto(SITE + path)
      await look(path.slice(1))
    }
    await context.clearCookies()
    await context.addCookies([...chu.jar].map(([name, value]) => ({ name, value, url: SITE, secure: true, httpOnly: true, sameSite: 'Lax' })))
    await page.goto(SITE + '/people')
    await look('people')
    assert.deepEqual(wrong, [])
  } finally {
    await browser.close()
    ingress.closeAllConnections()
    ingress.close()
  }
}
