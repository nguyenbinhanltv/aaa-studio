// The Studio's one way to open a VRM (round A8 of docs/planning/charakuru.md), gathered from the VRM stand
// (apps/studio/vrm-stand.ts) and the old VRM workshop's view (removed in round A9). Every VRM
// character of the project opens through here in Nhân vật and Hoạt ảnh: Tạ Hồi Yến and the characters
// finished in Xưởng nhân vật (./project.ts). three-vrm reads the file; its VRMA motions bind through
// three-vrm-animation. The models saved through Tài nguyên open here too (./saved.ts, U2.3). (Xưởng nhân vật's own
// steps 5-7 play the VRM with the engine's player, packages/avatar/preview-avatar.mjs, as the kit does, and take the
// Studio's look below.)
import { SaidError, t } from "../lang";
import type * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";

/** A glTF loader that reads VRM files (packed ones too: the levels of pipelines/avatar/lod.mjs) and VRMA motions. */
export function vrmLoader() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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
  if (!vrm) throw new SaidError(t("The file is not a VRM."));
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
  if (!anim) throw new SaidError(t("{pop}: it has no VRM animation.", { pop: url.split("/").pop() ?? "" }));
  return anim;
}

/** A motion bound to this VRM's bones, ready for an AnimationMixer. */
export const vrmaClip = (anim: VRMAnimation, vrm: VRM): T.AnimationClip => createVRMAnimationClip(anim, vrm);

/** Whether the bytes of a glTF binary hold a VRM (0.x or 1.0), read from its JSON chunk without parsing the model.
 *  False for anything that is not a GLB. */
export function isVrm(bytes: ArrayBuffer | Uint8Array): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.byteLength < 20) return false;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // "glTF", then the JSON chunk's length and type ("JSON").
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a) return false;
  const length = view.getUint32(12, true);
  if (length > b.byteLength - 20) return false;
  try {
    const json = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + length))) as { extensionsUsed?: unknown };
    const used = Array.isArray(json.extensionsUsed) ? json.extensionsUsed : [];
    return used.includes("VRMC_vrm") || used.includes("VRM");
  } catch {
    return false;
  }
}

// U2.7: one look for a VRM wherever the Studio draws it. MToon adds up every light, and the Studio's shared stage (sun,
// sky, fill and the stand key, about 7.6 in all, then ACES) burns it white; half the lit and shade colours bring back the
// look of the approved shading. The VRM stands of Nhân vật and Hoạt ảnh (apps/studio/vrm-stand.ts) and Xưởng nhân vật's
// steps 5-7 on the same stage (apps/studio/avatar/steps/vrm-view.ts, through avatarStage's `look`) take it, so what is
// approved in Đã xong is what Nhân vật shows.
const LOOK = 0.55;
const looked = new WeakSet<T.Material>();
/** Fit every MToon material under `root` to the Studio's light rig, once per material. */
export function studioLook(root: T.Object3D) {
  root.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const mt = m as T.Material & { color?: T.Color; shadeColorFactor?: T.Color };
      if (looked.has(m) || !mt.color || !mt.shadeColorFactor) continue;
      looked.add(m);
      mt.color.multiplyScalar(LOOK);
      mt.shadeColorFactor.multiplyScalar(LOOK);
    }
  });
}

/** Take the VRM off the stage and give back its geometries, materials and textures. */
export function freeVrm(vrm: VRM) {
  vrm.scene.removeFromParent();
  VRMUtils.deepDispose(vrm.scene);
}
