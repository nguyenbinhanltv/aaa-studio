// The Studio's one way to open a VRM (round A8 of docs/planning/charakuru.md), gathered from Tuyết Ly's stand
// (apps/studio/xueli.ts) and the old workshop's view (apps/studio/vrm/view.ts, until round A9 removes it). Every VRM
// character of the project opens through here in Nhân vật and Hoạt ảnh: Tuyết Ly, Tạ Hồi Yến and the characters
// finished in Xưởng nhân vật (./project.ts). three-vrm reads the file; its VRMA motions bind through
// three-vrm-animation. (Xưởng nhân vật's own steps 5-7 play the VRM with the engine's player,
// packages/avatar/preview-avatar.mjs, as the kit does.)
import type * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";

/** A glTF loader that reads VRM files and VRMA motions. */
export function vrmLoader() {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  return loader;
}

export interface VrmOptions {
  loader?: GLTFLoader;
  /** Drop the vertices no mesh uses (three-vrm's removeUnnecessaryVertices). */
  trim?: boolean;
  /** On the Studio's stage: every mesh casts a shadow, and skinned meshes are never culled (their bind-pose bounds do
   *  not follow the clips). */
  stage?: boolean;
}

/** Open a VRM from its URL or its bytes. A VRM 0.x is turned to face +Z like a VRM 1.0, and the eyes get the lookAt
 *  proxy VRMA motions drive them through. Throws when the file holds no VRM. */
export async function loadVrm(source: string | ArrayBuffer, o: VrmOptions = {}): Promise<VRM> {
  const loader = o.loader ?? vrmLoader();
  const gltf = typeof source === "string" ? await loader.loadAsync(source) : await loader.parseAsync(source, "");
  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) throw new Error("File không phải VRM.");
  VRMUtils.rotateVRM0(vrm);
  if (o.trim) VRMUtils.removeUnnecessaryVertices(vrm.scene);
  if (o.stage)
    vrm.scene.traverse((obj) => {
      const mesh = obj as T.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
    });
  if (vrm.lookAt) {
    const proxy = new VRMLookAtQuaternionProxy(vrm.lookAt);
    proxy.name = "VRMLookAtQuaternionProxy";
    vrm.scene.add(proxy);
  }
  return vrm;
}

/** The VRM animation of a VRMA file (its URL); throws when it holds none. */
export async function loadVrma(url: string, loader: GLTFLoader = vrmLoader()): Promise<VRMAnimation> {
  const anim = ((await loader.loadAsync(url)).userData.vrmAnimations as VRMAnimation[] | undefined)?.[0];
  if (!anim) throw new Error(url.split("/").pop() + ": không có chuyển động VRM.");
  return anim;
}

/** A motion bound to this VRM's bones, ready for an AnimationMixer. */
export const vrmaClip = (anim: VRMAnimation, vrm: VRM): T.AnimationClip => createVRMAnimationClip(anim, vrm);

/** Take the VRM off the stage and give back its geometries, materials and textures. */
export function freeVrm(vrm: VRM) {
  vrm.scene.removeFromParent();
  VRMUtils.deepDispose(vrm.scene);
}
