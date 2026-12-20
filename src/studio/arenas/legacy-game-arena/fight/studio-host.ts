// Studio v2 G7: the Studio's side of the fight, out of src/main.ts unchanged: the StudioHost object src/studio/ drives
// the stage through (built when the shell mounts), the cutscenes as Studio items (start and seek), the full-Concerto
// entrance, and the two calls the host shares with the test hooks and the old panel: the kit's fills and the opponent.
// What the host sets is kept in `studioCtl` (fight/studio-ctl.ts) and read by the fight's frame through its four hooks.
import * as T from "three";
import { clipInfo, type Pose } from "../../../../actors";
import type { actors } from "../../../../actors";
import type { bossCutsceneDirector, SceneName } from "../../../../boss";
import type { cameraRig } from "../../../../core/camera-rig";
import type { LightRig } from "../../../../core/lights";
import type { ItemSlot, SlotId } from "../../../../core/items";
import type { Action, FightState } from "../../../../fightstate";
import type { foxBoss } from "../../../../foxboss";
import { takes, mode as rinMode } from "../../../../rin04/motion";
import { quiet } from "../../../../sound";
import type { stringblade } from "../../../../stringblade";
import type { team } from "../../../../team";
import type { Key } from "../../../../fightstate";
import { Mv } from "./flags";
import type { studioControl } from "./studio-ctl";

const PI = Math.PI;
type Cast = Awaited<ReturnType<typeof actors>>;

export function studioHost(ctx: {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  camera: T.PerspectiveCamera;
  /** Rin's model and effects are loaded: read each time (Studio v2 G9c: she may load in the page later). */
  readonly withRin: boolean;
  /** The fight's shared state, the Studio's hold on it, and the camera's springs and shake. */
  S: FightState;
  studioCtl: ReturnType<typeof studioControl>["studioCtl"];
  rig: ReturnType<typeof cameraRig>;
  /** The cutscene director's live output. */
  cut: { readonly active: boolean };
  /** The active fighter's ground position, where the boss stands, the frame's move input, the weapon's point. */
  pos: T.Vector3;
  target: T.Vector3;
  move: T.Vector3;
  tipNow: T.Vector3;
  hero: Cast["hero"];
  enemy: Cast["enemy"];
  headBone: Cast["head"];
  rewind: Cast["rewind"];
  snap: Cast["snap"];
  jadeRig: Awaited<ReturnType<typeof stringblade>>;
  party: ReturnType<typeof team>;
  /** Studio v2 G9c: the item slots (src/core/items.ts); Suhsin is read from hers each time, as she may load later. */
  slots: { fox: ItemSlot<Awaited<ReturnType<typeof foxBoss>>>; rin: ItemSlot<unknown> };
  boss: ReturnType<typeof bossCutsceneDirector>;
  fx: { clear(): void };
  vfx: { clear(): void };
  kit: { clear(): void };
  /** Rin's free movement. */
  gait: { reset(heading: number): void };
  /** The Torii arena's own objects. */
  toriiStage: T.Object3D[];
  swap(index: number): void;
  reset(): void;
  toggleTest(): void;
  busy(): boolean;
  cutscene(name: SceneName): void;
  preview(kind: string): void;
  begin(name: Pose, scale?: number): void;
  press(a: Action): void;
  jump(): void;
  /** Advance everything by `raw` seconds and render. */
  tick(raw: number): void;
}) {
  const { scene, canvas, camera, S, studioCtl, rig, cut, pos, target, move, tipNow, hero, enemy, headBone, rewind, snap, jadeRig, party, slots, boss, fx, vfx, kit, gait, toriiStage, swap, reset, toggleTest, busy, cutscene, preview, begin, press, jump, tick } = ctx;
  const squad = party.s,
    { kickX, kickY, fovKick } = rig,
    // Scratch: each use writes it before reading it.
    tmp = new T.Vector3();
  let rinHilt: T.Object3D | undefined;
  /** Suhsin, if she is loaded (at start-up or in the page). */
  const foxNow = () => slots.fox.value;
  function debugQ(run:()=>void){
    if(busy()||boss.won||cut.active)return
    if(squad.active!==1){squad.swap=0;swap(1)}
    if(squad.active===1)run()
  }
  // Studio v2 G5: the kit's fills as calls (host.fill, __qingQA.fill); the old panel's buttons call the same.
  type Fill = "qing" | "forte" | "fly" | "intro" | "energy";
  function fill(what: Fill) {
    if (what === "intro") party.members[squad.active].concerto = 100;
    else if (what === "qing") debugQ(() => {});
    else if (what === "forte") debugQ(() => { if (!squad.trans) squad.heart = squad.cadence = 100 });
    else if (what === "fly") debugQ(() => { squad.qi = 100; party.takeoff() });
    else debugQ(() => { squad.energy = 125; S.cd.R = 0 });
  }
  /** Studio v2 G5, Phòng tập: who stands opposite. "dummy" the construct 2.6 m ahead that never falls or answers,
   *  "tacet" the construct fighting back, "fox" Suhsin fighting back; null the Studio's quiet stage again. */
  function opponent(kind: "dummy" | "tacet" | "fox" | null) {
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
      target.set(pos.x + Math.sin(r) * 2.6, 0, pos.z + Math.cos(r) * 2.6);
    }
    S.life = 100000;
    S.broken = 0;
    if (S.test !== (kind === "tacet" || kind === "fox")) toggleTest();
  }
  // studio-8: a full-Concerto entrance needs someone to swap from: out for two
  // frames, unseen, and back in. Anything else asked of the stage ends it first.
  let entrant = -1;
  function enterNow() {
    if (entrant < 0) return;
    const to = entrant;
    entrant = -1;
    party.settle();
    party.members[squad.active].concerto = 100;
    squad.swap = 0;
    swap(to);
    S.locked = false;
    hero.visible = true;
  }
  // studio-9: the cutscenes on the studio's stage. Each starts from the fight's opening state, so it looks the same every time.
  function sceneStart(name: string) {
    enterNow();
    const fox = foxNow();
    if (fox && fox.selected !== "tacet") fox.select("tacet");
    reset();
    if (S.test) toggleTest();
    studioCtl.boss = studioCtl.dummy = studioCtl.solo = false;
    studioCtl.scene = name;
    studioCtl.sceneAt = 0;
    cutscene(name as SceneName);
  }
  // Back or forward to `t`: backward means from the start again, with the same steps a 60 Hz screen takes.
  function sceneSeek(name: string, t: number) {
    const was = quiet.on;
    studioCtl.unseen = quiet.on = true;
    try {
      if (studioCtl.scene !== name || t < studioCtl.sceneAt - 1e-4) sceneStart(name);
      for (let i = 0; i < 900 && studioCtl.sceneAt < t - 1e-4; i++) {
        const dt = Math.min(1 / 60, t - studioCtl.sceneAt);
        tick(dt);
      }
    } finally {
      studioCtl.unseen = false;
      quiet.on = was;
    }
  }
  // studio-2: the studio shell, loaded on every page but ?qa. `lights`: the fixed lights the warm-up put in the scene.
  function mount(lights: LightRig) {
    void import("../../../studio")
      .then((m) =>
        m.mount({
          scene,
          canvas,
          get rin() {
            return ctx.withRin;
          },
          // Studio v2 G9b: what the page has loaded (src/core/items.ts); Suhsin counts only if her files came. Studio v2
          // G9c: read each time, as either may load in the page later.
          items: {
            get rin() {
              return ctx.withRin;
            },
            get fox() {
              return slots.fox.loaded;
            },
          },
          // Studio v2 G9c: load an item's slot in the page through the warm gate (src/core/items.ts, src/core/warm.ts).
          async load(id: SlotId, progress?: (done: number, total: number) => void) {
            if (id === "fox") await slots.fox.load(progress);
            else if (!ctx.withRin) await slots.rin.load(progress);
          },
          pos,
          hero,
          head: () => (squad.active === 1 ? jadeRig.head : headBone),
          arena: toriiStage,
          lights,
          active: () => squad.active,
          pick(index:number){
            enterNow();
            if (squad.active !== index) {
              // A move still playing ends first: Qingxiao's R refuses the handoff, and the list must show who is on stage.
              preview("idle");
              party.members[squad.active].concerto = 0;
              squad.swap = 0;
              swap(index);
            }
            S.locked = false;
          },
          // studio-7: the fighter stands there clean: no swap's burst, no form or flight left from the last move.
          settle() {
            enterNow();
            party.settle();
            fx.clear();
            vfx.clear();
            kit.clear();
            // Rin's Toàn Thực, clusters and dial outlast the move that opened them (12 s): an entry starts without them.
            S.eclipse = S.marks = 0;
            S.recall = null;
            S.dial = null;
            rinMode.eclipse = false;
            // Her first R of a fight is the long Huyết Nhật, every later one the short take (src/skills.ts): the R entry
            // played the long one only once a page. Each entry is a fight's first; "R2" asks for a later cast.
            S.ults = 0;
            // As a fight starts: the construct's stagger gauge full, Thực empty, no string under way. Each hit fills the one
            // and drains the other, so a few counters in, the construct broke and slumped in the middle of the move.
            S.vib = 100;
            S.broken = S.charge = S.combo = S.chain = 0;
            S.riposte = false;
            // Full health for the construct every move hits: at half its phase-two cutscene would take over the stage.
            S.life = 100000;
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
            // Her idle from its first frame, and the construct at rest: a move she makes standing (Echo Slam) starts from the
            // same pose each run, and one that hits the construct (Ephemeral) finds it hovering the same.
            gait.reset(S.heading);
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
          // Studio v2 A5: hit-stop and the shake's gain, read by the fight each frame.
          tuning: studioCtl,
          tip: () => {
            (squad.active === 1 ? jadeRig.head : headBone).getWorldPosition(tmp);
            return [...tipNow.toArray(), ...tmp.toArray()];
          },
          // Studio v2 V4: Qingxiao's hilt is her coded sword's (no bone of her rig is one); Rin's the bone at her blade's base.
          hilt: () => {
            // Not kept before she is there (Studio v2 G9c: a page without her finds the bone once she loads).
            rinHilt ??= hero.getObjectByName("Socket_Weapon_Base");
            return (squad.active === 1 ? jadeRig.hilt : (rinHilt ?? hero)).getWorldPosition(tmp).toArray();
          },
          // studio-9: cutscenes.
          movie: {
            start: sceneStart,
            seek: sceneSeek,
            at: () => (studioCtl.scene ? studioCtl.sceneAt : undefined),
            lens: () => [...camera.position.toArray(), camera.fov],
            end() {
              if (!studioCtl.scene) return;
              studioCtl.scene = "";
              reset();
            },
          },
          // studio-3: notes stop time and record the clip.
          rate(r?: number) {
            if (r !== undefined) Mv.slowmo = r;
            return Mv.slowmo;
          },
          clip() {
            // studio-4: Qingxiao's own action clock, when she is acting.
            const q = squad.active === 1 ? party.action : null;
            return squad.active === 1
              ? q
                ? { name: String(q.clip), t: q.t, dur: q.duration }
                : { name: String(party.s.clip) }
              : { name: S.state, t: S.duration ? S.elapsed : undefined, dur: S.duration || undefined };
          },
          clips: () =>
            squad.active
              ? Object.entries(party.meta).map(([name, m]) => ({
                  name,
                  dur: m.duration,
                  hits: m.hitboxWindow.map((h) => h.start * m.duration),
                  swings: m.smearWindow.map(([a, b]) => [a * m.duration, b * m.duration] as [number, number]),
                  // Gameplay ticks (src/studio/ticks.ts): the cancel gate src/team.ts uses, and each hit's stop.
                  cancel: m.cancel !== undefined || m.hitboxWindow.length ? (m.cancel ?? 0.64) * m.duration : undefined,
                  stops: m.hitboxWindow.map((h) => [h.start * m.duration, h.hitstopMs / 1000] as [number, number]),
                  // Effect cues (rune, volley, beam, impact): the R's phases on the studio timeline (src/studio/ticks.ts).
                  cues: m.vfxTrigger.map((v) => [v.t * m.duration, v.kind] as [number, string]),
                  // Studio v2 A3: where the clip plants each foot ("fl", "fr", from and to as parts of it), in seconds.
                  footLocks: (m.footLocks ?? []).map(([side, a, b]) => [side === "fr" ? 1 : 0, a * m.duration, b * m.duration] as [0 | 1, number, number]),
                }))
              : (Object.keys(takes) as Pose[]).map((name) => {
                  const { duration: dur, events } = clipInfo[name],
                    at = (kind: string) => events.filter((e) => e.name === kind).map((e) => e.t * dur),
                    ends = at("swingEnd"),
                    starts = at("swing");
                  // A second swing can begin before the first one's end is marked.
                  return { name, dur, hits: at("hit"), swings: starts.map((a, i) => [a, Math.min(starts[i + 1] ?? dur, ends.find((b) => b > a) ?? dur)] as [number, number]) };
                }),
          playClip(name: string) {
            // The timeline replays its clip by name each frame; right after the active fighter changes, that name can be
            // the other fighter's. Leave a clip the one on stage does not have (Rin's begin() would read undefined).
            if (squad.active === 1) {
              if (!(name in party.meta)) return;
              party.previewClip(name as Parameters<typeof party.previewClip>[0]);
            } else {
              if (!(name in clipInfo)) return;
              begin(name as Pose);
            }
            studioCtl.anchor.copy(pos);
          },
          seek(t: number) {
            // As that frame alone: with time stopped, a blend from the clip before would never end.
            if (squad.active === 0) {
              S.elapsed = t;
              snap();
            } else if (party.action) {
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
            if (a === "F" && squad.active === 0) S.charge = 100;
            // Space as the keyboard has it: Rin jumps; Qingxiao jumps, or plunges from flight (Plunge, plan B2).
            if(a==="Space")return void (squad.active===0?jump():!busy()&&!boss.won&&party.input('Space',false,move,false,S.locked));
            // studio-7: the attack that answers a perfect dodge.
            if (a === "counter") {
              S.counter = 1.6;
              a = "attack";
            }
            // Rin's R as cast again in a fight: the short Huyết Nhật.
            if (a === "R2") {
              S.cd.R = 0;
              S.ults = 1;
              a = "R";
            }
            press(a as Action);
          },
          // studio-8: the active fighter comes in on a full Concerto.
          entrance() {
            enterNow();
            const to = squad.active;
            party.members[to].concerto = 0;
            squad.swap = 0;
            swap(to ? 0 : 1);
            if (squad.active === to) return;
            entrant = to;
            hero.visible = false;
            party.settle();
            requestAnimationFrame(() => requestAnimationFrame(enterNow));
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
          busy,
          // studio-7: the victory scene leaves boss.won set, which holds every control; the Studio clears it each frame.
          rematch() {
            if (!boss.won) return;
            boss.reset();
            S.life = 100000;
          },
        }),
      )
      .catch((e) => console.error("Studio failed to load", e));
  }
  return { fill, opponent, mount };
}
