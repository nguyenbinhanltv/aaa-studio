// Studio v2 L3a: Slider on a native <input type=range>.
// Keys as Radix Slider (MIT): arrows one step, PageUp/PageDown and Shift+arrow ten steps, Home/End the ends.
// The filled part of the track is a CSS variable written on input, never from the frame loop.
// Studio v2 L3b: every Studio slider is made here. look "native" keeps the browser's own track (filled in the
// accent colour by apps/studio/studio.css), so a value written from the frame loop (the timeline's scrub bar) is a
// property write only, no style attribute; `range()` changes the ends (a new clip's length).
// HU3 (docs/planning/humanoit.md): the mouse is followed here, not by the browser: with Shift the hand goes ten times as
// far for one step, and Esc, or a drag that is broken off, gives back the value from before (gesture.ts). What such a drag
// put into the history leaves it again. For the keyboard and a screen reader it stays the browser's own control, and a
// finger drags it as the browser has it.
import { h, keepFocus, type Props } from "./dom";
import { startDrag } from "./gesture";
import { history, type Gesture } from "./history";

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
  /** The value it stands for, where that lies between two of its steps (a number typed beside it): what a drag that is
   *  given up goes back to. */
  exact?: () => number;
  /** A drag was given up, or ended where it began: put `first` back without keeping or sending anything. Without it
   *  onInput and onChange get `first`, and the history undoes the drag's step. */
  onCancel?: (first: number) => void;
  /** It shows a place and no setting (a scrub bar, a divider): a drag has nothing to go back to. */
  place?: boolean;
  /** Width of the thumb in pixels (default 16, the browser's own and the kit's). */
  thumb?: number;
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
  const put = (v: number) => (el.value = String(Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min))));
  const set = (v: number, fire = false) => {
    const was = el.value;
    put(v);
    paint();
    if (fire && el.value !== was) {
      o.onInput?.(+el.value);
      o.onChange?.(+el.value);
    }
    tell();
  };
  /** The drag that runs: its steps in the history, and whether the value has moved. */
  let held: { step: Gesture | null; moved: boolean } | null = null;
  /** What the slider tells belongs to the drag while one runs. */
  const told = (f: () => void) => (held?.step ? held.step.change(f) : f());
  const send = (type: "input" | "change") => el.dispatchEvent(new Event(type, { bubbles: true }));
  function press(e: PointerEvent) {
    if (e.button || el.disabled) return;
    const finger = e.pointerType === "touch";
    // The browser starts no drag of its own, and gives no focus: a number half typed beside it is set first.
    if (!finger) {
      e.preventDefault();
      el.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }
    const thumb = o.thumb ?? 16,
      box = el.getBoundingClientRect(),
      long = Math.max(1, box.width - thumb),
      from = box.left + thumb / 2,
      begin = el.value,
      first = o.exact?.() ?? +begin;
    let at = +begin,
      x = e.clientX;
    // A press beside the thumb brings it here. With Shift it goes on from where it is: the press alone would throw away
    // what is to be set finely.
    const jump = !finger && !e.shiftKey && Math.abs(from + ((at - min) / (max - min || 1)) * long - x) > thumb / 2;
    const go = (to: number) => {
      at = to;
      const was = el.value;
      put(at);
      if (el.value !== was) send("input");
    };
    const back = () => {
      const it = held;
      if (!it?.moved) return void ((held = null), it?.step?.cancel());
      put(first);
      paint();
      it.step?.change(() => (o.onCancel ? o.onCancel(first) : o.onInput?.(first)));
      held = null;
      // The history knows what the value alone does not say (that nothing held the uniform); its undo may draw the row again.
      keepFocus(() => it.step?.cancel());
      if (!o.onCancel) o.onChange?.(first);
      tell();
    };
    const started = startDrag(e, {
      move(m) {
        const by = ((m.clientX - x) / long) * (max - min) * (m.shiftKey ? 0.1 : 1);
        x = m.clientX;
        if (!finger) go(at + by);
      },
      end() {
        if (!o.place && el.value === begin) return back();
        const it = held;
        if (it?.moved && !finger) send("change");
        held = null;
        it?.step?.end();
      },
      cancel: o.place ? undefined : back,
    });
    if (!started) return;
    held = { step: o.place ? null : history.begin(), moved: false };
    if (jump) go(min + ((x - from) / long) * (max - min));
  }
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
      pointerdown: press,
      input() {
        if (held) held.moved = true;
        paint();
        told(() => o.onInput?.(+el.value));
        tell();
      },
      change: () => told(() => o.onChange?.(+el.value)),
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
