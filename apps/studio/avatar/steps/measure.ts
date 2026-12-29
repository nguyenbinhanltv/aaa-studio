// Local landmark notes are indexed by character, view and pixels. They never enter an image request.
import { revisionOf } from "../../../../packages/animation/identity";
import { t } from "../../lang";
import { activeProject } from "../../project/storage";
import { button } from "../../ui/button";
import { fire } from "../../ui/commands";
import { dialog } from "../../ui/dialog";
import { h } from "../../ui/dom";
import { saveJson } from "../../ui/download";
import { input } from "../../ui/field";
import { select } from "../../ui/select";
import { tokenColour } from "../../ui/token-colour";
import { captureShape, overlap, photograph, ratios, SIZE, type Dots, type Location } from "./outline";
import type { Model } from "./reference";

const points: [keyof Dots, string][] = [
  ["top", t("Top of head")], ["chin", t("Chin")], ["feet", t("Sole line")],
  ["hip", t("Hip centre")], ["shoulderA", t("Shoulder A")], ["shoulderB", t("Shoulder B")],
  ["hipA", t("Hip A")], ["hipB", t("Hip B")],
];
const local = new Map<string, Dots>();
type Picture = { key: string; name: string; url: string; view: string; match: boolean };
const pct = (value?: number) => value === undefined ? "—" : (value * 100).toFixed(1) + "%";
const words = (text: string) => h("p", { class: "m-0 text-xs leading-relaxed text-dim" }, text);
const field = (label: string, control: HTMLElement) => h("label", { class: "grid min-w-0 gap-1 text-xs text-dim" }, label, control);
const cmd = (label: string, op: string) => button({ cmd: "avatar.measure", args: { op }, variant: "outline", size: "sm" }, label);
const send = (op: string, value?: unknown) => void fire("avatar.measure", { op, value });
const valid = (v: unknown): v is Location => Array.isArray(v) && v.length === 2 && v.every((x) => Number.isFinite(x) && x >= 0 && x <= 1);

export function measurePictures(id: string, views: Picture[], model: Model | undefined, closed: () => void) {
  const source = h("canvas", { class: "mx-auto block max-h-[50vh] max-w-full cursor-crosshair rounded-md", role: "img",
    "aria-label": t("Landmarks on the approved picture") });
  const heat = h("canvas", { width: SIZE, height: SIZE, class: "mx-auto block h-auto w-full max-w-96 rounded-md", role: "img",
    "aria-label": t("Difference between picture and mesh") });
  const heatText = words(""), result = words(""), status = words(""), other = words("");
  const axis = (label: string) => input({ type: "number", value: "", min: 0, max: 100, step: 0.1, class: "min-w-0 w-full text-xs", "aria-label": label });
  const x = axis("X %"), y = axis("Y %");
  const pick = select({ size: "sm", label: t("Landmark"), options: points.map(([value, label]) => ({ value, label })), onChange: () => draw() });
  const view = select({ size: "sm", label: t("View"), options: views.map(({ key, name }) => ({ value: key, label: name })), onChange: (v) => send("view", v) });
  const point = () => pick.select.value as keyof Dots;
  let current = views[0], version = "", dots: Dots = {}, ticket = 0;
  const past: Dots[] = [];
  let image: HTMLImageElement | undefined, mask: ReturnType<typeof photograph>, shape: ReturnType<typeof captureShape>;
  let last: { iou: number; extra: number; missing: number } | undefined;
  const did = new Map<string, number>();
  function values() {
    const r = ratios(dots, source.width, source.height, ["front", "back"].includes(current.view));
    if (!current.key.startsWith("three-")) delete r.heads;
    return r;
  }
  const pane = dialog({ name: "avatar-measure", title: t("Landmarks and silhouette"),
    description: t("Click a point or enter X and Y percentages. Measurements stay in this window. Compare like views at rest. Results are for review only."),
    className: "w-[min(94vw,960px)] max-w-none",
    body: h("div", { class: "grid min-w-0 grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(14rem,0.7fr)]" },
      h("div", { class: "flex min-w-0 flex-col gap-2" }, view.root, source, status, result),
      h("div", { class: "flex min-w-0 flex-col gap-2" }, pick.root,
        h("div", { class: "grid grid-cols-2 gap-2" }, field("X %", x), field("Y %", y)),
        h("div", { class: "flex flex-wrap gap-1" }, cmd(t("Set point"), "place"), cmd(t("Undo"), "undo"), cmd(t("Remove point"), "clear")),
        heat, heatText, other)),
    footer: [cmd(t("Save measurements"), "save"), cmd(t("Close"), "close")],
    onClose: () => { ticket++; closed(); } });
  const colour = () => ({ miss: tokenColour("--st-ink-line"), extra: tokenColour("--st-ink-print"), both: tokenColour("--st-text-disabled") });
  function draw() {
    const w = source.width, h = source.height, g = source.getContext("2d")!;
    const v = dots[point()];
    x.value = v ? (v[0] * 100).toFixed(2) : "";
    y.value = v ? (v[1] * 100).toFixed(2) : "";
    if (!image) return;
    g.clearRect(0, 0, w, h);
    g.drawImage(image, 0, 0, w, h);
    const { miss, extra, both } = colour();
    for (const [i, [key]] of points.entries()) {
      const at = dots[key];
      if (!at) continue;
      const px = at[0] * w, py = at[1] * h;
      g.fillStyle = point() === key ? extra : miss;
      g.beginPath(); g.arc(px, py, 7, 0, 2 * Math.PI); g.fill();
      g.strokeStyle = tokenColour("--st-ink-halo"); g.stroke();
      g.fillStyle = tokenColour("--st-ink-words"); g.textAlign = "center"; g.font = "bold 11px sans-serif";
      g.fillText(String(i + 1), px, py + 4);
    }
    const r = values();
    result.textContent = t("Height in heads {n} · shoulders {s} · hips {h} · legs {l}",
      { n: r.heads?.toFixed(2) ?? "—", s: pct(r.shoulders), h: pct(r.hips), l: pct(r.legs) });
    const diff = current.match && shape && mask && overlap(mask, dots, shape, current.view);
    heat.hidden = !diff;
    last = undefined;
    heatText.textContent = t("Choose a matching mesh and picture at rest to compare outlines.");
    if (diff) {
      last = { iou: diff.iou, extra: diff.extra, missing: diff.missing };
      const ctx = heat.getContext("2d")!;
      ctx.clearRect(0, 0, SIZE, SIZE);
      for (let j = 0; j < diff.photo.length; j++) {
        if (!diff.mask[j] && !diff.photo[j]) continue;
        ctx.fillStyle = !diff.mask[j] ? miss : !diff.photo[j] ? extra : both;
        ctx.fillRect(j % SIZE, Math.floor(j / SIZE), 1, 1);
      }
      heatText.textContent = t("IoU {n} · missing in blue {m} px · extra in orange {x} px",
        { n: pct(diff.iou), m: diff.missing, x: diff.extra });
      did.set(current.key, diff.iou);
    } else did.delete(current.key);
    other.textContent = views.flatMap((v) => {
      const a = did.get(v.key);
      return v.match && a !== undefined ? [v.name + " " + pct(a)] : [];
    }).join(" · ");
  }
  async function read(v: Picture) {
    const mine = ++ticket;
    current = v;
    view.select.value = v.key;
    const head = v.key.startsWith("head-"), body = v.key.startsWith("body-");
    const options = pick.select.options;
    options[0].textContent = body ? t("Top of neck") : points[0][1];
    options[2].textContent = head ? t("Bottom edge") : points[2][1];
    for (let i = 0; i < points.length; i++) options[i].disabled = (body && i === 1) || (head && i >= 3);
    pick.select.selectedIndex = 0;
    image = undefined;
    last = undefined;
    version = "";
    dots = {};
    past.length = 0;
    source.hidden = heat.hidden = true;
    result.textContent = heatText.textContent = other.textContent = "";
    status.textContent = t("Loading…");
    const img = h("img", { src: v.url, alt: "" });
    try {
      await img.decode();
      if (ticket !== mine) return false;
      const scale = Math.min(960 / Math.max(img.naturalHeight, img.naturalWidth), 2);
      const w = source.width = Math.max(1, Math.round(scale * img.naturalWidth));
      const h = source.height = Math.max(1, Math.round(scale * img.naturalHeight));
      const ctx = source.getContext("2d", { willReadFrequently: true })!;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      version = revisionOf([activeProject(), id, v.key, w, h, revisionOf(new Uint8Array(data.buffer))].join(":"));
      dots = local.get(version) ?? {};
      mask = photograph(data, w, h);
      image = img;
      source.hidden = false;
      status.textContent = v.name + " · " + img.naturalWidth + " × " + img.naturalHeight;
      draw();
      return true;
    } catch {
      if (ticket === mine) status.textContent = t("Cannot read this picture.");
      return false;
    }
  }
  function mark(next?: Location) {
    if (!image) return false;
    past.push(dots);
    if (past.length > 30) past.shift();
    dots = { ...dots };
    if (next) dots[point()] = next;
    else delete dots[point()];
    local.set(version, dots);
    while (local.size > 64) local.delete(local.keys().next().value!);
    if (next) {
      do pick.select.selectedIndex = (pick.select.selectedIndex + 1) % points.length;
      while (pick.select.selectedOptions[0].disabled);
    }
    draw();
    return true;
  }
  source.addEventListener("click", (e) => {
    const rect = source.getBoundingClientRect();
    send("point", [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]);
  });
  function act({ op, value }: { op?: string; value?: unknown }) {
    if (op === "close") { pane.close(); return true; }
    if (op === "view") {
      const v = views.find((v) => v.key === value);
      return v ? read(v) : false;
    }
    if (!image) return false;
    if (op === "place" && x.value !== "" && y.value !== "") value = [+x.value / 100, +y.value / 100];
    if ((op === "place" || op === "point") && valid(value)) return mark(value);
    if (op === "clear") return mark();
    if (op === "undo" && past.length) {
      dots = past.pop()!;
      local.set(version, dots);
      draw();
      return true;
    }
    const record = { version: 1, view: current.key, image: version, dots,
      ratios: values(), comparison: last };
    if (op === "state") return structuredClone(record);
    if (op === "save") { saveJson("measurements.json", record, 2); return true; }
    return false;
  }
  pane.open();
  const solid = model && !model.off() && model.solid();
  if (solid) {
    try { shape = captureShape(solid, model.turn?.() ?? 0); }
    catch { shape = undefined; }
  }
  return { act, ready: read(current), close: pane.close, draw };
}
