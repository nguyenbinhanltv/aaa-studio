// Describe the inside of one stroke from sampled tip positions: where it holds, how long it
// accelerates and brakes, and how its travel is spaced. Rows use the format of coverage.mjs:
// consecutive {frame, tip:[x,y,z], root:[x,y,z]}. See references/direction.md.
import assert from 'node:assert/strict'

// Tip speed relative to the root on every inner frame, by central difference.
export function speeds({ fps, rows }) {
  assert.ok(Number.isFinite(fps) && fps > 0 && rows.length >= 3)
  for (const [i, r] of rows.entries()) {
    assert.ok(Number.isInteger(r.frame) && (!i || r.frame === rows[i - 1].frame + 1), 'Rows must be consecutive frames')
    for (const p of [r.tip, r.root]) assert.ok(Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))
  }
  const local = (r) => r.tip.map((x, j) => x - r.root[j])
  return rows.slice(1, -1).map((row, i) => {
    const a = local(rows[i]), b = local(rows[i + 2])
    return { frame: row.frame, speed: (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * fps) / 2 }
  })
}

// One stroke. `from` and `to` bound the search for its fastest frame (an authored swing window,
// or a few frames around a cue). The swing is the run of frames around that peak that stay above
// `still` times the peak speed. A hold is a run below that level.
//   holdBefore   frames held just before the swing starts
//   attack       frames from the start of the swing to the peak
//   follow       frames from the peak until the tip is still again
//   holdAfter    frames held just after the swing
//   half         share of the swing's travel covered in the first half of its time
//   crest        peak speed over the swing's mean speed
//   spacing      'slow start', 'slow end', 'slow both ends' or 'even'
// `open` is true when the swing runs into the edge of the rows, so a phase is cut short.
export function stroke({ fps, rows, from, to, still = 0.1, lean = 0.1, flat = 1.5 }) {
  const s = speeds({ fps, rows })
  const inside = s.filter((x) => x.frame >= from && x.frame <= to)
  assert.ok(inside.length, 'No sampled frame inside the search range')
  const top = Math.max(...inside.map((x) => x.speed))
  assert.ok(top > 0, 'The tip does not move inside the search range')
  const peak = s.findIndex((x) => x.frame >= from && x.frame <= to && x.speed === top)
  const level = still * top
  let a = peak, b = peak
  while (a > 0 && s[a - 1].speed >= level) a--
  while (b < s.length - 1 && s[b + 1].speed >= level) b++
  let before = 0, after = 0
  while (a - 1 - before >= 0 && s[a - 1 - before].speed < level) before++
  while (b + 1 + after < s.length && s[b + 1 + after].speed < level) after++
  const swing = s.slice(a, b + 1)
  const total = swing.reduce((sum, x) => sum + x.speed, 0)
  // Travel covered by the middle of the swing's time, counting half of a middle frame.
  const mid = (swing.length - 1) / 2
  const early = swing.reduce((sum, x, i) => sum + x.speed * (i < mid ? 1 : i === mid ? 0.5 : 0), 0)
  const half = swing.length > 1 ? early / total : 0.5
  const crest = top / (total / swing.length)
  const spacing = half < 0.5 - lean ? 'slow start' : half > 0.5 + lean ? 'slow end' : crest >= flat ? 'slow both ends' : 'even'
  const ms = (n) => (n * 1000) / fps
  return {
    peak: s[peak].frame, speed: top, start: s[a].frame, end: s[b].frame,
    holdBefore: before, attack: peak - a, follow: b - peak, holdAfter: after,
    holdBeforeMs: ms(before), attackMs: ms(peak - a), followMs: ms(b - peak), holdAfterMs: ms(after),
    travel: total / fps, half, crest, spacing,
    open: a === 0 || b === s.length - 1,
  }
}

// Frames that could each be a stroke: local speed peaks at least `share` of the fastest frame,
// kept at least `gap` frames apart (the faster one wins).
export function peaks({ fps, rows, share = 0.5, gap = 12 }) {
  const s = speeds({ fps, rows })
  const top = Math.max(...s.map((x) => x.speed))
  const found = s.filter((x, i) => x.speed >= share * top && (!i || s[i - 1].speed <= x.speed) && (i === s.length - 1 || s[i + 1].speed < x.speed))
  const kept = []
  for (const p of found.sort((x, y) => y.speed - x.speed)) if (kept.every((k) => Math.abs(k.frame - p.frame) >= gap)) kept.push(p)
  return kept.sort((x, y) => x.frame - y.frame)
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const size = (a) => Math.hypot(a[0], a[1], a[2])
const local = (r) => sub(r.tip, r.root)

// What the tip does after the fastest frame of a stroke. `rest` is the first frame from which it
// stays below `still` times the peak speed for `hold` frames, or null when it never does inside
// the rows (the move goes straight into another motion).
//   decay      speed 1, 2, ... `hold` frames after the peak, as shares of the peak (no threshold)
//   dip        lowest speed in the `hold` frames after the swing, as a share of the peak. A value
//              close to `still` means the end of the swing depends on that threshold
//   reverses   true when the tip heads back against the swing in those frames
//   stop       the frames right after the swing in which the tip stays under `still`: how many,
//              how many of them under a fifth of `still` (dead) and above it (moving), the path
//              the tip travels in them (drift, metres) and how far it runs past where the stop
//              ends (over, metres)
//   then       what ends the stop: 'back' (the tip returns against the swing), 'on' (it carries
//              on the same way) or 'end' (the rows end)
//   restMs     time from the peak to `rest`
//   past       distance from the furthest point of the swing back to the resting place, along the
//              swing direction, in metres. Small: an overshoot. Large: the move returns to a stance
//   turns      times the tip reverses along that direction between the peak and rest
export function settle({ fps, rows, from, to, still = 0.1, hold = 6 }) {
  const d = stroke({ fps, rows, from, to, still })
  const s = speeds({ fps, rows })
  const at = (frame) => rows[frame - rows[0].frame]
  const first = s[0].frame
  const speed = (frame) => s[frame - first]?.speed
  const level = still * d.speed
  const along = (frame) => sub(local(at(frame + 1)), local(at(frame - 1)))
  const way = along(d.peak), length = size(way)
  const dir = way.map((x) => x / length)
  let rest = null
  for (let f = d.end + 1; f + hold - 1 <= s.at(-1).frame; f++) {
    let quiet = true
    for (let k = 0; k < hold; k++) if (speed(f + k) >= level) { quiet = false; break }
    if (quiet) { rest = f; break }
  }
  const after = []
  for (let f = d.end + 1; f <= Math.min(d.end + hold, s.at(-1).frame); f++) after.push(f)
  const stop = { frames: 0, dead: 0, moving: 0, drift: 0, over: 0 }
  let then = 'end'
  for (let f = d.end + 1; f <= s.at(-1).frame; f++) {
    if (speed(f) >= level) { then = dot(along(f), dir) < 0 ? 'back' : 'on'; break }
    stop.frames++
    if (speed(f) < level / 5) stop.dead++; else stop.moving++
    stop.drift += speed(f) / fps
  }
  for (let f = d.end; f <= d.end + stop.frames; f++) stop.over = Math.max(stop.over, dot(sub(local(at(f)), local(at(d.end + stop.frames))), dir))
  const out = {
    stop, then,
    peak: d.peak, end: d.end, rest, restMs: rest === null ? null : ((rest - d.peak) * 1000) / fps,
    past: null, turns: null,
    decay: Array.from({ length: hold }, (_, k) => (speed(d.peak + k + 1) ?? null) === null ? null : speed(d.peak + k + 1) / d.speed),
    dip: after.length ? Math.min(...after.map(speed)) / d.speed : null,
    reverses: after.length ? after.some((f) => speed(f) >= level && dot(along(f), dir) < 0) : null,
  }
  if (rest !== null) {
    const home = local(at(rest))
    let far = 0, turns = 0, last = 1
    for (let f = d.peak; f <= rest; f++) {
      far = Math.max(far, dot(sub(local(at(f)), home), dir))
      const v = dot(along(f), dir)
      if (Math.abs(v) * fps / 2 >= level / 4 && Math.sign(v) !== last) { turns++; last = Math.sign(v) }
    }
    out.past = far
    out.turns = turns
  }
  return out
}

// The path of the tip over frames `start` to `end` of the rows (a stroke's swing).
//   step      largest tip travel in one frame, in metres
//   turn      largest change of travel direction between two consecutive frames, in degrees
//   sides     times the path starts bending the other way (0 for one clean arc)
//   share1    part of the travel covered by the largest step, share2 by the largest two in a row
//   sag       how far a straight line between two frames cuts inside the curve at most, metres
//             (an eighth of the largest second difference): what a trail joined frame to frame loses
//   pairs     mean change of step across even frames over the mean across odd frames, larger over
//             smaller. Near 1 for motion keyed every frame; large when every second frame is an
//             in-between of keys at half the rate
//   sweep     with a `base` in every row: largest change of blade direction in one frame, degrees
//   reach     with a `base`: tip path length over base path length
//   long      with a `base`: frames whose step is over half the blade length
export function arc({ rows, start, end, bend = 5 }) {
  const part = rows.filter((r) => r.frame >= start && r.frame <= end)
  assert.ok(part.length >= 3, 'An arc needs at least three frames')
  const steps = part.slice(1).map((r, i) => sub(local(r), local(part[i])))
  let turn = 0, sides = 0, normal = null
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1], b = steps[i]
    if (!(size(a) > 0 && size(b) > 0)) continue
    const angle = (Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (size(a) * size(b))))) * 180) / Math.PI
    turn = Math.max(turn, angle)
    if (angle < bend) continue
    const n = cross(a, b)
    if (normal && dot(n, normal) < 0) sides++
    normal = n
  }
  const lengths = steps.map(size), travel = lengths.reduce((sum, x) => sum + x, 0)
  let sag = 0
  const change = [0, 0], count = [0, 0]
  for (let i = 1; i < steps.length; i++) {
    sag = Math.max(sag, size(sub(steps[i], steps[i - 1])) / 8)
    const side = part[i].frame % 2
    change[side] += Math.abs(lengths[i] - lengths[i - 1])
    count[side]++
  }
  const mean = change.map((x, i) => (count[i] ? x / count[i] : 0))
  const out = {
    step: Math.max(...lengths), travel, turn, sides, sag,
    share1: Math.max(...lengths) / travel,
    share2: lengths.length > 1 ? Math.max(...lengths.slice(1).map((x, i) => x + lengths[i])) / travel : 1,
    pairs: Math.min(...mean) > 0 ? Math.max(...mean) / Math.min(...mean) : Infinity,
  }
  if (part.every((r) => Array.isArray(r.base))) {
    const blade = part.map((r) => { const v = sub(r.tip, r.base), l = size(v); return v.map((x) => x / l) })
    out.sweep = Math.max(...blade.slice(1).map((v, i) => (Math.acos(Math.max(-1, Math.min(1, dot(v, blade[i])))) * 180) / Math.PI))
    const hand = part.slice(1).reduce((sum, r, i) => sum + size(sub(sub(r.base, r.root), sub(part[i].base, part[i].root))), 0)
    out.reach = hand > 0 ? out.travel / hand : null
    const span = size(sub(part[0].tip, part[0].base))
    out.long = part.slice(1).filter((_, i) => lengths[i] > span / 2).map((r) => r.frame)
  }
  return out
}
