// What swings on a character by itself: hair, capes and skirts on the springs of three-vrm. No clip turns them, they follow
// where it takes the body. Here are the floor and the seat they come to lie on, and what the gate reads of them.
import * as T from "three";
import { VRMSpringBoneCollider, VRMSpringBoneColliderShape, type VRMSpringBoneJoint, type VRMSpringBoneManager } from "@pixiv/three-vrm";
import type { Outside } from "./seat";

/** So far over the floor they lie, metres: on it, they would flicker with it. */
const OVER = 0.004;

/** Every joint of the springs meets a floor. It is level and without end, hangs on `ground` at its height 0 and goes where
 *  that goes. `loose`: the skin on them, which has to stay over it. What this gives back takes the floor away again. */
export const layFloor = (springs: VRMSpringBoneManager, ground: T.Object3D, loose: readonly Loose[]) => put(springs, ground, "floor", ({ y }) => ({ way: UP, far: y - OVER }), loose);
/** The same with a seat or a wall. `space`: the turn from the axes of `root` to the character's own. The skin is not asked
 *  here: over an edge a coat of a few bones would stand out like wings, and what of it goes into the seat nobody sees. */
export const putThing = (springs: VRMSpringBoneManager, root: T.Object3D, space: T.Matrix4, outside: (p: T.Vector3) => Outside) =>
  put(springs, root, "thing", outside, [], space.clone().invert());

const UP = new T.Vector3(0, 1, 0);

function put(springs: VRMSpringBoneManager, on: T.Object3D, name: string, outside: (p: T.Vector3) => Outside, loose: readonly Loose[], lies = new T.Matrix4()): () => void {
  const thing = new T.Group(),
    skin = new Map<T.Object3D, T.Vector3[]>();
  // Where one joint goes over into the next, both have to keep the skin out.
  for (const { bone, at, weight } of loose.flat()) if (weight > 0.2) skin.set(bone, [...(skin.get(bone) ?? []), at]);
  const had = [...springs.joints].map((joint) => ({ joint, group: { name, colliders: [new VRMSpringBoneCollider(new Solid(joint, outside, skin.get(joint.bone) ?? []))] } })),
    meet = (joint: VRMSpringBoneJoint, groups: VRMSpringBoneJoint["colliderGroups"]) => {
      // The joints of one strand share their list, so each gets one of its own.
      joint.colliderGroups = groups;
      // Told of the joint once more, the springs look again for what has to be in its place before they swing.
      springs.addJoint(joint);
    };
  thing.applyMatrix4(lies);
  on.add(thing);
  for (const { joint, group } of had) {
    thing.add(...group.colliders);
    meet(joint, [...joint.colliderGroups, group]);
  }
  thing.updateWorldMatrix(true, true);
  return () => {
    thing.removeFromParent();
    for (const { joint, group } of had) meet(joint, joint.colliderGroups.filter((one) => one !== group));
  };
}
/** What one joint meets. The shapes of three-vrm push the end of a joint straight out, and the joint pulls it back to its
 *  length: where it points straight down it is as deep as before. And they know its end alone, not how wide the cloth on it
 *  is. So here the joint goes round its beginning until its end and its skin lie on the thing. */
class Solid extends VRMSpringBoneColliderShape {
  /** Its skin beyond the middle, and how far along the joint each spot is: what is near its beginning no turn moves. */
  private readonly skin: { at: T.Vector3; along: number }[];
  /** No spot is further from its beginning. And what lies down is pressed flat, to a part of how far it is from the middle line. */
  private readonly reach: number;
  private readonly thick: number;
  private readonly axis: T.Vector3;
  constructor(
    private readonly joint: VRMSpringBoneJoint,
    private readonly outside: (p: T.Vector3) => Outside,
    skin: readonly T.Vector3[],
  ) {
    super();
    this.axis = joint.initialLocalChildPosition.clone();
    this.skin = skin.map((at) => ({ at, along: at.dot(this.axis) / this.axis.lengthSq() })).filter(({ along }) => along > 0.25);
    this.thick = 0.7 * Math.max(0, ...this.skin.map(({ at, along }) => at.distanceTo(this.axis.clone().multiplyScalar(along))));
    this.reach = Math.max(this.axis.length(), ...this.skin.map(({ at }) => at.length()));
  }
  get type() {
    return "solid" as const;
  }
  calculateCollision(lies: T.Matrix4, end: T.Vector3, radius: number, target: T.Vector3) {
    const { matrixWorld } = this.joint.bone,
      toThing = lies.clone().invert(),
      from = (p: T.Vector3) => this.outside(p.applyMatrix4(toThing)),
      begin = new T.Vector3().setFromMatrixPosition(matrixWorld);
    const size = matrixWorld.getMaxScaleOnAxis();
    if (from(begin.clone()).far > this.reach * size + radius) return 1;
    const bone = end.clone().sub(begin),
      long = bone.length(),
      was = this.axis.clone().transformDirection(matrixWorld),
      turn = new T.Quaternion(),
      p = new T.Vector3();
    // Laid down once, another spot may be the lowest.
    for (let again = 0; again < 3; again++) {
      const { way, far } = from(p.copy(begin).add(bone));
      // It lies along the thing. Lifted for a spot near its beginning, it would stand up from it.
      const most = this.thick * size - far;
      let lift = radius - far,
        out = way;
      turn.setFromUnitVectors(was, p.copy(bone).divideScalar(long));
      for (const { at, along } of this.skin) {
        const { way, far } = from(p.copy(at).applyMatrix4(matrixWorld).sub(begin).applyQuaternion(turn).add(begin));
        const needs = Math.min(-far / along, most);
        if (needs > lift) [lift, out] = [needs, way];
      }
      if (lift <= 1e-5) break;
      out = out.clone().transformDirection(lies);
      const up = Math.max(-long, Math.min(long, bone.dot(out) + lift));
      bone.projectOnPlane(out);
      // Straight down it could fall to any side: it goes away from the character.
      if (bone.length() < 0.2 * long) bone.add(begin.clone().sub(p.setFromMatrixPosition(lies)).projectOnPlane(out).setLength(0.2 * long));
      bone.setLength(Math.sqrt(long * long - up * up)).addScaledVector(out, up);
    }
    target.copy(begin).add(bone).sub(end);
    const goes = target.length();
    target.divideScalar(goes || 1);
    return -goes;
  }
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
/** How deep they are at worst, metres; less than nothing where all hang free. In the floor under `root` the deepest spot
 *  counts. Seat and wall (`things`) they are pressed into: there it is the middle of what hangs on one bone. */
export function deepest(loose: readonly Loose[], root: T.Object3D, space: T.Matrix4, things: readonly ((p: T.Vector3) => Outside)[] = [],
  hit?: (index: number, bone: T.Object3D, depth: number, point: T.Vector3) => void) {
  const toBody = space.clone().multiply(root.matrixWorld.clone().invert()),
    p = new T.Vector3(),
    part = new T.Vector3(),
    middles = new Map<T.Object3D, { sum: T.Vector3; spots: number }>();
  let deep = -Infinity;
  for (const spot of loose) {
    p.set(0, 0, 0);
    for (const { bone, at, weight } of spot) p.addScaledVector(part.copy(at).applyMatrix4(bone.matrixWorld), weight);
    const { bone } = spot.reduce((a, b) => (b.weight > a.weight ? b : a));
    const floor = -p.applyMatrix4(toBody).y;
    if (hit && floor > 0.0005 && floor > deep) hit(-1, bone, floor, p);
    deep = Math.max(deep, floor);
    const middle = middles.get(bone) ?? { sum: new T.Vector3(), spots: 0 };
    middle.sum.add(p);
    middle.spots++;
    middles.set(bone, middle);
  }
  for (const [bone, { sum, spots }] of middles) {
    const middle = sum.divideScalar(spots);
    for (let i = 0; i < things.length; i++) {
      const distance = -things[i](middle).far;
      if (hit && distance > 0.0005 && distance > deep) hit(i, bone, distance, middle);
      deep = Math.max(deep, distance);
    }
  }
  return deep;
}
