// The reference effects of 00GameDevs (MIT) and Eteru (Apache-2.0) in a room of their own (docs/roadmap.md loop V3): each
// is loaded with the browser's import() when picked (vendors.ts), byte for byte, and drawn in the room's viewport the way
// its author draws it: 00GameDevs' with no tone mapping and no bloom, Eteru's through its film pass. Reference only:
// "Tham khảo, không phải hiệu ứng của dự án này".
// Files are served in dev and preview only (tools/vite-vfx-vendor.ts).
// The page of the "Thư viện VFX" workspace (libraryPanel, below; Studio v2 V4, in the main region since UX11): the
// cards with their thumbnails (one atlas, tools/studio/vfx-thumbs.mjs) and the project's test rooms in one grid, a search
// that ignores accents, the groups in the browser, the chosen card's details in the inspector, "Thử trên sân" and "Đặt vào
// cảnh" for the effects of vfx-scene-ok.json: where one was placed is the project's (placed.ts, scene.ts).
import { loadOther, otherWords, t } from "../lang";
import * as T from "three";
import { base, sceneOk } from "virtual:vfx-vendor";
import type { VendorEntry, VendorSource } from "./adapters/vendor";
import { entries, loadEffect, SOURCES, type Build, type Source } from "./vendors";
import { GROUPS, meaningsOf, shotOf } from "./shots";
import { ELEMENTS, elementsOf, goesOn, type Element } from "./tags";
import { isTweaked, tweakOf } from "./tweaks";
import { tweakPanel } from "./library-tweaks";
import type { LabHost } from "./labhost";
import { followOf } from "./follow";
import { ANCHORS, bestAnchor, bladeOn, hasBlade, lightCount, placeEffect, socketsOf, weaponHand, type Anchor, type AnchorKind, type PlaceHost, type Placed } from "./place";
import { beginsAt, newId, startOf } from "../project/laid";
import { PER_CLIP, placements, SCALE, tooMany, type Placement } from "./placed";
import { placeStep, startStep } from "./steps";
import { drawn, type SceneEffects } from "./scene";
import type { EffectCost } from "../perf";
import type { Cast, RoomInfo } from "../../../packages/project-api/effects";
import { needPicture } from "../../../packages/renderer/covered";
import { LAST, nothingStays } from "../motions/last";
import { STAGE_ITEM } from "../workspaces";
import { onKept, projectKey } from "../project/storage";
import { finds, fold, written, type Written } from "../ui/find";
import { thumbGrid } from "../ui/thumbgrid";
import { h } from "../ui/dom";
import { button, offWhy } from "../ui/button";
import { laidRow } from "../ui/laidrow";
import { numberField, numbersField, searchField, selectField } from "../ui/field";
import { emptyState } from "../ui/bits";
import { icon } from "../ui/icons";
import { failure } from "../ui/chunks";
import { commands } from "../ui/commands";
import { history } from "../ui/history";
import { fpsOf } from "../timeline";
import { offer } from "../ui/palette";
import { int } from "../ui/table";

export const REFERENCE = t("Reference, not an effect of this project");
// The atlas's index, served beside the atlas (dev: vendor/thumbs from the tree; preview: tools/vite-vfx-thumbs.ts). Read
// when this chunk loads, not imported: until then the page holds nothing of vendor/.
interface Thumbs {
  columns: number;
  three: string;
  effects: { id: string; cell: number }[];
}
const NO_THUMBS: Thumbs = { columns: 1, three: "?", effects: [] };
const sheet = (from: Source) => `${base}thumbs/${SOURCES[from].sheet}`;
const thumbsOf = async (from: Source): Promise<Thumbs> =>
  base
    ? fetch(`${base}thumbs/${SOURCES[from].index}`)
        .then((r) => (r.ok ? (r.json() as Promise<Thumbs>) : NO_THUMBS))
        .catch(() => NO_THUMBS)
    : NO_THUMBS;
const THUMBS = Object.fromEntries(await Promise.all((Object.keys(SOURCES) as Source[]).map(async (from) => [from, await thumbsOf(from)]))) as Record<Source, Thumbs>;

/** The catalogue, for window.__studio.vfx.catalog(). */
export const list = () =>
  entries.map((e) => {
    const [label, , , shot] = shotOf(e);
    return {
      ...e,
      origin: e.from === "studio" ? ("library" as const) : ("vendor" as const),
      label,
      group: GROUPS[e.category] ?? e.category,
      note: e.from === "studio" ? SOURCES.studio.name : REFERENCE,
      shot,
      follows: !!followOf(e),
    };
  });

export interface VendorRoom extends LabHost {
  select(id: string): Promise<void>;
  /** For the tests: the effect's group is an Object3D of the app's own three (one three for app and effect). */
  own(): { group: boolean };
  /** Draw the room without the effect (on) or with it again (off), to compare with the empty stage. */
  blank(on: boolean): void;
}

/** The effect the reference room shows, who follows it, and the effects its two buttons step through: those the grid lists
 *  (libraryPanel). */
let shownNow: VendorSource | null = null,
  onShown: ((id: string) => void) | null = null,
  inTurn: () => string[] = () => [];

export function vendorRoom(): VendorRoom {
  let source: VendorSource | null = null;
  let select: (id: string) => Promise<void> = async () => {};
  let leave = () => {};
  let view: { draw(): void } | null = null;
  return {
    id: "vendor",
    title: t("Reference effects"),
    async mount(_el, ctx) {
      const { gl, camera } = ctx.view;
      // gallery.mjs's sky and sun and its long lens range for the giant effects. Studio v3 N3: on the shared stage
      // instead of the gallery's dark floor grid and plain background, drawn as the main scene draws it (every room's
      // stage goes through `look`): the room has no tone mapping and no bloom of its own, so the effect still looks as
      // in the gallery.
      camera.fov = 42;
      camera.near = 0.07;
      camera.far = 1700;
      camera.updateProjectionMatrix();
      const scene = new T.Scene(),
        sky = new T.HemisphereLight(0xfff4e5, 0x547cbb, 1.3),
        sun = new T.DirectionalLight(0xfff6e6, 2);
      sun.position.set(4, 7, 3);
      scene.add(sky, sun);
      // The gallery's grid stood 4 cm under the ground the effects stand on, and was lines: it hid nothing under the
      // ground, where the volumes of the vendor's fire-explosion, energy-burst and shock-wave effects reach (audit row 11).
      const stage = ctx.stage.dress(scene, { ground: -0.04, solid: false });
      const look = new T.Vector3();
      function home() {
        if (!source) return;
        const [, h, r, , yaw = 0.44, pitch = 0.28] = shotOf(source.entry);
        look.set(0, h, 0);
        camera.position.setFromSphericalCoords(r / Math.min(1, camera.aspect / (source.entry.from === "studio" ? 1.45 : 1)), Math.PI / 2 - pitch, yaw).add(look);
        camera.lookAt(look);
      }
      view = ctx.view;
      ctx.view.set({ draw: () => source?.render(), resize: home });
      const step = (by: number) => {
        const now = source?.entry.id ?? "",
          listed = inTurn(),
          ids = listed.length > 1 && listed.includes(now) ? listed : entries.map((e) => e.id);
        void select(ids[(ids.indexOf(now) + by + ids.length) % ids.length]);
      };
      ctx.command("room.prev", t("Previous effect"), () => step(-1));
      ctx.command("room.next", t("Next effect"), () => step(1));
      // U1.2 (Library L1-L2): each pick carries a sequence number. Files load side by side; a pick that a newer one has
      // overtaken stops when its file comes, before it shows anything, and the swaps run one at a time, so the last card
      // picked is always the one shown. A file that does not load clears "Đang tải" and rejects.
      let seq = 0,
        swaps: Promise<void> = Promise.resolve();
      select = async (id) => {
        const mine = ++seq;
        const entry = entries.find((e) => e.id === id);
        if (!entry) throw Error(t("There is no reference effect {id}", { id }));
        ctx.progress(t("Loading {name}…", { name: entry.name }));
        let build: Build;
        try {
          build = await loadEffect(entry);
        } catch (e) {
          if (mine !== seq) return;
          ctx.progress(null);
          throw e;
        }
        const run = swaps.then(() => (mine === seq ? show(entry, build) : undefined));
        swaps = run.catch(() => {});
        return run;
      };
      const show = async (entry: VendorEntry, build: Build) => {
        const id = entry.id;
        const old = source;
        old?.dispose();
        // Drawn in dark ink for paper (the gallery gave it a cream page): Sáng, whatever the room's Sân says, and no
        // floor, which is dark in both modes: the ink lies on the light cyclorama, as on the page (audit row 11).
        const ink = id === "comic-ink-arcs";
        stage.hold?.(ink ? "light" : null);
        stage.floor(!ink);
        // Eteru's stones and spikes come up out of the ground and go back into it: its floor hides them there, as the
        // scene's and the author's own do.
        stage.solid?.(entry.from !== "00gamedevs");
        source = build(scene, gl, camera, () => ctx.view.draw());
        home();
        ctx.progress(null);
        await ctx.swap(old, source);
        // The card's name, page and licence are in Hiệu ứng (libraryPanel).
        shownNow = source;
        onShown?.(id);
      };
      await select((ctx.initial as { id?: string } | undefined)?.id ?? entries[0].id);
      leave = () => {
        source?.dispose();
        source = null;
        shownNow = null;
      };
    },
    unmount() {
      leave();
    },
    sources: () => (source ? [source] : []),
    state: () => ({ id: source?.entry.id ?? null }),
    select: (id) => select(id),
    own: () => ({ group: source?.own() ?? false }),
    blank(on) {
      source?.blank(on);
      view?.draw();
    },
  };
}

// ---- The library's page (Studio v2 V4; UX11: in the main region, with the test rooms) ----------------------------------

type Entry = ReturnType<typeof list>[number];
/** A card of the grid: a reference effect, or a test room of the project. `key` tells them apart ("room:<id>"). */
type Card = { key: string; id: string; label: string; group: string; words: string[]; own: Written; hay: Written } & ({ fx: Entry; cell: number } | { room: RoomInfo; cmd: string });
/** V3: what the chips over the grid ask of an effect; one value of a kind at a time, "" for any. */
const PLAYS = { once: t("Plays once"), on: t("Continuous") };
const FILTERS = {
  element: { label: t("Element"), of: (e: Entry): string[] => elementsOf(e), values: Object.entries(ELEMENTS) as [Element, string][] },
  plays: { label: t("How it plays"), of: (e: Entry): string[] => [goesOn(e) ? "on" : "once"], values: Object.entries(PLAYS) },
  source: { label: t("Source"), of: (e: Entry): string[] => [e.from], values: Object.entries(SOURCES).map(([id, s]) => [id, s.name]) },
  // Two that go together, so each is a kind of its own, in one group (HU20).
  own: { label: t("Show only"), of: (e: Entry): string[] => (isOwn(e) ? ["yes"] : []), values: [["yes", t("In this project")]] },
  move: { label: t("Show only"), of: (e: Entry): string[] => (followOf(e) ? ["yes"] : []), values: [["yes", t("Follows the move")]] },
};
type Filter = keyof typeof FILTERS;
/** The project has something of its own in it: it is placed on a character, or its settings are changed. */
const isOwn = (e: Entry) => isTweaked(e.id) || [...placements().values()].some((p) => p.effect === e.id);
/** A number stays on the line of its unit. */
const gpuLine = ([middle, most]: [number, number]) => t("{middle} ms, {most} ms at most", { middle, most }).replaceAll(" ms", "\u00a0ms");
/** Over 2 ms of GPU time seen close, and no lighter version of it that is under (tools/studio/vfx-cost.mjs). */
const heavy = (e: Entry) => !!e.gpu && e.gpu[1] > 2 && !e.sceneDetail;
/** How long the effect plays, at the speed the user gave it. */
const lengthOf = (e: Entry) => `${+(e.seconds / (tweakOf(e.id).rate ?? 1)).toFixed(2)} s`;
const CELL = { width: 164, height: 92 },
  CAPTION = 44;
const ROOMS_GROUP = "rooms";
const OK = new Set<string>(sceneOk.ok);
const PROJECT_THREE = `0.${T.REVISION}.0`;
const sha12 = (e: { sha256: string }) => e.sha256.slice(0, 12);
/** Where the library was left in this project, in this browser. */
const LEFT = projectKey("library");
const costLine = (c: EffectCost) =>
  [...(c.whole ? [t("For the whole picture:")] : []), t("{calls} draw calls, {triangles} triangles, {programs} programs", { calls: int(c.calls), triangles: int(c.triangles), programs: int(c.programs) }), ...(c.linked ? [t("({linked} new programs while measuring)", { linked: c.linked })] : [])].join(" ");

/** What the player lends the panel (apps/studio/vfx/player.ts). */
export interface LibraryCtx {
  /** The main region's page: the search and the grid. */
  main: HTMLElement;
  /** The browser: the groups. */
  browser: HTMLElement;
  inspector: HTMLElement;
  rooms: readonly RoomInfo[];
  casts: readonly Cast[];
  /** The project uses the reference library: its cards are in the grid. */
  reference: boolean;
  place: PlaceHost;
  /** The placed effects on the stage; null in a project without the reference library. */
  scene: SceneEffects | null;
  /** The item on the stage. */
  item(): string;
  /** Play one of its clips. */
  play(clip: string): void;
  /** Frames a second of one of its clips. */
  fps(clip?: string): number;
  /** Whether the timeline is held on a frame. */
  held(): boolean;
  /** Back to where the effect was asked for: what the button of the message after it is placed says and does. */
  back(): { label: string; run(): void } | null;
  /** Play the clip on the stage from its start, unless it is held on a frame. */
  begin(): void;
  /** Open the reference room on one effect, or switch the open one. */
  shelf(id: string): Promise<void>;
  closeRoom(): Promise<void>;
  /** The effect in the reference room was `from` frames long and may have another length now. */
  relength(from: number): void;
  /** The open room's id. */
  room(): string | null;
  /** Show the stage in place of the grid. */
  stage(): void;
  /** The active room source's own cost (perf.ts cost()), measured in the room. */
  roomCost(): EffectCost | null;
  /** The cost of an object in the Studio's scene. */
  cost(root: T.Object3D): EffectCost | null;
  /** Says it, with a button or not; returns what takes the message away. */
  toast(text: string, o?: { action?: { label: string; run(): void } }): () => void;
}

const frames = (n: number) => new Promise<void>((r) => (function go(k: number) { requestAnimationFrame(() => (k > 1 ? go(k - 1) : r())); })(n));

/** With a filter on, `data-left` marks the groups that still have effects: they stand out from those with none. */
const GROUP =
  "vx-group flex h-8 w-full items-center justify-between gap-2 rounded-lg px-3 text-left font-sans text-sm text-dim hover:bg-hover hover:text-fg aria-pressed:bg-tint aria-pressed:font-medium aria-pressed:text-accent not-aria-pressed:data-left:font-medium not-aria-pressed:data-left:text-fg";
const HEAD = "m-0 font-sans text-xs font-semibold text-dim";
/** The chips of every kind run on in one flow (their groups are `contents`), so a kind that breaks leaves no line of its own;
 *  the last of a kind keeps the next one 16 px away. */
const CHIP =
  "vx-chip last:mr-3 inline-flex h-6 min-h-6 w-auto flex-none cursor-pointer items-center rounded-pill border border-solid border-line bg-transparent px-2 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-transparent aria-pressed:bg-tint aria-pressed:text-accent aria-pressed:shadow-glow aria-pressed:hover:shadow-mark-hover";
const NOTE = "m-0 text-xs text-dim";

export function libraryPanel(ctx: LibraryCtx) {
  const cells = new Map(Object.values(THUMBS).flatMap((s) => s.effects.map((t) => [t.id, t.cell])));
  const effects: Card[] = ctx.reference
    ? list().map((e) => ({ key: e.id, id: e.id, label: e.label, group: e.category, fx: e, cell: cells.get(e.id) ?? -1, words: [e.id, e.name, e.label, e.group], own: written(""), hay: written("") }))
    : [];
  const rooms: Card[] = ctx.rooms
    .filter((r) => r.ready)
    .map((r) => ({
      key: "room:" + r.id,
      id: r.id,
      label: r.title,
      group: ROOMS_GROUP,
      room: r,
      cmd: ctx.casts.some((c) => c.id === r.id) ? "vfx.cast." + r.id : "vfx.room.open",
      words: [t("Test room"), r.id, r.title, r.range, r.topics, ...(r.id === "studio-spells" ? entries.filter((e) => e.from === "studio").map((e) => shotOf(e)[0]) : [])],
      own: written(""),
      hay: written(""),
    }));
  const cards = [...effects, ...rooms];
  /** What each card is found by: its own words, in both languages, and what they mean. */
  const index = () => {
    for (const c of cards) {
      const own = c.words.flatMap((w) => [w, otherWords(w)]).join(" ");
      c.own = written(own);
      c.hay = written(own + " " + meaningsOf(fold(own)));
    }
  };
  index();
  const atlas = sheet("00gamedevs");
  /** A source's sheet, and how many cells it has across and down. */
  const sheetOf = (from: Source) => {
    const { columns, effects: all } = THUMBS[from],
      rows = Math.ceil(all.length / columns) || 1;
    return { url: sheet(from), columns, rows };
  };
  const costs = new Map<string, EffectCost>();
  const pictures = roomPictures();
  let query = "",
    group = effects.length ? "" : ROOMS_GROUP,
    filters: Partial<Record<Filter, string>> = {},
    picked: Card | null = null,
    /** U1.2: the card whose file did not load, and why. */
    failed: { id: string; error: unknown } | null = null,
    /** The placed effect the controls are for, one of the chosen card's; null: they are for the next one. */
    chosen: string | null = null;
  const anchor: Anchor = { kind: "pos", offset: [0, 0, 0], scale: 1 };
  /** The user chose where: until then the anchor is the best the subject has. */
  let anchored = false;
  const placedNow = (): Placement | undefined => (chosen ? placements().get(chosen) : undefined);
  const gone = () => !placedNow();
  /** The chosen one as it stands in the scene, once it is built. */
  const standing = () => (chosen ? (ctx.scene?.get(chosen)?.p ?? null) : null);
  const sceneCosts = new Map<string, EffectCost>();

  // ---- The main region: search and grid ----
  const metaOf = (c: Card) =>
    "room" in c ? c.room.topics : [isTweaked(c.id) && t("Changed"), c.fx.group, lengthOf(c.fx), costs.get(c.id) && t("{calls} draw calls", { calls: int(costs.get(c.id)!.calls) })].filter(Boolean).join(" · ");
  /** Show one cell of a picture that many cards share. */
  const showCell = (el: HTMLElement, sheet: string, cell: number, columns: number, rows: number) => {
    const at = (n: number, of: number) => (of > 1 ? (n / (of - 1)) * 100 : 0) + "%";
    el.classList.add("has-atlas");
    el.style.backgroundImage = `url("${sheet}")`;
    el.style.backgroundSize = `${columns * 100}% ${rows * 100}%`;
    el.style.backgroundPosition = `${at(cell % columns, columns)} ${at(Math.floor(cell / columns), rows)}`;
  };
  const thumbOf = (c: Card) => {
    const thumb = h("span", { class: "vx-thumb", "aria-hidden": "true" });
    if ("room" in c) {
      const url = pictures.get(c.id),
        p = c.room.picture;
      if (url) thumb.append(h("img", { class: "size-full object-cover", src: url, alt: "" }));
      else if (p) showCell(thumb, p.sheet, p.cell, p.columns, p.rows);
      else if (c.id === "studio-spells" && cells.has("studio-nhat-lang")) {
        const s = sheetOf("studio");
        showCell(thumb, s.url, cells.get("studio-nhat-lang")!, s.columns, s.rows);
      } else thumb.append(icon("sparkles"));
    } else if (c.cell >= 0) {
      const s = sheetOf(c.fx.from);
      showCell(thumb, s.url, c.cell, s.columns, s.rows);
    }
    return thumb;
  };
  const grid = thumbGrid<Card>({
    label: rooms.length ? t("Effects and test rooms") : t("Reference effects"),
    cell: CELL,
    caption: CAPTION,
    gap: 12,
    key: (c) => c.key,
    empty: rooms.length ? t("No effect or room matches.") : t("No effect matches."),
    card: (c) =>
      h(
        "div",
        { class: "vx-card", data: "room" in c ? { hook: "card", room: c.id } : { hook: "card", fx: c.id, group: c.group }, title: "room" in c ? `${c.label} · ${c.room.topics}` : `${c.label} · ${c.fx.name}\n${c.fx.note}` },
        thumbOf(c),
        h("span", { data: { hook: "card-name" }, class: "vx-cardname" }, c.label),
        h("span", { data: { hook: "card-meta" }, class: "vx-cardmeta" }, metaOf(c)),
      ),
    // A card already chosen opens: a second click, or Enter again.
    pick: (c) => void (c === picked ? openPicked() : commands.run("lib.pick", c.key)),
  });
  const search = searchField({
    // The library has a shared test room. A project may also bring its own.
    label: rooms.length ? t("Find an effect or a test room") : t("Find an effect"),
    placeholder: rooms.length ? t("Find a name, a group or a test room…") : t("Find a name or a group…"),
    hook: "library-search", class: "ui-input vx-search h-9 max-w-[420px] flex-[1_1_240px]",
    onInput: (text) => void commands.run("lib.search", text),
    results: () => grid.cursor(),
  });
  // An English page has the Vietnamese words from the first look at the search on.
  search.addEventListener("focus", () => void loadOther().then((came) => came && (index(), filter())), { once: true });
  const matching = (kind: Filter, value: string) => effects.filter((c) => "fx" in c && FILTERS[kind].of(c.fx).includes(value));
  const title = h("h2", { class: "m-0 truncate font-sans text-lg font-semibold text-fg" }),
    count = h("output", { data: { hook: "count" }, class: "vx-count text-sm text-dim tabular-nums" }),
    chips = new Map<string, HTMLButtonElement>(),
    // Beside the count, where the search box makes room for it: among the chips it took a line of its own, and the grid moved.
    clear = button({ variant: "ghost", size: "sm", cmd: "lib.filter.clear", attrs: { class: "w-auto flex-none" } }, t("Clear the filters")),
    filterRow = h(
      "div",
      { class: "vx-filters flex flex-wrap items-center gap-x-1 gap-y-1.5", data: { hook: "library-filters" } },
      ...[...new Set(Object.values(FILTERS).map((f) => f.label))].map((name) =>
        h(
          "div",
          { class: "contents", role: "group", "aria-label": name },
          ...(Object.keys(FILTERS) as Filter[]).filter((kind) => FILTERS[kind].label === name).flatMap((kind) => FILTERS[kind].values.flatMap(([value, label]) => {
            const n = matching(kind, value).length;
            // What the project has comes and goes while the page is open.
            if (!n && (kind !== "own" || !effects.length)) return [];
            const b = button({ variant: "bare", cmd: "lib.filter", args: { kind, value }, attrs: { class: CHIP, data: { filter: `${kind}:${value}` }, "aria-pressed": "false", title: `${label}: ${n}` } }, label);
            chips.set(`${kind}:${value}`, b);
            return [b];
          })),
        ),
      ),
    ),
    referenceNote = t("{REFERENCE}. Needs the Studio's own server: a static copy does not have them.", { REFERENCE }),
    studioNote = t("Open Test rooms → Celestial Arts to switch between the six moves and compare their layers."),
    note = h("p", { class: NOTE }, referenceNote);
  ctx.main.append(
    h(
      "div",
      { class: "vx-lib flex h-full min-h-0 flex-col gap-3 p-4 font-sans" },
      h("div", { class: "flex flex-wrap items-center justify-between gap-3" }, h("div", { class: "flex min-w-0 items-baseline gap-2" }, title, count, clear), search),
      filterRow,
      note,
      grid.root,
    ),
  );

  // ---- The browser: the groups ----
  const groupButtons = new Map<string, HTMLButtonElement>(),
    asked = (c: Card) => (Object.keys(FILTERS) as Filter[]).every((kind) => !filters[kind] || ("fx" in c && FILTERS[kind].of(c.fx).includes(filters[kind]!)));
  const groupButton = (id: string, label: string, n: number) => {
    const b = button({ variant: "bare", cmd: "lib.group", args: id, attrs: { class: GROUP, data: { group: id || "all" }, "aria-pressed": "false", title: `${label}: ${n}` } }, h("span", { class: "truncate" }, label), h("small", { class: "text-xs tabular-nums" }, String(n)));
    groupButtons.set(id, b);
    return b;
  };
  const nameOf = (id: string) => (id === ROOMS_GROUP ? t("Test rooms") : id ? GROUPS[id] : t("Every effect"));
  ctx.browser.append(
    h(
      "div",
      { class: "vx-groups flex flex-col gap-1", role: "group", "aria-label": t("Filter by group") },
      rooms.length ? groupButton(ROOMS_GROUP, nameOf(ROOMS_GROUP), rooms.length) : null,
      effects.length ? h("h3", { class: HEAD + " px-3 pt-3 pb-1" }, t("Reference effects")) : null,
      effects.length ? groupButton("", nameOf(""), effects.length) : null,
      ...Object.keys(GROUPS)
        .map((id) => [id, effects.filter((c) => c.group === id).length] as const)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => groupButton(id, nameOf(id), n)),
    ),
  );
  /** Keep the group, the card chosen and where an effect goes on the character for the next visit. */
  function keep() {
    try {
      localStorage.setItem(LEFT, JSON.stringify({ group, card: picked?.key, anchor: { ...anchor, ...(!anchored && { kind: undefined, bone: undefined }) } }));
    } catch {
      // No room: they last as long as the page.
    }
  }
  function putBack() {
    let was: { group?: unknown; card?: unknown; anchor?: Partial<Anchor> } | null = null;
    try {
      was = JSON.parse(localStorage.getItem(LEFT) ?? "null");
    } catch {
      // Unreadable: the library starts as new.
    }
    if (typeof was?.group === "string" && groupButtons.has(was.group)) group = was.group;
    picked = cardOf(String(was?.card)) ?? null;
    if (picked && !inGroup(picked)) group = picked.group;
    const { kind, bone, offset: off, scale: size } = was?.anchor ?? {};
    if (Array.isArray(off) && off.length === 3 && off.every(Number.isFinite)) anchor.offset = off;
    if (Number.isFinite(size)) anchor.scale = Math.min(3, Math.max(0.1, size!));
    if (kind && kind in ANCHORS) Object.assign(anchor, { kind, bone: typeof bone === "string" ? bone : undefined }), (anchored = true);
    offset.set(anchor.offset);
  }
  const inGroup = (c: Card) => (group ? c.group === group : c.group !== ROOMS_GROUP);
  /** The card of the room or the effect on the stage. */
  const onStage = () => {
    const id = ctx.room();
    return id ? cardOf(id === "vendor" ? (shownNow?.entry.id ?? "") : "room:" + id) : undefined;
  };
  /** The group one is in: the one chosen, or that of what is on the stage when it is of another. */
  function mark() {
    const c = onStage(),
      here = c && !inGroup(c) ? c.group : group;
    for (const [id, b] of groupButtons) b.setAttribute("aria-pressed", String(id === here));
  }
  /** What the grid shows. Without a word, "all" is the effects; a search with no group reads the rooms too, and lists first
   *  the cards that have the words themselves. */
  const listed = () => {
    const words = query.trim(),
      wanted = finds(words),
      found = cards.filter((c) => ((words && !group) || inGroup(c)) && (group === ROOMS_GROUP || asked(c)) && wanted(c.hay));
    return [...found.filter((c) => wanted(c.own)), ...found.filter((c) => !wanted(c.own))];
  };
  function filter() {
    const words = query.trim(),
      shown = listed(),
      rooms = group === ROOMS_GROUP,
      filtered = !rooms && Object.values(filters).some(Boolean);
    grid.set(shown);
    grid.select(picked?.key ?? null);
    title.textContent = nameOf(group);
    count.textContent = words || filtered ? t("{n} results", { n: shown.length }) : String(shown.length);
    note.hidden = filterRow.hidden = rooms;
    note.textContent = filters.source === "studio" ? studioNote : referenceNote;
    clear.hidden = !filtered;
    for (const [key, b] of chips) b.setAttribute("aria-pressed", String(filters[key.slice(0, key.indexOf(":")) as Filter] === key.slice(key.indexOf(":") + 1)));
    // A group says how many of its effects the filters leave.
    for (const [id, b] of groupButtons) {
      if (id === ROOMS_GROUP) continue;
      const left = effects.filter((c) => (!id || c.group === id) && asked(c)).length;
      b.querySelector("small")!.textContent = String(left);
      b.title = `${nameOf(id)}: ${left}`;
      b.toggleAttribute("data-left", filtered && left > 0);
    }
    mark();
  }
  /** What the project has of its own, by id: read again when something is placed, changed or taken back. */
  let mine = matching("own", "yes").map((c) => c.id).join();
  function ownAgain() {
    const now = matching("own", "yes"),
      ids = now.map((c) => c.id).join();
    if (ids === mine) return;
    mine = ids;
    const b = chips.get("own:yes");
    if (b) b.title = `${b.textContent}: ${now.length}`;
    if (!filters.own || group === ROOMS_GROUP) return;
    // It may come from an undo, an agent or another window: whoever reads the list stays where they are in it.
    const top = grid.root.scrollTop;
    filter();
    grid.root.scrollTop = top;
  }
  onKept((name) => name === "effectTweaks" && ownAgain());
  /** Something came on the stage or left it. One that the grid does not list (Ctrl+K, a note, the next effect) brings the
   *  grid to its group, so its card is there on the way back. */
  function follow() {
    const c = onStage();
    if (!c || listed().includes(c)) return mark();
    group = c.group;
    query = search.value = "";
    filters = {};
    filter();
  }

  // ---- Inspector: the picked card ----
  const props = h("div", { data: { hook: "card-facts" }, class: "vx-cardprops flex flex-col gap-4 font-sans" });
  ctx.inspector.prepend(props);
  const anchorSelect = selectField({
    label: t("Anchor"),
    value: anchor.kind,
    options: (Object.keys(ANCHORS) as AnchorKind[]).map((k) => ({ value: k, label: ANCHORS[k] })),
    onChange: (v) => void commands.run("lib.anchor", { kind: v }),
  });
  const boneSelect = selectField({ label: t("Bone"), options: [], onChange: (v) => void commands.run("lib.anchor", { bone: v }) });
  const followNote = h("p", { class: NOTE, data: { hook: "follows" } }),
    moveOption = [...anchorSelect.select.options].find((o) => o.value === "clip")!;
  const offset = numbersField({ label: t("Offset (m)"), value: anchor.offset, onInput: (v) => v.forEach((value, i) => value !== anchor.offset[i] && void commands.run("lib.anchor", { offset: i, value })) });
  const scale = numberField({ label: t("Scale"), ...SCALE, step: 0.05, value: 1, onInput: (v) => void commands.run("lib.anchor", { scale: v }), onCommit: () => history.seal(), gone });
  /** The anchors the subject on the stage has for the effect, and its bones. */
  function fillAnchors(e: Entry) {
    const names = socketsOf(ctx.place).map((b) => b.name),
      blade = hasBlade(ctx.place),
      follows = followOf(e),
      has: Record<AnchorKind, boolean> = { clip: !!follows && !!ctx.place.bones?.().length, pos: true, tip: blade, hilt: blade && (!!ctx.place.hilt || !!bladeOn(ctx.place)), socket: names.length > 0 };
    // Few effects can follow a move: the others do not offer it.
    if (follows) anchorSelect.select.prepend(moveOption);
    else moveOption.remove();
    for (const o of anchorSelect.select.options) o.disabled = !has[o.value as AnchorKind];
    anchorSelect.select.title = blade ? "" : t("Blade tip and Hilt are for a fighter with its sword on the stage");
    // The move itself is the best place for an effect that can follow it; one that cannot goes where the others do.
    if (!placedNow()?.anchor && (!anchored || (anchor.kind === "clip" && !has.clip))) {
      anchored = false;
      // These spells open on the floor. Keep an explicit socket when the user has chosen one.
      anchor.kind = e.from === "studio" ? "pos" : bestAnchor(ctx.place, has.clip).kind;
    }
    anchorSelect.select.value = anchor.kind;
    boneSelect.select.replaceChildren(...names.map((n) => h("option", { value: n }, n)));
    if (!names.includes(anchor.bone ?? "")) anchor.bone = weaponHand(names);
    if (anchor.bone) boneSelect.select.value = anchor.bone;
    // A volley leaves the hand chosen here.
    boneSelect.root.hidden = anchor.kind !== "socket" && !(anchor.kind === "clip" && follows === "shots");
    boneSelect.select.disabled = !names.length;
    followNote.hidden = anchor.kind !== "clip";
    followNote.textContent = followNote.hidden ? "" : followsLine(e);
  }
  /** What an effect that follows the move does there, and what it found in the clip that plays. */
  function followsLine(e: Entry) {
    const kind = followOf(e)!,
      n = placedNow()?.effect === e.id ? standing()?.follow?.found : undefined;
    if (n === null) return t("Play a move of this character: the effect follows it.");
    if (n === 0) return { blade: t("This clip has no swing to follow."), shots: "", steps: t("No foot comes down in this clip.") }[kind];
    if (n) return { blade: t("Swings it follows in this clip: {n}.", { n }), shots: t("Throws in this clip: {n}.", { n }), steps: t("Steps it follows in this clip: {n}.", { n }) }[kind];
    return {
      blade: t("The trail runs along the character's own blade, on each swing of the clip that plays."),
      shots: t("It leaves the hand at each blow of the clip that plays, and flies at the target dummy or five metres ahead."),
      steps: t("It comes where and when a foot lands in the clip that plays."),
    }[kind];
  }
  /** What a clip is called: its label while it plays, its name otherwise. */
  const clipWords = (name: string) => ((c) => (c?.name === name && c.label) || name)(ctx.place.clip?.());
  /** The frame it begins at, counted as the clip is that it is on. */
  const frameOf = (p: Placement) => startOf(p, ctx.fps(p.clip));
  /** From which frame of which clip the chosen one plays. What follows the move begins with the move. */
  let start: { key: string; field: ReturnType<typeof numberField> } | null = null;
  function whenRows(p: Placement): Node[] {
    const now = ctx.scene!.now().clip,
      names = [...new Set([p.clip, now].filter((n): n is string => !!n && n !== LAST))];
    const plays = selectField({
      label: t("Plays on"),
      hook: "placed-clip",
      value: p.clip ?? "",
      options: [...names.map((n) => ({ value: n, label: clipWords(n) })), { value: "", label: t("Every clip") }],
      onChange: (v) => void commands.run("lib.start", { clip: v }),
    }).root;
    if (!p.clip || anchor.kind === "clip") return [plays];
    // The bar tells how long its clip is; of another clip only that it is long enough for the frame chosen.
    const c = ctx.place.clip?.(),
      last = c?.name === p.clip ? Math.max(1, Math.round(c.dur * fpsOf(c)) - 1) : Math.max(60, frameOf(p)),
      key = `${chosen}|${p.clip}|${last}`;
    if (start?.key !== key)
      start = { key, field: numberField({ label: t("Starts at frame"), hook: "placed-frame", min: 0, max: last, step: 1, value: frameOf(p), onInput: (frame) => void commands.run("lib.start", { frame }), onCommit: () => history.seal(), gone }) };
    start.field.set(frameOf(p));
    const here = button({ variant: "ghost", size: "sm", cmd: "lib.start", attrs: { title: t("The effect begins at the frame the timeline shows now") } }, t("Start at the frame shown"));
    offWhy(here, c?.name !== p.clip && t("play its clip first"));
    return [plays, start.field.root, here];
  }
  /** Everything placed on the item that stands on the stage, with its frame and clip. */
  function placedList(): Node | null {
    const mine = [...placements()].filter(([, p]) => p.item === ctx.item());
    if (!ctx.scene || !mine.length) return null;
    const { clip } = ctx.scene.now();
    return h(
      "div",
      { class: "flex flex-col gap-1", role: "group", "aria-label": t("Effects placed on this character"), data: { hook: "placed-list" } },
      h("h4", { class: HEAD }, t("Placed on this character")),
      ...mine.map(([id, p]) => {
        const label = ctx.scene!.labelOf(p.effect),
          why = ctx.scene!.failed(id),
          // One on a cut is there while a chain with the cut plays.
          comes = ctx.scene!.comesOn(p),
          on = comes || (p.clip && clipWords(p.clip)),
          where = !on ? t("every clip") : p.anchor === "clip" ? on : t("{clip}, frame {n}", { clip: on, n: frameOf(p) }),
          // On the clip that plays, its frame says enough.
          brief = comes ? where : p.clip && p.clip !== clip ? clipWords(p.clip) : p.clip && p.anchor !== "clip" ? t("frame {n}", { n: frameOf(p) }) : where;
        return laidRow({
          id,
          label,
          title: why ?? `${label}: ${where}`,
          at: why ? t("not loaded") : brief,
          away: !!p.clip && p.clip !== clip && !comes,
          chosen: id === chosen,
          cmd: "lib.placed",
          out: "lib.unplace",
          outSays: t("Take {label} out of the scene", { label }),
        });
      }),
    );
  }
  const heading = (c: Card, sub: string) => h("div", { class: "flex flex-col gap-1" }, h("h3", { class: "vx-cardtitle m-0 text-lg font-semibold text-fg" }, c.label), h("p", { class: NOTE }, sub));
  /** The card whose details were drawn last. */
  let drawnFor: Card | null = null;
  /** Draw the details again. The control in use keeps the keyboard; one that is gone hands it to what took its place. The
   *  part in use stays where it is on the screen: drawn anew, the details are shorter for a moment, and the panel went up. */
  function drawProps() {
    const at = document.activeElement as HTMLElement | null,
      inside = !!at && props.contains(at),
      panel = props.closest<HTMLElement>('[role="tabpanel"]'),
      top = inside || drawnFor === picked ? (panel?.scrollTop ?? 0) : 0,
      name = inside && at.closest('[role="group"]')?.getAttribute("aria-label"),
      part = () => (name ? props.querySelector(`[role="group"][aria-label="${CSS.escape(name)}"]`)?.getBoundingClientRect().top : undefined),
      was = part();
    draw();
    drawnFor = picked;
    if (panel) {
      panel.scrollTop = top;
      const now = part();
      if (was !== undefined && now !== undefined) panel.scrollTop += now - was;
    }
    if (!inside || document.activeElement === at) return;
    const { cmd, args } = at.dataset,
      same = cmd && [...props.querySelectorAll<HTMLElement>(`[data-cmd="${cmd}"]`)].find((b) => b.dataset.args === args);
    const to = props.contains(at) ? at : same || props.querySelector<HTMLElement>('[data-cmd="lib.unplace"], [data-cmd="lib.place"]');
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ block: "nearest" });
  }
  function draw() {
    const c = picked;
    if (!c) {
      props.replaceChildren(...[emptyState({ icon: icon("library"), say: t("Choose a card to see its details and try it on the stage.") }), placedList()].filter((n) => n !== null));
      return;
    }
    if ("room" in c) {
      const on = ctx.room() === c.id;
      props.replaceChildren(
        heading(c, c.room.summary ? t("Test room · {summary}", { summary: c.room.summary }) : t("Test room")),
        h("p", { class: "m-0 text-sm text-fg" }, t("In the room: {topics}.", { topics: c.room.topics })),
        ...(on ? [] : [h("div", null, button({ variant: "default", cmd: c.cmd, args: c.id }, t("Open the room")))]),
        ...[placedList()].filter((n) => n !== null),
      );
      return;
    }
    const e = c.fx,
      cost = costs.get(c.id),
      viewing = ctx.room() === "vendor" && shownNow?.entry.id === c.id,
      p = placedNow(),
      adjusts = !!e.colors && (viewing || !!p);
    const dl = h("dl", { class: "vx-facts m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs" });
    const row = (k: string, v: Node | string, attr?: string) => dl.append(h("dt", { class: "text-dim" }, k), h("dd", { class: "m-0 min-w-0 wrap-anywhere text-fg", data: attr ? { fact: attr } : {} }, v));
    row(t("Original name"), e.name, "name");
    row(t("Length", "time"), `${lengthOf(e)} · ${e.group}`, "length");
    row(t("Its own cost"), cost ? costLine(cost) : viewing ? t("measuring…") : t("measured when it is tried on the stage"), "cost");
    if (e.gpu) row(t("GPU, seen close"), gpuLine(e.gpu), "gpu");
    if (e.sceneGpu) row(t("GPU, in the scene"), gpuLine(e.sceneGpu), "scene-gpu");
    if (p && sceneCosts.has(e.id)) row(t("In the scene"), costLine(sceneCosts.get(e.id)!), "scene-cost");
    if (e.from === "studio") {
      row(t("Source"), SOURCES.studio.name, "source");
      row("three", PROJECT_THREE, "three");
    } else {
      row(t("Licence"), SOURCES[e.from].licence, "licence");
      row(t("Original page"), h("a", { class: "text-fg underline underline-offset-2 hover:no-underline", href: e.page, target: "_blank", rel: "noopener noreferrer" }, SOURCES[e.from].site + " ↗"), "page");
      row("sha256", h("code", null, sha12(e)), "sha");
      row("three", t("{three} from the vendor, {PROJECT_THREE} in the project", { three: THUMBS[e.from].three, PROJECT_THREE }), "three");
    }
    const kids: (Node | false)[] = [
      heading(c, e.note),
      failed?.id === c.id &&
        h(
          "div",
          { class: "st-loadfail", role: "alert", data: { fail: c.id } },
          h("p", null, t("Could not open {label}.", { label: c.label })),
          failure(failed.error, button({ variant: "outline", size: "sm", cmd: "lib.room", args: c.id }, t("Try again"))),
        ),
      !viewing && h("div", null, button({ variant: "default", cmd: "lib.room", args: c.id }, t("Try it on the stage"))),
      !!e.colors && (adjusts ? tweaks.root : h("p", { class: NOTE }, t("Try it on the stage to change its colours, size and density."))),
    ];
    tweaks.show(adjusts ? e : null);
    const placeIt = button({ variant: "secondary", size: "sm", cmd: "lib.place", attrs: { data: { act: "place" } } }, t("Place it in the scene"));
    offWhy(placeIt, nobody());
    // "Đặt vào cảnh" exists only for the effects that passed tests/vfx-vendor-all.mjs in the Studio's scene.
    if (OK.has(c.id) && ctx.scene) {
      fillAnchors(c.fx);
      scale.set(anchor.scale);
      kids.push(
        h(
          "div",
          { class: "vx-place flex flex-col gap-1", role: "group", "aria-label": t("Place it in the scene") },
          h("h4", { class: HEAD }, t("Place it by the character")),
          anchorSelect.root,
          boneSelect.root,
          followNote,
          offset.root,
          scale.root,
          ...(p ? whenRows(p) : []),
          h(
            "div",
            { class: "flex flex-col gap-1" },
            p
              ? button({ variant: "outline", size: "sm", cmd: "lib.unplace" }, t("Take it out of the scene"))
              : placeIt,
            p && button({ variant: "ghost", size: "sm", cmd: "lib.place", args: { again: true }, attrs: { title: t("One more of the same effect, at the frame the timeline is held at") } }, t("Place it once more")),
            button({ variant: "ghost", size: "sm", cmd: "lib.copy", attrs: { title: t("Copy the effect's name, anchor, offset and scale to the clipboard") } }, t("Copy the settings")),
          ),
          !p && h("p", { class: NOTE }, t("It begins at the frame the timeline is held at, or with the clip while that plays, and is saved with the project.")),
          h("p", { class: NOTE }, t("In the Studio's scene the colours differ from trying it alone, because ACES and bloom are added.")),
          !!c.fx.sceneDetail && h("p", { class: NOTE }, t("In the scene it plays a lighter version, with less fine detail, so that the fight stays smooth.")),
        ),
      );
    } else if (heavy(c.fx)) kids.push(h("p", { class: NOTE }, t("It can only be tried alone on the stage: even its lightest version takes more of the GPU than a fight leaves for one effect.")));
    else kids.push(h("p", { class: NOTE }, t("It can only be tried alone on the stage: this effect has not passed the test in the Studio's scene (tools/studio/vfx-scene-ok.json).")));
    kids.push(h("div", null, button({ variant: "outline", size: "sm", cmd: "agent.ask", args: p ? { placed: chosen } : { effect: c.id }, attrs: { title: p ? t("Ask an agent to change this placed effect") : t("Ask an agent about this effect, or to place it") } }, t("Ask an agent"))));
    // What it is made of and whose it is comes last: over the part above, it sent "Đặt vào cảnh" out of sight at 768 px.
    kids.push(placedList() ?? false, h("div", { class: "flex flex-col gap-1" }, h("h4", { class: HEAD }, t("Details")), dl));
    props.replaceChildren(...kids.filter((k): k is Node => !!k));
  }

  // ---- Actions ----
  const cardOf = (key: string) => cards.find((x) => x.key === key);
  function choose(c: Card) {
    if (picked === c) return;
    picked = c;
    failed = null;
    grid.select(c.key, true);
    take(pickPlaced());
    drawProps();
    keep();
  }
  /** Choose a card; while the reference room is open it shows the card too. */
  async function pick(key: string) {
    const c = cardOf(key);
    if (!c) return false;
    choose(c);
    return "fx" in c && ctx.room() === "vendor" ? view(c.id) : true;
  }
  const openPicked = () => picked && ("room" in picked ? commands.run(picked.cmd, picked.id) : commands.run("lib.room", picked.id));
  /** Show an effect on the stage, in the reference room. */
  async function view(id: string) {
    const c = cardOf(id);
    if (!c || !("fx" in c)) return false;
    choose(c);
    failed = null;
    // U1.2: a file or room that does not load says so in Hiệu ứng, with Thử lại (only for the card still picked).
    try {
      await ctx.shelf(id);
    } catch (e) {
      if (picked === c) {
        failed = { id, error: e };
        drawProps();
      }
      return false;
    }
    if (picked === c) drawProps();
    await measure(c);
    return true;
  }
  /** The cost of the effect on the stage, on its card and in its details. */
  async function measure(c: Card) {
    // The room draws on demand: its first frame may come a little after the file loads.
    let cost: EffectCost | null = null;
    for (let k = 0; k < 10 && !cost && picked === c; k++) {
      await frames(2);
      cost = ctx.roomCost();
    }
    if (!cost || picked !== c) return;
    costs.set(c.id, cost);
    grid.redraw(c.key);
    // Only its line: the control just used keeps its focus.
    const line = props.querySelector('[data-fact="cost"]');
    if (line) line.textContent = costLine(cost);
  }
  // V3: an Eteru effect's own settings. While a slider moves, the effect is built again at most once a frame.
  let coming = 0;
  const tweaks = tweakPanel({
    head: HEAD,
    group: t("VFX library"),
    play(e, tweak) {
      cancelAnimationFrame(coming);
      coming = requestAnimationFrame(() => {
        if (shownNow?.entry.id === e.id) {
          const from = shownNow.frames;
          shownNow.retune?.(tweak);
          ctx.relength(from);
        }
        ctx.scene?.retune(e.id, tweak);
      });
    },
    settled(e) {
      const c = cardOf(e.id);
      if (!c) return;
      ownAgain();
      grid.redraw(c.key);
      const line = picked === c && "fx" in c && props.querySelector('[data-fact="length"]');
      if (line) line.textContent = `${lengthOf(c.fx)} · ${c.fx.group}`;
      if (shownNow?.entry.id === e.id) void measure(c);
    },
    toast: ctx.toast,
  });
  // ---- Effects placed on the character (placed.ts) ----
  /** The chosen card's effect as it is placed on the item: one that plays now before the others. */
  function pickPlaced(): string | null {
    const c = picked;
    if (!c || !("fx" in c)) return null;
    const mine = [...placements()].filter(([, p]) => p.effect === c.id && p.item === ctx.item()),
      clip = ctx.scene?.now().clip;
    return (mine.find(([id]) => id === chosen) ?? mine.find(([, p]) => !p.clip || p.clip === clip || !!ctx.scene?.comesOn(p)) ?? mine[0])?.[0] ?? null;
  }
  /** The controls are for `id` from now on, and say what it has. */
  function take(id: string | null) {
    chosen = id;
    const p = placedNow();
    if (!p) return;
    const best = bestAnchor(ctx.place, !p.frame && !!followOf(entries.find((e) => e.id === p.effect)!), !!p.clip);
    Object.assign(anchor, { kind: p.anchor ?? best.kind, bone: p.bone ?? best.bone, offset: [...p.offset], scale: p.scale });
    offset.set(anchor.offset);
    void sceneCost();
  }
  /** Something of the project's placed effects is another: a project opened, an agent's change, an undo, another clip. */
  let own = false;
  /** The message about the last one placed: one at a time, and gone with it (taken out, undone). */
  let told: { id: string; close(): void } | null = null;
  function changed() {
    if (told && !placements().has(told.id)) told.close(), (told = null);
    ownAgain();
    if (own) return;
    take(pickPlaced());
    drawProps();
  }
  /** Keep a placed effect as it is now, with a step of the history. `quiet`: the controls show it already. */
  function put(id: string, next: Placement | null, step: { label: string; mergeKey?: string }, quiet = false) {
    own = quiet;
    placeStep(id, next, step);
    own = false;
  }
  const nameOfEffect = (id: string) => ctx.scene!.labelOf(placements().get(id)!.effect);
  function unplace(id = chosen) {
    if (!id || !placements().has(id)) return;
    put(id, null, { label: t("{label} taken out of the scene", { label: nameOfEffect(id) }) });
  }
  /** Why nothing can be placed now: an effect belongs to who stands on the stage. */
  const nobody = () => (ctx.item() === STAGE_ITEM ? t("put a model or a character on the stage first") : nothingStays());
  /** Place the chosen effect: at the frame the timeline is held at, or with the clip while that plays. */
  async function place(again = false) {
    const c = picked,
      { scene } = ctx;
    if (!c || !("fx" in c) || !OK.has(c.id) || !scene) return null;
    if (again) chosen = null;
    // The subject may have come, or changed, since the card was drawn.
    fillAnchors(c.fx);
    ctx.stage();
    await ctx.closeRoom();
    const clip = ctx.place.clip?.() ?? null,
      { kind } = anchor,
      held = clip && kind !== "clip" && ctx.held() ? Math.round((ctx.place.now?.()?.t ?? 0) * fpsOf(clip)) : 0,
      was = placedNow(),
      id = chosen ?? newId(),
      next: Placement = {
        ...(was ?? { effect: c.id, item: ctx.item(), ...(clip && kind !== "clip" && { clip: clip.name }), ...beginsAt(ctx.item(), held) }),
        ...(kind === "clip" && beginsAt("", 0)),
        anchor: kind,
        ...((kind === "socket" || kind === "clip") && anchor.bone && { bone: anchor.bone }),
        offset: [...anchor.offset],
        scale: anchor.scale,
      };
    if (tooMany(next, id)) {
      ctx.toast(t("At most {n} effects play on one clip. Take one out first.", { n: PER_CLIP }));
      return null;
    }
    chosen = id;
    put(id, next, { label: t("{label} placed in the scene", { label: c.label }) });
    // Built when it is first on: out of sight, so nothing flickers.
    await frames(2);
    await scene.settled();
    const p = scene.get(id)?.p;
    if (!p) return null;
    // While the clip plays it starts again: in the middle of a long one nothing would show until it came round.
    ctx.begin();
    void sceneCost();
    told?.close();
    const close = ctx.toast(
      kind === "clip"
        ? t("{label} follows the move. Save the project to keep it.", { label: c.label })
        : next.frame
          ? t("{label} placed at {ANCHORS}, from frame {n}. Save the project to keep it.", { label: c.label, ANCHORS: ANCHORS[kind], n: next.frame })
          : t("{label} placed at {ANCHORS}. Save the project to keep it.", { label: c.label, ANCHORS: ANCHORS[kind] }),
      { action: ctx.back() ?? { label: t("Open Project"), run: () => void commands.run("project.edit") } },
    );
    told = { id, close };
    return p;
  }
  /** What the chosen one costs in the scene, taken once it draws: at its first frame most have nothing yet. An undo and a
   *  redo build it anew, and then it is asked for again (take()). */
  let measuring: ReturnType<typeof standing> = null;
  async function sceneCost() {
    const p = standing(),
      effect = placedNow()?.effect;
    if (!p || !effect || p === measuring || sceneCosts.has(effect)) return;
    measuring = p;
    while (standing() === p && !sceneCosts.has(effect)) {
      await frames(1);
      // Its own clock says whether it shows: under the grid the scene is not drawn, and nobody else would ask it.
      const cost = p.seconds() !== null ? ctx.cost(p.group) : null;
      if (!cost?.calls || standing() !== p) continue;
      sceneCosts.set(effect, cost);
      drawProps();
    }
    if (measuring === p) measuring = null;
  }
  function setAnchor(a: { kind?: string; bone?: string; offset?: number; value?: number; scale?: number }) {
    if (a.kind && a.kind in ANCHORS) {
      anchor.kind = a.kind as AnchorKind;
      anchored = true;
    }
    if (a.bone) {
      anchor.bone = a.bone;
      anchored = true;
    }
    if (a.offset !== undefined) anchor.offset[a.offset] = a.value ?? 0;
    if (a.scale !== undefined) scale.set((anchor.scale = a.scale));
    offset.set(anchor.offset);
    const p = placedNow();
    if (chosen && p) {
      const chose = a.kind !== undefined || a.bone !== undefined,
        // Its own best place stays its own until somebody chooses one.
        where = chose || p.anchor ? { anchor: anchor.kind, ...((anchor.kind === "socket" || anchor.kind === "clip") && anchor.bone && { bone: anchor.bone }) } : {},
        { anchor: _, bone: __, ...rest } = p;
      put(chosen, { ...rest, ...where, ...(anchor.kind === "clip" && beginsAt("", 0)), offset: [...anchor.offset], scale: anchor.scale }, { label: t("Place on the character"), mergeKey: `lib.anchor:${chosen}:${a.offset ?? (a.scale !== undefined ? "scale" : "kind")}` }, !chose);
    }
    if (picked && "fx" in picked) fillAnchors(picked.fx);
    keep();
  }
  /** From which frame of which clip the chosen one plays: `clip` "" is every clip; with neither, from the frame shown now. */
  function setStart(a: { clip?: string; frame?: number } = {}) {
    const p = placedNow();
    if (!chosen || !p) return;
    const c = ctx.place.clip?.(),
      shown = c?.name === p.clip ? Math.round((ctx.place.now?.()?.t ?? 0) * fpsOf(c)) : frameOf(p),
      { clip: was, ...rest } = p,
      clip = a.clip ?? was,
      stays = clip === was && a.clip !== undefined,
      next = { ...rest, ...(clip && { clip }), ...(!stays && beginsAt(p.item, clip && clip === was ? (a.frame ?? shown) : 0)) };
    if (tooMany(next, chosen)) return ctx.toast(t("At most {n} effects play on one clip. Take one out first.", { n: PER_CLIP })), drawProps();
    put(chosen, next, { label: t("When it plays"), mergeKey: a.frame === undefined ? undefined : startStep(chosen) }, a.frame !== undefined);
  }
  /** The controls for one of the placed effects, on its clip. */
  function goTo(id: string) {
    const p = placements().get(id),
      c = p && cardOf(p.effect);
    if (!p || !c) return;
    if (p.clip && p.clip !== ctx.scene?.now().clip) ctx.play(p.clip);
    chosen = id;
    if (picked !== c) choose(c);
    else take(id), drawProps();
  }
  /** The effect and where it goes on the character, to take into the game's code or a note. */
  async function copy() {
    const c = picked;
    if (!c || !("fx" in c)) return null;
    const p = placedNow(),
      text = JSON.stringify({ effect: c.id, name: c.fx.name, ...(p?.clip && { clip: p.clip, frame: frameOf(p) }), anchor: anchor.kind, ...(anchor.kind === "socket" && { bone: anchor.bone }), offset: anchor.offset, scale: anchor.scale });
    try {
      await navigator.clipboard.writeText(text);
      ctx.toast(t("The settings are copied."));
    } catch {
      ctx.toast(t("It could not be copied to the clipboard. The settings: {text}", { text }));
    }
    return text;
  }
  const g = t("VFX library");
  commands.add(
    { id: "lib.search", title: t("Find a reference effect or a test room"), group: g, run: (q) => ((query = String(q ?? "")), search.value !== query && (search.value = query), filter()) },
    // A group pressed while an effect or a room shows is a way back to the grid, on that group.
    { id: "lib.group", title: t("Filter the library by group"), group: g, run: (id) => ((group = String(id ?? "")), filter(), keep(), ctx.main.hidden ? commands.run("lib.grid") : undefined) },
    {
      id: "lib.filter",
      title: t("Show only some of the effects: an element, a way of playing, a source, this project's own, those that follow the move"),
      group: g,
      enabled: () => effects.length > 0,
      run: (a) => {
        const { kind, value } = a as { kind: Filter; value: string };
        filters = { ...filters, [kind]: filters[kind] === value ? "" : value };
        filter();
      },
    },
    { id: "lib.filter.clear", title: t("Clear the library's filters"), group: g, enabled: () => Object.values(filters).some(Boolean), run: () => ((filters = {}), filter()) },
    { id: "lib.pick", title: t("Choose a reference effect or a test room"), group: g, run: (id) => pick(String(id)) },
    { id: "lib.room", title: t("Try the chosen effect on the stage"), group: g, enabled: () => effects.length > 0, run: (id) => view(String(id ?? picked?.id)) },
    { id: "lib.place", title: t("Place the chosen effect in the scene, on the character"), group: g, enabled: () => !!picked && OK.has(picked.id) && !nobody(), why: nobody, run: (a) => place(!!(a as { again?: boolean } | undefined)?.again) },
    { id: "lib.placed", title: t("Choose an effect placed on the character"), group: g, enabled: () => placements().size > 0, run: (id) => goTo(String(id)) },
    { id: "lib.start", title: t("The clip and the frame the chosen effect begins at"), group: g, enabled: () => !!placedNow(), run: (a) => setStart((a ?? {}) as Parameters<typeof setStart>[0]) },
    { id: "lib.copy", title: t("Copy the settings of the chosen effect on the character"), group: g, enabled: () => !!picked && OK.has(picked.id), run: copy },
    { id: "lib.unplace", title: t("Take the effect out of the scene"), group: g, enabled: () => placements().size > 0, run: (id) => unplace(typeof id === "string" ? id : undefined) },
    { id: "lib.anchor", title: t("Anchor, offset and scale of the effect in the scene"), group: g, run: (a) => setAnchor((a ?? {}) as Parameters<typeof setAnchor>[0]) },
  );
  inTurn = () => listed().flatMap((c) => ("fx" in c ? [c.id] : []));
  offer("lib.filter", () => (Object.keys(FILTERS) as Filter[]).flatMap((kind) => FILTERS[kind].values.filter(([v]) => chips.has(`${kind}:${v}`)).map(([value, label]) => ({ args: { kind, value }, label: `${FILTERS[kind].label}: ${label}` }))));
  offer("lib.group", () => [...groupButtons.keys()].map((id) => ({ args: id, label: nameOf(id) })));
  // The reference room moved to another effect by itself (its two buttons, a note): its card is the chosen one.
  onShown = (id) => {
    const c = cardOf(id);
    if (c && c !== picked) choose(c);
    else drawProps();
    follow();
  };
  putBack();
  take(pickPlaced());
  ctx.scene?.watch(changed);
  filter();
  grid.select((picked as Card | null)?.key ?? null, true);
  drawProps();

  return {
    /** A room opened or closed: the inspector says so, and a room that closes leaves its last picture on its card. */
    roomChanged(id: string | null) {
      const c = id && id !== "vendor" ? cardOf("room:" + id) : undefined;
      if (c) choose(c);
      drawProps();
      follow();
    },
    leaving(id: string, canvas: HTMLCanvasElement) {
      if (cardOf("room:" + id) && pictures.take(id, canvas)) grid.redraw("room:" + id);
    },
    /** For the tests (window.__studio.vfx.library()). */
    api: {
      /** How many cards the grid holds now, and which are in the DOM. */
      count: () => grid.count(),
      shown: () => grid.shown(),
      search: (q: string) => commands.run("lib.search", q).then(() => grid.count()),
      group: (id: string) => commands.run("lib.group", id).then(() => grid.count()),
      /** Press a chip over the grid ("element", "water"); pressed again it is off. */
      filter: (kind: Filter, value: string) => commands.run("lib.filter", { kind, value }).then(() => grid.count()),
      /** Choose a card ("fireball", "room:eclipse"). */
      pick: (id: string) => commands.run("lib.pick", id),
      /** Choose an effect and show it on the stage (Thử trên sân). */
      view: (id: string) => commands.run("lib.room", id),
      picked: () => picked?.key ?? null,
      /** What a request for an agent says of an effect, the chosen one by default (apps/studio/mount/ask.ts). */
      asked(id?: string) {
        const c = id === undefined ? picked : cardOf(id);
        return c && "fx" in c ? { id: c.id, name: c.label, places: OK.has(c.id), ...(id === undefined && chosen && { placed: chosen }) } : null;
      },
      atlas: () => atlas,
      cost: (id: string) => costs.get(id) ?? null,
      sceneOk: () => [...OK],
      /** The Studio scene's lights that draw. */
      lights: () => lightCount(ctx.place.scene),
      place: async (a?: Partial<Anchor>) => {
        if (a) Object.assign(anchor, a);
        if (a?.kind) anchored = true;
        return !!(await commands.run("lib.place"));
      },
      /** The chosen placed effect as it stands in the scene; null when it does not. */
      placed: () => {
        const p = standing();
        return (
          p &&
          ctx.scene!.list().find((x) => x.id === chosen)?.built && {
            id: p.entry.id,
            placement: chosen,
            frame: frameOf(placedNow()!),
            clip: placedNow()!.clip ?? null,
            anchor: { ...p.anchor },
            at: p.group.getWorldPosition(new T.Vector3()).toArray(),
            where: p.where(),
            /** How many times it follows something of the clip; null when it does not follow. */
            follows: p.anchor.kind === "clip" ? (p.follow?.found ?? null) : null,
            /** The meshes it draws now. */
            draws: drawn(p.stand),
            lights: lightCount(ctx.place.scene),
            cost: sceneCosts.get(p.entry.id) ?? null,
          }
        );
      },
      unplace: () => commands.run("lib.unplace"),
    },
  };
}

/** The user's own pictures of the test rooms: the last frame each showed before it closed, kept in this browser. */
function roomPictures() {
  const KEY = projectKey("roomPictures"),
    W = 336,
    H = 189;
  let kept: Record<string, string> = {};
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (saved && typeof saved === "object") kept = Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === "string" && v.startsWith("data:image/jpeg;")));
  } catch {
    // Unreadable: the cards start with the project's pictures.
  }
  return {
    get: (id: string): string | undefined => kept[id],
    take(id: string, canvas: HTMLCanvasElement) {
      const { width, height } = canvas,
        w = Math.min(width, (height * W) / H),
        t = (w * H) / W;
      if (!w || !t) return undefined;
      const c = h("canvas", { width: W, height: H });
      c.getContext("2d")!.drawImage(canvas, (width - w) / 2, (height - t) / 2, w, t, 0, 0, W, H);
      kept[id] = c.toDataURL("image/jpeg", 0.8);
      try {
        localStorage.setItem(KEY, JSON.stringify(kept));
      } catch {
        // No room: the pictures last as long as the page.
      }
      return kept[id];
    },
  };
}

/** Put one reference effect in the Studio's scene at the subject's place, warm it, then play it twice in fixed steps of
 *  1/30 s, one drawn frame each (tests/vfx-vendor-all.mjs writes tools/studio/vfx-scene-ok.json from this). It passes
 *  when the second play links no program and the scene's visible lights stay as many as before. */
export async function sceneCheck(id: string, host: PlaceHost) {
  const entry = entries.find((e) => e.id === id);
  const d = host.device();
  if (!entry || !d) throw Error(entry ? t("The Studio's scene has not drawn a frame yet") : t("There is no reference effect {id}", { id }));
  const programs = () => d.gl.info.programs?.length ?? 0,
    lights0 = lightCount(host.scene);
  let p: Placed;
  // It counts what the drawing of the scene links.
  const seen = needPicture();
  try {
    p = placeEffect(entry, await loadEffect(entry), host, { kind: "pos", offset: [0, 0, 0], scale: 1 });
  } catch (e) {
    seen();
    return { id, ok: false, reason: (e as Error).message };
  }
  try {
    const before = programs();
    await p.warm();
    const warmed = programs() - before;
    let lights = lightCount(host.scene);
    const play = async () => {
      const at = programs();
      for (let t = 0; t <= p.duration + 1e-6; t += 1 / 30) {
        p.hold(t);
        await frames(2);
        lights = Math.max(lights, lightCount(host.scene));
      }
      return programs() - at;
    };
    const first = await play(),
      second = await play();
    const ok = second === 0 && lights === lights0;
    return { id, ok, warmed, first, second, lights0, lights, reason: ok ? "" : [second && t("{second} programs on the second play", { second }), lights !== lights0 && t("lights {lights0} → {lights}", { lights0, lights })].filter(Boolean).join(", ") };
  } finally {
    seen();
    p.dispose();
  }
}
