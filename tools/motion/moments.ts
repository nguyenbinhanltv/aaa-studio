// Which moments of a motion its card shows, four as a rule.
import { FPS } from "../../packages/animation/clip";
import type { Entry } from "../../packages/animation/text";

/** Chosen by eye, in seconds, where moments at even distances do not tell what it is. */
const CHOSEN: Record<string, readonly number[]> = {
  "jump-1": [0.32, 0.55, 0.79, 1.07],
  "sit-down-1": [0, 0.55, 0.8, 1.5],
  "stand-up-1": [0, 0.45, 0.75, 1.5],
  "wave-1": [0.3, 0.66, 0.9, 1.14],
  "bow-1": [0, 0.35, 1.2, 2.45],
  // A sword takes the room of a fourth.
  "sword-slash-1": [0.2, 0.3, 0.43],
  "sword-backhand-1": [0.12, 0.25, 0.37],
  "sword-thrust-1": [0.2, 0.35, 0.8],
  "sword-heavy-1": [0, 0.68, 0.8],
  "sword-whirl-1": [0, 0.6, 0.85],
  "sword-dodge-1": [0, 0.27, 0.5],
  "sword-hurt-1": [0, 0.2, 0.55],
  "sword-win-1": [0, 0.65, 1.6],
};
/** Their frames. `last`: of the motion. */
export function momentsOf({ id, is }: Entry, last: number): number[] {
  const chosen = CHOSEN[id]?.map((t) => Math.min(last, Math.round(t * FPS)));
  // A cycle comes round to its first moment again.
  return chosen ?? [0, 1, 2, 3].map((n) => Math.round((last * n) / ("keys" in is ? 3 : 4)));
}
