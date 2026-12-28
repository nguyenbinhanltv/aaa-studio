// A body that does not stand on its feet alone: it kneels, sits or lies on the floor, or leans on a wall. A text says about how
// high its hips are; how thick a thigh is and how a shoe lies on its side is another matter on every body. So the hips go down
// until the skin meets the floor, and the wall stands where the back is.
import * as T from "three";
import { carry, moved, placeOf, type Body, type Carried, type Frame, type Spot } from "./body";
import { runs } from "./curve";
import { SIDES, type Human, type Side } from "./human";
import { shoesOf, shoeTurns, stand, type Standing } from "./solve";
import type { Leg, Pose } from "./text";

/** What can lie on the floor: each a bone, and the joint where it ends. */
const PARTS: readonly (readonly [Human, Human])[] = [
  ["hips", "spine"], ["spine", "chest"], ["chest", "neck"], ["upperChest", "neck"],
  ...SIDES.flatMap((side) => [[`${side}UpperLeg`, `${side}LowerLeg`], [`${side}LowerLeg`, `${side}Foot`]] as [Human, Human][]),
];
const skins = new WeakMap<Body, Map<Human, Spot[]>>();
/** The skin that lies nearest round a bone. What is worn wide over it hangs further out, and is no part of the body. */
function skinsOf(body: Body) {
  let is = skins.get(body);
  if (is) return is;
  is = new Map();
  for (const [bone, end] of PARTS) {
    if (!body.at.has(bone)) continue;
    const line = new T.Line3(body.at.get(bone)!, body.at.get(end) ?? body.at.get("neck")!),
      p = new T.Vector3(),
      found: { spot: Spot; far: number }[] = [];
    body.skin(
      (main) => main === bone,
      ({ main: _, ...spot }) => void found.push({ spot, far: line.closestPointToPoint(spot.at, true, p).distanceTo(spot.at) }),
    );
    const far = found.map((spot) => spot.far).sort((a, b) => a - b),
      thick = far[Math.floor(far.length / 4)];
    is.set(bone, found.filter((spot) => spot.far < 1.6 * thick).map(({ spot }) => spot));
  }
  skins.set(body, is);
  return is;
}
/** Of a part a few spots may lie deeper: whoever lies on it is soft. */
const SOFT = 0.02;
function lowest(spots: readonly Spot[], carried: Carried, axis: "y" | "z") {
  const p = new T.Vector3(),
    all = spots.map((spot) => placeOf(spot, carried, p)[axis]).sort((a, b) => a - b);
  return all[Math.floor(all.length * SOFT)] ?? Infinity;
}
/** How high trunk and legs are over the floor in a frame, the lowest of them; null when no skin says it. */
export function overFloor(body: Body, carried: Carried): number | null {
  const low = Math.min(...[...skinsOf(body).values()].map((spots) => lowest(spots, carried, "y")));
  return Number.isFinite(low) ? low : null;
}
/** So low is a knee, a hip or the back of whoever lies, kneels or sits on the floor, and so near is the skin: metres on a leg of the
 *  texts. */
const LOW = { joint: 0.17, skin: 0.005 };
/** When trunk or legs are on the floor, which is at 0, in a recorded motion: no file says it. */
export function downIn(body: Body, frames: readonly Frame[]): [number, number][] {
  const { k } = body,
    joints = (["hips", "chest", "leftLowerLeg", "rightLowerLeg"] as const).filter((bone) => body.at.has(bone)),
    down = frames.map((frame) => joints.some((bone) => frame.at.get(bone)!.y < LOW.joint * k) && (overFloor(body, carry(body, frame)) ?? Infinity) < LOW.skin * k);
  return runs(down, (is) => is);
}
/** Where the back is, and with `all` whatever is furthest back, hands and shoes too. */
export function backOf(body: Body, carried: Carried, all = false): number | null {
  const own = skinsOf(body),
    parts = all ? [...own.values(), ...SIDES.flatMap((side) => [body.hands[side], body.soles[side]])] : (["hips", "spine", "chest", "upperChest"] as const).map((bone) => own.get(bone) ?? []),
    back = Math.min(...parts.map((spots) => lowest(spots, carried, "z")));
  return Number.isFinite(back) ? back : null;
}

/** How thick a leg is at the ankle: half of it lies under the joint when shin and foot lie on the floor. A long robe hangs on the
 *  shin too, and is no part of it; with its `hem` counted all the same the foot lies too high. */
function thickAt(body: Body, side: Side, hem: boolean) {
  const ankle = body.at.get(`${side}Foot`)!,
    far: number[] = [];
  body.skin(
    (main) => main === `${side}LowerLeg`,
    ({ at }) => {
      const wide = Math.hypot(at.x - ankle.x, at.z - ankle.z);
      if (Math.abs(at.y - ankle.y) < 0.08 * body.k && (hem || wide < 0.09 * body.k)) far.push(wide);
    },
  );
  return far.sort((a, b) => a - b)[Math.floor(far.length * 0.8)] ?? 0;
}
const feet = new WeakMap<Body, Record<Side, { thick: number; hemmed: number; spots: Spot[] }>>();
/** The skin of a foot, read once. */
function footOf(body: Body, side: Side) {
  let is = feet.get(body);
  if (!is) {
    const read = (own: Side) => {
      const ofFoot = (bone: Human) => bone === `${own}Foot` || bone === `${own}Toes`,
        spots: Spot[] = [];
      body.skin(ofFoot, (spot) => {
        // What the shin carries of a careless shoe goes with the foot here.
        const on = spot.on.filter(([bone]) => ofFoot(bone)),
          sum = on.reduce((all, [, weight]) => all + weight, 0);
        spots.push({ ...spot, on: on.map(([bone, weight]) => [bone, weight / sum]) });
      });
      return { thick: thickAt(body, own, false), hemmed: thickAt(body, own, true), spots };
    };
    feet.set(body, (is = { left: read("left"), right: read("right") }));
  }
  return is[side];
}
/** How high the ankle of a foot is that lies on the floor, turned as the text says, in the metres of the texts. */
export function lying(body: Body, side: Side, leg: Leg, hem = false) {
  const foot: Human = `${side}Foot`,
    toes: Human = `${side}Toes`,
    [turn, bent] = shoeTurns(body, side, leg),
    has = body.at.has(toes),
    frame = {
      turn: new Map<Human, T.Quaternion>([[foot, turn], ...(has ? [[toes, bent] as const] : [])]),
      at: new Map<Human, T.Vector3>([[foot, new T.Vector3()], ...(has ? [[toes, body.offset.get(toes)!.clone().applyQuaternion(turn)] as const] : [])]),
    },
    carried = moved(body, frame, frame.turn.keys()),
    { thick, hemmed, spots } = footOf(body, side),
    p = new T.Vector3();
  return Math.max(hem ? hemmed : thick, ...spots.map((spot) => -placeOf(spot, carried, p).y)) / body.k;
}

/** How high the hips are, as a text says it, when trunk or legs just meet the floor. */
export function lowOn(pose: Omit<Pose, "L" | "R">, body: Body): number {
  const [x, about, z] = pose.hips,
    // Where the soles stand is the floor.
    floor = body.at.get("leftFoot")!.y - shoesOf(body).shoes.left.ankle * body.k,
    high = (y: number) => {
      const over = overFloor(body, carry(body, armless(stand({ ...pose, hips: [x, y, z] }, body))));
      return over === null ? null : over - floor;
    };
  // A knee goes down by less than the hips do, or by more.
  let y = about,
    over = high(y),
    slope = 1;
  for (let i = 0; i < 12 && over !== null && Math.abs(over) > 2e-4; i++) {
    const by = -over / body.k / slope,
      next: number | null = high(y + by);
    if (next === null) break;
    if (Math.abs(by) > 1e-5) slope = Math.max(0.3, Math.min(3, (next - over) / body.k / by));
    y += by;
    over = next;
  }
  return y;
}
/** The pose with its feet laid down, or against the wall, and its hips as low as the floor lets them. `hem`: as lying() has it. */
export function settled(pose: Pose, body: Body, hem = false): Pose {
  const leg = (is: Leg, side: Side): Leg => {
      if (is.lies && is.ankle && !pose.wall) return { ...is, ankle: [is.ankle[0], lying(body, side, is, hem), is.ankle[2]] };
      // On a high heel the foot stands steeply already.
      return is.pitch ? { ...is, pitch: Math.min(is.pitch, 88 - shoesOf(body).shoes[side].heeled) } : is;
    },
    laid = { ...pose, l: leg(pose.l, "left"), r: leg(pose.r, "right") };
  if (pose.wall) {
    const carried = carry(body, armless(stand(laid, body))),
      wall = backOf(body, carried);
    if (wall === null) return laid;
    const leans = (is: Leg, side: Side): Leg => {
      if (!is.lies || !is.ankle) return is;
      const [x, y, z] = is.ankle;
      return { ...is, ankle: [x, y, z - (lowest(body.soles[side], carried, "z") - wall) / body.k] };
    };
    return { ...laid, l: leans(laid.l, "left"), r: leans(laid.r, "right") };
  }
  return pose.down ? { ...laid, hips: [pose.hips[0], lowOn(laid, body), pose.hips[2]] } : laid;
}
/** Trunk and legs alone, the arms wherever that takes them. */
export function armless(on: Standing): Standing {
  for (const bone of on.body.at.keys()) if (!on.turn.has(bone)) on.set(bone, on.turn.get(on.body.up.get(bone)!)!);
  return on;
}
