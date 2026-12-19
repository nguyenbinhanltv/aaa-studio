// The studio's item tree: groups that fold (remembered), a find box, and how
// many notes each item still has open.
import { bind, commands } from "./ui/commands";
export interface Row {
  id: string;
  group: string;
  name: string;
  sub: string;
}
const KEY = "vesper_studio_tree_v1";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
/** Lower case, no Vietnamese marks: "vo" finds "Vỏ". */
const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

export function itemTree(items: Row[], choose: (id: string) => void) {
  const root = el("nav", "st-tree"),
    find = el("input", "st-find"),
    none = el("p", "st-none", "Không có mục nào khớp.");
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
  for (const it of items) {
    if (!heads.has(it.group)) {
      const h = bind(el("button", "st-group", it.group), "tree.fold", it.group);
      heads.set(it.group, h);
      root.append(h);
    }
    const b = el("button", "st-item"),
      words = el("span", "", it.name),
      count = el("b", "st-count");
    words.append(el("em", "", it.sub));
    b.append(words, count);
    b.dataset.item = it.id;
    b.title = it.name + " · " + it.sub;
    bind(b, "item.choose", it.id);
    rows.set(it.id, { it, b, count });
    root.append(b);
  }
  none.hidden = true;
  root.append(none);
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
