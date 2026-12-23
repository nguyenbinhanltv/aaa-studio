// The rooms' paint pad (docs/studio/guide.md): pointer strokes on the very canvas a CanvasTexture reads, so what
// is painted is what the effect samples. Ink and eraser, five undo steps, back to the original, PNG out and in.
// Every control is a command (pad.erase, pad.undo, pad.reset, pad.export, pad.import, pad.size, pad.shade), made by
// the room frame's own helpers (labhost.ts), so a key or window.__studio.commands.run() reaches them too.
// Used by the Nét chém room (the ink masks, kept in alpha) and the Tứ Linh room (the opaque flow mask); since V8 by the
// Nguyệt Môn room (an RGB mask painted one channel at a time, pad.channel) and the Tam Ấn room (grey ink on masks kept
// in alpha) and the Cẩm Lý room (a flow map: the ink is the stroke's direction).
import { t } from "../lang";
import { h } from "../ui/dom";
import type { LabCtx } from "./labhost";
import { offWhy } from "../ui/button";

/** Undo steps kept for each canvas. */
const UNDO = 5;

export interface PadSurface {
  /** The canvas the texture reads. The pad shows it and paints on it. */
  canvas: HTMLCanvasElement;
  /** "clear": the mask is in alpha, the ink is white at the shade's opacity and the eraser takes ink away.
   *  A colour: the mask is opaque, the ink is a grey of the shade and the eraser paints that colour. */
  erase: "clear" | string;
  /** How the ink goes on (V8). Unset: as `erase` says. "rgb": the channel picked with pad.channel, added at the
   *  shade's strength ("screen"); the eraser takes that channel away ("multiply"). "grey": an opaque grey of the shade,
   *  and the eraser as `erase` says. "flow": the ink is the stroke's direction, red 128 + 127 dx and green 128 + 127 dy
   *  scaled by the shade (koi-lab.mjs's flow map), drawn from the second point on; the eraser paints `erase`. */
  ink?: "rgb" | "grey" | "flow";
  /** The exported file's name. */
  file: string;
  /** Which mask of the room it is, where two have the same file name (the default). */
  id?: string;
  /** What the pad's heading says is being painted. */
  name: string;
}
export interface PadInfo {
  width: number;
  height: number;
  /** FNV-1a of the canvas's pixels, all four channels. */
  hash: number;
  /** Undo steps kept now. */
  steps: number;
  /** Strokes, undos, resets and imports finished since the pad was made. */
  changes: number;
  /** A mask of the room holds a drawing that is nowhere else: not its original, nor a saved copy's. */
  drawn: boolean;
  erasing: boolean;
  size: number;
  shade: number;
  /** The channel an "rgb" surface is painted in: 0 red, 1 green, 2 blue. */
  channel: number;
}
export interface PaintPad {
  root: HTMLElement;
  /** Paint on another canvas (the room changed what is painted). Each canvas keeps its own undo steps and original. */
  attach(surface: PadSurface): void;
  /** Another picture on the mask: a saved copy's, or with none its original. A drawing it replaces can be undone. */
  show(copy?: CanvasImageSource): void;
  /** The picture on the mask now is in a saved copy. */
  saved(): void;
  info(): PadInfo;
  dispose(): void;
}

export function paintPad(
  ctx: Pick<LabCtx, "command" | "toggle" | "slider" | "choice" | "toast" | "drawn">,
  o: {
    /** The canvas changed (a stroke under way, an undo, a reset, an import): mark the texture and draw. */
    changed(): void;
    size?: number;
    shade?: number;
    /** The channels of an "rgb" surface, red, green and blue in that order: a list to pick the one painted. */
    channels?: string[];
  },
): PaintPad {
  const kept = new Map<HTMLCanvasElement, { id: string; original: ImageData; undo: ImageData[]; drawn: boolean; saved: boolean }>();
  let surface: PadSurface | null = null,
    g: CanvasRenderingContext2D | null = null,
    erasing = false,
    size = o.size ?? 17,
    shade = o.shade ?? 255,
    prev: [number, number] | null = null,
    changes = 0,
    channel = 0;

  const all = () => g!.getImageData(0, 0, surface!.canvas.width, surface!.canvas.height);
  const memory = () => kept.get(surface!.canvas)!;
  /** Keep the picture as it is now, to come back to. */
  function push() {
    const steps = memory().undo;
    steps.push(all());
    if (steps.length > UNDO) steps.shift();
  }
  /** The undo button says how many steps it has. */
  function count() {
    const n = surface ? memory().undo.length : 0;
    offWhy(back, !n && t("Nothing left to undo"));
    back.textContent = n ? t("Undo ({n})", { n }) : t("Undo");
  }
  /** A change is finished: say so, and show how many steps can be undone. */
  function settle() {
    changes++;
    Object.assign(memory(), { drawn: true, saved: false });
    count();
    o.changed();
  }
  /** What is on a mask drawn on that is not its original again, else null. One never drawn on is not compared: a canvas may
   *  read back a little differently the second time. */
  function drawing(c: HTMLCanvasElement) {
    const { drawn, original } = kept.get(c)!;
    const now = drawn ? c.getContext("2d")!.getImageData(0, 0, c.width, c.height) : null;
    return now?.data.some((v, i) => v !== original.data[i]) ? now : null;
  }
  function put(picture: ImageData) {
    g!.putImageData(picture, 0, 0);
  }

  function paint(e: PointerEvent) {
    const c = surface!.canvas,
      r = c.getBoundingClientRect(),
      x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height,
      alpha = surface!.erase === "clear";
    // A direction needs two points, and a step long enough to have one.
    const flow = surface!.ink === "flow" && !erasing,
      dx = x - (prev?.[0] ?? x),
      dy = y - (prev?.[1] ?? y),
      d = Math.hypot(dx, dy);
    if (flow && (!prev || d < 0.1)) {
      prev ??= [x, y];
      return;
    }
    // The canvas may come from a painter that left its own blend mode and opacity behind: set all of it.
    g!.save();
    g!.globalAlpha = 1;
    if (flow) {
      const k = (127 * shade) / 255;
      g!.globalCompositeOperation = "source-over";
      g!.strokeStyle = `rgb(${Math.round(128 + (k * dx) / d)},${Math.round(128 + (k * dy) / d)},0)`;
    } else if (surface!.ink === "rgb") {
      // One channel: added with "screen", taken away with "multiply" by the other two at full.
      const c = [0, 1, 2].map((k) => (k === channel ? (erasing ? 255 - shade : shade) : erasing ? 255 : 0));
      g!.globalCompositeOperation = erasing ? "multiply" : "screen";
      g!.strokeStyle = `rgb(${c.join(",")})`;
    } else {
      g!.globalCompositeOperation = erasing && alpha ? "destination-out" : "source-over";
      g!.strokeStyle = erasing ? (alpha ? "#000" : surface!.erase) : alpha && surface!.ink !== "grey" ? `rgba(255,255,255,${shade / 255})` : `rgb(${shade},${shade},${shade})`;
    }
    g!.lineWidth = size;
    g!.lineCap = "round";
    g!.beginPath();
    g!.moveTo(...(prev ?? [x, y]));
    g!.lineTo(flow ? x : x + 0.01, y);
    g!.stroke();
    g!.restore();
    prev = [x, y];
    o.changed();
  }
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    surface!.canvas.setPointerCapture(e.pointerId);
    push();
    prev = null;
    paint(e);
  };
  const move = (e: PointerEvent) => {
    if (surface!.canvas.hasPointerCapture(e.pointerId)) paint(e);
  };
  const up = (e: PointerEvent) => {
    if (!surface!.canvas.hasPointerCapture(e.pointerId)) return;
    surface!.canvas.releasePointerCapture(e.pointerId);
    settle();
  };

  async function load(file: Blob) {
    if (!surface) return;
    let picture: ImageBitmap;
    try {
      picture = await createImageBitmap(file, { colorSpaceConversion: "none" });
    } catch {
      ctx.toast(t("This image file cannot be read"));
      return;
    }
    const c = surface.canvas;
    push();
    g!.save();
    g!.globalAlpha = 1;
    g!.globalCompositeOperation = "copy";
    // A picture of the canvas's own size goes in pixel for pixel; another size is stretched over it.
    g!.imageSmoothingEnabled = picture.width !== c.width || picture.height !== c.height;
    g!.drawImage(picture, 0, 0, c.width, c.height);
    g!.restore();
    picture.close();
    settle();
  }

  const heading = h("strong", { data: { hook: "room-head" }, class: "vx-head" });
  const frame = h("div", { class: "vx-pad-frame" });
  const erase = ctx.toggle("pad.erase", t("Erase"), false, (on) => (erasing = on), t("Erase in place of ink"));
  const back = ctx.command(
    "pad.undo",
    t("Undo"),
    () => {
      const last = surface && memory().undo.pop();
      if (!last) return;
      put(last);
      settle();
    },
    t("Take back the last change ({UNDO} steps are kept for each mask)", { UNDO }),
  );
  const reset = ctx.command(
    "pad.reset",
    t("Reset"),
    () => {
      // The original already: nothing to take back.
      if (!surface || !drawing(surface.canvas)) return;
      push();
      put(memory().original);
      settle();
    },
    t("Back to the mask's original picture"),
  );
  const save = ctx.command(
    "pad.export",
    t("Export PNG"),
    () =>
      surface?.canvas.toBlob((blob) => {
        if (!blob) return;
        const a = h("a", { download: surface!.file, href: URL.createObjectURL(blob) });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }, "image/png"),
    t("Save the mask being drawn as a PNG file"),
  );
  const file = h("input", { type: "file", accept: "image/png", hidden: true, data: { cmd: "pad.import" } });
  file.onchange = () => {
    const f = file.files?.[0];
    file.value = "";
    if (f) void load(f);
  };
  const open = ctx.command("pad.import", t("Import PNG"), () => file.click(), t("Replace the mask with a PNG file, or drop one on the pad (can be undone)"));
  const width = ctx.slider("pad.size", t("Brush size"), { min: 2, max: 68, value: size }, (v) => (size = v), t("The width of the stroke, in pixels of the mask"));
  const depth = ctx.slider("pad.shade", t("Strength", "ink"), { min: 10, max: 255, value: shade }, (v) => (shade = v), t("How dense the ink is: 255 is solid"));
  const pick = o.channels && ctx.choice("pad.channel", t("Channel"), o.channels.map((label, i) => ({ value: String(i), label })), "0", (v) => (channel = +v), t("The mask's colour channel the stroke adds to or erases from"));
  const root = h("div", { class: "vx-pad" }, heading, frame, h("div", { class: "chips" }, erase.root, back, reset, save, open, file), pick && pick.root, width.root, depth.root);
  // A picture dropped on the pad goes in as one opened does; dropped, the browser would open it in place of the Studio.
  root.addEventListener("dragover", (e) => e.dataTransfer?.types.includes("Files") && e.preventDefault());
  root.addEventListener("drop", (e) => {
    const f = e.dataTransfer?.files[0];
    if (!f) return;
    e.preventDefault();
    void load(f);
  });
  count();

  const listen = (c: HTMLCanvasElement, on: boolean) => {
    const f = on ? "addEventListener" : "removeEventListener";
    c[f]("pointerdown", down as EventListener);
    c[f]("pointermove", move as EventListener);
    c[f]("pointerup", up as EventListener);
    c[f]("pointercancel", up as EventListener);
  };
  return {
    root,
    attach(next) {
      if (surface) listen(surface.canvas, false);
      surface = next;
      g = next.canvas.getContext("2d", { willReadFrequently: true })!;
      const id = next.id ?? next.file,
        drawn = kept.has(next.canvas) ? undefined : ctx.drawn.get(id);
      if (!kept.has(next.canvas)) kept.set(next.canvas, { id, original: all(), undo: [], drawn: !!drawn, saved: !!drawn?.saved });
      next.canvas.classList.add("vx-pad-canvas");
      next.canvas.dataset.hook = "paint-pad";
      listen(next.canvas, true);
      frame.replaceChildren(next.canvas);
      heading.textContent = t("Drawing pad · {name}", { name: next.name });
      count();
      // What was drawn on it the last time the room was open; "Đặt lại" still gives the original.
      if (drawn) put(drawn.picture), o.changed();
    },
    show(copy) {
      const m = memory();
      if (!m.saved && drawing(surface!.canvas)) push();
      if (copy) {
        g!.save();
        g!.globalAlpha = 1;
        g!.globalCompositeOperation = "copy";
        g!.drawImage(copy, 0, 0);
        g!.restore();
        m.drawn = true;
      } else put(m.original);
      m.saved = !!copy;
      count();
      o.changed();
    },
    saved: () => void (memory().saved = true),
    info() {
      const c = surface?.canvas;
      let hash = 2166136261;
      if (c) for (let px = all().data, i = 0; i < px.length; i++) hash = Math.imul(hash ^ px[i], 16777619);
      return { width: c?.width ?? 0, height: c?.height ?? 0, hash: hash >>> 0, steps: c ? memory().undo.length : 0, changes, drawn: [...kept].some(([c, m]) => !m.saved && drawing(c)), erasing, size, shade, channel };
    },
    dispose() {
      // Left for the next time the room opens.
      for (const [c, { id, drawn, saved }] of kept) {
        if (!drawn) continue;
        const picture = drawing(c);
        if (picture) ctx.drawn.set(id, { picture, saved });
        else ctx.drawn.delete(id);
      }
      if (surface) listen(surface.canvas, false);
      surface?.canvas.remove();
      surface = g = null;
    },
  };
}
