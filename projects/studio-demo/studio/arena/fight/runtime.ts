// Studio v2 G8: the fight that runs the Phòng tập and every Studio move, out of src/main.ts start() with its statements
// in their order. Studio v3 B2: only the fight is left here, a chunk of its own, which the stage's frame
// (fight/frame.ts) loads into an item slot (projects/studio-demo/content/items.ts) when the page's set has it, or in the page the first time
// the Studio needs it. practiceRoom() builds it on what the frame has: the parry ring, projects/studio-demo/content/practice/combat.ts and projects/studio-demo/content/practice/skills.ts,
// the HUD (hud/hud.ts), the keys and mouse (fight/input.ts), the old panel's test switch and the test hook (qa.ts).
// The fighter on stage owns inputs and interrupts while sharing the same target and combat clock. Studio upgrade U4.6:
// it is read only as a PracticeFighter (packages/project-api/practice.ts), studioCtl.fighter: Tạ Hồi Yến
// (projects/studio-demo/content/practice/fighters/ta-hoi-yen/) when she is on stage, else, since 2026-12-21, a stand-in
// with no moves (projects/studio-demo/content/practice/stand-in.ts), until a new fighter is built.
import { say } from "../../../../../packages/project-api/words";
import * as T from "three";
import type { actors } from "../../../content/practice/actors";
import { combat } from "../../../content/practice/combat";
import type { cameraRig } from "../camera-rig";
import { type FightState, BUFFER } from "../../../runtime/combat/fightstate";
import type { effects } from "../../../runtime/effects/fx";
import type { havoc } from "../../../content/vfx/havoc";
import type { impactKit } from "../../../runtime/effects/impact";
import { frequencyRing } from "../../../content/practice/parry";
import type { renderer } from "../../../../../packages/renderer/render";
import { skills } from "../../../content/practice/skills";
import { exposeQa } from "../qa";
import { hud, hudChrome } from "../hud/hud";
import { aimHelpers } from "./fight";
import { In } from "./flags";
import { fightInput, type FightInput } from "./input";
import type { PracticeFighter } from "../../../../../packages/project-api/practice";
import type { studioControl } from "./studio-ctl";

/** What the fight is built from: the stage's frame (fight/frame.ts) hands it over once. */
export interface FightCore {
  /** Every page but ?qa: the keys and mouse wait for the Phòng tập. */
  studioPage: boolean;
  r: ReturnType<typeof renderer>;
  cast: Awaited<ReturnType<typeof actors>>;
  S: FightState;
  rig: ReturnType<typeof cameraRig>;
  jolt: ReturnType<typeof cameraRig>["jolt"];
  studioCtl: ReturnType<typeof studioControl>["studioCtl"];
  fx: ReturnType<typeof effects>;
  vfx: ReturnType<typeof havoc>;
  kit: Awaited<ReturnType<typeof impactKit>>;
  /** The construct's warning light, made with the stage (a light added later recompiles every lit program). */
  warnLight: T.PointLight;
  /** The fighter's ground position, where the boss stands, the camera's ground axes, the frame's move input. */
  pos: T.Vector3;
  target: T.Vector3;
  right: T.Vector3;
  forward: T.Vector3;
  move: T.Vector3;
  /** Scratch and what a hit reads: the fighter's facing, the point of impact, the weapon's point and travel. */
  facing: T.Vector3;
  tmp: T.Vector3;
  impact: T.Vector3;
  a: T.Vector3;
  b: T.Vector3;
  tipNow: T.Vector3;
  bladeDir: T.Vector3;
  distance(): number;
  aim(): void;
  reset(): void;
  /** reset() at the person's word: the fight says it. */
  startOver(): void;
  toggleTest(): void;
  warning(): boolean;
  /** The project's stand-in: the HUD names it, and shows no bars for it on the bare stage. */
  standIn: PracticeFighter<FightState>;
  /** The frame's tick() and preview() for the ?qa hook. */
  tick(raw: number): void;
  preview(kind: string): void;
}

/** The fight as the frame calls it. */
export interface Fight {
  /** The construct's parry ring, in the fight's slot group: what the warm gate shows the GPU. */
  telegraph: T.Object3D;
  /** Show (true) or hide (false) what the fight draws, for a warm-up frame. */
  warm(on: boolean): void;
  hit: ReturnType<typeof combat>["hit"];
  /** An action of the fighter on stage, by its name (FighterData.actions). */
  press(action: string): void;
  /** The fight's own ability "echo" (the stand-in's Q): the construct's Echo. */
  echo(): unknown;
  /** The frame's hooks, in tick()'s order: the construct's attack, the buffered press, the Echo's spectre, the HUD. */
  defend(wdt: number): void;
  flush(real: number): void;
  summon(wdt: number): void;
  draw(real: number): void;
  /** The HUD's caption: the fighter's name, and its cut and damage when it has moves. */
  roster(): void;
  /** The HUD's part of the camera's frame. */
  chrome(): void;
  input: FightInput;
  exposeQa(): void;
}

export function practiceRoom(c: FightCore, group: T.Group): Fight {
  const { studioPage, r, cast, S, rig, jolt, fx, vfx, kit, warnLight, pos, target, right, forward, facing, tmp, impact, a, b, tipNow, bladeDir, distance, aim, reset, startOver, toggleTest, warning } = c;
  const { camera, scene, canvas, render, device } = r;
  const { hero, enemy, knock, phantom, spectre } = cast;
  const { telegraph, phase, mode } = frequencyRing();
  group.add(telegraph);
  // The HUD (hud/hud.ts): the construct's gauges, the fighter's health and name, its cut over its health.
  const { draw, roster } = hud();
  const chrome = hudChrome(S);
  // Where a hit lands on screen, its sparks, a screen-plane direction (fight/fight.ts).
  const { screen, spray } = aimHelpers({ camera, vfx, a, bladeDir, facing, impact });
  const push = { x: 0, y: 0 };
  // hit, defend: projects/studio-demo/content/practice/combat.ts.
  const fighter = () => c.studioCtl.fighter;
  const hurt = () => fighter().hurt();
  const { hit, defend } = combat({ S, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, telegraph, warnLight, warning, camera, phase, mode, distance, aim, reset, hurt, nextAttack });
  // The fighter's inputs and the Echo: projects/studio-demo/content/practice/skills.ts.
  const { echo, attempt, summon } = skills({ S, fx, hero, pos, target, phantom, spectre, right, forward, a, b, tmp, vfx, kit, fighter, hit, jolt });
  // A press too early for the fighter ("busy") is kept for BUFFER seconds and tried each frame (flush()).
  function press(action: string) {
    S.buffered = attempt(action) === "busy" ? action : null;
    In.bufferLeft = BUFFER;
  }
  function flush(real: number) {
    if (!S.buffered) return;
    // Hitstop does not eat into the window.
    if (S.stop <= 0) In.bufferLeft -= real;
    const r = In.bufferLeft <= 0 ? "no" : attempt(S.buffered);
    if (r !== "busy") S.buffered = null;
  }
  function nextAttack() {
    S.attackTime = 0;
    S.parry = !S.parry;
  }
  // The fight's keys and mouse (fight/input.ts): nothing listens until attach(), which the Phòng tập calls as it takes
  // the controls (and detach() as it gives them back); the ?qa test page keeps every key free from the start.
  const input = fightInput({ canvas, S, rig, fighter, press, toggleTest: studioPage ? null : toggleTest, reset: startOver });
  if (!studioPage) input.attach();
  return {
    telegraph,
    warm(on) {
      telegraph.visible = on;
    },
    hit,
    press,
    echo,
    defend,
    flush,
    summon,
    draw(real) {
      draw(
        real,
        camera,
        enemy,
        S.locked,
        S.life,
        S.vib,
        S.hp,
        S.broken
            ? say("GUARD BREAK", "PHÁ THẾ")
            : warning()
              ? S.parry
                ? say("PARRY", "ĐỠ")
                : say("DODGE", "NÉ")
              : "",
      );
    },
    roster: () => roster(fighter(), c.standIn),
    chrome: () => chrome(),
    input,
    exposeQa() {
      // The test hook: a script steps the game itself, at any frame rate, and reads the rig after every frame. Nothing
      // here changes play.
      exposeQa({ scene, hero, camera, render, device, fighter, tick: c.tick, preview: c.preview, fight: S, press }, tipNow);
    },
  };
}
