// Studio v2 L3a: the one DOM helper of the Studio's component kit (plan section 6, "Bổ sung 2026-12-19").
//   h(tag, props, ...children)   an element; props set attributes, properties, classes, styles and listeners
//   keyed(parent, items, key, make, update?)   keep parent's children in step with a list, by key, moving
//                                              only what changed (no innerHTML, no full redraw)
//   uid(prefix)                  an id unique in the page, for aria-labelledby, aria-controls and label[for]
//   layer({ el, dismiss })       put a popup on the layer stack: Esc and a press outside close only the top one
//   tabbables(root)              the elements Tab reaches inside root, in order
//   keepFocus(f)                 run f, and give the focus to what took the place of the control that had it
// No framework: the look is ui.css in Tailwind; the keyboard behaviour follows Radix (MIT, LICENSES/shadcn-ui.txt).

import {h} from "../../../packages/project-api/elements"
export {h,type Props} from "../../../packages/project-api/elements"
const lists = new WeakMap<Element, Map<string, Element>>();
/**
 * Keep `parent`'s children equal to `items`, matched by `key`. New keys get `make(item)`, kept ones get
 * `update(el, item)` if given, missing ones are removed. A child moves only when it is out of place, so an
 * unchanged list writes nothing to the DOM.
 */
export function keyed<T, E extends Element>(parent: Element, items: readonly T[], key: (item: T) => string, make: (item: T) => E, update?: (el: E, item: T) => void) {
  const old = lists.get(parent) ?? new Map<string, Element>();
  const next = new Map<string, Element>();
  let at: ChildNode | null = parent.firstChild;
  for (const item of items) {
    const k = key(item);
    let el = old.get(k) as E | undefined;
    if (el) update?.(el, item);
    else el = make(item);
    next.set(k, el);
    if (el === at) at = at.nextSibling;
    else parent.insertBefore(el, at);
  }
  for (const [k, el] of old) if (!next.has(k)) el.remove();
  lists.set(parent, next);
}

let ids = 0;
/** An id unique in this page. */
export const uid = (prefix: string) => `ui-${prefix}-${++ids}`;

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';
/** The elements Tab reaches inside `root`, in DOM order (shown ones only; what lies in a closed <details> has a place on the
 *  page and takes no focus). */
export const tabbables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((e) => !e.closest("[inert]") && e.getClientRects().length > 0 && e.checkVisibility() && e.tabIndex >= 0);

/** Run `f`. When it drew the part that has the focus again (a uniform's rows), the control of that name there takes it. */
export function keepFocus<T>(f: () => T): T {
  const at = document.activeElement,
    name = at?.getAttribute("aria-label"),
    out = f();
  if (at && name && !at.isConnected) {
    const now = [...document.querySelectorAll<HTMLElement>(`#studio [aria-label="${CSS.escape(name)}"]`)].find((n) => n.checkVisibility());
    now?.focus();
    if (now instanceof HTMLInputElement) now.select();
  }
  return out;
}

interface Layer {
  el: Element;
  /** The control that opened it: a press on it is not "outside". */
  trigger?: Element | null;
  dismiss(reason: "escape" | "outside"): void;
  /** Close when pressed outside (menus, tooltips). A modal dialog keeps this off. */
  outside?: boolean;
}
const stack: Layer[] = [];
let listening = false,
  first: (e: KeyboardEvent) => boolean = () => false;
/** Who hears Esc before the layers do (a drag, gesture.ts); true: it took the key. */
export const escFirst = (f: typeof first) => void (first = f);
function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || !stack.length) return;
  e.preventDefault();
  e.stopPropagation();
  if (!first(e)) stack[stack.length - 1].dismiss("escape");
}
function onPress(e: PointerEvent) {
  const top = stack[stack.length - 1];
  if (!top?.outside) return;
  const t = e.target as Node;
  if (top.el.contains(t) || top.trigger?.contains(t)) return;
  top.dismiss("outside");
}
/** Push a popup on the layer stack; returns the function that takes it off. Esc closes only the top layer. */
export function layer(l: Layer) {
  if (!listening) {
    listening = true;
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPress, true);
  }
  stack.push(l);
  return () => {
    const i = stack.indexOf(l);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** The container popups are put in: one per page, at the end of body, above the Studio. */
export function portal() {
  let p = document.querySelector<HTMLElement>("body > .ui-portal");
  if (!p) {
    document.body.append((p = h("div", { class: "ui-portal" })));
    // Keys typed in a popup are the popup's: the game's window listener (M, C, Space, digits) must not see them,
    // as the Studio's own search boxes already do. The Studio's capture listeners still run first; they yield to
    // popups once they move into the keymap (loop L1, scope check on `.ui-portal`).
    p.addEventListener("keydown", (e) => e.stopPropagation());
  }
  return p;
}
