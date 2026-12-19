// Tuyết Ly (雪璃) on her own spot in the Studio: an original VRM 1.0 character modelled, rigged and animated in Blender
// (work/xueli/v01, not in git). public/assets/xueli/xueli.vrm (30 MB, not in git: see docs/assets.md) carries her
// MToon materials, springs, expressions and her katana, rigid on the weapon_R bone, so no props are added here.
// Her eight clips are VRMA files played through three-vrm-animation, the same path as the VRM workshop (vrm/view.ts).
// Like HIYUKI she is not a fighter and no game code knows her: she stands away from the fighters on a floor disc of her
// own, only one of the two shown at a time, and loads the first time she is chosen.
// Time is kept here, not by the mixer, so the three-cut chain plays its clips back to back from one clock.
// The walk and run loops are made in place: the game moves her root at their speed (work/xueli/v01/16/*-gait.json),
// so with "Tại chỗ" off the Studio does the same, and her planted feet then stay put on the floor.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";
import type { Clip } from "./timeline";

export const XUELI = { id: "xueli", name: "Tuyết Ly", sub: "VRM · Katana", url: "/assets/xueli/xueli.vrm" } as const;
const DIR = "/assets/xueli/";
const GROUP = "Tuyết Ly";

/** The list in its order: [name, label, loop, files, speed (m/s) of an in-place loop]. */
const LIST: [name: string, label: string, loop: boolean, files: string[], speed?: number][] = [
  ["idle", "Đứng chờ", true, ["xueli_idle"]],
  ["walk", "Đi bộ (1 m/s)", true, ["xueli_walk"], 1],
  ["run", "Chạy (3 m/s)", true, ["xueli_run"], 3],
  ["draw_guard", "Vào thế", false, ["xueli_draw_guard"]],
  ["guard", "Thế thủ", true, ["xueli_guard"]],
  ["atk1", "Đòn 1 · chém chéo", false, ["xueli_atk1"]],
  ["atk2", "Đòn 2 · chém ngang", false, ["xueli_atk2"]],
  ["atk3", "Đòn 3 · chém vòng", false, ["xueli_atk3"]],
  ["combo", "Chuỗi 3 đòn", false, ["xueli_atk1", "xueli_atk2", "xueli_atk3"]],
];
/** Loops travelled with "Tại chỗ" off jump back after this many cycles, at a seam of the loop. */
const CYCLES = { walk: 3, run: 2 } as Record<string, number>;

interface Part {
  action: T.AnimationAction;
  dur: number;
  /** Hips on the first and last frame, horizontal, in the body's space. */
  start: T.Vector3;
  end: T.Vector3;
}
interface Entry {
  name: string;
  label: string;
  loop: boolean;
  parts: Part[];
  dur: number;
  speed: number;
}

export function xueliStand(scene: T.Scene, key: T.Light) {
  const at = new T.Vector3(0, 0, -70);
  const holder = new T.Group();
  holder.name = "studio_xueli";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: 0xd9dbe0, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  holder.add(floor);
  const body = new T.Group();
  holder.add(body);

  const size = { tall: 1.66, wide: 1.2 };
  let vrm: VRM | null = null;
  let mixer: T.AnimationMixer | null = null;
  const entries = new Map<string, Entry>();
  let playing = "";
  let clock = 0;
  let inPlace = true;
  let loading: Promise<boolean> | null = null;
  let error = "";
  const v = new T.Vector3();

  function hipsAt(out: T.Vector3) {
    const hips = vrm?.humanoid.getNormalizedBoneNode("hips");
    if (!hips) return out.set(0, 0, 0);
    hips.getWorldPosition(out);
    body.updateWorldMatrix(true, false);
    body.worldToLocal(out);
    return out.setY(0);
  }

  // MToon adds up every light, and the Studio's (sun, sky, fill and the stand key, about 7.6 in all, then ACES) burn her
  // white. Half her lit and shade colours bring back the look of the lavender shading she was approved with.
  const dimmed = new Set<T.Material>();
  function dim(m: T.Material) {
    const mt = m as T.Material & { color?: T.Color; shadeColorFactor?: T.Color };
    if (dimmed.has(m) || !mt.color || !mt.shadeColorFactor) return;
    dimmed.add(m);
    mt.color.multiplyScalar(0.55);
    mt.shadeColorFactor.multiplyScalar(0.55);
  }

  function load() {
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
    const anim = (file: string) =>
      loader.loadAsync(DIR + file + ".vrma").then((g) => {
        const a = (g.userData.vrmAnimations as VRMAnimation[] | undefined)?.[0];
        if (!a) throw new Error(file + ".vrma holds no VRM animation");
        return [file, a] as const;
      });
    const files = [...new Set(LIST.flatMap(([, , , f]) => f))];
    loading ??= Promise.all([loader.loadAsync(XUELI.url), Promise.all(files.map(anim))])
      .then(([gltf, anims]) => {
        const model = gltf.userData.vrm as VRM | undefined;
        if (!model) throw new Error("xueli.vrm holds no VRM");
        vrm = model;
        VRMUtils.removeUnnecessaryVertices(model.scene);
        model.scene.traverse((o) => {
          const mesh = o as T.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // skinned: the bind-pose bounds do not follow the clips
          for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) dim(m);
        });
        if (model.lookAt) {
          const proxy = new VRMLookAtQuaternionProxy(model.lookAt);
          proxy.name = "VRMLookAtQuaternionProxy";
          model.scene.add(proxy);
          model.lookAt.autoUpdate = false;
        }
        body.add(model.scene);
        mixer = new T.AnimationMixer(model.scene);
        const byFile = new Map(anims);
        const parts = new Map<string, Part>();
        for (const [file, a] of byFile) {
          const action = mixer.clipAction(createVRMAnimationClip(a, model));
          action.setLoop(T.LoopRepeat, Infinity);
          const dur = action.getClip().duration;
          const part: Part = { action, dur, start: new T.Vector3(), end: new T.Vector3() };
          action.play();
          for (const [t, out] of [[0, part.start], [dur - 1e-4, part.end]] as const) {
            action.time = t;
            mixer.update(0);
            model.scene.updateMatrixWorld(true);
            hipsAt(out);
          }
          action.stop();
          parts.set(file, part);
        }
        for (const [name, label, loop, files, speed] of LIST) {
          const ps = files.map((f) => parts.get(f)!);
          entries.set(name, { name, label, loop, parts: ps, dur: ps.reduce((s, p) => s + p.dur, 0), speed: speed ?? 0 });
        }
        play("idle");
        return true;
      })
      .catch((e) => {
        error = String(e?.message ?? e);
        console.warn("Tuyết Ly did not load:", error);
        loading = null;
        return false;
      });
    return loading;
  }

  /** Spring tails live in world space: carry them along when the body jumps, so the hair does not swing. */
  function carrySprings(dx: number, dz: number) {
    if (!vrm?.springBoneManager || (!dx && !dz)) return;
    for (const j of vrm.springBoneManager.joints) {
      const joint = j as unknown as { _currentTail?: T.Vector3; _prevTail?: T.Vector3 };
      joint._currentTail?.add(v.set(dx, 0, dz));
      joint._prevTail?.add(v.set(dx, 0, dz));
    }
  }

  /** Pose the playing entry at the clock and place the body. */
  function pose(dt: number) {
    const e = entries.get(playing);
    if (!e || !mixer || !vrm) return;
    const span = e.speed && !inPlace ? e.dur * (CYCLES[e.name] ?? 1) : e.dur;
    let t = e.loop ? clock % span : Math.min(clock, e.dur);
    // Which part of a chain, and how far the parts before it carried her.
    let i = 0;
    const carried = new T.Vector3();
    while (i < e.parts.length - 1 && t >= e.parts[i].dur) {
      carried.add(e.parts[i].end).sub(e.parts[i].start);
      t -= e.parts[i].dur;
      i++;
    }
    const part = e.parts[i];
    for (const p of e.parts) if (p !== part) p.action.stop();
    if (!part.action.isRunning()) part.action.reset().play();
    part.action.time = e.loop ? t % part.dur : Math.min(t, part.dur - 1e-4);
    mixer.update(0);
    const before = body.position.clone();
    body.position.set(0, 0, 0);
    if (e.speed) {
      if (!inPlace) body.position.z = (e.loop ? clock % span : clock) * e.speed;
    } else if (inPlace) {
      // "Tại chỗ": keep the weight shifts, take out the travel of the hips since the first frame.
      holder.updateMatrixWorld(true);
      hipsAt(v).sub(e.parts[0].start);
      body.position.set(-v.x, 0, -v.z);
    } else body.position.copy(carried).sub(part.start).add(e.parts[0].start);
    holder.updateMatrixWorld(true);
    // A jump of more than a stride (a travelled loop going back, a new clip) carries the springs with it.
    const dx = body.position.x - before.x,
      dz = body.position.z - before.z;
    if (Math.hypot(dx, dz) > 0.5) carrySprings(dx, dz);
    at.x = holder.position.x + body.position.x;
    at.z = holder.position.z + body.position.z;
    vrm.update(dt);
  }

  function play(name: string) {
    const e = entries.get(name);
    if (!e || !mixer) return false;
    mixer.stopAllAction();
    playing = name;
    clock = 0;
    const travel = e.speed && !inPlace ? e.speed * e.dur * (CYCLES[name] ?? 1) : 0;
    floor.scale.set(1, 1, 1);
    floor.position.z = 0;
    if (travel) {
      // A long floor under the whole travel.
      floor.scale.y = (travel + 2.4) / 2.4;
      floor.position.z = travel / 2;
    }
    size.wide = name === "combo" || name.startsWith("atk") ? 2.2 : e.speed ? 1.6 : 1.2;
    pose(0);
    vrm?.springBoneManager?.reset();
    return true;
  }

  return {
    at,
    size,
    holder,
    get error() {
      return error;
    },
    get ready() {
      return !!mixer;
    },
    load,
    show(on: boolean) {
      holder.visible = on;
      key.intensity = on ? 2.2 : key.intensity;
      if (on) void load();
    },
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(dark ? 0x232427 : 0xd9dbe0);
    },
    clips(): Clip[] {
      return [...entries.values()].map((e) => ({ name: e.name, label: e.label, group: GROUP, fps: 30, dur: e.dur }));
    },
    play,
    now(): { name: string; t?: number; dur?: number } {
      const e = entries.get(playing);
      if (!e) return { name: "" };
      // A one-shot clip that has run out reads as ended, so the timeline's loop starts it again.
      if (!e.loop && clock >= e.dur) return { name: "" };
      return { name: playing, t: e.loop ? clock % e.dur : clock, dur: e.dur };
    },
    seek(t: number) {
      const e = entries.get(playing);
      if (!e) return;
      clock = Math.max(0, Math.min(t, e.dur));
      pose(0);
    },
    inPlace(on: boolean) {
      if (inPlace === on) return;
      inPlace = on;
      if (playing) play(playing);
    },
    tick(raw: number, rate: number) {
      if (!holder.visible || !mixer) return;
      // The first frame after loading can carry the whole loading stall.
      const dt = Math.min(raw * rate, 0.1);
      clock += dt;
      pose(dt);
    },
    elevation: () => 0,
    closeUp: (): { point: T.Vector3; angle: number } | undefined => undefined,
    top(): number {
      if (playing === "combo" || playing.startsWith("atk") || playing === "draw_guard") return 2.3;
      return size.tall + 0.06;
    },
    head(): number {
      const head = vrm?.humanoid.getNormalizedBoneNode("head");
      if (head) return head.getWorldPosition(v).y;
      return at.y + size.tall * 0.92;
    },
  };
}
