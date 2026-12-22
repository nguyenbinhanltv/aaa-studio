// Studio v2 A2: a model opened from this machine (.glb, or a .gltf with everything inside it). It is read through an object
// URL, never uploaded or copied into the project, loaded with the same GLTFLoader and meshopt decoder the game uses, put on a
// spot of its own (hidden, beside the weapon stand and HIYUKI's), compiled with renderer.compileAsync, and only then shown.
// It lives until the page reloads; drop() gives back every geometry, texture and material it brought.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { CharacterEntry } from "./registry";

/** A file above this asks for care (plan A2 risks): a toast says so, and the load goes on. */
export const HEAVY_BYTES = 40 * 1024 * 1024;

export interface LocalStats {
  bytes: number;
  triangles: number;
  joints: number;
  meshes: number;
  morphs: number;
  clips: number;
  /** The largest side of any texture, px. */
  texture: number;
}
export interface LocalModel {
  entry: CharacterEntry;
  stats: LocalStats;
  /** What the project's `default` budget (tools/studio/budgets.json) says about it: the cells over it. */
  over: ("bytes" | "texture")[];
  /** Scaled to stand 1.8 m tall when it was far off a person's size (1 when not). */
  scale: number;
}
interface Loaded extends LocalModel {
  root: T.Object3D;
  size: { tall: number; wide: number };
}

/** The limits a model opened from this machine is held to: the Studio's own, the same numbers as the asset tools' default
 *  (tools/studio/budgets.json `default`), which the Studio no longer reads (round 5: no Studio code imports tools data). */
const LOCAL_LIMITS = { maxBytes: 8 * 1024 * 1024, maxTexture: 2048 } as const;

/** Triangles of a mesh as drawn (a non-indexed geometry draws every three positions). */
function triangles(m: T.Mesh) {
  const g = m.geometry;
  const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
  return Math.round(n / 3);
}

/** Every texture a material holds. */
function textures(m: T.Material) {
  return Object.values(m).filter((v): v is T.Texture => v instanceof T.Texture);
}

export function localStand(scene: T.Scene, key: T.Light) {
  const at = new T.Vector3(0, 0, -140);
  const holder = new T.Group();
  holder.name = "studio_local";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: 0xd9dbe0, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  holder.add(floor);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = new Map<string, Loaded>();
  const size = { tall: 1.8, wide: 1.2 };
  let shown = "";
  let count = 0;
  // The renderer, camera and target of the last frame, for the compile before the first show.
  let device: { r: T.WebGLRenderer; camera: T.Camera; target: T.WebGLRenderTarget | null } | null = null;
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    before.apply(this, args);
    const [r, , camera, target] = args as unknown as [T.WebGLRenderer, T.Scene, T.Camera, T.WebGLRenderTarget | null];
    device = { r, camera, target };
  };

  async function compile(o: T.Object3D) {
    if (!device) return;
    const { r, camera, target } = device;
    const was = r.getRenderTarget();
    r.setRenderTarget(target);
    const job = r.compileAsync(o, camera, scene);
    r.setRenderTarget(was);
    await job;
  }

  /** Read, place, compile; resolves with the new model, hidden until show(). */
  async function open(file: File): Promise<LocalModel> {
    if (!/\.(glb|gltf)$/i.test(file.name)) throw new Error("chỉ nhận .glb hoặc .gltf tự chứa");
    const url = URL.createObjectURL(file);
    let gltf;
    try {
      gltf = await loader.loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    const root = gltf.scene;
    const stats: LocalStats = { bytes: file.size, triangles: 0, joints: 0, meshes: 0, morphs: 0, clips: gltf.animations.length, texture: 0 };
    root.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      stats.meshes++;
      stats.triangles += triangles(m);
      stats.morphs += Object.keys(m.morphTargetDictionary ?? {}).length;
      const s = (m as T.SkinnedMesh).skeleton;
      if (s) stats.joints = Math.max(stats.joints, s.bones.length);
      m.castShadow = true;
      m.frustumCulled = false; // skinned: the bind-pose bounds do not follow a pose
      for (const mat of [m.material].flat())
        for (const t of textures(mat)) {
          const img = t.image as { width?: number; height?: number } | undefined;
          stats.texture = Math.max(stats.texture, img?.width ?? 0, img?.height ?? 0);
        }
    });
    // Feet on the floor, centred on the spot; a model far off a person's size is scaled to 1.8 m.
    const box = new T.Box3().setFromObject(root);
    const tall = box.max.y - box.min.y;
    const scale = tall > 0 && (tall < 0.3 || tall > 6) ? 1.8 / tall : 1;
    root.scale.setScalar(scale);
    box.setFromObject(root);
    const c = box.getCenter(new T.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z);
    root.visible = false;
    holder.add(root);
    holder.updateMatrixWorld(true);
    box.setFromObject(root);
    const limits = LOCAL_LIMITS;
    const over: LocalModel["over"] = [];
    if (stats.bytes > limits.maxBytes) over.push("bytes");
    if (stats.texture > limits.maxTexture) over.push("texture");
    const id = `local:${++count}`;
    const entry: CharacterEntry = { id, name: file.name, kind: "local", item: id, files: [file.name], origin: "local", rigRoot: (root.getObjectByProperty("isBone", true) as T.Bone | undefined)?.name };
    const model: Loaded = { entry, stats, over, scale, root, size: { tall: box.max.y - box.min.y, wide: Math.max(0.6, box.max.x - box.min.x, box.max.z - box.min.z) } };
    models.set(id, model);
    // Compiled hidden, with the stand's floor, before the first frame that shows it.
    const wasHolder = holder.visible;
    root.visible = true;
    await compile(root);
    root.visible = shown === id;
    holder.visible = wasHolder;
    return model;
  }

  function show(id: string | null) {
    for (const [k, m] of models) m.root.visible = k === id;
    const m = id ? models.get(id) : undefined;
    shown = m ? id! : "";
    holder.visible = !!m;
    if (m) {
      Object.assign(size, m.size);
      key.intensity = 2.2;
    }
  }

  /** Take it out and give back what it holds on the GPU. */
  function drop(id: string) {
    const m = models.get(id);
    if (!m) return false;
    if (shown === id) show(null);
    models.delete(id);
    m.root.removeFromParent();
    const skeletons = new Set<T.Skeleton>();
    m.root.traverse((o) => {
      const mesh = o as T.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const mat of [mesh.material].flat()) {
        for (const t of textures(mat)) {
          t.dispose();
          (t.image as ImageBitmap | undefined)?.close?.();
        }
        mat.dispose();
      }
      const s = (mesh as T.SkinnedMesh).skeleton;
      if (s) skeletons.add(s);
    });
    for (const s of skeletons) s.dispose();
    // The floor's buffers too once the last model is gone (they upload again with the next one).
    if (!models.size) floor.geometry.dispose();
    return true;
  }

  return {
    at,
    size,
    holder,
    open,
    show,
    drop,
    get shown() {
      return shown;
    },
    list: (): LocalModel[] => [...models.values()].map(({ entry, stats, over, scale }) => ({ entry, stats, over, scale })),
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(dark ? 0x232427 : 0xd9dbe0);
    },
    head: () => at.y + size.tall * 0.92,
  };
}
