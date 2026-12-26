// The lower levels of a finished character on the Studio's stage (docs/planning/character-sources.md, round 4): the files
// pipelines/avatar/lod.mjs wrote beside its VRM, hung on the VRM as one three T.LOD. A level's meshes take the bones, the
// materials and the blendshape weights of the full model, so one pose, one set of springs and one set of textures move and
// paint every level; its file is read without its pictures. The LOD tab reads the T.LOD (./model.ts).
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { isStudio, layersOf } from "./model";
import { vrmLoader } from "./vrm";

export interface LevelFile {
  url: string;
  /** Camera distance, metres, from which it is drawn. */
  distance: number;
}
export interface Levels {
  /** Hand the drawing over to the T.LOD. */
  show(): void;
  /** Copy the blendshape weights to the levels that hold only some of the shapes; once per frame. */
  sync(): void;
  /** Give the levels back; the full model draws at every distance again. */
  drop(): void;
}

const JSON_CHUNK = 0x4e4f534a;
/** The GLB without its pictures: every material plain, the geometry as it is. */
function withoutPictures(bytes: ArrayBuffer): ArrayBuffer {
  const view = new DataView(bytes);
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== JSON_CHUNK) throw Error("not a GLB");
  const end = 20 + view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, end - 20)));
  for (const key of ["images", "textures", "samplers", "extensions", "animations"]) delete json[key];
  json.materials = (json.materials ?? []).map(() => ({}));
  json.extensionsUsed = json.extensionsRequired = ["EXT_meshopt_compression"];
  const text = new TextEncoder().encode(JSON.stringify(json));
  const size = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(20 + size + (bytes.byteLength - end)).fill(32, 20, 20 + size);
  out.set(new Uint8Array(bytes, 0, 20));
  out.set(text, 20);
  out.set(new Uint8Array(bytes, end), 20 + size);
  const head = new DataView(out.buffer);
  head.setUint32(8, out.length, true);
  head.setUint32(12, size, true);
  return out.buffer;
}

/** Its own skins: a material mode that is on hangs another on each. */
const skinned = (root: T.Object3D) => {
  const out: T.SkinnedMesh[] = [];
  root.traverse((o) => {
    if ((o as T.SkinnedMesh).isSkinnedMesh && !isStudio(o)) out.push(o as T.SkinnedMesh);
  });
  return out;
};

export async function addLevels(vrm: VRM, files: readonly LevelFile[]): Promise<Levels> {
  const full = skinned(vrm.scene);
  const loader = vrmLoader();
  const copies: { from: T.SkinnedMesh; to: T.SkinnedMesh; shapes: number[] }[] = [];
  const made: T.Group[] = [];
  const geometries = new Set<T.BufferGeometry>();
  const free = () => {
    for (const g of made) g.removeFromParent();
    for (const g of geometries) g.dispose();
  };
  try {
    for (const file of files) {
      const answer = await fetch(file.url);
      if (!answer.ok) throw Error(`${file.url}: ${answer.status}`);
      const scene = (await loader.parseAsync(withoutPictures(await answer.arrayBuffer()), "")).scene;
      const meshes = skinned(scene);
      for (const m of meshes) {
        geometries.add(m.geometry);
        for (const mat of [m.material].flat()) mat.dispose();
      }
      if (meshes.length !== full.length) throw Error(`${file.url}: ${meshes.length} meshes, the model has ${full.length}`);
      const group = new T.Group();
      group.name = `LOD${made.length + 1}`;
      group.visible = false;
      meshes.forEach((m, i) => {
        const from = full[i];
        const shapes = m.userData.lodShapes as number[] | undefined;
        m.name = from.name;
        m.material = from.material;
        // MToon draws a mesh twice (surface, outline) through its geometry's groups.
        const count = m.geometry.index?.count ?? 0;
        for (const g of from.geometry.groups) m.geometry.addGroup(0, count, g.materialIndex);
        m.bindMode = from.bindMode;
        m.bind(from.skeleton, from.bindMatrix);
        m.castShadow = from.castShadow;
        m.receiveShadow = from.receiveShadow;
        m.frustumCulled = from.frustumCulled;
        m.layers.mask = layersOf(from);
        m.renderOrder = from.renderOrder;
        if (m.morphTargetInfluences && from.morphTargetInfluences) {
          if (shapes) copies.push({ from, to: m, shapes });
          else m.morphTargetInfluences = from.morphTargetInfluences;
        }
        from.matrixWorld.decompose(m.position, m.quaternion, m.scale);
        group.add(m);
      });
      made.push(group);
    }
  } catch (e) {
    free();
    throw e;
  }

  const lod = new T.LOD();
  lod.name = "VRM";
  const homes = full.map((m) => m.parent);
  function sync() {
    for (const { from, to, shapes } of copies) shapes.forEach((s, i) => (to.morphTargetInfluences![i] = from.morphTargetInfluences![s]));
  }
  return {
    sync,
    show() {
      vrm.scene.updateWorldMatrix(true, true);
      vrm.scene.add(lod);
      const near = new T.Group();
      near.name = "LOD0";
      lod.addLevel(near, 0);
      made.forEach((g, i) => lod.addLevel(g, files[i].distance));
      lod.updateWorldMatrix(true, true);
      for (const m of full) near.attach(m);
      // The levels' meshes stand where the full ones do under the T.LOD.
      made.forEach((g) =>
        (g.children as T.SkinnedMesh[]).forEach((m, i) => {
          m.position.copy(full[i].position);
          m.quaternion.copy(full[i].quaternion);
          m.scale.copy(full[i].scale);
        }),
      );
      sync();
    },
    drop() {
      if (lod.parent) {
        full.forEach((m, i) => homes[i]?.attach(m));
        lod.removeFromParent();
      }
      free();
    },
  };
}
