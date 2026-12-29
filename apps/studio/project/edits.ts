// A private part. Studio can rebase its individual entries. It is deliberately absent from the shared MAPS allowlist.
import { validEdit, type MotionEdit } from "../../../packages/animation/edit";
import { SaidError, t } from "../lang";
import type { Row } from "../motions/given";
import { PART_LIMIT, registerExtension } from "./extensions";
import { laid } from "./laid";
import { projectKey, tellKept } from "./storage";

const key = () => projectKey("motionLayers");
const enabled = () => typeof location !== "undefined" && globalThis.document?.documentElement.dataset.hosted === undefined && globalThis.document?.documentElement.dataset.shared === undefined && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  && new URLSearchParams(location.search).get("motionEdit") !== "0";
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

let opaque = false;
const rows = laid<MotionEdit>("motionLayers", (v) => validEdit(v) ? v : null);
export const onEdits = rows.on;
export const canEditHere = () => enabled() && !opaque;
export const editsOf = (item: string) => canEditHere() ? [...rows.all().values()].filter((e) => e.item === item) : [];
export const editRow = (edit: MotionEdit): Row => ({ id: edit.id, name: edit.name, order: 0, shelf: "project" as const, edit });

/** Refuse before changing either history or the browser mirror. Never write a value a future reader could not keep. */
export function writeEdit(id: string, edit: MotionEdit | null, expected: MotionEdit | null) {
  if (!canEditHere() || (edit && (edit.id !== id || !validEdit(edit) || edit.item.startsWith("local:"))))
    throw new SaidError(t("This motion edit cannot be saved here."));
  const raw = localStorage.getItem(key()) ?? "";
  if (!isMap(raw)) throw new SaidError(t("The saved edits need a newer Studio. They are unchanged."));
  const next = JSON.parse(raw || "{}");
  if (JSON.stringify(next[id] ?? null) !== JSON.stringify(expected))
    throw new SaidError(t("Another window changed this edit. Keep a new copy instead."));
  if (edit) next[id] = edit;
  else delete next[id];
  if (JSON.stringify(next).length > PART_LIMIT)
    throw new SaidError(t("The motion edits would exceed 500,000 characters. Save the draft as a file or remove an older copy."));
  rows.keep([[id, edit]]);
}

export function registerEdits(studioPage: () => boolean) {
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
      if (!studioPage() || !canEditHere()) return;
      const raw = localStorage.getItem(key()) ?? "";
      return isMap(raw) ? raw : undefined;
    },
    words: (entry) => validEdit(entry) ? entry.name : t("Motion edits"),
  });
}
