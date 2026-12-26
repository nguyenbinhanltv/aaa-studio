// The one drag that runs on the page (a slider, a bar of the timeline, a point of the speed curve, the handle in Proportions)
// and the way back out of it. Esc, a drag that the system breaks off, a window that loses the focus and a control that is
// taken off the page or locked give the first value back: nothing is changed, nothing sent, no step made. One that ends
// where it began is the same. A second finger, a pen beside the mouse or another button starts none meanwhile. Ctrl+Z lets it
// go first, so it is that drag which is taken back, whether it makes its step on the way or only at the end.
import { escFirst, keepFocus } from "./dom";
import { history } from "./history";

export interface Drag {
  /** The pointer moved, with the button down. */
  move(e: PointerEvent): void;
  /** Let go: false when it ended where it began. */
  end(): boolean;
  /** Put the first value back. `undone`: the history took the drag's step back, and with it what that had set. */
  cancel(undone: boolean): void;
  /** What it moves was taken out meanwhile, by a program or another window: nothing is put back, and what was done is a step. */
  gone?(): boolean;
}

let stop: ((kept: boolean) => void) | null = null;
/** A drag runs: what begins one asks first. */
export const dragging = () => !!stop;

const goes = (e: Pick<KeyboardEvent, "key">) => /^(Arrow|Page|Home|End)/.test(e.key);

/** Follow the pointer that pressed `el` until it is let go. */
export function drag(el: Element, { pointerId }: PointerEvent, d: Drag) {
  const heard = new AbortController(),
    on = { capture: true, signal: heard.signal };
  el.setPointerCapture(pointerId);
  history.begin(() => stop?.(there()));
  stop = (kept) => {
    stop = null;
    heard.abort();
    if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    if (d.gone?.() || (kept && history.during(d.end))) history.end();
    else keepFocus(() => d.cancel(history.cancel()));
  };
  const mine = (f: (e: PointerEvent) => void) => (e: PointerEvent) => e.pointerId === pointerId && f(e),
    there = () => el.isConnected && !el.matches(":disabled");
  addEventListener(
    "pointermove",
    mine((e) => {
      if (!there()) stop!(false);
      // Let go where the page did not hear it, behind a menu of the system.
      else if (!(e.buttons & 1)) stop!(true);
      else history.during(() => d.move(e));
    }),
    on,
  );
  addEventListener("pointerup", mine(() => stop!(there())), on);
  // A slider, a number box or a bar may have the keyboard: what a key of its own set would be a step beside the drag's.
  addEventListener("keydown", (e) => goes(e) && (e.preventDefault(), e.stopImmediatePropagation()), on);
  for (const gone of ["pointercancel", "lostpointercapture"] as const) addEventListener(gone, mine(() => stop!(false)), on);
  // Not in the capture phase, where the window hears every field that loses the focus.
  addEventListener("blur", () => stop!(false), { signal: heard.signal });
}

/** Give the drag up; false when none runs. */
export const giveUp = () => !!stop && (stop(false), true);
/** Esc gave a drag up and may be held down still: its repeats are the drag's too. */
let spent = false;
/** Esc gives the drag up, and the keys that go somewhere do nothing in one. The keymap asks here first (its `first`), and so do
 *  the layers of dom.ts on a page that has no keymap: no dialog closes and no command runs. */
export const dragKey = (e: Pick<KeyboardEvent, "key" | "repeat">) => (e.key === "Escape" ? (spent = giveUp() || (spent && e.repeat)) : dragging() && goes(e));
escFirst(dragKey);
