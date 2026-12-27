// Studio v3 W2: the Nhân vật workspace's Vật liệu tab (inspector) and LOD tab (dock), read-only. Both show the model on
// stage as ./model.ts reads it from the loaded objects: the materials with their type, meshes, colours (as in the file, and
// as on the stage where that is another one) and texture slots, each with a small picture, and the textures with their size,
// colour space and GPU estimate; the cards are there at once and their pictures follow, a few a frame; the LOD levels with the distance each starts at and what it draws (a model without three's
// T.LOD draws one level everywhere, and the tab says so). Like the Sổ nhân vật they read again when the item changes and each
// second while shown, and write rows only when a number changed.
import { t } from "../lang";
import { h } from "../ui/dom";
import { badge } from "../ui/bits";
import { button } from "../ui/button";
import { icon } from "../ui/icons";
import type { studioParts } from "./hidden";
import { dataTable, int, measure } from "../ui/table";
import { effect, every, type Read } from "../ui/store";
import { lodLevels, pictureOf, type ColourRow, type ModelStats, type MaterialRow, type TextureRow, type LodLevel } from "./model";
import type { Texture } from "three";

const MB = (b: number) => measure(b / 1048576, 1, "MB");
const px = (w: number, h: number) => (w || h ? `${int(w)} × ${int(h)}` : "-");

/** The longer side of a texture's small picture, in its own pixels: twice what it shows at. */
const SMALL = 80;
/** How many are asked for in one frame. */
const A_FRAME = 2;
const pictures = new WeakMap<Texture, HTMLCanvasElement | null>();
type Source = CanvasImageSource & { width: number; height: number; data?: ArrayLike<number> };
/** What a texture is drawn from; null for one the page cannot draw: compressed for the GPU, not read yet, or made of other
 *  numbers than bytes. */
function sourceOf(t: Texture): Source | null {
  const image = t.image as Source | null;
  if (!image?.width || !image.height || (t as Texture & { isCompressedTexture?: boolean }).isCompressedTexture) return null;
  return !image.data || image.data instanceof Uint8Array || image.data instanceof Uint8ClampedArray ? image : null;
}
/** Its small picture, empty. */
function blank({ width, height }: Source, props = {}) {
  const k = Math.min(1, SMALL / Math.max(width, height));
  return h("canvas", { ...props, width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) });
}
/** A texture small, made once; null for one that cannot be drawn. The browser makes it small beside the page's own work: drawn
 *  from the large one on a canvas, a few of 4096 px hold up the stage. */
async function small(t: Texture, image: Source): Promise<HTMLCanvasElement | null> {
  const known = pictures.get(t);
  if (known !== undefined) return known;
  const to = blank(image);
  let made: HTMLCanvasElement | null = to;
  try {
    // A texture made of numbers: four bytes a pixel, or no picture.
    const from = image.data ? new ImageData(new Uint8ClampedArray(image.data), image.width, image.height) : image,
      of = await createImageBitmap(from, { resizeWidth: to.width, resizeHeight: to.height, resizeQuality: "medium" });
    to.getContext("2d")!.drawImage(of, 0, 0, to.width, to.height);
    of.close();
  } catch {
    made = null;
  }
  pictures.set(t, made);
  return made;
}
/** The pictures of the cards that are there, while the tab shows and the item is the one they are of. */
function painter(o: Common) {
  let waiting: (() => Promise<void>)[] = [],
    frame = 0,
    item = "";
  const next = async () => {
    if (!o.shown.peek() || item !== o.stage.peek()) waiting = [];
    await Promise.all(waiting.splice(0, A_FRAME).map((paint) => paint()));
    frame = waiting.length && requestAnimationFrame(next);
  };
  return {
    /** Others take the place of the cards: what those still waited for is not drawn. */
    start() {
      waiting = [];
      item = o.stage.peek();
    },
    /** A copy for each slot: one element stands in one place. Empty until its turn, unless the texture was drawn before. */
    picture(t: Texture | undefined, slot: string, name: string) {
      const from = t && sourceOf(t);
      if (!from || pictures.get(t) === null) return "";
      const c = blank(from, { class: "ch-picture", role: "img", "aria-label": name, data: { hook: "texture-picture", slot } });
      const known = pictures.get(t),
        paint = (of: HTMLCanvasElement | null) => (of ? void c.getContext("2d")!.drawImage(of, 0, 0) : c.remove());
      if (known) paint(known);
      else {
        waiting.push(() => small(t, from).then(paint));
        frame ||= requestAnimationFrame(next);
      }
      return c;
    },
  };
}
/** A colour with its code, on one line with what it is. */
const swatch = (hex: string, what = "", title?: string) =>
  h("span", { class: "ch-colour", title }, what, h("span", { class: "ch-swatch", style: { backgroundColor: hex }, "aria-hidden": "true", data: { swatch: "" } }), h("code", null, hex));
const colour = (c: ColourRow) => [
  h("dt", null, c.slot),
  h(
    "dd",
    { data: { colour: c.file, slot: c.slot, ...(c.stage !== c.file && { onStage: c.stage }) } },
    swatch(c.file),
    c.stage !== c.file &&
      swatch(c.stage, t("on the stage"), c.tried ? t("Tried in the tab Shader; the file keeps its own") : t("The Studio draws this colour darker, to fit the light of its stage; the file keeps its own")),
  ),
];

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

export function materialPanel(pane: HTMLElement, o: Common & { parts: Pick<ReturnType<typeof studioParts>, "away" | "rev"> }) {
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

  const { start, picture } = painter(o);
  /** The eye of each card, by its material's id. */
  const eyes = new Map<string, { root: HTMLElement; eye: HTMLButtonElement; name: string }>();
  function drawEyes() {
    const away = o.parts.away([...eyes.keys()]);
    for (const [id, { root, eye, name }] of eyes) {
      const off = away.has(id);
      root.dataset.away = String(off);
      eye.setAttribute("aria-pressed", String(off));
      eye.title = off ? t("Show {name} again", { name }) : t("Hide {name} on the stage; the file keeps it", { name });
      eye.replaceChildren(icon(off ? "eyeOff" : "eye"));
    }
  }
  const card = (m: MaterialRow) => {
    const eye = button({ variant: "ghost", size: "icon", cmd: "parts.toggle", args: m.id, label: t("Hide {name}", { name: m.name }) }),
      root = body(m, eye);
    eyes.set(m.id, { root, eye, name: m.name });
    return root;
  };
  const body = (m: MaterialRow, eye: HTMLButtonElement) =>
    h(
      "div",
      { class: "ch-material", data: { material: m.name, materialId: m.id, type: m.type } },
      h(
        "div",
        { class: "ch-material-head" },
        h("strong", null, m.name),
        badge(m.type, "secondary"),
        h("span", { class: "ch-material-tools" }, button({ variant: "ghost", size: "sm", cmd: "parts.only", args: m.id, label: t("Show only {name}", { name: m.name }), attrs: { title: t("Hide every other part; once more brings them all back") } }, t("Show only")), eye),
      ),
      h("small", null, [m.meshes === 1 ? t("1 mesh · {triangles} triangles", { triangles: int(m.triangles) }) : t("{meshes} meshes · {triangles} triangles", { meshes: int(m.meshes), triangles: int(m.triangles) }), ...(m.transparent ? [t("transparent")] : []), ...(m.doubleSided ? [t("double-sided")] : [])].join(" · ")),
      (m.colours.length > 0 || m.textures.length > 0) &&
        h("dl", { class: "ch-slots" }, ...m.colours.flatMap(colour), ...m.textures.flatMap((t) => [h("dt", null, t.slot), h("dd", null, picture(pictureOf.get(t), t.slot, t.texture), `${t.texture} · ${px(t.width, t.height)}`)])),
      !m.textures.length && h("small", { class: "ch-none" }, t("No textures")),
    );

  follow(
    o,
    (m) => [m.meshes, m.textures.length, m.textureBytes, ...m.materials.map((x) => [x.id, ...x.colours.map((c) => c.file + c.stage)])].join("|"),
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
      start();
      eyes.clear();
      list.replaceChildren(...m.materials.map(card));
      drawEyes();
      texture.hidden = !m.meshes;
      textures.set(m.textures);
    },
  );
  effect(() => {
    o.parts.rev();
    drawEyes();
  });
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
