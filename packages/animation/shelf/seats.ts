// Down on a seat and up again, with the feet where they stand. The three fit together: one ends as the next one begins.
// words: list
import type { Arm, Entry, Key, Pose } from "../text";
import { OURS, STAND } from "./stand";

/** Both palms on the thighs, so far before the hips from the knee. */
const lap = (z: number): Pick<Pose, "L" | "R"> => ({
  L: { from: "leftKnee", at: [0.01, 0.1, z], rest: "leg", elbow: [0.8, -0.3, -0.5], fingers: [-0.3, -0.12, 1], palm: [0, -1, -0.12], curl: 0.2 },
  R: { from: "rightKnee", at: [-0.01, 0.1, z], rest: "leg", elbow: [-0.8, -0.3, -0.5], fingers: [0.3, -0.12, 1], palm: [0, -1, -0.12], curl: 0.2 },
});
/** Free, a little before the body. */
const loose = (at: number, out = 0.22): Pick<Pose, "L" | "R"> => {
  const arm = (sg: number): Arm => ({ from: "shoulder", at: [sg * out, -0.86, at], elbow: [sg * 0.6, -0.1, -0.8], wrist: { roll: -10, bend: [-4, 0] }, curl: 0.28 });
  return { L: arm(1), R: arm(-1) };
};
/** The knees stay together. */
const knees: Pick<Pose, "l" | "r"> = { l: { ...STAND.l, knee: [0, 0.3, 1] }, r: { ...STAND.r, knee: [0, 0.3, 1] } };
const SAT: Pose = { hips: [0, -0.4, -0.42], pelvis: [-3, 0, 0], chest: [5, 0, 0], head: [0, 0, 0], ...lap(-0.17), ...knees, sits: true };

const DOWN: Key[] = [
  { t: 0, pose: STAND },
  { t: 0.3, pose: { ...STAND, hips: [0, -0.07, -0.1], pelvis: [16, -3, 0], chest: [9, 2, 0], head: [-6, 3, 0], ...loose(0.32), ...knees } },
  { t: 0.7, pose: { ...SAT, hips: [0, -0.29, -0.36], pelvis: [32, 0, 0], chest: [15, 0, 0], head: [-24, 0, 0], ...lap(-0.11), sits: undefined } },
  { t: 0.98, pose: { ...SAT, pelvis: [19, 0, 0], chest: [12, 0, 0], head: [-14, 0, 0], ...lap(-0.14) } },
  { t: 1.5, pose: SAT },
];
const UP: Key[] = [
  { t: 0, pose: SAT },
  { t: 0.4, pose: { ...SAT, hips: [0, -0.4, -0.4], pelvis: [25, 0, 0], chest: [18, 0, 0], head: [-21, 0, 0], ...lap(-0.12) } },
  { t: 0.68, pose: { ...SAT, hips: [0, -0.28, -0.23], pelvis: [33, 0, 0], chest: [15, 0, 0], head: [-25, 0, 0], ...lap(-0.1), sits: undefined } },
  { t: 1.05, pose: { ...STAND, hips: [0, -0.08, -0.04], pelvis: [13, -2, 0], chest: [6, 1, 0], head: [-7, 1, 0], ...loose(0.26), ...knees } },
  { t: 1.5, pose: STAND },
];

export const SEATS: readonly Entry[] = [
  { id: "sit-down-1", name: { en: "Sit down", vi: "Ngồi xuống" }, order: 10000, is: { keys: DOWN }, from: OURS },
  { id: "seated-1", name: { en: "Seated", vi: "Ngồi" }, order: 11000, is: { pose: SAT }, from: OURS },
  { id: "stand-up-1", name: { en: "Stand up", vi: "Đứng dậy" }, order: 12000, is: { keys: UP }, from: OURS },
];
