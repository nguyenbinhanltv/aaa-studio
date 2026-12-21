// Studio v2 L3a: Tooltip in the look of shadcn/ui, behaving as Radix Tooltip (MIT, LICENSES/shadcn-ui.txt):
// shown 300 ms after the pointer rests on the trigger or the trigger takes keyboard focus; Esc, blur, a press or
// the pointer leaving hide it. The pointer may move onto the tip without it closing (WCAG 1.4.13). The trigger
// gets aria-describedby while the tip shows. Text only: a tooltip never holds controls.
import { h, layer, portal, uid } from "./dom";
import { windowSize } from "../../../packages/core/view-size";

const DELAY = 300;

export function tooltip(trigger: HTMLElement, text: string, side: "top" | "bottom" | "left" | "right" = "top") {
  const tip = h("div", { role: "tooltip", class: "ui-tooltip", id: uid("tip"), data: { side } }, text);
  let timer = 0,
    leave = 0,
    pop: (() => void) | null = null;
  const place = () => {
    const r = trigger.getBoundingClientRect(),
      t = tip.getBoundingClientRect(),
      gap = 6;
    let x = r.left + r.width / 2 - t.width / 2,
      y = r.top - t.height - gap;
    if (side === "bottom" || (side === "top" && y < 4)) y = r.bottom + gap;
    if (side === "left") (x = r.left - t.width - gap), (y = r.top + r.height / 2 - t.height / 2);
    if (side === "right") (x = r.right + gap), (y = r.top + r.height / 2 - t.height / 2);
    tip.style.left = `${Math.max(4, Math.min(windowSize().width - t.width - 4, x))}px`;
    tip.style.top = `${Math.max(4, y)}px`;
  };
  const show = () => {
    clearTimeout(timer);
    clearTimeout(leave);
    if (pop) return;
    portal().append(tip);
    place();
    trigger.setAttribute("aria-describedby", tip.id);
    pop = layer({ el: tip, trigger, outside: true, dismiss: hide });
  };
  const hide = () => {
    clearTimeout(timer);
    clearTimeout(leave);
    if (!pop) return;
    pop();
    pop = null;
    tip.remove();
    trigger.removeAttribute("aria-describedby");
  };
  const later = () => {
    clearTimeout(leave);
    if (!pop) timer = window.setTimeout(show, DELAY);
  };
  const soon = () => {
    clearTimeout(timer);
    leave = window.setTimeout(hide, 100);
  };
  trigger.addEventListener("pointerenter", later);
  trigger.addEventListener("pointerleave", soon);
  trigger.addEventListener("focus", () => trigger.matches(":focus-visible") && later());
  trigger.addEventListener("blur", hide);
  trigger.addEventListener("pointerdown", hide);
  tip.addEventListener("pointerenter", () => clearTimeout(leave));
  tip.addEventListener("pointerleave", soon);
  return { tip, show, hide };
}
