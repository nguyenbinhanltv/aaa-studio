// A model file dropped on the Studio opens on the stage, as "Open a model from this machine…" of Sổ nhân vật does
// (./panel.ts): a file it does not take is refused with the same words. Only where the picture is an item's; Xưởng nhân
// vật and the Tài nguyên panel take their own files (apps/studio/avatar/workspace.ts, apps/studio/project/panel.ts).
import { t } from "../lang";
import { h } from "../ui/dom";

export function modelDrop(o: {
  /** The picture's cell, where the file is told it can go. */
  cell: HTMLElement;
  /** The picture shows an item now. */
  on(): boolean;
  /** Open one file; a refusal was told already. */
  open(f: File): Promise<unknown>;
}) {
  const here = h(
    "div",
    { class: "pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-accent p-6", hidden: true, data: { hook: "model-drop" } },
    h("p", { class: "m-0 max-w-sm rounded-2xl bg-panel px-6 py-4 text-center text-md font-semibold text-accent shadow-float" }, t("Drop a .glb, .gltf or .vrm file to see the model on the stage")),
  );
  o.cell.append(here);
  // The game's canvas lies outside #studio. A dialog is outside both: its files are its own.
  const takes = (e: DragEvent) => o.on() && !e.defaultPrevented && !!e.dataTransfer?.types.includes("Files") && e.target instanceof Element && !!e.target.closest("#studio, #field");
  document.addEventListener("dragover", (e) => {
    const on = takes(e);
    if (on) e.preventDefault();
    here.hidden = !on;
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) here.hidden = true;
  });
  document.addEventListener("drop", async (e) => {
    here.hidden = true;
    if (!takes(e)) return;
    e.preventDefault();
    for (const f of [...e.dataTransfer!.files]) await o.open(f).catch(() => undefined);
  });
}
