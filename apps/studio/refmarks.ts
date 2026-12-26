// The two presses that lay the reference video over the figure (HU16, apps/studio/refvideo.ts): the crown of whoever performs
// in it, then the heel, on the video as it fills the stage. With the mouse, or with the arrows (Shift: ten times as far) and
// Enter; Esc gives up. Nothing is here before the first press on "Fit to the figure".
import { t } from "./lang";
import { h } from "./ui/dom";

/** A point in the video's own pixels. */
export interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}
type Box = Size & { left: number; top: number };

export function twoMarks(shell: HTMLElement, o: {
  /** The video's picture as it fills the stage, in window px. */
  box(): Box;
  /** The video's own size. */
  size(): Size;
  done(crown: Point, heel: Point): void;
  /** It begins or ends, with or without both marks. */
  turned(): void;
}) {
  const cross = h("div", { class: "st-ref-cross", data: { hook: "ref-cross" } }),
    first = h("div", { class: "st-ref-mark", hidden: true }),
    said = h("p", { class: "st-ref-said", role: "status" });
  const el = h("div", { class: "st-ref-marks", role: "application", tabIndex: 0, hidden: true, "aria-label": t("The reference video, to be marked"), data: { hook: "ref-marks" } }, cross, first, said);
  // Over what is drawn on the picture, under the panels.
  shell.insertBefore(el, shell.querySelector(":scope > [data-ui]"));

  let crown: Point | null = null,
    at: Point = { x: 0, y: 0 },
    back: Element | null = null,
    drawn = "";
  const on = () => !el.hidden;
  const ask = (words: string) => void (said.textContent = words);
  function place() {
    if (!on()) return;
    const b = o.box(),
      k = b.width / o.size().width;
    const key = [b.left, b.top, b.width, b.height, at.x, at.y, crown?.x].join();
    if (key === drawn) return;
    drawn = key;
    Object.assign(el.style, { left: b.left + "px", top: b.top + "px", width: b.width + "px", height: b.height + "px" });
    cross.style.transform = `translate(${at.x * k}px, ${at.y * k}px)`;
    first.hidden = !crown;
    if (crown) first.style.transform = `translate(${crown.x * k}px, ${crown.y * k}px)`;
  }
  function to(x: number, y: number) {
    const { width, height } = o.size();
    at = { x: Math.min(Math.max(x, 0), width), y: Math.min(Math.max(y, 0), height) };
    place();
  }
  const under = (e: MouseEvent) => {
    const r = el.getBoundingClientRect(),
      k = o.size().width / r.width;
    to((e.clientX - r.left) * k, (e.clientY - r.top) * k);
  };
  function press() {
    const { height } = o.size();
    if (!crown) {
      crown = at;
      ask(t("Now press the heel. Arrow keys and Enter work too, Esc stops."));
      return to(at.x, Math.max(at.y, height * 0.9));
    }
    // Less than a twentieth of the picture is no performer, or the two were pressed the other way round.
    if (at.y - crown.y < height / 20) return ask(t("The heel is below the crown. Press the heel, or Esc to stop."));
    const top = crown;
    stop();
    o.done(top, at);
  }
  function stop() {
    if (!on()) return;
    const had = el.contains(document.activeElement);
    el.hidden = true;
    crown = null;
    drawn = "";
    o.turned();
    if (had && back instanceof HTMLElement && back.checkVisibility()) back.focus();
  }
  el.addEventListener("pointermove", under);
  el.addEventListener("click", (e) => {
    under(e);
    press();
  });
  return {
    on,
    start() {
      const { width, height } = o.size();
      back = document.activeElement;
      crown = null;
      at = { x: width / 2, y: height * 0.15 };
      el.hidden = false;
      ask(t("Press the crown of the head, on a frame where the performer stands upright. Arrow keys and Enter work too, Esc stops."));
      o.turned();
      place();
      el.focus({ preventScroll: true });
    },
    stop,
    place,
    /** Asked before the commands: true when the key was one of its own. */
    key(e: KeyboardEvent) {
      if (!on()) return false;
      if (e.key === "Escape") return stop(), true;
      if (document.activeElement !== el || e.ctrlKey || e.metaKey || e.altKey) return false;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (way) {
        // A pixel of the screen, whatever the video's own are.
        const by = ((e.shiftKey ? 10 : 1) * o.size().width) / o.box().width;
        to(at.x + way[0] * by, at.y + way[1] * by);
      } else if (e.key === "Enter") e.repeat || press();
      else return false;
      return true;
    },
  };
}
