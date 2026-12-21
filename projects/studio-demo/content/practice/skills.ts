// The fight's inputs and the party's Echo, out of src/main.ts start(). Every press goes to Qingxiao (projects/studio-demo/content/practice/team.ts),
// but Q: the Echo, a violet spectre of the construct that arcs over the target and slams down (summon(), each frame).
// A parry or perfect dodge read off the construct's warning is judged here, before the press reaches her.
import * as T from "three";
import type { FightState } from "../../../../packages/runtime/fightstate";
import { type impactKit } from "../../../../packages/vfx/impact";
import { type team } from "./team";
import { type Action, type Result, BUFFER, cooldowns } from "../../../../packages/runtime/fightstate";
import { type combat } from "./combat";
import { type actors } from "./actors";
import { type havoc, SPARK, EMBER, INK } from "../vfx/havoc";
import { type effects } from "../../../../packages/vfx/fx";
import { disturb } from "../../../../packages/renderer/grove";
import { theme } from "../../../../packages/renderer/theme";
import { notice } from "../../../../packages/core/dom";
import { dilate, playSlot, sound } from "../../../../packages/audio/sound";

/** The spectre's edge as it is summoned, and the mist and slam of its arc. */
const EDGE = "#a62053",
  VIOLET = "#7a3cff";
const { sin, cos, exp, PI } = Math;

/** What these functions use from the fight (fight/runtime.ts), handed over once. */
export type SkillsCtx = {
  S: FightState;
  warning: () => boolean;
  distance: () => number;
  fx: ReturnType<typeof effects>;
  hero: Awaited<ReturnType<typeof actors>>["hero"];
  pos: T.Vector3;
  target: T.Vector3;
  phantom: Awaited<ReturnType<typeof actors>>["phantom"];
  spectre: Awaited<ReturnType<typeof actors>>["spectre"];
  /** The camera's right and forward on the ground, and the frame's move input. */
  right: T.Vector3;
  forward: T.Vector3;
  move: T.Vector3;
  /** Scratch vectors of the fight. */
  a: T.Vector3;
  b: T.Vector3;
  tmp: T.Vector3;
  vfx: ReturnType<typeof havoc>;
  kit: Awaited<ReturnType<typeof impactKit>>;
  nextAttack: () => void;
  party: ReturnType<typeof team>;
  parried: ReturnType<typeof combat>["parried"];
  hit: ReturnType<typeof combat>["hit"];
  jolt: (weight: number, sx?: number, sy?: number) => void;
};

export function skills(ctx: SkillsCtx) {
  const { S, warning, distance, fx, hero, pos, target, phantom, spectre, right, forward, move, a, b, tmp, vfx, kit, nextAttack, party, parried, hit, jolt } = ctx;

  /** Q: the Echo is a party action and does not interrupt her move. */
  function echo(): Result {
    if (S.cd.Q) return S.cd.Q <= BUFFER ? "busy" : "no";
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
    S.cd.Q = cooldowns.Q;
    return "ok";
  }

  // Input buffer: a press that lands while the current move is still committed
  // is held for BUFFER seconds and fires on the first frame it becomes legal.
  function attempt(act: Action, fromBuffer = false): Result {
    if (act === "Q") return echo();
    if (act === "attack" && !fromBuffer && warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) {
      parried();
      party.parry();
      return "ok";
    }
    const perfect = act === "Shift" && warning() && S.attackTime > 2.78 && distance() < 7;
    const result = party.input(act, S.counter > 0, move, perfect, S.locked);
    if (result === "ok") {
      if (perfect) {
        S.counter = 1.6;
        S.slow = 0.66;
        S.slowAge = 0;
        nextAttack();
        playSlot("sfx_perfect_dodge_slowmo", 1, 0.98);
        dilate(0.52);
        notice("Perfect dodge");
        kit.dome(pos, 5, 0.64);
      }
      if (act === "attack") S.counter = 0;
      if (act === "R") {
        S.stop = 0.092;
        S.flashKind = 0;
        S.pulse = 0.55;
      }
    }
    return result;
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
