// A change of what belongs to a character (laid.ts) as one step of the history, taken back by the one Ctrl+Z: what is laid on
// a clip, made in the library it comes from or on the timeline (apps/studio/ui/bars.ts), and the motions it was given.
import { history, type Entry } from "../ui/history";
import type { LaidStore, OnItem } from "./laid";

export type Step = Pick<Entry, "label" | "mergeKey" | "by">;
/** Keep each as it is given, or take it out (null). Changes with one `mergeKey` are one step until history.seal(). */
export const laidSteps =
  <T extends OnItem>(store: LaidStore<T>) =>
  (next: readonly (readonly [id: string, next: T | null])[], step: Step) => {
    const was = next.map(([id]) => [id, store.all().get(id) ?? null] as const),
      go = (to: typeof next) => () => store.keep(to);
    go(next)();
    return history.push({ ...step, undo: go(was), redo: go(next) });
  };
/** One of those on a clip. */
export const laidStep =
  <T extends OnItem>(store: LaidStore<T>) =>
  (id: string, next: T | null, step: Step) =>
    void laidSteps(store)([[id, next]], { by: "workspace", ...step });
