// The plain seat under a character that sits: a block with round edges, as high and as deep as this body needs it
// (packages/animation/seat.ts). It is ground, not part of the character: clay, the parts, the list of materials and a film on
// a plain ground leave it out as they leave out the floor of the stand.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Seat } from "../../../packages/animation/seat";
import { TURNTABLE } from "../stagekit/palette";

/** Puts it on `ground` where the character `root` sits; `space` is the turn from the axes of `root` to the character's own.
 *  What this gives back takes it away. */
export function seatFor({ top, z: [back, front], wide, round }: Seat, root: T.Object3D, space: T.Matrix4, ground: T.Object3D) {
  // Its lower edges are round too, and lie under the floor.
  const block = new T.Mesh(new RoundedBoxGeometry(wide * 2, top + round, front - back, 4, round), new T.MeshStandardMaterial({ name: "stage-seat", color: TURNTABLE.light.colour, roughness: 0.85 }));
  block.name = "seat";
  block.userData.floor = true;
  block.castShadow = block.receiveShadow = true;
  root.updateWorldMatrix(true, false);
  ground.updateWorldMatrix(true, false);
  new T.Matrix4()
    .copy(ground.matrixWorld)
    .invert()
    .multiply(root.matrixWorld)
    .multiply(space.clone().invert())
    .multiply(new T.Matrix4().makeTranslation(0, (top - round) / 2, (back + front) / 2))
    .decompose(block.position, block.quaternion, block.scale);
  ground.add(block);
  return () => {
    block.removeFromParent();
    block.geometry.dispose();
    block.material.dispose();
  };
}
