// Private drafts and team copies never share a key. Only the latter can enter a named team's working document.
import { validEdit, type MotionEdit } from "../../../packages/animation/edit";
import { SaidError, t } from "../lang";
import type { Row } from "../motions/given";
import { localTool, teamEditing } from "./authoring";
import origins from "../../../packages/animation/motion-origins.json";
import { PART_LIMIT, registerExtension } from "./extensions";
import { observe } from "./motion-stats";
import { laid } from "./laid";
import { activeProject, projectKey, tellKept } from "./storage";

const key = () => projectKey("motionLayers");
const enabled = () => localTool("motionEdit");
const isMap = (data: unknown): data is string => {
  if (typeof data !== "string") return false;
  if (!data) return true;
  try {
    const parsed = JSON.parse(data);
    return !!parsed && typeof parsed === "object" && !Array.isArray(parsed) &&
      Object.entries(parsed).every(([id, v]) => validEdit(v) && v.id === id && !v.item.startsWith("local:"));
  } catch {
    return false;
  }
};

let opaque = false, newerTeam = false;
let team: { project: string; text: string; edits: MotionEdit[] } | undefined;

function receiveTeam(text: string) {
  team = { project: activeProject(), text, edits: Object.values(JSON.parse(text || "{}")) };
  tellKept("motionLayers");
}

/** Recheck every secondary source before Keep. The server independently checks against the bundled shelf. */
function portable(edit: MotionEdit) {
  if (edit.scope !== "redistributable" || !/^(?:figure|(?:model|avatar):[^\s]+)$/.test(edit.item)) return false;
  const shelf: Record<string, string> = origins;
  return [edit.source, ...edit.poseSources ?? [], ...edit.layers.flatMap((l) => l.from ?? [])].every((source) => {
    return Object.hasOwn(shelf, source.clip) && shelf[source.clip] === source.hash;
  });
}
const rows = laid<MotionEdit>("motionLayers", (v) => validEdit(v) ? v : null);
export const onEdits = rows.on;
export const canEditHere = () => teamEditing() ? !newerTeam && team?.project === activeProject() : enabled() && !opaque;
export const editsOf = (item: string) => canEditHere()
  ? (teamEditing() ? team!.edits : [...rows.all().values()]).filter((e) => e.item === item) : [];
export const editRow = (edit: MotionEdit): Row => ({ id: edit.id, name: edit.name, order: 0, shelf: "project" as const, edit });

/** Refuse before changing either history or the browser mirror. Never write a value a future reader could not keep. */
export function writeEdit(id: string, edit: MotionEdit | null, expected: MotionEdit | null) {
  const done = observe("draft");
  try { updateEdit(id, edit, expected); done?.(true); }
  catch (error) { done?.(false); throw error; }
}
function updateEdit(id: string, edit: MotionEdit | null, expected: MotionEdit | null) {
  if (!canEditHere() || (edit && (edit.id !== id || !validEdit(edit) || edit.item.startsWith("local:"))))
    throw new SaidError(t("This motion edit cannot be saved here."));
  if (edit && teamEditing() && !portable(edit))
    throw new SaidError(t("For a team edit, use a saved model and library motions for every layer and pose."));
  const raw = teamEditing() ? team!.text : localStorage.getItem(key()) ?? "";
  if (!isMap(raw)) throw new SaidError(t("The saved edits need a newer Studio. They are unchanged."));
  const next = JSON.parse(raw || "{}");
  if (JSON.stringify(next[id] ?? null) !== JSON.stringify(expected))
    throw new SaidError(t("Another window changed this edit. Keep a new copy instead."));
  if (edit) next[id] = edit;
  else delete next[id];
  if (JSON.stringify(next).length > PART_LIMIT)
    throw new SaidError(t("The motion edits would exceed 500,000 characters. Save the draft as a file or remove an older copy."));
  if (teamEditing()) receiveTeam(Object.keys(next).length ? JSON.stringify(next) : "");
  else rows.keep([[id, edit]]);
}

export function registerEdits(studioPage: () => boolean) {
  // Per-window working copy. The existing session rebases by id and asks on concurrent changes.
  // No localStorage copy can replay edits in another account or after an invitation expires.
  registerExtension<string>({
    id: "motion.team", label: t("Team motion edits"), version: 1, limit: PART_LIMIT, entries: true,
    empty: () => "", valid: isMap,
    apply(data, _revision, saved) {
      newerTeam = !!saved && (saved.version !== 1 || !isMap(saved.data));
      if (!teamEditing() || !studioPage() || newerTeam) { team = undefined; return; }
      if (team?.project !== activeProject() || data !== team.text) receiveTeam(data);
    },
    capture: () => studioPage() && teamEditing() && canEditHere() ? team?.text : undefined,
    words: (entry) => validEdit(entry) ? entry.name : t("Team motion edits"),
  });
  registerExtension<string>({
    id: "motion.layers", label: t("Motion edits"), version: 1, limit: PART_LIMIT, entries: true, kept: true,
    empty: () => "", valid: isMap,
    apply(data, revision, saved) {
      opaque = !!saved && (saved.version !== 1 || !isMap(saved.data));
      if (!enabled() || !studioPage() || revision <= 0 || opaque) return;
      if (data === (localStorage.getItem(key()) ?? "")) return;
      if (data) localStorage.setItem(key(), data);
      else localStorage.removeItem(key());
      tellKept("motionLayers");
    },
    capture() {
      if (!studioPage() || !enabled() || opaque) return;
      const raw = localStorage.getItem(key()) ?? "";
      return isMap(raw) ? raw : undefined;
    },
    words: (entry) => validEdit(entry) ? entry.name : t("Motion edits"),
  });
}
