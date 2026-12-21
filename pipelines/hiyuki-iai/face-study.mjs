// How far HIYUKI's eyelids close in every packed performance and gait clip, and how her blinks
// are timed. Closing is measured on the mesh, not by adding weights: the gap between paired
// upper-lid and lower-lid vertices, where the full blink shape defines "closed".
// A value above 1 means the lids are pushed past each other.
// Then the eyes: every eye movement relative to the head (size, frames, speed), and for every
// head turn whether the eyes moved first and whether a blink fell inside it.
//   node pipelines/hiyuki-iai/face-study.mjs <output folder under work/>
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const folder = process.argv[2]
assert.ok(folder, 'Give an output folder')
const FPS = 60
const file = readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometryOnly', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
let face
scene.traverse((o) => { if (o.morphTargetDictionary && 'EA_blink' in o.morphTargetDictionary) face = o })
assert.ok(face, 'No mesh with EA_blink')
const shapes = Object.fromEntries(Object.entries(face.morphTargetDictionary).map(([name, i]) => [name.replace('EA_', ''), face.geometry.morphAttributes.position[i]]))
assert.ok(face.geometry.morphTargetsRelative, 'Expected relative morph targets')
const rest = face.geometry.attributes.position

// Lid pairs for each eye. Upper-lid vertices are the ones the full blink moves down most; each is
// paired with the rising (lower-lid) vertex it meets when the blink is complete. The gap between
// the two, along the line that joins them at rest, is the eye's opening there. Left is +x.
const blink = shapes.blink
const P = (a, v) => [a.getX(v), a.getY(v), a.getZ(v)]
const far = Math.max(...Array.from({ length: blink.count }, (_, v) => Math.hypot(...P(blink, v))))
const lower = []
for (let v = 0; v < blink.count; v++) if (blink.getY(v) > 0.1 * far || shapes.blink_smile.getY(v) > 0.1 * far) lower.push(v)
const pairs = { L: [], R: [] }
for (let v = 0; v < blink.count; v++) {
  const d = P(blink, v)
  if (!(d[1] < 0 && Math.hypot(...d) > 0.5 * far)) continue
  const p = P(rest, v), shut = p.map((x, k) => x + d[k])
  let best = -1, near = 0.003
  for (const u of lower) {
    const q = P(rest, u), e = P(blink, u)
    const off = Math.hypot(...shut.map((x, k) => x - q[k] - e[k]))
    if (off < near) { near = off; best = u }
  }
  if (best < 0) continue
  const q = P(rest, best), line = p.map((x, k) => x - q[k]), open = Math.hypot(...line)
  if (open < 0.002) continue
  const n = line.map((x) => x / open)
  const left = P(blink, best).reduce((sum, x, k) => sum + (d[k] - x) * n[k], 0)
  pairs[p[0] > 0 ? 'L' : 'R'].push({ v, u: best, n, travel: -left })
}
assert.ok(pairs.L.length > 3 && pairs.R.length > 3, 'Could not pair both lids')
const lids = { L: pairs.L.map((x) => x.v), R: pairs.R.map((x) => x.v) }
const median = (v) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
// Closing of one eye by one shape at full weight: how much of the gap the blink closes it closes.
const closing = {}
for (const [name, shape] of Object.entries(shapes)) {
  closing[name] = {}
  for (const side of ['L', 'R']) {
    closing[name][side] = median(pairs[side].map(({ v, u, n, travel }) => {
      const dv = P(shape, v), du = P(shape, u)
      return -dv.reduce((sum, x, k) => sum + (x - du[k]) * n[k], 0) / travel
    }))
  }
}

const read = (name) => JSON.parse(gunzipSync(readFileSync(`projects/studio-demo/content/characters/hiyuki-performance/${name}.json.gz`)))
// The walk is packed twice; keep one copy of each clip.
const entries = [...read('acting'), ...read('gait')].filter((e, i, all) => all.findIndex((o) => o.label === e.label) === i)
const eyes = ['eyeL', 'eyeR'].map((n) => scene.getObjectByName(n)), head = scene.getObjectByName('head')
assert.ok(eyes.every(Boolean) && head, 'Eye or head bone missing')
const eyeRest = eyes.map((b) => b.quaternion.clone().invert())
const deg = 180 / Math.PI
const EYE_MOVE = 30, HEAD_TURN = 60 // deg/s: slower than this is not counted as a movement
const moves = [], turns = []
const BLINKS = ['blink', 'blink_L', 'blink_R', 'blink_smile', 'blink_smile_L', 'blink_smile_R']
const rows = []
const events = []
for (const e of entries) {
  const n = Math.max(...Object.values(e.weights).map((s) => s.length))
  const at = (key, f) => e.weights[key]?.[Math.min(f, e.weights[key].length - 1)] ?? 0
  const shut = { L: [], R: [] }, weight = [], byBlink = []
  for (let f = 0; f < n; f++) {
    for (const side of ['L', 'R']) shut[side].push(Object.keys(e.weights).reduce((sum, key) => sum + at(key, f) * (closing[key]?.[side] ?? 0), 0))
    // The plain sum of every eye shape's weight, the check this replaces.
    weight.push(Object.keys(e.weights).filter((k) => BLINKS.includes(k) || k.endsWith('_eye')).reduce((sum, k) => sum + at(k, f), 0))
    byBlink.push(BLINKS.reduce((sum, key) => sum + at(key, f) * Math.max(closing[key].L, closing[key].R), 0))
  }
  const both = shut.L.map((x, f) => Math.max(x, shut.R[f]))
  const peak = Math.max(...both), frame = both.indexOf(peak)
  // A blink: both lids at least 90 % closed. Closing and opening are timed between 10 % and 90 %
  // of the way from the lid's level before the blink.
  const found = []
  for (let f = 1; f < n; f++) {
    if (!(Math.min(shut.L[f], shut.R[f]) >= 0.9 && Math.min(shut.L[f - 1], shut.R[f - 1]) < 0.9)) continue
    let end = f
    while (end + 1 < n && Math.min(shut.L[end + 1], shut.R[end + 1]) >= 0.9) end++
    let a = f, b = end
    while (a > 0 && shut.L[a - 1] < shut.L[a] - 1e-4) a--
    while (b + 1 < n && shut.L[b + 1] < shut.L[b] - 1e-4) b++
    found.push({ clip: e.label, start: a, shut: f, open: end + 1, end: b, close: f - a, hold: end - f + 1, reopen: b - end, before: shut.L[a], after: shut.L[b] })
    f = end
  }
  events.push(...found)
  // Eyes and head, sampled from the clip on the rig.
  const mixer = new T.AnimationMixer(scene)
  const action = mixer.clipAction(T.AnimationClip.parse(e.clip))
  action.play()
  const look = [], face = []
  for (let f = 0; f < n; f++) {
    action.time = Math.min(f / FPS, e.clip.duration)
    mixer.update(0)
    scene.updateMatrixWorld(true)
    look.push(eyes[0].quaternion.clone())
    face.push(head.getWorldQuaternion(new T.Quaternion()))
  }
  action.stop()
  mixer.uncacheRoot(scene)
  // Runs of frames faster than a threshold, with the angle between their first and last pose.
  const runs = (poses, level) => {
    const out = []
    for (let f = 1; f < n; f++) {
      if (poses[f].angleTo(poses[f - 1]) * deg * FPS < level) continue
      let end = f, peak = 0
      while (end + 1 < n && poses[end + 1].angleTo(poses[end]) * deg * FPS >= level) end++
      for (let k = f; k <= end; k++) peak = Math.max(peak, poses[k].angleTo(poses[k - 1]) * deg * FPS)
      out.push({ start: f - 1, end, frames: end - f + 1, size: poses[end].angleTo(poses[f - 1]) * deg, peak })
      f = end
    }
    return out
  }
  const eyeRuns = runs(look, EYE_MOVE).filter((m) => m.size >= 0.5)
  const headRuns = runs(face, HEAD_TURN).filter((m) => m.size >= 10)
  moves.push(...eyeRuns.map((m) => ({ clip: e.label, ...m })))
  for (const t of headRuns) {
    // The eye movement that starts closest to the start of the turn, within a third of a second.
    const near = eyeRuns.filter((m) => Math.abs(m.start - t.start) <= FPS / 3).sort((a, b) => Math.abs(a.start - t.start) - Math.abs(b.start - t.start))[0]
    turns.push({ clip: e.label, ...t, eyeLead: near ? t.start - near.start : null, blink: found.some((b) => b.shut >= t.start - 3 && b.shut <= t.end + 3) })
  }
  const away = Math.max(...look.map((q) => 2 * Math.acos(Math.min(1, Math.abs(q.clone().multiply(eyeRest[0]).w))) * deg))
  rows.push({
    label: e.label, group: e.group, loop: e.loop, frames: n, peak, frame, peakWeight: Math.max(...weight),
    past: both.filter((x) => x > 1.02).length,
    // Frames where shapes other than the blink add closing while the blink is over half way.
    stacked: both.filter((x, f) => byBlink[f] > 0.5 && x - byBlink[f] > 0.05).length,
    blinks: found.length, starts: found.map((b) => b.shut),
    eyeMoves: eyeRuns.length, away, headTurns: headRuns.length,
    winks: ['L', 'R'].filter((side) => shut[side].some((x, f) => x >= 0.9 && shut[side === 'L' ? 'R' : 'L'][f] < 0.5)).join(''),
  })
}

const f2 = (x) => x.toFixed(2), ms = (frames) => Math.round((frames * 1000) / FPS)
const lines = [`Lid pairs: ${lids.L.length} left, ${lids.R.length} right. Closing of each eye shape at full weight, as a share of the full blink (left / right):`, '',
  Object.entries(closing).filter(([, c]) => Math.abs(c.L) > 0.02 || Math.abs(c.R) > 0.02).map(([k, c]) => `${k} ${f2(c.L)} / ${f2(c.R)}`).join(', '), '',
  '| Clip | Frames | Blinks | Wink | Most closed (1 = blink) | At frame | Frames past closed | Largest sum of eye weights | Frames where an expression adds closing to a blink |', '|---|---:|---:|---|---:|---:|---:|---:|---:|']
for (const r of rows) lines.push(`| ${r.label} | ${r.frames} | ${r.blinks} | ${r.winks} | ${f2(r.peak)} | ${r.frame} | ${r.past} | ${f2(r.peakWeight)} | ${r.stacked} |`)
const gaps = rows.flatMap((r) => r.starts.slice(1).map((s, i) => (s - r.starts[i]) / FPS))
const col = (k) => events.map((b) => b[k])
const spread = (v) => (v.length ? `${ms(Math.min(...v))}–${ms(Math.max(...v))} ms, median ${ms(median(v))}` : 'none')
lines.push('', `${events.length} blinks in ${rows.length} clips. Closing ${spread(col('close'))}. Held shut ${spread(col('hold'))}. Reopening ${spread(col('reopen'))}.`,
  `Reopening is longer than closing in ${events.filter((b) => b.reopen > b.close).length} of ${events.length}.`,
  `Gaps between blinks inside one clip: ${gaps.length ? `${Math.min(...gaps).toFixed(2)}–${Math.max(...gaps).toFixed(2)} s, median ${median(gaps).toFixed(2)} s, ${gaps.filter((g) => g < 1).length} under 1 s` : 'none'}.`,
  `Seconds of clip per blink: ${(rows.reduce((s, r) => s + r.frames, 0) / FPS / events.length).toFixed(1)}. Clips with no blink: ${rows.filter((r) => !r.blinks).map((r) => `${r.label} (${(r.frames / FPS).toFixed(1)} s)`).join(', ') || 'none'}.`)
const sizes = moves.map((m) => m.size), quick = moves.filter((m) => m.frames <= 3).length
const led = turns.filter((t) => t.eyeLead !== null && t.eyeLead > 0).length, together = turns.filter((t) => t.eyeLead === 0).length, late = turns.filter((t) => t.eyeLead !== null && t.eyeLead < 0).length
lines.push('', `Eye movements (faster than ${EYE_MOVE} deg/s relative to the head, at least 0.5°): ${moves.length} in ${rows.filter((r) => r.eyeMoves).length} clips. Size ${Math.min(...sizes).toFixed(1)}–${Math.max(...sizes).toFixed(1)}°, median ${median(sizes).toFixed(1)}°. Length ${ms(Math.min(...moves.map((m) => m.frames)))}–${ms(Math.max(...moves.map((m) => m.frames)))} ms, median ${ms(median(moves.map((m) => m.frames)))}; ${quick} of ${moves.length} finish within 3 frames (50 ms).`,
  `Furthest an eye turns from its rest direction in any clip: ${Math.max(...rows.map((r) => r.away)).toFixed(1)}°. Clips above 10°: ${rows.filter((r) => r.away > 10).map((r) => `${r.label} ${r.away.toFixed(0)}°`).join(', ') || 'none'}.`,
  `Head turns (faster than ${HEAD_TURN} deg/s, at least 10°): ${turns.length}. Eyes start first in ${led}, on the same frame in ${together}, after the head in ${late}, and no eye movement within a third of a second in ${turns.filter((t) => t.eyeLead === null).length}. A blink falls inside ${turns.filter((t) => t.blink).length} of them.`)
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'face-study.json'), JSON.stringify({ closing, rows, events, moves, turns }))
writeFileSync(join(folder, 'face-study.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
