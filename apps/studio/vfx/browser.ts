// The takes of the item on stage in Kỹ năng VFX's Danh mục (UX10): one row per whole move, with its other versions as
// chips and its parts folded under it, then the other groups (chains, single motions) with their counts. The project
// names the takes (its effects capability, `takes`); how they belong together is read from their words:
//   a version  a whole move whose name is another one's and more ("Hồng Nguyệt" and "Hồng Nguyệt · V02")
//   a part     a take of the group named after a whole move ("… · Tử Đoạn": D01, D02, …)
// These rows select the very same take as the animation workspace, including the chapter's offset into the full score.
import { t } from "../lang";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { commands } from "../ui/commands";
import { noMatch, searchField } from "../ui/field";
import { finds, written } from "../ui/find";
import { measure } from "../ui/table";
import type { EffectsCapability } from "../../../packages/project-api/effects";
import { glyph } from "../ui/bits";
import type { Clip } from "../timeline";


/** One item whose takes the list shows (the project's effects capability, `takes`). */
export type Takes = NonNullable<EffectsCapability["takes"]>[number];

const TAKE =
  "vx-take flex min-h-7 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-solid border-transparent bg-transparent px-2 py-1 text-left font-sans text-sm font-normal text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus aria-[current]:border-edge aria-[current]:bg-tint aria-[current]:font-semibold aria-[current]:text-accent";
const VERSION =
  "vx-take inline-flex h-6 min-h-6 w-auto cursor-pointer items-center rounded-pill border border-solid border-line bg-transparent px-2 py-0 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-[current]:border-edge aria-[current]:bg-tint aria-[current]:font-semibold aria-[current]:text-accent";
const PARTS =
  "inline-flex h-7 min-h-7 w-auto flex-none cursor-pointer items-center gap-0.5 rounded-pill border-0 bg-transparent px-1 py-0 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus [&>svg]:size-3.5 [&>svg]:transition-transform aria-expanded:[&>svg]:rotate-180";

/** A row's words: its name without the length the clip's own name carries ("Iai katana (9.9 s)"): the row has it. */
const nameOf = (c: Clip) => (c.label ?? c.name).replace(/\s*\([\d.,]+ s\)$/, "");
const last = (group: string) => group.split(" · ").at(-1)!;
/** What the list calls each take it has shown, by source id: the Kỹ năng tab names a preset's move by it. */
export const takeNames = new Map<string, string>();

interface Move {
  clip: Clip;
  versions: Clip[];
  parts: Clip[];
}
/** The whole moves with their versions and parts, and what is left, in groups, each in the order it came. */
function sort(takes: Clip[], whole: (name: string) => boolean) {
  const moves: Move[] = [],
    groups = new Map<string, Clip[]>();
  for (const clip of takes.filter((c) => whole(c.name))) {
    const base = moves.find((m) => nameOf(clip).startsWith(nameOf(m.clip) + " · "));
    if (base) base.versions.push(clip);
    else moves.push({ clip, versions: [], parts: [] });
  }
  for (const clip of takes.filter((c) => !whole(c.name))) {
    const title = last(clip.group ?? t("Parts")),
      move = moves.find((m) => nameOf(m.clip) === title);
    if (move) move.parts.push(clip);
    else if (groups.has(title)) groups.get(title)!.push(clip);
    else groups.set(title, [clip]);
  }
  return { moves, groups };
}

export function takeBrowser() {
  const find = searchField({ label: t("Find a move"), onInput: () => filter(), results: () => [...rows.values()] });
  const list = h("div", { data: { hook: "takes" }, class: "vx-takes flex flex-col gap-3" });
  const empty = noMatch({ hook: "move-none", cmd: "vfx.clearFind", say: (text) => t("No move matches “{text}”.", { text }) });
  const root = h("div", { data: { hook: "takes-panel" }, class: "vx-swords flex flex-col gap-3", hidden: true }, find, list, empty.root);
  const rows = new Map<string, HTMLButtonElement>();
  /** Each move's folded parts: its box, its button, and whether the user has it open. */
  const folds = new Map<string, { box: HTMLElement; button: HTMLButtonElement; open: boolean }>();
  let selected: HTMLButtonElement | undefined;
  // Another move came on the bar (Ctrl+K, a link, Hoạt ảnh, not only a click on its row): its row is to be brought into
  // view, now or when the list shows it next. The user's own scrolling is left alone.
  let marked: string | undefined,
    toShow = false;
  const bring = () => {
    if (!toShow || !selected?.checkVisibility()) return;
    toShow = false;
    selected.scrollIntoView({ block: "nearest" });
  };
  new ResizeObserver(bring).observe(root);
  /** The item the search box names. */
  let named = "";
  const show = (id: string, on: boolean) => {
    const f = folds.get(id);
    if (!f) return;
    if (f.box.hidden === on) f.box.hidden = !on;
    f.button.setAttribute("aria-expanded", String(on));
  };
  commands.add({ id: "vfx.clearFind", title: t("Clear the move search"), group: t("Effect sources"), enabled: () => !!find.value, run: () => ((find.value = ""), filter(), find.focus()) });
  commands.add({
    id: "vfx.parts",
    title: t("Open or close the parts of a move"),
    group: t("Effect sources"),
    enabled: () => folds.size > 0,
    why: () => t("this item has no move in parts"),
    run(id) {
      const f = folds.get(String(id));
      if (!f) return false;
      f.open = f.box.hidden;
      show(String(id), f.open);
      return true;
    },
  });

  function filter() {
    const query = find.value.trim(),
      wanted = finds(query);
    const hit = (b: HTMLElement) => wanted(written(b.title));
    for (const group of list.querySelectorAll<HTMLElement>("[data-group]")) {
      for (const b of group.querySelectorAll<HTMLElement>(":scope > .vx-list > .vx-take")) b.hidden = !hit(b);
      for (const move of group.querySelectorAll<HTMLElement>("[data-move]")) {
        const parts = [...move.querySelectorAll<HTMLElement>(".vx-parts > .vx-take")],
          own = [...move.querySelectorAll<HTMLElement>(".vx-take")].filter((b) => !parts.includes(b)).some(hit),
          some = !!query && parts.some(hit);
        // The move's own name keeps all its parts; a part's name opens the move on the parts that match.
        for (const b of parts) b.hidden = !!query && !own && !hit(b);
        move.hidden = !own && !some;
        show(move.dataset.move!, some && !own ? true : !!folds.get(move.dataset.move!)?.open);
      }
      group.hidden = ![...group.querySelectorAll<HTMLElement>(".vx-list > *")].some((x) => !x.hidden);
    }
    empty.show(query, list.querySelectorAll("[data-group]:not([hidden])").length);
  }

  function row(avatar: Takes, c: Clip, look = TAKE, words?: string) {
    const id = "clip:" + avatar.item + ":" + c.name;
    const title = [c.group, c.label, c.name].join(" · ");
    // A name that carries its meaning, "Hồng Nguyệt (Crimson Moon)", shows it on a second line.
    const [, name, meaning] = /^(.+?) \(([^()]+)\)$/.exec(nameOf(c)) ?? [, nameOf(c)];
    const b = button(
      { variant: "bare", cmd: "vfx.pick", args: id, label: words ? `${words}: ${nameOf(c)}, ${measure(c.dur, 1, "s")}` : undefined, attrs: { class: look, data: { hook: "take", src: id }, title } },
      words ?? h("span", { class: "flex min-w-0 flex-col" }, h("span", { class: "truncate" }, name), meaning && h("small", { class: "truncate text-xs font-normal text-dim" }, meaning)),
      ...(words ? [] : [h("small", { class: "flex-none text-xs font-normal text-dim tabular-nums" }, measure(c.dur, 1, "s"))]),
    );
    rows.set(id, b);
    takeNames.set(id, nameOf(c));
    return b;
  }
  function moveRow(avatar: Takes, m: Move) {
    const id = m.clip.name;
    const box = h("div", { data: { hook: "move-parts" }, class: "vx-parts ml-3 flex flex-col border-0 border-l border-solid border-line pl-1", hidden: true, role: "group", "aria-label": t("Parts of {clip}", { clip: nameOf(m.clip) }) }, m.parts.map((c) => row(avatar, c)));
    const more = m.parts.length
      ? button({ variant: "bare", cmd: "vfx.parts", args: id, label: t("{clip}: {n} parts", { clip: nameOf(m.clip), n: m.parts.length }), attrs: { class: PARTS, "aria-expanded": "false", title: t("Open or close the parts") } }, t("{n} parts", { n: m.parts.length }), glyph("chevron"))
      : null;
    if (more) folds.set(id, { box, button: more, open: false });
    return h(
      "div",
      { class: "flex flex-col", data: { move: id } },
      h("div", { class: "flex items-center gap-1" }, row(avatar, m.clip), more),
      m.versions.length
        ? h("div", { data: { hook: "move-versions" }, class: "vx-versions flex flex-wrap items-center gap-1 pb-1 pl-2", role: "group", "aria-label": t("Other versions of {clip}", { clip: nameOf(m.clip) }) }, m.versions.map((c, i) => row(avatar, c, VERSION, t("Version {i}", { i: i + 2 }))))
        : null,
      m.parts.length ? box : null,
    );
  }
  const group = (title: string, count: number, open: boolean, children: HTMLElement[]) =>
    h(
      "details",
      { open, data: { group: title }, class: "border-0 pt-0" },
      h("summary", { class: "text-xs font-semibold text-dim" }, title, h("span", { class: "mr-auto font-normal tabular-nums" }, String(count))),
      h("div", { class: "vx-list flex flex-col gap-0.5" }, children),
    );

  return {
    root,
    populate(avatar: Takes | undefined, takes: Clip[]) {
      if (!avatar) takes = [];
      else if (named !== avatar.item) {
        named = avatar.item;
        find.placeholder = t("Find a move of {name}…", { name: avatar.name });
        find.setAttribute("aria-label", t("Find a move of {name}", { name: avatar.name }));
      }
      rows.clear();
      folds.clear();
      selected = undefined;
      list.replaceChildren();
      root.hidden = !takes.length;
      find.value = "";
      if (!avatar || !takes.length) return;
      const { moves, groups } = sort(takes, (name) => avatar.complete(name));
      if (moves.length) list.append(group(t("Moves"), moves.length, true, moves.map((m) => moveRow(avatar, m))));
      for (const [title, clips] of groups) list.append(group(title, clips.length, true, clips.map((c) => row(avatar, c))));
      filter();
    },
    mark(id?: string) {
      toShow ||= id !== marked;
      marked = id;
      const b = id ? rows.get(id) : undefined;
      if (b === selected) return;
      selected?.removeAttribute("aria-current");
      selected = b;
      if (!b) return;
      b.setAttribute("aria-current", "true");
      // Chosen elsewhere while the words in the box leave it out: they were for another move.
      if (find.value && b.closest("[hidden]")) (find.value = ""), filter();
      // A part chosen elsewhere (a link, Hoạt ảnh, the search) shows under its move.
      const move = b.closest(".vx-parts")?.closest<HTMLElement>("[data-move]")?.dataset.move;
      if (move) {
        folds.get(move)!.open = true;
        show(move, true);
      }
      b.closest("details")!.open = true;
      bring();
      // Away and back between two frames, the list has the size it had: no change to hear of (tree.ts does the same).
      if (toShow) requestAnimationFrame(bring);
    },
  };
}
