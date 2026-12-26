// Studio v2 L3a: Slider on a native <input type=range>.
// Keys as Radix Slider (MIT): arrows one step, PageUp/PageDown and Shift+arrow ten steps, Home/End the ends.
// The filled part of the track is a CSS variable written on input, never from the frame loop.
// Studio v2 L3b: every Studio slider is made here. look "native" keeps the browser's own track (filled in the
// accent colour by apps/studio/studio.css), so a value written from the frame loop (the timeline's scrub bar) is a
// property write only, no style attribute; `range()` changes the ends (a new clip's length).
// A drag of the mouse, a pen or a finger is the slider's own (gesture.ts), and says what it does with the same input and
// change events: with Shift the hand goes ten times as far for a step, and Esc gives the first value back. The browser's own
// drag stays out of it. A slider that only shows another place (`seeks`) keeps the browser's.
import { t } from "../lang";
import { h, type Props } from "./dom";
import { drag, dragging, giveUp } from "./gesture";
import { history } from "./history";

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
  /** It goes to a place (a frame, the divider of a comparison) and sets nothing: no first value to come back to. */
  seeks?: boolean;
  /** The value set now, which the slider may only come near (a typed number): a drag that is given up goes back to it. */
  exact?: () => number;
  /** A drag was given up: put `first` back, unless the history did (`undone`). Without it onInput gets `first`. */
  onBack?: (first: number, undone: boolean) => void;
  /** What it sets is not there (any more): one taken out in a drag stays out, as Drag's `gone` says. */
  gone?: () => boolean;
  /** Any other attribute: class, data-*, title, ... */
  attrs?: Props;
}

/** The width of the thumb, the browser's and the kit's: its middle goes from half of it to half of it before the end. */
const THUMB = 16;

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
    told = el.value;
    paint();
    if (fire && el.value !== was) {
      o.onInput?.(+el.value);
      o.onChange?.(+el.value);
    }
    tell();
  };
  /** What it was set to last, and whether a finger is on it. The browser moves the thumb under a finger by itself, also under
   *  one that goes on to scroll the panel: here that is put back, and nobody hears of it. */
  let told = "",
    finger = false;
  const stray = (e: Event): boolean => {
    if (finger && e.isTrusted) return e.stopImmediatePropagation(), (el.value = told), true;
    told = el.value;
    return false;
  };
  const lift = () => setTimeout(() => (finger = false));
  function grab(e: PointerEvent) {
    // One made by a program has no pointer to follow, as the browser's own drag has none.
    if (!e.isTrusted) return;
    finger = e.pointerType === "touch";
    if (e.button || dragging() || el.matches(":disabled")) return;
    e.preventDefault();
    // First: leaving a number box sets what was typed there. A finger never took the focus, as it may only scroll.
    if (!finger) el.focus({ preventScroll: true });
    const box = el.getBoundingClientRect(),
      span = Math.max(1, box.width - THUMB),
      y = e.clientY,
      none = o.gone?.();
    let first = o.exact?.() ?? +el.value,
      shown = el.value,
      x = e.clientX,
      fine = e.shiftKey,
      moved = false,
      // What the hand set last: when the slider says another value, something else has set one since (an agent).
      hand = shown,
      // A finger may be about to scroll the panel: the value waits for its first move across.
      waits = finger,
      // Where the hand is, between two steps and past the ends too. Pressed beside the thumb, the thumb comes to it.
      at = +shown;
    const reach = (at - min) / (max - min || 1),
      press = (x - box.left - THUMB / 2) / span;
    if (!fine && Math.abs(press - reach) * span > THUMB / 2) at = min + press * (max - min);
    const go = () => {
      const was = el.value;
      // Then that is what the drag goes back to.
      if (was !== hand) (shown = hand = was), (first = o.exact?.() ?? +was);
      set(at);
      if (el.value === was) return;
      moved = true;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      hand = el.value;
    };
    drag(el, e, {
      move(e) {
        const by = e.clientX - x;
        if (waits) {
          const along = Math.abs(by),
            down = Math.abs(e.clientY - y);
          // Up or down it is the panel's, also of one with nothing more to scroll.
          if (down > 10 && down > along) return void giveUp();
          if (along < 4 || along < down) return;
          waits = false;
        }
        x = e.clientX;
        // From the end, not from where the hand is past it.
        if (fine !== e.shiftKey) at = Math.max(min, Math.min(max, at));
        fine = e.shiftKey;
        at += ((by / span) * (max - min)) / (fine ? 10 : 1);
        go();
      },
      end() {
        // A finger that tapped. Else the value is set, or was set anew since.
        if (waits) go();
        if (el.value === shown) return false;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      },
      cancel(undone) {
        if (!moved || el.value !== hand) return;
        if (o.onBack) o.onBack(first, undone);
        else if (!undone) o.onInput?.(first);
        set(first);
      },
      gone: () => !none && !!o.gone?.(),
    });
    if (!waits) history.during(go);
  }
  const el = h("input", {
    ...o.attrs,
    type: "range",
    class: [kit && "ui-slider", o.attrs?.class].filter(Boolean).join(" ") || undefined,
    min,
    max,
    step,
    "aria-label": o.label,
    title: o.seeks ? o.attrs?.title : [o.attrs?.title, t("Shift: ten times finer with the mouse, ten steps with an arrow key")].filter(Boolean).join("\n"),
    disabled: o.disabled,
    on: {
      ...(!o.seeks && {
        pointerdown: grab,
        touchend: lift,
        touchcancel: lift,
      }),
      input: (e: Event) => stray(e) || (paint(), o.onInput?.(+el.value), tell()),
      change: (e: Event) => stray(e) || o.onChange?.(+el.value),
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
