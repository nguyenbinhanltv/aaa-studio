// ability, melee, attempt, committed: moved out of src/main.ts start() on 2026-12-16 (cleanup stage 7) with
// work/cleanup/split-group.mjs. The code is as it was in main.ts, except that the fight's shared state
// is read and written through `S` (FightState, src/fightstate.ts). Everything else comes in once,
// through the context.
import * as T from "three";
import type { FightState } from "./fightstate";
import { type impactKit } from "./impact";
import { type team } from "./team";
import { type kaede } from "./kaede";
import { type dualForm } from "./dualform";
import { type Action, type Result, BUFFER } from "./fightstate";
import { lastHit, leave } from "./cliptiming";
import { type rinClassic, VIOLET } from "./rinclassic";
import { type combat } from "./combat";
import { type actors, clipInfo, timing, dodges, reach, type Pose } from "./actors";
import { type havoc, EMBER, INK } from "./havoc";
import { type effects } from "./fx";
import { theme } from "./theme";
import { cooldowns, notice, type Key } from "./ui";
import { dilate, playSlot, sound } from "./sound";
import { type cutsceneDirector } from "./cutscene";
import { LIBERATION } from "./cinematics";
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
  strike: ReturnType<typeof rinClassic>["strike"];
  close: (name: Pose, stop: number, most: number) => number;
  fx: ReturnType<typeof effects>;
  pos: T.Vector3;
  facing: T.Vector3;
  form: ReturnType<typeof dualForm>;
  boss: ReturnType<typeof bossCutsceneDirector>;
  command: Awaited<ReturnType<typeof actors>>["command"];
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
  director: ReturnType<typeof cutsceneDirector>;
  target: T.Vector3;
  gameView: { eye: T.Vector3; look: T.Vector3; fov: number; };
  height: Awaited<ReturnType<typeof actors>>["height"];
  squad: ReturnType<typeof team>["s"];
  kaedeRig: Awaited<ReturnType<typeof kaede>>;
  parried: ReturnType<typeof combat>["parried"];
};

export function skills(ctx: SkillsCtx) {
  const { S, warning, distance, fox, aim, begin, strike, close, fx, pos, facing, form, boss, command, phantom, right, spectre, a, vfx, kit, b, forward, dash, move, nextAttack, imprint, party, director, target, gameView, height, squad, kaedeRig, parried } = ctx;

  function melee(buffered = false): Result {
    if (S.paused) return "no";
    // Parry stays a literal timing test: only a live press (never a buffered one) counts.
    if (
      !buffered &&
      ((warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) ||
        !!fox?.window()) &&
      S.state !== "Ultimate_Liberation" &&
      S.state !== "Hit_React"
    ) {
      aim();
      begin("Parry_Deflect");
      strike();
      return "ok";
    }
    if (S.duration) {
      const cancel = clipInfo[S.state].cancel,
        lunge = dodges.has(S.state) && S.counter > 0 && S.elapsed > 0.025,
        recovering = cancel !== undefined && S.elapsed / S.duration >= leave(S.state); // rin C2
      if (!lunge && !recovering) return "busy";
    }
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
    const name = form.chainClip(S.combo + 1); // rin B1
    begin(name, close(name, 1.55, 2.6));
    S.combo = (S.combo + 1) % 4;
    S.chain = S.duration + 0.68;
    return "ok";
  }

  // Skills cancel a move once its last hit is out (or after a short commitment).
  function committed() {
    if (!S.duration) return false;
    // rin A2: the put-away flourishes give way to anything from their first frame.
    if (S.state === "Katana_Flourish" || S.state === "Sov_Flourish") return false;
    const gate =
      S.state === "Skill_Forte"
        ? (clipInfo[S.state].cancel ?? 1)
        : lastHit[S.state] !== undefined
          ? lastHit[S.state]! + 0.02
          : 0.23;
    return S.elapsed / S.duration < gate;
  }

  function ability(k: Key): Result {
    if (S.paused) return "no";
    // The finisher prompt takes F or E, whatever they would otherwise do.
    if ((k === "F" || k === "E") && boss.finisher()) return "ok";
    if (S.state === "Ultimate_Liberation") return "busy";
    if (S.cd[k]) return S.cd[k] <= BUFFER ? "busy" : "no";
    if (k === "Q") {
      // Echo: a one-handed command layered over the current move.
      command();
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
      if (S.state === "Skill_Forte" && S.elapsed / S.duration < 0.57) return "busy";
      const perfect =
        (warning() && S.attackTime > 2.78 && distance() < 7) || !!fox?.window();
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
            .multiplyScalar(
              kind === "Dodge_Back" || kind === "Dodge_Right" ? -1 : 1,
            );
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
      if (k === "F" && S.charge < 100) {
        notice("Charge Forte");
        return "no";
      }
      aim();
      if (k === "E") {
        // Iai dash: through the target when it is in reach, else a plain rush.
        const d = distance(),
          through = d < 9.5;
        begin("Skill_Resonance", through ? (d + 2.2) / 6 : 1.2);
        S.phasing = through;
        S.shades = 0;
        S.combo = 2;
        S.chain = 1.4;
      }
      if (k === "F") {
        S.charge = 0;
        party.manifest()
        begin("Skill_Forte", close("Skill_Forte", 1.4, 1.8));
        playSlot("sfx_rin_manifest_transform", 1, 1.0);
      }
      if (k === "R") {
        begin("Ultimate_Liberation");
        S.riser?.stop();
        S.riser = sound("rise");
        S.invincible = 3.1;
        S.pulse = 0.52;
        S.pullAcc = 0;
        // Mirror the cut-in so its wide shots orbit on the arena-centre side.
        director.play(LIBERATION, pos, target, gameView, {
          mirror: facing.x * pos.z - facing.z * pos.x > 0,
          lift: height,
        });
      }
    }
    S.cd[k] = cooldowns[k];
    return "ok";
  }

  // Input buffer: a press that lands while the current move is still committed
  // is held for BUFFER seconds and fires on the first frame it becomes legal.
  function attempt(a: Action, fromBuffer = false): Result {
    if(squad.active===2&&a!=='Q'){
      if((a==='F'||a==='E')&&boss.finisher())return 'ok'
      return kaedeRig.input(a,move,S.locked)
    }
    if(squad.active===1&&a!=='Q'){
      if((a==='F'||a==='E')&&boss.finisher())return 'ok'
      if(a==='attack'&&!fromBuffer&&warning()&&S.parry&&S.attackTime>=2.75&&distance()<7){parried();party.parry();return 'ok'}
      const perfect=a==='Shift'&&warning()&&S.attackTime>2.78&&distance()<7
      const result=party.input(a,S.counter>0,move,perfect,S.locked)
      if(result==='ok'){
        if(perfect){S.counter=1.6;S.slow=.66;S.slowAge=0;nextAttack();playSlot('sfx_perfect_dodge_slowmo',1,.98);dilate(.52);notice('Perfect dodge');kit.dome(pos,5,.64)}
        if(a==='attack')S.counter=0
        if(a==='R'){S.stop=.092;S.flashKind=0;S.pulse=.55}
      }
      return result
    }
    // The finisher prompt takes F or E before any moveset does.
    const own = boss.prompt > 0 ? null : form.input(a);
    if (own) return own;
    const result = a === "attack" ? melee(fromBuffer) : ability(a);
    if (result === "ok") form.did(a);
    return result;
  }

  return { ability, melee, attempt, committed };
}
