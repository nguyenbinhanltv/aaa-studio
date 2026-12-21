import * as T from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";
import { xuyenVuSword } from "../weapons/xuyen-vu";

// Inspection pose for the pinned v2 model only. Rotate normalized joints on the
// preview instance; the sword follows the raw hand, outside the list of skin joints.
export function fitXuyenVu(vrm: VRM) {
  const rig = vrm.humanoid;
  const joint = (key: VRMHumanBoneName) => rig.getNormalizedBoneNode(key);
  const palm = joint("rightHand"), wrist = rig.getRawBoneNode("rightHand");
  if (!palm || !wrist) return;
  joint("rightUpperArm")?.rotation.set(-.16, .03, 1.28);
  joint("rightLowerArm")?.rotation.set(.88, .36, .1, "YZX");
  palm.rotation.set(.32, -.2, .04);
  joint("leftUpperArm")?.rotation.set(.03, .03, -1.22);
  joint("leftLowerArm")?.rotation.set(-.1, -.24, -.1);
  joint("neck")?.rotation.set(.04, -.15, .02);
  joint("head")?.rotation.set(.05, -.08, .02);
  joint("rightUpperLeg")?.rotation.set(-.09, .08, -.14);
  joint("leftUpperLeg")?.rotation.set(.05, -.1, .1);
  for (const finger of ["Index", "Middle", "Ring", "Little"] as const) {
    for (const [part, curl] of [["Proximal", 1.14], ["Intermediate", 1.47], ["Distal", .79]] as const) {
      joint(`right${finger}${part}`)?.rotation.set(0, 0, curl);
      joint(`left${finger}${part}`)?.rotation.set(0, 0, -.18);
    }
  }
  joint("rightThumbMetacarpal")?.rotation.set(-.2, -.58, .18);
  joint("rightThumbProximal")?.rotation.set(0, -.15, .35);
  vrm.update(0);
  const grip = palm.localToWorld(new T.Vector3(-.065, -.027, .003));
  const sword = xuyenVuSword();
  const handle = sword.getObjectByName("Socket_Hand_R")!;
  const forward = new T.Vector3(.95, -.29, .12).transformDirection(vrm.scene.matrixWorld);
  sword.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), forward);
  sword.rotateY(.04);
  sword.position.copy(grip).sub(handle.position.clone().applyQuaternion(sword.quaternion));
  wrist.attach(sword);
}
