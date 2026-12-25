// A real character for the gate: a VRM read in Node, from this computer only. Its pictures and materials are left out, since
// Node cannot open them and no rule looks at a colour.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import type { Rig } from "../body";
import { rigOf } from "../vrm";

export async function fileRig(file: Uint8Array): Promise<Rig> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const vrm = (await loader.parseAsync(colourless(file), "")).userData.vrm as VRM | undefined;
  if (!vrm) throw Error("the file is not a VRM");
  VRMUtils.rotateVRM0(vrm);
  return rigOf(vrm);
}

interface Json {
  images?: unknown;
  textures?: unknown;
  samplers?: unknown;
  materials?: unknown;
  meshes?: { primitives: { material?: number }[] }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  extensions?: { VRM?: { meta?: { texture?: number }; materialProperties?: unknown[] }; VRMC_vrm?: { meta?: { thumbnailImage?: number } } };
}
/** The same glTF binary without anything that says how it is coloured. */
function colourless(file: Uint8Array): ArrayBuffer {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength),
    end = 20 + view.getUint32(12, true),
    json = JSON.parse(new TextDecoder().decode(file.subarray(20, end))) as Json,
    kept = (names?: string[]) => names?.filter((name) => !/material|texture/i.test(name));
  for (const part of ["images", "textures", "samplers", "materials"] as const) delete json[part];
  for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives) delete primitive.material;
  json.extensionsUsed = kept(json.extensionsUsed);
  json.extensionsRequired = kept(json.extensionsRequired);
  const { VRM: old, VRMC_vrm: now } = json.extensions ?? {};
  if (old) (delete old.meta?.texture, (old.materialProperties = []));
  delete now?.meta?.thumbnailImage;
  const text = new TextEncoder().encode(JSON.stringify(json)),
    long = Math.ceil(text.length / 4) * 4,
    out = new Uint8Array(20 + long + file.length - end).fill(32),
    head = new DataView(out.buffer);
  out.set(file.subarray(0, 20));
  out.set(text, 20);
  out.set(file.subarray(end), 20 + long);
  head.setUint32(8, out.length, true);
  head.setUint32(12, long, true);
  return out.buffer;
}
