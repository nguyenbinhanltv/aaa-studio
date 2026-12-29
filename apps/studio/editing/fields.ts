import type { End, Point } from "../../../packages/animation/edit";
import { t } from "../lang";
import { button, WRAP } from "../ui/button";
import { fire } from "../ui/commands";
import { h } from "../ui/dom";
import { input, pressed } from "../ui/field";
import { select } from "../ui/select";
import type { Action } from "./actions";

export const limbs: Record<End, string> = {
  leftFoot: t("Left foot"), rightFoot: t("Right foot"),
  leftHand: t("Left hand"), rightHand: t("Right hand"),
};

export const send = (action: Action) => void fire("edit.change", action);
export const row = (...children: (HTMLElement | null | false)[]) => h("div", { class: "flex flex-wrap items-stretch gap-1.5 [&>button]:w-auto [&>button]:min-h-7 [&>button]:flex-auto " + WRAP }, children);
export const note = (s: string) => h("p", { class: "m-0 text-xs leading-relaxed text-dim" }, s);
export const heading = (s: string) => h("h4", { class: "m-0 pt-1 text-xs font-semibold text-fg" }, s);
export function cmd(label: string, op: string, args: Omit<Action, "op"> = {}, on?: boolean, disabled?: boolean) {
  const b = button({ size: "sm", variant: "outline", cmd: "edit.change", args: { op, ...args }, disabled,
    attrs: { data: { edit: op, option: typeof args.value === "string" ? args.value : undefined }, class: "min-w-0", "aria-label": label } }, label);
  if (on !== undefined) pressed(b, on);
  return b;
}

export function choice(label: string, value: string, options: (string | [string, string])[], change: (v: string) => Action) {
  const field = select({ size: "sm", label, value, options: options.map((x) => typeof x === "string" ? { value: x, label: x } : { value: x[0], label: x[1] }),
    onChange: (v) => send(change(v)), look: "w-full min-w-0" });
  return h("label", { class: "grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] items-center gap-1 text-xs text-dim" }, label, field.root);
}

function box(label: string, value: number, change: (v: number) => Action, step: number) {
  const field = input({ type: "number", value: +value.toFixed(4), step, class: "w-full min-w-0 text-xs tabular-nums", inputmode: "decimal", "aria-label": label });
  field.addEventListener("change", () => {
    if (!Number.isFinite(field.valueAsNumber)) field.value = String(+value.toFixed(4));
    else send(change(field.valueAsNumber));
  });
  return field;
}

export function number(label: string, value: number, change: (v: number) => Action, step = 1) {
  return h("label", { class: "grid min-w-0 flex-1 gap-1 text-xs text-dim" }, label, box(label, value, change, step));
}
export const pair = (...children: HTMLElement[]) => h("div", { class: "grid min-w-0 grid-cols-2 items-end gap-2" }, children);
export function triple(label: string, value: Point, change: (v: Point) => Action, step = 0.01) {
  return h("div", { class: "flex min-w-0 flex-col gap-1 text-xs text-dim" }, label,
    h("div", { class: "grid min-w-0 grid-cols-3 gap-1" }, value.map((v, i) =>
      box(label + " " + "XYZ"[i], v, (x) => change(value.map((a, j) => i === j ? x : a) as Point), step))));
}
