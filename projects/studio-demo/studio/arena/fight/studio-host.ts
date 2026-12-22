import {studio} from "../../services"
// Studio v2 G7: the Studio's side of the fight, out of src/main.ts: the StudioHost object apps/studio/ drives the stage
// through (built when the shell mounts). What the host sets is kept in `studioCtl`
// (fight/studio-ctl.ts) and read by the fight's frame through its hooks. Studio upgrade U4.6: the fighter on stage is
// read only as a PracticeFighter (studioCtl.fighter): the stand-in (projects/studio-demo/content/practice/stand-in.ts,
// no clips, no gauges to fill, no entrance) or the one the Phòng tập put on. The construct's numbers are its data
// (content/practice/tacet.data.ts).
import * as T from "three";
import type { actors } from "../../../content/practice/actors";
import type { cameraRig } from "../camera-rig";
import type { LightRig } from "../../../../../packages/core/lights";
import type { ItemSlot } from "../../../content/items";
import type { Clip, Contributions } from "../../../../../packages/project-api";
import type { PracticeCapability, PracticeFighter } from "../../../../../packages/project-api/practice";
import type { StageFighter } from "../../characters";
import type { Action, FightState } from "../../../runtime/combat/fightstate";
import type { Fight } from "./runtime";
import type { StandIn } from "../../../content/practice/stand-in";
import type { Key } from "../../../runtime/combat/fightstate";
import { TACET } from "../../../content/practice/tacet.data";
import { Mv } from "./flags";
import type { studioControl } from "./studio-ctl";

const PI = Math.PI;
type Cast = Awaited<ReturnType<typeof actors>>;
/** What projects/studio-demo/studio/scene.ts contributes beside the fight: everything but the practice room's stage,
 *  which is this file's. */
export interface StageParts {
  contributions: Omit<Contributions, "practice">;
  practice: Omit<PracticeCapability, "host" | "fight" | "boss" | "fighters" | "enter" | "leave" | "probe"> & {
    /** Its fighters, whose builders this file gives the fighter's root and the target. */
    fighters: StageFighter[];
    /** Does this tree item need the fight in the page? (projects/studio-demo/content/items.ts) */
    needed(item: string): boolean;
    boss: { ids: string[]; clips: Clip[] };
  };
}

export function studioHost(ctx: {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  camera: T.PerspectiveCamera;
  /** The fight's shared state, the Studio's hold on it, and the camera's springs and shake. */
  S: FightState;
  studioCtl: ReturnType<typeof studioControl>["studioCtl"];
  rig: ReturnType<typeof cameraRig>;
  /** The fighter's ground position, where the boss stands, the weapon's point. */
  pos: T.Vector3;
  target: T.Vector3;
  tipNow: T.Vector3;
  hero: Cast["hero"];
  enemy: Cast["enemy"];
  rewind: Cast["rewind"];
  /** The project's stand-in, on stage until the Phòng tập puts another fighter on. */
  standIn: StandIn;
  /** Studio v3 B2: the fight's item slot (projects/studio-demo/content/items.ts), read each time, as it may load later
   *  (fight/frame.ts). */
  slots: { fight: ItemSlot<Fight> };
  fx: { clear(): void };
  vfx: { clear(): void };
  kit: { clear(): void };
  toggleTest(): void;
  preview(kind: string): void;
  reset(): void;
  press(a: Action): void;
}) {
  const { scene, canvas, camera, S, studioCtl, rig, pos, target, tipNow, hero, enemy, rewind, standIn, slots, fx, vfx, kit, toggleTest, preview, press } = ctx;
  const { kickX, kickY, fovKick } = rig,
    // Scratch: each use writes it before reading it.
    tmp = new T.Vector3();
  /** Studio v2 G5, Phòng tập: who stands opposite. "dummy" the construct 2.6 m ahead that never falls or answers,
   *  "tacet" the construct fighting back; null the Studio's quiet stage again. */
  function opponent(kind: "dummy" | "tacet" | null) {
    const fighter = studioCtl.fighter;
    if (fighter !== standIn) {
      fighter.reset();
      S.stop = S.invincible = S.attackTime = S.cd.Shift = 0;
      S.vib = TACET.stagger;
    }
    studioCtl.boss = false;
    if (studioCtl.dummy) target.copy(studioCtl.home);
    studioCtl.dummy = kind === "dummy";
    studioCtl.solo = !kind;
    if (kind === "dummy") {
      studioCtl.home.copy(target);
      const r = hero.rotation.y;
      const gap = fighter.data.dummyGap;
      target.set(pos.x + Math.sin(r) * gap, 0, pos.z + Math.cos(r) * gap);
    }
    S.life = TACET.life;
    // A strike the Studio was playing on the construct does not go on into the fight.
    S.broken = S.attackTime = 0;
    if (S.test !== (kind === "tacet")) toggleTest();
  }
  /** A fighter of the project on the fighter's root, or none (the stand-in fights). */
  function setFighter(next: PracticeFighter | null) {
    studioCtl.fighter.release();
    studioCtl.fighter = next ?? standIn;
    ctx.reset();
  }
  /** A game input ready to use: its cooldown refilled. */
  function input(a: Action) {
    if (a in S.cd) S.cd[a as Key] = 0;
    press(a);
  }
  // The construct's strike playing (boss mode), for the Studio's timeline.
  let strike = "";
  // studio-2: the studio shell, loaded on every page but ?qa. `lights`: the fixed lights the warm-up put in the scene;
  // `parts`: what the project contributes beside the practice room built here (projects/studio-demo/studio/scene.ts).
  function mount(lights: LightRig, parts: StageParts) {
    const { needed, boss: bossParts, fighters, ...practiceParts } = parts.practice;
    const practiceHost: PracticeCapability["host"] = {
          pos,
          hero,
          head: () => studioCtl.fighter.head,
          // studio-7: the fighter stands there clean: no entrance's burst, no form or flight left from the last move.
          settle() {
            studioCtl.fighter.reset();
            fx.clear();
            vfx.clear();
            kit.clear();
            // As a fight starts: the construct's stagger gauge full. Each hit drains it, so a few counters in, the
            // construct broke and slumped in the middle of the move.
            S.vib = TACET.stagger;
            S.broken = 0;
            // Full health for the construct every move hits, and no lock-on left from the last entry.
            S.life = TACET.life;
            S.locked = false;
            // Home, as a new fight starts: walking or a clip with travel leaves the fighter elsewhere.
            pos.set(0, 0, 3.4);
            hero.rotation.y = S.heading = PI;
            studioCtl.anchor.copy(pos);
            // The camera's shake from the last hit ends, and its jitter starts at the same phase: it is a sine of `clock`,
            // the time since the page opened, so a replay run would otherwise shake at a different phase each time.
            kickX.reset();
            kickY.reset();
            fovKick.reset();
            rig.trauma = rig.clock = 0;
            // The construct at rest: a move that hits it (Ephemeral) finds it hovering the same each run.
            S.flinch = 0;
            rewind();
          },
          stance: () => preview("idle"),
          opponent: (kind) => opponent(kind as "dummy" | "tacet" | null),
          // Studio v2 A5: hit-stop and the shake's gain, read by the fight each frame.
          tuning: studioCtl,
          tip: () => {
            studioCtl.fighter.head.getWorldPosition(tmp);
            return [...tipNow.toArray(), ...tmp.toArray()];
          },
          // Studio v2 V4: the fighter's base: Tạ Hồi Yến's blade's base socket, the stand-in's anchor at its right hand.
          hilt: () => studioCtl.fighter.base.getWorldPosition(tmp).toArray(),
          // The camera's place and lens, for the QA bundle.
          lens: () => [...camera.position.toArray(), camera.fov],
          // studio-4: what the fighter plays, with its clock when it has one (the stand-in: its state's name, no clock).
          clip: () => studioCtl.fighter.now(),
          // No fighter plays clips through the fight's host: a picked fighter's play on its character's stand, the
          // stand-in has none. The timeline's replay by name and its seek leave the fight alone.
          clips: () => [],
          playClip() {},
          seek() {},
          inPlace(on: boolean) {
            studioCtl.still = on;
            studioCtl.anchor.copy(pos);
          },
          target,
          dummy(on: boolean) {
            // Off again: back to where the boss stood.
            if (on && !studioCtl.dummy) studioCtl.home.copy(target);
            else if (!on && studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = on;
            studioCtl.solo = !on;
            if (on) {
              const r = hero.rotation.y;
              const gap = studioCtl.fighter.data.dummyGap;
              target.set(pos.x + Math.sin(r) * gap, 0, pos.z + Math.cos(r) * gap);
              S.life = TACET.life;
            }
          },
          solo(on: boolean) {
            studioCtl.solo = on;
          },
    };
    // studio-6: the boss. Its clips are its fight clock (TACET.strike): an attack starts at `start`, its telegraph runs
    // from `warn` to `blow` seconds into the clip.
    const { windup, start, blow, end } = TACET.strike;
    const boss: NonNullable<PracticeCapability["boss"]> = {
          ids: bossParts.ids,
          clips: bossParts.clips,
          show(kind: string | null) {
            strike = "";
            studioCtl.boss = !!kind;
            if (studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = false;
            if (kind) {
              studioCtl.solo = false;
              if (!S.test) toggleTest();
              S.attackTime = 0;
              S.life = TACET.life;
              S.broken = 0;
              // Twelve metres in front of it: out of the shot, out of reach.
              const d = tmp.subVectors(pos, target).setY(0);
              if (d.lengthSq() < 0.01) d.set(0, 0, 1);
              studioCtl.spot.copy(target).addScaledVector(d.normalize(), 12);
            } else {
              if (S.test) toggleTest();
            }
          },
          // Parried (gold) or dodged (red).
          play(clip: string) {
            strike = clip;
            S.parry = clip === "Strike_Parry";
            S.attackTime = start;
          },
          now() {
            const c = S.attackTime;
            return c >= start ? { name: strike, t: c - start, dur: end } : { name: strike || "Idle" };
          },
          // Up to a hundredth before the blow: seeking never lands it.
          seek(t: number) {
            S.attackTime = start + Math.min(t, blow - 0.01);
          },
          busy: () => S.attackTime >= windup,
          group: enemy,
    };
    void studio
      .mount({
        scene,
        canvas,
        lights,
        // A null frame (the Phòng tập) hands the camera back to the fight; `each` keeps running.
        view(frame, each) {
          studioCtl.view = frame;
          studioCtl.each = each;
        },
        // studio-3: notes stop time and record the clip.
        rate(r?: number) {
          if (r !== undefined) Mv.slowmo = r;
          return Mv.slowmo;
        },
        ...parts.contributions,
        practice: {
          ...practiceParts,
          host: practiceHost,
          boss,
          // Its fighters build on this stage's root and target, which never leave the project.
          fighters: fighters.map((f) => ({ ...f, build: async () => { const make = await f.build(); return (rig) => make(hero, target, rig); } })),
          // The Phòng tập's rules (Studio v2 G5, moved out of apps/studio/arenas/practice.ts): the fighter in its rest
          // stance and clean, then Tạ Hồi Yến (or the stand-in) on, then the opponent; on the way out the reverse.
          enter({ fighter, opponent: kind }) {
            practiceHost.stance();
            practiceHost.settle();
            if (fighter) setFighter(fighter());
            opponent(kind as "dummy" | "tacet");
          },
          leave() {
            setFighter(null);
            opponent(null);
            practiceHost.settle();
          },
          // The hit-stop and shake check (apps/studio/qa.ts): from a clean stance, the basic attack on the dummy.
          probe() {
            practiceHost.stance();
            practiceHost.settle();
            practiceHost.dummy(true);
            input("attack");
            return { target: true };
          },
          // Studio v3 B2: the fight (fight/runtime.ts) is a slot, in once its chunk passed the warm gate; it loads in the
          // page through that gate when the Studio needs it (projects/studio-demo/content/items.ts, ../warm.ts).
          fight: {
            loaded: () => slots.fight.loaded,
            needed,
            load: async (progress) => void (await slots.fight.load(progress)),
          },
        },
      })
      .catch((e) => console.error("Studio failed to load", e));
  }
  return { mount };
}
