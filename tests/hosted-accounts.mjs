// The hosted Studio with people in it (docs/planning/hosted-accounts.md, H6), from the folder of its image: signing in with
// Google and GitHub by invitation, what an account may hold, the pages, and two accounts that try every address of the one
// table of routes on each other's work and get nothing. Then the same in Chrome (muted): from the invitation into the Studio,
// and the pages at three widths in both languages. Google and GitHub are stand-ins (lib/sign-in.mjs). Needs Docker.
//   node tests/hosted-accounts.mjs [folder for pictures of the pages]      on harbour (tests/lib/harbour.mjs)
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import * as sample from './lib/avatar-sample.mjs'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { ask, clean, image, killAll, own, ports, STOPPED, write } from './lib/hosted.mjs'
import { browsers, cookiesOf, formOf, inChrome, settings } from './lib/hosted-people.mjs'
import { studioServers } from './lib/servers.mjs'
import { NAMES, ROUTES } from '../apps/api/routes/index.ts'

const SITE = 'https://studio.test', DEMO = 'harbour'
const PEOPLE = {
  chu: { id: 'g-1', email: 'owner@example.com', name: 'Chủ nhà' }, an: { id: '1001', email: 'an@example.com', name: 'An <b>' }, binh: { id: 'g-2', email: 'binh@example.com', name: 'Bình' },
  mai: { id: 'g-6', email: 'mai@example.com', name: 'Mai' }, la: { id: 'g-3', email: 'stranger@example.com', name: 'Lạ' }, anGoogle: { id: 'g-4', email: 'an@example.com', name: 'An' }, anOther: { id: 'g-5', email: 'an.other@example.com', name: 'An' },
}
const tmp = temporary('aaa-hosted-accounts-')
const at = (...p) => join(tmp.path, ...p)
/** `size` bytes stand behind the description, as the shapes and pictures of a real model do. */
const glb = (name, size = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0', generator: name }, scenes: [{ nodes: [0] }], nodes: [{}] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  const bin = size ? Buffer.alloc(8 + Math.ceil(size / 4) * 4, 'x') : Buffer.alloc(0)
  if (size) [bin.length - 8, 0x004e4942].forEach((v, i) => bin.writeUInt32LE(v, i * 4))
  ;[0x46546c67, 2, 20 + json.length + bin.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, bin])
}
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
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

  const env = settings(SITE, db, PEOPLE), base = Object.fromEntries(Object.entries(env).filter(([k]) => /^AAA_(?:ORIGIN|DATABASE|S3)/.test(k)))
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
  const FORM = formOf(SITE), browser = browsers(port, SITE, it)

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

  // ---- Premium without money, each way once. Nothing is sold without the keys of payOS (tests/hosted-payment.mjs). The trial.
  const mine = async (who, path = '/account') => (await who.visit(path)).text
  assert(!/990\.000|payOS/.test((await mine(binh)) + (await mine(chu, '/people')) + (await mine(binh, '/privacy'))))
  assert.deepEqual([(await binh.form('/account', { do: 'buy', months: '1' })).status, (await nobody.ask('/payos', { method: 'POST', body: '{}' })).status, (await chu.form('/people', { do: 'code', note: 'x', months: '-20', uses: '1', days: '30' })).status], [422, 401, 422])
  const refused = async (r) => { const { status, text } = await r; return [status, /role="alert">([^<]+)</.exec(text)?.[1]] }
  assert.match(await mine(binh), /Gói: Free[\s\S]*Dùng thử 14 ngày/)
  assert.equal((await binh.form('/account', { do: 'trial' })).status, 303)
  assert(/Gói: Premium/.test(await mine(binh)) && !/Dùng thử 14 ngày/.test(await mine(binh)))
  const TWICE = 'Bạn đã dùng cái này rồi. Mỗi tài khoản chỉ dùng được một lần.'
  assert.deepEqual(await refused(binh.form('/account', { do: 'trial' })), [400, TWICE])
  // A code: made by the owner, told once, opened by its link also before signing in.
  const codeOf = async (uses) => /<code>([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})<\/code>[\s\S]*<code>https:\/\/studio\.test\/account\?code=\1<\/code>/.exec((await chu.form('/people', { do: 'code', note: 'Hội chợ', months: '3', uses: String(uses), days: '30' })).text)[1]
  for (const bad of [{ months: '4' }, { uses: '0' }, { uses: '1.5' }, { days: '9999' }]) assert.equal((await chu.form('/people', { do: 'code', note: 'x', months: '3', uses: '1', days: '30', ...bad })).status, 422)
  assert.equal((await binh.form('/people', { do: 'code', note: 'x', months: '12', uses: '1', days: '30' })).status, 404)
  const forOne = await codeOf(1)
  assert(!JSON.stringify(await rows('select * from people.codes')).includes(forOne.slice(0, 4)) && !(await mine(chu, '/people')).includes(forOne), 'the code itself is kept nowhere')
  assert.match(await mine(chu, '/people'), /Hội chợ<small>3 tháng, đã dùng 0 trên 1/)
  const away = browser(), door = (await away.visit('/account?code=' + forOne)).headers.location
  assert.equal(await away.through('github', 'an', { to: new URL(door, SITE).searchParams.get('to') }).then((to) => new URL(to, SITE).search), '?code=' + forOne)
  assert.match(await mine(away, '/account?code=' + forOne), new RegExp(`name="code"[^>]*value="${forOne}"`))
  assert.match(await mine(away, '/account?code=%22%3E%3Cb%3E'), /value="&#34;&#62;&#60;b&#62;"/)
  assert.equal((await away.form('/account', { do: 'code', code: ` ${forOne.toLowerCase().replaceAll('-', ' ')} ` })).status, 303)
  assert.match(await mine(an), /Gói: Premium/)
  await away.form('/sign-out', {})
  // As large a model as Premium takes; and one account does not fill the folder where they arrive.
  {
    const big = glb('lớn', 90e6 - 200), models = `/__studio/projects/${ofAn.mine}/models`, type = { ...own, 'Content-Type': 'model/gltf-binary' }
    assert(big.length > 89.9e6 && big.length <= 90e6)
    const sent = await an.ask(models, { method: 'POST', headers: type, body: big })
    assert.equal(sent.status, 200, sent.text)
    const { state, revision } = (await an.get(editorOf(ofAn.mine))).json
    const saved = await an.send(editorOf(ofAn.mine), { action: 'save', base: revision, state, upload: { label: 'Lớn', hash: sent.json.hash } }), { id } = saved.state.models.find((m) => m.label === 'Lớn' || m.name === 'Lớn') ?? saved.state.models.at(-1)
    assert((await an.ask(`${models}/${id}`, { headers: own })).bytes.equals(big))
    /** Says that 90 MB come, and sends four bytes: the answer is there before the rest only when it is a no. */
    const begin = () => {
      const r = http.request({ host: '127.0.0.1', port, path: models, method: 'POST', headers: { ...type, Host: 'studio.test', 'Content-Length': 90e6, Cookie: [...an.jar].map(([k, v]) => k + '=' + v).join('; ') } })
      r.on('error', () => {}).write('glTF')
      const answer = new Promise((done) => r.on('response', (res) => (res.resume(), done(res.statusCode))))
      return { r, answer, status: Promise.race([answer, new Promise((done) => setTimeout(done, 1000, 'waits'))]) }
    }
    const four = Array.from({ length: 4 }, begin)
    assert.equal(await Promise.race([...four.map((f) => f.answer), new Promise((done) => setTimeout(done, 30000, 'nobody is told no'))]), 409) // however busy this computer is
    assert.deepEqual((await Promise.all(four.map((f) => Promise.race([f.answer, new Promise((done) => setTimeout(done, 300, 'waits'))])))).map(String).sort(), ['409', 'waits', 'waits', 'waits'])
    assert.equal((await binh.ask(`/__studio/projects/${ofBinh.mine}/models`, { method: 'POST', headers: type, body: glb('nhỏ', 1000) })).status, 200) // Bình is not held up
    for (const { r } of four) r.destroy()
    let again
    for (let i = 0; i < 100 && again !== 'waits'; i++) { const f = begin(); again = await f.status; f.r.destroy() }
    assert.equal(again, 'waits') // room again
  }
  const GONE_CODE = 'Không có mã này, hoặc mã đã dùng hết hay đã hết hạn. Bạn xem lại mã nhé.'
  assert.deepEqual([await refused(binh.form('/account', { do: 'code', code: forOne })), await refused(binh.form('/account', { do: 'code', code: 'AAAA' })), await refused(an.form('/account', { do: 'code', code: forOne }))], [[400, GONE_CODE], [400, GONE_CODE], [400, TWICE]])
  assert(!(await mine(chu, '/people')).includes('Hội chợ')) // used up, so no longer open
  // No place for one more: nothing is used up. Then there is.
  const crowd = (n, premium) => sql.query("with a as (insert into people.accounts(id,name,email,email_verified,agreed_at) select gen_random_uuid(),'Đông',gen_random_uuid()||'@example.com',true,now() from generate_series(1,$1) returning id) insert into people.grants(account,source,starts,ends) select id,'gift',now(),now()+interval '1 month' from a where $2", [n, premium])
  const home = () => sql.query("delete from people.accounts where name='Đông'"), forTwo = await codeOf(2)
  await sql.query('delete from people.grants where account=$1', [binhId])
  await crowd(8, true) // with the owner and An they are ten
  assert.deepEqual(await refused(binh.form('/account', { do: 'code', code: forTwo })), [400, 'Hiện chưa còn chỗ cho thêm một tài khoản Premium. Bạn chưa mất gì, hãy thử lại sau.'])
  assert.deepEqual((await refused(chu.form('/people', { do: 'premium', account: binhId, months: '1' })))[0], 400)
  assert.match(await mine(chu, '/people'), /Tài khoản lớn[^.]*: 10 trên 10\./)
  await home()
  assert.equal((await binh.form('/account', { do: 'code', code: forTwo })).status, 303)
  assert.match(await mine(chu, '/people'), /đã dùng 1 trên 2/)
  await chu.form('/people', { do: 'withdraw-code', code: /name="code" value="([0-9a-f]{64})"/.exec(await mine(chu, '/people'))[1] })
  assert.deepEqual(await refused(an.form('/account', { do: 'code', code: forTwo })), [400, GONE_CODE])
  await crowd(60, false)
  assert.deepEqual(await refused(chu.form('/people', { do: 'invite', note: 'Một nữa' })), [400, 'Hết chỗ cho thêm một tài khoản. Lời mời chưa dùng cũng được tính.'])
  await home()
  // A friend: a month for both, once the one who came has saved a project.
  const until = async (id) => (await rows('select max(ends) at from people.grants where account=$1', id))[0].at, ofAnEnds = await until(anId), friend = browser()
  const forFriend = inviteOf(/<code>([^<]+)<\/code>/.exec((await chu.form('/people', { do: 'invite', note: 'Lạ', friend: anId })).text)[1].replaceAll('&#38;', '&'))
  assert.match(await mine(chu, '/people'), /Lạ<small>[^<]*bạn của An &#60;b&#62;/)
  assert.equal((await chu.form('/people', { do: 'invite', note: 'x', friend: randomUUID() })).status, 422)
  await friend.through('google', 'la', { invite: forFriend, agree: 'yes' })
  assert.match(await mine(friend), /Gói: Free[\s\S]*Một người bạn đã rủ bạn vào đây/)
  await fill(friend, 'Lạ')
  assert.match(await mine(friend), /Gói: Premium/)
  assert(!/Một người bạn đã rủ/.test(await mine(friend)))
  assert.deepEqual((await rows('select ends-$2::timestamptz>interval \'27 days\' more from people.grants where account=$1 order by starts desc limit 1', anId, ofAnEnds)), [{ more: true }])
  const months = async () => (await rows("select count(*)::int n from people.grants where source='referral'"))[0].n
  await mine(friend)
  assert.equal(await months(), 2) // and not again
  await friend.form('/account', { do: 'delete', confirm: PEOPLE.la.email })
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where email=$1', PEOPLE.la.email)).length; i++) await new Promise((r) => setTimeout(r, 100))
  assert.equal(await months(), 1)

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
  // GNU tar treats a drive letter followed by a colon as a remote host.
  execFileSync('tar', ['-xf', 'all.tar', '-C', 'all'], { cwd: tmp.path })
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

  await inPages(port, await invite('Mai'), chu, hers)
  await sql.end()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  console.log(`hosted-accounts ok: ${asked} calls on somebody else's work, by all ${hosted.length} addresses, got nothing; by invitation only; limits, export and deletion do what the pages say`)
} finally {
  killAll()
  db.stop()
}
process.exit()

/** Mai's first visit, then what the owner sees. */
async function inPages(port, invite, chu, hers) {
  const front = start('landing', {}), [{ port: landing }] = await ports(front, 'front page')
  const open = [...readFileSync('k8s/ingress.yaml', 'utf8').matchAll(/path: (\S+), pathType: (Exact|Prefix), backend: \{ service: \{ name: landing/g)].map(([, path, type]) => (at) => at === path || (type === 'Prefix' && at.startsWith(path + '/')))
  await inChrome({ site: SITE, at, google: 'mai', pictures: process.argv[2], to: (path) => (open.some((is) => is(path)) ? landing : port) }, async ({ page, context, look, wrong, ingress }) => {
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

    await page.goto(`${SITE}/sign-in?invite=${invite}`)
    await look('sign-in')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Google' }).click()
    await page.waitForURL(/\/studio$/)

    // The Studio is hers: her own projects, and the shipped one without the character whose file she has not.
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
    assert(items.length && items.some((t) => /Cần cẩu bến/.test(t)), items.join())
    assert(!items.some((t) => /Trưởng cảng/.test(t)), items.join())
    assert.deepEqual(wrong.splice(0).filter((w) => w !== '404 ' + hers), [], 'opening the Studio')

    for (const path of ['/account', '/privacy']) {
      await page.goto(SITE + path)
      await look(path.slice(1))
    }
    await page.goto(SITE + '/account')
    await page.getByRole('button', { name: 'Dùng thử 14 ngày' }).click()
    await page.getByRole('heading', { name: 'Gói: Premium' }).waitFor()
    await page.getByLabel('Bạn có mã').fill('ABCD')
    await page.getByRole('button', { name: 'Dùng mã' }).click()
    await page.getByRole('alert').waitFor()
    assert.deepEqual([wrong.splice(0), await page.getByLabel('Bạn có mã').inputValue()], [['400 /account'], 'ABCD'])
    await page.goto(SITE + '/account')
    await look('account-premium')
    await context.clearCookies()
    await context.addCookies(cookiesOf(chu, SITE))
    await page.goto(SITE + '/people')
    const invites = page.locator('section', { has: page.getByRole('heading', { name: 'Mời người mới' }) }), codes = page.locator('section', { has: page.getByRole('heading', { name: 'Mã', exact: true }) })
    await codes.getByLabel('Ghi chú của bạn').fill('Nhóm vẽ')
    await codes.getByLabel('Cho mấy người').fill('5')
    await codes.getByRole('button', { name: 'Tạo mã' }).click()
    const word = await codes.locator('[role=status] + p code').textContent()
    assert.match(word, /^[A-Z2-9]{4}(?:-[A-Z2-9]{4}){2}$/)
    await invites.getByLabel('Mời ai').fill('Bạn của Mai')
    await invites.getByLabel('Bạn của').selectOption({ label: 'Mai, mai@example.com' })
    await invites.getByRole('button', { name: 'Tạo thư mời' }).click()
    await page.getByText('bạn của Mai').waitFor()
    await page.goto(SITE + '/people')
    await look('people')
  })
}
