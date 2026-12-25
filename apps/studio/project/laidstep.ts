// A change of what is laid on a clip (laid.ts) as a step of the history: made in the library it comes from or on the timeline
// (apps/studio/ui/bars.ts), and taken back by the one Ctrl+Z.
import { history } from "../ui/history";
import type { Laid, LaidStore } from "./laid";

/** Keep one as it is now, or take it out (null). Changes with one `mergeKey` are one step until history.seal(). */
export const laidStep =
  <T extends Laid>(store: LaidStore<T>) =>
  (id: string, next: T | null, step: { label: string; mergeKey?: string }) => {
    const was = store.all().get(id) ?? null,
      go = (to: T | null) => () => store.keep(id, to);
    go(next)();
    history.push({ ...step, by: "workspace", undo: go(was), redo: go(next) });
  };
