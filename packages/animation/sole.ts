// The sole of a careless file hangs on the shin as well, and gives way as the leg turns over a planted foot. The ankle makes up
// for it, so that the spot that stands on the floor stays there.
import * as T from "three";
import { carry, placeOf, type Body, type Frame } from "./body";
import { SIDES, type Human, type Side } from "./human";
import type { V3 } from "./text";

const ofShoe = (bone: Human) => /Foot$|Toes$/.test(bone);
export const soleGives = (body: Body) => SIDES.some((side) => body.soles[side].some(({ on }) => on.some(([bone]) => !ofShoe(bone))));

/** By how much the ankle has to move in each frame of one stance, in the measures of the texts. */
export function givesWay(body: Body, side: Side, stance: readonly Frame[]): V3[] {
  const sole = body.soles[side],
    floor = Math.min(...sole.map(({ at }) => at.y)),
    p = new T.Vector3();
  const seen = stance.map((frame) => {
    const carried = carry(body, frame);
    return sole.map((spot) => {
      const is = placeOf(spot, carried, new T.Vector3()),
        { y } = is;
      // What the shin does to it, over what the foot alone would do.
      for (const [bone, weight] of spot.on) is.addScaledVector(p.copy(spot.at).applyMatrix4(carried.get(ofShoe(bone) ? bone : `${side}Foot`)!), -weight);
      return { y, off: is };
    });
  });
  const way = new T.Vector3();
  return seen.map((now, u): V3 => {
    const was = seen[u - 1];
    if (was) {
      const height = (i: number) => was[i].y + now[i].y,
        stands = now.reduce((least, _, i) => (height(i) < height(least) ? i : least), 0);
      way.add(was[stands].off).sub(now[stands].off);
    }
    way.y = floor - Math.min(...now.map(({ y }) => y));
    return [way.x / body.k, way.y / body.k, way.z / body.k];
  });
}
/** From one to the other, `w` of the way: a foot in the air comes back to where it began. */
export const back = (from: V3, to: V3, w: number): V3 => [0, 1, 2].map((c) => from[c] * (1 - w) + to[c] * w) as unknown as V3;
