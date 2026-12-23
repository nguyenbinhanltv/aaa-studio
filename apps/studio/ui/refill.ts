// A list of buttons drawn anew keeps the keyboard's place (the presets of the Shader and the Kỹ năng tab): the button that
// had the focus, or, when it is the one that went, the same button of the row now in its place, else `next`, the stop
// after the list. A press of the mouse leaves the focus to the stage, as everywhere (ui/keymap.ts).
import { tabbables } from "./dom";

const like = (list: HTMLElement, b: HTMLElement) => tabbables(list).filter((x) => x.dataset.cmd === b.dataset.cmd);
const said = (b: HTMLElement) => b.getAttribute("aria-label") ?? b.textContent;

export function refill(list: HTMLElement, rows: Node[], next: HTMLElement) {
  const had = list.querySelector<HTMLElement>(":focus-visible"),
    at = had ? like(list, had).indexOf(had) : -1;
  list.replaceChildren(...rows);
  if (!had) return;
  const now = like(list, had);
  (now.find((b) => said(b) === said(had)) ?? now[Math.min(at, now.length - 1)] ?? next).focus();
}
