// More ways to go: to the side, low, on the toes, fast. Each is one cycle that goes on and on.
// words: list
import type { Entry, Gait } from "../text";
import { OURS } from "./stand";

/** To the left: the left foot steps out and the right one closes up. */
const LEFT: Gait = {
  frames: 54, speed: 0.43, aside: "left", stance: 0.62, front: 0.045, wide: 0.105, strike: -4, off: 16, lift: 0.045,
  bob: 0.014, low: -0.022, mid: 0.06, sway: 0.012, yaw: 0, list: 3, lean: 2, chest: 1, twist: 2, swing: 0.3, bent: 0.12, loose: 4, surge: 0.017,
};
const RIGHT: Gait = { ...LEFT, aside: "right" };
/** Knees and back bent, the hands ready before the body. */
const CROUCHED: Gait = {
  frames: 70, speed: 0.9, stance: 0.63, front: 0.3, wide: 0.11, strike: -8, off: 46, lift: 0.055,
  bob: 0.012, low: -0.175, mid: 0.06, sway: 0.022, yaw: 8, list: 2, lean: 17, chest: 17, twist: 14, swing: 1.05, bent: 1.2, loose: 10, hands: { roll: 22, bend: [-4, 0] },
};
/** The toes come down first and feel for the floor. */
const SNEAKS: Gait = {
  frames: 116, speed: 0.42, stance: 0.68, front: 0.21, wide: 0.075, strike: 26, off: 48, lift: 0.13, surge: 0.036,
  bob: 0.024, low: -0.075, mid: 0.06, sway: 0.034, yaw: 7, list: 3.5, lean: 9, chest: 15, twist: 11, swing: 0.9, bent: 1.15, loose: 14,
  hands: { roll: 26, bend: [-9, 0] },
};
const GRACEFUL: Gait = {
  frames: 74, speed: 1, stance: 0.63, front: 0.29, wide: 0.04, strike: -12, off: 64, lift: 0.028, nod: -3,
  bob: 0.02, low: -0.018, mid: 0.06, sway: 0.032, yaw: 11, list: 7.5, lean: -1, chest: -4, twist: 17, swing: 0.85, bent: 0.14, loose: 18,
  hands: { roll: 22, bend: [16, 0] },
};
const SPRINT: Gait = {
  frames: 34, speed: 4.5, stance: 0.254, front: 0.145, wide: 0.05, strike: 4, off: 47, lift: 0.225, run: true,
  bob: 0.034, low: -0.052, mid: 0.165, sway: 0.006, yaw: 11, list: 3, lean: 12, chest: 10, twist: 26, swing: 1.25,
};

export const GOING: readonly Entry[] = [
  { id: "side-left-1", name: { en: "Sideways, to the left", vi: "Đi ngang sang trái" }, order: 19000, is: { gait: LEFT }, from: OURS },
  { id: "side-right-1", name: { en: "Sideways, to the right", vi: "Đi ngang sang phải" }, order: 20000, is: { gait: RIGHT }, from: OURS },
  { id: "crouch-walk-1", name: { en: "Crouched walk", vi: "Đi khom" }, order: 21000, is: { gait: CROUCHED }, from: OURS },
  { id: "sneak-1", name: { en: "Sneaking", vi: "Đi rón rén" }, order: 22000, is: { gait: SNEAKS }, from: OURS },
  { id: "graceful-1", name: { en: "Graceful walk", vi: "Đi uyển chuyển" }, order: 23000, is: { gait: GRACEFUL }, from: OURS },
  { id: "dash-1", name: { en: "Sprint", vi: "Chạy hết tốc lực" }, order: 24000, is: { gait: SPRINT }, from: OURS },
];
