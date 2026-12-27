// Studio v2 L3a: the Studio's small signal store (plan section 6, rule R2).
//   signal(v)        a value: s() reads it (and subscribes the running effect), s.set(v) writes, s.peek() reads quietly
//   computed(fn)     a value derived from others, worked out again only when one of them changed and it is read
//   effect(fn)       runs fn now, then again when what it read changed: at most once per animation frame,
//                    all pending effects together in one requestAnimationFrame. Returns the stop function.
//   text(node, fn)   an effect that writes fn() into a text node only when the string differs
//   every(on, fn)    fn every second (or `ms`) while on() is true, nothing while it is false: a slow poll tied to what
//                    shows, in place of a setInterval that runs for ever (Studio v3 F2)
// Values that change every frame (uProgress, the timeline time, perf numbers) are written straight into a
// fixed text node by the frame loop, not through here; nothing in this file allocates per frame.
import { t } from "../lang";
import { escalate, report } from "./errors";

interface Source {
  subs: Set<Observer>;
}
interface Observer {
  deps: Set<Source>;
  stale(): void;
}

let running: Observer | null = null;
const track = (s: Source) => {
  if (running) {
    s.subs.add(running);
    running.deps.add(s);
  }
};
const untrack = (o: Observer) => {
  for (const d of o.deps) d.subs.delete(o);
  o.deps.clear();
};
function within<T>(o: Observer, fn: () => T): T {
  const was = running;
  running = o;
  try {
    return fn();
  } finally {
    running = was;
  }
}
const notify = (s: Source) => {
  for (const o of [...s.subs]) o.stale();
};

export interface Read<T> {
  (): T;
  peek(): T;
}
export interface Signal<T> extends Read<T> {
  set(v: T): void;
  update(fn: (v: T) => T): void;
}

export function signal<T>(value: T, equal: (a: T, b: T) => boolean = Object.is): Signal<T> {
  const src: Source = { subs: new Set() };
  const s = (() => (track(src), value)) as Signal<T>;
  s.peek = () => value;
  s.set = (v) => {
    if (equal(value, v)) return;
    value = v;
    notify(src);
  };
  s.update = (fn) => s.set(fn(value));
  return s;
}

export function computed<T>(fn: () => T): Read<T> {
  let value: T,
    dirty = true;
  const node: Source & Observer = {
    subs: new Set(),
    deps: new Set(),
    stale() {
      if (dirty) return;
      dirty = true;
      notify(node);
    },
  };
  const read = () => {
    if (dirty) {
      untrack(node);
      value = within(node, fn);
      dirty = false;
    }
    return value;
  };
  const c = (() => (track(node), read())) as Read<T>;
  c.peek = read;
  return c;
}

// ---- DOM effects: batched into one requestAnimationFrame
// U1.1: each effect is caught on its own. One that throws is shown (apps/studio/ui/errors.ts) and the others of the
// frame still run; it runs again when a value it read before the throw changes. The first throw of a frame is thrown
// on after the frame's effects, so the console and the tests still see it as an uncaught error.
const queue = new Set<Observer & { run(): { error: unknown } | null }>();
let frame = 0;
function flush() {
  frame = 0;
  let failed: { error: unknown } | null = null;
  // An effect may write a signal another effect reads: run those in the same frame, a bounded number of rounds. A write
  // in the last round has already asked for the next frame (stale() sees frame 0), so nothing waits for an unrelated one.
  for (let round = 0; queue.size && round < 10; round++) {
    const now = [...queue];
    queue.clear();
    for (const e of now) {
      const error = e.run();
      if (error) failed ??= error;
    }
  }
  if (failed) throw failed.error;
}

export function effect(fn: () => void): () => void {
  let stopped = false;
  const e = {
    deps: new Set<Source>(),
    stale() {
      if (stopped) return;
      queue.add(e);
      frame ||= requestAnimationFrame(flush);
    },
    /** Runs fn; a throw is reported and returned (wrapped), not thrown. */
    run(): { error: unknown } | null {
      if (stopped) return null;
      untrack(e);
      try {
        within(e, fn);
        return null;
      } catch (error) {
        report(t("Interface"), error);
        return { error };
      }
    },
  };
  // The first run is the caller's: a throw is shown and thrown on outside it, and the panel being built carries on.
  const first = e.run();
  if (first) escalate(t("Interface"), first.error);
  return () => {
    stopped = true;
    queue.delete(e);
    untrack(e);
  };
}

/** Keep a text node (or an element's only text) equal to fn(); writes only when the string changes. */
export function text(node: Text | Element, fn: () => string | number) {
  const t = node instanceof Text ? node : node.appendChild(document.createTextNode(""));
  return effect(() => {
    const s = String(fn());
    if (t.data !== s) t.data = s;
  });
}

/** Run `fn` every `ms` while `on()` is true; stop when it turns false, start again when it turns true. */
export function every(on: Read<boolean>, fn: () => void, ms = 1000) {
  let timer = 0;
  const tick = () => {
    fn();
    timer = window.setTimeout(tick, ms);
  };
  return effect(() => {
    clearTimeout(timer);
    timer = 0;
    if (on()) timer = window.setTimeout(tick, ms);
  });
}

/** Single-flight polling (U4.9): `run` while `on()` is true and the page is visible, never two at once. The next run
 *  starts `ms` after the last one ended, twice as long after each failure (a throw or `false`) up to `max`, and `ms`
 *  again after a success. When `on()` turns false the timer stops and the run in flight is aborted through its signal;
 *  when it turns true a run starts at once. `now()` asks at once: during a run it waits for it and runs once more, so
 *  what it resolves after was read after the call (a change just saved shows). A run past `timeout` ms is aborted with
 *  `timeout()` as the signal's reason. */
export function poll(
  on: Read<boolean>,
  run: (signal: AbortSignal) => Promise<boolean | void>,
  o: { ms?: number; max?: number; timeout?: number; reason?: () => unknown } = {},
) {
  const ms = o.ms ?? 1000,
    max = o.max ?? ms * 8;
  let timer = 0,
    wait = ms;
  let live: Promise<void> | null = null,
    again: Promise<void> | null = null,
    ctl: AbortController | null = null;
  /** For the tests: runs started, the most at once (1), and runs aborted. */
  const stats = { runs: 0, inFlight: 0, most: 0, aborted: 0 };
  const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  const later = () => {
    stop();
    if (on.peek() && visible()) timer = window.setTimeout(() => void now(), wait);
  };
  function start(): Promise<void> {
    const c = (ctl = new AbortController());
    const limit = o.timeout ? window.setTimeout(() => c.abort(o.reason?.()), o.timeout) : 0;
    stats.runs++;
    stats.most = Math.max(stats.most, ++stats.inFlight);
    // Called from a microtask: the effect that starts a run does not track what the run reads.
    return (live = Promise.resolve()
      .then(() => run(c.signal))
      .then(
        (ok) => void (wait = ok === false ? Math.min(max, wait * 2) : ms),
        () => void (wait = Math.min(max, wait * 2)),
      )
      .finally(() => {
        clearTimeout(limit);
        stats.inFlight--;
        if (c.signal.aborted) stats.aborted++;
        if (ctl === c) ctl = null;
        live = null;
        later();
      }));
  }
  function now(): Promise<void> {
    stop();
    if (live) return (again ??= live.then(() => ((again = null), now())));
    return start();
  }
  // A computed() wakes this also when it comes out as before, and what `run` reads can be what `on` hangs on: only a change
  // starts or stops, or each run would start the next one at once.
  let was: boolean | null = null;
  effect(() => {
    if (was === (was = on())) return;
    if (was) {
      wait = ms;
      void now();
    } else {
      stop();
      ctl?.abort();
    }
  });
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (!visible()) stop();
      else if (on.peek() && !live) void now();
    });
  return { now, stats };
}
