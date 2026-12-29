// A kept edit and its accepted placements are one conditional project-history entry.
// The three existing document parts stay independent. Restore the first writes on a storage failure.
import type { MotionEdit } from "../../../packages/animation/edit";
import { SaidError, t } from "../lang";
import { canEditHere, writeEdit } from "../project/edits";
import { newId, type LaidStore } from "../project/laid";
import { onlyLook } from "../project/shared";
import { projectKey } from "../project/storage";
import { placedSounds, PER_CLIP as SOUND, PER_PROJECT as SOUNDS, type SoundPlacement } from "../sfx/placed";
import { placed, PER_CLIP as EFFECT, PER_PROJECT as EFFECTS, type Placement } from "../vfx/placed";

export type Cue = Placement | SoundPlacement;
const conflict = () => new SaidError(t("A cue changed in another view. Review the timeline first."));
const full = () => new SaidError(t("Too many placements. Choose fewer effects or sounds."));

function changes<T extends Cue>(store: LaidStore<T>, name: "soundPlacements" | "effectPlacements", values: [string, T][]) {
  const rawState = () => JSON.parse(localStorage.getItem(projectKey(name)) || "{}");
  const read = () => {
    if (!values.length) return [];
    const raw = rawState();
    return values.map(([id]) => JSON.stringify(raw[id]));
  };
  let expected = read();
  function check(add: boolean) {
    if (!values.length) return;
    const raw = rawState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw conflict();
    if (values.some(([id], i) => add ? Object.hasOwn(raw, id) : JSON.stringify(raw[id]) !== expected[i])) throw conflict();
    if (add) {
      const sounds = name === "soundPlacements", { item, clip } = values[0][1], all = store.all();
      const on = [...all.values()].filter((a) => a.item === item && (!a.clip || a.clip === clip));
      if (all.size + values.length > (sounds ? SOUNDS : EFFECTS) || on.length + values.length > (sounds ? SOUND : EFFECT)) throw full();
    }
  }
  function write(add: boolean) {
    if (!values.length) return;
    store.keep(values.map(([id, value]) => [id, add ? value : null] as const));
    if (add) expected = read();
  }
  return { check, write };
}

export function keepStep(edit: MotionEdit, cues?: Cue[]) {
  const sounds: [string, SoundPlacement][] = [], effects: [string, Placement][] = [];
  const ids = new Set<string>();
  // Removing a copy takes out its private placements as well. The source clip is never touched.
  const own = (p: Cue) => p.item === edit.item && p.clip === edit.id;
  if (!cues) {
    for (const [id, cue] of placedSounds.all()) if (own(cue)) sounds.push([id, cue]);
    for (const [id, cue] of placed.all()) if (own(cue)) effects.push([id, cue]);
  }
  for (const next of cues ?? []) {
    if (next.item !== edit.item || next.clip !== edit.id) throw conflict();
    const id = newId();
    if (ids.has(id)) throw conflict();
    ids.add(id);
    if ("sound" in next) sounds.push([id, next]);
    else effects.push([id, next]);
  }
  const stores = [changes(placed, "effectPlacements", effects), changes(placedSounds, "soundPlacements", sounds)];
  function perform(add: boolean) {
    if (onlyLook() || !canEditHere()) throw conflict();
    for (const store of stores) store.check(add);
    // A later placement on the kept copy must not become an orphan on Undo.
    if (!add && ([...placedSounds.all().values()].filter(own).length !== sounds.length ||
      [...placed.all().values()].filter(own).length !== effects.length)) throw conflict();
    const written: typeof stores = [];
    try {
      for (const store of stores) {
        store.write(add);
        written.push(store);
      }
      writeEdit(edit.id, add ? edit : null, add ? null : edit);
    } catch (e) {
      for (const store of written.reverse()) store.write(!add);
      throw e;
    }
  }
  return { undo: () => perform(false), redo: () => perform(true) };
}
