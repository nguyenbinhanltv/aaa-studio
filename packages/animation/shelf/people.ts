// Among people.
// words: list
import type { Arm, Entry, Key, Pose } from "../text";
import { OURS, STAND } from "./stand";

/** The right hand beside the head; `out`: how far the forearm has swung to the outside, 0 to 1. */
const up = (out: number): Arm => ({ from: "shoulder", at: [-0.33 - 0.17 * out, 0.5 - 0.05 * out, 0.32], elbow: [-0.8, -0.7, 0], fingers: [0.14 - 0.56 * out, 1, 0.05], palm: [0.05, 0, 1], curl: 0.07 });
const HAIL: Pose = { ...STAND, hips: [0.02, -0.014, 0], pelvis: [0, -3, -2], chest: [-2, 5, 4], head: [0, 1, -7] };

const WAVE: Key[] = [
  { t: 0, pose: STAND },
  { t: 0.45, pose: { ...HAIL, R: up(0.2) } },
  { t: 0.66, pose: { ...HAIL, R: up(1) } },
  { t: 0.9, pose: { ...HAIL, R: up(0) } },
  { t: 1.14, pose: { ...HAIL, R: up(1) } },
  { t: 1.38, pose: { ...HAIL, R: up(0) } },
  { t: 1.6, pose: { ...HAIL, R: up(0.5) } },
  { t: 2.15, pose: STAND },
];

/** Both hands on the front of the thighs, so far over the knees. */
const front = (y: number): Pick<Pose, "L" | "R"> => {
  const arm = (sg: number): Arm => ({ from: sg > 0 ? "leftKnee" : "rightKnee", at: [sg * 0.012, y, 0.09], rest: "leg", elbow: [sg * 0.7, 0, -0.7], fingers: [-sg * 0.22, -1, 0.05], palm: [0, 0, -1], curl: 0.14 });
  return { L: arm(1), R: arm(-1) };
};
const BOW: Key[] = [
  { t: 0, pose: STAND },
  { t: 0.42, pose: { ...STAND, hips: [0, -0.012, -0.015], pelvis: [3, -2, 0], chest: [2, 1, 0], head: [5, 0, 0], ...front(0.32) } },
  { t: 0.95, pose: { ...STAND, hips: [0, -0.014, -0.11], pelvis: [30, 0, 0], chest: [12, 0, 0], head: [9, 0, 0], ...front(0.24) } },
  { t: 1.4, pose: { ...STAND, hips: [0, -0.014, -0.115], pelvis: [31, 0, 0], chest: [13, 0, 0], head: [10, 0, 0], ...front(0.24) } },
  { t: 2, pose: { ...STAND, hips: [0, -0.012, -0.01], pelvis: [3, -2, 0], chest: [1, 1, 0], head: [3, 0, 0], ...front(0.32) } },
  { t: 2.45, pose: STAND },
];

export const PEOPLE: readonly Entry[] = [
  { id: "wave-1", name: { en: "Wave", vi: "Vẫy tay" }, order: 13000, is: { keys: WAVE }, from: OURS },
  { id: "bow-1", name: { en: "Bow", vi: "Cúi chào" }, order: 14000, is: { keys: BOW }, from: OURS },
];
