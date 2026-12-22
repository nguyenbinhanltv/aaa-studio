// Props on a character, as the project declares them (packages/project-api/characters.ts AttachPoint, Attachment,
// Rig.fitted): the VRM stand (apps/studio/vrm-stand.ts) takes them off when the character rests and puts them back when
// a take plays, with no idea of which hand, how many props or whether the rig is a humanoid at all. A point is a VRM
// humanoid bone (raw or normalized) or any named node of the model, so a creature or a machine with no humanoid works
// the same. Node runs this file as it is (tests/attachments.mjs): type-only imports.
import type * as T from "three";
import type { AttachPoint, Attachment } from "../../../packages/project-api/characters";

/** What a point is looked up on: the model's scene, and its humanoid when it has one (a VRM). */
export interface Rigged {
  scene: T.Object3D;
  humanoid?: { getRawBoneNode(name: never): T.Object3D | null; getNormalizedBoneNode(name: never): T.Object3D | null } | null;
}

/** The node a point names on this model, or undefined when the model has no such bone or node. */
export function attachPoint(model: Rigged, at: AttachPoint): T.Object3D | undefined {
  if ("node" in at) return model.scene.getObjectByName(at.node) ?? undefined;
  const h = model.humanoid;
  if (!h) return undefined;
  const name = at.bone as never;
  return (at.raw ? h.getRawBoneNode(name) : h.getNormalizedBoneNode(name)) ?? undefined;
}

/** Put every prop on its point; a point the model lacks leaves that prop off (and says so once). Returns how many are on. */
export function hold(model: Rigged, held: readonly Attachment[] | undefined): number {
  let on = 0;
  for (const { prop, at } of held ?? []) {
    const node = attachPoint(model, at);
    if (!node) {
      console.warn("no attachment point", at);
      continue;
    }
    node.add(prop);
    on++;
  }
  return on;
}

/** Take every held prop off the model. */
export function letGo(held: readonly Attachment[] | undefined) {
  for (const { prop } of held ?? []) prop.removeFromParent();
}

/** A prop fitted at rest, taken off, with the node it hung from. */
export interface TakenOff {
  prop: T.Object3D;
  from: T.Object3D;
}
/** Take the props fit() put on the model at rest off, by name; each remembers the node it hung from. */
export function takeOff(model: Rigged, names: readonly string[] | undefined): TakenOff[] {
  const out: TakenOff[] = [];
  for (const name of names ?? []) {
    const prop = model.scene.getObjectByName(name);
    if (prop?.parent) {
      out.push({ prop, from: prop.parent });
      prop.removeFromParent();
    }
  }
  return out;
}
/** Hang the props takeOff() took back where they were. */
export function putBack(list: readonly TakenOff[]) {
  for (const { prop, from } of list) from.add(prop);
}
