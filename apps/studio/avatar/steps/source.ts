// Round A4, step 1 · Nguồn (the kit's 元絵: charakuru/public/app/steps/early.mjs wsSource, rpSource, ftSource,
// uploadSource). The source picture: a drop zone until there is one (drop a file or choose one; PNG, JPEG or WebP, at
// most 20 MB, checked by the server too); then the picture on a checker with zoom (50 % to 400 %, ×1.25 a step) and
// Thay ảnh nguồn. The Bước pane lists what makes a good source picture until there is one, then its size; Đặc điểm
// cần giữ (the workspace's field) shows once there is a picture, and the images request needs the picture.
import { t } from "../../lang";
import { h } from "../../ui/dom";
import { button } from "../../ui/button";
import { commands } from "../../ui/commands";
import { icon } from "../../ui/icons";
import { offer } from "../../ui/palette";
import { computed, effect, signal } from "../../ui/store";
import { errorWords } from "../api";
import type { EarlyState, Workshop } from "./steps13";

const GROUP = t("Character workshop");
const TYPES = /^image\/(png|jpeg|webp)$/;
/** What makes a source picture work (the kit's TIPLIST), each with its reason in words. */
const TIPS = [
  [t("Whole figure"), t("Everything from head to feet is in the picture.")],
  [t("One character"), t("The picture shows one character only.")],
  [t("Little is hidden"), t("The arms, legs and hair do not hide too much of the body.")],
  [t("Simple background"), t("The background is one colour, or simple.")],
] as const;
const ZOOMS = [
  ["-", t("Zoom out of the source picture")],
  ["+", t("Zoom in on the source picture")],
  ["fit", t("Fit")],
] as const;

export function sourceStep(w: Workshop, E: EarlyState, box: HTMLElement) {
  const here = computed(() => E.on() && w.view() === "source");
  const has = computed(() => !!E.data()?.source);
  const zoom = signal(1);
  const busy = signal(false);
  const why = () => (!here() ? t("only in the Source step") : E.ro() ? (w.locked() ? t("the agent is working on this character") : t("this is a past step")) : busy() ? t("the picture is uploading") : undefined);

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
      w.toast(t("Choose a PNG, JPEG or WebP picture."));
      w.note(t("The source picture was refused: it is not PNG, JPEG or WebP."));
      return;
    }
    busy.set(true);
    try {
      await E.flush();
      const d = await w.api.putSource(c.id, file, (file as File).name);
      if (E.id() === c.id) E.adopt(d, true);
      zoom.set(1);
      w.toast(t("The source picture is uploaded. Ask the agent to draw 8 images to go on."));
      w.note(t("{name}: uploaded a source picture of {width} × {height} px", { name: c.name, width: d.source?.width ?? "?", height: d.source?.height ?? "?" }));
      void w.refresh();
      return true;
    } catch (e) {
      w.toast(t("Could not upload the source picture: {e}", { e: errorWords(e) }));
      w.note(t("Could not upload the source picture: {e}", { e: errorWords(e) }));
    } finally {
      busy.set(false);
    }
  }
  commands.add(
    {
      id: "avatar.sourcePick",
      title: t("Choose or change the source picture"),
      group: GROUP,
      keys: ["Shift+O"],
      enabled: () => !why(),
      why,
      // A file given (a test, a drop) is uploaded; none opens the file picker. Rest args: the palette runs it bare.
      run: (...a: unknown[]) => (a[0] instanceof Blob ? upload(a[0]) : void picker.click()),
    },
    {
      id: "avatar.sourceZoom",
      title: t("Zoom the source picture"),
      group: GROUP,
      enabled: () => here() && has(),
      why: () => (!here() ? t("only in the Source step") : t("there is no source picture yet")),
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
    { variant: "bare", cmd: "avatar.sourcePick", attrs: { class: "av-drop", data: { act: "source-drop" }, title: t("Choose a source picture (Shift+O)") } },
    icon("image"),
    h("strong", null, t("Drop the source picture here")),
    h("span", null, t("or click to choose a file · PNG, JPEG, WebP, up to 20 MB")),
  );
  const img = h("img", { alt: t("Source picture"), draggable: "false" });
  const zoomText = h("span", { class: "av-zv", "aria-live": "polite" });
  const zoomButtons = ZOOMS.map(([args, label]) => button({ variant: "outline", size: "sm", cmd: "avatar.sourceZoom", args, attrs: { title: label, "aria-label": label } }, args === "fit" ? t("Fit") : args === "+" ? "+" : "−"));
  const replace = button({ variant: "outline", size: "sm", cmd: "avatar.sourcePick", attrs: { title: t("Change the source picture (Shift+O)") } }, t("Change the source picture"));
  const bar = h("div", { class: "av-bar", role: "toolbar", "aria-label": t("Source picture") }, zoomButtons[0], zoomText, zoomButtons[1], zoomButtons[2], replace);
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
  const tips = h("section", { class: "av-sec", "aria-label": t("A picture that works well") }, h("h4", null, t("A picture that works well")), h("ul", { data: { hook: "avatar-tips" }, class: "av-tips" }, TIPS.map(([t, d]) => h("li", null, h("strong", null, t), h("span", null, d)))));
  const size = h("p", { class: "av-muted", data: { source: "size" } });
  const pane = h("div", { class: "av-s13-pane", data: { pane: "source" } }, tips, size);
  w.stepTools.append(pane);
  effect(() => {
    const on = here(),
      pic = E.data()?.source ?? null;
    pane.hidden = !on;
    tips.hidden = !!pic;
    size.hidden = !pic;
    const said = pic ? t("Source picture: {width} × {height} px", { width: pic.width ?? "?", height: pic.height ?? "?" }) : "";
    if (size.textContent !== said) size.textContent = said;
  });

  // The images request needs the picture (the kit shows "choose the picture" in its place).
  w.askGate.images = () => (!E.data() ? { why: t("the step's data is loading") } : !has() ? { why: t("a source picture is needed first") } : {});
  return { state: () => ({ zoom: zoom.peek() }), hasSource: has };
}
