// Studio v2 G8: Rin's side of the fight, out of src/main.ts with the code unchanged: starting a clip (begin, close),
// what her clip events do (fire: swing sounds and kit hits, Hồi Thực's returns, Nhật Quỹ is in the frame), the jump,
// the Echo's arc and slam (summon), her free movement and the clip's root travel and turn (step, warpTime), and the
// wiring of src/skills.ts. rinMoves() is called once, where these stood in start(); fight/runtime.ts calls the rest.
import * as T from "three";
import { clipInfo, travel, twist, drift, dodges, reach, type Pose, type ClipEvent } from "../../../../actors";
import type { actors } from "../../../../actors";
import type { cameraRig } from "../../../../core/camera-rig";
import type { FightState } from "../../../../fightstate";
import type { effects } from "../../../../fx";
import { disturb } from "../../../../grove";
import { SPARK, EMBER, INK, type havoc } from "../../../../havoc";
import type { impactKit } from "../../../../impact";
import { KIT, RECALL, ECLIPSE } from "../../../../rin04/kit";
import { goldenGait, combo, eclipseCombo, takeFor, mode as rinMode } from "../../../../rin04/motion";
import { skills } from "../../../../skills";
import { playSlot, sound } from "../../../../sound";
import type { team } from "../../../../team";
import { theme } from "../../../../theme";
import { In, Mv } from "./flags";

const V = T.Vector3,
  { sin, cos, exp, PI } = Math;
const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));
type Cast = Awaited<ReturnType<typeof actors>>;
/** Rin's clips that a cutscene stages: they deal no hit of their own and walk their full travel. */
export const staged = new Set<Pose>(["Intro_Draw","Phase2_Brace","Clash_Finisher","Victory_Sheathe"]);

export function rinMoves(c: {
  S: FightState;
  hero: Cast["hero"];
  phantom: Cast["phantom"];
  spectre: Cast["spectre"];
  imprint: Cast["imprint"];
  runPhase: Cast["stride"];
  pos: T.Vector3;
  target: T.Vector3;
  /** Scratch and frame vectors of the fight: her facing, the frame's move input, the camera's right and forward. */
  facing: T.Vector3;
  move: T.Vector3;
  right: T.Vector3;
  forward: T.Vector3;
  a: T.Vector3;
  b: T.Vector3;
  tmp: T.Vector3;
  fx: ReturnType<typeof effects>;
  vfx: ReturnType<typeof havoc>;
  kit: Awaited<ReturnType<typeof impactKit>>;
  party: ReturnType<typeof team>;
  boss: { readonly won: boolean };
  jolt: ReturnType<typeof cameraRig>["jolt"];
  busy(): boolean;
  warning(): boolean;
  distance(): number;
  aim(): void;
  nextAttack(): void;
  parried(): void;
  stopFor(name: string): number;
  hit(power: number, shred: number, type?: string, heavy?: boolean, swing?: number, hold?: number, loud?: boolean): void;
  /** The swing's pan and pitch from the blade's travel (fight/runtime.ts). */
  bladeSound(): { direction: number; speed: number };
}) {
  const { S, hero, phantom, spectre, imprint, runPhase, pos, target, facing, move, right, forward, a, b, tmp, fx, vfx, kit, party, boss, jolt, busy, warning, distance, aim, nextAttack, parried, stopFor, hit, bladeSound } = c;
  const squad = party.s;
  // Rin 004: a Rin04 move turns her to the target on an eased warp that ends halfway to the first hit
  // (Unreal Motion Warping: window from the start to the strike, rotation time multiplier 0.5), not by the
  // exponential chase, which swung her 96 deg in the first tick of an attack on a target behind her.
  function warpTime() {
    if (!KIT[takeFor(S.state)]) return 0;
    const hit = clipInfo[S.state].events.find((e) => e.name === "hit");
    return hit ? Math.min(10 / 60, Math.max(3 / 60, 0.5 * hit.t * S.duration)) : 0;
  }
  const gait=goldenGait(),
    // Ground direction of the current dodge (not always where she faces).
    dash = new V(0, 0, 1);
  // scale stretches or shrinks the clip's baked root travel to fit the gap.
  function begin(name: Pose, scale = 1) {
    if (S.state !== name) kit.particles.clear(true);
    if(S.state==="Jump")pos.y=0;
    S.state = name;
    S.duration = clipInfo[name].duration;
    S.elapsed = Mv.cursor = 0;
    // Keep her where she is facing now; the new clip's own yaw starts from here.
    Mv.spin = twist(name, 0);
    S.landed = false;
    S.recall = null;
    Mv.moveScale = scale;
    Mv.serial++;
  }
  // Step-in distance for a melee move: close the gap, never overshoot the target.
  function close(name: Pose, stop: number, most: number) {
    const authored = reach(name),
      gap = distance() - stop;
    return !authored || gap > authored * most ? 1 : Math.max(0.08, gap / authored);
  }
  // Contact, VFX and the Studio cursor share the take's 60 Hz clock.
  function fire(event: ClipEvent) {
    if (event.name === "swing") {
      // Rin 034: the short ult voices its eclipse, not a sword: rush into the drop on the contact. Rin 040: Clash_Finisher
      // reuses the take inside the clash cutscene, which has its own sounds, so it plays none of these.
      if (takeFor(S.state) === "Held_Burst") {
        if (S.state !== "Ultimate_Short") return;
        const drop = event.t > 0.44;
        playSlot(drop ? "sfx_eclipse_drop" : "sfx_eclipse_rush", drop ? 1 : 0.9, drop ? 1 : 0.8);
        return;
      }
      // Rin04: heavy swing for the heavy hit-stop tier, a darker pitch inside Toàn Thực.
      const km = KIT[takeFor(S.state)],
        heavy = km ? km.stop >= 0.075 : S.state === "Ultimate_Liberation";
      playSlot(heavy ? "sfx_rin_slash_heavy" : "sfx_rin_slash_light", (heavy ? 0.97 : 1.04) * (S.eclipse > 0 ? 0.9 : 1), 1, bladeSound());
      return;
    }
    if (event.name !== "hit" || staged.has(S.state) || squad.active !== 0) return;
    // Rin04: one hit per authored contact, numbers from the kit (src/rin04/kit.ts).
    const kitMove = KIT[takeFor(S.state)];
    const move: [number, number, number, number] | undefined = kitMove && event.i !== undefined
      ? [...(kitMove.hits[event.i] ?? kitMove.hits[kitMove.hits.length - 1]), kitMove.range, kitMove.stops?.[event.i] ?? kitMove.stop]
      : damage[S.state];
    if (!move) return;
    if (warning() && S.parry && S.attackTime >= 2.75 && distance() < 7)
      return parried();
    let [amount, guard, range, hold] = move;
    if (distance() > range) return;
    const last = kitMove && event.i === kitMove.hits.length - 1;
    // Huyết Nhật used during Toàn Thực: +3000 on the last hit, then the state ends.
    if (last && kitMove.clip === "R" || last && takeFor(S.state) === "Held_Burst") {
      if (S.eclipse > 0) { amount += ECLIPSE.ultBonus; S.eclipse = 0; rinMode.eclipse = false; }
    }
    if (!amount) return;
    const before = S.life;
    // Rin 024: a heavy-stop move's last contact (A5, B4, C, J, E) froze 80 ms on the light hit sound; it now sounds heavy
    // too, so the freeze and the sound agree (sound only: numbers, sparks and shake stay on the guard rule).
    hit(amount, guard, guard >= 18 ? "heavy" : "", guard >= 18, 0, hold, !!kitMove && last && hold >= 0.075);
    if (S.life < before && kitMove && !S.landed) {
      S.landed = true;
      // Toàn Thực neither leaves clusters nor fills Thực.
      if (S.eclipse <= 0) {
        S.charge = Math.min(100, S.charge + kitMove.gain);
        S.marks = Math.min(8, S.marks + kitMove.mark);
      }
    } else if (S.life < before && !kitMove && S.state !== "Skill_Forte" && S.state !== "Ultimate_Liberation") {
      S.charge = Math.min(100, S.charge + (S.state === "Skill_Resonance" ? 40 : 24));
    }
  }
  // Hồi Thực: each cluster comes back on its own frame (24, 27, 30 ...), the pull ends at 52.
  function recallTick() {
    const r = S.recall;
    if (!r || takeFor(S.state) !== "F" || squad.active !== 0) return;
    const f = S.elapsed * 60;
    while (r.done < r.n && f >= RECALL.first + RECALL.every * r.done) {
      r.done++;
      playSlot("sfx_hit_crit_spark", 1.25 + 0.04 * r.done, 0.45);
      if (distance() < KIT.F.range) {
        hit(RECALL.power, 2, "", false, 0, 0.02);
        S.charge = Math.min(100, S.charge + RECALL.gain);
      }
    }
    if (!r.finished && f >= RECALL.last) {
      r.finished = true;
      if (distance() < KIT.F.range) hit(RECALL.finish[0], RECALL.finish[1], "", false, 0, 0.045);
    }
  }
  const damage: Partial<Record<Pose, [damage: number, guard: number, range: number, hitStop: number]>> = {
    Combo_1: [940, 10, 2.5, 0.045],
    Combo_2: [1090, 12, 2.7, 0.05],
    Combo_3: [2180, 20, 3.2, 0.075],
    Dodge_Counter: [3550, 22, 3.5, 0.08],
    Skill_Resonance: [4200, 30, 4, 0.085],
    Skill_Forte: [3050, 23, 3.5, 0.08],
    Ultimate_Liberation: [15000, 60, 12, 0.14],
  };
  function jump() {
    if (!busy() && !boss.won && !S.duration) begin("Jump");
  }
  const VIOLET="#7a3cff";
  // Echo belongs to the whole party, including Qingxiao.
  function summon(dt: number) {
    if (S.echoTime <= 0) return;
    const old = S.echoTime;
    S.echoTime -= dt;
    const t = 1 - S.echoTime / 0.94;
    phantom.position.lerp(
      tmp.copy(target).addScaledVector(right, 1.2),
      1 - exp(-dt * 7),
    );
    phantom.position.y = 0.18 + Math.sin(Math.min(1, t / 0.57) * PI) * 2.3;
    phantom.rotation.x = -0.66 + t * 1.4;
    phantom.rotation.y = hero.rotation.y;
    phantom.scale.setScalar(1.18);
    spectre.fade.value = Math.min(1, S.echoTime * 3.2);
    // Dark-violet mist streams off the Discord as it arcs over: 120 wisps a
    // second whatever the frame rate.
    S.mistAcc += dt * 60;
    for (; S.mistAcc >= 1; S.mistAcc--) {
      a.copy(phantom.position).y += 0.9;
      vfx.emit(INK, 2, a, {
        radius: 0.7,
        speed: [0.2, 1.2],
        gravity: -0.6,
        life: [0.35, 0.75],
        size: [0.07, 0.16],
        color: VIOLET,
      });
      vfx.emit(EMBER, 1, a, { radius: 0.8, color: VIOLET, life: [0.4, 0.9] });
    }
    const contact = 0.94 - .54;
    if (old > contact && S.echoTime <= contact) {
      tmp.copy(phantom.position);
      tmp.y = 0;
      const at = tmp.clone();
      // The slam: concentric rings, fissures racing outward, lingering embers.
      kit.dome(at, 5.2, 0.68, VIOLET);
      kit.slam(at, 3.6, VIOLET);
      kit.smoke(at, 2.4);
      vfx.fissure(tmp, 3.8, 2.3, VIOLET);
      const base = Math.random() * 6;
      for (let i = 0; i < 3; i++)
        vfx.split(
          tmp,
          a.set(sin(base + i * 2.1), 0, cos(base + i * 2.1)),
          5.5,
          1.5,
          1.9,
          VIOLET,
        );
      vfx.emit(EMBER, 48, tmp, {
        radius: 2.4,
        up: 0.6,
        speed: [0.1, 0.7],
        life: [1.4, 2.9],
        color: VIOLET,
        alt: theme.edge,
      });
      a.copy(tmp).y = 0.3;
      vfx.emit(SPARK, 30, a, {
        dir: b.set(0, 1, 0),
        cone: 0.9,
        color: VIOLET,
      });
      vfx.shatter(a, 9, VIOLET, 5);
      vfx.shock(a, 1);
      vfx.flare(a.setY(1), VIOLET, 70);
      disturb(tmp, 11);
      fx.kick(tmp, 1.5);
      S.aoe = Math.max(S.aoe, 0.7);
      if (tmp.distanceTo(target) < 5) {
        hit(3560, 32, "heavy", true, 0, stopFor("Skill_Echo"));
      } else jolt(0.3, 0, -1);
    }
    if (S.echoTime <= 0) {
      phantom.visible = false;
      spectre.fade.value = 0;
    }
  }
  const { ability, melee, attempt } = skills({ S, warning, distance, aim, begin, close, fx, pos, facing, phantom, right, spectre, a, vfx, kit, b, forward, dash, move, nextAttack, imprint, party, squad, parried });
  function step(dt: number) {
    const moving = move.lengthSq() > 0;
    S.spill = 0;
    if(S.duration&&moving&&combo.includes(S.state)&&S.elapsed/S.duration >= (clipInfo[S.state].cancel??1)){
      S.duration = 0;
      S.state = "Idle_Graceful";
    }
    const p = S.duration ? S.elapsed / S.duration : 0;
    const lastP = S.duration ? Math.max(0, (S.elapsed - dt) / S.duration) : 0;
    if (!S.duration) {
      if(Mv.wasBusy)gait.reset(S.heading);
      Mv.wasBusy = false;
      const g = gait.update(
        dt,
        move,
        In.keys.has("ShiftLeft") || In.keys.has("ShiftRight"),
        In.walking && !In.keys.has("ShiftLeft") && !In.keys.has("ShiftRight"),
      );
      S.state = g.state;
      Mv.speed = g.speed;
      Mv.gaitP = g.p;
      S.heading = g.heading;
      pos.add(g.step);
      // The pivot turns her on its own curve.
      if (g.snap) hero.rotation.y = S.heading;
      for (const e of g.events)
        if (e.name === "skid") {
          sound("skid", 1, .36);
          fx.kick(pos, 0.42, a.set(sin(S.heading), 0, cos(S.heading)));
        }
        else if (e.name === "tread") sound("step", 0.9, 0.2);
        else fire(e);
      if (S.state === "Run_Loop") {
        // Footfalls scuff the paving as each foot strikes.
        const foot = Math.floor(runPhase() * 2);
        if (foot !== Mv.stride) {
          Mv.stride = foot;
          sound("step", Mv.speed > 6 ? 1.15 : 1, 0.38);
          if (Mv.speed > 6) fx.kick(pos, 0.06, move);
        }
      }
    } else {
      Mv.speed = 0;
      Mv.wasBusy = true;
        const moved = (travel(S.state, p) - travel(S.state, lastP)) * Mv.moveScale;
      // Move on the native curve. A dodge follows the input direction.
      if (dodges.has(S.state))
        pos.addScaledVector(
          dash,
          Math.hypot(
            moved,
            (drift(S.state, p) - drift(S.state, lastP)) * Mv.moveScale,
          ),
        );
      else if (moved)
        pos.addScaledVector(
          facing,
          moved > 0 && !staged.has(S.state)
            ? Math.max(0, Math.min(distance() - 1.14, moved))
            : moved,
        );
      // Rin04's jump (JU) carries its height in the hips: the root stays on the floor.
      recallTick();
      {
        // Kit windows: Nguyệt Hoàn (E) frames 14-40 turn a blow aside, Khai Thực (K) is untouchable 6-60.
        const take = takeFor(S.state),
          f = S.elapsed * 60;
        if ((take === "E" && f >= 14 && f <= 40) || (take === "K" && f >= 6 && f <= 60))
          S.invincible = Math.max(S.invincible, 2 / 60);
      }
      const events = clipInfo[S.state].events,
        token = Mv.serial;
      while (
        token === Mv.serial &&
        Mv.cursor < events.length &&
        events[Mv.cursor].t <= p
      )
        fire(events[Mv.cursor++]);
      if (p >= 1 && token === Mv.serial) {
        if(S.state==="Victory_Sheathe") S.elapsed=S.duration;
        else {
          S.spill = combo.includes(S.state) || eclipseCombo.includes(S.state) ? S.elapsed - S.duration : 0;
          S.duration = 0;
          S.state = "Idle_Graceful";
        }
      }
    }
    {
      // Her heading is smoothed; the clip's own yaw (spin) rides on top of it. When a
      // clip ends turned, she keeps that facing.
      let base = hero.rotation.y - Mv.spin;
      if (!S.duration && Mv.spin) {
        base += Mv.spin;
        S.heading += Mv.spin;
        Mv.spin = 0;
      }
      const warp = S.duration ? warpTime() : 0;
      if (warp) {
        if (Mv.warpSerial !== Mv.serial) {
          Mv.warpSerial = Mv.serial;
          Mv.warpFrom = base;
        }
        const x = Math.min(1, S.elapsed / warp);
        base = Mv.warpFrom + turn(Mv.warpFrom, S.heading) * x * x * (3 - 2 * x);
      } else base += turn(base, S.heading) * (1 - exp(-(S.duration ? 46 : 18) * dt));
      Mv.spin = S.duration ? twist(S.state, Math.min(1, S.elapsed / S.duration)) : 0;
      hero.rotation.y = base + Mv.spin;
    }
    if (pos.length() > 12.25) pos.setLength(12.25);
    if (distance() < 0.96)
      pos.copy(
        tmp
          .subVectors(pos, target)
          .normalize()
          .multiplyScalar(0.96)
          .add(target),
      );
  }
  return { gait, begin, close, jump, summon, step, ability, melee, attempt };
}
