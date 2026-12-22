// The fight's inputs and the Echo, out of src/main.ts start(). Every press is an action of the fighter on stage, by its
// name in the fighter's action map (FighterData.actions), and goes to its module (the stand-in,
// projects/studio-demo/content/practice/stand-in.ts, refuses them all: it has no moves), except an action the map gives
// to the fight itself (FighterAction.fight): "echo", the stand-in's Q, is the Echo, a violet spectre of the construct
// that arcs over the target and slams down (summon(), each frame). The parry and the perfect dodge read off
// the construct's warning went with Qingxiao: they were her moves.
import * as T from "three";
import type { FightState } from "../../runtime/combat/fightstate";
import { type impactKit } from "../../runtime/effects/impact";
import type { PracticeFighter, PressResult } from "../../../../packages/project-api/practice";
import { BUFFER } from "../../runtime/combat/fightstate";
import { type combat } from "./combat";
import { type actors } from "./actors";
import { type havoc, SPARK, EMBER, INK } from "../vfx/havoc";
import { type effects } from "../../runtime/effects/fx";
import { disturb } from "../../runtime/world/grove";
import { theme } from "../../runtime/effects/theme";
import { sound } from "../../runtime/audio/sound";

/** The spectre's edge as it is summoned, and the mist and slam of its arc. */
const EDGE = "#a62053",
  VIOLET = "#7a3cff";
/** Seconds between two Echoes. */
const ECHO_COOLDOWN = 9;
const { sin, cos, exp, PI } = Math;

/** What these functions use from the fight (fight/runtime.ts), handed over once. */
export type SkillsCtx = {
  S: FightState;
  fx: ReturnType<typeof effects>;
  hero: Awaited<ReturnType<typeof actors>>["hero"];
  pos: T.Vector3;
  target: T.Vector3;
  phantom: Awaited<ReturnType<typeof actors>>["phantom"];
  spectre: Awaited<ReturnType<typeof actors>>["spectre"];
  /** The camera's right and forward on the ground. */
  right: T.Vector3;
  forward: T.Vector3;
  /** Scratch vectors of the fight. */
  a: T.Vector3;
  b: T.Vector3;
  tmp: T.Vector3;
  vfx: ReturnType<typeof havoc>;
  kit: Awaited<ReturnType<typeof impactKit>>;
  /** The fighter on stage. */
  fighter(): PracticeFighter<FightState>;
  hit: ReturnType<typeof combat>["hit"];
  jolt: (weight: number, sx?: number, sy?: number) => void;
};

export function skills(ctx: SkillsCtx) {
  const { S, fx, hero, pos, target, phantom, spectre, right, forward, a, b, tmp, vfx, kit, fighter, hit, jolt } = ctx;

  /** The Echo is the construct's own spectre, beside the fighter: it interrupts no move. */
  function echo(): PressResult {
    if (S.cd.echo) return S.cd.echo <= BUFFER ? "busy" : "no";
    phantom.visible = true;
    S.echoTime = 0.94;
    phantom.position.copy(pos).addScaledVector(right, 1.12);
    spectre.tint.value.set(theme.core);
    spectre.edge.value.set(EDGE);
    sound("warn");
    a.copy(phantom.position);
    vfx.rune(a, 1.35, 1, EDGE, -0.9);
    kit.vortex(a, 1.32, 4.3, 0.71, EDGE);
    a.y = 1.3;
    vfx.rune(a, 1, 1.05, theme.edge, 1.6, b.copy(forward));
    vfx.emit(EMBER, 26, a, { radius: 0.7, color: EDGE, alt: theme.edge });
    vfx.emit(INK, 10, a, { speed: [1, 3], color: EDGE });
    vfx.flare(a, EDGE, 30);
    S.cd.echo = ECHO_COOLDOWN;
    return "ok";
  }

  /** What the fight does itself, by the name an action map calls it (FighterAction.fight). */
  const abilities: Readonly<Record<string, () => PressResult>> = { echo };
  // Input buffer: a press that lands while the current move is still committed
  // is held for BUFFER seconds and fires on the first frame it becomes legal.
  function attempt(action: string): PressResult {
    const f = fighter(),
      row = f.data.actions[action];
    if (!row) return "no";
    return row.fight ? (abilities[row.fight]?.() ?? "no") : (f.press(action) ?? "ok");
  }

  /** The Echo's arc over the target and its slam, on the world's clock. */
  function summon(dt: number) {
    if (S.echoTime <= 0) return;
    const old = S.echoTime;
    S.echoTime -= dt;
    const t = 1 - S.echoTime / 0.94;
    phantom.position.lerp(tmp.copy(target).addScaledVector(right, 1.2), 1 - exp(-dt * 7));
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
    const contact = 0.94 - 0.54;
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
      for (let i = 0; i < 3; i++) vfx.split(tmp, a.set(sin(base + i * 2.1), 0, cos(base + i * 2.1)), 5.5, 1.5, 1.9, VIOLET);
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
      if (tmp.distanceTo(target) < 5) hit(3560, 32, "heavy", true, 0, 0.07);
      else jolt(0.3, 0, -1);
    }
    if (S.echoTime <= 0) {
      phantom.visible = false;
      spectre.fade.value = 0;
    }
  }

  return { echo, attempt, summon };
}
