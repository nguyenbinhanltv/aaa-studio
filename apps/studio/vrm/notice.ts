// The kit's own notices (app/ui.mjs) inside the VRM workshop: one toast at a time under the top bar, with an icon,
// a bold title and a line below; and two-line tooltips, a bold name over a dimmer description, after 420 ms.
// Texts keep the workshop's "Name · description" form: the first " · " splits them.
import { h } from "../ui/dom";
import { windowSize } from "../../../packages/core/view-size";
import { toast as studioToast } from "../toast";
import { ico, type Ico } from "./home";

let host: HTMLElement | null = null;
let box: HTMLElement | null = null;
let timer = 0;

const split = (text: string): [string, string] => {
  const i = text.indexOf(" · ");
  return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + 3)];
};

/** A toast in the workshop (the Studio's own when the workshop is closed). An error stays 6 s, others 3.2 s. */
export function toast(text: string, o: { error?: boolean; ms?: number; icon?: Ico } = {}) {
  if (!host?.isConnected || host.hidden) return void studioToast(text, o);
  const [title, desc] = split(text);
  box ??= h("div", { class: "st-vrm-toast", role: "status" });
  box.setAttribute("role", o.error ? "alert" : "status");
  box.replaceChildren(h("span", { class: "st-vrm-ti" + (o.error ? " bad" : "") }, ico(o.icon ?? (o.error ? "alert" : "check"), 16)), h("div", null, h("b", null, title), desc ? h("span", null, desc) : null));
  if (box.parentElement !== host) host.append(box);
  box.hidden = false;
  box.animate([{ opacity: 0, transform: "translate(-50%,-8px)" }, { opacity: 1, transform: "translate(-50%,0)" }], { duration: 260, easing: "ease-out" });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => box && (box.hidden = true), o.ms ?? (o.error ? 6000 : 3200));
}

// The text of a tooltip: data-tip ("name|description"), or a title, which becomes a data-tip on the first hover so
// the browser's own tooltip does not show as well.
function tipOf(el: HTMLElement): [string, string] | null {
  if (el.title) {
    const [a, b] = split(el.title);
    el.dataset.tip = `${a}|${b}`;
    el.removeAttribute("title");
  }
  const t = el.dataset.tip;
  if (!t) return null;
  const i = t.indexOf("|");
  return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1)];
}

/** The workshop's tooltips: anything with a title or a data-tip in root, or in one of its dialogs. Also where the
 *  workshop's toasts go. */
export function bindTips(root: HTMLElement) {
  host = root;
  const tip = h("div", { class: "st-vrm-tip2", role: "tooltip", hidden: true }, h("b"), h("span"));
  document.body.append(tip);
  let at: HTMLElement | null = null;
  let shownText = "";
  let wait = 0;
  let ready = false;
  const mine = (el: Element) => root.contains(el) || !!el.closest('body > .ui-portal [class*="st-vrm"]');
  const hide = () => {
    window.clearTimeout(wait);
    ready = false;
    tip.hidden = true;
    shownText = "";
  };
  const show = (el: HTMLElement) => {
    const t = el.isConnected ? tipOf(el) : null;
    if (!t || !t[0]) {
      tip.hidden = true;
      shownText = el.dataset.tip ?? "";
      return;
    }
    const text = t.join("|");
    if (text === shownText && !tip.hidden) return;
    shownText = text;
    tip.querySelector("b")!.textContent = t[0];
    tip.querySelector("span")!.textContent = t[1];
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const p = tip.getBoundingClientRect();
    let x = r.left + r.width / 2 - p.width / 2;
    let y = r.bottom + 10;
    const win = windowSize();
    if (y + p.height > win.height - 8) y = r.top - p.height - 10;
    x = Math.max(8, Math.min(win.width - p.width - 8, x));
    y = Math.max(8, Math.min(win.height - p.height - 8, y));
    Object.assign(tip.style, { left: x + "px", top: y + "px" });
  };
  const start = (target: Element | null) => {
    const el = target?.closest?.<HTMLElement>("[title], [data-tip]");
    if (!el || !mine(el) || el === at) return;
    at = el;
    hide();
    tipOf(el);
    wait = window.setTimeout(() => {
      if (at !== el) return;
      ready = true;
      show(el);
    }, 420);
  };
  document.addEventListener("pointerover", (e) => start(e.target as Element));
  document.addEventListener("pointerout", (e) => {
    if (!at || at.contains(e.relatedTarget as Node | null)) return;
    at = null;
    hide();
  });
  // A tooltip that changes under the pointer (the axis gizmo) follows it.
  document.addEventListener("pointermove", (e) => {
    // A redraw replaced what was under the pointer: start again on what is there now.
    if (at && !at.isConnected) {
      at = null;
      hide();
      return start(document.elementFromPoint(e.clientX, e.clientY));
    }
    if (at && ready && (at.dataset.tip ?? "") !== shownText) show(at);
  });
  document.addEventListener("pointerdown", hide, true);
}
