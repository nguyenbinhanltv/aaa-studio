// What is laid on the clips of the project's characters, an entry each: effects (apps/studio/vfx/placed.ts) and sounds
// (apps/studio/sfx/placed.ts). Kept in this browser as the user goes and saved with the project (parts.ts); on the timeline
// they are rows (apps/studio/ui/bars.ts).
import { onKept, projectKey, tellKept } from "./storage";

/** One that begins on a frame of a clip. */
export interface Laid {
  /** The item on the stage, "hiyuki" or "model:<id>". */
  item: string;
  /** The frame of the clip it begins at, at the clip's own rate. */
  frame: number;
  /** On a clip of a saved model: the frame is counted at the rate of its file. One that was placed before the Studio read
   *  that rate has no such mark, and is counted at 30 (startOf). */
  rated?: true;
}
/** The frame it begins at, for a clip with `fps` frames a second. */
export const startOf = (p: Laid, fps: number) => (p.rated || !p.item.startsWith("model:") ? p.frame : Math.round((p.frame * fps) / 30));
/** What is written down for one that begins at `frame` of a clip, counted at the clip's own rate. */
export const beginsAt = (item: string, frame: number): Pick<Laid, "frame" | "rated"> => ({ frame, rated: frame && item.startsWith("model:") ? true : undefined });
export const newId = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");

export const text = (v: unknown, most: number) => (typeof v === "string" && v && v.length <= most ? v : undefined);
export const within = (v: unknown, min: number, max: number): v is number => typeof v === "number" && v >= min && v <= max;
export const frameIn = (v: unknown) => (within(v, 0, 1e6) ? Math.round(v) : 0);

export type LaidStore<T extends Laid> = ReturnType<typeof laid<T>>;
/** The entries under one name. `clean`: only what this build knows, inside its range, or null: the project's document may
 *  come from another build. */
export function laid<T extends Laid>(name: Parameters<typeof projectKey>[0], clean: (v: Record<string, unknown>) => T | null) {
  const KEY = () => projectKey(name);
  /** Those on a model that is only on this page, opened from a file: they go with it. */
  const passing = new Map<string, T>();
  const read1 = (v: unknown) => (v && typeof v === "object" ? clean(v as Record<string, unknown>) : null);
  /** What is kept, as text: read again only when it differs. Entries this build cannot read stay as they came. */
  let read = { text: "", raw: {} as Record<string, unknown>, all: new Map<string, T>() };
  function kept() {
    const now = localStorage.getItem(KEY()) ?? "";
    if (now !== read.text) {
      let v: unknown = null;
      try {
        v = JSON.parse(now || "{}");
      } catch {
        // Unreadable: nothing is placed.
      }
      const raw = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
      read = { text: now, raw, all: new Map(Object.entries(raw).flatMap(([id, x]) => ((p) => (p ? [[id, p] as const] : []))(read1(x)))) };
    }
    return read;
  }
  return {
    /** Every one in the project, by id, in the order they were placed. */
    all: (): ReadonlyMap<string, T> => (passing.size ? new Map([...kept().all, ...passing]) : kept().all),
    /** Keep `next` under the id, or take it out (null). Whoever shows them hears of it. */
    keep(id: string, next: T | null) {
      const mine = next && read1(next);
      passing.delete(id);
      if (mine?.item.startsWith("local:")) passing.set(id, mine);
      else {
        const raw = { ...kept().raw };
        if (mine) raw[id] = mine;
        else delete raw[id];
        if (Object.keys(raw).length) localStorage.setItem(KEY(), JSON.stringify(raw));
        else localStorage.removeItem(KEY());
      }
      tellKept(name);
    },
    /** Called after each change of them, here or by a project that was opened or saved elsewhere. */
    on: (fn: () => void) => onKept((n) => n === name && fn()),
  };
}
