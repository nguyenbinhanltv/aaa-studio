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

/** Takes free hands out of leg, skirt and coat. */
export function clearClothes(body: Body, on: readonly Standing[], free: Record<Side, Span[]>, loop: boolean) {
  if (!body.clothes.length) return;
  const carries = [...new Set(body.clothes.flatMap((spot) => spot.on.map(([bone]) => bone)))],
    lines = on.map((frame) => clothesLine(body, moved(body, whole(frame), carries)));
  // A sleeve or a hand that is moved comes to another height, where the line is another one.
  for (let pass = 0; pass < 3; pass++)
    for (const side of SIDES) {
      const own = [...new Set(body.hands[side].flatMap((spot) => spot.on.map(([bone]) => bone)))],
        need = on.map((frame, i) => {
          if (!free[side].some(([from, to]) => i >= from && i <= to)) return 0;
          return Math.max(0, (handInside(body, moved(body, whole(frame), own), lines[i], side) ?? -1) + CLEAR * body.k);
        });
      if (!need.some((much) => much)) continue;
      for (const [i, much] of round(need, loop, (list) => softly(list, WIDE)).entries()) {
        if (much < 1e-5) continue;
        const hand = on[i].place(`${side}Hand`).clone(),
          out = hand.clone().sub(on[i].place("hips")).setY(0).normalize();
        handTo(on[i], side, hand.addScaledVector(out, much));
      }
    }
}
/** So far from the cloth, metres on a leg of the texts. */
const CLEAR = 0.004;

/** Bends no wrist further than it goes. The turn about the forearm is followed from frame to frame, since half a turn more or less
 *  is another hand. */
export function easeWrists(on: readonly Standing[]) {
  for (const side of SIDES) {
    const hand: Human = `${side}Hand`,
      lower: Human = `${side}LowerArm`,
      was = { hand: 0, lower: 0 },
      near = (now: number, before: number) => now - Math.round((now - before) / 360) * 360;
    for (const frame of on) {
      const { fore, wrist, own } = wristIn(side, [frame.place(`${side}UpperArm`), frame.place(lower), frame.place(hand)], (bone) => frame.turn.get(bone)!);
      was.hand = near(wrist.roll, was.hand);
      was.lower = near(own.roll, was.lower);
      const roll = within(was.hand, WRIST.roll),
        front = within(wrist.bend[1], WRIST.side),
        much = Math.hypot(wrist.bend[0], front),
        less = much ? within(much, WRIST.bend) / much : 1,
        turned = within(was.lower, WRIST.roll);
      if (Math.abs(turned - own.roll) > 1e-3) frame.turn.set(lower, fore.clone().multiply(wristTurn({ roll: turned, bend: own.bend }, side)));
      if (Math.abs(roll - wrist.roll) + Math.abs(front - wrist.bend[1]) + Math.abs(less - 1) > 1e-3) turnHand(frame, side, fore.clone().multiply(wristTurn({ roll, bend: [wrist.bend[0] * less, front * less] }, side)));
    }
  }
}
/** As it is, and never quite over `most`: the last degrees come slowly. */
function within(x: number, most: number) {
  const soft = 6,
    free = most - soft;
  return Math.abs(x) < free ? x : Math.sign(x) * (free + soft * Math.tanh((Math.abs(x) - free) / soft));
}
