// A separate, disposable model. Only the worker's self-contained GLB reaches this loader.
// The character keeps its skeleton, bind pose, UVs, materials and export bytes.
import type { VRM } from "@pixiv/three-vrm";
import * as T from "three";
import { revisionOf } from "../../../../packages/animation/identity";
import { selected } from "./guide-study";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Capsule, Guide, PartStudy } from "../../../../packages/avatar/guide-study.mjs";

export const forReview = (id: string | undefined, bytes: ArrayBuffer) => selected(id, revisionOf(new Uint8Array(bytes)));

export interface Worn {
  tick(dt: number): void;
  dispose(): void;
}
type Fit = { vrm: VRM; parent: T.Object3D };
export interface Wearer extends Fit {
  revision(): string;
  wear(next?: Worn): void;
}

const joint = (vrm: VRM, id: string) => vrm.humanoid.getNormalizedBoneNode(id as never);

/** Coarse obstacles in the exact coordinate system of the proposed anchor at the current pose. */
export function capsules(vrm: VRM, anchor: string, scale: number) {
  const at = joint(vrm, anchor);
  if (!at) throw Error("anchor");
  at.updateWorldMatrix(true, false);
  const inverse = at.matrixWorld.clone().invert();
  const position = (name: string) => joint(vrm, name)?.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  const top = position("head"), base = position("hips");
  const length = top && base ? top.distanceTo(base) : 0;
  if (!length) return [];
  const result: Capsule[] = [];
  const add = (start: string, stop: string, width: number) => {
    const a = position(start), b = position(stop);
    if (!a || !b || a.distanceTo(b) < 0.001) return;
    result.push({ a: a.toArray(), b: b.toArray(), radius: Math.min(2, Math.max(0.001, length * width * scale)) });
  };
  add("hips", "chest", 0.165);
  add("chest", "neck", 0.115);
  add("neck", "head", 0.095);
  for (const side of ["left", "right"]) {
    add(side + "UpperArm", side + "LowerArm", 0.071);
    add(side + "LowerArm", side + "Hand", 0.05);
    add(side + "UpperLeg", side + "LowerLeg", 0.098);
    add(side + "LowerLeg", side + "Foot", 0.067);
  }
  return result;
}

export async function wearPart({ vrm, parent }: Fit, build: PartStudy, lod: number): Promise<Worn> {
  const file = build.levels[lod]?.file;
  const anchor = joint(vrm, build.guide.anchor);
  if (!file || !anchor) throw Error("part");
  const { scene } = await new GLTFLoader().parseAsync(file.slice().buffer, "");
  const chain = Array.from({ length: build.guide.joints }, (_, i) => scene.getObjectByName("part_" + i) as T.Bone);
  scene.matrixAutoUpdate = false;
  scene.userData.aid = true;
  const dispose = () => {
    scene.removeFromParent();
    scene.traverse((node) => {
      const mesh = node as T.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      mesh.skeleton?.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
  };
  if (chain.some((b) => !b?.isBone)) { dispose(); throw Error("chain"); }
  const move = spring(build.guide, chain);
  const tick = (dt: number) => {
    parent.updateWorldMatrix(true, false);
    anchor.updateWorldMatrix(true, false);
    scene.matrix.copy(parent.matrixWorld).invert().multiply(anchor.matrixWorld);
    scene.updateMatrixWorld(true);
    if (build.guide.spring) move(dt);
  };
  parent.add(scene);
  tick(0);
  return { tick, dispose };
}

/** Damped chain solved from root to tip at 60 Hz. Reset on a discontinuous jump, never catch up a hidden tab. */
function spring(guide: Guide, chain: T.Bone[]) {
  const { drag, gravity, stiffness } = guide.dynamics ?? { drag: 0.45, gravity: 0.12, stiffness: 1 };
  const rods = chain.slice(1).map((child, i) => ({
    bone: chain[i], rest: child.position.clone(), now: new T.Vector3(), was: new T.Vector3(),
  }));
  const origin = new T.Vector3(), target = new T.Vector3(), next = new T.Vector3(), rel = new T.Vector3();
  const parentRotation = new T.Quaternion(), scale = new T.Vector3(), last = new T.Vector3();
  let left = 0, ready = false;
  const h = 1 / 60;
  return (seconds: number) => {
    const root = chain[0].getWorldPosition(origin);
    const reset = !ready || seconds > 0.2 || last.distanceTo(root) > 0.35;
    last.copy(root);
    if (reset) {
      for (const bone of chain) bone.quaternion.identity();
      chain[0].updateWorldMatrix(true, true);
      rods.forEach(({ now, was }, i) => was.copy(chain[i + 1].getWorldPosition(now)));
      ready = true;
      left = 0;
      return;
    }
    left = Math.min(4 * h, left + Math.max(0, seconds));
    for (; left >= h; left -= h) {
      for (const rod of rods) {
        const { bone, rest, now, was } = rod;
        bone.parent!.getWorldQuaternion(parentRotation);
        bone.parent!.getWorldScale(scale);
        bone.getWorldPosition(origin);
        target.copy(rest).multiply(scale).applyQuaternion(parentRotation).add(origin);
        const length = target.distanceTo(origin);
        next.subVectors(now, was).multiplyScalar(1 - drag).add(now);
        next.lerp(target, 1 - Math.exp(-stiffness * 10 * h));
        next.y -= gravity * h * h;
        rel.subVectors(next, origin);
        if (rel.lengthSq() < 1e-12) rel.subVectors(target, origin);
        was.copy(now);
        now.copy(rel.setLength(length)).add(origin);
        rel.applyQuaternion(parentRotation.invert()).normalize();
        bone.quaternion.setFromUnitVectors(target.copy(rest).normalize(), rel);
        bone.updateMatrixWorld(true);
      }
    }
  };
}
