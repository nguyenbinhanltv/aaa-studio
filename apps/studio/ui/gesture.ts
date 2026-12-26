// The one drag that runs on the page, and the way back out of it (docs/planning/humanoit.md, HU3): a slider, a bar of the
// timeline, a point of the speed curve, the handle in Proportions. Whoever starts one says what a move does, what the end
// does and how to put back what was before; this file says when. A drag is given up by Esc, when the system breaks it off
// (the pointer is taken away), when the window loses the focus and when a menu opens over it.
// Esc is heard here before a dialog, a floating layer or a command hears it: the Studio's one key listener asks first
// (apps/studio/studio.ts, `first` of keymap()), and so do the layers (dom.ts). A drag that has nothing to go back to (a
// scrub bar) leaves Esc to them.

export interface Drag {
  move(e: PointerEvent): void;
  /** The hand let go. */
  end(): void;
  /** Given up: put back what was before, and send nothing. Without it a drag that is broken off ends as if let go. */
  cancel?(): void;
}

let now: { on: Element; pointer: number; mouse: boolean; drag: Drag } | null = null;
/** Esc gave a drag up and is still held down: what it repeats is no second press. */
let taken = false;

const mine = (e: Event) => !!now && (e as PointerEvent).pointerId === now.pointer;
const heard: [string, (e: Event) => void][] = [
  ["pointermove", (e) => mine(e) && now!.drag.move(e as PointerEvent)],
  ["pointerup", (e) => mine(e) && over(false)],
  ["pointercancel", (e) => mine(e) && over(true)],
  // After a pointerup the drag is over already. What was dragged may have left the page: then the page itself is told.
  ["lostpointercapture", (e) => mine(e) && over(true)],
  ["blur", (e) => e.target === window && over(true)],
  // A finger that rests asks for a menu too, and goes on dragging.
  ["contextmenu", () => now?.mouse && over(true)],
];

function over(back: boolean) {
  const it = now;
  if (!it) return;
  now = null;
  for (const [type, hear] of heard) removeEventListener(type, hear, true);
  if (it.on.hasPointerCapture(it.pointer)) it.on.releasePointerCapture(it.pointer);
  if (back && it.drag.cancel) it.drag.cancel();
  else it.drag.end();
}

/** Start a drag from the pointerdown of the element that listens. False while another one runs (a second finger). */
export function startDrag(e: PointerEvent, drag: Drag): boolean {
  if (now && now.pointer !== e.pointerId) return false;
  // The same pointer pressed again: its last drag ended where the page did not hear it.
  over(true);
  const on = e.currentTarget as Element;
  on.setPointerCapture(e.pointerId);
  now = { on, pointer: e.pointerId, mouse: e.pointerType === "mouse", drag };
  for (const [type, hear] of heard) addEventListener(type, hear, true);
  return true;
}

/** What is dragged goes away (its step is left, another character comes): the drag is given up. */
export const stopDrag = () => over(true);

/** A key, before anything else hears it: true when it was Esc and gave the drag up. */
export function escapesDrag(e: Pick<KeyboardEvent, "key" | "repeat">): boolean {
  if (e.key !== "Escape") return false;
  if (now?.drag.cancel) over((taken = true));
  else if (!e.repeat) taken = false;
  return taken;
}
