// How far HIYUKI's eyelids close in every packed performance and gait clip, and how her blinks
// are timed. Closing is measured on the mesh, not by adding weights: the gap between paired
// upper-lid and lower-lid vertices, where the full blink shape defines "closed".
// A value above 1 means the lids are pushed past each other.
// Then the eyes: every eye movement relative to the head (size, frames, speed), and for every
// head turn whether the eyes moved first and whether a blink fell inside it.
// Last, the claims of the second round of sources: length of an eye movement against its size,
// its speed profile and overshoot, whether the lids follow a vertical movement, the shape of the
// reopening, and whether blinks cover changes of gaze.
//   node projects/studio-demo/pipelines/hiyuki-iai/face-study.mjs <output folder under work/>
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
scene.updateMatrixWorld(true)
const headRest = head.getWorldQuaternion(new T.Quaternion())
const deg = 180 / Math.PI
const EYE_MOVE = 30, HEAD_TURN = 60 // deg/s: slower than this is not counted as a movement
const moves = [], turns = [], cover = { blinks: 0, onMove: 0, chance: 0 }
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
  // The left eye's direction as angles down and to the side in the head's rest frame, in degrees.
  const gaze = look.map((q) => {
    const d = q.clone().multiply(eyeRest[0])
    const size = Math.hypot(d.x, d.y, d.z), k = size > 1e-9 ? (2 * Math.atan2(size, Math.abs(d.w)) * Math.sign(d.w || 1) * deg) / size : 0
    const v = new T.Vector3(d.x * k, d.y * k, d.z * k).applyQuaternion(headRest)
    return { down: v.x, side: v.y }
  })
  for (const [i, m] of eyeRuns.entries()) {
    // Up to six frames after the movement, stopping where the next one starts.
    const last = Math.min(n - 1, m.end + 6, eyeRuns[i + 1]?.start ?? n)
    let far = 0
    for (let k = m.start; k <= last; k++) far = Math.max(far, look[k].angleTo(look[m.start]) * deg)
    // Peak speed over mean speed: 1 for a straight ramp, 1.5 for a smoothstep ease.
    m.shape = m.peak / ((m.size / m.frames) * FPS)
    m.over = Math.max(0, far - look[last].angleTo(look[m.start]) * deg) / m.size
    m.down = gaze[m.end].down - gaze[m.start].down
    m.side = gaze[m.end].side - gaze[m.start].side
    let shutFrames = 0
    for (let k = m.start + 1; k <= m.end; k++) if (byBlink[k] > 0.5) shutFrames++
    m.covered = shutFrames * 2 >= m.frames
    m.lid = found.some((b) => b.start <= m.end && b.end >= m.start) ? null : shut.L[m.end] - shut.L[m.start]
  }
  // Blinks that fall on an eye movement, against blinks of the same length placed anywhere.
  const moving = new Uint8Array(n)
  for (const m of eyeRuns) for (let k = m.start; k <= m.end; k++) moving[k] = 1
  for (const b of found) {
    const length = b.end - b.start
    const hits = (from) => { for (let k = from; k <= from + length; k++) if (moving[k]) return true; return false }
    let places = 0, hit = 0
    for (let from = 0; from + length < n; from++) { places++; if (hits(from)) hit++ }
    cover.blinks++
    if (hits(b.start)) cover.onMove++
    cover.chance += places ? hit / places : 0
    // The reopening: share of its time spent on the first half of the travel and on the last fifth.
    const lidAt = (t) => { const i = Math.min(Math.floor(t), n - 2); return shut.L[i] + (shut.L[i + 1] - shut.L[i]) * (t - i) }
    const from = b.open - 1, top = shut.L[from], travel = top - shut.L[b.end]
    const reach = (share) => { for (let t = from; t <= b.end; t += 0.05) if (lidAt(t) <= top - share * travel) return t - from; return b.end - from }
    b.firstHalf = b.reopen ? reach(0.5) / b.reopen : null
    b.lastFifth = b.reopen ? (b.reopen - reach(0.8)) / b.reopen : null
    // The lid's own closing and reopening, between a tenth and nine tenths of each travel, so an
    // expression that eases in before the blink is not counted as closing.
    const cross = (level, a, z) => { for (let t = a; t <= z; t += 0.05) if ((lidAt(t) - level) * (lidAt(a) - level) <= 0) return t; return z }
    const rise = shut.L[b.shut] - shut.L[b.start]
    b.closeMs = ((cross(shut.L[b.start] + 0.9 * rise, b.start, b.shut) - cross(shut.L[b.start] + 0.1 * rise, b.start, b.shut)) * 1000) / FPS
    b.reopenMs = ((reach(0.9) - reach(0.1)) * 1000) / FPS
    b.smile = ['blink_smile', 'blink_smile_L', 'blink_smile_R'].reduce((sum, key) => sum + at(key, b.shut), 0) > at('blink', b.shut)
    b.offset = Math.max(...Array.from({ length: b.end - b.start + 1 }, (_, k) => Math.abs(shut.L[b.start + k] - shut.R[b.start + k])))
  }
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
// Rank correlation, with ties given their mean rank.
const ranks = (v) => { const order = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = []; for (let i = 0; i < order.length;) { let j = i; while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++; for (let k = i; k <= j; k++) r[order[k][1]] = (i + j) / 2; i = j + 1 } return r }
const corr = (a, b) => { const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length; let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += (x - ma) * (b[i] - mb); aa += (x - ma) ** 2; bb += (b[i] - mb) ** 2 }); return ab / Math.sqrt(aa * bb) }
const bySize = [...moves].sort((a, b) => a.size - b.size), third = Math.ceil(bySize.length / 3)
const band = (part) => `${part[0].size.toFixed(1)}–${part.at(-1).size.toFixed(1)}°: ${ms(median(part.map((m) => m.frames)))} ms (${ms(Math.min(...part.map((m) => m.frames)))}–${ms(Math.max(...part.map((m) => m.frames)))})`
const upDown = moves.filter((m) => Math.abs(m.down) >= 2 && m.lid !== null)
const big = moves.filter((m) => m.size >= 10)
const cv = (v) => { const mean = v.reduce((x, y) => x + y, 0) / v.length; return Math.sqrt(v.reduce((x, y) => x + (y - mean) ** 2, 0) / v.length) / mean }
const plain = events.filter((b) => b.offset < 0.5)
const kind = (smile) => { const v = events.filter((b) => b.smile === smile); const span = (k) => `${Math.round(Math.min(...v.map((b) => b[k])))}–${Math.round(Math.max(...v.map((b) => b[k])))} ms, median ${Math.round(median(v.map((b) => b[k])))}`; return v.length ? `${v.length}: closing ${span('closeMs')}; held ${spread(v.map((b) => b.hold))}; reopening ${span('reopenMs')}; reopening longer than closing in ${v.filter((b) => b.reopenMs > b.closeMs).length}` : 'none' }
lines.push('', 'Second round of sources.', '',
  `Length against size (rank correlation over ${moves.length} movements): ${f2(corr(ranks(moves.map((m) => m.size)), ranks(moves.map((m) => m.frames))))}. Median length by size, smallest third to largest: ${[bySize.slice(0, third), bySize.slice(third, 2 * third), bySize.slice(2 * third)].map(band).join('; ')}.`,
  `Peak speed over mean speed (1 = straight ramp, 1.5 = smoothstep): median ${f2(median(moves.map((m) => m.shape)))}, ${moves.filter((m) => m.shape <= 1.2).length} of ${moves.length} at or under 1.2. Movements that run more than 10 % past where they end: ${moves.filter((m) => m.over > 0.1).length}.`,
  `Movements with at least 2° up or down, outside a blink: ${upDown.length}. Lid gap changes by 2 % of a blink or more in ${upDown.filter((m) => Math.abs(m.lid) >= 0.02).length}; in the direction of the eye in ${upDown.filter((m) => Math.abs(m.lid) >= 0.02 && Math.sign(m.lid) === Math.sign(m.down)).length}.`,
  `Movements of 10° or more: ${big.length}. Made mostly under closed lids: ${big.filter((m) => m.covered).length}. Blinks that touch an eye movement: ${cover.onMove} of ${cover.blinks}; ${cover.chance.toFixed(1)} expected if blinks fell anywhere in their clip.`,
  `Lid travel timed between 10 % and 90 %. Plain blinks, ${kind(false)}. Eyes closed in a smile, ${kind(true)}.`,
  `Reopening: the first half of the travel takes a median ${f2(median(events.filter((b) => b.firstHalf !== null).map((b) => b.firstHalf)))} of its time and the last fifth of the travel ${f2(median(events.filter((b) => b.lastFifth !== null).map((b) => b.lastFifth)))} (a straight ramp gives 0.50 and 0.20).`,
  `Spread of the hold (standard deviation over mean): ${f2(cv(col('hold')))}; of the gaps between blinks: ${gaps.length > 1 ? f2(cv(gaps)) : 'n/a'}. Blinks per minute of clip: ${((events.length * 60 * FPS) / rows.reduce((sum, r) => sum + r.frames, 0)).toFixed(1)}. Blinks of both eyes where the two lids differ by more than 2 % at any frame: ${plain.filter((b) => b.offset > 0.02).length} of ${plain.length}.`)
mkdirSync(folder, { recursive: true })
writeFileSync(join(folder, 'face-study.json'), JSON.stringify({ closing, rows, events, moves, turns, cover }))
writeFileSync(join(folder, 'face-study.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
