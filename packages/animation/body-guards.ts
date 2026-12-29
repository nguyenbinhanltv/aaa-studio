// Optional body clearance during motion review. Keep the artist's colliders, gravity, stiffness and authored limits.
import * as T from "three";
import {
  VRMSpringBoneCollider, VRMSpringBoneColliderShapeCapsule, VRMSpringBoneLimitCone, type VRM,
} from "@pixiv/three-vrm";

export interface SpringHit {
  name: string;
  chain: string;
  mm: number;
  point: T.Vector3;
}

export function bodyGuards(vrm: VRM) {
  const manager = vrm.springBoneManager;
  if (!manager || !manager.joints.size) return;
  const joints = [...manager.joints], moving = new Set(joints.map((j) => j.bone));
  const raw = (name: string) => vrm.humanoid.getRawBoneNode(name as never);
  const hips = raw("hips"), head = raw("head");
  if (!hips || !head || moving.size !== joints.length) return;
  const seen = new Set<T.Object3D>();
  for (const j of joints) for (const g of j.colliderGroups) for (const collider of g.colliders) {
    if (collider.parent) seen.add(collider.parent);
  }
  const origin = new T.Vector3(), end = new T.Vector3();
  const unit = T.MathUtils.clamp(hips.getWorldPosition(origin).distanceTo(head.getWorldPosition(end)) / 0.62, 0.3, 3);
  const parts: { name: string; bone: T.Object3D; collider: VRMSpringBoneCollider; radius: number; tail: T.Vector3 }[] = [];
  const capsule = (from: string, to: string, thickness: number) => {
    const bone = raw(from), target = raw(to);
    if (!bone || !target || seen.has(bone)) return;
    for (let parent: T.Object3D | null = bone; parent; parent = parent.parent) if (moving.has(parent)) return;
    const radius = unit * thickness;
    const tail = bone.worldToLocal(target.getWorldPosition(new T.Vector3()));
    if (tail.lengthSq() < 1e-8) return;
    const collider = new VRMSpringBoneCollider(new VRMSpringBoneColliderShapeCapsule({ tail, radius }));
    bone.add(collider);
    collider.updateWorldMatrix(true, false);
    parts.push({ name: from, bone, collider, radius, tail });
  };
  for (const s of ["left", "right"]) {
    capsule(s + "Shoulder", s + "UpperArm", 0.054);
    capsule(s + "UpperArm", s + "LowerArm", 0.043);
    capsule(s + "UpperLeg", s + "LowerLeg", 0.065);
    capsule(s + "LowerLeg", s + "Foot", 0.045);
  }
  capsule("hips", "spine", 0.105);
  capsule("chest", "neck", 0.095);
  const group = { name: "studio-body", colliders: parts.map((c) => c.collider) };
  const added = joints.map((joint) => {
    const original = joint.limit;
    joint.limit ??= new VRMSpringBoneLimitCone({ angle: 75 * Math.PI / 180 });
    if (parts.length) joint.colliderGroups = [...joint.colliderGroups, group];
    manager.addJoint(joint);
    return { joint, original };
  });
  const point = new T.Vector3(), closest = new T.Vector3();
  const segment = new T.Line3();
  return {
    count: parts.length,
    /** Deepest residual penetration in each new capsule after the length constraint, in millimetres. */
    contacts(): SpringHit[] {
      return parts.flatMap(({ name, bone, tail, radius }) => {
        segment.start.setFromMatrixPosition(bone.matrixWorld);
        segment.end.copy(tail).applyMatrix4(bone.matrixWorld);
        let depth = 0, joint = joints[0];
        for (const j of joints) {
          point.copy(j.initialLocalChildPosition).applyMatrix4(j.bone.matrixWorld);
          segment.closestPointToPoint(point, true, closest);
          const d = radius + j.settings.hitRadius - point.distanceTo(closest);
          if (d > depth) { depth = d; joint = j; }
        }
        return depth > 0.0005 ? [{ name, chain: joint.bone.name, mm: Math.round(depth * 10000) / 10,
          point: joint.initialLocalChildPosition.clone().applyMatrix4(joint.bone.matrixWorld) }] : [];
      });
    },
    remove() {
      for (const { joint, original } of added) {
        joint.colliderGroups = joint.colliderGroups.filter((g) => g !== group);
        joint.limit = original;
        manager.addJoint(joint);
      }
      for (const p of parts) p.collider.removeFromParent();
    },
  };
}
