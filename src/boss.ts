// Boss cutscene director: the four real-time sequences of the Tacet Construct
// fight (awakening, phase-two enrage, blade-clash finisher, defeat) and everything
// that decides when they play and what they leave behind. The timelines themselves
// are data in cinematics.ts, played by the generic director in cutscene.ts; this
// file stages the actors, performs each beat and owns the fight's story state:
// phase, eclipse atmosphere, finisher prompt, victory.
import * as T from "three";
import {
  stageAnchor,
  type Beat,
  type Cutscene,
  type Director,
  type RigPose,
  type View,
} from "./cutscene";
import { BOSS_INTRO, PHASE2, CLASH, VICTORY } from "./cinematics";
import { SPARK, EMBER, INK, PETAL, type Havoc } from "./havoc";
import type { effects } from "./fx";
import { theme } from "./theme";
import { sound, playSlot, dilate } from "./sound";
import { disturb } from "./grove";
import { Spring } from "./motion";
import { $ } from "./ui";

const V = T.Vector3;
const { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp;

export type SceneName = "intro" | "phase2" | "clash" | "victory";
const scenes: Record<SceneName, Cutscene> = {
  intro: BOSS_INTRO,
  phase2: PHASE2,
  clash: CLASH,
  victory: VICTORY,
};
// The inner battle ring: staged actors (and the floor they are thrown across)
// stay inside it, clear of the kerb, lanterns and pillars from r = 12.9 out.
const RING = 10.6;
// The main torii, at the head of the north stair (sanctuary.ts: shrine(0.32, 18.1)).
const TORII = new V(-sin(0.32) * 18.1, 0, -cos(0.32) * 18.1);
const GOLD = "#ffc64a",
  BLOOD = "#ff2a1e",
  AMBER = "#ff8a2a";
// Where each sequence stands the pair, and the clear floor it needs behind them.
const staging = {
  phase2: { spacing: 5, behindHero: 3.7, behindBoss: 0.8 },
  clash: { spacing: 2.1, behindHero: 0.6, behindBoss: 3.5 },
};
const PHASE2_AT = 0.5,
  EXECUTION = 15000,
  PROMPT = 3,
  TEMPO = 1.4;

/** What the director needs from the game (see main.ts). */
export type Game = {
  camera: T.Camera;
  director: Director;
  /** The live third-person rig, to cut from and blend back to. */
  view: View;
  /** Ground positions of Rin and the construct; staging writes them. */
  hero: T.Vector3;
  boss: T.Vector3;
  puppet: RigPose & { weight: number; cracks: number; dissolve: number };
  /** Drop the construct straight into (or out of) its stagger slump. */
  slump(on: boolean): void;
  vfx: Havoc;
  fx: ReturnType<typeof effects>;
  /** Live blade tip, its direction of travel and Rin's chest. */
  tip: T.Vector3;
  bladeDir: T.Vector3;
  chest: T.Vector3;
  /** Put the arena and both fighters back to their opening state. */
  reset(): void;
  /** Rin: start a clip, facing the construct or the given heading. */
  clip(name: string, yaw?: number): void;
  /** Rin: drop to her stance facing the construct, wherever she now stands. */
  stance(): void;
  /** Rin: jump to the end of the clip she is in, travel included. */
  finishClip(): void;
  /** Impact frame for this many rendered frames. */
  impact(frames: number, crimson: boolean): void;
  jolt(weight: number, sx?: number, sy?: number): void;
  pulse(amount: number): void;
  /** Make the construct flinch (0..1). */
  flinch(amount: number): void;
  /** Deal damage to the construct through the normal hit path. */
  strike(power: number): void;
  /** Take whatever health the construct has left, without a hit. */
  defeat(): void;
  /** Cancel the construct's telegraph and pending attack. */
  calm(): void;
  /** Construct health, 0..1. */
  life(): number;
  /** Hold the construct staggered for this long / end the stagger now. */
  stagger(seconds: number): void;
  recover(): void;
  notice(text: string): void;
};

export function bossCutsceneDirector(g: Game, story: boolean) {
  const { director, vfx, fx, puppet } = g,
    cut = director.out;
  const a = new V(),
    b = new V(),
    c = new V(),
    axis = new V(),
    up = new V(0, 1, 0);
  const actors = { hero: g.hero, boss: g.boss };
  const overlays: Record<string, HTMLElement> = {
    title: $("title"),
    victory: $("victory"),
  };
  let phase: 1 | 2 = 1,
    eclipse = 0,
    won = false,
    hold = false,
    prompt = 0,
    pending: SceneName | null = null,
    // Construct control-rig track being performed, and when it started (in
    // sequence time; later than "now" while it waits on its first frame).
    rig = "",
    rigAt = 0,
    rigOut = 0,
    // Seconds of fight since the intro ended, for the victory card.
    clock = 0,
    spray = 0,
    yawOut = 0;
  const glow = new Spring(1),
    cracks = new Spring(0),
    weight = new Spring(0);

  /** True while one of the four sequences holds the controls. */
  const capturing = () => cut.locked && cut.name in scenes;
  const current = () => (cut.active && cut.name in scenes ? cut.name : "");
  function show(id: string, on: boolean) {
    overlays[id]?.classList.toggle("on", on);
  }
  function centre(o: T.Vector3, height: number, out = a) {
    return out.copy(o).setY(height);
  }

  // ---- playing ---------------------------------------------------------------
  function play(name: SceneName) {
    if (won && name !== "intro") return false;
    pending = null;
    prompt = 0;
    g.calm();
    if (name === "intro") {
      // Resets the arena; main's reset() calls reset() below.
      g.reset();
    } else if (name === "victory") {
      g.defeat();
      g.recover();
      g.slump(false);
    } else {
      // Mid-fight: restage the pair on safe ground, facing each other. The
      // sequence opens on a cut and an impact frame, which hides the move.
      stageAnchor(g.hero, g.boss, { ...staging[name], ring: RING });
      g.stance();
      if (name === "phase2") {
        g.recover();
        g.slump(false);
      } else g.stagger(CLASH.duration + 2.4);
    }
    axis.subVectors(g.boss, g.hero).setY(0).normalize();
    playSlot("sfx_cutscene_whoosh", name === "victory" ? 0.92 : 1.04, 0.84);
    rig = "";
    for (const id in overlays) show(id, false);
    director.play(
      scenes[name],
      g.hero,
      name === "victory" ? TORII : g.boss,
      g.view,
      { actors, on: beat, end: (skipped) => finish(name, skipped) },
    );
    return true;
  }
  function beat(e: Beat) {
    if ("hero" in e) {
      hold = !!e.hold;
      g.clip(e.hero, cut.name === "victory" ? yawOut : undefined);
    } else if ("boss" in e) {
      rig = e.boss;
      rigAt = cut.time + (e.wait ?? 0);
    } else if ("vfx" in e) effect(e.vfx);
    else if ("sfx" in e) sound(e.sfx, e.rate, e.gain);
    else if ("impact" in e) g.impact(e.impact, !!e.crimson);
    else if ("ui" in e) {
      if (e.ui === "victory" && e.show) score();
      show(e.ui, e.show);
    } else if (e.cue === "release") hold = false;
    else if (e.cue === "dilate") {
      playSlot("sfx_perfect_dodge_slowmo", 0.94, 0.9);
      dilate(0.8);
    } else if (e.cue === "turn") yawOut = presentation();
    else if (e.cue === "blast") {
      // The wave reaches Rin.
      fx.kick(g.hero, 1.6, a.copy(axis).negate());
      g.jolt(0.6, 0, -1);
    }
  }
  // Heading that shows Rin three-quarters on to the victory camera, which sits
  // on the far side of her from the torii.
  function presentation() {
    a.subVectors(g.hero, TORII).setY(0).normalize();
    return Math.atan2(a.x, a.z) + 0.5;
  }
  /**
   * A sequence handed control back, either at its end or because it was skipped.
   * Everything it was meant to leave behind is applied here, in one place, so a
   * skip at any moment lands in exactly the same state as watching it through.
   */
  function finish(name: SceneName, skipped: boolean) {
    hold = false;
    show("title", false);
    if (name === "intro") {
      if (skipped) g.finishClip();
      rigOut = skipped ? 0.25 : 0;
      clock = 0;
      g.notice("Engage");
    } else if (name === "phase2") {
      phase = 2;
      eclipse = 1;
      g.recover();
      if (skipped) g.finishClip();
      rigOut = 0.25;
      g.notice("Phase 2 · Frequency surge");
    } else if (name === "clash") {
      // The knock-back becomes the construct's real position, slumped.
      a.copy(axis).multiplyScalar(-puppet.position.z * weight.x);
      g.boss.add(a);
      if (g.boss.length() > RING + 1.2) g.boss.setLength(RING + 1.2);
      rig = "";
      weight.reset(0);
      g.slump(true);
    } else {
      won = true;
      rig = "";
      weight.reset(0);
      puppet.dissolve = 1;
      // Skipped before she had turned to sheathe: put her in the final pose.
      if (skipped) {
        g.clip("Victory_Sheathe", yawOut || presentation());
        g.finishClip();
      }
      score();
      show("victory", true);
    }
  }
  /** Fills in the victory card: it can come up before the sequence ends. */
  function score() {
    const s = Math.round(clock);
    $("victoryTime").textContent =
      Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    $("victoryPhase").textContent = phase === 2 ? "II" : "I";
  }
  function skip() {
    return capturing() && director.skip();
  }
  /** Back to the start of the fight (the game's reset calls this). */
  function reset() {
    phase = 1;
    eclipse = prompt = clock = rigOut = 0;
    won = hold = false;
    pending = null;
    rig = "";
    weight.reset(0);
    glow.reset(1);
    cracks.reset(0);
    puppet.weight = puppet.dissolve = puppet.cracks = 0;
    puppet.power = 1;
    for (const id in overlays) show(id, false);
  }

  // ---- triggers --------------------------------------------------------------
  /** The construct took damage: queue whatever its health now calls for. */
  function damaged() {
    if (!story || won) return;
    if (g.life() <= 0) pending = "victory";
    else if (phase === 1 && g.life() <= PHASE2_AT && pending !== "victory")
      pending = "phase2";
  }
  /** Its vibration gauge broke: open the finisher window. */
  function broke() {
    if (story && !won && !capturing()) prompt = PROMPT;
  }
  /** F or E while the window is open: the blade-clash finisher. */
  function finisher() {
    if (prompt <= 0 || capturing() || g.life() <= 0) return false;
    if (g.hero.distanceTo(g.boss) > 7.5) return false;
    return play("clash");
  }

  // ---- effects ---------------------------------------------------------------
  function effect(name: string) {
    const boss = g.boss;
    switch (name) {
      case "leaves": {
        // Crimson maple leaves drifting across the lens.
        g.camera.getWorldDirection(b);
        c.crossVectors(b, up).normalize();
        a.copy(g.camera.position)
          .addScaledVector(b, 2.6)
          .addScaledVector(c, -1.2);
        a.y += 0.5;
        vfx.emit(PETAL, 16, a, {
          radius: 1.5,
          dir: c.addScaledVector(up, -0.25),
          cone: 0.45,
          speed: [0.7, 2.2],
          life: [1.3, 2.3],
          size: [0.05, 0.1],
          gravity: 0.5,
          drag: 0.4,
          color: "#b3121f",
          alt: "#ff6a2a",
        });
        break;
      }
      case "stir":
        // The construct stirs: a sigil under it, embers drawn into the core.
        vfx.rune(boss, 2.7, 2.6, theme.core, 0.7);
        vfx.glowPool(boss, 2.6, 0.8);
        vfx.attract(centre(boss, 1.4));
        vfx.emit(EMBER, 44, a, {
          ring: 3,
          up: 1.6,
          pull: 16,
          gravity: 0,
          life: [0.4, 0.8],
          speed: [0, 0.4],
        });
        break;
      case "align":
        // Both gauntlets snap into alignment.
        for (const side of [-1, 1]) {
          c.set(axis.z, 0, -axis.x);
          centre(boss, 1.05).addScaledVector(c, side * 0.62);
          vfx.emit(SPARK, 14, a, {
            dir: b.copy(c).multiplyScalar(side),
            cone: 0.7,
            speed: [2, 7],
            color: GOLD,
            alt: "#fff3c0",
          });
          vfx.flare(a, GOLD, 30);
        }
        fx.ring(centre(boss, 1.1), 2.2, 0.32, GOLD, PI / 2);
        sound("hit", 0.72, 0.8);
        g.jolt(0.25, 0, -1);
        break;
      case "roar":
        centre(boss, 1.3);
        vfx.sphere(a, 0.5, 3.2, 0.6, theme.core, 1);
        vfx.pillar(boss, 0.9, 6, 0.9, theme.core, 0, 0.5);
        vfx.fissure(boss, 4.2, 2.6);
        vfx.shock(a, 1.3);
        vfx.flare(a, theme.core, 90);
        vfx.emit(SPARK, 48, a, { speed: [5, 15] });
        fx.ring(boss, 8, 0.7, theme.core);
        fx.kick(boss, 1.8);
        disturb(boss, 7);
        g.flinch(1);
        g.pulse(1);
        g.jolt(0.8, 0, -1);
        break;
      case "glint":
        // The draw cut: a white line and sparks off the edge.
        vfx.flare(g.tip, "#ffffff", 70);
        vfx.cut(g.tip, g.bladeDir, 3.2, 0.09, 0.3, "#ffffff");
        vfx.emit(SPARK, 18, g.tip, {
          dir: g.bladeDir,
          cone: 0.5,
          speed: [3, 10],
          color: GOLD,
          alt: "#ffffff",
        });
        g.pulse(0.9);
        break;
      case "gather":
        // Phase two: the arena's light is dragged into the construct.
        vfx.rune(boss, 3.4, 1.5, BLOOD, -1.2);
        vfx.attract(centre(boss, 1.4));
        vfx.emit(EMBER, 70, a, {
          ring: 5,
          up: 2.4,
          pull: 22,
          swirl: 7,
          gravity: 0,
          life: [0.5, 0.95],
          speed: [0, 0.5],
          color: BLOOD,
          alt: AMBER,
        });
        vfx.emit(PETAL, 20, a, {
          ring: 4,
          up: 2,
          pull: 14,
          swirl: 9,
          gravity: 0,
          life: [0.6, 1],
          color: "#3a0818",
        });
        g.pulse(0.6);
        break;
      case "surge":
        vfx.pillar(boss, 1.1, 7, 0.8, BLOOD, 0, 0.6);
        vfx.emit(SPARK, 40, centre(boss, 0.4), {
          dir: up,
          cone: 0.6,
          speed: [5, 14],
          color: AMBER,
        });
        fx.kick(boss, 1.6);
        fx.ring(boss, 4, 0.4, BLOOD);
        sound("lunge", 0.7);
        break;
      case "shockwave": {
        // The dark-crimson radial blast that starts phase two.
        centre(boss, 1.6);
        vfx.sphere(a, 0.8, 9, 0.75, BLOOD, 1);
        vfx.sphere(a, 0.4, 5, 0.5, "#3a0410", 0);
        vfx.shock(a, 1.9, 0.8);
        vfx.flare(a, BLOOD, 170);
        vfx.fissure(boss, 9.5, 3.4, BLOOD);
        for (let i = 0; i < 6; i++)
          vfx.split(
            boss,
            b.set(sin(i * 1.05 + 0.4), 0, cos(i * 1.05 + 0.4)),
            10,
            2.2,
            2.6,
            i % 2 ? AMBER : BLOOD,
          );
        vfx.shatter(a, 22, AMBER, 9, 0.24);
        vfx.emit(SPARK, 110, a, {
          speed: [7, 24],
          life: [0.3, 0.9],
          color: BLOOD,
          alt: AMBER,
        });
        vfx.emit(INK, 40, a, { speed: [3, 11], color: "#3a0410" });
        vfx.emit(EMBER, 70, a, {
          radius: 4,
          life: [1.2, 2.8],
          speed: [0.5, 3],
          color: BLOOD,
          alt: AMBER,
        });
        fx.ring(boss, 22, 0.95, BLOOD);
        fx.ring(boss, 11, 1.1, BLOOD, 0, true);
        const at = boss.clone();
        vfx.after(0.09, () => fx.ring(at, 16, 0.8, AMBER));
        vfx.after(0.2, () => fx.ring(at, 26, 1.0, "#7a0a18"));
        fx.kick(boss, 2.2);
        disturb(boss, 30);
        g.pulse(1);
        g.jolt(1, 0, -1);
        sound("boom", 0.8);
        break;
      }
      case "runes":
        // The court's inlays catch: one bright pass before they settle to a pulse.
        a.set(0, 0, 0);
        vfx.rune(a, 9, 2.4, BLOOD, 0.35);
        vfx.glowPool(a, 12, 1.3, BLOOD);
        fx.ring(a, 13, 1.2, AMBER, 0, true);
        vfx.emit(EMBER, 60, a, {
          ring: 9,
          up: 0.4,
          gravity: -2.2,
          life: [1.2, 2.4],
          speed: [0.2, 1],
          color: BLOOD,
          alt: AMBER,
        });
        g.pulse(0.5);
        break;
      case "lock": {
        // Blade against gauntlet.
        contact();
        g.camera.getWorldDirection(b);
        c.crossVectors(b, up).normalize();
        vfx.cut(a, c, 3.6, 0.16, 0.34, "#fff1c4");
        vfx.cut(a, up, 2.6, 0.13, 0.34, "#fff1c4");
        vfx.cut(a, b.copy(c).add(up), 1.4, 0.07, 0.28, GOLD);
        vfx.cut(a, b.copy(c).sub(up), 1.4, 0.07, 0.28, theme.core);
        fx.ring(a, 2.6, 0.38, GOLD, PI / 2);
        vfx.flare(a, GOLD, 80);
        vfx.shock(a, 0.8, 0.4);
        g.pulse(0.9);
        g.jolt(0.55, 0, -1);
        break;
      }
      case "shove":
        contact();
        vfx.emit(SPARK, 46, a, {
          dir: axis,
          cone: 0.7,
          speed: [5, 16],
          color: GOLD,
          alt: theme.core,
        });
        fx.ring(a, 3.2, 0.36, theme.core, PI / 2);
        vfx.flare(a, theme.core, 50);
        g.flinch(0.7);
        g.jolt(0.4, 0, -1);
        break;
      case "execute": {
        // The finishing cut lands: execution damage and the knock-back blast.
        g.strike(EXECUTION);
        centre(boss, 1.25).addScaledVector(axis, 0.5);
        g.camera.getWorldDirection(b);
        c.crossVectors(b, up).normalize();
        vfx.cut(a, b.copy(up).addScaledVector(c, 0.25), 9, 0.5, 0.5, "#fff1c4");
        vfx.cut(
          a,
          b.copy(up).addScaledVector(c, 0.25),
          6,
          1.1,
          0.42,
          theme.core,
        );
        vfx.shatter(a, 18, GOLD, 8, 0.22);
        vfx.emit(SPARK, 96, a, {
          dir: axis,
          cone: 0.75,
          speed: [7, 24],
          life: [0.3, 0.85],
          color: GOLD,
          alt: theme.core,
        });
        vfx.emit(INK, 22, a, { dir: axis, cone: 0.8, speed: [3, 9] });
        vfx.shock(a, 1.6, 0.6);
        vfx.flare(a, GOLD, 150);
        b.copy(boss).addScaledVector(axis, 0.4);
        vfx.fissure(b, 5.5, 2.6);
        vfx.split(b, axis, 7, 2, 2.2, GOLD);
        fx.ring(boss, 11, 0.7, GOLD);
        fx.ring(boss, 6, 1.0, theme.core, 0, true);
        const at = boss.clone();
        vfx.after(0.08, () => fx.ring(at, 15, 0.75, theme.core));
        fx.kick(b, 2);
        disturb(boss, 18);
        g.pulse(1);
        g.jolt(1, 0.4, -1);
        break;
      }
      case "fracture":
        // Killing blow: the shell cracks open along the cut.
        centre(boss, 1.3);
        g.camera.getWorldDirection(b);
        c.crossVectors(b, up).normalize();
        for (let i = 0; i < 3; i++)
          vfx.cut(
            b.copy(a).addScaledVector(c, (i - 1) * 0.25),
            c
              .clone()
              .multiplyScalar(cos(i * 1.3 + 0.4))
              .addScaledVector(up, sin(i * 1.3 + 0.9)),
            2 + i * 0.4,
            0.09,
            0.4,
            i % 2 ? AMBER : "#fff1c4",
          );
        vfx.shatter(a, 22, AMBER, 5, 0.22);
        vfx.shock(a, 1.4, 0.9);
        vfx.flare(a, AMBER, 140);
        fx.ring(boss, 9, 1.1, AMBER);
        g.flinch(1);
        g.pulse(1);
        g.jolt(0.9, 0, -1);
        break;
      case "scatter":
        // The last of it goes up as light.
        centre(boss, 2.6);
        vfx.emit(EMBER, 110, a, {
          radius: 1.5,
          gravity: -3.4,
          drag: 0.5,
          life: [1.3, 2.8],
          speed: [0.6, 3.2],
          size: [0.03, 0.08],
          color: AMBER,
          alt: "#fff3c0",
        });
        vfx.shatter(a, 10, "#fff1c4", 3, 0.14);
        vfx.flare(a, "#fff1c4", 40);
        break;
    }
  }
  // Where blade and gauntlet meet during the clash.
  function contact() {
    return a.lerpVectors(g.hero, g.boss, 0.5).setY(1.2);
  }

  // ---- every frame -----------------------------------------------------------
  /** `real` is wall-clock seconds; `still` when the game is frozen in hitstop. */
  function update(real: number, still: boolean) {
    if (pending && !capturing()) {
      // Phase two waits out Liberation's cut-in; a kill takes the camera at once.
      if (pending === "victory" || !cut.locked) play(pending);
    }
    const scene = current(),
      t = cut.time;
    if (!scene && !won && !still) clock += real;
    if (prompt > 0) {
      prompt -= real;
      if (capturing() || g.life() <= 0) prompt = 0;
    }
    // The construct's performance: sample its track on the sequence's own clock.
    const performing = !!rig && !!scene;
    if (performing) {
      director.rig(rig, t - rigAt, puppet);
      rigOut = 0;
    } else if (rig && !rigOut) rig = "";
    puppet.weight = clamp(
      performing ? weight.to(1, 60, real) : weight.to(0, rigOut ? 9 : 60, real),
      0,
      1,
    );
    if (!performing) puppet.power = 0;
    const values = scene ? cut.values : null;
    if (values && "eclipse" in values)
      eclipse = Math.max(eclipse, values.eclipse);
    if (values && "dissolve" in values) puppet.dissolve = values.dissolve;
    // Core and cracks: the track's burn on top of what the phase gives.
    const fierce = phase === 2 || eclipse > 0.5;
    puppet.power = Math.max(
      0.15,
      glow.to(fierce ? 1.75 : 1, 6, real) + puppet.power * puppet.weight,
    );
    puppet.cracks = cracks.to(fierce ? 1 : 0, 2.5, real);
    if (still) return;
    if (scene === "phase2" && t > 1.42 && t < 2.5) {
      // Rin's slide: sparks and dust thrown forward off her heels.
      spray += real * 70;
      for (; spray >= 1; spray--) {
        c.set(axis.z, 0, -axis.x);
        a.copy(g.hero)
          .addScaledVector(axis, Math.random() < 0.5 ? 0.35 : -0.6)
          .addScaledVector(c, (Math.random() - 0.5) * 0.4);
        a.y = 0.05;
        vfx.emit(SPARK, 1, a, {
          dir: b.copy(axis).setY(0.45),
          cone: 0.5,
          speed: [3, 9],
          color: AMBER,
          alt: "#fff3c0",
        });
      }
      if (Math.random() < real * 14) fx.kick(g.hero, 0.35, axis);
    } else if (scene === "clash" && t < 0.5) {
      // Blades locked: a steady spill of golden-crimson sparks.
      spray += real * 90;
      contact();
      for (; spray >= 1; spray--)
        vfx.emit(SPARK, 1, a, {
          dir: b.set(axis.z, 0.9, -axis.x).multiplyScalar(spray % 2 ? 1 : -1),
          cone: 0.9,
          speed: [3, 11],
          life: [0.25, 0.6],
          alt: spray % 3 < 1 ? theme.core : spray % 3 < 2 ? GOLD : "#fff3c0",
        });
    } else if (
      scene === "victory" &&
      puppet.dissolve > 0.02 &&
      puppet.dissolve < 0.98
    ) {
      // Frequency particles lifting off the dissolving shell.
      spray += real * 150;
      centre(g.boss, 1 + puppet.dissolve * 1.6 + puppet.position.y);
      a.addScaledVector(axis, -puppet.position.z);
      for (; spray >= 1; spray--)
        vfx.emit(EMBER, 1, a, {
          radius: 0.95,
          gravity: -3.2,
          drag: 0.6,
          life: [1, 2.3],
          speed: [0.2, 1.5],
          size: [0.025, 0.07],
          alt: spray % 4 < 1 ? theme.core : spray % 4 < 3 ? AMBER : "#fff3c0",
        });
    } else spray = 0;
  }
  /** Lay every overlay out once behind the loading screen (see main.ts). */
  function warm(on: boolean) {
    for (const id in overlays) overlays[id].classList.toggle("warm", on);
  }
  return {
    play,
    skip,
    reset,
    update,
    damaged,
    broke,
    finisher,
    warm,
    capturing,
    current,
    get phase() {
      return phase;
    },
    /** Phase-two atmosphere, 0..1. */
    get eclipse() {
      return eclipse;
    },
    /** How fast the construct's attack pattern runs. */
    get tempo() {
      return phase === 2 ? TEMPO : 1;
    },
    /** Rin is frozen on the first frame of her clip. */
    get hold() {
      return hold;
    },
    get won() {
      return won;
    },
    /** The construct is being performed by a control-rig track. */
    get performing() {
      return puppet.weight > 0.5;
    },
    /** Seconds left to answer the finisher prompt. */
    get prompt() {
      return prompt;
    },
  };
}
