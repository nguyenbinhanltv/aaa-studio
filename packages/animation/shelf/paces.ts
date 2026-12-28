// Between standing and going, and round on the spot. Each begins and ends in the first frame of a loop, so it can be played before or
// after that one.
// words: list
import type { Entry, Held } from "../text";
import { OURS, STAND, WALK } from "./stand";

/** The loop of standing. */
const stand: Held = { pose: STAND, sway: 1 };

export const PACES: readonly Entry[] = [
  { id: "start-1", name: { en: "Start walking", vi: "Bắt đầu đi" }, order: 25000, is: { stand, start: WALK }, from: OURS },
  { id: "halt-1", name: { en: "Stop walking", vi: "Dừng bước" }, order: 26000, is: { stand, stop: WALK }, from: OURS },
  { id: "turn-left-1", name: { en: "Turn to the left", vi: "Quay sang trái" }, order: 27000, is: { stand, turn: 90 }, from: OURS },
  { id: "turn-round-1", name: { en: "Turn round", vi: "Quay đằng sau" }, order: 28000, is: { stand, turn: 180 }, from: OURS },
];
