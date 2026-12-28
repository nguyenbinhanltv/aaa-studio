// The rule for a planted foot, on what was recorded of a clip: sums alone, so that a check reads it in Node
// (apps/studio/vfx/follow.ts, tests/vfx-follow.mjs). The Motion tab and the foot-lock markers count with it.
export const PLANT = 0.025,
  STILL = 0.3,
  // A planted ankle or toe is this close to the fighter's ground point.
  FLOOR = 0.2;

export interface Sample {
  t: number;
  root: [number, number, number];
  /** The lower of ankle and toe, per foot. */
  feet: [number, number, number][];
  /** Studio v2 A3: the watched bones (apps/studio/inspect.ts), in the order they were asked for. */
  bones?: [number, number, number][];
  /** How far a clip that goes some of the way and not at one speed has gone by then, where "In place" takes that out. */
  taken?: readonly [x: number, z: number];
}
/** One planted stretch of one foot (Studio v2 A3): from and to (seconds), the samples it spans, how far the foot slid
 *  while planted with the speed both planted feet share taken out (cm, the skate of the motion table), and where it
 *  stood (the mean of its frames, its lowest height). */
export interface FootLock {
  foot: 0 | 1;
  from: number;
  to: number;
  first: number;
  last: number;
  slide: number;
  at: [number, number, number];
}

/** The lowest height of one foot. Ten minutes of a clip are more frames than a call takes arguments. */
export const lowest = (s: readonly Sample[], f: number) => s.reduce((y, x) => Math.min(y, x.feet[f][1]), Infinity);

/** Each planted step of each foot (between two samples: its horizontal velocity and length of time), the speed the
 *  planted feet share (`mx`, `mz`: the travel a clip drawn in place leaves out) and the planted stretches the steps make,
 *  by the game's rule, each with its skate (cm: the slide with that shared speed taken out). The one code the motion
 *  table and the foot-lock markers of apps/studio/inspect.ts both count with (Studio v2 A3). */
export function footLocks(s: Sample[]) {
  const lows = [0, 1].map((f) => lowest(s, f));
  const steps = ([0, 1] as const).map((f) => {
    const out: { i: number; vx: number; vz: number; dt: number }[] = [];
    // Near its lowest and near the floor: a clip spent in the air (a fall, a flight) has a lowest point too.
    const down = (p: [number, number, number], root: [number, number, number]) => p[1] - lows[f] < PLANT && p[1] - root[1] < FLOOR;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1].feet[f],
        b = s[i].feet[f],
        dt = s[i].t - s[i - 1].t,
        [x, z] = s[i].taken ?? [0, 0],
        [x0, z0] = s[i - 1].taken ?? [0, 0];
      if (dt > 0 && down(a, s[i - 1].root) && down(b, s[i].root) && Math.abs(b[1] - a[1]) / dt < STILL) out.push({ i, vx: (b[0] + x - a[0] - x0) / dt, vz: (b[2] + z - a[2] - z0) / dt, dt });
    }
    return out;
  });
  // A clip drawn without its travel (an in-place take) carries both planted feet backwards
  // at the travel speed: the median planted velocity is that travel, and what is left over is the skate.
  const median = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);
  const flat = steps.flat(),
    mx = median(flat.map((x) => x.vx)),
    mz = median(flat.map((x) => x.vz));
  const spans = steps.map((st, f) => {
    // Steps on consecutive samples are one stretch.
    const out: FootLock[] = [];
    for (const x of st) {
      const last = out.at(-1);
      const d = Math.hypot(x.vx - mx, x.vz - mz) * x.dt * 100;
      if (last && last.last === x.i - 1) {
        last.last = x.i;
        last.to = s[x.i].t;
        last.slide += d;
      } else out.push({ foot: f as 0 | 1, from: s[x.i - 1].t, to: s[x.i].t, first: x.i - 1, last: x.i, slide: d, at: [0, 0, 0] });
    }
    for (const sp of out) {
      let px = 0,
        pz = 0,
        y = Infinity;
      for (let i = sp.first; i <= sp.last; i++) {
        const p = s[i].feet[f];
        px += p[0];
        pz += p[2];
        y = Math.min(y, p[1]);
      }
      const n = sp.last - sp.first + 1;
      sp.at = [px / n, y, pz / n];
    }
    return out;
  });
  return { steps, mx, mz, spans };
}
