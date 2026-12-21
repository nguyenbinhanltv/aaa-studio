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

