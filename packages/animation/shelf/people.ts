// Among people.
// words: list
import { smoothly } from "../curve";
import { FPS, type Arm, type Entry, type Key, type Pose, type V3 } from "../text";
import { OURS, STAND, STOOD } from "./stand";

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

// ---- Each part at its own time ------------------------------------------------------------------------------------------
// The head goes first, the chest comes after it and the hands trail: nobody moves all of it at the same moment. So the motions below
// say of each part when it is where, and the key poses are made out of that.

/** Where a part is, and when. */
type Moments<Is> = readonly (readonly [t: number, is: Is])[];
const TRUNK = ["hips", "pelvis", "chest", "head"] as const;
type Trunk = Partial<Record<(typeof TRUNK)[number], Moments<V3>>>;
interface Parts extends Trunk {
  L?: Moments<Arm>;
  R?: Moments<Arm>;
  /** How far the left heel is up and the right one. */
  heels?: Moments<readonly [left: number, right: number]>;
}
/** Numbers at any moment, out of those that are told. */
function between(told: Moments<readonly number[]>, loop: boolean) {
  const ways = told[0][1].map((_, c) => smoothly(told.map(([t]) => t), told.map(([, is]) => is[c]), undefined, loop));
  return (t: number) => ways.map((way) => way(t));
}
/** From the stand and back into it in `long` seconds, or round and round: its first moment comes again then. */
const whole = <Is>(told: Moments<Is>, stood: Is, long: number, loop: boolean): Moments<Is> => (loop ? [...told, [long, told[0][1]]] : [[0, stood], ...told, [long, stood]]);
function trunkOf(parts: Trunk, long: number, loop = false) {
  const ways = TRUNK.flatMap((part) => {
    const told = parts[part];
    return told ? [[part, between(whole(told, STOOD[part]!, long, loop), loop)] as const] : [];
  });
  return (t: number): Pick<Pose, (typeof TRUNK)[number]> => ({ hips: (loop ? STAND : STOOD).hips, ...Object.fromEntries(ways.map(([part, at]) => [part, at(t)])) });
}
/** A hand that hangs or is up before the body, in numbers. It goes round the shoulder, so how far away it is stands beside where. */
const numbers = ({ at, elbow, wrist, curl = 0.24, lift = [0, 0] }: Arm) => [...at, Math.hypot(...at), ...elbow!, wrist!.roll, ...wrist!.bend, curl, ...lift];
function armOf([x, y, z, far, ex, ey, ez, roll, up, front, curl, lifts, comes]: number[]): Arm {
  const by = far / Math.hypot(x, y, z);
  return { from: "shoulder", at: [x * by, y * by, z * by], elbow: [ex, ey, ez], wrist: { roll, bend: [up, front] }, curl, lift: [lifts, comes] };
}
const tiptoe = ([left, right]: readonly number[]): Pick<Pose, "l" | "r"> => ({ l: { ...STAND.l, pitch: left }, r: { ...STAND.r, pitch: right } });
/** The key poses of it all: one wherever a part says something. */
function together(parts: Parts, long: number, loop = false): Key[] {
  const trunk = trunkOf(parts, long, loop),
    arms = (["L", "R"] as const).map((arm) => {
      const told = whole(parts[arm] ?? (loop ? [[0, STAND[arm]]] : []), STOOD[arm], long, loop),
        at = between(told.map(([t, is]) => [t, numbers(is)] as const), loop);
      return (t: number): Arm => {
        const here = told.find(([when]) => Math.abs(when - t) < 0.5 / FPS),
          next = told.findIndex(([when]) => when > t),
          // Between two moments with the same shape the hand keeps it.
          { shape } = told[Math.max(1, next) - 1][1];
        return here ? here[1] : { ...armOf(at(t)), ...(shape && told[next][1].shape === shape && { shape }) };
      };
    }),
    heels = parts.heels && between(whole(parts.heels, [0, 0], long, loop), loop),
    frames = new Set([0, long, ...Object.values(parts).flatMap((told: Moments<unknown>) => told.map(([t]) => t))].map((t) => Math.round(t * FPS)));
  return [...frames].sort((a, b) => a - b).map((frame) => {
    const t = frame / FPS,
      [L, R] = arms.map((arm) => arm(t));
    return { t, pose: { ...STAND, ...trunk(t), ...(heels && tiptoe(heels(t))), L, R } };
  });
}
/** A hand held before the body: so far to the outside, up and ahead of its shoulder. `roll`: 0 the palm looks inwards, -70 up, 70 down. */
const hand = (sg: number, [out, up, ahead]: V3, roll: number, bend: number, curl: number, elbow: V3 = [0.45, -0.7, -0.6]): Arm => ({ from: "shoulder", at: [sg * out, up, ahead], elbow: [sg * elbow[0], elbow[1], elbow[2]], wrist: { roll, bend: [bend, 0] }, curl });
const left = (...is: Parameters<typeof hand> extends [number, ...infer Rest] ? Rest : never) => hand(1, ...is),
  right = (...is: Parameters<typeof hand> extends [number, ...infer Rest] ? Rest : never) => hand(-1, ...is);

/** A hand that hangs, as far to the outside and ahead as it trails there. */
const hangs = (sg: number, out: number, ahead: number, bend = -7): Arm => hand(sg, [out, -0.95, ahead], -14, bend, 0.25, [0.55, -0.1, -0.85]);

/** The chin comes up a little before it goes down, and the second nod is the smaller one. Chest and knees give a little under both, and
 *  the hands feel it last. */
const NOD = together({
  head: [[0.15, [-6, 3, 0.5]], [0.4, [21, 3, 2]], [0.64, [-2, 3.5, 1]], [0.84, [12, 3.5, 2]], [1.08, [0, 3, 0.5]], [1.34, [4, 3, 0]]],
  chest: [[0.2, [-4.5, 3, 0]], [0.48, [6, 2.5, 0.5]], [0.73, [-1, 3, 0.5]], [0.93, [3.5, 3, 0.3]], [1.26, [-2.4, 3, 0]]],
  pelvis: [[0.22, [-0.8, -5, 0.2]], [0.52, [3.5, -5, -1]], [0.76, [1.5, -5, -0.8]], [0.96, [2.8, -5, -0.8]], [1.36, [-0.4, -5, 0]]],
  hips: [[0.2, [0.002, -0.009, 0.003]], [0.5, [0.01, -0.028, -0.01]], [0.75, [0.01, -0.017, -0.005]], [0.95, [0.01, -0.024, -0.007]], [1.36, [0.002, -0.012, 0]]],
  L: [[0.26, hangs(1, 0.202, 0.105)], [0.56, hangs(1, 0.212, 0.18, 0)], [0.83, hangs(1, 0.204, 0.115, -10)], [1.02, hangs(1, 0.208, 0.155, -4)], [1.36, hangs(1, 0.201, 0.118)]],
  R: [[0.28, hangs(-1, 0.202, 0.105)], [0.6, hangs(-1, 0.212, 0.172, -1)], [0.87, hangs(-1, 0.204, 0.112, -10)], [1.07, hangs(-1, 0.207, 0.148, -4)], [1.4, hangs(-1, 0.201, 0.118)]],
}, 1.7);

/** Smaller each time. The shoulders go after the head, late and by a third of its way, and the weight sinks back from what is asked. */
const SHAKE = together({
  head: [[0.24, [4, -23, 2.5]], [0.55, [9, 25, -2.5]], [0.87, [9, -21, 2]], [1.17, [7, 17, -1.5]], [1.46, [5, -7, 0.5]], [1.75, [3, 4.5, 0]]],
  chest: [[0.32, [-0.5, -5, 1]], [0.64, [2, 11, -1]], [0.96, [1.5, -3, 0.8]], [1.27, [0.5, 7.5, -0.4]], [1.62, [-1, 2, 0]]],
  pelvis: [[0.38, [0.5, -7, 1]], [0.7, [1, -2.5, 0.4]], [1.02, [0.8, -6.5, 1]], [1.5, [0, -4.8, 0.2]]],
  hips: [[0.35, [-0.008, -0.018, -0.004]], [0.75, [-0.016, -0.025, -0.012]], [1.15, [-0.014, -0.022, -0.01]], [1.65, [-0.002, -0.012, 0]]],
  L: [[0.42, hangs(1, 0.206, 0.098, -10)], [0.75, hangs(1, 0.206, 0.172, -1)], [1.08, hangs(1, 0.206, 0.105, -9)], [1.4, hangs(1, 0.203, 0.152, -4)], [1.72, hangs(1, 0.202, 0.122)]],
  R: [[0.4, hangs(-1, 0.206, 0.165, -2)], [0.72, hangs(-1, 0.208, 0.092, -11)], [1.05, hangs(-1, 0.205, 0.16, -3)], [1.37, hangs(-1, 0.204, 0.108, -9)], [1.7, hangs(-1, 0.202, 0.134)]],
}, 2);

/** The eyes are there first, then the whole body goes after the hand: the weight comes over the left foot and the right heel leaves the
 *  floor. The finger says it twice. */
const points = (out: number, up: number, ahead: number, bend = 2): Arm => ({ ...right([out, up, ahead], 48, bend, 0.5, [0.5, -0.8, -0.2]), shape: "point", lift: [4, 6] });
const POINT = together({
  head: [[0.2, [-2, -9, 0]], [0.45, [0, -22, 1]], [0.8, [-3, -31, 3]], [1.12, [-3, -28, 1]], [1.32, [3, -31, 3]], [1.75, [-2, -30, 1]], [2.2, [3, -6, 0]], [2.5, [3, 3, 0]]],
  chest: [[0.27, [1, -6, 1]], [0.7, [4, 19, -2]], [1.1, [1, 15, -1]], [1.36, [5, 19, -2]], [1.75, [3, 17, -1]], [2.3, [-2, 2, 0]]],
  pelvis: [[0.26, [2, -10, 1]], [0.68, [4, 8, -3]], [1.12, [2.5, 7, -2.5]], [1.36, [4, 8, -3]], [1.75, [3, 7, -2.6]], [2.35, [0, -6, 0]]],
  hips: [[0.26, [-0.022, -0.03, -0.022]], [0.68, [0.038, -0.018, 0.045]], [1.1, [0.034, -0.014, 0.034]], [1.36, [0.04, -0.021, 0.047]], [1.75, [0.037, -0.018, 0.041]], [2.35, [-0.004, -0.017, -0.004]]],
  heels: [[0.28, [0, 0]], [0.68, [0, 13]], [1.1, [0, 10]], [1.36, [0, 14]], [1.75, [0, 12]], [2.15, [0, 0]]],
  R: [
    [0.14, hangs(-1, 0.21, 0.1)],
    [0.38, right([0.235, -0.6, 0.46], -8, -6, 0.5, [0.45, -0.7, -0.75])],
    [0.62, points(0.38, 0.14, 0.875)],
    [0.8, points(0.38, 0.105, 0.87)],
    [1.12, points(0.35, 0.05, 0.79, -9)],
    [1.32, points(0.38, 0.115, 0.885)],
    [1.74, points(0.38, 0.09, 0.87)],
    [2.0, right([0.3, -0.5, 0.62], 16, 22, 0.34, [0.45, -0.65, -0.7])],
    [2.3, hangs(-1, 0.21, 0.19, 6)],
    [2.52, hangs(-1, 0.2, 0.08, -10)],
  ],
  L: [[0.32, hangs(1, 0.205, 0.18)], [0.76, hangs(1, 0.25, 0.06, -10)], [1.14, hangs(1, 0.235, 0.09)], [1.42, hangs(1, 0.245, 0.065, -9)], [1.8, hangs(1, 0.235, 0.08)], [2.45, hangs(1, 0.202, 0.155, -4)]],
}, 2.8);

/** The elbow stays at the ribs. */
const RIBS: V3 = [0.12, -0.9, -0.42];
/** The shoulders go first and drop first, the hands come after them, the right one a little later and not so high. */
const SHRUG = together({
  head: [[0.2, [-2, 3, -1.5]], [0.5, [8, 0, 14]], [0.8, [9, -1, 16]], [1.05, [7, 0, 13]], [1.42, [1, 3, -1.5]]],
  chest: [[0.18, [1, 3, 0]], [0.5, [-5, 1, -3]], [1.05, [-4.5, 1, -3]], [1.36, [1, 3, 0]]],
  pelvis: [[0.2, [0, -5, 0.5]], [0.55, [1, -3, -2.5]], [1.05, [1, -3, -2.5]], [1.45, [0, -5, 0.3]]],
  hips: [[0.2, [-0.004, -0.018, 0]], [0.55, [0.022, -0.012, 0.004]], [1.1, [0.022, -0.013, 0.004]], [1.45, [-0.001, -0.02, 0]]],
  L: [
    [0.14, { ...left([0.21, -0.93, 0.17], -12, -4, 0.26), lift: [-3, 0] }],
    [0.4, { ...left([0.33, -0.66, 0.44], -56, 2, 0.2, RIBS), lift: [18, 3] }],
    [0.55, { ...left([0.4, -0.45, 0.48], -74, 14, 0.1, RIBS), lift: [22, 4] }],
    [1.02, { ...left([0.42, -0.48, 0.47], -72, 10, 0.13, RIBS), lift: [20, 4] }],
    [1.22, { ...left([0.35, -0.7, 0.42], -45, 20, 0.2, RIBS), lift: [2, 0] }],
    [1.54, { ...left([0.2, -0.95, 0.12], -14, -6, 0.27), lift: [-2, 0] }],
  ],
  R: [
    [0.17, { ...right([0.21, -0.93, 0.17], -12, -4, 0.26), lift: [-3, 0] }],
    [0.46, { ...right([0.34, -0.7, 0.42], -54, 2, 0.22, RIBS), lift: [14, 3] }],
    [0.63, { ...right([0.42, -0.54, 0.45], -70, 11, 0.15, RIBS), lift: [18, 4] }],
    [1.07, { ...right([0.43, -0.56, 0.44], -68, 8, 0.17, RIBS), lift: [16, 4] }],
    [1.3, { ...right([0.33, -0.77, 0.38], -40, 18, 0.22, RIBS), lift: [2, 0] }],
    [1.62, { ...right([0.2, -0.95, 0.12], -14, -6, 0.27), lift: [-2, 0] }],
  ],
}, 2.1);

/** Down first, and up out of the knees; one fist is always a little ahead of the other, and they take turns to be the higher one. */
const fist = (sg: number, [out, up, ahead]: V3, curl = 0.92, elbow: V3 = [1, -0.1, -0.3]): Arm => ({ ...hand(sg, [out, up, ahead], 0, 4, curl, elbow), lift: [up > 0.5 ? 10 : 0, 0] });
const LOW: V3 = [0.5, 0.05, -1];
/** The elbows fall to the ribs before the hands go down. */
const FALL: V3 = [0.5, -0.8, -0.35];
const HOORAY = together({
  heels: [[0.38, [0, 0]], [0.62, [28, 26]], [0.86, [0, 0]], [1.0, [0, 0]], [1.22, [8, 24]], [1.44, [0, 0]], [1.58, [0, 0]], [1.8, [22, 6]], [2.04, [0, 0]]],
  hips: [[0.3, [0, -0.14, -0.04]], [0.6, [0, 0.03, 0.02]], [0.94, [0.012, -0.07, -0.012]], [1.22, [0.045, 0.008, 0.014]], [1.52, [0, -0.065, -0.01]], [1.8, [-0.042, 0.005, 0.012]], [2.12, [-0.012, -0.04, -0.004]], [2.45, [-0.004, -0.02, 0]], [2.8, [0, -0.012, 0]]],
  pelvis: [[0.3, [16, -4, 0]], [0.6, [-3, 0, 0]], [0.94, [6, 0, -1]], [1.22, [-2, 6, -5]], [1.52, [5, 0, 0]], [1.8, [-1, -11, 4.5]], [2.15, [3, -5, 0]], [2.6, [0, -5, 0]]],
  chest: [[0.32, [15, 2, 0]], [0.64, [-14, 0, 0]], [0.98, [-1, 0, 0]], [1.26, [-12, 9, 8]], [1.56, [-2, 0, 0]], [1.84, [-12, -7, -8]], [2.3, [3, 2, 0]], [2.75, [-2.5, 3, 0]]],
  head: [[0.26, [-14, 2, 0]], [0.62, [-11, 2, 0]], [0.96, [-2, 2, 0]], [1.24, [-12, 2, 6]], [1.54, [-3, 2, 0]], [1.82, [-10, 2, -6]], [2.25, [6, 3, 1]], [2.7, [1, 3, 0]]],
  R: [
    [0.3, fist(-1, [0.3, -0.56, 0.24], 0.85, LOW)], [0.62, fist(-1, [0.28, 0.93, 0.12])], [0.94, fist(-1, [0.4, 0.4, 0.38])], [1.21, fist(-1, [0.2, 0.95, 0.14])],
    [1.5, fist(-1, [0.42, 0.42, 0.38])], [1.78, fist(-1, [0.44, 0.72, 0.28])], [2.04, fist(-1, [0.27, 0.06, 0.45], 0.66, FALL)],
    [2.31, right([0.27, -0.76, 0.32], -8, 10, 0.36, FALL)], [2.6, hangs(-1, 0.21, 0.13, 2)], [2.9, hangs(-1, 0.2, 0.1, -10)],
  ],
  L: [
    [0.33, fist(1, [0.31, -0.58, 0.22], 0.85, LOW)], [0.69, fist(1, [0.33, 0.9, 0.12])], [1.01, fist(1, [0.43, 0.36, 0.4])], [1.28, fist(1, [0.45, 0.7, 0.28])],
    [1.56, fist(1, [0.43, 0.4, 0.4])], [1.83, fist(1, [0.2, 0.95, 0.12])], [2.13, fist(1, [0.28, 0.08, 0.45], 0.66, FALL)],
    [2.42, left([0.27, -0.77, 0.3], -8, 10, 0.36, FALL)], [2.72, hangs(1, 0.21, 0.13, 2)], [3.0, hangs(1, 0.2, 0.105, -10)],
  ],
}, 3.3);

/** The right hand comes down on the left one, which goes a little to meet it. `open`: how far they are from each other. */
const claps = (open: number): Pick<Pose, "L" | "R"> => ({
  L: { from: "shoulder", at: [-0.185 + 0.075 * open, -0.3 - 0.045 * open, 0.56 + 0.04 * open], elbow: [0.6, -0.85, -0.1], fingers: [-0.35 + 0.08 * open, 0.45, 0.82], palm: [-0.65, 0.55, -0.5], curl: 0.1 + 0.04 * open, lift: [3 + 2 * open, 4] },
  R: open
    ? { from: "shoulder", at: [0.25 - 0.19 * open, -0.28 + 0.14 * open, 0.55 - 0.075 * open], elbow: [-0.7, -0.75, -0.1], fingers: [0.3 - 0.1 * open, 0.85, 0.45 + 0.05 * open], palm: [0.65, -0.55, 0.5], curl: 0.1 + 0.08 * open, lift: [3 + 5 * open, 4] }
    : { from: "otherHand", at: [-0.062, 0, 0], rest: "hand", elbow: [-0.7, -0.75, -0.1], fingers: [0.3, 0.85, 0.45], palm: [0.65, -0.55, 0.5], curl: 0.08, lift: [3, 4] },
});
/** Six times, not quite evenly: when the hands meet, and how far they have been apart before. */
const MEET: [t: number, open: number][] = [[0.52, 1.25], [0.82, 1.1], [1.11, 1.2], [1.4, 1], [1.7, 1.05], [2.02, 0.85]];
const CLAP_LONG = 3;
/** The knees give and the chest goes forward into each clap, a little after the hands, while the weight goes from foot to foot. */
const clapping = trunkOf({
  head: [[0.25, [4, 2, 0]], [0.55, [-1, 2, 3]], [0.69, [-6, 2, 4]], [0.85, [0, 3, 5]], [0.98, [-5, 4, 5]], [1.14, [0, 5, 4]], [1.27, [-5, 6, 0]], [1.43, [0, 6, -3]], [1.56, [-4, 5, -5]], [1.73, [1, 4, -5]], [2.05, [4, 2, -4]], [2.5, [3, 3, 0]]],
  chest: [[0.3, [-4.5, 3, 0]], [0.55, [3, 1, 2]], [0.7, [-3, 1, 3]], [0.85, [2.5, 1, 4]], [0.98, [-2.5, 2, 3]], [1.14, [2.5, 4, 1]], [1.27, [-2.5, 5, -1]], [1.43, [2.5, 6, -3]], [1.56, [-2, 5, -4]], [1.73, [2, 4, -4]], [2.05, [2.5, 3, -2]], [2.5, [-2, 3, 0]]],
  pelvis: [[0.3, [0, -5, 0]], [0.85, [2, -7, -3.4]], [1.14, [2, -5, -1]], [1.6, [2, -2, 3.4]], [2.05, [1.5, -4, 2]], [2.6, [0, -5, 0.3]]],
  hips: [[0.3, [0.004, -0.012, 0]], [0.55, [0.02, -0.026, 0.004]], [0.7, [0.027, -0.013, 0.002]], [0.85, [0.03, -0.027, 0.005]], [0.98, [0.022, -0.013, 0.002]], [1.14, [0.004, -0.026, 0.005]], [1.27, [-0.012, -0.012, 0.002]], [1.43, [-0.026, -0.027, 0.005]], [1.56, [-0.032, -0.014, 0.002]], [1.73, [-0.031, -0.026, 0.004]], [2.05, [-0.02, -0.024, 0.002]], [2.55, [-0.003, -0.013, 0]]],
}, CLAP_LONG);
const CLAP: Key[] = ([
  [0, { L: STOOD.L, R: STOOD.R }],
  [0.2, { L: left([0.19, -0.76, 0.42], -8, -8, 0.24), R: right([0.19, -0.7, 0.46], -4, -8, 0.24) }],
  ...MEET.flatMap(([t, open]) => [[t - 0.12, claps(open)], [t, claps(0)]] as const),
  [2.18, claps(0.7)],
  [2.42, { L: left([0.19, -0.74, 0.44], -4, 14, 0.26), R: right([0.19, -0.66, 0.5], 2, 14, 0.26) }],
  [2.7, { L: hangs(1, 0.2, 0.11, -8), R: hangs(-1, 0.2, 0.12, -6) }],
  [CLAP_LONG, { L: STOOD.L, R: STOOD.R }],
] as [number, Pick<Pose, "L" | "R">][]).map(([t, both]) => ({ t, pose: { ...STAND, ...clapping(t), ...both } }));

// ---- Talking and listening ----------------------------------------------------------------------------------------------
// A hand says something in strokes: it comes up, strikes down a little on the word and rests there. The head has nods of its own, and
// the weight goes over when a new thought begins. None of the three has the same times.

/** The palm lies open, as if it held out what is said. Then both hands show how large it is, and the right one puts it away. */
const TALK = together({
  R: [
    [0, right([0.12, -0.36, 0.55], -46, 12, 0.2)], [0.24, right([0.14, -0.51, 0.6], -54, -5, 0.16)], [0.6, right([0.17, -0.4, 0.55], -52, 10, 0.2)],
    [0.9, right([0.32, -0.48, 0.55], -62, -3, 0.12)], [1.4, right([0.29, -0.45, 0.53], -58, 3, 0.16)],
    [1.86, right([0.04, -0.22, 0.54], -8, 10, 0.32)], [2.16, right([0.02, -0.36, 0.6], -6, -7, 0.27)], [2.5, right([0.04, -0.26, 0.54], -7, 8, 0.3)], [2.76, right([0.08, -0.39, 0.59], -10, -6, 0.25)], [3.2, right([0.07, -0.35, 0.54], -8, 0, 0.3)],
    [3.55, right([-0.04, -0.34, 0.48], 48, 6, 0.3)], [3.95, right([0.38, -0.42, 0.55], 62, -6, 0.14)], [4.45, right([0.34, -0.47, 0.5], 56, 4, 0.2)],
    [5.15, right([0.21, -0.85, 0.3], -4, 2, 0.28)], [6.05, right([0.2, -0.93, 0.17], -12, -7, 0.26)], [6.75, right([0.15, -0.6, 0.49], -20, 4, 0.28)],
  ],
  L: [
    [0, left([0.2, -0.92, 0.18], -14, -6, 0.26)], [1.35, left([0.2, -0.9, 0.2], -14, -6, 0.28)],
    [1.98, left([0.08, -0.3, 0.52], -14, 12, 0.32)], [2.24, left([0.06, -0.43, 0.58], -12, -5, 0.28)], [2.58, left([0.08, -0.34, 0.52], -14, 8, 0.32)], [2.84, left([0.14, -0.46, 0.56], -20, -5, 0.26)],
    [3.4, left([0.13, -0.47, 0.5], -24, 0, 0.3)], [4.3, left([0.18, -0.79, 0.35], -8, 2, 0.3)], [5.6, left([0.2, -0.905, 0.2], -12, 2, 0.28)], [6.4, left([0.2, -0.925, 0.16], -14, -7, 0.26)],
  ],
  head: [
    [0, [0, 1, 1]], [0.26, [8, 0, 2]], [0.62, [1, -1, 3]], [0.93, [6, -5, 4]], [1.5, [-1, 3, 1]], [1.98, [1, 6, -2]], [2.2, [7, 5, -3]], [2.55, [2, 4, -3]], [2.8, [7, 2, -2]],
    [3.3, [2, 0, 0]], [3.7, [4, -9, 1]], [4.02, [5, 9, 0]], [4.34, [5, -5, 0]], [4.7, [2, 5, 2]], [5.3, [9, 3, 4]], [5.62, [2, 2, 4]], [5.86, [6, 2, 3]], [6.5, [-3, 3, 1]],
  ],
  chest: [
    [0, [-1, -1, 0]], [0.3, [2, -3, -1]], [1, [1, -5, -2]], [1.55, [-2, 0, 0]], [2.24, [2, 4, 1]], [2.6, [0, 4, 1.5]], [2.86, [2.5, 3, 1.5]], [3.5, [0, 5, 1]], [4.05, [-1.5, -5, -1]], [4.8, [-2, -1, 0]], [5.7, [0, 3, 1]], [6.5, [-2.5, 2, 0]],
  ],
  hips: [[0, [-0.018, -0.013, 0.006]], [1.2, [-0.026, -0.014, 0.01]], [2.4, [0.012, -0.011, 0.012]], [3.6, [0.026, -0.013, 0.004]], [5, [0.02, -0.012, -0.004]], [6.2, [-0.008, -0.01, -0.002]]],
  pelvis: [[0, [1, -7, 2]], [1.25, [1.5, -8, 2.8]], [2.5, [0.5, -3, -1.2]], [3.7, [0, -2, -2.6]], [5.1, [0, -5, -2]], [6.3, [0, -6, 0.8]]],
}, 7.2, true);

/** Faster and further from the body: the two hands take turns, throw it all open, roll it on and push it over. */
const EAGER = together({
  R: [
    [0, right([0.22, -0.16, 0.56], -20, 14, 0.22)], [0.2, right([0.16, -0.36, 0.64], -26, -8, 0.14)], [0.44, right([0.2, -0.22, 0.56], -20, 12, 0.24)], [0.68, right([0.18, -0.33, 0.59], -24, -2, 0.2)],
    [1.06, right([0.08, -0.28, 0.46], -30, 8, 0.34)], [1.4, right([0.52, -0.22, 0.55], -72, 10, 0.06)], [1.9, right([0.5, -0.29, 0.53], -68, 4, 0.12)],
    [2.26, right([-0.1, -0.3, 0.44], 14, 8, 0.4)], [2.42, right([-0.11, -0.18, 0.55], 10, 10, 0.4)], [2.58, right([-0.1, -0.29, 0.67], 18, -6, 0.36)], [2.74, right([-0.1, -0.41, 0.56], 16, -8, 0.4)], [2.9, right([-0.1, -0.3, 0.45], 12, 8, 0.42)], [3.06, right([-0.11, -0.19, 0.56], 10, 10, 0.38)],
    [3.36, right([-0.24, -0.32, 0.62], -4, -6, 0.2)], [3.86, right([-0.22, -0.28, 0.59], -2, 0, 0.24)], [4.32, right([0.14, -0.48, 0.5], -20, 0, 0.32)],
    [4.75, { ...right([0.12, 0.04, 0.58], 30, 4, 0.5), shape: "point" }], [4.98, { ...right([0.1, -0.12, 0.66], 34, -10, 0.5), shape: "point" }], [5.24, { ...right([0.13, 0.02, 0.58], 30, 6, 0.5), shape: "point" }], [5.5, { ...right([0.1, -0.13, 0.68], 34, -10, 0.5), shape: "point" }],
    [6, right([0.22, -0.32, 0.56], -40, 8, 0.24)], [6.5, right([0.26, -0.34, 0.53], -50, 2, 0.2)],
  ],
  L: [
    [0, left([0.18, -0.4, 0.58], -24, -4, 0.2)], [0.24, left([0.22, -0.2, 0.54], -18, 12, 0.24)], [0.46, left([0.16, -0.37, 0.62], -26, -8, 0.16)], [0.74, left([0.2, -0.3, 0.57], -22, 6, 0.22)],
    [1.1, left([0.1, -0.3, 0.46], -30, 8, 0.34)], [1.46, left([0.54, -0.24, 0.53], -72, 12, 0.06)], [1.96, left([0.5, -0.33, 0.51], -66, 2, 0.12)],
    [2.26, left([-0.1, -0.31, 0.68], 18, -6, 0.38)], [2.42, left([-0.1, -0.42, 0.56], 16, -8, 0.4)], [2.58, left([-0.1, -0.31, 0.45], 12, 8, 0.42)], [2.74, left([-0.11, -0.19, 0.55], 10, 10, 0.4)], [2.9, left([-0.1, -0.3, 0.68], 18, -6, 0.36)], [3.06, left([-0.08, -0.42, 0.57], 12, -6, 0.38)],
    [3.42, left([0.36, -0.36, 0.58], -8, -4, 0.2)], [3.94, left([0.33, -0.34, 0.56], -10, 4, 0.24)], [4.5, left([0.18, -0.76, 0.38], -6, 2, 0.32)], [5.4, left([0.19, -0.8, 0.34], -8, -2, 0.32)], [6.1, left([0.22, -0.38, 0.54], -44, 10, 0.24)], [6.6, left([0.26, -0.34, 0.53], -50, 2, 0.2)],
  ],
  head: [
    [0, [-1, 5, -2]], [0.22, [7, 3, -3]], [0.48, [2, 1, -1]], [0.7, [7, -1, 1]], [1.12, [4, 0, 2]], [1.42, [-7, 1, 5]], [1.92, [-2, 0, 6]], [2.3, [5, 4, 0]], [2.9, [2, -2, -2]], [3.3, [7, 0, 2]], [3.6, [3, -9, 3]], [3.9, [2, -9, 2]],
    [4.3, [3, 8, 2]], [4.72, [-3, 4, -2]], [5, [8, 2, -2]], [5.26, [0, 1, -1]], [5.52, [9, 0, -1]], [6.02, [-2, 3, 3]], [6.6, [2, 6, 2]],
  ],
  chest: [
    [0, [1, 7, 0]], [0.24, [3, -2, -1]], [0.5, [2, 7, 1]], [0.76, [3, 2, 0]], [1.12, [4, 3, 0]], [1.48, [-6, 3, 0]], [1.95, [-4, 3, 1]], [2.35, [3, 6, 0]], [2.75, [1, 1, 0]], [3.42, [4, 13, 2]], [3.92, [2, 12, 2]],
    [4.4, [-2, -3, -1]], [5.02, [4, 9, 1]], [5.28, [1, 7, 1]], [5.55, [5, 9, 1]], [6.1, [-3, 3, 0]], [6.7, [0, 4, 0]],
  ],
  hips: [[0, [0.012, -0.018, 0.004]], [0.8, [0.02, -0.02, 0.01]], [1.5, [0.004, -0.01, -0.016]], [2.5, [-0.014, -0.016, 0.004]], [3.42, [0.022, -0.022, 0.012]], [4.4, [-0.024, -0.012, -0.004]], [5.1, [0.006, -0.02, 0.014]], [5.6, [0.012, -0.022, 0.018]], [6.4, [0.024, -0.012, 0]]],
  pelvis: [[0, [2, -5, -1.2]], [0.8, [3, -3, -2]], [1.52, [-1, -5, 0]], [2.5, [1, -7, 1.4]], [3.44, [3, 0, -2.4]], [4.4, [0, -9, 2.6]], [5.1, [3, -2, -0.4]], [5.62, [4, -1, -1]], [6.4, [0, -5, -2.4]]],
}, 7.2, true);

/** The right hand lies over the left one before the belly; both go with the weight a little. */
const folded = (aside: number, up: number): Pick<Pose, "L" | "R"> => ({
  L: { from: "hips", at: [0.075 + aside, 0.075 + up, 0.15], rest: "trunk", elbow: [0.95, -0.35, -0.5], fingers: [-0.92, -0.38, 0.05], palm: [0, 0.05, -1], curl: 0.3 },
  R: { from: "otherHand", at: [-0.13, 0.02, 0.035], rest: "hand", elbow: [-0.95, -0.35, -0.5], fingers: [0.9, -0.4, -0.05], palm: [0.1, 0.15, -1], curl: 0.3 },
});
const holding = between([[0, [0.004, 0]], [3.1, [0.006, 0.004]], [4.9, [0, 0.022]], [5.7, [-0.006, 0.014]], [8.1, [-0.008, -0.004]], [9.6, [0.004, 0]]], true);
/** The hands lie in each other on the belly and the head is a little to one side. It follows what is said: two small nods, a look away to
 *  think it over, one slow nod. */
const LISTEN = together({
  head: [
    [0, [4, 1, 10]], [2, [0, 2, 11.5]], [2.24, [12, 2, 11]], [2.48, [3, 2, 11]], [2.72, [9.5, 2, 10.5]], [3.1, [3, 2, 9.5]], [4.9, [7, -13, 1]], [5.7, [6, -16, -1]], [7.2, [0, 5, -6]],
    [8.1, [15, 5, -4]], [8.75, [3, 3, 3]],
  ],
  chest: [[0, [1, 4, 1]], [2, [2.2, 4, 1.5]], [2.48, [3.8, 4, 1.5]], [4.9, [0, 0, -0.5]], [7.2, [0, 3, -1.5]], [8.1, [4, 4, -1]]],
  hips: [[0, [0.03, -0.012, 0.004]], [3.1, [0.034, -0.012, 0.01]], [4.9, [0.004, -0.01, 0]], [5.7, [-0.026, -0.013, 0.003]], [8.1, [-0.03, -0.013, 0.012]]],
  pelvis: [[0, [1, -5, -3.4]], [3.1, [2, -5, -3.8]], [4.9, [0, -6, -0.2]], [5.7, [0.4, -7, 2.8]], [8.1, [2, -6, 3.2]]],
}, 9.6, true).map(({ t, pose }) => {
  const [aside, up] = holding(t);
  return { t, pose: { ...pose, ...folded(aside, up) } };
});

export const PEOPLE: readonly Entry[] = [
  { id: "wave-1", name: { en: "Wave", vi: "Vẫy tay" }, order: 13000, is: { keys: WAVE }, from: OURS },
  { id: "bow-1", name: { en: "Bow", vi: "Cúi chào" }, order: 14000, is: { keys: BOW }, from: OURS },
  { id: "nod-1", name: { en: "Nod", vi: "Gật đầu" }, order: 37000, is: { keys: NOD }, from: OURS },
  { id: "shake-head-1", name: { en: "Shake the head", vi: "Lắc đầu" }, order: 38000, is: { keys: SHAKE }, from: OURS },
  { id: "point-out-1", name: { en: "Point something out", vi: "Chỉ về phía trước" }, order: 39000, is: { keys: POINT }, from: OURS },
  { id: "clap-1", name: { en: "Clap", vi: "Vỗ tay" }, order: 40000, is: { keys: CLAP }, from: OURS },
  { id: "hooray-1", name: { en: "Cheer", vi: "Hò reo" }, order: 41000, is: { keys: HOORAY }, from: OURS },
  { id: "talk-1", name: { en: "Talking", vi: "Nói chuyện" }, order: 42000, is: { keys: TALK, loop: true }, from: OURS },
  { id: "talk-2", name: { en: "Talking eagerly", vi: "Nói chuyện sôi nổi" }, order: 43000, is: { keys: EAGER, loop: true }, from: OURS },
  { id: "listen-1", name: { en: "Listening", vi: "Lắng nghe" }, order: 44000, is: { keys: LISTEN, loop: true }, from: OURS },
  { id: "shrug-shoulders-1", name: { en: "Shrug the shoulders", vi: "Nhún vai một cái" }, order: 45000, is: { keys: SHRUG }, from: OURS },
];
