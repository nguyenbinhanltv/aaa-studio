// Down on the floor and up again. What one ends with the next begins with, and the feet stay where they stand.
// words: list
import { breathing } from "../breath";
import type { Arm, Entry, Key, Leg, Pose, V3 } from "../text";
import { OURS, STAND, STOOD } from "./stand";

/** Sitting on the right hip, the knees together to the right and both feet to the left. */
const SEAT: Pose = {
  hips: [-0.21, -0.735, -0.205], pelvis: [-2, -42, 10], chest: [0, 30, -9], head: [4, 10, -2], down: true,
  L: { from: "leftKnee", at: [0.07, 0.1, -0.19], rest: "leg", elbow: [0.9, 0, -0.5], fingers: [-0.75, -0.1, 0.6], palm: [0, -1, -0.1], curl: 0.2 },
  R: { from: "rightKnee", at: [0.05, 0.1, -0.12], rest: "leg", elbow: [-0.9, 0, -0.5], fingers: [0.35, -0.1, 0.9], palm: [0, -1, -0.1], curl: 0.2 },
  l: { ankle: [0.11, 0.05, 0.07], lies: true, yaw: 85, pitch: 0, tip: -65, knee: [-0.67, 0.05, 0.75] },
  r: { ankle: [-0.067, 0.05, -0.055], lies: true, yaw: 100, pitch: 0, tip: 65, knee: [-0.67, 0, 0.75] },
};
const SEATED = breathing({ pose: SEAT })(0);
/** The right hand on the floor beside the hip, where it carries the body. */
const PROP: Arm = { from: "floor", at: [-0.57, 0.05, -0.25], rest: "floor", elbow: [-0.7, 0.1, -0.7], fingers: [-0.95, -0.1, 0.05], palm: [0, -1, 0], curl: 0.15 };
/** The same hand on its way there or back. */
const reaching = (...at: V3): Arm => ({ ...PROP, at, rest: undefined });
/** The left hand stays on its thigh. */
const thigh = (z = -0.1, x = 0.03): Arm => ({ ...SEAT.L, at: [x, 0.1, z], fingers: [-0.4, -0.3, 0.8] });
const hangs = (at: V3, roll: number, bend: number, curl: number): Arm => ({ from: "shoulder", at, elbow: [at[0] < 0 ? -0.7 : 0.7, 0, -0.75], wrist: { roll, bend: [bend, 0] }, curl });
/** Both feet where they stand, the heels up and the knees to the right, each by so much. */
const feet = (left: number, right: number, l: number, r = l): Pick<Pose, "l" | "r"> => ({ l: { ...STAND.l, pitch: left, knee: [l, 0, 0.9] }, r: { ...STAND.r, pitch: right, knee: [r, 0, 0.9] } });
/** Between squatting and sitting: the left foot stands and the right one rolls over its edge. */
const ROLLS: { l: Leg; r: Leg } = { l: { ...STAND.l, pitch: 41, knee: [-0.62, 0, 0.8] }, r: { ankle: [-0.085, 0.085, -0.06], yaw: 62, pitch: 12, tip: 44, knee: SEAT.r.knee } };

const SITS: Key[] = [
  { t: 0, pose: STOOD },
  { t: 0.35, pose: { ...STAND, hips: [-0.01, -0.07, -0.05], pelvis: [13, -14, 0], chest: [7, -6, 2], head: [10, -16, 0], ...feet(0, 0, -0.09), L: hangs([0.12, -0.84, 0.36], -10, 4, 0.24), R: hangs([-0.36, -0.86, 0.02], -14, 10, 0.2) } },
  { t: 0.75, pose: { ...STAND, hips: [-0.04, -0.32, -0.11], pelvis: [30, -26, 4], chest: [16, -10, 7], head: [2, -20, 0], ...feet(14, 18, -0.38, -0.25), L: thigh(), R: hangs([-0.4, -0.86, 0], -14, 40, 0.12) } },
  { t: 1, pose: { ...STAND, hips: [-0.08, -0.46, -0.13], pelvis: [33, -34, 10], chest: [22, -14, 16], head: [-4, -14, -8], ...feet(28, 32, -0.56, -0.44), L: thigh(), R: reaching(-0.5, 0.24, -0.12) } },
  // The hand is on the floor before a foot leaves it.
  { t: 1.3, pose: { ...STAND, hips: [-0.145, -0.65, -0.165], pelvis: [36, -37, 21], chest: [30, -10, 27], head: [-14, -10, -18], ...feet(40, 44, -0.44, -0.53), L: thigh(), R: PROP } },
  { t: 1.5, pose: { ...STAND, hips: [-0.16, -0.672, -0.175], pelvis: [27, -39, 19], chest: [29, -10, 27], head: [-16, -8, -22], ...ROLLS, L: thigh(), R: PROP } },
  { t: 1.68, pose: { ...SEAT, pelvis: [13, -42, 16], chest: [21, 2, 23], head: [-10, 2, -21], L: thigh(-0.13, 0.03), R: PROP } },
  { t: 2.1, pose: { ...SEAT, pelvis: [3, -42, 12], chest: [9, 20, 3], head: [0, 8, -8], R: { ...SEAT.R, at: [-0.05, 0.19, -0.12], rest: undefined, elbow: [-0.7, -0.4, -0.6], curl: 0.3 } } },
  // It lies in the lap before the head has come up.
  { t: 2.5, pose: { ...SEATED, pelvis: [-1, -42, 10], chest: [1, 29, -8], head: [7, 9, -3] } },
  { t: 2.8, pose: SEATED },
];
const RISES: Key[] = [
  { t: 0, pose: SEATED },
  { t: 0.2, pose: { ...SEATED, chest: [1, 29, -8], head: [5, 6, -3] } },
  // The eyes go to where the hand goes, and the trunk goes over it.
  { t: 0.55, pose: { ...SEAT, pelvis: [10, -42, 16], chest: [20, 4, 22], head: [0, -10, -20], L: thigh(-0.17, 0.05), R: PROP } },
  { t: 0.84, pose: { ...SEAT, pelvis: [20, -42, 18], chest: [29, -4, 26], head: [-8, -8, -22], L: thigh(), R: PROP } },
  { t: 1.06, pose: { ...STAND, hips: [-0.165, -0.67, -0.175], pelvis: [32, -39, 19], chest: [30, -10, 26], head: [-14, -8, -20], ...ROLLS, L: thigh(), R: PROP } },
  // Both feet are under the body before the hand lets go.
  { t: 1.35, pose: { ...STAND, hips: [-0.145, -0.65, -0.155], pelvis: [38, -36, 21], chest: [30, -10, 26], head: [-22, -8, -18], ...feet(40, 44, -0.44, -0.53), L: thigh(), R: PROP } },
  { t: 1.6, pose: { ...STAND, hips: [-0.08, -0.46, -0.11], pelvis: [42, -28, 9], chest: [22, -10, 13], head: [-16, -6, -8], ...feet(26, 32, -0.46, -0.4), L: thigh(), R: reaching(-0.44, 0.26, -0.06) } },
  { t: 1.9, pose: { ...STAND, hips: [-0.04, -0.27, -0.09], pelvis: [36, -18, 4], chest: [14, -6, 5], head: [-14, -4, -2], ...feet(10, 14, -0.23), L: thigh(), R: hangs([-0.32, -0.88, 0.12], -12, 20, 0.2) } },
  { t: 2.3, pose: { ...STAND, hips: [0, -0.06, -0.02], pelvis: [12, -6, 0], chest: [6, -2, 0], head: [-3, 0, 0], ...feet(0, 0, 0, -0.09), L: hangs([0.16, -0.88, 0.22], -12, 6, 0.24), R: hangs([-0.24, -0.92, 0.12], -12, 6, 0.2) } },
  { t: 2.85, pose: STOOD },
];

export const GROUND: readonly Entry[] = [
  { id: "floor-down-1", name: { en: "Sit down on the floor", vi: "Ngồi xuống sàn" }, order: 32000, is: { keys: SITS }, from: OURS },
  { id: "floor-seat-1", name: { en: "Seated on the floor", vi: "Ngồi trên sàn" }, order: 33000, is: { pose: SEAT }, from: OURS },
  { id: "floor-up-1", name: { en: "Get up from the floor", vi: "Đứng dậy từ sàn" }, order: 34000, is: { keys: RISES }, from: OURS },
];
