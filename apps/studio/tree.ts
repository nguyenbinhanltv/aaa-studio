// The studio's item tree: groups that fold (remembered), a find box, and how
// many notes each item still has open.
// Studio v2 L6: an ARIA tree (WAI-ARIA APG "Tree View"): the groups are treeitems with aria-expanded, each followed
// by a role=group of its items; one treeitem is in the Tab order (roving tabindex), ↑ ↓ move between the rows that
// show, → opens a group or goes into it, ← closes it or goes up to it, Home and End go to the ends, and typing
// letters goes to the next row whose name starts with them ("hi" finds HIYUKI). Enter and Space press the row.
// The keys reach it because apps/studio/ui/keymap.ts leaves arrows and letters to a focused tree.
// UX7: three looks of the same tree, `data-view` on its root: "grid" (cards with a picture, Nhân vật's own), "list" (a
// row each, its other choice, remembered) and "rows" (no pictures, where the tree sits over another list). In the grid
// the arrows follow what is seen: ↑ ↓ by row, ← → by card.
// Studio v3 W1: each row has a kind (`kindOf`, from its id); only(kinds) lists just those, as a workspace asks.
import { t } from "./lang";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { glyph } from "./ui/bits";
import { noMatch, searchField } from "./ui/field";
import { finds, fold, written } from "./ui/find";
import { icon, setIcon, type IconName } from "./ui/icons";
import { projectKey } from "./project/storage";
export interface Row {
  id: string;
  group: string;
  name: string;
  sub: string;
}
const KEY = projectKey("tree");
// An option of the app, not the project's.
const VIEW = "vesper_studio_tree_view_v1";
const ICONS: Record<string, IconName> = { boss: "target", weapon: "swords", local: "folder", cutscene: "film", skill: "film" };
/** The grid's columns, as grid-cols-2 below. */
const COLS = 2;
// The three looks, chosen by the root's data-view.
const GROUP = "st-treegroup flex flex-col gap-1 empty:hidden group-data-[view=grid]/tree:grid group-data-[view=grid]/tree:grid-cols-2 group-data-[view=grid]/tree:gap-2";
const HEAD =
  "st-group group/head flex min-h-7 w-full cursor-pointer items-center justify-between rounded-md border-0 bg-transparent px-2 text-left font-sans text-xs font-semibold text-dim hover:text-fg focus-visible:outline-2 focus-visible:outline-focus";
const ITEM =
  "st-item group/row relative flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-solid border-transparent bg-transparent px-2 py-1 text-left font-sans text-sm text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus aria-selected:bg-tint aria-selected:font-semibold aria-selected:text-accent aria-selected:shadow-glow group-data-[view=grid]/tree:flex-col group-data-[view=grid]/tree:items-stretch group-data-[view=grid]/tree:justify-start group-data-[view=grid]/tree:gap-1.5 group-data-[view=grid]/tree:rounded-xl group-data-[view=grid]/tree:border-line group-data-[view=grid]/tree:p-1.5 group-data-[view=grid]/tree:aria-selected:border-transparent";
const PICTURE =
  "st-pic grid h-9 w-7 flex-none place-items-center overflow-hidden rounded-md bg-inset text-dim group-data-[view=rows]/tree:hidden group-data-[view=grid]/tree:aspect-[3/4] group-data-[view=grid]/tree:h-auto group-data-[view=grid]/tree:w-full group-data-[view=grid]/tree:rounded-lg group-data-[view=grid]/tree:[&_svg]:size-6";
/** A name takes the row before the words beside it. One too long for it is cut, and whole while the row has the keyboard:
 *  the words go under it then. */
const NAME =
  "group-focus-visible/row:flex-wrap flex min-w-0 overflow-hidden flex-1 items-baseline justify-between gap-2 whitespace-nowrap group-data-[view=grid]/tree:flex-col group-data-[view=grid]/tree:items-stretch group-data-[view=grid]/tree:justify-start group-data-[view=grid]/tree:gap-0 group-data-[view=grid]/tree:px-1 group-data-[view=grid]/tree:whitespace-normal";
const WHOLE = "group-focus-visible/row:whitespace-normal group-focus-visible/row:[overflow-wrap:anywhere] group-data-[view=grid]/tree:whitespace-normal";
const COUNT =
  "st-count flex-none rounded-pill bg-danger-fill px-1.5 text-xs font-normal text-danger-text empty:hidden group-data-[view=grid]/tree:absolute group-data-[view=grid]/tree:top-2.5 group-data-[view=grid]/tree:right-2.5";

/** Lower case, no Vietnamese marks: "vo" finds "Vỏ". Studio v2 L7: the kit's one fold, shared with the Ctrl+K palette. */
const plain = fold;

export function itemTree(items: Row[], choose: (id: string) => void, kindOf: (id: string) => string = () => "", pictureOf: (id: string) => string | undefined = () => undefined) {
  const root = h("nav", { class: "st-tree group/tree", data: { hook: "tree", view: "rows" }, "aria-label": t("Characters, bosses and weapons") }),
    find = searchField({ label: t("Find an item"), placeholder: t("Find an item…"), hook: "tree-find", class: "ui-input st-find min-w-0 flex-1", onInput: () => draw(), results: () => [...rows.values()].map((r) => r.b) }),
    box = h("div", { class: "st-treebox flex flex-col gap-1", role: "tree", "aria-label": t("Items") }),
    none = noMatch({ hook: "tree-none", cmd: "tree.clearFind", class: "st-none", say: (text) => t("No item matches “{text}”.", { text }), empty: t("No items yet.") });
  // Keys typed in the find box stay there (letters are not the Studio's shortcuts while typing).
  find.addEventListener("keydown", (e) => e.stopPropagation());
  const look = button({ variant: "ghost", size: "icon", cmd: "tree.view", label: t("List view") });
  root.append(h("div", { class: "flex items-center gap-1" }, find, look), box);
  let folded: string[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) folded = saved.filter((x) => typeof x === "string");
  } catch {
    // Unreadable: every group starts open.
  }
  const rows = new Map<string, { it: Row; kind: string; b: HTMLButtonElement; count: HTMLElement }>(),
    heads = new Map<string, { head: HTMLButtonElement; group: HTMLElement }>();
  root.append(none.root);
  /** A row at the end of its group (a new group goes last). */
  function addRow(it: Row) {
    let g = heads.get(it.group);
    if (!g) {
      const head = button({ variant: "bare", cmd: "tree.fold", args: it.group, attrs: { class: HEAD, role: "treeitem", "aria-level": "1", tabindex: "-1" } }, h("span", null, it.group), glyph("chevron", "transition-transform duration-150 group-aria-[expanded=false]/head:-rotate-90"));
      const group = h("div", { class: GROUP, role: "group", "aria-label": it.group });
      g = { head, group };
      heads.set(it.group, g);
      box.append(head, group);
    }
    const kind = kindOf(it.id),
      count = h("b", { class: COUNT, data: { hook: "open-notes" } }),
      b = button(
        { variant: "bare", cmd: "item.choose", args: it.id, attrs: { class: ITEM, role: "treeitem", "aria-level": "2", "aria-selected": "false", tabindex: "-1", data: { hook: "tree-item", item: it.id, kind: kind || undefined }, title: it.name + " · " + it.sub } },
        h("i", { data: { hook: "item-picture" }, class: PICTURE, "aria-hidden": "true" }, icon(ICONS[kind] ?? "user")),
        h("span", { class: NAME }, h("span", { class: "max-w-full shrink-0 truncate group-data-[view=grid]/tree:[overflow-wrap:anywhere] " + WHOLE }, it.name), h("em", { class: "truncate text-xs font-normal text-dim not-italic group-data-[view=grid]/tree:line-clamp-2 " + WHOLE }, it.sub)),
        count,
      );
    g.group.append(b);
    rows.set(it.id, { it, kind, b, count });
    picture(it.id, pictureOf(it.id));
  }
  function picture(id: string, url?: string) {
    if (url) rows.get(id)?.b.querySelector(".st-pic")!.replaceChildren(h("img", { class: "size-full object-cover", src: url, alt: "" }));
  }
  for (const it of items) addRow(it);
  /** The grid or the list, where the tree has the browser to itself; else plain rows. */
  let asList = localStorage.getItem(VIEW) === "list",
    whole = false;
  function drawView() {
    root.dataset.view = !whole ? "rows" : asList ? "list" : "grid";
    look.hidden = !whole;
    look.title = asList ? t("See as a grid of pictures") : t("See as a list");
    setIcon(look, asList ? "grid" : "list", look.title);
  }
  drawView();
  // Studio v2 L1: the tree's buttons as commands.
  commands.add(
    {
      id: "tree.view",
      title: t("Characters: switch between the grid of pictures and the list"),
      group: t("Items"),
      run() {
        asList = !asList;
        localStorage.setItem(VIEW, asList ? "list" : "grid");
        drawView();
      },
    },
    { id: "tree.clearFind", title: t("Clear the item search"), group: t("Items"), enabled: () => !!find.value, run: () => ((find.value = ""), draw(), find.focus()) },
    { id: "item.choose", title: t("Choose an item"), group: t("Items"), run: (id) => typeof id === "string" && rows.has(id) && choose(id) },
    {
      id: "tree.fold",
      title: t("Open or close a group"),
      group: t("Items"),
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
  // Another item came on stage (Ctrl+K, a link, a note, not only a press here): its row is to be brought into view, now or
  // when the list shows it next. The user's own scrolling is left alone.
  let onStage = "",
    toShow = false;
  function bring() {
    const b = rows.get(onStage)?.b;
    if (!toShow || !b?.checkVisibility()) return;
    toShow = false;
    b.scrollIntoView({ block: "nearest" });
  }
  new ResizeObserver(bring).observe(root);
  const groupOf = (n: HTMLElement) => [...heads].find(([, g]) => g.head === n || g.group.contains(n));
  // The grid's ↓ and ↑: the card below or above, else the head of the next group or of its own. From a head, ↑ goes to
  // the first card of the last row above it.
  const isHead = (n?: HTMLElement) => n?.getAttribute("aria-level") === "1";
  function below(list: HTMLElement[], i: number) {
    if (isHead(list[i])) return list[i + 1];
    let end = i;
    while (list[end + 1] && !isHead(list[end + 1])) end++;
    let start = i;
    while (!isHead(list[start - 1]) && start > 0) start--;
    const lastRow = end - ((end - start) % COLS);
    return i >= lastRow ? list[end + 1] : list[Math.min(i + COLS, end)];
  }
  function above(list: HTMLElement[], i: number) {
    const from = isHead(list[i]) ? i - 1 : i;
    if (isHead(list[from]) || from < 0) return list[from];
    let start = from;
    while (!isHead(list[start - 1]) && start > 0) start--;
    if (from !== i) return list[from - ((from - start) % COLS)];
    return list[i - COLS >= start ? i - COLS : start - 1];
  }
  let typed = "",
    typedAt = 0;
  box.addEventListener("keydown", (e) => {
    const at = e.target as HTMLElement;
    if (!at.matches('[role="treeitem"]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const list = visible(),
      i = list.indexOf(at),
      g = groupOf(at),
      head = !!g && g[1].head === at,
      grid = root.dataset.view === "grid";
    let to: HTMLElement | null | undefined;
    if (e.key === "ArrowDown") to = grid ? below(list, i) : list[i + 1];
    else if (e.key === "ArrowUp") to = grid ? above(list, i) : list[i - 1];
    else if (e.key === "Home") to = list[0];
    else if (e.key === "End") to = list.at(-1);
    else if (e.key === "ArrowRight") {
      if (head && g && folded.includes(g[0])) fold(g[0], false);
      else if (head || grid) to = list[i + 1];
      else return;
    } else if (e.key === "ArrowLeft") {
      if (head && g && !folded.includes(g[0])) fold(g[0], true);
      else if (!head && grid) to = list[i - 1];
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
    const want = find.value.trim(),
      wanted = finds(want),
      groups = new Set<string>();
    for (const { it, kind, b } of rows.values()) {
      const hit = (!only || only.includes(kind)) && wanted(written(it.name + " " + it.sub));
      if (hit) groups.add(it.group);
      b.hidden = !hit || (!want && folded.includes(it.group));
    }
    for (const [g, { head }] of heads) {
      head.hidden = !groups.has(g);
      head.setAttribute("aria-expanded", String(!!want || !folded.includes(g)));
    }
    none.show(want, groups.size);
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
    /** An item's picture for the grid and the list (apps/studio/characters/pictures.ts). */
    picture,
    /** List only the rows of these kinds (a workspace's), or every row with null; `alone`: no other list under it. */
    only(kinds: readonly string[] | null, alone = false) {
      only = kinds;
      whole = alone;
      drawView();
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
      if (id !== onStage) {
        onStage = id;
        toShow = true;
        // Chosen elsewhere while the words in the box leave it out: they were for another item.
        const r = rows.get(id);
        if (find.value && r?.b.hidden && (!only || only.includes(r.kind))) (find.value = ""), draw();
      }
      bring();
      // Away and back between two frames, the list has the size it had: no change to hear of.
      if (toShow) requestAnimationFrame(bring);
    },
    counts(open: (id: string) => number) {
      for (const [id, { count }] of rows) {
        const n = open(id);
        count.textContent = n ? String(n) : "";
        count.title = n ? t("{n} open notes", { n }) : "";
      }
    },
  };
}
