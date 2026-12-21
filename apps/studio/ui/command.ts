// Studio v2 L3a: the filterable list of shadcn/ui's Command (cmdk, MIT, LICENSES/shadcn-ui.txt), on plain DOM.
// Only the list component: the command registry is apps/studio/ui/commands.ts (loop L1) and the Ctrl+K palette that
// puts this list in a dialog is loop L7.
//   input role=combobox (aria-controls, aria-activedescendant); list role=listbox; items role=option
//   typing filters (case and Vietnamese marks ignored: "huyet" finds "Huyết"); Up/Down move (no wrap, as cmdk),
//   Home/End; Enter runs the active item; the pointer makes the item under it active. Groups without a match hide,
//   and an empty result shows one sentence.
// Studio v2 L7: an item may carry a `hint` (a second line: what the command does, or why it is locked), and `fold` is
// the one accent-blind match of the Studio (the item tree's search uses it too).
import { h, uid } from "./dom";
import { glyph, kbd } from "./bits";

export interface CommandItem {
  id: string;
  label: string;
  keywords?: string[];
  shortcut?: string;
  /** A second, quieter line under the label. */
  hint?: string;
  disabled?: boolean;
  onSelect?: () => void;
}

/** Lower case, without Vietnamese tone and vowel marks, đ as d: "do tat" finds "Đo tất cả". */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

export function command(o: { label: string; placeholder?: string; empty?: string; groups: { heading: string; items: CommandItem[] }[]; onSelect?: (id: string) => void }) {
  const listId = uid("cmd-list");
  const input = h("input", {
    class: "ui-command-input",
    type: "text",
    role: "combobox",
    "aria-label": o.label,
    "aria-expanded": "true",
    "aria-controls": listId,
    "aria-autocomplete": "list",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: o.placeholder ?? "Gõ để tìm…",
  });
  const rows: { el: HTMLElement; item: CommandItem; text: string; group: HTMLElement }[] = [];
  const groups = o.groups.map((g) => {
    const headId = uid("cmd-group");
    const group = h("div", { class: "ui-command-group", role: "group", "aria-labelledby": headId }, h("div", { class: "ui-command-heading", id: headId, "aria-hidden": "true" }, g.heading));
    for (const item of g.items) {
      const el = h(
        "div",
        {
          class: "ui-command-item",
          role: "option",
          id: uid("cmd-item"),
          "aria-selected": "false",
          "aria-disabled": item.disabled ? "true" : undefined,
          data: { id: item.id },
          on: { pointermove: () => !item.disabled && activate(el), click: () => run(item) },
        },
        item.hint ? h("span", { class: "ui-command-text" }, h("span", null, item.label), h("small", { class: "ui-command-hint" }, item.hint)) : h("span", null, item.label),
        item.shortcut && h("span", { class: "ui-command-shortcut" }, kbd(item.shortcut)),
      );
      rows.push({ el, item, text: fold([item.label, ...(item.keywords ?? [])].join(" ")), group });
      group.append(el);
    }
    return group;
  });
  const empty = h("div", { class: "ui-command-empty", role: "presentation", hidden: true }, o.empty ?? "Không có kết quả.");
  const list = h("div", { class: "ui-command-list", role: "listbox", id: listId, "aria-label": o.label }, groups, empty);
  const root = h("div", { class: "ui-command" }, h("div", { class: "ui-command-search" }, glyph("search"), input), list);

  let active: HTMLElement | null = null;
  const shown = () => rows.filter((r) => !r.el.hidden && !r.item.disabled).map((r) => r.el);
  function activate(el: HTMLElement | null) {
    if (active === el) return;
    if (active) active.setAttribute("aria-selected", "false"), delete active.dataset.selected;
    active = el;
    if (el) {
      el.setAttribute("aria-selected", "true");
      el.dataset.selected = "true";
      input.setAttribute("aria-activedescendant", el.id);
      // Scroll the list only (scrollIntoView would also scroll the page around it). The list is position: relative.
      const top = el.offsetTop,
        bottom = top + el.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    } else input.removeAttribute("aria-activedescendant");
  }
  function run(item: CommandItem) {
    if (item.disabled) return;
    item.onSelect?.();
    o.onSelect?.(item.id);
  }
  function filter(q: string) {
    const words = fold(q).split(/\s+/).filter(Boolean);
    for (const r of rows) {
      const hide = !words.every((w) => r.text.includes(w));
      if (r.el.hidden !== hide) r.el.hidden = hide;
    }
    for (const g of groups) {
      const hide = !g.querySelector('[role="option"]:not([hidden])');
      if (g.hidden !== hide) g.hidden = hide;
    }
    const any = shown();
    empty.hidden = any.length > 0;
    activate(any[0] ?? null);
  }
  input.addEventListener("input", () => filter(input.value));
  input.addEventListener("keydown", (e) => {
    const list = shown();
    const i = active ? list.indexOf(active) : -1;
    const to = e.key === "ArrowDown" ? Math.min(list.length - 1, i + 1) : e.key === "ArrowUp" ? Math.max(0, i - 1) : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (to !== null && list.length) {
      e.preventDefault();
      activate(list[to]);
    } else if (e.key === "Enter" && active) {
      e.preventDefault();
      run(rows.find((r) => r.el === active)!.item);
    }
  });
  filter("");
  return { root, input, filter: (q: string) => ((input.value = q), filter(q)) };
}
