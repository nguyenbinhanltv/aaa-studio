// How each HIYUKI sword stroke ends, read against the sources on follow-through: how long the tip
// stays stopped and what it does then, whether hair and cape still move while the blade is
// stopped, how fast the tip is at the earliest frame a chain or a dodge may cut the move, and how
// long the move takes to reach its hit. Reads the baked kit; changes nothing.
//   node projects/studio-demo/pipelines/hiyuki-combat/stroke-end.mjs <output folder under work/>
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { kit } from '../../content/effects/hiyuki-combat/kit.mjs'
import { stroke, settle, speeds } from '../../../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs'
import { names, pose, traces } from './switches.mjs'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const fps = 60, zero = [0, 0, 0]
const file = readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometryOnly', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const bone = names.map((n) => scene.getObjectByName(n))
const tips = []
scene.traverse((n) => { if (n.isBone && /^(hair|ribbon|cape)_/.test(n.name) && !n.children.some((c) => c.isBone)) tips.push(n) })
assert.equal(tips.length, 13, 'Expected 13 chain tips')
const at = new T.Vector3()
function place(q) {
  bone.forEach((b, i) => { if (b) b.quaternion.set(q[4 * i], q[4 * i + 1], q[4 * i + 2], q[4 * i + 3]) })
  scene.updateMatrixWorld(true)
  return tips.map((t) => t.getWorldPosition(at).toArray())
}

const rows = []
for (const m of Object.values(kit)) {
  if (!m.trail) continue
  const blade = traces[m.id].map((row, frame) => ({ frame, tip: [...row.tip], root: zero }))
  const range = { fps, rows: blade, from: m.trail[0] - 2, to: m.trail[1] + 2 }
  const d = stroke(range), after = settle(range)
  const speed = Object.fromEntries(speeds({ fps, rows: blade }).map((x) => [x.frame, x.speed]))
  // Chain tips over the whole clip, as speeds in m/s.
  const placed = Array.from({ length: traces[m.id].length }, (_, f) => place(pose(m.id, f).q))
  const chain = (j, f) => Math.hypot(...[0, 1, 2].map((a) => placed[Math.min(f + 1, placed.length - 1)][j][a] - placed[Math.max(f - 1, 0)][j][a])) * fps / 2
  const top = tips.map((_, j) => Math.max(...placed.map((_, f) => chain(j, f))))
  const share = (group, f) => Math.max(...tips.map((t, j) => (t.name.startsWith(group) && f < placed.length ? chain(j, f) / top[j] : 0)))
  const stopAt = d.end + 1
  // Frames after the blade stops until every tip of a group is under a tenth of its own peak.
  const carry = (group) => { for (let f = stopAt; f < placed.length; f++) if (share(group, f) < 0.1) return f - stopAt; return null }
  const cuts = [...Object.values(m.next), m.dodge].filter((x) => x !== null && x !== undefined)
  const open = cuts.length ? Math.min(...cuts) : null
  rows.push({
    id: m.id, label: m.label, frames: m.n, hit: m.hit, open, dodge: m.dodge, chain: Object.values(m.next)[0] ?? null,
    peak: d.peak, end: d.end, speed: d.speed, stop: after.stop, then: after.then, decay: after.decay,
    pre: d.end - d.start + 1, post: m.n - d.end,
    cape: { at3: share('cape', stopAt + 3), at6: share('cape', stopAt + 6), carry: carry('cape') },
    hair: { at3: share('hair', stopAt + 3), at6: share('hair', stopAt + 6), carry: carry('hair') },
    openShare: open === null ? null : speed[open] / d.speed, openAfterEnd: open === null ? null : open - d.end,
    dodgeShare: m.dodge === null ? null : speed[m.dodge] / d.speed, chainShare: Object.values(m.next)[0] === undefined ? null : speed[Object.values(m.next)[0]] / d.speed,
  })
}

const f2 = (x) => (x === null || x === undefined || Number.isNaN(x) ? '–' : x.toFixed(2))
const lines = ['The end of each stroke. The swing ends on the last frame at or above 10 % of the peak tip speed; the stop is the run of frames under it.', '',
  '| Stroke | Peak (m/s) | Stop (frames) | Of them dead (under 2 %) | Drift in the stop (mm) | Runs past (mm) | Then | Frames after the swing | Frames after over swing frames |', '|---|---:|---:|---:|---:|---:|---|---:|---:|']
for (const r of rows) lines.push(`| ${r.id} · ${r.label} | ${r.speed.toFixed(1)} | ${r.stop.frames} | ${r.stop.dead} | ${(r.stop.drift * 1000).toFixed(0)} | ${(r.stop.over * 1000).toFixed(0)} | ${r.then} | ${r.post} | ${f2(r.post / r.pre)} |`)
lines.push('', 'Hair and cape while the blade is stopped: the fastest tip of each group, as a share of its own peak in the clip, 3 and 6 frames after the swing ends, and the frames until every tip of the group is under a tenth of its peak.', '',
  '| Stroke | Cape +3 | Cape +6 | Cape under a tenth after (frames) | Hair +3 | Hair +6 | Hair under a tenth after (frames) |', '|---|---:|---:|---:|---:|---:|---:|')
for (const r of rows) lines.push(`| ${r.id} | ${f2(r.cape.at3)} | ${f2(r.cape.at6)} | ${r.cape.carry ?? 'never'} | ${f2(r.hair.at3)} | ${f2(r.hair.at6)} | ${r.hair.carry ?? 'never'} |`)
lines.push('', 'Where gameplay may cut the move. Shares are tip speed at that frame over the peak.', '',
  '| Stroke | Frames to the hit | Swing ends | Earliest chain | Tip speed there | Dodge from | Tip speed there | Earliest cut after the swing ends (frames) |', '|---|---:|---:|---:|---:|---:|---:|---:|')
for (const r of rows) lines.push(`| ${r.id} | ${r.hit} | ${r.end} | ${r.chain ?? '–'} | ${f2(r.chainShare)} | ${r.dodge ?? '–'} | ${f2(r.dodgeShare)} | ${r.openAfterEnd ?? '–'} |`)
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'stroke-end.json'), JSON.stringify({ fps, rows }))
writeFileSync(join(folder, 'stroke-end.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
