import * as T from "three";
import type {VrmCharacter, VrmRow, RigMotion, MotionPlayer, LentRig} from "../../packages/project-api/characters"
export type {VrmCharacter, VrmRow} from "../../packages/project-api/characters"
import type { VRM } from "@pixiv/three-vrm";
import { layFloor } from "../../packages/animation/springs";
import type { Entry as Written } from "../../packages/animation/text";
import { freeVrm, loadVrm, loadVrma, studioLook, vrmLoader, vrmaClip } from "./characters/vrm";
import { hold, letGo, putBack, takeOff, type TakenOff } from "./characters/attach";
import { addLevels, type LevelFile, type Levels } from "./characters/lods";
import { whyNotOpened } from "./project/unread";
import { SaidError } from "./lang";
import type { Motions, Solved } from "./motions/onbody";
import type { Clip } from "./timeline";
import { STAND_FLOOR } from "./stagekit/palette";
import { part } from "./ui/chunks";

/** One clip of a VRM character: the motion files it plays, in a chain when there are several. */
type Row = VrmRow;
const BLEND = 0.1;
/** Loops travelled with "Tại chỗ" off jump back after this many cycles, at a seam of the loop. The row says how many; the
 *  rows of projects made before it could go by these names. */
const CYCLES: Record<string, number> = { walk: 3, run: 2 };
/** The solver of the Motion library, for a stand that has motions of it. */
const motionsChunk = part(() => import("./motions/onbody"));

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
  cycles: number;
  /** A motion of the library: the clip itself stays over one spot, whatever its hips do. */
  written?: boolean;
}

/** `written`: the motions of the library that this character has before its own rows, asked anew each time. `heard`: one of
 *  their rows says something new. */
export function vrmStand(scene: T.Scene, key: T.Light, character: VrmCharacter, written?: () => readonly Written[], heard?: () => void) {
  const rig = character.rig
  const rows = character.rows;
  const at = new T.Vector3(0, 0, -70);
  const holder = new T.Group();
  holder.name = "studio_" + character.id;
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: STAND_FLOOR.light, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.floor = true;
  holder.add(floor);
  const body = new T.Group();
  holder.add(body);


  const size = { ...character.size };
  let vrm: VRM | null = null;
  let mixer: T.AnimationMixer | null = null;
  const entries = new Map<string, Entry>();
  let motions: Motions | null = null;
  /** What plays: `playing` is its name, "" at rest. */
  let current: Entry | undefined;
  /** Takes away the floor under the hair and the cloth. */
  let liftFloor = () => {};
  let program: RigMotion | undefined;
  let player: MotionPlayer | undefined;
  /** While the body is lent to a project's fighter: what it plays, read from the fighter. */
  let lentNow: (() => { name: string; t?: number; dur?: number }) | null = null;
  /** The props fit() hung on the model at rest (Rig.fitted), off while a take plays. */
  let fitted: TakenOff[] = [];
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
  /** The lower levels of the file (levels()), and those on the model now. */
  let lower: readonly LevelFile[] = [];
  let lods: Levels | null = null;
  const v = new T.Vector3();

  function hipsAt(out: T.Vector3) {
    const hips = vrm?.humanoid.getNormalizedBoneNode("hips");
    if (!hips) return out.set(0, 0, 0);
    hips.getWorldPosition(out);
    body.updateWorldMatrix(true, false);
    body.worldToLocal(out);
    return out.setY(0);
  }

  function load() {
    if (loading) return loading;
    const loader = vrmLoader();
    const my = ++token;
    const files = [...new Set(rows.flatMap((r) => r.files))];
    // The rig's takes (Rig.motion) load with the character, never before.
    const moves = rig?.motion();
    const library = written && motionsChunk();
    loading = Promise.all([
      Promise.resolve(source()).then((from) =>
        loadVrm(from, { loader, trim: true, stage: true }).catch(async (e) => {
          // HU19: a file that is here is told in the words of Assets.
          throw typeof from === "string" ? e : new SaidError(await whyNotOpened(e, from));
        }),
      ),
      Promise.all(files.map((file) => loadVrma(character.motion(file), loader).then((a) => [file, a] as const))),
      moves,
      library,
    ])
      .then(([model, anims, motion, solver]) => {
        // Swapped for another file while this one loaded: give it back.
        if (my !== token) {
          freeVrm(model);
          return false;
        }
        vrm = model;
        // U2.7: the Studio's one VRM look (./characters/vrm.ts), as Xưởng nhân vật shows it.
        studioLook(model.scene);
        if (model.lookAt) model.lookAt.autoUpdate = false;
        body.add(model.scene);
        if (solver) {
          holder.updateMatrixWorld(true);
          try {
            // Read at rest, before a clip moves it or anything is hung on it.
            motions = solver.motionsOn(model, written!, () => heard?.());
          } catch (e) {
            // Its skeleton lacks a bone that every motion needs: it has its own rows alone.
            console.info(character.name + " has no base motions:", (e as Error).message);
          }
          if (model.springBoneManager) liftFloor = layFloor(model.springBoneManager, holder, motions?.loose ?? []);
        }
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
          entries.set(r.name, { ...r, parts: segs, dur: segs.reduce((s, p) => s + p.len, 0), speed: r.speed ?? 0, cycles: r.cycles ?? CYCLES[r.name] ?? 1 });
        }
        if (!character.first || !play(character.first)) {
          // Static handoff: keep the approved bind pose and initialize springs on this stand. A fitting link only
          // affects this instance.
          holder.updateMatrixWorld(true);
          rig?.fit(model);
          model.springBoneManager?.reset();
          model.update(0);
          program = motion;
          for (const { name, label, loop, dur, cycles = CYCLES[name] ?? 1, ...marks } of motion?.takes ?? []) {
            entries.set(name, { name, label, loop, dur, parts: [], files: [], group: rig!.group, fps: rig!.fps, speed: 0, cycles, marks });
          }
        }
        void hang();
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

  /** Put the lower levels on the model. Without them (or when one fails) it draws in full at every distance. */
  async function hang() {
    const model = vrm;
    if (!model || !lower.length || lods) return;
    const my = token,
      files = lower;
    try {
      const made = await addLevels(model, files);
      if (my !== token || files !== lower || lods) made.drop();
      else (lods = made).show();
    } catch (e) {
      console.warn(character.name + ": its lower levels did not load:", e);
    }
  }

  /** Give back the VRM on the spot and forget its clips (the next load starts over). */
  function unload() {
    token++;
    lods?.drop();
    lods = null;
    loading = null;
    error = "";
    mixer?.stopAllAction();
    mixer = null;
    entries.clear();
    motions?.drop();
    motions = null;
    liftFloor();
    liftFloor = () => {};
    playing = "";
    current = undefined;
    clock = 0;
    // The rig's player, poses and props belong to the VRM given back.
    program = player = standPose = gripPose = undefined;
    fitted = [];
    if (vrm) freeVrm(vrm);
    vrm = null;
    body.position.set(0, 0, 0);
  }

  /** Spring tails live in world space: carry them along when the body jumps, so the hair does not swing. */
  function carrySprings(dx: number, dz: number) {
    if (!dx && !dz) return;
    for (const joint of springs()) for (const tail of [joint._currentTail, joint._prevTail]) tail?.add(v.set(dx, 0, dz));
  }
  /** Each joint the hair and the cloth swing on, with its tail now and a step before. */
  const springs = () => [...(vrm?.springBoneManager?.joints ?? [])] as unknown as { bone: T.Object3D; _currentTail?: T.Vector3; _prevTail?: T.Vector3 }[];

  /** A motion of the library as a row that plays. */
  function rowOf(name: string, { clip, speed, cycles, loop }: Solved): Entry {
    const action = mixer!.clipAction(clip).setLoop(T.LoopRepeat, Infinity),
      dur = clip.duration,
      still = new T.Vector3();
    return { name, label: name, loop, files: [], parts: [{ part: { action, dur }, len: dur, start: still, end: still }], dur, speed, cycles, written: true };
  }

  /** Pose the playing entry at the clock and place the body. */
  function pose(dt: number) {
    const e = current;
    if (!e || !mixer || !vrm) return;
    if (program && player) {
      const t = e.loop ? clock % e.dur : Math.min(clock, e.dur);
      const elapsed = e.loop ? clock % (e.dur * e.cycles) : t;
      body.position.z = inPlace ? 0 : program.travel(e.name, elapsed);
      at.z = holder.position.z + body.position.z;
      player.pose(playing, t);
      return;
    }
    const span = e.speed && !inPlace ? e.dur * e.cycles : e.dur;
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
    if (e.speed || e.written) {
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
    if (!vrm || !playing) return;
    if (!player || !standPose) {
      // A model without a rig that came without a clip stands as it came.
      if (character.first) return;
      playing = "";
      current = undefined;
      mixer?.stopAllAction();
      vrm.humanoid.resetNormalizedPose();
      still();
      return;
    }
    playing = "";
    current = undefined;
    // What the player holds comes off; what fit() hung on at rest goes back where it hung (none, one or several props,
    // on any bone or node the project named).
    letGo(player.held);
    putBack(fitted);
    fitted = [];
    vrm.humanoid.setNormalizedPose(standPose);
    still();
  }
  /** At its place on the stand, with the face and the hair at rest. */
  function still() {
    motions?.furnish({}, holder);
    vrm!.expressionManager?.resetValues();
    body.position.set(0, body.position.y, 0);
    floor.position.z = 0;
    at.x = holder.position.x;
    at.z = holder.position.z;
    floor.scale.y = 1;
    size.wide = character.size.wide;
    vrm!.update(0);
    vrm!.springBoneManager?.reset();
  }

  function play(name: string) {
    if (!mixer) return false;
    // Solved here and now the first time, so that it stands in its first frame when this is done.
    const made = motions?.ready(name),
      e = made ? rowOf(name, made) : entries.get(name);
    if (!e) return false;
    mixer.stopAllAction();
    if (program && vrm && !playing) {
      standPose = vrm.humanoid.getNormalizedPose();
      fitted = takeOff(vrm, rig?.fitted);
      if (player && gripPose) {
        // Back on the points the project declared for them (MotionPlayer.held).
        hold(vrm, player.held);
        vrm.humanoid.setNormalizedPose(gripPose);
      } else {
        vrm.humanoid.resetNormalizedPose();
        player = program.create(vrm);
        gripPose = vrm.humanoid.getNormalizedPose();
      }
    }
    playing = name;
    current = e;
    clock = 0;
    const duration = e.dur * e.cycles;
    const travel = inPlace ? 0 : program ? program.travel(name, duration) : e.speed * duration;
    floor.scale.set(1, 1, 1);
    floor.position.z = 0;
    if (travel) {
      // A long floor under the whole travel, forward or back.
      floor.scale.y = (Math.abs(travel) + 2.4) / 2.4;
      floor.position.z = travel / 2;
    }
    size.wide = e.speed ? 1.6 : character.size.wide;
    if (program) size.wide = rig!.width(name);
    pose(0);
    // In its first frame it stands where its seat has to be.
    motions?.furnish(made?.on ?? {}, holder);
    if (!program) vrm?.springBoneManager?.reset();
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
    /** The lower levels of the file it shows, nearest first (none: one level at every distance). */
    levels(next: readonly LevelFile[]) {
      if (next.map((l) => l.url).join() === lower.map((l) => l.url).join()) return;
      lods?.drop();
      lods = null;
      lower = next;
      void hang();
    },
    unload,
    rest,
    /** Lend the exact preview rig to a project's fighter (practice capability): posed in the rig's idle, its warm takes
     *  posed once, the body at the origin for the project to parent under its own root. The turntable and its
     *  coordinate system stay behind; only the borrower advances the pose, and `now` says what it plays. give() puts
     *  the body back on the stand at rest. */
    lend(now: () => { name: string; t?: number; dur?: number }): LentRig {
      if (!rig || !program) throw Error(character.name + " has no rig to lend");
      play(rig.idle);
      const motion = player!;
      for (const name of rig.warm) motion.pose(name, 0);
      body.position.setScalar(0);
      holder.visible = false;
      lentNow = now;
      return {
        body,
        player: motion,
        give() {
          holder.add(body);
          holder.visible = true;
          lentNow = null;
          rest();
        },
      };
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
      floorMaterial.color.set(STAND_FLOOR[dark ? "dark" : "light"]);
    },
    clips(): Clip[] {
      return [...(motions?.clips() ?? []), ...[...entries.values()].map((e) => ({ name: e.name, label: e.label, group: e.group ?? character.name, fps: e.fps ?? 30, dur: e.dur, ...e.marks }))];
    },
    /** The clip it opens in: the way to stand of the library, where its body takes one. */
    opens: () => motions?.opens(),
    play,
    now(): { name: string; t?: number; dur?: number } {
      if (lentNow) return lentNow();
      const e = current;
      if (!e) return { name: "" };
      // A one-shot clip that has run out reads as ended, so the timeline's loop starts it again.
      if (!e.loop && clock >= e.dur) return { name: "" };
      return { name: playing, t: e.loop ? clock % e.dur : clock, dur: e.dur };
    },
    seek(t: number) {
      const e = current;
      if (!e) return;
      clock = Math.max(0, Math.min(t, e.dur));
      pose(0);
    },
    /** Which round of a walk it is in, and how its hair and cloth hang (apps/studio/subject.ts, keep). */
    keep() {
      const on = playing,
        was = clock,
        hung = springs().map((j) => ({ j, turn: j.bone.quaternion.clone(), tail: j._currentTail?.clone(), before: j._prevTail?.clone() }));
      return () => {
        if (playing !== on) return;
        if (on && clock !== was) (clock = was), pose(0);
        for (const { j, turn, tail, before } of hung) {
          j.bone.quaternion.copy(turn);
          if (tail) j._currentTail?.copy(tail);
          if (before) j._prevTail?.copy(before);
        }
      };
    },
    inPlace(on: boolean) {
      if (inPlace === on) return;
      inPlace = on;
      if (playing) {
        const time = clock;
        play(playing);
        if (program) {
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
      lods?.sync();
    },
    elevation: () => 0,
    closeUp: (): { point: T.Vector3; angle: number } | undefined => undefined,
    top(): number {
      if (program && playing) return rig!.height(playing);
      return size.tall + 0.06;
    },
    head(): number {
      const head = vrm?.humanoid.getNormalizedBoneNode("head");
      if (head) return head.getWorldPosition(v).y;
      return at.y + size.tall * 0.92;
    },
  };
}
