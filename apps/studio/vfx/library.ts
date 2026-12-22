// The 98 reference effects of 00GameDevs (MIT) in a room of their own (docs/roadmap.md loop V3): each file is loaded
// with the browser's import() when picked, byte for byte, and drawn in the room's viewport the way the library's
// gallery drew it, with no tone mapping and no bloom. Reference only: "Tham khảo, không phải hiệu ứng của Vesper".
// Files are served in dev and preview only (tools/vite-vfx-vendor.ts).
// Studio v2 V4: the card grid of the "Thư viện VFX" workspace (libraryPanel, below): 98 cards in the dock with their
// thumbnails (one atlas, tools/studio/vfx-thumbs.mjs), a search that ignores accents, the ten groups of gallery.mjs, the
// card's licence and cost in the inspector, and "Đặt vào cảnh" (place.ts) for the effects of vfx-scene-ok.json.
import * as T from "three";
import { base, catalog, sceneOk } from "virtual:vfx-vendor";
import { vendorSource, type VendorEntry } from "./adapters/vendor";
import { GROUPS, shotOf } from "./shots";
import type { LabHost } from "./labhost";
import { ANCHORS, lightCount, placeEffect, socketsOf, type Anchor, type AnchorKind, type PlaceHost, type Placed } from "./place";
import type { EffectCost } from "../perf";
import { thumbGrid } from "../ui/thumbgrid";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { input, field } from "../ui/field";
import { select } from "../ui/select";
import { slider } from "../ui/slider";
import { badge, emptyState } from "../ui/bits";
import { icon } from "../ui/icons";
import { commands } from "../ui/commands";
import { int } from "../ui/table";

export const REFERENCE = "Tham khảo, không phải hiệu ứng của Vesper";
// The atlas's index, served beside the atlas (dev: vendor/thumbs from the tree; preview: tools/vite-vfx-thumbs.ts). Read
// when this chunk loads, not imported: a Studio built for projects without "vfx-library" holds nothing of vendor/.
interface Thumbs {
  columns: number;
  three: string;
  effects: { id: string; cell: number }[];
}
const NO_THUMBS: Thumbs = { columns: 1, three: "?", effects: [] };
const thumbs: Thumbs = base
  ? await fetch(base.replace(/00gamedevs\/$/, "thumbs/") + "thumbs.json")
      .then((r) => (r.ok ? (r.json() as Promise<Thumbs>) : NO_THUMBS))
      .catch(() => NO_THUMBS)
  : NO_THUMBS;
const entries = catalog as VendorEntry[];

/** The catalogue, for window.__studio.vfx.catalog(). */
export const list = () =>
  entries.map((e) => ({ ...e, origin: "vendor" as const, label: shotOf(e)[0], group: GROUPS[e.category] ?? e.category, note: REFERENCE, shot: shotOf(e)[3] }));

export interface VendorRoom extends LabHost {
  select(id: string): Promise<void>;
  /** For the tests: the effect's group is an Object3D of the app's own three (one three for app and effect). */
  own(): { group: boolean };
  /** Draw the room without the effect (on) or with it again (off), to compare with the empty stage. */
  blank(on: boolean): void;
}

export function vendorRoom(): VendorRoom {
  let source: ReturnType<typeof vendorSource> | null = null;
  let select: (id: string) => Promise<void> = async () => {};
  let leave = () => {};
  let view: { draw(): void } | null = null;
  return {
    id: "vendor",
    title: "00GameDevs",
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
        camera.position.setFromSphericalCoords(r / Math.min(1, camera.aspect), Math.PI / 2 - pitch, yaw).add(look);
        camera.lookAt(look);
      }
      view = ctx.view;
      ctx.view.set({ draw: () => source?.render(), resize: home });
      const name = document.createElement("strong"),
        note = document.createElement("em"),
        page = document.createElement("a");
      note.textContent = REFERENCE;
      note.className = "vx-note";
      page.textContent = "Trang gốc ↗";
      page.target = "_blank";
      page.rel = "noopener noreferrer";
      ctx.panel.append(name, note, page);
      const step = (by: number) => {
        const at = entries.findIndex((e) => e.id === source?.entry.id);
        void select(entries[(at + by + entries.length) % entries.length].id);
      };
      ctx.command("room.prev", "◀", () => step(-1), "Hiệu ứng trước");
      ctx.command("room.next", "▶", () => step(1), "Hiệu ứng sau");
      // U1.2 (Library L1-L2): each pick carries a sequence number. Files load side by side; a pick that a newer one has
      // overtaken stops when its file comes, before it shows anything, and the swaps run one at a time, so the last card
      // picked is always the one shown. A file that does not load clears "Đang tải" and rejects.
      let seq = 0,
        swaps: Promise<void> = Promise.resolve();
      select = async (id) => {
        const mine = ++seq;
        const entry = entries.find((e) => e.id === id);
        if (!entry) throw Error("Không có hiệu ứng tham khảo " + id);
        ctx.progress("Đang tải " + entry.name + "…");
        let mod: { default: (o: object) => unknown };
        try {
          mod = (await import(/* @vite-ignore */ base + id + ".js")) as typeof mod;
        } catch (e) {
          if (mine !== seq) return;
          ctx.progress(null);
          throw e;
        }
        const run = swaps.then(() => (mine === seq ? show(entry, mod.default) : undefined));
        swaps = run.catch(() => {});
        return run;
      };
      const show = async (entry: VendorEntry, make: (o: object) => unknown) => {
        const id = entry.id;
        const old = source;
        old?.dispose();
        // Drawn in dark ink for paper (the gallery gave it a cream page): Sáng, whatever the room's Sân says, and no
        // floor, which is dark in both modes: the ink lies on the light cyclorama, as on the page (audit row 11).
        const ink = id === "comic-ink-arcs";
        stage.hold?.(ink ? "light" : null);
        stage.floor(!ink);
        source = vendorSource(entry, make, scene, gl, camera, () => ctx.view.draw());
        home();
        name.textContent = `${shotOf(entry)[0]} · ${entry.name}`;
        page.href = entry.page;
        ctx.progress(null);
        await ctx.swap(old, source);
      };
      await select((ctx.initial as { id?: string } | undefined)?.id ?? entries[0].id);
      leave = () => {
        source?.dispose();
        source = null;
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

// ---- The card grid (Studio v2 V4) -------------------------------------------------------------------------------------

/** "nguyệt môn" and "Nguyet Mon" read the same: lower case, no accents, đ as d. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
type Card = ReturnType<typeof list>[number] & { cell: number; hay: string };
const CELL = { width: 160, height: 90 },
  CAPTION = 40;
const OK = new Set<string>(sceneOk.ok);
const PROJECT_THREE = `0.${T.REVISION}.0`;
const sha12 = (e: { sha256: string }) => e.sha256.slice(0, 12);
const costLine = (c: EffectCost) =>
  `${c.whole ? "Số của cả khung hình: " : ""}${int(c.calls)} lệnh vẽ, ${int(c.triangles)} tam giác, ${int(c.programs)} program${c.linked ? ` (${c.linked} program mới khi đo)` : ""}`;

/** What the player lends the panel (apps/studio/vfx/player.ts). */
export interface LibraryCtx {
  dock: HTMLElement;
  inspector: HTMLElement;
  place: PlaceHost;
  /** Open the reference room on one effect, or switch the open one. */
  shelf(id: string): Promise<void>;
  closeRoom(): Promise<void>;
  /** The active room source's own cost (perf.ts cost()), measured in the room. */
  roomCost(): EffectCost | null;
  /** The cost of an object in the Studio's scene. */
  cost(root: T.Object3D): EffectCost | null;
  /** Run `fn` every frame with the frame's time (the player's tick), until the returned undo. */
  ticker(fn: (raw: number) => void): () => void;
  toast(text: string): void;
}

const frames = (n: number) => new Promise<void>((r) => (function go(k: number) { requestAnimationFrame(() => (k > 1 ? go(k - 1) : r())); })(n));
const load = async (id: string) => ((await import(/* @vite-ignore */ base + id + ".js")) as { default: (o: object) => unknown }).default;

export function libraryPanel(ctx: LibraryCtx) {
  const cells = new Map((thumbs.effects as { id: string; cell: number }[]).map((t) => [t.id, t.cell]));
  const cards: Card[] = list().map((e) => ({ ...e, cell: cells.get(e.id) ?? -1, hay: fold([e.id, e.name, e.label, e.group, e.category].join(" ")) }));
  const atlas = base.replace(/00gamedevs\/$/, "thumbs/") + "00gamedevs.webp";
  const rows = Math.ceil(cards.length / thumbs.columns);
  const costs = new Map<string, EffectCost>();
  let query = "",
    group = "",
    picked: Card | null = null,
    /** U1.2: the card whose file did not load, and why. */
    failed: { id: string; reason: string } | null = null,
    placed: (Placed & { stop(): void; cost: EffectCost | null }) | null = null;
  const anchor: Anchor = { kind: "tip", offset: [0, 0, 0], scale: 1 };

  // ---- Dock: search, groups, grid ----
  const metaOf = (c: Card) => [c.group, `${c.seconds} s`, costs.get(c.id) && `${int(costs.get(c.id)!.calls)} lệnh vẽ`].filter(Boolean).join(" · ");
  const grid = thumbGrid<Card>({
    label: "Hiệu ứng tham khảo",
    cell: CELL,
    caption: CAPTION,
    key: (c) => c.id,
    empty: "Không có hiệu ứng nào khớp.",
    card(c) {
      const thumb = h("span", { class: "vx-thumb", "aria-hidden": "true" });
      if (c.cell >= 0) thumb.style.backgroundPosition = `${-(c.cell % thumbs.columns) * CELL.width}px ${-Math.floor(c.cell / thumbs.columns) * CELL.height}px`;
      return h(
        "div",
        { class: "vx-card", data: { fx: c.id, group: c.category }, title: `${c.label} · ${c.name}\n${REFERENCE}` },
        thumb,
        h("span", { class: "vx-cardname" }, c.label),
        h("span", { class: "vx-cardmeta" }, h("span", { class: "vx-cardgroup" }, metaOf(c)), badge("Tham khảo", "outline")),
      );
    },
    pick: (c) => void commands.run("lib.pick", c.id),
  });
  grid.root.style.setProperty("--thumbs", `url("${atlas}")`);
  grid.root.style.setProperty("--atlas", `${thumbs.columns * CELL.width}px ${rows * CELL.height}px`);
  const search = input({ type: "search", placeholder: "Tìm theo tên, nhãn hoặc nhóm (không cần dấu)", "aria-label": "Tìm hiệu ứng tham khảo", class: "vx-search" });
  search.addEventListener("input", () => void commands.run("lib.search", search.value));
  // The Studio's keys stay out of the search box.
  search.addEventListener("keydown", (e) => e.stopPropagation());
  const count = h("output", { class: "vx-count" });
  const groups = h("div", { class: "chips vx-groups", role: "group", "aria-label": "Lọc theo nhóm" });
  const groupButtons = new Map<string, HTMLButtonElement>();
  for (const [id, label] of [["", "Tất cả"], ...Object.entries(GROUPS)] as [string, string][]) {
    const n = id ? cards.filter((c) => c.category === id).length : cards.length;
    const b = button({ variant: "bare", cmd: "lib.group", args: id, attrs: { data: { group: id || "all" }, "aria-pressed": "false", title: `${label}: ${n} hiệu ứng` } }, label, h("small", null, " " + n));
    groupButtons.set(id, b);
    groups.append(b);
  }
  const dockRoot = h(
    "div",
    { class: "vx-lib" },
    h("div", { class: "vx-libbar" }, search, count),
    groups,
    h("p", { class: "vx-libnote" }, REFERENCE + ". Chỉ có ở bản chạy trên máy. Chọn một thẻ để xem trong khung phòng."),
    grid.root,
  );
  // The pane fills the dock so the grid, not the dock, scrolls (and only the rows in view are built).
  ctx.dock.classList.add("vx-libpane");
  ctx.dock.append(dockRoot);
  function filter() {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const shown = cards.filter((c) => (!group || c.category === group) && words.every((w) => c.hay.includes(w)));
    grid.set(shown);
    grid.select(picked?.id ?? null);
    count.textContent = shown.length === cards.length ? `${cards.length} hiệu ứng` : `${shown.length} / ${cards.length}`;
    for (const [id, b] of groupButtons) {
      b.classList.toggle("on", id === group);
      b.setAttribute("aria-pressed", String(id === group));
    }
  }

  // ---- Inspector: the picked card ----
  const props = h("div", { class: "vx-cardprops" });
  ctx.inspector.replaceChildren(props);
  const anchorSelect = select({
    label: "Điểm neo",
    size: "sm",
    value: anchor.kind,
    options: (Object.keys(ANCHORS) as AnchorKind[]).map((k) => ({ value: k, label: ANCHORS[k], disabled: (k === "tip" && !ctx.place.tip) || (k === "hilt" && !ctx.place.hilt) || (k === "socket" && !ctx.place.bones) })),
    onChange: (v) => void commands.run("lib.anchor", { kind: v }),
  });
  const boneSelect = select({ label: "Xương gắn", size: "sm", options: [], onChange: (v) => void commands.run("lib.anchor", { bone: v }) });
  const offsets = (["x", "y", "z"] as const).map((axis, i) =>
    input({ type: "number", step: "0.05", value: "0", class: "vx-offset", "aria-label": `Độ lệch ${axis} (m)`, title: `Độ lệch ${axis}, mét`, on: { change: (e: Event) => void commands.run("lib.anchor", { offset: i, value: +(e.target as HTMLInputElement).value || 0 }) } }),
  );
  for (const o of offsets) o.addEventListener("keydown", (e) => e.stopPropagation());
  const scale = slider({ label: "Tỉ lệ", min: 0.1, max: 3, step: 0.05, value: 1, onInput: (v) => void commands.run("lib.anchor", { scale: v }) });
  const scaleOut = h("output", { class: "vx-scaleout" }, "1.00");
  function fillBones() {
    const names = socketsOf(ctx.place).map((b) => b.name);
    boneSelect.select.replaceChildren(...names.map((n) => h("option", { value: n }, n)));
    if (!names.includes(anchor.bone ?? "")) anchor.bone = names[0];
    if (anchor.bone) boneSelect.select.value = anchor.bone;
    boneSelect.root.hidden = anchor.kind !== "socket";
    boneSelect.select.disabled = !names.length;
  }
  function drawProps() {
    const c = picked;
    if (!c) {
      props.replaceChildren(emptyState({ icon: icon("library"), say: "Chọn một thẻ trong lưới ở bảng dưới để xem giấy phép, chi phí và thử trên sân." }));
      return;
    }
    const cost = costs.get(c.id);
    const dl = h("dl", { class: "vx-facts" });
    const row = (k: string, v: Node | string, attr?: string) => dl.append(h("dt", null, k), h("dd", attr ? { data: { fact: attr } } : null, v));
    row("Giấy phép", "MIT · © 2026 00GameDevs", "licence");
    row("Trang gốc", h("a", { href: c.page, target: "_blank", rel: "noopener noreferrer" }, "00gamedevs.com ↗"), "page");
    row("sha256", h("code", null, sha12(c)), "sha");
    row("three", `${thumbs.three} của nhà cung cấp, ${PROJECT_THREE} của dự án`, "three");
    row("Thời lượng", `${c.seconds} s · ${c.group}`);
    row("Chi phí riêng", cost ? costLine(cost) : "đang đo trong khung phòng…", "cost");
    if (placed?.entry.id === c.id) row("Trong cảnh", placed.cost ? costLine(placed.cost) : "đang đo…", "scene-cost");
    const kids: (Node | false)[] = [
      h("h3", { class: "vx-cardtitle" }, `${c.label} · ${c.name}`),
      badge(REFERENCE, "secondary"),
      failed?.id === c.id &&
        h(
          "div",
          { class: "st-loadfail", role: "alert", data: { fail: c.id } },
          h("p", null, `Không mở được ${c.label}.`),
          h("code", null, failed.reason),
          button({ variant: "outline", size: "sm", cmd: "lib.pick", args: c.id }, "Thử lại"),
        ),
      dl,
      h("p", { class: "vx-note" }, "Hiệu ứng viết cho cảnh không tone mapping. Trong cảnh Studio nó đi qua ACES và bloom nên màu khác; bản trung thực là khung phòng."),
      button({ variant: "outline", size: "sm", cmd: "lib.room", args: c.id }, "Xem trong khung phòng"),
    ];
    // "Đặt vào cảnh" exists only for the effects that passed tests/vfx-vendor-all.mjs in the Studio's scene.
    if (OK.has(c.id)) {
      fillBones();
      scale.set(anchor.scale);
      const on = placed?.entry.id === c.id;
      kids.push(
        h(
          "div",
          { class: "vx-place", role: "group", "aria-label": "Đặt vào cảnh" },
          field({ label: "Điểm neo", control: anchorSelect.select }).root,
          boneSelect.root,
          h("div", { class: "vx-offsets" }, h("span", { class: "ui-label" }, "Độ lệch (m)"), ...offsets),
          h("div", { class: "vx-scale" }, h("span", { class: "ui-label" }, "Tỉ lệ"), scale.root, scaleOut),
          on
            ? button({ variant: "outline", size: "sm", cmd: "lib.unplace" }, "Gỡ khỏi cảnh")
            : button({ variant: "default", size: "sm", cmd: "lib.place", attrs: { data: { act: "place" } } }, "Đặt vào cảnh"),
        ),
      );
    } else kids.push(h("p", { class: "vx-note" }, "Chỉ xem trong khung phòng: hiệu ứng này chưa qua phép thử trong cảnh Studio (tools/studio/vfx-scene-ok.json)."));
    props.replaceChildren(...kids.filter((k): k is Node => !!k));
  }

  // ---- Actions ----
  async function pick(id: string) {
    const c = cards.find((x) => x.id === id);
    if (!c) return false;
    picked = c;
    failed = null;
    grid.select(id);
    drawProps();
    // U1.2: a file or room that does not load says so in Hiệu ứng, with Thử lại (only for the card still picked).
    try {
      await ctx.shelf(id);
    } catch (e) {
      if (picked === c) {
        failed = { id, reason: e instanceof Error ? e.message : String(e) };
        drawProps();
      }
      return false;
    }
    // The room draws on demand: its first frame may come a little after the file loads.
    let cost: EffectCost | null = null;
    for (let k = 0; k < 10 && !cost && picked === c; k++) {
      await frames(2);
      cost = ctx.roomCost();
    }
    if (cost && picked === c) {
      costs.set(id, cost);
      const meta = grid.root.querySelector(`.vx-card[data-fx="${id}"] .vx-cardgroup`);
      if (meta) meta.textContent = metaOf(c);
      drawProps();
    }
    return true;
  }
  function unplace() {
    if (!placed) return;
    placed.stop();
    placed.dispose();
    placed = null;
    drawProps();
  }
  async function place() {
    const c = picked;
    if (!c || !OK.has(c.id)) return null;
    unplace();
    await ctx.closeRoom();
    const p = placeEffect(c, await load(c.id), ctx.place, anchor);
    await p.warm();
    placed = Object.assign(p, { stop: ctx.ticker(p.tick), cost: null as EffectCost | null });
    drawProps();
    await frames(2);
    if (placed === p) {
      placed.cost = ctx.cost(p.group);
      drawProps();
    }
    ctx.toast(`${c.label} đặt ở ${ANCHORS[anchor.kind]}. Màu khác khung phòng vì cảnh có ACES và bloom.`);
    return p;
  }
  function setAnchor(a: { kind?: string; bone?: string; offset?: number; value?: number; scale?: number }) {
    if (a.kind && a.kind in ANCHORS) anchor.kind = a.kind as AnchorKind;
    if (a.bone) anchor.bone = a.bone;
    if (a.offset !== undefined) anchor.offset[a.offset] = a.value ?? 0;
    if (a.scale !== undefined) {
      anchor.scale = a.scale;
      scaleOut.textContent = a.scale.toFixed(2);
    }
    anchorSelect.select.value = anchor.kind;
    offsets.forEach((o, i) => (o.value = String(anchor.offset[i])));
    fillBones();
  }
  const g = "Thư viện VFX";
  commands.add(
    { id: "lib.search", title: "Tìm hiệu ứng tham khảo", group: g, run: (q) => ((query = String(q ?? "")), search.value !== query && (search.value = query), filter()) },
    { id: "lib.group", title: "Lọc hiệu ứng tham khảo theo nhóm", group: g, run: (id) => ((group = String(id ?? "")), filter()) },
    { id: "lib.pick", title: "Chọn một hiệu ứng tham khảo và xem trong khung phòng", group: g, run: (id) => pick(String(id)) },
    { id: "lib.room", title: "Xem hiệu ứng đã chọn trong khung phòng", group: g, enabled: () => !!picked, run: () => picked && ctx.shelf(picked.id) },
    { id: "lib.place", title: "Đặt hiệu ứng đã chọn vào cảnh, trên nhân vật", group: g, enabled: () => !!picked && OK.has(picked.id), run: place },
    { id: "lib.unplace", title: "Gỡ hiệu ứng khỏi cảnh", group: g, enabled: () => !!placed, run: unplace },
    { id: "lib.anchor", title: "Điểm neo, độ lệch và tỉ lệ của hiệu ứng trong cảnh", group: g, run: (a) => setAnchor((a ?? {}) as Parameters<typeof setAnchor>[0]) },
  );
  filter();
  drawProps();

  return {
    /** For the tests (window.__studio.vfx.library()). */
    api: {
      count: () => grid.count(),
      shown: () => grid.shown(),
      search: (q: string) => commands.run("lib.search", q).then(() => grid.count()),
      group: (id: string) => commands.run("lib.group", id).then(() => grid.count()),
      pick: (id: string) => commands.run("lib.pick", id),
      picked: () => picked?.id ?? null,
      atlas: () => atlas,
      cost: (id: string) => costs.get(id) ?? null,
      sceneOk: () => [...OK],
      /** The Studio scene's lights that draw. */
      lights: () => lightCount(ctx.place.scene),
      place: async (a?: Partial<Anchor>) => {
        if (a) Object.assign(anchor, a);
        return !!(await commands.run("lib.place"));
      },
      placed: () =>
        placed && {
          id: placed.entry.id,
          anchor: { ...anchor },
          at: placed.group.getWorldPosition(new T.Vector3()).toArray(),
          where: placed.where(),
          lights: lightCount(ctx.place.scene),
          cost: placed.cost,
        },
      unplace: () => commands.run("lib.unplace"),
    },
  };
}

/** Put one reference effect in the Studio's scene at the subject's place, warm it, then play it twice in fixed steps of
 *  1/30 s, one drawn frame each (tests/vfx-vendor-all.mjs writes tools/studio/vfx-scene-ok.json from this). It passes
 *  when the second play links no program and the scene's visible lights stay as many as before. */
export async function sceneCheck(id: string, host: PlaceHost) {
  const entry = entries.find((e) => e.id === id);
  const d = host.device();
  if (!entry || !d) throw Error(entry ? "Cảnh Studio chưa vẽ khung nào" : "Không có hiệu ứng tham khảo " + id);
  const programs = () => d.gl.info.programs?.length ?? 0,
    lights0 = lightCount(host.scene);
  let p: Placed;
  try {
    p = placeEffect(entry, await load(id), host, { kind: "pos", offset: [0, 0, 0], scale: 1 });
  } catch (e) {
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
    return { id, ok, warmed, first, second, lights0, lights, reason: ok ? "" : [second && `${second} program ở lượt hai`, lights !== lights0 && `đèn ${lights0} → ${lights}`].filter(Boolean).join(", ") };
  } finally {
    p.dispose();
  }
}
