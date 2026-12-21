// Research pilot T2-1: interrupt one HIYUKI clip with another and compare crossfade,
// inertialization and dead blending on the same sampled data. Offline: no renderer, no audio,
// nothing written to the model. Results are measurements of this rig only.
//   node projects/studio-demo/pipelines/hiyuki-iai/blend-study.mjs <output folder under work/> [blend seconds, default 0.2]
//
// Every case stays inside both clips, so no loop seam is involved. The hips' parent is tilted by
// 1.6 degrees, so hip positions are handled in world-aligned axes: x and z are level, y is up.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { qmul, qinv, qexp, qdelta, qangle, transition, cost, spearman } from '../../../../.agents/skills/aaa-combat-animation/scripts/blend.mjs'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const BLEND = Number(process.argv[3] ?? 0.2)
const DT = 1 / 60
const TAIL = 0.3 // seconds measured after the blend ends
const DOWN = 0.01 // a toe joint this close to its lowest height in the destination counts as low, metres
const STILL = 0.15 // and moving slower than this in the destination counts as planted, m/s
const HALF_LIFE = 0.1

const file = readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometryOnly', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
const { scene, animations } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const bones = []
scene.traverse((n) => { if (n.isBone) bones.push(n) })
const id = Object.fromEntries(bones.map((b, i) => [b.name, i]))
const HIPS = id.hips
const sided = (names) => names.flatMap((n) => [n + 'L', n + 'R'])
const core = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  ...sided(['shoulder', 'upper_arm', 'lower_arm', 'hand', 'upper_leg', 'lower_leg', 'foot', 'toes'])].map((n) => id[n])
const coreNames = core.map((i) => bones[i].name)
const feet = sided(['toes']).map((n) => id[n])
const soles = sided(['toes', 'foot']).map((n) => id[n])
const ends = [...sided(['hand', 'toes']), 'head'].map((n) => id[n])
assert.ok([...core, ...ends].every(Number.isInteger), 'A named bone is missing')

// One mixer per clip. Setting the action time and updating by zero evaluates that exact time.
scene.updateMatrixWorld(true)
const parentQ = bones[HIPS].parent.getWorldQuaternion(new T.Quaternion()).toArray()
const upright = new T.Quaternion(...parentQ), tilted = upright.clone().invert()
const clips = {}
for (const clip of animations) {
  const mixer = new T.AnimationMixer(scene)
  const action = mixer.clipAction(clip)
  action.play()
  clips[clip.name] = { mixer, action, D: clip.duration, cache: new Map() }
}
function sample(name, time) {
  const c = clips[name]
  assert.ok(time > -1e-9 && time < c.D + 1e-9, `${name} sampled outside the clip at ${time}`)
  const key = Math.round(time * 1e6)
  let pose = c.cache.get(key)
  if (!pose) {
    c.action.time = Math.min(Math.max(time, 0), c.D)
    c.mixer.update(0)
    const q = new Float64Array(4 * bones.length)
    bones.forEach((b, i) => b.quaternion.toArray(q, 4 * i))
    pose = { q, p: bones[HIPS].position.clone().applyQuaternion(upright).toArray() }
    c.cache.set(key, pose)
  }
  return pose
}
for (const name in clips) {
  sample(name, 0)
  clips[name].rest = bones.map((b) => b.position.clone())
}
// A turn about the world vertical is conjugated into the tilted parent frame before it reaches the hips.
const hipsQ = (pose) => [...pose.q.subarray(4 * HIPS, 4 * HIPS + 4)]
function heading(pose) {
  const f = new T.Vector3(0, 0, 1).applyQuaternion(new T.Quaternion(...qmul(parentQ, hipsQ(pose))))
  return Math.atan2(f.x, f.z)
}

// Apply a pose and read what the measurements need.
const point = new T.Vector3()
function read(pose, restOf) {
  bones.forEach((b, i) => {
    b.quaternion.fromArray(pose.q, 4 * i)
    b.position.copy(clips[restOf].rest[i])
  })
  bones[HIPS].position.fromArray(pose.p).applyQuaternion(tilted)
  scene.updateMatrixWorld(true)
  const world = (i) => point.setFromMatrixPosition(bones[i].matrixWorld).toArray()
  const hips = world(HIPS)
  return {
    q: core.map((i) => [...pose.q.subarray(4 * i, 4 * i + 4)]),
    feet: feet.map(world), soles: soles.map(world),
    ends: ends.map((i) => { const w = world(i); return [w[0] - hips[0], w[1], w[2] - hips[2]] }),
  }
}
const deg = 180 / Math.PI
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
// frames[0] and frames[1] precede the switch; frames[2] is the switch itself.
// `target` holds the destination alone on the same frames; `r0` is each joint's offset at the switch.
function measure(frames, floor, target, r0, source) {
  const rate = (k) => frames[k].q.map((q, j) => qdelta(frames[k + 1].q[j], q).map((x) => x / DT))
  const gap = (a, b) => Math.max(...a.map((w, j) => Math.hypot(w[0] - b[j][0], w[1] - b[j][1], w[2] - b[j][2])))
  const offset = frames.map((f, k) => f.q.map((q, j) => qdelta(q, target[k].q[j])))
  let slide = 0, low = Infinity, accel = 0, area = 0, over = 0, where = null
  for (let k = 2; k < frames.length; k++) {
    for (const s of frames[k].soles) low = Math.min(low, s[1])
    area += DT * frames[k].ends.reduce((sum, e, j) => sum + dist(e, target[k].ends[j]), 0) / ends.length
    offset[k].forEach((o, j) => { over = Math.max(over, Math.hypot(...o) - r0[j]) })
    if (k + 1 === frames.length) break
    // Second difference of the correction on top of the destination: how hard the blend itself kicks.
    offset[k].forEach((o, j) => {
      const kick = Math.hypot(...o.map((x, a) => offset[k + 1][j][a] - 2 * x + offset[k - 1][j][a])) / (DT * DT)
      if (kick > accel) { accel = kick; where = [j, k] }
    })
    target[k].feet.forEach((a, j) => {
      const b = target[k + 1].feet[j]
      const planted = a[1] < floor.toes + DOWN && b[1] < floor.toes + DOWN && flat(a, b) < STILL * DT
      if (planted) slide += flat(frames[k].feet[j], frames[k + 1].feet[j])
    })
  }
  return {
    jump: gap(rate(2), rate(1)) * deg, // deg/s change of joint rate across the switch
    accel: accel * deg, // deg/s^2, peak second difference of the offset from the destination
    slide: slide * 1000, // mm a toe joint travels while the destination has that foot planted
    sink: Math.max(0, floor.low - low) * 1000, // mm below the lowest height either clip reaches alone
    area: area * 100, // cm s, mean distance of hands, toes and head from the destination pose
    over: over * deg, // degrees by which a joint's offset grows beyond its size at the switch
    // Which joint kicked hardest, how many frames after the switch, and how far apart the two clips were there.
    kickJoint: where && coreNames[where[0]], kickFrame: where && where[1] - 2,
    apart: where && source ? qangle(source[where[1]].q[where[0]], target[where[1]].q[where[0]]) * deg : null,
  }
}

const PAIRS = [['walk', 'ue_katana_iai'], ['ue_katana_iai', 'walk'], ['ue_katana_iai', 'idle'],
  ['walk', 'idle'], ['idle', 'walk'], ['cheer', 'idle']]
const STEADY = new Set(['walk', 'idle']) // authored facing one way throughout
const METHODS = ['crossfade', 'inertial', 'guarded', 'dead']
const FRAMES = Math.round((BLEND + TAIL) / DT)
const SPAN = FRAMES * DT
const starts = (name) => Array.from({ length: 8 }, (_, k) => 2 * DT + (k / 7) * (clips[name].D - SPAN - 4 * DT))
const rows = []
for (const [from, to] of PAIRS) {
  const floor = { toes: Infinity, low: Infinity }
  for (const name of [from, to]) {
    for (let t = 0; t <= clips[name].D; t += 1 / 60) {
      const r = read(sample(name, t), to)
      if (name === to) for (const f of r.feet) floor.toes = Math.min(floor.toes, f[1])
      for (const s of r.soles) floor.low = Math.min(floor.low, s[1])
    }
  }
  // A draw cut begins at its first frame; any other destination can be entered anywhere.
  const entries = to === 'ue_katana_iai' ? [2 * DT] : starts(to)
  for (const t0 of starts(from)) {
    for (const entry of entries) {
      const src = (tau) => sample(from, t0 + tau)
      // Turn the destination about the vertical so the hips face the same way at the switch,
      // as a runtime that owns facing would. Walk and idle already share one facing.
      const turn = STEADY.has(from) && STEADY.has(to) ? 0 : heading(src(0)) - heading(sample(to, entry))
      const yaw = qmul(qinv(parentQ), qmul(qexp([0, turn, 0]), parentQ))
      const up = new T.Vector3(0, 1, 0)
      const base = sample(to, entry).p, anchor = src(0).p
      const dst = (tau) => {
        const pose = sample(to, entry + tau)
        const q = Float64Array.from(pose.q)
        q.set(qmul(yaw, hipsQ(pose)), 4 * HIPS)
        const d = new T.Vector3(pose.p[0] - base[0], pose.p[1] - base[1], pose.p[2] - base[2]).applyAxisAngle(up, turn)
        return { q, p: [anchor[0] + d.x, base[1] + d.y, anchor[2] + d.z] }
      }
      const ticks = [-2, -1, ...Array.from({ length: FRAMES + 1 }, (_, k) => k)]
      const alone = (clip) => ticks.map((k) => read(clip(k * DT), to))
      const target = alone(dst)
      const r0 = core.map((i) => qangle([...src(0).q.subarray(4 * i, 4 * i + 4)], [...dst(0).q.subarray(4 * i, 4 * i + 4)]))
      const row = { from, to, t0, entry, turn: turn * deg, cost: cost({ src, dst, dt: DT, halfLife: HALF_LIFE, joints: core }) }
      const source = alone(src)
      row.source = measure(source, floor, target, r0)
      row.destination = measure(target, floor, target, r0)
      for (const method of METHODS) {
        const run = transition({ method, src, dst, T: BLEND, dt: DT, frames: FRAMES, halfLife: HALF_LIFE }).map((p) => read(p, to))
        row[method] = measure([source[0], source[1], ...run], floor, target, r0, source)
      }
      // The same per-frame blends with each joint kept on the side of the arc it started on.
      row.steady = {}
      for (const method of ['crossfade', 'dead']) {
        const run = transition({ method, src, dst, T: BLEND, dt: DT, frames: FRAMES, halfLife: HALF_LIFE, steady: true }).map((p) => read(p, to))
        row.steady[method] = measure([source[0], source[1], ...run], floor, target, r0, source).accel
      }
      rows.push(row)
    }
  }
}

const median = (v) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
const fmt = (x) => (x === null || x === undefined ? 'n/a' : Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2))
const KEYS = ['jump', 'accel', 'slide', 'sink', 'area', 'over']
const lines = [`Blend ${BLEND} s, tail ${TAIL} s, ${1 / DT} Hz, extrapolation and cost half-life ${HALF_LIFE} s.`,
  `Model sha256 ${createHash('sha256').update(file).digest('hex').slice(0, 12)}. Each cell is median / worst over the cases of that pair.`, '',
  '| Pair (cases) | What plays | Rate jump at switch (deg/s) | Peak kick of the correction (deg/s²) | Toe travel while planted in destination (mm) | Sink (mm) | Hands, toes, head off target (cm·s) | Offset growth (deg) |',
  '|---|---|---:|---:|---:|---:|---:|---:|']
const SNAP = 200000
const snaps = (pick) => rows.filter((r) => pick(r) > SNAP).length
const flips = ['crossfade', 'dead'].map((m) => `${m} ${snaps((r) => r[m].accel)} of ${rows.length} cases, ${snaps((r) => r.steady[m])} when each joint keeps its side of the arc`)
const ranks = []
for (const [from, to] of PAIRS) {
  const set = rows.filter((r) => r.from === from && r.to === to)
  const cell = (who, key) => { const v = set.map((r) => r[who][key]); return `${fmt(median(v))} / ${fmt(Math.max(...v))}` }
  for (const who of ['source', 'destination', ...METHODS]) {
    const label = who === 'source' ? 'source alone' : who === 'destination' ? 'destination alone' : who
    lines.push(`| ${from} → ${to} (${set.length}) | ${label} | ${KEYS.map((k) => (who === 'source' && k !== 'jump' && k !== 'sink' ? '' : cell(who, k))).join(' | ')} |`)
  }
  for (const method of METHODS) {
    for (const key of ['area', 'slide', 'accel']) {
      ranks.push({ from, to, n: set.length, method, key, rho: spearman(set.map((r) => r.cost), set.map((r) => r[method][key])) })
    }
  }
}
lines.push('', 'Rank correlation between the transition cost at the switch and what was measured afterwards:', '',
  '| Pair (cases) | Method | Off target | Toe travel | Kick |', '|---|---|---:|---:|---:|')
for (const [from, to] of PAIRS) {
  for (const method of METHODS) {
    const pick = (key) => ranks.find((r) => r.from === from && r.to === to && r.method === method && r.key === key)
    lines.push(`| ${from} → ${to} (${pick('area').n}) | ${method} | ${['area', 'slide', 'accel'].map((k) => fmt(pick(k).rho)).join(' | ')} |`)
  }
}
mkdirSync(folder, { recursive: true })
lines.push('', `Correction kicks above ${SNAP} deg/s²: ${flips.join('; ')}.`)
writeFileSync(join(folder, `blend-${BLEND}.json`), JSON.stringify({ blend: BLEND, dt: DT, tail: TAIL, halfLife: HALF_LIFE, rows, ranks }))
writeFileSync(join(folder, `blend-${BLEND}.md`), lines.join('\n') + '\n')
console.log(lines.join('\n'))
