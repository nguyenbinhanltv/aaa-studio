// More ways to go: to the side, low, on the toes, fast. Each is one cycle that goes on and on.
// words: list
import type { Entry, Gait } from "../text";
import { OURS } from "./stand";

/** To the left: the left foot steps out and the right one closes up. */
const LEFT: Gait = {
  frames: 54, speed: 0.43, aside: "left", stance: 0.62, front: 0.045, wide: 0.105, strike: -4, off: 16, lift: 0.045,
  bob: 0.014, low: -0.022, mid: 0.06, sway: 0.012, yaw: 0, list: 2, lean: 2, chest: 1, twist: 2, swing: 0.25, bent: 0.35,
};

export const GOING: readonly Entry[] = [
  { id: "side-left-1", name: { en: "Sideways, to the left", vi: "Đi ngang sang trái" }, order: 19000, is: { gait: LEFT }, from: OURS },
];
