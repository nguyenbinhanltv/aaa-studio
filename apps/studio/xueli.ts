// Shared VRM stage for the demo. Only Tuyết Ly uses the VRMA sequences below.
// Tuyết Ly (雪璃) on her own spot in the Studio: an original VRM 1.0 character modelled, rigged and animated in Blender
// (work/xueli/v01, not in git). public/assets/xueli/xueli.vrm (30 MB, not in git: see docs/production/assets.md) carries her
// MToon materials, springs, expressions and her katana, rigid on the weapon_R bone, so no props are added here.
// Her eight clips are VRMA files played through three-vrm-animation. The file and the motions open through the Studio's
// one VRM module (apps/studio/characters/vrm.ts); the same stand shows Tạ Hồi Yến and, since round A8 of
// docs/planning/charakuru.md, every character finished in Xưởng nhân vật (apps/studio/characters/project.ts), whose
// file can be swapped for another of its versions.
// Like HIYUKI she is not a fighter and no game code knows her: she stands away from the fighters on a floor disc of her
// own, only one of the two shown at a time, and loads the first time she is chosen.
// Time is kept here, not by the mixer, so the three-cut chain plays its clips back to back from one clock.
// The walk and run loops are made in place: the game moves her root at their speed (work/xueli/v01/16/*-gait.json),
// so with "Tại chỗ" off the Studio does the same, and her planted feet then stay put on the floor.
// HIYUKI's Combat moves are carried over to her (work/xueli/v01/16/combat/retarget.py) at 60 Hz, with the same frame
// numbers, so the kit's hit frames and cancel windows (projects/studio-demo/content/effects/hiyuki-combat/kit.mjs) hold for her too. Its sequences cut
// each move at the frame the next one may start and ease over 6 frames, as the Combat viewer does.
import * as T from "three";
import { pinnedModel } from "./project/session";
import { TA_HOI_YEN } from "../../projects/studio-demo/content/characters/ta-hoi-yen";
import { fitXuyenVu } from "../../projects/studio-demo/content/characters/ta-hoi-yen-fit";
import type * as YenMotion from "../../projects/studio-demo/content/characters/ta-hoi-yen-motion";
import type { YenFighter, yenFighter } from "../../projects/studio-demo/content/practice/ta-hoi-yen";
import type { VRM } from "@pixiv/three-vrm";
import { freeVrm, loadVrm, loadVrma, vrmLoader, vrmaClip } from "./characters/vrm";
import type { Clip } from "./timeline";
import { kit, sequences, score } from "../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs";

export const XUELI = { id: "xueli", name: "Tuyết Ly", sub: "VRM · Katana", url: "/assets/xueli/xueli.vrm" } as const;
const DIR = "/assets/xueli/";

/** One clip of a VRM character: the motion files it plays, in a chain when there are several. */
export interface VrmRow {
  name: string;
  label: string;
  loop: boolean;
  files: string[];
  /** Speed (m/s) of an in-place loop. */
  speed?: number;
  /** Seconds each file plays in a chain before the next takes over; the whole file when left out. */
  cuts?: number[];
  group?: string;
  fps?: number;
  marks?: Pick<Clip, "hits" | "swings" | "cancel" | "phases">;
}
type Row = VrmRow;
const row = (name: string, label: string, loop: boolean, files: string[], speed?: number): Row => ({ name, label, loop, files, speed });
const COMBAT = "Tuyết Ly · Combat (theo HIYUKI)";
/** Tuốt kiếm and Tra kiếm need the katana to leave her hand; her katana is rigid on weapon_R, so they are left out. */
const SHEATH = new Set(["IN", "OUT"]);
const BLEND = 0.1;
/** The list in its order. */
const LIST: Row[] = [
  row("idle", "Đứng chờ", true, ["xueli_idle"]),
  row("walk", "Đi bộ (1 m/s)", true, ["xueli_walk"], 1),
  row("run", "Chạy (3 m/s)", true, ["xueli_run"], 3),
  row("draw_guard", "Vào thế", false, ["xueli_draw_guard"]),
  row("guard", "Thế thủ", true, ["xueli_guard"]),
  row("atk1", "Đòn 1 · chém chéo", false, ["xueli_atk1"]),
  row("atk2", "Đòn 2 · chém ngang", false, ["xueli_atk2"]),
  row("atk3", "Đòn 3 · chém vòng", false, ["xueli_atk3"]),
  row("combo", "Chuỗi 3 đòn", false, ["xueli_atk1", "xueli_atk2", "xueli_atk3"]),
  ...sequences.map(([title, ids], i): Row => {
    const steps = score(ids.split(" ").filter((id) => !SHEATH.has(id)).join(" "));
    const end = steps[steps.length - 1];
    return {
      name: "hyk_seq" + i,
      label: title + (ids.includes("IN") ? " (không tuốt, tra kiếm)" : ""),
      loop: false,
      files: steps.map((m) => "xueli_hyk_" + m.id),
      cuts: steps.map((m) => m.end / 60),
      group: COMBAT,
      fps: 60,
      marks: {
        hits: steps.filter((m) => m.hit !== null && m.hit <= m.end).map((m) => (m.start + m.hit!) / 60),
        phases: steps.map((m) => [m.start / 60, m.id + " · " + m.label] as [number, string]),
        cancel: (end.start + end.end) / 60,
      },
    };
  }),
  ...Object.values(kit)
    .filter((m) => !SHEATH.has(m.id))
    .map((m): Row => {
      const at = Object.values(m.next).concat(m.dodge ?? []);
      return {
        name: "hyk_" + m.id,
        label: m.id + " · " + m.label,
        loop: m.id === "G",
        files: ["xueli_hyk_" + m.id],
        group: COMBAT,
        fps: 60,
        marks: {
          hits: m.hit === null ? undefined : [m.hit / 60],
          swings: m.trail ? [[m.trail[0] / 60, m.trail[1] / 60]] : undefined,
          cancel: at.length ? Math.min(...at) / 60 : undefined,
        },
      };
    }),
];
/** Loops travelled with "Tại chỗ" off jump back after this many cycles, at a seam of the loop. */
const CYCLES = { walk: 3, run: 2 } as Record<string, number>;

interface Part {
  action: T.AnimationAction;
  dur: number;
}
/** One file's turn in an entry: it plays for len seconds. */
interface Seg {
  part: Part;
  len: number;
  /** Hips at the turn's first and last frame, horizontal, in the body's space. */
  start: T.Vector3;
  end: T.Vector3;
}
interface Entry extends Row {
  parts: Seg[];
  dur: number;
  speed: number;
}

/** A VRM character on its own spot: where its file comes from and the clips it plays. */
export interface VrmCharacter {
  id: string;
  name: string;
  /** The file: its URL, or its bytes (a model pinned in the project's editor). */
  source(): string | Promise<ArrayBuffer>;
  /** Its clips, in the list's order. */
  rows: readonly VrmRow[];
  /** The URL of a motion file the rows name. */
  motion(file: string): string;
  /** Height and width (m) of the shot. */
  size: { tall: number; wide: number };
  /** The clip it plays once loaded; without one it stands in its rest pose with its springs settled. */
  first?: string;
}
/** `?equip=xuyen-vu`: Tạ Hồi Yến stands in the Xuyên Vũ fitting pose, with the sword in her right hand, on a wider shot. */
const fittingXuyenVu = () => new URLSearchParams(location.search).get("equip") === "xuyen-vu";
/** Tuyết Ly and Tạ Hồi Yến as VRM characters. */
function known(character: typeof XUELI | typeof TA_HOI_YEN): VrmCharacter {
  if (character.id === XUELI.id)
    return { id: XUELI.id, name: XUELI.name, source: () => XUELI.url, rows: LIST, motion: (f) => DIR + f + ".vrma", size: { tall: 1.66, wide: 1.2 }, first: "idle" };
  // Her pinned model's bytes; her sword clips are code (ta-hoi-yen-motion), loaded with her.
  return { id: TA_HOI_YEN.id, name: TA_HOI_YEN.name, source: () => pinnedModel(TA_HOI_YEN), rows: [], motion: (f) => f, size: { tall: 1.607, wide: fittingXuyenVu() ? 1.82 : 1.45 } };
}

export function vrmStand(scene: T.Scene, key: T.Light, who: typeof XUELI | typeof TA_HOI_YEN | VrmCharacter) {
  const character = "source" in who ? who : known(who);
  const rows = character.rows;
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

  const isYen = character.id === TA_HOI_YEN.id;
  const fitting = isYen && fittingXuyenVu();
  const size = { ...character.size };
  let vrm: VRM | null = null;
  let mixer: T.AnimationMixer | null = null;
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
  /** Where the file comes from now (swap() changes it); a load started for another one is dropped. */
  let source = character.source;
  let token = 0;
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
    if (loading) return loading;
    const loader = vrmLoader();
    const my = ++token;
    const files = [...new Set(rows.flatMap((r) => r.files))];
    // Tạ Hồi Yến's sword clips load with her, never before.
    const moves = isYen ? import("../../projects/studio-demo/content/characters/ta-hoi-yen-motion") : undefined;
    loading = Promise.all([
      Promise.resolve(source()).then((from) => loadVrm(from, { loader, trim: true, stage: true })),
      Promise.all(files.map((file) => loadVrma(character.motion(file), loader).then((a) => [file, a] as const))),
      moves,
    ])
      .then(([model, anims, motion]) => {
        // Swapped for another file while this one loaded: give it back.
        if (my !== token) {
          freeVrm(model);
          return false;
        }
        vrm = model;
        model.scene.traverse((o) => {
          const mesh = o as T.Mesh;
          if (mesh.isMesh) for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) dim(m);
        });
        if (model.lookAt) model.lookAt.autoUpdate = false;
        body.add(model.scene);
        mixer = new T.AnimationMixer(model.scene);
        const byFile = new Map(anims);
        const parts = new Map<string, Part>();
        for (const [file, a] of byFile) {
          const action = mixer.clipAction(vrmaClip(a, model));
          action.setLoop(T.LoopRepeat, Infinity);
          parts.set(file, { action, dur: action.getClip().duration });
        }
        const hipsOf = (part: Part, t: number) => {
          part.action.reset().play();
          part.action.time = t;
          mixer!.update(0);
          model.scene.updateMatrixWorld(true);
          const out = hipsAt(new T.Vector3());
          part.action.stop();
          return out;
        };
        for (const r of rows) {
          const segs = r.files.map((f, i): Seg => {
            const part = parts.get(f)!;
            const len = Math.min(r.cuts?.[i] ?? part.dur, part.dur);
            return { part, len, start: hipsOf(part, 0), end: hipsOf(part, len - 1e-4) };
          });
          entries.set(r.name, { ...r, parts: segs, dur: segs.reduce((s, p) => s + p.len, 0), speed: r.speed ?? 0 });
        }
        if (!character.first || !play(character.first)) {
          // Static handoff: keep the approved bind pose and initialize springs on this stand. A fitting link only
          // affects this instance.
          holder.updateMatrixWorld(true);
          if (fitting) fitXuyenVu(model);
          model.springBoneManager?.reset();
          model.update(0);
          yen = motion;
          for (const { name, label, loop, dur, ...marks } of motion?.yenTakes ?? []) {
            entries.set(name, { name, label, loop, dur, parts: [], files: [], group: "Xuyên Vũ", fps: 60, speed: 0, marks });
          }
        }
        return true;
      })
      .catch((e) => {
        if (my !== token) return false;
        error = String(e?.message ?? e);
        console.warn(character.name + " did not load:", error);
        loading = null;
        return false;
      });
    return loading;
  }

  /** Give back the VRM on the spot and forget its clips (the next load starts over). */
  function unload() {
    token++;
    loading = null;
    error = "";
    mixer?.stopAllAction();
    mixer = null;
    entries.clear();
    playing = "";
    clock = 0;
    // Tạ Hồi Yến's player and poses belong to the VRM given back.
    yen = yenPlayer = standPose = gripPose = fittingSword = undefined;
    if (vrm) freeVrm(vrm);
    vrm = null;
    dimmed.clear();
    body.position.set(0, 0, 0);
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
    if (yen && yenPlayer) {
      const t = e.loop ? clock % e.dur : Math.min(clock, e.dur);
      const elapsed = e.loop ? clock % (e.dur * (CYCLES[e.name] ?? 1)) : t;
      body.position.z = inPlace ? 0 : yen.yenTravel(e.name, elapsed);
      at.z = holder.position.z + body.position.z;
      yenPlayer.pose(playing, t);
      return;
    }
    const span = e.speed && !inPlace ? e.dur * (CYCLES[e.name] ?? 1) : e.dur;
    let t = e.loop ? clock % span : Math.min(clock, e.dur);
    // Which part of a chain, and how far the parts before it carried her.
    let i = 0;
    const carried = new T.Vector3();
    while (i < e.parts.length - 1 && t >= e.parts[i].len) {
      carried.add(e.parts[i].end).sub(e.parts[i].start);
      t -= e.parts[i].len;
      i++;
    }
    const seg = e.parts[i];
    // A cut chain eases out of the move before, which keeps playing past its cut while it fades, so no limb stops dead.
    const prev = i > 0 && e.cuts && t < BLEND ? e.parts[i - 1] : null;
    const w = prev ? T.MathUtils.smoothstep(t, 0, BLEND) : 1;
    for (const p of e.parts) if (p.part !== seg.part && p.part !== prev?.part) p.part.action.stop();
    for (const p of prev ? [prev, seg] : [seg]) if (!p.part.action.isRunning()) p.part.action.reset().play();
    seg.part.action.setEffectiveWeight(w);
    seg.part.action.time = e.loop ? t % seg.part.dur : Math.min(t, seg.len - 1e-4);
    if (prev) {
      prev.part.action.setEffectiveWeight(1 - w);
      prev.part.action.time = Math.min(prev.len + t, prev.part.dur - 1e-4);
    }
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
    } else {
      const from = prev ? v.copy(prev.end).lerp(seg.start, w) : seg.start;
      body.position.copy(carried).sub(from).add(e.parts[0].start);
    }
    holder.updateMatrixWorld(true);
    // A jump of more than a stride (a travelled loop going back, a new clip) carries the springs with it.
    const dx = body.position.x - before.x,
      dz = body.position.z - before.z;
    if (Math.hypot(dx, dz) > 0.5) carrySprings(dx, dz);
    at.x = holder.position.x + body.position.x;
    at.z = holder.position.z + body.position.z;
    vrm.update(dt);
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
    size.wide = character.size.wide;
    vrm.update(0);
    vrm.springBoneManager?.reset();
  }

  function play(name: string) {
    const e = entries.get(name);
    if (!e || !mixer) return false;
    mixer.stopAllAction();
    if (yen && vrm && !playing) {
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
    const duration = e.dur * (CYCLES[name] ?? 1);
    const travel = inPlace ? 0 : yen ? yen.yenTravel(name, duration) : e.speed * duration;
    floor.scale.set(1, 1, 1);
    floor.position.z = 0;
    if (travel) {
      // A long floor under the whole travel.
      floor.scale.y = (travel + 2.4) / 2.4;
      floor.position.z = travel / 2;
    }
    size.wide = name.startsWith("hyk") ? 2.8 : name === "combo" || name.startsWith("atk") ? 2.2 : e.speed ? 1.6 : 1.2;
    if (yen) size.wide = name === "idle" ? 1.95 : name === "run" ? 2.85 : 3.3;
    pose(0);
    if (!yen) vrm?.springBoneManager?.reset();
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
    /** The VRM on the spot, once loaded. */
    get vrm() {
      return vrm;
    },
    load,
    /** Show another file from now on (another version of the character): the one on the spot is given back, and the
     *  new one loads now if the spot shows, else the next time it does. False when it is the same file. */
    swap(next: () => string | Promise<ArrayBuffer>) {
      if (next === source) return false;
      source = next;
      unload();
      if (holder.visible) void load();
      return true;
    },
    unload,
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
      return [...entries.values()].map((e) => ({ name: e.name, label: e.label, group: e.group ?? character.name, fps: e.fps ?? 30, dur: e.dur, ...e.marks }));
    },
    play,
    now(): { name: string; t?: number; dur?: number } {
      if (duel) return duel.now();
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
      if (playing) {
        const time = clock;
        play(playing);
        if (yen) {
          clock = time;
          pose(0);
        }
      }
    },
    tick(raw: number, rate: number) {
      if (!holder.visible || !mixer) return;
      // The first frame after loading can carry the whole loading stall.
      const dt = Math.min(raw * rate, 0.1);
      clock += dt;
      if (playing) pose(dt);
      else vrm?.update(dt);
    },
    elevation: () => 0,
    closeUp: (): { point: T.Vector3; angle: number } | undefined => undefined,
    top(): number {
      if (yen && playing) return playing === "combo" || playing === "atk3" ? 2.8 : playing.startsWith("atk") ? 2.45 : 1.72;
      if (playing.startsWith("hyk")) return 2.6;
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
