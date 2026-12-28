// The frames a second a clip was made at, read off its keys: for the Studio's page (apps/studio/characters/mixer.ts) and for the
// server, which says how long the clip of a motion file is (apps/api/shelving.ts). No import.

/** Rates a clip is made at, the likeliest first. */
const RATES = [30, 60, 24, 25, 50, 48, 120]
/** `tracks`: the times of the keys of each, in seconds. The first rate whose frames its keys lie on, with some on frames that
 *  follow each other. A few keys far apart, or a take that was slowed by a number of its own, tell nothing: 30, as without a file. */
export function rateOf(tracks: readonly ArrayLike<number>[]): number {
  const all = tracks.filter((times) => times.length > 1)
  // The last key may stand where the clip was cut.
  const most = all.reduce((n, times) => n + times.length, 0) * 0.05
  let gap = Infinity
  for (const times of all) for (let i = 1; i < times.length; i++) gap = Math.min(gap, times[i] - times[i - 1])
  const fps = RATES.find((fps) => {
    let off = 0
    for (const times of all) for (let i = 0; i < times.length; i++) if (Math.abs(times[i] * fps - Math.round(times[i] * fps)) > 0.05 && ++off > most) return false
    return true
  })
  return fps && gap * fps < 1.5 ? fps : 30
}
