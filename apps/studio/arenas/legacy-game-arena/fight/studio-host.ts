// Studio v2 G7: the Studio's side of the fight, out of src/main.ts unchanged: the StudioHost object apps/studio/ drives
// the stage through (built when the shell mounts), Qingxiao's full-Concerto entrance, and the two calls the host shares
// with the test hooks and the old panel: the kit's fills and the opponent. What the host sets is kept in `studioCtl`
// (fight/studio-ctl.ts) and read by the fight's frame through its hooks.
import * as T from "three";
import type { actors } from "../../../../../projects/studio-demo/content/practice/actors";
import type { cameraRig } from "../../../../../packages/core/camera-rig";
import type { LightRig } from "../../../../../packages/core/lights";
import type { ItemSlot, SlotId } from "../../../../../projects/studio-demo/content/items";
import type { Action, FightState } from "../../../../../packages/runtime/fightstate";
import type { foxBoss } from "../../../../../projects/studio-demo/content/practice/foxboss";
import type { Fight } from "./runtime";
import type { stringblade } from "../../../../../projects/studio-demo/content/vfx/stringblade";
import type { team } from "../../../../../projects/studio-demo/content/practice/team";
import type { Key } from "../../../../../packages/runtime/fightstate";
import { Mv } from "./flags";
import type { studioControl } from "./studio-ctl";

const PI = Math.PI;
type Cast = Awaited<ReturnType<typeof actors>>;

export function studioHost(ctx: {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  camera: T.PerspectiveCamera;
  /** The fight's shared state, the Studio's hold on it, and the camera's springs and shake. */
  S: FightState;
  studioCtl: ReturnType<typeof studioControl>["studioCtl"];
  rig: ReturnType<typeof cameraRig>;
  /** The fighter's ground position, where the boss stands, the frame's move input, the weapon's point. */
  pos: T.Vector3;
  target: T.Vector3;
  move: T.Vector3;
  tipNow: T.Vector3;
  hero: Cast["hero"];
  enemy: Cast["enemy"];
  rewind: Cast["rewind"];
  jadeRig: Awaited<ReturnType<typeof stringblade>>;
  party: ReturnType<typeof team>;
  /** Studio v2 G9c: Suhsin's item slot (projects/studio-demo/content/items.ts), read each time, as she may load later. Studio v3 B2: the
   *  fight's slot, the same way (fight/frame.ts). */
  slots: { fox: ItemSlot<Awaited<ReturnType<typeof foxBoss>>>; fight: ItemSlot<Fight> };
  fx: { clear(): void };
  vfx: { clear(): void };
  kit: { clear(): void };
  /** The Torii arena's own objects. */
  toriiStage: T.Object3D[];
  toggleTest(): void;
  /** Her full-Concerto entrance (fight/runtime.ts). */
  enter(): void;
  preview(kind: string): void;
  reset(): void;
  press(a: Action): void;
}) {
  const { scene, canvas, camera, S, studioCtl, rig, pos, target, move, tipNow, hero, enemy, rewind, jadeRig, party, slots, fx, vfx, kit, toriiStage, toggleTest, enter, preview, press } = ctx;
  const squad = party.s,
    { kickX, kickY, fovKick } = rig,
    // Scratch: each use writes it before reading it.
    tmp = new T.Vector3();
  /** Suhsin, if she is loaded (at start-up or in the page). */
  const foxNow = () => slots.fox.value;
  // Studio v2 G5: the kit's fills as calls (host.fill, __qingQA.fill); the old panel's buttons call the same.
  type Fill = "forte" | "fly" | "energy";
  function fill(what: Fill) {
    if (what === "forte") { if (!squad.trans) squad.heart = squad.cadence = 100 }
    else if (what === "fly") { squad.qi = 100; party.takeoff() }
    else { squad.energy = 125; S.cd.R = 0 }
  }
  /** Studio v2 G5, Phòng tập: who stands opposite. "dummy" the construct 2.6 m ahead that never falls or answers,
   *  "tacet" the construct fighting back, "fox" Suhsin fighting back; null the Studio's quiet stage again. */
  function opponent(kind: "dummy" | "tacet" | "fox" | null) {
    if (studioCtl.yen) {
      studioCtl.yen.reset();
      S.stop = S.invincible = S.attackTime = S.cd.Shift = 0;
      S.vib = 100;
    }
    const fox = foxNow();
    const want = kind === "fox" && fox ? "fox" : "tacet";
    if (fox && fox.selected !== want) fox.select(want);
    studioCtl.boss = false;
    if (studioCtl.dummy) target.copy(studioCtl.home);
    studioCtl.dummy = kind === "dummy";
    studioCtl.solo = !kind;
    if (kind === "dummy") {
      studioCtl.home.copy(target);
      const r = hero.rotation.y;
      const gap = studioCtl.yen?.dummyGap ?? 2.6;
      target.set(pos.x + Math.sin(r) * gap, 0, pos.z + Math.cos(r) * gap);
    }
    S.life = 100000;
    S.broken = 0;
    if (S.test !== (kind === "tacet" || kind === "fox")) toggleTest();
  }
  // studio-2: the studio shell, loaded on every page but ?qa. `lights`: the fixed lights the warm-up put in the scene.
  function mount(lights: LightRig) {
    void import("../../../studio")
      .then((m) =>
        m.mount({
          scene,
          canvas,
          // Studio v2 G9b: what the page has loaded (projects/studio-demo/content/items.ts); Suhsin counts only if her files came. Studio v2
          // G9c: read each time, as she may load in the page later.
          items: {
            get fox() {
              return slots.fox.loaded;
            },
            // Studio v3 B2: the fight (fight/runtime.ts), once its chunk passed the warm gate.
            get fight() {
              return slots.fight.loaded;
            },
          },
          // Studio v2 G9c: load an item's slot in the page through the warm gate (projects/studio-demo/content/items.ts, packages/core/warm.ts).
          async load(id: SlotId, progress?: (done: number, total: number) => void) {
            await slots[id].load(progress);
          },
          // Studio v2 G9d: give back an item loaded in the page (projects/studio-demo/content/items.ts dispose()): what it wrote down and
          // what is left of that; null when the slot holds nothing loaded in the page.
          release(id: SlotId) {
            const s = slots[id];
            if (!s.inPage) return null;
            const held = s.held;
            return { id, held, left: s.dispose() };
          },
          pos,
          hero,
          head: () => jadeRig.head,
          arena: toriiStage,
          lights,
          // studio-7: the fighter stands there clean: no entrance's burst, no form or flight left from the last move.
          settle() {
            party.settle();
            fx.clear();
            vfx.clear();
            kit.clear();
            // As a fight starts: the construct's stagger gauge full. Each hit drains it, so a few counters in, the
            // construct broke and slumped in the middle of the move.
            S.vib = 100;
            S.broken = 0;
            // Full health for the construct every move hits, and no lock-on left from the last entry.
            S.life = 100000;
            S.locked = false;
            // Home, as a new fight starts: clips with travel (the motion lab plays them all, Qingxiao's flight among them)
            // leave the fighter elsewhere, even below the floor.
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
          preview,
          // A null frame (the Phòng tập) hands the camera back to the fight; `each` keeps running.
          view(frame, each) {
            studioCtl.view = frame;
            studioCtl.each = each;
          },
          fill,
          opponent,
          fighter(next) {
            studioCtl.yen?.release();
            studioCtl.yen = next;
            ctx.reset();
          },
          // Studio v2 A5: hit-stop and the shake's gain, read by the fight each frame.
          tuning: studioCtl,
          tip: () => {
            (studioCtl.yen?.head ?? jadeRig.head).getWorldPosition(tmp);
            return [...tipNow.toArray(), ...tmp.toArray()];
          },
          // Studio v2 V4: Qingxiao's hilt is her coded sword's (no bone of her rig is one).
          hilt: () => (studioCtl.yen?.base ?? jadeRig.hilt).getWorldPosition(tmp).toArray(),
          // The camera's place and lens, for the QA bundle.
          lens: () => [...camera.position.toArray(), camera.fov],
          // studio-3: notes stop time and record the clip.
          rate(r?: number) {
            if (r !== undefined) Mv.slowmo = r;
            return Mv.slowmo;
          },
          clip() {
            // studio-4: Qingxiao's own action clock, when she is acting.
            const q = party.action;
            return q ? { name: String(q.clip), t: q.t, dur: q.duration } : { name: String(party.s.clip) };
          },
          clips: () =>
            Object.entries(party.meta).map(([name, m]) => ({
                  name,
                  dur: m.duration,
                  hits: m.hitboxWindow.map((h) => h.start * m.duration),
                  swings: m.smearWindow.map(([a, b]) => [a * m.duration, b * m.duration] as [number, number]),
                  // Gameplay ticks (apps/studio/ticks.ts): the cancel gate projects/studio-demo/content/practice/team.ts uses, and each hit's stop.
                  cancel: m.cancel !== undefined || m.hitboxWindow.length ? (m.cancel ?? 0.64) * m.duration : undefined,
                  stops: m.hitboxWindow.map((h) => [h.start * m.duration, h.hitstopMs / 1000] as [number, number]),
                  // Effect cues (rune, volley, beam, impact): the R's phases on the studio timeline (apps/studio/ticks.ts).
                  cues: m.vfxTrigger.map((v) => [v.t * m.duration, v.kind] as [number, string]),
                  // Studio v2 A3: where the clip plants each foot ("fl", "fr", from and to as parts of it), in seconds.
                  footLocks: (m.footLocks ?? []).map(([side, a, b]) => [side === "fr" ? 1 : 0, a * m.duration, b * m.duration] as [0 | 1, number, number]),
                })),
          playClip(name: string) {
            // The timeline replays its clip by name each frame: leave a name she has no clip for.
            if (!(name in party.meta)) return;
            party.previewClip(name as Parameters<typeof party.previewClip>[0]);
            studioCtl.anchor.copy(pos);
          },
          seek(t: number) {
            // As that frame alone: with time stopped, a blend from the clip before would never end.
            if (party.action) {
              party.action.t = t;
              party.snap();
            }
          },
          inPlace(on: boolean) {
            studioCtl.still = on;
            studioCtl.anchor.copy(pos);
          },
          // studio-5: the player's own inputs, ready to use.
          press(a: string) {
            if (a in S.cd) S.cd[a as Key] = 0;
            // Space as the keyboard has it: she jumps, or plunges from flight (Plunge, plan B2).
            if (a === "Space") return void party.input("Space", false, move, false, S.locked);
            // studio-7: the attack that answers a perfect dodge.
            if (a === "counter") {
              S.counter = 1.6;
              a = "attack";
            }
            press(a as Action);
          },
          // studio-8: she comes in on a full Concerto (Tonality Shift), from a clean state.
          entrance() {
            party.settle();
            enter();
            S.locked = false;
          },
          // studio-6: bosses.
          boss(kind: "tacet" | "fox" | null) {
            studioCtl.boss = !!kind;
            if (studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = false;
            const fox = foxNow();
            if (kind) {
              if (fox && fox.selected !== kind) fox.select(kind);
              studioCtl.solo = false;
              if (!S.test) toggleTest();
              S.attackTime = 0;
              S.life = 100000;
              S.broken = 0;
              // Twelve metres in front of it: out of the shot, out of reach.
              const d = tmp.subVectors(pos, target).setY(0);
              if (d.lengthSq() < 0.01) d.set(0, 0, 1);
              studioCtl.spot.copy(target).addScaledVector(d.normalize(), 12);
            } else {
              // A fighter's moves land on the construct, as when the studio opened, not on the last boss looked at:
              // Suhsin left selected kept floating and shedding embers into every later entry.
              if (fox && fox.selected !== "tacet") fox.select("tacet");
              if (S.test) toggleTest();
            }
          },
          attack(parryIt: boolean) {
            S.parry = parryIt;
            S.attackTime = 2.0;
          },
          get clock() {
            return S.attackTime;
          },
          set clock(t: number) {
            S.attackTime = t;
          },
          enemy,
          target,
          dummy(on: boolean) {
            // Off again: back to where the boss stood.
            if (on && !studioCtl.dummy) studioCtl.home.copy(target);
            else if (!on && studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = on;
            studioCtl.solo = !on;
            if (on) {
              const r = hero.rotation.y;
              target.set(pos.x + Math.sin(r) * 2.6, 0, pos.z + Math.cos(r) * 2.6);
              S.life = 100000;
            }
          },
          solo(on: boolean) {
            studioCtl.solo = on;
          },
        }),
      )
      .catch((e) => console.error("Studio failed to load", e));
  }
  return { fill, opponent, mount };
}
