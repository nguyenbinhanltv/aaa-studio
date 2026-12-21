// Studio v2 L3a: Switch, Checkbox, Toggle and Toggle Group in the look of shadcn/ui, with the roles and keys of
// the Radix primitives they copy (both MIT, LICENSES/shadcn-ui.txt). All are native buttons, so Space presses them.
//   switchControl  role=switch, aria-checked; Enter and Space flip it
//   checkbox       role=checkbox, aria-checked true | false | mixed; Space flips it, Enter does not (WAI-ARIA)
//   toggle         aria-pressed
//   toggleGroup    role=group; one Tab stop (roving tabindex), arrows, Home and End move between items;
//                  "single" items are role=radio with aria-checked, "multiple" items use aria-pressed
import { h, type Props } from "./dom";
import { glyph } from "./bits";

type Size = "sm" | "default" | "lg";

export function switchControl(o: { label?: string; checked?: boolean; disabled?: boolean; onChange?: (on: boolean) => void; attrs?: Props }) {
  const el = h("button", { ...o.attrs, type: "button", role: "switch", class: "ui-switch", "aria-label": o.label, disabled: o.disabled }, h("span", { class: "ui-switch-thumb" }));
  const set = (on: boolean) => {
    el.setAttribute("aria-checked", String(on));
    el.dataset.state = on ? "checked" : "unchecked";
  };
  el.addEventListener("click", () => {
    const on = el.getAttribute("aria-checked") !== "true";
    set(on);
    o.onChange?.(on);
  });
  set(!!o.checked);
  return { root: el, set, checked: () => el.getAttribute("aria-checked") === "true" };
}

export function checkbox(o: { label?: string; checked?: boolean | "mixed"; disabled?: boolean; onChange?: (on: boolean) => void; attrs?: Props }) {
  const mark = h("span", { class: "ui-checkbox-mark" });
  const el = h("button", { ...o.attrs, type: "button", role: "checkbox", class: "ui-checkbox", "aria-label": o.label, disabled: o.disabled }, mark);
  const set = (v: boolean | "mixed") => {
    el.setAttribute("aria-checked", String(v));
    el.dataset.state = v === "mixed" ? "indeterminate" : v ? "checked" : "unchecked";
    mark.replaceChildren(...(v ? [glyph(v === "mixed" ? "minus" : "check")] : []));
  };
  el.addEventListener("keydown", (e) => e.key === "Enter" && e.preventDefault());
  el.addEventListener("click", () => {
    const on = el.getAttribute("aria-checked") !== "true";
    set(on);
    o.onChange?.(on);
  });
  set(o.checked ?? false);
  return { root: el, set, checked: () => el.getAttribute("aria-checked") };
}

export function toggle(o: { label?: string; pressed?: boolean; variant?: "default" | "outline"; size?: Size; disabled?: boolean; onChange?: (on: boolean) => void; attrs?: Props }, ...children: (Node | string)[]) {
  const el = h("button", { ...o.attrs, type: "button", class: "ui-toggle", "aria-label": o.label, disabled: o.disabled, data: { variant: o.variant ?? "default", size: o.size ?? "default" } }, ...children);
  const set = (on: boolean) => {
    el.setAttribute("aria-pressed", String(on));
    el.dataset.state = on ? "on" : "off";
  };
  el.addEventListener("click", () => {
    const on = el.getAttribute("aria-pressed") !== "true";
    set(on);
    o.onChange?.(on);
  });
  set(!!o.pressed);
  return { root: el, set };
}

export function toggleGroup(o: {
  label: string;
  type: "single" | "multiple";
  items: { value: string; label: string; content?: Node | string; disabled?: boolean }[];
  value?: string[];
  variant?: "default" | "outline";
  size?: Size;
  onChange?: (value: string[]) => void;
}) {
  let value = new Set(o.value ?? []);
  const single = o.type === "single";
  const items = o.items.map((it) =>
    h(
      "button",
      {
        type: "button",
        class: "ui-toggle ui-toggle-item",
        role: single ? "radio" : undefined,
        "aria-label": it.content ? it.label : undefined,
        disabled: it.disabled,
        data: { value: it.value, variant: o.variant ?? "default", size: o.size ?? "default" },
        on: {
          click: () => {
            if (single) value = value.has(it.value) ? new Set() : new Set([it.value]);
            else value.has(it.value) ? value.delete(it.value) : value.add(it.value);
            paint();
            focusOn(items.findIndex((b) => b.dataset.value === it.value));
            o.onChange?.([...value]);
          },
        },
      },
      it.content ?? it.label,
    ),
  );
  const root = h("div", { class: "ui-toggle-group", role: single ? "radiogroup" : "group", "aria-label": o.label, data: { variant: o.variant ?? "default" } }, items);
  let current = 0;
  const focusOn = (i: number) => {
    current = i;
    items.forEach((b, j) => (b.tabIndex = j === i ? 0 : -1));
  };
  const paint = () => {
    for (const b of items) {
      const on = value.has(b.dataset.value!);
      b.setAttribute(single ? "aria-checked" : "aria-pressed", String(on));
      b.dataset.state = on ? "on" : "off";
    }
  };
  root.addEventListener("keydown", (e) => {
    const usable = items.filter((b) => !b.disabled);
    const at = usable.indexOf(items[current]);
    const n = usable.length;
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined || !n) return;
    e.preventDefault();
    const b = usable[(to + n) % n];
    focusOn(items.indexOf(b));
    b.focus();
  });
  paint();
  const first = items.findIndex((b) => value.has(b.dataset.value!) && !b.disabled);
  focusOn(first >= 0 ? first : Math.max(0, items.findIndex((b) => !b.disabled)));
  return { root, value: () => [...value] };
}
