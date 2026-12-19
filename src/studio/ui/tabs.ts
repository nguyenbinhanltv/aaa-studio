// Studio v2 L3a: Tabs in the look of shadcn/ui, keyed as Radix Tabs and the WAI-ARIA tabs pattern (MIT,
// LICENSES/shadcn-ui.txt): role=tablist/tab/tabpanel, aria-selected, aria-controls; one Tab stop on the selected
// tab; Left/Right (Up/Down when vertical) move and select, wrapping; Home and End go to the first and last tab.
// Panels stay in the DOM and are hidden, so content in them keeps its state.
import { h, uid } from "./dom";

export interface TabItem {
  id: string;
  label: string | Node;
  panel: Node;
  disabled?: boolean;
}

export function tabs(o: { label: string; items: TabItem[]; value?: string; orientation?: "horizontal" | "vertical"; onChange?: (id: string) => void }) {
  const base = uid("tabs");
  const vertical = o.orientation === "vertical";
  const tabEls = o.items.map((it) =>
    h("button", { type: "button", role: "tab", id: `${base}-t-${it.id}`, class: "ui-tab", "aria-controls": `${base}-p-${it.id}`, disabled: it.disabled, data: { tab: it.id }, on: { click: () => select(it.id) } }, it.label),
  );
  const panels = o.items.map((it) => h("div", { role: "tabpanel", id: `${base}-p-${it.id}`, class: "ui-tabpanel", "aria-labelledby": `${base}-t-${it.id}`, tabIndex: 0 }, it.panel));
  const list = h("div", { role: "tablist", class: "ui-tablist", "aria-label": o.label, "aria-orientation": o.orientation ?? "horizontal" }, tabEls);
  const root = h("div", { class: "ui-tabs", data: { orientation: o.orientation ?? "horizontal" } }, list, panels);
  let value = o.value ?? o.items.find((x) => !x.disabled)?.id ?? "";
  function select(id: string, focus = false) {
    const i = o.items.findIndex((x) => x.id === id);
    if (i < 0 || o.items[i].disabled) return;
    const changed = id !== value;
    value = id;
    tabEls.forEach((t, j) => {
      t.setAttribute("aria-selected", String(j === i));
      t.dataset.state = j === i ? "active" : "inactive";
      t.tabIndex = j === i ? 0 : -1;
    });
    panels.forEach((p, j) => (p.hidden = j !== i));
    if (focus) tabEls[i].focus();
    if (changed) o.onChange?.(id);
  }
  list.addEventListener("keydown", (e) => {
    const usable = tabEls.filter((t) => !t.disabled);
    const n = usable.length;
    const at = usable.findIndex((t) => t.dataset.tab === value);
    const next = vertical ? "ArrowDown" : "ArrowRight",
      prev = vertical ? "ArrowUp" : "ArrowLeft";
    const to = e.key === next ? at + 1 : e.key === prev ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to === null || !n) return;
    e.preventDefault();
    select(usable[(to + n) % n].dataset.tab!, true);
  });
  select(value); // paints the first state without calling onChange
  return { root, list, select: (id: string) => select(id), value: () => value };
}
