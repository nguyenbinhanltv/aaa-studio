import type { Clip } from "../../../packages/project-api/scene";

const SWINGS = 32;

/** The swings of the clip, each with the blade that goes farthest in it and the moment its blow falls: those the clip
 *  names, else where a blade's point is at its fastest. */
export function swingBeats(r: {
  clip: Pick<Clip, "hits" | "swings" | "blade">;
  blades: { tip: Float32Array }[];
  samples: { root: readonly number[] }[];
  dt: number;
  n: number;
}) {
  const speed = (k: number, i: number) => {
    const { tip } = r.blades[k],
      a = i * 3 - 3,
      root = r.samples[i].root,
      was = r.samples[i - 1].root;
    return Math.hypot(tip[a + 3] - tip[a] - root[0] + was[0], tip[a + 4] - tip[a + 1] - root[1] + was[1], tip[a + 5] - tip[a + 2] - root[2] + was[2]) / r.dt;
  };
  let spans = r.clip.swings ?? [];
  if (!spans.length) {
    const fastest = r.samples.map((_, i) => (i ? Math.max(0, ...r.blades.map((_, k) => speed(k, i))) : 0)),
      floor = Math.max(4, 0.4 * Math.max(...fastest)),
      found: [number, number][] = [];
    fastest.forEach((s, i) => {
      if (s < floor) return;
      const last = found.at(-1);
      if (last && (i - 1) * r.dt - last[1] < 0.06) last[1] = i * r.dt;
      else found.push([(i - 1) * r.dt, i * r.dt]);
    });
    spans = found.filter(([from, to]) => to - from > 0.04);
  }
  const out: { from: number; to: number; blow: number; blade: number; peak: number; slow: number; marked: boolean }[] = [],
    { drawn } = r.clip.blade ?? {};
  if (!r.blades.length) return out;
  for (const [from, to] of spans) {
    const first = Math.max(1, Math.floor(from / r.dt)),
      last = Math.min(r.n - 1, Math.ceil(to / r.dt));
    let blade = 0,
      far = 0,
      peak = first;
    r.blades.forEach((_, k) => {
      let long = 0,
        top = 0,
        when = first;
      for (let i = first; i <= last; i++) {
        const s = speed(k, i);
        long += s * r.dt;
        if (s > top) (top = s), (when = i);
      }
      if (long > far) (far = long), (blade = k), (peak = when);
    });
    if (far < 0.15) continue;
    const hit = r.clip.hits?.find((x) => x > from - 0.04 && x < to + 0.05),
      blow = hit ?? peak * r.dt;
    // An arm that swings while its blade is put away leaves no trail.
    if (drawn && !drawn.some(([a, b]) => blow >= a && blow <= b)) continue;
    // The same speed samples also locate the first braking frame past the peak for suggested sound timing.
    let slow = peak;
    const top = speed(blade, peak);
    while (slow < last && speed(blade, slow) > top * 0.6) slow++;
    out.push({ from, to, blow, blade, peak: peak * r.dt, slow: slow * r.dt, marked: hit !== undefined });
  }
  return out.slice(0, SWINGS);
}
