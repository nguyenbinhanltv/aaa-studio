// Motions that nobody kept yet: made from another character's clip or from a file somebody opened, and only on this page. One is
// called "new:<n>" until it is kept, and is a file of the project's shelf from then on (./shelf.ts).
import type { Notes } from "../../../packages/animation/file";
import type { Row } from "./given";

export interface Held {
  bytes: Uint8Array<ArrayBuffer>;
  rights: Notes["rights"];
  /** Its row since the shelf has it: a Keep that failed after that does not write a second file. */
  kept?: Row;
}
const held = new Map<string, Held>();
let last = 0;

export const isHeld = (id: string) => id.startsWith("new:");
/** Its id until it is kept. */
export function hold(it: Held) {
  const id = `new:${++last}`;
  held.set(id, it);
  return id;
}
export const heldOf = (id: string) => held.get(id);
export const letGo = (id: string) => void held.delete(id);
