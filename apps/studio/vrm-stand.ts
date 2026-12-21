// A pinned VRM character on her own spot in the Studio (Tạ Hồi Yến): the project's pinned model, loaded the first time
// she is chosen, standing on a floor disc away from the fighters, only one stand shown at a time. Her takes come from
// projects/studio-demo/content/characters/ta-hoi-yen-motion.ts and play on the Xuyên Vũ katana; the Phòng tập borrows
// this rig for her fighter (enterFight). `?equip=xuyen-vu` fits the katana to her right hand on this instance only.
import * as T from "three";
import { pinnedModel } from "./project/session";
import { fitXuyenVu } from "../../projects/studio-demo/content/characters/ta-hoi-yen-fit";
import type * as YenMotion from "../../projects/studio-demo/content/characters/ta-hoi-yen-motion";
import type { YenFighter, yenFighter } from "../../projects/studio-demo/content/practice/ta-hoi-yen";
import type { TA_HOI_YEN } from "../../projects/studio-demo/content/characters/ta-hoi-yen";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { VRMLookAtQuaternionProxy } from "@pixiv/three-vrm-animation";
import type { Clip } from "./timeline";

/** Loops travelled with "Tại chỗ" off jump back after this many cycles, at a seam of the loop. */
const CYCLES = { walk: 3, run: 2 } as Record<string, number>;

interface Entry {
  name: string;
  label: string;
  loop: boolean;
  dur: number;
  group: string;
  fps: number;
  marks: Pick<Clip, "hits" | "swings" | "cancel" | "phases">;
}

export function vrmStand(scene: T.Scene, key: T.Light, character: typeof TA_HOI_YEN) {
  const at = new T.Vector3(0, 0, -70);
  const holder = new T.Group();
  holder.name = "studio_" + character.id;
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

  const fitting = new URLSearchParams(location.search).get("equip") === "xuyen-vu";
  const size = { tall: 1.607, wide: fitting ? 1.82 : 1.45 };
  let vrm: VRM | null = null;
  const entries = new Map<string, Entry>();
  let yen: typeof YenMotion | undefined;
  let yenPlayer: ReturnType<typeof YenMotion.createYenMotion> | undefined;
  let duel: YenFighter | null = null;
  let fittingSword: T.Object3D | undefined;
  let standPose: ReturnType<VRM["humanoid"]["getNormalizedPose"]> | undefined;
  let gripPose: typeof standPose;
  let playing = "";
  let clock = 0;
  let inPlace = true;
  let loading: Promise<boolean> | null = null;
  let error = "";
  const v = new T.Vector3();

  // MToon adds up every light, and the Studio's (sun, sky, fill and the stand key, about 7.6 in all, then ACES) burn it
  // white. Half the lit and shade colours bring back the look of the approved shading.
  const dimmed = new Set<T.Material>();
  function dim(m: T.Material) {
    const mt = m as T.Material & { color?: T.Color; shadeColorFactor?: T.Color };
    if (dimmed.has(m) || !mt.color || !mt.shadeColorFactor) return;
    dimmed.add(m);
    mt.color.multiplyScalar(0.55);
    mt.shadeColorFactor.multiplyScalar(0.55);
  }

  function load() {
    if (loading) return loading;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    const source = pinnedModel(character).then((bytes) => loader.parseAsync(bytes, ""));
    const moves = import("../../projects/studio-demo/content/characters/ta-hoi-yen-motion");
    loading = Promise.all([source, moves])
      .then(([gltf, motion]) => {
        const model = gltf.userData.vrm as VRM | undefined;
        if (!model) throw new Error(character.id + " holds no VRM");
        vrm = model;
        VRMUtils.removeUnnecessaryVertices(model.scene);
        model.scene.traverse((o) => {
          const mesh = o as T.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // skinned: the bind-pose bounds do not follow the bones
          for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) dim(m);
        });
        if (model.lookAt) {
          const proxy = new VRMLookAtQuaternionProxy(model.lookAt);
          proxy.name = "VRMLookAtQuaternionProxy";
          model.scene.add(proxy);
          model.lookAt.autoUpdate = false;
        }
        body.add(model.scene);
        // The normal handoff stays in bind pose. A fitting link only affects this instance.
        holder.updateMatrixWorld(true);
        if (fitting) fitXuyenVu(model);
        model.springBoneManager?.reset();
        model.update(0);
        yen = motion;
        for (const { name, label, loop, dur, ...marks } of motion.yenTakes) {
          entries.set(name, { name, label, loop, dur, group: "Xuyên Vũ", fps: 60, marks });
        }
        return true;
      })
      .catch((e) => {
        error = String(e?.message ?? e);
        console.warn(character.name + " did not load:", error);
        loading = null;
        return false;
      });
    return loading;
  }

  /** Pose the playing take at the clock and place the body. */
  function pose() {
    const e = entries.get(playing);
    if (!e || !vrm || !yen || !yenPlayer) return;
    const t = e.loop ? clock % e.dur : Math.min(clock, e.dur);
    const elapsed = e.loop ? clock % (e.dur * (CYCLES[e.name] ?? 1)) : t;
    body.position.z = inPlace ? 0 : yen.yenTravel(e.name, elapsed);
    at.z = holder.position.z + body.position.z;
    yenPlayer.pose(playing, t);
  }

  function rest() {
    if (!vrm || !yenPlayer || !standPose || !playing) return;
    playing = "";
    yenPlayer.sword.removeFromParent();
    if (fittingSword) vrm.humanoid.getRawBoneNode("rightHand")!.add(fittingSword);
    vrm.humanoid.setNormalizedPose(standPose);
    vrm.expressionManager?.resetValues();
    body.position.z = floor.position.z = 0;
    at.z = holder.position.z;
    floor.scale.y = 1;
    size.wide = fitting ? 1.82 : 1.45;
    vrm.update(0);
    vrm.springBoneManager?.reset();
  }

  function play(name: string) {
    const e = entries.get(name);
    if (!e || !vrm || !yen) return false;
    if (!playing) {
      standPose = vrm.humanoid.getNormalizedPose();
      fittingSword = vrm.scene.getObjectByName("XuyenVu")?.removeFromParent();
      if (yenPlayer && gripPose) {
        vrm.humanoid.getNormalizedBoneNode("rightHand")!.add(yenPlayer.sword);
        vrm.humanoid.setNormalizedPose(gripPose);
      } else {
        vrm.humanoid.resetNormalizedPose();
        yenPlayer = yen.createYenMotion(vrm);
        gripPose = vrm.humanoid.getNormalizedPose();
      }
    }
    playing = name;
    clock = 0;
    const travel = inPlace ? 0 : yen.yenTravel(name, e.dur * (CYCLES[name] ?? 1));
    floor.scale.set(1, 1, 1);
    floor.position.z = 0;
    if (travel) {
      // A long floor under the whole travel.
      floor.scale.y = (travel + 2.4) / 2.4;
      floor.position.z = travel / 2;
    }
    size.wide = name === "idle" ? 1.95 : name === "run" ? 2.85 : 3.3;
    pose();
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
      return !!vrm;
    },
    load,
    rest,
    // Borrow the exact preview rig for the fight. The turntable and its
    // coordinate system stay behind. Only the fight advances the pose here.
    enterFight(hero: T.Object3D, target: T.Vector3, build: typeof yenFighter) {
      play("idle");
      const motion = yenPlayer!;
      for (const name of ["run", "dash", "combo"]) motion.pose(name, 0);
      body.position.setScalar(0);
      hero.add(body);
      holder.visible = false;
      duel = build(hero, target, motion, () => {
        holder.add(body);
        holder.visible = true;
        duel = null;
        rest();
      });
      return duel;
    },
    show(on: boolean) {
      holder.visible = on;
      key.intensity = on ? 2.2 : key.intensity;
      if (on) void load();
      else rest();
    },
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(dark ? 0x232427 : 0xd9dbe0);
    },
    clips(): Clip[] {
      return [...entries.values()].map((e) => ({ name: e.name, label: e.label, group: e.group, fps: e.fps, dur: e.dur, ...e.marks }));
    },
    play,
    now(): { name: string; t?: number; dur?: number } {
      if (duel) return duel.now();
      const e = entries.get(playing);
      if (!e) return { name: "" };
      // A one-shot take that has run out reads as ended, so the timeline's loop starts it again.
      if (!e.loop && clock >= e.dur) return { name: "" };
      return { name: playing, t: e.loop ? clock % e.dur : clock, dur: e.dur };
    },
    seek(t: number) {
      const e = entries.get(playing);
      if (!e) return;
      clock = Math.max(0, Math.min(t, e.dur));
      pose();
    },
    inPlace(on: boolean) {
      if (inPlace === on) return;
      inPlace = on;
      if (playing) {
        const time = clock;
        play(playing);
        clock = time;
        pose();
      }
    },
    tick(raw: number, rate: number) {
      if (!holder.visible || !vrm) return;
      // The first frame after loading can carry the whole loading stall.
      const dt = Math.min(raw * rate, 0.1);
      clock += dt;
      if (playing) pose();
      else vrm.update(dt);
    },
    elevation: () => 0,
    closeUp: (): { point: T.Vector3; angle: number } | undefined => undefined,
    top(): number {
      if (playing) return playing === "combo" || playing === "atk3" ? 2.8 : playing.startsWith("atk") ? 2.45 : 1.72;
      return size.tall + 0.06;
    },
    head(): number {
      const head = vrm?.humanoid.getNormalizedBoneNode("head");
      if (head) return head.getWorldPosition(v).y;
      return at.y + size.tall * 0.92;
    },
  };
}
