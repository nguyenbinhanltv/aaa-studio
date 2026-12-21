// The inside of each HIYUKI sword stroke: hold before release, frames to peak, frames to rest
// and how the travel is spaced. Two sets on the same rig: the nine attacks of the authored
// combat kit (blade traces baked with the motion) and the strokes found in the mocap-based iai
// clip in her GLB (tip taken on the katana model under the grip socket).
// Tip positions are in the character's own space as authored, without runtime travel.
//   node pipelines/hiyuki-combat/stroke-study.mjs <output folder under work/>
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { decodeMotion } from '../../projects/studio-demo/content/characters/hiyuki-combat/motion.ts'
import { kit } from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import { stroke, peaks, speeds, settle, arc } from '../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const fps = 60

// Authored kit: every move that has a hit frame and a swing window.
const raw = gunzipSync(readFileSync('projects/studio-demo/content/characters/hiyuki-combat/motion.bin.gz'))
const zero = [0, 0, 0]
const { traces } = decodeMotion(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
const authored = []
for (const m of Object.values(kit)) {
  if (m.hit === null || !m.trail) continue
  const rows = traces[m.id].map((row, frame) => ({ frame, tip: [...row.tip], base: [...row.base], root: zero }))
  const range = { fps, rows, from: m.trail[0] - 2, to: m.trail[1] + 2 }
  const d = stroke(range)
  const path = arc({ rows, start: d.start, end: d.end })
  authored.push({ id: m.id, label: m.label, frames: m.n, hit: m.hit, cancel: Object.values(m.next)[0] ?? null, dodge: m.dodge, ...d,
    after: settle(range), path, trail: m.trail, bare: path.long.filter((f) => f < m.trail[0] || f > m.trail[1]) })
}

// Reference performance: sample the iai clip and take the katana tip under the grip socket.
const file = readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometryOnly', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
const { scene, animations } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const blade = readFileSync('public/assets/hiyuki/katana.glb')
const bladeJson = JSON.parse(blade.subarray(20, 20 + blade.readUInt32LE(12)).toString())
const extent = bladeJson.accessors[bladeJson.meshes[0].primitives[0].attributes.POSITION]
// The blade runs along the model's z axis; the tip is the far end from the hilt.
const tipLocal = new T.Vector3((extent.min[0] + extent.max[0]) / 2, (extent.min[1] + extent.max[1]) / 2, Math.abs(extent.min[2]) > Math.abs(extent.max[2]) ? extent.min[2] : extent.max[2])
const grip = scene.getObjectByName('katana_gripR')
assert.ok(grip, 'Grip socket missing')
const clip = animations.find((c) => c.name === 'ue_katana_iai')
const mixer = new T.AnimationMixer(scene)
const action = mixer.clipAction(clip)
action.play()
const iai = []
for (let frame = 0; frame <= Math.floor(clip.duration * fps); frame++) {
  action.time = frame / fps
  mixer.update(0)
  scene.updateMatrixWorld(true)
  iai.push({ frame, tip: grip.localToWorld(tipLocal.clone()).toArray(), base: grip.getWorldPosition(new T.Vector3()).toArray(), root: zero })
}
const reference = peaks({ fps, rows: iai, share: 0.35, gap: 14 }).map((p, i) => {
  const range = { fps, rows: iai, from: p.frame - 1, to: p.frame + 1 }
  const d = stroke(range)
  return { id: 'iai ' + (i + 1), ...d, after: settle(range), path: arc({ rows: iai, start: d.start, end: d.end }) }
})

const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2)
const head = '| Stroke | Peak frame | Peak speed (m/s) | Hold before (frames) | To peak (frames) | Peak to rest (frames) | Hold after (frames) | Travel (m) | Travel in first half | Spacing |'
const rule = '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|'
const line = (d, name) => `| ${name} | ${d.peak} | ${f1(d.speed)} | ${d.holdBefore} | ${d.attack} | ${d.follow} | ${d.holdAfter} | ${f2(d.travel)} | ${f2(d.half)} | ${d.spacing}${d.open ? ' (cut by the clip edge)' : ''} |`
const lines = ['Authored combat kit, 60 Hz. The swing is the run of frames above 10 % of the peak tip speed.', '',
  head.replace('| Peak frame |', '| Hit frame | Peak frame |'), rule.replace('|---|---:|', '|---|---:|---:|')]
for (const d of authored) lines.push(line(d, `${d.id} · ${d.label}`).replace(`| ${d.peak} |`, `| ${d.hit} | ${d.peak} |`))
lines.push('', 'Share of each move before the swing, in the swing, and after it until the move ends:', '',
  '| Stroke | Frames | Before the swing | Swing | After | First legal follow-up (frames after the swing ends) |', '|---|---:|---:|---:|---:|---:|')
for (const d of authored) {
  const out = [d.cancel, d.dodge].filter((x) => x !== null)
  lines.push(`| ${d.id} | ${d.frames} | ${d.start} | ${d.end - d.start + 1} | ${d.frames - d.end} | ${out.length ? Math.min(...out) - d.end : 'none'} |`)
}
lines.push('', 'Strokes found in the iai clip (tip speed peaks at least 35 % of the fastest, 14 frames apart):', '', head, rule)
for (const d of reference) lines.push(line(d, d.id))
const median = (v) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
const sum = (set, k) => f1(median(set.map((d) => d[k])))
lines.push('', '| Set | Strokes | Median hold before | Median to peak | Median peak to rest | Median peak speed (m/s) | Spacing labels |', '|---|---:|---:|---:|---:|---:|---|')
for (const [name, set] of [['Authored kit', authored], ['Iai clip', reference]]) {
  const labels = {}
  for (const d of set) labels[d.spacing] = (labels[d.spacing] ?? 0) + 1
  lines.push(`| ${name} | ${set.length} | ${sum(set, 'holdBefore')} | ${sum(set, 'attack')} | ${sum(set, 'follow')} | ${sum(set, 'speed')} | ${Object.entries(labels).map(([k, n]) => `${k} ${n}`).join(', ')} |`)
}
const mm = (x) => (x === null ? '–' : (x * 1000).toFixed(0))
lines.push('', 'After the swing. Rest is the first frame from which the tip stays under 10 % of the peak speed for 6 frames.', '',
  '| Stroke | Speed 1, 2, 3, 4 and 6 frames after the peak (share of peak) | Stop (frames under 10 %) | Then | Slowest in the 6 frames after the swing | Peak to rest (ms) | From the furthest point back to rest (mm) | Turns back |', '|---|---|---:|---|---:|---:|---:|---:|')
for (const d of [...authored, ...reference]) lines.push(`| ${d.id} | ${[0, 1, 2, 3, 5].map((k) => (d.after.decay[k] === null ? '–' : f2(d.after.decay[k]))).join(' · ')} | ${d.after.stop.frames} | ${d.after.then} | ${d.after.dip === null ? '–' : f2(d.after.dip)} | ${d.after.restMs === null ? 'never rests' : d.after.restMs.toFixed(0)} | ${mm(d.after.past)} | ${d.after.turns ?? '–'} |`)
lines.push('', 'The path of the tip during the swing. The hand is the base of the blade.', '',
  '| Stroke | Frames | Largest step (m per frame) | Largest blade turn (deg per frame) | Largest change of travel direction (deg) | Bends the other way | Tip travel over hand travel |', '|---|---:|---:|---:|---:|---:|---:|')
for (const d of [...authored, ...reference]) lines.push(`| ${d.id} | ${d.end - d.start + 1} | ${f2(d.path.step)} | ${f1(d.path.sweep)} | ${f1(d.path.turn)} | ${d.path.sides} | ${f1(d.path.reach)} |`)
lines.push('', 'Fast frames. A long frame is one where the tip travels over half the blade length. The trail window is the kit\'s.', '',
  '| Stroke | Largest step, share of the swing | Largest two steps | Long frames | Trail window | Long frames outside it | A straight join cuts inside the arc by (mm) | Step pattern in pairs |', '|---|---:|---:|---:|---|---|---:|---:|')
for (const d of [...authored, ...reference]) lines.push(`| ${d.id} | ${f2(d.path.share1)} | ${f2(d.path.share2)} | ${d.path.long.length} | ${d.trail ? d.trail.join('–') : '–'} | ${d.bare ? d.bare.join(', ') || 'none' : '–'} | ${mm(d.path.sag)} | ${f1(d.path.pairs)} |`)
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'stroke-study.json'), JSON.stringify({ fps, authored, reference, iaiSpeed: speeds({ fps, rows: iai }) }))
writeFileSync(join(folder, 'stroke-study.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
