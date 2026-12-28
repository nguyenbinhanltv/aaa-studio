// The keyboard and the mouse of who plays a set of moves (./index.ts). It listens from the first picture to the last and never else,
// behind the Studio's own keys (../../ui/keymap.ts): M and Esc are the Studio's here too. Keys go by their place, so a Vietnamese
// keyboard and AZERTY find them.
import type { Press } from "../../../../packages/animation/moveset";

/** Where the keys send: so far to the right and so far ahead, 1 at the most. */
type Way = readonly [right: number, ahead: number];
const GO: Record<string, Way> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const LOOK: Record<string, Way> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const PRESS: Record<string, Press> = { KeyQ: "heavy", KeyE: "skill", Space: "dodge" };
const RUN = ["ShiftLeft", "ShiftRight"];
const MINE = new Set([GO, LOOK, PRESS].flatMap((keys) => Object.keys(keys)).concat(RUN));
/** What keeps every key for itself: a window over the page, and a field, also the sliders of the sound. */
const FIELD = ".ui-portal, input, select, textarea, [contenteditable]",
  /** What keeps Space for itself when the Tab key went there. */
  CONTROL = "button, a";
/** One event is cut to this many px: the browser sends a jump when it catches the mouse. */
const SPIKE = 150;
/** The mouse is let go by Esc, or since another window comes to the front, which the page hears a little later, ms. */
const SOON = 100;

export function takeKeys(o: {
  canvas: HTMLCanvasElement;
  press(p: Press): void;
  /** The button of the guard is up again. */
  release(): void;
  /** The mouse went so far while it turns the view, px. */
  look(dx: number, dy: number): void;
  wheel(dy: number): void;
  /** Whether the browser keeps the mouse on the picture. */
  caught(on: boolean): void;
  leave(): void;
}) {
  const { canvas } = o,
    held = new Set<string>(),
    ends = new AbortController();
  let guard = false,
    drag = false,
    /** Another window was in front: the next press on the picture catches the mouse again, and is no blow. */
    away = false,
    asked = false,
    /** The page let the mouse go itself, and has not heard yet that it is gone. */
    lets = false;

  const locked = () => document.pointerLockElement === canvas;
  /** The browser may say no: in a frame of another page, or too soon after Esc. */
  async function lock() {
    if (locked() || asked) return;
    asked = true;
    try {
      await canvas.requestPointerLock();
      if (ends.signal.aborted && locked()) document.exitPointerLock();
    } catch {
      if (!ends.signal.aborted) o.caught(false);
    } finally {
      asked = false;
    }
  }
  /** Nothing is held any more. */
  function letGo() {
    held.clear();
    drag = false;
    if (guard) o.release();
    guard = false;
  }
  function leaves() {
    letGo();
    away = true;
    if (locked()) (lets = true), document.exitPointerLock();
  }

  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, to: EventTarget = window) => to.addEventListener(type, fn as (e: Event) => void, { capture: true, passive: false, signal: ends.signal });
  on("keydown", (e) => {
    const at = e.target instanceof Element ? e.target : null;
    if (!MINE.has(e.code) || e.ctrlKey || e.altKey || e.metaKey || at?.closest(FIELD) || (e.code === "Space" && at?.closest(CONTROL))) return;
    // Space and the arrows would scroll.
    e.preventDefault();
    e.stopImmediatePropagation();
    if (held.has(e.code)) return;
    held.add(e.code);
    if (PRESS[e.code] && !e.repeat) o.press(PRESS[e.code]);
  });
  // A Mac does not say which keys went up while Cmd was down (Cmd+S). One that is still down says so again by itself.
  on("keyup", (e) => (e.key === "Meta" ? held.clear() : void held.delete(e.code)));
  // Not the pointer's events: of those a second button, down while the first is held, has none of its own.
  on("mousedown", (e) => {
    if (e.target !== canvas) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const back = away;
    away = false;
    void lock();
    if (back) return;
    if (e.button === 0) o.press("attack");
    else if (e.button === 1) drag = true;
    else if (e.button === 2 && !guard) (guard = true), o.press("guard");
  });
  on("mouseup", (e) => {
    if (e.button === 1) drag = false;
    if (e.button !== 2 || !guard) return;
    guard = false;
    o.release();
  });
  const cut = (px: number) => Math.max(-SPIKE, Math.min(SPIKE, px));
  on("mousemove", (e) => (locked() || drag) && o.look(cut(e.movementX), cut(e.movementY)));
  on("wheel", (e) => {
    if (e.target !== canvas) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    o.wheel(e.deltaY);
  });
  on("contextmenu", (e) => e.target === canvas && (e.preventDefault(), e.stopImmediatePropagation()));
  on("blur", (e) => e.target === window && leaves());
  document.addEventListener("visibilitychange", () => document.hidden && leaves(), { signal: ends.signal });
  document.addEventListener(
    "pointerlockchange",
    () => {
      if (locked()) return (lets = false), o.caught(true);
      if (lets) {
        lets = false;
        // Whoever came back meanwhile has pressed already.
        if (!away) void lock();
        return;
      }
      // The browser keeps Esc for itself while it has the mouse.
      setTimeout(() => !ends.signal.aborted && !away && !locked() && o.leave(), SOON);
    },
    { signal: ends.signal },
  );
  void lock();

  const sum = (keys: Record<string, Way>): Way => {
    const [x, y] = [0, 1].map((i) => Object.keys(keys).reduce((n, k) => n + (held.has(k) ? keys[k][i] : 0), 0));
    return [x, y].map((n) => n / (Math.hypot(x, y) || 1)) as unknown as Way;
  };
  return {
    go: () => sum(GO),
    look: () => sum(LOOK),
    run: () => RUN.some((k) => held.has(k)),
    stop() {
      ends.abort();
      if (locked()) document.exitPointerLock();
    },
  };
}
