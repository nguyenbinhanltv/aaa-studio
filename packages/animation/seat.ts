// A plain seat for a character that sits: it stands where this body needs it. Its top is the underside of the thighs, read off
// the skin, and it ends before the calves.
import { placeOf, type Body, type Carried, type Spot } from "./body";
import * as T from "three";
import { SIDES, type Human } from "./human";

/** A box, in the character's own metres. */
export interface Seat {
  top: number;
  /** From the back to the front, and half its width. */
  z: readonly [back: number, front: number];
  wide: number;
}
const undersides = new WeakMap<Body, Spot[]>();
/** What lies nearest round the thighs and the hips behind them: a wide skirt hangs further out, and beside the seat. */
export function underside(body: Body): Spot[] {
  let is = undersides.get(body);
  if (is) return is;
  const thighs = SIDES.map((side) => new T.Line3(body.at.get(`${side}UpperLeg`)!, body.at.get(`${side}LowerLeg`)!)),
    p = new T.Vector3(),
    spots: { spot: Spot; along: number; far: number }[] = [];
  body.skin(
    (main) => main === "hips" || main.endsWith("UpperLeg"),
    ({ main, ...spot }) => {
      const thigh = thighs[main === "hips" ? +(spot.at.x < body.at.get("hips")!.x) : +main.startsWith("right")],
        along = thigh.closestPointToPointParameter(spot.at, false);
      if (along > -0.25 && along < 0.75) spots.push({ spot, along, far: thigh.at(along, p).distanceTo(spot.at) });
    },
  );
  const middle = spots.filter(({ along }) => along > 0.3 && along < 0.6).map(({ far }) => far).sort((a, b) => a - b),
    thick = middle[Math.floor(middle.length / 4)] ?? 0.065 * body.k;
  is = spots.filter(({ far }) => far < 1.5 * thick).map(({ spot }) => spot);
  undersides.set(body, is);
  return is;
}
/** The height under the thighs in a frame. A few spots may lie deeper: whoever sits is soft. */
export function under(body: Body, carried: Carried) {
  const p = new T.Vector3(),
    ys = underside(body).map((spot) => placeOf(spot, carried, p).y).sort((a, b) => a - b);
  return ys.length ? ys[Math.floor(ys.length * 0.02)] : null;
}
export function seatOf(body: Body, carried: Carried): Seat {
  const { k } = body,
    at = (bone: Human) => body.at.get(bone)!.clone().applyMatrix4(carried.get(bone)!),
    hip = at("leftUpperLeg").add(at("rightUpperLeg")).divideScalar(2),
    knee = Math.min(at("leftLowerLeg").z, at("rightLowerLeg").z);
  return { top: under(body, carried) ?? hip.y - 0.07 * k, z: [hip.z - 0.17 * k, knee - 0.09 * k], wide: 0.24 * k };
}
