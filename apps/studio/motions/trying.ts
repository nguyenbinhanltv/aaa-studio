// A motion that a character tries before it is kept: it plays there, the clip list leaves it out, and nothing is written.
import { t } from "../lang";
import { onEdits } from "../project/edits";
import { signal } from "../ui/store";
import { motionsOf, onGiven, type Row } from "./given";

/** What was on the bar before: Back goes there, and a link or a saved view made meanwhile shows it. */
export interface Before {
  clip: string | null;
  t?: number;
  fps: number;
  run: boolean;
}
/** The clip of another character that the motion was taken from: Back goes there. */
export interface From extends Omit<Before, "fps"> {
  item: string;
}
export interface Trial {
  /** A private Undo stack lives only as long as the draft. */
  history?: (way: "undo" | "redo", apply: boolean) => boolean;
  cancelDrag?: () => boolean;
  item: string;
  row: Row;
  /** Those that Previous and Next go through, this one among them. */
  among: readonly Row[];
  before: Before;
  from?: From;
}
export const trial = signal<Trial | null>(null);
/** The motion chosen on the library's page (./page.ts), by its id: what is asked there is about it. */
export const chosenCard = signal<string | null>(null);
/** What the item tries now. */
export const triedOn = (item: string) => ((now) => (now?.item === item ? now.row : null))(trial.peek());
/** Something of the characters' lists is new. */
export const listed = signal(0);
onGiven(() => listed.set(listed.peek() + 1));
onEdits(() => listed.set(listed.peek() + 1));
/** What is tried is in the character's list already: a base motion, or one that was kept before. */
export const owned = () => ((is) => (void listed(), !!is && motionsOf(is.item).some((r) => r.id === is.row.id)))(trial());
/** Why nothing can be laid on the clip on the bar: what is only tried goes when the user leaves for a library, and what was chosen
 *  there would lie on the clip before. */
export const onlyTried = () => (trial() && !owned() ? t("keep this motion first") : undefined);
