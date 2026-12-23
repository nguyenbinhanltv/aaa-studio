// UX12 (U3.11): "Mức phát" of the picked sound, beside the buttons that play it: the project's level of a named cue
// (the cue-levels part of the working document, apps/studio/project/parts.ts), the one Phòng tập plays it at. A change is
// heard at once; "Lưu trên máy" saves the document the way the project panel does (session.ts saveDocument()). Until then
// it is unsaved work (U4.5): Đóng dự án names it, and a save in Tài nguyên carries it. Ctrl+Z takes a change back
// whatever sound is on screen; after a save that level is not saved again, since nothing is written by itself.
// Without the local API (a build served on its own) there is no document, so no row.
import { t } from "../lang";
import { cueLevels } from "../project/parts";
import { readPart, writePart } from "../project/extensions";
import { resources } from "../project/installed";
import { askConflicts } from "../project/conflicts";
import { projectErrorWords } from "../project/errors";
import { connect, draft, lastSaved, saveDocument, trackUnsaved, watchDocument } from "../project/session";
import { button, offWhy } from "../ui/button";
import { h } from "../ui/dom";
import { numberField } from "../ui/field";
import { history } from "../ui/history";

/** `own`: the session takes what is to stop with the project; `nameOf`: what the list calls the sound of a cue's key. */
export function soundLevels(own: (cleanup: () => void) => void, nameOf: (key: string) => string) {
  let key: string | null = null;
  /** The levels as heard now: the saved ones with this page's changes. */
  let changed: Record<string, number> = {};
  const saved = () => {
    const doc = lastSaved();
    return doc ? readPart(cueLevels, doc.state.extensions[cueLevels.id]) : {};
  };
  const now = () => ({ ...saved(), ...changed });
  /** What is not saved, by name: the button saves every level, so the line beside it says whose they are; the sound on
   *  screen alone needs no name. */
  const unsaved = () => {
    const keys = Object.keys(changed);
    if (!keys.length) return "";
    if (keys.length === 1 && keys[0] === key) return t("Not saved yet");
    const names = keys.slice(0, 3).map(nameOf).join(", ");
    return keys.length > 3 ? t("Not saved yet: {names} and {n} more", { names, n: keys.length - 3 }) : t("Not saved yet: {names}", { names });
  };
  /** The line and the button for what is not saved now. `said`: the outcome of a save, which stays until the next change. */
  function tell(said = "") {
    note.textContent = [unsaved(), said].filter(Boolean).join(". ");
    offWhy(save, !Object.keys(changed).length && t("Every level is saved"));
  }
  /** Sound `k` at level `to`, heard at once. Back at the saved level, nothing of this sound is left to save. */
  function put(k: string, to: number) {
    if (to === (saved()[k] ?? 1)) delete changed[k];
    else changed[k] = to;
    cueLevels.apply?.(now(), lastSaved()?.revision ?? 0);
    tell();
  }
  const drawLevel = (k: string) => level.set(Math.round((now()[k] ?? 1) * 100));
  const note = h("p", { class: "m-0 text-xs text-dim", role: "status" });
  const save = button({ variant: "outline", size: "sm", attrs: { data: { act: "save-level" }, title: t("Save every level changed here into the project on this machine") }, onClick: () => void write() }, t("Save on this machine"));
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
      const k = key,
        was = now()[k] ?? 1;
      const back = (to: number) => () => (put(k, to), k === key && drawLevel(k));
      put(k, v / 100);
      history.push({ label: t("Level of {name}", { name: nameOf(k) }), by: "workspace", mergeKey: "sfx.level:" + k, undo: back(was), redo: back(v / 100) });
    },
    onCommit: history.seal,
  });
  const root = h("div", { data: { hook: "sfx-level" }, class: "sfx-level flex flex-wrap items-center gap-3", hidden: true }, h("div", { class: "min-w-64 flex-1" }, level.root), save, note);

  // A document came (saved here or in Tài nguyên, or by another window): what it has is no longer this page's, the rest
  // is heard on top of it.
  own(
    watchDocument((doc) => {
      const levels = saved();
      for (const [k, v] of Object.entries(changed)) if ((levels[k] ?? 1) === v) delete changed[k];
      if (Object.keys(changed).length) cueLevels.apply?.(now(), doc.revision);
      tell();
      if (key) drawLevel(key);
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
        tell();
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
      tell(
        [Object.keys(changed).length ? "" : t("Saved on this machine"), joined.length ? t("Joined from another window: {joined}", { joined: joined.join(", ") }) : "", ...refused.map((r) => r.message)].filter(Boolean).join(". "),
      );
    } catch (e) {
      tell();
      note.textContent = projectErrorWords(e);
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
      drawLevel(k);
      tell();
      root.hidden = false;
    },
  };
}
