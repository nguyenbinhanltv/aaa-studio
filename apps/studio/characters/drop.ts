// A model file dropped on the Studio opens on the stage, as "Open a model from this machine…" of Sổ nhân vật does
// (./panel.ts): a file it does not take is refused with the same words. A .vrma or an .fbx is a motion, and is tried on the
// character that stands there; a .glb or .gltf opens as a model, and its motions come in through "Add a motion". A picture or
// a video is what a clip is compared with, and goes to Tham khảo; a copied one comes there by a paste too. Only where the
// picture is an item's; Xưởng nhân vật and the Tài nguyên panel take their own files (apps/studio/avatar/workspace.ts,
// apps/studio/project/panel.ts).
// Everywhere else (the grids of Thư viện VFX and SFX, Phòng tập, a dialog) a file is refused: let through, the browser would
// open it in place of the Studio or in a tab of its own. Over the Studio the picture's cell says so, and where a model goes.
import { t } from "../lang";
import { h } from "../ui/dom";
import { typing } from "../ui/keymap";

/** A picture or a video. */
const compared = (f: File) => /^(image|video)\//.test(f.type);
/** A browser calls every picture it copies image.png, and how a file was matched is kept by its name. */
const named = (f: File) => (f.name === "image.png" ? new File([f], t("Pasted {time}.png", { time: new Date().toLocaleString("sv-SE").replaceAll(":", ".") }), { type: f.type }) : f);

export function modelDrop(o: {
  /** The picture's cell, where the file is told it can go. */
  cell: HTMLElement;
  /** The picture shows an item now. */
  on(): boolean;
  /** The workspace that shows, by its name. */
  place(): string;
  /** Open one file; a refusal was told already. */
  open(f: File): Promise<unknown>;
  /** Files that hold motions; the same. */
  motions(files: File[]): unknown;
  /** Pictures and videos to compare a clip with; the same. */
  references(files: File[]): unknown;
}) {
  const words = document.createTextNode("");
  const here = h(
    "div",
    { class: "pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-solid border-edge p-6 text-fg data-[takes=true]:border-dashed data-[takes=true]:border-accent data-[takes=true]:text-accent", hidden: true, data: { hook: "model-drop" } },
    h("p", { class: "m-0 max-w-sm rounded-2xl bg-panel px-6 py-4 text-center text-md font-semibold shadow-float" }, words),
  );
  o.cell.append(here);
  // The game's canvas lies outside #studio. A dialog is outside both: its files are its own.
  const free = (e: DragEvent) => !e.defaultPrevented && !!e.dataTransfer?.types.includes("Files"),
    over = (e: DragEvent) => e.target instanceof Element && !!e.target.closest("#studio, #field"),
    takes = (e: DragEvent) => o.on() && free(e) && over(e);
  document.addEventListener("dragover", (e) => {
    const on = takes(e),
      refused = !on && free(e);
    here.hidden = !(on || (refused && over(e)));
    if (!on && !refused) return;
    e.preventDefault();
    if (refused) e.dataTransfer!.dropEffect = "none";
    const say = on ? t("Drop a .glb, .gltf or .vrm model to see it on the stage, a .vrma or .fbx motion to try it on the character, or a picture or video to compare the clip with") : t("{place} takes no dropped file. Drop a .glb, .gltf or .vrm model in Character.", { place: o.place() });
    if (words.data !== say) words.data = say;
    here.dataset.takes = String(on);
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) here.hidden = true;
  });
  document.addEventListener("drop", async (e) => {
    here.hidden = true;
    const on = takes(e);
    if (free(e)) e.preventDefault();
    if (!on) return;
    const files = [...e.dataTransfer!.files],
      motions = files.filter((f) => /\.(vrma|fbx)$/i.test(f.name)),
      references = files.filter(compared);
    for (const f of files) if (!motions.includes(f) && !references.includes(f)) await o.open(f).catch(() => undefined);
    if (motions.length) o.motions(motions);
    if (references.length) o.references(references);
  });
  // Only files: an address or a text that is pasted is nobody's here, and nothing is fetched.
  document.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files ?? [])].filter(compared),
      at = document.activeElement;
    if (!files.length || e.defaultPrevented || !o.on() || typing(at) || (at && at !== document.body && !at.closest("#studio"))) return;
    e.preventDefault();
    o.references(files.map(named));
  });
}
