// The bar of who plays a set of moves, in the place of the transport: what is played, the keys, the blows that landed, and the way
// out. A narrow window has no room for the keys (as in ../../arenas/practice.ts); they stand in the hint of the name too.
import { t } from "../../lang";
import { button } from "../../ui/button";
import { h } from "../../ui/dom";
import { icon } from "../../ui/icons";
import type { TakeKey } from "../../mount/take";

export function takeBar(name: string, keys: readonly TakeKey[]) {
  const count = document.createTextNode(""),
    note = h("p", { class: "m-0 flex min-w-0 items-center gap-1.5 text-xs text-fg [&[hidden]]:hidden", role: "status", data: { hook: "take-note" }, hidden: true }, icon("alert"), h("span", { class: "min-w-0" }, t("The mouse is not caught here: turn with the arrow keys"))),
    root = h(
      "div",
      { class: "st-hands mx-auto flex max-w-full min-w-0 items-center gap-3", role: "toolbar", "aria-label": t("Take control"), data: { hook: "take-bar" } },
      h("strong", { class: "max-w-48 flex-none truncate", title: keys.map(([key, does]) => `${key}: ${does}`).join(" · ") }, name),
      note,
      h("p", { class: "m-0 line-clamp-2 min-w-0 text-xs text-dim @max-[940px]/transport:hidden", data: { hook: "take-keys" } }, ...keys.flatMap(([key, does]) => [" ", h("span", { class: "mr-2 whitespace-nowrap" }, h("kbd", null, key), " " + does)])),
      h("span", { class: "flex-none text-sm font-semibold tabular-nums", data: { hook: "take-hits" } }, count),
      button({ variant: "outline", size: "sm", cmd: "control.leave", attrs: { title: t("Give the keyboard, mouse and camera back to the Studio (Esc)") } }, t("Leave control "), h("kbd", null, "Esc")),
    );
  const hits = (n: number) => void (count.data = t("Hits {n}", { n }));
  hits(0);
  return { root, hits, caught: (on: boolean) => void (note.hidden = on) };
}
