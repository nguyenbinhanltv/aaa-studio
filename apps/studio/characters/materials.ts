// Studio v3 W2: the Nhân vật workspace's Vật liệu tab (inspector) and LOD tab (dock), read-only. Both show the model on
// stage as ./model.ts reads it from the loaded objects: the materials with their type, meshes and texture slots, and the
// textures with their size, colour space and GPU estimate; the LOD levels with the distance each starts at and what it
// draws (a model without three's T.LOD draws one level everywhere, and the tab says so). Like the Sổ nhân vật they read
// again when the item changes and each second while shown, and write rows only when a number changed.
import { t } from "../lang";
import { h } from "../ui/dom";
import { badge } from "../ui/bits";
import { dataTable, int, measure } from "../ui/table";
import { effect, every, type Read } from "../ui/store";
import { lodLevels, type ModelStats, type MaterialRow, type TextureRow, type LodLevel } from "./model";

const MB = (b: number) => measure(b / 1048576, 1, "MB");
const px = (w: number, h: number) => (w || h ? `${int(w)} × ${int(h)}` : "-");

interface Common {
  /** The item on stage changed (apps/studio/studio.ts's onStage). */
  stage: Read<string>;
  shown: Read<boolean>;
  model(): ModelStats;
}

/** Draw `fn` when the tab shows and the item changes, and each second while it shows when the model's numbers changed. */
function follow(o: Common, key: (m: ModelStats) => string, draw: (m: ModelStats) => void) {
  let last = "";
  const run = (force: boolean) => {
    const m = o.model();
    const k = o.stage.peek() + "|" + key(m);
    if (!force && k === last) return;
    last = k;
    draw(m);
  };
  effect(() => {
    if (!o.shown()) return;
    o.stage();
    run(true);
  });
  // A model still loading: read again each second, only while the tab shows (Studio v3 F2: no setInterval).
  every(o.shown, () => run(false));
}

export function materialPanel(pane: HTMLElement, o: Common) {
  const head = h("div", { class: "ch-summary" });
  const list = h("div", { class: "ch-materials" });
  const textures = dataTable<TextureRow>({
    id: "char-textures",
    label: t("Textures of the model on stage"),
    class: "lab-table ch-textures",
    empty: t("This model has no textures."),
    columns: [
      { id: "name", label: "Texture", value: (t) => t.name, cell: (t) => h("span", { title: t.slots.join("\n") }, t.name) },
      { id: "size", label: t("Size (px)"), num: true, title: t("Width × height"), value: (t) => t.width * t.height, cell: (t) => px(t.width, t.height) },
      { id: "slots", label: t("Slots"), num: true, title: t("How many material slots use it"), value: (t) => t.slots.length },
      { id: "bytes", label: "GPU", num: true, title: t("An estimate: 4 bytes a pixel, a third more with mipmaps"), value: (t) => t.bytes, cell: (t) => MB(t.bytes) },
    ],
  });
  const texture = h("div", { class: "lab-section" }, h("h4", null, "Texture"), h("div", { class: "lab-scroll" }, textures.root));
  pane.append(h("div", { class: "lab-section" }, h("h4", null, t("The model's materials")), head, list), texture);

  const card = (m: MaterialRow) =>
    h(
      "div",
      { class: "ch-material", data: { material: m.name, type: m.type } },
      h("div", { class: "ch-material-head" }, h("strong", null, m.name), badge(m.type, "secondary")),
      h("small", null, [m.meshes === 1 ? t("1 mesh · {triangles} triangles", { triangles: int(m.triangles) }) : t("{meshes} meshes · {triangles} triangles", { meshes: int(m.meshes), triangles: int(m.triangles) }), ...(m.transparent ? [t("transparent")] : []), ...(m.doubleSided ? [t("double-sided")] : [])].join(" · ")),
      m.textures.length
        ? h("dl", { class: "ch-slots" }, ...m.textures.flatMap((t) => [h("dt", null, t.slot), h("dd", null, `${t.texture} · ${px(t.width, t.height)}`)]))
        : h("small", { class: "ch-none" }, t("No textures")),
    );

  follow(
    o,
    (m) => [m.meshes, m.materials.length, m.textures.length, m.textureBytes].join("|"),
    (m) => {
      head.replaceChildren(
        m.meshes
          ? h(
              "dl",
              { data: { hook: "item-facts" }, class: "lab-now ch-entry ch-numbers" },
              h("dt", null, t("Materials")),
              h("dd", { data: { stat: "materials" } }, int(m.materials.length)),
              h("dt", null, "Texture"),
              h("dd", { data: { stat: "textures" } }, int(m.textures.length)),
              h("dt", null, t("Texture memory")),
              h("dd", { data: { stat: "textureBytes" }, title: t("An estimate on the GPU") }, MB(m.textureBytes)),
            )
          : h("p", { data: { hook: "item-hint" }, class: "ch-hint" }, t("No model on stage yet.")),
      );
      list.replaceChildren(...m.materials.map(card));
      texture.hidden = !m.meshes;
      textures.set(m.textures);
    },
  );
  return { rows: () => [...list.querySelectorAll<HTMLElement>(".ch-material")].map((c) => ({ name: c.dataset.material!, type: c.dataset.type! })) };
}

export function lodPanel(pane: HTMLElement, o: Common) {
  const hint = h("p", { data: { hook: "item-hint" }, class: "ch-hint" });
  type Row = LodLevel & { lod: string; level: number };
  const table = dataTable<Row>({
    id: "char-lod",
    label: t("LOD levels of the model on stage"),
    class: "lab-table ch-lod",
    empty: t("No model on stage yet."),
    columns: [
      { id: "level", label: t("Level"), value: (r) => r.level, cell: (r) => `${r.lod} · LOD${r.level}` },
      { id: "distance", label: t("From (m)"), num: true, title: t("The camera distance at which this level starts"), value: (r) => r.distance, cell: (r) => measure(r.distance, 1, "m") },
      { id: "triangles", label: t("Triangles"), num: true, value: (r) => r.triangles, cell: (r) => int(r.triangles) },
      { id: "meshes", label: "Mesh", num: true, value: (r) => r.meshes },
    ],
  });
  pane.append(h("div", { class: "lab-section" }, hint, h("div", { class: "lab-scroll" }, table.root)));
  follow(
    o,
    (m) => [m.meshes, m.triangles, lodLevels(m)].join("|"),
    (m) => {
      // Said once, as in Materials: no table without a model.
      table.root.hidden = !m.meshes;
      if (!m.meshes) {
        hint.textContent = t("No model on stage yet.");
        table.set([]);
        return;
      }
      if (m.lods.length) {
        hint.textContent = t("{n} LOD groups, {m} levels at most. Read from the model's T.LOD.", { n: int(m.lods.length), m: int(lodLevels(m)) });
        table.set(m.lods.flatMap((l) => l.levels.map((v, i) => ({ ...v, lod: l.name, level: i }))));
      } else {
        hint.textContent = t("This model has no LOD: one level, drawn in full at every distance.");
        table.set([{ lod: t("Original"), level: 0, distance: 0, triangles: m.triangles, meshes: m.meshes }]);
      }
    },
  );
  return { rows: () => [...table.root.querySelectorAll("tbody tr:not(.ui-table-empty)")].map((tr) => [...tr.children].map((c) => c.textContent ?? "")) };
}
