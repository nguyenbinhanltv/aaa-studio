// What the shelves of the library share: who wrote them, and the pose in which a character stands, where most of them begin.
import type { Pose, Source } from "../text";

export const OURS: Source = { author: "AAA Studio", source: "https://github.com/nguyenbinhanltv/aaa-studio", licence: "CC0-1.0" };

export const STAND: Pose = {
  hips: [0, -0.012, 0],
  pelvis: [0, -5, 0],
  chest: [-1.5, 3, 0],
  head: [2, 3, 0],
  L: { from: "shoulder", at: [0.202, -0.95, 0.128], elbow: [0.55, -0.1, -0.85], wrist: { roll: -14, bend: [-7, 0] }, curl: 0.24 },
  R: { from: "shoulder", at: [-0.202, -0.95, 0.128], elbow: [-0.55, -0.1, -0.85], wrist: { roll: -14, bend: [-7, 0] }, curl: 0.24 },
  l: { toe: [0.105, 0.15], yaw: 13 },
  r: { toe: [-0.115, 0.06], yaw: -17 },
};
