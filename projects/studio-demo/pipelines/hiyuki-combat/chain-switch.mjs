// HIYUKI's hair, ribbon and cape are baked into every combat clip. This measures what their
// tips do across each reachable switch, and whether giving the chains a blend of their own
// (a rate that carries, or a longer window) changes it while the body keeps today's blend.
// The measure is the skill's jump test: the second difference of a tip's position over three
// consecutive 60 Hz frames, in millimetres. Positions are relative to the hips' rest position.
//   node projects/studio-demo/pipelines/hiyuki-combat/chain-switch.mjs <output folder under work/>
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { kit } from '../../content/effects/hiyuki-combat/kit.mjs'
import { transition } from '../../../../.agents/skills/aaa-combat-animation/scripts/blend.mjs'
import { sha, names, pose, switches } from './switches.mjs'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const DT = 1 / 60, BODY = 6, HALF_LIFE = 0.05

const file = readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometryOnly', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const bone = names.map((n) => scene.getObjectByName(n))
const SECONDARY = /^(hair|ribbon|cape)_/
const chained = names.map((n) => SECONDARY.test(n))
const tips = []
scene.traverse((n) => { if (n.isBone && SECONDARY.test(n.name) && !n.children.some((c) => c.isBone)) tips.push(n) })
assert.equal(tips.length, 13, 'Expected 13 chain tips')
const group = (n) => n.name.split('_')[0]

// Tip positions for one array of local rotations.
const at = new T.Vector3()
function place(q) {
  bone.forEach((b, i) => { if (b) b.quaternion.set(q[4 * i], q[4 * i + 1], q[4 * i + 2], q[4 * i + 3]) })
  scene.updateMatrixWorld(true)
  return tips.map((t) => t.getWorldPosition(at).toArray())
}
// Largest second difference per tip over a run of frames, in millimetres. `where`, if given,
// receives the index of the middle frame of each tip's largest one.
function jumps(frames, where) {
  const worst = tips.map(() => 0)
  for (let k = 1; k < frames.length - 1; k++) {
    tips.forEach((_, j) => {
      const d = Math.hypot(...[0, 1, 2].map((a) => frames[k + 1][j][a] - 2 * frames[k][j][a] + frames[k - 1][j][a])) * 1000
      if (d > worst[j]) { worst[j] = d; if (where) where[j] = k }
    })
  }
  return worst
}

// What each clip does to its own tips, with no switch. The control carries every chain rigidly:
// its joints keep the rotations of the clip's first frame, so only the body moves the tips.
const own = {}, rigid = {}, ownFrame = {}
for (const id of Object.keys(kit)) {
  ownFrame[id] = tips.map(() => 0)
  own[id] = jumps(Array.from({ length: kit[id].n + 1 }, (_, f) => place(pose(id, f).q)), ownFrame[id])
  const first = pose(id, 0).q
  rigid[id] = jumps(Array.from({ length: kit[id].n + 1 }, (_, f) => {
    const q = Float64Array.from(pose(id, f).q)
    chained.forEach((yes, i) => { if (yes) for (let a = 0; a < 4; a++) q[4 * i + a] = first[4 * i + a] })
    return place(q)
  }))
}

// The body always takes today's frozen fade over six frames. The chains take one of these.
const CHAIN = [
  { name: 'frozen fade, 6 frames (today)', method: 'hold', frames: 6 },
  { name: 'frozen fade, 18 frames', method: 'hold', frames: 18 },
  { name: 'inertialization, 6 frames', method: 'inertial', frames: 6 },
  { name: 'inertialization, 18 frames', method: 'inertial', frames: 18 },
  { name: 'dead blending, 6 frames', method: 'dead', frames: 6 },
  { name: 'dead blending, 18 frames', method: 'dead', frames: 18 },
]
const cases = switches()
for (const c of cases) {
  const src = (tau) => pose(c.from, c.end + tau / DT)
  const dst = (tau) => pose(c.to, tau / DT)
  const span = Math.min(24, kit[c.to].n)
  const lead = [src(-2 * DT), src(-DT)].map((p) => place(p.q))
  const body = transition({ method: 'hold', src, dst, T: BODY * DT, dt: DT, frames: span })
  c.ownBefore = own[c.from]
  c.ownAfter = own[c.to]
  c.runs = CHAIN.map((v) => {
    const chain = v.method === 'hold' && v.frames === BODY ? body
      : transition({ method: v.method, src, dst, T: v.frames * DT, dt: DT, frames: span, halfLife: HALF_LIFE, steady: true })
    const shown = body.map((p, k) => {
      const q = Float64Array.from(p.q)
      chained.forEach((yes, i) => { if (yes) for (let a = 0; a < 4; a++) q[4 * i + a] = chain[k].q[4 * i + a] })
      return place(q)
    })
    return jumps([...lead, ...shown])
  })
}

const median = (v) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
const p90 = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.9)]
const fmt = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(1))
const cell = (v) => `${fmt(median(v))} / ${fmt(p90(v))} / ${fmt(Math.max(...v))}`
const kinds = [...new Set(tips.map(group))]
const of = (c, values, kind) => Math.max(...values.filter((_, j) => group(tips[j]) === kind))
const lines = [`HIYUKI combat motion sha256 ${sha}. ${cases.length} switches. Each cell is the worst tip of that kind: median / 90th percentile / worst over the switches, in mm per frame squared at 60 Hz.`, '',
  `| Chains blend by | ${kinds.join(' | ')} |`, `|---|${kinds.map(() => '---:').join('|')}|`]
lines.push(`| (the two clips alone, larger of the two) | ${kinds.map((k) => cell(cases.map((c) => Math.max(of(c, c.ownBefore, k), of(c, c.ownAfter, k))))).join(' | ')} |`)
CHAIN.forEach((v, i) => lines.push(`| ${v.name} | ${kinds.map((k) => cell(cases.map((c) => of(c, c.runs[i], k)))).join(' | ')} |`))
lines.push('', 'Each clip alone: its largest tip jump, the frame, and the same tip carried rigidly by the body (chain joints frozen at the first frame).', '',
  '| Clip | Tip | Frame | Baked (mm) | Carried rigidly, same tip (mm) | Carried rigidly, worst tip (mm) |', '|---|---|---:|---:|---:|---:|')
for (const id of Object.keys(kit)) {
  const j = own[id].indexOf(Math.max(...own[id]))
  lines.push(`| ${id} | ${tips[j].name.replace('_CharakitEnd', '')} | ${ownFrame[id][j]} | ${fmt(own[id][j])} | ${fmt(rigid[id][j])} | ${fmt(Math.max(...rigid[id]))} |`)
}
const added = (i, mm) => cases.filter((c) => c.runs[i].some((x, j) => x - Math.max(c.ownBefore[j], c.ownAfter[j]) > mm))
lines.push('', 'Switches where a tip jumps more than 20 mm beyond what both clips do alone:', '')
CHAIN.forEach((v, i) => lines.push(`- ${v.name}: ${added(i, 20).length} of ${cases.length}${i ? '' : ' (' + [...new Set(added(0, 20).map((c) => `${c.from} → ${c.to}`))].join(', ') + ')'}`))
const worst = [...cases].sort((a, b) => Math.max(...b.runs[0]) - Math.max(...a.runs[0])).slice(0, 6)
lines.push('', 'Largest tip jumps with today\'s blend:')
for (const c of worst) {
  const j = c.runs[0].indexOf(Math.max(...c.runs[0]))
  lines.push(`- ${c.from} frame ${c.end} → ${c.to} (${c.kind}): ${tips[j].name.replace('_CharakitEnd', '')} ${fmt(c.runs[0][j])} mm; the clips alone reach ${fmt(c.ownBefore[j])} and ${fmt(c.ownAfter[j])}; ${CHAIN.slice(1).map((v, i) => `${v.name} ${fmt(c.runs[i + 1][j])}`).join(', ')}`)
}
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'chain-switch.json'), JSON.stringify({ tips: tips.map((t) => t.name), chain: CHAIN, own, rigid, ownFrame, cases }))
writeFileSync(join(folder, 'chain-switch.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
