// A loaded VRM as the solver of the Motion library meets it. A clip turns the straight second skeleton that three-vrm lays
// over the file's own bones, and each update of the VRM carries that over to the bones the skin hangs on. It has to be at rest
// when a body is read from it (body.ts).
import type * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Rig } from "./body";
import { HUMANS, type Human } from "./human";

export function rigOf({ scene, humanoid, springBoneManager }: Pick<VRM, "scene" | "humanoid" | "springBoneManager">): Rig {
  const nodes = (of: (bone: Human) => T.Object3D | null) => new Map(HUMANS.flatMap((bone) => [[bone, of(bone)] as const]).filter((x): x is [Human, T.Object3D] => !!x[1]));
  return {
    root: scene,
    bones: nodes((bone) => humanoid.getNormalizedBoneNode(bone)),
    skin: nodes((bone) => humanoid.getRawBoneNode(bone)),
    follow: () => humanoid.update(),
    springs: springBoneManager,
  };
}
