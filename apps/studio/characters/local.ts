// Studio v2 A2: a model opened from this machine (.glb, .vrm, or a .gltf with everything inside it). It is read through an object
// URL, never uploaded or copied into the project, loaded with the same GLTFLoader and meshopt decoder the game uses, put on a
// spot of its own (hidden, beside the weapon stand and HIYUKI's), compiled with renderer.compileAsync, and only then shown.
// A VRM is read as one (./vrm.ts): it faces the camera and has the Studio's look, and stands still, with no clip.
// It lives until the page reloads; drop() gives back every geometry, texture and material it brought.
// U2.3: a GLB model saved through Tài nguyên opens on the same spot under its project item (`model:<id>`, ./saved.ts); it
// stays out of list() (Sổ nhân vật's "Model từ máy" and its Bỏ are for the models of this page only).
// U2.6: the model's own clips play on the editor's mixer (./mixer.ts), so Hoạt ảnh lists, plays and scrubs them; the
// item's subject kind (apps/studio/subject.ts) asks clips(), now(), play(), seek(), inPlace(), settle() and root().
import { SaidError, t } from "../lang";
import * as T from "three";
import { renderHooks } from "../renderhooks";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { CharacterEntry } from "./registry";
import { isStudio, texturesOf } from "./model";
import { isVrm } from "./is-vrm";
import { loadVrm, studioLook } from "./vrm";
import { clipMixer, madeAt, type ClipMixer } from "./mixer";
import { STAND_FLOOR } from "../stagekit/palette";
import type { Clip } from "../timeline";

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
  clips: ClipMixer;
  /** They, as the timeline lists them. */
  list: Clip[];
  /** Opened under a project item (a saved model), not as a model of this page. */
  saved: boolean;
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
const textures = (m: T.Material) => texturesOf(m).map(([, tex]) => tex);

/** Why the loader gave up, in words that say what to do; its own message goes to the console. */
function unread(e: unknown) {
  const said = String((e as Error)?.message);
  console.warn("model file:", e);
  if (/DRACOLoader|KTX2Loader/.test(said)) return new SaidError(t("it is packed with Draco or KTX2, which the Studio does not read; export it without them"));
  if (/Failed to load buffer/.test(said)) return new SaidError(t("it needs other files beside it; export it as one .glb file"));
  return new SaidError(t("the file is damaged, or is not a glTF 2.0 model"));
}

export function localStand(scene: T.Scene, key: T.Light) {
  const at = new T.Vector3(0, 0, -140);
  const holder = new T.Group();
  holder.name = "studio_local";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: STAND_FLOOR.light, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  holder.add(floor);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = new Map<string, Loaded>();
  const size = { tall: 1.8, wide: 1.2 };
  let shown = "";
  let count = 0;
  /** "Tại chỗ" as the timeline last said, for the models opened after. */
  let still = true;
  // The renderer, camera and target of the last frame, for the compile before the first show.
  let device: { r: T.WebGLRenderer; camera: T.Camera; target: T.WebGLRenderTarget | null } | null = null;
  renderHooks(scene).before("local.device", (r, _scene, camera, target = null) => void (device = { r, camera, target }));

  async function compile(o: T.Object3D) {
    if (!device) return;
    const { r, camera, target } = device;
    const was = r.getRenderTarget();
    r.setRenderTarget(target);
    const job = r.compileAsync(o, camera, scene);
    r.setRenderTarget(was);
    await job;
  }

  /** Read, place, compile; resolves with the new model, hidden until show(). `item` opens it under that project item
   *  (a model saved through Tài nguyên) in place of a new `local:<n>`. */
  async function open(file: File, item?: string): Promise<LocalModel> {
    if (!/\.(glb|gltf|vrm)$/i.test(file.name)) throw new SaidError(t("only a self-contained .glb, .gltf or .vrm is accepted"));
    if (item && models.has(item)) throw new Error(t("{item} is already open", { item }));
    const url = URL.createObjectURL(file);
    let root: T.Object3D,
      animations: T.AnimationClip[] = [];
    try {
      const bytes = await file.arrayBuffer();
      if (isVrm(bytes)) {
        root = (await loadVrm(bytes, { trim: true, stage: true })).scene;
        studioLook(root);
      } else ({ scene: root, animations } = await loader.loadAsync(url));
    } catch (e) {
      throw unread(e);
    } finally {
      URL.revokeObjectURL(url);
    }
    const stats: LocalStats = { bytes: file.size, triangles: 0, joints: 0, meshes: 0, morphs: 0, clips: animations.length, texture: 0 };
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
    const id = item ?? `local:${++count}`;
    const entry: CharacterEntry = { id, name: file.name, kind: "local", item: id, files: [file.name], origin: item ? "repo" : "local", rigRoot: (root.getObjectByProperty("isBone", true) as T.Bone | undefined)?.name };
    const clips = clipMixer(root, animations);
    clips.inPlace(still);
    const list = clips.clips.map((c): Clip => ({ name: c.name, dur: c.duration, fps: madeAt(c), group: entry.name }));
    const model: Loaded = { entry, stats, over, scale, root, clips, list, saved: !!item, size: { tall: box.max.y - box.min.y, wide: Math.max(0.6, box.max.x - box.min.x, box.max.z - box.min.z) } };
    models.set(id, model);
    // Compiled before the first frame that shows it. It is seen only while three.js reads its materials and lights, and no frame
    // is drawn then: another file may stand on the same stand, and what is on show meanwhile is for show() alone to say.
    root.visible = true;
    const compiled = compile(root);
    root.visible = false;
    await compiled;
    return model;
  }

  function show(id: string | null) {
    for (const [k, m] of models) {
      m.root.visible = k === id;
      // What played on a model put away does not go on under the next one.
      if (k !== id && k === shown) m.clips.stop();
    }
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
    m.clips.dispose();
    m.root.removeFromParent();
    const skeletons = new Set<T.Skeleton>();
    m.root.traverse((o) => {
      const mesh = o as T.Mesh;
      // The Studio's own (a material mode that is on) are every model's.
      if (!mesh.isMesh || isStudio(mesh)) return;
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

  const now = () => models.get(shown);
  const v = new T.Vector3();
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
    /** The models opened from this machine on this page (not the saved ones). */
    list: (): LocalModel[] => [...models.values()].filter((m) => !m.saved).map(({ entry, stats, over, scale }) => ({ entry, stats, over, scale })),
    /** The book's entry of any model on the spot, saved ones too. */
    entry: (id: string) => models.get(id)?.entry,
    has: (id: string) => models.has(id),
    // U2.6: the clips of the model shown, on its mixer.
    clips: (): Clip[] => now()?.list ?? [],
    play(name: string) {
      now()?.clips.play(name);
    },
    /** What plays; a clip that ran out reads as ended, so the timeline's loop starts it again (as on the VRM stands). */
    now(): { name: string; t?: number; dur?: number } {
      const c = now()?.clips;
      return !c || c.ended() ? { name: "" } : c.now();
    },
    seek: (t: number) => now()?.clips.seek(t),
    /** "Tại chỗ" for every model, so the setting holds when the item changes. */
    inPlace(on: boolean) {
      still = on;
      for (const m of models.values()) m.clips.inPlace(on);
    },
    /** Back to the rest pose: nothing plays, the root where it stood. */
    settle: () => now()?.clips.stop(),
    /** The ground point under the root the playing clip moves (the spot when none moves it, or "Tại chỗ" holds it). */
    root(out: T.Vector3) {
      const c = now()?.clips;
      const m = c?.motion;
      if (!m || c!.still) return out.copy(at);
      m.node.getWorldPosition(v);
      return out.set(v.x, at.y, v.z);
    },
    /** Each frame: the clip of the model shown moves on by `raw` seconds at `rate`. */
    tick(raw: number, rate: number) {
      if (!holder.visible) return;
      now()?.clips.update(Math.min(raw * rate, 0.1));
    },
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(STAND_FLOOR[dark ? "dark" : "light"]);
    },
    head: () => at.y + size.tall * 0.92,
  };
}
