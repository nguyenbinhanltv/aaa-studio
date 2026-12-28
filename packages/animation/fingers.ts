// How the fingers of a hand close.
import * as T from "three";
import { FINGERS, JOINTS, THUMB, type Human, type Side } from "./human";
import type { HandShape } from "./text";

const RAD = Math.PI / 180;

/** How far each finger is closed, 0 flat to 1 a fist, and how far the four stand apart, 0 to 1. */
export const CLOSED = ["thumb", "index", "middle", "ring", "little", "apart"] as const;
export type Closed = Record<(typeof CLOSED)[number], number>;
/** All fingers alike. */
export const alike = (curl: number): Closed => ({ thumb: curl, index: curl, middle: curl, ring: curl, little: curl, apart: 0 });
const SHAPES: Record<HandShape, Closed> = {
  point: { thumb: 0.8, index: 0.03, middle: 0.88, ring: 0.94, little: 0.95, apart: 0 },
  two: { thumb: 1, index: 0.02, middle: 0.03, ring: 0.9, little: 0.92, apart: 1 },
  thumb: { thumb: -0.35, index: 0.96, middle: 0.97, ring: 0.97, little: 0.96, apart: 0 },
  spread: { thumb: -0.1, index: 0.04, middle: 0.06, ring: 0.08, little: 0.06, apart: 1 },
  // A hilt lies across the palm, from the second joint of the first finger to the heel of the hand: the outer fingers lie on it and not in it.
  grip: { thumb: 0.85, index: 0.78, middle: 0.9, ring: 0.88, little: 0.78, apart: 0 },
};
export const closedAs = ({ shape, curl = 0.28 }: { shape?: HandShape; curl?: number }): Closed => (shape ? SHAPES[shape] : alike(curl));

/** How far each of the four goes to the side of the little finger when they stand apart, degrees. */
const APART = { Index: -11, Middle: -1, Ring: 7, Little: 16 } as const;

/** Each joint against the hand. */
export function fingersOf(side: Side, closed: Closed): [Human, T.Quaternion][] {
  const sg = side === "left" ? 1 : -1,
    bent = (yaw: number, down: number) => new T.Quaternion().setFromEuler(new T.Euler(0, sg * yaw * RAD, -sg * down * RAD, "YXZ")),
    { thumb } = closed;
  return [
    ...FINGERS.flatMap((finger) => {
      const curl = closed[finger.toLowerCase() as "index"];
      let sum = 0;
      return JOINTS.map((joint, i): [Human, T.Quaternion] => [`${side}${finger}${joint}`, bent(APART[finger] * closed.apart, (sum += [78, 98, 62][i] * curl))]);
    }),
    // At rest the thumb stands off to the side; it comes to the fingers and under the palm as they close.
    ...THUMB.map((joint, i): [Human, T.Quaternion] => [`${side}Thumb${joint}`, bent([6 + 10 * thumb, 12 + 30 * thumb, 18 + 52 * thumb][i], [10 + 10 * thumb, 14 + 22 * thumb, 18 + 30 * thumb][i])]),
  ];
}
