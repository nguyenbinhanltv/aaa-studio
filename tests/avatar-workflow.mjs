// The Xưởng nhân vật workflow as test data (tests/fixtures/avatar-workflow.json) against the plan, the license
// page and the Charakuru kit 2.0.0. No browser, a few seconds.
//   node tests/avatar-workflow.mjs
// Always: the spec has the 7 steps and Đã xong, the 9 request kinds, the request lifecycle, remake and the save
// rules, each with its kit source; every source file is a release file listed in LICENSES/charakuru.md; every step
// label and kind is in section 2 of docs/planning/charakuru.md.
// With the kit (CHARAKURU_KIT, default D:/METAGRIT/charakuru; skipped with a note when it is not there): every source
// file matches its sha256 and holds the quoted text; the kit's own tables (steps, kinds, from/to, skills, undo,
// remake steps, stages, file names, limits, status codes) equal the spec; and the kit's request store, remake and
// save run in a temporary data root and do what the spec says. CHARAKURU_DATA_DIR points there before any kit
// module loads, so the kit's real data is never read or written.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const spec = JSON.parse(readFileSync(join(root, 'tests/fixtures/avatar-workflow.json'), 'utf8'))
const license = readFileSync(join(root, 'LICENSES/charakuru.md'), 'utf8')
const plan = readFileSync(join(root, 'docs/planning/charakuru.md'), 'utf8')
let checks = 0
const ok = (value, message) => { checks++; assert.ok(value, message) }
const same = (a, b, message) => { checks++; assert.deepEqual(a, b, message) }

/* ---------- the spec on its own ---------- */
const STEP_IDS = ['source', 'images', 'candidates', 'proportion', 'rig', 'expressions', 'review']
const KIND_NAMES = ['images', 'image-fix', 'models', 'regenerate', 'materials', 'rig', 'expressions', 'expressions-redo', 'free']
same(spec.kit, { product: 'Charakuru', version: '2.0.0', manifest: 'RELEASE-MANIFEST.json' }, 'kit version')
same(spec.steps.map((s) => s.id), [...STEP_IDS, 'finished'], 'seven steps and Đã xong, in order')
same(spec.steps.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, null], 'step numbers')
same(spec.kinds.map((k) => k.kind).sort(), [...KIND_NAMES].sort(), 'nine request kinds')
const kindOf = Object.fromEntries(spec.kinds.map((k) => [k.kind, k]))
const stepOf = Object.fromEntries(spec.steps.map((s) => [s.id, s]))
for (const s of spec.steps) {
  ok(typeof s.label === 'string' && s.label && Array.isArray(s.user) && s.user.length, `${s.id}: label and what the user does`)
  ok(typeof s.done === 'string' && s.done, `${s.id}: done-check`)
  ok(Array.isArray(s.source) && s.source.length, `${s.id}: kit source`)
  for (const k of s.requests) ok(kindOf[k]?.from === s.id, `${s.id}: request ${k} is made from this step`)
  if (s.exit) ok(s.requests.includes(s.exit) && kindOf[s.exit].to === STEP_IDS[s.n], `${s.id}: ${s.exit} moves to the next step`)
}
// Every step moves on: by its exit request, or by the user (Biểu cảm → Chạy thử, Chạy thử → Đã xong).
for (const s of spec.steps.slice(0, 7)) ok(s.exit || s.userMove, `${s.id}: how it moves on`)
same(spec.steps.filter((s) => s.userMove).map((s) => [s.id, s.userMove]), [['expressions', 'review'], ['review', 'finished']], 'the steps the user moves alone')
for (const k of spec.kinds) {
  for (const f of ['input', 'output', 'done', 'undo']) ok(typeof k[f] === 'string' && k[f], `${k.kind}: ${f}`)
  ok(stepOf[k.from], `${k.kind}: from a step`)
  ok(k.to === null || STEP_IDS.includes(k.to), `${k.kind}: to a step`)
  ok(spec.steps.some((s) => s.requests.includes(k.kind)), `${k.kind}: offered by a step`)
  ok(k.undoneBy === null ? k.to === null : kindOf[k.undoneBy]?.to === k.to, `${k.kind}: undone by a kind with the same target`)
  ok(Array.isArray(k.skills) && k.skills.length && Array.isArray(k.source) && k.source.length, `${k.kind}: skills and source`)
}
const L = spec.lifecycle
same(L.stages, ['copied', 'lock', 'run', 'failed'], 'request stages')
same(L.running, ['lock', 'run'], 'running stages')
same(L.ended, ['completed', 'cancelled', 'dismissed'], 'ended reasons')
const ACTIONS = ['preview', 'create', 'begin', 'progress', 'complete', 'fail', 'cancel', 'dismiss', 'forget']
same([...new Set(L.transitions.map((t) => t.action))], ACTIONS, 'every action of the request store')
for (const t of L.transitions) ok([...L.stages, ...L.ended, 'preview', 'same'].includes(t.to) && t.from.every((f) => f === null || L.stages.includes(f)), `transition ${t.action}`)
for (const stage of L.stages) ok(L.transitions.some((t) => t.from.includes(stage)), `a way out of ${stage}`)
for (const end of L.ended) ok(L.transitions.some((t) => t.to === end), `a way to ${end}`)
const R = spec.remake
same(R.from, STEP_IDS.slice(0, 6), 'remake starts')
same(Object.keys(R.undoOrder), R.from, 'undo order for every start')
for (const [from, kinds] of Object.entries(R.undoOrder)) {
  const at = STEP_IDS.indexOf(from)
  same([...kinds].sort(), spec.kinds.filter((k) => k.to && STEP_IDS.indexOf(k.to) > at).map((k) => k.kind).sort(), `remake from ${from} undoes the kinds after it`)
  same(kinds.map((k) => STEP_IDS.indexOf(kindOf[k].to)), kinds.map((k) => STEP_IDS.indexOf(kindOf[k].to)).sort((a, b) => b - a), `remake from ${from}: latest first`)
}
const S = spec.save
same(S.rules.map((r) => r.rule), ['files-first', 'sha256', 'atomic', 'generation', 'conflict', 'lock', 'cleanup', 'prune', 'revision'], 'save rules')

/* ---------- what the Studio added to the kit's requests (HU11): nothing without it, to the letter ---------- */
{
  const { KINDS } = await import('../apps/api/avatar/requests/registry.mjs')
  same(spec.kinds.filter((k) => k.added).map((k) => k.kind), ['regenerate', 'expressions-redo'], 'the kinds with something of the Studio')
  const asked = (kind, body, lang, project = {}) => { const input = KINDS[kind].input(project, body); return [input, KINDS[kind].lines(input, lang)] }
  const PART = { ja: ['作り直す部位：頭', '作り直す部位：体'], en: ['Part to remake: the head', 'Part to remake: the body'], ko: ['다시 만들 부위: 머리', '다시 만들 부위: 몸'], 'zh-CN': ['重新制作的部位：头', '重新制作的部位：身体'] }
  const CHANGE = { ja: '直したいところ：', en: 'What to change: ', ko: '고치고 싶은 곳: ', 'zh-CN': '想修改的地方：' }
  const EMPTY = { ja: '（未入力）', en: '(empty)', ko: '(입력 없음)', 'zh-CN': '（未填写）' }
  const words = 'Cằm tròn hơn.\nMái ngắn hơn "một chút"'
  for (const lang of ['ja', 'en', 'ko', 'zh-CN']) {
    for (const none of [{}, { note: '', attach: false }, { note: '  \n', attach: 'true' }, { note: 7, attach: 1 }]) {
      same(asked('regenerate', { part: 'head', ...none }, lang), [{ part: 'head' }, [PART[lang][0]]], `regenerate, ${lang}: the request without words or a picture`)
      same(asked('regenerate', { part: 'body', ...none }, lang), [{ part: 'body' }, [PART[lang][1]]], `regenerate the body, ${lang}`)
      same(asked('expressions-redo', none, lang), [{ note: '' }, [CHANGE[lang] + EMPTY[lang]]], `expressions-redo, ${lang}: without words or a picture`)
    }
    same(asked('expressions-redo', { note: words }, lang), [{ note: words }, [CHANGE[lang] + words]], `expressions-redo, ${lang}: with words only`)
    const [input, lines] = asked('regenerate', { part: 'body', note: ` ${words} `, attach: true }, lang)
    same([input, lines.slice(0, 2), lines.length], [{ part: 'body', note: words, attach: true }, [PART[lang][1], CHANGE[lang] + words], 3], `regenerate, ${lang}: the words as they were written, and the picture`)
    same(lines[2], asked('free', { text: 'x', attach: true }, lang)[1][2], `regenerate, ${lang}: the picture is told as in a free request`)
    same(asked('expressions-redo', { note: words, attach: true }, lang), [{ note: words, attach: true }, [CHANGE[lang] + words, lines[2]]], `expressions-redo, ${lang}: the words and the picture`)
  }
  same(asked('regenerate', { note: 'x'.repeat(5000) }, 'en')[0].note.length, spec.limits.requestNote, 'regenerate: the longest note')
  // Built by the agent's scripts: the line of the source stays the last one.
  const built = asked('regenerate', { part: 'head', note: words }, 'en', { app: { meshSource: 'agent' } })
  same([built[0], built[1].length, built[1][2]], [{ part: 'head', note: words, source: 'agent' }, 3, asked('regenerate', { part: 'head' }, 'en', { app: { meshSource: 'agent' } })[1][1]], 'regenerate with the agent\'s scripts')
}

/* ---------- sources are kit release files; the plan names every step and kind ---------- */
const released = new Map([...license.matchAll(/^\| ([^|`]+?) \| `([0-9a-f]{64})` \|/gm)].map((m) => [m[1], m[2]]))
same(released.size, 291, 'LICENSES/charakuru.md lists the 291 release files')
const sources = [
  ...spec.steps.flatMap((s) => s.source), ...spec.kinds.flatMap((k) => k.source),
  ...L.transitions.map((t) => t.source), ...L.rules.map((r) => r.source), ...R.source, ...S.rules.map((r) => r.source)
]
for (const src of sources) {
  const [file, text] = [src.slice(0, src.indexOf('#')), src.slice(src.indexOf('#') + 1)]
  ok(released.has(file) && text, `source ${src}: a release file and a text`)
}
const section2 = plan.slice(plan.indexOf('\n## 2.'), plan.indexOf('\n## 3.'))
ok(section2.length > 100, 'section 2 of the plan')
for (const s of spec.steps) ok(section2.includes(s.label), `plan names step ${s.label}`)
for (const k of KIND_NAMES) ok(section2.includes('`' + k), `plan names kind ${k}`)

/* ---------- against the kit ---------- */
const kit = resolve(process.env.CHARAKURU_KIT || 'D:/METAGRIT/charakuru')
if (!existsSync(join(kit, 'scripts/requests/registry.mjs'))) {
  console.log(`avatar-workflow: ${checks} checks passed; kit not found at ${kit}, kit checks skipped`)
  process.exit(0)
}
const manifest = JSON.parse(readFileSync(join(kit, 'RELEASE-MANIFEST.json'), 'utf8'))
same(manifest.version, '2.0.0', 'kit version 2.0.0')
same(new Map(manifest.files.map((f) => [f.path, f.sha256])), released, 'LICENSES/charakuru.md equals the release manifest')
const sha = (file) => createHash('sha256').update(readFileSync(join(kit, file))).digest('hex')
const textOf = new Map()
for (const src of sources) {
  const [file, text] = [src.slice(0, src.indexOf('#')), src.slice(src.indexOf('#') + 1)]
  if (!textOf.has(file)) { same(sha(file), released.get(file), `${file} is the 2.0.0 file`); textOf.set(file, readFileSync(join(kit, file), 'utf8')) }
  ok(textOf.get(file).includes(text), `${file} has: ${text}`)
}

const data = mkdtempSync(join(tmpdir(), 'avatar-workflow-'))
process.env.CHARAKURU_DATA_DIR = data
const load = (file) => import(pathToFileURL(join(kit, file)).href)
try {
  const kindMod = await load('scripts/requests/kind.mjs')
  const registry = await load('scripts/requests/registry.mjs')
  const remakeMod = await load('scripts/requests/remake.mjs')
  const store = await load('scripts/requests/store.mjs')
  const progress = await load('scripts/store/progress.mjs')
  const folderMod = await load('scripts/store/project-folder.mjs')
  const characters = await load('scripts/store/characters.mjs')
  const ui = await load('public/app/state.mjs')
  const early = await load('public/app/steps/early-data.mjs')
  const free = await load('scripts/requests/kinds/free.mjs')
  const text = await load('scripts/requests/text.mjs')

  // The kit's tables equal the spec.
  same([...kindMod.STEP_ORDER], STEP_IDS, 'kind.mjs STEP_ORDER')
  same([...progress.STEPS], STEP_IDS, 'progress.mjs STEPS')
  same(ui.STEPS.map((s) => [s.id, s.exit]), spec.steps.slice(0, 7).map((s) => [s.id, s.exit]), 'the screen\'s steps and exit requests')
  same(Object.keys(registry.KINDS).sort(), [...KIND_NAMES].sort(), 'registry kinds')
  same(Object.keys(ui.KINDS).sort(), [...KIND_NAMES].sort(), 'the screen\'s kinds')
  for (const k of spec.kinds) {
    const real = registry.KINDS[k.kind]
    same([real.from, real.to, [...real.skills]], [k.from, k.to, k.skills], `${k.kind}: from, to, skills`)
    same(ui.KINDS[k.kind].to, k.to, `${k.kind}: the screen's target step`)
    same(real.undo.toString() !== '()=>{}', k.undoneBy === k.kind, `${k.kind}: has an undo of its own`)
  }
  same(text.stepName('finished', 'en'), 'Finished', 'finished is the kit\'s id for Đã xong')
  same([...remakeMod.REMAKE_FROM], R.from, 'REMAKE_FROM')
  same([...ui.REMAKE_STEPS], R.screenFrom, 'REMAKE_STEPS of the screen')
  for (const [from, kinds] of Object.entries(R.undoOrder)) same(registry.kindsAfter(from).map((k) => k.kind), kinds, `kindsAfter(${from})`)
  same([...store.RUNNING], L.running, 'RUNNING')
  ok(/const ENDED_KEEP=(\d+);/.exec(textOf.get('scripts/requests/store.mjs') ?? readFileSync(join(kit, 'scripts/requests/store.mjs'), 'utf8'))?.[1] === String(L.endedKept), 'ENDED_KEEP')
  same({ project: folderMod.PROJECT_FILE, previous: folderMod.PREVIOUS_FILE, requestBase: folderMod.REQUEST_BASE_FILE, lock: folderMod.LOCK_FILE }, S.files, 'file names')
  same([...folderMod.MANAGED], S.managed, 'managed folders')
  const lim = spec.limits
  same((await load('server-early.mjs')).SOURCE_LIMIT, lim.sourceBytes, 'source picture limit')
  same([early.FEATURES_LIMIT, early.NOTE_LIMIT, [...early.MARK_TYPES], [...early.IMAGE_KEYS]], [lim.features, lim.markNote, lim.markTypes, lim.imageKeys], 'step 1 and 2 limits')
  same([...(await load('public/three-view-data.mjs')).THREE_VIEWS], lim.threeViews, 'three views')
  same({ ...(await load('public/review-vrm.mjs')).GAZE_SCALE }, lim.gaze, 'gaze range')
  same((await load('server-late.mjs')).MOTION_LIMIT, lim.motionBytes, 'motion limit')
  same((await load('server-requests.mjs')).ATTACH_LIMIT, lim.attachmentBytes, 'attachment limit')
  same(Object.keys(free.FREE_SKILLS), lim.freeSkills, 'kinds of free change')
  const status = Object.fromEntries([...readFileSync(join(kit, 'server-api.mjs'), 'utf8').match(/const STATUS=\{([^}]+)\}/)[1].matchAll(/(\w+):(\d+)/g)].map((m) => [m[1], +m[2]]))
  for (const [code, http] of Object.entries(L.status)) same(status[code], http, `HTTP status of ${code}`)

  // The request lifecycle, on two fresh characters.
  const a = await characters.createCharacter(data, { name: 'A' })
  const b = await characters.createCharacter(data, { name: 'B' })
  const folder = characters.characterFolder(a, data)
  const project = async (id = a) => (await folderMod.readProject(characters.characterFolder(id, data))).project
  const rs = new store.RequestStore(data, { language: async () => 'en' })
  const code = async (p, expected, message) => { checks++; await assert.rejects(p, (e) => e.code === expected, message) }
  const ended = () => rs.state.ended[0].reason
  const base = join(folder, folderMod.REQUEST_BASE_FILE)
  const create = async (kind, id = a, extra = {}) => rs.create({ characterId: id, kind, lang: 'en', project: await project(id), ...extra })

  same((await create('images', a, { preview: true })).stage, 'preview', 'preview: a draft')
  same(await rs.current(), null, 'preview: nothing stored')
  let r = await create('images')
  same(r.stage, 'copied', 'create: copied')
  r = await create('images')
  same(ended(), 'cancelled', 'create over a copied request: cancelled')
  same((await rs.begin(r.id)).request.stage, 'lock', 'begin: lock')
  ok(existsSync(base), 'begin keeps project.request.json')
  ok(await rs.isLocked(a) && !(await rs.isLocked(b)), 'lock covers only that character')
  await code(rs.assertWritable(a), 'locked', 'screen saves refused while locked')
  await rs.assertWritable(b)
  await code(create('images', b), 'request_busy', 'one request at a time')
  same((await rs.begin(r.id)).resumed, true, 'begin again: resumed')
  r = await rs.progress(r.id, { step: 2, steps: 5, line: 'x' })
  same([r.stage, r.index, r.progress], ['run', 1, 0.2], 'progress: run')
  const finishing = (req, kind) => store.moveStep(characters.characterFolder(req.characterId, data), kind.to, { check: (p) => kind.check(p, req.input || {}) })
  await code(rs.complete(r.id, finishing), 'not_ready', 'complete refused while the done-check fails')
  same((await rs.current()).stage, 'run', 'the request stays after not_ready')
  await characters.renameCharacter(data, a, 'changed by the agent')
  await rs.cancel(r.id)
  same([ended(), (await project()).name, existsSync(base)], ['cancelled', 'A', false], 'stop: the character goes back to the base')
  same(JSON.parse(readFileSync(join(folder, folderMod.PREVIOUS_FILE), 'utf8')).name, 'changed by the agent', 'stop: what the agent saved is the previous generation')
  await code(rs.progress(r.id, {}), 'cancelled', 'a report on a stopped request: cancelled')
  r = await create('images')
  await rs.begin(r.id)
  r = await rs.fail(r.id, 'no Tripo')
  same([r.stage, r.error.message, existsSync(base)], ['failed', 'no Tripo', false], 'fail: failed, the base dropped')
  await code(rs.begin(r.id), 'bad_stage', 'begin on a failed request')
  await code(rs.complete(r.id, finishing), 'bad_stage', 'complete on a failed request')
  await rs.dismiss(r.id)
  same(ended(), 'dismissed', 'dismiss: dismissed')
  r = await create('images')
  await code(rs.dismiss(r.id), 'bad_stage', 'only a failed request can be dismissed')
  await rs.fail(r.id, 'x')
  r = await create('images')
  same(ended(), 'dismissed', 'create over a failed request: dismissed')
  await rs.cancel(r.id)
  same(ended(), 'cancelled', 'cancel from copied: cancelled')
  r = await create('image-fix')
  await rs.begin(r.id)
  await rs.complete(r.id, finishing)
  same([ended(), (await project()).app.step, progress.progressOf(await project()).step], ['completed', 'images', 'images'], 'complete: the step moves to the kind\'s target')
  await code(rs.progress(r.id, {}), 'request_done', 'a report on a completed request')
  await code(rs.progress('r_0000000000', {}), 'not_found', 'an unknown request')
  r = await create('images', b)
  await rs.forget(b)
  same(ended(), 'cancelled', 'forget: cancelled')

  // Remake.
  await code(remakeMod.remakeCharacter(data, a, { from: 'candidates' }), 'bad_request', 'remake from a step not reached')
  await code(remakeMod.remakeCharacter(data, a, { from: 'review' }), 'bad_request', 'remake from Chạy thử')
  const before = readFileSync(join(folder, folderMod.PROJECT_FILE), 'utf8')
  same(await remakeMod.remakeCharacter(data, a, { from: 'source' }), a, 'remake the same character')
  same([(await project()).app.step, (await project()).app.finished], ['source', false], 'remake: back to the step, not finished')
  same(readFileSync(join(folder, folderMod.PREVIOUS_FILE), 'utf8'), before, 'remake: the state before is project.prev.json')
  const copy = await remakeMod.remakeCharacter(data, a, { from: 'source', copy: true, suffix: ' (copy)' })
  ok(copy !== a && (await project(copy)).name === 'A (copy)', 'remake a copy')
  r = await create('images')
  await rs.begin(r.id)
  await code(rs.assertWritable(a), 'locked', 'the server checks this before remaking the same character')
  same(await remakeMod.remakeCharacter(data, a, { from: 'source', copy: true }) !== a, true, 'a copy can be remade while the agent works')
  await rs.cancel(r.id)

  // Saving.
  let { project: p, stamp } = await folderMod.readProject(folder)
  for (const junk of ['assets/junk.bin', 'images/old.png', 'documents/sub/old.txt', 'thumb/keep.png', 'work/keep.txt']) {
    mkdirSync(dirname(join(folder, junk)), { recursive: true }); writeFileSync(join(folder, junk), 'x')
  }
  await code(folderMod.saveProject(folder, p, null, {}), 'conflict', 'a save without the stamp')
  await code(folderMod.saveProject(folder, p, null, { expected: '0'.repeat(64) }), 'conflict', 'a save from an older state')
  writeFileSync(join(folder, folderMod.LOCK_FILE), '')
  await code(folderMod.saveProject(folder, p, null, { expected: stamp }), 'busy', 'a save while the lock is held')
  rmSync(join(folder, folderMod.LOCK_FILE))
  const revision = p.revision
  const saved = await folderMod.saveProject(folder, p, null, { expected: stamp })
  same(saved.removed.sort(), ['assets/junk.bin', 'documents/sub/old.txt', 'images/old.png'], 'cleanup: unlisted files under assets, images, documents')
  ok(existsSync(join(folder, 'thumb/keep.png')) && existsSync(join(folder, 'work/keep.txt')), 'cleanup leaves thumb/ and work/')
  same([saved.project.revision, saved.stamp], [revision + 1, createHash('sha256').update(readFileSync(join(folder, folderMod.PROJECT_FILE))).digest('hex')], 'revision and the new stamp')
  ok(!readdirSync(folder).some((n) => n.endsWith('.tmp')), 'no temporary file left')
  ;({ project: p, stamp } = await folderMod.readProject(folder))
  const files = new folderMod.FolderFiles(folder).set('documents/note.txt', Buffer.from('note'))
  p.documents.push({ path: 'documents/note.txt', mime: 'text/plain', sha256: '0'.repeat(64) })
  await code(folderMod.saveProject(folder, p, files, { expected: stamp }), 'broken_file', 'a file whose sha256 differs from its entry')
  ok(!existsSync(join(folder, 'documents/note.txt')), 'nothing written when a file is refused')
  same((await folderMod.readProject(folder)).stamp, stamp, 'project.json unchanged when a file is refused')
} finally {
  rmSync(data, { recursive: true, force: true })
}
console.log(`avatar-workflow: ${checks} checks passed against ${kit}`)
