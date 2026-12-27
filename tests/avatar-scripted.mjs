// A character built by scripts (pipelines/avatar/scripted, docs/planning/character-sources.md rounds 1 and 2), from the
// recipe to the review VRM, on example.json with small textures and a temporary store. No browser, no paid service.
//   pictures   measure.py and compare.py on a drawn figure with known sizes: runs in millimetres, a light area inside the
//              outline belongs to the figure, identical pictures give 1.0, a figure 10% too wide does not
//   head       example.json (run.mjs example) builds without a WARNING; Head keeps the vertices and faces of the kit's head; locks closed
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
print('COUNT', json.dumps(dict(head=o and [len(o.data.vertices), len(o.data.polygons), len(o.data.loops)], bones=r and sorted(b.name for b in r.data.bones), open=sum(1 for x in bpy.data.objects if x.type == 'MESH' and x.name.startswith('Hair_') and min(__import__('collections').Counter(e for p in x.data.polygons for e in p.edge_keys).values()) < 2))))
`]).match(/^COUNT (.*)$/m)[1])
  const base = counts(path.join(F, 'base/base-head.blend')), kit = counts(path.join(F, 'base/base-body.blend'))
  const head = step('head', F), body = step('body', F)
  ok(!/WARNING/.test(head), head)
  ok(!/WARNING/.test(body), body)
  const built = counts(path.join(F, 'head.blend'))
  same(built.head, base.head, "Head keeps the topology of the kit's head")
  same(built.open, 0, 'every lock is closed')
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
