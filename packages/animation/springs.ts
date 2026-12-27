// What swings on a character by itself: hair, capes and skirts on the springs of three-vrm. No clip turns them, they follow
// where it takes the body. Here is the floor they come to lie on, and what the gate reads of them.
import * as T from "three";
import { VRMSpringBoneCollider, VRMSpringBoneColliderShapePlane, type VRMSpringBoneJoint, type VRMSpringBoneManager } from "@pixiv/three-vrm";

/** So far over the floor they lie, metres: on it, they would flicker with it. */
const OVER = 0.004;

/** Every joint of the springs meets a floor. It is level and without end, hangs on `ground` at its height 0 and goes where
 *  that goes. What this gives back takes the floor away again. */
export function layFloor(springs: VRMSpringBoneManager, ground: T.Object3D): () => void {
  const plane = new VRMSpringBoneCollider(new VRMSpringBoneColliderShapePlane({ offset: new T.Vector3(0, OVER, 0), normal: new T.Vector3(0, 1, 0) })),
    had = [...springs.joints].map((joint) => ({ joint, groups: joint.colliderGroups }));
  const meet = (joint: VRMSpringBoneJoint, groups: VRMSpringBoneJoint["colliderGroups"]) => {
    // The joints of one strand share their list, so each gets one of its own.
    joint.colliderGroups = groups;
    // Told of the joint once more, the springs look again for what has to be in its place before they swing.
    springs.addJoint(joint);
  };
  ground.add(plane);
  for (const { joint, groups } of had) meet(joint, [...groups, { name: "floor", colliders: [plane] }]);
  return () => {
    plane.removeFromParent();
    for (const { joint, groups } of had) meet(joint, groups);
  };
}

/** How they hang now, each with where its end was a moment ago; what this gives back hangs them so again, wherever `root` has
 *  gone meanwhile. */
export function hanging(springs: VRMSpringBoneManager, root: T.Object3D): () => void {
  const place = () => new T.Vector3().setFromMatrixPosition(root.matrixWorld),
    from = place();
  // three-vrm keeps the two ends to itself.
  const was = ([...springs.joints] as unknown as { bone: T.Object3D; _currentTail: T.Vector3; _prevTail: T.Vector3 }[]).map((joint) => ({
    joint,
    turn: joint.bone.quaternion.clone(),
    end: joint._currentTail.clone(),
    before: joint._prevTail.clone(),
  }));
  return () => {
    const went = place().sub(from);
    for (const { joint, turn, end, before } of was) {
      joint.bone.quaternion.copy(turn);
      joint.bone.updateMatrix();
      joint._currentTail.copy(end).add(went);
      joint._prevTail.copy(before).add(went);
    }
  };
}

/** A spot of the skin that swings: where it lies on each bone that carries it, and how much of it that bone carries. */
export type Loose = { bone: T.Object3D; at: T.Vector3; weight: number }[];
/** Of the skin on each swinging bone only what lies furthest out on some side of it can touch the floor first. */
const WAYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new T.Vector3(x, y, z)))).filter((way) => way.lengthSq() !== 0 && way.lengthSq() !== 2);

export function looseOf(root: T.Object3D, springs: VRMSpringBoneManager | undefined): Loose[] {
  const swings = new Set<T.Object3D>();
  for (const { bone } of springs?.joints ?? []) bone.traverse((o) => void swings.add(o));
  const out = new Map<T.Object3D, { far: number; mesh: T.SkinnedMesh; i: number }[]>(),
    p = new T.Vector3();
  if (swings.size)
    root.traverseVisible((o) => {
      const mesh = o as T.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes,
        { bones, boneInverses } = mesh.skeleton;
      for (let i = 0; i < position.count; i++) {
        let most = 0;
        for (let c = 1; c < 4; c++) if (skinWeight.getComponent(i, c) > skinWeight.getComponent(i, most)) most = c;
        const j = skinIndex.getComponent(i, most);
        if (!swings.has(bones[j])) continue;
        p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(boneInverses[j]);
        const best = out.get(bones[j]) ?? WAYS.map(() => ({ far: -Infinity, mesh, i }));
        WAYS.forEach((way, w) => {
          const far = p.dot(way);
          if (far > best[w].far) best[w] = { far, mesh, i };
        });
        out.set(bones[j], best);
      }
    });
  const spots = new Map([...out.values()].flat().map((spot) => [`${spot.mesh.id} ${spot.i}`, spot]));
  return [...spots.values()].map(({ mesh, i }) => {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes,
      spot = [0, 1, 2, 3].flatMap((c) => {
        const j = skinIndex.getComponent(i, c);
        return skinWeight.getComponent(i, c) ? [{ bone: mesh.skeleton.bones[j] as T.Object3D, at: new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[j]), weight: skinWeight.getComponent(i, c) }] : [];
      }),
      sum = spot.reduce((all, { weight }) => all + weight, 0);
    return spot.map((on) => ({ ...on, weight: on.weight / sum }));
  });
}
/** The height of the lowest of them, as the bones stand in the world. */
export function lowest(loose: readonly Loose[]) {
  let low = Infinity;
  for (const spot of loose) {
    let y = 0;
    for (const { bone, at, weight } of spot) {
      const m = bone.matrixWorld.elements;
      y += (m[1] * at.x + m[5] * at.y + m[9] * at.z + m[13]) * weight;
    }
    low = Math.min(low, y);
  }
  return low;
}
