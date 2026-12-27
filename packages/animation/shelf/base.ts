// The first shelf of the Motion library: ways to stand and to go, which every character has by itself. A text is never
// changed once it is out, since effects, sounds and notes lie on its frames. A better one is a new entry that names the one
// it `follows`. base.json beside it holds the numbers of the gate for each of them.
// words: list
import type { Entry, Gait, Pose, Source } from "../text";

const OURS: Source = { author: "AAA Studio", source: "https://github.com/nguyenbinhanltv/aaa-studio", licence: "CC0-1.0" };

const STAND: Pose = {
  hips: [0, -0.012, 0],
  pelvis: [0, -5, 0],
  chest: [-1.5, 3, 0],
  head: [2, 3, 0],
  L: { from: "shoulder", at: [0.202, -0.95, 0.128], elbow: [0.55, -0.1, -0.85], wrist: { roll: -14, bend: [-7, 0] }, curl: 0.24 },
  R: { from: "shoulder", at: [-0.202, -0.95, 0.128], elbow: [-0.55, -0.1, -0.85], wrist: { roll: -14, bend: [-7, 0] }, curl: 0.24 },
  l: { toe: [0.105, 0.15], yaw: 13 },
  r: { toe: [-0.115, 0.06], yaw: -17 },
};
/** One hand on the hip, the weight on the left leg. */
const EASE: Pose = {
  hips: [0.05, -0.012, 0],
  pelvis: [0, -8, -5],
  chest: [-4, 10, 8],
  head: [2, 4, -4],
  L: { from: "hips", at: [0.2, 0.09, 0], elbow: [1, 0.05, -0.35], fingers: [-0.55, -0.35, 0.75], palm: [-0.85, -0.3, -0.45], curl: 0.2 },
  R: { from: "shoulder", at: [-0.26, -0.93, 0.14], elbow: [-0.6, 0, -0.8], wrist: { roll: -14, bend: [-7, 0] }, curl: 0.34 },
  l: { toe: [0.1, 0.1], yaw: 14 },
  r: { toe: [-0.17, 0.17], yaw: -22 },
};

const WALK: Gait = {
  frames: 64, speed: 1.12, stance: 0.62, front: 0.285, wide: 0.075, strike: -19, off: 58, lift: 0.03,
  bob: 0.017, low: -0.022, mid: 0.06, sway: 0.02, yaw: 6, list: 3.5, lean: 2, chest: 1, twist: 13, swing: 1,
};
const BACK: Gait = {
  frames: 68, speed: 0.86, stance: 0.64, front: 0.22, wide: 0.085, strike: -10, off: 46, lift: 0.025, back: true,
  bob: 0.014, low: -0.03, mid: 0.06, sway: 0.022, yaw: 5, list: 3, lean: 3, chest: 2, twist: 8, swing: 0.6,
};
const JOG: Gait = {
  frames: 44, speed: 2.05, stance: 0.4, front: 0.2, wide: 0.055, strike: -3, off: 50, lift: 0.12, run: true,
  bob: 0.03, low: -0.045, mid: 0.165, sway: 0.012, yaw: 7, list: 3, lean: 4, chest: 5, twist: 16, swing: 0.75,
};
const RUN: Gait = {
  frames: 40, speed: 2.9, stance: 0.33, front: 0.25, wide: 0.05, strike: -6, off: 56, lift: 0.22, run: true,
  bob: 0.036, low: -0.05, mid: 0.165, sway: 0.008, yaw: 9, list: 3, lean: 7, chest: 9, twist: 22, swing: 1,
};
const TIRED: Gait = {
  frames: 86, speed: 0.72, stance: 0.68, front: 0.24, wide: 0.1, strike: -7, off: 42, lift: 0.012, hang: true, nod: 16,
  bob: 0.02, low: -0.05, mid: 0.06, sway: 0.036, yaw: 4, list: 5, lean: 5, chest: 17, twist: 6, swing: 0.45,
};
const PROUD: Gait = {
  frames: 68, speed: 1.26, stance: 0.6, front: 0.31, wide: 0.1, strike: -22, off: 60, lift: 0.04, nod: -4,
  bob: 0.02, low: -0.024, mid: 0.06, sway: 0.028, yaw: 8, list: 3, lean: -1, chest: -7, twist: 19, swing: 1.35,
};

export const BASE: readonly Entry[] = [
  { id: "stand-1", name: { en: "Stand", vi: "Đứng yên" }, order: 1000, as: "stand", is: { pose: STAND, sway: 1 }, from: OURS },
  { id: "ease-1", name: { en: "At ease", vi: "Đứng thoải mái" }, order: 2000, is: { pose: EASE }, from: OURS },
  { id: "walk-1", name: { en: "Walk", vi: "Đi bộ" }, order: 3000, as: "walk", is: { gait: WALK }, from: OURS },
  { id: "back-1", name: { en: "Walk back", vi: "Đi lùi" }, order: 4000, is: { gait: BACK }, from: OURS },
  { id: "jog-1", name: { en: "Jog", vi: "Chạy chậm" }, order: 5000, is: { gait: JOG }, from: OURS },
  { id: "run-1", name: { en: "Run", vi: "Chạy" }, order: 6000, as: "run", is: { gait: RUN }, from: OURS },
  { id: "tired-1", name: { en: "Tired walk", vi: "Đi mệt mỏi" }, order: 7000, is: { gait: TIRED }, from: OURS },
  { id: "proud-1", name: { en: "Proud walk", vi: "Đi oai vệ" }, order: 8000, is: { gait: PROUD }, from: OURS },
];
