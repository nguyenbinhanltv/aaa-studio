// A motion that a character tries before it is kept: it plays there, the clip list leaves it out, and nothing is written.
import { signal } from "../ui/store";
import type { Row } from "./given";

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
