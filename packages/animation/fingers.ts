// How the fingers of a hand close.
import * as T from "three";
import { FINGERS, JOINTS, THUMB, type Human, type Side } from "./human";

const RAD = Math.PI / 180;

/** Each joint against the hand. `curl`: 0 flat, 1 a fist. */
export function fingersOf(side: Side, curl: number): [Human, T.Quaternion][] {
  const sg = side === "left" ? 1 : -1,
    bent = (yaw: number, down: number) => new T.Quaternion().setFromEuler(new T.Euler(0, sg * yaw * RAD, -sg * down * RAD, "YXZ"));
  return [
    ...FINGERS.flatMap((finger) => {
      let sum = 0;
      return JOINTS.map((joint, i): [Human, T.Quaternion] => [`${side}${finger}${joint}`, bent(0, (sum += [78, 98, 62][i] * curl))]);
    }),
    // At rest the thumb stands off to the side; it comes to the fingers and under the palm as they close.
    ...THUMB.map((joint, i): [Human, T.Quaternion] => [`${side}Thumb${joint}`, bent([6 + 10 * curl, 12 + 30 * curl, 18 + 52 * curl][i], [10 + 10 * curl, 14 + 22 * curl, 18 + 30 * curl][i])]),
  ];
}
