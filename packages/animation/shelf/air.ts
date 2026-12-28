// Off the floor. A jump stays over its spot; a hop lands somewhere else, and **In place** takes that way out again.
// words: list
import type { Arm, Entry, Key, Pose, V3, Way } from "../text";
import { gone, OURS, STAND, STOOD } from "./stand";

/** Both arms alike, the left one as it is written. */
const both = (at: V3, elbow: V3, bend: number): { L: Arm; R: Arm } => {
  const arm = (sg: number): Arm => ({ from: "shoulder", at: [sg * at[0], at[1], at[2]], elbow: [sg * elbow[0], elbow[1], elbow[2]], wrist: { roll: -12, bend: [bend, 0] }, curl: 0.34 });
  return { L: arm(1), R: arm(-1) };
};
const heels = (pitch: number): Pick<Pose, "l" | "r"> => ({ l: { ...STAND.l, pitch }, r: { ...STAND.r, pitch } });
const { yaw: left } = STAND.l,
  { yaw: right } = STAND.r;

const JUMP: Key[] = [
  { t: 0, pose: STAND },
  { t: 0.32, pose: { ...STAND, hips: [0, -0.26, -0.07], pelvis: [24, -2, 0], chest: [18, 1, 0], head: [-26, 1, 0], ...both([0.3, -0.76, -0.44], [0.4, 0, -1], -10) } },
  { t: 0.45, pose: { ...STAND, hips: [0, -0.11, -0.01], pelvis: [12, 0, 0], chest: [5, 0, 0], head: [-13, 0, 0], ...heels(17), ...both([0.3, -0.92, 0.1], [0.5, 0, -1], -4) } },
  { t: 0.55, pose: { ...STAND, hips: [0, 0.07, 0.02], pelvis: [1, 0, 0], chest: [-8, 0, 0], head: [-4, 0, 0], ...heels(52), ...both([0.34, 0.05, 0.78], [0.8, -0.6, -0.2], 4) } },
  { t: 0.79, pose: { ...STAND, hips: [0, 0.36, 0.02], pelvis: [7, 0, 0], chest: [-2, 0, 0], head: [-3, 0, 0], ...both([0.56, 0.36, 0.48], [0.9, -0.5, -0.2], 8), l: { ankle: [0.095, 0.6, -0.06], yaw: left, pitch: 40, knee: [0.14, 0.1, 1] }, r: { ankle: [-0.095, 0.57, -0.19], yaw: right, pitch: 52, knee: [-0.14, 0.1, 1] } } },
  { t: 0.98, pose: { ...STAND, hips: [0, 0.2, 0.01], pelvis: [7, 0, 0], chest: [2, 0, 0], head: [4, 0, 0], ...both([0.66, 0.1, 0.36], [0.8, -0.3, -0.7], 6), l: { ankle: [0.085, 0.31, 0.03], yaw: left, pitch: 26 }, r: { ankle: [-0.085, 0.31, -0.06], yaw: right, pitch: 28 } } },
  { t: 1.07, pose: { ...STAND, hips: [0, 0, 0], pelvis: [8, 0, 0], chest: [4, 0, 0], head: [5, 0, 0], ...heels(18), ...both([0.66, -0.12, 0.34], [0.7, -0.2, -0.8], 4) } },
  { t: 1.24, pose: { ...STAND, hips: [0, -0.27, -0.06], pelvis: [23, 0, 0], chest: [18, 0, 0], head: [-20, 0, 0], ...both([0.42, -0.72, 0.4], [0.6, 0, -0.9], -4) } },
  { t: 1.5, pose: { ...STAND, hips: [0, -0.06, -0.01], pelvis: [6, -4, 0], chest: [4, 2, 0], head: [-3, 2, 0], ...both([0.25, -0.93, 0.18], [0.55, -0.1, -0.85], -6) } },
  { t: 1.85, pose: STAND },
];

/** Where a hop comes down. What follows it there is written as if it stood in the middle, and moved. */
const HOPS: Way = [0, 0.44];
const HOP: Key[] = [
  { t: 0, pose: STOOD },
  { t: 0.28, pose: { ...STAND, hips: [0, -0.19, -0.035], pelvis: [21, -3, 0], chest: [14, 2, 0], head: [-20, 1, 0], ...both([0.3, -0.8, -0.38], [0.45, 0, -1], -8) } },
  { t: 0.4, pose: { ...STAND, hips: [0, -0.09, 0.05], pelvis: [17, -1, 0], chest: [6, 0, 0], head: [-14, 0, 0], ...heels(18), ...both([0.3, -0.92, 0.12], [0.5, 0, -1], -4) } },
  { t: 0.49, pose: { ...STAND, hips: [0, 0.03, 0.13], pelvis: [9, 0, 0], chest: [-4, 0, 0], head: [-5, 0, 0], ...heels(48), ...both([0.36, -0.42, 0.76], [0.75, -0.6, -0.4], 2) } },
  { t: 0.64, pose: { ...STAND, hips: [0, 0.12, 0.26], pelvis: [6, 0, 0], chest: [2, 0, 0], head: [0, 0, 0], ...both([0.5, -0.3, 0.66], [0.8, -0.5, -0.4], 5), l: { ankle: [0.098, 0.25, 0.21], yaw: left, pitch: 26, knee: [0.14, 0.1, 1] }, r: { ankle: [-0.102, 0.25, 0.12], yaw: right, pitch: 32, knee: [-0.14, 0.1, 1] } } },
  { t: 0.79, pose: gone({ ...STAND, hips: [0, -0.03, -0.045], pelvis: [9, 0, 0], chest: [6, 0, 0], head: [2, 0, 0], ...heels(12), ...both([0.5, -0.5, 0.5], [0.7, -0.3, -0.7], 3) }, HOPS) },
  { t: 0.96, pose: gone({ ...STAND, hips: [0, -0.17, -0.035], pelvis: [20, 0, 0], chest: [14, 0, 0], head: [-15, 0, 0], ...both([0.36, -0.82, 0.34], [0.6, 0, -0.9], -4) }, HOPS) },
  { t: 1.24, pose: gone({ ...STAND, hips: [0, -0.045, -0.005], pelvis: [6, -4, 0], chest: [3, 2, 0], head: [-3, 2, 0], ...both([0.24, -0.93, 0.15], [0.55, -0.1, -0.85], -6) }, HOPS) },
  { t: 1.6, pose: gone(STOOD, HOPS) },
];

export const AIR: readonly Entry[] = [
  { id: "jump-1", name: { en: "Jump", vi: "Nhảy" }, order: 9000, as: "jump", is: { keys: JUMP }, from: OURS },
  { id: "hop-1", name: { en: "Hop", vi: "Nhảy tới" }, order: 29000, is: { keys: HOP, goes: HOPS }, from: OURS },
];
