// Studio v2 L3a: the one DOM helper of the Studio's component kit (plan section 6, "Bổ sung 2026-12-19").
//   h(tag, props, ...children)   an element; props set attributes, properties, classes, styles and listeners
//   keyed(parent, items, key, make, update?)   keep parent's children in step with a list, by key, moving
//                                              only what changed (no innerHTML, no full redraw)
//   uid(prefix)                  an id unique in the page, for aria-labelledby, aria-controls and label[for]
//   layer({ el, dismiss })       put a popup on the layer stack: Esc and a press outside close only the top one
//   tabbables(root)              the elements Tab reaches inside root, in order
// No framework: the look and keyboard behaviour follow shadcn/ui and Radix (both MIT, LICENSES/shadcn-ui.txt).

type Child = Node | string | number | false | null | undefined | readonly Child[];
// Method syntax keeps parameters bivariant, so a handler may take KeyboardEvent or PointerEvent.
type Listener = { handle(e: Event): void }["handle"];
export type Props = {
  class?: string;
  style?: string | Partial<Record<string, string>>;
  data?: Record<string, string | number | boolean | undefined>;
  on?: Partial<Record<string, Listener>>;
} & Record<string, unknown>;

const PROPS = new Set(["value", "checked", "disabled", "hidden", "tabIndex", "htmlFor", "type", "min", "max", "step", "name", "placeholder", "rows", "selected", "id", "title", "inert"]);

/** An element with attributes, properties, listeners and children. `false`, `null` and `undefined` are skipped. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = String(v);
      else if (k === "style") typeof v === "string" ? (el.style.cssText = v) : Object.assign(el.style, v);
      else if (k === "data") for (const [d, dv] of Object.entries(v as Record<string, unknown>)) dv !== undefined && dv !== false && (el.dataset[d] = String(dv));
      else if (k === "on") for (const [ev, fn] of Object.entries(v as Record<string, Listener>)) el.addEventListener(ev, fn);
      else if (PROPS.has(k)) (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? "" : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el: Node, children: readonly Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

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
/** The elements Tab reaches inside `root`, in DOM order (shown ones only). */
export const tabbables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((e) => !e.closest("[inert]") && e.getClientRects().length > 0 && e.tabIndex >= 0);

interface Layer {
  el: Element;
  /** The control that opened it: a press on it is not "outside". */
  trigger?: Element | null;
  dismiss(reason: "escape" | "outside"): void;
  /** Close when pressed outside (menus, tooltips). A modal dialog keeps this off. */
  outside?: boolean;
}
const stack: Layer[] = [];
let listening = false;
function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || !stack.length) return;
  e.preventDefault();
  e.stopPropagation();
  stack[stack.length - 1].dismiss("escape");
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
