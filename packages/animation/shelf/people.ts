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
  /** How far the heels are up. */
  heels?: Moments<number>;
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
const tiptoe = (pitch: number): Pick<Pose, "l" | "r"> => ({ l: { ...STAND.l, pitch }, r: { ...STAND.r, pitch } });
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
    heels = parts.heels && between(whole(parts.heels, 0, long, loop).map(([t, is]) => [t, [is]] as const), loop),
    frames = new Set([0, long, ...Object.values(parts).flatMap((told: Moments<unknown>) => told.map(([t]) => t))].map((t) => Math.round(t * FPS)));
  return [...frames].sort((a, b) => a - b).map((frame) => {
    const t = frame / FPS,
      [L, R] = arms.map((arm) => arm(t));
    return { t, pose: { ...STAND, ...trunk(t), ...(heels && tiptoe(heels(t)[0])), L, R } };
  });
}
/** A hand held before the body: so far to the outside, up and ahead of its shoulder. `roll`: 0 the palm looks inwards, -70 up, 70 down. */
const hand = (sg: number, [out, up, ahead]: V3, roll: number, bend: number, curl: number, elbow: V3 = [0.45, -0.7, -0.6]): Arm => ({ from: "shoulder", at: [sg * out, up, ahead], elbow: [sg * elbow[0], elbow[1], elbow[2]], wrist: { roll, bend: [bend, 0] }, curl });
const left = (...is: Parameters<typeof hand> extends [number, ...infer Rest] ? Rest : never) => hand(1, ...is),
  right = (...is: Parameters<typeof hand> extends [number, ...infer Rest] ? Rest : never) => hand(-1, ...is);

/** A hand that hangs, as far to the outside and ahead as it trails there. */
const hangs = (sg: number, out: number, ahead: number, bend = -7): Arm => hand(sg, [out, -0.95, ahead], -14, bend, 0.25, [0.55, -0.1, -0.85]);

/** The chin comes up a little before it goes down, and the second nod is the smaller one. The hands feel it last. */
const NOD = together({
  head: [[0.15, [-5, 3, 0.5]], [0.38, [21, 3, 1.5]], [0.62, [-2, 3.5, 1]], [0.82, [12, 3.5, 1.5]], [1.05, [0, 3, 0.5]], [1.3, [3.5, 3, 0]]],
  chest: [[0.2, [-3, 3, 0]], [0.46, [2, 3, 0]], [0.71, [-1.8, 3, 0]], [0.92, [0.6, 3, 0]], [1.2, [-1.8, 3, 0]]],
  hips: [[0.2, [0, -0.01, 0.001]], [0.48, [0.003, -0.018, -0.006]], [1.1, [0.002, -0.012, 0]]],
  L: [[0.28, hangs(1, 0.202, 0.12)], [0.56, hangs(1, 0.206, 0.158, -3)], [0.85, hangs(1, 0.203, 0.12, -9)], [1.15, hangs(1, 0.202, 0.137)]],
  R: [[0.3, hangs(-1, 0.202, 0.12)], [0.6, hangs(-1, 0.206, 0.152, -4)], [0.9, hangs(-1, 0.203, 0.118, -9)], [1.2, hangs(-1, 0.202, 0.135)]],
}, 1.6);

/** Smaller each time; the chest is taken along a little, and late. */
const SHAKE = together({
  head: [[0.24, [5, -25, 2]], [0.55, [8, 28, -2]], [0.87, [8, -23, 1.5]], [1.17, [6, 19, -1]], [1.46, [5, -8, 0.5]], [1.75, [3, 4.5, 0]]],
  chest: [[0.32, [-0.5, -0.5, 0.5]], [0.65, [0.5, 6.5, -0.5]], [0.97, [0.5, 0, 0.3]], [1.28, [-0.5, 5, 0]], [1.6, [-1, 2, 0]]],
  hips: [[0.6, [-0.008, -0.015, -0.003]], [1.3, [-0.004, -0.015, -0.002]]],
  L: [[0.45, hangs(1, 0.205, 0.115)], [0.78, hangs(1, 0.2, 0.15, -4)], [1.12, hangs(1, 0.204, 0.118)], [1.5, hangs(1, 0.202, 0.136)]],
  R: [[0.42, hangs(-1, 0.2, 0.145, -4)], [0.75, hangs(-1, 0.206, 0.112)], [1.08, hangs(-1, 0.201, 0.142, -5)], [1.45, hangs(-1, 0.203, 0.122)]],
}, 2);

/** The whole body takes a short breath, and then the hand is out: the eyes were there before it. */
const points = (out: number, up: number, ahead: number, bend = 2): Arm => ({ ...right([out, up, ahead], 48, bend, 0.5, [0.5, -0.8, -0.2]), shape: "point" });
const POINT = together({
  head: [[0.2, [-2, -9, 0]], [0.45, [0, -22, 1]], [0.8, [-1, -30, 2]], [1.12, [-3, -27, 1]], [1.32, [3, -30, 2]], [1.75, [-1, -29, 1]], [2.2, [3, -6, 0]], [2.5, [3, 3, 0]]],
  chest: [[0.27, [1, -3, 1]], [0.72, [2, 15, -1]], [1.1, [0, 12, -1]], [1.36, [2, 15, -1]], [1.75, [1, 14, -1]], [2.3, [-2, 2, 0]]],
  pelvis: [[0.26, [1, -8, 1]], [0.68, [2, 6, -2]], [1.75, [1.5, 5, -2]], [2.3, [0, -6, 0]]],
  hips: [[0.26, [-0.014, -0.02, -0.014]], [0.68, [0.024, -0.018, 0.022]], [1.1, [0.022, -0.016, 0.014]], [1.36, [0.026, -0.019, 0.023]], [1.75, [0.024, -0.018, 0.02]], [2.35, [-0.002, -0.015, -0.003]]],
  R: [
    [0.12, hangs(-1, 0.21, 0.09)],
    [0.36, right([0.24, -0.56, 0.4], -6, -6, 0.5, [0.5, -0.4, -1])],
    [0.62, points(0.39, 0.15, 0.875)],
    [0.8, points(0.38, 0.105, 0.87)],
    [1.12, points(0.35, 0.06, 0.8, -9)],
    [1.32, points(0.38, 0.115, 0.885)],
    [1.74, points(0.38, 0.09, 0.87)],
    [2.0, right([0.32, -0.48, 0.66], 16, 22, 0.34, [0.5, -0.5, -0.8])],
    [2.3, hangs(-1, 0.21, 0.19, 6)],
    [2.52, hangs(-1, 0.2, 0.08, -10)],
  ],
  L: [[0.3, hangs(1, 0.205, 0.16)], [0.75, hangs(1, 0.215, 0.05, -10)], [1.2, hangs(1, 0.212, 0.075)], [1.75, hangs(1, 0.212, 0.07)], [2.45, hangs(1, 0.202, 0.15, -4)]],
}, 2.8);

/** The shoulders go first and drop first, the hands come after them, the right one a little later and not so high. */
const SHRUG = together({
  head: [[0.2, [-2, 3, -1.5]], [0.5, [8, 0, 14]], [0.8, [9, -1, 16]], [1.05, [7, 0, 13]], [1.42, [1, 3, -1.5]]],
  chest: [[0.18, [1, 3, 0]], [0.5, [-5, 1, -3]], [1.05, [-4.5, 1, -3]], [1.36, [1, 3, 0]]],
  pelvis: [[0.2, [0, -5, 0.5]], [0.55, [1, -3, -2.5]], [1.05, [1, -3, -2.5]], [1.45, [0, -5, 0.3]]],
  hips: [[0.2, [-0.004, -0.018, 0]], [0.55, [0.022, -0.012, 0.004]], [1.1, [0.022, -0.013, 0.004]], [1.45, [-0.001, -0.02, 0]]],
  L: [
    [0.14, { ...left([0.21, -0.93, 0.17], -12, -4, 0.26), lift: [-3, 0] }],
    [0.4, { ...left([0.33, -0.66, 0.44], -56, 2, 0.2), lift: [18, 3] }],
    [0.55, { ...left([0.4, -0.45, 0.48], -74, 14, 0.1), lift: [22, 4] }],
    [1.02, { ...left([0.42, -0.48, 0.47], -72, 10, 0.13), lift: [20, 4] }],
    [1.22, { ...left([0.35, -0.7, 0.42], -45, 20, 0.2), lift: [2, 0] }],
    [1.54, { ...left([0.2, -0.95, 0.12], -14, -6, 0.27), lift: [-2, 0] }],
  ],
  R: [
    [0.17, { ...right([0.21, -0.93, 0.17], -12, -4, 0.26), lift: [-3, 0] }],
    [0.46, { ...right([0.34, -0.7, 0.42], -54, 2, 0.22), lift: [14, 3] }],
    [0.63, { ...right([0.42, -0.54, 0.45], -70, 11, 0.15), lift: [18, 4] }],
    [1.07, { ...right([0.43, -0.56, 0.44], -68, 8, 0.17), lift: [16, 4] }],
    [1.3, { ...right([0.33, -0.77, 0.38], -40, 18, 0.22), lift: [2, 0] }],
    [1.62, { ...right([0.2, -0.95, 0.12], -14, -6, 0.27), lift: [-2, 0] }],
  ],
}, 2.1);

/** Down first, and up out of the knees; one fist is always a little ahead of the other. */
const fist = (sg: number, [out, up, ahead]: V3, curl = 0.92, elbow: V3 = [1, -0.1, -0.3]): Arm => ({ ...hand(sg, [out, up, ahead], 0, 4, curl, elbow), lift: [up > 0.5 ? 8 : 0, 0] });
const LOW: V3 = [0.5, 0.05, -1];
const HOORAY = together({
  heels: [[0.38, 0], [0.62, 26], [0.86, 0], [1.0, 0], [1.22, 18], [1.44, 0], [1.58, 0], [1.78, 13], [2, 0]],
  hips: [[0.3, [0, -0.13, -0.035]], [0.6, [0, 0.03, 0.02]], [0.94, [0.012, -0.065, -0.01]], [1.22, [0.03, 0.015, 0.012]], [1.52, [0, -0.055, -0.008]], [1.78, [-0.022, 0.005, 0.01]], [2.1, [-0.01, -0.025, 0]], [2.7, [0, -0.013, 0]]],
  pelvis: [[0.3, [14, -4, 0]], [0.6, [-3, 0, 0]], [0.94, [5, 0, -1]], [1.22, [-2, 5, -3]], [1.52, [4, 0, 0]], [1.78, [-1, -9, 2]], [2.15, [1, -5, 0]]],
  chest: [[0.32, [13, 2, 0]], [0.64, [-13, 0, 0]], [0.98, [-2, 0, 0]], [1.26, [-12, 6, 4]], [1.56, [-3, 0, 0]], [1.82, [-10, -4, -4]], [2.3, [1, 2, 0]], [2.75, [-2, 3, 0]]],
  head: [[0.26, [-12, 2, 0]], [0.62, [-10, 2, 0]], [0.96, [-2, 2, 0]], [1.24, [-11, 4, 3]], [1.54, [-3, 2, 0]], [1.8, [-9, 0, -3]], [2.25, [5, 3, 1]], [2.7, [1, 3, 0]]],
  R: [
    [0.3, fist(-1, [0.27, -0.56, 0.24], 0.85, LOW)], [0.62, fist(-1, [0.32, 0.9, 0.14])], [0.94, fist(-1, [0.42, 0.42, 0.36])], [1.2, fist(-1, [0.3, 0.9, 0.16])],
    [1.5, fist(-1, [0.42, 0.45, 0.36])], [1.76, fist(-1, [0.34, 0.88, 0.16])], [2.02, fist(-1, [0.36, 0.5, 0.44], 0.6, [0.9, -0.5, 0])],
    [2.32, right([0.28, -0.38, 0.5], 16, 20, 0.32, [0.6, -0.7, -0.3])], [2.64, hangs(-1, 0.22, 0.17, 7)], [2.88, hangs(-1, 0.2, 0.09, -10)],
  ],
  L: [
    [0.33, fist(1, [0.27, -0.58, 0.22], 0.85, LOW)], [0.68, fist(1, [0.34, 0.88, 0.12])], [1, fist(1, [0.44, 0.36, 0.38])], [1.27, fist(1, [0.32, 0.9, 0.12])],
    [1.56, fist(1, [0.44, 0.4, 0.38])], [1.82, fist(1, [0.38, 0.85, 0.14])], [2.1, fist(1, [0.38, 0.42, 0.46], 0.6, [0.9, -0.5, 0])],
    [2.4, left([0.29, -0.44, 0.48], 16, 20, 0.32, [0.6, -0.7, -0.3])], [2.72, hangs(1, 0.22, 0.17, 7)], [2.96, hangs(1, 0.2, 0.1, -10)],
  ],
}, 3.2);

/** The right hand comes down on the left one, which goes a little to meet it. `open`: how far they are from each other. */
const claps = (open: number): Pick<Pose, "L" | "R"> => ({
  L: { from: "shoulder", at: [-0.185 + 0.075 * open, -0.3 - 0.045 * open, 0.56 + 0.04 * open], elbow: [0.6, -0.85, -0.1], fingers: [-0.35 + 0.08 * open, 0.45, 0.82], palm: [-0.65, 0.55, -0.5], curl: 0.1 + 0.04 * open },
  R: open
    ? { from: "shoulder", at: [0.25 - 0.19 * open, -0.28 + 0.14 * open, 0.55 - 0.075 * open], elbow: [-0.7, -0.75, -0.1], fingers: [0.3 - 0.1 * open, 0.85, 0.45 + 0.05 * open], palm: [0.65, -0.55, 0.5], curl: 0.1 + 0.08 * open }
    : { from: "otherHand", at: [-0.062, 0, 0], rest: "hand", elbow: [-0.7, -0.75, -0.1], fingers: [0.3, 0.85, 0.45], palm: [0.65, -0.55, 0.5], curl: 0.08 },
});
/** Six times, not quite evenly: when the hands meet, and how far they have been apart before. */
const MEET: [t: number, open: number][] = [[0.52, 1.25], [0.82, 1.1], [1.11, 1.2], [1.4, 1], [1.7, 1.05], [2.02, 0.85]];
const CLAP_LONG = 3;
const clapping = trunkOf({
  head: [[0.25, [4, 2, 0]], [0.54, [-1, 2, 3]], [0.68, [-4, 2, 3]], [0.84, [0, 3, 4]], [0.98, [-3, 4, 4]], [1.14, [0, 5, 3]], [1.44, [-1, 6, -1]], [1.74, [1, 4, -4]], [2.05, [3, 2, -4]], [2.5, [3, 3, 0]]],
  chest: [[0.3, [-3.5, 3, 0]], [0.54, [0, 2, 1]], [0.68, [-2.5, 2, 2]], [0.84, [0, 2, 2]], [0.97, [-2, 3, 2]], [1.13, [0, 4, 1]], [1.26, [-2, 4, 0]], [1.42, [0, 5, -1]], [1.72, [0, 4, -2]], [2.04, [0.5, 3, -2]], [2.5, [-2, 3, 0]]],
  pelvis: [[0.8, [0, -5, -1.5]], [1.7, [0, -4, 2]], [2.5, [0, -5, 0.5]]],
  hips: [[0.35, [0.004, -0.016, 0]], [0.8, [0.016, -0.012, 0.004]], [1.7, [-0.02, -0.012, 0.004]], [2.5, [-0.004, -0.014, 0]]],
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

export const PEOPLE: readonly Entry[] = [
  { id: "wave-1", name: { en: "Wave", vi: "Vẫy tay" }, order: 13000, is: { keys: WAVE }, from: OURS },
  { id: "bow-1", name: { en: "Bow", vi: "Cúi chào" }, order: 14000, is: { keys: BOW }, from: OURS },
  { id: "nod-1", name: { en: "Nod", vi: "Gật đầu" }, order: 37000, is: { keys: NOD }, from: OURS },
  { id: "shake-head-1", name: { en: "Shake the head", vi: "Lắc đầu" }, order: 38000, is: { keys: SHAKE }, from: OURS },
  { id: "point-out-1", name: { en: "Point something out", vi: "Chỉ về phía trước" }, order: 39000, is: { keys: POINT }, from: OURS },
  { id: "clap-1", name: { en: "Clap", vi: "Vỗ tay" }, order: 40000, is: { keys: CLAP }, from: OURS },
  { id: "hooray-1", name: { en: "Cheer", vi: "Hò reo" }, order: 41000, is: { keys: HOORAY }, from: OURS },
  { id: "shrug-shoulders-1", name: { en: "Shrug the shoulders", vi: "Nhún vai một cái" }, order: 45000, is: { keys: SHRUG }, from: OURS },
];
