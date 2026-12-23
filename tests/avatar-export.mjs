// Round A6 of docs/planning/charakuru.md: the exported VRM opens in the kit and in the Studio. Node only, no browser,
// no network beyond 127.0.0.1, no paid service. Starts the avatar engine (apps/api/avatar/server.mjs) on a free port with
// a temporary data folder, takes one character through steps 5-7 the way the workshop does, with a real VRM made in
// code (packages/avatar/sample-vrm.mjs) as what the agent hands back:
//   rig          the agent's `rig` request (begin, the review VRM registered, complete): the character is at Rig and its
//                VRM loads with three-vrm: humanoid, springs, no expressions yet
//   expressions  the agent's `expressions` request: the review VRM now has 13 expressions; the character is at Biểu cảm
//   the user     gaze range 1.5 (Biểu cảm), Thông tin VRM filled in, Sang Chạy thử, Hoàn tất; two windows and a script
//                that save at the same moment all keep their change
//   export.vrm   in the Studio: GLTFLoader + VRMLoaderPlugin (@pixiv/three-vrm, the Studio's copy) read the humanoid
//                bones, the 13 expressions, the bone lookAt scaled by the gaze range, the springs and the meta, which
//                equals Thông tin VRM; the workshop's player (packages/avatar/preview-avatar.mjs) plays the walk VRMA on it
//                in the engine: inspectMToonVRM, verify-vrm-expressions, verify-gaze, verify-springs; the mesh buffer is
//                the review VRM's byte for byte (only the JSON meta and lookAt change)
//                in the kit (D:\METAGRIT\charakuru, read only; skipped when the folder is not on the machine): the kit's
//                own verify-vrm-expressions, verify-gaze and verify-springs scripts with its bundled three-vrm, and its
//                review-vrm.mjs inspectMToonVRM and finalizeVRM
//   .charakit    the kit's and the engine's unpackProject / validateProject accept it; imported through the engine it
//                makes a new character with the same files (every sha256, on disk too), still finished; the imported
//                character exports the same .charakit files and the same VRM bytes
//   node tests/avatar-export.mjs
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import * as sample from './lib/avatar-sample.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const KIT = process.env.AVATAR_KIT ?? 'D:/METAGRIT/charakuru'
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-export-'))
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-export-files-'))
process.env.CHARAKURU_DATA_DIR = data
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const { inspectMToonVRM } = await import('../packages/avatar/mtoon-vrm.mjs')
const { unpackProject, validateProject } = await import('../packages/avatar/project.mjs')
const { verifyVRMExpressions } = await import('../pipelines/avatar/verify-vrm-expressions.mjs')
const { verifyGaze } = await import('../pipelines/avatar/verify-gaze.mjs')
const { verifyExportSprings } = await import('../pipelines/avatar/verify-springs.mjs')
const THREE = await import('three')
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
const { VRMLoaderPlugin } = await import('@pixiv/three-vrm')
const { PreviewAvatar } = await import('../packages/avatar/preview-avatar.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const say = (...a) => console.log('[avatar-export]', ...a)

const port = await new Promise((done) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port
    s.close(() => done(p))
  })
})
const base = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, [path.join(ROOT, 'apps/api/avatar/server.mjs')], { env: { ...process.env, PORT: String(port), CHARAKURU_DATA_DIR: data }, stdio: ['ignore', 'pipe', 'pipe'] })
let serverLog = ''
server.stdout.on('data', (b) => (serverLog += b))
server.stderr.on('data', (b) => (serverLog += b))
await new Promise((done, fail) => {
  const t = setTimeout(() => fail(Error('the engine server did not start: ' + serverLog)), 15000)
  server.stdout.on('data', () => serverLog.includes('avatar API') && (clearTimeout(t), done()))
  server.on('exit', (c) => fail(Error('the engine server stopped: ' + c + ' ' + serverLog)))
})
async function api(method, route, body) {
  const raw = body instanceof Uint8Array
  const r = await fetch(base + route, { method, headers: { connection: 'close', ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) })
  const type = r.headers.get('content-type') || ''
  return { status: r.status, json: type.includes('json') ? await r.json() : null, bytes: type.includes('json') ? null : Buffer.from(await r.arrayBuffer()), disposition: r.headers.get('content-disposition') }
}
function agent(...args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipelines/avatar/agent-session.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000 })
  return { code: r.status, out: r.stdout, err: r.stderr }
}
const folderOf = (id) => path.join(data, 'characters', id)
const project = (id) => JSON.parse(fs.readFileSync(path.join(folderOf(id), 'project.json'), 'utf8'))
/** The agent's side of one request: begin, the work, progress, complete. */
async function request(id, kind, work) {
  const made = await api('POST', '/api/requests', { characterId: id, kind })
  same(made.status, 201, `${kind}: copied ` + JSON.stringify(made.json))
  same(agent('begin', base, made.json.request.id).code, 0, `${kind}: begin`)
  await work()
  same(agent('progress', base, made.json.request.id, '--step', '1/1', '--line', 'xong').code, 0, `${kind}: progress`)
  const done = agent('complete', base, made.json.request.id)
  same(done.code, 0, `${kind}: complete ${done.err}`)
}
/** The GLB's chunks: the JSON and the binary buffer. */
function chunks(bytes) {
  const b = Buffer.from(bytes)
  const jl = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + jl).toString('utf8')), bin: b.subarray(28 + jl) }
}
const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
/** Load a VRM as the Studio does: three's GLTFLoader with three-vrm's plugin. */
async function studioLoad(bytes) {
  const loader = new GLTFLoader()
  loader.register((parser) => new VRMLoaderPlugin(parser))
  return (await loader.parseAsync(buffer(bytes), '')).userData.vrm
}
const REQUIRED = ['hips', 'spine', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand']
const FACES = ['happy', 'angry', 'sad', 'relaxed', 'surprised', 'aa', 'ih', 'ou', 'ee', 'oh', 'blink', 'blinkLeft', 'blinkRight']
const PLAN = { version: 1, targets: [{ mesh: 'Body', mode: 'spring', source: 'hair', chains: ['Tóc'] }] }
const report = {}

try {
  // ---- A character brought to Tỉ lệ (steps 1-4 are rounds A4 and A5: their data as the engine test's sample).
  const A = (await api('POST', '/api/characters', { name: 'Hạ Tuyết' })).json.id
  await updateCharacter(folderOf(A), (p, f) => {
    sample.models(p, f)
    sample.materials(p, f)
    p.app = { ...p.app, step: 'proportion' }
  })
  same((await api('GET', `/api/characters/${A}`)).json.step, 'proportion', 'the character is at Tỉ lệ')

  // ---- Step 4 → 5: the agent's rig request hands back a review VRM with bones and springs, no faces yet.
  await request(A, 'rig', () => updateCharacter(folderOf(A), (p, f) => sample.rig(p, f, sampleVRM({ name: 'Hạ Tuyết', expressions: false }))))
  let detail = (await api('GET', `/api/characters/${A}`)).json
  same([detail.step, detail.level], ['rig', 3], 'rig: at Rig, level 3')
  ok(detail.files.vrm, 'rig: the detail names the review VRM')
  const rigged = (await api('GET', detail.files.vrm.replace(/\?.*/, ''))).bytes
  let vrm = await studioLoad(rigged)
  same(REQUIRED.filter((b) => !vrm.humanoid.getRawBoneNode(b)), [], 'rig: every required humanoid bone')
  same([vrm.expressionManager?.expressions.length ?? 0, vrm.springBoneManager.joints.size > 0], [0, true], 'rig: springs, no expressions yet')

  // ---- Step 5 → 6: the expressions request puts the faces on the body.
  await request(A, 'expressions', () => updateCharacter(folderOf(A), (p, f) => sample.expressions(p, f, sampleVRM({ name: 'Hạ Tuyết' }))))
  detail = (await api('GET', `/api/characters/${A}`)).json
  same([detail.step, detail.level, detail.integrated], ['expressions', 4, true], 'expressions: at Biểu cảm, integrated')
  const review = (await api('GET', detail.files.vrm.replace(/\?.*/, ''))).bytes
  same((await studioLoad(review)).expressionManager.expressions.map((e) => e.expressionName).sort(), [...FACES].sort(), 'expressions: 13 on the review VRM')

  // ---- The user: the gaze range (Biểu cảm), Thông tin VRM, Sang Chạy thử, Hoàn tất.
  same((await api('PATCH', `/api/characters/${A}/gaze`, { scale: 1.5 })).json, { gazeScale: 1.5 }, 'gaze range saved')
  const info = { name: 'Hạ Tuyết', author: 'Vesper Studio', version: '1.2', contact: 'https://example.test/ha-tuyet', avatar: 'onlyAuthor', commercial: 'personalProfit', modify: 'allowModification', credit: 'unnecessary' }
  same((await api('PATCH', `/api/characters/${A}/info`, info)).json.info, info, 'Thông tin VRM saved')
  // Two windows and a script of the agent at the same moment: nobody is refused and every change is kept.
  const PATCH = (what, body) => api('PATCH', `/api/characters/${A}/${what}`, body).then((r) => r.json?.error?.code ?? r.status)
  same(
    await Promise.all([PATCH('info', { author: 'Cửa sổ 1' }), PATCH('gaze', { scale: 2 }), updateCharacter(folderOf(A), (p) => void (p.app.features = 'tóc dài')).then((r) => r.saved)]),
    [200, 200, true],
    'saves at the same moment',
  )
  same([project(A).vrmMetadata.authors, project(A).gazeScale, project(A).app.features], [['Cửa sổ 1'], 2, 'tóc dài'], 'every one of them is kept')
  same(await Promise.all([PATCH('info', { author: info.author }), PATCH('gaze', { scale: 1.5 })]), [200, 200], 'and back')
  same((await api('GET', `/api/characters/${A}/export.vrm`)).json?.error?.code, 'not_finished', 'export.vrm before Hoàn tất is refused')
  const step = (to) => api('POST', `/api/characters/${A}/${to}`, {})
  const [tested] = await Promise.all([step('review'), PATCH('info', { version: '1.1' })])
  same(tested.json?.step, 'review', 'Sang Chạy thử')
  const [finished] = await Promise.all([step('finish'), PATCH('info', { version: info.version })])
  same([finished.json?.finished, project(A).app.finished, project(A).vrmMetadata.version], [true, true, info.version], 'Hoàn tất, beside a change of Thông tin VRM')

  // ---- Xuất VRM.
  const exported = await api('GET', `/api/characters/${A}/export.vrm`)
  same(exported.status, 200, 'export.vrm: 200')
  ok(/filename\*=UTF-8''H%E1%BA%A1/.test(exported.disposition ?? ''), 'export.vrm: named after the character: ' + exported.disposition)
  const final = new Uint8Array(exported.bytes)
  fs.writeFileSync(path.join(out, 'export.vrm'), final)
  fs.writeFileSync(path.join(out, 'plan.json'), JSON.stringify(PLAN))

  // In the Studio: three-vrm.
  vrm = await studioLoad(final)
  const meta = vrm.meta
  same(
    [meta.metaVersion, meta.name, meta.authors, meta.version, meta.contactInformation, meta.avatarPermission, meta.commercialUsage, meta.modification, meta.creditNotation, meta.licenseUrl],
    ['1', info.name, [info.author], info.version, info.contact, info.avatar, info.commercial, info.modify, info.credit, 'https://vrm.dev/licenses/1.0/'],
    'studio: the meta equals Thông tin VRM',
  )
  const bones = Object.keys(vrm.humanoid.humanBones)
  same(REQUIRED.filter((b) => !bones.includes(b)), [], 'studio: every required humanoid bone')
  ok(['leftEye', 'rightEye', 'neck', 'chest', 'leftShoulder', 'rightShoulder', 'leftToes', 'rightToes'].every((b) => bones.includes(b)), 'studio: eyes, neck, chest, shoulders, toes')
  same(vrm.expressionManager.expressions.map((e) => e.expressionName).sort(), [...FACES].sort(), 'studio: the 13 expressions')
  const ap = vrm.lookAt.applier
  same([ap.rangeMapHorizontalOuter.outputScale, ap.rangeMapHorizontalInner.outputScale, ap.rangeMapVerticalUp.outputScale, ap.rangeMapVerticalDown.outputScale], [18, 15, 15, 15], 'studio: the lookAt scaled by the gaze range 1.5')
  same(vrm.springBoneManager.joints.size, 3, 'studio: the hair chain')
  report.studio = { bones: bones.length, expressions: FACES.length, springJoints: vrm.springBoneManager.joints.size, meta: { name: meta.name, authors: meta.authors } }
  // The workshop's player: the VRM, then the walk of Chạy thử.
  const player = new PreviewAvatar({ scene: new THREE.Scene() })
  player.setActive(true)
  try {
    ok(await player.loadVRM(new File([final], 'export.vrm')), 'studio: the workshop player loads the VRM')
    const walk = fs.readFileSync(path.join(ROOT, 'packages/avatar/assets/elyth-base-walk.vrma'))
    ok(await player.loadVRMA(new File([walk], 'elyth-base-walk.vrma')), 'studio: the walk VRMA binds to it')
    const foot = player.vrm.humanoid.getNormalizedBoneNode('leftUpperLeg')
    const rest = foot.quaternion.clone()
    player.play()
    for (let i = 0; i < 20; i++) player.tick(1 / 60)
    ok(foot.quaternion.angleTo(rest) > 0.01, 'studio: the walk moves the legs')
    player.vrm.expressionManager.setValue('aa', 1)
    player.vrm.update(0)
    ok(player.model.getObjectsByProperty('isMesh', true).some((m) => m.morphTargetInfluences?.some((v) => v > 0)), 'studio: an expression moves the face')
  } finally {
    player.dispose()
  }

  // In the engine: its validators.
  same(inspectMToonVRM(final).mtoon, 4, 'engine: MToon on every material')
  const expressions = await verifyVRMExpressions(final, { expected: FACES })
  same(expressions.expressions.length, FACES.length, 'engine: verify-vrm-expressions')
  const gaze = await verifyGaze(final)
  ok(gaze.pupilVertices > 0 && gaze.toCharacterLeft.left > 15, 'engine: verify-gaze, the eyes turn further with the range: ' + JSON.stringify(gaze))
  const springs = await verifyExportSprings(final, PLAN)
  same([springs.chains, springs.targets[0].mesh], [1, 'Body'], 'engine: verify-springs')
  same(sha(chunks(final).bin), sha(chunks(review).bin), 'engine: the mesh buffer is the review VRM\'s, byte for byte')
  report.engine = { expressions: expressions.expressions.length, maxLinearError: expressions.maxLinearError, gaze, springs: springs.chainResponses }

  // In the kit, when it is on the machine: its own scripts and its bundled three-vrm, on the exported file.
  const kitHere = fs.existsSync(path.join(KIT, 'RELEASE-MANIFEST.json'))
  if (kitHere) {
    const kitScript = (name, ...args) => {
      const r = spawnSync(process.execPath, [path.join(KIT, 'scripts', name), ...args], { cwd: out, encoding: 'utf8', timeout: 60000 })
      assert.equal(r.status, 0, `kit ${name}: ${r.stderr}`)
      return JSON.parse(r.stdout)
    }
    const kitExpressions = kitScript('verify-vrm-expressions.mjs', path.join(out, 'export.vrm'))
    same(kitExpressions.expressions.map((e) => e.name).sort(), [...FACES].sort(), 'kit: verify-vrm-expressions')
    const kitGaze = kitScript('verify-gaze.mjs', path.join(out, 'export.vrm'))
    same(kitGaze, gaze, 'kit: verify-gaze reads the same turns')
    same(kitScript('verify-springs.mjs', path.join(out, 'export.vrm'), path.join(out, 'plan.json')).chains, 1, 'kit: verify-springs')
    const kitVrm = await import(pathToFileURL(path.join(KIT, 'public/review-vrm.mjs')).href)
    const { inspectMToonVRM: kitMToon } = await import(pathToFileURL(path.join(KIT, 'public/mtoon-vrm.mjs')).href)
    same(kitMToon(final).mtoon, 4, 'kit: inspectMToonVRM')
    same(Buffer.from(kitVrm.finalizeVRM(review, project(A).vrmMetadata, { gazeScale: 1.5 })), Buffer.from(final), 'kit: its finalizeVRM makes the same bytes')
    report.kit = { folder: KIT, expressions: kitExpressions.expressions.length }
  } else {
    say('kit folder not found (' + KIT + '): the kit\'s own scripts were not run')
    report.kit = null
  }

  // ---- Xuất .charakit, and back in through the engine.
  const kit = await api('GET', `/api/characters/${A}/export.charakit`)
  same([kit.status, kit.bytes.subarray(0, 4).toString('latin1')], [200, 'PK\x03\x04'], 'export.charakit: a zip')
  const unpacked = await unpackProject(buffer(kit.bytes))
  ok(validateProject(unpacked.project), 'engine: validateProject accepts the .charakit')
  same([unpacked.project.format, unpacked.project.app?.finished, unpacked.project.vrmMetadata.authors], ['charakit', true, [info.author]], 'the .charakit: format, finished, the VRM information')
  if (kitHere) {
    const kitProject = await import(pathToFileURL(path.join(KIT, 'public/project.mjs')).href)
    const k = await kitProject.unpackProject(buffer(kit.bytes))
    ok(kitProject.validateProject(k.project), 'kit: its unpackProject and validateProject accept the .charakit')
    same([...k.files.keys()].sort(), [...unpacked.files.keys()].sort(), 'kit: the same files as the engine reads')
  }
  const imported = await api('POST', '/api/characters/import', new Uint8Array(kit.bytes))
  same(imported.status, 201, 'import: 201 ' + JSON.stringify(imported.json))
  const B = imported.json.id
  ok(B !== A, 'import: a new character')
  const listed = (p) => [...p.assets.flatMap((a) => [a, ...(a.resources || [])]), ...p.documents, ...p.imageLibrary.versions].map((f) => [f.path, f.sha256]).sort()
  const a = project(A),
    b = project(B)
  same([b.name, b.app.step, b.app.finished, b.gazeScale, b.vrmMetadata], [a.name, 'review', true, 1.5, a.vrmMetadata], 'import: name, step, finished, gaze, VRM information')
  same(listed(b), listed(a), 'import: the same files with the same sha256')
  for (const [file, digest] of listed(b)) same(sha(fs.readFileSync(path.join(folderOf(B), file))), digest, 'import: on disk ' + file)
  const again = await api('GET', `/api/characters/${B}/export.charakit`)
  const back = await unpackProject(buffer(again.bytes))
  const digests = (u) => Object.fromEntries([...u.files].map(([k, v]) => [k, sha(v)]))
  same(digests(back), digests(unpacked), 'import: the imported character exports the same files')
  same(sha((await api('GET', `/api/characters/${B}/export.vrm`)).bytes), sha(final), 'import: and the same VRM')
  report.charakit = { bytes: kit.bytes.length, files: unpacked.files.size }
  say(`VRM ${final.length} bytes: ${bones.length} bones, ${FACES.length} expressions, meta = Thông tin VRM; .charakit ${kit.bytes.length} bytes, ${unpacked.files.size} files back in with the same sha256; kit ${kitHere ? 'checked' : 'skipped'}`)
} finally {
  server.kill()
  await new Promise((done) => (server.exitCode !== null ? done() : server.once('exit', done)))
  fs.rmSync(data, { recursive: true, force: true })
  fs.rmSync(out, { recursive: true, force: true })
}
console.log(`avatar-export: ${checks} checks passed`, JSON.stringify(report))
