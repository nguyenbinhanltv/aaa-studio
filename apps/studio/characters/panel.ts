import {activeProject, projectTool} from "../project/storage"
// Studio v2 A2: the "Nhân vật" tab of the Character workspace. The book entry of the item on stage (files, rig root,
// sockets, gaze bones, the Spine 4.1 notes read-only), the asset table against catalog/budgets.json (cells over budget
// in red), and the models opened from this machine. The asset numbers come from the dev server (/__studio/assets,
// tools/vite-studio-assets.ts); a build has no server, so there the table holds only what the scene says (`__studio.rig`)
// and the command that writes the manifest.
// UX7: first the item's name and its four key numbers (triangles, bones, textures, materials), then its versions and
// equipment, then the models from this machine; everything technical (rig root, sockets, files, budget, Spine) folds into
// "Kỹ thuật". The list "Trong sổ" went: the grid beside the stage (apps/studio/tree.ts) has the same items.
// Studio v3 W2: the numbers say what the item on stage draws, read from the loaded objects (./model.ts) by the caller's
// `model()`, again each second while the tab shows until it settles (a VRM file or a local model may still be loading).
// Round A8: a character finished in Xưởng nhân vật (./project.ts) has "Phiên bản" with a button per finished version and
// its date, the one in use pressed (char.version picks another).
import "./characters.css";
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { icon } from "../ui/icons";
import { effect, every, type Read } from "../ui/store";
import { toast } from "../toast";
import { pressed } from "../ui/field";
import { int } from "../ui/table";
import type { CharacterBook, CharacterEntry } from "./registry";
import { largestTexture, lodLevels, type ModelStats } from "./model";
import { HEAVY_BYTES, type LocalModel, type localStand } from "./local";
import type { RigInfo } from "../rig";
import type { projectCharacters } from "./project";

type Stand = ReturnType<typeof localStand>;
interface Budget {
  kind?: string;
  maxBytes?: number;
  maxTriangles?: number;
  maxJoints?: number;
  joints?: number;
  maxTexture?: number;
}
interface Asset {
  path: string;
  missing?: boolean;
  bytes?: number;
  triangles?: number;
  joints?: number;
  images?: { size: [number, number] | null }[];
}
interface Assets {
  manifest: { schema: string; written: string; assets: Asset[] } | null;
  budgets: { default: Budget; assets: Record<string, Budget> };
}

const MB = (b: number) => (b / 1048576).toFixed(1) + " MB";
const num = int;
/** The kinds of the book, in its order, with their name. */
const KINDS: [CharacterEntry["kind"], string][] = [
  ["character", "Nhân vật"],
  ["boss", "Boss"],
  ["weapon", "Vũ khí"],
  ["local", "Model từ máy"],
];
const kindName = (k: CharacterEntry["kind"]) => KINDS.find(([x]) => x === k)![1];

const SPINE_DOC = "docs/research/spine.md";
const HEAD = "m-0 text-sm font-semibold text-fg";
const HINT = "ch-hint m-0 text-xs text-dim [overflow-wrap:anywhere]";
// One label and one value a row: the labels' column fits its longest word and never breaks it (audit 15).
const ROWS = "ch-entry m-0 grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 text-xs [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:tabular-nums [&_dd]:[overflow-wrap:anywhere] [&_dt]:whitespace-nowrap [&_dt]:text-dim";
const PART = "flex flex-col gap-2";

export function characterPanel(
  pane: HTMLElement,
  o: {
    /** The tree item on stage. */
    item(): string;
    shown: Read<boolean>;
    stage: Read<string>;
    stand: Stand;
    rig(): RigInfo;
    /** A local model is in: put it in the tree and on stage. */
    opened(m: LocalModel): void;
    /** It is about to go: take it off stage and out of the tree. */
    dropping(id: string): void;
    /** What the item on stage draws, read from its objects now. */
    model(): ModelStats;
    /** The characters finished in Xưởng nhân vật. */
    project: ReturnType<typeof projectCharacters>;
    /** The project's book (its characters capability). */
    book: CharacterBook;
  },
) {
  const { all: BOOK, characters: CHARACTERS, bookOf } = o.book;
  const about = h("div", { class: "ch-about flex flex-col gap-1" });
  const figures = h("dl", { data: { hook: "item-figures" }, class: "ch-figures m-0 grid grid-cols-2 gap-2" });
  const versions = h("div", { class: PART, hidden: true });
  const gear = h("div", { class: PART, hidden: true });
  const rows = h("dl", { class: ROWS, data: { hook: "item-facts" } });
  const stats = h("dl", { class: ROWS, data: { hook: "item-facts" } });
  const files = h("p", { class: HINT });
  const spine = h("textarea", { data: { hook: "spine-note" }, class: "ch-spine ui-input ui-textarea w-full text-xs", readonly: true, rows: 3, "aria-label": "Ghi chú Spine 4.1 (chỉ đọc)" });
  const table = h("div", { class: "lab-scroll" });
  const hint = h("p", { class: HINT, data: { hook: "item-hint" } });
  const file = h("input", { type: "file", accept: ".glb,.gltf,model/gltf-binary,model/gltf+json", hidden: true, data: { local: "" }, "aria-label": "Chọn model GLB hoặc GLTF" });
  const localList = h("div", { class: "ch-local flex flex-col gap-2 empty:hidden" });
  const part = (title: string, ...body: Node[]) => h("section", { class: PART }, h("h4", { class: HEAD }, title), ...body);
  pane.append(
    h(
      "div",
      { class: "flex flex-col gap-5 pt-1" },
      about,
      figures,
      versions,
      gear,
      part(
        "Model từ máy",
        localList,
        h(
          "div",
          null,
          button({ variant: "secondary", size: "sm", cmd: "char.open", attrs: { title: "Mở một file .glb hoặc .gltf tự chứa trên máy này: không tải lên, không chép vào dự án; mất khi tải lại trang" } }, icon("folder"), "Mở model từ máy…"),
          file,
        ),
      ),
      h(
        "details",
        { data: { fold: "tech" } },
        h("summary", null, "Kỹ thuật"),
        h(
          "div",
          { class: "mt-2 flex flex-col gap-5" },
          rows,
          stats,
          files,
          part("Ngân sách model", hint, table),
          part("Spine 4.1 · tham chiếu", spine, h("p", { class: HINT }, `Chỉ là ghi chú: không có runtime Spine, không có dependency. Bảng đối chiếu trong ${SPINE_DOC}.`)),
        ),
      ),
    ),
  );

  let assets: Assets | null = null;
  let asked: Promise<Assets | null> | null = null;
  /** The dev server's manifest and budgets (once; again with `fresh`). */
  function fetchAssets(fresh = false) {
    if (!import.meta.env.DEV) return Promise.resolve(null);
    if (asked && !fresh) return asked;
    asked = fetch(projectTool("assets") + (fresh ? "?fresh=1" : ""))
      .then((r) => (r.ok ? (r.json() as Promise<Assets>) : null))
      .catch(() => null)
      .then((a) => {
        assets = a;
        drawTable();
        return a;
      });
    return asked;
  }

  const entries = (): CharacterEntry[] => [...BOOK, ...o.project.entries(), ...o.stand.list().map((m) => m.entry)];
  const entryNow = () => entries().find((e) => e.item === o.item());
  const nameOf = (item: string) => entries().find((e) => e.item === item)?.name ?? item;
  /** A button that puts an item of the book on stage. */
  const goTo = (item: string, label = nameOf(item)) => button({ variant: "secondary", size: "sm", cmd: "item.choose", args: item, attrs: { data: { item } } }, label);
  /** Fill a section that is there only with something in it. */
  const fill = (box: HTMLElement, title: string, ...body: Node[]) => {
    box.hidden = !body.length;
    box.replaceChildren(...(body.length ? [h("h4", { class: HEAD }, title), ...body] : []));
  };
  const row = (dl: HTMLElement, k: string, v: string, stat?: string, title?: string) => dl.append(h("dt", null, k), h("dd", { data: { stat }, title }, v));

  function drawAbout() {
    const e = entryNow();
    rows.replaceChildren();
    if (!e) {
      about.replaceChildren(h("p", { class: HINT }, "Mục này không có trong sổ nhân vật."));
      fill(versions, "");
      fill(gear, "");
      files.textContent = spine.value = "";
      return;
    }
    const from = e.origin === "local" ? "máy này, mất khi tải lại trang" : e.origin === "project" ? "Xưởng nhân vật của dự án" : "dự án";
    about.replaceChildren(h("h3", { class: "m-0 text-lg font-semibold text-fg [overflow-wrap:anywhere]" }, e.name), h("p", { class: HINT }, `${kindName(e.kind)} · ${from}`));
    if (e.notes) about.append(h("p", { class: HINT }, e.notes));
    const made = e.origin === "project" ? o.project.character(e.item!) : undefined;
    fill(
      versions,
      "Phiên bản",
      ...(made
        ? [
            h(
              "div",
              { class: "flex flex-col gap-1", role: "group", "aria-label": "Các bản của " + e.name, data: { versions: e.item! } },
              ...made.versions.map((v) => {
                const b = button(
                  { variant: "outline", size: "sm", cmd: "char.version", args: { item: e.item, version: v.version }, attrs: { class: "w-full", data: { version: String(v.version) } } },
                  h("span", { class: "flex-1 text-left" }, `Bản ${v.version}`),
                  h("span", { class: "font-normal tabular-nums" }, new Date(v.created).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })),
                );
                pressed(b, v.version === made.current);
                return b;
              }),
            ),
          ]
        : []),
    );
    const linked = e.kind === "weapon" ? (e.owner ? [e.owner] : []) : (e.equipment ?? []);
    fill(gear, e.kind === "weapon" ? "Của" : "Trang bị", ...(linked.length ? [h("div", { class: "flex flex-wrap gap-1.5" }, ...linked.map((w) => goTo(w)))] : []));
    if (e.kind !== "weapon") {
      row(rows, "Gốc rig", e.rigRoot ?? "không có");
      row(rows, "Điểm gắn", e.sockets?.join(", ") || "theo tên xương");
      row(rows, "Hướng nhìn", e.gaze ? [e.gaze.head, e.gaze.neck, ...(e.gaze.eyes ?? [])].filter(Boolean).join(", ") : "không có");
    }
    files.textContent = e.files.join(" · ");
    spine.value = e.spine ? `Spine ${e.spine.version}: ${e.spine.notes}` : "Chưa có ghi chú Spine cho mục này.";
  }

  // What the model on stage draws, written only when it changed.
  let statsKey = "";
  function drawStats() {
    const m = o.model();
    const key = [o.item(), m.meshes, m.triangles, m.bones, m.textures.length, m.materials.length, lodLevels(m)].join("|");
    if (key === statsKey) return m;
    statsKey = key;
    const tile = (stat: string, k: string, v: string, title?: string) =>
      h("div", { class: "flex flex-col gap-0.5 rounded-xl bg-inset px-3 py-2" }, h("dt", { class: "text-xs text-dim" }, k), h("dd", { class: "m-0 text-lg font-semibold tabular-nums", data: { stat }, title }, v));
    stats.replaceChildren();
    // The same four places while a file is still on its way.
    const n = (v: number) => (m.meshes ? num(v) : "–");
    figures.replaceChildren(
      tile("triangles", "Tam giác", n(m.triangles)),
      tile("bones", "Xương", n(m.bones), m.skeletons.map((s) => `${s.root}: ${s.joints}`).join(" · ") || undefined),
      tile("textures", "Texture", n(m.textures.length)),
      tile("materials", "Vật liệu", n(m.materials.length)),
    );
    if (!m.meshes) {
      row(stats, "Model", "đang tải, hoặc file không có trên máy (docs/production/assets.md)", "none");
      return m;
    }
    row(stats, "Đỉnh", num(m.vertices), "vertices");
    row(stats, "Mesh", num(m.meshes), "meshes");
    if (m.textures.length) row(stats, "Texture lớn nhất", num(largestTexture(m)) + " px", "largest");
    row(stats, "Mức LOD", m.lods.length ? num(lodLevels(m)) : "1 (không có LOD)", "lod");
    if (m.morphs) row(stats, "Blendshape", num(m.morphs), "morphs");
    return m;
  }

  function drawTable() {
    if (!assets?.manifest) {
      // No server (a build) or no manifest yet: what the scene says about the item on stage, and how to get the rest.
      const r = o.rig();
      hint.textContent = assets
        ? `Chưa có work/${activeProject()}/asset-manifest.json: chạy npm run studio:assets rồi bấm Đọc lại.`
        : "Bản build không có số của file: chạy npm run studio:assets ở bản chạy trên máy (npm run dev). Dưới đây là số đọc từ cảnh.";
      const rows = r.skeletons.map((s) => h("tr", null, h("td", null, s.root), h("td", null, num(s.joints)), h("td", null, num(r.meshes.filter((m) => s.meshes.includes(m.name)).reduce((n, m) => n + m.triangles, 0)))));
      if (!rows.length) rows.push(h("tr", null, h("td", { colspan: 3 }, "Mục này không có bộ xương trên sân.")));
      table.replaceChildren(h("table", { class: "lab-table ch-table", data: { hook: "skeleton-table", from: "scene" } }, h("tr", null, h("th", null, "Bộ xương"), h("th", null, "Xương"), h("th", null, "Tam giác")), ...rows));
      if (assets) table.append(button({ variant: "outline", size: "sm", cmd: "char.assets", args: true }, "Đọc lại"));
      return;
    }
    const { manifest, budgets } = assets;
    hint.textContent = `Từ ${manifest.schema}, ghi lúc ${new Date(manifest.written).toLocaleString("vi")}. Ô đỏ: vượt ngân sách trong catalog/budgets.json.`;
    const head = h("tr", null, ...["Mục", "Byte", "Tam giác", "Xương", "Texture"].map((t) => h("th", null, t)));
    const rows: HTMLElement[] = [];
    for (const e of CHARACTERS)
      for (const path of e.files) {
        const a = manifest.assets.find((x) => x.path === path);
        const b = budgets.assets[path] ?? budgets.default;
        const label = `${e.name} · ${path.split("/").pop()}`;
        if (!a || a.missing) {
          rows.push(h("tr", { data: { path } }, h("td", null, label), h("td", { colspan: 4 }, "không có trên máy")));
          continue;
        }
        const tex = Math.max(0, ...(a.images ?? []).map((i) => (i.size ? Math.max(...i.size) : 0)));
        const cell = (text: string, over: boolean, why: string) => h("td", { class: over ? "ch-over" : undefined, title: over ? why : undefined, data: { over: over || undefined } }, text);
        rows.push(
          h(
            "tr",
            { data: { path } },
            h("td", null, label),
            cell(MB(a.bytes ?? 0), b.maxBytes !== undefined && (a.bytes ?? 0) > b.maxBytes, `trên ${MB(b.maxBytes ?? 0)}`),
            cell(num(a.triangles ?? 0), b.maxTriangles !== undefined && (a.triangles ?? 0) > b.maxTriangles, `trên ${num(b.maxTriangles ?? 0)}`),
            cell(num(a.joints ?? 0), (b.joints !== undefined && a.joints !== b.joints) || (b.maxJoints !== undefined && (a.joints ?? 0) > b.maxJoints), b.joints !== undefined ? `ngân sách ghi đúng ${b.joints}` : `trên ${b.maxJoints}`),
            cell(tex ? tex + " px" : "-", b.maxTexture !== undefined && tex > b.maxTexture, `trên ${b.maxTexture} px`),
          ),
        );
      }
    table.replaceChildren(h("table", { class: "lab-table ch-table", data: { hook: "skeleton-table", from: "manifest" } }, head, ...rows), button({ variant: "outline", size: "sm", cmd: "char.assets", args: true }, "Đọc lại"));
  }

  function drawLocal() {
    const list = o.stand.list();
    localList.replaceChildren(
      ...list.map((m) =>
        h(
          "div",
          { class: "ch-model flex flex-wrap items-center gap-1.5 rounded-xl bg-inset p-3", data: { hook: "model-card", id: m.entry.id } },
          h("span", { class: "min-w-0 flex-1 truncate text-sm font-medium", title: m.entry.name }, m.entry.name),
          button({ variant: "outline", size: "sm", cmd: "item.choose", args: m.entry.id }, "Xem"),
          button({ variant: "ghost", size: "sm", cmd: "char.drop", args: m.entry.id, attrs: { title: "Bỏ model này và trả lại bộ nhớ GPU của nó" } }, "Bỏ"),
          h(
            "small",
            { class: "w-full text-xs text-dim" },
            `${MB(m.stats.bytes)} · ${num(m.stats.triangles)} tam giác · ${m.stats.joints} xương · ${m.stats.texture || "-"} px`,
            m.over.length ? h("b", { class: "ch-over font-semibold text-danger" }, ` vượt ngân sách default: ${m.over.map((x) => (x === "bytes" ? "byte" : "texture")).join(", ")}`) : "",
            m.scale !== 1 ? ` · thu phóng ${m.scale.toFixed(3)}` : "",
          ),
        ),
      ),
    );
  }

  function draw() {
    drawAbout();
    statsKey = "";
    drawStats();
    drawTable();
    drawLocal();
  }

  async function open(f: File) {
    if (f.size > HEAVY_BYTES) toast(`${f.name}: ${MB(f.size)}, trên 40 MB, có thể nặng`, { error: true });
    try {
      const m = await o.stand.open(f);
      drawLocal();
      o.opened(m);
      return m;
    } catch (e) {
      toast(`Không mở được ${f.name}: ${(e as Error).message}`, { error: true });
      throw e;
    }
  }
  file.addEventListener("change", () => {
    const f = file.files?.[0];
    file.value = "";
    if (f) void open(f).catch(() => undefined);
  });
  function drop(id: string) {
    if (!o.stand.list().some((m) => m.entry.id === id)) return false;
    o.dropping(id);
    const ok = o.stand.drop(id);
    drawLocal();
    return ok;
  }

  commands.add(
    { id: "char.open", title: "Mở model từ máy (.glb, .gltf)", group: "Nhân vật", run: () => file.click() },
    { id: "char.drop", title: "Bỏ một model mở từ máy", group: "Nhân vật", run: (id) => typeof id === "string" && drop(id) },
    { id: "char.assets", title: "Đọc lại số model và ngân sách", group: "Nhân vật", run: (fresh) => fetchAssets(fresh === true) },
  );

  effect(() => {
    if (!o.shown()) return;
    o.stage();
    o.project.rev();
    draw();
    void fetchAssets();
  });
  // A model still loading (a VRM file, a local model, the bosses' files) or a new skeleton: read again each second while
  // the tab shows; the rows are written only when a number changed. Nothing runs while it is hidden (Studio v3 F2).
  every(o.shown, drawStats);

  return {
    /** Every entry of the book: characters and bosses, the weapons, the local models last. */
    list: entries,
    /** The entry of an item (the one on stage without an argument). */
    entry: (item?: string) => (item ? (bookOf(item) ?? entries().find((e) => e.item === item)) : entryNow()),
    /** What the item on stage draws, read now (apps/studio/characters/model.ts). */
    model: () => o.model(),
    /** The numbers the tab shows, by stat (data-stat), as written. */
    shown: () => Object.fromEntries([...pane.querySelectorAll<HTMLElement>("dd[data-stat]")].map((d) => [d.dataset.stat!, d.textContent ?? ""])),
    local: () => o.stand.list(),
    open,
    drop,
    /** The dev server's manifest and budgets; null in a build. */
    assets: () => fetchAssets(),
  };
}
