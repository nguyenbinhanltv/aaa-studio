// The hosted Studio on PostgreSQL and a bucket (docs/planning/hosted-accounts.md, H5), from the folder of its image: a store of
// folders is filled as the page fills it, its nightly copy is moved to an account, and every address answers there as it
// did before. Then two servers work on that one account. Needs Docker; no browser.
//   node tests/hosted-store.mjs
import './lib/tmp.mjs'
import * as sample from './lib/avatar-sample.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { ask, clean, image, killAll, listen, own, ports, SITE, STOPPED, write } from './lib/hosted.mjs'
import { studioServers } from './lib/servers.mjs'

using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-hosted-store-'))
const at = (...p) => join(tmp.path, ...p)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const glb = (name, size = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0', generator: name, extras: 'x'.repeat(size) }, scenes: [{ nodes: [0] }], nodes: [{}] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + json.length, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json])
}
const DEMO = 'studio-demo', editorOf = (p) => `/__studio/projects/${p}/editor`, avatars = `/studio-api/v1/projects/${DEMO}/avatars`
const NOTE = 'n20261224-093000-abc'
const end = async (it) => {
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
}

const [start, db] = await Promise.all([Promise.resolve().then(() => image(at('app'))), studioServers()])
process.once('exit', db.stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  // The model that is in no image. This test has one of its own under that name, and a catalogue that means it.
  const catalog = (f) => at('app/projects', DEMO, 'catalog', f)
  const source = JSON.parse(readFileSync(catalog('sources.json'), 'utf8')).optional[0], hers = source.replace(/^public/, ''), her = glb('her', 5e6)
  const assets = JSON.parse(readFileSync(catalog('assets.json'), 'utf8'))
  assets.assets.find((a) => a.source === source).sha256 = sha(her)
  writeFileSync(catalog('assets.json'), JSON.stringify(assets))
  mkdirSync(join(at('private') + hers, '..'), { recursive: true })
  writeFileSync(at('private') + hers, her)

  // ---- The store as it was: filled through its addresses, as the page does.
  const folder = { AAA_ORIGIN: SITE, AAA_HOME: at('home'), AAA_PRIVATE: at('private') }
  let it = start('studio', folder)
  let [{ port }] = await ports(it, 'Studio for')
  const send = async (path, body, method = 'POST') => {
    const r = await ask(port, path, Buffer.isBuffer(body) ? { method, headers: { ...own, 'Content-Type': 'application/octet-stream' }, body } : { ...write(body), method })
    assert(r.status < 300, `${method} ${path}: ${r.status} ${r.text}`)
    return r.json
  }
  const mine = (await send('/__studio/projects', { name: 'Trò chơi' })).id
  for (const p of [DEMO, mine]) {
    let doc = (await ask(port, editorOf(p), { headers: own })).json
    const save = async (state, upload) => (doc = await send(editorOf(p), { action: 'save', base: doc.revision, state: { ...doc.state, ...state }, upload }))
    // A large one goes as the file it is, the others inside the save.
    const { hash } = await send(`/__studio/projects/${p}/models`, glb('lớn ' + p, 9e6))
    await save({ note: 'như cũ' }, { label: 'Lớn', hash })
    await save({}, { label: 'Hộp', base64: glb('hộp').toString('base64') })
    await save({}, { label: 'Hộp', replace: doc.state.models.at(-1).id, base64: glb('hộp hai').toString('base64') })
    await save({}, { label: 'Bỏ', base64: glb('bỏ').toString('base64') })
    await save({ models: doc.state.models.slice(0, -1) })
  }
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)])
  await send(`/__studio/projects/${DEMO}/notes`, { note: { id: NOTE, item: 'x', text: 'Tay "gãy"' }, image: 'data:image/jpeg;base64,' + jpeg.toString('base64') })
  const [one, gone] = [(await send(avatars, { name: 'Một' })).id, (await send(avatars, { name: 'Bỏ' })).id]
  await send(`${avatars}/${one}/thumbnail`, sample.png(8, 8), 'PUT')
  await send(`${avatars}/${one}/early/source`, sample.png(16, 32), 'PUT')
  await send(`${avatars}/settings`, { language: 'ko' }, 'PATCH')
  await send(`${avatars}/${gone}`, undefined, 'DELETE')
  await end(it)

  /** Everything the page reads of it, with what makes an answer an answer. */
  const read = async (port) => {
    const out = {}
    const get = async (path, name = path) => {
      const r = await ask(port, path, { headers: own })
      const json = /json/.test(r.headers['content-type']) && r.json
      if (path.endsWith('/settings')) delete json.dataDir // where the folder is: there is none any more
      out[name] = [r.status, r.headers['content-type'], r.headers['cache-control'], json || sha(r.bytes)]
      return json
    }
    await Promise.all(['/__studio/projects', '/__studio/registry', '/__studio/projects/local-none', hers, `/__studio/projects/${DEMO}/notes/shots/${NOTE}.jpg`].map((p) => get(p)))
    for (const p of [DEMO, mine]) {
      const { state } = await get(editorOf(p))
      for (const { id } of state.models) for (const v of ['', '?rev=1', '?rev=7']) await get(`/__studio/projects/${p}/models/${id}${v}`)
      await get(`/__studio/projects/${p}`)
      await get(`/__studio/projects/${p}/notes`)
      for (const body of [{ action: 'deleted' }, { action: 'characters' }, { action: 'versions', id: state.models[1].id }]) out[p + ' ' + body.action] = (await ask(port, editorOf(p), write(body))).json
    }
    for (const c of await get(avatars)) for (const p of ['', '/early']) await get(`${avatars}/${c.id}${p}`)
    for (const p of ['/settings', '/motions', '/versions', '/requests/current', '/' + gone]) await get(avatars + p)
    for (const c of (await ask(port, avatars, { headers: own })).json) if (c.thumb) await get(c.thumb.url)
    // A picture's address ends with the time its file was written, which a copy does not keep.
    return JSON.parse(JSON.stringify(out).replace(/\?v=\d+/g, ''))
  }

  // ---- The night's copy, and what the old server answers.
  it = start('studio', { ...folder, AAA_BACKUPS: at('backups') })
  ;[{ port }] = await ports(it, 'Studio for')
  const before = await read(port)
  const [, copy] = /backup (\S+): /.exec(it.said) ?? assert.fail('no copy was made: ' + it.said)
  await end(it)

  // ---- To an account, with the programs that are in the image.
  const account = randomUUID()
  const store = { AAA_ORIGIN: SITE, AAA_DATABASE_URL: db.app, AAA_S3_ENDPOINT: db.s3.endpoint, AAA_S3_BUCKET: db.s3.bucket, AAA_S3_KEY: db.s3.accessKey, AAA_S3_SECRET: db.s3.secretKey, AAA_ACCOUNT: account }
  const operator = (args, more) => promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, ...store, AAA_DATABASE_URL: db.owner, ...more } })
  assert.match((await operator(['apps/api/postgres.ts', 'migrate'])).stdout, RegExp(`version ${readdirSync('apps/api/postgres').length}\\s`))
  const move = (cmd, more) => operator(['apps/api/move.ts', cmd, at('backups', copy), at('private')], more)
  assert.match((await move('import')).stdout, /the same\s*$/)
  // A trial beside it, in an account of its own, says the same and changes nothing here.
  assert.match((await move('import', { AAA_ACCOUNT: randomUUID() })).stdout, /the same\s*$/)
  assert.match((await move('compare')).stdout, /the same\s*$/)

  // ---- What keeps the server from starting on it.
  for (const [env, why] of [
    [{ ...store, AAA_HOME: at('home') }, /both set/],
    [{ ...store, AAA_ACCOUNT: '' }, /AAA_ACCOUNT is not a UUID/],
    [{ ...store, AAA_S3_SECRET: '' }, /AAA_S3_SECRET is not set/],
  ]) {
    const no = start('studio', env)
    assert.equal(await no.ended, 1, no.said)
    assert.match(no.said, why)
    assert(!no.said.includes(db.s3.secretKey), 'a secret in the log')
  }

  // ---- Two servers on the account: each answers as the old one did.
  const two = [start('studio', store), start('studio', store)]
  const [[a, health], [b]] = await Promise.all(two.map((s) => ports(s, 'Studio for', 'health')))
  assert.equal(a.host, '127.0.0.1')
  for (const s of [a, b]) assert.deepEqual(await read(s.port), before)
  const probe = async (port) => [(await ask(port, '/healthz')).status, (await ask(port, '/readyz')).status]
  assert.deepEqual(await probe(health.port), [200, 200])

  // A large file whole, in parts, and not again to a reader who has it.
  for (const [path, bytes] of [[hers, her], [`/__studio/projects/${DEMO}/models/${before[editorOf(DEMO)][3].state.models[0].id}`, glb('lớn ' + DEMO, 9e6)]]) {
    const whole = await ask(a.port, path, { headers: own })
    assert.deepEqual([whole.status, whole.bytes.equals(bytes), whole.headers.etag], [200, true, `"${sha(bytes)}"`], path)
    const part = await ask(a.port, path, { headers: { ...own, Range: 'bytes=4194300-4194310' } })
    assert.deepEqual([part.status, part.bytes.equals(bytes.subarray(4194300, 4194311)), part.headers['content-range']], [206, true, `bytes 4194300-4194310/${bytes.length}`])
    assert.equal((await ask(a.port, path, { headers: { ...own, Range: `bytes=${bytes.length}-` } })).status, 416)
    assert.equal((await ask(a.port, path, { headers: { ...own, 'If-None-Match': whole.headers.etag } })).status, 304)
  }

  // A save on one is heard on the other; the same base twice is one save; the workshop's change is there at once.
  const line = await listen(b.port, `/__studio/projects/${DEMO}/events`)
  await line.has('"revision"')
  const now = (await ask(a.port, editorOf(DEMO), { headers: own })).json
  const save = (port, note, by) => ask(port, editorOf(DEMO), write({ action: 'save', base: now.revision, state: { ...now.state, note } }, { 'X-Studio-By': by }))
  assert.deepEqual((await Promise.all([save(a.port, 'một', 'A'), save(b.port, 'hai', 'B')])).map((r) => r.status).sort(), [200, 412])
  await line.has(`"revision":${now.revision + 1}`)
  assert.equal((await ask(a.port, `${avatars}/${one}`, { ...write({ name: 'Tên mới' }), method: 'PATCH' })).status, 200)
  assert.deepEqual((await ask(b.port, avatars, { headers: own })).json.map((c) => c.name), ['Tên mới'])
  assert.equal((await ask(b.port, `${avatars}/${gone}/restore`, write({}))).status, 200)
  // The agent's own step is refused in words, as before.
  const no = await ask(a.port, avatars + '/requests', write({ characterId: one, kind: 'images' }))
  assert.deepEqual([no.status, no.json.error.code], [403, 'hosted'])

  // One stops as the cluster stops it, the other goes on; started again it has it all.
  await end(two[1])
  await line.ended
  assert.equal((await ask(a.port, editorOf(DEMO), { headers: own })).json.revision, now.revision + 1)
  const again = start('studio', store)
  const [c] = await ports(again, 'Studio for')
  assert.deepEqual((await ask(c.port, avatars, { headers: own })).json.map((c) => c.name).sort(), ['Bỏ', 'Tên mới'])

  // Without its file store or its database it lives, says that it is not ready, and refuses in words.
  for (const [env, why] of [[{ AAA_S3_ENDPOINT: 'http://127.0.0.1:9' }, /not ready: the file store/], [{ AAA_DATABASE_URL: 'postgres://studio_app:x@127.0.0.1:9/studio' }, /not ready: PostgreSQL/]]) {
    const lost = start('studio', { ...store, ...env })
    const [s, h] = await ports(lost, 'Studio for', 'health')
    assert.deepEqual(await probe(h.port), [200, 503], lost.said)
    assert.match(lost.said, why)
    assert.equal((await ask(s.port, '/studio')).status, 200)
    if (env.AAA_DATABASE_URL) {
      const r = await ask(s.port, editorOf(DEMO), { headers: own })
      assert.deepEqual([r.status, r.json.code], [409, 'BUSY'])
    }
    await end(lost)
  }
  await Promise.all([end(two[0]), end(again)])
  console.log(`hosted-store ok: ${Object.keys(before).length} answers of the old store the same on the new one, from two servers; saves heard across; ready only with both of its servers`)
} finally {
  killAll()
  db.stop()
}
process.exit()
