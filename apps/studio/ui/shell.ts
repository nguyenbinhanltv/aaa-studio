// Studio v2 L4: the docked shell. `#studio` is a CSS grid of solid regions, each hooked by data-ui:
//   rail (176 px with labels from 1600 px, else 56 with icons) · top (48) · browser · viewport · transport (40) ·
//   inspector · dock · status (32)
// UX4: the rail, the top bar and the status bar lie on the page's ground; the browser, the picture with its transport
// row, the inspector and the dock are cards 8 px apart (4 px under 1280 px). The top bar has the search in the middle
// (the palette, ui/palette.ts), the browser's head names the workspace and the item, and a closed dock leaves its tabs
// as buttons in the status bar.
// Phase B (L9): the game's canvas is the viewport cell. The cell is empty and lets the mouse through to the canvas
// under it; a ResizeObserver on it reports its box: the --vp-* variables the canvas and the fight's HUD are placed
// by (apps/studio/style.css, styles/shell.css), the picture's size for the renderer (packages/core/view-size.ts) and the caller.
// Sizes follow the window (plan section 6, "Theo cỡ màn hình"); the browser, the inspector and the dock are sized
// by a splitter (ui/splitter.ts) and opened or closed, and what the user chose is kept in localStorage under
// vesper_studio_layout_v2. When the viewport would fall under 560 x 360 the rail's labels and the dock give way first,
// then the browser and the inspector; an open dock at its least height leaves it down to 560 x 240.
// The rail holds the eight workspaces (Studio v3 W1); each one's contract (apps/studio/workspaces.ts) decides which
// parts of the browser and which tabs of the inspector and the dock show. Everything stays in the DOM in every
// workspace, hidden when not used.
import { t, when } from "../lang";
import "../styles/shell.css";
import "./fold";
import { h, tabbables } from "./dom";
import { button } from "./button";
import { keyText } from "./keymap";
import { icon } from "./icons";
import { kbd } from "./bits";
import { tabs } from "./tabs";
import { langButton } from "../lang/switch";
import { themeButton } from "./theme-switch";
import { splitter } from "./splitter";
import { commands } from "./commands";
import { effect, signal, type Read, type Signal } from "./store";
import { provideViewSize, windowSize } from "../../../packages/core/view-size";
import { notSaved } from "../project/unsaved";
import { RAIL, WORKSPACES, workspace, type BrowserPart, type MainPage, type WorkspaceId } from "../workspaces";
import { tabName } from "../tabnames";

/** The regions that open, close and take a size. */
export type PanelId = "browser" | "inspector" | "dock";
/** A tab of the inspector or the dock: its name is its id; the workspaces that show it list it in their contract. */
export interface ShellTab {
  id: string;
}

const TOP = 48,
  TRANSPORT = 40,
  STATUS = 32,
  MIN_W = 560,
  MIN_H = 360,
  // With the dock open in a low window: a 1366 x 768 screen at 125 % zoom has 614 px, and the dock could not be opened.
  LOW_H = 240;
const LIMIT = { browser: [200, 420], inspector: [280, 520], dock: [160, 0.6] } as const;
const KEY = "vesper_studio_layout_v2";
interface Saved {
  browser?: number;
  inspector?: number;
  dock?: number;
  open?: Partial<Record<PanelId, boolean>>;
  /** The bottom panel of a workspace that has no tool in it (hasTool): each has a choice of its own. */
  docks?: Partial<Record<WorkspaceId, boolean>>;
  /** The rail with its labels, when the user said which. */
  labels?: boolean;
}
/** A row of Bố cục bảng: pressed while its part shows. */
const LAYOUT_ROW = "flex h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm text-fg hover:bg-hover aria-pressed:bg-tint aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-focus";
const clamp = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)));

export function studioShell(o: {
  inspector: ShellTab[];
  dock: ShellTab[];
  /** The tab row's command: every tab is a button that runs it with "tab:<id>" or "dock:<id>". */
  tabCmd: string;
  /** The rail's command, run with the workspace's id. */
  wsCmd: string;
  /** The top bar's panel switches, run with the panel's id. */
  panelCmd: string;
  /** The viewport cell's box in window px, whenever it changes. */
  viewport(box: DOMRect): void;
  /** The open project's name, for the project menu's title. */
  project?: string;
  /** The workspaces the project can use (apps/studio/project/capabilities.ts); the rail shows only these. */
  offers?: (id: WorkspaceId) => boolean;
}) {
  const html = document.documentElement;
  const root = h("div", { id: "studio" });
  let saved: Saved = {};
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (v && typeof v === "object") saved = v as Saved;
  } catch {
    // Unreadable: the default layout.
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(saved));

  // ---- Regions, in focus order ---------------------------------------------------
  // A label only where the element has a role to carry it (nav, section, group).
  const region = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, label?: string) => h(tag, { id: "st-" + name, data: { ui: name }, "aria-label": label });
  // index.html may bring the top bar itself (L2's first paint); else it is made here.
  const top = document.querySelector<HTMLElement>('header[data-ui="top"]') ?? h("header", { data: { ui: "top" } });
  top.id ||= "st-top";
  const rail = region("nav", "rail", t("Workspaces")),
    browser = region("section", "browser", t("Browser")),
    viewport = region("div", "viewport"),
    transport = h("div", { id: "st-transport", role: "group", "aria-label": t("Transport bar"), data: { ui: "transport" } }),
    inspector = region("section", "inspector", t("Inspector")),
    dock = region("section", "dock", t("Tools")),
    status = region("footer", "status");
  const panels: Record<PanelId, HTMLElement> = { browser, inspector, dock };

  // The picture for the keyboard and a screen reader: the game's own canvas lies under the cell, outside #studio. A canvas
  // too, as the keymap takes one with the focus for the stage (Space and the arrows stay the timeline's), and with the
  // class of the camera's bar, so it is away wherever that is. The keys are the commands of mount/staging.ts.
  const picture = h("canvas", {
    id: "st-picture",
    tabindex: "0",
    role: "application",
    "aria-label": t("Picture on the stage"),
    "aria-describedby": "st-picture-item st-picture-keys",
    data: { hook: "picture" },
    class: "peer sh-camera pointer-events-none absolute inset-0 size-full rounded-[inherit] focus-visible:-outline-offset-2",
  });
  viewport.append(
    picture,
    h(
      "p",
      { id: "st-picture-keys", class: "sh-camera pointer-events-none absolute right-2 bottom-14 m-0 hidden rounded-pill border border-solid border-line bg-panel px-3 py-1 text-xs text-fg shadow-float peer-focus-visible:block" },
      keyText(t("Ctrl+Shift+← → ↑ ↓ turn the view, Alt+Shift+← → ↑ ↓ move the picture, Ctrl+↑ ↓ move closer or away")),
    ),
  );

  // Top bar: the running task, the search, then the buttons; the page's own corner (#mute) goes among them, its frame
  // rate to the status bar and its #help to the rail's foot.
  const lead = h("div", { class: "flex min-w-0 flex-1 items-center" }),
    tools = h("div", { class: "sh-tools flex flex-1 items-center justify-end gap-1" });
  const search = button(
    {
      variant: "bare",
      cmd: "palette.open",
      attrs: {
        data: { hook: "search" }, class: "sh-search flex h-9 min-w-40 flex-[0_1_560px] cursor-text items-center gap-3 rounded-xl border border-edge bg-panel px-4 text-left text-md text-dim shadow-float hover:border-accent",
        title: keyText(t("Find anything (Ctrl+K)")),
        "aria-haspopup": "dialog",
      },
    },
    icon("search"),
    h("span", { class: "min-w-0 flex-1 truncate" }, t("Find a clip, a move, a sound, an effect or a command…")),
    kbd(keyText("Ctrl+K")),
  );
  // The browser's head: the workspace, and the item it is about.
  const crumb = h("h2", { data: { hook: "crumb" }, class: "sh-crumb m-0 truncate font-sans text-md font-semibold text-fg" }),
    name = h("strong", { id: "st-picture-item", class: "font-medium text-fg" }),
    sub = h("span", { class: "sh-sub" }),
    // One line, so a long name is cut: the whole of it to the mouse, and by keyboard in the tree and on the sheet.
    about = h("p", { class: "m-0 truncate text-xs text-dim", on: { pointerenter: () => (about.title = `${name.textContent} ${sub.textContent}`.trim()) } }, name, " ", sub);
  const link = button({ variant: "ghost", size: "icon", cmd: "link.copy", label: t("Copy the link"), attrs: { title: t("Copy a link to this exact place: item, clip, frame, stage, camera") } }, icon("link"));
  const ask = button({ variant: "ghost", size: "icon", cmd: "agent.ask", label: t("Ask an agent"), attrs: { title: t("Ask an agent about what is on view, or to change it (J)") } }, icon("bot"));
  const title = h("div", { data: { hook: "title" }, class: "st-title flex flex-none items-center gap-2 border-0 border-b border-solid border-line py-1.5 pr-2 pl-4" }, h("div", { class: "min-w-0 flex-1" }, crumb, about), ask, link);
  const switches = {} as Record<PanelId, HTMLButtonElement>;
  for (const [id, pic, label] of [["browser", "panelLeft", t("Browser")], ["dock", "panelBottom", t("Tools")], ["inspector", "panelRight", t("Inspector")]] as const) {
    switches[id] = button({ variant: "bare", cmd: o.panelCmd, args: id, attrs: { class: LAYOUT_ROW, title: t("Show or hide the {label} panel", { label }), "aria-controls": "st-" + id, data: { ui: "panel:" + id } } }, icon(pic), t("{label} panel", { label }));
  }
  const labelSwitch = button({ variant: "bare", cmd: "rail.labels", attrs: { class: LAYOUT_ROW, title: t("Sidebar: show or hide the words") } }, icon("layout"), t("Words in the sidebar"));
  const corner = document.querySelector<HTMLElement>("body > aside");
  const fps = corner?.querySelector("#fps"),
    help = corner?.querySelector<HTMLElement>("#help");
  if (fps) {
    fps.nextSibling?.remove(); // The word after it in the page.
    // Room for three figures: between 99 and 100 the row beside it moved 7 px, many times a minute.
    status.append(h("span", { data: { hook: "status-fps" }, class: "order-last min-w-[7ch] text-right tabular-nums" }, fps, " FPS"));
  }
  if (corner) {
    // The page's own <aside>: here a group of the bar, not one more part of the page with no name.
    corner.setAttribute("role", "group");
    corner.setAttribute("aria-label", t("Sound"));
    tools.append(corner);
  }
  top.append(lead, search, tools);

  // Rail: the workspaces, a vertical tab row.
  let ws: WorkspaceId = "animation";
  const wsNow = signal<WorkspaceId>(ws);
  const railTabs = tabs({
    label: t("Workspaces"),
    orientation: "vertical",
    class: "sh-rail",
    controls: "st-browser",
    value: ws,
    items: RAIL.flatMap((g) => g.items.map(workspace)).map((w) => ({
      id: w.id,
      label: [icon(w.icon), h("span", { data: { hook: "rail-label" }, class: "sh-rail-label" }, w.label)],
      cmd: o.wsCmd,
      args: w.id,
      attrs: { title: `${w.label} (${keyText("Alt+" + (WORKSPACES.indexOf(w) + 1))})`, "aria-label": w.label, data: { ui: "ws:" + w.id } },
    })),
    // The arrows of the row select as they move: the same command as a click.
    onChange: (id) => void (id !== ws && commands.run(o.wsCmd, id)),
  });
  // A workspace the project cannot use is not on the rail (its tab stays, hidden, so Alt+<n> keeps its number).
  if (o.offers) for (const w of WORKSPACES) if (!o.offers(w.id)) railTabs.root.querySelector<HTMLElement>(`[data-ui="ws:${w.id}"]`)?.setAttribute("hidden", "");
  for (const g of RAIL) if (!o.offers || g.items.some(o.offers)) railTabs.tab(g.items[0])!.before(h("div", { class: "sh-rail-group", "aria-hidden": "true" }, h("span", { data: { hook: "rail-label" }, class: "sh-rail-label" }, g.label)));
  // HU7: a dot on its icon, so it shows without the words too, while something here is not in the project.
  const dot = h("span", { data: { hook: "unsaved" }, class: "absolute -top-1 -right-1 size-2 rounded-pill bg-accent", hidden: true });
  const project = button({ variant: "bare", cmd: "project.edit", attrs: { class: "project-menu sh-rail-row", "aria-haspopup": "dialog" } }, h("span", { class: "relative flex" }, icon("folder"), dot), h("span", { data: { hook: "rail-label" }, class: "sh-rail-label" }, t("Project")));
  effect(() => {
    const { parts, at } = notSaved(),
      left = parts.join(", ");
    dot.hidden = !left;
    project.setAttribute("aria-label", left ? t("Project, not saved: {left}", { left }) : t("Project"));
    project.title = [
      t("Project · {project}", { project: o.project ?? t("none chosen") }),
      left && t("Not saved: {left}", { left }),
      at && t("Last saved: {at}", { at: when(at, { dateStyle: "short", timeStyle: "short" }) }),
    ].filter(Boolean).join("\n");
  });
  // The foot: the guide, the language (L1), and the interface theme (UX2).
  const foot = h("div", { class: "sh-rail-foot" });
  if (help) {
    help.className = "sh-rail-row";
    help.replaceChildren(icon("help"), h("span", { data: { hook: "rail-label" }, class: "sh-rail-label" }, t("Guide")));
    foot.append(help);
  }
  foot.append(langButton(), themeButton());
  const brand = h("div", { class: "sh-brand", "aria-hidden": "true" }, h("i", { class: "brand-mark" }), h("span", { data: { hook: "rail-label" }, class: "sh-rail-label" }, "AAA Studio"));
  rail.append(brand, project, railTabs.root, foot);

  // Browser: sections stacked in one column; each is a part the workspaces that want it name in their contract.
  const column = h("div", { data: { hook: "browser-column" }, class: "sh-column" });
  const sections: { el: HTMLElement; part: BrowserPart }[] = [];
  /** Put a section in the browser as `part`. */
  function section<E extends HTMLElement>(el: E, part: BrowserPart) {
    sections.push({ el, part });
    el.hidden = !workspace(ws).browser.includes(part);
    el.dataset.part = part;
    column.append(el);
    return el;
  }

  // Inspector and dock: one tab row each; a workspace shows some of the tabs and remembers which one it had.
  function tabbed(panel: "inspector" | "dock", label: string, given: ShellTab[]) {
    const kind = panel === "inspector" ? "tab" : "dock";
    // Studio v3 W2: a tab a workspace's contract names and the caller did not give is made here, right after the tab
    // before it in that contract (first in the row if it has none), so the row keeps the contract's order.
    const list = [...given];
    for (const w of WORKSPACES)
      w[panel].forEach((id, i) => {
        if (list.some((x) => x.id === id)) return;
        const at = i ? list.findIndex((x) => x.id === w[panel][i - 1]) : -1;
        list.splice(at + 1, 0, { id });
      });
    // sh-panel: the class the panels' content is styled under (apps/studio/studio.css).
    const panes = new Map(list.map((t) => [t.id, h("section", { class: "sh-panel", data: { pane: t.id } })]));
    const picked: Partial<Record<WorkspaceId, string>> = {};
    const now = signal("");
    const t = tabs({
      label,
      class: "sh-tabs",
      items: list.map((x) => ({
        id: x.id,
        label: tabName(x.id),
        panel: panes.get(x.id)!,
        cmd: o.tabCmd,
        args: `${kind}:${x.id}`,
        // The one a narrow window cuts (styles/shell.css).
        attrs: { data: { ui: `${kind}:${x.id}` }, title: x.id === "book" ? tabName(x.id) : undefined },
      })),
      onChange(id) {
        picked[ws] = id;
        // The old drawers marked the open one with .on; still written beside aria-selected.
        for (const x of list) t.tab(x.id)!.classList.toggle("on", x.id === id);
        now.set(id);
      },
    });
    const of = (w: WorkspaceId) => list.filter((x) => workspace(w)[panel].includes(x.id)).map((x) => x.id);
    return {
      root: t.root,
      list: t.list,
      pane: (id: string) => panes.get(id)!,
      tab: (id: string) => t.tab(id)!,
      has: (id: string) => panes.has(id),
      /** Every tab of the row, in its order. */
      ids: () => list.map((x) => x.id),
      /** The workspaces that show the tab, in the rail's order. */
      where: (id: string) => WORKSPACES.filter((w) => w[panel].includes(id)).map((w) => w.id),
      value: () => t.value(),
      now,
      select: (id: string) => t.select(id),
      /** The tabs of workspace `w`, on the one it had last. */
      enter(w: WorkspaceId) {
        const ids = of(w);
        t.available(ids);
        // The one it had last; the first time, the workspace's own first tab.
        const want = picked[w] ?? ids[0];
        if (want && ids.includes(want)) t.select(want);
        for (const x of list) t.tab(x.id)!.classList.toggle("on", x.id === t.value());
        now.set(t.value());
      },
    };
  }
  const inspectorTabs = tabbed("inspector", t("Inspector"), o.inspector),
    dockTabs = tabbed("dock", t("Tools"), o.dock);
  const tabsOf = { inspector: inspectorTabs, dock: dockTabs };

  // ---- Main pages ----
  // UX11: a workspace may have a page of its own over the picture (its contract's `main`): it shows while nothing plays
  // on the stage there (playing) and nobody asked for the stage (staged). While what is to play still comes in (coming) it
  // stays: the stage below shows the item, which has no part in it.
  const mains = new Map<MainPage, HTMLElement>(),
    mainNow = signal<MainPage | null>(null);
  let staged = false,
    coming = false;
  function showMain() {
    const id = workspace(ws).main,
      on = id && (!playing || coming) && !staged && !captured ? id : null;
    for (const [k, el] of mains) if (el.hidden !== (k !== on)) el.hidden = k !== on;
    flag(root, "main", on ?? "");
    mainNow.set(on);
  }

  // ---- Sizes ---------------------------------------------------------------------
  // What shows now, after the window's size, the user's choices and the 560 x 360 rule.
  const size = { rail: 56, gap: 8, browser: 0, inspector: 0, dock: 0 },
    seen: Record<PanelId, boolean> = { browser: false, inspector: false, dock: false },
    seenNow: Record<PanelId, Signal<boolean>> = { browser: signal(false), inspector: signal(false), dock: signal(false) };
  let float = false,
    // The browser over the picture, under 1280 px. Not saved: closing it there must not hide the list of a wide window.
    floated = false,
    cols = 1,
    // Every panel hidden (Ctrl+\), and somebody who holds the keys: neither changes what the user opened.
    bare = false,
    captured = false,
    playing = false,
    clip = false;
  const fallback = ({ width: W, height: H } = windowSize()) => ({
    browser: W >= 1800 ? 280 : 232,
    inspector: W >= 3440 ? 400 : W >= 1800 ? 360 : W < 1280 ? 280 : 304,
    dock: H >= 1000 ? 260 : 200,
  });
  /** The workspace has a tool in the dock: not the numbers alone, which every one has, nor the agent's progress, which the
   *  step and the top bar show too while there is any. */
  const hasTool = () => workspace(ws).dock.some((id) => id !== "performance" && id !== "progress");
  /** The user's choice, else the window's: the browser folds away under 1280 px, the dock opens from 1000 px high where it
   *  holds a tool. For one line of words or numbers it took a quarter of the page. */
  const wanted = (p: PanelId) => {
    if (p === "browser" && windowSize().width < 1280) return floated;
    if (p !== "dock") return saved.open?.[p] ?? true;
    return hasTool() ? (saved.open?.dock ?? windowSize().height >= 1000) : !!saved.docks?.[ws];
  };
  /** The transport row: the workspace's contract, and whether an effect or a room is on it now (UX5), or the clip of who
   *  stands on the stage while that shows in place of the page. */
  const barHeight = () => {
    const mode = workspace(ws).transport;
    return captured || mode === "always" || (mode === "effect" && (playing || (staged && clip))) ? TRANSPORT : 0;
  };
  const dockMax = () => Math.max(LIMIT.dock[0], Math.round(windowSize().height * LIMIT.dock[1]));
  /** An open panel's track: its size and the gap beside it. */
  const withGap = (px: number) => (px ? px + size.gap : 0);
  /** The room a panel may take with the others as they are and the viewport at its smallest. */
  const roomFor = (p: PanelId) =>
    p === "dock" ? windowSize().height - TOP - barHeight() - STATUS - size.gap - MIN_H : windowSize().width - size.rail - 2 * size.gap - withGap(p === "browser" ? size.inspector : size.browser) - MIN_W;
  const limits = (p: PanelId): [number, number] => {
    if (p === "dock") return [LIMIT.dock[0], Math.max(LIMIT.dock[0], Math.min(dockMax(), roomFor(p)))];
    const [lo, hi] = LIMIT[p];
    // The inspector's size is one column's; from 2400 px it has two.
    const n = p === "inspector" ? cols : 1;
    return [lo, Math.max(lo, Math.min(hi, Math.floor(roomFor(p) / n)))];
  };
  const vars: Record<string, string> = {};
  const put = (el: HTMLElement, k: string, v: string) => {
    if (vars[k] === v) return;
    vars[k] = v;
    el.style.setProperty(k, v);
  };
  const flag = (el: HTMLElement, k: string, v: string) => {
    if (el.dataset[k] !== v) el.dataset[k] = v;
  };

  function layout() {
    const { width: W, height: H } = windowSize(),
      d = fallback(),
      on = (p: PanelId) => !bare && !captured && wanted(p);
    float = W < 1280;
    if (!float) floated = false;
    cols = W >= 2400 ? 2 : 1;
    size.gap = W < 1280 ? 4 : 8;
    const icons = W < 1280 ? 48 : 56;
    size.rail = (saved.labels ?? W >= 1600) ? 176 : icons;
    let dk = on("dock") ? clamp(saved.dock ?? d.dock, LIMIT.dock[0], dockMax()) : 0;
    const barPx = barHeight();
    const tall = H - TOP - barPx - STATUS - (dk && size.gap);
    // The dock gives way to the picture down to its own least height, then the picture to the dock, which is only open in a
    // low window when the user asked for it.
    if (dk && tall - dk < MIN_H) dk = tall - LIMIT.dock[0] >= LOW_H ? Math.max(LIMIT.dock[0], tall - MIN_H) : 0;
    let ins = on("inspector") ? cols * clamp(saved.inspector ?? d.inspector, LIMIT.inspector[0], LIMIT.inspector[1]) : 0;
    let br = on("browser") && !float ? clamp(saved.browser ?? d.browser, LIMIT.browser[0], LIMIT.browser[1]) : 0;
    const wide = () => W - size.rail - size.gap - withGap(br) - withGap(ins);
    if (wide() < MIN_W) size.rail = icons;
    if (br && wide() < MIN_W) br = wide() + br - LIMIT.browser[0] >= MIN_W ? wide() + br - MIN_W : 0;
    if (ins && wide() < MIN_W) ins = wide() + ins - LIMIT.inspector[0] * cols >= MIN_W ? wide() + ins - MIN_W : 0;
    Object.assign(size, { browser: br, inspector: ins, dock: dk });
    seen.browser = float ? on("browser") : br > 0;
    seen.inspector = ins > 0;
    seen.dock = dk > 0;

    put(root, "--sh-rail", size.rail + "px");
    put(root, "--sh-gap", size.gap + "px");
    put(root, "--sh-browser", withGap(br) + "px");
    put(root, "--sh-inspector", withGap(ins) + "px");
    put(root, "--sh-dock", withGap(dk) + "px");
    put(root, "--sh-bar", barPx + "px");
    transport.hidden = !barPx;
    // The picture's card is round at its foot where no row closes it.
    flag(html, "studioBar", barPx ? "on" : "off");
    flag(root, "bp", W < 1280 ? "narrow" : W >= 2400 ? "ultra" : W >= 1800 ? "wide" : "normal");
    flag(root, "rail", size.rail === icons ? "icons" : "labels");
    labelSwitch.setAttribute("aria-pressed", String(size.rail !== icons));
    flag(browser, "float", String(float));
    for (const p of ["browser", "inspector", "dock"] as const) {
      const el = panels[p];
      if (el.hidden === seen[p]) el.hidden = !seen[p];
      flag(el, "open", String(seen[p]));
      const pressed = String(seen[p]);
      if (switches[p].getAttribute("aria-pressed") !== pressed) switches[p].setAttribute("aria-pressed", pressed);
      seenNow[p].set(seen[p]);
    }
    // Opened by keyboard from the status bar: its buttons go, and the focus goes on to the tab that opened.
    if (seen.dock && shortcuts.querySelector(":focus-visible")) requestAnimationFrame(() => dock.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
    shortcuts.hidden = seen.dock || captured;
    tellRail();
    showMain();
    for (const s of Object.values(bars)) s.sync();
    report();
  }

  // The viewport cell, in window px: the box the canvas and the HUD are placed in (--vp-*), the picture's size (whole
  // px, as --vp-width and --vp-height) and the caller's.
  let box = "";
  const cell = { width: 0, height: 0 };
  function report() {
    if (!root.isConnected) return;
    const r = viewport.getBoundingClientRect();
    const key = [r.left, r.top, r.width, r.height].map(Math.round).join();
    if (key === box) return;
    box = key;
    for (const [k, v] of [["left", r.left], ["top", r.top], ["width", r.width], ["height", r.height], ["right", r.right], ["bottom", r.bottom]] as const) html.style.setProperty("--vp-" + k, Math.round(v) + "px");
    cell.width = Math.round(r.width);
    cell.height = Math.round(r.height);
    provideViewSize(() => cell);
    o.viewport(r);
  }

  // ---- Splitters -----------------------------------------------------------------
  const resize = (p: PanelId) => (px: number, done: boolean) => {
    saved[p] = p === "inspector" ? Math.round(px / cols) : px;
    layout();
    if (done) save();
  };
  const bars = {
    browser: splitter({ label: t("Width of the Browser panel"), controls: "st-browser", orientation: "vertical", grows: 1, size: () => size.browser, min: () => limits("browser")[0], max: () => limits("browser")[1], set: resize("browser") }),
    inspector: splitter({ label: t("Width of the Inspector panel"), controls: "st-inspector", orientation: "vertical", grows: -1, size: () => size.inspector, min: () => limits("inspector")[0] * cols, max: () => limits("inspector")[1] * cols, set: resize("inspector") }),
    dock: splitter({ label: t("Height of the Tools panel"), controls: "st-dock", orientation: "horizontal", grows: -1, size: () => size.dock, min: () => limits("dock")[0], max: () => limits("dock")[1], set: resize("dock") }),
  };
  // A closed dock's tabs, one press away.
  const shortcuts = h("div", { data: { hook: "shortcuts" }, class: "sh-shortcuts flex items-center gap-1", role: "group", "aria-label": t("Open the tools") });
  status.prepend(shortcuts);
  browser.append(title, column, bars.browser.root);
  inspector.append(bars.inspector.root, inspectorTabs.root);
  dock.append(bars.dock.root, dockTabs.root);
  root.append(top, rail, browser, viewport, transport, inspector, dock, status);
  const layoutButton = button({ variant: "ghost", size: "icon", cmd: "ui.toggle", args: "panel:layout", label: t("Panel layout"), attrs: { title: t("Panel layout: show or hide each panel") } }, icon("layout"));
  tools.append(layoutButton);

  // ---- Floating layers -----------------------------------------------------------
  // A panel that hangs from a button of the top bar or the transport row. It stays inside #studio, right after
  // its button, so Tab walks into it; Esc closes the one opened last and gives the keyboard back to its button. Tab or F6
  // out of a layer and its button closes it too; a press of the mouse elsewhere leaves it open, to see what it does.
  const pops = new Map<string, { el: HTMLElement; anchor: HTMLElement; set(on: boolean): void; readonly shown: boolean }>();
  let stack: string[] = [],
    // The layers open as the Phòng tập took the controls.
    kept: string[] = [];
  function popover(p: { id: string; label: string; anchor: HTMLElement; /** The layer goes after this element (the button itself if left out). */ after?: HTMLElement; side: "above" | "below"; align: "start" | "end" }, ...content: Node[]) {
    const el = h("div", { id: "st-pop-" + p.id, class: "sh-pop sh-panel", role: "dialog", "aria-label": p.label, hidden: true, data: { hook: "pop", ui: "panel:" + p.id, side: p.side, align: p.align } }, content);
    p.anchor.setAttribute("aria-haspopup", "dialog");
    p.anchor.setAttribute("aria-controls", el.id);
    p.anchor.setAttribute("aria-expanded", "false");
    (p.after ?? p.anchor).after(el);
    const api = {
      el,
      anchor: p.anchor,
      get shown() {
        return !el.hidden;
      },
      set(on: boolean) {
        if (on === !el.hidden) return;
        el.hidden = !on;
        p.anchor.setAttribute("aria-expanded", String(on));
        p.anchor.classList.toggle("on", on);
        stack = stack.filter((x) => x !== p.id);
        if (on) stack.push(p.id);
      },
    };
    pops.set(p.id, api);
    return api;
  }
  /** Close the floating layer on top: a popover, else the browser where it floats. False when there was none. */
  function closeFloating() {
    const last = stack[stack.length - 1];
    if (last) {
      const { el, anchor, set } = pops.get(last)!;
      if (el.querySelector(":focus-visible")) anchor.focus();
      set(false);
      return true;
    }
    if (float && seen.browser) {
      // Its focus goes to the button that opens it again.
      if (browser.contains(document.activeElement)) railTabs.tab(ws)?.focus();
      open("browser", false);
      return true;
    }
    return false;
  }
  /** The layer the focus is in, or on the button of. */
  let within: string | undefined;
  root.addEventListener("focusin", ({ target }) => {
    const to = target as HTMLElement,
      was = within;
    within = [...pops.keys()].find((id) => pops.get(id)!.anchor === to || pops.get(id)!.el.contains(to));
    if (was && was !== within && to.matches(":focus-visible")) pops.get(was)!.set(false);
  });
  /** The rail's lit button says whether the list it opens is open; only where pressing it does that. */
  function tellRail() {
    for (const w of WORKSPACES) {
      const at = railTabs.tab(w.id)!;
      if (float && w.id === ws) at.setAttribute("aria-expanded", String(seen.browser));
      else at.removeAttribute("aria-expanded");
    }
  }
  // Under 1280 px the browser is folded away, and the rail is where one looks for it: a press on a workspace opens its
  // list over the picture, and a press on the one already open closes it. Capture: before the press changes the workspace.
  railTabs.root.addEventListener(
    "click",
    (e) => {
      const at = (e.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
      if (!float || !at || at.disabled) return;
      if (!seen.browser || at === railTabs.tab(ws)) open("browser", !seen.browser);
    },
    true,
  );

  popover(
    { id: "layout", label: t("Panel layout"), anchor: layoutButton, side: "below", align: "end" },
    ...Object.values(switches),
    labelSwitch,
    button({ variant: "bare", cmd: "panels.toggle", attrs: { class: LAYOUT_ROW, title: keyText(t("Hide or show every panel (Ctrl+\\)")) } }, icon("monitor"), t("Hide every panel"), h("span", { class: "ml-auto" }, kbd(keyText("Ctrl+\\")))),
  );

  // ---- State ---------------------------------------------------------------------
  function open(p: PanelId, on: boolean) {
    // Asking for a panel brings the panels back.
    if (on) bare = false;
    if (p === "browser" && float) floated = on;
    else if (wanted(p) !== on) {
      if (p === "dock" && !hasTool()) (saved.docks ??= {})[ws] = on;
      else (saved.open ??= {})[p] = on;
      save();
    }
    layout();
  }
  function setWs(id: WorkspaceId) {
    const was = barHeight(),
      dockWas = wanted("dock");
    ws = id;
    staged = false;
    showMain();
    if (barHeight() !== was || wanted("dock") !== dockWas) layout();
    railTabs.select(id);
    tellRail();
    const now = workspace(id);
    for (const s of sections) s.el.hidden = !now.browser.includes(s.part);
    inspectorTabs.enter(id);
    dockTabs.enter(id);
    shortcuts.replaceChildren(...now.dock.map((name) => button({ variant: "ghost", size: "sm", cmd: o.tabCmd, args: "dock:" + name, attrs: { title: t("Open {name} in the bottom panel", { name: tabName(name) }), data: { tab: name } } }, tabName(name))));
    // The item's name, where the workspace is about one and has no picker that names it.
    about.hidden = !now.items.length || now.browser.includes("picker");
    flag(root, "ws", id);
    html.dataset.studioWs = id;
    crumb.textContent = now.label;
    wsNow.set(id);
  }
  /** F6: the first control of the next region that has one (Shift+F6: the one before); in the browser and the rail the
   *  list, not the buttons of the head before it. */
  function focusRegion(by: 1 | -1) {
    const order = [top, rail, browser, viewport, transport, inspector, dock, status].filter((r) => !r.hidden && tabbables(r).length);
    if (!order.length) return;
    const at = order.findIndex((r) => r.contains(document.activeElement));
    const to = at < 0 ? (by > 0 ? 0 : order.length - 1) : (at + by + order.length) % order.length;
    const stops = tabbables(order[to]);
    (stops.find((e) => e !== ask && e !== link && e !== project) ?? stops[0]).focus();
  }

  setWs(ws);
  layout();
  addEventListener("resize", layout);
  new ResizeObserver(report).observe(viewport);

  return {
    root,
    top,
    rail,
    browser,
    viewport,
    transport,
    inspector,
    dock,
    status,
    /** The top bar's own places: the item's name and what it is, and the row of buttons. */
    title: { name, sub },
    /** The top bar's left end (the running task) and its row of buttons. */
    lead,
    tools,
    /** The corner index.html brought, with #mute, among those buttons; null on a page without it. */
    corner,
    section,
    tabs: tabsOf,
    popover,
    pop: (id: string) => pops.get(id),
    closeFloating,
    /** The workspace now (a signal: reading it in a store effect follows it). */
    ws: wsNow as Read<WorkspaceId>,
    setWs,
    /** A panel is on screen now. */
    seen: (p: PanelId) => seenNow[p] as Read<boolean>,
    open,
    /** The rail with or without its labels; kept. */
    labels(on = root.dataset.rail === "icons") {
      saved.labels = on;
      save();
      layout();
    },
    /** Hide every panel, or bring them back as they were. */
    bare(on = !bare) {
      bare = on;
      layout();
      return bare;
    },
    /** Somebody took the keys or gave them back (apps/studio/arenas/hands.ts): the panels fold away meanwhile, and a layer
     *  opened then closes with it. */
    capture(on: boolean) {
      captured = on;
      if (on) kept = [...stack];
      else for (const id of stack.filter((x) => !kept.includes(x))) pops.get(id)!.set(false);
      layout();
    },
    /** The workspace page `id` of the main region: its pane, made the first time it is asked for. */
    main(id: MainPage, label: string) {
      let el = mains.get(id);
      if (!el) {
        el = h("section", { class: "sh-main sh-panel", "aria-label": label, hidden: true, data: { main: id, pane: id } });
        mains.set(id, el);
        viewport.append(el);
        showMain();
      }
      return el;
    },
    /** Put a control over the picture, after the main pages. */
    over: (el: HTMLElement) => viewport.append(el),
    /** The main page on screen, or null while the picture shows. */
    mainNow: mainNow as Read<MainPage | null>,
    /** Show the stage where the workspace has a page of its own, or that page again. */
    stage(on: boolean) {
      staged = on;
      layout();
    },
    /** An effect or a room is on the timeline, or no longer: Thư viện VFX has the transport row, and the picture, only then.
     *  `arriving`: it has the row, and is not in the picture yet. `clips`: who stands on the stage has clips to play there. */
    playing(on: boolean, arriving = false, clips = false) {
      if (playing === on && coming === arriving && clip === clips) return;
      playing = on;
      coming = arriving;
      clip = clips;
      layout();
    },
    focusRegion,
    layout,
    /** The cell's box now. */
    box: () => viewport.getBoundingClientRect(),
  };
}
