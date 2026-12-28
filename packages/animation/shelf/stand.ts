// What the shelves of the library share: who wrote them, how a character stands, where most of them begin, and how it walks.
import { breathing } from "../breath";
import type { Gait, Leg, Pose, Source, Way } from "../text";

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
/** The same as the loop of standing has it in its first frame. What begins and ends in it joins that loop without a jump. */
export const STOOD: Pose = breathing({ pose: STAND, sway: 1 })(0);
/** A pose that all of it has gone to: so far to its left and ahead. */
export function gone(pose: Pose, [left, ahead]: Way): Pose {
  const leg = ({ toe, ankle, ...is }: Leg): Leg => ({ ...is, ...(toe && { toe: [toe[0] + left, toe[1] + ahead] }), ...(ankle && { ankle: [ankle[0] + left, ankle[1], ankle[2] + ahead] }) }),
    [x, y, z] = pose.hips;
  return { ...pose, hips: [x + left, y, z + ahead], l: leg(pose.l), r: leg(pose.r) };
}

export const WALK: Gait = {
  frames: 64, speed: 1.12, stance: 0.62, front: 0.285, wide: 0.075, strike: -19, off: 58, lift: 0.03,
  bob: 0.017, low: -0.022, mid: 0.06, sway: 0.02, yaw: 6, list: 3.5, lean: 2, chest: 1, twist: 13, swing: 1,
};
