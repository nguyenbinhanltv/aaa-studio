// The arms of a recorded motion on another body. They keep the turns they were recorded with, and are corrected only where this
// body asks for it: a hand that hangs goes round what is worn, and a wrist bends no further than a wrist goes.
import * as T from "three";
import { moved, type Body } from "./body";
import { clothesLine, handInside } from "./clothes";
import { round, softly } from "./curve";
import { HUMANS, SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { armOf, bringTo, wristIn } from "./limb";
import { WRIST, wristTurn, type Standing } from "./solve";
import { wayOut } from "./trunk";

/** Frames over which an arm makes room. */
const WIDE = 8;
/** An arm is never quite straight. */
export const STRETCH = 0.985;
const OF_HAND = Object.fromEntries(SIDES.map((side) => [side, HUMANS.filter((bone) => new RegExp(`^${side}(Thumb|Index|Middle|Ring|Little)`).test(bone))])) as Record<Side, Human[]>;

/** Gives every joint its place that has none. */
export function whole(on: Standing) {
  for (const bone of on.body.at.keys()) on.place(bone);
  return on;
}
/** Turns a hand, and its fingers with it. */
export function turnHand(on: Standing, side: Side, to: T.Quaternion) {
  const hand: Human = `${side}Hand`,
    by = to.clone().multiply(on.turn.get(hand)!.clone().invert());
  on.turn.set(hand, to.clone());
  for (const bone of OF_HAND[side]) {
    if (!on.body.at.has(bone)) continue;
    on.turn.get(bone)!.premultiply(by);
    on.at.delete(bone);
  }
}
/** Brings a hand to a place; it stays turned as it is. */
export function handTo(on: Standing, side: Side, ends: T.Vector3) {
  bringTo(on, armOf(side), ends, STRETCH);
  for (const bone of OF_HAND[side]) on.at.delete(bone);
}

/** Takes free hands out of leg, skirt and coat, and every arm out of trunk and head, on a body that is wider than the one they were
 *  recorded on. `free`: when a hand hangs or swings, `busy`: when it lies on something. */
export function clearArms(body: Body, on: readonly Standing[], free: Record<Side, Span[]>, busy: (i: number, side: Side) => boolean, loop: boolean) {
  const carries = [...new Set(body.clothes.flatMap((spot) => spot.on.map(([bone]) => bone)))],
    lines = body.clothes.length ? on.map((frame) => clothesLine(body, moved(body, whole(frame), carries))) : null,
    wide = SIDES.map((side) => ({ side, own: [...new Set(body.hands[side].flatMap((spot) => spot.on.map(([bone]) => bone)))] })),
    /** Moves a hand by these ways, and lets the arm come and go in some frames. Then it goes on the way it went last, as the hips
     *  are turned by now. */
    give = (side: Side, ways: (T.Vector3 | null)[]) => {
      const hips = on.map(({ turn }) => turn.get("hips")!),
        own = ways.map((way, i) => way?.clone().applyQuaternion(hips[i].clone().invert()));
      let last = own.find((way) => way);
      if (!last) return false;
      for (const [i, far] of round(ways.map((way) => way?.length() ?? 0), loop, (list) => softly(list, WIDE)).entries()) {
        last = own[i] ?? last;
        if (far > 1e-5) handTo(on[i], side, whole(on[i]).at.get(`${side}Hand`)!.clone().add(last.clone().applyQuaternion(hips[i]).setLength(far)));
      }
      return true;
    },
    clothes = (i: number, side: Side, own: Human[]) => {
      if (!lines || !free[side].some(([from, to]) => i >= from && i <= to)) return null;
      const frame = whole(on[i]),
        much = (handInside(body, moved(body, frame, own), lines[i], side) ?? -1) + CLEAR * body.k;
      return much > 0 ? frame.at.get(`${side}Hand`)!.clone().sub(frame.at.get("hips")!).setY(0).setLength(much) : null;
    };
  // A hand that is moved comes to another height, where the line is another one, and its wrist may have to bend less.
  easeWrists(on);
  for (let pass = 0, more = true; more && pass < 4; pass++) {
    more = false;
    for (const { side, own } of wide) {
      const cloth = give(side, on.map((_, i) => clothes(i, side, own))),
        trunk = give(side, on.map((frame, i) => (busy(i, side) ? null : wayOut(body, whole(frame), side))));
      more ||= cloth || trunk;
    }
    if (more) easeWrists(on);
  }
}
/** So far from the cloth, metres on a leg of the texts. */
const CLEAR = 0.004;

/** Bends no wrist further than it goes. The turn about the forearm is followed from frame to frame, since half a turn more or less
 *  is another hand. */
export function easeWrists(on: readonly Standing[]) {
  for (const side of SIDES) {
    let was: Rolls = { hand: 0, lower: 0 };
    for (const frame of on) was = easeWrist(whole(frame), side, was);
  }
}
/** How far hand and forearm were turned about the forearm the frame before, in degrees. */
interface Rolls {
  hand: number;
  lower: number;
}
export function easeWrist(frame: Standing, side: Side, was: Rolls = { hand: 0, lower: 0 }): Rolls {
  const hand: Human = `${side}Hand`,
    lower: Human = `${side}LowerArm`,
    near = (now: number, before: number) => now - Math.round((now - before) / 360) * 360,
    { fore, wrist, own } = wristIn(side, [frame.at.get(`${side}UpperArm`)!, frame.at.get(lower)!, frame.at.get(hand)!], (bone) => frame.turn.get(bone)!),
    is = { hand: near(wrist.roll, was.hand), lower: near(own.roll, was.lower) },
    roll = within(is.hand, WRIST.roll),
    front = within(wrist.bend[1], WRIST.side),
    much = Math.hypot(wrist.bend[0], front),
    less = much ? within(much, WRIST.bend) / much : 1,
    turned = within(is.lower, WRIST.roll);
  if (Math.abs(turned - own.roll) > 1e-3) frame.turn.set(lower, fore.clone().multiply(wristTurn({ roll: turned, bend: own.bend }, side)));
  if (Math.abs(roll - wrist.roll) + Math.abs(front - wrist.bend[1]) + Math.abs(less - 1) > 1e-3) turnHand(frame, side, fore.clone().multiply(wristTurn({ roll, bend: [wrist.bend[0] * less, front * less] }, side)));
  return is;
}
/** As it is, and never quite over `most`: the last degrees come slowly. */
function within(x: number, most: number) {
  const soft = 3,
    free = most - soft;
  return Math.abs(x) < free ? x : Math.sign(x) * (free + soft * Math.tanh((Math.abs(x) - free) / soft));
}
