// The studio's item tree: groups that fold (remembered), a find box, and how
// many notes each item still has open.
// Studio v2 L6: an ARIA tree (WAI-ARIA APG "Tree View"): the groups are treeitems with aria-expanded, each followed
// by a role=group of its items; one treeitem is in the Tab order (roving tabindex), ↑ ↓ move between the rows that
// show, → opens a group or goes into it, ← closes it or goes up to it, Home and End go to the ends, and typing
// letters goes to the next row whose name starts with them ("hi" finds HIYUKI). Enter and Space press the row.
// The keys reach it because apps/studio/ui/keymap.ts leaves arrows and letters to a focused tree.
// Studio v3 W1: each row has a kind (`kindOf`, from its id); only(kinds) lists just those, as a workspace asks.
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { emptyState } from "./ui/bits";
import { searchField } from "./ui/field";
import { fold } from "./ui/command";
import { projectKey } from "./project/storage";
export interface Row {
  id: string;
  group: string;
  name: string;
  sub: string;
}
const KEY = projectKey("tree");

/** Lower case, no Vietnamese marks: "vo" finds "Vỏ". Studio v2 L7: the kit's one fold, shared with the Ctrl+K palette. */
const plain = fold;

export function itemTree(items: Row[], choose: (id: string) => void, kindOf: (id: string) => string = () => "") {
  const root = h("nav", { class: "st-tree", "aria-label": "Nhân vật, boss và vũ khí" }),
    find = searchField({ label: "Tìm mục", placeholder: "Tìm mục…", class: "st-find", onInput: () => draw(), onEnter: (text) => text.trim() && first() && choose(first()!.it.id) }),
    box = h("div", { class: "st-treebox", role: "tree", "aria-label": "Mục" }),
    none = emptyState({ compact: true, class: "st-none", say: "Không có mục nào khớp." });
  // Keys typed in the find box stay there (letters are not the Studio's shortcuts while typing).
  find.addEventListener("keydown", (e) => e.stopPropagation());
  root.append(find, box);
  let folded: string[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) folded = saved.filter((x) => typeof x === "string");
  } catch {
    // Unreadable: every group starts open.
  }
  const rows = new Map<string, { it: Row; kind: string; b: HTMLButtonElement; count: HTMLElement }>(),
    heads = new Map<string, { head: HTMLButtonElement; group: HTMLElement }>();
  none.hidden = true;
  root.append(none);
  const first = () => [...rows.values()].find((r) => !r.b.hidden);
  /** A row at the end of its group (a new group goes last). */
  function addRow(it: Row) {
    let g = heads.get(it.group);
    if (!g) {
      const head = button({ variant: "bare", cmd: "tree.fold", args: it.group, attrs: { class: "st-group", role: "treeitem", "aria-level": "1", tabindex: "-1" } }, it.group);
      const group = h("div", { class: "st-treegroup", role: "group", "aria-label": it.group });
      g = { head, group };
      heads.set(it.group, g);
      box.append(head, group);
    }
    const kind = kindOf(it.id),
      count = h("b", { class: "st-count" }),
      b = button(
        { variant: "bare", cmd: "item.choose", args: it.id, attrs: { class: "st-item", role: "treeitem", "aria-level": "2", "aria-selected": "false", tabindex: "-1", data: { item: it.id, kind: kind || undefined }, title: it.name + " · " + it.sub } },
        h("span", null, it.name, h("em", null, it.sub)),
        count,
      );
    g.group.append(b);
    rows.set(it.id, { it, kind, b, count });
  }
  for (const it of items) addRow(it);
  // Studio v2 L1: the tree's buttons as commands.
  commands.add(
    { id: "item.choose", title: "Chọn mục", group: "Mục", run: (id) => typeof id === "string" && rows.has(id) && choose(id) },
    {
      id: "tree.fold",
      title: "Gập hoặc mở nhóm",
      group: "Mục",
      run(g) {
        if (typeof g !== "string" || !heads.has(g)) return;
        fold(g, !folded.includes(g));
      },
    },
  );
  function fold(g: string, shut: boolean) {
    if (shut === folded.includes(g)) return;
    folded = shut ? [...folded, g] : folded.filter((x) => x !== g);
    localStorage.setItem(KEY, JSON.stringify(folded));
    draw();
  }

  /** The treeitems that show, in order: a group's head, then its rows when it is open. */
  const visible = () => [...box.querySelectorAll<HTMLElement>('[role="treeitem"]')].filter((n) => !n.hidden);
  /** The one row in the Tab order: the selected item if it shows, else the first that shows. */
  let current: HTMLElement | null = null;
  function rove(to?: HTMLElement | null, focus = false) {
    const list = visible();
    const want = to && list.includes(to) ? to : current && list.includes(current) ? current : (box.querySelector<HTMLElement>('[aria-selected="true"]:not([hidden])') ?? list[0] ?? null);
    if (want !== current) {
      if (current && current.tabIndex !== -1) current.tabIndex = -1;
      current = want;
    }
    if (current && current.tabIndex !== 0) current.tabIndex = 0;
    if (focus) current?.focus();
  }
  const groupOf = (n: HTMLElement) => [...heads].find(([, g]) => g.head === n || g.group.contains(n));
  let typed = "",
    typedAt = 0;
  box.addEventListener("keydown", (e) => {
    const at = e.target as HTMLElement;
    if (!at.matches('[role="treeitem"]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const list = visible(),
      i = list.indexOf(at),
      g = groupOf(at),
      head = !!g && g[1].head === at;
    let to: HTMLElement | null | undefined;
    if (e.key === "ArrowDown") to = list[i + 1];
    else if (e.key === "ArrowUp") to = list[i - 1];
    else if (e.key === "Home") to = list[0];
    else if (e.key === "End") to = list.at(-1);
    else if (e.key === "ArrowRight") {
      if (head && g && folded.includes(g[0])) fold(g[0], false);
      else if (head) to = list[i + 1];
      else return;
    } else if (e.key === "ArrowLeft") {
      if (head && g && !folded.includes(g[0])) fold(g[0], true);
      else if (!head && g) to = g[1].head;
      else return;
    } else if (e.key.length === 1 && e.key !== " ") {
      // Letters typed within a second add up; the search starts after the row with the focus.
      const now = performance.now();
      typed = now - typedAt > 1000 ? e.key : typed + e.key;
      typedAt = now;
      const want = plain(typed),
        order = [...list.slice(i + 1), ...list.slice(0, i + 1)];
      const name = (n: HTMLElement) => plain(n.querySelector("span")?.firstChild?.textContent ?? n.textContent ?? "");
      // Still matching the row it is on (the second letter of "qi"): stay.
      to = name(at).startsWith(want) && typed.length > 1 ? at : order.find((n) => name(n).startsWith(want));
      if (!to) return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
    rove(to ?? at, true);
  });
  box.addEventListener("focusin", (e) => {
    const at = e.target as HTMLElement;
    if (at.matches('[role="treeitem"]')) rove(at);
  });

  /** The kinds listed now; null: every row. */
  let only: readonly string[] | null = null;
  function draw() {
    const want = plain(find.value.trim()),
      groups = new Set<string>();
    for (const { it, kind, b } of rows.values()) {
      const hit = (!only || only.includes(kind)) && plain(it.name + " " + it.sub).includes(want);
      if (hit) groups.add(it.group);
      b.hidden = !hit || (!want && folded.includes(it.group));
    }
    for (const [g, { head }] of heads) {
      head.hidden = !groups.has(g);
      head.setAttribute("aria-expanded", String(!!want || !folded.includes(g)));
    }
    none.hidden = groups.size > 0;
    rove();
  }
  draw();

  return {
    root,
    /** Esc in the find box: true if there was something to clear. */
    clear() {
      if (document.activeElement !== find) return false;
      find.value = "";
      find.blur();
      draw();
      return true;
    },
    /** Studio v2 A2: a row that comes and goes (a model opened from this machine). */
    add(it: Row) {
      addRow(it);
      draw();
    },
    remove(id: string) {
      const r = rows.get(id);
      if (!r) return;
      r.b.remove();
      rows.delete(id);
      // Its group goes with its last row.
      if (![...rows.values()].some((x) => x.it.group === r.it.group)) {
        const g = heads.get(r.it.group);
        g?.head.remove();
        g?.group.remove();
        heads.delete(r.it.group);
      }
      draw();
    },
    /** List only the rows of these kinds (a workspace's), or every row with null. */
    only(kinds: readonly string[] | null) {
      only = kinds;
      draw();
    },
    select(id: string) {
      for (const [k, { b }] of rows) {
        const on = k === id;
        b.classList.toggle("on", on);
        if (b.getAttribute("aria-selected") !== String(on)) b.setAttribute("aria-selected", String(on));
        if (on) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      }
      // The selected row is the tree's Tab stop, unless the focus is in the tree already.
      if (!box.contains(document.activeElement)) rove(rows.get(id)?.b);
    },
    counts(open: (id: string) => number) {
      for (const [id, { count }] of rows) {
        const n = open(id);
        count.textContent = n ? String(n) : "";
        count.title = n ? n + " ghi chú chưa xong" : "";
      }
    },
  };
}
