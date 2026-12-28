// Studio v2 V4: a virtualised grid of picture cards (the reference effects of the "Thư viện VFX" workspace). Only the
// rows in view, and one row each side, are in the DOM; cards are built once and kept for when they come back. The grid
// is one listbox: Tab reaches it once, the arrows move the cursor (aria-activedescendant), Enter or Space picks, Home
// and End go to the ends; a click picks. Cards are placed with transforms in a sizer as tall as every row, so the
// scroll bar is the whole list's.
import "./thumbgrid.css";
import { h, uid } from "./dom";
import { emptyState } from "./bits";

export interface ThumbGrid<T> {
  root: HTMLElement;
  /** Show these items, in this order (a search or a filter); the cursor and the scroll go back to the top. */
  set(items: readonly T[]): void;
  /** How many items the grid holds now. */
  count(): number;
  /** The card the cursor is on, the first after a search (none when nothing shows). */
  cursor(): HTMLElement[];
  /** The keys of the cards in the DOM now. */
  shown(): string[];
  /** Mark one item picked (aria-selected), or none. With `show` its card is brought into view, now or, while the grid is
   *  out of sight, when it comes back; not one pressed in the grid: it would move under the second press of a double click. */
  select(key: string | null, show?: boolean): void;
  /** What the card shows has changed: build it again. */
  redraw(key: string): void;
}

export function thumbGrid<T>(o: {
  label: string;
  /** The picture's least size in px (a row's cards share its width); the caption sits under it. */
  cell: { width: number; height: number };
  caption: number;
  gap?: number;
  /** How many cells wide a card is: 1 where nothing says so. */
  span?(item: T): number;
  key(item: T): string;
  /** A card's content; the grid gives it its role, id and place. */
  card(item: T): HTMLElement;
  pick(item: T): void;
  /** Shown when there is no item. */
  empty: string | Node;
}): ThumbGrid<T> {
  const gap = o.gap ?? 8;
  let rowH = o.cell.height + o.caption + gap,
    cardW = o.cell.width;
  const sizer = h("div", { class: "ui-thumbgrid-sizer" }),
    none = emptyState({ compact: true, class: "ui-thumbgrid-empty", hidden: true, say: o.empty });
  const root = h(
    "div",
    { data: { hook: "thumb-grid" }, class: "ui-thumbgrid", role: "listbox", tabIndex: 0, "aria-label": o.label, style: `--cell-w: ${o.cell.width}px; --cell-h: ${o.cell.height}px; --caption: ${o.caption}px` },
    sizer,
    none,
  );
  let items: readonly T[] = [],
    cols = 1,
    cursor = 0,
    picked: string | null = null,
    queued = false,
    toShow = false,
    pressing = false,
    /** Where each card lies, and the first card of each row. */
    places: { row: number; at: number; wide: number }[] = [],
    starts: number[] = [];
  const built = new Map<string, HTMLElement>(),
    inDom = new Map<string, HTMLElement>();
  const cardOf = (item: T) => {
    const k = o.key(item);
    let el = built.get(k);
    if (!el) {
      el = o.card(item);
      el.id = uid("card");
      el.setAttribute("role", "option");
      el.addEventListener("click", () => {
        cursor = items.indexOf(item);
        pressing = true;
        o.pick(item);
        pressing = false;
      });
      built.set(k, el);
    }
    return el;
  };
  function layout() {
    // Out of sight (the stage shows in its place) the cards keep the size they had: other items still get their places.
    if (root.clientWidth) {
      cols = Math.max(1, Math.floor((root.clientWidth + gap) / (o.cell.width + gap)));
      cardW = Math.max(o.cell.width, Math.floor((root.clientWidth + gap) / cols) - gap);
      const cardH = Math.round((cardW * o.cell.height) / o.cell.width);
      rowH = cardH + o.caption + gap;
      root.style.setProperty("--cell-w", cardW + "px");
      root.style.setProperty("--cell-h", cardH + "px");
    }
    let at = 0;
    starts = items.length ? [0] : [];
    places = items.map((item, i) => {
      const wide = Math.min(cols, o.span?.(item) ?? 1);
      if (at + wide > cols) (at = 0), starts.push(i);
      const place = { row: starts.length - 1, at, wide };
      at += wide;
      return place;
    });
    sizer.style.height = Math.max(0, starts.length * rowH - gap) + "px";
  }
  const widthOf = (wide: number) => wide * (cardW + gap) - gap;
  function paint() {
    queued = false;
    const top = root.scrollTop,
      first = Math.max(0, Math.floor(top / rowH) - 1),
      last = Math.ceil((top + root.clientHeight) / rowH) + 1;
    const want = new Map<string, HTMLElement>();
    for (let i = starts[first] ?? items.length; i < (starts[last] ?? items.length); i++) {
      const item = items[i],
        k = o.key(item),
        el = cardOf(item);
      const { row, at: column, wide } = places[i],
        at = `translate(${column * (cardW + gap)}px, ${row * rowH}px)`;
      if (el.style.transform !== at) el.style.transform = at;
      if (o.span) el.style.setProperty("--cell-w", widthOf(wide) + "px");
      const on = k === picked;
      if (el.getAttribute("aria-selected") !== String(on)) el.setAttribute("aria-selected", String(on));
      el.classList.toggle("is-cursor", i === cursor);
      want.set(k, el);
      if (!el.isConnected) sizer.append(el);
    }
    for (const [k, el] of inDom) if (!want.has(k)) el.remove();
    inDom.clear();
    for (const [k, el] of want) inDom.set(k, el);
    const cur = items[cursor];
    const id = cur !== undefined ? inDom.get(o.key(cur))?.id : undefined;
    if (id) root.setAttribute("aria-activedescendant", id);
    else root.removeAttribute("aria-activedescendant");
  }
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  };
  root.addEventListener("scroll", later, { passive: true });
  new ResizeObserver(() => {
    if (!root.clientWidth) return;
    layout();
    bring();
    paint();
  }).observe(root);
  function bring() {
    if (!toShow || !root.clientWidth) return;
    toShow = false;
    move(cursor);
  }
  /** Move the cursor and keep its row in view. */
  function move(to: number) {
    if (!items.length) return;
    cursor = Math.max(0, Math.min(items.length - 1, to));
    const y = places[cursor].row * rowH;
    if (y < root.scrollTop) root.scrollTop = y;
    else if (y + rowH - gap > root.scrollTop + root.clientHeight) root.scrollTop = y + rowH - gap - root.clientHeight;
    paint();
  }
  /** The card over or under the cursor's, by the middle; past the first row the first, past the last the last. */
  function beside(by: 1 | -1) {
    const { row, at, wide } = places[cursor],
      from = starts[row + by];
    if (from === undefined) return by * items.length;
    const off = (i: number) => Math.abs(places[i].at + places[i].wide / 2 - at - wide / 2);
    let best = from;
    for (let i = from; places[i]?.row === row + by; i++) if (off(i) < off(best)) best = i;
    return best;
  }
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") move(cursor + (e.key === "ArrowRight" ? 1 : -1));
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") items.length && move(beside(e.key === "ArrowDown" ? 1 : -1));
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(items.length - 1);
    else if ((e.key === "Enter" || e.key === " ") && items[cursor] !== undefined) o.pick(items[cursor]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return {
    root,
    set(list) {
      items = list;
      cursor = 0;
      none.hidden = list.length > 0;
      root.scrollTop = 0;
      layout();
      paint();
    },
    count: () => items.length,
    cursor() {
      const el = items[cursor] === undefined ? undefined : inDom.get(o.key(items[cursor]));
      return el ? [el] : [];
    },
    shown: () => [...inDom.keys()],
    select(key, show = false) {
      picked = key;
      const at = key === null ? -1 : items.findIndex((i) => o.key(i) === key);
      if (at >= 0) cursor = at;
      toShow ||= show && !pressing;
      bring();
      paint();
    },
    redraw(key) {
      built.get(key)?.remove();
      built.delete(key);
      paint();
    },
  };
}
