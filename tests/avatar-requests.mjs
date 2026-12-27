// Xưởng nhân vật, round A7 (docs/planning/charakuru.md sections 2 and 3.5): every state of the agent request's
// lifecycle, on the project's real routes (/studio-api/v1/projects/<project>/avatars, the Vite preview server's
// middleware) with a temporary AAA_HOME, driven by a simulated agent: pipelines/avatar/agent-session.mjs run as a
// process against the address the request text names, and the registration commands for the work itself. The
// lifecycle is the kit's (tests/fixtures/avatar-workflow.json `lifecycle`), plus the time limit of A7:
//   draft → copied → begin (lock: screen writes refused, one request at a time) → progress (run) → complete
//     (refused until the done-check passes, then the character moves on and later reports are refused)
//   fail (kept until closed; begin, progress and complete refused; what the agent saved stays: kit quirk), fail and
//     complete accepted while copied (kit quirks), cancel on a failure closes it (kit)
//   cancel from the Studio while working: the character goes back as it was at begin, the agent is told to stop
//   cancel while copied (take back), dismiss (only a failure)
//   remake: back to a step on the same character (refused while locked) or on a copy (allowed)
//   free request with the picture of the view (PUT attachment: PNG kept, other bytes refused; begin lists it)
//   time limit: past REQUEST_LIMIT_MS with no sign from the agent the request is stale; take back (cancel) puts the
//     character back, close keeps what the agent saved; a report afterwards is told to stop; a report clears stale
//   HU8: two pictures are marked and one comes back as it was: the job completes, and the agent's answer, the saved job and
//     the character's row name that one; the row says how the last job ended
//   Wizard: ticket only, private reference and working folder, interruption, expiry, retry and publication
//   errors: a wrong request id, a malformed id, a wrong state, an unknown project, the server down, and the local
//     API's own {code} refusal as the agent prints it
// Node only: no browser, no paid service, nothing outside the temp folder.
//   node tests/avatar-requests.mjs
import './lib/tmp.mjs'
import { agent, freePort } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-requests-'))
const home = path.join(tmp, 'home')
const apiPort = await freePort()
const P = 'p-requests'
// Before the engine and Vite read them.
Object.assign(process.env, { AAA_HOME: home, AAA_PROJECTS: P, AAA_PORT: String(apiPort), STUDIO_NOTES_DIR: path.join(tmp, 'notes') })
delete process.env.CHARAKURU_DATA_DIR

const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { parseRequestText } = await import('../apps/api/avatar/requests/text.mjs')
const { REQUEST_LIMIT_MS, RequestStore } = await import('../apps/api/avatar/requests/store.mjs')
const { shelfOf } = await import('../apps/api/avatar/store/folders.mjs')
const { createCharacter } = await import('../apps/api/avatar/store/characters.mjs')
const { readProject } = await import('../apps/api/avatar/store/project-folder.mjs')
const sample = await import('./lib/avatar-sample.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const base = `/studio-api/v1/projects/${P}/avatars`
const store = path.join(home, 'projects', P, 'avatars')
const folderOf = (id) => path.join(store, id)
const project = (id) => JSON.parse(fs.readFileSync(path.join(folderOf(id), 'project.json'), 'utf8'))
const stateOf = (id, which = 'project.json') => sha(fs.readFileSync(path.join(folderOf(id), which)))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const register = (...args) =>
  new Promise((done, fail) =>
    execFile(process.execPath, [path.join(ROOT, 'pipelines/avatar/register-images.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60000, env: process.env }, (e, out, err) => (e ? fail(Error(err)) : done(out))),
  )
const EIGHT = ['head', 'body'].flatMap((part) => ['front', 'left', 'right', 'back'].map((view) => `${part}-${view}`))
/** What the images agent writes: the 8 images and the three views, as register-images.mjs reads them. `greys`: only these, each with its grey. */
function imagesConfig(greys) {
  const dir = fs.mkdtempSync(path.join(tmp, 'images-'))
  const images = EIGHT.flatMap((key, i) => (greys && !(key in greys) ? [] : (fs.writeFileSync(path.join(dir, key + '.png'), sample.png(16, 16, greys?.[key] ?? 0x40 + i)), [{ key, file: key + '.png', prompt: 'sample ' + key }])))
  if (greys) return (fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ images })), path.join(dir, 'config.json'))
  const threeViews = ['front', 'side', 'back'].map((view) => (fs.writeFileSync(path.join(dir, view + '.png'), sample.png(16, 32, 0x30)), { view, file: view + '.png' }))
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ images, threeViews }))
  return path.join(dir, 'config.json')
}

let origin = ''
async function api(method, route, body, headers = {}) {
  const raw = body instanceof Uint8Array
  const r = await fetch(origin + route, {
    method,
    headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  })
  const type = r.headers.get('content-type') || ''
  return { status: r.status, json: type.includes('json') ? await r.json() : null }
}
const current = async () => (await api('GET', `${base}/requests/current`)).json
const code = (r) => r.json?.error?.code ?? r.json?.code
/** What the screen does: the draft, then the copy (the request, stage copied). */
async function copied(characterId, kind, input) {
  const draft = await api('POST', `${base}/requests`, { characterId, kind, input, preview: true })
  same(draft.status, 200, `${kind}: draft`)
  const made = await api('POST', `${base}/requests`, { characterId, kind, input, id: draft.json.request.id, text: draft.json.text })
  same([made.status, made.json.request.stage, made.json.request.id], [201, 'copied', draft.json.request.id], `${kind}: copied with the draft's id`)
  return { id: made.json.request.id, url: parseRequestText(made.json.text).url, text: made.json.text, request: made.json.request }
}
/** Time passes: the request's last sign moved back past the limit (the store reads request.json again). */
function age(by = REQUEST_LIMIT_MS + 60000) {
  const file = path.join(store, 'request.json')
  const s = JSON.parse(fs.readFileSync(file, 'utf8'))
  const then = new Date(Date.now() - by).toISOString()
  Object.assign(s.current, { seenAt: then, updatedAt: then })
  fs.writeFileSync(file, JSON.stringify(s, null, 2))
}

const servers = []
try {
  const { preview } = await import('vite')
  const dist = path.join(tmp, 'dist')
  fs.mkdirSync(dist)
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>preview</title>')
  const view = await preview({ logLevel: 'error', cacheDir: path.join(tmp, 'deps'), build: { outDir: dist }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true } })
  servers.push(view)
  origin = `http://127.0.0.1:${view.httpServer.address().port}`
  const callback = origin + base

  const A = (await api('POST', base, { name: 'Yêu cầu A' })).json.id
  const B = (await api('POST', base, { name: 'Yêu cầu B' })).json.id
  ok(/^c_[0-9a-z]{8}$/.test(A) && /^c_[0-9a-z]{8}$/.test(B), 'two characters in the project')

  // ---- copied → begin (lock) → progress (run) → complete
  const draft = await api('POST', `${base}/requests`, { characterId: A, kind: 'images', preview: true })
  same([draft.json.request.stage, await current()], ['preview', null], 'draft: shown, nothing kept')
  let r = await copied(A, 'images')
  same(r.url, callback, 'the request text names the project routes of this server')
  ok(r.request.seenAt && !r.request.stale && Date.parse(r.request.staleAt) - Date.parse(r.request.seenAt) === REQUEST_LIMIT_MS, 'copied: the time limit starts at the copy ' + JSON.stringify(r.request))
  same((await api('GET', base)).json.find((c) => c.id === A).job.stage, 'copied', 'copied: the list shows the job')
  same(code(await api('POST', `${base}/requests/${r.id}/close`, {})), 'bad_stage', 'close: refused before the time limit')
  let run = await agent('begin', r.url, r.id)
  same(run.code, 0, 'begin: exit 0 ' + run.err)
  const plan = JSON.parse(run.out)
  same([plan.request, plan.kind, plan.character.id, plan.steps.length], [r.id, 'images', A, 5], 'begin: the plan of the request')
  same((await current()).stage, 'lock', 'begin: lock')
  ok(fs.existsSync(path.join(folderOf(A), 'project.request.json')), 'begin: the base is kept')
  same(code(await api('PATCH', `${base}/${A}`, { name: 'màn hình' })), 'locked', 'lock: a screen write on the character is refused')
  same((await api('PATCH', `${base}/${B}`, { name: 'Yêu cầu B' })).status, 200, 'lock: another character stays writable')
  same(code(await api('POST', `${base}/requests`, { characterId: B, kind: 'images' })), 'request_busy', 'lock: one request at a time')
  same(code(await api('POST', `${base}/requests/${r.id}/dismiss`, {})), 'bad_stage', 'wrong state: only a failure can be closed')
  const seen = (await current()).seenAt
  await wait(20)
  run = await agent('progress', r.url, r.id, '--step', '2/5', '--line', 'vẽ đầu')
  same([run.code, JSON.parse(run.out).stage], [0, 'run'], 'progress: run ' + run.err)
  let now = await current()
  same([now.stage, now.index, now.progress, now.line], ['run', 1, 0.2, 'vẽ đầu'], 'progress: step, share and line')
  ok(now.seenAt > seen, 'progress: a sign of the agent')
  run = await agent('complete', r.url, r.id)
  same([run.code, (await current()).stage], [1, 'run'], 'complete: refused before the work (not_ready)')
  await register(folderOf(A), imagesConfig())
  run = await agent('complete', r.url, r.id)
  same(run.code, 0, 'complete: exit 0 ' + run.err)
  same([await current(), project(A).app.step], [null, 'images'], 'complete: the request ends, the character is at Ảnh')
  ok(fs.existsSync(path.join(folderOf(A), 'project.request.json')), 'complete: the state from before stays (HU10)')
  run = await agent('progress', r.url, r.id, '--line', 'muộn')
  same([run.code, /already ended/.test(run.err)], [1, true], 'complete: a later report is refused (request_done) ' + run.err)

  const lastOf = async (id) => (await api('GET', base)).json.find((c) => c.id === id).ended?.[0]
  same([(await lastOf(A)).id, (await lastOf(A)).kind, (await lastOf(A)).end, 'same' in (await lastOf(A))], [r.id, 'images', 'finished', false], 'the row says how the last job ended')
  same(await lastOf(B), undefined, 'a character without a job says nothing')

  // ---- HU10: taking the job back, with what the user changed since
  const looked = async (id) => (await api('GET', `${base}/${id}/before`)).json
  const swap = (id, job, to) => api('POST', `${base}/${id}/take-back`, { job, to })
  const keptOf = async (id) => (await api('GET', base)).json.find((c) => c.id === id).kept
  const { at: endedAt, ...kept0 } = await keptOf(A)
  same([kept0, !!Date.parse(endedAt), await keptOf(B)], [{ id: r.id, kind: 'images', end: 'finished', side: 'after' }, true, undefined], 'the row says which job can be taken back')
  await api('PATCH', `${base}/${A}/early`, { features: 'Tóc dài', marks: { seq: 1, items: [{ id: 'n1', key: 'head-front', type: 'pin', color: '#ff5a5f', points: [[10, 10]], note: 'x' }] } })
  let look = await looked(A)
  same([look.since, look.changed.images.length, Object.values(look.early.images).filter(Boolean).length], [['features', 'marks'], 8, 0], 'what the user changed since is named, and the state from before is shown')
  same(code(await swap(A, 'r_0000000000', 'before')), 'nothing_kept', 'another job cannot be taken back')
  same((await api('POST', `${base}/${A}/take-back`, { job: r.id, to: 'x' })).status, 400, 'nor to anywhere else')
  const mine = stateOf(A)
  same([(await swap(A, r.id, 'before')).json.kept.side, project(A).app?.step ?? 'source', project(A).app?.features], ['before', 'source', undefined], 'taken back: at Nguồn, as it was')
  await api('PATCH', `${base}/${A}/early`, { features: 'Tóc ngắn' })
  look = await looked(A)
  same([look.side, look.since, look.early.features], ['before', ['features'], 'Tóc dài'], 'the other way round it is the same')
  same([(await swap(A, r.id, 'before')).status, project(A).app.features], [200, 'Tóc ngắn'], 'twice changes nothing')
  same([(await swap(A, r.id, 'after')).status, stateOf(A)], [200, mine], 'brought back, with what the user had changed')
  same(fs.readdirSync(path.join(folderOf(A), 'images'), { recursive: true }).filter((f) => f.endsWith('.png')).length, 8, 'its files stayed')
  same(fs.readdirSync(folderOf(A)).filter((f) => f.startsWith('project.')).sort(), ['project.json', 'project.prev.json', 'project.request.json'], 'three states of it on the disk, and nothing left of the changes')
  // A request that waits for the agent, and an agent at work.
  const next = await copied(A, 'free', { text: 'x' })
  same(code(await swap(A, r.id, 'before')), 'request_waiting', 'not while a request of it waits')
  await agent('begin', next.url, next.id)
  same([code(await swap(A, r.id, 'before')), stateOf(A)], ['locked', mine], 'not while the agent works')
  await api('POST', `${base}/requests/${next.id}/cancel`, {})
  same([code(await swap(A, r.id, 'before')), await keptOf(A), stateOf(A)], ['nothing_kept', undefined, mine], 'nor when another job began since')
  await api('PATCH', `${base}/${A}/early`, { features: '' })

  // ---- HU8: two pictures marked, one comes back as it was
  await api('PATCH', `${base}/${A}/early`, { marks: { seq: 2, items: ['head-front', 'body-left'].map((key, i) => ({ id: 'n' + (i + 1), key, type: 'pin', color: '#ff5a5f', points: [[10, 10]], note: 'x' })) } })
  r = await copied(A, 'image-fix')
  await agent('begin', r.url, r.id)
  await register(folderOf(A), imagesConfig({ 'head-front': 0x40, 'body-left': 0x99 })) // the head has the bytes it had
  run = await agent('complete', r.url, r.id)
  same([run.code, JSON.parse(run.out)], [0, { ok: true, step: 'images', same: ['head-front'] }], 'complete: the agent is told which one came back as it was ' + run.err)
  same([(await lastOf(A)).same, JSON.parse(fs.readFileSync(path.join(store, 'request.json'), 'utf8')).ended[0].same], [['head-front'], ['head-front']], 'the row and the saved job name it too')

  // ---- fail: kept until closed; what the agent saved stays (the kit's fail does not restore)
  r = await copied(A, 'models')
  same((await agent('begin', r.url, r.id)).code, 0, 'fail: begin')
  await updateCharacter(folderOf(A), (p) => void (p.name = 'agent đã sửa'))
  run = await agent('fail', r.url, r.id, '--reason', 'Tripo hết lượt')
  same(run.code, 0, 'fail: exit 0')
  now = await current()
  same([now.stage, now.error.message, now.stale], ['failed', 'Tripo hết lượt', false], 'fail: failed with the reason, never stale')
  same([project(A).name, fs.existsSync(path.join(folderOf(A), 'project.request.json'))], ['agent đã sửa', true], 'fail: the agent\'s save stays, and so does the state from before')
  const [failedAt, begunAt] = [stateOf(A), stateOf(A, 'project.request.json')]
  same([(await swap(A, r.id, 'before')).status, stateOf(A), await current(), (await keptOf(A)).end], [200, begunAt, null, 'failed'], 'fail: taken back byte for byte, and the failure is closed')
  same([(await swap(A, r.id, 'after')).status, stateOf(A)], [200, failedAt], 'fail: and what the agent had saved again')
  same((await api('PATCH', `${base}/${A}`, { name: 'Yêu cầu A' })).status, 200, 'fail: the character is writable again')
  for (const cmd of ['begin', 'progress', 'complete']) same((await agent(cmd, r.url, r.id)).code, 1, `fail: ${cmd} refused (bad_stage)`)
  same(code(await api('POST', `${base}/requests`, { characterId: B, kind: 'images', preview: true })), undefined, 'fail: a draft for another character is allowed')
  same((await api('POST', `${base}/requests/${r.id}/dismiss`, {})).status, 200, 'dismiss: the user closes the failure')
  ok(await keptOf(A), 'dismiss: it can still be taken back')
  same(await current(), null, 'dismiss: no request')
  same((await agent('progress', r.url, r.id)).code, 1, 'dismiss: a report on it is refused')
  same((await api('POST', `${base}/requests/${r.id}/dismiss`, {})).status, 200, 'dismiss again: nothing to close, no error')

  // ---- kit quirks: fail and complete are taken while copied; cancel on a failure closes it
  const earlier = await keptOf(A)
  r = await copied(A, 'models')
  same((await agent('fail', r.url, r.id, '--reason', 'chưa bắt đầu')).code, 0, 'quirk: fail while copied')
  same((await current()).stage, 'failed', 'quirk: failed without begin')
  same((await api('POST', `${base}/requests/${r.id}/cancel`, {})).status, 200, 'quirk: cancel closes a failure')
  same((await agent('begin', r.url, r.id)).code, 1, 'quirk: ended as dismissed, not stopped (exit 1)')
  same((await keptOf(A)).id, earlier.id, 'the agent never began it: the job before it can still be taken back')
  r = await copied(A, 'image-fix')
  same((await agent('complete', r.url, r.id)).code, 0, 'quirk: complete while copied (image-fix has no done-check)')
  same([await current(), project(A).app.step], [null, 'images'], 'quirk: image-fix keeps the step')

  // ---- HU10: the two states change places, stopped at each point of it. The store alone, in a folder of its own.
  {
    const root = path.join(home, 'stops'), shelf = shelfOf(root)
    const nameOf = async (c, which) => ((b) => b && JSON.parse(b).name)(await c.state(which))
    const after = async (c, what) => {
      const again = new RequestStore(shelf), [, k] = [...(await again.keptJobs())].find(([id]) => id === c.id), said = await again.lookBack(c.id)
      same([await nameOf(c), await nameOf(c, 'project.request.json')], k.side === 'before' ? ['trước', 'sau'] : ['sau', 'trước'], what + ': which one the character has is said truly')
      same([said.side, said.project.name, said.other.name], [k.side, await nameOf(c), await nameOf(c, 'project.request.json')], what + ': and shown so')
      const to = k.side === 'before' ? 'after' : 'before'
      await again.takeBack(c.id, { id: k.id, to })
      same([await nameOf(c), (await again.keptJobs()).get(c.id).side, fs.readdirSync(c.folder).filter((f) => f.startsWith('project.')).length], [to === 'before' ? 'trước' : 'sau', to, 3], what + ': and it goes on from there')
      return k.side
    }
    const made = async () => {
      const requests = new RequestStore(shelf), id = await createCharacter(shelf, { name: 'trước' }), c = shelf.character(id)
      const asked = await requests.create({ characterId: id, kind: 'free', input: { text: 'x' }, project: (await readProject(c)).project })
      await requests.begin(asked.id)
      await updateCharacter(c, (p) => void (p.name = 'sau'), { root })
      await requests.fail(asked.id, 'x')
      await requests.dismiss(asked.id)
      return { requests, c, job: asked.id }
    }
    const real = { rename: fs.promises.rename, keepPaper: shelf.keepPaper }
    const refuse = (when) => (fs.promises.rename = async (a, b) => { if (when(path.basename(a), path.basename(b))) throw Object.assign(Error('made up'), { code: 'ENOSPC' }); return real.rename(a, b) })
    const stopped = async (what, how, side) => {
      const { requests, c, job } = await made()
      how(shelf)
      await requests.takeBack(c.id, { id: job, to: 'before' }).catch(() => {})
      fs.promises.rename = real.rename
      delete shelf.keepPaper
      same(await after(c, what), side, what + ': the side it was left on')
    }
    await stopped('the first paper is not written', () => (shelf.keepPaper = async () => { throw Error('made up') }), 'after')
    await stopped('nothing can be put aside', () => refuse((a, b) => b === 'project.aside.json'), 'after')
    await stopped('the first change is refused', () => refuse((a, b) => a === 'project.request.json'), 'after')
    await stopped('the second change is refused', () => refuse((a) => a === 'project.aside.json'), 'before')
    let papers = 0
    await stopped('the last paper is not written', () => (shelf.keepPaper = async function (...a) { if (papers++) throw Error('made up'); return real.keepPaper.apply(this, a) }), 'before')
    // One that cannot be read does not take the place of one that can.
    const { requests, c, job } = await made()
    fs.writeFileSync(path.join(c.folder, 'project.request.json'), '{"broken')
    same([await requests.takeBack(c.id, { id: job, to: 'before' }).catch((e) => e.code), await nameOf(c)], ['broken', 'sau'], 'a broken state is not brought in')
  }

  // ---- stop from the Studio while the agent works: the character goes back
  r = await copied(A, 'models')
  await agent('begin', r.url, r.id)
  await agent('progress', r.url, r.id, '--step', '1/4')
  await updateCharacter(folderOf(A), (p) => void (p.name = 'agent làm dở'))
  same((await api('POST', `${base}/requests/${r.id}/cancel`, {})).status, 200, 'stop: 200')
  same([project(A).name, await current()], ['Yêu cầu A', null], 'stop: the character is back as it was at begin')
  same(JSON.parse(fs.readFileSync(path.join(folderOf(A), 'project.prev.json'), 'utf8')).name, 'agent làm dở', 'stop: the agent\'s state is the previous generation')
  run = await agent('progress', r.url, r.id, '--line', 'x')
  same([run.code, /Stopped/.test(run.err)], [2, true], 'stop: the agent is told to stop (exit 2)')

  // ---- take back while copied
  r = await copied(B, 'images')
  same((await api('POST', `${base}/requests/${r.id}/cancel`, {})).status, 200, 'take back: 200')
  same([(await agent('begin', r.url, r.id)).code, await current()], [2, null], 'take back: begin answers stopped')

  // ---- remake
  same(code(await api('POST', `${base}/${B}/remake`, { from: 'images', copy: false })), 'bad_request', 'remake: not from a step not reached')
  r = await copied(A, 'models')
  await agent('begin', r.url, r.id)
  same(code(await api('POST', `${base}/${A}/remake`, { from: 'source', copy: false })), 'locked', 'remake: refused on the locked character')
  const copy = await api('POST', `${base}/${A}/remake`, { from: 'source', copy: true })
  same([copy.status, copy.json.step, copy.json.id !== A], [201, 'source', true], 'remake: a copy is made while locked')
  await api('POST', `${base}/requests/${r.id}/cancel`, {})
  // A failure, so that there is something to take back.
  r = await copied(A, 'models')
  await agent('begin', r.url, r.id)
  await agent('fail', r.url, r.id, '--reason', 'x')
  await api('POST', `${base}/requests/${r.id}/dismiss`, {})
  const keptBefore = (await keptOf(A)).end
  const back = await api('POST', `${base}/${A}/remake`, { from: 'source', copy: false })
  same([back.status, back.json.step, project(A).app.step], [200, 'source', 'source'], 'remake: back to Nguồn')
  same([keptBefore, back.json.kept, fs.existsSync(path.join(folderOf(A), 'project.request.json'))], ['failed', undefined, false], 'remake: nothing of the job before is left to take back')
  ok(fs.existsSync(path.join(folderOf(A), 'project.prev.json')), 'remake: the state before is the previous generation')

  // ---- the free request with the picture of the view
  r = await copied(B, 'free', { skill: 'color', text: 'Tóc đỏ hơn', attach: true })
  same(r.request.input, { skill: 'color', text: 'Tóc đỏ hơn', attach: true }, 'free: its input')
  ok(/Tóc đỏ hơn/.test(r.text) && /picture of the current screen is attached/.test(r.text), 'free: the text names the change and the picture')
  const shot = sample.png(32, 18, 0x66)
  const put = await api('PUT', `${base}/requests/${r.id}/attachment`, new Uint8Array(shot), { 'Content-Type': 'image/png' })
  same([put.status, put.json], [200, { ok: true, name: 'screen.png' }], 'free: the picture is taken')
  const kept = path.join(folderOf(B), 'work', 'requests', r.id, 'screen.png')
  same(sha(fs.readFileSync(kept)), sha(shot), 'free: the picture is kept with the character, byte for byte')
  same(code(await api('PUT', `${base}/requests/${r.id}/attachment`, new Uint8Array(Buffer.from('not a picture')), { 'Content-Type': 'image/png' })), 'bad_request', 'free: other bytes are refused')
  same(code(await api('PUT', `${base}/requests/r_0000000000/attachment`, new Uint8Array(shot), { 'Content-Type': 'image/png' })), 'not_found', 'free: a picture for another request is refused')
  run = await agent('begin', r.url, r.id)
  const freePlan = JSON.parse(run.out)
  same(freePlan.attachments.map((f) => path.resolve(f).toLowerCase()), [kept.toLowerCase()], 'free: begin lists the picture for the agent')
  same((await agent('complete', r.url, r.id)).code, 1, 'free: complete needs a review VRM')
  await api('POST', `${base}/requests/${r.id}/cancel`, {})

  // ---- HU11: the head built again, with what to change and the picture of the view
  {
    const id = (await api('POST', base, { name: 'Dựng lại' })).json.id, words = 'Cằm tròn hơn.\nMái ngắn hơn "một chút"'
    await updateCharacter(folderOf(id), sample.models)
    const plain = await copied(id, 'regenerate', { part: 'head', note: '', attach: false })
    same([plain.request.input, /What to change|attachments/.test(plain.text)], [{ part: 'head' }, false], 'build again: nothing of it without words or a picture')
    same(JSON.parse((await agent('begin', plain.url, plain.id)).out).attachments, undefined, 'build again: no picture')
    await api('POST', `${base}/requests/${plain.id}/cancel`, {})
    r = await copied(id, 'regenerate', { part: 'head', note: words, attach: true })
    same(r.request.input, { part: 'head', note: words, attach: true }, 'build again: its input')
    ok(r.text.includes('Part to remake: the head\nWhat to change: ' + words + '\nA picture of the current screen is attached'), 'build again: the words as they were written: ' + r.text)
    same((await api('PUT', `${base}/requests/${r.id}/attachment`, new Uint8Array(shot), { 'Content-Type': 'image/png' })).status, 200, 'build again: the picture is taken')
    const plan = JSON.parse((await agent('begin', r.url, r.id)).out)
    same([plan.input.note, plan.attachments.length, sha(fs.readFileSync(plan.attachments[0]))], [words, 1, sha(shot)], 'build again: begin gives the agent the words and the one picture')
    await updateCharacter(folderOf(id), (p, f) => void sample.addCandidate(p, f, 'head'))
    same([(await agent('complete', r.url, r.id)).code, project(id).app.step], [0, 'candidates'], 'build again: done, and nothing is approved by it')
  }

  // ---- the time limit: take back
  r = await copied(A, 'images')
  await agent('begin', r.url, r.id)
  await updateCharacter(folderOf(A), (p) => void (p.name = 'agent bỏ dở'))
  age()
  now = await current()
  same([now.stage, now.stale], ['lock', true], 'time limit: the locked request is stale')
  same((await api('GET', base)).json.find((c) => c.id === A).job.stale, true, 'time limit: the list shows it')
  same(code(await api('PATCH', `${base}/${A}`, { name: 'x' })), 'locked', 'time limit: still locked until the user chooses')
  same((await api('POST', `${base}/requests/${r.id}/cancel`, {})).status, 200, 'time limit: take back')
  same([project(A).name, await current()], ['Yêu cầu A', null], 'time limit: taken back, the character as it was')
  // ---- the time limit: a report clears it
  r = await copied(A, 'images')
  age()
  same((await current()).stale, true, 'time limit: a copied request goes stale too')
  same((await agent('begin', r.url, r.id)).code, 0, 'time limit: the agent comes back')
  same([(await current()).stage, (await current()).stale], ['lock', false], 'time limit: begin is a sign of the agent')
  age()
  same((await agent('begin', r.url, r.id)).code, 0, 'time limit: a resumed begin')
  same((await current()).stale, false, 'time limit: a resumed begin is a sign too')
  // ---- the time limit: close keeps what the agent saved
  await updateCharacter(folderOf(A), (p) => void (p.name = 'agent làm một nửa'))
  age()
  const closed = await api('POST', `${base}/requests/${r.id}/close`, {})
  same([closed.status, closed.json, await current()], [200, null, null], 'time limit: closed')
  same([project(A).name, project(A).app.step, fs.existsSync(path.join(folderOf(A), 'project.request.json'))], ['agent làm một nửa', 'source', true], 'time limit: what the agent saved stays, the step does not move')
  const half = stateOf(A), whole = stateOf(A, 'project.request.json')
  same([(await swap(A, r.id, 'before')).status, stateOf(A), project(A).name, (await keptOf(A)).end], [200, whole, 'Yêu cầu A', 'expired'], 'time limit: a closed job is taken back byte for byte')
  same([(await swap(A, r.id, 'after')).status, stateOf(A)], [200, half], 'time limit: and what it left again')
  run = await agent('progress', r.url, r.id, '--line', 'còn sống')
  // Code cancelled, as a stop (the engine words it by code outside Japanese): the agent stops with exit 2.
  same([run.code, /Stopped/.test(run.err)], [2, true], 'time limit: the agent is told to stop ' + run.err)
  same(code(await api('POST', `${base}/requests/${r.id}/close`, {})), 'not_found', 'time limit: closing again finds nothing')
  r = await copied(B, 'images')
  age()
  same((await api('POST', `${base}/requests/${r.id}/close`, {})).status, 200, 'time limit: a stale copied request closes')
  same((await agent('begin', r.url, r.id)).code, 2, 'time limit: its begin is told to stop')

  // Wizard jobs use the ticket from the command, never the fallback for a lost command.
  const W = (await api('POST', base, { name: 'Wizard' })).json.id
  const wizard = `${base}/${W}/wizard`
  const graph = async () => (await api('GET', wizard)).json
  const change = async (action, fields = {}) => {
    const revision = (await graph()).revision
    const response = await api('POST', wizard, { action, revision, ...fields })
    same(response.status, 200, `Wizard: ${action} ${JSON.stringify(response.json)}`)
  }
  same((await api('PUT', `${base}/${W}/early/source`, sample.png(), { 'X-Filename': 'source.png' })).status, 200, 'Wizard: source')
  await change('start')
  const portrait = sample.png(12, 14, 0x51)
  const { picture } = (await api('PUT', wizard + '/pictures', portrait)).json
  const note = 'Giữ nguyên màu tóc'
  await change('reference', { picture, note })
  await change('submit', { node: 'ideation' })
  await change('approve', { node: 'ideation', comparison: (await graph()).nodes.ideation.comparison.id })
  await change('queue', { node: 'preview' })
  const ask = async () => copied(W, 'images', { wizard: { revision: (await graph()).revision, node: 'preview' } })
  r = await ask()
  same((await agent('begin', r.url, W, 'images')).code, 1, 'Wizard: no claim by character id')
  same((await current()).stage, 'copied', 'Wizard: the ticket is still waiting')
  run = await agent('begin', r.url, r.id)
  same(run.code, 0, 'Wizard: begin ' + run.err)
  const job = JSON.parse(run.out)
  const work = path.resolve(job.character.folder)
  same(work, path.join(store, 'wizard', W, 'jobs', r.id, W), 'Wizard: the CLI hands out only the private folder')
  same(job.input.wizard.notes, [{ label: 'reference-1', note }], 'Wizard: the note goes with its picture')
  const instruction = job.input.wizard.instruction
  ok(r.text.includes(instruction) && instruction.includes('full path') && instruction.includes('paid operation or external upload'), 'Wizard: the same limits in the request and in begin')
  same(job.attachments.map(f => path.relative(work, f)), [path.join('work', 'requests', r.id, 'reference-1.png')], 'Wizard: local attachment')
  same(sha(fs.readFileSync(job.attachments[0])), sha(portrait), 'Wizard: the reference that was supplied')
  const original = stateOf(W)
  await register(work, imagesConfig())
  same(stateOf(W), original, 'Wizard: the image registration has not touched the live character')
  const resumed = JSON.parse((await agent('begin', r.url, r.id)).out)
  same([resumed.resumed, resumed.character, resumed.attachments], [true, job.character, job.attachments], 'Wizard: recover the same job with its pictures')
  age()
  same((await api('POST', `${base}/requests/${r.id}/close`, {})).status, 200, 'Wizard: close the overdue job')
  same([stateOf(W), fs.existsSync(work), (await graph()).queue.length], [original, false, 1], 'Wizard: discard the unfinished result, keep the intention')
  const recent = async () => (await api('GET', base)).json.find(c => c.id === W).ended[0]
  const overdue = await recent()
  same([overdue.end, overdue.discarded], ['expired', true], 'Wizard: an overdue job records that its work was discarded')
  same((await agent('complete', r.url, r.id)).code, 2, 'Wizard: the late worker is stopped')
  r = await ask()
  same((await agent('begin', r.url, r.id)).code, 0, 'Wizard: start again')
  same((await agent('fail', r.url, r.id, '--reason', 'source missing')).code, 0, 'Wizard: report a failure')
  same((await api('POST', `${base}/requests/${r.id}/dismiss`, {})).status, 200, 'Wizard: dismiss the failure')
  const failure = await recent()
  same([failure.end, failure.discarded, stateOf(W)], ['failed', true, original], 'Wizard: a failure leaves the character as it was')
  r = await ask()
  const again = JSON.parse((await agent('begin', r.url, r.id)).out)
  ok(again.character.folder !== job.character.folder, 'Wizard: a new folder on retry')
  await register(again.character.folder, imagesConfig())
  run = await agent('complete', r.url, r.id)
  same(run.code, 0, 'Wizard: complete ' + run.err)
  same([project(W).app.step, (await graph()).queue.length, await current()], ['images', 0, null], 'Wizard: publish once and remove the intention')

  // ---- errors
  r = await copied(B, 'images')
  run = await agent('progress', r.url, 'r_0000000000')
  same([run.code, /not found/i.test(run.err)], [1, true], 'error: a wrong request id ' + run.err)
  same((await agent('begin', r.url, 'nope')).code, 1, 'error: a malformed id')
  same((await agent('begin', r.url, B, 'models')).code, 1, 'error: the character\'s request is of another kind')
  run = await agent('begin', r.url, B, 'images')
  same([run.code, JSON.parse(run.out).request], [0, r.id], 'begin by character id and kind (the text lost its command)')
  same(code(await api('POST', `${base}/requests/r_0000000000/cancel`, {})), 'not_found', 'error: the screen cancels an unknown request')
  same((await api('GET', `/studio-api/v1/projects/p-unknown/avatars/requests/current`)).status, 404, 'error: an unknown project')
  await api('POST', `${base}/requests/${r.id}/cancel`, {})
  await view.close()
  servers.pop()
  run = await agent('status', callback)
  same([run.code, /not running/.test(run.err)], [2, true], 'error: the server is down (exit 2) ' + run.err)

  // ---- the local API's own refusal, as the agent prints it ({code, requestId} has no message)
  await wait(300) // the preview server's last index write
  const { LocalStore } = await import('../apps/api/local.ts')
  const { start } = await import('../apps/api/server.ts')
  const s = await LocalStore.open(home)
  const http = await start(s, [P], apiPort)
  try {
    const local = `http://127.0.0.1:${apiPort}${base}`
    run = await agent('status', local)
    same([run.code, run.out.trim()], [0, 'null'], 'local API: the agent reads the owner key and asks')
    const elsewhere = fs.mkdtempSync(path.join(tmp, 'other-home-'))
    run = await new Promise((done) =>
      execFile(process.execPath, [path.join(ROOT, 'pipelines/avatar/agent-session.mjs'), 'status', local], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: { ...process.env, AAA_HOME: elsewhere } }, (e, out, err) =>
        done({ code: e ? (e.code ?? 1) : 0, out, err }),
      ),
    )
    same([run.code, run.err.trim()], [1, 'UNAUTHORIZED (HTTP 401)'], 'local API: without the key the agent names the code, not a bare status')
  } finally {
    await new Promise((done) => http.close(done))
    await s.close()
  }
} finally {
  for (const v of servers) await v.close().catch(() => {})
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
}
console.log(`avatar-requests: ${checks} checks OK`)
