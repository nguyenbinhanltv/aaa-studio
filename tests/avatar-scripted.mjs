// A character built by scripts (pipelines/avatar/scripted, docs/planning/character-sources.md rounds 1 and 2), from the
// recipe to the review VRM, on example.json with small textures and a temporary store. No browser, no paid service.
//   pictures   measure.py and compare.py on a drawn figure with known sizes: runs in millimetres, a light area inside the
//              outline belongs to the figure, identical pictures give 1.0, a figure 10% too wide does not, a nose that stands
//              too far out shows in the edge of the face
//   head       example.json (run.mjs example) builds without a WARNING; Head keeps the vertices and faces of the kit's head; locks closed;
//              no face of the skin has a corner at the origin of the texture map; features.py finds no fault in it and names the
//              faults of a spoilt head
//   body       the dressed body, with a skirt over the trousers, builds without a WARNING; the armature is the kit's
//   workshop   export, models, materials, rig, face through run.mjs: four texture groups, every bone, 26 expressions
// `pictures` needs Python with Pillow and NumPy, the rest Blender too: a part whose program is missing is skipped with a line.
//   node tests/avatar-scripted.mjs
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { findBlender } from '../apps/api/avatar/server-jobs.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const HERE = path.join(ROOT, 'pipelines/avatar/scripted')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-scripted-'))
process.env.AAA_HOME = path.join(tmp, 'home')
let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const say = (...a) => console.log('avatar-scripted:', ...a)
const read = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'))

const win = process.platform === 'win32'
const own = path.join(os.homedir(), '.venvs/aaa-studio', win ? 'Scripts/python.exe' : 'bin/python')
const python = process.env.AVATAR_PYTHON || (fs.existsSync(own) ? own : win ? 'python' : 'python3')
// With -I, as the scripts run: a package only in the user's own site folder is not there for them.
const hasPython = spawnSync(python, ['-I', '-c', 'import PIL, numpy']).status === 0
const run = (program, args) => {
  const r = spawnSync(program, args, { cwd: ROOT, encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 })
  assert.equal(r.status, 0, `${args.slice(0, 3).join(' ')}\n${(r.stdout + r.stderr).slice(-2500)}`)
  return r.stdout
}
const step = (...args) => run(process.execPath, [path.join(HERE, 'run.mjs'), ...args])

if (!hasPython) say('no Python with Pillow and NumPy: pictures skipped')
else {
  const dir = path.join(tmp, 'pictures')
  fs.mkdirSync(path.join(dir, 'wide'), { recursive: true })
  // 400 px at 1 mm: an ellipse 200 x 300 mm, its lightest part as light as the background, and the "render" of it
  run(python, ['-c', `
from PIL import Image, ImageDraw
import sys
d = sys.argv[1]
def figure(w, mode, back):
    im = Image.new(mode, (400, 400), back); q = ImageDraw.Draw(im)
    q.ellipse((200 - w, 50, 200 + w, 350), fill=(40, 60, 60, 255)[:len(mode)]); q.ellipse((170, 120, 230, 180), fill=(208, 208, 210, 255)[:len(mode)]); return im
for v in ('front', 'left', 'right', 'back'): figure(100, 'RGB', (208, 208, 210)).save(f'{d}/head-{v}.png')
for v in ('front', 'left', 'right', 'back'):
    figure(100, 'RGBA', (0, 0, 0, 0)).save(f'{d}/color_{v}.png'); figure(110, 'RGBA', (0, 0, 0, 0)).save(f'{d}/wide/color_{v}.png')
`, dir])
  const recipe = path.join(dir, 'recipe.json')
  fs.writeFileSync(recipe, JSON.stringify({ pictures: { head: { size: 400, metres_per_pixel: 0.001, row: [350, 1.5] } } }))
  run(python, ['-I', path.join(HERE, 'measure.py'), dir, path.join(dir, 'm.json'), '--frame', 'head', '--recipe', recipe, '--step', '50'])
  const rows = read(dir, 'm.json')
  const middle = (view) => rows[view].find((r) => r.z === 1650).runs
  same(middle('front').length, 1, 'the light area inside the figure does not split it')
  for (const view of ['front', 'left', 'right', 'back']) ok(Math.abs(middle(view)[0][0] + 100) <= 2 && Math.abs(middle(view)[0][1] - 100) <= 2, `${view}: 200 mm wide in the middle, ${middle(view)[0]}`)
  const compare = (renders, out) => {
    run(python, ['-I', path.join(HERE, 'compare.py'), dir, renders, path.join(dir, out), '--frame', 'head', '--recipe', recipe])
    return Object.values(read(dir, out, 'report.json').views).map((v) => v.outline)
  }
  ok(compare(dir, 'same').every((v) => v > 0.985), 'the same figure')
  ok(compare(path.join(dir, 'wide'), 'other').every((v) => v > 0.88 && v < 0.93), 'a figure 10% too wide loses about 9%')

  // Two profiles that look to the left, hair behind and above: the nose of the second one stands 6 mm further out.
  const faces = path.join(dir, 'faces')
  fs.mkdirSync(faces)
  run(python, ['-c', `
from PIL import Image, ImageDraw
import json, sys
d = sys.argv[1]
def head(nose, mode, back):
    im = Image.new(mode, (400, 400), back); q = ImageDraw.Draw(im); n = len(mode)
    q.polygon([(130, 150), (130, 210), (130 - nose, 230), (130, 250), (150, 330), (260, 330), (260, 150)], fill=(250, 214, 190, 255)[:n])
    q.rectangle((120, 60, 300, 150), fill=(24, 62, 62, 255)[:n]); q.rectangle((240, 100, 300, 340), fill=(24, 62, 62, 255)[:n]); return im
def front(neck, mode, back):
    im = Image.new(mode, (400, 400), back); q = ImageDraw.Draw(im); n = len(mode)
    q.rectangle((200 - neck, 290, 200 + neck, 380), fill=(250, 214, 190, 255)[:n]); q.ellipse((120, 110, 280, 330), fill=(250, 214, 190, 255)[:n]); q.pieslice((110, 60, 290, 280), 180, 360, fill=(24, 62, 62, 255)[:n]); return im
front(32, 'RGB', (208, 208, 210)).save(f'{d}/head-front.png'); front(24, 'RGBA', (0, 0, 0, 0)).save(f'{d}/color_front.png'); front(24, 'RGBA', (0, 0, 0, 0)).save(f'{d}/face_front.png')
for v in ('left', 'right'):
    turn = (lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)) if v == 'right' else (lambda im: im)
    turn(head(20, 'RGB', (208, 208, 210))).save(f'{d}/head-{v}.png'); turn(head(26, 'RGBA', (0, 0, 0, 0))).save(f'{d}/color_{v}.png'); turn(head(26, 'RGBA', (0, 0, 0, 0))).save(f'{d}/face_{v}.png')
json.dump(dict(span=0.15, height=1.62, depth=0.027, head_depth=0.027, yaw={'front': 0, 'left34': 34, 'left': 90, 'right': -90}), open(f'{d}/face.json', 'w'))
head(26, 'RGBA', (0, 0, 0, 0)).save(f'{d}/face_left34.png')
`, faces])
  fs.writeFileSync(recipe, JSON.stringify({ pictures: { head: { size: 400, metres_per_pixel: 0.001, row: [350, 1.5], chin: 1.52, colours: { hair: [24, 62, 62], skin: [250, 214, 190] } } } }))
  run(python, ['-I', path.join(HERE, 'compare.py'), faces, faces, path.join(faces, 'out'), '--frame', 'head', '--recipe', recipe])
  const seen = read(faces, 'out/report.json').views
  ok(Math.abs(seen.front.contour_mm.worst) < 1, `the neck is no part of the face, ${JSON.stringify(seen.front.contour_mm)}`)
  for (const v of ['left', 'right']) {
    const c = seen[v].contour_mm
    ok(c.worst > 4.5 && c.worst < 7.5 && Math.abs(c.at - 1.62) < 0.004 && c.mean < 2, `${v}: the nose stands 6 mm too far out at 1.62 m, ${JSON.stringify(c)}`)
  }
  ok(fs.statSync(path.join(faces, 'out/close.png')).size > 5000, 'a sheet of close-ups, also for an angle without a picture')
}

const blender = await findBlender()
if (!blender || !hasPython) say(`${blender ? 'no Python with Pillow and NumPy' : 'no Blender 5.2 or newer'}: head, body and workshop skipped`)
else {
  const F = path.join(tmp, 'build')
  fs.mkdirSync(F)
  step('example', F)
  step('base', F)
  // The example wears trousers. Here a short skirt hangs over them: it needs `under`, a painted polygon and legs that push cloth.
  const wear = read(F, 'recipe.json'), { body: dress } = wear
  dress.parts = dress.parts.filter((p) => p.name !== 'Pouch')
  dress.tubes.find((g) => g.name === 'Trousers').under = ['Skirt']
  dress.tubes.push({
    name: 'Skirt', group: 'lower_body', axis: 'trunk', close: 'wall', thickness: 0.003, z: [1.085, 1.065, 1.04, 1.01, 0.98, 0.95, 0.92, 0.89, 0.86],
    profile: [[1.085, 0.132, -0.094, 0.092], [1.0, 0.176, -0.106, 0.142], [0.86, 0.215, -0.15, 0.17]], folds: { count: 12, depth: 0.005, from: 1.06, to: 1.0 },
  })
  dress.paint.Skirt = { size: [1024, 512], views: { front: { area: [[[-0.1, 0.9], [0.1, 0.9], [0, 1.05]]] }, back: { area: [[-0.1, 0.9, 0.1, 1.0]] }, left: { area: [[-0.05, 0.9, 0.05, 1.0]] } } }
  wear.sway.skirt = { kind: 'skirt', parts: ['Skirt'], around: 8, joints: 3, root: 1.04, bone: 'hips' }
  fs.writeFileSync(path.join(F, 'recipe.json'), JSON.stringify(wear))
  const counts = (file) => JSON.parse(run(blender, ['--background', file, '--python-expr', `
import bpy, json
o = bpy.data.objects.get('Head'); r = bpy.data.objects.get('Rig')
print('COUNT', json.dumps(dict(stray=o and sum(1 for p in o.data.polygons if o.material_slots[p.material_index].material.name.startswith('Skin') and any(abs(o.data.uv_layers[0].data[l].uv.x) + abs(o.data.uv_layers[0].data[l].uv.y) < 1e-4 for l in p.loop_indices)), head=o and [len(o.data.vertices), len(o.data.polygons), len(o.data.loops)], bones=r and sorted(b.name for b in r.data.bones), open=sum(1 for x in bpy.data.objects if x.type == 'MESH' and x.name.startswith('Hair_') and min(__import__('collections').Counter(e for p in x.data.polygons for e in p.edge_keys).values()) < 2))))
`]).match(/^COUNT (.*)$/m)[1])
  const base = counts(path.join(F, 'base/base-head.blend')), kit = counts(path.join(F, 'base/base-body.blend'))
  const head = step('head', F), body = step('body', F)
  ok(!/WARNING/.test(head), head)
  ok(!/WARNING/.test(body), body)
  const built = counts(path.join(F, 'head.blend'))
  same(built.head, base.head, "Head keeps the topology of the kit's head")
  same(built.open, 0, 'every lock is closed')
  ok(base.stray > 0, "the kit leaves a row of the neck without a place in the texture map")
  same(built.stray, 0, 'no face of the skin is drawn across the texture map, or the shade of the neck lands beside the eyes')

  // The features of the face: the example has none of the faults that features.py names, and a head with them is told so.
  const features = (file, recipeFile, out) => run(blender, ['--background', file, '--python-exit-code', '1', '--python', path.join(HERE, 'features.py'), '--', recipeFile, path.join(F, 'base/landmarks.json'), out])
  ok(!/WARNING/.test(features(path.join(F, 'head.blend'), path.join(F, 'recipe.json'), path.join(F, 'features.json'))), 'no fault in the features of the example')
  const f = read(F, 'features.json')
  same([f.white_before_iris, f.lip_gap], [0, 0], 'the iris stands before the white, the lips are closed')
  ok(f.past_white < 0.25 && f.lash_end < 3 && f.mouth_line < 0.6 && f.lid_shade > 0.8 && f.fringe_line[0] > 0.5 && f.fringe_line[1] < 0.3, JSON.stringify(f))
  const bad = JSON.parse(JSON.stringify(wear))
  bad.face.white_tuck = 0
  bad.face.iris.turn = 0
  for (const q of bad.face.points) if (/^(eye, inner corner|upper lid, inner)$/.test(q[2])) q[1][1] -= 4
  fs.writeFileSync(path.join(F, 'bad.json'), JSON.stringify(bad))
  run(blender, ['--background', path.join(F, 'base/base-head.blend'), '--disable-autoexec', '--python-exit-code', '1', '--python', path.join(HERE, 'head.py'), '--', path.join(F, 'bad.json'), path.join(F, 'bad.blend'), '--no-hair'])
  const told = features(path.join(F, 'bad.blend'), path.join(F, 'bad.json'), path.join(F, 'bad-features.json'))
  ok(/WARNING from the side .* in front of the iris/.test(told) && /WARNING one sees past the eye white/.test(told), told.slice(-900))
  run(blender, ['--background', path.join(F, 'head.blend'), '--python-exit-code', '1', '--python', path.join(HERE, 'render.py'), '--', path.join(F, 'close'), '--frame', 'face', '--recipe', path.join(F, 'recipe.json'), '--views', 'front,left75', '--size', '200'])
  same(fs.readdirSync(path.join(F, 'close')).sort(), ['face.json', 'face_front.png', 'face_left75.png'], 'close-ups of the face')
  same(counts(path.join(F, 'body.blend')).bones, kit.bones, "the armature is the kit's")

  const { createCharacter } = await import('../apps/api/avatar/store/characters.mjs')
  const store = path.join(process.env.AAA_HOME, 'projects/p-scripted/avatars')
  const C = path.join(store, await createCharacter(store, { name: 'Scripted' }))
  step('export', F, '--size', '1024')
  const parts = read(F, 'parts.json').parts
  same([...new Set(parts.map((p) => p.group))].sort(), ['hair', 'head', 'lower_body', 'upper_body'], 'four texture groups')
  step('models', C, F)
  step('materials', C, F)
  const first = read(C, 'project.json'), before = first.production
  const { assemblyKey } = await import('../apps/api/avatar/wizard/assembly.mjs')
  const bodyKey = p => assemblyKey(fs.readFileSync(path.join(C, p.assets.find(a => a.role === 'body').path)))
  const approved = bodyKey(first)
  ok(!!approved, 'the assembled body has a visual comparison key')
  const { rewind } = await import('../apps/api/avatar/requests/remake.mjs')
  const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
  await updateCharacter(C, p => rewind(p, 'candidates'))
  step('models', C, F, 'head')
  const after = read(C, 'project.json').production
  same(after.candidates.body, before.candidates.body, 'remaking just the head leaves the chosen body untouched')
  ok(after.selected.head !== before.selected.head, 'the head was registered again')
  step('materials', C, F)
  const rebuilt = read(C, 'project.json')
  same(rebuilt.placements.body, first.placements.body, 'the unchanged body regains its starting fit after a head remake')
  same(bodyKey(rebuilt), approved, 'the same body compares equal after another Blender export')
  for (const s of ['rig', 'face']) step(s, C, F)
  const p = read(C, 'project.json')
  same(Object.keys(p.expressionAuthoring.keys).length, 26, '26 expressions')
  same(fs.readFileSync(path.join(C, p.reviewVRM.path)).subarray(0, 4).toString(), 'glTF', 'a review VRM')
  const vrm = fs.readFileSync(path.join(C, p.reviewVRM.path)), { VRMC_springBone: sway, VRMC_vrm: { humanoid } } = JSON.parse(vrm.subarray(20, 20 + vrm.readUInt32LE(12))).extensions
  same(sway.colliders.filter((c) => c.shape.capsule).length, 2, 'a capsule in each thigh')
  // The side chains meet the capsules, the front and back ones a wall on each thigh. A lock of hair meets neither.
  const thighs = ['leftUpperLeg', 'rightUpperLeg'].map((b) => humanoid.humanBones[b].node)
  same(sway.springs.filter((q) => q.colliderGroups?.some((g) => sway.colliderGroups[g].colliders.some((c) => thighs.includes(sway.colliders[c].node)))).length, 8, 'the legs push all eight chains of the skirt')
}
fs.rmSync(tmp, { recursive: true, force: true })
say(`${checks} checks passed`)
