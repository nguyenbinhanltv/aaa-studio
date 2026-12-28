// What a motion does with a body, in numbers: the page says them of the recording and of what became of it on another character.
// Both are measured alike, so that a fault the recording has itself is seen as its own.
import * as T from "three";
import { carry, moved, placeOf, type Body, type Carried, type Frame } from "./body";
import type { Motion } from "./clip";
import { SIDES, type Human, type Side } from "./human";
import { wristIn } from "./limb";
import { WRIST } from "./solve";
import { FPS } from "./text";
import { wayOut } from "./trunk";

export interface Told {
  /** The furthest a planted foot slides within one stance, millimetres. */
  slides: number;
  /** How deep a sole goes under the floor, millimetres. */
  deep: number;
  /** How far a wrist is turned beyond what a wrist can do, degrees. */
  wrist: number;
  /** How deep a palm, a wrist or a forearm is in the trunk or the head, centimetres. */
  inside: number;
  /** How much the step of a joint changes from one frame to the next, centimetres on a leg of the texts. */
  jerks: number;
}
type Goes = Pick<Motion, "stands" | "speed" | "aside" | "loop">;
/** `floor`: its height in the axes of the body. */
export function toldOf(body: Body, frames: readonly Frame[], motion: Goes, floor: number): Told {
  const told: Told = { slides: 0, deep: 0, wrist: 0, inside: 0, jerks: jerksOf(body, frames.map((frame) => carry(body, frame)), motion.loop).reduce((most, { much }) => Math.max(most, much), 0) },
    more = (name: keyof Told, much: number) => (told[name] = Math.max(told[name], much));
  for (const side of SIDES) {
    const under = frames.map((frame) => soleUnder(body, frame, side)),
      ankle = (i: number) => frames[i].at.get(`${side}Foot`)!;
    under.forEach((spots, i) => more("deep", (floor - ankle(i).y - Math.min(...spots.map(({ y }) => y))) * 1000));
    more("slides", slidesOf(body, frames, motion, side, under));
    for (const frame of frames) {
      const { wrist, own } = wristIn(side, (["UpperArm", "LowerArm", "Hand"] as const).map((limb) => frame.at.get(`${side}${limb}`)!), (bone) => frame.turn.get(bone)!);
      more("wrist", Math.max(Math.abs(wrist.roll) - WRIST.roll, Math.abs(own.roll) - WRIST.roll, Math.hypot(...wrist.bend) - WRIST.bend, Math.abs(wrist.bend[1]) - WRIST.side));
      more("inside", (wayOut(body, frame, side)?.length() ?? 0) * 100);
    }
  }
  return told;
}
/** The furthest a foot slides within one stance, millimetres. */
export function slidesOf(body: Body, frames: readonly Frame[], { stands, speed, aside, loop }: Goes, side: Side, under = frames.map((frame) => soleUnder(body, frame, side))) {
  const n = frames.length - 1;
  let most = 0;
  for (const [from, to] of stands[side]) {
    const list = Array.from({ length: Math.min(to - from, n) + 1 }, (_, u) => (loop ? (from + u) % n : from + u)),
      goes = rolls(list.map((i) => under[i]), beltUnder(speed, aside), body.k),
      slid = list.map((i, u) => frames[i].at.get(`${side}Foot`)!.clone().sub(goes[u]).setY(0));
    for (const a of slid) for (const b of slid) most = Math.max(most, a.distanceTo(b));
  }
  return most * 1000;
}

/** The sole of a shoe seen from its ankle, as shin, foot and toes are turned. */
export function soleUnder(body: Body, frame: Frame, side: Side): T.Vector3[] {
  const bones = (["LowerLeg", "Foot", "Toes"] as const).map((limb): Human => `${side}${limb}`).filter((bone) => body.at.has(bone)),
    carried = moved(body, frame, bones),
    ankle = frame.at.get(`${side}Foot`)!;
  return body.soles[side].map((spot) => placeOf(spot, carried, new T.Vector3()).sub(ankle));
}
/** How the floor goes by in a frame under somebody who stays over one spot, by the metres a second ahead and to the left. */
export const beltUnder = (speed: number, aside = 0) => new T.Vector3(-aside, 0, -speed).divideScalar(FPS);
/** The way of an ankle over a shoe that rolls and does not slip: what lies lowest stays where it is, but for the `belt`. */
export function rolls(under: readonly T.Vector3[][], belt: T.Vector3, k: number): T.Vector3[] {
  const way = [new T.Vector3()];
  for (let u = 1; u < under.length; u++) {
    const a = under[u - 1],
      b = under[u],
      high = a.map(({ y }, s) => (y + b[s].y) / 2),
      low = Math.min(...high),
      by = new T.Vector3();
    let all = 0;
    high.forEach((y, s) => {
      const w = Math.exp((low - y) / (0.0015 * k));
      if (w < 0.01) return;
      all += w;
      by.addScaledVector(a[s], w).addScaledVector(b[s], -w);
    });
    way.push(way[u - 1].clone().addScaledVector(by, 1 / all).add(belt));
  }
  return way;
}

/** How much the steps of head, elbows, hands, knees and feet change, centimetres on a leg of the texts. Head, hand and foot turn
 *  about their own joint, so of them a spot beside it is read too. */
export function jerksOf(body: Body, carried: readonly Carried[], loop: boolean): { bone: Human; at: number; much: number }[] {
  const n = carried.length - 1,
    beside = (bone: Human) => {
      const rest = body.at.get(bone)!;
      if (/Foot$/.test(bone)) return [rest, body.ball[bone.startsWith("left") ? "left" : "right"]];
      if (bone === "head") return [rest, new T.Vector3(0, 0.07, 0.07).multiplyScalar(body.k).add(rest)];
      if (!/Hand$/.test(bone)) return [rest];
      const out = new T.Vector3(bone === "leftHand" ? 0.09 : -0.09, -0.04, 0).applyQuaternion(body.tpose.get(bone)!.clone().invert());
      return [rest, out.multiplyScalar(body.k).add(rest)];
    },
    bones: Human[] = ["head", ...SIDES.flatMap((s) => (["LowerArm", "Hand", "LowerLeg", "Foot"] as const).map((limb) => `${s}${limb}` as const))];
  return bones.flatMap((bone) =>
    beside(bone).flatMap((at) => {
      const way = Array.from({ length: n + +!loop }, (_, i) => at.clone().applyMatrix4(carried[i].get(bone)!)),
        first = loop ? 0 : 1;
      return Array.from({ length: Math.max(0, n - first) }, (_, u) => {
        const i = u + first;
        return { bone, at: i, much: (way[(i + 1) % way.length].clone().add(way.at(i - 1)!).addScaledVector(way[i], -2).length() / body.k) * 100 };
      });
    }),
  );
}
