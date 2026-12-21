// Studio v2 L3a: Tabs in the look of shadcn/ui, keyed as Radix Tabs and the WAI-ARIA tabs pattern (MIT,
// LICENSES/shadcn-ui.txt): role=tablist/tab/tabpanel, aria-selected, aria-controls; one Tab stop on the selected
// tab; Left/Right (Up/Down when vertical) move and select, wrapping; Home and End go to the first and last tab.
// Panels stay in the DOM and are hidden, so content in them keeps its state.
// Studio v2 L4, for the docked shell (apps/studio/ui/shell.ts): a tab may run a command (`cmd`, so it carries
// data-cmd like every Studio button; the command then calls select), carry its own attributes (`attrs`), and have
// no panel of its own (the rail's workspaces all change one region, `controls`); `available()` shows only some of
// the tabs (a workspace's), and the arrows skip the hidden ones.
import { h, uid, type Props } from "./dom";
import { bind } from "./commands";

export interface TabItem {
  id: string;
  label: string | Node | (string | Node)[];
  /** Its panel; without one the tab controls `controls`. */
  panel?: Node;
  disabled?: boolean;
  /** The command a click runs (apps/studio/ui/commands.ts) in place of selecting the tab. */
  cmd?: string;
  args?: unknown;
  /** Any other attribute of the tab: title, aria-label, data-*. */
  attrs?: Props;
}

export function tabs(o: {
  label: string;
  items: TabItem[];
  value?: string;
  orientation?: "horizontal" | "vertical";
  /** The id of the element that tabs without a panel change. */
  controls?: string;
  class?: string;
  onChange?: (id: string) => void;
}) {
  const base = uid("tabs");
  const vertical = o.orientation === "vertical";
  const tabEls = o.items.map((it, i) => {
    const b = h(
      "button",
      {
        ...it.attrs,
        type: "button",
        role: "tab",
        id: `${base}-t${i}`,
        class: "ui-tab" + (it.attrs?.class ? " " + it.attrs.class : ""),
        "aria-controls": it.panel ? `${base}-p${i}` : o.controls,
        disabled: it.disabled,
        data: { value: it.id, ...(it.attrs?.data ?? {}) },
      },
      it.label,
    );
    if (it.cmd) bind(b, it.cmd, it.args);
    else b.addEventListener("click", () => select(it.id));
    return b;
  });
  const panels = o.items.map((it, i) => (it.panel ? h("div", { role: "tabpanel", id: `${base}-p${i}`, class: "ui-tabpanel", "aria-labelledby": `${base}-t${i}`, tabIndex: 0 }, it.panel) : null));
  const list = h("div", { role: "tablist", class: "ui-tablist", "aria-label": o.label, "aria-orientation": o.orientation ?? "horizontal" }, tabEls);
  const root = h("div", { class: "ui-tabs" + (o.class ? " " + o.class : ""), data: { orientation: o.orientation ?? "horizontal" } }, list, panels);
  let value = o.value ?? o.items.find((x) => !x.disabled)?.id ?? "";
  const at = (id: string) => o.items.findIndex((x) => x.id === id);
  const usable = (i: number) => !o.items[i].disabled && !tabEls[i].hidden;
  /** The selected tab, its panel and the one Tab stop, as `value` says. */
  function paint() {
    const i = at(value);
    tabEls.forEach((t, j) => {
      t.setAttribute("aria-selected", String(j === i));
      t.dataset.state = j === i ? "active" : "inactive";
      t.tabIndex = j === i ? 0 : -1;
    });
    panels.forEach((p, j) => p && (p.hidden = j !== i));
  }
  function select(id: string, focus = false) {
    const i = at(id);
    if (i < 0 || !usable(i)) return;
    const changed = id !== value;
    value = id;
    paint();
    if (focus) tabEls[i].focus();
    if (changed) o.onChange?.(id);
  }
  list.addEventListener("keydown", (e) => {
    const shown = o.items.map((_, i) => i).filter(usable);
    const n = shown.length,
      here = shown.indexOf(at(value));
    const next = vertical ? "ArrowDown" : "ArrowRight",
      prev = vertical ? "ArrowUp" : "ArrowLeft";
    const to = e.key === next ? here + 1 : e.key === prev ? here - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to === null || !n) return;
    e.preventDefault();
    select(o.items[shown[(to + n) % n]].id, true);
  });
  paint(); // the first state, without calling onChange
  return {
    root,
    list,
    select: (id: string) => select(id),
    value: () => value,
    /** The tab's button, for a count or a title of its own. */
    tab: (id: string) => tabEls[at(id)] as HTMLButtonElement | undefined,
    /** Show only these tabs. The selection stays among them: the first of them when the selected one is not shown. */
    available(ids: readonly string[]) {
      o.items.forEach((it, i) => (tabEls[i].hidden = !ids.includes(it.id)));
      if (ids.includes(value)) return paint();
      const first = o.items.find((it, i) => ids.includes(it.id) && usable(i));
      if (first) return select(first.id);
      value = "";
      paint();
    },
  };
}
