// Xưởng nhân vật, round A2 (docs/planning/charakuru.md section 3.2): each project's characters on the server.
//   1. pipelines/avatar/import-legacy.mjs copies three characters of a kit data folder (fixtures in a temp folder,
//      laid out like %APPDATA%\Charakuru) into one project through .charakit: new folders, the same files, the
//      originals untouched byte for byte, and a second run copies nothing twice.
//   2. The Vite dev server answers /studio-api/v1/projects/<project>/avatars/...: two projects stay apart (lists,
//      creates, the one request of each project), the URLs in the answers and the agent's callback name the project's
//      routes, pipelines/avatar/agent-session.mjs reports back to them, /api is no longer taken, the guard holds.
//   3. The preview server, started afterwards on the same data, shows the same characters (reopening).
//   4. The local API (apps/api/server.ts) serves the same routes with the project's keys, and while it holds the
//      Store the preview server forwards to it, keeping its own address as the agent's callback.
//   5. The SQLite index (migration 005): one row per character with its step and request, a finished VRM kept once as
//      a numbered version (blob in objects/).
// Node only: no browser, no paid service, nothing outside the temp folder (AAA_HOME and the kit folder are temp).
//   node tests/avatar-store.mjs
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-store-'))
const home = path.join(tmp, 'home')
const legacy = path.join(tmp, 'Charakuru')
const freePort = () =>
  new Promise((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => done(p))
    })
  })
const apiPort = await freePort()
// Before the engine and Vite read them.
Object.assign(process.env, { AAA_HOME: home, AAA_PROJECTS: 'p-one,p-two', AAA_PORT: String(apiPort), STUDIO_NOTES_DIR: path.join(tmp, 'notes') })
delete process.env.CHARAKURU_DATA_DIR

const { createCharacter, characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { parseRequestText } = await import('../apps/api/avatar/requests/text.mjs')
const sample = await import('./lib/avatar-sample.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const base = (p) => `/studio-api/v1/projects/${p}/avatars`
const store = (p) => path.join(home, 'projects', p, 'avatars')

/** Every file under dir: its sha256, size and modification time (and every folder), to prove nothing changed. */
function snapshot(dir) {
  const out = {}
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const file = path.join(e.parentPath, e.name)
    const s = fs.statSync(file)
    out[path.relative(dir, file)] = e.isDirectory() ? 'dir' : [sha(fs.readFileSync(file)), s.size, s.mtimeMs]
  }
  return out
}
function cli(...args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipelines/avatar/import-legacy.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: process.env })
  return { code: r.status, lines: r.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)), err: r.stderr }
}
// Not spawnSync: the servers answering the agent run in this process.
const agent = (...args) =>
  new Promise((done) =>
    execFile(process.execPath, [path.join(ROOT, 'pipelines/avatar/agent-session.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: process.env }, (e, out, err) =>
      done({ code: e ? (e.code ?? 1) : 0, out, err }),
    ),
  )
async function api(origin, method, route, body, headers = {}) {
  const raw = body instanceof Uint8Array
  const r = await fetch(origin + route, {
    method,
    headers: { ...(method === 'GET' || method === 'HEAD' ? {} : { 'X-Studio': '1' }), ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  })
  const type = r.headers.get('content-type') || ''
  return { status: r.status, type, json: type.includes('json') ? await r.json() : null, bytes: type.includes('json') ? null : Buffer.from(await r.arrayBuffer()) }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const servers = []
let store0 = null
try {
  // ---- 1. Fixtures: three characters in a kit data folder (its layout: <root>/characters/<id>).
  const picture = sample.png(16, 16, 0x55)
  const A = await createCharacter(legacy, { name: 'Nguồn HIYUKI' })
  await updateCharacter(characterFolder(A, legacy), (p, files) => {
    const rel = 'assets/source/fixture.png'
    p.assets.push({ path: rel, role: 'reference', filename: 'hiyuki.png', mime: 'image/png', width: 16, height: 16, sha256: sha(picture) })
    files.set(rel, picture)
    p.sourceImage = rel
    p.app = { ...(p.app || {}), features: 'Tóc trắng' }
  }, { root: legacy })
  const final = Buffer.from('a finished VRM stand-in')
  const B = await createCharacter(legacy, { name: 'Đã xong' })
  for (const step of ['models', 'materials', 'rig', 'expressions']) await updateCharacter(characterFolder(B, legacy), sample[step], { root: legacy })
  await updateCharacter(characterFolder(B, legacy), (p, files) => {
    const rel = `documents/vrm/${sha(final)}.vrm`
    p.documents.push({ path: rel, sha256: sha(final), filename: 'avatar.vrm' })
    files.set(rel, final)
    p.vrmExport = { version: 2, path: rel, sha256: sha(final), sourceStamp: 'fixture' }
    p.app = { ...(p.app || {}), step: 'review', finished: true }
  }, { root: legacy })
  const C = await createCharacter(legacy, { name: 'Bản sao' })
  const projectOf = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'project.json'), 'utf8'))
  const original = Object.fromEntries([A, B, C].map((id) => [id, projectOf(characterFolder(id, legacy))]))
  const before = snapshot(legacy)

  // ---- 1. The import: a copy through .charakit, the kit folder only read.
  let run = cli('--project', 'p-one', '--from', legacy, A, B, C)
  same(run.code, 0, 'import: exit 0 ' + run.err)
  same(run.lines.map((l) => l.from), [A, B, C], 'import: three characters')
  const copied = Object.fromEntries(run.lines.map((l) => [l.from, l.to]))
  for (const id of [A, B, C]) {
    const to = copied[id]
    ok(/^c_[0-9a-z]{8}$/.test(to) && to !== id, `import ${id}: a new folder id (${to})`)
    const p = projectOf(path.join(store('p-one'), to))
    same([p.format, [4, 5, 6].includes(p.version)], ['charakit', true], `import ${id}: project.json stays charakit v4-6 (${p.version})`)
    same([p.id, p.name], [original[id].id, original[id].name], `import ${id}: the same project id and name`)
    const listed = (q) => [...q.assets.flatMap((a) => [a, ...(a.resources || [])]), ...(q.documents || [])].map((f) => [f.path, f.sha256]).sort()
    same(listed(p), listed(original[id]), `import ${id}: the same files`)
    for (const [file, digest] of listed(p)) same(sha(fs.readFileSync(path.join(store('p-one'), to, file))), digest, `import ${id}: ${file}`)
  }
  same(snapshot(legacy), before, 'import: the kit folder is unchanged, byte for byte, with no file added')
  run = cli('--project', 'p-one', '--from', legacy, A, B, C)
  same([run.code, run.lines.map((l) => !!l.skipped)], [0, [true, true, true]], 'import again: nothing copied twice')
  same(cli('--project', 'p-one', '--from', store('p-one'), A).code, 1, 'import: a Studio store is not a kit folder')
  same(fs.readdirSync(store('p-one')).filter((n) => /^c_/.test(n)).length, 3, 'import: three folders in the project')
  ok(!fs.existsSync(store('p-two')), 'import: the other project is untouched')

  // ---- 2. The dev server.
  const { createServer, preview } = await import('vite')
  const quiet = { logLevel: 'error', cacheDir: path.join(tmp, 'deps'), optimizeDeps: { noDiscovery: true, include: [] } }
  const dev = await createServer({ ...quiet, server: { host: '127.0.0.1', port: await freePort(), strictPort: true, hmr: false, watch: null, preTransformRequests: false } })
  servers.push(dev)
  await dev.listen()
  let origin = `http://127.0.0.1:${dev.httpServer.address().port}`
  const one = await api(origin, 'GET', base('p-one'))
  same([one.status, one.json.map((c) => c.name).sort()], [200, ['Bản sao', 'Nguồn HIYUKI', 'Đã xong']], 'dev: p-one lists the copies')
  same((await api(origin, 'GET', base('p-two'))).json, [], 'dev: p-two is empty')
  same((await api(origin, 'GET', base('p-three'))).status, 404, 'dev: an unknown project is refused')
  const a = one.json.find((c) => c.id === copied[A])
  ok(a.thumb.url.startsWith(base('p-one') + `/${copied[A]}/files/`), 'dev: file URLs name the project routes ' + a.thumb.url)
  const thumb = await api(origin, 'GET', a.thumb.url)
  same([thumb.status, sha(thumb.bytes)], [200, sha(picture)], 'dev: the source picture is served')
  const early = await api(origin, 'GET', `${base('p-one')}/${copied[A]}/early`)
  same([early.json.features, early.json.source.url.startsWith(base('p-one'))], ['Tóc trắng', true], 'dev: early data of the copy')
  const made = await api(origin, 'POST', base('p-two'), { name: 'Hai' })
  same(made.status, 201, 'dev: create in p-two')
  const two = made.json.id
  same((await api(origin, 'GET', base('p-two'))).json.map((c) => c.id), [two], 'dev: p-two has its character')
  same((await api(origin, 'GET', base('p-one'))).json.length, 3, 'dev: p-one still has three')
  ok(fs.existsSync(path.join(store('p-two'), two, 'project.json')), 'dev: the character is in AAA_HOME/projects/p-two/avatars')
  same((await api(origin, 'GET', `${base('p-one')}/${two}`)).status, 404, 'dev: p-two\'s character is not in p-one')
  // The guard (tests/studio-guard.mjs has the full list): a write needs X-Studio and the Studio's own origin.
  same((await api(origin, 'POST', base('p-two'), { name: 'x' }, { 'X-Studio': '' })).status, 403, 'dev: a write without X-Studio')
  same((await api(origin, 'GET', base('p-two'), undefined, { Origin: 'http://evil.example' })).status, 403, 'dev: another origin')
  const old = await api(origin, 'GET', '/api/characters')
  ok(!old.type.includes('json'), 'dev: /api is no longer the engine\'s')
  const status = await api(origin, 'GET', '/__vrm/status?project=p-two')
  same([status.json.ready, path.resolve(status.json.data).toLowerCase()], [true, store('p-two').toLowerCase()], 'dev: the old workshop\'s status names the project store')
  const settings = await api(origin, 'GET', `${base('p-two')}/settings`)
  same([settings.json.language, path.resolve(settings.json.dataDir).toLowerCase()], ['en', store('p-two').toLowerCase()], 'dev: settings of the project')
  // The finished copy: its VRM, and Hoàn tất keeps it as version 1 in the index.
  const b = (await api(origin, 'GET', `${base('p-one')}/${copied[B]}`)).json
  same([b.finished, b.files.vrm.startsWith(base('p-one'))], [true, true], 'dev: the finished copy and its VRM URL')
  same(sha((await api(origin, 'GET', `${base('p-one')}/${copied[B]}/export.vrm`)).bytes), sha(final), 'dev: export.vrm')
  // An exported .charakit of the project opens in the kit 2.0.0 itself when its reference copy is on this machine
  // (read only: only its reader is imported).
  const kitBytes = (await api(origin, 'GET', `${base('p-one')}/${copied[B]}/export.charakit`)).bytes
  const kitDir = process.env.CHARAKURU_DIR || 'D:/METAGRIT/charakuru'
  if (fs.existsSync(path.join(kitDir, 'RELEASE-MANIFEST.json'))) {
    const kit = await import(pathToFileURL(path.join(kitDir, 'scripts', 'store', 'project-folder.mjs')).href)
    const opened = await kit.readKit(kitBytes)
    same([opened.project.id, opened.files.size > 0], [original[B].id, true], 'dev: the exported .charakit opens in the kit')
  } else console.log('note: no kit reference copy; the .charakit is checked by the engine in the repo only')
  same((await api(origin, 'POST', base('p-two') + '/import', new Uint8Array(kitBytes))).status, 201, 'dev: the .charakit imports into p-two')
  same((await api(origin, 'POST', `${base('p-one')}/${copied[B]}/finish`)).json, { ok: true, id: copied[B], finished: true }, 'dev: Hoàn tất')
  same((await api(origin, 'POST', `${base('p-one')}/${copied[B]}/finish`)).status, 200, 'dev: Hoàn tất again')
  // The request of p-two, its text and the agent's side.
  const draft = await api(origin, 'POST', `${base('p-two')}/requests`, { characterId: two, kind: 'images', preview: true })
  const callback = origin + base('p-two')
  same(parseRequestText(draft.json.text).url, callback, 'dev: the request text names the project\'s routes')
  ok(draft.json.text.includes(`node pipelines/avatar/agent-session.mjs begin ${callback} ${draft.json.request.id}`), 'dev: the begin command')
  const job = await api(origin, 'POST', `${base('p-two')}/requests`, { characterId: two, kind: 'images', id: draft.json.request.id, text: draft.json.text })
  same(job.status, 201, 'dev: the request is copied')
  const begun = await agent('begin', callback, job.json.request.id)
  same(begun.code, 0, 'agent: begin ' + begun.err)
  const plan = JSON.parse(begun.out)
  same(path.resolve(plan.character.folder).toLowerCase(), path.join(store('p-two'), two).toLowerCase(), 'agent: the character folder in the project store')
  ok(plan.report.complete.endsWith(`complete ${callback} ${job.json.request.id}`), 'agent: report commands call back the same routes')
  same((await api(origin, 'GET', `${base('p-two')}/requests/current`)).json.stage, 'lock', 'dev: p-two\'s request is locked')
  same((await api(origin, 'GET', `${base('p-one')}/requests/current`)).json, null, 'dev: p-one has no request')
  same((await api(origin, 'PATCH', `${base('p-two')}/${two}`, { name: 'đổi' })).json.error.code, 'locked', 'dev: a locked character refuses writes')
  same((await api(origin, 'POST', `${base('p-one')}/requests`, { characterId: copied[C], kind: 'images' })).status, 201, 'dev: p-one can make its own request meanwhile')
  same((await agent('progress', callback, job.json.request.id, '--step', '1/5', '--line', 'vẽ')).code, 0, 'agent: progress')
  same((await agent('fail', callback, job.json.request.id, '--reason', 'thử')).code, 0, 'agent: fail')
  same((await api(origin, 'GET', `${base('p-two')}/requests/current`)).json.stage, 'failed', 'dev: failed')
  await wait(300) // the index follows each answer
  await dev.close()
  servers.pop()

  // ---- 5. The index after the dev server.
  const { Store } = await import('../apps/api/db.ts')
  const { avatarIndex } = await import('../apps/api/avatars.ts')
  store0 = new Store(home)
  let rows = avatarIndex(store0, 'p-one')
  same(rows.map((r) => r.id).sort(), Object.values(copied).sort(), 'index: p-one\'s characters')
  const rb = rows.find((r) => r.id === copied[B])
  same([rb.finished, rb.step, rb.versions.length, rb.versions[0]?.hash], [true, 'review', 1, sha(final)], 'index: one finished VRM version')
  same(sha(fs.readFileSync(path.join(home, 'projects', 'p-one', 'objects', sha(final)))), sha(final), 'index: the version is a blob')
  same(rows.find((r) => r.id === copied[C]).request?.stage, 'copied', 'index: the request of p-one')
  same(store0.one("select count(*) n from assets where project='p-one'").n, 3, 'index: each character is an asset of the project')
  rows = avatarIndex(store0, 'p-two')
  same([rows.length, rows.find((r) => r.id === two).request?.stage], [2, 'failed'], 'index: p-two apart')
  store0.close()
  store0 = null

  // ---- 3. Reopening: the preview server on the same data.
  const dist = path.join(tmp, 'dist')
  fs.mkdirSync(dist)
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>preview</title>')
  const view = await preview({ ...quiet, build: { outDir: dist }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true } })
  servers.push(view)
  origin = `http://127.0.0.1:${view.httpServer.address().port}`
  same((await api(origin, 'GET', base('p-one'))).json.map((c) => c.id).sort(), Object.values(copied).sort(), 'preview: p-one as it was')
  same((await api(origin, 'GET', `${base('p-two')}/requests/current`)).json.stage, 'failed', 'preview: p-two\'s request as it was')
  same((await api(origin, 'POST', `${base('p-two')}/requests/${job.json.request.id}/dismiss`, {})).status, 200, 'preview: dismiss')

  // ---- 4. The local API holds the Store; the preview server forwards to it.
  await wait(300) // the preview server's last index write
  const { start } = await import('../apps/api/server.ts')
  store0 = new Store(home)
  const http = await start(store0, ['p-one', 'p-two'], apiPort)
  const key = (role, p) => fs.readFileSync(path.join(home, 'sessions', p, role + '.key'), 'utf8')
  const local = `http://127.0.0.1:${apiPort}`
  try {
    const owner = { Authorization: 'Bearer ' + key('owner', 'p-one') }
    same((await api(local, 'GET', base('p-one'), undefined, owner)).json.length, 3, 'api: p-one with its owner key')
    same((await api(local, 'GET', base('p-one'))).status, 401, 'api: no key')
    same((await api(local, 'GET', base('p-two'), undefined, owner)).status, 404, 'api: p-one\'s key does not open p-two')
    same((await api(local, 'PATCH', `${base('p-one')}/${copied[A]}`, { name: 'x' }, { Authorization: 'Bearer ' + key('read', 'p-one') })).status, 403, 'api: the read key cannot write')
    same((await api(local, 'GET', base('p-one'), undefined, { ...owner, Origin: 'http://evil.example' })).status, 403, 'api: another origin')
    // Through the preview server: forwarded, and the agent is told to call the preview server back.
    const made2 = await api(origin, 'POST', base('p-two'), { name: 'Ba' })
    same(made2.status, 201, 'forward: create through the preview server')
    same((await api(origin, 'GET', base('p-two'))).json.length, 3, 'forward: listed')
    const text = (await api(origin, 'POST', `${base('p-two')}/requests`, { characterId: made2.json.id, kind: 'images', preview: true })).json.text
    same(parseRequestText(text).url, origin + base('p-two'), 'forward: the callback is the preview server')
    // Straight to the API: the agent reads the owner key from AAA_HOME.
    const direct = await api(local, 'POST', `${base('p-two')}/requests`, { characterId: made2.json.id, kind: 'images' }, { Authorization: 'Bearer ' + key('owner', 'p-two') })
    same([direct.status, parseRequestText(direct.json.text).url], [201, local + base('p-two')], 'api: a request made here calls back here')
    same((await agent('begin', local + base('p-two'), direct.json.request.id)).code, 0, 'agent: begin on the local API with the owner key')
    same((await api(origin, 'POST', `${base('p-two')}/requests/${direct.json.request.id}/cancel`, {})).status, 200, 'forward: stop')
    await wait(300) // the index follows each answer
    rows = avatarIndex(store0, 'p-two')
    same([rows.length, rows.every((r) => r.request === null)], [3, true], 'index: kept by the API process')
  } finally {
    await new Promise((r) => http.close(r))
    store0.close()
    store0 = null
  }
  await view.close()
  servers.pop()
} finally {
  for (const s of servers) await s.close().catch(() => {})
  store0?.close()
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
}
console.log(`avatar-store: ${checks} checks OK`)
