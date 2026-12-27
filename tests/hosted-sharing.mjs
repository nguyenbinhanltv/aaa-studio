// A project shared from a hosted Studio (docs/planning/hosted-accounts.md, H9), from the folder of its image. Needs Docker.
//   node tests/hosted-sharing.mjs [folder for pictures of the pages]      on harbour (tests/lib/harbour.mjs)
//   links     told once, kept as a fingerprint, as many as the plan allows; whoever has one finds that project alone, without
//             its notes, earlier versions, what was deleted and the models marked "Only here", and changes nothing by any
//             address; the end of a link counts at once, and one that is read too much rests
//   members   an invitation lets one person in. They edit at the same time as the owner and nothing is lost, under their own
//             name; what is the owner's alone is refused; it counts for the owner's account. Without the owner's Premium they look
//   others    a stranger, a key and another project get the answer of what was never there
//   pages     in Chrome (muted): the Studio of one who looks and of one who edits; the pages at three widths, in two languages
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import * as sample from './lib/avatar-sample.mjs'
import { clean, image, killAll, own, ports, write } from './lib/hosted.mjs'
import { browsers, cookiesOf, inChrome, settings } from './lib/hosted-people.mjs'
import { studioServers } from './lib/servers.mjs'
import { NAMES, ROUTES } from '../apps/api/routes/index.ts'

const SITE = 'https://studio.test', DEMO = 'harbour'
const tmp = temporary('aaa-hosted-sharing-')
const at = (...p) => join(tmp.path, ...p)
const PEOPLE = { chu: { id: 'g-1', email: 'owner@example.com', name: 'Chủ nhà' }, an: { id: 'g-2', email: 'an@example.com', name: 'An <b>' }, binh: { id: 'g-3', email: 'binh@example.com', name: 'Bình' }, cuc: { id: 'g-4', email: 'cuc@example.com', name: 'Cúc' } }
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')
const triangle = readFileSync('tests/fixtures/projects/minimal/content/triangle.glb')
/** The same model with other bytes: a GLB may end in a chunk nobody knows. */
const glb = (said, room = 0) => {
  const more = Buffer.alloc(8 + Math.ceil((Buffer.byteLength(said) + room) / 4) * 4, ' '), out = Buffer.concat([triangle, more])
  more.writeUInt32LE(more.length - 8, 0)
  more.write('NOTE' + said, 4)
  more.copy(out, triangle.length)
  out.writeUInt32LE(out.length, 8)
  return out
}

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers()])
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  const env = settings(SITE, db, PEOPLE)
  const program = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, ...env, NODE_OPTIONS: '', ...more } })).stdout
  await program(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 })
  const rows = async (q, ...args) => (await sql.query(q, args)).rows
  const it = start('studio', env), [{ port }] = await ports(it, 'Studio for')
  const browser = browsers(port, SITE, it)

  // ---- Four people. An has two projects.
  const inviteOf = (link) => new URL(link).searchParams.get('invite')
  const chu = browser(), an = browser(), binh = browser(), cuc = browser()
  await chu.through('google', 'chu', { invite: inviteOf((await program(['apps/api/invite.ts', 'Chủ nhà', randomUUID(), '--owner'])).trim()), agree: 'yes' })
  for (const [who, name] of Object.entries({ an, binh, cuc }).map(([name, who]) => [who, name]))
    await who.through('google', name, { invite: inviteOf(/<code>([^<]+)<\/code>/.exec((await chu.form('/people', { do: 'invite', note: name })).text)[1].replaceAll('&#38;', '&')), agree: 'yes' })
  const idOf = async (name) => (await rows('select id from people.accounts where email=$1', PEOPLE[name].email))[0].id
  const [anId, binhId] = [await idOf('an'), await idOf('binh')]
  const premium = (id) => sql.query("insert into people.grants(account,source,starts,ends) values($1,'gift',now(),now()+interval '30 days')", [id])
  const free = (id) => sql.query('delete from people.grants where account=$1', [id])
  const DAY = '2026-12-24T09:30:00.000Z', NOTE = 'n20261224-093000-abc'
  const editorOf = (p) => `/__studio/projects/${p}/editor`, avatars = (p) => `/studio-api/v1/projects/${p}/avatars`, notesOf = (p) => `/__studio/projects/${p}/notes`
  const doc = async (who, p) => (await who.get(editorOf(p))).json
  /** Save as the Studio does: on what is there now, and once more when another save came first. */
  async function save(who, p, how, more = {}) {
    for (;;) {
      const { state, revision, modelHashes } = await doc(who, p)
      const r = await who.ask(editorOf(p), write({ action: 'save', base: revision, request: randomUUID(), state: how?.(state) ?? state, ...(typeof more === 'function' ? more(state, modelHashes) : more) }))
      if (r.status === 200) return r.json
      assert.match(r.text, /STALE_BASE/, r.text)
    }
  }
  const model = (label, said, replace) => ({ upload: { label, base64: glb(said).toString('base64'), ...(replace && { replace }) } })
  const share = (label) => (state, hashes) => { const { id } = state.models.find((m) => m.label === label); return { rights: [{ id, hash: hashes[id], scope: 'local-test', author: 'An', source: '', licence: '' }] } }
  const jpeg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]).toString('base64')
  const noted = (id, text, more = {}) => ({ note: { id, item: 'x', text, status: 'new', created: DAY, updated: DAY, history: [{ at: DAY, status: 'new' }], ...more }, image: jpeg })

  await premium(anId) // three characters in the workshop are more than Free has
  const P = (await an.send('/__studio/projects', { name: 'Dự án chung' })).id, Q = (await an.send('/__studio/projects', { name: 'Dự án riêng' })).id
  await save(an, P, (s) => ({ ...s, note: 'bí mật của An' }), model('Mở', 'mở, bản đầu'))
  await save(an, P, null, share('Mở')) // the version before stays "Only here"
  await save(an, P, null, model('Kín', 'kín'))
  await save(an, P, null, model('Bỏ', 'đã xóa'))
  await save(an, P, (s) => ({ ...s, models: s.models.filter((m) => m.label !== 'Bỏ') }))
  await save(an, Q, null, model('Của Q', 'của Q'))
  await an.send(notesOf(P), noted(NOTE, 'ghi chú kín'))
  const open = (await doc(an, P)).state.models.find((m) => m.label === 'Mở').id, closed = (await doc(an, P)).state.models.find((m) => m.label === 'Kín').id
  // An effect on each: a link shows the one, and does not name the other.
  const on = (id, clip) => ({ effect: 'fireball', item: 'model:' + id, ...(clip && { clip }), frame: 0, offset: [0, 0, 0], scale: 1 })
  await save(an, P, (s) => ({ ...s, extensions: { ...s.extensions, 'vfx.placed': { version: 1, data: JSON.stringify({ seen: on(open), unseen: on(closed, 'Kín lại') }) } } }))
  // Two finished characters, one of them for others to see too, and one that is not finished.
  const [seen, unseen, raw] = [(await an.send(avatars(P), { name: 'Lan' })).id, (await an.send(avatars(P), { name: 'Huệ' })).id, (await an.send(avatars(P), { name: 'Dở' })).id]
  await an.send(`${avatars(P)}/${raw}/thumbnail`, sample.png(8, 8), 'PUT')
  writeFileSync(at('app/finish.mjs'), `
    import { openAccounts, serversOf } from './apps/api/account.ts'
    import { addAvatarVersion } from './apps/api/avatars.ts'
    import { sampleVRM } from '${new URL('../packages/avatar/sample-vrm.mjs', import.meta.url)}'
    const all = openAccounts(serversOf()), { store } = all.of('${anId}')
    for (const [id, name] of [['${seen}', 'Lan cũ'], ['${seen}', 'Lan'], ['${unseen}', 'Huệ']]) await addAvatarVersion(store, '${P}', id, sampleVRM({ name }))
    await all.close()`)
  await program(['finish.mjs'])
  const finished = (await an.get(avatars(P) + '/versions')).json, hashOf = (c) => finished.find((x) => x.id === c).versions[0].hash
  assert.deepEqual(finished.map((c) => c.versions.length).sort(), [1, 2])
  await save(an, P, null, { rights: [{ id: seen, hash: hashOf(seen), scope: 'local-test', author: 'An', source: '', licence: '' }] })

  await free(anId)

  // ---- A link: one on Free, told once, for a project of one's own.
  const linkIn = (r) => /<code>(https:\/\/studio\.test\/(?:look|join)\/[\w-]{22})<\/code>/.exec(r.text)?.[1].slice(SITE.length)
  const makeLink = (who, more = {}) => who.form('/sharing', { do: 'link', project: P, note: 'Lớp <i>vẽ</i>', days: '30', ...more })
  const sharing = async (who) => (await who.visit('/sharing')).text
  assert.match(await sharing(an), /Chia sẻ[\s\S]*Liên kết để xem[\s\S]*Cần có Premium/)
  const link = linkIn(await makeLink(an))
  assert(link)
  assert(!(await sharing(an)).includes(link) && /Lớp &#60;i&#62;vẽ&#60;\/i&#62;<small>Dự án chung/.test((await sharing(an)).replaceAll('&#47;', '/')))
  assert(!JSON.stringify(await rows('select * from people.links')).includes(link.slice(6)), 'the code itself is kept nowhere')
  const second = await makeLink(an)
  assert.deepEqual([second.status, linkIn(second)], [400, undefined])
  for (const bad of [{ days: '31' }, { days: 'x' }, { note: ' ' }, { project: DEMO }, { project: 'local-' + randomUUID() }]) assert.equal((await makeLink(an, bad)).status, 422)
  assert.equal((await makeLink(binh)).status, 422) // not his project
  assert.equal((await an.form('/sharing', { do: 'link', project: P, note: 'x', days: '30' }, { Origin: 'https://evil.example' })).status, 403)
  assert.equal((await an.form('/sharing', { do: 'invite', project: P, note: 'Bình' })).status, 400) // Premium

  // ---- Who has it: without an account, and with one.
  const passer = browser()
  assert.equal((await passer.visit('/studio?project=' + P)).status, 302)
  for (const path of ['/look/x', '/look/' + 'x'.repeat(22)]) assert.match((await passer.visit(path)).text, /Liên kết này không còn dùng được/)
  for (const who of [passer, cuc]) {
    const r = await who.visit(link)
    assert.deepEqual([r.status, r.headers.location, who.jar.has('__Host-look-' + P)], [303, '/studio?project=' + P, true], r.text)
    assert.equal((await who.visit(r.headers.location)).status, 200, it.said)
  }
  assert.deepEqual((await passer.get('/__studio/projects')).json.map(({ id, name, of, may }) => [id, name, of, may]), [[P, 'Dự án chung', 'An <b>', 'look']])
  assert.deepEqual((await cuc.get('/__studio/projects')).json.map((p) => p.id), [P])
  const files = JSON.parse(readFileSync(at('app/projects', DEMO, 'catalog/assets.json'), 'utf8')).assets.filter((a) => a.source.startsWith('public/')).map((a) => a.source.replace(/^public/, ''))
  const script = /\/assets\/[\w.-]+\.js/.exec((await passer.visit('/studio?project=' + P)).text)[0]
  // The Studio's own program, with the library that the effects placed in the project are drawn with.
  for (const file of [script, '/assets/licenses.md', '/vfx-vendor/00gamedevs/fireball.js', '/vfx-vendor/eteru/effect.mjs', '/vfx-vendor/eteru/presets.json']) assert.deepEqual([(await passer.get(file)).status, (await browser().get(file)).status], [200, 401], file)
  assert.equal((await passer.get(files[0])).status, 401)
  for (const path of ['/account', '/sharing', '/programs', '/studio', '/people', `/studio?project=${Q}`, `/studio?project=${DEMO}`]) assert.equal((await passer.visit(path)).status, 302, path)

  // The document says what is shown and no more.
  for (const who of [passer, cuc]) {
    const { state, modelHashes, modelRights, backups } = await doc(who, P)
    assert.deepEqual([state.note, state.models.map((m) => m.label), Object.keys(modelHashes), Object.keys(modelRights), backups], ['', ['Mở'], [open], [open], []])
    assert.deepEqual(JSON.parse(state.extensions['vfx.placed'].data), { seen: on(open) })
    assert((await who.get(`/__studio/projects/${P}/models/${open}`)).bytes.equals(glb('mở, bản đầu')))
    assert.equal((await who.get(`/__studio/projects/${P}/models/${closed}`)).status, 404)
    assert.deepEqual((await who.get(notesOf(P))).json, [])
    const list = (await who.get(avatars(P) + '/versions')).json
    assert.deepEqual(list.map((c) => [c.id, c.versions.map((v) => v.hash)]), [[seen, [hashOf(seen)]]])
    assert.equal((await who.get(list[0].versions[0].url)).status, 200)
    for (const url of finished.flatMap((c) => c.versions).filter((v) => v.hash !== hashOf(seen)).map((v) => v.url)) assert.equal((await who.get(url)).status, 404, url)
  }

  // ---- Every address of the table. What an address answers is what somebody gets who may not, or who asks for what is not there.
  const hosted = NAMES.filter((n) => ROUTES[n].hosted)
  const params = { model: open, character: seen, note: NOTE, version: 2, level: 1, path: 'project.json', motion: 'x' }
  /** Ask as the table's example has it; the answer's status, code and text. */
  async function call(who, name, project, ids = params, given) {
    const r = ROUTES[name], query = new URLSearchParams(r.example.query ?? {})
    const path = r.studio.replaceAll(/\{(\w+)\}/g, (_, k) => ({ ...r.example.params, project, ...ids })[k] ?? 'x') + (query.size ? '?' + query : '')
    if (name === 'document.events')
      return new Promise((done, fail) => http.get({ host: '127.0.0.1', port, path, headers: { Host: 'studio.test', Cookie: [...who.jar].map(([k, v]) => k + '=' + v).join('; ') } }, (res) => (done({ status: res.statusCode, text: '' }), res.destroy())).on('error', fail))
    const raw = r.body && 'type' in r.body && !r.body.safeParse, body = given ? JSON.stringify(given) : raw ? glb('gửi') : r.body && JSON.stringify(r.example.body)
    return who.ask(path, { method: r.method, headers: { ...own, ...(body && { 'Content-Type': raw ? r.body.type : 'application/json' }) }, body })
  }
  const about = hosted.filter((n) => ROUTES[n].studio.includes('{project}'))
  const everything = async () => {
    const out = {}
    for (const p of [P, Q]) for (const path of [editorOf(p), notesOf(p), avatars(p), avatars(p) + '/versions', avatars(p) + '/settings', avatars(p) + '/motions']) out[path] = (await an.get(path)).text.replaceAll(/\?v=\d+/g, '')
    return out
  }
  const SECRETS = ['bí mật', 'ghi chú kín', 'Huệ', 'Dở', 'Kín', 'Bỏ', 'Của Q', closed, unseen, raw, hashOf(unseen)]
  const LOOKS = ['document.read', 'document.events', 'models.open', 'models.characters', 'pictures.read', 'finished.list', 'finished.vrm', 'projects.read', 'notes.studio.list']
  let calls = 0
  async function onlyLooks(who, what) {
    const before = await everything()
    for (const name of about) {
      const r = await call(who, name, P)
      calls++
      assert((LOOKS.includes(name) ? [200] : [403, 404, 405]).includes(r.status), `${what}, ${name}: ${r.status} ${r.text.slice(0, 200)}`)
      for (const secret of SECRETS) assert(!r.text.includes(secret), `${what}, ${name}: ${secret} in ${r.text.slice(0, 300)}`)
    }
    assert.deepEqual(await everything(), before, what + ' changed it')
  }
  await onlyLooks(passer, 'without an account')
  await onlyLooks(cuc, 'with an account')
  /** The other project, and one that never was. */
  async function nothing(who, project, status) {
    const none = 'local-' + randomUUID()
    for (const name of about) {
      const [a, b] = [await call(who, name, project), await call(who, name, none)]
      calls++
      assert.deepEqual([a.status, a.text.replaceAll(project, none)], [b.status, b.text], name)
      assert(a.status >= 400 && (!status || a.status === status), `${name}: ${a.status} ${a.text}`)
    }
  }
  const before = await everything()
  await nothing(passer, Q, 401)
  await nothing(browser(), P, 401)
  await nothing(cuc, Q)
  await nothing(binh, P)
  assert.deepEqual(await everything(), before)

  // ---- Premium: more links, one with every model; the end of a link counts at once.
  await premium(anId)
  const all = linkIn(await makeLink(an, { note: 'Cả bộ', every: 'yes', days: '7' })), friend = browser()
  await friend.visit(all)
  assert.deepEqual((await doc(friend, P)).state.models.map((m) => m.label), ['Mở', 'Kín'])
  assert.deepEqual([(await doc(friend, P)).state.note, (await friend.get(notesOf(P))).json, (await friend.get(avatars(P) + '/versions')).json.length], ['', [], 2])
  assert.equal((await friend.get(`/__studio/projects/${P}/models/${closed}`)).status, 200)
  assert.match(await sharing(an), /Cả bộ<small>Dự án chung, mọi model/)
  const idIn = (page, note) => new RegExp(`${note}<small>[\\s\\S]*?name="id" value="([0-9a-f-]{36})"`).exec(page)[1]
  const its = idIn(await sharing(an), 'Cả bộ')
  await binh.form('/sharing', { do: 'unlink', id: its })
  assert.equal((await friend.get(editorOf(P))).status, 200) // not Bình's to end
  await an.form('/sharing', { do: 'unlink', id: its })
  assert.deepEqual([(await friend.get(editorOf(P))).status, (await friend.get('/__studio/projects')).status, (await friend.visit(all)).status], [401, 401, 404])
  await sql.query("update people.links set until=now()-interval '1 second'")
  assert.equal((await passer.get(editorOf(P))).status, 401)
  assert.equal((await cuc.get(editorOf(P))).status, 404)
  await sql.query("update people.links set until=now()+interval '1 day'")
  await chu.form('/people', { do: 'block', account: anId })
  assert.equal((await passer.get(editorOf(P))).status, 401)
  await chu.form('/people', { do: 'unblock', account: anId })
  await an.through('google', 'an')
  assert.equal((await passer.get(editorOf(P))).status, 200)
  // One that is read too much rests until tomorrow; the owner does not notice.
  {
    const program = readFileSync(at('app/server.mjs'), 'utf8'), most = /(days: \[7, 30, 90, 365\], bytes: )[^}]+/
    assert.match(program, most)
    writeFileSync(at('app/server.mjs'), program.replace(most, '$1 100'))
    const [{ port: narrow }] = await ports(start('studio', env), 'Studio for'), other = browsers(narrow, SITE, it)
    const [guest, owner] = [other(), other()]
    for (const [to, from] of [[guest, passer], [owner, an]]) for (const [k, v] of from.jar) to.jar.set(k, v)
    assert.equal((await guest.get(`/__studio/projects/${P}/models/${open}`)).status, 200)
    await new Promise((r) => setTimeout(r, 50))
    const r = await guest.get(editorOf(P))
    assert.deepEqual([r.status, r.json.code], [429, 'LINK_BUSY'])
    assert.equal((await owner.get(editorOf(P))).status, 200)
    writeFileSync(at('app/server.mjs'), program)
  }

  // ---- An invitation lets one person in.
  const invite = async (note = 'Bình') => linkIn(await an.form('/sharing', { do: 'invite', project: P, note }))
  const code = await invite()
  assert(code && !JSON.stringify(await rows('select * from people.members')).includes(code.slice(6)))
  assert.match(await sharing(an), /Bình<small>Dự án chung, chưa vào/)
  assert.equal((await browser().visit(code)).headers.location, '/sign-in?to=' + encodeURIComponent(code))
  assert.match((await binh.visit(code)).text, /Cùng sửa Dự án chung với An &#60;b&#62;\?/)
  assert.equal((await binh.get(editorOf(P))).status, 404) // not before they say yes
  assert.equal((await an.visit(code)).headers.location, '/studio?project=' + P)
  const race = await Promise.all([binh.form(code, { do: 'join' }), cuc.form(code, { do: 'join' })])
  assert.deepEqual(race.map((r) => r.status).sort(), [303, 404])
  if (race[0].status === 404) { // Cúc was first: she goes, and Bình gets another
    const [{ id }] = await rows('select id from people.members where person is not null')
    await cuc.form('/sharing', { do: 'leave', id })
    await binh.form(await invite(), { do: 'join' })
  }
  assert.match((await cuc.visit(code)).text, /role="alert"|không còn dùng được/)
  assert.match(await sharing(an), /Bình<small>Bình, Dự án chung</)
  assert.match(await sharing(binh), /Dự án chung<\/a><small>dự án của An &#60;b&#62;, được sửa/)
  assert.deepEqual((await binh.get('/__studio/projects')).json.map(({ id, of, may }) => [id, of, may]), [[P, 'An <b>', 'edit']])
  for (let i = 1; i < 5; i++) assert(await invite('Người ' + i))
  assert.equal(await invite('Người 6'), undefined) // five for a project

  // ---- He edits: everything there, under his name, and nothing of the owner's alone.
  assert.deepEqual((await doc(binh, P)).state.models.map((m) => m.label), ['Mở', 'Kín'])
  assert.equal((await binh.get(notesOf(P))).json[0].text, 'ghi chú kín')
  const told = [await stream(an, P), await stream(passer, P)]
  await save(binh, P, (s) => ({ ...s, note: s.note + ' và Bình' }))
  assert.deepEqual((await Promise.all(told.map((t) => t.next()))).map((s) => s.by), ['Bình', null]) // who looks hears that, not who
  await save(an, P, null)
  assert.deepEqual((await Promise.all(told.map((t) => t.next()))).map((s) => s.by), ['An <b>', null])
  for (const t of told) t.stop()
  for (const [name, body] of [
    ['document.reset', { action: 'reset', base: (await doc(an, P)).revision }],
    ['document.restore', { action: 'restore', base: (await doc(an, P)).revision, revision: 1 }],
    ['document.saves', { action: 'saves' }],
    ['document.saved', { action: 'saved', revision: 1 }],
    ['agents.may', { action: 'agents', may: 'look' }],
    ['models.purge', { action: 'purge', id: open }],
    ['document.save', { action: 'save', base: (await doc(an, P)).revision, state: (await doc(an, P)).state, ...share('Kín')((await doc(an, P)).state, (await doc(an, P)).modelHashes) }],
  ]) {
    const r = await call(binh, name, P, params, body)
    assert.deepEqual([r.status, r.json.code], [403, 'OWNER_ONLY'], name)
  }
  assert.equal((await doc(an, P)).modelRights[closed].scope, 'private')
  // Both at once, each a dozen saves and notes: nothing is lost.
  const names = (who, n) => Array.from({ length: n }, (_, i) => `${who} ${i}`)
  await Promise.all([an, binh].map(async (who, w) => { for (const label of names(w ? 'Bình' : 'An', 6)) await save(who, P, null, model(label, label)) }))
  assert.deepEqual((await doc(an, P)).state.models.map((m) => m.label).sort(), ['Mở', 'Kín', ...names('An', 6), ...names('Bình', 6)].sort())
  const noteId = (w, i) => `n20261224-1000${w}${i}-abc`
  await Promise.all([an, binh].map(async (who, w) => { for (let i = 0; i < 6; i++) await who.send(notesOf(P), noted(noteId(w, i), 'x')) }))
  const list = (await an.get(notesOf(P))).json, byOf = (id) => list.find((n) => n.id === id).history.map((h) => h.by)
  assert.deepEqual([list.length, byOf(noteId(0, 3)), byOf(noteId(1, 3)), byOf(NOTE)], [13, [undefined], ['Bình'], [undefined]])
  // He cannot write in An's name, nor make a word of hers his.
  await binh.send(notesOf(P), noted(NOTE, 'ghi chú kín', { status: 'fixed', history: [{ at: DAY, status: 'new', by: 'Ai đó' }, { at: DAY, status: 'fixed', by: 'An <b>' }] }))
  assert.deepEqual((await an.get(notesOf(P))).json.find((n) => n.id === NOTE).history.map((h) => [h.status, h.by]), [['new', undefined], ['fixed', 'Bình']])
  // What he adds is An's: her plan, her room. His own account stays empty, and Free.
  const bytes = async (id) => {
    const c = await sql.connect() // the rows of an account show only to who says which
    try {
      await c.query("select set_config('app.tenant',$1,false)", [id])
      return Number((await c.query('select coalesce(sum(bytes),0) n from blobs')).rows[0].n)
    } finally {
      c.release(true)
    }
  }
  const [hers, his] = [await bytes(anId), await bytes(binhId)], large = glb('lớn', 26e6)
  const send = (who, p) => who.ask(`/__studio/projects/${p}/models`, { method: 'POST', headers: { ...own, 'Content-Type': 'model/gltf-binary' }, body: large })
  const mine = (await binh.send('/__studio/projects', { name: 'Của Bình' })).id, sent = await send(binh, P)
  assert.equal(sent.status, 200, sent.text)
  await save(binh, P, null, { upload: { label: 'Lớn', hash: sent.json.hash } })
  assert.equal((await send(binh, mine)).json.code, 'PLAN_FILE')
  assert.deepEqual([(await bytes(anId)) - hers >= 26e6, (await bytes(binhId)) - his < 1e6], [true, true])
  // The workshop of the project is his too; An's other project is not, nor what he has a key for.
  assert.equal((await binh.send(`${avatars(P)}/${raw}`, { name: 'Dở dang' }, 'PATCH')).name, 'Dở dang')
  await nothing(binh, Q)
  const key = /<code>(aaas_[\w-]{43})<\/code>/.exec((await binh.form('/programs', { do: 'make', name: 'x', days: '30', which: 'all' })).text)[1]
  const byKey = await browser().ask(`/api/v1/projects/${P}/contents`, { headers: { Authorization: 'Bearer ' + key } })
  assert.deepEqual([byKey.status, byKey.json.code], [404, 'NOT_FOUND'])
  // An takes home whom she let in.
  assert(/"sharing": \{[\s\S]*"note": "Lớp <i>vẽ<\/i>"[\s\S]*"name": "Bình"/.test((await an.ask('/account/export')).text))

  await inPages()

  // ---- Without An's Premium he looks, and the page says so; removed, he finds nothing.
  await free(anId)
  assert.deepEqual((await binh.get('/__studio/projects')).json.map(({ id, may }) => [id, may]), [[mine, undefined], [P, 'look']])
  assert.match(await sharing(binh), /dự án của An &#60;b&#62;, chỉ xem/)
  SECRETS.splice(0, SECRETS.length, 'bí mật', 'ghi chú kín', 'Dở', 'Của Q', raw)
  await onlyLooks(binh, 'a member without the owner\'s Premium')
  await premium(anId)
  assert.equal((await doc(binh, P)).state.note.includes('và Bình'), true)
  await cuc.form('/sharing', { do: 'remove', id: idIn(await sharing(an), 'Bình') })
  assert.equal((await binh.get(editorOf(P))).status, 200)
  await an.form('/sharing', { do: 'remove', id: idIn(await sharing(an), 'Bình') })
  assert.equal((await binh.get(editorOf(P))).status, 404)
  await nothing(binh, P)
  assert((await doc(an, P)).state.models.some((m) => m.label === 'Bình 3')) // what he made stays
  // He comes again and leaves by himself; and nothing of An's is left open when she goes.
  await an.form('/sharing', { do: 'remove', id: idIn(await sharing(an), 'Người 4') })
  await binh.form(await invite(), { do: 'join' })
  assert.equal((await binh.get(editorOf(P))).status, 200)
  await binh.form('/sharing', { do: 'leave', id: idIn(await sharing(binh), 'Dự án chung</a>') })
  assert.equal((await binh.get(editorOf(P))).status, 404)
  await an.form('/account', { do: 'delete', confirm: PEOPLE.an.email })
  assert.equal((await passer.get(editorOf(P))).status, 401)
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where id=$1', anId)).length; i++) await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual([await rows('select 1 from people.links'), await rows('select 1 from people.members')], [[], []])
  assert(![link, all, code].some((l) => it.said.includes(l.slice(6))), 'a code in the log')
  await sql.end()
  console.log(`hosted-sharing ok: ${calls} calls by ${about.length} addresses; who has a link finds one project and changes nothing, who is invited edits it under their own name, and both end when the owner says so`)

  /** The saves a person hears of from now on, as the Studio listens. */
  async function stream(who, project) {
    let text = '', wake = () => {}
    const res = await new Promise((done, fail) => http.get({ host: '127.0.0.1', port, path: `/__studio/projects/${project}/events`, headers: { Host: 'studio.test', Cookie: [...who.jar].map(([k, v]) => k + '=' + v).join('; ') } }, done).on('error', fail))
    assert.equal(res.statusCode, 200)
    res.on('data', (b) => ((text += b), wake())).on('error', () => {})
    async function next() {
      for (;;) {
        const m = /event: saved\nid: .*\ndata: (.*)\n\n/.exec(text)
        if (m) return (text = text.slice(m.index + m[0].length)), JSON.parse(m[1])
        await new Promise((r, no) => { const late = setTimeout(() => no(Error('no save was told: ' + text)), 10000); wake = () => (clearTimeout(late), r()) })
      }
    }
    await next() // the last one before
    return { next, stop: () => res.destroy() }
  }

  /** The Studio of somebody with a link, and of somebody who edits; then the pages. */
  async function inPages() {
    await inChrome({ site: SITE, at, google: 'cuc', pictures: process.argv[2], to: () => port }, async ({ page, context, look, wrong }) => {
      /** The page goes first: a Studio left open still loads models, and without cookies the server refuses it every one. */
      const leave = async () => (await page.goto('about:blank'), await context.clearCookies())
      const picture = (name) => process.argv[2] && page.screenshot({ path: join(process.argv[2], name + '.png') })
      const ready = () => page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 }).then(() => page.evaluate(() => window.__studio.ready))
      const toast = (words) => page.locator('[data-ui="toasts"] > *').filter({ hasText: words }).first().waitFor()
      const off = (id) => page.evaluate((id) => { const c = window.__studio.commands.list().find((c) => c.id === id); return c && !c.enabled }, id)
      await page.goto(SITE + link)
      assert.equal(new URL(page.url()).search, '?project=' + P)
      await ready()
      await toast('chia sẻ dự án này với bạn')
      assert.deepEqual([await off('project.edit'), await off('notes.open'), await page.evaluate(() => document.documentElement.dataset.shared)], [true, true, 'look'])
      assert.notEqual((await page.evaluate(() => window.__studio.ready)).item, 'stage') // what there is to see is on the stage
      await page.waitForFunction(() => /Tam giác\s+\d/.test(document.body.innerText))
      const shown = await page.locator('body').innerText()
      assert(shown.includes('Mở') && shown.includes('Lan') && !shown.includes('Kín') && !shown.includes('Huệ'), shown)
      // The effect placed there plays for who looks; the library, where one would place another, does not open.
      await page.evaluate((id) => window.__studio.choose(id), 'model:' + open)
      const effects = await page.evaluate(() => window.__studio.vfx.settled())
      assert.deepEqual([effects.map((e) => [e.effect, e.built, e.failed]), await off('ws.library')], [[['fireball', true, undefined]], true])
      await picture('studio-look')
      assert.deepEqual(wrong.splice(0), [])

      await leave()
      await context.addCookies(cookiesOf(binh, SITE))
      await page.goto(SITE + '/studio')
      await page.locator('[data-about]').filter({ hasText: 'Của An <b>, bạn được sửa' }).waitFor()
      await picture('studio-list')
      await page.goto(`${SITE}/studio?project=${P}`)
      await ready()
      await toast('Đây là dự án của An <b>')
      await page.click('[data-cmd="project.edit"]')
      const el = (name) => page.locator(`[data-dialog="project"] [data-${name}]`)
      await el('note').fill('Bình gõ')
      assert.deepEqual([await el('agents').isVisible(), await el('sharing').isVisible(), await el('reset').isVisible()], [false, false, false])
      await picture('studio-edit')
      await el('save').click()
      await page.waitForFunction(() => /Đã lưu/.test(document.querySelector('[data-dialog="project"] [data-status]').textContent))
      assert.equal((await doc(an, P)).state.note, 'Bình gõ')
      assert.deepEqual(wrong.splice(0), [])

      // The owner's own Studio: the way to the page, and whose save it was.
      await leave()
      await context.addCookies(cookiesOf(an, SITE))
      await page.goto(`${SITE}/studio?project=${P}`)
      await ready()
      await page.click('[data-cmd="project.edit"]')
      await el('sharing').waitFor()
      assert.equal(await el('sharing').locator('a').getAttribute('href'), '/sharing?project=' + P)
      await Promise.all([toast('Bình vừa lưu dự án'), save(binh, P, (s) => ({ ...s, note: 'bí mật và Bình' }))])
      await picture('studio-owner')
      await page.goto(`${SITE}/sharing?project=${P}`)
      await look('sharing')
      await leave()
      await context.addCookies(cookiesOf(cuc, SITE))
      await an.form('/sharing', { do: 'remove', id: idIn(await sharing(an), 'Người 1') })
      await page.goto(SITE + (await invite('Cúc')))
      await look('join')
      await page.goto(SITE + '/look/' + 'x'.repeat(22))
      await look('over')
      assert.deepEqual(wrong.splice(0).filter((w) => !/^404 \/look\//.test(w)), [])
      await an.form('/sharing', { do: 'remove', id: idIn(await sharing(an), 'Cúc') })
    })
  }
} finally {
  killAll()
  db.stop()
}
process.exit()
