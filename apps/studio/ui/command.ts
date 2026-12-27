// Studio v2 L3a: a filterable list, keyed as cmdk (MIT, LICENSES/shadcn-ui.txt), on plain DOM.
// Only the list component: the command registry is apps/studio/ui/commands.ts (loop L1) and the Ctrl+K palette that
// puts this list in a dialog is loop L7.
//   input role=combobox (aria-controls, aria-activedescendant); list role=listbox; items role=option
//   typing filters (case and Vietnamese marks ignored: "huyet" finds "Huyết"); Up/Down move (no wrap, as cmdk),
//   Home/End; Enter runs the active item; the pointer makes the item under it active. Groups without a match hide,
//   and an empty result shows one sentence.
// Studio v2 L7: an item may carry a `hint` (a second line: what the command does, or why it is locked), and `fold` is
// the one accent-blind match of the Studio (the item tree's search uses it too).
// U3.12 (A Palette UI 1): a `ranked` list puts the matches of what is typed in one group, best first (the label starting
// with a word, then a word of it starting with one, the initials of its words ("dtc"), inside the label, then the keywords; an
// item's `boost` adds to its score; locked items last), and marks the matched letters of each label. The rows are
// moved, not rebuilt, and only when the order changes; an `idle` group (the palette's Vừa dùng) shows only while
// nothing is typed.
// HU21: `seek` is for names too many to have a row each (the settings of every material): they are read with the first letter,
// and what is typed gets a row for the best few of them, in a group of their own under the rest.
import { finds, fold, written, type Written } from "./find";
import { t } from "../lang";
import { h, uid } from "./dom";
import { glyph, kbd } from "./bits";

export interface CommandItem {
  id: string;
  label: string;
  keywords?: string[];
  shortcut?: string;
  /** A second, quieter line under the label. */
  hint?: string;
  disabled?: boolean;
  /** Added to its match score in a ranked list (the palette: how recently it ran). */
  boost?: number;
  onSelect?: () => void;
}
export interface CommandGroup {
  heading: string;
  items: CommandItem[];
  /** Shown only while nothing is typed. */
  idle?: boolean;
  /** Shown only while something is typed: long lists of names (UX4). */
  typed?: boolean;
}

/** One name of `seek`, as it is looked through. */
interface Names {
  item: CommandItem;
  text: Written;
  label: Folded | null;
}
const textOf = (i: CommandItem) => written([i.label, ...(i.keywords ?? [])].join(" "));

/** A label folded letter by letter, with where each folded letter came from, for the marks. */
function folded(label: string) {
  let text = "";
  const from: number[] = [],
    to: number[] = [];
  let at = 0;
  for (const ch of label) {
    for (const f of fold(ch)) text += f, from.push(at), to.push(at + ch.length);
    at += ch.length;
  }
  const starts: number[] = [];
  for (let i = 0; i < text.length; i++) if (/[\p{L}\p{N}]/u.test(text[i]) && (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1]))) starts.push(i);
  return { text, from, to, starts, initials: starts.map((i) => text[i]).join("") };
}
type Folded = ReturnType<typeof folded>;
type Range = [number, number];

/** How well one typed word matches a label (and its keywords): a score and the letters to mark, or null. */
function matchWord(w: string, l: Folded, keys: string): { score: number; marks: Range[] } | null {
  let best = -1,
    mark: Range = [0, 0];
  for (let i = l.text.indexOf(w); i >= 0 && best < 100; i = l.text.indexOf(w, i + 1)) {
    const s = i === 0 ? 100 : l.starts.includes(i) ? 70 : 40;
    if (s > best) (best = s), (mark = [i, i + w.length]);
  }
  if (best >= 70) return { score: best, marks: [mark] };
  const j = w.length > 2 ? l.initials.indexOf(w) : -1;
  if (j >= 0) return { score: 50, marks: l.starts.slice(j, j + w.length).map((i): Range => [i, i + 1]) };
  if (best >= 0) return { score: best, marks: [mark] };
  const k = keys.indexOf(w);
  return k < 0 ? null : { score: k === 0 || keys[k - 1] === " " ? 20 : 10, marks: [] };
}

/** Names without rows: `list` is asked once, and `most` of them show at a time. */
export interface Seek {
  heading: string;
  most: number;
  list(): CommandItem[];
}

/** How well the words typed match an item, each of them somewhere in its label or its keywords; null when one does not. */
function matchAll(words: string[], label: Folded, keys: string): { score: number; marks: Range[] } | null {
  const marks: Range[] = [];
  let score = words.length > 1 && label.text.includes(words.join(" ")) ? 30 : 0;
  for (const w of words) {
    const m = matchWord(w, label, keys);
    if (!m) return null;
    score += m.score;
    marks.push(...m.marks);
  }
  return { score, marks: marks.sort((a, b) => a[0] - b[0]) };
}
const keysOf = (i: CommandItem) => fold((i.keywords ?? []).join(" "));

export function command(o: { label: string; placeholder?: string; empty?: string; groups: CommandGroup[]; ranked?: boolean; seek?: Seek; onSelect?: (id: string) => void }) {
  const listId = uid("cmd-list");
  const input = h("input", {
    data: { hook: "command-input" }, class: "ui-command-input",
    type: "text",
    role: "combobox",
    "aria-label": o.label,
    "aria-expanded": "true",
    "aria-controls": listId,
    "aria-autocomplete": "list",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: o.placeholder ?? t("Type to search…"),
  });
  type Row = { el: HTMLElement; item: CommandItem; text: Written; group: HTMLElement; idle: boolean; typed: boolean; name: HTMLElement; label: Folded | null; keys: string; marked: string; at: number };
  const rows: Row[] = [];
  const makeRow = (item: CommandItem, group: HTMLElement, { idle, typed }: Pick<CommandGroup, "idle" | "typed"> = {}): Row => {
    const name = h("span", { data: { hook: "command-label" }, class: "ui-command-label" }, item.label);
    const el = h(
      "div",
      {
        class: "ui-command-item",
        role: "option",
        id: uid("cmd-item"),
        "aria-selected": "false",
        "aria-disabled": item.disabled ? "true" : undefined,
        data: { hook: "command-item", id: item.id },
        on: { pointermove: () => !item.disabled && activate(el), click: () => run(item) },
      },
      item.hint ? h("span", { class: "ui-command-text" }, name, h("small", { class: "ui-command-hint" }, item.hint)) : name,
      item.shortcut && h("span", { class: "ui-command-shortcut" }, kbd(item.shortcut)),
    );
    group.append(el);
    return { el, item, text: textOf(item), group, idle: !!idle, typed: !!typed, name, label: null, keys: "", marked: "", at: rows.length };
  };
  const makeGroup = (heading: string) => {
    const id = uid("cmd-group");
    return h("div", { data: { hook: "command-group" }, class: "ui-command-group", role: "group", "aria-labelledby": id }, h("div", { data: { hook: "command-heading" }, class: "ui-command-heading", id, "aria-hidden": "true" }, heading));
  };
  const build = (g: CommandGroup) => {
    const group = makeGroup(g.heading);
    for (const item of g.items) rows.push(makeRow(item, group, g));
    return group;
  };
  const groups = o.groups.map(build);
  // U3.12: the matches of a ranked list, in score order. After the groups, which hide while it shows, so the first
  // group in the list is still the first heading with nothing typed.
  const best = makeGroup(t("Best match"));
  // What `seek` finds, after them: a row for each of the few that show.
  const sought = o.seek ? { group: makeGroup(o.seek.heading), names: null as Names[] | null, rows: [] as Row[] } : null;
  best.hidden = true;
  if (sought) sought.group.hidden = true;
  const empty = h("div", { data: { hook: "command-empty" }, class: "ui-command-empty", role: "presentation", hidden: true }, o.empty ?? t("No results."));
  const list = h("div", { data: { hook: "command-list" }, class: "ui-command-list", role: "listbox", id: listId, "aria-label": o.label }, groups, best, sought?.group, empty);
  const root = h("div", { class: "ui-command" }, h("div", { class: "ui-command-search" }, glyph("search"), input), list);

  let active: HTMLElement | null = null;
  // The options that can be chosen, in the order they show (a ranked list moves them).
  const shown = () => [...list.querySelectorAll<HTMLElement>('[role="option"]:not([hidden]):not([aria-disabled="true"])')];
  function activate(el: HTMLElement | null) {
    if (active === el) return;
    if (active) active.setAttribute("aria-selected", "false"), delete active.dataset.selected;
    active = el;
    if (el) {
      el.setAttribute("aria-selected", "true");
      el.dataset.selected = "true";
      input.setAttribute("aria-activedescendant", el.id);
      // Scroll the list only (scrollIntoView would also scroll the page around it). The list is position: relative.
      const top = el.offsetTop,
        bottom = top + el.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    } else input.removeAttribute("aria-activedescendant");
  }
  function run(item: CommandItem) {
    if (item.disabled) return;
    item.onSelect?.();
    o.onSelect?.(item.id);
  }
  /** Mark these letters of a row's label (folded positions), writing only when they changed. */
  function mark(r: Row, marks: Range[]) {
    const key = marks.map((m) => m.join("-")).join(",");
    if (key === r.marked) return;
    r.marked = key;
    if (!marks.length) return void r.name.replaceChildren(r.item.label);
    const l = r.label!,
      s = r.item.label,
      out: (string | HTMLElement)[] = [];
    let at = 0;
    for (const [a, b] of marks) {
      const from = Math.max(at, l.from[a]),
        to = l.to[b - 1];
      if (to <= from) continue;
      if (from > at) out.push(s.slice(at, from));
      out.push(h("mark", { data: { hook: "command-match" }, class: "ui-command-match" }, s.slice(from, to)));
      at = to;
    }
    if (at < s.length) out.push(s.slice(at));
    r.name.replaceChildren(...out);
  }
  let flat = false;
  function filter(q: string) {
    const words = fold(q).split(/\s+/).filter(Boolean),
      wanted = finds(q);
    // A mark typed has to be there; the initials of a label ("dtc") have none.
    if (o.ranked && words.length) rank(words, fold(q) === q.toLowerCase() ? () => true : wanted);
    else {
      if (flat) {
        // Back to the groups, each row in its place.
        flat = false;
        best.hidden = true;
        for (const r of rows) r.group.append(r.el);
      }
      for (const r of rows) {
        const hide = (r.idle ? words.length > 0 : r.typed && !words.length) || !wanted(r.text);
        if (r.el.hidden !== hide) r.el.hidden = hide;
        if (o.ranked) mark(r, []);
      }
      for (const g of groups) {
        const hide = !g.querySelector('[role="option"]:not([hidden])');
        if (g.hidden !== hide) g.hidden = hide;
      }
    }
    look(words, fold(q) === q.toLowerCase() ? () => true : wanted);
    const any = shown();
    // Locked rows are an answer too: they say why.
    empty.hidden = !!sought?.rows.length || rows.some((r) => !r.el.hidden);
    // From the top of the list, then down to the first row that can run (it may sit below locked ones).
    list.scrollTop = 0;
    activate(null);
    activate(any[0] ?? null);
  }
  function rank(words: string[], has: (text: Written) => boolean) {
    const hits: { r: Row; score: number }[] = [];
    for (const r of rows) {
      const m = !r.idle && has(r.text) ? matchAll(words, (r.label ??= folded(r.item.label)), (r.keys ||= keysOf(r.item))) : null;
      if (m) {
        mark(r, m.marks);
        hits.push({ r, score: m.score + (r.item.boost ?? 0) });
      }
      const hide = !m;
      if (r.el.hidden !== hide) r.el.hidden = hide;
      if (hide) {
        mark(r, []);
        // A row the last words matched leaves the ranked group (its own group is hidden; leaving puts it back in order).
        if (r.el.parentElement === best) r.group.append(r.el);
      }
    }
    hits.sort((a, b) => +!!a.r.item.disabled - +!!b.r.item.disabled || b.score - a.score || a.r.at - b.r.at);
    // Move the rows only when the order differs from what shows.
    const now = [...best.children].slice(1);
    if (!flat || now.length !== hits.length || hits.some((x, i) => now[i] !== x.r.el)) best.append(...hits.map((x) => x.r.el));
    flat = true;
    best.hidden = !hits.length;
    for (const g of groups) if (!g.hidden) g.hidden = true;
  }
  /** The best few names of `seek` for what is typed. */
  function look(words: string[], has: (text: Written) => boolean) {
    if (!sought) return;
    const { group } = sought;
    if (words.length) sought.names ??= o.seek!.list().map((item) => ({ item, text: textOf(item), label: null }));
    const hits = (words.length ? sought.names! : []).flatMap((n, at) => {
      const m = has(n.text) ? matchAll(words, (n.label ??= folded(n.item.label)), keysOf(n.item)) : null;
      return m ? [{ n, at, ...m }] : [];
    });
    hits.sort((a, b) => b.score - a.score || a.at - b.at);
    const best = hits.slice(0, o.seek!.most);
    if (best.length !== sought.rows.length || best.some(({ n }, i) => sought.rows[i].item !== n.item)) {
      for (const r of sought.rows) r.el.remove();
      sought.rows = best.map(({ n }) => ({ ...makeRow(n.item, group), label: n.label }));
    }
    best.forEach(({ marks }, i) => mark(sought.rows[i], marks));
    group.hidden = !best.length;
  }
  input.addEventListener("input", () => filter(input.value));
  input.addEventListener("keydown", (e) => {
    const list = shown();
    const i = active ? list.indexOf(active) : -1;
    const to = e.key === "ArrowDown" ? Math.min(list.length - 1, i + 1) : e.key === "ArrowUp" ? Math.max(0, i - 1) : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (to !== null && list.length) {
      e.preventDefault();
      activate(list[to]);
    } else if (e.key === "Enter" && active) {
      e.preventDefault();
      run([...rows, ...(sought?.rows ?? [])].find((r) => r.el === active)!.item);
    }
  });
  /** Other words a row is found by, that came after the list opened; none for a row leaves it as it is. */
  function rekey(words: (id: string) => string[] | undefined) {
    for (const r of rows) {
      const keywords = words(r.item.id);
      if (!keywords) continue;
      r.item = { ...r.item, keywords };
      r.text = textOf(r.item);
      r.keys = "";
    }
    // They are read again, with the words that came.
    if (sought) sought.names = null;
    if (input.value) filter(input.value);
  }
  /** More rows, that came after the list opened. */
  function add(more: CommandGroup) {
    const was = active,
      moved = was !== shown()[0],
      group = build(more);
    groups.push(group);
    best.before(group);
    filter(input.value);
    // Whoever was already walking the list stays on their row.
    if (moved && was && !was.hidden) activate(was);
  }
  filter("");
  return { root, input, add, rekey, filter: (q: string) => ((input.value = q), filter(q)) };
}
