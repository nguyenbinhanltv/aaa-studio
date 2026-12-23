// Studio v2 L3a: the small static pieces of the kit:
// Badge, Card, Separator, Kbd, Skeleton, Scroll Area, Progress, and the few line glyphs the kit draws itself.
// None of them listens to keys. The Studio's icon set is apps/studio/ui/icons.ts (loop L2); these glyphs are only
// the marks inside controls (check, chevron, close, search, grip), drawn here so the kit does not depend on it.
import { h, uid } from "./dom";

const GLYPHS = {
  check: "M4.5 12.5l5 5 10-11",
  chevron: "M6 9l6 6 6-6",
  close: "M6 6l12 12M18 6L6 18",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8",
  minus: "M5 12h14",
  grip: "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01",
};
const SVG = "http://www.w3.org/2000/svg";
/** A 24-unit line glyph, 1em by default, hidden from assistive technology (its control carries the name). */
export function glyph(name: keyof typeof GLYPHS, cls = "") {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "ui-glyph " + cls);
  const p = document.createElementNS(SVG, "path");
  p.setAttribute("d", GLYPHS[name]);
  svg.append(p);
  return svg;
}

export type BadgeVariant = "default" | "secondary" | "destructive" | "outline";
export const badge = (label: string, variant: BadgeVariant = "default") => h("span", { class: "ui-badge", data: { hook: "badge", variant } }, label);

/** Card with header (title, description, optional action), content and footer. */
export function card(o: { title: string; description?: string; action?: Node; content?: Node | Node[]; footer?: Node | Node[] }) {
  const id = uid("card");
  return h(
    "section",
    { class: "ui-card", "aria-labelledby": id },
    h("div", { class: "ui-card-header" }, h("h3", { class: "ui-card-title", id }, o.title), o.description && h("p", { class: "ui-card-desc" }, o.description), o.action && h("div", { class: "ui-card-action" }, o.action)),
    o.content && h("div", { class: "ui-card-content" }, o.content),
    o.footer && h("div", { class: "ui-card-footer" }, o.footer),
  );
}

/** For a card that stands on the picture: under 1280 px the list opens over the left of it (240 px,
 *  ../styles/shell.css), and the card then stands in what is left. */
export const BESIDE_LIST = "in-[#studio:has(>[data-float=true][data-open=true])]:pl-66";

/** What a panel shows while it has nothing (UX3): a line icon, one sentence that says what to do, and at most two
 *  buttons that do it. `compact` drops the picture, for a list or a table with no row. */
export function emptyState(o: { icon?: Node; say: string | Node; actions?: Node[]; compact?: boolean; class?: string; hook?: string; hidden?: boolean }) {
  return h(
    "div",
    {
      class: [
        "ui-empty flex flex-col font-sans text-sm text-balance text-dim",
        o.compact ? "items-start gap-2 py-2 text-left" : "items-center gap-4 px-4 py-8 text-center",
        o.class ?? "",
      ].join(" "),
      hidden: o.hidden, data: { size: o.compact ? "compact" : "panel", hook: o.hook },
    },
    !o.compact && o.icon && h("span", { class: "grid size-12 place-items-center rounded-pill bg-inset [&_svg]:size-5", "aria-hidden": "true" }, o.icon),
    h("p", { class: "m-0 max-w-lg" }, o.say),
    !!o.actions?.length && h("div", { class: "flex flex-wrap justify-center gap-2" }, o.actions),
  );
}

/** A line between groups; decorative by default (Radix: role none), or a real role=separator. */
export const separator = (orientation: "horizontal" | "vertical" = "horizontal", decorative = true) =>
  h("div", { class: "ui-separator", data: { orientation }, role: decorative ? "none" : "separator", "aria-orientation": decorative ? undefined : orientation });

/** Key caps: kbd("Ctrl", "K"). */
export const kbd = (...keys: string[]) => (keys.length === 1 ? h("kbd", { class: "ui-kbd" }, keys[0]) : h("kbd", { class: "ui-kbd-group" }, keys.map((k) => h("kbd", { class: "ui-kbd" }, k))));

/** A placeholder block while something loads; size in CSS lengths. */
export const skeleton = (width: string, height: string, round = false) => h("div", { class: "ui-skeleton" + (round ? " ui-round" : ""), style: { width, height }, "aria-hidden": "true" });

/** A scrolling region with a thin scrollbar; focusable so the keyboard can scroll it. */
export const scrollArea = (label: string, height: string, ...children: Node[]) =>
  h("div", { class: "ui-scroll", role: "region", "aria-label": label, tabIndex: 0, style: { maxHeight: height } }, children);

/** Progress bar (role=progressbar); set(n) moves it. Not for per-frame values. */
export function progress(label: string, max = 100, value = 0) {
  const bar = h("div", { class: "ui-progress-bar" });
  const root = h("div", { class: "ui-progress", role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": max }, bar);
  const set = (n: number) => {
    const v = Math.max(0, Math.min(max, n));
    root.setAttribute("aria-valuenow", String(v));
    bar.style.transform = `translateX(-${100 - (v / max) * 100}%)`;
  };
  set(value);
  return { root, set };
}
