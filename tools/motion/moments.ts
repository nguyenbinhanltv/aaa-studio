// What the card of a motion shows of it: which moments, four as a rule, and how near.
import { FPS, type Motion } from "../../packages/animation/clip";
import type { Entry } from "../../packages/animation/text";

/** Chosen by eye, in seconds, where moments at even distances do not tell what it is. */
const CHOSEN: Record<string, readonly number[]> = {
  "jump-1": [0.32, 0.55, 0.79, 1.07],
  "sit-down-1": [0, 0.55, 0.8, 1.5],
  "stand-up-1": [0, 0.45, 0.75, 1.5],
  "wave-1": [0.3, 0.66, 0.9, 1.14],
  "bow-1": [0, 0.35, 1.2, 2.45],
  "guard-1": [0, 1.5, 3.3, 3.87],
  "look-about-1": [0, 1.8, 4.1, 5.2],
  "start-1": [0, 0.37, 0.62, 1.17],
  "halt-1": [0, 0.22, 0.42, 0.97],
  "turn-left-1": [0, 0.3, 0.62, 1.15],
  "turn-round-1": [0, 0.6, 0.97, 1.82],
  "hop-1": [0.35, 0.53, 0.72, 1.03],
  "hop-back-1": [0.3, 0.53, 0.68, 0.98],
  "sidestep-1": [0.28, 0.48, 0.68, 1.1],
  "floor-down-1": [0, 0.78, 1.45, 2.95],
  "floor-up-1": [0, 0.95, 1.73, 2.9],
  "kneel-down-1": [0, 0.62, 1.25, 3.05],
  "nod-1": [0.17, 0.47, 0.73, 0.92],
  "shake-head-1": [0.27, 0.6, 0.9, 1.2],
  "point-out-1": [0, 0.37, 1.1, 2.05],
  "clap-1": [0.4, 0.53, 0.7, 0.85],
  "hooray-1": [0.22, 0.67, 1.1, 1.77],
  "talk-1": [0, 1.9, 4.1, 5.5],
  "talk-2": [0, 1.5, 2.5, 5],
  "shrug-shoulders-1": [0, 0.37, 0.75, 1.53],
  // A sword takes the room of a fourth.
  "sword-slash-1": [0.2, 0.42],
  "sword-backhand-1": [0.12, 0.25, 0.37],
  "sword-thrust-1": [0.2, 0.35, 0.8],
  "sword-heavy-1": [0, 0.68, 0.8],
  "sword-whirl-1": [0, 0.6, 0.85],
  "sword-dodge-1": [0, 0.27, 0.5],
  "sword-hurt-1": [0, 0.2, 0.55],
  "sword-win-1": [0, 0.65, 1.6],
};
/** Their frames. */
export function momentsOf({ id }: Pick<Entry, "id">, { frames, loop }: Pick<Motion, "frames" | "loop">): number[] {
  const last = frames.length - 1,
    chosen = CHOSEN[id]?.map((t) => Math.min(last, Math.round(t * FPS)));
  // A cycle comes round to its first moment again.
  return chosen ?? [0, 1, 2, 3].map((n) => Math.round((last * n) / (loop ? 4 : 3)));
}

/** What a card shows of the room, metres over the floor, and from where, degrees round the figure as in sheet.mjs. */
interface Seen {
  from?: number;
  low: number;
  high: number;
}
const WHOLE: Seen = { low: -0.2, high: 2 },
  /** The head tells all, and nobody would see it on a whole figure. */
  NEAR: Seen = { low: 0.7, high: 1.8 },
  /** A sword goes over the head and far out. */
  ARMED: Seen = { low: -0.27, high: 2.33 };
const SEEN: Record<string, Seen> = { "nod-1": NEAR, "shake-head-1": NEAR, "hands-back-1": { ...WHOLE, from: 150 } };
export const seenOf = ({ id, is }: Pick<Entry, "id" | "is">): Seen => SEEN[id] ?? ("sword" in is ? ARMED : WHOLE);
