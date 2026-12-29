import * as T from "three";
import { carry, placeOf, type Body, type Frame } from "./body";
import type { Motion } from "./clip";
import { inRange, type End, type GripKey, type Pin, type Point, type Range, type Spin } from "./edit";
import { HUMANS, type Human, type Side } from "./human";
import { armOf, bringTo, legOf } from "./limb";
import { Standing } from "./solve";
import { inHand, type InHand } from "./weapon";

export const sideOf = (bone: End): Side => bone.startsWith("left") ? "left" : "right";
export const limbOf = (bone: End) => (bone.endsWith("Hand") ? armOf : legOf)(sideOf(bone));
export const vector = (at: Point) => new T.Vector3(...at);
export const spin = (q: Spin) => new T.Quaternion(...q).normalize();
export const xyz = (v: T.Vector3): Point => [v.x, v.y, v.z];
export const xyzw = (q: T.Quaternion): Spin => [q.x, q.y, q.z, q.w];

/** Travel outside the mixer only. Motion.way already belongs to the hips. */
export const travel = (motion: Pick<Motion, "aside" | "speed">, t: number) => new T.Vector3((motion.aside ?? 0) * t, 0, motion.speed * t);

/** Splitting must not put a release and a second approach in the middle of a held limb.
 * Keep the uncut ease clock for an inside fade. A Neko tail stays at its original outer edge only. */
export function pinSection(pin: Pin, start: number, end: number, id = pin.id): Pin {
  const left = Math.max(0, start - pin.start), right = Math.max(0, pin.end - end);
  const section = { ...pin, id, start, end };
  if (pin.fade) section.inset = [(pin.inset?.[0] ?? 0) + left, (pin.inset?.[1] ?? 0) + right];
  if (pin.outside) section.outside = [left ? 0 : pin.outside[0], right ? 0 : pin.outside[1]];
  return section;
}

export function weightAt(range: Range & { fadeOut?: number; outside?: [number, number]; inset?: [number, number] }, t: number) {
  const { start, end, fade, outside } = range;
  if (!inRange(range, t)) {
    if (!outside) return 0;
    const before = t < start, width = outside[before ? 0 : 1];
    return width > 0 ? 1 - T.MathUtils.smoothstep(before ? start - t : t - end, 0, width) : 0;
  }
  if (range.fadeOut !== undefined) {
    const a = fade > 0 ? T.MathUtils.smoothstep(t - start, 0, fade) : 1;
    const b = range.fadeOut > 0 ? T.MathUtils.smoothstep(end - t, 0, range.fadeOut) : 1;
    return Math.min(a, b);
  }
  if (!fade) return 1;
  const from = start - (range.inset?.[0] ?? 0), to = end + (range.inset?.[1] ?? 0);
  return T.MathUtils.smoothstep(Math.min(t - from, to - t), 0, Math.min(fade, (to - from) / 2));
}

/** One owner per limb. A hard interval takes precedence over a neighbouring eased tail.
 * In a gap the stronger transition wins, in document order on a tie. */
export function lockAt(pins: readonly Pin[], bone: End, t: number) {
  let best: Pin | undefined, amount = 0;
  for (const p of pins) {
    if (p.bone !== bone) continue;
    if (inRange(p, t)) return p;
    if (!p.outside) continue;
    const value = weightAt(p, t);
    if (value > amount) { best = p; amount = value; }
  }
  return best;
}

/** Choose a point of the actual skinned sole. Keep this same point as the ankle turns, even when the toe lifts. */
export function contactOf(body: Body, frame: Frame, bone: End): Point {
  const spots = body.soles[sideOf(bone)];
  if (!bone.endsWith("Foot") || !spots.length) return [0, 0, 0];
  const carried = carry(body, frame);
  const points = spots.map((spot) => placeOf(spot, carried, new T.Vector3()));
  const low = Math.min(...points.map((p) => p.y));
  const touching = points.filter((p) => p.y < low + 0.0015);
  const middle = touching.reduce((total, p) => total.add(p), new T.Vector3()).divideScalar(touching.length);
  return xyz(middle.sub(frame.at.get(bone)!).applyQuaternion(frame.turn.get(bone)!.clone().invert()));
}

export function localOf(body: Body, frame: Frame, bone: Human) {
  const parent = body.up.get(bone);
  const q = frame.turn.get(bone)!.clone();
  return parent ? q.premultiply(frame.turn.get(parent)!.clone().invert()) : q;
}

/** Pins live in world, hips or prop space. Compute the parent's transform once for position, rotation and pole. */
function spaceOf(body: Body, frame: Frame, space: Pin["space"], distance: T.Vector3, prop?: InHand) {
  if (space === "hips") return { p: frame.at.get("hips")!, q: frame.turn.get("hips")!, k: 1 };
  if (space === "prop") {
    if (!prop) throw Error("The prop is not held");
    const hand: Human = `${prop.hand}Hand`;
    const carried = carry(body, frame).get(hand)!.clone().multiply(prop.rest);
    const p = new T.Vector3(), q = new T.Quaternion(), scale = new T.Vector3();
    carried.decompose(p, q, scale);
    return { p, q, k: scale.x };
  }
  return { p: distance.clone().negate(), q: new T.Quaternion(), k: 1 };
}

export const propOf = (body: Body, g: GripKey) => g.hand === "away" ? undefined : inHand(body, g.hand, g.turn && {
  hand: g.hand, turn: g.turn, at: [0, 0, 0], drawn: [[0, 36000]],
});

/** The hand carrying the prop is solved first. The other hand can therefore follow the prop without a cycle. */
export function supportOf(g: GripKey, end: number): Pin | undefined {
  if (!g.support || g.hand === "away") return;
  return { id: "support", bone: g.hand === "left" ? "rightHand" : "leftHand", space: "prop", tip: [0, 0, 0],
    target: g.support, start: g.time, end, fade: 0 };
}

export function targetOf(body: Body, frame: Frame, pin: Pin, distance: T.Vector3, prop?: InHand) {
  const { p, q, k } = spaceOf(body, frame, pin.space, distance, prop);
  const point = (v: Point) => vector(v).multiplyScalar(k).applyQuaternion(q).add(p);
  return { target: point(pin.target), pole: pin.pole && point(pin.pole), turn: pin.turn && spin(pin.turn).premultiply(q) };
}

/** Inverse of targetOf, shared by capture, pointer movement and changing an existing pin's space. */
export function intoPinSpace(body: Body, frame: Frame, space: Pin["space"], distance: T.Vector3, prop?: InHand) {
  const { p, q, k } = spaceOf(body, frame, space, distance, prop);
  if (!(k > 0)) throw Error("Invalid pin scale");
  const back = q.clone().invert();
  return {
    point: (v: T.Vector3) => xyz(v.clone().sub(p).applyQuaternion(back).divideScalar(k)),
    turn: (r: T.Quaternion) => xyzw(r.clone().premultiply(back).normalize()),
  };
}

/** Keep the actual goal, including unreachable goals, and the original sole or joint offset. */
export function rebasePin(body: Body, frame: Frame, pin: Pin, space: Pin["space"], distance: T.Vector3, prop?: InHand): Pin {
  if (space === pin.space) return pin;
  const goal = targetOf(body, frame, pin, distance, prop);
  const local = intoPinSpace(body, frame, space, distance, prop);
  return { ...pin, space, target: local.point(goal.target),
    ...(goal.turn && { turn: local.turn(goal.turn) }),
    ...(goal.pole && { pole: local.point(goal.pole) }) };
}

export function anchorOf(frame: Frame, { bone, tip }: Pick<Pin, "bone" | "tip">) {
  return vector(tip).applyQuaternion(frame.turn.get(bone)!).add(frame.at.get(bone)!);
}

export function pinAt(body: Body, frame: Frame, distance: T.Vector3, bone: End, range: Range, id: string, space: Pin["space"] = "world", prop?: InHand): Pin {
  const tip = contactOf(body, frame, bone);
  const local = intoPinSpace(body, frame, space, distance, prop);
  const target = local.point(anchorOf(frame, { bone, tip }));
  const turn = local.turn(frame.turn.get(bone)!);
  return { id, bone, target, tip, turn, space, ...range };
}

export interface Residual {
  id: string;
  bone: End;
  frame: number;
  mm: number;
  degrees: number | null;
  reach: "near" | "far" | "within";
  weight: number;
  actual: Point;
  goal: Point;
}

/** Fractions of the full-lock tolerances. An unrequested orientation is never reported as zero degrees. */
export const pinError = (r: Residual) => Math.max(r.mm / 2, (r.degrees ?? 0) / 0.5);

/** The inspector and a program reading its proposal must pick the same failing sample, including a bad angle. */
export function worstLocks(readings: readonly Residual[]) {
  const byPin = new Map<string, Residual>();
  let worst: Residual | undefined;
  for (const r of readings) {
    if (r.weight < 0.999) continue;
    const last = byPin.get(r.id);
    if (last && pinError(last) >= pinError(r)) continue;
    byPin.set(r.id, r);
    if (!worst || pinError(worst) < pinError(r)) worst = r;
  }
  return { byPin, worst };
}

/** Replace only this limb. All relatives below a locked wrist/ankle follow its rotation, retaining their own local keys. */
export function solvePin(on: Standing, pin: Pin, distance: T.Vector3, frame: number, weight: number, prop?: InHand): Residual {
  const { body } = on, { bone } = pin;
  const { target, turn, pole } = targetOf(body, on, pin, distance, prop);
  const limb = limbOf(bone), [upper, lower] = limb.bones;
  const was = on.turn.get(bone)!;
  const aim = turn ? was.clone().slerp(turn, weight) : was;
  const goal = anchorOf(on, pin).lerp(target, weight).sub(vector(pin.tip).applyQuaternion(aim));
  const d = on.place(upper).distanceTo(goal), a = on.length(lower), b = on.length(bone);
  const reach = d < Math.abs(a - b) - 1e-7 ? "near" : d > a + b + 1e-7 ? "far" : "within";
  const mid = on.place(lower).clone();
  bringTo(on, limb, goal, 1, { pole: pole && mid.lerp(pole, weight) });
  on.turn.set(bone, aim);
  // Read back the joint positions from rotations and the rig's actual offsets. The requested goal is not a measurement.
  on.at.delete(lower);
  on.at.delete(bone);
  on.place(lower);
  on.place(bone);
  const follow = aim.clone().multiply(was.clone().invert());
  const moved = new Set<Human>([bone]);
  for (const child of HUMANS) {
    const parent = body.up.get(child);
    if (!parent || !moved.has(parent)) continue;
    moved.add(child);
    on.at.delete(child);
    on.set(child, on.turn.get(child)!.clone().premultiply(follow));
  }
  const point = anchorOf(on, pin);
  return { id: pin.id, bone, frame, mm: point.distanceTo(target) * 1000, degrees: turn ? aim.angleTo(turn) * T.MathUtils.RAD2DEG : null,
    reach, weight, actual: xyz(point.add(distance)), goal: xyz(target.add(distance)) };
}
