// The avatar engine in the repo (round A1 of docs/planning/charakuru.md): Node only, no browser, no network beyond
// 127.0.0.1, no paid service. Starts apps/api/avatar/server.mjs on a free port with a temporary data folder and drives
// it as the Studio screen does (HTTP) and as an agent does (pipelines/avatar/agent-session.mjs, the registration
// commands, and tests/lib/avatar-sample.mjs for the steps that need Tripo or Blender):
//   create a character, step 1 (source picture, features), the request lifecycle (draft, copied, lock, run, then
//   completed, cancelled or dismissed, and failed), `complete` of each of the 9 kinds, the user's steps 6 → 7 and
//   finish, .charakit export and import, remake from a step (project.prev.json), the atomic save (sha256, conflict).
//   node tests/avatar-engine.mjs
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import * as sample from './lib/avatar-sample.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-engine-'))
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-agent-'))
process.env.CHARAKURU_DATA_DIR = data // before the engine modules read their data root
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const folders = await import('../apps/api/avatar/store/project-folder.mjs')
const { FEATURES_LIMIT } = await import('../packages/avatar/steps/early-data.mjs')
const { parseRequestText } = await import('../apps/api/avatar/requests/text.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const sha = (b) => createHash('sha256').update(b).digest('hex')

const port = await new Promise((done) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port
    s.close(() => done(p))
  })
})
const base = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, [path.join(ROOT, 'apps/api/avatar/server.mjs')], {
  env: { ...process.env, PORT: String(port), CHARAKURU_DATA_DIR: data },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = ''
server.stdout.on('data', (b) => (serverLog += b))
server.stderr.on('data', (b) => (serverLog += b))
await new Promise((done, fail) => {
  const t = setTimeout(() => fail(Error('the engine server did not start: ' + serverLog)), 15000)
  server.stdout.on('data', () => serverLog.includes('avatar API') && (clearTimeout(t), done()))
  server.on('exit', (c) => fail(Error('the engine server stopped: ' + c + ' ' + serverLog)))
})

async function api(method, route, body, headers = {}) {
  const raw = body instanceof Uint8Array
  const r = await fetch(base + route, {
    method,
    // A connection of its own: agent() and cli() block this process, on a busy machine past the 5 s after which the server
    // closes an idle one, and the next call would go out on it (ECONNRESET).
    headers: { connection: 'close', ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  })
  const type = r.headers.get('content-type') || ''
  return { status: r.status, json: type.includes('json') ? await r.json() : null, bytes: type.includes('json') ? null : Buffer.from(await r.arrayBuffer()) }
}
// The agent's side: node pipelines/avatar/agent-session.mjs <command> <url> <request> [flags].
function agent(...args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipelines/avatar/agent-session.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000 })
  return { code: r.status, out: r.stdout, err: r.stderr }
}
function cli(script, ...args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipelines/avatar', script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60000 })
  assert.equal(r.status, 0, `${script} ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}
const folderOf = (id) => path.join(data, 'characters', id)
const project = (id) => JSON.parse(fs.readFileSync(path.join(folderOf(id), 'project.json'), 'utf8'))
const stepOf = (id) => project(id).app?.step
const stateOf = (id) => sha(fs.readFileSync(path.join(folderOf(id), 'project.json')))
const code = (r) => r.json?.error?.code
const currentRequest = async () => (await api('GET', '/api/requests/current')).json

try {
  // ---- The engine: who answers, and from where.
  const app = (await api('GET', '/api/app')).json
  same([app.name, app.version, path.resolve(app.appRoot).toLowerCase()], ['charakuru', '2.0.0', ROOT.toLowerCase()], 'the engine answers from the repo')
  same((await api('POST', '/api/characters', {}, { Origin: 'http://evil.example' })).status, 403, 'another origin is refused')

  // ---- Create a character.
  const created = await api('POST', '/api/characters', { name: 'Thử nghiệm' })
  same(created.status, 201, 'create: 201')
  const A = created.json.id
  ok(/^c_[0-9a-z]{8}$/.test(A), 'create: a c_ id')
  ok(fs.existsSync(path.join(folderOf(A), 'project.json')), 'create: the folder has project.json')
  same(project(A).name, 'Thử nghiệm', 'create: the name')
  same((await api('GET', '/api/characters')).json.map((c) => c.id), [A], 'create: listed')
  const B = (await api('POST', '/api/characters', { name: 'B' })).json.id

  // ---- Step 1 (Nguồn): the source picture and the features to keep.
  const picture = sample.png(8, 12)
  const refused = await api('PUT', `/api/characters/${A}/early/source`, new Uint8Array(Buffer.from('not a picture')))
  same([refused.status, refused.json.error.code], [400, 'invalid_image'], 'step 1: a file that is not a picture is refused')
  let early = await api('PUT', `/api/characters/${A}/early/source`, new Uint8Array(picture), { 'X-Filename': 'source.png' })
  same(early.status, 200, 'step 1: source picture saved')
  const source = project(A).assets.find((a) => a.path === project(A).sourceImage)
  same([source.role, source.mime, source.width, source.height, source.sha256], ['reference', 'image/png', 8, 12, sha(picture)], 'step 1: the picture is a reference asset with its sha256')
  same(sha(fs.readFileSync(path.join(folderOf(A), source.path))), source.sha256, 'step 1: the file on disk')
  early = await api('PATCH', `/api/characters/${A}/early`, { features: 'Mắt hai màu' + 'x'.repeat(FEATURES_LIMIT) })
  same([early.status, project(A).app.features.length], [200, FEATURES_LIMIT], 'step 1: features kept, cut at the limit')
  same((await api('PATCH', `/api/characters/${A}/early`, { name: 'x' })).status, 400, 'step 1: only the step fields can change')
  same(stepOf(A) ?? 'source', 'source', 'step 1: still at Nguồn')

  // ---- The request lifecycle (on B, so A goes through the steps cleanly).
  const draft = await api('POST', '/api/requests', { characterId: B, kind: 'images', preview: true })
  same([draft.status, draft.json.request.stage, await currentRequest()], [200, 'preview', null], 'draft: shown, not stored')
  let made = await api('POST', '/api/requests', { characterId: B, kind: 'images', id: draft.json.request.id, text: draft.json.text })
  same([made.status, made.json.request.stage, made.json.request.id], [201, 'copied', draft.json.request.id], 'copied: the draft id is kept')
  const text = made.json.text
  const parsed = parseRequestText(text)
  same([parsed.requestId, parsed.characterId, parsed.kind, parsed.url], [made.json.request.id, B, 'images', base], 'request text: id, character, kind and address')
  ok(text.includes(`node pipelines/avatar/agent-session.mjs begin ${base} ${made.json.request.id}`), 'request text: the begin command of the repo')
  // The repo path itself may contain the word (a worktree named charakuru-plan), so look for the kit name outside it.
  const repo = ROOT.replaceAll('\\', '/')
  ok(text.includes(repo) && !/charakuru|きゃらくる/i.test(text.replaceAll(repo, '')), 'request text: run in the repo, no kit name')
  let r = made.json.request
  const begun = agent('begin', base, r.id)
  same(begun.code, 0, 'begin: exit 0 ' + begun.err)
  const plan = JSON.parse(begun.out)
  same([plan.request, plan.kind, plan.character.id], [r.id, 'images', B], 'begin: the request and the character')
  ok(plan.read.length === 3 && plan.read.every((f) => fs.existsSync(f)), 'begin: the instructions and skills to read exist')
  ok(plan.read[0].endsWith('.agents/avatar/AGENTS.md') && plan.read.slice(1).every((f) => /\.agents\/skills\/(charakit-project|character-images)\/SKILL\.md$/.test(f)), 'begin: AGENTS.md, then the skills')
  ok(plan.report.complete.includes('pipelines/avatar/agent-session.mjs'), 'begin: report commands of the repo')
  same(fs.readFileSync(path.join(folderOf(B), 'AGENTS.md'), 'utf8'), fs.readFileSync(path.join(ROOT, '.agents/avatar/project-AGENTS.md'), 'utf8'), 'begin: the character folder gets its AGENTS.md')
  same((await currentRequest()).stage, 'lock', 'begin: lock')
  ok(fs.existsSync(path.join(folderOf(B), 'project.request.json')), 'begin: the base is kept')
  same((await api('PATCH', `/api/characters/${B}`, { name: 'screen' })).status, 409, 'lock: the screen cannot change the character')
  same((await api('PATCH', `/api/characters/${A}`, { name: 'Thử nghiệm' })).status, 200, 'lock: another character can')
  same((await api('POST', '/api/requests', { characterId: A, kind: 'images' })).status, 409, 'lock: one request at a time')
  same(JSON.parse(agent('begin', base, r.id).out).resumed, true, 'begin again: resumed')
  let step = agent('progress', base, r.id, '--step', '2/4', '--line', 'Vẽ ảnh')
  same([step.code, JSON.parse(step.out).stage, (await currentRequest()).line], [0, 'run', 'Vẽ ảnh'], 'progress: run')
  // The agent changes the character, then the user stops: the character goes back, the change is the previous generation.
  await updateCharacter(folderOf(B), (p) => void (p.name = 'by the agent'))
  same((await api('POST', `/api/requests/${r.id}/cancel`, {})).status, 200, 'stop: 200')
  same([project(B).name, await currentRequest(), fs.existsSync(path.join(folderOf(B), 'project.request.json'))], ['B', null, false], 'stop: back to the base, no request')
  same(JSON.parse(fs.readFileSync(path.join(folderOf(B), 'project.prev.json'), 'utf8')).name, 'by the agent', 'stop: the agent\'s state is project.prev.json')
  step = agent('progress', base, r.id, '--line', 'x')
  same([step.code, /Stopped/.test(step.err)], [2, true], 'stop: the agent is told to stop (exit 2)')
  // Failed, then closed by the user.
  r = (await api('POST', '/api/requests', { characterId: B, kind: 'images' })).json.request
  agent('begin', base, r.id)
  step = agent('fail', base, r.id, '--reason', 'Không có Tripo')
  same([step.code, (await currentRequest()).stage, (await currentRequest()).error.message], [0, 'failed', 'Không có Tripo'], 'fail: failed with the reason')
  same(agent('complete', base, r.id).code, 1, 'fail: complete refused on a failed request')
  same((await api('POST', `/api/requests/${r.id}/dismiss`, {})).status, 200, 'dismiss: the user closes it')
  same(await currentRequest(), null, 'dismiss: no request')
  same(agent('progress', base, r.id).code, 1, 'dismiss: a report on it is refused')
  // Copied, then taken back.
  r = (await api('POST', '/api/requests', { characterId: B, kind: 'images' })).json.request
  same((await api('POST', `/api/requests/${r.id}/cancel`, {})).status, 200, 'cancel from copied')
  same(agent('begin', base, r.id).code, 2, 'cancel from copied: begin answers stopped')
  same(JSON.parse(agent('status', base).out), null, 'status: nothing current')

  // ---- `complete` of each of the 9 kinds, in the order of the steps (A).
  const writeImages = (keys, value) => {
    const dir = fs.mkdtempSync(path.join(work, 'images-'))
    const images = keys.map((key, i) => (fs.writeFileSync(path.join(dir, key + '.png'), sample.png(16, 16, value + i)), { key, file: key + '.png', prompt: 'sample ' + key }))
    const threeViews = value === 0x40 ? ['front', 'side', 'back'].map((view) => (fs.writeFileSync(path.join(dir, view + '.png'), sample.png(16, 32, 0x30)), { view, file: view + '.png' })) : []
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ images, threeViews }))
    return path.join(dir, 'config.json')
  }
  const EIGHT = ['head', 'body'].flatMap((part) => ['front', 'left', 'right', 'back'].map((view) => `${part}-${view}`))
  const kinds = [
    { kind: 'images', changed: [8, [], false], from: 'source', to: 'images', work: () => cli('register-images.mjs', folderOf(A), writeImages(EIGHT, 0x40)) },
    { kind: 'image-fix', changed: [1, [], false], from: 'images', to: 'images', ready: true, work: () => cli('register-images.mjs', A, writeImages(['head-front'], 0x90)) },
    { kind: 'models', changed: [0, ['head', 'body'], false], from: 'images', to: 'candidates', work: () => updateCharacter(folderOf(A), sample.models) },
    { kind: 'regenerate', changed: [0, ['body'], false], input: { part: 'body' }, from: 'candidates', to: 'candidates', ready: true, work: () => updateCharacter(folderOf(A), (p, f) => void sample.addCandidate(p, f, 'body')) },
    { kind: 'materials', changed: [0, ['head', 'body'], false], from: 'candidates', to: 'proportion', work: () => updateCharacter(folderOf(A), sample.materials) },
    { kind: 'rig', changed: [0, [], true], from: 'proportion', to: 'rig', work: () => updateCharacter(folderOf(A), sample.rig) },
    { kind: 'expressions', changed: [0, [], true], from: 'rig', to: 'expressions', work: () => updateCharacter(folderOf(A), sample.expressions) },
    { kind: 'expressions-redo', changed: [0, [], true], input: { note: 'Cười rõ hơn' }, from: 'expressions', to: 'expressions', ready: true, work: () => updateCharacter(folderOf(A), sample.expressions) },
    { kind: 'free', changed: [0, [], false], input: { skill: 'color', text: 'Đổi màu tóc' }, from: 'finished', to: 'review', ready: true, work: () => {} },
  ]
  for (const k of kinds) {
    if (k.kind === 'free') {
      // Steps 6 → 7 and Hoàn tất are the user's (no request).
      const toReview = await api('POST', `/api/characters/${A}/review`, {})
      same([toReview.status, toReview.json?.step], [200, 'review'], 'step 6 → 7: Chạy thử ' + JSON.stringify(toReview.json))
      same(project(A).app.step, 'review', 'step 6 → 7: saved')
      same((await api('POST', `/api/characters/${A}/finish`, {})).json?.finished, true, 'Hoàn tất: finished')
    }
    const at = k.from === 'finished' ? 'review' : k.from
    same(stepOf(A) ?? 'source', at, `${k.kind}: made at ${k.from}`)
    const req = await api('POST', '/api/requests', { characterId: A, kind: k.kind, input: k.input })
    same([req.status, req.json.request.from, req.json.request.to], [201, k.from, k.to === 'review' ? null : k.to], `${k.kind}: copied`)
    if (k.input) for (const [key, v] of Object.entries(k.input)) same(req.json.request.input[key], v, `${k.kind}: input ${key}`)
    const before = stateOf(A)
    same(agent('begin', base, req.json.request.id).code, 0, `${k.kind}: begin`)
    same(code(await api('GET', `/api/characters/${A}/before`)), 'nothing_kept', `${k.kind}: nothing to take back while the agent works`)
    if (!k.ready) {
      const early = agent('complete', base, req.json.request.id)
      same([early.code, (await currentRequest())?.stage], [1, 'lock'], `${k.kind}: complete refused before the work`)
    }
    await k.work()
    same(agent('progress', base, req.json.request.id, '--step', '1/1', '--line', 'xong').code, 0, `${k.kind}: progress`)
    const done = agent('complete', base, req.json.request.id)
    same(done.code, 0, `${k.kind}: complete ${done.err}`)
    same([await currentRequest(), stepOf(A)], [null, k.to], `${k.kind}: the character is at ${k.to}`)
    // HU10: the job is taken back, and its result brought back, each file byte for byte.
    const after = stateOf(A), job = req.json.request.id, revision = project(A).revision
    const seen = (await api('GET', `/api/characters/${A}/before`)).json
    same([seen.job.id, seen.job.kind, seen.side, seen.since, seen.step], [job, k.kind, 'after', [], at], `${k.kind}: what is kept is said`)
    same([seen.changed.images.length, seen.changed.meshes, seen.changed.vrm], k.changed, `${k.kind}: exactly what it made is marked`)
    let row = await api('POST', `/api/characters/${A}/take-back`, { job, to: 'before' })
    same([row.status, row.json.step, row.json.kept.side, stateOf(A)], [200, at, 'before', before], `${k.kind}: taken back, the state from before byte for byte`)
    row = await api('POST', `/api/characters/${A}/take-back`, { job, to: 'after' })
    same([row.status, row.json.step, row.json.kept.side, stateOf(A), project(A).revision], [200, k.to, 'after', after, revision], `${k.kind}: and its result again`)
  }
  same(project(A).app.finished, true, 'free: the character stays finished')
  const finished = project(A)
  same(finished.imageLibrary.versions.filter((v) => finished.imageLibrary.slots[v.slot]?.adopted === v.id).length, 8, 'images: 8 adopted')
  same(Object.keys(finished.threeViews.views).sort(), ['back', 'front', 'side'], 'images: the three views')

  // ---- .charakit export and import.
  const kit = await api('GET', `/api/characters/${A}/export.charakit`)
  same(kit.status, 200, 'export: 200')
  same(kit.bytes.subarray(0, 4).toString('latin1'), 'PK\x03\x04', 'export: a zip')
  const imported = await api('POST', '/api/characters/import', new Uint8Array(kit.bytes))
  same(imported.status, 201, 'import: 201 ' + JSON.stringify(imported.json))
  const C = imported.json.id
  ok(C !== A, 'import: a new character')
  const back = project(C)
  const listed = (p) => [...p.assets.flatMap((a) => [a, ...(a.resources || [])]), ...p.documents, ...p.imageLibrary.versions].map((f) => [f.path, f.sha256]).sort()
  same([back.name, back.app.step, back.app.finished], [finished.name, 'review', true], 'import: name, step, finished')
  same(listed(back), listed(finished), 'import: the same files with the same sha256')
  for (const [file, digest] of listed(back)) same(sha(fs.readFileSync(path.join(folderOf(C), file))), digest, 'import: ' + file)
  for (const key of ['production', 'workflow', 'placements', 'reviewVRM', 'sourceBlend', 'expressionAuthoring', 'threeViews']) same(back[key], finished[key], 'import: ' + key)

  // ---- Remake from a step: what the later steps made comes off; the state before is project.prev.json.
  same((await api('POST', `/api/characters/${A}/remake`, { from: 'review' })).status, 400, 'remake from Chạy thử is refused')
  const beforeRemake = fs.readFileSync(path.join(folderOf(A), 'project.json'))
  const remade = await api('POST', `/api/characters/${A}/remake`, { from: 'candidates' })
  same([remade.status, remade.json.id], [200, A], 'remake: the same character')
  same(fs.readFileSync(path.join(folderOf(A), 'project.prev.json')), beforeRemake, 'remake: project.prev.json is the state before')
  let p = project(A)
  same([p.app.step, p.app.finished, p.revision], ['candidates', false, finished.revision + 1], 'remake: back at Mesh, not finished, a new generation')
  same([p.production.phase, p.production.candidates.body.length, p.reviewVRM, p.expressionAuthoring, p.mode], ['candidates', 2, undefined, undefined, 'parts'], 'remake: materials, rig and expressions undone, candidates kept')
  same(p.imageLibrary, finished.imageLibrary, 'remake: the images stay')
  const copy = await api('POST', `/api/characters/${C}/remake`, { from: 'images', copy: true })
  same(copy.status, 201, 'remake a copy: 201')
  ok(copy.json.id !== C && stepOf(copy.json.id) === 'images' && stepOf(C) === 'review', 'remake a copy: the copy goes back, the original stays')

  // ---- The atomic save: files first (sha256 checked), then project.json in one rename, only from the state read.
  let { project: q, stamp } = await folders.readProject(folderOf(B))
  same(stamp, sha(fs.readFileSync(path.join(folderOf(B), 'project.json'))), 'save: the stamp is the sha256 of project.json')
  await assert.rejects(folders.saveProject(folderOf(B), q, null, { expected: '0'.repeat(64) }), (e) => e.code === 'conflict')
  await assert.rejects(folders.saveProject(folderOf(B), q, null, {}), (e) => e.code === 'conflict')
  checks += 2
  await updateCharacter(folderOf(B), (x) => void (x.name = 'saved by someone else'))
  await assert.rejects(folders.saveProject(folderOf(B), q, null, { expected: stamp }), (e) => e.code === 'conflict', 'save: a stamp that is no longer current')
  checks++
  ;({ project: q, stamp } = await folders.readProject(folderOf(B)))
  const files = new folders.FolderFiles(folderOf(B)).set('documents/note.txt', Buffer.from('note'))
  q.documents.push({ path: 'documents/note.txt', sha256: '0'.repeat(64) })
  await assert.rejects(folders.saveProject(folderOf(B), q, files, { expected: stamp }), (e) => e.code === 'broken_file', 'save: a file whose sha256 differs')
  checks++
  same([fs.existsSync(path.join(folderOf(B), 'documents/note.txt')), (await folders.readProject(folderOf(B))).stamp], [false, stamp], 'save: nothing written when a file is refused')
  q.documents.at(-1).sha256 = sha(Buffer.from('note'))
  const revision = q.revision
  const saved = await folders.saveProject(folderOf(B), q, files, { expected: stamp })
  same([saved.stamp, saved.project.revision], [sha(fs.readFileSync(path.join(folderOf(B), 'project.json'))), revision + 1], 'save: the new stamp, the next revision')
  same(sha(fs.readFileSync(path.join(folderOf(B), 'documents/note.txt'))), sha(Buffer.from('note')), 'save: the file is written')
  ok(!fs.readdirSync(folderOf(B), { recursive: true }).some((n) => String(n).endsWith('.tmp')), 'save: no temporary file left')
  same(JSON.parse(fs.readFileSync(path.join(folderOf(B), 'project.prev.json'), 'utf8')).name, 'saved by someone else', 'save: the previous generation')
} finally {
  server.kill()
  await new Promise((done) => (server.exitCode !== null ? done() : server.once('exit', done)))
  fs.rmSync(data, { recursive: true, force: true })
  fs.rmSync(work, { recursive: true, force: true })
}
console.log(`avatar-engine: ${checks} checks passed`)
