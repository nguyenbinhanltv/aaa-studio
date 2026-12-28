// More ways to stand, each a loop.
// words: list
import type { Arm, Entry, Key, Pose, V3 } from "../text";
import { OURS, STAND } from "./stand";

/** The eyes go first, the chest comes after them and the hips last; the weight goes over to the leg away from there. `late`: how far
 *  the hands, which only hang, stay behind the turn of the chest to the left. The one that comes behind the hip there gives it room. */
const looks = (t: number, head: V3, chest: V3, left: number, late = 0): Key => {
  const hangs = (arm: Arm, by: number, sg: number): Arm => ({ ...arm, at: [arm.at[0] + sg * 0.0024 * Math.max(0, sg * chest[1]), arm.at[1], arm.at[2] + sg * by] });
  return {
    t,
    pose: { ...STAND, hips: [left, STAND.hips[1] - 0.004, 0], pelvis: [0, -5 + chest[1] * 0.35, -110 * left], chest, head, L: hangs(STAND.L, late, 1), R: hangs(STAND.R, late, -1) },
  };
};
const ABOUT: Key[] = [
  looks(0, [2, 2, 0], [-1.5, 3, 0], 0, -0.01),
  looks(0.5, [0, 30, 1], [-1.5, 5, 0], -0.008, 0.01),
  looks(1.05, [-1, 42, 3], [0, 20, -2.5], -0.034, 0.055),
  // It leans a little to where it looks, and looks longer there than it took to turn.
  looks(1.65, [-5, 45, 2], [2.5, 25, -3.5], -0.044, -0.008),
  looks(2.2, [-3, 41, 1], [1.5, 24, -3], -0.042, 0.004),
  // On the way back something near catches the eye for a moment.
  looks(2.75, [12, 12, -2], [2, 15, -1], -0.018, -0.05),
  looks(3.2, [13, 6, -3], [2.5, 5, 0], 0.002, -0.02),
  looks(3.75, [1, -32, -1], [-1, -3, 0.5], 0.014, -0.02),
  looks(4.3, [-1, -43, -3], [0, -19, 2.5], 0.036, -0.055),
  looks(4.95, [-6, -42, -1], [2, -24, 3.5], 0.045, 0.008),
  looks(5.5, [-3, -37, 0], [1, -22, 3], 0.042, 0),
  looks(6.1, [2, -9, 1], [-1.5, -8, 1], 0.018, 0.05),
  looks(6.8, [2, 2, 0], [-1.5, 3, 0], 0, -0.01),
];

/** How far a hand is from its place. */
type Off = readonly [up: number, ahead: number];
/** On guard: a little aside, the knees soft, one open hand before the face and the other before the chest. `on`: how far the weight is over
 *  the front foot, `down`: how much deeper the knees give, `chest` and `eyes`: which way they look, `L` and `R`: where each hand is. */
const guards = (t: number, on: number, down: number, chest: number, eyes: V3, L: Off, R: Off): Key => ({
  t,
  pose: {
    hips: [0.35 * on, -0.085 - down, on],
    pelvis: [5 + 70 * on, -26 + 40 * on, 0],
    chest: [7 - 45 * on + 60 * down, 6 + chest, 0],
    head: [eyes[0] - 8 - 40 * down, 20 - chest - 40 * on + eyes[1], eyes[2]],
    L: { from: "chest", at: [0.25, 0.185 + L[0], 0.27 + L[1]], elbow: [0.45, -1, -0.1], fingers: [-0.12, 0.85, 0.45], palm: [-0.85, -0.05, 0.45], curl: 0.3 },
    R: { from: "chest", at: [0, 0.09 + R[0], 0.2 + R[1]], elbow: [-0.7, -0.9, -0.1], fingers: [0.3, 0.75, 0.55], palm: [0.75, -0.2, 0.5], curl: 0.36 },
    l: { toe: [0.12, 0.29], yaw: 2 },
    // The heel behind comes up as the weight goes forward.
    r: { toe: [-0.17, -0.14], yaw: -46, pitch: 17 + 130 * on, knee: [-0.45, 0, 0.9] },
  },
});
const GUARD: Key[] = [
  guards(0, 0, 0, 0, [0, 0, 0], [0, 0], [0, 0]),
  guards(0.6, 0.03, 0.02, 2, [0, 8, 0], [-0.012, 0.02], [0.01, -0.01]),
  guards(1.15, 0.046, 0.002, 8, [1, 29, 1], [0.01, 0.034], [0.024, 0]),
  guards(1.75, 0.034, 0.02, 8, [0, 32, 1], [0.022, 0.012], [0.006, 0.022]),
  guards(2.35, 0, 0, 1, [0, 2, 0], [0.004, -0.01], [-0.01, 0.03]),
  guards(2.9, -0.03, 0.018, -7, [1, -26, -1], [-0.014, -0.022], [0.004, 0.012]),
  guards(3.4, -0.04, 0.002, -9, [1, -31, -1], [-0.004, -0.02], [0.012, 0]),
  // Something moved: down into the knees at once, the hands up, and slowly out of it again.
  guards(3.72, -0.016, 0.056, -3, [3, -10, 0], [0.055, 0.03], [0.05, 0.02]),
  guards(4.2, 0.004, 0.03, 0, [1, 1, 0], [0.026, 0.02], [0.024, 0.012]),
  guards(4.8, 0, 0, 0, [0, 0, 0], [0, 0], [0, 0]),
];

/** Tired on its feet: the back round, the arms dead, the breath all through it. `air`: how full the lungs are, `lean`: which leg
 *  carries it, 1 the left one. */
const wearies = (t: number, air: number, lean: number, head: V3): Key => {
  const [tucked, bowed] = [-3 - air, 26 - 9 * air],
    // Both arms hang almost straight down, whatever the back does. The bone they go by turns with two thirds of the back.
    ahead = 0.96 * Math.sin(((tucked + 0.65 * bowed + 7) * Math.PI) / 180),
    aside = 0.22 + 0.02 * air,
    hangs = (sg: number): Arm => ({
      from: "shoulder", at: [sg * aside, -Math.sqrt(0.97 ** 2 - aside ** 2 - ahead ** 2), ahead], elbow: [sg * 0.28, -0.05, -0.95],
      wrist: { roll: 4 + 4 * air, bend: [-6 - 3 * air, 0] }, curl: 0.34, lift: [-6 + 9 * air, 8 - 7 * air],
    });
  return {
    t,
    pose: {
      hips: [0.066 * lean, -0.02 + 0.012 * air, -0.014],
      pelvis: [tucked, -5 * lean, -6.5 * lean],
      chest: [bowed, 5 * lean, 8.5 * lean],
      head,
      L: hangs(1),
      R: hangs(-1),
      l: { toe: [0.13, 0.08], yaw: 15 },
      r: { toe: [-0.13, 0.15], yaw: -21 },
    },
  };
};
const WEARY: Key[] = [
  wearies(0, -0.4, -0.75, [15, -4, 3]),
  wearies(0.6, 0.6, -0.85, [9, -5, 3]),
  wearies(1.75, -0.9, -0.7, [20, -3, 2]),
  wearies(3, 0.6, 0, [9, 2, 0]),
  wearies(4.15, -0.8, 0.75, [18, 6, -4]),
  // A deep one, the head up with it, and all of it falls together again.
  wearies(5.35, 1.6, 0.6, [-4, 4, -2]),
  wearies(6.15, -1, 0.05, [21, -2, 0]),
  wearies(7.2, -0.4, -0.75, [15, -4, 3]),
];

/** The right hand holds the left one behind the back. */
const BEHIND: Pick<Pose, "L" | "R"> = {
  L: { from: "hips", at: [0.055, 0.09, -0.032], elbow: [0.8, 0, -0.65], fingers: [-0.86, -0.5, 0], palm: [0.1, 0, -1], curl: 0.42, behind: "near" },
  R: { from: "otherHand", at: [-0.12, -0.03, 0.05], rest: "hand", elbow: [-0.8, 0, -0.65], fingers: [0.86, -0.5, 0], palm: [-0.1, 0, -1], curl: 0.5, behind: true },
};
/** Upright and in no hurry. `on`: the weight before or behind the middle, `over`: to which leg, `tips`: how far the heels are up. */
const waits = (t: number, on: number, over: number, chest: V3, head: V3, tips = 0): Key => ({
  t,
  pose: {
    hips: [over, -0.008 + 0.0022 * tips, 0.002 + on], pelvis: [-45 * on, chest[1] * 0.25, -90 * over], chest, head, ...BEHIND,
    l: { toe: [0.115, 0.13], yaw: 15, pitch: tips }, r: { toe: [-0.115, 0.11], yaw: -17, pitch: tips },
  },
});
const HANDS_BACK: Key[] = [
  waits(0, 0, 0.012, [-5, 0, -1], [3, 0, 0]),
  waits(0.85, 0.008, 0.004, [-5.5, 1, 0], [2, 10, 0]),
  waits(1.6, 0.008, -0.016, [-5, 7, 1], [0, 30, 2]),
  waits(2.8, -0.004, -0.028, [-5, 9, 2], [3, 32, 3]),
  waits(3.7, -0.016, -0.014, [-7, 1, 1], [6, 1, 0]),
  // Up on the toes for a moment, and slowly down.
  waits(4.4, 0.026, 0, [-6, -1, 0], [3, -5, 0], 13),
  waits(5.3, 0.004, 0.018, [-5, -5, -1], [2, -17, -1]),
  waits(6.2, -0.004, 0.026, [-5, -5, -2], [3, -18, -2]),
  waits(7.2, 0, 0.012, [-5, 0, -1], [3, 0, 0]),
];

export const STANDING: readonly Entry[] = [
  { id: "guard-1", name: { en: "On guard", vi: "Đứng cảnh giác" }, order: 15000, is: { keys: GUARD, loop: true }, from: OURS },
  { id: "weary-1", name: { en: "Standing tired", vi: "Đứng mệt mỏi" }, order: 16000, is: { keys: WEARY, loop: true }, from: OURS },
  { id: "hands-back-1", name: { en: "Standing, hands behind the back", vi: "Đứng chắp tay sau lưng" }, order: 17000, is: { keys: HANDS_BACK, loop: true }, from: OURS },
  { id: "look-about-1", name: { en: "Looking about", vi: "Nhìn quanh" }, order: 18000, is: { keys: ABOUT, loop: true }, from: OURS },
];
