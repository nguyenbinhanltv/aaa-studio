// Studio v2 L3a: Select in the look of shadcn/ui's trigger (MIT, LICENSES/shadcn-ui.txt), on a native <select>:
// the keyboard, the popup list and assistive technology behave as the browser's own. Sizes sm (h-8) and default (h-9).
import { h } from "./dom";
import { glyph } from "./bits";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function select(o: {
  options: (SelectOption | { group: string; options: SelectOption[] })[];
  value?: string;
  size?: "sm" | "default";
  label?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}) {
  const opt = (x: SelectOption) => h("option", { value: x.value, disabled: x.disabled }, x.label);
  const el = h(
    "select",
    { class: "ui-select-el", "aria-label": o.label, disabled: o.disabled, on: { change: () => o.onChange?.(el.value) } },
    o.options.map((x) => ("group" in x ? h("optgroup", { label: x.group }, x.options.map(opt)) : opt(x))),
  );
  if (o.value !== undefined) el.value = o.value;
  const root = h("div", { class: "ui-select", data: { size: o.size ?? "default" } }, el, glyph("chevron", "ui-select-chevron"));
  return { root, select: el };
}
