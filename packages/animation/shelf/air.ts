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

/** One arm alone: in the air and in a dodge the two are not alike. */
const arm = (at: V3, elbow: V3, bend = 2): Arm => ({ from: "shoulder", at, elbow, wrist: { roll: -11, bend: [bend, 0] }, curl: 0.34 });

/** Where a hop comes down. What follows it there is written as if it stood in the middle, and moved. */
const HOPS: Way = [0, 0.5];
/** The arms swing past the body, the left one a little higher; the knees come up and the feet reach ahead. The left foot lands first,
 *  each on its ball, and the heels go down as the knees give. */
const HOP: Key[] = [
  { t: 0, pose: STOOD },
  { t: 0.34, pose: { ...STAND, hips: [0.004, -0.2, -0.012], pelvis: [26, -4, 0], chest: [15, 3, 0], head: [-24, 1, 0], L: arm([0.25, -0.78, -0.46], [0.4, 0, -1], -8), R: arm([-0.25, -0.83, -0.38], [-0.4, 0, -1], -8) } },
  { t: 0.48, pose: { ...STAND, hips: [0, -0.09, 0.075], pelvis: [22, -1, 0], chest: [8, 0, 0], head: [-19, 0, 0], ...heels(20), L: arm([0.24, -0.92, 0.2], [0.45, -0.2, -1], -2), R: arm([-0.24, -0.94, 0.12], [-0.45, -0.2, -1], -2) } },
  { t: 0.57, pose: { ...STAND, hips: [0, 0.02, 0.165], pelvis: [13, 2, 0], chest: [-4, -2, 0], head: [-8, 0, 0], ...heels(50), L: arm([0.27, -0.42, 0.8], [0.5, -0.75, -0.45], 4), R: arm([-0.27, -0.54, 0.74], [-0.5, -0.75, -0.45], 4) } },
  { t: 0.71, pose: { ...STAND, hips: [0, 0.12, 0.3], pelvis: [9, 0, -1], chest: [7, -5, 2], head: [-2, 4, -1], L: arm([0.31, -0.2, 0.78], [0.55, -0.75, -0.35], 9), R: arm([-0.3, -0.4, 0.7], [-0.55, -0.75, -0.4], 7), l: { ankle: [0.098, 0.3, 0.33], yaw: left, pitch: 20, knee: [0.1, 0.1, 1] }, r: { ankle: [-0.102, 0.31, 0.2], yaw: right, pitch: 32, knee: [-0.1, 0.1, 1] } } },
  { t: 0.85, pose: gone({ ...STAND, hips: [0.004, -0.015, -0.075], pelvis: [12, -2, -1], chest: [9, -3, 1], head: [-2, 3, -1], l: { ...STAND.l, pitch: 14 }, r: { ankle: [-0.096, 0.145, -0.045], yaw: right, pitch: 16 }, L: arm([0.33, -0.42, 0.64], [0.55, -0.6, -0.6], 6), R: arm([-0.32, -0.56, 0.56], [-0.55, -0.6, -0.6], 5) }, HOPS) },
  { t: 0.89, pose: gone({ ...STAND, hips: [0.004, -0.065, -0.055], pelvis: [15, -2, -1], chest: [11, -2, 1], head: [-6, 2, -1], l: { ...STAND.l, pitch: 7 }, r: { ...STAND.r, pitch: 11 }, L: arm([0.32, -0.58, 0.54], [0.55, -0.4, -0.75], 4), R: arm([-0.31, -0.68, 0.47], [-0.55, -0.4, -0.75], 4) }, HOPS) },
  { t: 1.05, pose: gone({ ...STAND, hips: [0.006, -0.172, -0.015], pelvis: [23, -3, 0], chest: [13, 1, 0], head: [-17, 1, 0], L: arm([0.27, -0.94, 0.12], [0.55, 0, -0.95], -6), R: arm([-0.27, -0.95, 0.06], [-0.55, 0, -0.95], -6) }, HOPS) },
  { t: 1.37, pose: gone({ ...STAND, hips: [0.002, -0.042, 0.006], pelvis: [5, -5, 0], chest: [2, 3, 0], head: [-2, 2, 0], L: arm([0.215, -0.94, 0.19], [0.55, -0.1, -0.85], -4), R: arm([-0.215, -0.945, 0.17], [-0.55, -0.1, -0.85], -4) }, HOPS) },
  { t: 1.75, pose: gone(STOOD, HOPS) },
];

/** Back, with the eyes on what is in front and the arms ahead against the way it goes. It lands with the feet behind it, so that they can
 *  stop it, the right one first. */
const BACKS: Way = [0, -0.42];
const BACK: Key[] = [
  { t: 0, pose: STOOD },
  { t: 0.3, pose: { ...STAND, hips: [0, -0.16, -0.03], pelvis: [21, -4, 0], chest: [12, 3, 0], head: [-24, 2, 0], L: arm([0.25, -0.88, -0.2], [0.45, 0, -1], -6), R: arm([-0.25, -0.85, -0.28], [-0.45, 0, -1], -6) } },
  { t: 0.41, pose: { ...STAND, hips: [0, -0.08, -0.075], pelvis: [15, -3, 0], chest: [9, 2, 0], head: [-17, 1, 0], ...heels(10), L: arm([0.25, -0.9, 0.2], [0.5, -0.2, -1], -2), R: arm([-0.25, -0.88, 0.26], [-0.5, -0.2, -1], -2) } },
  { t: 0.5, pose: { ...STAND, hips: [0, -0.02, -0.125], pelvis: [10, -2, 0], chest: [9, 1, 0], head: [-13, 1, 0], ...heels(36), L: arm([0.29, -0.62, 0.6], [0.5, -0.7, -0.6], 4), R: arm([-0.29, -0.5, 0.68], [-0.5, -0.7, -0.6], 4) } },
  { t: 0.65, pose: { ...STAND, hips: [0, 0.1, -0.25], pelvis: [15, -5, 1], chest: [12, 7, -1], head: [-21, 0, -1], L: arm([0.33, -0.46, 0.62], [0.55, -0.7, -0.5], 6), R: arm([-0.32, -0.26, 0.74], [-0.55, -0.7, -0.45], 9), l: { ankle: [0.1, 0.25, -0.15], yaw: left, pitch: 26, knee: [0.1, 0.1, 1] }, r: { ankle: [-0.104, 0.24, -0.27], yaw: right, pitch: 34, knee: [-0.1, 0.1, 1] } } },
  { t: 0.79, pose: gone({ ...STAND, hips: [-0.004, -0.025, 0.07], pelvis: [17, -4, 1], chest: [13, 6, -1], head: [-24, 0, -1], l: { ankle: [0.088, 0.16, 0.05], yaw: left, pitch: 22 }, r: { ...STAND.r, pitch: 26 }, L: arm([0.33, -0.54, 0.58], [0.55, -0.6, -0.6], 4), R: arm([-0.33, -0.38, 0.66], [-0.55, -0.6, -0.55], 6) }, BACKS) },
  { t: 0.83, pose: gone({ ...STAND, hips: [-0.004, -0.06, 0.05], pelvis: [19, -4, 1], chest: [14, 5, 0], head: [-26, 0, -1], l: { ...STAND.l, pitch: 17 }, r: { ...STAND.r, pitch: 19 }, L: arm([0.32, -0.62, 0.54], [0.55, -0.5, -0.7], 2), R: arm([-0.32, -0.5, 0.6], [-0.55, -0.5, -0.65], 4) }, BACKS) },
  { t: 0.98, pose: gone({ ...STAND, hips: [-0.004, -0.17, -0.012], pelvis: [25, -3, 0], chest: [15, 2, 0], head: [-30, 1, 0], L: arm([0.3, -0.84, 0.36], [0.55, -0.2, -0.9], -2), R: arm([-0.3, -0.78, 0.44], [-0.55, -0.2, -0.9], 0) }, BACKS) },
  { t: 1.28, pose: gone({ ...STAND, hips: [0, -0.045, -0.014], pelvis: [5, -5, 0], chest: [2, 3, 0], head: [-4, 2, 0], L: arm([0.215, -0.945, 0.12], [0.55, -0.1, -0.85], -6), R: arm([-0.215, -0.94, 0.1], [-0.55, -0.1, -0.85], -6) }, BACKS) },
  { t: 1.64, pose: gone(STOOD, BACKS) },
];

/** To the left: the right leg pushes, the left one reaches, and for a moment neither stands. The weight goes on over the left foot, which
 *  stops it, and the right arm comes after; then both swing back. */
const ASIDE: Way = [0.5, 0];
const DODGE: Key[] = [
  { t: 0, pose: STOOD },
  { t: 0.23, pose: { ...STAND, hips: [-0.045, -0.1, -0.01], pelvis: [12, -4, 3], chest: [9, 2, -10], head: [-16, 2, 5], L: arm([0.34, -0.81, 0.31], [0.7, -0.1, -0.9]), R: arm([-0.29, -0.86, 0.22], [-0.6, 0, -0.9]) } },
  { t: 0.33, pose: { ...STAND, hips: [0.035, -0.1, 0], pelvis: [12, -4, -5], chest: [8, 2, -9], head: [-14, 2, 9], l: { ankle: [0.2, 0.13, 0.06], yaw: left, pitch: 12 }, r: { ...STAND.r, pitch: 8 }, L: arm([0.38, -0.66, 0.46], [0.7, -0.4, -0.7]), R: arm([-0.4, -0.78, 0.2], [-0.7, 0, -0.8]) } },
  { t: 0.42, pose: { ...STAND, hips: [0.165, -0.06, 0], pelvis: [10, -3, -10], chest: [7, 1, -7], head: [-12, 1, 11], l: { ankle: [0.45, 0.13, 0.055], yaw: left, pitch: 0 }, r: { ...STAND.r, pitch: 40 }, L: arm([0.42, -0.56, 0.5], [0.7, -0.5, -0.6]), R: arm([-0.55, -0.62, 0.18], [-0.8, -0.2, -0.6]) } },
  { t: 0.49, pose: { ...STAND, hips: [0.285, -0.05, 0], pelvis: [10, -2, -8], chest: [8, 1, -7], head: [-12, 1, 10], l: { ankle: [0.58, 0.105, 0.05], yaw: left, pitch: -4 }, r: { ankle: [-0.01, 0.17, -0.09], yaw: right, pitch: 40 }, L: arm([0.46, -0.58, 0.44], [0.75, -0.4, -0.7]), R: arm([-0.6, -0.52, 0.2], [-0.8, -0.3, -0.6]) } },
  { t: 0.55, pose: { ...gone(STAND, ASIDE), hips: [0.39, -0.075, 0], pelvis: [12, -2, -4], chest: [9, 2, -8], head: [-14, 1, 8], r: { ankle: [0.14, 0.16, -0.08], yaw: right, pitch: 32 }, L: arm([0.48, -0.64, 0.36], [0.75, -0.3, -0.8]), R: arm([-0.54, -0.55, 0.32], [-0.8, -0.4, -0.5]) } },
  { t: 0.71, pose: gone({ ...STAND, hips: [0.052, -0.165, -0.012], pelvis: [19, -1, 1], chest: [12, 8, -9], head: [-23, -2, 7], r: { ...STAND.r, pitch: 15 }, L: arm([0.52, -0.66, 0.2], [0.7, -0.1, -0.9]), R: arm([-0.2, -0.66, 0.54], [-0.6, -0.55, -0.6], 4) }, ASIDE) },
  { t: 0.95, pose: gone({ ...STAND, hips: [0.012, -0.085, -0.006], pelvis: [10, -5, 0.5], chest: [5, 1, 3], head: [-10, 3, -3], r: { ...STAND.r, pitch: 2 }, L: arm([0.23, -0.92, 0.26], [0.6, -0.1, -0.9], -2), R: arm([-0.31, -0.9, 0.15], [-0.6, -0.1, -0.9], -4) }, ASIDE) },
  { t: 1.16, pose: gone({ ...STAND, hips: [-0.008, -0.026, 0], pelvis: [2, -5, 0.4], chest: [0, 3, 0.5], head: [0, 3, 0], L: arm([0.205, -0.95, 0.11], [0.55, -0.1, -0.85], -7), R: arm([-0.21, -0.945, 0.16], [-0.55, -0.1, -0.85], -5) }, ASIDE) },
  { t: 1.45, pose: gone(STOOD, ASIDE) },
];

export const AIR: readonly Entry[] = [
  { id: "jump-1", name: { en: "Jump", vi: "Nhảy" }, order: 9000, as: "jump", is: { keys: JUMP }, from: OURS },
  { id: "hop-1", name: { en: "Hop", vi: "Nhảy tới" }, order: 29000, is: { keys: HOP, goes: HOPS }, from: OURS },
  { id: "hop-back-1", name: { en: "Hop back", vi: "Nhảy lùi" }, order: 30000, is: { keys: BACK, goes: BACKS }, from: OURS },
  { id: "sidestep-1", name: { en: "Side step", vi: "Né sang bên" }, order: 31000, is: { keys: DODGE, goes: ASIDE }, from: OURS },
];
