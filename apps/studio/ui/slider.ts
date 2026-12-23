// Studio v2 L3a: Slider on a native <input type=range>.
// Keys as Radix Slider (MIT): arrows one step, PageUp/PageDown and Shift+arrow ten steps, Home/End the ends.
// The filled part of the track is a CSS variable written on input, never from the frame loop.
// Studio v2 L3b: every Studio slider is made here. look "native" keeps the browser's own track (filled in the
// accent colour by apps/studio/studio.css), so a value written from the frame loop (the timeline's scrub bar) is a
// property write only, no style attribute; `range()` changes the ends (a new clip's length).
import { h, type Props } from "./dom";

interface SliderOptions {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  disabled?: boolean;
  /** "kit" (default): the kit's track and thumb; "native": the browser's, styled by the stylesheet around it. */
  look?: "kit" | "native";
  /** The value in words, with its unit: a screen reader says it in place of the bare number. Not for a value written every
   *  frame. */
  say?: (v: number) => string;
  onInput?: (v: number) => void;
  onChange?: (v: number) => void;
  /** Any other attribute: class, data-*, title, ... */
  attrs?: Props;
}

export function slider(o: SliderOptions) {
  let min = o.min ?? 0,
    max = o.max ?? 100,
    step = o.step ?? 1;
  const kit = o.look !== "native";
  const paint = () => kit && el.style.setProperty("--ui-fill", `${((+el.value - min) / (max - min || 1)) * 100}%`);
  const tell = () => {
    const text = o.say?.(+el.value);
    if (text !== undefined && el.getAttribute("aria-valuetext") !== text) el.setAttribute("aria-valuetext", text);
  };
  const set = (v: number, fire = false) => {
    const was = el.value;
    el.value = String(Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min)));
    paint();
    if (fire && el.value !== was) {
      o.onInput?.(+el.value);
      o.onChange?.(+el.value);
    }
    tell();
  };
  const el = h("input", {
    ...o.attrs,
    type: "range",
    class: [kit && "ui-slider", o.attrs?.class].filter(Boolean).join(" ") || undefined,
    min,
    max,
    step,
    "aria-label": o.label,
    disabled: o.disabled,
    on: {
      input: () => (paint(), o.onInput?.(+el.value), tell()),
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
  return {
    root: el,
    value: () => +el.value,
    set: (v: number) => set(v),
    /** New ends (and step); attributes are written only when they change. */
    range(lo: number, hi: number, by = step) {
      if (lo !== min) el.min = String((min = lo));
      if (hi !== max) el.max = String((max = hi));
      if (by !== step) el.step = String((step = by));
    },
  };
}
