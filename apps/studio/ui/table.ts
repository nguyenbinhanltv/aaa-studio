// Studio v2 L5: the dock's data table. A plain <table> with a caption, <th scope="col"> headers whose buttons sort
// (click, Enter or Space; aria-sort on the header cell; numbers sort from the largest down first, words from A),
// a header that sticks to the top of the dock panel as the rows scroll under it, numbers right-aligned in tabular
// figures, and a flagged row marked by an icon and its reason in words, never by colour alone. The rows are written
// only when the data or the order change (never from the frame loop, rule R2). Each sort button runs the command
// `table.sort` with "<table id>:<column id>", so it carries data-cmd like every Studio button.
// Also the Studio's number format: whole numbers grouped by a narrow no-break space (12 345), measures with a
// decimal point and their unit (16.7 ms), never toLocaleString("vi") (its dot groups thousands and reads as a decimal).
import { t } from "../lang";
import "../styles/dock.css";
import { h } from "./dom";
import { button } from "./button";
import { badge, emptyState } from "./bits";
import { commands } from "./commands";
import { icon } from "./icons";

/** A whole number grouped by thousands with a narrow no-break space: 123 456. */
export const int = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
/** A measure with a decimal point and its unit: 16.75 ms, 3.2 cm. */
export const measure = (n: number, digits: number, unit: string) => `${n.toFixed(digits)}\u00a0${unit}`;

export interface Column<R> {
  id: string;
  label: string;
  /** What the column holds, with its unit (the header's tooltip). */
  title?: string;
  /** A number: right-aligned in tabular figures, and the first sort is the largest first. */
  num?: boolean;
  /** The value it sorts on. */
  value(r: R): number | string;
  /** What the cell shows, when not the value as it is: a string or a node (a button). */
  cell?(r: R): string | Node;
}
export type Sort = "ascending" | "descending";

const tables = new Map<string, { sort(col: string, dir?: Sort): void }>();

/** A sortable table; `flag` says why a row needs a look (null: it does not). */
export function dataTable<R>(o: {
  /** Unique in the page; the sort command names it. */
  id: string;
  /** What the table is (its caption, read by screen readers). */
  label: string;
  columns: Column<R>[];
  flag?(r: R): string | null;
  /** The row's tooltip: what the columns leave out. */
  title?(r: R): string;
  /** The row that is the current one (aria-current): the timeline's mark it stands on. */
  current?(r: R): boolean;
  /** The one sentence an empty table shows. */
  empty: string;
  /** More classes on the table: the Lab's tables keep .lab-table. */
  class?: string;
}) {
  if (tables.has(o.id)) throw new Error("table registered twice: " + o.id);
  if (!commands.has("table.sort"))
    commands.add({
      id: "table.sort",
      title: t("Sort the table by a column"),
      group: t("Table"),
      run(args) {
        const [t, col] = String(args).split(":");
        tables.get(t)?.sort(col);
      },
    });
  let rows: R[] = [];
  let by: string | null = null,
    dir: Sort = "descending";
  const heads = o.columns.map((c) =>
    h(
      "th",
      { scope: "col", class: c.num ? "ui-num" : undefined, "aria-sort": "none", data: { col: c.id } },
      button({ variant: "bare", cmd: "table.sort", args: `${o.id}:${c.id}`, attrs: { class: "ui-th", title: c.title ? t("{title}. Click to sort", { title: c.title }) : t("Click to sort") } }, h("span", null, c.label), icon("sort")),
    ),
  );
  const body = h("tbody");
  const root = h(
    "table",
    { class: "ui-table" + (o.class ? " " + o.class : ""), data: { table: o.id, state: "empty" } },
    h("caption", { class: "ui-sr-only" }, o.label),
    h("thead", null, h("tr", null, heads)),
    body,
  );

  function order() {
    if (!by) return rows;
    const c = o.columns.find((x) => x.id === by)!,
      k = dir === "ascending" ? 1 : -1;
    return rows
      .map((r, i) => [r, i] as const)
      .sort(([a, i], [b, j]) => {
        const x = c.value(a),
          y = c.value(b);
        const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi");
        // Equal values keep the order they came in.
        return d ? d * k : i - j;
      })
      .map(([r]) => r);
  }
  function draw() {
    heads.forEach((th, i) => th.setAttribute("aria-sort", o.columns[i].id === by ? dir : "none"));
    root.dataset.state = rows.length ? "ready" : "empty";
    if (!rows.length) {
      body.replaceChildren(h("tr", { data: { hook: "table-empty" }, class: "ui-table-empty" }, h("td", { colspan: o.columns.length }, emptyState({ compact: true, say: o.empty }))));
      return;
    }
    body.replaceChildren(
      ...order().map((r) => {
        const why = o.flag?.(r) ?? null;
        const tr = h(
          "tr",
          { class: why ? "lab-bad" : undefined, title: o.title?.(r), "aria-current": o.current?.(r) ? "true" : undefined, data: { flag: why ?? undefined } },
          o.columns.map((c, i) => {
            const v = c.cell ? c.cell(r) : String(c.value(r));
            const td = h(i === 0 ? "th" : "td", { scope: i === 0 ? "row" : undefined, class: c.num ? "ui-num" : undefined }, v);
            // The row's state: an icon and its reason in words, under the row's name.
            if (i === 0 && why) {
              const b = badge(why, "destructive");
              b.classList.add("ui-flag");
              b.dataset.hook = "flag";
              b.prepend(icon("alert"));
              td.append(b);
            }
            return td;
          }),
        );
        return tr;
      }),
    );
  }
  function sort(col: string, to?: Sort) {
    const c = o.columns.find((x) => x.id === col);
    if (!c) return;
    // A second press on the same column turns the order round.
    dir = to ?? (by === col ? (dir === "ascending" ? "descending" : "ascending") : c.num ? "descending" : "ascending");
    by = col;
    draw();
  }
  tables.set(o.id, { sort });
  draw();
  return {
    root,
    /** New rows, shown in the order chosen. */
    set(list: R[]) {
      rows = list.slice();
      draw();
    },
    sort,
    /** Draw again with the same rows (what `current` says changed). */
    redraw: draw,
    /** The column it is sorted on and the way, or null. */
    get sorted() {
      return by ? { by, dir } : null;
    },
  };
}
