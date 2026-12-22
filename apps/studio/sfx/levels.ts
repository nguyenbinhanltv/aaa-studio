// UX12 (U3.11): "Mức phát" of the picked sound, beside the buttons that play it: the project's level of a named cue
// (the cue-levels part of the working document, apps/studio/project/parts.ts), the one Phòng tập plays it at. A change is
// heard at once; "Lưu trên máy" saves the document the way the project panel does (session.ts saveDocument()). Until then
// it is unsaved work (U4.5): Đóng dự án names it, and a save in Tài nguyên carries it.
// Without the local API (a build served on its own) there is no document, so no row.
import { t } from "../lang";
import { cueLevels } from "../project/parts";
import { readPart, writePart } from "../project/extensions";
import { resources } from "../project/installed";
import { askConflicts } from "../project/conflicts";
import { projectErrorWords } from "../project/errors";
import { connect, draft, lastSaved, saveDocument, trackUnsaved, watchDocument } from "../project/session";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { numberField } from "../ui/field";

const UNSAVED = t("Not saved yet");

/** `own`: the session takes what is to stop with the project. */
export function soundLevels(own: (cleanup: () => void) => void) {
  let key: string | null = null;
  /** The levels as heard now: the saved ones with this page's changes. */
  let changed: Record<string, number> = {};
  const saved = () => {
    const doc = lastSaved();
    return doc ? readPart(cueLevels, doc.state.extensions[cueLevels.id]) : {};
  };
  const now = () => ({ ...saved(), ...changed });
  const note = h("p", { class: "m-0 text-xs text-dim", role: "status" });
  const save = button({ variant: "outline", size: "sm", disabled: true, attrs: { data: { act: "save-level" } }, onClick: () => void write() }, t("Save on this machine"));
  const level = numberField({
    label: t("Level", "sound"),
    min: 0,
    max: 200,
    step: 1,
    unit: "%",
    value: 100,
    attrs: { title: t("This sound's level in the project, heard wherever the project plays it: the Training room, the clips and Hear it as in a fight") },
    onInput(v) {
      if (!key) return;
      changed[key] = v / 100;
      cueLevels.apply?.(now(), lastSaved()?.revision ?? 0);
      save.disabled = false;
      note.textContent = UNSAVED;
    },
  });
  const root = h("div", { data: { hook: "sfx-level" }, class: "sfx-level flex flex-wrap items-center gap-3", hidden: true }, h("div", { class: "min-w-64 flex-1" }, level.root), save, note);

  // A document came (saved here or in Tài nguyên, or by another window): what it has is no longer this page's, the rest
  // is heard on top of it.
  own(
    watchDocument((doc) => {
      const levels = saved();
      let left = false;
      for (const [k, v] of Object.entries(changed)) {
        if ((levels[k] ?? 1) === v) delete changed[k];
        else left = true;
      }
      if (left) cueLevels.apply?.(now(), doc.revision);
      save.disabled = !left;
      if (!left && note.textContent === UNSAVED) note.textContent = "";
      if (key) level.set(Math.round((now()[key] ?? 1) * 100));
    }),
  );
  own(
    trackUnsaved({
      label: cueLevels.label,
      changed: () => Object.entries(changed).some(([k, v]) => (saved()[k] ?? 1) !== v),
      into: (state) => void writePart(state.extensions, cueLevels, { ...readPart(cueLevels, state.extensions[cueLevels.id]), ...changed }),
      discard() {
        changed = {};
        cueLevels.apply?.(now(), lastSaved()?.revision ?? 0);
      },
    }),
  );

  async function write() {
    if (!lastSaved()) return;
    save.disabled = true;
    note.textContent = t("Saving…");
    try {
      const { cues } = await resources();
      const { refused, joined } = await saveDocument({ ...draft(), id: crypto.randomUUID(), names: { entry: (_, k) => cues[k] }, ask: askConflicts });
      const left = Object.keys(changed).length > 0;
      note.textContent = [
        left ? UNSAVED : t("Saved on this machine"),
        joined.length ? t("Joined from another window: {joined}", { joined: joined.join(", ") }) : "",
        ...refused.map((r) => r.message),
      ].filter(Boolean).join(". ");
    } catch (e) {
      note.textContent = projectErrorWords(e);
    }
    save.disabled = !Object.keys(changed).length;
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
