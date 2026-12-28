// More ways to stand, each a loop.
// words: list
import type { Entry, Key, V3 } from "../text";
import { OURS, STAND } from "./stand";

/** The eyes go first, the chest comes after them and the hips hardly at all; the weight goes over to the side away from there. */
const looks = (t: number, head: V3, chest: V3, left: number): Key => ({
  t,
  pose: { ...STAND, hips: [left, STAND.hips[1] - 0.004, 0], pelvis: [0, -5 + chest[1] * 0.2, -90 * left], chest, head },
});
const ABOUT: Key[] = [
  looks(0, [2, 2, 0], [-1.5, 3, 0], 0),
  looks(0.55, [0, 31, 1], [-1.5, 5, 0], -0.006),
  looks(1.05, [-1, 43, 2], [-1, 15, -1.5], -0.026),
  looks(1.75, [-3, 47, 1], [-1.5, 17, -2], -0.03),
  // On the way back something near catches the eye for a moment.
  looks(2.45, [9, 16, -1], [0, 11, -1], -0.014),
  looks(2.95, [10, 9, -1], [0.5, 5, 0], 0.002),
  looks(3.55, [1, -34, -1], [-1, -3, 0.5], 0.014),
  looks(4.1, [-1, -44, -2], [-1, -14, 1.5], 0.028),
  looks(4.85, [-4, -41, 0], [-1.5, -15, 2], 0.031),
  looks(5.6, [1, -14, 0], [-1.5, -5, 1], 0.014),
  looks(6.2, [2, 2, 0], [-1.5, 3, 0], 0),
];

export const STANDING: readonly Entry[] = [
  { id: "look-about-1", name: { en: "Looking about", vi: "Nhìn quanh" }, order: 18000, is: { keys: ABOUT, loop: true }, from: OURS },
];
