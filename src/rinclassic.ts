// Rin's classic kit: the moves of her first moveset (?kit=classic, and the ones the dual-form kit
// still shares through main.ts). Moved out of src/main.ts start() on 2026-12-16 (cleanup stage 7);
// the code is unchanged except that the fight's shared state is read and written through `S`
// (ClassicState), which main.ts owns. Everything else comes in once through the context.
import * as T from "three";
import { type impactKit } from "./impact";
import { type dualForm } from "./dualform";
import { type actors, timing, travel, dodges, reach, type Pose, type ClipEvent } from "./actors";
import { type havoc, SPARK, EMBER, INK, PETAL } from "./havoc";
import { type effects } from "./fx";
import { theme } from "./theme";
import { draw } from "./ui";
import { playSlot, sound, type Voice } from "./sound";
import { disturb } from "./grove";
import { type foxBoss } from "./foxboss";

const { sin, cos, exp, PI } = Math;
export const VIOLET = "#7a3cff";
// How each move's baked blade arc is drawn: size and fade time.
export const arcStyle: Partial<Record<Pose, { scale: number; fade: number }>> = {
  Dodge_Counter: { scale: 1.1, fade: 0.22 },
  Combo_1: { scale: 1.16, fade: 0.26 },
  Combo_2: { scale: 1.16, fade: 0.36 },
  Combo_3: { scale: 1.14, fade: 0.26 },
  Combo_4: { scale: 1.3, fade: 0.32 },
  Skill_Resonance: { scale: 1.35, fade: 0.34 },
  Skill_Forte: { scale: 1.15, fade: 0.26 },
  Ultimate_Liberation: { scale: 3.4, fade: 0.7 },
  Clash_Finisher: { scale: 1.7, fade: 0.5 },
};
// Clips that only cutscenes play: their travel is authored against a staged
// partner and their hits are dealt by the sequence, not by reach checks.
export const staged = new Set<Pose>([
  "Intro_Draw",
  "Phase2_Brace",
  "Clash_Finisher",
  "Victory_Sheathe",
]);
export const classic = (s: Pose) =>
  s.startsWith("Katana_Combo_") ? (s.slice(7) as Pose) : s;

/** The fight's state that the classic kit shares with main.ts. */
export type ClassicState = {
  state: Pose;
  parry: boolean;
  attackTime: number;
  charge: number;
  shatterIn: number;
  duration: number;
  life: number;
  flash: number;
  flashKind: number;
  aoe: number;
  pulse: number;
  phasing: boolean;
  riser: Voice | null;
  pullAcc: number;
  echoTime: number;
  mistAcc: number;
};
/** What the kit uses from main.ts start(), handed over once. */
export type ClassicCtx = {
  S: ClassicState;
  form: ReturnType<typeof dualForm>;
  warning: () => boolean;
  distance: () => number;
  fox: Awaited<ReturnType<typeof foxBoss>> | null;
  parried: () => void;
  hit: (power: number, shred: number, type?: string, heavy?: boolean, swing?: number, hold?: number) => void;
  impact: T.Vector3;
  target: T.Vector3;
  vfx: ReturnType<typeof havoc>;
  across: (turn: number, out?: T.Vector3) => T.Vector3;
  a: T.Vector3;
  pos: T.Vector3;
  facing: T.Vector3;
  kit: Awaited<ReturnType<typeof impactKit>>;
  tmp: T.Vector3;
  fx: ReturnType<typeof effects>;
  stopFor: (name: string, index?: number) => number;
  b: T.Vector3;
  height: Awaited<ReturnType<typeof actors>>["height"];
  jolt: (weight: number, sx?: number, sy?: number) => void;
  hero: Awaited<ReturnType<typeof actors>>["hero"];
  c: T.Vector3;
  onBlade: (() => void)[];
  tipNow: T.Vector3;
  chestAt: T.Vector3;
  bladeDir: T.Vector3;
  phantom: Awaited<ReturnType<typeof actors>>["phantom"];
  right: T.Vector3;
  spectre: Awaited<ReturnType<typeof actors>>["spectre"];
};

export function rinClassic(ctx: ClassicCtx) {
  const { S, form, warning, distance, fox, parried, hit, impact, target, vfx, across, a, pos, facing, kit, tmp, fx, stopFor, b, height, jolt, hero, c, onBlade, tipNow, chestAt, bladeDir, phantom, right, spectre } = ctx;

  function strike(ev?: ClipEvent) {
    const s = classic(S.state), // rin B1
      scale = ev?.scale ?? 1;
    if (staged.has(s)) return;
    if (form.strike(s, scale)) return;
    if (s === "Skill_Forte") return flurry(ev!);
    if (s === "Ultimate_Liberation") return cleave();
    const skill = s === "Skill_Resonance",
      last = s === "Combo_4",
      lunge = s === "Dodge_Counter";
    const heavy = skill || last || lunge;
    if (
      (warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) ||
      fox?.window()
    )
      return parried();
    const connects = distance() < (heavy ? 3.25 : 2.46),
      part = skill ? 0.4 : scale;
    if (connects) {
      hit(
        (lunge
          ? 4660
          : skill
            ? 2650
            : last
              ? 2180
              : 790 + (+s.slice(-1) % 4) * 150) * part,
        (heavy ? 21 : 10) * part,
        lunge ? "parry" : "",
        heavy && !skill,
        s === "Combo_2" || s === "Combo_4" ? -1 : 1,
        ev?.strike ? ev.strike.hitstopMs / 1000 : undefined,
      );
      S.charge = Math.min(100, S.charge + (heavy ? 21 : 14) * part);
    }
    impact.copy(target).y = 1.24;
    if (s === "Combo_2" && connects)
      vfx.emit(INK, 16, impact, { speed: [2, 6], size: [0.04, 0.1] });
    if (s === "Combo_3" && connects) {
      // Crossed spatial cuts: one stroke per slash, forming an X on the target.
      vfx.cut(
        impact,
        across(ev?.n ? -0.85 : 0.85),
        2.9,
        0.2,
        0.42,
        theme.core,
        0.6,
        0.45,
      );
      if (ev?.n) vfx.shatter(impact, 7, theme.edge, 4, 0.13);
    }
    if (last) {
      // Vertical cleave: the floor splits ahead of Rin and Havoc columns rise.
      a.copy(pos).addScaledVector(facing, 0.6);
      kit.slam(a, 3.45);
      vfx.split(a, facing, 8, 2.4, 1.7);
      const dir = facing.clone(),
        base = pos.clone();
      for (let i = 0; i < 4; i++)
        vfx.after(0.02 + i * 0.055, () => {
          a.copy(base)
            .addScaledVector(dir, 1.9 + i * 1.55)
            .addScaledVector(
              tmp.set(dir.z, 0, -dir.x),
              (i % 2 ? 1 : -1) * 0.28,
            );
          vfx.pillar(
            a,
            0.44 - i * 0.05,
            3.9 - i * 0.55,
            0.72,
            theme.core,
            0,
            0.4,
          );
          vfx.emit(SPARK, 8, a, {
            dir: tmp.set(0, 1, 0),
            cone: 0.5,
            speed: [3, 9],
          });
        });
      a.copy(pos).addScaledVector(facing, 1.6).y = 0.3;
      vfx.emit(PETAL, 30, a, { up: 3.4, speed: [1.5, 5], radius: 0.8 });
      vfx.shock(a, 0.8);
      vfx.flare(a, theme.core, 60);
    }
    if (lunge) {
      // Flash-cut: one razor line down the lunge.
      a.copy(pos).addScaledVector(facing, 1.2).y = 1.05;
      vfx.cut(a, facing, 7, 0.15, 0.3, theme.light);
      vfx.cut(a, facing, 5, 0.5, 0.24, theme.core);
      vfx.shock(a, 0.6, 0.4);
    }
    if (skill) {
      // Razor-thin light-line through the target; the cuts land a beat later.
      a.copy(connects ? target : pos).y = 1.12;
      vfx.cut(a, facing, 12, 0.085, 0.46, theme.core);
      vfx.flare(a, theme.core, 40);
      if (connects) {
        const [pass, pop] = timing.Skill_Resonance.strikes;
        S.shatterIn = (pop.hitboxActive[0] - pass.hitboxActive[0]) * S.duration;
      }
    }
    if (last || lunge) {
      impact.copy(pos);
      impact.y = 0.92;
      fx.ring(impact, 3, 0.36, theme.core, -0.42);
      impact.copy(pos).addScaledVector(facing, 0.9);
      fx.kick(impact, lunge ? 1.2 : 0.85);
    }
  }

  // Resonance Skill, 120 ms after the pass: every cut opens at once.
  function shatterBurst() {
    if (!S.life) return;
    hit(2650 * 0.6, 21 * 0.6, "", true, -1, stopFor("Skill_Resonance", 1));
    kit.bolts(impact, 6, 2.6);
    kit.shock(impact, 4, 0.52);
    S.charge = Math.min(100, S.charge + 21 * 0.6);
    impact.copy(target).y = 1.2;
    for (let i = 0; i < 6; i++)
      vfx.cut(
        a.copy(impact).addScaledVector(b.randomDirection(), 0.35),
        across(i * 0.55 + Math.random() * 0.4, b),
        2.2 + Math.random() * 1.6,
        0.26,
        0.5,
        i % 2 ? theme.core : theme.edge,
        0.7,
        0.5,
      );
    vfx.shatter(impact, 14, theme.edge, 6);
    vfx.emit(SPARK, 44, impact, { speed: [5, 16] });
    vfx.emit(INK, 16, impact, { speed: [2, 7] });
    vfx.shock(impact, 1.1);
    vfx.flare(impact, theme.core, 80);
    fx.ring(target, 4.2, 0.45, theme.core);
    S.flash = 1;
    S.flashKind = 1;
  }

  // Forte: four rising slashes weave a web of light-lines, then the plunge.
  function flurry(ev: ClipEvent) {
    const near = distance() < 4.5,
      n = ev.n ?? 0,
      scale = ev.scale ?? 1;
    impact.copy(target).y = 1.2;
    if (!ev.final) {
      for (let i = 0; i < 3; i++)
        vfx.cut(
          a.copy(impact).addScaledVector(b.randomDirection(), 0.45),
          b.randomDirection(),
          3.2 + Math.random() * 1.6,
          0.07,
          0.5,
          i ? theme.core : theme.light,
        );
      if (near)
        hit(
          2260 * scale,
          21 * scale,
          "heavy",
          false,
          n % 2 ? -1 : 1,
          stopFor("Skill_Forte", n),
        );
      a.copy(pos).y = 1 + height();
      fx.ring(a, 2.6, 0.4, theme.edge, n % 2 ? 0.65 : -0.46);
      S.aoe = Math.max(S.aoe, 0.45);
      return;
    }
    a.copy(pos).addScaledVector(facing, 0.9);
    kit.particles.clear(true);
    kit.slam(a, 4.7);
    kit.particles.emit(a, 6.5, 0.89, 2048, false, b.set(0, 1, 0));
    vfx.pillar(a, 1.31, 8, 0.85, theme.core, 0, 0.3);
    vfx.fissure(a, 5.6, 2.5);
    vfx.emit(SPARK, 54, a, { dir: b.set(0, 1, 0), cone: 0.7, speed: [5, 15] });
    vfx.emit(PETAL, 32, a, { up: 3.6, speed: [1.5, 5.5], radius: 1 });
    vfx.shatter(a.setY(0.6), 10, theme.edge, 6);
    vfx.shock(a, 1.2);
    vfx.flare(a, theme.core, 90);
    fx.ring(pos, 4.5, 0.46, theme.core);
    fx.ring(pos, 4, 1.05, theme.core, 0, true);
    const at = pos.clone();
    vfx.after(0.08, () => fx.ring(at, 6.5, 0.6, theme.edge));
    fx.kick(pos, 1.6);
    S.aoe = Math.max(S.aoe, 0.8);
    if (near) hit(4520, 43, "heavy", true, 0, stopFor("Skill_Forte", n));
    jolt(0.45, 0, -1);
  }

  // Liberation's final cleave: a dimensional rift torn across the arena.
  function cleave() {
    impact.copy(target).y = 1.9;
    kit.particles.clear(true);
    kit.tear(impact);
    kit.shock(target, 17, 1.4, theme.core, 0.09);
    vfx.cut(impact, across(0.34), 22, 1.8, 1.55, theme.core, 0.85, 0.6);
    for (let i = 0; i < 4; i++)
      vfx.cut(
        a.copy(impact).addScaledVector(b.randomDirection(), 1.4),
        across(0.34 + (i - 1.5) * 0.5, b),
        5 + i * 1.5,
        0.3,
        0.7 + i * 0.1,
        i % 2 ? theme.edge : theme.core,
        0.7,
        0.45,
      );
    vfx.fissure(target, 9, 3.2);
    for (let i = 0; i < 4; i++)
      vfx.split(
        target,
        a.set(sin(i * 1.57 + 0.6), 0, cos(i * 1.57 + 0.6)),
        9,
        2.2,
        2.4,
      );
    vfx.shatter(impact, 26, theme.edge, 9, 0.3);
    vfx.emit(SPARK, 96, impact, { speed: [6, 22], life: [0.3, 0.8] });
    vfx.emit(PETAL, 34, impact, {
      speed: [2, 8],
      radius: 2,
      color: "#3a0818",
      alt: theme.core,
    });
    vfx.emit(PETAL, 30, impact, { speed: [2, 7], radius: 2 });
    vfx.emit(EMBER, 60, impact, {
      radius: 4,
      life: [1.2, 2.6],
      speed: [0.4, 2.4],
    });
    vfx.shock(impact, 1.7, 0.7);
    vfx.flare(impact, theme.core, 160);

    const at = target.clone();
    vfx.after(0.1, () => fx.ring(at, 14, 0.8, theme.edge));
    const liberation = timing.Ultimate_Liberation;
    const [cleaveCue, , aftershock] = liberation.strikes;
    vfx.after(
      (aftershock.hitboxActive[0] - cleaveCue.hitboxActive[0]) *
        liberation.duration,
      () => {
        // Aftershock as the rift snaps shut.
        fx.ring(at, 8, 0.7, theme.core);
        vfx.shock(at, 1.1);
        if (distance() < 22)
          hit(5900, 21, "heavy", true, 0, stopFor("Ultimate_Liberation", 2));
        sound("boom");
        jolt(0.6, -0.5, -1);
      },
    );
    fx.kick(target, 2);
    S.aoe = 1;
    S.pulse = 1;
    S.flash = 2;
    S.flashKind = 1;
    if (distance() < 22)
      hit(11800, 43, "heavy", true, 0, stopFor("Ultimate_Liberation"));
    playSlot("sfx_rin_sky_cleave_finisher", 1, 1.02);
    jolt(0.9, 0.5, -1);
  }

  // Timeline events authored with the clips drive hits, VFX and sound.
  function fire(ev: ClipEvent) {
    const s = classic(S.state), // rin B1
      ult = s === "Ultimate_Liberation";
    switch (ev.name) {
      case "smear":
        kit.smear();
        break;
      case "step":
        sound("step", 1, 0.57);
        fx.kick(pos, 0.16);
        break;
      case "arc": {
        const style = arcStyle[s],
          arc = ev.arc!;
        if (!style) break;
        hero.updateMatrixWorld();
        a.fromArray(arc.c).applyMatrix4(hero.matrixWorld);
        // The dash outruns its own arc, so pin that one on the target it crosses.
        if (s === "Skill_Resonance" && S.phasing) a.copy(target).setY(arc.c[1]);
        kit.sweep(
          a,
          b.fromArray(arc.n).transformDirection(hero.matrixWorld),
          c.fromArray(arc.a).transformDirection(hero.matrixWorld),
          arc.r * style.scale * (ev.final && !ult ? 1.38 : 1),
          s !== "Combo_1" && s !== "Combo_3" && s !== "Dodge_Counter",
          style.fade + 0.06,
          arc.sweep,
        );
        break;
      }
      case "swing":
        if (s === "Skill_Resonance") {
          playSlot("sfx_rin_rift_dash", 0.96, 1.0);
        } else if (s === "Combo_4" || s === "Skill_Forte" || ult) {
          playSlot("sfx_rin_slash_heavy", 0.92, 1.0);
        } else {
          playSlot("sfx_rin_slash_light", 1, s === "Dodge_Counter" ? 1.08 : 0.96);
        }
        break;
      case "hit":
        strike(ev);
        break;
      case "coil":
        // Anticipation glow: light gathers at the hilt before the draw.
        a.copy(pos).y = 1;
        vfx.glowPool(pos, ult ? 3.2 : 1.7, ult ? 0.6 : 0.34);
        if (ult) {
          kit.particles.emit(pos, 7, 1.68, 3072, true);
          vfx.rune(pos, 3.6, 2.5, theme.core, 0.9);
          // Sound-wave halos turn in the darkened sky for the whole domain.
          for (let i = 0; i < 3; i++)
            vfx.halo(
              b
                .copy(pos)
                .lerp(target, 0.5)
                .setY(13 + i * 4.5),
              12 + i * 7,
              2.5,
              i % 2 ? theme.edge : theme.core,
              (i % 2 ? -1 : 1) * (0.5 - i * 0.12),
            );
        } else {
          onBlade.push(() => vfx.attract(tipNow));
          vfx.emit(EMBER, 26, a, {
            ring: 1.7,
            pull: 34,
            gravity: 0,
            life: [0.22, 0.4],
            speed: [0, 0.4],
          });
        }
        break;
      case "burst":
        // Forte activation: the wings break into a crimson-black aura.
        a.copy(pos).y = 1;
        kit.particles.emit(pos, 4.4, 0.89, 2304, true);
        vfx.sphere(a, 0.4, 3.4, 0.5, theme.core, 1);
        vfx.rune(pos, 2.3, 1.2, theme.core, 1.3);
        vfx.shatter(chestAt, 8, theme.edge, 5, 0.2);
        vfx.emit(EMBER, 32, a, { speed: [2, 6], life: [0.4, 0.9] });
        vfx.flare(a, theme.core, 50);
        fx.ring(pos, 3.4, 0.4, theme.core);
        break;
      case "leap":
        fx.kick(pos, ult ? 1.4 : s === "Skill_Resonance" ? 1 : 0.5, facing);
        if (s === "Skill_Resonance") disturb(pos, 7);
        break;
      case "surge": {
        // Liberation, beat one: the coiled power lets go.
        a.copy(pos).y = 1;
        vfx.sphere(a, 0.5, 5.5, 0.65, theme.core, 1);
        vfx.pillar(pos, 1.15, 6.5, 0.95, theme.core, 0, 0.5);
        vfx.emit(SPARK, 40, a, {
          dir: b.set(0, 1, 0),
          cone: 0.9,
          speed: [4, 12],
        });
        vfx.shock(a, 1.2);
        vfx.flare(a, theme.core, 90);
        fx.ring(pos, 9, 0.7, theme.edge);
        fx.ring(pos, 6, 1.05, theme.core, 0, true);
        disturb(pos, 29);
        fx.kick(pos, 2);
        S.aoe = S.pulse = 1;
        if (distance() < 22)
          hit(5900, 21, "heavy", true, 0, stopFor("Ultimate_Liberation", 1));
        S.riser?.stop(0.025);
        S.riser = null;
        sound("drop");
        jolt(0.9, -0.5, -1);
        break;
      }
      case "charge":
        // Beat two: suspended, the blade drinks the domain.
        // The funnel opens upward from the raised blade, clear of Rin's face:
        // the cut-in is a close-up here.
        onBlade.push(() => {
          kit.vortex(tipNow, 1.3, 2.8, 0.82, theme.core, 0.6);
          vfx.sphere(tipNow, 0.2, 1.6, 0.45, theme.edge, 0);
          vfx.flare(tipNow, theme.edge, 50);
        });
        break;
      case "hang":
        // The flurry's last turn winds a vortex down onto the target.
        a.copy(pos).addScaledVector(facing, 0.9);
        kit.vortex(a, 1.76, 5.6, 0.56);
        kit.bolts(b.copy(target).setY(1.2), 8, 3);
        vfx.attract(a.setY(0.8));
        vfx.emit(PETAL, 26, a, {
          ring: 2.4,
          up: 2.5,
          swirl: 11,
          pull: 5,
          gravity: 2.5,
          life: [0.6, 1.1],
        });
        break;
      case "land":
        sound("step", 0.77, 0.88);
        fx.kick(pos, ult ? 1.1 : dodges.has(s) ? 0.25 : 0.6);
        if (ult) fx.ring(pos, 3, 0.5, theme.edge);
        break;
      case "flick":
        onBlade.push(() =>
          vfx.emit(SPARK, 12, tipNow, {
            dir: bladeDir,
            cone: 0.35,
            speed: [3, 9],
          }),
        );
        break;
      case "sheathe":
        onBlade.push(() =>
          vfx.emit(PETAL, 7, chestAt, { speed: [0.6, 2], life: [0.8, 1.5] }),
        );
        break;
      case "skid":
        fx.kick(pos, 0.5, a.copy(facing).negate());
        break;
    }
  }

  // Liberation's charge drags embers and dark petals in toward the blade.
  function channel(dt: number, p: number) {
    if (S.state !== "Ultimate_Liberation" || p < 0.03 || p > 0.56 || dt <= 0)
      return;
    const centre = p < 0.29 ? chestAt : tipNow;
    vfx.attract(centre);
    S.pullAcc += dt * 95;
    for (; S.pullAcc >= 1; S.pullAcc--) {
      const dark = Math.random() < 0.3;
      vfx.emit(dark ? PETAL : EMBER, 1, centre, {
        ring: 3.5 + Math.random() * 4,
        up: 2.6,
        pull: dark ? 20 : 34,
        swirl: 9,
        gravity: 0,
        drag: 1.2,
        speed: [0, 0.5],
        life: dark ? [0.6, 1] : [0.4, 0.75],
        color: dark ? "#3a0818" : Math.random() < 0.5 ? theme.core : theme.edge,
      });
    }
  }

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
    const echo = timing.Skill_Echo,
      contact = 0.94 - echo.strikes[0].hitboxActive[0] * echo.duration;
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

  return { strike, shatterBurst, flurry, cleave, fire, channel, summon };
}
