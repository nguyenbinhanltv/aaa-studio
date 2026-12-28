// A foot in the air, from where its shoe has left the floor to where it lands. It turns about the spot it left the floor with, and
// more and more about the one it will land on. Both stand still on the floor, so nothing slides while the shoe is near it.
import { ease, larger } from "./curve";
import { spotAt, standsOn, type Shoe } from "./shoe";

const RAD = Math.PI / 180;
/** Where the ankle is over the floor, in the metres of the texts, and how foot and toes are pitched. */
export interface Step {
  x: number;
  y: number;
  z: number;
  pitch: number;
  toes: number;
}
export interface Air {
  frames: number;
  /** Which way the foot points as it leaves and as it lands, degrees. */
  yaw: readonly [from: number, to: number];
  /** Its pitch from 0, where it leaves, to 1, where it lands. */
  pitch(w: number): number;
  /** How high it is carried over the floor. */
  lift(w: number): number;
  /** How far the toes are drawn up on the way, degrees. */
  up: number;
}
/** From 0 to 1 with a steady middle: under way after `RAMP` of the time, and slowing down for as long. */
const RAMP = 0.3;
const steady = (x: number) => {
  const t = Math.max(0, Math.min(1, Math.min(x, 1 - x) / RAMP)),
    way = t < 1 ? RAMP * (t ** 3 - t ** 4 / 2) : Math.min(x, 1 - x) - RAMP / 2,
    done = way / (1 - RAMP);
  return x < 0.5 ? done : 1 - done;
};

export function swingOf(shoe: Shoe, from: Step, to: Step, { frames, yaw, pitch: pitches, lift, up }: Air): (w: number) => Step {
  const { spot: leaves } = standsOn(shoe, from.pitch, from.toes),
    { spot: lands } = standsOn(shoe, to.pitch, to.toes),
    tip0 = spotAt(shoe, leaves, from.pitch, from.toes),
    heel0 = spotAt(shoe, lands, to.pitch, to.toes),
    turn = (deg: number) => ({ sin: Math.sin(deg * RAD), cos: Math.cos(deg * RAD) }),
    [a, b] = yaw.map(turn),
    // How far the toes hang back as the shoe leaves, and as it lands on them.
    [bent, meets] = [from, to].map(({ pitch, toes }) => pitch - toes);
  return (w) => {
    const pitch = pitches(w),
      toes = pitch - bent * (1 - ease(w / 0.3)) - meets * (1 - ease((1 - w) / 0.3)) - up * Math.sin(Math.PI * Math.min(1, w / 0.7)) ** 2,
      tip = spotAt(shoe, leaves, pitch, toes),
      heel = spotAt(shoe, lands, pitch, toes),
      way = steady(w),
      now = turn(yaw[0] + (yaw[1] - yaw[0]) * ease(w)),
      goes = (x: number, y: number, by: number) => (x - tip.z * by) * (1 - way) + (y - heel.z * by) * way,
      air = Math.sin(Math.PI * w),
      // Up at once and down at the last moment: over the floor before it moves on.
      clear = 0.012 * (1 - Math.exp((-w * frames) / 1.5)) * (1 - Math.exp((-(1 - w) * frames) / 1.5)),
      carried = larger(-tip.y, -heel.y, 0.03 * air ** 2) + clear + lift(w);
    return {
      x: goes(from.x + tip0.z * a.sin, to.x + heel0.z * b.sin, now.sin),
      y: larger(carried, clear - standsOn(shoe, pitch, toes).y, 0.012 * air ** 2),
      z: goes(from.z + tip0.z * a.cos, to.z + heel0.z * b.cos, now.cos),
      pitch,
      toes,
    };
  };
}
