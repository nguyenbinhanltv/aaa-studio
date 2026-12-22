// Studio v2 L4: a window splitter for the docked shell (apps/studio/ui/shell.ts), keyed as the WAI-ARIA window
// splitter pattern. Unlike the kit's resizable.ts (panels in percent of a flex group), it sizes one region in px:
// the shell's grid tracks are px, with a smallest and a largest size each.
//   role=separator, aria-orientation, aria-controls, aria-valuenow / min / max (px), one Tab stop;
//   arrows move it 8 px (Shift: 32), Home and End go to the smallest and largest size; the pointer drags it.
// It takes no room of its own: an 8 px hit area laid over the edge between two regions (styles/shell.css).
import { h } from "./dom";

export interface SplitterOptions {
  /** What it sizes, said aloud: "Độ rộng danh mục". */
  label: string;
  /** The id of the region it sizes. */
  controls: string;
  /** The bar's own direction: a vertical bar changes a width, a horizontal one a height. */
  orientation: "vertical" | "horizontal";
  /** 1: the region lies before the bar (right or down grows it); -1: it lies after the bar. */
  grows: 1 | -1;
  size(): number;
  min(): number;
  max(): number;
  /** A new size, already inside min..max; `done` once the key or the drag is over (the time to save it). */
  set(px: number, done: boolean): void;
  step?: number;
}

export function splitter(o: SplitterOptions) {
  const step = o.step ?? 8;
  const vertical = o.orientation === "vertical";
  const root = h("div", {
    class: "ui-splitter",
    role: "separator",
    tabIndex: 0,
    "aria-orientation": o.orientation,
    "aria-controls": o.controls,
    "aria-label": o.label,
    data: { hook: "splitter", orientation: o.orientation },
  });
  const clamp = (v: number) => Math.round(Math.max(o.min(), Math.min(o.max(), v)));
  /** The values a screen reader hears; written only when they change. */
  function sync() {
    for (const [name, v] of [["aria-valuenow", o.size()], ["aria-valuemin", o.min()], ["aria-valuemax", o.max()]] as const) {
      const s = String(Math.round(v));
      if (root.getAttribute(name) !== s) root.setAttribute(name, s);
    }
  }
  function move(to: number, done: boolean) {
    const v = clamp(to);
    if (v !== Math.round(o.size()) || done) o.set(v, done);
    sync();
  }
  root.addEventListener("keydown", (e) => {
    const by = (e.shiftKey ? step * 4 : step) * o.grows;
    const less = vertical ? "ArrowLeft" : "ArrowUp",
      more = vertical ? "ArrowRight" : "ArrowDown";
    const to = e.key === less ? o.size() - by : e.key === more ? o.size() + by : e.key === "Home" ? o.min() : e.key === "End" ? o.max() : null;
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    move(to, true);
  });
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    root.focus();
    root.setPointerCapture(e.pointerId);
    root.dataset.state = "drag";
    const start = vertical ? e.clientX : e.clientY,
      from = o.size();
    const at = (m: PointerEvent) => from + ((vertical ? m.clientX : m.clientY) - start) * o.grows;
    const onMove = (m: PointerEvent) => move(at(m), false);
    const onUp = (m: PointerEvent) => {
      delete root.dataset.state;
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      move(at(m), true);
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
  });
  sync();
  return { root, sync };
}
