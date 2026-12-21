// The images step of the VRM workshop: the source and the 8 images on one sheet, one image enlarged to mark what the
// agent should fix (pen, circle, arrow, comment, or redo the whole image), and the numbered notes. Marks are kept in
// a viewBox 1000 wide, as the kit stores them; each marked image is also sent as a PNG with its marks drawn on it
// (PUT .../early/overlay/<key>), which the agent reads with the request.
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { textarea } from "../ui/field";
import { vrmApi, type EarlyView } from "./api";
import { IMAGE_KEYS, type ImageKey, type Mark, type Marks, type MarkType } from "./early";
import { L } from "./lang";

type Key = ImageKey | "source";
type Tool = "select" | "pen" | "ring" | "arrow" | "pin" | "erase";

// Words are looked up when drawn, so a change of language shows on the next redraw.
const NAME = (): Record<Key, string> => ({
  source: L("Ảnh nguồn", "Source"),
  "head-front": L("Đầu · trước", "Head front"),
  "head-left": L("Đầu · trái", "Head left"),
  "head-right": L("Đầu · phải", "Head right"),
  "head-back": L("Đầu · sau", "Head back"),
  "body-front": L("Thân · trước", "Body front"),
  "body-left": L("Thân · trái", "Body left"),
  "body-right": L("Thân · phải", "Body right"),
  "body-back": L("Thân · sau", "Body back"),
});
const nameOf = (k: Key) => NAME()[k];
const SHORT = (): Record<string, string> => ({ front: L("Trước", "Front"), left: L("Trái", "Left"), right: L("Phải", "Right"), back: L("Sau", "Back") });
const TOOLS = (): [Tool, string, string][] => [
  ["select", L("Chọn dấu", "Select"), "↖"],
  ["pen", L("Bút", "Pen"), "✎"],
  ["ring", L("Khoanh", "Circle"), "◯"],
  ["arrow", L("Mũi tên", "Arrow"), "↗"],
  ["pin", L("Ghi chú", "Comment"), "✱"],
  ["erase", L("Xóa dấu", "Erase"), "⌫"],
];
const COLORS = ["#ff5a5f", "#ff9f1c", "#3d8bfd"];
const TYPE = (): Record<MarkType, string> => ({
  pen: L("Bút", "Pen"),
  ring: L("Khoanh", "Circle"),
  arrow: L("Mũi tên", "Arrow"),
  pin: L("Ghi chú", "Comment"),
  whole: L("Làm lại cả ảnh", "Redo the whole image"),
});
const NAV: Key[] = ["source", ...IMAGE_KEYS];
const SVG = "http://www.w3.org/2000/svg";

function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, ...kids: Node[]) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

/** One mark as SVG, with its number badge (num 0: none, while drawing). */
export function markSvg(m: Pick<Mark, "type" | "color" | "points"> & { id?: string }, num: number, hot = false) {
  const pts = m.points.length ? m.points : [[0, 0]];
  const [a, b = a] = pts;
  const c = m.color;
  const sw = 9;
  const g = s("g", { class: "st-vrm-mk" + (hot ? " hot" : ""), "data-mark": m.id ?? "" });
  if (m.type === "pen") g.append(s("polyline", { points: pts.map((q) => q.join(",")).join(" "), fill: "none", stroke: c, "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  if (m.type === "ring") g.append(s("ellipse", { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(b[0] - a[0]) / 2, ry: Math.abs(b[1] - a[1]) / 2, fill: "none", stroke: c, "stroke-width": sw }));
  if (m.type === "arrow") {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const tip = (d: number) => [b[0] - 34 * Math.cos(ang + d), b[1] - 34 * Math.sin(ang + d)].join(",");
    g.append(
      s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": sw, "stroke-linecap": "round" }),
      s("polygon", { points: `${b.join(",")} ${tip(0.45)} ${tip(-0.45)}`, fill: c }),
    );
  }
  if (num > 0) {
    const at = m.type === "ring" ? [Math.min(a[0], b[0]), Math.min(a[1], b[1])] : a;
    const r = m.type === "pin" ? 28 : 22;
    const t = s("text", { x: at[0], y: at[1], dy: ".36em", "text-anchor": "middle", "font-size": Math.round(r * 1.1), "font-weight": 800, "font-family": "system-ui,sans-serif", fill: "#fff" });
    t.textContent = String(num);
    g.append(s("circle", { cx: at[0], cy: at[1], r, fill: c, stroke: "#fff", "stroke-width": 4 }), t);
  }
  return g;
}

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = fail;
    i.src = url;
  });

export interface MarksHost {
  id(): string;
  data(): EarlyView | null;
  marks(): Marks;
  readOnly(): boolean;
  /** The marks changed: save them (debounced by the host). */
  changed(): void;
  /** Redraw the stage and the panel. */
  redraw(): void;
  /** The agent is working on one of these kinds of request for this character. */
  working(kinds: string[]): boolean;
}

export function marksUi(host: MarksHost) {
  let sel: Key | "" = "";
  let tool: Tool = "pen";
  let color = COLORS[0];
  let colOpen = false;
  let cmp = false;
  let hot = "";
  let focus = "";
  const nat: Record<string, number> = {};
  const sent: Record<string, string> = {};
  let overlayTimer = 0;
  let fit: ResizeObserver | null = null;

  const notes = () => host.marks().items;
  const numOf = (id: string) => notes().findIndex((n) => n.id === id) + 1;
  const marksOn = (k: Key) => notes().filter((n) => n.key === k && n.type !== "whole");
  const wholeOn = (k: Key) => notes().some((n) => n.key === k && n.type === "whole");
  const imgSrc = (k: Key) => (k === "source" ? host.data()?.source?.url : host.data()?.images[k]?.url) ?? "";
  const aspect = (k: Key) => {
    const d = k === "source" ? host.data()?.source : host.data()?.images[k];
    return d?.width && d?.height ? d.width / d.height : nat[k] || 0.8;
  };
  const viewH = (k: Key) => Math.round(1000 / aspect(k));
  const available = () => NAV.filter((k) => !!imgSrc(k));

  function changed() {
    host.changed();
    window.clearTimeout(overlayTimer);
    const id = host.id();
    overlayTimer = window.setTimeout(() => void drawOverlays(id), 900);
  }

  function addNote(m: Omit<Mark, "id" | "key" | "note">) {
    if (!sel || sel === "source") return;
    const l = host.marks();
    const n: Mark = { id: `n${++l.seq}`, key: sel, note: "", ...m };
    l.items.push(n);
    focus = n.id;
    changed();
  }

  function toggleWhole(k: ImageKey) {
    const l = host.marks();
    const i = l.items.findIndex((n) => n.key === k && n.type === "whole");
    if (i >= 0) l.items.splice(i, 1);
    else {
      const n: Mark = { id: `n${++l.seq}`, key: k, type: "whole", color: "#ff8a4c", points: [], note: "" };
      l.items.push(n);
      focus = n.id;
    }
    changed();
  }

  function remove(id: string) {
    const l = host.marks();
    l.items = l.items.filter((n) => n.id !== id);
    changed();
  }

  function overlaySvg(k: Key) {
    const svg = s("svg", { viewBox: `0 0 1000 ${viewH(k)}`, preserveAspectRatio: "xMidYMid meet", class: "st-vrm-ov" });
    for (const m of marksOn(k)) svg.append(markSvg(m, numOf(m.id)));
    return svg;
  }

  // The source and the 8 images; a click enlarges one.
  function sheet() {
    const d = host.data();
    const fig = (k: ImageKey) => {
      if (!d?.images[k]) return h("i", { class: "st-vrm-gf ghost" + (host.working(["images", "image-fix"]) ? " shim" : "") });
      const n = marksOn(k).length;
      return h(
        "button",
        { type: "button", class: "st-vrm-gf", title: nameOf(k) + L(" · bấm để phóng to và đánh dấu", " · Click to enlarge and mark it"), data: { key: k }, on: { click: () => open(k) } },
        h("img", { src: imgSrc(k), alt: nameOf(k) }),
        n ? overlaySvg(k) : null,
        h("span", { class: "st-vrm-cap" }, SHORT()[k.split("-")[1]]),
        n ? h("b", { class: "st-vrm-cnt" }, String(n)) : null,
        wholeOn(k) ? h("i", { class: "st-vrm-whole" }, L("Làm lại cả ảnh", "Redo the whole image")) : null,
      );
    };
    const src = d?.source
      ? h("button", { type: "button", class: "st-vrm-srcfig", on: { click: () => open("source") } }, h("img", { src: imgSrc("source"), alt: nameOf("source") }), h("span", { class: "st-vrm-cap" }, nameOf("source")))
      : h("i", { class: "st-vrm-srcfig ghost" });
    return h(
      "div",
      { class: "st-vrm-sheet" },
      src,
      h("div", { class: "st-vrm-g8" }, h("span", null, L("Đầu", "Head")), ...IMAGE_KEYS.slice(0, 4).map(fig), h("span", null, L("Thân", "Body")), ...IMAGE_KEYS.slice(4).map(fig)),
    );
  }

  function open(k: Key) {
    sel = k;
    host.redraw();
  }

  // One image large, with the drawing tools.
  function big(k: Key) {
    const isSrc = k === "source";
    const ro = host.readOnly();
    const H = viewH(k);
    const tools = h("div", { class: "st-vrm-tools", role: "toolbar", "aria-label": L("Công cụ đánh dấu", "Marking tools") });
    if (!isSrc && !ro) {
      for (const [id, label, glyph] of TOOLS())
        tools.append(button({ variant: tool === id ? "secondary" : "ghost", size: "sm", label, attrs: { title: label, "aria-pressed": String(tool === id) }, onClick: () => ((tool = id), host.redraw()) }, glyph));
      // One swatch; a click opens the three colours (the kit's colour popover).
      const pick = (c: string) => h("button", { type: "button", class: "st-vrm-sw" + (c === color ? " on" : ""), style: { background: c }, "aria-label": L(`Màu ${c}`, `Colour ${c}`), "aria-pressed": String(c === color), on: { click: () => ((color = c), (colOpen = false), host.redraw()) } });
      tools.append(
        h(
          "span",
          { class: "st-vrm-colw" },
          h("button", { type: "button", class: "st-vrm-sw on", style: { background: color }, "aria-label": L("Màu dấu", "Mark colour"), title: L("Màu dấu", "Mark colour"), "aria-expanded": String(colOpen), on: { click: () => ((colOpen = !colOpen), host.redraw()) } }),
          colOpen ? h("span", { class: "st-vrm-colpop" }, ...COLORS.map(pick)) : null,
        ),
      );
    }
    if (!isSrc) {
      tools.append(button({ variant: cmp ? "secondary" : "ghost", size: "sm", attrs: { "aria-pressed": String(cmp) }, onClick: () => ((cmp = !cmp), host.redraw()) }, L("Đặt cạnh ảnh nguồn", "Side by side with the source")));
      if (!ro) tools.append(button({ variant: wholeOn(k) ? "secondary" : "ghost", size: "sm", attrs: { "aria-pressed": String(wholeOn(k)) }, onClick: () => (toggleWhole(k), host.redraw()) }, L("Làm lại cả ảnh", "Redo the whole image")));
    }
    const svg = s("svg", { class: "st-vrm-svg tool-" + (isSrc || ro ? "none" : tool), viewBox: `0 0 1000 ${H}` });
    for (const m of marksOn(k)) svg.append(markSvg(m, numOf(m.id), hot === m.id));
    const draftG = s("g", {});
    svg.append(draftG);
    if (!isSrc && !ro) wireDrawing(svg, draftG);
    const img = h("img", { src: imgSrc(k), alt: nameOf(k), draggable: "false" });
    img.addEventListener("load", () => {
      if (!nat[k] && img.naturalWidth) {
        nat[k] = img.naturalWidth / img.naturalHeight;
        host.redraw();
      }
    });
    const art = h("div", { class: "st-vrm-art" }, img, svg);
    const box = h("div", { class: "st-vrm-artbox" }, art);
    fit?.disconnect();
    fit = new ResizeObserver(() => {
      const ar = aspect(k);
      const w = Math.min(box.clientWidth, box.clientHeight * ar);
      art.style.width = `${w}px`;
      art.style.height = `${w / ar}px`;
    });
    fit.observe(box);
    const i = NAV.indexOf(k);
    const step = (by: number) => {
      const av = available();
      sel = av[(av.indexOf(k) + by + av.length) % av.length] ?? "";
      host.redraw();
    };
    return h(
      "div",
      { class: "st-vrm-big" },
      h("div", { class: "st-vrm-bighead" }, button({ variant: "outline", size: "sm", onClick: () => back() }, L("← Về lưới ảnh", "← Back to all images")), h("b", null, nameOf(k)), h("em", null, `${i + 1} / ${NAV.length}`), tools),
      h(
        "div",
        { class: "st-vrm-bigbody" },
        cmp && !isSrc ? h("figure", { class: "st-vrm-ref" }, h("img", { src: imgSrc("source"), alt: nameOf("source") }), h("figcaption", null, nameOf("source"))) : null,
        button({ variant: "ghost", size: "icon", label: L("Ảnh trước", "Previous image"), onClick: () => step(-1) }, "‹"),
        box,
        button({ variant: "ghost", size: "icon", label: L("Ảnh sau", "Next image"), onClick: () => step(1) }, "›"),
      ),
    );
  }

  function wireDrawing(svg: SVGSVGElement, draftG: SVGGElement) {
    let draft: { type: MarkType; color: string; points: number[][] } | null = null;
    const pt = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      return [Math.round(((e.clientX - r.left) / r.width) * vb.width), Math.round(((e.clientY - r.top) / r.height) * vb.height)];
    };
    svg.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const g = (e.target as Element).closest?.("[data-mark]") as SVGGElement | null;
      if (tool === "erase") {
        if (g?.dataset.mark) {
          remove(g.dataset.mark);
          host.redraw();
        }
        return;
      }
      if (tool === "select") {
        if (g?.dataset.mark) {
          focus = g.dataset.mark;
          host.redraw();
        }
        return;
      }
      const p = pt(e);
      if (tool === "pin") {
        addNote({ type: "pin", color, points: [p] });
        host.redraw();
        return;
      }
      draft = { type: tool, color, points: [p, p] };
      svg.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    svg.addEventListener("pointermove", (e) => {
      if (!draft) return;
      const p = pt(e);
      if (draft.type === "pen") {
        const q = draft.points[draft.points.length - 1];
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 5 && draft.points.length < 400) draft.points.push(p);
      } else draft.points[1] = p;
      draftG.replaceChildren(markSvg(draft, 0));
    });
    const up = () => {
      if (!draft) return;
      const m = draft;
      draft = null;
      const [a, b] = m.points;
      if (m.type === "pen" ? m.points.length > 2 : Math.hypot(b[0] - a[0], b[1] - a[1]) > 18) addNote({ type: m.type, color: m.color, points: m.type === "pen" ? m.points : [a, b] });
      host.redraw();
    };
    svg.addEventListener("pointerup", up);
    svg.addEventListener("pointercancel", up);
  }

  function lightUp(id: string) {
    hot = id;
    document.querySelectorAll<SVGGElement>("#studio .st-vrm-mk").forEach((g) => g.classList.toggle("hot", !!id && g.dataset.mark === id));
    document.querySelectorAll<HTMLElement>("#studio .st-vrm-note").forEach((x) => x.classList.toggle("hot", !!id && x.dataset.id === id));
  }

  function back() {
    sel = "";
    fit?.disconnect();
    fit = null;
    host.redraw();
  }

  // The marked pictures for the agent: the image on white with its marks and numbers.
  async function drawOverlays(id: string) {
    for (const k of IMAGE_KEYS) {
      if (host.id() !== id) return;
      const ms = marksOn(k);
      const sig = JSON.stringify([imgSrc(k), ms.map((m) => [m.id, m.points, m.color, numOf(m.id)])]);
      if (sent[id + k] === sig) continue;
      try {
        if (!ms.length) {
          if (sent[id + k] !== undefined) await vrmApi.putOverlay(id, k, new Blob([]));
          sent[id + k] = sig;
          continue;
        }
        const img = await loadImage(imgSrc(k));
        const w = img.naturalWidth;
        const hgt = img.naturalHeight;
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = hgt;
        const g = cv.getContext("2d")!;
        g.fillStyle = "#fff";
        g.fillRect(0, 0, w, hgt);
        g.drawImage(img, 0, 0);
        const svg = s("svg", { xmlns: SVG, width: w, height: hgt, viewBox: `0 0 1000 ${viewH(k)}`, preserveAspectRatio: "none" });
        for (const m of ms) svg.append(markSvg(m, numOf(m.id)));
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
        try {
          g.drawImage(await loadImage(url), 0, 0, w, hgt);
        } finally {
          URL.revokeObjectURL(url);
        }
        const png = await new Promise<Blob | null>((done) => cv.toBlob(done, "image/png"));
        if (png) await vrmApi.putOverlay(id, k, png);
        sent[id + k] = sig;
      } catch (e) {
        console.warn("overlay", k, e);
      }
    }
  }

  return {
    /** The stage of the images step: the sheet, or one image large. */
    stage() {
      const d = host.data();
      if (sel && d && imgSrc(sel)) return big(sel);
      sel = "";
      return sheet();
    },
    /** The numbered notes for the right panel. */
    panel() {
      const ro = host.readOnly();
      const ns = notes();
      if (!ns.length) return h("p", { class: "st-vrm-hint" }, ro ? L("Không có dấu sửa nào.", "No fixes are marked.") : L("Muốn sửa chỗ nào thì bấm vào ảnh để phóng to rồi đánh dấu. Mỗi dấu thêm một ô ghi chú có số ở đây.", "Mark the images where you want fixes: open an image and mark it. Each mark adds a numbered note here."));
      const list = h("div", { class: "st-vrm-notes" });
      ns.forEach((m, i) => {
        const ta = textarea({ rows: 2, value: m.note, readOnly: ro, placeholder: L("Cần sửa gì ở đây?", "Describe the fix"), "aria-label": L(`Ghi chú ${i + 1}`, `Note ${i + 1}`) });
        ta.addEventListener("input", () => {
          m.note = ta.value;
          host.changed();
        });
        const row = h(
          "div",
          { class: "st-vrm-note" + (hot === m.id ? " hot" : ""), data: { id: m.id }, on: { pointerenter: () => lightUp(m.id), pointerleave: () => lightUp("") } },
          h(
            "div",
            { class: "st-vrm-nh" },
            h("span", { class: "st-vrm-num", style: { background: m.color } }, String(i + 1)),
            h("button", { type: "button", class: "st-vrm-nimg", on: { click: () => open(m.key) } }, h("img", { src: imgSrc(m.key), alt: "" }), h("span", null, h("b", null, nameOf(m.key)), " ", TYPE()[m.type])),
            ro ? null : button({ variant: "ghost", size: "icon", label: L("Bỏ dấu này", "Remove this mark"), onClick: () => (remove(m.id), host.redraw()) }, "✕"),
          ),
          ta,
        );
        list.append(row);
        if (focus === m.id) queueMicrotask(() => ta.focus());
      });
      focus = "";
      return list;
    },
    count: () => notes().length,
    clear() {
      host.marks().items = [];
      changed();
    },
    /** Esc on an enlarged image goes back to the sheet; true when it did. */
    escape() {
      if (!sel) return false;
      back();
      return true;
    },
    reset() {
      sel = "";
      hot = "";
      focus = "";
      cmp = false;
      fit?.disconnect();
      fit = null;
    },
  };
}
