// The way to one row of a panel (docs/planning/humanoit.md, HU21): its folds open, the panel scrolls there, the row has the
// focus and is marked for a moment, so that a link, Ctrl+K and an agent can lead to a setting and not only to its tab.
const MARKED = 2600;
/** What of a row takes the focus: its slider or its colour, else the first thing in it that can. */
const FOCUS = ['[role="slider"], input[type="range"]', "input:not([disabled]), select:not([disabled]), textarea:not([disabled])", "button:not([disabled]), summary, [tabindex]"];
let last: { row: HTMLElement; timer: number } | null = null;

const frame = () => new Promise<void>((go) => (setTimeout(go, 100), requestAnimationFrame(() => go())));

/** Leads to the row `find` gives, once it is on the page: a tab that was asked for a moment ago shows from the next frame on.
 *  `mark` off: only the focus. False when it does not come within half a second. */
export async function reveal(find: () => HTMLElement | null | undefined, mark = true): Promise<boolean> {
  const until = performance.now() + 500;
  for (;;) {
    const row = find();
    if (row) {
      for (let up = row.parentElement; up; up = up.parentElement) if (up instanceof HTMLDetailsElement) up.open = true;
      if (row.checkVisibility()) return there(row, mark);
    }
    if (performance.now() > until) return false;
    await frame();
  }
}
function there(row: HTMLElement, mark: boolean) {
  const to = [row, ...FOCUS.flatMap((s) => row.querySelector<HTMLElement>(s) ?? [])].find((e) => e.tabIndex >= 0);
  // At once: the way of an animation would be a wait, and a page that is not looked at makes none.
  row.scrollIntoView({ block: "nearest", behavior: "instant" });
  if (mark) row.scrollIntoView({ block: "center", behavior: "instant" });
  to?.focus({ preventScroll: true });
  if (!mark) return true;
  if (last) clearTimeout(last.timer), delete last.row.dataset.found;
  row.dataset.found = "";
  last = { row, timer: window.setTimeout(() => (delete row.dataset.found, (last = null)), MARKED) };
  return true;
}
