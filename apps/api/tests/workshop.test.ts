// The character workshop on both kinds of store: a folder for each character on this computer, rows and a bucket on the
// server (avatar/store/folders.mjs, rows.mjs). Its routes are asked as the screen and an agent ask them, and the answers are
// the same: what the kit's workflow says (tests/fixtures/avatar-workflow.json), and a .charakit goes from one kind to the
// other and back with every byte. The agent's own work is tests/lib/avatar-sample.mjs; Tripo and Blender are not needed.
import '../../../tests/lib/tmp.mjs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { hash, type Store } from '../db.ts'
import { LocalStore } from '../local.ts'
import { avatarIndex } from '../avatars.ts'
import { growth, localOnly, open, servers } from './kept.ts'

const root = join(import.meta.dirname, '../../..')
const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, shelves, { RowShelf }, projects, characters, early, images, sample, vrm, { kitOf, zipOf }, { moveStep, RequestStore }] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/rows.mjs', 'apps/api/avatar/store/project-folder.mjs', 'apps/api/avatar/store/characters.mjs', 'pipelines/avatar/early-store.mjs', 'pipelines/avatar/register-images.mjs', 'tests/lib/avatar-sample.mjs', 'packages/avatar/sample-vrm.mjs', 'tests/lib/kit-zip.mjs', 'apps/api/avatar/requests/store.mjs'].map(load),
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
    studio.serveAvatars(req, res, { project: P, rest, search, callback: studio.callbackFor(req, P), index, root: shelf, member: req.headers['x-test-member'] ? true : undefined }).catch((e: Error) => (console.error(e), res.destroy()))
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
/** A VRM animation with nothing in it but a name. */
function vrma(name: string, more = {}) {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: name }, ...more, extensions: { VRMC_vrm_animation: { specVersion: '1.0' } } }))
  const length = Math.ceil(json.length / 4) * 4, head = Buffer.alloc(20)
  ;[0x46546c67, 2, 20 + length, length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, Buffer.alloc(length - json.length, ' ')])
}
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
  const input: Record<string, object> = { regenerate: { part: 'body', note: 'Vai hẹp hơn', attach: true }, 'expressions-redo': { note: 'Cười rõ hơn', attach: true }, free: { skill: 'color', text: 'Đổi màu tóc' } }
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
    const before = hash(await w.at(id).state())
    const { request, text } = await w.get('POST', '/requests', { characterId: id, kind, input: input[kind] })
    assert.deepEqual([request.from, request.to], [row.from, row.to], kind)
    assert.ok(text.includes(`begin ${w.base} ${request.id}`), 'the agent is told to come back here')
    const begun = await w.get('POST', `/requests/${request.id}/begin`, {})
    assert.deepEqual([begun.request.stage, begun.skills], ['lock', row.skills], kind)
    if (needsWork.includes(kind)) await w.no('not_ready', 'POST', `/requests/${request.id}/complete`, {})
    await work[kind]()
    await w.get('POST', `/requests/${request.id}/progress`, { step: 1, steps: 2, line: 'xong' })
    await w.get('POST', `/requests/${request.id}/complete`, {})
    step = row.to ?? step
    assert.deepEqual([(await w.project(id)).app.step, await w.get('GET', '/requests/current')], [step, null], kind)
    // HU10: the job is taken back and its result comes again, every file with it.
    const after = hash(await w.at(id).state()), back = { job: request.id }
    await w.get('POST', `/${id}/take-back`, { ...back, to: 'before' })
    assert.equal(hash(await w.at(id).state()), before, kind)
    await w.sound()
    await w.get('POST', `/${id}/take-back`, { ...back, to: 'after' })
    assert.equal(hash(await w.at(id).state()), after, kind)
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

test('local Wizard decisions belong to one character, one revision and one comparison', async () => {
  await using w = await workshop()
  const id = await w.make('Wizard'), url = '/' + id + '/wizard'
  if (!(w.s instanceof LocalStore)) {
    await w.no('hosted', 'GET', url)
    return
  }
  const get = () => w.get('GET', url)
  const post = (body: unknown) => w.get('POST', url, body)
  const doIt = async (action: string, args = {}) => post({ action, revision: (await get()).revision, ...args })
  assert.deepEqual(await get(), { character: id, exists: false, active: false })
  await post({ action: 'start' })
  await w.no('conflict', 'POST', url, { action: 'start' })
  await w.no('bad_request', 'POST', url, { action: 'approve', node: 'not-a-node' })
  await w.no('invalid_image', 'PUT', url + '/pictures', Buffer.from('bad'))
  const bytes = sample.png(32, 32)
  const { picture } = await w.get('PUT', url + '/pictures', bytes)
  assert.equal(hash(bytes), picture)
  const other = await w.make('Another')
  await w.get('POST', '/' + other + '/wizard', { action: 'start' })
  await w.no('missing_file', 'GET', '/' + other + '/wizard/pictures/' + picture)
  const pending = (await get()).revision
  await doIt('reference', { picture, note: 'Only this computer' })
  await w.no('conflict', 'POST', url, { action: 'leave', revision: pending })
  const old = (await get()).revision
  await w.get('PUT', '/' + id + '/early/source', sample.png(64, 64))
  await w.no('conflict', 'POST', url, { action: 'submit', revision: old, node: 'ideation' })
  await doIt('submit', { node: 'ideation' })
  const view = await get(), { comparison } = view.nodes.ideation
  assert.equal(view.nodes.ideation.status, 'review')
  const approve = { action: 'approve', revision: view.revision, node: 'ideation', comparison: comparison.id }
  const answers = await Promise.all([w.call('POST', url, approve), w.call('POST', url, approve)])
  assert.deepEqual(answers.map(r => r.status).sort(), [200, 409])
  assert.equal((await get()).nodes.preview.status, 'ready')
  await doIt('reference', { picture, note: 'Keep the outline' })
  assert.equal((await get()).nodes.ideation.status, 'stale')
  await doIt('reference', { picture, note: 'Only this computer' })
  assert.equal((await get()).nodes.ideation.status, 'approved')
  await doIt('pause')
  await w.no('bad_stage', 'POST', url, { action: 'queue', revision: (await get()).revision, node: 'hair' })
  await doIt('resume')
  await doIt('feedback', { node: 'hair', picture, note: 'A red ribbon' })
  await doIt('queue', { node: 'hair' })
  const kit = (await w.call('GET', '/' + id + '/export.charakit')).bytes
  assert.ok(!kit.includes('A red ribbon') && !kit.includes('Only this computer'))
  const copy = await w.get('POST', '/' + id + '/duplicate', {})
  assert.equal((await w.get('GET', '/' + copy.id + '/wizard')).exists, false)
  await w.get('DELETE', '/' + id)
  await w.no('not_found', 'GET', url + '/pictures/' + picture)
  await w.get('POST', '/' + id + '/restore', {})
  const restored = await get()
  assert.equal(restored.nodes.hair.feedback[0].note, 'A red ribbon')
  assert.equal(restored.queue[0].node, 'hair')
  assert.deepEqual((await w.call('GET', url + '/pictures/' + picture)).bytes, bytes)
  await doIt('leave')
  assert.equal((await get()).active, false)
  await doIt('resume')
  assert.ok((await get()).nodes.ideation.approved)
  await w.get('PATCH', '/' + id + '/early', { features: 'Now with a hat' })
  assert.equal((await get()).nodes.ideation.status, 'stale')
  await doIt('submit', { node: 'ideation' })
  await w.no('conflict', 'POST', url, { ...approve, revision: (await get()).revision })
  assert.ok(!(await get()).nodes.ideation.approved)
})

test('Wizard requests use one ticket across characters, and publish only a successful, current job', async () => {
  await using w = await workshop()
  if (!(w.s instanceof LocalStore)) return
  const id = await w.make('Workshop'), other = await w.make('Busy')
  const url = '/' + id + '/wizard'
  const get = () => w.get('GET', url)
  const post = (path: string, args = {}) => w.get('POST', path, args)
  const doIt = async (action: string, args = {}) => post(url, { action, revision: (await get()).revision, ...args })
  const job = async (kind = 'images', node = 'preview', confirm = false) => ({ characterId: id, kind, input: { wizard: { node, confirm, revision: (await get()).revision } } })
  await post(url, { action: 'start' })
  await w.get('PUT', '/' + id + '/early/source', sample.png(64, 64))
  await doIt('leave')
  const direct = await post('/requests', { characterId: id, kind: 'images' })
  await w.no('locked', 'POST', url, { action: 'resume', revision: (await get()).revision })
  assert.equal((await get()).active, false)
  await post('/requests/' + direct.request.id + '/cancel')
  await doIt('resume')
  await w.no('conflict', 'POST', '/requests', { characterId: id, kind: 'images' })
  await w.no('not_ready', 'POST', '/requests', await job())
  await w.no('not_ready', 'POST', '/' + id + '/finish', {})
  const marked = sample.png(22, 23)
  const { picture } = await w.get('PUT', url + '/pictures', marked)
  await doIt('reference', { picture, note: 'View from the side' })
  await doIt('submit', { node: 'ideation' })
  await doIt('approve', { node: 'ideation', comparison: (await get()).nodes.ideation.comparison.id })
  await doIt('queue', { node: 'preview' })
  const old = await job()
  const first = await post('/requests', { ...old, preview: true })
  assert.ok(first.text.includes('Wizard · preview') && first.text.includes('View from the side'))
  assert.equal(await w.get('GET', '/requests/current'), null)
  await doIt('feedback', { node: 'preview', note: 'Both ears' })
  await w.no('conflict', 'POST', '/requests', { ...old, id: first.request.id })
  const before = await w.at(id).state()
  for (const end of ['withdraw', 'cancel', 'fail', 'close', 'complete']) {
    const input = await job()
    const draft = await post('/requests', { ...input, preview: true })
    const { request } = await post('/requests', { ...input, id: draft.request.id, text: draft.text })
    assert.equal(request.id, draft.request.id)
    const route = '/requests/' + request.id
    await w.get('PUT', route + '/attachment', sample.png(100, 90))
    assert.equal(await w.at(id).read('work/requests/' + request.id + '/screen.png'), null)
    await w.no('request_busy', 'POST', '/requests', { characterId: other, kind: 'images' })
    await w.no('bad_stage', 'POST', route + '/progress', {})
    await w.no('bad_stage', 'POST', route + '/complete', {})
    await w.no('not_found', 'POST', '/requests/' + id + '/begin', {})
    await doIt('pause')
    await w.no('bad_stage', 'POST', route + '/begin', {})
    await doIt('resume')
    if (end === 'withdraw') {
      await post(route + '/cancel')
      await w.no('cancelled', 'POST', route + '/begin', {})
      continue
    }
    const pending = await w.shelf.paper('request.json')
    // An interrupted first begin must be retryable with the owner's original screenshot.
    if (end === 'cancel') {
      const interrupted = new RequestStore(w.shelf)
      interrupted.save = async () => { throw new Error('could not write request.json') }
      await assert.rejects(interrupted.begin(request.id), /could not write request.json/)
      assert.equal((await w.get('GET', '/requests/current')).stage, 'copied')
    }
    if (end === 'fail') {
      // A restart during copying leaves a partial folder next to the incoming files.
      const { jobFolder } = await load('apps/api/avatar/wizard/staging.mjs')
      await jobFolder(w.at(id), request).write('work/requests/' + request.id + '/unfinished.png', marked)
    }
    const { character, attachments } = await post(route + '/begin')
    assert.equal(attachments.length, 2, 'the reference and the original screenshot, without unfinished work')
    assert.notEqual(character.folder, w.at(id).folder)
    assert.ok(character.folder.endsWith('/' + request.id + '/' + id))
    assert.deepEqual(readFileSync(attachments[0]), marked)
    assert.deepEqual(readFileSync(attachments[1]), sample.png(100, 90))
    if (end === 'complete') {
      const { heldInFolder } = await import('../move.ts')
      const held = await heldInFolder(w.s)
      assert.ok(!JSON.stringify([...held.rows]).includes('View from the side'))
      assert.ok(!JSON.stringify([...held.rows]).includes('screen.png'))
      assert.ok(!JSON.stringify([...held.rows]).includes('/wizard/'))
      assert.ok(![...held.files.keys()].some(name => name.endsWith(picture)))
    }
    await images.registerImages(character.folder, { images: pictures(EIGHT, 50) })
    if (end === 'complete') {
      // Another server read the ticket before begin and then waited on the character lock.
      const late = new RequestStore(w.shelf)
      late.load = async () => { delete late.load; return JSON.parse(pending) }
      await assert.rejects(late.begin(request.id), { code: 'conflict' })
    }
    assert.equal((await post(route + '/begin')).resumed, true)
    await post(route + '/progress', { step: 1, line: 'Proof' })
    assert.deepEqual(await w.at(id).state(), before)
    if (end === 'close') {
      const paper = JSON.parse(await w.shelf.paper('request.json'))
      paper.current.seenAt = new Date(Date.now() - 31 * 60 * 1000).toISOString()
      await w.shelf.keepPaper('request.json', JSON.stringify(paper))
      assert.equal((await get()).nodes.preview.status, 'overdue')
    }
    await post(route + '/' + end)
    assert.throws(() => readFileSync(character.project), { code: 'ENOENT' })
    if (end === 'complete') {
      assert.equal((await get()).images, 8)
      assert.equal((await get()).queue.length, 0)
      await post('/' + id + '/take-back', { job: request.id, to: 'before' })
      assert.deepEqual(await w.at(id).state(), before)
      await post('/' + id + '/take-back', { job: request.id, to: 'after' })
    } else {
      if (end === 'fail') {
        assert.equal((await get()).nodes.preview.status, 'error')
        await post(route + '/dismiss')
      }
      await w.no(end === 'fail' ? 'request_done' : 'cancelled', 'POST', route + '/complete', {})
      assert.deepEqual(await w.at(id).state(), before)
      assert.equal((await get()).queue[0].node, 'preview')
    }
  }
  await w.no('not_ready', 'POST', '/requests', await job('models', 'hair', true))
  await doIt('submit', { node: 'preview' })
  await doIt('approve', { node: 'preview', comparison: (await get()).nodes.preview.comparison.id })
  await w.no('not_ready', 'POST', '/requests', await job('models', 'hair'))
  const { text } = await post('/requests', { ...await job('models', 'hair', true), preview: true })
  assert.ok(text.includes('Shared mesh with head') && text.includes('Tripo may use credits'))
  await w.sound()
})

test('Wizard preview requires changed pixels, keeps the rejected sheet and treats guides separately', async () => {
  await using w = await workshop()
  if (!(w.s instanceof LocalStore)) return
  const id = await w.make('Eight angles'), url = '/' + id + '/wizard'
  const get = () => w.get('GET', url)
  const doIt = async (action: string, args = {}) => w.get('POST', url, { action, revision: (await get()).revision, ...args })
  const slot = async (slot: string, bytes: Buffer) => ({ slot, ...await w.get('PUT', url + '/pictures', bytes) })
  const put = async (slots: unknown[]) => doIt('images', { slots })
  await doIt('start')
  await w.get('PUT', '/' + id + '/early/source', sample.png(32, 64))
  const all = await Promise.all(EIGHT.map(key => slot(key, sample.png(32, 32, 20))))
  await w.no('not_ready', 'POST', url, { action: 'images', revision: (await get()).revision, slots: all })
  await doIt('submit', { node: 'ideation' })
  await doIt('approve', { node: 'ideation', comparison: (await get()).nodes.ideation.comparison.id })
  await w.no('bad_request', 'POST', url, { action: 'images', revision: (await get()).revision, slots: [all[0], all[0]] })
  await put(all.slice(0, 7))
  assert.equal((await get()).step, 'images')
  assert.equal((await get()).images, 7)
  await w.no('not_ready', 'POST', url, { action: 'submit', revision: (await get()).revision, node: 'preview' })
  await put(all.slice(7))
  await doIt('submit', { node: 'preview' })
  const comparison = (await get()).nodes.preview.comparison.id
  await doIt('reject', { node: 'preview', comparison, note: 'Ear' })
  const metadata = await load('packages/avatar/image-metadata.mjs')
  const renamed = metadata.withImagePrompt(new Uint8Array(sample.png(32, 32, 20)), 'The other prompt')
  await put([await slot('head-right', Buffer.from(renamed))])
  await w.no('not_ready', 'POST', url, { action: 'submit', revision: (await get()).revision, node: 'preview' })
  await put([await slot('head-right', sample.png(32, 32, 30))])
  await doIt('submit', { node: 'preview' })
  const next = (await get()).nodes.preview
  assert.deepEqual(next.comparison.changes, ['head-right'])
  assert.equal(next.previous.id, comparison)
  await w.no('conflict', 'POST', url, { action: 'approve', revision: (await get()).revision, node: 'preview', comparison })
  await doIt('approve', { node: 'preview', comparison: next.comparison.id })
  await put(await Promise.all(['front', 'side', 'back'].map(view => slot('guide-' + view, sample.png(32, 80)))))
  const last = await get()
  assert.equal(last.guides, 3)
  assert.equal(last.nodes.preview.approved, true)
  assert.equal(last.nodes.hair.bind, 'head')
  await w.sound()
})

test('Wizard keeps the approved body and clothes through a head rebuild, and only the owner finishes a reviewed result', async () => {
  await using w = await workshop()
  if (!(w.s instanceof LocalStore)) return
  const id = await w.make('Review'), url = '/' + id + '/wizard'
  const get = () => w.get('GET', url)
  const post = (path: string, args = {}) => w.get('POST', path, args)
  const doIt = async (action: string, args = {}) => post(url, { action, revision: (await get()).revision, ...args })
  const slot = async (slot: string, bytes: Buffer) => ({ slot, ...await w.get('PUT', url + '/pictures', bytes) })
  const { picture } = await (async () => {
    await doIt('start')
    await w.get('PUT', '/' + id + '/early/source', sample.png(32, 64))
    return slot('comparison', sample.png(64, 72))
  })()
  const accept = async (node: string) => {
    const first = await get()
    assert.ok(first.nodes[node].submit, node + ' cannot be submitted at ' + first.step + ' (' + first.nodes[node].status + ')')
    await doIt('submit', { node, picture, view: 'right' })
    const graph = await get(), comparison = graph.nodes[node].comparison.id
    if (node === 'fitting' || node === 'result') {
      await w.no('not_ready', 'POST', url, { action: 'approve', node, comparison, revision: graph.revision })
    }
    await doIt('approve', { node, comparison, checks: true })
    assert.equal((await get()).nodes[node].approved, true)
    return comparison
  }
  const work = async (kind: string, node: string, edit: (p: any, f: any) => void, input = {}) => {
    const job = { characterId: id, kind, input: { ...input, wizard: { node, revision: (await get()).revision } } }
    const { request } = await post('/requests', job)
    const path = '/requests/' + request.id
    const result = await post(path + '/begin')
    await early.updateCharacter(result.character.folder, (p: unknown, f: unknown) => edit(p, f))
    const completed = await post(path + '/complete')
    assert.equal(completed.step, result.request.to, 'the request and its response agree on the destination')
    return result
  }
  const finish = '/' + id + '/finish'
  await accept('ideation')
  await doIt('images', { slots: await Promise.all(EIGHT.map((key, i) => slot(key, sample.png(16, 32, 50 + i)))) })
  await w.get('PATCH', '/' + id + '/early', { meshSource: 'agent' })
  await accept('preview')
  await work('models', 'body', sample.models)
  // The ordinary test double adds a fresh UUID inside each FBX. Use the same
  // physical file twice so a new path alone cannot invalidate the body.
  const part = { bytes: readFileSync(join(root, 'tests/fixtures/avatar-fbx/assembled-part.fbx')) }
  const joinParts = () => work('materials', 'hair', (p, f) => sample.materials(p, f, part))
  await joinParts()
  await w.no('not_ready', 'POST', url, { action: 'submit', node: 'hair', picture, revision: (await get()).revision })
  const body = await accept('body'), clothing = await accept('clothing')
  await accept('head')
  const hair = await accept('hair'), all = await get()
  assert.equal(all.count, 4)
  assert.equal(all.nodes.hair.comparison.reference.picture, all.nodes.preview.comparison.pictures['head-right'].picture)
  assert.equal(all.nodes.fitting.submit, false, 'no guides')
  await doIt('images', { slots: await Promise.all(['front', 'side', 'back'].map(view => slot('guide-' + view, sample.png(32, 80)))) })
  assert.equal((await get()).count, 4)
  await accept('fitting')
  const note = 'Move the fringe off the eyes'
  const marked = sample.png(64, 72, 200)
  const mark = await slot('mark', marked)
  await doIt('reject', { node: 'hair', comparison: hair, note, picture: mark.picture })
  assert.equal((await get()).count, 3)
  assert.equal((await get()).nodes.fitting.approved, false)
  await w.no('not_ready', 'POST', '/requests', { characterId: id, kind: 'rig', input: { wizard: { revision: (await get()).revision, node: 'fitting' } } })
  await w.no('not_ready', 'POST', finish, {})
  await w.no('conflict', 'POST', '/' + id + '/remake', { from: 'candidates', revision: all.revision })
  await post('/' + id + '/remake', { from: 'candidates', revision: (await get()).revision })
  const rebuild = await work('regenerate', 'hair', (p, f) => {
    const head = sample.addCandidate(p, f, 'head')
    p.production.selected.head = head
  }, { part: 'head' })
  assert.equal(rebuild.request.input.wizard.node, 'hair')
  assert.match(rebuild.request.input.wizard.instruction, /models CHAR F head/)
  assert.ok(JSON.stringify(rebuild.request.input.wizard.notes).includes(note))
  assert.ok(rebuild.attachments.some((name: string) => name.endsWith('/hair-marked.png')))
  await joinParts()
  const now = await get()
  assert.equal(now.count, 2)
  assert.equal(now.nodes.head.status, 'stale')
  assert.equal(now.nodes.hair.bind, 'head')
  assert.equal(now.nodes.body.comparison.id, body)
  assert.equal(now.nodes.clothing.comparison.id, clothing)
  assert.deepEqual([now.nodes.body.approved, now.nodes.clothing.approved], [true, true])
  await w.no('conflict', 'POST', url, { action: 'approve', node: 'hair', comparison: hair, revision: all.revision })
  await accept('head')
  await accept('hair')
  await w.no('conflict', 'POST', url, { action: 'approve', node: 'hair', comparison: hair, revision: (await get()).revision })
  await accept('fitting')
  await work('rig', 'fitting', (p, f) => sample.rig(p, f, vrm.sampleVRM({ name: 'Rig', expressions: false })))
  await w.no('not_ready', 'POST', finish, {})
  await work('expressions', 'result', (p, f) => sample.expressions(p, f, vrm.sampleVRM({ name: 'Review' })))
  await w.no('not_ready', 'POST', finish, {})
  await post('/' + id + '/review')
  await w.get('PATCH', '/' + id + '/info', info('Review'))
  await w.no('not_ready', 'POST', finish, {})
  await accept('result')
  assert.equal((await w.project(id)).app.finished, false)
  assert.ok(!(await w.get('GET', '/versions')).some((v: { id: string }) => v.id === id))
  await w.get('PATCH', '/' + id + '/info', { author: 'Another author' })
  await w.no('not_ready', 'POST', finish, {})
  await accept('result')
  await w.no('conflict', 'POST', finish, { revision: all.revision })
  const approved = await get()
  await post(finish, { revision: approved.revision })
  await w.no('conflict', 'POST', finish, { revision: approved.revision })
  assert.equal((await get()).nodes.result.status, 'done')
  const [live] = await w.get('GET', '/versions')
  assert.deepEqual([live.current, live.versions.length], [1, 1])
  assert.equal(live.versions[0].hash, approved.nodes.result.comparison.output)
  assert.equal(hash((await w.call('GET', '/' + id + '/versions/1.vrm')).bytes), hash((await w.call('GET', '/' + id + '/export.vrm')).bytes))
  assert.equal((await get()).reviewedVersion, 1)
  await w.get('PATCH', '/' + id + '/info', { author: 'Credit revised' })
  await accept('result')
  const corrected = await get()
  assert.equal(corrected.nodes.result.status, 'approved')
  assert.equal(corrected.reviewedVersion, undefined)
  assert.equal((await w.get('GET', '/versions'))[0].versions.length, 1)
  await post(finish, { revision: corrected.revision })
  assert.equal((await get()).reviewedVersion, 2)
  await post('/' + id + '/versions/1/pick')
  assert.equal((await get()).reviewedVersion, 2)
  assert.equal((await w.get('GET', '/versions'))[0].current, 1)

  // A free edit in the original steps stays finished. In the Wizard it
  // returns to Test run without replacing either approved project version.
  const input = { text: 'Change the embedded name', attach: false, wizard: { node: 'result', revision: (await get()).revision } }
  const draft = await post('/requests', { characterId: id, kind: 'free', input, preview: true })
  assert.deepEqual([draft.request.from, draft.request.to], ['finished', 'review'])
  const edit = await work('free', 'result', (p, f) => sample.expressions(p, f, vrm.sampleVRM({ name: 'Revised' })), input)
  assert.equal(edit.request.to, 'review')
  const [edited] = await w.get('GET', '')
  assert.equal(edited.ended[0].to, 'review')
  const changed = await get()
  assert.deepEqual([changed.finished, changed.step, changed.nodes.result.approved, changed.nodes.fitting.approved], [false, 'review', false, true])
  await w.no('not_ready', 'POST', finish, { revision: changed.revision })
  const [kept] = await w.get('GET', '/versions')
  assert.deepEqual([kept.current, kept.versions.length], [1, 2])
  await accept('result')
  await post(finish, { revision: (await get()).revision })
  // Finish reapplies the owner's metadata, including the name. The exact
  // reviewed file already exists as version 2 and must not be duplicated.
  assert.equal((await get()).reviewedVersion, 2)
  const [reused] = await w.get('GET', '/versions')
  assert.deepEqual([reused.current, reused.versions.length], [2, 2])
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

test('a job that ended keeps its kind and how it really ended, and names what came back as it was', async () => {
  await using w = await workshop()
  const id = await w.make('Đã làm'), change = (edit: unknown) => early.updateCharacter(w.at(id), edit)
  const last = async () => JSON.parse(await w.shelf.paper('request.json')).ended[0]
  const row = async () => (await w.get('GET', '')).find((c: { id: string }) => c.id === id)
  /** What is kept of the character's jobs, as its row says it: newest first. The server has no agent, so its list says nothing of one. */
  const rowOf = async () => (servers ? undefined : JSON.parse(await w.shelf.paper('request.json')).ended.map(({ characterId: _, reason: __, ...told }: Record<string, unknown>) => told))
  // Everything a kind asks for is there, so each of them can be handed over from here.
  const vrmOf = (name: string) => vrm.sampleVRM({ name })
  await images.registerImages(w.at(id), { images: pictures(EIGHT, 0x40) })
  await change((p: unknown, f: unknown) => (sample.models(p, f), sample.materials(p, f), sample.rig(p, f, vrmOf('1')), sample.expressions(p, f, vrmOf('1a'))))
  assert.ok(!('ended' in (await row())), 'no job has ended yet')

  const ask = async (kind: string, input?: object) => (await w.get('POST', '/requests', { characterId: id, kind, input })).request.id as string
  const does = (r: string, what: string) => w.get('POST', `/requests/${r}/${what}`, {})
  const late = async () => {
    const s = JSON.parse(await w.shelf.paper('request.json'))
    Object.assign(s.current, { seenAt: new Date(Date.now() - 31 * 60_000).toISOString() })
    await w.shelf.keepPaper('request.json', JSON.stringify(s))
  }
  const ENDS: Record<string, [string, (r: string) => Promise<unknown>]> = {
    withdrawn: ['cancelled', (r) => does(r, 'cancel')],
    stopped: ['cancelled', async (r) => (await does(r, 'begin'), await does(r, 'progress'), await does(r, 'cancel'))],
    failed: ['dismissed', async (r) => (await does(r, 'begin'), await does(r, 'fail'), await does(r, 'dismiss'))],
    expired: ['expired', async (r) => (await does(r, 'begin'), await late(), await does(r, 'close'))],
    finished: ['completed', async (r) => (await does(r, 'begin'), await does(r, 'complete'))],
  }
  for (const { kind } of spec.kinds)
    for (const [end, [reason, go]] of Object.entries(ENDS)) {
      const r = await ask(kind)
      await go(r)
      const kept = await last(), what = `${kind}, ${end}`
      assert.deepEqual([kept.id, kept.characterId, kept.kind, kept.end, kept.reason], [r, id, kind, end, reason], what)
      assert.deepEqual((await row()).ended, await rowOf(), what)
      assert.deepEqual((await w.get('GET', '/' + id)).ended, await rowOf(), what)
    }
  // Another request in its place, and a character thrown away, end the one before.
  const first = await ask('images')
  await ask('models')
  assert.deepEqual([(await last()).id, (await last()).end], [first, 'withdrawn'])
  await w.get('DELETE', '/' + id)
  await w.get('POST', `/${id}/restore`, {})
  assert.deepEqual([(await last()).kind, (await last()).end], ['models', 'withdrawn'])

  // What the kind had to make, against the state from before: named when it is the same, and nothing is refused for it.
  const none = async () => {}
  const draws = (...drawn: [string, number][]) => () => images.registerImages(w.at(id), { images: drawn.flatMap(([key, grey]) => pictures([key], grey)) })
  const faces = (name: string) => () => change((p: unknown, f: unknown) => sample.expressions(p, f, vrmOf(name)))
  const builds = (part: string) => () => change((p: unknown, f: unknown) => void sample.addCandidate(p, f, part))
  const cases: [string, string, object | undefined, () => Promise<unknown>, string[] | undefined][] = [
    ['new expressions', 'expressions-redo', undefined, faces('2'), undefined],
    ['the same expressions', 'expressions-redo', undefined, none, ['expressions']],
    ['a changed model', 'free', undefined, faces('3'), undefined],
    ['the same model', 'free', undefined, none, ['model']],
    ['both drawn again', 'image-fix', undefined, draws(['head-front', 0x90], ['body-back', 0x90]), undefined],
    ['one came back as it was', 'image-fix', undefined, draws(['head-front', 0x90], ['body-back', 0xa0]), ['head-front']],
    ['one was not drawn', 'image-fix', undefined, draws(['head-front', 0xb0]), ['body-back']],
    ['the body built again', 'regenerate', { part: 'body' }, builds('body'), undefined],
    ['the head, but the body was built', 'regenerate', { part: 'head' }, builds('body'), ['head']],
    ['a kind that makes it for the first time says nothing', 'models', undefined, none, undefined],
  ]
  for (const [what, kind, input, work, same] of cases) {
    if (kind === 'image-fix')
      await w.get('PATCH', `/${id}/early`, {
        marks: { seq: 2, items: [{ id: 'n1', key: 'head-front', type: 'pin', color: '#ff5a5f', points: [[10, 10]], note: 'x' }, { id: 'n2', key: 'body-back', type: 'whole', color: '#ff8a4c', points: [], note: '' }] },
      })
    const r = await ask(kind, input)
    await does(r, 'begin')
    await work()
    const told = await does(r, 'complete')
    assert.deepEqual([told.ok, told.same, (await last()).same, (await row()).ended?.[0].same], [true, same, same, servers ? undefined : same], what)
  }
  // The state from before cannot be read: nothing is known to compare with, and the job ends all the same.
  const torn = await ask('free')
  await does(torn, 'begin')
  await w.at(id).keepState('project.request.json', Buffer.from('{'))
  const end = await does(torn, 'complete')
  assert.deepEqual([end.ok, end.same, (await last()).end], [true, undefined, 'finished'])

  // A job that ended before this was kept is still read; there is just nothing to say about it.
  const s = JSON.parse(await w.shelf.paper('request.json'))
  s.ended = [{ id: 'r_0123456789', characterId: id, reason: 'completed', at: '2026-12-01T09:00:00.000Z' }]
  await w.shelf.keepPaper('request.json', JSON.stringify(s))
  assert.ok(!('ended' in (await row())))
  await w.no('request_done', 'POST', '/requests/r_0123456789/progress', {})
  await does(await ask('images'), 'cancel')
  assert.deepEqual([(await w.ended()).slice(0, 2), (await last()).end], [['cancelled', 'completed'], 'withdrawn'])
  assert.deepEqual((await row()).ended?.map((e: { end: string }) => e.end), servers ? undefined : ['withdrawn'])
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
  const motion = vrma('bước')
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

const UNSAID = { scope: 'private', author: '', source: '', licence: '' }

test('a motion file says who made it and what it may be used for; it is taken out and put back as it was', async () => {
  await using w = await workshop()
  const bytes = vrma('vẫy'), file = new Uint8Array(bytes), rights = { scope: 'local-test', author: 'Người làm', source: 'https://example.com/wave', licence: 'CC BY 4.0' }
  const said = new URLSearchParams({ name: 'Vẫy.vrma', ...rights })
  const wave = await w.get('POST', '/motions?' + said, file), { id, url, createdAt } = wave
  assert.deepEqual(wave, { id, name: 'Vẫy', url: `${studio.baseOf(P)}/motions/${id}.vrma`, createdAt, sha256: hash(bytes), rights })
  // What nobody said is kept as not said, and the file is only for here.
  // Nothing in it may be fetched from elsewhere by the page that opens it.
  for (const more of [{ buffers: [{ byteLength: 4, uri: 'https://example.com/x.bin' }] }, { images: [{ uri: '../x.png' }] }, { buffers: {} }]) await w.no('bad_request', 'POST', '/motions', new Uint8Array(vrma('xa', more)))
  const plain = await w.get('POST', '/motions', new Uint8Array(vrma('khác')))
  assert.deepEqual([plain.name, plain.rights], [plain.id, UNSAID])
  const list = () => w.get('GET', '/motions'), out = () => w.get('GET', '/motions?takenOut=1')
  assert.deepEqual([await list(), await out()], [[wave, plain], []])

  // The name and the rights change alone or together. The rights are one thing: a part of them is no answer.
  const at = '/motions/' + id, shared = { scope: 'redistributable', author: 'A\u0000 B', source: '', licence: ' CC0 ' }
  assert.deepEqual(await w.get('PATCH', at, { name: ' Vẫy tay ' }), { ...wave, name: 'Vẫy tay' })
  const now = { ...wave, name: 'Vẫy tay', rights: { ...shared, author: 'A  B', licence: 'CC0' } }
  assert.deepEqual(await w.get('PATCH', at, { rights: shared }), now)
  assert.deepEqual(await w.get('PATCH', at, {}), now)
  for (const [code, body] of [
    ['bad_request', { rights: { ...rights, scope: 'mine' } }],
    ['bad_request', { rights: { scope: 'private' } }],
    ['bad_request', { rights: { ...rights, author: 'x'.repeat(301) } }],
    ['bad_request', { sha256: hash('') }],
    ['bad_request', { name: 7 }],
    ['invalid_name', { name: 'x'.repeat(201) }],
    ['invalid_name', { name: ' ' }],
    ['RIGHTS_INCOMPLETE', { rights: { ...shared, licence: '' } }],
    ['RIGHTS_INCOMPLETE', { rights: { ...shared, author: ' ' } }],
  ] as const) await w.no(code, 'PATCH', at, body)
  await w.no('bad_request', 'POST', '/motions?scope=mine', file)
  await w.no('bad_request', 'POST', '/motions?license=CC0', file) // a name it does not have is not dropped unsaid
  await w.no('RIGHTS_INCOMPLETE', 'POST', '/motions?scope=redistributable&author=A', file)
  await w.no('bad_request', 'GET', '/motions?takenOut=yes')
  assert.deepEqual(await list(), [now, plain])

  // Out of the list, and to every call but one it is not there. Then the same again: the id, the SHA-256, the bytes.
  const took = Date.now()
  assert.deepEqual(await w.get('DELETE', at), { ok: true, id })
  const [{ takenOut, ...rest }] = await out()
  assert.deepEqual([await list(), rest], [[plain], now])
  assert.ok(Date.parse(takenOut) >= took && Date.parse(takenOut) <= Date.now(), takenOut)
  for (const [method, path, body] of [['GET', at + '.vrma'], ['PATCH', at, { name: 'x' }], ['DELETE', at]] as const) await w.no('not_found', method, path, body)
  await w.sound()
  assert.deepEqual(await w.get('POST', at + '/restore'), now)
  assert.deepEqual([await list(), await out()], [[now, plain], []])
  assert.deepEqual((await w.call('GET', at + '.vrma')).bytes, bytes)
  // Nothing to put back, no such motion, and what is no motion's id.
  await w.no('not_found', 'POST', at + '/restore')
  for (const none of ['m_0000000000', 'm_1', 'walk'])
    for (const [method, more, body] of [['PATCH', '', { name: 'x' }], ['DELETE', ''], ['POST', '/restore'], ['GET', '.vrma']] as const) await w.no('not_found', method, `/motions/${none}${more}`, body)
  assert.deepEqual((await w.shelf.motions()).map((m: { id: string }) => m.id), [id, plain.id])
  // One who edits with the owner adds a file and names it. How far it may go is the owner's to say, as of a model.
  const member = (method: string, path: string, body?: unknown) => w.call(method, path, body, { 'X-Test-Member': '1' })
  for (const [method, path, body] of [['PATCH', at, { rights }], ['PATCH', at, { name: 'x', rights: now.rights }], ['POST', '/motions?' + said, file]] as const) assert.deepEqual((await member(method, path, body)).json.error.code, 'OWNER_ONLY', path)
  assert.deepEqual(await list(), [now, plain])
  assert.deepEqual((await member('PATCH', at, { name: 'Vẫy tay' })).json, now)
  const theirs = (await member('POST', '/motions?name=B&author=Bình', file)).json
  assert.deepEqual([theirs.name, theirs.rights], ['B', { ...UNSAID, author: 'Bình' }])
  await w.sound()
})

test('what a motion file says of its own rights fills what nobody said, and counts where it is the stricter word', async () => {
  await using w = await workshop()
  // A file of the Studio's says who made it: that fills what is left out, and only a stricter word of its own counts.
  const own = (rights: unknown) => new Uint8Array(vrma('tự nói', { extras: { motion: { rights } } })), theirs = { scope: 'local-test', author: 'Tệp', source: 'Người gác cảng', licence: 'CC0-1.0' }
  for (const [asked, inside, want] of [
    ['', theirs, { ...theirs, scope: 'private' }],
    ['?scope=redistributable&author=A&licence=B', theirs, { ...theirs, author: 'A', licence: 'B' }],
    ['?scope=private&source=S', { ...theirs, scope: 'redistributable' }, { ...theirs, scope: 'private', source: 'S' }],
    ['?author=A', { ...theirs, scope: 'mine' }, { ...UNSAID, author: 'A' }],
    ['', { ...theirs, author: 'x'.repeat(301) }, UNSAID],
    ['', 7, UNSAID],
    ['', { ...theirs, author: 'A\u0000 B', source: '\u0000', licence: 'CC0\n1.0' }, { ...UNSAID, author: 'A  B', licence: 'CC0 1.0' }],
  ] as const) {
    const { rights } = await w.get('POST', '/motions' + asked, own(inside))
    assert.deepEqual(rights, want, asked)
  }
  await w.sound()
})

test('the list of motions in a folder: one from before is read and changed, and one that cannot be read is never written over', localOnly, async () => {
  await using w = await workshop()
  const dir = join(w.shelf.dir, 'motions'), file = join(dir, 'motions.json'), bytes = vrma('cũ')
  const old = [{ id: 'm_0123456789', name: 'Đi bộ', createdAt: '2026-12-24T00:00:00.000Z' }, { id: 'm_00000000aa', name: 'Mất tệp', createdAt: '2026-12-24T00:00:01.000Z', note: 'tay viết' }]
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, old[0].id + '.vrma'), bytes)
  writeFileSync(file, JSON.stringify(old))
  const [walk, lost] = await w.get('GET', '/motions')
  assert.deepEqual(walk, { ...old[0], url: `${studio.baseOf(P)}/motions/${old[0].id}.vrma`, sha256: hash(bytes), rights: UNSAID })
  assert.deepEqual([lost.name, lost.rights, 'sha256' in lost], ['Mất tệp', UNSAID, false]) // its file is gone: there is nothing to say of it
  assert.deepEqual((await w.call('GET', `/motions/${walk.id}.vrma`)).bytes, bytes)
  assert.equal(readFileSync(file, 'utf8'), JSON.stringify(old), 'looking writes nothing')
  // The first change writes the rest down too, and keeps what somebody else wrote beside it.
  await w.get('PATCH', '/motions/' + walk.id, { name: 'Đi chậm' })
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), [{ ...old[0], name: 'Đi chậm', sha256: hash(bytes), rights: UNSAID }, { ...old[1], rights: UNSAID }])
  const { id } = await w.get('POST', '/motions?name=Mới', new Uint8Array(vrma('mới')))
  await w.get('DELETE', '/motions/' + id)

  const there = readFileSync(file, 'utf8'), files = readdirSync(dir).sort()
  // Written by hand in another encoding: read as UTF-8 it would lose the letters, and the next change would write that down.
  writeFileSync(file, Buffer.from(JSON.stringify([{ ...old[0], name: 'M\xE2t' }]), 'latin1'))
  const latin = readFileSync(file)
  await w.no('broken_motions', 'PATCH', '/motions/' + walk.id, { name: 'x' })
  assert.deepEqual(readFileSync(file), latin)
  for (const text of [there.slice(0, -2), '', '{}', 'null', '[7]', '[{"name":"no id"}]', there.replace('"private"', '"mine"')]) {
    writeFileSync(file, text)
    for (const [method, path, body] of [['GET', '/motions'], ['POST', '/motions?name=x', new Uint8Array(bytes)], ['PATCH', '/motions/' + walk.id, { name: 'x' }], ['DELETE', '/motions/' + walk.id], ['POST', `/motions/${id}/restore`]] as const) {
      const r = await w.call(method, path, body)
      assert.deepEqual([r.status, r.json.error.code], [422, 'broken_motions'], `${method} ${path} over ${text.slice(0, 20)}`)
    }
    assert.deepEqual([readFileSync(file, 'utf8'), readdirSync(dir).sort()], [text, files])
    assert.deepEqual((await w.call('GET', `/motions/${walk.id}.vrma`)).bytes, bytes, 'what is there still plays')
  }
  writeFileSync(file, there)
  assert.equal((await w.get('POST', `/motions/${id}/restore`)).name, 'Mới')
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
