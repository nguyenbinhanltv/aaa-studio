// Studio v2 L3a: Slider in the look of shadcn/ui (MIT, LICENSES/shadcn-ui.txt) on a native <input type=range>.
// Keys as Radix Slider (MIT): arrows one step, PageUp/PageDown and Shift+arrow ten steps, Home/End the ends.
// The filled part of the track is a CSS variable written on input, never from the frame loop.
import { h } from "./dom";

export function slider(o: { label: string; min?: number; max?: number; step?: number; value?: number; disabled?: boolean; onInput?: (v: number) => void; onChange?: (v: number) => void }) {
  const min = o.min ?? 0,
    max = o.max ?? 100,
    step = o.step ?? 1;
  const paint = () => el.style.setProperty("--ui-fill", `${((+el.value - min) / (max - min || 1)) * 100}%`);
  const set = (v: number, fire = false) => {
    const was = el.value;
    el.value = String(Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min)));
    paint();
    if (fire && el.value !== was) {
      o.onInput?.(+el.value);
      o.onChange?.(+el.value);
    }
  };
  const el = h("input", {
    type: "range",
    class: "ui-slider",
    min,
    max,
    step,
    "aria-label": o.label,
    disabled: o.disabled,
    on: {
      input: () => (paint(), o.onInput?.(+el.value)),
      change: () => o.onChange?.(+el.value),
      keydown: (e: KeyboardEvent) => {
        const big = step * 10;
        const by = e.key === "PageUp" || (e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowRight")) ? big : e.key === "PageDown" || (e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowLeft")) ? -big : 0;
        if (!by) return;
        e.preventDefault();
        set(+el.value + by, true);
      },
    },
  });
  set(o.value ?? min);
  return { root: el, value: () => +el.value, set: (v: number) => set(v) };
}
