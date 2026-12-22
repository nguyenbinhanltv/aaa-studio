// UX12 (U3.11): "Mức phát" of the picked sound, beside the buttons that play it: the project's level of a named cue
// (the cue-levels part of the working document, apps/studio/project/parts.ts), the one Phòng tập plays it at. A change is
// heard at once; "Lưu trên máy" saves the document the way the project panel does (session.ts capture() and request()).
// Without the local API (a build served on its own) there is no document, so no row.
import { cueLevels } from "../project/parts";
import { readPart, writePart } from "../project/extensions";
import { resources } from "../project/installed";
import { accept, capture, connect, lastSaved, request } from "../project/session";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { numberField } from "../ui/field";

export function soundLevels() {
  let key: string | null = null;
  /** The levels as heard now: the saved ones with this page's changes. */
  let changed: Record<string, number> = {};
  const saved = () => {
    const doc = lastSaved();
    return doc ? readPart(cueLevels, doc.state.extensions[cueLevels.id]) : {};
  };
  const now = () => ({ ...saved(), ...changed });
  const note = h("p", { class: "m-0 text-xs text-dim", role: "status" });
  const save = button({ variant: "outline", size: "sm", disabled: true, attrs: { data: { act: "save-level" } }, onClick: () => void write() }, "Lưu trên máy");
  const level = numberField({
    label: "Mức phát",
    min: 0,
    max: 200,
    step: 1,
    unit: "%",
    value: 100,
    attrs: { title: "Mức của âm này trong dự án, nghe được ở mọi nơi dự án phát nó: Phòng tập, các clip và Nghe như trong trận" },
    onInput(v) {
      if (!key) return;
      changed[key] = v / 100;
      cueLevels.apply?.(now(), lastSaved()?.revision ?? 0);
      save.disabled = false;
      note.textContent = "Chưa lưu";
    },
  });
  const root = h("div", { data: { hook: "sfx-level" }, class: "sfx-level flex flex-wrap items-center gap-3", hidden: true }, h("div", { class: "min-w-64 flex-1" }, level.root), save, note);

  async function write() {
    const doc = lastSaved();
    if (!doc) return;
    save.disabled = true;
    note.textContent = "Đang lưu…";
    const sent = { ...changed };
    try {
      const state = structuredClone(doc.state);
      capture(state);
      const refused = writePart(state.extensions, cueLevels, now());
      if (refused) throw new Error(refused.message);
      accept(await request({ action: "save", base: doc.revision, request: crypto.randomUUID(), state }));
      // A level moved while the save ran is still this page's.
      for (const [k, v] of Object.entries(sent)) if (changed[k] === v) delete changed[k];
      const left = Object.keys(changed).length > 0;
      if (left) cueLevels.apply?.(now(), lastSaved()!.revision);
      save.disabled = !left;
      note.textContent = left ? "Chưa lưu" : "Đã lưu trên máy";
    } catch (e) {
      save.disabled = false;
      const code = (e as Error).message;
      note.textContent = code === "STALE_BASE" ? "Chưa lưu được: dự án vừa được lưu ở nơi khác. Tải lại trang rồi thử lại." : "Chưa lưu được: " + code;
    }
  }

  return {
    root,
    /** The row for a cue's key, or none (null: the project has no level for this sound). */
    async show(k: string | null) {
      key = k;
      root.hidden = true;
      if (!k) return;
      try {
        const [{ cues }] = await Promise.all([resources(), connect()]);
        if (key !== k || !(k in cues)) return;
      } catch {
        return; // No local API: nothing to save to.
      }
      level.set(Math.round((now()[k] ?? 1) * 100));
      if (save.disabled) note.textContent = "";
      root.hidden = false;
    },
  };
}
