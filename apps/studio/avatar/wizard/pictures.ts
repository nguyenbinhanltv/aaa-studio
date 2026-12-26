import { t } from "../../lang";
import { button } from "../../ui/button";
import { dialog } from "../../ui/dialog";
import { h } from "../../ui/dom";
import { field, textarea } from "../../ui/field";
import { icon } from "../../ui/icons";
import { AvatarError, type Early } from "../api";
import { IMAGE_KEYS, IMAGE_NAMES, VIEW_NAMES, type ImageKey } from "../steps/marks";
import type { Review, Wizard } from "./types";

const guides = ["guide-front", "guide-side", "guide-back"] as const;
export const slots = [...IMAGE_KEYS, ...guides];
export type Slot = (typeof slots)[number];
export function slotName(slot: Slot) {
  if (!slot.startsWith("guide-")) return IMAGE_NAMES[slot as ImageKey];
  return t("Guide · {view}", { view: VIEW_NAMES[slot === "guide-side" ? "right" : slot.slice(6)] });
}
const accept = "image/png,image/jpeg,image/webp";
export function choosePictures(multiple = false): Promise<File[]> {
  return new Promise(resolve => {
    const pick = h("input", { type: "file", accept, multiple });
    pick.addEventListener("cancel", () => resolve([]), { once: true });
    pick.addEventListener("change", () => resolve([...(pick.files ?? [])]), { once: true });
    pick.click();
  });
}

export const png = (canvas: HTMLCanvasElement) => new Promise<Blob>((ok, no) =>
  canvas.toBlob(blob => blob ? ok(blob) : no(new AvatarError("invalid_image")), "image/png"));

/** Decode the user's files locally. Production slots, including a JPEG or WebP
 *  from the file chooser, reach the same PNG paths as register-images. */
export async function pictureFile(file: File, asPng = false) {
  if (!accept.split(",").includes(file.type)) throw new AvatarError("invalid_image");
  if (file.size > 20 * 1024 ** 2) throw new AvatarError("too_large");
  const image = await createImageBitmap(file).catch(() => { throw new AvatarError("invalid_image"); });
  try {
    if (!image.width || !image.height || Math.max(image.width, image.height) > 8192) throw new AvatarError("invalid_image");
    if (!asPng) return file;
    const canvas = h("canvas", { width: image.width, height: image.height });
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return await png(canvas);
  } finally { image.close(); }
}

export function byName(file: File) {
  const key = file.name.replace(/\.[^.]+$/, "").replace(/[_ ]+/g, "-").toLowerCase();
  return slots.find(slot => slot === key);
}

function image(url: string, alt: string) {
  return h("img", { class: "wz-image", src: url, alt, draggable: "false" });
}
/** Immutable evidence. The enlarged view never rereads a mutable slot. */
export function evidence(url: string, label: string, previous?: string, priorLabel = t("Previous comparison")) {
  return button({ variant: "bare", attrs: { class: "wz-evidence", data: { act: "wizard-picture" }, title: label }, onClick: () => {
    const pair = h("div", { class: "wz-pair" });
    if (previous) pair.append(h("figure", null, image(previous, priorLabel), h("figcaption", null, priorLabel)));
    pair.append(h("figure", null, image(url, label), h("figcaption", null, label)));
    const d = dialog({ title: label, name: "wizard-picture", className: "wz-lightbox", body: pair,
      footer: button({ onClick: () => d.close() }, t("Close")) });
    d.open();
  } }, image(url, label));
}

export function fold(name: string, open: boolean, ...items: Node[]) {
  return h("details", { class: "wz-fold", open }, h("summary", { class: "cursor-pointer text-sm font-medium" }, name), ...items);
}
export function references(w: Wizard, url: (key: string) => string, off: boolean) {
  const list = h("div", { class: "wz-ref-list", data: { hook: "wizard-references" } });
  w.references.forEach(({ picture, note }, i) => {
    const label = t("Reference {n}", { n: i + 1 });
    list.append(h("div", { class: "wz-ref" }, evidence(url(picture), label), h("p", { class: "text-xs" }, note || label),
      button({ cmd: "wizard.removeReference", args: picture, variant: "outline", size: "icon", disabled: off, label: t("Remove {name}", { name: label }) }, icon("trash"))));
  });
  list.append(button({ cmd: "wizard.reference", size: "sm", variant: "outline", disabled: off || w.references.length >= 12 }, icon("plus"), t("Add reference")));
  return fold(t("Extra references · {n}/12", { n: w.references.length }), w.references.length < 3, list);
}

/** A sheet is approved as a whole. Each of its eight pictures stays available at
 *  full size, beside the last submission where one exists. Guides do not vote. */
export function pictures(w: Wizard, r: Review, data: Early | null, url: (key: string) => string, off: boolean) {
  const root = h("div", { class: "wz-detail", data: { hook: "wizard-slots" } });
  const edit = !w.finished && ["source", "images"].includes(w.step);
  const fit = edit || !w.finished && ["candidates", "proportion"].includes(w.step);
  const current = r.comparison?.key === r.key && !r.lost ? r.comparison : undefined;
  const previous = current ? r.previous : r.comparison;
  const grid = (keys: readonly Slot[], can: boolean) => {
    const list = h("div", { class: "wz-slots" });
    for (const key of keys) {
      const label = slotName(key), prior = previous?.pictures?.[key]?.picture, proof = current?.pictures?.[key]?.picture;
      const src = proof ? url(proof) : key.startsWith("guide-") ? data?.threeViews[key.slice(6)]?.url : data?.images[key]?.url;
      const changed = current?.changes?.includes(key);
      const item = h("div", { class: "wz-slot", data: { wizardSlot: key, changed: String(!!changed) } },
        src ? evidence(src, label, prior && url(prior)) : h("span", { class: "wz-empty", "aria-hidden": "true" }, icon("image")),
        h("span", { class: "text-xs text-center" }, label));
      if (changed) item.append(h("strong", { class: "text-xs text-accent" }, t("Changed")));
      if (can) {
        const name = src ? t("Replace") : t("Add");
        item.append(button({ cmd: "wizard.image", args: key, variant: "outline", size: "sm", disabled: off, label: name + " · " + label }, name));
      }
      list.append(item);
    }
    return list;
  };
  if (r.id === "preview") {
    const changes = current?.changes ?? [];
    if (changes.length) root.append(h("p", { class: "text-sm", data: { hook: "wizard-changes" } },
      t("Changed since the last review · {views}", { views: changes.map(k => slotName(k as Slot)).join(", ") })));
    if (r.status === "rejected") root.append(h("p", { class: "text-xs text-dim" }, t("Replace at least one picture before submitting again. Renaming it does not count.")));
    if (edit) root.append(button({ cmd: "wizard.import", variant: "outline", size: "sm", disabled: off }, t("Import named pictures")),
      h("p", { class: "text-xs text-dim" }, t("Use names like head-front.png, body-left.png and guide-side.png, or choose each view below.")));
    root.append(fold(t("Production views · {n}/8", { n: w.images }), !w.images || !!r.approve || w.step === "source", grid(IMAGE_KEYS, edit)));
  }
  root.append(fold(t("Fitting guides · {n}/3", { n: w.guides }), r.id === "fitting" && w.guides < 3,
    h("p", { class: "text-xs text-dim" }, t("Full figure from the front, right side and back. These help align the assembly.")), grid(guides, fit)));
  return root;
}

export function referenceNote(file: File): Promise<string | null> {
  return new Promise(done => {
    const note = textarea({ rows: 2, maxLength: 2000, data: { field: "wizard-reference" } });
    const url = URL.createObjectURL(file);
    let answer: string | null = null;
    const d = dialog({ name: "wizard-reference", title: t("Add reference"),
      description: t("Extra references are kept with the Wizard. Changing them reopens the idea and its dependent reviews."),
      body: [image(url, file.name), field({ label: t("What to keep from this picture"), control: note }).root],
      footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")),
        button({ onClick: () => { answer = note.value.trim(); d.close(); } }, t("Add reference"))],
      onClose: () => { URL.revokeObjectURL(url); done(answer); } });
    d.open();
  });
}
