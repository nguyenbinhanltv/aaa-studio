// hit and defend: moved out of src/main.ts start() on 2026-12-16 (cleanup stage 7) with
// work/cleanup/split-group.mjs. The code is as it was in main.ts, except that the fight's shared state
// is read and written through `S` (FightState, packages/runtime/fightstate.ts). Everything else comes in once,
// through the context.
import * as T from "three";
import type { FightState } from "../../../../packages/runtime/fightstate";
import { type impactKit } from "../../../../packages/vfx/impact";
import { type StandIn } from "./stand-in";
import { STOP_LIGHT, STOP_HEAVY } from "../../../../packages/runtime/fightstate";
import { type renderer } from "../../../../packages/renderer/render";
import { type actors } from "./actors";
import { type effects } from "../../../../packages/vfx/fx";
import { theme } from "../../../../packages/renderer/theme";
import { notice } from "../../../../packages/core/dom";
import { playSlot } from "../../../../packages/audio/sound";
import { type frequencyRing } from "./parry";

const { sin } = Math;
const clamp = T.MathUtils.clamp;

/** What these functions use from main.ts start(), handed over once. */
export type CombatCtx = {
  S: FightState;
  party: StandIn;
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
  telegraph: ReturnType<typeof frequencyRing>["telegraph"];
  warnLight: T.PointLight;
  warning: () => boolean;
  camera: ReturnType<typeof renderer>["camera"];
  phase: ReturnType<typeof frequencyRing>["phase"];
  mode: ReturnType<typeof frequencyRing>["mode"];
  distance: () => number;
  aim: () => void;
  reset: () => void;
  hurt: () => void;
  nextAttack: () => void;
};

export function combat(ctx: CombatCtx) {
  const { S, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, telegraph, warnLight, warning, camera, phase, mode, distance, aim, reset, nextAttack } = ctx;

  // swing: -1/1 = blade travel direction on screen, 0 = none (slams, waves).
  function hit(
    power: number,
    shred: number,
    type = "",
    heavy = false,
    swing = 0,
    hold?: number,
    /** the heavy impact sound without the heavy number, sparks and shake (a kit's finishing contact) */
    loud = false,
    /** A measured Xuyên Vũ contact uses its own power, without the fighter's multiplier or reward. */
    contact?: T.Vector3,
  ) {
    if (!S.life) return;
    const crit = !contact && !type && Math.random() < 0.24;
    if (!contact) {
      power *= party.multiplier;
      party.reward();
    }
    let n = Math.round(power * (crit ? 1.63 : 1) * (S.broken ? 1.42 : 1));
    S.life = Math.max(Math.min(S.life, 0), S.life - n);
    S.flinch = 1;
    if (!S.broken) {
      S.vib = Math.max(0, S.vib - shred);
      if (!S.vib) {
        S.broken = 3.6;
        S.attackTime = 0;
        notice("Vibration break");
        playSlot("sfx_stagger_break", 1, 0.88, { delay: 0.032 });
        heavy = true;
      }
    }
    impact.copy(target);
    impact.y = 1.24;
    if (contact) impact.copy(contact);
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
    if (!parried && !party.ultimate) {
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
    // The clash already contains its own attack and weight.
    if (!parried) {
      const opts = { force: Math.min(1.09, .88 + shred * .008), distance: distance() };
      if (heavy || loud) playSlot("sfx_hit_heavy", 1, 0.96, opts);
      else playSlot("sfx_hit_light", crit ? 0.94 : 1.04, 0.92, opts);
    }
    if (crit) playSlot("sfx_hit_crit_spark", 1, 0.76);
    if (!S.life) {
      S.respawn = 2;
      notice("Target defeated");
      fx.ring(target, 5, 0.7);
    }
  }

  function defend(dt: number) {
    if (!S.test || S.broken || !S.life || party.ultimate) {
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
          ctx.hurt();
          S.buffered = null;
          S.stop = Math.max(S.stop, STOP_LIGHT);
          screen(tmp.subVectors(pos, target).normalize(), push);
          jolt(0.62, push.x, push.y - 0.4);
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

  return { hit, defend };
}
