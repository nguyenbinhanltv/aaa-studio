// The plain things a character sits on and leans against: a block with round edges, as high and as deep as this body needs it
// (packages/animation/seat.ts), and a wall. They are ground, not part of the character: clay, the parts, the list of
// materials and a film on a plain ground leave them out as they leave out the floor of the stand.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TURNTABLE } from "../stagekit/palette";
import type { Things } from "./onbody";

/** The wall, metres. */
const WALL = { wide: 2.6, tall: 2.4, thick: 0.1 };

/** From the axes of the character `root` to those of `ground`, as it stands there now; `space` is the turn from the axes of `root` to
 *  the character's own. */
export function toGround(root: T.Object3D, space: T.Matrix4, ground: T.Object3D) {
  root.updateWorldMatrix(true, false);
  ground.updateWorldMatrix(true, false);
  return ground.matrixWorld.clone().invert().multiply(root.matrixWorld).multiply(space.clone().invert());
}
/** Puts them on `ground` where the character `root` is. What this gives back takes them away. */
export function thingsFor({ seat, wall }: Things, root: T.Object3D, space: T.Matrix4, ground: T.Object3D) {
  const blocks: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [],
    there = toGround(root, space, ground);
  const put = (name: string, shape: T.BufferGeometry, y: number, z: number) => {
    const block = new T.Mesh(shape, new T.MeshStandardMaterial({ name: "stage-" + name, color: TURNTABLE.light.colour, roughness: 0.85 }));
    block.name = name;
    block.userData.floor = true;
    block.castShadow = block.receiveShadow = true;
    there.clone().multiply(new T.Matrix4().makeTranslation(0, y, z)).decompose(block.position, block.quaternion, block.scale);
    ground.add(block);
    blocks.push(block);
  };
  if (seat) {
    const { top, z: [back, front], wide, round } = seat;
    // Its lower edges are round too, and lie under the floor.
    put("seat", new RoundedBoxGeometry(wide * 2, top + round, front - back, 4, round), (top - round) / 2, (back + front) / 2);
  }
  if (wall !== undefined) put("wall", new T.BoxGeometry(WALL.wide, WALL.tall, WALL.thick), WALL.tall / 2, wall - WALL.thick / 2);
  return () => {
    for (const block of blocks) {
      block.removeFromParent();
      block.geometry.dispose();
      block.material.dispose();
    }
  };
}
