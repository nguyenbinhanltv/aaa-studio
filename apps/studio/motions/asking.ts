// The window that asks where a motion from a file comes from, when it is kept: who made it, the page it was on and its licence
// (docs/planning/motion-library.md, "Where it may go"). To leave them empty is an answer. What the file says itself stays.
import type { Notes } from "../../../packages/animation/file";
import { t } from "../lang";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { field, input } from "../ui/field";

export type Credit = Pick<Notes["rights"], "author" | "source" | "licence">;
const ASKED: readonly [keyof Credit, label: string][] = [
  ["author", t("Made by")],
  ["source", t("Source")],
  ["licence", t("Licence")],
];

export function askCredit(o: { motion: string; now: Credit; own?: Partial<Credit>; keep(said: Credit): void }) {
  const rows = ASKED.map(([key, label]) => {
    const set = o.own?.[key],
      control = input({ value: set || o.now[key], maxLength: 300, disabled: !!set, data: { credit: key } });
    return { key, control, root: field({ label, control }).root };
  });
  const keep = () => {
    d.close();
    o.keep(Object.fromEntries(rows.map(({ key, control }) => [key, control.value.trim()])) as unknown as Credit);
  };
  const body = h(
    "div",
    { class: "flex flex-col gap-3", on: { keydown: (e: KeyboardEvent) => e.key === "Enter" && !e.isComposing && e.target instanceof HTMLInputElement && (e.preventDefault(), keep()) } },
    rows.map((r) => r.root),
  );
  const d = dialog({
    title: t("Where does {motion} come from?", { motion: o.motion }),
    description: t("It is written beside the motion in this project. Leave empty what you do not know. The motion stays in this project only."),
    name: "motion-credit",
    body,
    footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), button({ onClick: keep, attrs: { data: { hook: "credit-keep" } } }, t("Keep"))],
  });
  d.open();
  return d;
}
