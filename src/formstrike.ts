// strike: moved out of src/dualform.ts dualForm() on 2026-12-16 (cleanup stage 7) with
// work/cleanup/split-group.mjs. The code is as it was in dualform.ts, except that the shared state
// is read and written through `F` (FormState, src/formstate.ts). Everything else comes in once,
// through the context.
import * as T from "three";
import type { Host } from "./dualform";
import { type Pose } from "./actors";
import { SPARK, EMBER } from "./havoc";
import { notice } from "./ui";
import { theme } from "./theme";
import { sfx } from "./formsfx";
import { type formVfx } from "./formvfx";
import { type Move, type freshCore, UP, ARENA, CHAIN, type FormState } from "./formstate";

const { floor, round } = Math;
const V = T.Vector3;

/** What these functions use from dualform.ts dualForm(), handed over once. */
export type FormStrikeCtx = {
  F: FormState;
  host: Host;
  aim: () => void;
  reach: () => number;
  chainMarks: (stage: number, first: boolean, near: boolean) => void;
  arcFacing: (radius: number, angle: number, sweep?: number, life?: number, gain?: number, h?: number, ahead?: number, wave?: boolean) => void;
  later: (left: number, run: () => void) => number;
  u1: T.Vector3;
  pos: T.Vector3;
  s: ReturnType<typeof freshCore>;
  u2: T.Vector3;
  target: Host["target"];
  fwd: T.Vector3;
  shapes: ReturnType<typeof formVfx>;
  starAt: (size?: number, h?: number) => void;
  vfx: Host["vfx"];
  at: (h: number, out?: T.Vector3) => T.Vector3;
  b: T.Vector3;
  side: T.Vector3;
  scar: (n: number) => void;
  plant: (i: number) => void;
  plunge: (n: number) => void;
  cleave: () => void;
  asc: () => boolean;
  a: T.Vector3;
  u3: T.Vector3;
  arcAt: (radius: number, roll: number, sweep?: number, life?: number, gain?: number, ahead?: number, dir?: T.Vector3) => void;
  sigilAt: (kind: "squares" | "diamond" | "cage", p: T.Vector3, size: number, life: number) => void;
  kit: Host["kit"];
  zeal: (n: number) => void;
  fringe: (seconds?: number) => void;
  c: T.Vector3;
  scarHit: (spend: boolean) => void;
  spread: () => void;
  fx: Host["fx"];
  camera: Host["camera"];
};

export function formStrike(ctx: FormStrikeCtx) {
  const { F, host, aim, reach, chainMarks, arcFacing, later, u1, pos, s, u2, target, fwd, shapes, starAt, vfx, at, b, side, scar, plant, plunge, cleave, asc, a, u3, arcAt, sigilAt, kit, zeal, fringe, c, scarHit, spread, fx, camera } = ctx;

  // --- A hit event of the current clip. True: this kit dealt with it. ---
  function strike(state: Pose, scale = 1): boolean {
    if (!host.enabled || !host.active()) return false;
    if (F.move && F.move.clip !== state) F.move = null;
    aim();
    const d = reach();
    if (!F.move) {
      // The classic moveset in her base form; the kit adds its marks to it.
      // main.ts hands over the classic name (Combo_N) for Katana_Combo_N.
      const stage = /^(?:Katana_)?Combo_(\d)$/.exec(state);
      if (stage) chainMarks(+stage[1], host.p() < 0.3, d < 3.25); // D2
      if (state === "Dodge_Counter") {
        // vfx-r5: the entry (also the swap-in): two crossing glass crescents, then a chain of five
        // rings to the target that bursts into a four-point star.
        arcFacing(2.4, -0.6, 2.0, 0.3, 1.05, 1.2, 0.8);
        later(0.07, () => arcFacing(2.4, Math.PI + 0.6, 2.0, 0.3, 1.05, 1.2, 0.8));
        u1.copy(pos).setY(1.2 + s.alt);
        u2.copy(target).sub(pos).setY(0);
        if (u2.lengthSq() < 0.01) u2.copy(fwd);
        const span = Math.min(6.5, Math.max(2.5, u2.length()));
        shapes.ringChain(u1, u2.normalize(), 3, span / 3, 2.1); // vfx-r25: three larger vortices (ref-21)
        later(0.32, () => starAt(1.3));
        // Four quick cuts where the classic counter has one.
        if (d < 3.4)
          for (let i = 0; i < 4; i++)
            later(i * 0.07, () => {
              host.hit(1180, 6, i === 3, i === 3 ? 0.09 : 0.03);
              sfx("gust", 1.2 + i * 0.1, 0.6);
              vfx.cut(
                at(1.2),
                b.set(side.x, i % 2 ? 0.7 : -0.7, side.z),
                3,
                0.1,
                0.2,
                theme.light,
              );
            });
        s.energy = Math.min(100, s.energy + 16);
        return true;
      }
      if (
        d < (state === "Combo_4" || state === "Skill_Resonance" ? 3.25 : 2.46)
      ) {
        s.energy = Math.min(
          100,
          s.energy +
            (state === "Combo_4" ? 12 : state === "Skill_Resonance" ? 14 : 7) *
              scale,
        );
        if (state === "Combo_4") {
          scar(1);
          plant(0);
        }
        if (state === "Skill_Resonance") {
          scar(2);
          plant(2);
        }
      }
      return false;
    }
    const m = F.move;
    m.count++;
    if (m.kind === "plunge") return (plunge(m.count - 1), true);
    if (m.kind === "finisher") return (cleave(), true);
    if (m.kind === "heavy" && !asc()) {
      // Base heavy: one wide sweep that leaves the Rift blade behind.
      if (d < 3.6) {
        host.hit(2050, 18, true);
        s.energy = Math.min(100, s.energy + 12);
      }
      vfx.cut(
        a.copy(pos).addScaledVector(fwd, 1.3).setY(1.05),
        side,
        6.5,
        0.4,
        0.3,
        theme.core,
      );
      vfx.cut(a, side, 5, 0.12, 0.36, theme.light);
      plant(1);
      shapes.ripple(u1.copy(pos).setY(0), 0.5, 3, 0.42);
      // D2: crystal panes stand up behind the target and break.
      u2.copy(target).addScaledVector(fwd, 1.2).addScaledVector(side, -1.7).setY(0);
      u3.copy(target).addScaledVector(fwd, 1.2).addScaledVector(side, 1.7).setY(0);
      shapes.panels(u2, u3, 4, 1.25);
      arcAt(2.8, 0.1, 2.6, 0.3, 1);
      if (d < 3.6) starAt(1.1);
      if (d < 3.6) {
        shapes.glint(at(1.15, u1), 1.3, 0.22);
        vfx.emit(SPARK, 16, u1, {
          dir: side,
          cone: 0.8,
          speed: [5, 14],
          color: theme.light,
        });
      }
      return true;
    }
    if (m.kind === "skill" && !asc()) {
      if (m.count === 1) {
        // The falling cut marks her target.
        if (d < 3.4) {
          host.hit(1500, 10, false, 0.04);
          s.energy = Math.min(100, s.energy + 6);
          scar(1);
          shapes.glint(at(1.3, u1), 1.1, 0.2);
        }
        vfx.cut(
          a.copy(pos).addScaledVector(fwd, 1.2).setY(1.2),
          b.set(side.x * 0.6, -0.8, side.z * 0.6),
          5,
          0.3,
          0.28,
          theme.core,
          0.3,
        );
        vfx.cut(a, b, 4, 0.1, 0.34, theme.light);
        // D2: a cage round the target, debris rising in it, two lances in a V.
        sigilAt("cage", at(1.2, u2), 1.25, 0.6);
        kit.particles.emit(at(0.3, u2), 1.1, 0.5, 110, true, undefined, theme.light);
        for (const k of [-1, 1])
          shapes.streak(
            u2.copy(target).addScaledVector(side, 2.6 * k).setY(4.4),
            at(1.1, u3),
            0.11,
            0.3,
            1.1,
          );
        if (d < 3.4) starAt(0.9);
      } else {
        // D2: the cage bursts.
        shapes.shards(at(1.2, u2), 36, 7, 0.6, 0.24);
        if (d < 3.8) starAt(1.2);
        // The point goes into the floor, and the Tide blade rises where it struck.
        if (d < 3.8) {
          host.hit(2700, 20, true, 0.1);
          s.energy = Math.min(100, s.energy + 8);
          scar(1);
        }
        plant(2);
        aim();
        u1.copy(pos).addScaledVector(fwd, 1.1).setY(0);
        kit.slam(u1, 2.6);
        shapes.fracture(u1, 3.2, 1.9);
        shapes.ripple(u1, 0.5, 4.6, 0.6);
        shapes.streak(u2.copy(u1).setY(3.2), u1, 0.4, 0.26);
        vfx.shock(u2.copy(u1).setY(0.5), 0.8);
        vfx.emit(SPARK, 20, u2, { dir: UP, cone: 0.9, speed: [3, 10] });
      }
      return true;
    }
    // Sovereign form from here on.
    const near = d < 4.1;
    a.copy(pos)
      .addScaledVector(fwd, 1.5)
      .setY(1.15 + s.alt);
    if (m.kind === "basic") {
      const [, power, gain] = CHAIN[m.stage - 1];
      if (near) {
        host.hit(
          power * scale * (m.stage === 3 ? 1.1 : 1),
          14 * scale,
          m.stage > 3,
        );
        zeal(gain);
      }
      // Wide arcs: a dark stroke under a bright one, crossing on alternate stages.
      b.set(side.x, m.stage % 2 ? 0.45 : -0.45, side.z);
      if (m.stage === 3 && m.count === 2) b.y *= -1;
      vfx.cut(a, b, 7.5, 0.5, 0.3, theme.core, 0.3);
      vfx.cut(a, b, 6, 0.13, 0.36, theme.light);
      // D2: a glass arc on every cut, a star on every hit.
      // vfx-r9: a wide deep-blue band with a bright edge across the frame (ref-18), tilted per stage.
      if (m.stage <= 3)
        arcFacing(5, Math.PI / 2 + (b.y > 0 ? 0.22 : -0.22), 1.35, 0.32, 1.1, 0.3 + s.alt * 0.5, 1.6, true);
      if (near) starAt(m.stage > 3 ? 1.3 : 1, 1.15 + s.alt * 0.5);
      if (m.stage === 4) {
        // Plates round the target, each firing one needle in a quick volley.
        shapes.discs(at(1.3, u2), 5, 2.5, 0.85);
        for (let i = 0; i < 5; i++) later(0.1 + i * 0.07, () => shapes.discFire(i));
        if (!s.buffs[2]) kit.dome(at(0, u2), 3.6, 0.9, theme.edge);
      }
      if (m.stage === 5) {
        // A blade falls inside a frame of squares; ice rises round it; a narrow bolt.
        sigilAt("squares", at(0.04, u2), 2.2, 0.8);
        shapes.streak(u2.copy(target).setY(9), at(0.2, u3), 0.45, 0.22, 1.2);
        later(0.06, () => shapes.spikeCrown(at(0, u2), 1.9, 12));
        vfx.pillar(at(0), 0.14, 10, 0.32, theme.light, 0, 0.9);
        fringe(0.1);
      }
      if (near) {
        shapes.glint(at(1.15 + s.alt * 0.5, u1), m.stage > 3 ? 1.7 : 1.1, 0.22);
        vfx.emit(SPARK, 8 + m.stage * 3, u1, {
          dir: b,
          cone: 0.7,
          speed: [5, 14],
          color: theme.light,
        });
      }
      if (m.stage === 3 && m.count === 2)
        shapes.whirl(u1.copy(pos).setY(0), 2.3, 1.3, 0.5, 1.4, 2, 1.25);
      if (m.stage === 4) {
        shapes.fracture(u1.copy(pos).addScaledVector(fwd, 0.8), 4.6, 2.2);
        shapes.ripple(u1, 0.8, 6, 0.7);
        vfx.shock(u1.setY(0.5), 0.9);
        kit.slam(c.copy(pos).addScaledVector(fwd, 0.8), 4.2);
        vfx.split(c, fwd, 9, 2.6, 1.6);
        if (s.buffs[2]) {
          // Stillwater: the dome holds the target's clock nearly still.
          s.stasis = 4;
          kit.dome(target, 4.4, 4, theme.edge);
          shapes.ripple(at(0, u1), 4.4, 4.4, 4);
          vfx.rune(at(0.05), 4.4, 4, theme.light, 0.25);
          sfx("chime", 0.5, 0.9);
          notice("Stillwater");
        }
      }
      if (m.stage === 5) {
        vfx.cut(at(1.15), fwd, 13, 0.1, 0.45, theme.light);
        shapes.streak(
          u1
            .copy(pos)
            .addScaledVector(fwd, -1.5)
            .setY(1.2 + s.alt),
          u2.copy(target).addScaledVector(fwd, 4.5).setY(1.2),
          0.55,
          0.34,
        );
        shapes.ripple(at(0, u1), 0.5, 4.2, 0.5);
        if (near) scarHit(true);
        spread();
      }
      return true;
    }
    if (m.kind === "air") {
      if (near) {
        host.hit(m.stage === 2 ? 2300 : 1700, 12, m.stage === 2);
        zeal(m.stage === 2 ? 14 : 10);
      }
      b.set(side.x, m.stage === 2 ? -0.9 : 0.3, side.z);
      vfx.cut(a, b, 8, 0.45, 0.32, theme.core, 0.3);
      vfx.cut(a, b, 6.5, 0.12, 0.38, theme.light);
      kit.wake(c.copy(pos), fwd);
      shapes.ripple(u1.copy(pos).setY(0), 0.5, 3.2, 0.45);
      if (near) shapes.glint(at(1.2 + s.alt * 0.5, u1), 1.2, 0.22);
      // D2: glass on the rising cut; the two crossing cuts fly on as waves, and
      // she lands in a white-gold splash inside a ring of outward lances.
      if (m.stage === 1) arcAt(2.5, 1.05, 2.2, 0.28, 1.05);
      else {
        u2.copy(pos).setY(1.1 + s.alt);
        shapes.crossWaves(u2, fwd, 15, 3);
        // vfx-r11: a deep-blue X of two wide bands facing the camera, crossing between her and the target (ref-19).
        const reachX = Math.min(Math.max(d, 1.5), 4),
          hX = 0.45 + s.alt * 0.4;
        arcFacing(5, Math.PI / 2 + 0.56, 1.4, 0.36, 1.1, hX, reachX, true);
        later(0.05, () => arcFacing(5, Math.PI / 2 - 0.56, 1.4, 0.36, 1.1, hX, reachX, true));
        later(0.3, () => {
          u2.copy(pos).setY(0.05);
          vfx.emit(SPARK, 26, u2, { dir: UP, cone: 1.2, speed: [3, 9], color: "#fff0c8" });
          vfx.emit(EMBER, 12, u2, { radius: 0.8, color: "#ffe2a0", alt: theme.light });
          for (let i = 0; i < 6; i++) {
            const an = (i / 6) * Math.PI * 2;
            u3.set(Math.sin(an), 0, Math.cos(an));
            vfx.cut(c.copy(u2).addScaledVector(u3, 1.7).setY(0.35), u3, 2.6, 0.08, 0.3, theme.light);
          }
        });
      }
      if (near) starAt(1.1, 1.2 + s.alt * 0.5);
      if (m.stage === 2) shapes.fracture(at(0, u1), 2.8, 1.5);
      if (m.stage === 2) {
        if (near) scarHit(true);
        spread();
      }
      return true;
    }
    if (m.kind === "heavy") {
      if (m.stage === 1) {
        if (d < 4.6) {
          host.hit(3200, 22, true);
          zeal(12);
        }
        vfx.cut(a, fwd, 9, 0.22, 0.34, theme.light);
        vfx.cut(a, fwd, 7, 0.7, 0.28, theme.core, 0.4);
        arcFacing(5.6, Math.PI / 2 - 0.12, 1.3, 0.36, 1.15, 0.25 + s.alt * 0.5, 1.8, true); // vfx-r9
        kit.wake(c.copy(pos), fwd);
        shapes.streak(
          u1
            .copy(pos)
            .addScaledVector(fwd, -4)
            .setY(1.1 + s.alt),
          u2
            .copy(pos)
            .addScaledVector(fwd, 3.2)
            .setY(1.1 + s.alt),
          0.7,
          0.34,
        );
        if (d < 4.6) shapes.glint(at(1.2, u1), 1.5, 0.24);
        // D2: the floor cracks open behind her as she goes.
        shapes.fracture(u2.copy(pos).addScaledVector(fwd, -1.3).setY(0), 1.6, 0.9);
        later(0.07, () =>
          shapes.fracture(u2.copy(pos).addScaledVector(fwd, -2.8).setY(0), 1.3, 0.8),
        );
        if (d < 4.6) starAt(1.2);
      } else {
        if (m.count === 1) {
          // D2: the launching blow, the one warm white-gold of her kit.
          vfx.emit(SPARK, 22, at(1.6, u2), {
            dir: UP,
            cone: 0.8,
            speed: [4, 12],
            color: "#fff0c8",
          });
          if (near) starAt(1.1, 1.8);
        } else {
          // D2: one very wide level wave with a dark ribbon along it, a shock ring.
          arcAt(6, 0, 2.6, 0.34, 1.25, 2.4);
          shapes.streak(
            u2.copy(pos).addScaledVector(fwd, 2.2).addScaledVector(side, -5.5).setY(1.25 + s.alt),
            u3.copy(pos).addScaledVector(fwd, 2.2).addScaledVector(side, 5.5).setY(1.25 + s.alt),
            0.3,
            0.3,
            0.6,
          );
          vfx.shock(at(0.5, u2), 1.1);
          fx.ring(at(0.1, u2), 6, 0.4, theme.edge);
          fringe(0.11);
          if (near) starAt(1.3);
        }
        if (near) {
          host.hit(2100 * scale * 2, 12, m.count === 2);
          zeal(8);
        }
        vfx.pillar(at(0), 0.7, 6.5, 0.6, theme.core, 0, 0.8);
        if (m.count === 1) shapes.whirl(at(0, u1), 1.5, 3.2, 0.75, 1.6, 3, 0.7);
        else shapes.glint(at(3, u1), 1.6, 0.26);
        vfx.cut(
          at(1.6 + m.count),
          b.set(side.x * 0.35, 1, side.z * 0.35),
          7,
          0.4,
          0.3,
          theme.light,
        );
        if (m.count === 2) spread();
      }
      return true;
    }
    if (m.kind === "skill") {
      if (m.stage === 1) {
        if (d < 7) {
          host.hit(1200, 10, false, 0.05);
          zeal(10);
        }
        vfx.shock(at(1), 0.7);
        // D2: a cross of two cuts on the target.
        for (const k of [1, -1])
          vfx.cut(at(1.2), b.set(side.x * k, 0.85, side.z * k), 6.2, 0.16, 0.3, theme.light);
        starAt(1);
        // The vortex stands over the target and tightens until Tidefall.
        shapes.whirl(at(0, u1), 3.6, 2.2, 2.2, 1, 3, 0.55);
        shapes.ripple(u1, 5.2, 0.8, 1);
        kit.vortex(target, 2, 3, 1.4, theme.core, 0.7);
        kit.particles.emit(
          at(1, u1),
          4.5,
          1.1,
          420,
          true,
          undefined,
          theme.edge,
        );
      } else {
        if (d < 5.2) {
          host.hit(4200, 30, true, 0.16);
          scarHit(true);
        }
        zeal(40);
        spread();
        host.pulse(0.8);
        // The dark shell closes on the target; it never starts round the camera.
        vfx.sphere(
          at(1.2),
          Math.min(3.6, camera.position.distanceTo(a) * 0.7),
          0.5,
          0.5,
          theme.core,
          1,
        );
        vfx.sphere(at(1.2), 0.5, 6, 0.55, theme.light);
        shapes.streak(u1.copy(target).setY(12), at(0, u2), 1.5, 0.4, 1.3);
        shapes.fracture(u2, 6.2, 2.6);
        shapes.ripple(u2, 1, 8, 0.8);
        shapes.glint(at(1.3, u1), 2.4, 0.28);
        kit.slam(at(0, c), 5.4);
        vfx.shock(at(1), 1.3);
        vfx.emit(SPARK, 36, at(0.4), { dir: UP, cone: 0.9, speed: [4, 13] });
        // D2: a dome and a frame of squares where she lands, then a ring that runs
        // the arena raising thin pillars and stars where it passes.
        kit.dome(at(0, u2), 3.2, 0.8, theme.edge);
        sigilAt("squares", at(0.04, u2), 2.8, 0.9);
        shapes.ripple(at(0, u2), 1, 12, 1);
        fringe(0.12);
        for (let i = 0; i < 8; i++) {
          const an = i * 0.785 + 0.3,
            r = 3 + (i % 4) * 2.1;
          later(r / 12, () => {
            u2.set(Math.cos(an) * r, 0, Math.sin(an) * r).add(target).setY(0);
            if (u2.length() > ARENA) u2.setLength(ARENA);
            vfx.pillar(u2, 0.05, 3.6, 0.32, theme.light, 0, 0);
            shapes.star(u2.setY(1.3), 0.6);
          });
        }
      }
      return true;
    }
    return true;
  }

  return { strike };
}
