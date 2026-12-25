// What stays of the motion check (faultcheck.ts; docs/planning/studio-next.md, MC2):
//   last     the last whole check of each character, in this browser, so that the next one can say what became of it
//   meant    the places the user marked as meant, saved with the project ("motion.meant", project/parts.ts): the check
//            leaves them out, also for an agent
import type { What } from "../../packages/animation/arms";
import type { Fault } from "./faults";
import { beginsAt, frameIn, laid, newId, text, within, type Laid } from "./project/laid";
import { projectKey } from "./project/storage";
import { history } from "./ui/history";

type Where = Pick<Fault, "clip" | "what" | "side" | "from" | "to">;
/** The same arm, wrong in the same way at the same time. */
const same = (a: Where, b: Where) => a.clip === b.clip && a.what === b.what && a.side === b.side && a.from <= b.to && b.from <= a.to;

// ---- Meant ------------------------------------------------------------------------------------------------------------
interface Meant extends Laid, Where {
  /** How bad it was then. */
  much: number;
}
const store = laid<Meant>("motionMeant", (p) => {
  const item = text(p.item, 200),
    clip = text(p.clip, 200),
    much = p.much;
  if (!item || !clip || !within(much, 0, 1000) || (p.what !== "wrist" && p.what !== "inside") || (p.side !== 0 && p.side !== 1)) return null;
  return { item, clip, what: p.what, side: p.side, frame: frameIn(p.frame), ...(p.rated === true && { rated: true as const }), from: frameIn(p.from), to: frameIn(p.to), much };
});
/** So much worse than when it was marked, a place is told again: degrees, cm. */
const LEEWAY: Record<What, number> = { wrist: 10, inside: 1 };
const marksOf = (item: string, f: Fault) => [...store.all()].filter(([, m]) => m.item === item && same(m, f)).map(([id, m]) => [id, f.much <= m.much + LEEWAY[f.what]] as const);

/** Whether the user marked a place of the item as meant. */
export const isMeant = (item: string, f: Fault) => marksOf(item, f).some(([, holds]) => holds);
/** Mark a place, or take its mark away: a step of the history. */
export function mean(item: string, { clip, what, side, from, to, worst, much, also }: Fault, label: (on: boolean) => string) {
  const marks = marksOf(item, { clip, what, side, from, to, worst, much, also }),
    on = !marks.some(([, holds]) => holds),
    // One that no longer holds goes as the new one comes; and of two that overlap, both.
    next: [string, Meant | null][] = marks.map(([id]) => [id, null]);
  if (on) next.push([newId(), { item, clip, what, side, ...beginsAt(item, worst), from, to, much }]);
  const go = (list: typeof next) => () => list.forEach(([id, m]) => store.keep(id, m)),
    was = next.map(([id]): (typeof next)[0] => [id, store.all().get(id) ?? null]);
  go(next)();
  return history.push({ label: label(on), by: "workspace", undo: go(was), redo: go(next) });
}
/** Called after each change of the marks, here or by a project that was opened or saved elsewhere. */
export const onMeant = store.on;

// ---- Last time ----------------------------------------------------------------------------------------------------------
/** What became of a place since the check before. */
export type Since = "new" | "worse" | "better";
export interface Checked {
  item: string;
  /** How many clips were read. */
  clips: number;
  places: (Fault & { since?: Since })[];
}
/** A whole check, as it is kept. */
export interface Kept extends Checked {
  at: number;
  /** The one before: when, how many places, and how many of them are gone. Those marked as meant are not counted. */
  before?: { at: number; places: number; gone: number };
}
/** A change of the worst frame that is worth a word: degrees, cm. */
const TOLD: Record<What, number> = { wrist: 5, inside: 0.5 };

/** A check beside the one before it. */
export function compared(got: Checked, was: Kept | null): Kept {
  const at = Date.now();
  if (!was) return { ...got, at };
  const { item } = got,
    open = (list: readonly Fault[]) => list.filter((f) => !isMeant(item, f)),
    // A chain has the frames of the clip it is made of. When that clip alone was repaired the place stands in the chain now.
    copied = (a: Fault, b: Fault) => a.what === b.what && a.side === b.side && a.also.includes(b.clip),
    old = open(was.places);
  const since = (f: Fault): Since | undefined => {
    const then = was.places.find((o) => same(o, f));
    if (!then) return was.places.some((o) => copied(o, f) || copied(f, o)) ? undefined : "new";
    const more = f.much - then.much;
    return Math.abs(more) < TOLD[f.what] ? undefined : more > 0 ? "worse" : "better";
  };
  return {
    ...got,
    at,
    places: got.places.map(({ since: _, ...f }) => ({ ...f, since: since(f) })),
    before: { at: was.at, places: old.length, gone: old.filter((o) => !got.places.some((f) => same(o, f) || copied(o, f) || copied(f, o))).length },
  };
}

/** Of so many characters, those checked last. */
const ITEMS = 12;
const KEY = () => projectKey("motionChecks");
const read = (): Record<string, Kept> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY()) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
};
/** By item: read once, then as this page has it. A model opened from a file goes with the page. */
const here = new Map<string, Kept | null>();
export const last = {
  of(item: string): Kept | null {
    if (!here.has(item)) {
      const v = read()[item];
      here.set(item, Array.isArray(v?.places) ? v : null);
    }
    return here.get(item)!;
  },
  put(item: string, kept: Kept | null) {
    here.set(item, kept);
    if (item.startsWith("local:")) return;
    const { [item]: _, ...rest } = read(),
      all = Object.entries(rest).sort(([, a], [, b]) => b.at - a.at);
    if (kept) all.unshift([item, kept]);
    try {
      localStorage.setItem(KEY(), JSON.stringify(Object.fromEntries(all.slice(0, ITEMS))));
    } catch {
      // No room left in this browser: it stands on this page.
    }
  },
};
