// The character workshop on both kinds of store: a folder for each character on this computer, rows and a bucket on the
// server (avatar/store/folders.mjs, rows.mjs). Its routes are asked as the screen and an agent ask them, and the answers are
// the same: what the kit's workflow says (tests/fixtures/avatar-workflow.json), and a .charakit goes from one kind to the
// other and back with every byte. The agent's own work is tests/lib/avatar-sample.mjs; Tripo and Blender are not needed.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { hash, type Store } from '../db.ts'
import { LocalStore } from '../local.ts'
import { avatarIndex } from '../avatars.ts'
import { growth, open, servers } from './kept.ts'

const root = join(import.meta.dirname, '../../..')
const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, shelves, { RowShelf }, projects, characters, early, images, sample, vrm, { kitOf, zipOf }, { moveStep, REQUEST_LIMIT_MS }, { selectCandidate }] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/project-folder.mjs', 'apps/api/avatar/store/characters.mjs', 'pipelines/avatar/early-store.mjs', 'pipelines/avatar/register-images.mjs', 'tests/lib/avatar-sample.mjs', 'packages/avatar/sample-vrm.mjs', 'tests/lib/kit-zip.mjs', 'apps/api/avatar/requests/store.mjs', 'packages/avatar/production.mjs'].map(load),
)
const spec = JSON.parse(readFileSync(join(root, 'tests/fixtures/avatar-workflow.json'), 'utf8'))
const P = 'p-one'

/** A project's workshop, served; `call` answers with the status and the body. */
async function workshop() {
  const tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-workshop-'))
  const s: Store = await open(join(tmp.path, 'home'))
  const shelf = s instanceof LocalStore ? shelves.shelfOf(studio.avatarRoot(P, s.root)) : new RowShelf(s, P)
  const index = (work: (s: Store) => Promise<unknown>) => (s instanceof LocalStore ? s.inTurn(P, () => work(s)) : work(s))
  const http = createServer((req, res) => {
    const [, , rest = '', search = ''] = studio.AVATAR_ROUTE.exec(req.url) ?? []
    studio.serveAvatars(req, res, { project: P, rest, search, callback: studio.callbackFor(req, P), index, root: shelf }).catch((e: Error) => (console.error(e), res.destroy()))
  })
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok))
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}${studio.baseOf(P)}`
  async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const raw = body instanceof Uint8Array
    const r = await fetch(base + path, { method, headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: raw ? (body as Uint8Array<ArrayBuffer>) : body ? JSON.stringify(body) : undefined })
    const bytes = Buffer.from(await r.arrayBuffer())
    const answer = r.headers.get('content-type')?.includes('json') && !path.includes('/files/')
    return { status: r.status, headers: r.headers, bytes, json: answer ? JSON.parse(bytes.toString()) : undefined }
  }
  /** One that must go well. */
  async function get(method: string, path: string, body?: unknown, headers?: Record<string, string>) {
    const r = await call(method, path, body, headers)
    assert.ok(r.status < 300, `${method} ${path}: ${r.status} ${r.bytes.subarray(0, 300)}`)
    return r.json
  }
  /** One that must be refused: with the code, and the status the kit has for it. */
  async function no(code: string, method: string, path: string, body?: unknown) {
    const r = await call(method, path, body)
    assert.deepEqual([r.json?.error?.code, r.status], [code, spec.lifecycle.status[code] ?? r.status], `${method} ${path}`)
  }
  const at = (id: string) => shelf.character(id)
  const project = async (id: string) => (await projects.readProject(at(id))).project
  /** The files a character keeps are those its states name, each with its content. */
  async function sound() {
    for (const id of await shelf.ids()) {
      const named = new Map<string, string>()
      for (const which of Object.values<string>(spec.save.files).slice(0, 3)) {
        const state = await at(id).state(which)
        if (state) for (const [path, sha] of listed(JSON.parse(state))) named.set(path, sha)
      }
      const kept = (await Promise.all(spec.save.managed.map((dir: string) => at(id).list(dir)))).flat().map((f) => f.name)
      assert.deepEqual(kept.sort(), [...named.keys()].sort(), id)
      for (const [path, sha] of named) assert.equal(hash(await at(id).read(path)), sha, path)
    }
    if (s instanceof LocalStore) return
    const rows = await s.all('select hash from character_files where project=? union select hash from motions where project=?', P, P)
    assert.deepEqual((await s.files.list(`projects/${P}/avatars/files`)).map((f) => f.name.split('/').at(-1)).sort(), rows.map((r) => r.hash).sort(), 'no file is left over')
  }
  return {
    s, shelf, base, call, get, no, at, project, sound, tmp: tmp.path,
    make: async (name: string) => (await get('POST', '', { name })).id as string,
    ended: async () => JSON.parse(await shelf.paper('request.json')).ended.map((e: { reason: string }) => e.reason) as string[],
    async [Symbol.asyncDispose]() {
      http.closeAllConnections()
      await new Promise((ok) => http.close(ok))
      await s.close()
      tmp[Symbol.dispose]()
    },
  }
}
type File = { path: string; sha256: string; resources?: File[] }
/** Every file a project.json names. */
const listed = (p: { assets: File[]; documents: File[]; imageLibrary: { versions: File[] } }) =>
  [...p.assets.flatMap((a) => [a, ...(a.resources ?? [])]), ...p.documents, ...p.imageLibrary.versions].map((f) => [f.path, f.sha256] as const)
const EIGHT: string[] = spec.limits.imageKeys
const pictures = (keys: string[], grey: number) => keys.map((key, i) => ({ key, filename: key + '.png', bytes: new Uint8Array(sample.png(16, 16, grey + i)), prompt: 'sample ' + key }))
const info = (name: string) => ({ name, author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })

test('a character from its picture to a finished VRM, by every kind of request, then as a .charakit elsewhere and back', async () => {
  await using w = await workshop()
  const id = await w.make('Thử nghiệm')
  const source = sample.png(8, 12)
  await w.no('invalid_image', 'PUT', `/${id}/early/source`, new Uint8Array(Buffer.from('not a picture')))
  await w.get('PUT', `/${id}/early/source`, new Uint8Array(source), { 'X-Filename': 'source.png' })
  await w.get('PATCH', `/${id}/early`, { features: 'Mắt hai màu' })
  const change = (edit: unknown) => early.updateCharacter(w.at(id), edit)
  const work: Record<string, () => Promise<unknown>> = {
    images: () => images.registerImages(w.at(id), { images: pictures(EIGHT, 0x40), views: ['front', 'side', 'back'].map((view) => ({ view, filename: view + '.png', bytes: new Uint8Array(sample.png(16, 32, 0x30)) })) }),
    'image-fix': () => images.registerImages(w.at(id), { images: pictures(['head-front'], 0x90) }),
    models: () => change(sample.models),
    regenerate: () => change((p: unknown, f: unknown) => void sample.addCandidate(p, f, 'body')),
    materials: () => change((p: unknown, f: unknown) => sample.materials(p, f)),
    rig: () => change((p: unknown, f: unknown) => sample.rig(p, f, vrm.sampleVRM({ name: 'Mẫu', expressions: false }))),
    expressions: () => change((p: unknown, f: unknown) => sample.expressions(p, f, vrm.sampleVRM({ name: 'Mẫu' }))),
    'expressions-redo': () => change((p: unknown, f: unknown) => sample.expressions(p, f, vrm.sampleVRM({ name: 'Mẫu 2' }))),
    free: () => change((p: unknown, f: unknown) => sample.expressions(p, f, vrm.sampleVRM({ name: 'Mẫu 3' }))),
  }
  const input: Record<string, object> = { regenerate: { part: 'body' }, 'expressions-redo': { note: 'Cười rõ hơn' }, free: { skill: 'color', text: 'Đổi màu tóc' } }
  const needsWork = ['images', 'models', 'materials', 'rig', 'expressions']
  let step = 'source'
  for (const kind of Object.keys(work)) {
    const row = spec.kinds.find((k: { kind: string }) => k.kind === kind)
    if (kind === 'free') {
      // The last two steps are the user's own.
      await w.get('PATCH', `/${id}/info`, info('Thử nghiệm'))
      assert.equal((await w.get('POST', `/${id}/review`, {})).step, 'review')
      assert.equal((await w.get('POST', `/${id}/finish`, {})).finished, true)
      await w.get('PATCH', `/${id}/info`, { version: '2' })
      step = 'review'
    } else assert.equal(step, row.from)
    assert.equal((await w.get('GET', '/' + id)).step, step, kind)
    const { request, text } = await w.get('POST', '/requests', { characterId: id, kind, input: input[kind] })
    assert.deepEqual([request.from, request.to], [row.from, row.to], kind)
    assert.ok(text.includes(`begin ${w.base} ${request.id}`), 'the agent is told to come back here')
    const begun = await w.get('POST', `/requests/${request.id}/begin`, {})
    assert.deepEqual([begun.request.stage, begun.skills], ['lock', row.skills], kind)
    if (needsWork.includes(kind)) await w.no('not_ready', 'POST', `/requests/${request.id}/complete`, {})
    await work[kind]()
    await w.get('POST', `/requests/${request.id}/progress`, { step: 1, steps: 2, line: 'xong' })
    const done = await w.get('POST', `/requests/${request.id}/complete`, {})
    step = row.to ?? step
    assert.deepEqual([done, (({ at, ...last }) => last)((await w.get('GET', '/' + id)).last)], [{ ok: true, step: row.to, same: [] }, { id: request.id, kind, from: row.from, to: row.to, end: 'finished' }], 'made anew: ' + kind)
    assert.deepEqual([(await w.project(id)).app.step, await w.get('GET', '/requests/current'), await w.at(id).state('project.request.json')], [step, null, null], kind)
  }
  await w.sound()

  // Finishing kept a version, and so did the change after it; the index says the same as the characters.
  const [versions] = await w.get('GET', '/versions')
  assert.deepEqual([versions.id, versions.current, versions.versions.length], [id, 2, 2])
  const shown = await w.call('GET', `/${id}/versions/2.vrm`), finished = await w.project(id)
  assert.equal(hash(shown.bytes), hash((await w.call('GET', `/${id}/export.vrm`)).bytes))
  assert.deepEqual((await avatarIndex(w.s, P)).map((a) => [a.id, a.name, a.step, !!a.finished]), [[id, 'Thử nghiệm', 'review', true]])
  assert.equal((await w.call('GET', `/${id}/versions/2.vrm`, undefined, { 'If-None-Match': shown.headers.get('etag')! })).status, 304)

  // The .charakit: into a folder of another computer, from there into a third character here.
  const kit = (await w.call('GET', `/${id}/export.charakit`)).bytes
  const elsewhere = shelves.shelfOf(join(w.tmp, 'elsewhere'))
  const file = join(w.tmp, 'finished.charakit')
  writeFileSync(file, kit)
  const there = await characters.importCharacter(elsewhere, file)
  const again = await w.get('POST', '/import', new Uint8Array(await projects.kitBytes(elsewhere.character(there))))
  assert.notEqual(again.id, id)
  const back = await w.project(again.id)
  assert.deepEqual(listed(back).sort(), listed(finished).sort())
  for (const key of ['name', 'app', 'production', 'workflow', 'placements', 'reviewVRM', 'sourceBlend', 'expressionAuthoring', 'threeViews', 'imageLibrary']) assert.deepEqual(back[key], finished[key], key)
  for (const [path, sha] of listed(back)) assert.equal(hash((await w.call('GET', `/${again.id}/files/${path}`)).bytes), sha, path)
  const damaged = Buffer.from(kit)
  damaged[Math.floor(damaged.length / 3)] ^= 0xff
  assert.ok((await w.call('POST', '/import', new Uint8Array(damaged))).status >= 400)
  assert.equal((await w.shelf.ids()).length, 2, 'a damaged one leaves nothing behind')
  await w.sound()

  // Again from a step: what the steps after it made is undone, the kinds the kit names.
  const LEFT: Record<string, (p: any) => unknown> = { images: (p) => p.imageLibrary.versions.length, models: (p) => p.production?.candidates.head.length, materials: (p) => p.assets.some((a: { role: string }) => a.role === 'body'), rig: (p) => p.reviewVRM, expressions: (p) => p.expressionAuthoring }
  for (const from of spec.remake.from) {
    const copy = await w.get('POST', `/${id}/remake`, { from, copy: true }), p = await w.project(copy.id)
    assert.deepEqual({ step: p.app.step, finished: p.app.finished }, { step: from, finished: spec.remake.after['app.finished'] })
    const gone = Object.keys(LEFT).filter((k) => !LEFT[k](p))
    assert.deepEqual(gone, Object.keys(LEFT).filter((k) => spec.remake.undoOrder[from].includes(k)), 'from ' + from)
  }
  assert.deepEqual(await w.project(id), finished)
  const before = await w.at(id).state()
  await w.get('POST', `/${id}/remake`, { from: 'candidates' })
  assert.deepEqual(await w.at(id).state('project.prev.json'), before, 'one step back is the state before')
  await w.no('bad_request', 'POST', `/${id}/remake`, { from: 'rig' })
  await w.sound()
})

// A temporary folder of its own: other tests that run now have theirs.
const own = mkdtempDisposableSync(join(tmpdir(), 'aaa-workshop-test-'))
process.env.TMPDIR = process.env.TEMP = own.path
after(() => own[Symbol.dispose]())
const left = () => readdirSync(own.path).filter((f) => /^aaa-(kit|workshop)-/.test(f)).sort()

test('a .charakit is unpacked a piece at a time, and one that is not what it says leaves nothing', async () => {
  await using w = await workshop()
  const before = left(), MB = 1e6
  const send = (kit: Buffer) => w.call('POST', '/import', new Uint8Array(kit))
  // Two hundred thousand bytes that are two hundred million: taken, on a memory that does not see them.
  const large = [1, 2, 3, 4].map((n) => ({ data: Buffer.alloc(50 * MB, n) })), kit = kitOf(large)
  assert.ok(kit.length < MB, String(kit.length))
  let made: Awaited<ReturnType<typeof send>> | undefined
  const more = await growth(async () => (made = await send(kit)))
  assert.equal(made?.status, 201, String(made?.bytes))
  assert.ok(more < 25, `${more.toFixed(0)} MB more for files of 200`)
  assert.deepEqual([...(await w.at(made.json.id).stats(large.map((_, i) => `documents/${i}.bin`))).values()].map((f) => f.size), large.map((f) => f.data.length))
  await w.get('DELETE', '/' + made.json.id)

  // What is refused, by the code and before the memory grows.
  const small = { data: Buffer.from('a sound one') }, zeros = Buffer.alloc(100 * MB), deep = Buffer.from('[1,'.repeat(3 * MB))
  const refused: Record<string, [string, Buffer]> = {
    'says that it is small': ['invalid_kit', kitOf([small, { data: zeros, size: 10 }])],
    'says that it is larger': ['invalid_kit', kitOf([small, { data: Buffer.alloc(10), size: 1000 }])],
    'all of it is over the limit': ['invalid_kit', kitOf([small, { data: Buffer.alloc(10), size: 1024 ** 3 }])],
    'another content than project.json says': ['invalid_kit', kitOf([small, { data: Buffer.from('b'), sha256: hash('a') }])],
    'a content of two sizes': ['invalid_kit', kitOf([small, { ...small, size: 1 }])],
    'a listed file is not there': ['invalid_kit', kitOf([small], { change: (p: { documents: unknown[] }) => p.documents.push({ path: 'documents/none.bin', sha256: hash('none') }) })],
    'a project.json that is too large': ['invalid_kit', zipOf([{ name: 'project.json', data: deep, deflate: true }])],
    'no model': ['invalid_kit', kitOf([{ data: Buffer.from('no FBX') }], { change: (p: any) => p.assets.push({ role: 'head_neutral', path: 'assets/a/x.fbx', sha256: p.documents[0].sha256, resources: [], normalization: { offset: [0, 0, 0], scale: 1 } }), more: [{ name: 'assets/a/x.fbx', data: Buffer.from('no FBX') }] })],
    ...(servers && { 'one file is over the limit': ['too_large', kitOf([small, { data: zeros }])] }),
  }
  const kept = async () => (w.s instanceof LocalStore ? [] : (await w.s.files.list(`projects/${P}/avatars/files`)).map((f) => f.name)).sort()
  const files = await kept()
  for (const [what, [code, bytes]] of Object.entries(refused)) {
    let r: Awaited<ReturnType<typeof send>> | undefined
    const more = await growth(async () => (r = await send(bytes)))
    assert.equal(r?.json?.error?.code, code, what + ': ' + r?.bytes)
    assert.ok(more < 25, `${what}: ${more.toFixed(0)} MB more`)
    assert.deepEqual([await w.shelf.ids(), await kept()], [[], files], what)
  }
  // A file that the character does not name is not unpacked. One content under two names is one file.
  const { id } = await w.get('POST', '/import', new Uint8Array(kitOf([small, small], { more: [{ name: 'other.bin', data: zeros, deflate: true, size: 10 }] })))
  for (const i of [0, 1]) assert.deepEqual(await w.at(id).read(`documents/${i}.bin`), small.data)
  // Whoever sent it is gone before it is read.
  await assert.rejects(async () => {
    const file = join(w.tmp, 'gone.charakit')
    writeFileSync(file, kit)
    await characters.importCharacter(w.shelf, file, { signal: AbortSignal.abort() })
  }, (e: { code: string }) => e.code === 'cancelled')
  assert.equal((await w.shelf.ids()).length, 1)
  assert.deepEqual(left(), before, 'nothing stays in the temporary folder')
})

test('a large picture and a large motion go by way of the disk; a server opens no FBX', async () => {
  await using w = await workshop()
  const id = await w.make('A'), before = left(), rest = Buffer.alloc(1e6, 7), SIZE = 60
  // A client that holds nothing: the first million bytes, then the same ones again and again.
  const pour = (method: string, path: string, first: Buffer) =>
    new Promise<number>((ok, no) => {
      const out = request(w.base + path, { method, headers: { 'Content-Length': SIZE * rest.length } }, (res) => res.resume().once('end', () => ok(res.statusCode!)))
      void pipeline(Readable.from([first, ...Array(SIZE - 1).fill(rest)]), out).catch(no)
    })
  const video = Buffer.from(rest), motion = Buffer.from(rest)
  video.write('ftyp', 4, 'latin1')
  const json = JSON.stringify({ asset: { version: '2.0' }, extensions: { VRMC_vrm_animation: {} } }).padEnd(100)
  const head = (length: number) => [0x46546c67, 2, SIZE * rest.length, length, 0x4e4f534a].forEach((v, i) => motion.writeUInt32LE(v, i * 4))
  head(json.length)
  motion.write(json, 20)
  for (const [method, path, first] of [['PUT', `/${id}/thumbnail`, video], ['POST', '/motions?name=x', motion]] as const) {
    let status = 0
    const more = await growth(async () => (status = await pour(method, path, first)))
    assert.ok(status < 300, `${path}: ${status}`)
    assert.ok(more < SIZE / 3, `${path}: ${more.toFixed(0)} MB more for ${SIZE}`)
  }
  const whole = (first: Buffer) => hash(Buffer.concat([first, ...Array(SIZE - 1).fill(rest)]))
  assert.equal((await w.get('GET', '/' + id)).thumb.kind, 'video')
  assert.equal(hash(await w.at(id).read('thumb/custom.mp4')), whole(video))
  const [{ url }] = await w.get('GET', '/motions')
  assert.equal(hash((await w.call('GET', url.slice(studio.baseOf(P).length))).bytes), whole(motion))
  head(SIZE * rest.length - 20) // nothing but a description
  assert.equal(await pour('POST', '/motions', motion), 400)
  await w.no('bad_request', 'POST', '/motions', new Uint8Array(3))
  assert.deepEqual(left(), before)

  await w.get('PATCH', `/${id}/early`, { features: 'x' })
  for (const [method, path, body] of [['PUT', `/${id}/early/model/head`, new Uint8Array(10)], ['PATCH', `/${id}/early`, { turn: 'head' }]] as const) await w.no(servers ? 'hosted' : 'bad_stage', method, path, body)

  // A mesh that cannot be given again there stays: another source would take it away. Without one the source is free.
  const source = async (meshSource: string) => (await w.get('PATCH', `/${id}/early`, { meshSource })).candidates
  await moveStep(w.at(id), 'images')
  await source('file')
  await early.updateCharacter(w.at(id), sample.models)
  if (servers) await w.no('hosted', 'PATCH', `/${id}/early`, { meshSource: 'agent' })
  const { meshSource, candidates } = await w.get('GET', `/${id}/early`)
  assert.deepEqual([meshSource, !!candidates.head, !!candidates.body], ['file', true, true])
  if (!servers) assert.equal(await source('agent'), null)
})

test('a request goes from stage to stage as the kit has it, and no other way', async () => {
  await using w = await workshop()
  const [a, b] = [await w.make('A'), await w.make('B')]
  const NAME = { characterId: a, kind: 'image-fix' }
  let id = ''
  const act: Record<string, () => Promise<unknown>> = {
    preview: async () => assert.equal((await w.get('POST', '/requests', { ...NAME, preview: true })).request.stage, 'preview'),
    create: async () => (id = (await w.get('POST', '/requests', NAME)).request.id),
    begin: () => w.get('POST', `/requests/${id}/begin`, {}),
    progress: () => w.get('POST', `/requests/${id}/progress`, { step: 2, steps: 5, line: 'x' }),
    complete: () => w.get('POST', `/requests/${id}/complete`, {}),
    fail: () => w.get('POST', `/requests/${id}/fail`, { reason: 'no Tripo' }),
    cancel: () => w.get('POST', `/requests/${id}/cancel`, {}),
    dismiss: () => w.get('POST', `/requests/${id}/dismiss`, {}),
    forget: async () => (await w.get('DELETE', '/' + a), await w.get('POST', `/${a}/restore`, {})),
  }
  const TO: Record<string, string[]> = { copied: ['create'], lock: ['create', 'begin'], run: ['create', 'begin', 'progress'], failed: ['create', 'begin', 'fail'] }
  const stage = async () => (await w.get('GET', '/requests/current'))?.stage ?? null
  for (const t of spec.lifecycle.transitions)
    for (const from of t.from) {
      if (await stage()) await act.cancel()
      // The character of a request that runs cannot be thrown away from the screen: that is the rule "locked".
      if (t.action === 'forget' && spec.lifecycle.running.includes(from)) continue
      for (const step of TO[from] ?? []) await act[step]()
      const ended = (await w.shelf.paper('request.json')) ? (await w.ended()).length : 0
      await act[t.action]()
      const what = `${t.action} from ${from}`
      if (spec.lifecycle.ended.includes(t.to)) assert.deepEqual([await stage(), (await w.ended())[0]], [null, t.to], what)
      else assert.equal(await stage(), t.to === 'same' || t.to === 'preview' ? from : t.to, what)
      if (t.action === 'create' && from) assert.deepEqual([(await w.ended()).length, (await w.ended())[0]], [Math.min(ended + 1, spec.lifecycle.endedKept), from === 'failed' ? 'dismissed' : 'cancelled'], what)
    }

  // What is refused, with the kit's codes.
  if (await stage()) await act.cancel()
  await w.no('not_found', 'POST', '/requests/r_0000000000/progress', {})
  await w.no('cancelled', 'POST', `/requests/${id}/progress`, {})
  for (const step of TO.failed) await act[step]()
  for (const what of ['begin', 'progress', 'complete']) await w.no('bad_stage', 'POST', `/requests/${id}/${what}`, {})
  await act.create()
  await w.no('bad_stage', 'POST', `/requests/${id}/dismiss`, {})
  await act.complete()
  await w.no('request_done', 'POST', `/requests/${id}/progress`, {})

  // While the agent works: this character is closed to the screen, the others are not; stopping puts it back.
  await act.create()
  await act.begin()
  for (const [method, path, body] of [['PATCH', '', { name: 'x' }], ['PATCH', '/early', { features: 'x' }], ['DELETE', '', undefined], ['POST', '/remake', { from: 'source' }]] as const) await w.no('locked', method, `/${a}${path}`, body)
  await w.get('PATCH', '/' + b, { name: 'B2' })
  await w.no('request_busy', 'POST', '/requests', { characterId: b, kind: 'images' })
  await w.get('PUT', `/requests/${id}/attachment`, new Uint8Array(sample.png()))
  const [seen] = (await w.get('POST', `/requests/${id}/begin`, {})).attachments
  assert.equal(seen, servers ? `${studio.baseOf(P)}/${a}/files/work/requests/${id}/screen.png` : join(w.at(a).folder, 'work/requests', id, 'screen.png').replaceAll('\\', '/'))
  await early.updateCharacter(w.at(a), (p: { name: string }) => void (p.name = 'by the agent'))
  await act.cancel()
  assert.equal((await w.project(a)).name, 'A')
  assert.equal(JSON.parse(String(await w.at(a).state('project.prev.json'))).name, 'by the agent')
  await w.sound()
})

test('a request that ended keeps its kind and its true end, and what came back as it was', async () => {
  await using w = await workshop()
  const id = await w.make('A'), KINDS: string[] = spec.kinds.map((k: { kind: string }) => k.kind)
  // Finished, so that every kind may be asked for and may be completed without any work.
  await images.registerImages(w.at(id), { images: pictures(EIGHT, 0x40), views: ['front', 'side', 'back'].map((view) => ({ view, filename: view + '.png', bytes: new Uint8Array(sample.png(16, 32, 0x30)) })) })
  await early.updateCharacter(w.at(id), (p: any, f: unknown) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, vrm.sampleVRM({ name: 'A', expressions: false }))
    sample.expressions(p, f, vrm.sampleVRM({ name: 'A' }))
  })
  const mark = (n: number, key: string, type = 'pin') => ({ id: 'n' + n, key, type, color: '#e5484d', points: type === 'whole' ? [] : [[10, 10]], note: 'x' })
  const two = { marks: { seq: 2, items: [mark(1, 'head-front'), mark(2, 'body-back', 'whole')] } }
  await w.get('PATCH', `/${id}/early`, two)
  const ask = async (kind: string, input?: object) => (await w.get('POST', '/requests', { characterId: id, kind, input })).request.id as string
  const act = (r: string, what: string) => w.get('POST', `/requests/${r}/${what}`, {})
  const kept = async () => JSON.parse(await w.shelf.paper('request.json'))
  /** Half an hour goes by without a word from the agent. */
  const late = async () => {
    const s = await kept(), then = new Date(Date.now() - REQUEST_LIMIT_MS - 60000).toISOString()
    await w.shelf.keepPaper('request.json', JSON.stringify({ ...s, current: { ...s.current, seenAt: then, updatedAt: then } }))
  }
  const ENDS: Record<string, [string, (r: string) => Promise<unknown>]> = {
    finished: ['completed', async (r) => (await act(r, 'begin'), await act(r, 'complete'))],
    stopped: ['cancelled', async (r) => (await act(r, 'begin'), await act(r, 'progress'), await act(r, 'cancel'))],
    withdrawn: ['cancelled', (r) => act(r, 'cancel')],
    failed: ['dismissed', async (r) => (await act(r, 'begin'), await act(r, 'fail'), await act(r, 'dismiss'))],
    expired: ['expired', async (r) => (await act(r, 'begin'), await late(), await act(r, 'close'))],
  }
  const SAME: Record<string, string[]> = { 'image-fix': ['head-front', 'body-back'], regenerate: ['head'], 'expressions-redo': ['expressions'], free: ['character'] }
  let cases = 0
  for (const kind of KINDS)
    for (const [end, [reason, make]] of Object.entries(ENDS)) {
      const r = await ask(kind), { from, to } = spec.kinds.find((k: { kind: string }) => k.kind === kind)
      await make(r)
      const what = { id: r, kind, from, to, end, ...(end === 'finished' && SAME[kind] ? { same: SAME[kind] } : {}) }
      const { at, ...last } = (await w.get('GET', '')).find((c: { id: string }) => c.id === id).last
      assert.deepEqual([last, (await kept()).ended[0]], [what, { ...what, characterId: id, reason, at }], `${kind}, ${end}`)
      cases++
    }
  assert.equal(cases, 45)

  // Two pictures are marked and one comes back the same: that one is named, by its key, and nothing is refused.
  let r = await ask('image-fix')
  await act(r, 'begin')
  await images.registerImages(w.at(id), { images: [...pictures(['head-front'], 0x40), ...pictures(['body-back'], 0x99)] })
  assert.deepEqual(await act(r, 'complete'), { ok: true, step: 'images', same: ['head-front'] })
  // A mesh, the expressions and a free request: the same bytes, then others.
  const change = (edit: unknown) => early.updateCharacter(w.at(id), edit)
  const again = (name: string) => change((p: unknown, f: unknown) => sample.expressions(p, f, vrm.sampleVRM({ name })))
  for (const [kind, input, name, work] of [
    ['expressions-redo', { note: 'x' }, 'expressions', () => again('B')],
    ['free', { text: 'x' }, 'character', () => again('C')],
    ['regenerate', { part: 'body' }, 'body', () => change((p: unknown, f: unknown) => selectCandidate(p, 'body', sample.addCandidate(p, f, 'body')))],
  ] as const)
    for (const works of [false, true]) {
      r = await ask(kind, input)
      await act(r, 'begin')
      if (works) await work()
      assert.deepEqual((await act(r, 'complete')).same, works ? [] : [name], `${kind}, ${works}`)
    }

  // Nothing is claimed without a state to compare with: complete before begin, or one that cannot be read.
  await w.get('PATCH', `/${id}/early`, two)
  r = await ask('image-fix')
  assert.deepEqual((await act(r, 'complete')).same, [])
  await w.get('PATCH', `/${id}/early`, two)
  r = await ask('image-fix')
  await act(r, 'begin')
  await w.at(id).keepState('project.request.json', Buffer.from('{'))
  assert.deepEqual((await act(r, 'complete')).same, [])

  // A new request in the place of one that waited, or failed; a character that goes to the bin takes its own along.
  const ends = async () => (await kept()).ended.slice(0, 2).map((e: { id: string; end: string }) => [e.id, e.end])
  const waited = await ask('images'), failed = await ask('images')
  await act(failed, 'fail')
  r = await ask('images')
  assert.deepEqual(await ends(), [[failed, 'failed'], [waited, 'withdrawn']])
  await w.get('DELETE', '/' + id)
  assert.deepEqual((await ends())[0], [r, 'withdrawn'])
  // One that ended before a Studio kept these words answers a late report as ever, and is not told as the last.
  const b = await w.make('B')
  await w.shelf.keepPaper('request.json', JSON.stringify({ version: 1, current: null, ended: [{ id: 'r_0123456789', characterId: b, reason: 'cancelled', at: new Date().toISOString() }] }))
  assert.equal((await w.get('GET', '/' + b)).last, null)
  await w.no('cancelled', 'POST', '/requests/r_0123456789/progress', {})
})

test('a save is whole or not at all, and only over the state its writer read', async () => {
  await using w = await workshop()
  const id = await w.make('A'), c = w.at(id), code = (code: string) => (e: { code: string }) => e.code === code
  let { project: p, stamp } = await projects.readProject(c)
  assert.equal(stamp, hash(await c.state()))
  for (const name of ['assets/junk.bin', 'images/old.png', 'documents/sub/old.txt', 'thumb/keep.png', 'work/keep.txt']) await c.write(name, Buffer.from('x'))
  await assert.rejects(projects.saveProject(c, p, null, {}), code('conflict'))
  await assert.rejects(projects.saveProject(c, p, null, { expected: '0'.repeat(64) }), code('conflict'))
  const saved = await projects.saveProject(c, p, null, { expected: stamp })
  assert.deepEqual(saved.removed.sort(), ['assets/junk.bin', 'documents/sub/old.txt', 'images/old.png'])
  assert.deepEqual([(await c.list('thumb')).length, (await c.list('work')).length], [1, 1])
  assert.deepEqual([saved.project.revision, saved.stamp], [p.revision + 1, hash(await c.state())])
  await assert.rejects(projects.saveProject(c, p, null, { expected: stamp }), code('conflict'))

  ;({ project: p, stamp } = await projects.readProject(c))
  const note = Buffer.from('ghi chú'), entry = { path: 'documents/note.txt', sha256: '0'.repeat(64) }
  p.documents.push(entry)
  await assert.rejects(projects.saveProject(c, p, null, { expected: stamp }), code('missing_file'))
  const files = c.files().set(entry.path, note)
  await assert.rejects(projects.saveProject(c, p, files, { expected: stamp }), code('broken_file'))
  assert.deepEqual([await files.has(entry.path), (await c.stats([entry.path])).size, (await projects.readProject(c)).stamp], [true, 0, stamp])
  entry.sha256 = hash(note)
  await projects.saveProject(c, p, files, { expected: stamp })
  assert.deepEqual(Buffer.from(await c.files().get(entry.path)), note)
  // One the project does not name any more stays for the generation before, then goes.
  for (const kept of [1, 0]) {
    const now = await projects.readProject(c)
    now.project.documents = []
    await projects.saveProject(c, now.project, null, { expected: now.stamp })
    assert.equal((await c.stats([entry.path])).size, kept)
  }
  await w.sound()
})

test('the list, copies, the bin, thumbnails, parts of a file, marks, motions and settings', async () => {
  await using w = await workshop()
  assert.deepEqual([await w.get('GET', ''), await w.get('GET', '/requests/current'), await w.get('GET', '/motions')], [[], null, []])
  assert.deepEqual([(await w.get('GET', '/settings')).language, (await w.get('PATCH', '/settings', { language: 'ko' })).language], ['en', 'ko'])
  await w.get('PATCH', '/settings', { agent: 'claude' })
  const settings = await w.get('GET', '/settings')
  assert.deepEqual([settings.language, settings.agent, settings.dataDir], ['ko', 'claude', w.shelf.dir ?? null])
  await w.no('invalid_setting', 'PATCH', '/settings', { language: 'xx' })
  if (servers) await w.no('not_found', 'POST', '/settings/open-folder', {})
  const id = await w.make('Một'), source = sample.png(64, 64, 0x33)
  await w.get('PUT', `/${id}/early/source`, new Uint8Array(source), { 'X-Filename': 'source.png' })
  const [item] = await w.get('GET', '')
  assert.deepEqual([item.name, item.thumb.kind], ['Một', 'image'])
  const url = item.thumb.url.slice(studio.baseOf(P).length)
  for (const [range, from, to] of [['bytes=10-19', 10, 20], ['bytes=-7', source.length - 7, source.length], ['bytes=100-', 100, source.length]] as const) {
    const part = await w.call('GET', url, undefined, { Range: range })
    assert.deepEqual([part.status, part.bytes], [206, source.subarray(from, to)], range)
  }
  assert.deepEqual((await w.call('GET', url)).bytes, source)
  for (const path of ['../' + id + '/project.json', '..%2f..%2frequest.json', 'assets/none.png']) assert.ok((await w.call('GET', `/${id}/files/${path}`)).status >= 400, path)

  // Thumbnails: the one a person chose wins, and a new one takes the place of the old.
  await w.get('PUT', `/${id}/thumbnail?kind=snapshot`, new Uint8Array(sample.png(4, 4, 1)))
  assert.equal((await w.get('GET', '/' + id)).thumb.kind, 'snapshot')
  await w.get('PUT', `/${id}/thumbnail`, new Uint8Array(sample.png(4, 4, 2)))
  await w.get('PUT', `/${id}/thumbnail`, new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)])))
  assert.deepEqual((await w.at(id).list('thumb')).map((f: { name: string }) => f.name).sort(), ['thumb/custom.jpg', 'thumb/snapshot.png'])

  // The picture with the user's marks: there for the agent while there are marks.
  await images.registerImages(w.at(id), { images: pictures(EIGHT, 0x40) })
  await w.get('PUT', `/${id}/early/overlay/head-front`, new Uint8Array(sample.png(16, 16, 9)))
  assert.equal((await w.at(id).list('work/marks')).length, 1)
  await w.get('PUT', `/${id}/early/overlay/head-front`, new Uint8Array())
  assert.equal((await w.at(id).list('work/marks')).length, 0)

  // Motions belong to the project.
  const json = JSON.stringify({ asset: { version: '2.0' }, extensions: { VRMC_vrm_animation: { specVersion: '1.0' } } }), head = Buffer.alloc(20)
  const length = Math.ceil(json.length / 4) * 4
  ;[0x46546c67, 2, 20 + length, length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  const motion = Buffer.concat([head, Buffer.from(json.padEnd(length))])
  for (const name of ['Đi bộ.vrma', 'Chạy']) await w.get('POST', '/motions?name=' + encodeURIComponent(name), new Uint8Array(motion))
  const moves = await w.get('GET', '/motions')
  assert.deepEqual(moves.map((m: { name: string }) => m.name), ['Đi bộ', 'Chạy'])
  assert.deepEqual((await w.call('GET', moves[0].url.slice(studio.baseOf(P).length))).bytes, motion)
  assert.equal((await w.call('GET', '/motions/m_0000000000.vrma')).status, 404)

  // A copy has the state and the thumbnail, no work files; each of the two goes its own way.
  await w.at(id).write('work/x.txt', Buffer.from('x'))
  const copy = await w.get('POST', `/${id}/duplicate`, {})
  assert.deepEqual([(await w.at(copy.id).list('thumb')).length, (await w.at(copy.id).list('work')).length], [2, 0])
  assert.deepEqual(listed(await w.project(copy.id)).sort(), listed(await w.project(id)).sort())
  await w.get('PATCH', '/' + copy.id, { name: 'Hai' })
  assert.deepEqual((await w.get('GET', '')).map((c: { name: string }) => c.name).sort(), ['Hai', 'Một'])

  // The bin: out of the list and the index with every address of it, and back whole.
  const whole = await w.at(id).state()
  await w.get('DELETE', '/' + id)
  assert.deepEqual((await w.get('GET', '')).map((c: { id: string }) => c.id), [copy.id])
  for (const path of ['', '/early', url.slice(id.length + 1), '/export.charakit']) assert.equal((await w.call('GET', `/${id}${path}`)).status, 404, path)
  assert.equal((await w.call('DELETE', '/' + id)).status, 404)
  assert.equal((await w.call('POST', `/${copy.id}/restore`, {})).status, 404)
  await w.sound()
  await w.get('POST', `/${id}/restore`, {})
  assert.deepEqual([await w.at(id).state(), (await w.call('GET', url)).bytes], [whole, source])
  assert.deepEqual((await avatarIndex(w.s, P)).map((a) => a.name).sort(), ['Hai', 'Một'])
  await w.sound()
})

test('many at once: every small save is kept, one request runs, and the index says what is there', async () => {
  await using w = await workshop()
  const [a, b] = [await w.make('A'), await w.make('B')]
  await early.updateCharacter(w.at(a), (p: any, f: unknown) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, vrm.sampleVRM({ name: 'A' }))
    p.app = { ...p.app, step: 'rig' }
  })
  const fields = { ...info('Tên'), version: '9', contact: 'nobody' }
  await Promise.all([...Object.entries(fields).map(([k, v]) => w.get('PATCH', `/${a}/info`, { [k]: v })), ...Array.from({ length: 6 }, (_, i) => w.get('PATCH', '/' + b, { name: 'B' + i }))])
  const { info: kept } = await w.get('GET', '/' + a)
  for (const [k, v] of Object.entries(fields)) assert.equal(kept[k], v, k)
  const begun = await Promise.all([a, b, a, b].map(async (characterId) => {
    const made = await w.call('POST', '/requests', { characterId, kind: 'image-fix' })
    return made.status === 201 ? (await w.call('POST', `/requests/${made.json.request.id}/begin`, {})).status : made.status
  }))
  assert.equal(begun.filter((s) => s === 200).length, 1, String(begun))
  const now = await w.get('GET', '/requests/current')
  assert.deepEqual([now.stage, (await Promise.all([a, b].map(async (id) => ((await w.at(id).state('project.request.json')) ? id : '')))).filter(Boolean)], ['lock', [now.characterId]])
  const rows = await avatarIndex(w.s, P)
  assert.deepEqual(rows.map((r) => r.name).sort(), (await w.get('GET', '')).map((c: { name: string }) => c.name).sort())
  await w.sound()
})
