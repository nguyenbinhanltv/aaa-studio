import { t } from "../../lang";
import { button } from "../../ui/button";
import { h } from "../../ui/dom";
import { drag, dragging } from "../../ui/gesture";
import { slider } from "../../ui/slider";
import { COLORS } from "../steps/marks";
import { png } from "./pictures";

/** A local working copy of one comparison. A pointer and three labelled sliders
 *  move the same ring. Only the flattened PNG goes to a request, on explicit save. */
export function markPicture(src: string, changed: () => void) {
  const image = h("img", { src, alt: "" });
  const canvas = h("canvas", { class: "wz-markup", data: { hook: "wizard-mark" }, role: "img", "aria-label": t("Picture with a ring around the part to change") });
  let active = false;
  const control = (label: string, value: number, min = 0, max = 100) => {
    const field = slider({ label, min, max, value, step: 1, say: n => n + "%", onInput: () => draw() });
    return { ...field, row: h("label", { class: "flex flex-col gap-1 text-xs" }, label, field.root) };
  };
  const x = control(t("Horizontal"), 50), y = control(t("Vertical"), 50), size = control(t("Ring size"), 15, 2, 50);
  const clear = button({ variant: "outline", size: "sm", onClick: () => {
    active = false;
    controls.hidden = true;
    start.hidden = false;
    changed();
  } }, t("Remove ring"));
  const controls = h("div", { class: "wz-mark-controls", hidden: true }, canvas,
    h("div", { class: "grid grid-cols-3 gap-2" }, x.row, y.row, size.row), clear);
  function draw() {
    if (!active) return;
    const ctx = canvas.getContext("2d")!, { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    ctx.strokeStyle = COLORS[0][0];
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) / 110));
    ctx.beginPath();
    ctx.arc(width * x.value() / 100, height * y.value() / 100, Math.min(width, height) * size.value() / 100, 0, 2 * Math.PI);
    ctx.stroke();
  }
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0 || dragging()) return;
    const rect = canvas.getBoundingClientRect(), a = x.value(), b = y.value();
    const move = (p: PointerEvent) => {
      x.set((p.clientX - rect.left) / rect.width * 100);
      y.set((p.clientY - rect.top) / rect.height * 100);
      draw();
    };
    move(e);
    drag(canvas, e, {
      move, end: () => a !== x.value() || b !== y.value(),
      cancel() { x.set(a); y.set(b); draw(); },
    });
  });
  const start = button({ variant: "outline", size: "sm", disabled: true, attrs: { data: { act: "wizard-mark" } }, onClick: () => {
    const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    active = true;
    draw();
    controls.hidden = false;
    start.hidden = true;
    x.root.focus();
    changed();
  } }, t("Mark the comparison"));
  void image.decode().then(() => { start.disabled = false; }, () => { start.hidden = true; });
  return {
    root: h("div", { class: "wz-marker" }, start, controls),
    marked: () => active,
    file: () => active ? png(canvas) : undefined,
  };
}
