// Monotone maps in seconds. The inverse chooses the first occurrence, so holding a pose cannot repeat a cue.
import { lastTick, tickAt, type ClockKey, type Curve, type MotionEdit } from "./edit";
import { FPS } from "./text";

export function betweenKeys<T extends { time: number }>(keys: T[], time: number): [T, T, number] {
  let lo = 0, hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time <= time) lo = mid + 1;
    else hi = mid;
  }
  const a = keys[Math.max(0, lo - 1)], b = keys[Math.min(lo, keys.length - 1)];
  return [a, b, a === b ? 0 : (time - a.time) / (b.time - a.time)];
}

export function ease(w: number, curve: Curve) {
  switch (curve) {
    case "hold": return 0;
    case "linear": return w;
    case "in": return w * w;
    case "out": return w * (2 - w);
    case "overshoot": return 1 + (w - 1) ** 2 * (2.25 * w - 1);
    default: return w * w * (3 - 2 * w);
  }
}

export function sourceAt(clock: ClockKey[], time: number) {
  if (!clock.length) return time;
  const [a, b, w] = betweenKeys(clock, time);
  return a.source + (b.source - a.source) * (a.ramp ? ease(w, "smooth") : w);
}

export function outputAt(edit: MotionEdit, source: number): number | null {
  const { clock } = edit;
  if (!clock.length) return source >= 0 && source <= edit.duration ? source : null;
  if (source < clock[0].source - 1e-8 || source > clock.at(-1)!.source + 1e-8) return null;
  let lo = 0, hi = clock.at(-1)!.time;
  for (let i = 0; i < 35; i++) {
    const mid = (lo + hi) / 2;
    if (sourceAt(clock, mid) < source - 1e-9) lo = mid;
    else hi = mid;
  }
  return tickAt(hi) / FPS;
}

/** Carry the edit's own intervals, keys and hand changes along with their source. An operation never silently merges keys. */
export function withClock(edit: MotionEdit, clock: ClockKey[]): MotionEdit {
  const next: MotionEdit = { ...edit, clock };
  const end = (lastTick(next) + 1) / FPS;
  const remap = (t: number) => outputAt(next, sourceAt(edit.clock, t));
  const edge = (t: number, right: boolean) => {
    if (t > lastTick(edit) / FPS + 1e-8) return end;
    const source = sourceAt(edit.clock, t);
    if (source < (clock[0]?.source ?? 0)) return 0;
    if (source > (clock.at(-1)?.source ?? edit.duration)) return end;
    if (right && source === (clock.at(-1)?.source ?? edit.duration) && t === edit.duration) return end;
    return remap(t) ?? end;
  };
  const range = <T extends { start: number; end: number; fade: number }>(r: T) => {
    const start = edge(r.start, false), stop = edge(r.end, true);
    return { ...r, start, end: stop, fade: r.fade * (stop - start) / (r.end - r.start) };
  };
  const keyed = <T extends { time: number }>(keys: T[]) => keys.flatMap((key) => {
    const time = remap(key.time);
    return time === null ? [] : [{ ...key, time }];
  });
  const nonempty = (r: { start: number; end: number }) => r.start < r.end;
  next.layers = edit.layers.map((l) => ({ ...range(l), keys: keyed(l.keys), face: keyed(l.face) })).filter(nonempty);
  next.pins = edit.pins.map(range).filter(nonempty);
  next.grips = keyed(edit.grips);
  return next;
}
