// The window of "Give to another character": who can take the motion on the bar. A press shows it there (../mount/passing.ts);
// nothing is kept until the user presses Keep.
import { t } from "../lang";
import { emptyState } from "../ui/bits";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";

const ROW = "flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 bg-transparent px-1.5 py-1.5 text-left font-sans text-sm text-fg hover:bg-hover";

export function takers(o: {
  /** The name of the motion. */
  motion: string;
  who: readonly { id: string; name: string; sub: string }[];
  pick(id: string): void;
}) {
  const list = o.who.map(({ id, name, sub }) =>
    button({ variant: "bare", onClick: () => (d.close(), o.pick(id)), attrs: { class: ROW, data: { taker: id } } }, h("span", { class: "min-w-0 [overflow-wrap:anywhere]" }, name), h("span", { class: "flex-none text-xs text-dim" }, sub)),
  );
  const d = dialog({
    title: t("Give {motion} to another character", { motion: o.motion }),
    description: t("Choose who tries it. Nothing is kept until you press Keep there."),
    name: "takers",
    body: [
      h("div", { class: "-mx-2 flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto px-2", data: { hook: "takers" } }, ...list),
      emptyState({ compact: true, hidden: !!list.length, hook: "takers-none", say: t("There is nobody else who can take it. A character finished in the Character workshop can, and so can a VRM saved in Assets.") }),
    ],
  });
  d.open();
  list[0]?.focus();
  return d;
}
