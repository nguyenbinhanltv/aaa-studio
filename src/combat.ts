// hit, parried, struck, defend: moved out of src/main.ts start() on 2026-12-16 (cleanup stage 7) with
// work/cleanup/split-group.mjs. The code is as it was in main.ts, except that the fight's shared state
// is read and written through `S` (FightState, src/fightstate.ts). Everything else comes in once,
// through the context.
import * as T from "three";
import type { FightState } from "./fightstate";
import { type autopilot } from "./showcase";
import { type impactKit } from "./impact";
import { type team } from "./team";
import { type kaede } from "./kaede";
import { GOLD, STOP_LIGHT, STOP_HEAVY } from "./fightstate";
import { type renderer } from "./render";
import { type actors, travel, type Pose } from "./actors";
import { type havoc, SPARK } from "./havoc";
import { type effects } from "./fx";
import { theme } from "./theme";
import { notice, type $ } from "./ui";
import { playSlot } from "./sound";
import { type frequencyRing } from "./parry";
import { type bossCutsceneDirector } from "./boss";
import { type foxBoss } from "./foxboss";

const { sin, PI } = Math;
const clamp = T.MathUtils.clamp;

/** What these functions use from main.ts start(), handed over once. */
export type CombatCtx = {
  S: FightState;
  boss: ReturnType<typeof bossCutsceneDirector>;
  fox: Awaited<ReturnType<typeof foxBoss>> | null;
  party: ReturnType<typeof team>;
  impact: T.Vector3;
  target: T.Vector3;
  fx: ReturnType<typeof effects>;
  spray: (n: number, heavy?: boolean) => void;
  kit: Awaited<ReturnType<typeof impactKit>>;
  bladeDir: T.Vector3;
  screen: (dir: T.Vector3, out: { x: number; y: number; }) => { x: number; y: number; };
  tmp: T.Vector3;
  pos: T.Vector3;
  push: { x: number; y: number; };
  jolt: (weight: number, sx?: number, sy?: number) => void;
  knock: Awaited<ReturnType<typeof actors>>["knock"];
  story: boolean;
  telegraph: ReturnType<typeof frequencyRing>["telegraph"];
  warnLight: T.PointLight;
  warning: () => boolean;
  camera: ReturnType<typeof renderer>["camera"];
  phase: ReturnType<typeof frequencyRing>["phase"];
  mode: ReturnType<typeof frequencyRing>["mode"];
  distance: () => number;
  aim: () => void;
  squad: ReturnType<typeof team>["s"];
  kaedeRig: Awaited<ReturnType<typeof kaede>>;
  begin: (name: Pose, scale?: number) => void;
  hurt: Awaited<ReturnType<typeof actors>>["hurt"];
  reset: () => void;
  nextAttack: () => void;
  busy: () => boolean;
  facing: T.Vector3;
  stopFor: (name: string, index?: number) => number;
  b: T.Vector3;
  vfx: ReturnType<typeof havoc>;
  across: (turn: number, out?: T.Vector3) => T.Vector3;
};

export function combat(ctx: CombatCtx) {
  const { S, boss, fox, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, story, telegraph, warnLight, warning, camera, phase, mode, distance, aim, squad, kaedeRig, begin, hurt, reset, nextAttack, busy, facing, stopFor, b, vfx, across } = ctx;

  // swing: -1/1 = blade travel direction on screen, 0 = none (slams, waves).
  function hit(
    power: number,
    shred: number,
    type = "",
    heavy = false,
    swing = 0,
    hold?: number,
  ) {
    if (!S.life) return;
    // Hits still in flight when a sequence takes over do not land.
    if (boss.capturing() && !S.scripted) return;
    // The fox's colossal set-piece: only a parried blow reaches her.
    if (fox?.immune && type !== "parry") return;
    const crit = !type && Math.random() < 0.24;
    if(!S.scripted){power*=party.multiplier;party.reward()}
    let n = Math.round(power * (crit ? 1.63 : 1) * (S.broken ? 1.42 : 1));
    if (S.pilot?.execute) n = Math.max(n, S.life);
    S.life = Math.max(Math.min(S.life, S.pilot?.floor ?? 0), S.life - n);
    S.flinch = 1;
    if (!S.broken) {
      S.vib = Math.max(0, S.vib - shred * (S.pilot?.shred ?? 1));
      if (!S.vib) {
        S.broken = 3.6;
        S.attackTime = 0;
        notice("Vibration break");
        playSlot("sfx_stagger_break", 1, 1.0);
        heavy = true;
        boss.broke();
      }
    }
    impact.copy(target);
    impact.y = 1.24;
    fx.burst(
      impact,
      heavy ? 34 : 12,
      type === "parry" ? "#ffd257" : theme.core,
    );
    if (type !== "parry") spray(heavy ? 44 : 20, heavy);
    fx.number(impact, n, crit ? "crit" : type);
    const parried = type === "parry",
      weight = parried ? 0.85 : heavy ? 0.52 : crit ? 0.36 : 0.26;
    S.stop = Math.max(S.stop, hold ?? (heavy ? STOP_HEAVY : STOP_LIGHT));
    if (!parried) {
      kit.star(impact, heavy ? 2.95 : 1.63);
      kit.particles.emit(
        impact,
        heavy ? 3.8 : 2.28,
        heavy ? 0.53 : 0.35,
        heavy ? 256 : 116,
        false,
        bladeDir,
      );
    }
    screen(tmp.subVectors(target, pos).normalize(), push);
    jolt(weight, push.x * 0.6 + swing, heavy ? -0.9 : -0.3);
    knock(
      weight,
      swing || Math.random() - 0.5,
      parried ? "#ffd257" : crit ? theme.light : theme.edge,
    );
    if (heavy) playSlot("sfx_hit_heavy", 1, 0.96);
    else playSlot("sfx_hit_light", crit ? 0.94 : 1.04, 0.92);
    if (crit) playSlot("sfx_hit_crit_spark", 1, 0.76);
    if (!S.life) {
      // In the story the defeat sequence takes it from here.
      if (!story) S.respawn = 2;
      notice("Target defeated");
      fx.ring(target, 5, 0.7);
    }
    // The fox stages her own phase two (src/foxboss.ts); only her defeat
    // goes to the story's sequences.
    if (fox?.selected !== "fox" || !S.life) boss.damaged();
  }

  function defend(dt: number) {
    if (!S.test || S.broken || !S.life || party.ultimate|| S.state === "Ultimate_Liberation") {
      telegraph.visible = false;
      warnLight.intensity = 0;
      return;
    }
    S.attackTime += dt;
    telegraph.visible = !!warning();
    if (warning()) {
      const t = clamp((S.attackTime - 2.25) / 0.89, 0, 1);
      if (dt > 0 && S.attackTime - dt <= 2.25) {
        playSlot(S.parry ? "sfx_boss_telegraph_parry" : "sfx_boss_telegraph_dodge", 1, 0.92);
      }
      telegraph.position.copy(target);
      telegraph.position.y = 1.39;
      telegraph.quaternion.copy(camera.quaternion);
      phase.value = t;
      mode.value = S.parry ? 1 : 0;
      warnLight.position.copy(telegraph.position);
      warnLight.position.z += 1.1;
      warnLight.color.set(S.parry ? 0xffbb33 : 0xff0828).multiplyScalar(3);
      warnLight.intensity = 6 + 4 * sin(t * 25);
      if (S.attackTime >= 3.14) {
        fx.ring(target, 8.7, 0.47, S.parry ? "#ffbb33" : "#ff1421");
        if (!S.invincible && distance() < 7) {
          S.hp = Math.max(0, S.hp - 1320);
          aim();
          if (squad.active === 1) party.hurt(false);
          else if (squad.active === 2) kaedeRig.hurt();
          else begin("Hit_React");
          S.buffered = null;
          S.stop = Math.max(S.stop, STOP_LIGHT);
          screen(tmp.subVectors(pos, target).normalize(), push);
          jolt(0.62, push.x, push.y - 0.4);
          hurt("#ff2236");
          playSlot("sfx_player_hurt", 0.96, 1.0);
          impact.copy(pos);
          impact.y = 1;
          fx.burst(impact, 28, "#ff1218");
          if (!S.hp) {
            reset();
            notice("Recovered");
          }
        }
        nextAttack();
      }
    } else warnLight.intensity = 0;
  }

  // Damage to Rin from the fox's arena hazards (src/foxboss.ts): monoliths,
  // erupting pillars, the void, the cataclysm wave. Same reaction as a strike.
  function struck(amount: number, from: T.Vector3, heavy = false) {
    if (S.invincible > 0 || !S.test || busy() || boss.won) return false;
    S.hp = Math.max(0, S.hp - amount);
    // A moment's grace so overlapping hazards do not stack on one stumble.
    S.invincible = 0.4;
    tmp.subVectors(from, pos).setY(0);
    if (tmp.lengthSq() > 1e-4) {
      facing.copy(tmp.normalize());
      S.heading = Math.atan2(facing.x, facing.z);
    }
    if (squad.active === 1) party.hurt(heavy);
    else if (squad.active === 2) kaedeRig.hurt();
    else begin("Hit_React");
    S.buffered = null;
    S.stop = Math.max(S.stop, heavy ? STOP_HEAVY : STOP_LIGHT);
    screen(tmp.subVectors(pos, from).setY(0).normalize(), push);
    jolt(heavy ? 0.8 : 0.55, push.x, push.y - 0.4);
    hurt("#ff2236");
    playSlot("sfx_player_hurt", heavy ? 0.86 : 1.0, heavy ? 1.08 : 0.92);
    impact.copy(pos);
    impact.y = 1;
    fx.burst(impact, heavy ? 40 : 28, "#ff1218");
    if (!S.hp) {
      reset();
      notice("Recovered");
    }
    return true;
  }

  function parried() {
    nextAttack();
    S.charge = Math.min(100, S.charge + 46);
    S.counter = 1.24;
    S.riposte = true;
    S.invincible = 0.48;
    hit(5120, 68, "parry", true, 0, stopFor("Parry_Deflect"));
    S.flash = 2;
    S.flashKind = 0;
    S.pulse = 1;
    notice("Parry");
    playSlot("sfx_parry_clang", 1, 1.04);
    // Clash point between the blades: a four-point star, twin acoustic rings
    // and molten sparks thrown back past Rin.
    impact.lerp(tmp.copy(pos).setY(1.3), 0.35);
    kit.star(impact, 4.3, GOLD);
    kit.shock(impact, 5.3, 0.42, GOLD);
    kit.particles.emit(impact, 4.3, 0.69, 674, false, b.set(0, 1, 0), GOLD);
    vfx.cut(impact, across(0), 3.8, 0.17, 0.32, "#fff1c4");
    vfx.cut(impact, across(PI / 2), 2.7, 0.14, 0.32, "#fff1c4");
    vfx.cut(impact, across(PI / 4), 1.3, 0.07, 0.26, GOLD);
    vfx.cut(impact, across(-PI / 4), 1.3, 0.07, 0.26, GOLD);
    fx.ring(impact, 3, 0.4, "#ffb332", PI / 2);
    const at = impact.clone();
    vfx.after(0.07, () => fx.ring(at, 4.4, 0.5, "#ffd148", PI / 2));
    fx.ring(target, 5, 0.5, "#ffcf42");
    b.subVectors(pos, target).setY(0).normalize().setY(0.55);
    vfx.emit(SPARK, 80, impact, {
      dir: b,
      cone: 0.6,
      speed: [6, 19],
      life: [0.3, 0.8],
      gravity: 22,
      color: "#ffa028",
      alt: "#fff3c0",
    });
    vfx.flare(impact, GOLD, 70);
    vfx.shock(impact, 0.9, 0.4);
  }

  return { hit, parried, struck, defend };
}
