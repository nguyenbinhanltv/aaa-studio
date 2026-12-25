// A change of a placed effect (placed.ts) as a step of the history: made in the VFX library (library.ts) or on the
// timeline (apps/studio/mount/placed.ts), and taken back by the one Ctrl+Z.
import { history } from "../ui/history";
import { keepPlacement, placements, type Placement } from "./placed";

/** Keep one as it is now, or take it out (null). Changes with one `mergeKey` are one step until history.seal(). */
export function placeStep(id: string, next: Placement | null, step: { label: string; mergeKey?: string }) {
  const was = placements().get(id) ?? null,
    go = (to: Placement | null) => () => keepPlacement(id, to);
  go(next)();
  history.push({ ...step, by: "workspace", undo: go(was), redo: go(next) });
}
/** Its start, changed in the library's number box or by a drag on the timeline: one step while it goes on. */
export const startStep = (id: string) => `lib.start:${id}`;
