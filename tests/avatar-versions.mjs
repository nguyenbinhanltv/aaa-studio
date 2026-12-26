// Xưởng nhân vật, round A8 (docs/planning/charakuru.md section 3.4): the finished VRM versions of a character, in
// SQLite and on the local API (apps/api/server.ts), with a temporary AAA_HOME. No browser, no paid service.
//   1. Migration 006 (avatar_current) is applied on a new Store.
//   2. A sample character (tests/lib/avatar-sample.mjs, a real VRM from packages/avatar/sample-vrm.mjs) is brought to
//      Chạy thử; Hoàn tất keeps its VRM as version 1, the one in use. GET <base>/versions lists it with the URL of each
//      version; GET <base>/<id>/versions/1.vrm gives the same bytes as export.vrm, with an ETag (304 when unchanged).
//   3. Thông tin VRM changed in Đã xong, then a change in Đã xong (the agent's `free` request, through
//      pipelines/avatar/agent-session.mjs, registers a new review VRM): its complete keeps version 2, now in use; its
//      meta name is the new one. Hoàn tất again with the same bytes adds nothing.
//   4. Going back: POST <base>/<id>/versions/1/pick makes version 1 the one in use (avatar_current), kept after the Store
//      is opened again; a version that does not exist is 404, a wrong method 405, the read key may list but not pick.
//   5. A further change after the pick makes version 3, in use; deleting the character keeps its versions, `trashed`.
//   node tests/avatar-versions.mjs
import './lib/tmp.mjs'
import { agent } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-versions-'))
const home = path.join(tmp, 'home')
const port = await new Promise((done) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port
    s.close(() => done(p))
  })
})
// Before the engine reads them.
Object.assign(process.env, { AAA_HOME: home, AAA_PROJECTS: 'p-one', AAA_PORT: String(port), STUDIO_NOTES_DIR: path.join(tmp, 'notes') })
delete process.env.CHARAKURU_DATA_DIR

const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const sample = await import('./lib/avatar-sample.mjs')
const { LocalStore } = await import('../apps/api/local.ts')
const { avatarIndex } = await import('../apps/api/avatars.ts')
const { start } = await import('../apps/api/server.ts')
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
const { VRMLoaderPlugin } = await import('@pixiv/three-vrm')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const say = (...a) => console.log('[avatar-versions]', ...a)
const P = 'p-one'
const base = `/studio-api/v1/projects/${P}/avatars`
const local = `http://127.0.0.1:${port}`
const root = path.join(home, 'projects', P, 'avatars')
const key = (role) => fs.readFileSync(path.join(home, 'sessions', P, role + '.key'), 'utf8')
async function api(method, route, body, { role = 'owner', headers = {} } = {}) {
  const r = await fetch(local + route, {
    method,
    headers: { Authorization: 'Bearer ' + key(role), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const type = r.headers.get('content-type') || ''
  return { status: r.status, etag: r.headers.get('etag'), json: r.status !== 304 && type.includes('json') ? await r.json() : null, bytes: type.includes('json') ? null : Buffer.from(await r.arrayBuffer()) }
}
/** The meta name of a VRM, read as the Studio reads it. */
async function metaName(bytes) {
  const loader = new GLTFLoader()
  loader.register((parser) => new VRMLoaderPlugin(parser))
  const b = Buffer.from(bytes)
  return (await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).userData.vrm.meta.name
}
const info = (name) => ({ name, author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
/** A change in Đã xong: the agent's free request, which hands back a new review VRM. */
async function change(id, text) {
  const made = await api('POST', `${base}/requests`, { characterId: id, kind: 'free', input: { skill: 'color', text, attach: false } })
  same(made.status, 201, `free "${text}": copied ` + JSON.stringify(made.json))
  const rid = made.json.request.id
  same((await agent('begin', local + base, rid)).code, 0, `free "${text}": begin`)
  await updateCharacter(characterFolder(id, root), (p, f) => sample.expressions(p, f, sampleVRM({ name: text })), { root })
  const done = await agent('complete', local + base, rid)
  same(done.code, 0, `free "${text}": complete ${done.err}`)
}
const versions = async () => (await api('GET', `${base}/versions`)).json

let store = null
let server = null
try {
  // ---- 1. The migration.
  store = await LocalStore.open(home)
  same((await store.all('select version from schema_migrations order by version')).map((r) => r.version), [1, 2, 3, 4, 5, 6, 7], 'store: seven migrations')
  ok(await store.get("select 1 from sqlite_master where type='table' and name='avatar_current'"), 'store: avatar_current exists')
  server = await start(store, [P], port)

  // ---- 2. A sample character at Chạy thử, Hoàn tất: version 1.
  const created = await api('POST', base, { name: 'Mẫu' })
  same(created.status, 201, 'create')
  const A = created.json.id
  await updateCharacter(characterFolder(A, root), (p, f) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, sampleVRM({ name: 'Mẫu', expressions: false }))
    sample.expressions(p, f, sampleVRM({ name: 'Mẫu' }))
    p.app = { ...p.app, step: 'expressions' }
  }, { root })
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu một'))).status, 200, 'Thông tin VRM')
  same((await api('POST', `${base}/${A}/review`, {})).json?.step, 'review', 'Sang Chạy thử')
  same(await versions(), [], 'before Hoàn tất: no version')
  same((await api('POST', `${base}/${A}/finish`, {})).json?.finished, true, 'Hoàn tất')
  let list = await versions()
  same(list.map((c) => [c.id, c.name, c.status, c.current, c.versions.map((v) => v.version)]), [[A, 'Mẫu một', 'active', 1, [1]]], 'after Hoàn tất: version 1 in use (named by Thông tin VRM)')
  same(list[0].versions[0].url, `${base}/${A}/versions/1.vrm`, 'the URL of version 1')
  const exported = (await api('GET', `${base}/${A}/export.vrm`)).bytes
  const v1 = await api('GET', list[0].versions[0].url)
  same([v1.status, sha(v1.bytes), list[0].versions[0].hash, list[0].versions[0].bytes], [200, sha(exported), sha(exported), exported.length], 'version 1 is export.vrm')
  same(v1.etag, `"${sha(exported)}"`, 'the ETag is its hash')
  same((await api('GET', list[0].versions[0].url, undefined, { headers: { 'If-None-Match': v1.etag } })).status, 304, 'unchanged: 304')
  same(await metaName(v1.bytes), 'Mẫu một', 'version 1 carries Thông tin VRM')
  same(sha(fs.readFileSync(path.join(home, 'projects', P, 'objects', sha(exported)))), sha(exported), 'version 1 is a blob in objects/')

  // ---- 3. A change in Đã xong: version 2.
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu hai'))).status, 200, 'Thông tin VRM in Đã xong')
  // Fields changed one right after the other are saved together: none is refused, none is lost.
  const fields = { avatar: 'everyone', commercial: 'personalProfit', modify: 'allowModification', credit: 'unnecessary' }
  const at = await Promise.all([...Object.entries(fields).map(([k, v]) => api('PATCH', `${base}/${A}/info`, { [k]: v })), api('PATCH', `${base}/${A}/gaze`, { scale: 1.2 })])
  same(at.map((r) => r.status), [200, 200, 200, 200, 200], 'five fields saved at once')
  const all = (await api('GET', `${base}/${A}`)).json
  same(Object.keys(fields).map((k) => all.info[k]), Object.values(fields), 'every one of them is kept')
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu hai'))).status, 200, 'and back')
  await change(A, 'Đổi màu tóc')
  list = await versions()
  same([list[0].current, list[0].versions.map((v) => v.version)], [2, [2, 1]], 'after the change: version 2 in use, newest first')
  const v2 = await api('GET', `${base}/${A}/versions/2.vrm`)
  same([v2.status, await metaName(v2.bytes)], [200, 'Mẫu hai'], 'version 2 is the changed character')
  ok(sha(v2.bytes) !== sha(v1.bytes), 'version 2 differs from version 1')
  same(sha((await api('GET', `${base}/${A}/export.vrm`)).bytes), sha(v2.bytes), 'export.vrm is version 2')
  same((await api('POST', `${base}/${A}/finish`, {})).status, 200, 'Hoàn tất again')
  same((await versions())[0].versions.length, 2, 'the same bytes again add no version')

  // Taken back (HU10): the project uses the version from before again, also one that was picked; the new one stays in the list.
  const job = (await api('GET', base)).json[0].kept.id, swap = (to) => api('POST', `${base}/${A}/take-back`, { job, to })
  const inUse = async () => ((list) => [list[0].current, list[0].versions.length])(await versions())
  same([(await swap('before')).status, await inUse(), await metaName((await api('GET', `${base}/${A}/export.vrm`)).bytes)], [200, [1, 2], 'Mẫu hai'], 'taken back: version 1 in use')
  same([(await swap('after')).status, await inUse(), sha((await api('GET', `${base}/${A}/export.vrm`)).bytes)], [200, [2, 2], sha(v2.bytes)], 'brought back: version 2 in use')
  same((await swap('after')).status, 200, 'and again: nothing to do')
  same(await inUse(), [2, 2], 'still version 2, and no other one was made')
  // Also after a job that failed: the version the user had picked, not the newest, and none that the user never finished.
  await api('POST', `${base}/${A}/versions/1/pick`, {})
  same((await swap('after')).status, 200, 'another window asks for what is there already')
  same(await inUse(), [1, 2], 'the version picked by hand stays')
  const failed = (await api('POST', `${base}/requests`, { characterId: A, kind: 'free', input: { skill: 'color', text: 'hỏng', attach: false } })).json.request.id
  await agent('begin', local + base, failed)
  await agent('fail', local + base, failed, '--reason', 'x')
  const give = (to) => api('POST', `${base}/${A}/take-back`, { job: failed, to })
  same([(await give('before')).status, await inUse()], [200, [1, 2]], 'a failed job taken back: the version picked before it')
  await api('POST', `${base}/${A}/versions/2/pick`, {})
  same([(await give('after')).status, await inUse()], [200, [1, 2]], 'its result brought back: the version it left')
  same([(await give('before')).status, await inUse()], [200, [2, 2]], 'and the one picked since')

  // ---- 4. Going back to version 1.
  const picked = await api('POST', `${base}/${A}/versions/1/pick`, {})
  same([picked.status, picked.json.id, picked.json.current], [200, A, 1], 'pick version 1')
  same((await versions())[0].current, 1, 'version 1 in use')
  same((await store.one('select version from avatar_current where project=? and avatar=?', P, A)).version, 1, 'SQLite: avatar_current says 1')
  same((await api('POST', `${base}/${A}/versions/9/pick`, {})).status, 404, 'a version that does not exist: 404')
  same((await api('GET', `${base}/${A}/versions/9.vrm`)).status, 404, 'its file: 404')
  same((await api('GET', `${base}/${A}/versions/1/pick`)).status, 405, 'pick by GET: 405')
  same((await api('GET', `${base}/versions`, undefined, { role: 'read' })).json.length, 1, 'the read key lists the versions')
  same((await api('POST', `${base}/${A}/versions/2/pick`, {}, { role: 'read' })).status, 403, 'the read key cannot pick')
  same((await versions())[0].current, 1, 'still version 1')
} finally {
  if (server) await new Promise((r) => server.close(r))
  await store?.close()
  store = null
}
try {
  // ---- The pick is kept by SQLite: the Store opened again.
  store = await LocalStore.open(home)
  let row = (await avatarIndex(store, P))[0]
  same([row.current, row.versions.map((v) => v.version)], [1, [2, 1]], 'reopened: version 1 still in use')
  server = await start(store, [P], port)
  const A = row.id

  // ---- 5. A further change after going back makes a new version, in use; a deleted character keeps its versions.
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu ba'))).status, 200, 'Thông tin VRM again')
  await change(A, 'Đổi dáng')
  let list = await versions()
  same([list[0].current, list[0].versions.map((v) => v.version)], [3, [3, 2, 1]], 'the next change: version 3 in use')
  same((await api('DELETE', `${base}/${A}`)).status, 200, 'delete the character')
  list = await versions()
  same([list[0].status, list[0].versions.length], ['trashed', 3], 'deleted: trashed, the versions kept')
  row = (await avatarIndex(store, P))[0]
  same([row.status, row.current], ['trashed', 3], 'SQLite: trashed, version 3')
  // The bin gives it back: the same id, name and versions, once; not over a character that is there.
  const back = await api('POST', `${base}/${A}/restore`)
  same([back.status, back.json.id, back.json.name], [200, A, list[0].name], 'restore the deleted character')
  list = await versions()
  same([list[0].status, list[0].current, list[0].versions.length], ['active', 3, 3], 'restored: in use, version 3, the versions kept')
  same((await api('POST', `${base}/${A}/restore`)).status, 404, 'nothing left in the bin under this id')
  fs.cpSync(path.join(root, A), path.join(root, '.trash', `${A}-20260101000000`), { recursive: true })
  same((await api('POST', `${base}/${A}/restore`)).status, 409, 'a restore over a character that is there')
  same((await api('DELETE', `${base}/${A}`)).status, 200, 'delete it again')
  same((await versions())[0].status, 'trashed', 'deleted again: trashed')
  say('versions', JSON.stringify(list[0].versions.map((v) => [v.version, v.hash.slice(0, 12), v.bytes])))
} finally {
  if (server) await new Promise((r) => server.close(r))
  await store?.close()
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
}
console.log(`avatar-versions: ${checks} checks OK`)
