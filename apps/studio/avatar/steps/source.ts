// Round A4, step 1 · Nguồn (the kit's 元絵: charakuru/public/app/steps/early.mjs wsSource, rpSource, ftSource,
// uploadSource). The source picture: a drop zone until there is one (drop a file or choose one; PNG, JPEG or WebP, at
// most 20 MB, checked by the server too); then the picture on a checker with zoom (50 % to 400 %, ×1.25 a step) and
// Thay ảnh nguồn. The Bước pane lists what makes a good source picture until there is one, then its size; Đặc điểm
// cần giữ (the workspace's field) shows once there is a picture, and the images request needs the picture.
import { h } from "../../ui/dom";
import { button } from "../../ui/button";
import { commands } from "../../ui/commands";
import { icon } from "../../ui/icons";
import { offer } from "../../ui/palette";
import { computed, effect, signal } from "../../ui/store";
import { errorWords } from "../api";
import type { EarlyState, Workshop } from "./steps13";

const GROUP = "Xưởng nhân vật";
const TYPES = /^image\/(png|jpeg|webp)$/;
/** What makes a source picture work (the kit's TIPLIST), each with its reason in words. */
const TIPS = [
  ["Cả người", "Từ đầu tới chân đều có trong ảnh."],
  ["Một nhân vật", "Ảnh chỉ vẽ một nhân vật."],
  ["Ít che khuất", "Tay chân và tóc không che thân quá nhiều."],
  ["Nền đơn giản", "Nền một màu hoặc đơn giản."],
] as const;
const ZOOMS = [
  ["-", "Thu nhỏ ảnh nguồn"],
  ["+", "Phóng to ảnh nguồn"],
  ["fit", "Vừa khung"],
] as const;

export function sourceStep(w: Workshop, E: EarlyState, box: HTMLElement) {
  const here = computed(() => E.on() && w.view() === "source");
  const has = computed(() => !!E.data()?.source);
  const zoom = signal(1);
  const busy = signal(false);
  const why = () => (!here() ? "chỉ ở bước Nguồn" : E.ro() ? (w.locked() ? "agent đang làm nhân vật này" : "đang xem lại bước đã qua") : busy() ? "đang tải ảnh lên" : undefined);

  // ---- upload ----
  const picker = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, tabIndex: -1, "aria-hidden": "true" });
  picker.addEventListener("change", () => {
    const f = picker.files?.[0];
    picker.value = "";
    if (f) void upload(f);
  });
  async function upload(file: Blob) {
    const c = w.chosen.peek();
    if (!c || E.ro.peek() || busy.peek()) return;
    if (!TYPES.test(file.type)) {
      w.toast("Chọn ảnh PNG, JPEG hoặc WebP.");
      w.note("Ảnh nguồn bị từ chối: không phải PNG, JPEG hoặc WebP.");
      return;
    }
    busy.set(true);
    try {
      await E.flush();
      const d = await w.api.putSource(c.id, file, (file as File).name);
      if (E.id() === c.id) E.adopt(d, true);
      zoom.set(1);
      w.toast("Đã tải ảnh nguồn. Nhờ agent vẽ 8 ảnh để đi tiếp.");
      w.note(`${c.name}: đã tải ảnh nguồn ${d.source?.width ?? "?"} × ${d.source?.height ?? "?"} px`);
      void w.refresh();
      return true;
    } catch (e) {
      w.toast("Không tải được ảnh nguồn: " + errorWords(e));
      w.note("Không tải được ảnh nguồn: " + errorWords(e));
    } finally {
      busy.set(false);
    }
  }
  commands.add(
    {
      id: "avatar.sourcePick",
      title: "Chọn hoặc thay ảnh nguồn",
      group: GROUP,
      keys: ["Shift+O"],
      enabled: () => !why(),
      why,
      // A file given (a test, a drop) is uploaded; none opens the file picker. Rest args: the palette runs it bare.
      run: (...a: unknown[]) => (a[0] instanceof Blob ? upload(a[0]) : void picker.click()),
    },
    {
      id: "avatar.sourceZoom",
      title: "Thu phóng ảnh nguồn",
      group: GROUP,
      enabled: () => here() && has(),
      why: () => (!here() ? "chỉ ở bước Nguồn" : "chưa có ảnh nguồn"),
      run: (x) => {
        const z = zoom.peek();
        zoom.set(x === "fit" ? 1 : x === "+" ? Math.min(4, z * 1.25) : x === "-" ? Math.max(0.5, z * 0.8) : z);
        return zoom.peek();
      },
    },
  );
  offer("avatar.sourceZoom", () => ZOOMS.map(([args, label]) => ({ args, label })));

  // ---- the frame: the drop zone, or the picture ----
  const drop = button(
    { variant: "bare", cmd: "avatar.sourcePick", attrs: { class: "av-drop", data: { act: "source-drop" }, title: "Chọn ảnh nguồn (Shift+O)" } },
    icon("image"),
    h("strong", null, "Thả ảnh nguồn vào đây"),
    h("span", null, "hoặc bấm để chọn tệp · PNG, JPEG, WebP, tới 20 MB"),
  );
  const img = h("img", { alt: "Ảnh nguồn", draggable: "false" });
  const zoomText = h("span", { class: "av-zv", "aria-live": "polite" });
  const zoomButtons = ZOOMS.map(([args, label]) => button({ variant: "outline", size: "sm", cmd: "avatar.sourceZoom", args, attrs: { title: label, "aria-label": label } }, args === "fit" ? "Vừa khung" : args === "+" ? "+" : "−"));
  const replace = button({ variant: "outline", size: "sm", cmd: "avatar.sourcePick", attrs: { title: "Thay ảnh nguồn (Shift+O)" } }, "Thay ảnh nguồn");
  const bar = h("div", { class: "av-bar", role: "toolbar", "aria-label": "Ảnh nguồn" }, zoomButtons[0], zoomText, zoomButtons[1], zoomButtons[2], replace);
  const shown = h("div", { class: "av-checker", data: { hook: "avatar-source", zoombox: "" } }, img);
  const view = h("div", { class: "av-source", data: { pane: "source" } }, drop, bar, shown, picker);
  box.append(view);
  // A picture dropped on the step.
  view.addEventListener("dragover", (e) => {
    if (here.peek() && !E.ro.peek()) e.preventDefault();
  });
  view.addEventListener("drop", (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f || !here.peek()) return;
    e.preventDefault();
    void upload(f);
  });
  effect(() => {
    const on = here(),
      pic = E.data()?.source ?? null,
      ro = E.ro();
    view.hidden = !on;
    drop.hidden = !on || !E.data() || !!pic;
    drop.disabled = ro || busy();
    bar.hidden = shown.hidden = !pic;
    replace.hidden = ro;
    if (pic && img.getAttribute("src") !== pic.url) img.src = pic.url;
    const z = `${Math.round(zoom() * 100)}%`;
    if (zoomText.textContent !== z) zoomText.textContent = z;
    shown.style.setProperty("--zoom", String(zoom()));
  });

  // ---- the Bước pane: tips, or the picture's size ----
  const tips = h("section", { class: "av-sec", "aria-label": "Ảnh nguồn dễ làm" }, h("h4", null, "Ảnh nguồn dễ làm"), h("ul", { data: { hook: "avatar-tips" }, class: "av-tips" }, TIPS.map(([t, d]) => h("li", null, h("strong", null, t), h("span", null, d)))));
  const size = h("p", { class: "av-muted", data: { source: "size" } });
  const pane = h("div", { class: "av-s13-pane", data: { pane: "source" } }, tips, size);
  w.stepTools.append(pane);
  effect(() => {
    const on = here(),
      pic = E.data()?.source ?? null;
    pane.hidden = !on;
    tips.hidden = !!pic;
    size.hidden = !pic;
    const t = pic ? `Ảnh nguồn: ${pic.width ?? "?"} × ${pic.height ?? "?"} px` : "";
    if (size.textContent !== t) size.textContent = t;
  });

  // The images request needs the picture (the kit shows "choose the picture" in its place).
  w.askGate.images = () => (!E.data() ? { why: "đang tải dữ liệu của bước" } : !has() ? { why: "cần ảnh nguồn trước" } : {});
  return { state: () => ({ zoom: zoom.peek() }), hasSource: has };
}
