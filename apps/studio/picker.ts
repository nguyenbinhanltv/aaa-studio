// Studio v3 W4: the browser's one-row item picker, the "picker" part of a workspace's contract (apps/studio/workspaces.ts).
// Hoạt ảnh shows it above its clip list in place of the full item tree: a labelled Select (apps/studio/ui/select.ts)
// of the items of the workspace's kinds, grouped as the tree groups them (Nhân vật, Boss, Cutscene, Model từ máy).
// Choosing runs the tree's own command, item.choose, so a pick is the same as a click on a row (load cover, history).
// An item of another kind that is on stage anyway (a link, the palette, a weapon chosen in Nhân vật) shows under
// "Đang mở", so the picker always names what is on stage.
import { t } from "./lang";
import { h } from "./ui/dom";
import { commands } from "./ui/commands";
import { selectField } from "./ui/field";
import { effect, type Read } from "./ui/store";
import type { Row } from "./tree";

export function itemPicker(o: {
  /** Every stage item, as the tree has them (local models come and go). */
  rows: () => readonly Row[];
  /** A row's kind (apps/studio/workspaces.ts kindOf). */
  kind: (id: string) => string;
  /** The kinds listed now: the workspace's (a signal read, so the list follows the workspace). */
  kinds: () => readonly string[];
  /** The item on stage. */
  now: Read<string>;
}) {
  const f = selectField({
    label: t("Character"),
    hook: "picker", class: "ui-numfield st-picker m-0 flex-none overflow-visible border-0 border-b border-solid border-line px-2 py-1.5 [&>.ui-label]:flex-none [&>.ui-label]:text-dim",
    options: [],
    onChange: (id) => void commands.run("item.choose", id),
  });
  f.select.setAttribute("aria-label", t("Character on stage"));
  // The row is narrow: an option says the name, and its subtitle too only where two share a name;
  // the full name and subtitle are the option's tooltip and the select's, for the one on stage.
  const label = (r: Row, all: readonly Row[]) => (r.sub && all.some((x) => x !== r && x.name === r.name) ? `${r.name} · ${r.sub}` : r.name);
  effect(() => {
    const kinds = o.kinds(),
      now = o.now(),
      rows = o.rows(),
      groups = new Map<string, Row[]>();
    for (const r of rows) {
      if (!kinds.includes(o.kind(r.id))) continue;
      const g = groups.get(r.group);
      if (g) g.push(r);
      else groups.set(r.group, [r]);
    }
    const shown = [...groups.values()].some((g) => g.some((r) => r.id === now));
    const outside = shown ? undefined : rows.find((r) => r.id === now);
    const parts = [...(outside ? [[t("On stage now"), [outside]] as const] : []), ...groups];
    f.select.replaceChildren(...parts.map(([g, list]) => h("optgroup", { label: g }, list.map((r) => h("option", { value: r.id, title: r.sub ? `${r.name} · ${r.sub}` : r.name }, label(r, rows))))));
    f.select.value = now;
    f.select.title = f.select.selectedOptions[0]?.title ?? t("Choose a character, a boss or a cutscene: the clip list follows");
    f.root.dataset.item = now;
    f.root.dataset.count = String(f.select.options.length);
  });
  return f.root;
}
