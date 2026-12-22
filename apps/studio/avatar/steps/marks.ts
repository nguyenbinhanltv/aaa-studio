// Round A4: the marks of step 2 (Ảnh) as the Charakuru kit 2.0.0 keeps and draws them (charakuru/public/app/steps/
// early.mjs markSVG, early-data.mjs). A mark is a pen line, a ring, an arrow or a pin on one of the 8 images, or "whole"
// (make that image again, no points); its points are in a viewBox 1000 wide over the image; its number is its place in
// the list (all 8 images, in the order the marks were made). The marked pictures sent to the agent (PUT
// …/early/overlay/<key>) are the image on white with its marks and numbers drawn over it, 1:1 with the kit.
import { SaidError, t } from "../../lang";
import { IMAGE_KEYS } from "../../../../packages/avatar/steps/early-data.mjs";

export { IMAGE_KEYS };
export type ImageKey = (typeof IMAGE_KEYS)[number];
export type MarkType = "pen" | "ring" | "arrow" | "pin" | "whole";
export interface Mark {
  id: string;
  key: ImageKey;
  type: MarkType;
  color: string;
  points: number[][];
  note: string;
}
export interface Marks {
  seq: number;
  items: Mark[];
}
export const noMarks = (): Marks => ({ seq: 0, items: [] });
/** The marks of a server answer, or none. */
export const marksOf = (m: unknown): Marks => {
  const x = m as Marks | null;
  return x && Array.isArray(x.items) ? { seq: x.seq || 0, items: x.items } : noMarks();
};

/** The image names, as the step shows them. */
export const IMAGE_NAMES: Record<ImageKey | "source", string> = {
  source: t("Source picture"),
  "head-front": t("Head · front"),
  "head-left": t("Head · left"),
  "head-right": t("Head · right"),
  "head-back": t("Head · back"),
  "body-front": t("Body · front"),
  "body-left": t("Body · left"),
  "body-right": t("Body · right"),
  "body-back": t("Body · back"),
};
export const VIEW_NAMES: Record<string, string> = { front: t("Front"), left: t("Left"), right: t("Right"), back: t("Back", "view") };
export const TYPE_NAMES: Record<MarkType, string> = { pen: t("Pen"), ring: t("Ring", "mark"), arrow: t("Arrow"), pin: t("Note"), whole: t("Draw the whole image again") };
/** The kit's three mark colours (stored in project.json as they are) and the colour of a "whole" mark. */
export const COLORS = [
  ["#ff5a5f", t("Red")],
  ["#ff9f1c", t("Orange")],
  ["#3d8bfd", t("Blue")],
] as const;
export const WHOLE_COLOR = "#ff8a4c";

const SVG = "http://www.w3.org/2000/svg";
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, ...kids: Node[]) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}
export const svgEl = s;

/** One mark as SVG with its number badge (num 0: none, while it is being drawn). */
export function markSvg(m: Pick<Mark, "type" | "color" | "points"> & { id?: string }, num: number, hot = false) {
  const pts = m.points.length ? m.points : [[0, 0]];
  const [a, b = a] = pts;
  const c = m.color,
    sw = 9;
  const g = s("g", { class: "av-mk" + (hot ? " hot" : ""), "data-hook": "avatar-mark", "data-mark": m.id ?? "" });
  if (m.type === "pen") g.append(s("polyline", { points: m.points.map((q) => q.join(",")).join(" "), fill: "none", stroke: c, "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  if (m.type === "ring") g.append(s("ellipse", { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(b[0] - a[0]) / 2, ry: Math.abs(b[1] - a[1]) / 2, fill: "none", stroke: c, "stroke-width": sw }));
  if (m.type === "arrow") {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]),
      head = (d: number) => [b[0] - 34 * Math.cos(ang + d), b[1] - 34 * Math.sin(ang + d)];
    g.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": sw, "stroke-linecap": "round" }), s("polygon", { points: `${b.join(",")} ${head(0.45).join(",")} ${head(-0.45).join(",")}`, fill: c }));
  }
  if (num > 0) {
    const at = m.type === "ring" ? [Math.min(a[0], b[0]), Math.min(a[1], b[1])] : a,
      r = m.type === "pin" ? 28 : 22;
    g.append(
      s("circle", { cx: at[0], cy: at[1], r, fill: c, stroke: "#fff", "stroke-width": 4 }),
      s("text", { x: at[0], y: at[1], dy: ".36em", "text-anchor": "middle", "font-size": Math.round(r * 1.1), "font-weight": 800, "font-family": "system-ui,sans-serif", fill: "#fff" }, document.createTextNode(String(num))),
    );
  }
  return g;
}

/** The height of an image's viewBox, 1000 wide. */
export const viewHeight = (aspect: number) => Math.round(1000 / (aspect || 0.8));

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => fail(new SaidError(t("The image could not be read")));
    i.src = url;
  });

/** The picture the agent reads for one image: the image on white, its marks and numbers drawn over it (a PNG). */
export async function overlayPng(url: string, marks: { mark: Mark; num: number }[]) {
  const img = await loadImage(url);
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff"; // transparent pictures on white, as the agent sees them
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0);
  const svg = s("svg", { xmlns: SVG, width: w, height: h, viewBox: `0 0 1000 ${viewHeight(w / h)}`, preserveAspectRatio: "none" }, ...marks.map((x) => markSvg(x.mark, x.num)));
  const link = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  try {
    g.drawImage(await loadImage(link), 0, 0, w, h);
  } finally {
    URL.revokeObjectURL(link);
  }
  return new Promise<Blob>((done, fail) => cv.toBlob((b) => (b ? done(b) : fail(new SaidError(t("The marked image could not be drawn")))), "image/png"));
}
