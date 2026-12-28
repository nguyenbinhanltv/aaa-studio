// Curves through numbers.

/** Through points [x, y, slope]. Before the first and after the last it stays where they are. */
export const through = (points: readonly (readonly [x: number, y: number, slope: number])[]) => (x: number) => {
  const last = points[points.length - 1];
  if (x <= points[0][0]) return points[0][1];
  if (x >= last[0]) return last[1];
  const i = points.findIndex(([at]) => at >= x),
    [x0, y0, m0] = points[i - 1],
    [x1, y1, m1] = points[i],
    h = x1 - x0,
    t = (x - x0) / h,
    a = t * t,
    b = a * t;
  return (2 * b - 3 * a + 1) * y0 + (b - 2 * a + t) * h * m0 + (3 * a - 2 * b) * y1 + (b - a) * h * m1;
};

/** Through numbers at their times, at rest at both ends and never past one of them on the way to the next (Fritsch and
 *  Carlson): a hand that is told two places does not swing over the second. `slopes`: where the way through is known, by its
 *  time. `loop`: the last number is the first one again, and the way goes on over the seam. */
export function smoothly(xs: readonly number[], ys: readonly number[], slopes?: ReadonlyMap<number, number>, loop = false): (x: number) => number {
  if (loop && xs.length > 2) {
    const end = xs.length - 1,
      long = xs[end] - xs[0];
    return smoothly([xs[end - 1] - long, ...xs, xs[1] + long], [ys[end - 1], ...ys, ys[1]], slopes);
  }
  const step = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  return through(
    xs.map((x, i) => {
      const known = slopes?.get(x);
      if (known !== undefined) return [x, ys[i], known];
      if (i === 0 || i === xs.length - 1) return [x, ys[i], 0];
      const a = step(i - 1),
        b = step(i),
        before = x - xs[i - 1],
        after = xs[i + 1] - x;
      return [x, ys[i], a * b <= 0 ? 0 : (3 * (before + after)) / ((2 * after + before) / a + (after + 2 * before) / b)];
    }),
  );
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** From 0 to 1, standing still at both ends. */
export const ease = (x: number) => {
  const t = clamp(x);
  return t * t * t * (t * (6 * t - 15) + 10);
};
/** The larger of two, going over from one to the other within about `soft`. */
export const larger = (a: number, b: number, soft: number) => (a + b + Math.sqrt((a - b) ** 2 + soft ** 2)) / 2;
/** At least as much in every frame, without a corner: some frames before it is needed it begins. */
export function softly(need: number[], wide = 5) {
  const most = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - wide), i + wide + 1)));
  return most.map((_, i) => {
    let sum = 0,
      all = 0;
    for (let j = -wide; j <= wide; j++) {
      const w = 1 + Math.cos((Math.PI * j) / (wide + 1));
      sum += w * most[Math.max(0, Math.min(need.length - 1, i + j))];
      all += w;
    }
    return sum / all;
  });
}
/** Works on a list that goes on over its end, where it does. */
export function round(list: number[], loop: boolean, by: (list: number[]) => number[]) {
  if (!loop) return by(list);
  const n = list.length,
    more = Math.min(n, 24);
  return by([...list.slice(n - more), ...list, ...list.slice(0, more)]).slice(more, more + n);
}
/** The same for frames of a loop of which the last one is the first once more. */
export function roundClosed(list: number[], loop: boolean, by: (list: number[]) => number[]) {
  if (!loop) return by(list);
  const out = round(list.slice(0, -1), true, by);
  return [...out, out[0]];
}
/** The runs in a list that say so, by their first and their last place. */
export function runs<Item>(list: readonly Item[], says: (item: Item, i: number) => unknown): [number, number][] {
  const out: [number, number][] = [];
  list.forEach((item, i) => {
    if (!says(item, i)) return;
    const last = out.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else out.push([i, i]);
  });
  return out;
}
