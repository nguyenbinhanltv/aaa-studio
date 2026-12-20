// Studio v2 G8: the fight's scripted side, out of src/main.ts with the code unchanged: the host the boss's four
// sequences (src/boss.ts: the Studio items s:intro, s:phase2, s:clash, s:victory) play the fight through, the call
// that starts one, and preview(), which the Studio and ?qa use to start a move or a stance by name.
import * as T from "three";
import { travel, type Pose } from "../../../../actors";
import type { actors } from "../../../../actors";
import { bossCutsceneDirector, type SceneName } from "../../../../boss";
import type { cameraRig } from "../../../../core/camera-rig";
import { notice } from "../../../../core/dom";
import type { cutsceneDirector, View } from "../../../../cutscene";
import type { effects } from "../../../../fx";
import type { FightState, Key } from "../../../../fightstate";
import { SPARK, INK, type havoc } from "../../../../havoc";
import { combo } from "../../../../rin04/motion";
import type { team } from "../../../../team";
import { theme } from "../../../../theme";
import { In, Mv } from "./flags";

const V = T.Vector3,
  { sin, cos } = Math;
type Cast = Awaited<ReturnType<typeof actors>>;
type Hit = (power: number, shred: number, type?: string, heavy?: boolean, swing?: number, hold?: number, loud?: boolean) => void;

/** The host of the boss's sequences (src/boss.ts `Game`): what they read of the fight and the calls they make into it. */
export function bossHost(c: {
  S: FightState;
  camera: T.Camera;
  director: ReturnType<typeof cutsceneDirector>;
  gameView: View;
  hero: Cast["hero"];
  pos: T.Vector3;
  target: T.Vector3;
  facing: T.Vector3;
  tipNow: T.Vector3;
  bladeDir: T.Vector3;
  chestAt: T.Vector3;
  puppet: Cast["puppet"];
  slump: Cast["slump"];
  phantom: Cast["phantom"];
  vfx: ReturnType<typeof havoc>;
  fx: ReturnType<typeof effects>;
  telegraph: T.Object3D;
  warnLight: T.PointLight;
  jolt: ReturnType<typeof cameraRig>["jolt"];
  stopFor: (name: string) => number;
  reset(): void;
  aim(): void;
  begin(name: Pose, scale?: number): void;
  hit: Hit;
}) {
  const { S, camera, director, gameView, hero, pos, target, facing, tipNow, bladeDir, chestAt, puppet, slump, phantom, vfx, fx, telegraph, warnLight, jolt, stopFor, reset, aim, begin, hit } = c;
  return bossCutsceneDirector(
    {
      camera,
      director,
      view: gameView,
      hero: pos,
      boss: target,
      puppet,
      slump,
      vfx,
      fx,
      tip: tipNow,
      bladeDir,
      chest: chestAt,
      reset,
      clip(name, yaw) {
        if (yaw === undefined) aim();
        else {
          S.heading = yaw;
          facing.set(sin(yaw), 0, cos(yaw));
        }
        begin(name as Pose);
        hero.rotation.y = S.heading + Mv.spin;
        S.buffered = null;
      },
      stance() {
        aim();
        hero.rotation.y = S.heading;
        Mv.spin = 0;
        S.duration = S.combo = S.chain = S.echoTime = S.slow = 0;
        S.state = "Idle_Graceful";
        In.held = false;
        S.buffered = null;
        phantom.visible = false;
      },
      finishClip() {
        if (!S.duration) return;
        pos.addScaledVector(
          facing,
          (travel(S.state, 1) - travel(S.state, S.elapsed / S.duration)) * Mv.moveScale,
        );
        if (S.state === "Victory_Sheathe") S.elapsed = S.duration;
        else {
          S.duration = 0;
          S.state = "Idle_Graceful";
        }
      },
      impact(frames, crimson) {
        S.flash = frames;
        S.flashKind = crimson ? 1 : 0;
      },
      jolt,
      pulse: (v) => (S.pulse = Math.max(S.pulse, v)),
      flinch: (v) => (S.flinch = Math.max(S.flinch, v)),
      strike(power) {
        S.scripted = true;
        hit(power, 0, "heavy", true, 0, stopFor("Clash_Finisher"));
        S.scripted = false;
      },
      defeat: () => (S.life = 0),
      calm() {
        S.attackTime = 0;
        telegraph.visible = false;
        warnLight.intensity = 0;
      },
      stagger(seconds) {
        S.broken = Math.max(S.broken, seconds);
        S.vib = S.attackTime = 0;
      },
      recover() {
        S.broken = 0;
        S.vib = 100;
      },
      notice,
    },
  );
}

/** cutscene(name) plays one of the boss's sequences; preview(kind) starts a move or a stance by name. */
export function previews(c: {
  S: FightState;
  /** Rin is on stage: read each time (Studio v2 G9c: she may load in the page later). */
  readonly withRin: boolean;
  boss: ReturnType<typeof bossCutsceneDirector>;
  party: ReturnType<typeof team>;
  busy(): boolean;
  aim(): void;
  begin(name: Pose, scale?: number): void;
  close(name: Pose, stop: number, most: number): number;
  ability(k: Key): unknown;
}) {
  const { S, boss, party, busy, aim, begin, close, ability } = c;
  const squad = party.s;
  function cutscene(name: SceneName) {
    if (c.withRin) boss.play(name); // the sequences are Rin's: without her the fight has none
  }
  function preview(kind: string) {
    if (busy() || boss.won) return;
    In.autoChain = 0;
    if (squad.active === 1) {
      const qMap: Record<string, Parameters<typeof party.previewClip>[0]> = {
        idle: "Idle_Graceful",
        combo1: "Stringblade_1",
        combo2: "Stringblade_2",
        combo3: "Stringblade_3",
        combo4: "Stringblade_4",
        dodge: "Dodge_Ground",
        counter: "Dodge_Counter",
        parry: "Parry_Deflect",
        resonance: "Severing_Note_Judgement",
        forte: "Heavy_Stringblade",
        liberation: "Billows_Beneath_Heaven",
      };
      if (qMap[kind]) {
        party.previewClip(qMap[kind]);
        return;
      }
    }
    const key = { resonance: "E", echo: "Q", forte: "F", liberation: "R" }[
      kind
    ];
    if (key) {
      S.cd[key as Key] = 0;
      if (key === "F") S.charge = 100;
      if (S.state === "Ultimate_Liberation") return;
      S.duration = 0;
      ability(key as Key);
    } else if (kind === "idle") {
      S.duration = S.combo = S.chain = 0;
      S.state = "Idle_Graceful";
    } else if (kind === "chain") {
      S.duration = S.combo = S.chain = 0;
      In.autoChain=combo.length;
    } else if (kind.startsWith("combo")) {
      aim();
      const name=combo[(Number(kind.slice(-1))-1)%combo.length];
      S.counter = 0;
      begin(name, close(name, 1.55, 2.6));
      S.combo = Number(kind.slice(-1)) % combo.length;
      S.chain = S.duration + 0.68;
    } else if (kind === "dodge") {
      S.forced = (
        ["Dodge_Forward", "Dodge_Back", "Dodge_Left", "Dodge_Right"] as Pose[]
      )[In.dodgeTurn++ % 4];
      S.cd.Shift = 0;
      S.duration = 0;
      ability("Shift");
    } else if (kind === "counter" || kind === "parry") {
      aim();
      const name: Pose = kind === "parry" ? "Parry_Deflect" : "Dodge_Counter";
      begin(name, kind === "parry" ? 1 : close(name, 1.7, 1.9));
    } else {
      S.duration = 0;
      S.state = "Idle_Graceful";
    }
  }
  return { cutscene, preview };
}

/** The screen-space helpers src/combat.ts uses: where a world direction points on screen, the sparks and ink a hit
 *  throws along the blade, and a direction in the screen's plane. */
export function aimHelpers(c: {
  camera: T.Camera;
  vfx: ReturnType<typeof havoc>;
  /** Scratch, and what the hit reads: the blade's travel, her facing, the point of impact. */
  a: T.Vector3;
  bladeDir: T.Vector3;
  facing: T.Vector3;
  impact: T.Vector3;
}) {
  const { camera, vfx, a, bladeDir, facing, impact } = c;
  const camRight = new V(),
    camUp = new V();
  // Screen-space direction of a world vector as seen by the current camera.
  function screen(dir: T.Vector3, out: { x: number; y: number }) {
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    out.x = dir.dot(camRight);
    out.y = dir.dot(camUp);
    return out;
  }
  // Directional sparks and ink thrown along the blade's travel at `impact`.
  function spray(n: number, heavy = false) {
    a.copy(bladeDir);
    if (a.lengthSq() < 0.01) a.copy(facing);
    vfx.emit(SPARK, n, impact, {
      dir: a,
      cone: 0.5,
      speed: heavy ? [6, 19] : [5, 14],
    });
    vfx.emit(INK, Math.ceil(n / 4), impact, { dir: a, cone: 0.8 });
    vfx.flare(impact, theme.core, heavy ? 46 : 22);
  }
  // A screen-plane direction: `turn` radians from the camera's right.
  function across(turn: number, out = a) {
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    return out
      .copy(camRight)
      .multiplyScalar(cos(turn))
      .addScaledVector(camUp, sin(turn));
  }
  return { screen, spray, across };
}
