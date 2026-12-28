// What a body does that only stands, sits or listens: it breathes, its weight goes over from one leg to the other, and its eyes
// go a little about. Each on a time of its own, so that nobody sees where it begins again.
import { onItsFeet, type Arm, type Held, type Pose, type V3 } from "./text";

/** A breath is 2.4 s long. A held pose comes round again after two of them. */
const BREATH = 144;
export const BREATHS = 2 * BREATH;

const plus = (a: V3 = [0, 0, 0], b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** So many times round in a loop, at the part `ph` of it. */
const wave = (times: number, ph: number, late = 0) => Math.sin(Math.PI * 2 * (times * ph - late));

/** Two breaths, the weight over to one leg and to the other, and the eyes a little about: on top of the pose as it is written. */
export function breathing({ pose, sway = 0.3 }: Held) {
  return (ph: number): Pose => {
    const breath = wave(2, ph),
      after = wave(2, ph, 0.09),
      over = wave(1, ph) * sway,
      follows = wave(1, ph, 0.06) * sway;
    /** A hanging arm is lifted by the breath and trails behind the weight. */
    const hangs = (arm: Arm, sg: number): Arm =>
      arm.from === "shoulder" && arm.wrist
        ? {
            ...arm,
            at: plus(arm.at, [sg * 0.008 * after, 0.008 * after, sg * 0.012 * follows]),
            wrist: { roll: arm.wrist.roll + after, bend: [arm.wrist.bend[0] - 1.5 * after, arm.wrist.bend[1]] },
          }
        : arm;
    // Whoever sits or leans breathes with the chest alone.
    const free = +onItsFeet(pose);
    return {
      ...pose,
      hips: plus(pose.hips, [0.028 * over * free, -0.003 * breath * free, 0.004 * follows * free]),
      pelvis: plus(pose.pelvis, [0.4 * breath * free, 1.5 * over * free, -2.6 * over * free]),
      chest: plus(pose.chest, [-1.3 * breath, 1.2 * follows, 3.1 * follows]),
      head: plus(pose.head, [0.8 * after, -3.3 * wave(1, ph, -0.2), -1.2 * follows]),
      L: hangs(pose.L, 1),
      R: hangs(pose.R, -1),
    };
  };
}
/** What of that goes on in a loop of `n` frames that is written by its keys: it says itself where its weight and its eyes are. By
 *  how much each is moved in a frame, and how far a hanging hand goes to the outside, up and to the front, in lengths of the arm. */
export function breathOver(n: number) {
  const times = Math.max(1, Math.round(n / BREATH));
  return (i: number) => {
    const breath = wave(times, i / n),
      after = wave(times, i / n, 0.09),
      // Once more in the same time: the two never come together twice.
      about = wave(times + 1, i / n, 0.3);
    return { hips: -0.003 * breath, chest: [-1.3 * breath, 0, 0.5 * about], head: [0.8 * after, 1.1 * about, -0.5 * about], hand: [0.008 * after, 0.008 * after, 0.006 * about] } as const;
  };
}
