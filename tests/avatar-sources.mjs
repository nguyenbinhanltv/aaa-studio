// Where the head and body meshes come from (docs/planning/character-sources.md, round 3): Tripo, the agent's scripts, or
// the user's own FBX files. Node only, on the project's routes (apps/api/avatar/studio.mjs) with a temporary store; the
// agent is played by pipelines/avatar/agent-session.mjs, tripo-receive.mjs and the sample assembly. No paid service.
//   each source   reaches Tỉ lệ; the requests of steps 2 and 3 name its own skills, work list and task
//   tripo         the requests are the kit's: no source in the input, no line in the text, the kit's skills and steps
//   agent         no Tripo in the skills, the work list or the task; local files registered as they face
//   file          two FBX by PUT (measured by the server), a quarter turn, then on to Kiểm mesh without a request; a
//                 file changed there too; refused: not a model, one with bones, another source, one file only
//   change        another source only in Ảnh, and it starts without the old one's meshes; remake and copies keep it
//   node tests/avatar-sources.mjs
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-sources-'))
const store = path.join(tmp, 'home', 'projects', 'p-sources', 'avatars')
Object.assign(process.env, { AAA_HOME: path.join(tmp, 'home') })
delete process.env.CHARAKURU_DATA_DIR
const { serveAvatars } = await import('../apps/api/avatar/studio.mjs')
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { KINDS } = await import('../apps/api/avatar/requests/registry.mjs')
const sample = await import('./lib/avatar-sample.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const P = 'p-sources'
const base = `/studio-api/v1/projects/${P}/avatars`
const fixture = (name) => fs.readFileSync(path.join(ROOT, 'tests/fixtures/avatar-fbx', name))
const FBX = fixture('assembled-part.fbx')

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  void serveAvatars(req, res, { project: P, rest: url.pathname.slice(base.length), search: url.search, callback: origin + base, root: store }).catch((e) => (console.error(e), res.destroy()))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
async function api(method, route, body, headers = {}) {
  const raw = body instanceof Uint8Array
  const r = await fetch(origin + base + route, { method, headers: { 'X-Studio': '1', ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body === undefined || raw ? body : JSON.stringify(body) })
  const json = await r.json()
  return { status: r.status, json, code: json?.error?.code }
}
const node = (script, ...args) =>
  new Promise((done) => execFile(process.execPath, [path.join(ROOT, 'pipelines/avatar', script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: process.env }, (e, out, err) => done({ code: e ? (e.code ?? 1) : 0, out, err })))
const folderOf = (id) => path.join(store, id)
const projectOf = (id) => JSON.parse(fs.readFileSync(path.join(folderOf(id), 'project.json'), 'utf8'))
const update = (id, fn) => updateCharacter(id, fn, { root: store })
const early = async (id) => (await api('GET', `/${id}/early`)).json

/** The agent's whole turn on one request: what the text says, what begin prints, the work, complete. */
async function request(id, kind, work, input) {
  const made = await api('POST', '/requests', { characterId: id, kind, input })
  assert.equal(made.status, 201, JSON.stringify(made.json))
  const rid = made.json.request.id
  const begin = await node('agent-session.mjs', 'begin', origin + base, rid)
  assert.equal(begin.code, 0, begin.err)
  const job = (await api('GET', '')).json.find((c) => c.id === id).job
  await work?.()
  const done = await node('agent-session.mjs', 'complete', origin + base, rid)
  assert.equal(done.code, 0, done.err)
  return { text: made.json.text, plan: JSON.parse(begin.out), job }
}
const skillsOf = (plan) => plan.read.map((f) => /skills\/([^/]+)\/SKILL\.md$/.exec(f)?.[1]).filter((s) => s && s !== 'charakit-project')
/** A character at Ảnh, as the images request leaves it. */
async function atImages(name) {
  const id = (await api('POST', '', { name })).json.id
  await update(id, (p) => void (p.app = { ...p.app, step: 'images' }))
  return id
}
/** Kiểm mesh → Tỉ lệ. */
const finish = (id) => request(id, 'materials', () => update(id, (p, files) => sample.materials(p, files)))
const step = async (id) => (await api('GET', `/${id}`)).json.step

try {
  // ---- tripo: the kit's requests, word for word
  const T = await atImages('Mẫu một')
  same((await early(T)).meshSource, 'tripo', 'tripo: the source when none was chosen')
  let r = await request(T, 'models', () => update(T, sample.models))
  same([r.plan.input, r.plan.steps, r.plan.make, skillsOf(r.plan)], [{}, KINDS.models.steps.en, KINDS.models.make.en, KINDS.models.skills], 'tripo: models as in the kit')
  same([r.job.source, /Tripo/.test(r.text)], [undefined, false], 'tripo: nothing about the source in the job or the text')
  r = await request(T, 'regenerate', () => update(T, (p, files) => void sample.addCandidate(p, files, 'body')), { part: 'body' })
  same([r.plan.input, r.plan.steps, skillsOf(r.plan)], [{ part: 'body' }, KINDS.regenerate.steps.en, KINDS.regenerate.skills], 'tripo: regenerate as in the kit')
  r = await finish(T)
  same([Object.keys(r.plan.input), r.plan.steps, skillsOf(r.plan)], [['head', 'body'], KINDS.materials.steps.en, KINDS.materials.skills], 'tripo: materials as in the kit')
  same(await step(T), 'proportion', 'tripo: at Tỉ lệ')

  // ---- agent: built by scripts, registered from local files as they face
  const A = await atImages('Mẫu hai')
  same((await api('PATCH', `/${A}/early`, { meshSource: 'magic' })).code, 'bad_request', 'agent: an unknown source is refused')
  same((await api('PATCH', `/${A}/early`, { meshSource: 'agent' })).json.meshSource, 'agent', 'agent: chosen')
  same((await api('PUT', `/${A}/early/model/head`, FBX)).code, 'bad_stage', 'agent: a file is not taken from the user')
  const receive = async (...parts) => {
    const items = path.join(tmp, 'items.json')
    fs.writeFileSync(path.join(tmp, 'part.fbx'), FBX)
    fs.writeFileSync(items, JSON.stringify(parts.map((role) => ({ role, file: 'part.fbx', orientation: [0, 0, 0] }))))
    const got = await node('tripo-receive.mjs', items, folderOf(A))
    assert.equal(got.code, 0, got.err)
  }
  r = await request(A, 'models', () => receive('head', 'body'))
  same([r.plan.input, r.plan.steps.length, r.job.source], [{ source: 'agent' }, 5, 'agent'], 'agent: models names the source')
  same([/without Tripo/.test(r.text), /without Tripo/.test(r.plan.make), r.plan.steps.some((s) => /Tripo/.test(s))], [true, true, false], 'agent: the text and the task say so')
  ok(!skillsOf(r.plan).includes('tripo-agent-workflow'), 'agent: not the Tripo skill')
  const before = projectOf(A).production.selected
  r = await request(A, 'regenerate', () => receive('head'), { part: 'head' })
  same([r.plan.input, r.plan.steps.length], [{ part: 'head', source: 'agent' }, 3], 'agent: regenerate')
  const after = projectOf(A).production.selected
  same([after.head !== before.head, after.body === before.body], [true, true], 'agent: only the head is another')
  r = await finish(A)
  same([r.plan.input.source, r.plan.steps.length, /without Tripo/.test(r.plan.make)], ['agent', 6, true], 'agent: materials')
  same(await step(A), 'proportion', 'agent: at Tỉ lệ')
  same((await api('PATCH', `/${A}/early`, { meshSource: 'tripo' })).code, 'bad_stage', 'agent: the source is not changed after Ảnh')
  // Later requests (Rig, Biểu cảm): the bones come with the build, so nobody is sent to Tripo for them
  const { kindFor } = await import('../apps/api/avatar/requests/kind.mjs')
  for (const kind of ['rig', 'expressions']) {
    const K = KINDS[kind], built = K.input(projectOf(A)), kit = K.input(projectOf(T))
    same([built, kindFor(K, built).skills[0], /with Tripo/.test(kindFor(K, built).make.en)], [{ source: 'agent' }, 'agent-built-character', false], `agent: ${kind}`)
    same([kit, kindFor(K, kit).skills, kindFor(K, kit).make], [{}, K.skills, K.make], `tripo: ${kind} as in the kit`)
  }

  // ---- file: the user's own FBX
  const F = await atImages('Tệp')
  same((await api('PATCH', `/${F}/early`, { meshSource: 'file' })).status, 200, 'file: chosen')
  same((await api('POST', `/${F}/early/model`, {})).code, 'not_ready', 'file: not on without the files')
  same((await api('PUT', `/${F}/early/model/head`, Buffer.from('không phải FBX'))).code, 'bad_model', 'file: other bytes are refused')
  same((await api('PUT', `/${F}/early/model/head`, fixture('rigged-cube.fbx'))).code, 'rigged_model', 'file: a model with bones is refused')
  same((await api('PUT', `/${F}/early/model/leg`, FBX)).code, 'bad_request', 'file: only a head or a body')
  let d = (await api('PUT', `/${F}/early/model/head`, FBX, { 'X-Filename': encodeURIComponent('đầu của tôi.fbx') })).json
  same([d.candidates.head.name, d.candidates.head.orientation, d.candidates.body ?? null], ['đầu của tôi.fbx', [0, 0, 0], null], 'file: the head, by its name')
  ok(d.candidates.head.normalization.scale > 0, 'file: measured')
  same((await api('POST', `/${F}/early/model`, {})).code, 'not_ready', 'file: not on with one file')
  d = (await api('PUT', `/${F}/early/model/body`, FBX)).json
  const n0 = d.candidates.head.normalization
  d = (await api('PATCH', `/${F}/early`, { turn: 'head' })).json
  same([d.candidates.head.orientation, d.candidates.body.orientation], [[0, 0, 90], [0, 0, 0]], 'file: the head turned a quarter')
  ok(JSON.stringify(d.candidates.head.normalization) !== JSON.stringify(n0), 'file: measured again as it stands now')
  for (let i = 0; i < 3; i++) d = (await api('PATCH', `/${F}/early`, { turn: 'head' })).json
  same([d.candidates.head.orientation, d.candidates.head.normalization], [[0, 0, 0], n0], 'file: four quarters are a whole turn')
  same([await step(F), (await api('POST', `/${F}/early/model`, {})).status, await step(F)], ['images', 200, 'candidates'], 'file: on to Kiểm mesh without a request')
  const body0 = d.candidates.body.path
  d = (await api('PUT', `/${F}/early/model/body`, FBX)).json
  ok(d.candidates.body.path !== body0 && !fs.existsSync(path.join(folderOf(F), 'project.request.json')), 'file: a file is changed in Kiểm mesh too')
  r = await finish(F)
  same([r.plan.input.source, /user's own FBX/.test(r.text), /Do not change the shape/.test(r.plan.make)], ['file', true, true], 'file: materials')
  same(await step(F), 'proportion', 'file: at Tỉ lệ')

  // ---- change
  const copy = (await api('POST', `/${F}/remake`, { from: 'images', copy: true })).json.id
  d = await early(copy)
  same([d.meshSource, d.candidates], ['file', null], 'change: a copy back at Ảnh keeps the source, without the meshes')
  await api('PUT', `/${copy}/early/model/head`, FBX)
  d = (await api('PATCH', `/${copy}/early`, { meshSource: 'tripo' })).json
  same([d.meshSource, d.candidates], ['tripo', null], 'change: another source starts without the old meshes')
  console.log(`avatar-sources: ${checks} checks OK`)
} finally {
  server.close()
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
}
