// How a blade lies in the hand that holds it, read off a character that plays the clip. A file of the motion says it (`sword` in
// file.ts), so that another character can hold a blade alike.
import * as T from "three";
import type { Side } from "./human";
import { ownAxes, type Seen } from "./sample";
import type { Source } from "./source";

/** The middle of what is seen: the place in metres on a leg of the texts, from the joint of the hand, and the turn, both in the
 *  axes that the hand has in the T-pose. `blades`: the node of the blade in the root's axes, at the moments of `seen`. */
export function bladeIn({ body, space }: Source, hand: Side, seen: readonly Seen[], blades: readonly T.Matrix4[]) {
  const at = new T.Vector3(),
    turn = new T.Quaternion(),
    m = new T.Matrix4(),
    place = new T.Vector3(),
    lies = new T.Quaternion();
  blades.forEach((blade, i) => {
    const frame = ownAxes(seen[i], space, body),
      back = frame.turn.get(`${hand}Hand`)!.clone().invert();
    m.multiplyMatrices(space, blade).decompose(place, lies, new T.Vector3());
    at.addScaledVector(place.sub(frame.at.get(`${hand}Hand`)!).applyQuaternion(back), 1 / (blades.length * body.k));
    turn.slerp(lies.premultiply(back), 1 / (i + 1));
  });
  return { at: at.toArray(), turn: turn.normalize().toArray() as [number, number, number, number] };
}
