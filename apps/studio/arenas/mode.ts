// Studio v2 G5: the "Điều khiển trực tiếp" flag. While it is off, the Studio page owns the keyboard and the mouse
// and the fight has no listener on them (G8: fight/input.ts attaches only while captured); the Phòng tập
// (apps/studio/arenas/practice.ts) turns it on and hands them to the fight. Whether the page has its keys, whoever else may
// have them, is asked of ./hands.ts.
type Listener = (captured: boolean) => void;
const listeners = new Set<Listener>();
let captured = false;

export const mode = {
  /** The fight has the keyboard and the mouse. */
  get captured() {
    return captured;
  },
  set(on: boolean) {
    if (on === captured) return;
    captured = on;
    for (const fn of listeners) fn(on);
  },
  /** Called on every change; returns the call that stops it. */
  on(fn: Listener) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
