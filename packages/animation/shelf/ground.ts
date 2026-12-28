// Down on the floor and up again. What one ends with the next begins with, and the feet stay where they stand.
// words: list
import { breathOver } from "../breath";
import { FPS, type Arm, type Entry, type Key, type Leg, type Pose, type V3 } from "../text";
import { OURS, STAND, STOOD } from "./stand";

const plus = (is: V3 = [0, 0, 0], more: V3): V3 => [is[0] + more[0], is[1] + more[1], is[2] + more[2]];
/** A pose as a loop by its keys has it in its first frame, with the breath in it. `long`: its seconds. */
function begun(pose: Pose, long: number): Pose {
  const { chest, head } = breathOver(long * FPS)(0);
  return { ...pose, chest: plus(pose.chest, chest), head: plus(pose.head, head) };
}
/** Somebody at ease in a pose: the weight goes `over` to the right by so many degrees, the trunk evens it out, and the eyes wander. */
const eased = (pose: Pose, t: number, over: number, chest: V3, head: V3, more: Partial<Pose> = {}): Key => ({
  t,
  pose: { ...pose, pelvis: plus(pose.pelvis, [chest[0] * 0.3, chest[1] * 0.15, over]), chest: plus(pose.chest, [chest[0], chest[1], chest[2] - 1.3 * over]), head, ...more },
});

/** Sitting on the right hip, the knees together to the right and both feet to the left. */
const SEAT: Pose = {
  hips: [-0.21, -0.735, -0.205], pelvis: [-2, -42, 10], chest: [0, 30, -9], head: [4, 10, -2], down: true,
  L: { from: "leftKnee", at: [0.07, 0.1, -0.19], rest: "leg", elbow: [0.9, 0, -0.5], fingers: [-0.75, -0.1, 0.6], palm: [0, -1, -0.1], curl: 0.2 },
  R: { from: "rightKnee", at: [0.02, 0.1, -0.15], rest: "leg", elbow: [-0.9, 0, -0.5], fingers: [0.35, -0.1, 0.9], palm: [0, -1, -0.1], curl: 0.2 },
  l: { ankle: [0.11, 0.05, 0.07], lies: true, yaw: 85, pitch: 0, tip: -65, knee: [-0.67, 0.05, 0.75] },
  r: { ankle: [-0.067, 0.05, -0.055], lies: true, yaw: 100, pitch: 0, tip: 65, knee: [-0.67, 0, 0.75] },
};
/** The left hand stays on its thigh, so far behind the knee. */
const thigh = (z = -0.1, x = 0.03): Arm => ({ ...SEAT.L, at: [x, 0.1, z], fingers: [-0.4, -0.3, 0.8] });
/** On the way from there to a hand that lies nearer to the hips, or back. */
const slides: Arm = { ...thigh(-0.17, 0.055), fingers: [-0.6, -0.2, 0.7] };
/** The left hand has gone so far along the thigh. */
const strokes = (far: number): Partial<Pose> => ({ L: { ...SEAT.L, at: [0.07 - 0.2 * far, 0.1, -0.19 + far] } });
const SEATING: Key[] = [
  eased(SEAT, 0, 0, [0, 0, 0], [4, 10, -2]),
  eased(SEAT, 0.7, 0.4, [0, 1, 0], [2, 31, 0]),
  eased(SEAT, 1.35, 1.2, [-1, 6, 0], [1, 40, 1]),
  eased(SEAT, 2.3, 1.5, [-1, 7, 0], [2, 37, 1]),
  // Down to the hands, and the left one goes a little along the thigh.
  eased(SEAT, 3.05, 0.5, [2, 1, 0], [14, 6, -4]),
  eased(SEAT, 3.7, -0.4, [3.5, -2, 1], [17, 0, -5], strokes(0.045)),
  eased(SEAT, 4.5, -0.8, [2, -3, 1], [13, -4, -4], strokes(0.05)),
  // A deep breath, and the head is up again.
  eased(SEAT, 5.35, -1, [-4, -3, 0], [-2, -13, -1], strokes(0.035)),
  eased(SEAT, 6.2, -0.6, [-1, -2, 0], [2, -9, -1], strokes(0.01)),
  eased(SEAT, 7.2, 0, [0, 0, 0], [4, 10, -2]),
];
const SEATED = begun(SEAT, 7.2);
/** The right hand on the floor beside the hip, where it carries the body. The shoulder goes down with it. */
const PROP: Arm = { from: "floor", at: [-0.42, 0.05, -0.21], rest: "floor", elbow: [-0.6, 0.1, -0.8], fingers: [-0.9, -0.1, 0.35], palm: [0, -1, 0], curl: 0.15, lift: [-17, 0] };
/** The same hand on its way there or back. */
const reaching = (...at: V3): Arm => ({ ...PROP, at, rest: undefined });
const hangs = (at: V3, roll = -12, bend = 0, curl = 0.24): Arm => ({ from: "shoulder", at, elbow: [at[0] < 0 ? -0.7 : 0.7, 0, -0.75], wrist: { roll, bend: [bend, 0] }, curl });
/** Both feet where they stand, the heels up and the knees to the right, each by so much. */
const feet = (left: number, right: number, l: number, r = l): Pick<Pose, "l" | "r"> => ({ l: { ...STAND.l, pitch: left, knee: [l, 0, 0.9] }, r: { ...STAND.r, pitch: right, knee: [r, 0, 0.9] } });
/** Between squatting and sitting: the left foot stands and the right one rolls over its edge. */
const ROLLS: { l: Leg; r: Leg } = { l: { ...STAND.l, pitch: 41, knee: [-0.62, 0, 0.8] }, r: { ankle: [-0.085, 0.085, -0.06], yaw: 62, pitch: 12, tip: 44, knee: SEAT.r.knee } };

/** Deep on the toes, the right hand on the floor. */
const SQUAT: Pose = { ...STAND, hips: [-0.188, -0.69, -0.175], pelvis: [26, -39, 20], chest: [20, -8, 17], head: [-6, -11, -13], ...feet(47, 40, -0.38, -0.58), L: thigh(), R: PROP };
/** On its left foot and that hand, the right foot over its edge. */
const TIPPED: Pose = { ...SQUAT, hips: [-0.2, -0.697, -0.19], pelvis: [21, -40, 20], chest: [21, -4, 21], head: [-7, -6, -14], ...ROLLS };

const SITS: Key[] = [
  { t: 0, pose: STOOD },
  // The eyes look for the place on the floor first.
  { t: 0.35, pose: { ...STAND, hips: [-0.005, -0.06, -0.045], pelvis: [12, -11, 0], chest: [6, -5, 1], head: [12, -15, 0], ...feet(0, 0, -0.08), L: hangs([0.12, -0.86, 0.34], -10, 4, 0.24), R: hangs([-0.32, -0.88, 0.04], -14, 8, 0.2) } },
  { t: 0.62, pose: { ...STAND, hips: [-0.022, -0.235, -0.089], pelvis: [22, -18, 2], chest: [11, -8, 3], head: [7, -18, -1], ...feet(6, 8, -0.27, -0.19), L: { ...thigh(), at: [0.05, 0.19, -0.1], rest: undefined }, R: hangs([-0.374, -0.866, 0], -14, 8, 0.2) } },
  { t: 0.75, pose: { ...STAND, hips: [-0.03, -0.32, -0.11], pelvis: [27, -22, 3], chest: [13, -9, 4], head: [5, -20, -1], ...feet(13, 17, -0.36, -0.24), L: thigh(-0.08), R: hangs([-0.4, -0.86, -0.02], -14, 30, 0.14) } },
  { t: 1.05, pose: { ...STAND, hips: [-0.075, -0.52, -0.14], pelvis: [29, -30, 8], chest: [17, -11, 11], head: [-1, -17, -6], ...feet(30, 34, -0.54, -0.42), L: thigh(-0.08), R: reaching(-0.45, 0.22, -0.2) } },
  { t: 1.24, pose: { ...STAND, hips: [-0.13, -0.615, -0.16], pelvis: [30, -36, 13], chest: [20, -10, 15], head: [-4, -14, -10], ...feet(42, 36, -0.4, -0.55), L: thigh(-0.08), R: reaching(-0.455, 0.12, -0.21) } },
  // The hand is on the floor before a foot leaves it.
  { t: 1.42, pose: SQUAT },
  { t: 1.6, pose: TIPPED },
  { t: 1.84, pose: { ...SEAT, pelvis: [11, -42, 14], chest: [16, 6, 17], head: [-2, 0, -12], L: thigh(-0.13, 0.03), R: PROP } },
  { t: 2.26, pose: { ...SEAT, pelvis: [2, -42, 11], chest: [6, 21, -1], head: [2, 8, -6], L: slides, R: { ...SEAT.R, at: [-0.11, 0.15, -0.18], rest: undefined, elbow: [-0.6, -0.6, -0.5], curl: 0.26 } } },
  // It lies in the lap before the head has come up.
  { t: 2.62, pose: { ...SEATED, pelvis: [-1, -42, 10], chest: [1, 29, -8], head: [7, 9, -3] } },
  { t: 2.95, pose: SEATED },
];
const RISES: Key[] = [
  { t: 0, pose: SEATED },
  { t: 0.22, pose: { ...SEATED, chest: [1, 28, -8], head: [8, 2, -3] } },
  // The hand goes over the thigh, not through it.
  { t: 0.38, pose: { ...SEAT, pelvis: [2.6, -42, 12], chest: [6, 20, 1.5], head: [6, -1, -7], L: slides, R: { ...SEAT.R, at: [-0.14, 0.13, -0.08], rest: undefined, fingers: [0, -0.3, 0.95] } } },
  // The eyes go to where the hand goes, and the trunk goes over it.
  { t: 0.6, pose: { ...SEAT, pelvis: [10, -42, 15], chest: [15, 6, 17], head: [3, -6, -14], L: thigh(-0.13), R: PROP } },
  { t: 0.84, pose: { ...TIPPED, hips: [-0.2, -0.695, -0.19], pelvis: [21, -40, 20.5], chest: [21, -4, 17], head: [-5, -8, -13], L: thigh(-0.08) } },
  // Both feet are under the body, and the weight comes forward over them before the hand lets go. The other one leans on the knee.
  { t: 1.08, pose: { ...SQUAT, hips: [-0.194, -0.685, -0.175], pelvis: [29, -37, 21.5], chest: [23, -8, 16], head: [-8, -10, -12], L: thigh(-0.05) } },
  { t: 1.3, pose: { ...SQUAT, hips: [-0.165, -0.68, -0.155], pelvis: [36, -33, 19], chest: [23, -9, 19], head: [-11, -8, -13], ...feet(43, 36, -0.38, -0.56), L: thigh(-0.02) } },
  { t: 1.5, pose: { ...STAND, hips: [-0.085, -0.53, -0.115], pelvis: [35, -25, 9], chest: [19, -8, 9], head: [-12, -6, -6], ...feet(29, 34, -0.4, -0.36), L: thigh(-0.04), R: reaching(-0.4, 0.2, -0.02) } },
  { t: 1.8, pose: { ...STAND, hips: [-0.04, -0.3, -0.09], pelvis: [34, -17, 3], chest: [15, -5, 4], head: [-11, -3, -2], ...feet(11, 15, -0.24), L: thigh(), R: hangs([-0.3, -0.88, 0.14], -12, 14, 0.2) } },
  { t: 2.25, pose: { ...STAND, hips: [-0.004, -0.075, -0.028], pelvis: [13, -8, 0], chest: [8, -1, 0], head: [2, 0, 0], ...feet(0, 0, 0.02, -0.09), L: hangs([0.17, -0.88, 0.22], -12, 6, 0.24), R: hangs([-0.23, -0.92, 0.12], -12, 6, 0.2) } },
  { t: 2.9, pose: STOOD },
];

/** Upright on both knees, the toes set on the floor and a hand on each thigh. */
const tucked = (side: 1 | -1): Leg => ({ toe: [side * 0.085, -0.5], yaw: side * 4, pitch: 64, knee: [side * 0.03, -0.55, 1] });
/** `far`: how far the hand is above the knee. */
const front = (side: 1 | -1, far = 0.21): Arm => ({ from: side > 0 ? "leftKnee" : "rightKnee", at: [side * 0.04, far, 0.03], rest: "leg", elbow: [side * 0.8, 0.1, -0.7], fingers: [-side * 0.12, -0.9, 0.25], palm: [-side * 0.15, -0.2, -0.95], curl: 0.2 });
const KNEEL: Pose = { hips: [-0.012, -0.42, -0.15], pelvis: [2, -3, 1], chest: [1, 2, -1], head: [3, 1, 0], down: true, L: front(1), R: front(-1), l: tucked(1), r: tucked(-1) };
/** The hips go over the knee that carries more, and a little back when a breath goes out. */
const moved = (x: number, z = 0): Partial<Pose> => ({ hips: plus(KNEEL.hips, [x, 0, z]) });
const KNEELING: Key[] = [
  eased(KNEEL, 0, 0, [0, 0, 0], [3, 1, 0]),
  eased(KNEEL, 0.75, 0.8, [0, -1, 0], [2, -16, 0], moved(-0.007)),
  eased(KNEEL, 1.45, 2, [-1, -5, 0], [1, -27, -1], moved(-0.016, -0.002)),
  eased(KNEEL, 2.4, 2.3, [-1, -6, 0], [2, -25, -1], moved(-0.019, -0.006)),
  // Down to the hands, over to the other knee, and one hand goes a little up the thigh.
  eased(KNEEL, 3.2, 0.4, [3, 0, 0], [13, -3, 2], { ...moved(-0.003, -0.016), R: front(-1, 0.225) }),
  eased(KNEEL, 3.9, -1.4, [5, 2, 0], [16, 5, 3], { ...moved(0.012, -0.02), R: front(-1, 0.24) }),
  eased(KNEEL, 4.7, -2.1, [1, 3, 0], [9, 12, 2], { ...moved(0.018, -0.01), R: front(-1, 0.24) }),
  // A deep breath, and the head is up again.
  eased(KNEEL, 5.5, -1.7, [-4, 2, 0], [-3, 13, 1], { ...moved(0.014, 0.003), R: front(-1, 0.23) }),
  eased(KNEEL, 6.3, -0.7, [-1, 1, 0], [1, 6, 0], { ...moved(0.005), R: front(-1, 0.215) }),
  eased(KNEEL, 7.2, 0, [0, 0, 0], [3, 1, 0]),
];
const KNELT = begun(KNEEL, 7.2);
/** The left hand on the knee of the leg that stands in front. */
const leans = (z: number): Arm => ({ from: "leftKnee", at: [0.02, 0.1, z], rest: "leg", elbow: [0.7, -0.3, -0.65], fingers: [-0.2, -0.6, 0.75], palm: [0, -0.7, -0.7], curl: 0.24 });

const KNEELS: Key[] = [
  { t: 0, pose: STOOD },
  // The weight goes to the left foot, and the right one steps back.
  { t: 0.35, pose: { ...STAND, hips: [0.045, -0.045, 0.005], pelvis: [7, -4, -2], chest: [5, 2, 1], head: [12, 1, 1], r: { ...STAND.r, pitch: 20 }, L: hangs([0.2, -0.92, 0.2]), R: hangs([-0.25, -0.92, 0.15]) } },
  { t: 0.62, pose: { ...STAND, hips: [0.05, -0.12, -0.02], pelvis: [16, -4, -3], chest: [8, 2, 2], head: [8, 1, 1], r: { ankle: [-0.088, 0.17, -0.34], yaw: -8, pitch: 44, knee: [-0.06, 0, 1] }, L: hangs([0.22, -0.7, 0.52]), R: hangs([-0.25, -0.9, 0.2]) } },
  { t: 0.86, pose: { ...STAND, hips: [0.035, -0.265, -0.09], pelvis: [18, -5, -2], chest: [9, 3, 2], head: [4, 1, 0], l: { ...STAND.l, knee: [-0.02, 0, 1] }, r: { ...KNEEL.r, pitch: 46, knee: [-0.04, -0.2, 1] }, L: leans(-0.08), R: hangs([-0.25, -0.9, 0.24]) } },
  { t: 1.05, pose: { ...STAND, hips: [0.022, -0.39, -0.12], pelvis: [14, -4, -1], chest: [8, 3, 1], head: [3, 1, 0], l: { ...STAND.l, knee: [-0.06, 0, 1] }, r: { ...KNEEL.r, pitch: 58, knee: [-0.03, -0.45, 1] }, L: leans(-0.05), R: hangs([-0.25, -0.9, 0.24]) } },
  { t: 1.27, pose: { ...STAND, hips: [0.012, -0.41, -0.13], down: true, pelvis: [10, -4, -1], chest: [7, 2, 1], head: [3, 1, 0], l: { ...STAND.l, knee: [-0.08, 0, 1] }, r: KNEEL.r, L: leans(-0.02), R: hangs([-0.24, -0.9, 0.22]) } },
  // The hand leaves the knee before the heel comes up, since the knee comes up where the hand was, and goes down outside of it.
  { t: 1.39, pose: { ...STAND, hips: [-0.01, -0.41, -0.128], down: true, pelvis: [10, -3, 1], chest: [7, 1.5, -1], head: [3.5, 0.5, 0], l: { ...STAND.l, pitch: 9, knee: [-0.065, 0, 1] }, r: KNEEL.r, L: { ...leans(0), at: [0.14, 0.13, -0.02], rest: undefined, elbow: [0.7, -0.8, -0.4], fingers: [0.25, -0.1, 0.95], palm: [0.2, -0.95, -0.1] }, R: hangs([-0.24, -0.9, 0.22]) } },
  // It lies on the right knee before the left foot leaves the floor.
  { t: 1.53, pose: { ...STAND, hips: [-0.03, -0.41, -0.125], down: true, pelvis: [10, -2, 3], chest: [7, 1, -3], head: [4, 0, 0], l: { ...STAND.l, pitch: 28, knee: [-0.05, 0, 1] }, r: KNEEL.r, L: hangs([0.48, -0.62, 0.4], -12, 8), R: hangs([-0.24, -0.9, 0.22]) } },
  { t: 1.83, pose: { ...STAND, hips: [-0.032, -0.41, -0.125], down: true, pelvis: [12, -1, 3], chest: [7, 0, -3], head: [7, 3, 0], l: { ankle: [0.09, 0.135, -0.24], yaw: 5, pitch: 54, knee: [0.03, -0.1, 1] }, r: KNEEL.r, L: hangs([0.38, -0.82, 0.3], -12, 6), R: hangs([-0.24, -0.9, 0.24]) } },
  { t: 2.13, pose: { ...KNEEL, hips: [-0.015, -0.42, -0.135], pelvis: [9, -2, 2], chest: [6, 1, -1], head: [7, 2, 0], L: { ...front(1), at: [0.12, 0.23, 0.09], rest: undefined }, R: hangs([-0.21, -0.87, 0.3]) } },
  // The right hand comes to its thigh, and the head comes up last.
  { t: 2.45, pose: { ...KNEEL, hips: [-0.013, -0.42, -0.145], pelvis: [5, -3, 1], chest: [4, 2, -1], head: [8, 1, 0] } },
  { t: 2.72, pose: { ...KNELT, pelvis: [3, -3, 1], chest: [2, 2, -1], head: [6, 1, 0] } },
  { t: 3.05, pose: KNELT },
];

export const GROUND: readonly Entry[] = [
  { id: "floor-down-1", name: { en: "Sit down on the floor", vi: "Ngồi xuống sàn" }, order: 32000, is: { keys: SITS }, from: OURS },
  { id: "floor-seat-1", name: { en: "Seated on the floor", vi: "Ngồi trên sàn" }, order: 33000, is: { keys: SEATING, loop: true }, from: OURS },
  { id: "floor-up-1", name: { en: "Get up from the floor", vi: "Đứng dậy từ sàn" }, order: 34000, is: { keys: RISES }, from: OURS },
  { id: "kneel-down-1", name: { en: "Kneel down", vi: "Quỳ xuống" }, order: 35000, is: { keys: KNEELS }, from: OURS },
  { id: "kneeling-1", name: { en: "Kneeling", vi: "Đang quỳ" }, order: 36000, is: { keys: KNEELING, loop: true }, from: OURS },
];
