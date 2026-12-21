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
const queue = new Set<Observer & { run(): void }>();
let frame = 0;
function flush() {
  frame = 0;
  // An effect may write a signal another effect reads: run those in the same frame, a bounded number of rounds.
  for (let round = 0; queue.size && round < 10; round++) {
    const now = [...queue];
    queue.clear();
    for (const e of now) e.run();
  }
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
    run() {
      if (stopped) return;
      untrack(e);
      within(e, fn);
    },
  };
  e.run();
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
