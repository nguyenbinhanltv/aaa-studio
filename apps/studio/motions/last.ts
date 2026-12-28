// What somebody played last with a set of moves, by keys and mouse (./take/): one for each character, in the memory of the page and
// nowhere else. It is the first row of the character's list, a clip that ./onbody.ts makes between pictures. The next one takes its
// place, so nothing can be laid on it, and no link and no part of the document names it.
import type { Run } from "../../../packages/animation/playset";
import type { Clip } from "../../../packages/project-api/scene";
import { t } from "../lang";
import { signal } from "../ui/store";
import { SETS, type Row } from "./given";

/** What its clip is called on the stage. */
export const LAST = "last-run";
const runs = new Map<string, Row>(),
  listeners: (() => void)[] = [];

/** The row of the character's list; none before somebody played. */
export const lastOf = (item: string) => runs.get(item);
/** It takes the place of the one before. False when nobody pressed anything. */
export function keepLast(item: string, played: Run) {
  const set = SETS.find((r) => r.id === played.set)?.moveset;
  if (!set || !played.inputs.length) return false;
  runs.set(item, { id: LAST, shelf: "last", name: t("Last run"), order: 0, ran: { id: LAST, set, played } });
  for (const fn of listeners) fn();
  return true;
}
export const onLast = (fn: () => void) => void listeners.push(fn);

/** It is the clip on the bar. */
export const lastShows = signal(false);
/** Why nothing is laid on the clip on the bar, when it is this one. */
export const onlyLast = () => (lastShows() ? t("Lay it on the move itself: the last run is replaced each time you play") : undefined);
/** The move that is seen at that second, and its own second there. */
export function inMove({ parts = [] }: Pick<Clip, "parts">, at: number): { clip: string; t: number } | undefined {
  const part = parts.filter(({ from }) => from <= at + 1e-6).pop();
  return part && { clip: part.clip, t: part.at + at - part.from };
}
