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
