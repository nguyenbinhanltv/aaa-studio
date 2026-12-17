import * as T from "three";
import type { FightState } from "./fightstate";
import { type impactKit } from "./impact";
import { type team } from "./team";
import { type Action, type Result, BUFFER } from "./fightstate";
import { combo, eclipseCombo, contactPhase, takeFor, pull, mode as rinMode } from "./rin04/motion";
import { ECLIPSE, DIAL } from "./rin04/kit";
const VIOLET = "#a62053";
import { type combat } from "./combat";
import { type actors, clipInfo, dodges, reach, type Pose } from "./actors";
import { type havoc, EMBER, INK } from "./havoc";
import { type effects } from "./fx";
import { theme } from "./theme";
import { cooldowns, notice, type Key } from "./ui";
import { dilate, playSlot, sound } from "./sound";
import { type bossCutsceneDirector } from "./boss";
import { type foxBoss } from "./foxboss";

/** What these functions use from main.ts start(), handed over once. */
export type SkillsCtx = {
  S: FightState;
  warning: () => boolean;
  distance: () => number;
  fox: Awaited<ReturnType<typeof foxBoss>> | null;
  aim: () => void;
  begin: (name: Pose, scale?: number) => void;
  close: (name: Pose, stop: number, most: number) => number;
  fx: ReturnType<typeof effects>;
  pos: T.Vector3;
  facing: T.Vector3;
  boss: ReturnType<typeof bossCutsceneDirector>;
  phantom: Awaited<ReturnType<typeof actors>>["phantom"];
  right: T.Vector3;
  spectre: Awaited<ReturnType<typeof actors>>["spectre"];
  a: T.Vector3;
  vfx: ReturnType<typeof havoc>;
  kit: Awaited<ReturnType<typeof impactKit>>;
  b: T.Vector3;
  forward: T.Vector3;
  dash: T.Vector3;
  move: T.Vector3;
  nextAttack: () => void;
  imprint: Awaited<ReturnType<typeof actors>>["imprint"];
  party: ReturnType<typeof team>;
  squad: ReturnType<typeof team>["s"];
  parried: ReturnType<typeof combat>["parried"];
};

export function skills(ctx: SkillsCtx) {
  const {
    S,
    warning,
    distance,
    fox,
    aim,
    begin,
    close,
    fx,
    pos,
    facing,
    boss,
    phantom,
    right,
    spectre,
    a,
    vfx,
    kit,
    b,
    forward,
    dash,
    move,
    nextAttack,
    imprint,
    party,
    squad,
    parried,
  } = ctx;

  function melee(buffered = false): Result {
    if (S.paused) return "no";
    // Parry stays a literal timing test: only a live press (never a buffered one) counts.
    if (
      !buffered &&
      ((warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) || !!fox?.window()) &&
      S.state !== "Ultimate_Liberation" &&
      S.state !== "Hit_React"
    ) {
      aim();
      begin("Parry_Deflect");
      const before = S.charge;
      parried();
      // Rin04 kit: Khóa Nguyệt gives 15 Thực and the next press goes straight into A4.
      S.charge = Math.min(100, before + 15);
      S.counter = 0;
      S.riposte = false;
      S.combo = 3;
      S.chain = S.duration + 0.68;
      return "ok";
    }
    // Rin04 kit: a click in the air is Nhật Lạc.
    if (S.state === "Jump" && S.elapsed > 0.08) {
      aim();
      begin("Jump_Attack");
      S.chain = 0;
      return "ok";
    }
    // Rin 001: a buffered press fires on the first tick after the gate, by then already part of a tick past it.
    // The next swing starts that far in, so the blade does not stall for a tick at the link (51 -> 1 -> 19 m/s).
    let carry = 0;
    if (S.duration) {
      const cancel = clipInfo[S.state].cancel,
        lunge = dodges.has(S.state) && S.counter > 0 && S.elapsed > 0.025,
        recovering = cancel !== undefined && S.elapsed / S.duration >= cancel; // rin C2
      if (!lunge && !recovering) return "busy";
      if (buffered && recovering) carry = T.MathUtils.clamp(S.elapsed - cancel! * S.duration, 0, 1 / 30);
    } else if (buffered) carry = T.MathUtils.clamp(S.spill, 0, 1 / 30);
    aim();
    S.empowered = S.counter > 0;
    if (S.empowered) {
      // Dodge Counter: a low piercing lunge straight through the gap.
      notice(S.riposte ? "Riposte" : "Dodge counter");
      S.counter = S.combo = 0;
      begin("Dodge_Counter", close("Dodge_Counter", 1.7, 1.9));
      S.chain = S.duration + 0.68;
      fx.kick(pos, 0.9, facing);
      S.pulse = Math.max(S.pulse, 0.45);
      sound("lunge");
      return "ok";
    }
    if (!S.chain) S.combo = 0;
    // Toàn Thực swaps the basic chain for B1–B4.
    const chain = S.eclipse > 0 ? eclipseCombo : combo;
    const name = chain[S.combo % chain.length];
    // Rin04 (milestone 2): a target out of reach gets no pull-in; the swing whiffs in place.
    const cap = pull[takeFor(name)];
    begin(name, cap !== undefined && distance() - 1.55 > cap * 2.6 ? 0 : close(name, 1.55, 2.6));
    S.elapsed = carry;
    S.combo = (S.combo + 1) % chain.length;
    S.chain = S.duration + 0.68;
    return "ok";
  }

  // Skills cancel a move once its last hit is out (or after a short commitment).
  function committed() {
    if (!S.duration) return false;
    return S.elapsed / S.duration < Math.min(1, contactPhase(S.state) + 0.02);
  }
  function ability(k: Key): Result {
    if (S.paused) return "no";
    // The finisher prompt takes F or E, whatever they would otherwise do.
    if ((k === "F" || k === "E") && boss.finisher()) return "ok";
    if (S.state === "Ultimate_Liberation") return "busy";
    // Vặn Giờ: E while Nhật Quỹ's dial still runs fires the rest within 0.5 s, 15% stronger.
    if (k === "E" && S.dial && S.dial.mul === 1) {
      S.dial.every = DIAL.twist / S.dial.left;
      S.dial.t = Math.min(S.dial.t, S.dial.every);
      S.dial.mul = DIAL.boost;
      playSlot("sfx_eclipse_rush", 1.25, 0.6);
      notice("Vặn Giờ");
      return "ok";
    }
    if (S.cd[k]) return S.cd[k] <= BUFFER ? "busy" : "no";
    if (k === "Q") {
      // Echo is a party action and does not interrupt the native take.
      phantom.visible = true;
      S.echoTime = 0.94;
      phantom.position.copy(pos).addScaledVector(right, 1.12);
      spectre.tint.value.set(theme.core);
      spectre.edge.value.set(VIOLET);
      sound("warn");
      a.copy(phantom.position);
      vfx.rune(a, 1.35, 1, VIOLET, -0.9);
      kit.vortex(a, 1.32, 4.3, 0.71, VIOLET);
      a.y = 1.3;
      vfx.rune(a, 1, 1.05, theme.edge, 1.6, b.copy(forward));
      vfx.emit(EMBER, 26, a, { radius: 0.7, color: VIOLET, alt: theme.edge });
      vfx.emit(INK, 10, a, { speed: [1, 3], color: VIOLET });
      vfx.flare(a, VIOLET, 30);
    } else if (k === "Shift") {
      if (S.state === "Skill_Forte" && S.elapsed / S.duration < contactPhase(S.state)) return "busy";
      const perfect = (warning() && S.attackTime > 2.78 && distance() < 7) || !!fox?.window();
      // Locked on she keeps her guard toward the construct and slips along the
      // input (a backstep without one); otherwise she turns and dashes.
      let kind: Pose = "Dodge_Forward";
      if (S.forced || (S.locked && S.life > 0)) {
        aim();
        // Her left, with +z forward and +y up.
        a.set(facing.z, 0, -facing.x);
        if (S.forced) {
          kind = S.forced;
          dash
            .copy(kind === "Dodge_Left" || kind === "Dodge_Right" ? a : facing)
            .multiplyScalar(kind === "Dodge_Back" || kind === "Dodge_Right" ? -1 : 1);
          S.forced = null;
        } else if (move.lengthSq()) {
          dash.copy(move);
          const along = dash.dot(facing),
            across = dash.dot(a);
          kind =
            Math.abs(along) >= Math.abs(across)
              ? along >= 0
                ? "Dodge_Forward"
                : "Dodge_Back"
              : across > 0
                ? "Dodge_Left"
                : "Dodge_Right";
        } else {
          dash.copy(facing).negate();
          kind = "Dodge_Back";
        }
      } else {
        facing.copy(move.lengthSq() ? move : forward);
        S.heading = Math.atan2(facing.x, facing.z);
        dash.copy(facing);
      }
      begin(kind);
      kit.shock(pos, 2.3, 0.35, perfect ? VIOLET : theme.core);
      kit.wake(pos, dash, perfect ? VIOLET : theme.core);
      if (perfect) {
        S.slow = 0.66;
        S.slowAge = 0;
        S.counter = 1.6;
        S.riposte = false;
        S.charge = Math.min(100, S.charge + 35);
        S.invincible = 0.93;
        playSlot("sfx_perfect_dodge_slowmo", 1, 0.98);
        dilate(0.62);
        notice("Perfect dodge");
        nextAttack();
        // Time-dilation ripple, then a crystal hologram of the dodge pose itself.
        a.copy(pos).y = 1;
        vfx.sphere(a, 0.6, 7.5, 0.8, VIOLET, 0);
        kit.dome(pos, 7.5, 0.86, VIOLET);
        vfx.shock(a, 0.7);
        vfx.emit(EMBER, 22, a, { radius: 0.8, color: VIOLET, alt: "#9ad8ff" });
        vfx.after(0.05, () => imprint(1, 1.05, VIOLET));
        S.pulse = Math.max(S.pulse, 0.8);
      } else {
        S.invincible = 0.26;
        playSlot("sfx_dodge_whoosh", 1.06, 0.88);
        vfx.after(0.03, () => imprint(0, 0.3));
      }
      fx.kick(pos, perfect ? 0.8 : 0.5, dash);
    } else {
      if (committed()) return "busy";
      aim();
      if (k === "E") {
        if (S.eclipse > 0) {
          begin("Eclipse_Skill");
          S.dial = { left: DIAL.columns, t: DIAL.start + DIAL.every, every: DIAL.every, mul: 1 };
        }
        else
          begin(
            "Skill_Resonance",
            Math.min(1.25, Math.max(0, distance() - 1.6) / reach("Skill_Resonance")),
          );
      }
      if (k === "F") {
        // Rin04: Thực full opens Toàn Thực; otherwise F pulls the clusters back (Hồi Thực).
        if (S.eclipse > 0) return "no";
        if (S.charge >= 100) {
          S.charge = 0;
          S.marks = 0;
          begin("Eclipse_Open");
          S.eclipse = ECLIPSE.seconds;
          rinMode.eclipse = true;
          playSlot("sfx_eclipse_drop", 1, 1);
          notice("Toàn Thực");
        } else if (S.marks > 0) {
          begin("Recall");
          S.recall = { n: S.marks, done: 0, finished: false };
          S.marks = 0;
          playSlot("sfx_eclipse_rush", 1.2, 0.6);
        } else {
          notice("No clusters to recall");
          return "no";
        }
      }
      if (k === "R") {
        // The long Huyết Nhật plays once a fight; later casts use the short take.
        begin(S.ults++ === 0 ? "Ultimate_Liberation" : "Ultimate_Short");
        S.invincible = S.duration;
        S.pulse = 0.45;
        sound("rise");
      }
    }
    S.cd[k] = cooldowns[k];
    return "ok";
  }

  // Input buffer: a press that lands while the current move is still committed
  // is held for BUFFER seconds and fires on the first frame it becomes legal.
  function attempt(a: Action, fromBuffer = false): Result {
    if (squad.active === 1 && a !== "Q") {
      if ((a === "F" || a === "E") && boss.finisher()) return "ok";
      if (
        a === "attack" &&
        !fromBuffer &&
        warning() &&
        S.parry &&
        S.attackTime >= 2.75 &&
        distance() < 7
      ) {
        parried();
        party.parry();
        return "ok";
      }
      const perfect = a === "Shift" && warning() && S.attackTime > 2.78 && distance() < 7;
      const result = party.input(a, S.counter > 0, move, perfect, S.locked);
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
        if (a === "attack") S.counter = 0;
        if (a === "R") {
          S.stop = 0.092;
          S.flashKind = 0;
          S.pulse = 0.55;
        }
      }
      return result;
    }
    return a === "attack" ? melee(fromBuffer) : ability(a);
  }

  return { ability, melee, attempt, committed };
}
