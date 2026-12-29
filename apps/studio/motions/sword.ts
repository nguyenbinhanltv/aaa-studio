// The sword in the hand of a character while a motion with one plays: a plain grey one that goes with the bone of the hand. Where
// the character has a weapon of its own in that hand it is not seen. Clay, the parts and the costs of a model leave it out; a film
// and a picture show it.
import type * as T from "three";
import { isHand, type Body } from "../../../packages/animation/body";
import { FPS } from "../../../packages/animation/clip";
import type { Human, Side } from "../../../packages/animation/human";
import { greySword, putInHand, type InHand } from "../../../packages/animation/weapon";
import { markStudio } from "../characters/model";

/** What stands out further from the wrist, metres on a leg of the texts, is no part of a hand, and so many times as far as its last
 *  joint: a short figure may have large hands. */
const REACH = 0.25,
  FINGERS = 1.6;
/** So much of a spot of the skin hangs on the hand and its fingers, and so many are no slip of whoever weighted it. */
const HOLDS = 0.95,
  SPOTS = 12;

/** The meshes that hold a weapon of the character's own in that hand: a thing that hangs on it, or a part of the skin that goes
 *  with nothing else. It is a guess from how far they reach. */
function weaponsIn(body: Body, hand: Side): T.Mesh[] {
  const mine = (bone: Human) => bone.startsWith(hand) && isHand(bone),
    wrist = body.at.get(`${hand}Hand`)!,
    last = Math.max(0, ...[...body.at].flatMap(([bone, at]) => (mine(bone) ? [at.distanceTo(wrist)] : []))),
    far = Math.max(REACH * body.k, FINGERS * last),
    spots = new Map<T.Mesh, number>();
  body.skin(mine, ({ at, on, from: { mesh } }) => {
    const held = on.reduce((sum, [bone, weight]) => (mine(bone) ? sum + weight : sum), 0);
    if (held >= HOLDS && at.distanceTo(wrist) > far) spots.set(mesh, (spots.get(mesh) ?? 0) + 1);
  });
  return [...spots].flatMap(([mesh, n]) => (n >= SPOTS || !(mesh as T.SkinnedMesh).isSkinnedMesh ? [mesh] : []));
}
/** It is drawn: neither it nor what it hangs on is switched off, nor is the part it belongs to put away. */
const isSeen = (mesh: T.Mesh, root: T.Object3D) => {
  for (let o: T.Object3D | null = mesh; o && o !== root; o = o.parent) if (!o.visible) return false;
  return [mesh.material].flat().some((m) => m.visible);
};

export function swordsOn(body: Body) {
  const weapons = new Map<Side, T.Mesh[]>();
  let grey: T.Group | undefined,
    held: InHand | undefined;
  /** It has a weapon of its own in that hand, as it is drawn now. The skin is looked through once. */
  function own(hand: Side) {
    if (!weapons.has(hand)) weapons.set(hand, weaponsIn(body, hand));
    return weapons.get(hand)!.some((mesh) => isSeen(mesh, body.rig.root));
  }
  const made = () => {
    const sword = greySword();
    // The meshes and not the group: a film leaves out what the Studio hangs on a model, but for its meshes.
    for (const part of sword.children) markStudio(part);
    return sword;
  };
  return {
    own,
    /** The sword of the motion that plays now; none: the one before goes. */
    hold(next?: InHand) {
      if (held === next) return;
      held = next;
      if (held) putInHand((grey ??= made()), held);
      else grey?.removeFromParent();
    },
    /** `t`: seconds into that motion. A recorded one has it in the scabbard for a while. */
    at(t: number) {
      if (held) grey!.visible = held.drawn(Math.round(t * FPS)) && !own(held.hand);
    },
    /** Which one is in the hand. */
    now: () => (held ? (own(held.hand) ? "own" : "grey") : null),
    drop() {
      this.hold();
      for (const part of (grey?.children ?? []) as T.Mesh[]) {
        part.geometry.dispose();
        (part.material as T.Material).dispose();
      }
      grey = undefined;
    },
  };
}
