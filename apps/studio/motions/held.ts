// Motions that nobody kept yet: made from another character's clip or from a file somebody opened, and only on this page. One is
// called "new:<n>" until it is kept, and is a file of the project's shelf from then on (./shelf.ts).
import type { Notes } from "../../../packages/animation/file";
import type { Row } from "./given";

export interface Held {
  /** As a VRM animation. It throws words where there is none to make. */
  bytes(): Uint8Array<ArrayBuffer>;
  rights: Notes["rights"];
  /** It came in a file of the user's: who made it is asked before it is kept, but for what the file says itself. */
  own?: Partial<Notes["rights"]>;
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
