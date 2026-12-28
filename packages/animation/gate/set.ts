// The gate of a set of moves as a program: its data, the machine that plays it, its chain and all its blends on the five bodies.
// tests/motion-set.mjs runs it in Node.
import * as T from "three";
import { postureAt } from "../blend";
import { carry, type Body, type Frame } from "../body";
import { clipOf, motionOf, type Motion } from "../clip";
import { SIDES, type Side } from "../human";
import { knownOf } from "../moveset";
import { BASE } from "../shelf/base";
import { SWORDPLAY } from "../shelf/sword";
import { bladeOf, inHand, putInHand } from "../weapon";
import { judgeBlade } from "./blade";
import { dressed } from "./index";
import { BODIES } from "./bodies";
import { judge, play, type About } from "./rules";

export { BODIES, dressed };
export { chainOf, inChain } from "../chain";
export { movesetOf } from "../moveset";
export { KEPT, Player, swingsOf, wayOf } from "../playset";
export { SWORD_SET } from "../shelf/sword-set";

const text = (id: string) => [...BASE, ...SWORDPLAY].find((entry) => entry.id === id)?.is;
export const known = (id: string) => {
  const is = text(id);
  return is && knownOf(is);
};
/** The motions of the library on a body, each solved once. */
export function library(body: Body) {
  const had = new Map<string, Motion>();
  return (id: string) => {
    if (!had.has(id)) had.set(id, motionOf(text(id)!, body));
    return had.get(id)!;
  };
}
const none = () => ({ left: [], right: [] });
/** Frames as a motion, with which foot is said to stand in which. */
export function madeOf(frames: Frame[], stood: readonly Record<Side, boolean>[]): Motion {
  const stands: Record<Side, [number, number][]> = none();
  for (const side of SIDES)
    stood.forEach((is, i) => {
      const last = stands[side][stands[side].length - 1];
      if (!is[side]) return;
      if (last && last[1] === i - 1) last[1] = i;
      else stands[side].push([i, i]);
    });
  return { frames, loop: false, speed: 0, stands, free: none(), rests: none(), sits: [], down: [], leans: [], sword: "right" };
}
export function verdicts(body: Body, motion: Motion, kind: About["kind"]) {
  const played = play(clipOf("tried", motion, body), body, motion),
    { loop, speed, stands, free, rests } = motion;
  return { body: judge(played, { kind, loop, speed, stands, free, rests, from: { author: "tests", licence: "none", source: "tests" } }), blade: judgeBlade(played, motion) };
}
/** How far the spot under the ball of a foot goes while the foot is said to stand, and how far it is off the floor: millimetres. */
export function slips(body: Body, motion: Motion) {
  let much = 0;
  const goes = motion.speed / 60;
  for (const side of SIDES)
    for (const [from, to] of motion.stands[side]) {
      const first = postureAt(body, motion, from).feet[side];
      for (let i = from; i <= to; i++) {
        const { x, z, high } = postureAt(body, motion, i).feet[side];
        much = Math.max(much, 1000 * Math.hypot(x - first.x, z + goes * (i - from) - first.z), 1000 * Math.abs(high));
      }
    }
  return much;
}
/** How far the tip of a sword that hangs on the bone is from where the package says it is, and how far its grip is from the hand's
 *  joint, metres on a leg of the texts. */
export function hung(body: Body, motion: Motion, at: number) {
  const holds = inHand(body, "right"),
    sword = new T.Group(),
    { rig } = body,
    mixer = new T.AnimationMixer(rig.root),
    tip = new T.Object3D();
  tip.position.set(0, 0, -0.8);
  sword.add(tip);
  putInHand(sword, holds);
  const action = mixer.clipAction(clipOf("hung", motion, body)).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play().time = at / 60;
  mixer.update(0);
  rig.follow?.();
  rig.root.updateWorldMatrix(true, true);
  const seen = tip.getWorldPosition(new T.Vector3()).applyMatrix4(body.space),
    says = bladeOf(holds, [carry(body, motion.frames[at])])[0].tip,
    grip = new T.Vector3().applyMatrix4(holds.rest).distanceTo(body.at.get("rightHand")!) / body.k;
  sword.removeFromParent();
  mixer.stopAllAction();
  mixer.uncacheRoot(rig.root);
  return { off: seen.distanceTo(says), grip };
}
