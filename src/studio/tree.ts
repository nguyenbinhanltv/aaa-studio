// The studio's item tree: groups that fold (remembered), a find box, and how
// many notes each item still has open.
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
export interface Row {
  id: string;
  group: string;
  name: string;
  sub: string;
}
const KEY = "vesper_studio_tree_v1";

/** Lower case, no Vietnamese marks: "vo" finds "Vỏ". */
const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

export function itemTree(items: Row[], choose: (id: string) => void) {
  const root = h("nav", { class: "st-tree" }),
    find = h("input", { class: "st-find" }),
    none = h("p", { class: "st-none" }, "Không có mục nào khớp.");
  root.setAttribute("aria-label", "Nhân vật, boss và vũ khí");
  find.type = "text";
  find.placeholder = "Tìm mục…";
  find.setAttribute("aria-label", "Tìm mục");
  root.append(find);
  let folded: string[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) folded = saved.filter((x) => typeof x === "string");
  } catch {
    // Unreadable: every group starts open.
  }
  const rows = new Map<string, { it: Row; b: HTMLButtonElement; count: HTMLElement }>(),
    heads = new Map<string, HTMLButtonElement>();
  none.hidden = true;
  root.append(none);
  /** A row at the end of its group (a new group goes last, before the "no match" line). */
  function addRow(it: Row) {
    if (!heads.has(it.group)) {
      const head = button({ variant: "bare", cmd: "tree.fold", args: it.group, attrs: { class: "st-group" } }, it.group);
      heads.set(it.group, head);
      none.before(head);
    }
    const count = h("b", { class: "st-count" }),
      b = button(
        { variant: "bare", cmd: "item.choose", args: it.id, attrs: { class: "st-item", data: { item: it.id }, title: it.name + " · " + it.sub } },
        h("span", null, it.name, h("em", null, it.sub)),
        count,
      );
    const last = [...rows.values()].filter((r) => r.it.group === it.group).at(-1);
    (last ? last.b : heads.get(it.group)!).after(b);
    rows.set(it.id, { it, b, count });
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
        folded = folded.includes(g) ? folded.filter((x) => x !== g) : [...folded, g];
        localStorage.setItem(KEY, JSON.stringify(folded));
        draw();
      },
    },
  );

  function draw() {
    const want = plain(find.value.trim()),
      groups = new Set<string>();
    for (const { it, b } of rows.values()) {
      const hit = plain(it.name + " " + it.sub).includes(want);
      if (hit) groups.add(it.group);
      b.hidden = want ? !hit : folded.includes(it.group);
    }
    for (const [g, h] of heads) {
      h.hidden = !!want && !groups.has(g);
      h.setAttribute("aria-expanded", String(!!want || !folded.includes(g)));
    }
    none.hidden = groups.size > 0;
  }
  find.oninput = draw;
  find.onkeydown = (e) => {
    e.stopPropagation();
    // Enter takes the first match.
    if (e.code !== "Enter" || !find.value.trim()) return;
    const first = [...rows.values()].find((r) => !r.b.hidden);
    if (first) choose(first.it.id);
  };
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
        heads.get(r.it.group)?.remove();
        heads.delete(r.it.group);
      }
      draw();
    },
    select(id: string) {
      for (const [k, { b }] of rows) {
        b.classList.toggle("on", k === id);
        if (k === id) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      }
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
