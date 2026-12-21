// Studio v2 G8: the fight that runs the Phòng tập and every Studio move, out of src/main.ts start() with its statements
// in their order. Studio v3 B2: only the fight is left here, a chunk of its own, which the stage's frame
// (fight/frame.ts) loads into an item slot (projects/studio-demo/content/items.ts) when the page's set has it, or in the page the first time
// the Studio needs it. practiceRoom() builds it on what the frame has: the parry ring, projects/studio-demo/content/practice/combat.ts and projects/studio-demo/content/practice/skills.ts,
// the HUD (hud/hud.ts), the keys and mouse (fight/input.ts), the old panel's test switch and the two test hooks (qa.ts).
// The selected controller owns inputs and interrupts while sharing the same target and combat clock.
import * as T from "three";
import type { actors } from "../../../../../projects/studio-demo/content/practice/actors";
import { combat } from "../../../../../projects/studio-demo/content/practice/combat";
import type { cameraRig } from "../../../../../packages/core/camera-rig";
import { $ } from "../../../../../packages/core/dom";
import { type FightState, type Action, BUFFER } from "../../../../../packages/runtime/fightstate";
import type { foxBoss } from "../../../../../projects/studio-demo/content/practice/foxboss";
import type { effects } from "../../../../../packages/vfx/fx";
import type { havoc } from "../../../../../projects/studio-demo/content/vfx/havoc";
import type { impactKit } from "../../../../../packages/vfx/impact";
import { frequencyRing } from "../../../../../projects/studio-demo/content/practice/parry";
import type { expressionClock } from "../../../../../packages/renderer/portrait";
import type { renderer } from "../../../../../packages/renderer/render";
import { skills } from "../../../../../projects/studio-demo/content/practice/skills";
import type { stringblade } from "../../../../../projects/studio-demo/content/vfx/stringblade";
import type { team } from "../../../../../projects/studio-demo/content/practice/team";
import { exposeQa, exposeTeamQa } from "../qa";
import { hud, hudChrome } from "../hud/hud";
import { aimHelpers } from "./fight";
import { In } from "./flags";
import { fightInput, type FightInput } from "./input";
import type { studioControl } from "./studio-ctl";

/** What the fight is built from: the stage's frame (fight/frame.ts) hands it over once. */
export interface FightCore {
  query: URLSearchParams;
  /** Every page but ?qa: the keys and mouse wait for the Phòng tập. */
  studioPage: boolean;
  r: ReturnType<typeof renderer>;
  cast: Awaited<ReturnType<typeof actors>>;
  party: ReturnType<typeof team>;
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
  /** Scratch and what a hit reads: her facing, the point of impact, the blade's point and travel. */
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
  toggleTest(): void;
  warning(): boolean;
  expression: ReturnType<typeof expressionClock>;
  jadeRig: Awaited<ReturnType<typeof stringblade>>;
  /** Suhsin, if she is loaded. */
  fox(): Awaited<ReturnType<typeof foxBoss>> | null;
  /** The frame's tick() and preview() for the ?qa hook, and the host's fills and opponent for ?teamQA. */
  tick(raw: number): void;
  preview(kind: string): void;
  fill(what: "forte" | "fly" | "energy"): void;
  opponent(kind: "dummy" | "tacet" | "fox" | null): void;
}

/** The fight as the frame calls it. */
export interface Fight {
  /** The construct's parry ring, in the fight's slot group: what the warm gate shows the GPU. */
  telegraph: T.Object3D;
  /** Show (true) or hide (false) what the fight draws, for a warm-up frame. */
  warm(on: boolean): void;
  hit: ReturnType<typeof combat>["hit"];
  press(a: Action): void;
  /** Q: the party's Echo. */
  echo(): unknown;
  /** The frame's hooks, in tick()'s order: the construct's attack, the buffered press, the Echo's spectre, the HUD. */
  defend(wdt: number): void;
  flush(real: number): void;
  summon(wdt: number): void;
  billows(on: boolean): void;
  draw(real: number): void;
  roster(): void;
  /** The HUD's part of the camera's frame. */
  chrome(): void;
  input: FightInput;
  exposeQa(): void;
  exposeTeamQa(): void;
}

export function practiceRoom(c: FightCore, group: T.Group): Fight {
  const { query, studioPage, r, cast, party, S, rig, jolt, fx, vfx, kit, warnLight, pos, target, right, forward, move, facing, tmp, impact, a, b, tipNow, bladeDir, distance, aim, reset, toggleTest, warning } = c;
  const { camera, scene, canvas, render, device } = r;
  const { hero, enemy, knock, phantom, spectre } = cast;
  const squad = party.s;
  const { telegraph, phase, mode } = frequencyRing();
  group.add(telegraph);
  // The HUD (hud/hud.ts): the ability row and Qingxiao's gauges; a skill button presses its key.
  const { draw, roster } = hud(party, (k) => press(k));
  const chrome = hudChrome(S);
  // ?boss=fox starts the bare fight (?qa) on Suhsin.
  if (!studioPage && query.get("boss") === "fox") c.fox()?.select("fox");
  // Where a hit lands on screen, its sparks, a screen-plane direction (fight/fight.ts).
  const { screen, spray, across } = aimHelpers({ camera, vfx, a, bladeDir, facing, impact });
  const push = { x: 0, y: 0 };
  // hit, parried, defend: projects/studio-demo/content/practice/combat.ts.
  const hurt = () => c.studioCtl.yen ? c.studioCtl.yen.hurt() : party.hurt(false);
  const { hit, parried, defend } = combat({ S, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, telegraph, warnLight, warning, camera, phase, mode, distance, aim, reset, hurt, nextAttack, b, vfx, across });
  // Her inputs and the party's Echo: projects/studio-demo/content/practice/skills.ts.
  const { echo, attempt, summon } = skills({ S, warning, distance, fx, hero, pos, target, phantom, spectre, right, forward, move, a, b, tmp, vfx, kit, nextAttack, party, parried, hit, jolt });
  function press(a: Action) {
    if (c.studioCtl.yen) return c.studioCtl.yen.press(a);
    S.buffered = attempt(a) === "busy" ? a : null;
    In.bufferLeft = BUFFER;
  }
  function flush(real: number) {
    if (!S.buffered) return;
    // Hitstop does not eat into the window.
    if (S.stop <= 0) In.bufferLeft -= real;
    const r = In.bufferLeft <= 0 ? "no" : attempt(S.buffered, true);
    if (r !== "busy") S.buffered = null;
  }
  function nextAttack() {
    S.attackTime = 0;
    S.parry = !S.parry;
  }
  // The fight's keys and mouse (fight/input.ts): nothing listens until attach(), which the Phòng tập calls as it takes
  // the controls (and detach() as it gives them back); the ?qa test page keeps every key free from the start.
  const input = fightInput({ canvas, S, rig, party, move, warning, press, toggleTest, reset, yen: () => !!c.studioCtl.yen });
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
    billows: (on) => void $("hud").classList.toggle("billows", on),
    draw(real) {
      draw(
        real,
        camera,
        enemy,
        S.locked,
        S.life,
        S.vib,
        S.hp,
        Math.min(squad.heart,squad.cadence),
        S.cd,
        S.broken
            ? "BREAK"
            : warning()
              ? S.parry
                ? "PARRY"
                : "DODGE"
              : "",
        {energy:squad.energy,ready:party.ready(),context:squad.flight||party.ascendant},
      );
    },
    roster: () => roster(c.studioCtl.yen),
    chrome: () => chrome(),
    input,
    exposeQa() {
      // The test hook: a script steps the game itself, at any frame rate, and reads the rig after every frame. Nothing
      // here changes play.
      exposeQa({ scene, hero, camera, render, device, expression: c.expression, jadeRig: c.jadeRig, fox: c.fox(), party, tick: c.tick, preview: c.preview, fight: S, press }, tipNow);
    },
    exposeTeamQa: () => exposeTeamQa({ device, party, get fox() { return c.fox(); }, fill: c.fill, opponent: c.opponent }),
  };
}
