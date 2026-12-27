// A plain seat for a character that sits: it stands where this body needs it. Its top is the underside of the thighs, read off
// the skin, and it ends before the calves.
import { placeOf, type Body, type Carried, type Spot } from "./body";
import * as T from "three";
import { SIDES, type Human } from "./human";

/** A block with round edges, in the character's own metres: over a sharp one a coat of a few bones is laid through the edge. */
export interface Seat {
  top: number;
  /** From the back to the front, and half its width. */
  z: readonly [back: number, front: number];
  wide: number;
  /** The radius of its edges. */
  round: number;
}
/** How far a place is from a thing, less than nothing inside, and the way out of it. */
export interface Outside {
  far: number;
  way: T.Vector3;
}
/** What gets into a seat leaves on the nearest side, but never into the floor. */
export function outOf({ top, z: [back, front], wide, round }: Seat, p: T.Vector3): Outside {
  const over = new T.Vector3(Math.abs(p.x) - wide, p.y - top, Math.max(back - p.z, p.z - front)).addScalar(round),
    sides = new T.Vector3(Math.sign(p.x) || 1, 1, p.z - front > back - p.z ? 1 : -1),
    out = over.clone().max(new T.Vector3());
  if (out.lengthSq()) return { far: out.length() - round, way: out.multiply(sides).normalize() };
  const nearest = over.x > over.y ? (over.x > over.z ? "x" : "z") : over.y > over.z ? "y" : "z";
  return { far: over[nearest] - round, way: new T.Vector3().setComponent("xyz".indexOf(nearest), sides[nearest]) };
}
/** The same with a wall behind the character. */
export const outOfWall = (wall: number, p: T.Vector3): Outside => ({ far: p.z - wall, way: new T.Vector3(0, 0, 1) });
const undersides = new WeakMap<Body, Spot[]>();
/** The skin that goes with the thighs and lies nearest round them: a wide skirt hangs further out, beside the seat, and a coat's
 *  tail hangs on the hips. */
export function underside(body: Body): Spot[] {
  let is = undersides.get(body);
  if (is) return is;
  const spots: { spot: Spot; along: number; far: number }[] = [],
    p = new T.Vector3();
  for (const side of SIDES) {
    const upper: Human = `${side}UpperLeg`,
      thigh = new T.Line3(body.at.get(upper)!, body.at.get(`${side}LowerLeg`)!);
    body.skin(
      (main) => main === upper,
      ({ main: _, ...spot }) => {
        const along = thigh.closestPointToPointParameter(spot.at, false);
        if (along < 0.75) spots.push({ spot, along, far: thigh.at(along, p).distanceTo(spot.at) });
      },
    );
  }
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
  return { top: under(body, carried) ?? hip.y - 0.07 * k, z: [hip.z - 0.17 * k, knee - 0.15 * k], wide: 0.24 * k, round: 0.07 * k };
}
